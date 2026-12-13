/**
 * H.264 scrub source (WebCodecs). Each clip is a ".vpk" pack: "WFV1", u32 frame
 * count, u32 GOP length, (count+1) u32 offsets, then AVCC samples. Every GOP is
 * closed and has no B-frames, so a GOP decodes on its own and in display order.
 *
 * The store keeps the GOP under the playhead plus its two neighbours decoded as
 * ImageBitmaps, which is what makes scrubbing backwards as cheap as forwards.
 */
import type { FrameSource } from "./packs";

export type VideoClipConfig = { codec: string; description: string; width: number; height: number };

export function parseVideoPack(bytes: Uint8Array): { gop: number; samples: Uint8Array[] } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== "WFV1") throw new Error("Video pack has a bad header");
  const count = view.getUint32(4, true);
  const gop = view.getUint32(8, true);
  const dataStart = 12 + 4 * (count + 1);
  const samples: Uint8Array[] = [];
  for (let index = 0; index < count; index += 1) {
    const from = dataStart + view.getUint32(12 + 4 * index, true);
    const to = dataStart + view.getUint32(12 + 4 * (index + 1), true);
    samples.push(bytes.subarray(from, to));
  }
  return { gop, samples };
}

function decodeBase64(text: string) {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) out[index] = binary.charCodeAt(index);
  return out;
}

export class VideoStore implements FrameSource {
  static async supported(config: VideoClipConfig): Promise<boolean> {
    if (typeof VideoDecoder !== "function" || typeof EncodedVideoChunk !== "function") return false;
    try {
      const result = await VideoDecoder.isConfigSupported({
        codec: config.codec,
        codedWidth: config.width,
        codedHeight: config.height,
        description: decodeBase64(config.description),
      });
      return Boolean(result.supported);
    } catch {
      return false;
    }
  }

  private samples: (Uint8Array | undefined)[];
  private bitmaps = new Map<number, ImageBitmap>();
  /** GOP start frame -> 1 while decoding, 2 once its bitmaps are cached. */
  private gops = new Map<number, 1 | 2>();
  private keep = new Set<number>();
  private want: number[] = [];
  private running = false;
  private decoder: VideoDecoder | null = null;
  private configured = -1;
  private sink: ((frame: VideoFrame) => void) | null = null;
  private failures = 0;
  private disposed = false;
  /** Set when decoding keeps failing; the caller should switch to the image packs. */
  failed = false;
  onFail: (() => void) | null = null;

  constructor(
    private clipStart: number[],
    private clipFrames: number[],
    private configs: VideoClipConfig[],
    private gop: number,
  ) {
    this.samples = new Array(clipFrames.reduce((sum, frames) => sum + frames, 0));
  }

  addClip(clip: number, samples: Uint8Array[]) {
    samples.forEach((sample, offset) => {
      this.samples[this.clipStart[clip] + offset] = sample;
    });
  }

  private gopOf(frame: number) {
    let clip = 0;
    while (clip < this.clipStart.length - 1 && frame >= this.clipStart[clip + 1]) clip += 1;
    const local = frame - this.clipStart[clip];
    const start = this.clipStart[clip] + local - (local % this.gop);
    const length = Math.min(this.gop, this.clipStart[clip] + this.clipFrames[clip] - start);
    return { clip, start, length };
  }

  /** Keep the GOP under the playhead and both neighbours decoded; travel direction decides the order. */
  prepare(centre: number, direction: number) {
    if (this.failed || this.disposed) return;
    const last = this.samples.length - 1;
    const base = Math.min(last, Math.max(0, Math.floor(centre)));
    const current = this.gopOf(base);
    const after = current.start + current.length;
    const before = current.start - 1;
    const order = [current.start];
    for (const frame of direction >= 0 ? [after, before] : [before, after]) {
      if (frame >= 0 && frame <= last) order.push(this.gopOf(frame).start);
    }
    this.keep = new Set(order);
    this.want = order.filter((start) => !this.gops.has(start) && this.samples[start]);
    for (const [start, state] of this.gops) {
      if (state === 2 && !this.keep.has(start)) this.evict(start);
    }
    this.pump();
  }

  /** Decode the first GOP for real. Resolves false when nothing usable comes out in time. */
  async selfTest(timeoutMs = 4000): Promise<boolean> {
    this.keep = new Set([0]);
    this.want = [0];
    this.pump();
    const started = performance.now();
    while (performance.now() - started < timeoutMs) {
      if (this.failed || this.disposed) return false;
      const first = this.bitmaps.get(0);
      if (this.gops.get(0) === 2 && first && first.width > 0) return true;
      await new Promise((resolve) => window.setTimeout(resolve, 30));
    }
    return false;
  }

  private evict(start: number) {
    const { length } = this.gopOf(start);
    for (let index = start; index < start + length; index += 1) {
      this.bitmaps.get(index)?.close();
      this.bitmaps.delete(index);
    }
    this.gops.delete(start);
  }

  private pump() {
    if (this.running || this.failed || this.disposed) return;
    const start = this.want.shift();
    if (start === undefined) return;
    this.running = true;
    this.gops.set(start, 1);
    this.decodeGop(start)
      .then(
        () => {
          this.failures = 0;
          if (this.disposed) return;
          this.gops.set(start, 2);
          if (!this.keep.has(start)) this.evict(start);
        },
        () => {
          this.sink = null;
          this.evict(start);
          try {
            if (this.decoder && this.decoder.state !== "closed") this.decoder.close();
          } catch {
            /* already closed */
          }
          this.decoder = null;
          this.failures += 1;
          if (this.failures >= 3 && !this.failed) {
            this.failed = true;
            this.onFail?.();
          }
        },
      )
      .finally(() => {
        this.running = false;
        this.pump();
      });
  }

  private ensureDecoder(clip: number) {
    if (!this.decoder || this.decoder.state === "closed") {
      this.decoder = new VideoDecoder({
        output: (frame) => {
          if (this.sink) this.sink(frame);
          else frame.close();
        },
        // Errors surface through flush() rejecting, which the pump handles.
        error: () => {},
      });
      this.configured = -1;
    }
    if (this.configured !== clip) {
      const config = this.configs[clip];
      this.decoder.configure({
        codec: config.codec,
        codedWidth: config.width,
        codedHeight: config.height,
        description: decodeBase64(config.description),
        optimizeForLatency: true,
      });
      this.configured = clip;
    }
    return this.decoder;
  }

  private async decodeGop(start: number) {
    const { clip, length } = this.gopOf(start);
    const decoder = this.ensureDecoder(clip);
    const conversions: Promise<void>[] = [];
    this.sink = (frame) => {
      const index = Math.round(frame.timestamp / 1000);
      conversions.push(
        createImageBitmap(frame).then(
          (bitmap) => {
            frame.close();
            if (this.disposed) {
              bitmap.close();
              return;
            }
            this.bitmaps.get(index)?.close();
            this.bitmaps.set(index, bitmap);
          },
          (error) => {
            frame.close();
            throw error;
          },
        ),
      );
    };
    for (let index = start; index < start + length; index += 1) {
      decoder.decode(
        new EncodedVideoChunk({
          type: index === start ? "key" : "delta",
          timestamp: index * 1000,
          data: this.samples[index] as Uint8Array,
        }),
      );
    }
    await decoder.flush();
    await Promise.all(conversions);
    this.sink = null;
  }

  get(index: number) {
    return this.bitmaps.get(index);
  }

  nearest(index: number): { index: number; bitmap: ImageBitmap } | null {
    const exact = this.bitmaps.get(index);
    if (exact) return { index, bitmap: exact };
    let best: { index: number; bitmap: ImageBitmap } | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const [candidate, bitmap] of this.bitmaps) {
      const distance = Math.abs(candidate - index);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { index: candidate, bitmap };
      }
    }
    return best;
  }

  dispose() {
    this.disposed = true;
    this.want = [];
    for (const bitmap of this.bitmaps.values()) bitmap.close();
    this.bitmaps.clear();
    try {
      if (this.decoder && this.decoder.state !== "closed") this.decoder.close();
    } catch {
      /* already closed */
    }
    this.decoder = null;
    this.samples = [];
  }
}
