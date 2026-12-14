"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import manifestJson from "@/film/manifest.json";
import { FilmAudio } from "@/film/audio";
import { FrameStore, fetchBytes, parseImagePack, type FrameSource } from "@/film/packs";
import { createRenderer } from "@/film/renderer";
import { STOPS, buildTimeline, locate, nearestStop, smoothstep, stopAnchor, stopPhase, type Timeline } from "@/film/timeline";
import { VideoStore, parseVideoPack } from "@/film/video";
import { profile } from "@/content/site";
import {
  AutomationStation, CodeNerveStation, ContactStation, DeltaStation, IeltsStation, IntelligenceStation,
  Lightbox, PlatformsStation, RemoteStation, type Zoom,
} from "./Stations";

type Tier = "hd" | "sd" | "m";
type Pack = { url: string; bytes: number };
type VideoPack = Pack & { codec: string; description: string };
type Clip = { frames: number; focus: number[]; vframes: number; vfocus: number[]; units: number };
type Manifest = {
  fps: number;
  clips: Clip[];
  tiers: Record<Exclude<Tier, "hd">, { w: number; h: number; packs: Pack[] }>;
  video: { fps: number; gop: number; tiers: Record<Tier, { w: number; h: number; packs: VideoPack[] }> };
  stills: { url: string; focus: number }[];
};
type Mode = "boot" | "film" | "flat";

const manifest = manifestJson as unknown as Manifest;
const clipUnits = manifest.clips.map((clip) => clip.units);
/** One scroll layout, two frame mappings: 12 fps image packs and the full-rate video packs. */
const imageTimeline = buildTimeline(manifest.clips.map((clip) => clip.frames), clipUnits);
const videoTimeline = buildTimeline(manifest.clips.map((clip) => clip.vframes), clipUnits);
const timeline = imageTimeline;
const LAST = STOPS.length - 1;
/** Profile captions shown while the camera travels from the entry to the first stop (clip 1 progress). */
const CAPTIONS = [
  { from: 0.13, to: 0.36 },
  { from: 0.42, to: 0.82 },
];

/** Auto-walk pace in scroll units per second: walks at about 1.35x the footage, holds much faster. */
const WALK_SPEED = 1.35 / 2.5;
const HOLD_SPEED = 2.2;

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));
const pad = (value: number) => String(value).padStart(2, "0");

/**
 * Every screen gets the 1080p footage: full frame in landscape, the centre crop in portrait.
 * Only a connection the browser reports as slow or on data-saver gets 720p, so it still opens quickly.
 */
function pickTier(): Tier {
  const { innerWidth: width, innerHeight: height } = window;
  if (width / height < 0.8) return "m";
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  const slow = Boolean(connection?.saveData) || /2g|3g/.test(connection?.effectiveType ?? "");
  return slow ? "sd" : "hd";
}

/** object-position (%) that centres `focus` when a still of `imageAspect` covers a box of `boxAspect`. */
function coverPosition(focus: number, boxAspect: number, imageAspect = 16 / 9) {
  const visible = boxAspect / imageAspect;
  if (visible >= 0.999) return 50;
  return clamp((focus - visible / 2) / (1 - visible), 0, 1) * 100;
}

function stillStyle(index: number): CSSProperties {
  const still = manifest.stills[index];
  return { "--still": `url(${still.url})`, "--fx": `${Math.round(still.focus * 100)}%` } as CSSProperties;
}

export function Film() {
  const [mode, setMode] = useState<Mode>("boot");
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [sound, setSound] = useState(false);
  const [menu, setMenu] = useState(false);
  const [zoom, setZoom] = useState<Zoom>(null);
  const [revealed, setRevealed] = useState(false);
  const [portrait, setPortrait] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const posterRef = useRef<HTMLImageElement | null>(null);
  const stopRefs = useRef<(HTMLElement | null)[]>([]);
  const captionRefs = useRef<(HTMLElement | null)[]>([]);
  const railFillRef = useRef<HTMLElement | null>(null);
  const meterRef = useRef<HTMLElement | null>(null);
  const bufferRef = useRef<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<FilmAudio | null>(null);
  const shownRef = useRef(0);
  const autoRef = useRef(0);
  const modeRef = useRef<Mode>("boot");
  /** Stop the address asked for on load: null until the film has read it, -1 once the playhead is there. */
  const pendingStopRef = useRef<number | null>(null);

  /* ---------- the stops and captions are static markup: collect them once ---------- */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    stopRefs.current = Array.from(root.querySelectorAll<HTMLElement>(".f-stop"));
    captionRefs.current = Array.from(root.querySelectorAll<HTMLElement>(".f-caption"));
  }, []);

  /* ---------- choose film or flat ---------- */
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const query = new URLSearchParams(window.location.search);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
      const canDraw = typeof createImageBitmap === "function" && typeof ReadableStream === "function";
      const next: Mode = query.has("flat") ? "flat" : query.has("film") ? "film" : reduced || saveData || !canDraw ? "flat" : "film";
      modeRef.current = next;
      setPortrait(window.innerWidth / window.innerHeight < 0.8);
      setMode(next);
      if (next === "flat") setRevealed(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  /* ---------- keep the stills framed on the character; rebuild the film when the orientation flips ---------- */
  useEffect(() => {
    if (mode === "boot") return;
    let timer = 0;
    const apply = () => {
      const isPortrait = window.innerWidth / window.innerHeight < 0.8;
      setPortrait(isPortrait);
      if (posterRef.current) {
        posterRef.current.style.setProperty("--fx", `${coverPosition(manifest.stills[0].focus, window.innerWidth / window.innerHeight).toFixed(1)}%`);
      }
      stopRefs.current.forEach((element, index) => {
        if (!element) return;
        const boxAspect = mode === "flat" && isPortrait ? 1 / 0.92 : element.clientWidth / Math.max(1, element.clientHeight);
        element.style.setProperty("--fx", `${coverPosition(manifest.stills[index].focus, boxAspect).toFixed(1)}%`);
      });
    };
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(apply, 160);
    };
    const frame = window.requestAnimationFrame(apply);
    window.addEventListener("resize", onResize);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, [mode]);

  /* ---------- flat page: follow the section in view ---------- */
  useEffect(() => {
    if (mode !== "flat" || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = stopRefs.current.indexOf(entry.target as HTMLElement);
          if (index !== -1) setActive(index);
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    stopRefs.current.forEach((element) => element && observer.observe(element));
    return () => observer.disconnect();
  }, [mode]);

  /* ---------- navigation ---------- */
  const cancelAuto = useCallback(() => {
    if (autoRef.current) window.cancelAnimationFrame(autoRef.current);
    autoRef.current = 0;
  }, []);

  const goTo = useCallback((stop: number, instant = false) => {
    const index = clamp(stop, 0, LAST);
    setMenu(false);
    if (modeRef.current !== "film") {
      stopRefs.current[index]?.scrollIntoView({ behavior: instant ? "auto" : "smooth", block: "start" });
      return;
    }
    const track = trackRef.current;
    if (!track) return;
    const max = Math.max(1, track.offsetHeight - window.innerHeight);
    const target = (stopAnchor(timeline, index) / timeline.totalUnits) * max;
    cancelAuto();
    if (instant) {
      window.scrollTo({ top: target, behavior: "instant" });
      return;
    }
    // Drive the playhead, not the scrollbar: walks run a little faster than the footage was shot,
    // the still parts at each stop pass quickly, and long jumps are compressed to a few seconds.
    const targetUnits = stopAnchor(timeline, index);
    let units = clamp(window.scrollY / max, 0, 1) * timeline.totalUnits;
    const direction = targetUnits >= units ? 1 : -1;
    const speedAt = (at: number) => (locate(timeline, at).segment.kind === "walk" ? WALK_SPEED : HOLD_SPEED);
    let nominal = 0;
    for (const segment of timeline.segments) {
      const overlap = Math.min(segment.u1, Math.max(units, targetUnits)) - Math.max(segment.u0, Math.min(units, targetUnits));
      if (overlap > 0) nominal += overlap / (segment.kind === "walk" ? WALK_SPEED : HOLD_SPEED);
    }
    const hurry = Math.max(1, nominal / 6.5);
    let previous = performance.now();
    let elapsed = 0;
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      elapsed += dt;
      const remaining = Math.abs(targetUnits - units);
      const ease = Math.min(1, 0.25 + elapsed / 0.45, 0.1 + remaining / 0.3);
      // Wait at the edge of what has been downloaded instead of running ahead of the picture.
      const waiting = direction > 0 && rootRef.current?.dataset.buffering === "true";
      if (!waiting) units += direction * speedAt(units + direction * 0.001) * hurry * ease * dt;
      const done = (targetUnits - units) * direction <= 0.0008;
      if (done) units = targetUnits;
      window.scrollTo({ top: (units / timeline.totalUnits) * max, behavior: "instant" });
      autoRef.current = done ? 0 : window.requestAnimationFrame(step);
    };
    autoRef.current = window.requestAnimationFrame(step);
  }, [cancelAuto]);

  const stepBy = useCallback((direction: 1 | -1) => {
    if (modeRef.current !== "film") {
      window.scrollBy({ top: direction * window.innerHeight * 0.9, behavior: "smooth" });
      return;
    }
    const units = shownRef.current;
    if (direction > 0) {
      const next = STOPS.findIndex((_, index) => stopAnchor(timeline, index) > units + 0.12);
      goTo(next === -1 ? LAST : next);
    } else {
      let previous = 0;
      STOPS.forEach((_, index) => {
        if (stopAnchor(timeline, index) < units - 0.12) previous = index;
      });
      goTo(previous);
    }
  }, [goTo]);

  /* ---------- the film engine ---------- */
  useEffect(() => {
    if (mode !== "film") return;
    const canvas = canvasRef.current;
    const track = trackRef.current;
    const root = rootRef.current;
    if (!canvas || !track || !root) return;

    const html = document.documentElement;
    const previousScrollBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    html.classList.add("film-on");
    const tier: Tier = portrait ? "m" : pickTier() === "m" ? "sd" : pickTier();
    const renderer = createRenderer(canvas);
    root.dataset.tier = tier;

    let disposed = false;
    let loadedClips = 0;
    let loadingFraction = 0;
    /** The active frame source and its frame mapping; both are set once a source has proved it works. */
    let source: FrameSource | null = null;
    let frames: Timeline = imageTimeline;
    let fps = manifest.fps;
    let focusByFrame = new Float32Array(0);
    const stores: FrameSource[] = [];
    const abort = new AbortController();
    const download = async (pack: Pack) => {
      for (let attempt = 0; attempt < 3 && !disposed; attempt += 1) {
        try {
          return await fetchBytes(pack.url, pack.bytes, (fraction) => { loadingFraction = fraction; }, abort.signal);
        } catch {
          if (disposed) return null;
          await new Promise((resolve) => window.setTimeout(resolve, 1500));
        }
      }
      return null;
    };
    // The film cannot be fetched: show the standard page instead of a dead screen.
    const giveUp = () => {
      modeRef.current = "flat";
      setMode("flat");
      setRevealed(true);
    };
    const focusFor = (mapping: Timeline, pick: (clip: Clip) => number[]) => {
      const out = new Float32Array(mapping.totalFrames);
      manifest.clips.forEach((clip, clipIndex) => {
        pick(clip).forEach((x, frame) => {
          out[mapping.clipStart[clipIndex] + frame] = tier === "m" ? 0.5 : x;
        });
      });
      return out;
    };
    const clipLoaded = (count: number) => {
      loadedClips = count;
      loadingFraction = 0;
      setLoaded(count);
    };

    /** Full-rate H.264 through WebCodecs. Resolves false when this browser cannot do it. */
    const runVideo = async (): Promise<boolean> => {
      const info = manifest.video.tiers[tier];
      const configs = info.packs.map((pack) => ({ codec: pack.codec, description: pack.description, width: info.w, height: info.h }));
      if (!(await VideoStore.supported(configs[0])) || disposed) return disposed;
      const store = new VideoStore(videoTimeline.clipStart, manifest.clips.map((clip) => clip.vframes), configs, manifest.video.gop);
      stores.push(store);
      const first = await download(info.packs[0]);
      if (disposed) return true;
      let usable = Boolean(first);
      if (first) {
        try {
          store.addClip(0, parseVideoPack(first).samples);
          usable = await store.selfTest();
        } catch {
          usable = false;
        }
      }
      if (!usable) {
        store.dispose();
        return disposed;
      }
      if (disposed) return true;
      store.onFail = () => {
        // The decoder kept failing mid-session: restart this stop on the image packs.
        const url = new URL(window.location.href);
        url.searchParams.set("film", "webp");
        url.hash = STOPS[nearestStop(timeline, shownRef.current)].id;
        window.location.replace(url.toString());
      };
      focusByFrame = focusFor(videoTimeline, (clip) => clip.vfocus);
      frames = videoTimeline;
      fps = manifest.video.fps;
      source = store;
      root.dataset.source = "video";
      clipLoaded(1);
      for (let clip = 1; clip < info.packs.length; clip += 1) {
        const bytes = await download(info.packs[clip]);
        if (disposed) return true;
        if (!bytes) {
          giveUp();
          return true;
        }
        store.addClip(clip, parseVideoPack(bytes).samples);
        clipLoaded(clip + 1);
      }
      return true;
    };

    /** 12 fps WebP frames with cross-blending: works everywhere createImageBitmap does. */
    const runImages = async () => {
      const packs = manifest.tiers[tier === "hd" ? "sd" : tier].packs;
      const store = new FrameStore(imageTimeline.totalFrames, 16, 6);
      stores.push(store);
      focusByFrame = focusFor(imageTimeline, (clip) => clip.focus);
      frames = imageTimeline;
      fps = manifest.fps;
      source = store;
      root.dataset.source = "webp";
      for (let clip = 0; clip < packs.length; clip += 1) {
        const bytes = await download(packs[clip]);
        if (disposed) return;
        if (!bytes) {
          giveUp();
          return;
        }
        store.addClip(imageTimeline.clipStart[clip], parseImagePack(bytes));
        clipLoaded(clip + 1);
      }
    };

    (async () => {
      const forceImages = new URLSearchParams(window.location.search).get("film") === "webp";
      if (!forceImages && (await runVideo())) return;
      if (!disposed) await runImages();
    })();

    let max = Math.max(1, track.offsetHeight - window.innerHeight);
    const onResize = () => {
      renderer.resize();
      max = Math.max(1, track.offsetHeight - window.innerHeight);
      lastKey = "";
    };
    let targetX = 0;
    let targetY = 0;
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      targetX = (event.clientX / window.innerWidth) * 2 - 1;
      targetY = (event.clientY / window.innerHeight) * 2 - 1;
    };
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowDown" || event.key === "PageDown" || (event.key === " " && target?.tagName !== "BUTTON" && target?.tagName !== "A")) {
        event.preventDefault();
        stepBy(1);
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        stepBy(-1);
      } else if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goTo(LAST);
      }
    };
    const onUserScroll = () => {
      cancelAuto();
      holdPositionUntil = 0;
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onUserScroll, { passive: true });
    window.addEventListener("touchstart", onUserScroll, { passive: true });

    // Opened at a stop: the address names it (a shared link, a reload, or Back from a case study).
    // Go straight there. The browser's own scroll restore cannot do it: it runs before the film
    // layout exists and clamps to the much shorter flat page, which lands on the wrong stop.
    const hash = window.location.hash.replace("#", "");
    const hashStop = STOPS.findIndex((stop) => stop.id === hash);
    let arrivingAt = hashStop > 0 ? hashStop : -1;
    const arrivalTop = arrivingAt > 0 ? (stopAnchor(timeline, arrivingAt) / timeline.totalUnits) * max : 0;
    let holdPositionUntil = 0;
    let arrivalTimer = 0;
    if (arrivingAt > 0) {
      window.scrollTo({ top: arrivalTop, behavior: "instant" });
      // The stop shows over its own still until the footage for it is decoded.
      root.dataset.arriving = "true";
      holdPositionUntil = performance.now() + 900;
    }
    pendingStopRef.current = arrivingAt;
    const endArrival = (ready: boolean) => {
      arrivingAt = -1;
      if (!ready) {
        delete root.dataset.arriving;
        return;
      }
      // The frame is drawn underneath. Let the canvas finish fading in, then fade the still away.
      arrivalTimer = window.setTimeout(() => {
        root.dataset.arriving = "done";
        arrivalTimer = window.setTimeout(() => delete root.dataset.arriving, 700);
      }, 750);
    };

    let raf = 0;
    let last = performance.now();
    let shown = -1;
    let previousFrame = 0;
    let velocity = 0;
    let pointerX = 0;
    let pointerY = 0;
    let lastKey = "";
    let lastIdleDraw = 0;
    let firstFrame = false;
    let firstTick = true;
    let lastActive = -1;
    let lastArrived = -1;
    let lastBuffer = "";
    let restTime = 0;
    let snap = 0;
    let wasBuffering = false;
    let catchingUp = false;
    const alphas = new Float32Array(STOPS.length).fill(-1);
    const captionAlphas = new Float32Array(CAPTIONS.length).fill(-1);

    const tick = (now: number) => {
      raf = window.requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000) || 0.016;
      last = now;

      if (holdPositionUntil) {
        // A late scroll restore by the browser must not pull the page off the stop it was opened at.
        if (now > holdPositionUntil) holdPositionUntil = 0;
        else if (!autoRef.current && Math.abs(window.scrollY - arrivalTop) > 2) window.scrollTo({ top: arrivalTop, behavior: "instant" });
      }
      let units = clamp(window.scrollY / max, 0, 1) * timeline.totalUnits;
      const allLoaded = loadedClips >= manifest.clips.length;
      const limit = timeline.holds[Math.min(loadedClips, LAST)].u1 - 0.0005;
      const buffering = !allLoaded && units > limit;
      if (arrivingAt > 0) {
        // The visitor left the stop before its footage arrived: back to the normal rules.
        const hold = timeline.holds[arrivingAt];
        if (units < hold.u0 - 0.03 || units > hold.u1 + 0.03) endArrival(false);
      }
      // Opened at a stop: stay on it while the clips before it download, rather than starting
      // at the entry and travelling the whole hall to get here.
      const arriving = arrivingAt > 0;
      if (buffering && !arriving) units = limit;
      if (shown < 0 || arriving) shown = units;
      // When a clip finishes downloading with the visitor already ahead, walk there quickly rather than teleport.
      if (wasBuffering && !buffering && Math.abs(units - shown) > 0.3) catchingUp = true;
      wasBuffering = buffering;
      const eased = (units - shown) * (1 - Math.exp(-dt / 0.11));
      if (catchingUp) {
        shown += clamp(eased, -2.4 * dt, 2.4 * dt);
        if (Math.abs(units - shown) < 0.05) catchingUp = false;
      } else {
        shown += eased;
      }
      if (Math.abs(units - shown) < 0.0004) shown = units;
      shownRef.current = shown;

      const located = locate(frames, shown);
      const frame = clamp(located.frame, 0, frames.totalFrames - 1);
      const frameSpeed = firstTick ? 0 : (frame - previousFrame) / dt;
      previousFrame = frame;
      velocity += (clamp(frameSpeed / (fps * 2.17), -1, 1) - velocity) * 0.18;
      if (Math.abs(velocity) < 0.002) velocity = 0;
      pointerX += (targetX - pointerX) * 0.06;
      pointerY += (targetY - pointerY) * 0.06;

      /* frames */
      // At rest, drift onto the nearest whole frame so a paused walk is never a double exposure.
      restTime = units === shown ? restTime + dt : 0;
      snap += ((restTime > 0.1 ? 1 : 0) - snap) * Math.min(1, dt * 9);
      const display = frame + (Math.round(frame) - frame) * snap;
      const base = Math.floor(display);
      const fraction = display - base;
      source?.prepare(display, velocity);
      const a = source?.nearest(base) ?? null;
      if (source && a) {
        const next = a.index === base && fraction > 0.002 ? source.get(base + 1) : undefined;
        const mix = next ? smoothstep(0.25, 0.75, fraction) : 0;
        const moving = velocity !== 0 || Math.abs(targetX - pointerX) > 0.002 || Math.abs(targetY - pointerY) > 0.002;
        const key = `${a.index}:${next ? base + 1 : -1}:${mix.toFixed(3)}`;
        if (key !== lastKey || moving || now - lastIdleDraw > 90) {
          renderer.draw({
            a,
            b: next ? { index: base + 1, bitmap: next } : null,
            mix,
            velocity,
            time: now / 1000,
            focus: focusByFrame[a.index] ?? 0.5,
            pointerX,
            pointerY,
          });
          lastKey = key;
          lastIdleDraw = now;
          if (!firstFrame) {
            firstFrame = true;
            canvas.dataset.live = "true";
          }
        }
      }

      if (arriving && !buffering && a && Math.abs(a.index - base) <= 1) endArrival(true);

      /* stops */
      for (let index = 0; index < STOPS.length; index += 1) {
        const { enter, leave } = stopPhase(timeline, index, shown);
        const alpha = enter * (1 - leave);
        if (Math.abs(alpha - alphas[index]) < 0.003 && !(alpha === 0 && alphas[index] !== 0) && !(alpha === 1 && alphas[index] !== 1)) continue;
        alphas[index] = alpha;
        const element = stopRefs.current[index];
        if (!element) continue;
        element.style.setProperty("--a", alpha.toFixed(3));
        // The panel grows as the camera approaches and keeps growing as it passes through.
        element.style.setProperty("--e", enter.toFixed(3));
        element.style.setProperty("--s", (0.9 + 0.1 * enter + 0.2 * leave).toFixed(4));
        element.style.visibility = alpha < 0.005 ? "hidden" : "visible";
        const on = alpha > 0.6;
        if ((element.dataset.on === "true") !== on) element.dataset.on = String(on);
      }
      const inFirstWalk = located.segment.kind === "walk" && located.segment.clip === 0;
      CAPTIONS.forEach((caption, index) => {
        const alpha = inFirstWalk
          ? smoothstep(caption.from, caption.from + 0.07, located.local) * (1 - smoothstep(caption.to - 0.07, caption.to, located.local))
          : 0;
        if (Math.abs(alpha - captionAlphas[index]) < 0.003 && !(alpha === 0 && captionAlphas[index] !== 0)) return;
        captionAlphas[index] = alpha;
        const element = captionRefs.current[index];
        if (!element) return;
        element.style.setProperty("--a", alpha.toFixed(3));
        element.style.visibility = alpha < 0.005 ? "hidden" : "visible";
      });

      if (firstTick) {
        // Stops are laid out; the keyframe still stands in until the first frame is decoded.
        firstTick = false;
        setRevealed(true);
      }

      /* HUD */
      if (railFillRef.current) railFillRef.current.style.transform = `scaleY(${(shown / timeline.totalUnits).toFixed(4)})`;
      if (meterRef.current) meterRef.current.textContent = `${String(Math.round((frame / (frames.totalFrames - 1)) * 318)).padStart(3, "0")} m`;
      const bufferText = buffering ? `Streaming sector ${pad(loadedClips + 1)} · ${Math.round(loadingFraction * 100)}%` : "";
      if (bufferText !== lastBuffer) {
        lastBuffer = bufferText;
        if (bufferRef.current) bufferRef.current.textContent = bufferText;
        root.dataset.buffering = String(buffering);
      }
      const walking = located.segment.kind === "walk";
      root.dataset.walking = String(walking && Math.abs(velocity) > 0.02);
      const nearest = nearestStop(timeline, shown);
      if (nearest !== lastActive) {
        lastActive = nearest;
        setActive(nearest);
      }
      const arrived = located.segment.kind === "hold" ? located.segment.stop : -1;
      if (arrived !== lastArrived) {
        if (arrived > 0) audioRef.current?.chime(STOPS[arrived].id === "codenerve");
        lastArrived = arrived;
      }
      audioRef.current?.update(Math.abs(velocity));
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      abort.abort();
      window.cancelAnimationFrame(raf);
      window.clearTimeout(arrivalTimer);
      delete root.dataset.arriving;
      cancelAuto();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onUserScroll);
      window.removeEventListener("touchstart", onUserScroll);
      renderer.dispose();
      stores.forEach((store) => store.dispose());
      delete canvas.dataset.live;
      delete root.dataset.source;
      html.style.scrollBehavior = previousScrollBehavior;
      html.classList.remove("film-on");
    };
  }, [mode, portrait, goTo, stepBy, cancelAuto]);

  /* ---------- the address follows the stop, so a reload or Back from a case study returns to it ---------- */
  useEffect(() => {
    if (mode === "boot") return;
    if (mode === "film") {
      const pending = pendingStopRef.current;
      if (pending === null) return;
      if (pending > 0) {
        // Still on the way to the stop the address asked for: do not overwrite it.
        if (active !== pending) return;
        pendingStopRef.current = -1;
      }
    }
    const timer = window.setTimeout(() => {
      const hash = active > 0 ? `#${STOPS[active].id}` : "";
      if (window.location.hash === hash) return;
      // replaceState, not a new history entry: Back still leaves the film in one step.
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [active, mode]);

  useEffect(() => () => audioRef.current?.dispose(), []);

  const toggleSound = () => {
    if (!audioRef.current) audioRef.current = new FilmAudio();
    if (sound) audioRef.current.stop();
    else void audioRef.current.start();
    setSound(!sound);
  };

  const nav = (index: number) => ({ onPrev: () => goTo(index - 1), onNext: () => goTo(index + 1) });
  const film = mode === "film";

  return (
    <div
      ref={rootRef}
      className={`film ${film ? "is-film" : ""} ${mode === "boot" ? "is-boot" : ""} ${revealed ? "is-revealed" : ""}`}
      style={{ "--units": timeline.totalUnits.toFixed(3) } as CSSProperties}
      data-stop={active}
    >
      <noscript><style>{".f-loader{display:none}"}</style></noscript>
      <a href="#remote-integrity" className="skip-link">Skip to the work</a>

      <div className="f-loader" aria-hidden="true">
        <span className="f-loader-mark">W/</span>
        <span className="f-loader-line"><i /></span>
        <span className="f-loader-text">Opening the hall</span>
      </div>

      <header className="f-top">
        <button type="button" className="f-wordmark" onClick={() => goTo(0)} aria-label="Back to the start">
          <span>W/</span> WALID HASAN
        </button>
        <div className="f-sector" aria-live="polite">
          <i />
          <span>{pad(active + 1)} / {pad(STOPS.length)}</span>
          <b>{STOPS[active].label}</b>
        </div>
        <nav className="f-nav" aria-label="Primary">
          <Link href="/work/">Index</Link>
          {film ? (
            <button type="button" onClick={toggleSound} aria-pressed={sound} className={sound ? "on" : ""}>
              <span className="f-eq" aria-hidden="true"><i /><i /><i /></span>Sound {sound ? "on" : "off"}
            </button>
          ) : null}
          <button type="button" className="f-menu-button" onClick={() => setMenu((open) => !open)} aria-expanded={menu}>
            {menu ? "Close" : "Sectors"}
          </button>
        </nav>
      </header>

      <div className={`f-menu ${menu ? "open" : ""}`}>
        {STOPS.map((stop, index) => (
          <button type="button" key={stop.id} className={index === active ? "on" : ""} onClick={() => goTo(index)}>
            <span>{pad(index + 1)}</span>{stop.label}
          </button>
        ))}
      </div>

      <nav className="f-rail" aria-label="Sectors">
        <span className="f-rail-track"><i ref={railFillRef} /></span>
        {STOPS.map((stop, index) => (
          <button
            type="button"
            key={stop.id}
            className={`${index === active ? "on" : ""} ${film && index > loaded ? "pending" : ""}`}
            onClick={() => goTo(index)}
            aria-label={`Go to ${stop.label}`}
            aria-current={index === active ? "step" : undefined}
          >
            <em>{stop.label}</em><span>{pad(index + 1)}</span>
          </button>
        ))}
      </nav>

      <div className="f-track" ref={trackRef}>
        <div className="f-stage">
          <img className="f-poster" ref={posterRef} src={manifest.stills[0].url} alt="" fetchPriority="high" style={stillStyle(0)} />
          <canvas className="f-canvas" ref={canvasRef} aria-hidden="true" />
          <div className="f-shade" aria-hidden="true" />

          {/* 01 — entry */}
          <section id="entry" className="f-stop f-hero" style={stillStyle(0)}>
            <div className="f-hero-copy">
              <p className="f-eyebrow"><span>01</span> Enter the system</p>
              <h1><span>Walid</span><span>Ibne Hasan</span></h1>
              <p className="f-role"><span>Backend &amp; Data Platform Engineer</span><i aria-hidden="true" /><b>Founder &amp; CEO, CodeNerve</b></p>
              <p className="f-hero-lines"><span>Data Platform Engineer at Remote Integrity</span><span>Python · FastAPI · PostgreSQL · AWS</span></p>
              <button type="button" className="f-enter" onClick={() => goTo(1)}>
                <span className="f-enter-ring" aria-hidden="true" />Enter<span aria-hidden="true"> →</span>
              </button>
            </div>
          </section>

          {/* profile captions during the first stretch */}
          <section className="f-captions" aria-label="Profile">
            <div className="f-caption left">
              <p className="f-eyebrow"><span>Profile</span> What I do</p>
              <h2>I build the layer between <em>raw data</em> and decisions.</h2>
              <p>{profile.intro}</p>
            </div>
            <div className="f-caption right">
              <div className="f-rolecard aqua">
                <span>Current engineering role</span>
                <h3>Data Platform Engineer</h3>
                <p>Production systems, PostgreSQL performance, regulatory ETL, AWS and secure multi-tenant delivery.</p>
                <b>Remote Integrity</b>
              </div>
              <div className="f-rolecard amber">
                <span>Company leadership</span>
                <h3>Founder &amp; CEO</h3>
                <p>Building a systems company for backend, data, automation, cloud and digital-product delivery.</p>
                <b>CodeNerve</b>
              </div>
            </div>
          </section>

          <section id="remote-integrity" className="f-stop" style={stillStyle(1)}><RemoteStation {...nav(1)} /></section>
          <section id="deltaflow" className="f-stop" style={stillStyle(2)}><DeltaStation {...nav(2)} /></section>
          <section id="codenerve" className="f-stop" style={stillStyle(3)}><CodeNerveStation {...nav(3)} /></section>
          <section id="automation" className="f-stop" style={stillStyle(4)}><AutomationStation {...nav(4)} onZoom={setZoom} /></section>
          <section id="ielts" className="f-stop" style={stillStyle(5)}><IeltsStation {...nav(5)} onZoom={setZoom} /></section>
          <section id="intelligence" className="f-stop" style={stillStyle(6)}><IntelligenceStation {...nav(6)} onZoom={setZoom} /></section>
          <section id="platforms" className="f-stop" style={stillStyle(7)}><PlatformsStation {...nav(7)} /></section>
          <section id="contact" className="f-stop f-contact" style={stillStyle(8)}>
            <ContactStation onPrev={() => goTo(LAST - 1)} onRestart={() => goTo(0)} />
          </section>

          <div className="f-hud" aria-hidden="true">
            <div className="f-hint">
              <span className="f-mouse"><i /></span>
              <span className="f-hint-d">Scroll to move · arrow keys jump between sectors</span>
              <span className="f-hint-m">Swipe up to move</span>
            </div>
            <div className="f-buffer" ref={(element) => { bufferRef.current = element; }} />
            <div className="f-meter"><span>Distance</span><b ref={(element) => { meterRef.current = element; }}>000 m</b></div>
          </div>
        </div>
      </div>

      <footer className="f-foot"><span>© 2026 Walid Ibne Hasan</span><span>Backend &amp; Data Platform Engineer · Founder &amp; CEO, CodeNerve</span></footer>
      <Lightbox zoom={zoom} onClose={() => setZoom(null)} />
    </div>
  );
}
