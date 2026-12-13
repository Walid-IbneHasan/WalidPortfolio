/**
 * Frame packs: every clip ships as ONE binary file holding all of its WebP
 * frames (magic "WFP1", uint32 count, count+1 uint32 offsets, then the data).
 * One request per clip instead of ~100, with real download progress.
 */

/** What the film engine needs from a frame source, whatever the encoding. */
export interface FrameSource {
  prepare(centre: number, direction: number): void;
  get(index: number): ImageBitmap | undefined;
  nearest(index: number): { index: number; bitmap: ImageBitmap } | null;
  dispose(): void;
}

/** Download a whole pack with progress. */
export async function fetchBytes(
  url: string,
  expectedBytes: number,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new Error(`Pack ${url} failed: ${response.status}`);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    onProgress(Math.min(1, received / Math.max(1, expectedBytes)));
  }
  const bytes = new Uint8Array(received);
  let cursor = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  onProgress(1);
  return bytes;
}

export function parseImagePack(bytes: Uint8Array): Blob[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== "WFP1") throw new Error("Image pack has a bad header");
  const count = view.getUint32(4, true);
  const dataStart = 8 + 4 * (count + 1);
  const blobs: Blob[] = [];
  for (let index = 0; index < count; index += 1) {
    const from = dataStart + view.getUint32(8 + 4 * index, true);
    const to = dataStart + view.getUint32(8 + 4 * (index + 1), true);
    blobs.push(new Blob([bytes.slice(from, to)], { type: "image/webp" }));
  }
  return blobs;
}

/**
 * Keeps compressed frames for the whole film in memory and a small moving
 * window of decoded bitmaps around the playhead.
 */
export class FrameStore implements FrameSource {
  private blobs: (Blob | undefined)[];
  private bitmaps = new Map<number, ImageBitmap>();
  private pending = new Set<number>();
  private disposed = false;
  /** Highest frame index such that every frame up to it is downloaded. */
  loadedThrough = -1;

  constructor(
    totalFrames: number,
    private ahead = 14,
    private behind = 6,
  ) {
    this.blobs = new Array(totalFrames);
  }

  addClip(startFrame: number, blobs: Blob[]) {
    blobs.forEach((blob, offset) => {
      this.blobs[startFrame + offset] = blob;
    });
    let through = this.loadedThrough;
    while (through + 1 < this.blobs.length && this.blobs[through + 1]) through += 1;
    this.loadedThrough = through;
  }

  /** Decode frames around the playhead, biased toward the travel direction. */
  prepare(centre: number, direction: number) {
    const base = Math.floor(centre);
    const forward = direction >= 0;
    const lo = base - (forward ? this.behind : this.ahead);
    const hi = base + 1 + (forward ? this.ahead : this.behind);
    let started = 0;
    // Nearest frames first so the one on screen is never starved.
    for (let distance = 0; distance <= this.ahead + 1 && started < 4; distance += 1) {
      for (const index of distance === 0 ? [base] : [base + distance, base - distance]) {
        if (index < lo || index > hi || index < 0 || index >= this.blobs.length) continue;
        if (this.bitmaps.has(index) || this.pending.has(index)) continue;
        const blob = this.blobs[index];
        if (!blob) continue;
        this.pending.add(index);
        started += 1;
        createImageBitmap(blob)
          .then((bitmap) => {
            this.pending.delete(index);
            if (this.disposed) {
              bitmap.close();
              return;
            }
            this.bitmaps.set(index, bitmap);
          })
          .catch(() => this.pending.delete(index));
      }
    }
    if (this.bitmaps.size > this.ahead + this.behind + 6) {
      for (const [index, bitmap] of this.bitmaps) {
        if (index < lo - 2 || index > hi + 2) {
          bitmap.close();
          this.bitmaps.delete(index);
        }
      }
    }
  }

  get(index: number) {
    return this.bitmaps.get(index);
  }

  /** The decoded frame closest to the requested one (within the window). */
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
    for (const bitmap of this.bitmaps.values()) bitmap.close();
    this.bitmaps.clear();
    this.blobs = [];
  }
}
