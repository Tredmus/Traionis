"use client";

import { useEffect, useRef } from "react";

import { ZONE_ATMOSPHERE, type ZoneId } from "@/lib/depth";
import { canvasHasGpu } from "@/lib/gpu";
import {
  SHAFT_BLUR,
  SHAFT_COLUMNS,
  shaftBob,
  shaftColumn,
  shaftElapsed,
  shaftEntryDrift,
  shaftPendulum,
  shaftShimmer,
} from "@/lib/shafts";

/**
 * The medium.
 *
 * Each band renders its own atmosphere: light shafts from above, suspended
 * particulate, pressure darkening, and - in the deepest bands - a pool of
 * artificial light. Together they are what makes the descent legible as a
 * descent rather than as a set of coloured rectangles.
 *
 * Cost discipline, because this runs behind real content:
 *  - The canvas is a window onto the band, not the band. A band can be four
 *    viewports tall, and a canvas that size is ~100MB of backing store that
 *    every frame clears, lights and vignettes in full to show one screen of
 *    it. The window is the viewport plus a margin above and below, moved down
 *    the band with a transform and painted in band coordinates. It only moves
 *    when the viewport nears its edge, and it moves in the same frame it
 *    repaints, so the content always scrolls with the page.
 *  - Each shaft is baked once per resize into a small texture (quarter
 *    scale) and blurred there. A 38px blur holds no detail finer than that,
 *    so the texture is upscaled on draw with no visible loss. Baked at full
 *    size and full band height, the blur alone stalled first load for
 *    seconds and held hundreds of MB.
 *  - Redraws at ~30fps. Motes drift a few px a second and the shafts swing
 *    over many seconds; nothing here gains from the display's full rate.
 *  - Desktop paints at 1x. Shafts and lamp are soft by nature, and the
 *    particulate is meant to read as soft specks, not as sharp dots.
 *  - Gradients for the vignette, lamp and bottom fade are built once per
 *    resize and cached.
 *  - Nothing is built until a band first comes near the viewport, and only
 *    bands near it animate.
 *  - prefers-reduced-motion paints static frames and never runs a loop; the
 *    window is repainted only when scrolling moves it. So does a browser that
 *    paints canvases without a GPU (see lib/gpu.ts), and every browser until
 *    that check answers.
 */

/** Fraction of a viewport the window extends above and below it. */
const OVERSCAN = 0.25;
/** Shaft texture pixels per CSS px. */
const SPRITE_SCALE = 0.25;
/** ~30fps, with room for a 60Hz frame that lands a little early. */
const MIN_FRAME_GAP = 28;
/** The bottom of the band fades out from here (fraction of its height). */
const FADE_FROM = 0.84;

let canvasFilterSupport: boolean | null = null;

/**
 * Safari ignores `ctx.filter` (the property is missing or a no-op), which
 * leaves the shafts as hard-edged wedges. Test it by blurring one pixel and
 * checking that its neighbour picked some up.
 */
function supportsCanvasFilter(): boolean {
  if (canvasFilterSupport !== null) return canvasFilterSupport;
  const probe = document.createElement("canvas");
  probe.width = 5;
  probe.height = 5;
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  if (!pctx || !("filter" in pctx)) return (canvasFilterSupport = false);
  pctx.filter = "blur(1px)";
  pctx.fillRect(2, 2, 1, 1);
  canvasFilterSupport = pctx.getImageData(1, 2, 1, 1).data[3] > 0;
  return canvasFilterSupport;
}

/**
 * Blur without `ctx.filter`: halve the image repeatedly, then scale it back
 * up in the same steps with smoothing. Each round trip widens the soft edge;
 * about log2(2.4 * blur) rounds lands close to a Gaussian of that radius.
 */
function softenInPlace(target: HTMLCanvasElement, blur: number) {
  const steps = Math.max(1, Math.round(Math.log2(blur * 2.4)));
  const levels: HTMLCanvasElement[] = [target];
  for (let i = 1; i <= steps; i += 1) {
    const prev = levels[i - 1];
    const next = document.createElement("canvas");
    next.width = Math.max(1, Math.ceil(prev.width / 2));
    next.height = Math.max(1, Math.ceil(prev.height / 2));
    const nctx = next.getContext("2d");
    if (!nctx) return;
    nctx.imageSmoothingEnabled = true;
    nctx.imageSmoothingQuality = "high";
    nctx.drawImage(prev, 0, 0, next.width, next.height);
    levels.push(next);
  }
  for (let i = steps - 1; i >= 0; i -= 1) {
    const dest = levels[i];
    const dctx = dest.getContext("2d");
    if (!dctx) return;
    dctx.clearRect(0, 0, dest.width, dest.height);
    dctx.imageSmoothingEnabled = true;
    dctx.imageSmoothingQuality = "high";
    dctx.drawImage(levels[i + 1], 0, 0, dest.width, dest.height);
  }
}

interface AtmosphereProps {
  zone: ZoneId;
  className?: string;
}

interface Mote {
  x: number;
  y: number;
  r: number;
  /** Vertical drift, px/s. Positive sinks; negative rises (bubbles). */
  speed: number;
  sway: number;
  swaySpeed: number;
  phase: number;
  alpha: number;
  twinkle: number;
}

interface ShaftSprite {
  canvas: HTMLCanvasElement;
  /** X in the texture where the beam's top centre sits, CSS px. */
  anchorX: number;
  /** The texture's footprint in the band, CSS px. */
  drawW: number;
  drawH: number;
  /** Rest entry X in the band. */
  originX: number;
  index: number;
}

export function Atmosphere({ zone, className = "" }: AtmosphereProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const config = ZONE_ATMOSPHERE[zone];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;

    /** The band, CSS px. Everything is drawn in these coordinates. */
    let bandW = 0;
    let bandH = 0;
    /** Backing-store pixels per CSS px. */
    let res = 1;
    /** The window: its height, and where its top sits in the band. CSS px. */
    let winH = 0;
    let winTop = -1;
    let margin = 0;
    let built = false;

    let motes: Mote[] = [];
    let shaftSprites: ShaftSprite[] = [];
    let vignette: CanvasGradient | null = null;
    let lamp: CanvasGradient | null = null;
    let fade: CanvasGradient | null = null;

    let raf = 0;
    let running = false;
    let visible = false;
    /** Held until canvasHasGpu() says yes; never set without a GPU. */
    let motionAllowed = false;
    let disposed = false;
    let last = performance.now();
    let lastDraw = Number.NEGATIVE_INFINITY;

    /**
     * One blurred sprite per column. Drawn each frame with a rotate around the
     * surface entry so the beam pendulums - bottoms swing, tops mostly hold.
     */
    function buildShafts() {
      shaftSprites = [];
      if (config.shafts <= 0) return;

      const s = SPRITE_SCALE;
      const blur = SHAFT_BLUR;
      const native = supportsCanvasFilter();
      for (let i = 0; i < SHAFT_COLUMNS; i += 1) {
        const col = shaftColumn(i, bandW);
        const leanAbs = Math.abs(col.lean);
        const bottomHalf = col.spread * 2.4 + leanAbs;
        const halfW = Math.ceil(
          Math.max(col.spread, bottomHalf) + blur * 2 + bandW * 0.05,
        );
        const off = document.createElement("canvas");
        off.width = Math.max(1, Math.ceil(halfW * 2 * s));
        off.height = Math.max(1, Math.ceil(bandH * s));
        const octx = off.getContext("2d");
        if (!octx) continue;

        // Built straight in texture pixels: the blur radius has to be in the
        // same space as the shape it softens.
        const ax = halfW * s;
        const h = off.height;
        const gradient = octx.createLinearGradient(0, 0, 0, h);
        gradient.addColorStop(0, config.shaftColor);
        gradient.addColorStop(0.55, config.shaftColor.replace(/[\d.]+\)$/, "0.06)"));
        gradient.addColorStop(1, "rgb(0 0 0 / 0)");

        if (native) octx.filter = `blur(${blur * s}px)`;
        octx.fillStyle = gradient;
        octx.beginPath();
        octx.moveTo(ax - col.spread * s, 0);
        octx.lineTo(ax + col.spread * s, 0);
        octx.lineTo(ax + (col.spread * 2.4 + col.lean) * s, h);
        octx.lineTo(ax + (col.lean - col.spread * 2.4) * s, h);
        octx.closePath();
        octx.fill();
        if (native) octx.filter = "none";
        else softenInPlace(off, blur * s);

        shaftSprites.push({
          canvas: off,
          anchorX: halfW,
          drawW: off.width / s,
          drawH: off.height / s,
          originX: col.originX,
          index: i,
        });
      }
    }

    function buildGradients() {
      if (config.vignette > 0) {
        vignette = ctx!.createRadialGradient(
          bandW * 0.5,
          bandH * 0.42,
          Math.min(bandW, bandH) * 0.16,
          bandW * 0.5,
          bandH * 0.5,
          Math.max(bandW, bandH) * 0.78,
        );
        vignette.addColorStop(0, "rgb(0 0 0 / 0)");
        vignette.addColorStop(1, config.vignetteColor);
      } else {
        vignette = null;
      }

      if (config.lamp > 0) {
        lamp = ctx!.createRadialGradient(
          bandW * 0.5,
          bandH * 0.34,
          0,
          bandW * 0.5,
          bandH * 0.34,
          Math.max(bandW, bandH) * 0.48,
        );
        lamp.addColorStop(0, config.lampColor);
        lamp.addColorStop(1, "rgb(0 0 0 / 0)");
      } else {
        lamp = null;
      }

      // Shafts and particulate are strongest at the top of a band and must not
      // be sliced off at the bottom edge - a hard clip reads as a cut, not as
      // depth. The top edge is handled by the incoming band's blend overlay
      // instead, so light entering from above keeps its full strength.
      fade = ctx!.createLinearGradient(0, bandH * FADE_FROM, 0, bandH);
      fade.addColorStop(0, "rgb(0 0 0 / 0)");
      fade.addColorStop(1, "rgb(0 0 0)");
    }

    function seedMotes() {
      if (config.motes <= 0) {
        motes = [];
        return;
      }

      const area = bandW * bandH;
      const base = Math.round((area / 22000) * config.motes);
      const count = Math.min(coarse ? 110 : 260, Math.max(16, coarse ? base * 0.55 : base));

      motes = Array.from({ length: count }, (_, i) => {
        // A few rise - bubbles / lift - so the field isn't only sinking dust.
        const rises = i % 7 === 0 && config.drift > 0;
        return {
          x: Math.random() * bandW,
          y: Math.random() * bandH,
          r: 0.55 + Math.random() * 1.9,
          speed: rises
            ? -(0.4 + Math.random() * 0.9) * config.drift
            : (0.4 + Math.random() * 1.15) * config.drift,
          sway: 6 + Math.random() * 22,
          swaySpeed: 0.18 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.22 + Math.random() * 0.78,
          twinkle: Math.random() > 0.55 ? 0.2 + Math.random() * 0.45 : 0,
        };
      });
    }

    /** Size to the band and the viewport. False when there is nothing to draw into. */
    function layout(): boolean {
      const rect = wrap!.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;

      const nextW = Math.round(rect.width);
      const nextH = Math.round(rect.height);
      const nextRes = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1);
      const vh = window.innerHeight;
      margin = Math.round(vh * OVERSCAN);
      const wantH = Math.min(nextH, vh + margin * 2);

      const bandChanged = nextW !== bandW || nextH !== bandH;
      // Phones change innerHeight as the URL bar slides. Reallocate only when
      // the window is too short for the viewport, or much taller than needed.
      const resize =
        bandChanged || nextRes !== res || wantH > winH || wantH < winH * 0.8;

      bandW = nextW;
      bandH = nextH;
      res = nextRes;

      if (resize) {
        winH = wantH;
        canvas!.width = Math.max(1, Math.round(bandW * res));
        canvas!.height = Math.max(1, Math.round(winH * res));
        canvas!.style.width = `${bandW}px`;
        canvas!.style.height = `${winH}px`;
        winTop = -1;
      }

      if (bandChanged) {
        buildShafts();
        buildGradients();
        seedMotes();
      }
      return true;
    }

    /** Keep the window over the viewport. True when it moved and must repaint. */
    function place(): boolean {
      const viewTop = -wrap!.getBoundingClientRect().top;
      const vh = window.innerHeight;
      const maxTop = Math.max(0, bandH - winH);
      const slack = margin * 0.5;
      const covered =
        winTop >= 0 &&
        (winTop <= 0 || viewTop >= winTop + slack) &&
        (winTop >= maxTop || viewTop + vh <= winTop + winH - slack);
      if (covered) return false;

      const next = Math.min(maxTop, Math.max(0, Math.round(viewTop - margin)));
      if (next === winTop) return false;
      winTop = next;
      canvas!.style.transform = `translate3d(0, ${next}px, 0)`;
      return true;
    }

    function draw(now: number) {
      if (winTop < 0) return;
      const elapsed = reduced ? 0 : shaftElapsed(now);
      const dt = reduced ? 0 : Math.min((now - last) / 1000, 0.05);
      last = now;
      lastDraw = now;

      const top = winTop;
      const bottom = winTop + winH;
      ctx!.setTransform(res, 0, 0, res, 0, -top * res);
      ctx!.clearRect(0, top, bandW, winH);

      // Light from above - each column pendulums on its own clock.
      if (shaftSprites.length > 0) {
        const shimmer = reduced ? 1 : shaftShimmer(elapsed);
        const bob = reduced ? 0 : shaftBob(elapsed, bandH);
        ctx!.globalAlpha = config.shafts * shimmer;
        for (const shaft of shaftSprites) {
          const angle = reduced ? 0 : shaftPendulum(shaft.index, elapsed);
          const drift = reduced ? 0 : shaftEntryDrift(shaft.index, elapsed, bandW);
          ctx!.save();
          ctx!.translate(shaft.originX + drift, bob);
          ctx!.rotate(angle);
          ctx!.drawImage(shaft.canvas, -shaft.anchorX, 0, shaft.drawW, shaft.drawH);
          ctx!.restore();
        }
        ctx!.globalAlpha = 1;
      }

      // Artificial light, beneath the particulate so motes read as lit.
      if (lamp) {
        ctx!.globalAlpha = config.lamp;
        ctx!.fillStyle = lamp;
        ctx!.fillRect(0, top, bandW, winH);
        ctx!.globalAlpha = 1;
      }

      // Suspended particulate - drifts, sways, and a few twinkle. Every mote
      // moves; only those inside the window are drawn.
      if (motes.length > 0) {
        ctx!.fillStyle = config.moteColor;
        for (const mote of motes) {
          if (!reduced) {
            mote.y += mote.speed * dt;
            mote.x += Math.sin(elapsed * 0.12 + mote.phase) * mote.speed * 0.08 * dt;
            if (mote.speed >= 0 && mote.y - mote.r > bandH) {
              mote.y = -mote.r;
              mote.x = Math.random() * bandW;
            } else if (mote.speed < 0 && mote.y + mote.r < 0) {
              mote.y = bandH + mote.r;
              mote.x = Math.random() * bandW;
            }
            if (mote.x < -mote.sway) mote.x = bandW + mote.sway;
            if (mote.x > bandW + mote.sway) mote.x = -mote.sway;
          }
          if (mote.y + mote.r < top || mote.y - mote.r > bottom) continue;

          const x = mote.x + Math.sin(elapsed * mote.swaySpeed + mote.phase) * mote.sway;
          let alpha = mote.alpha;
          if (!reduced && mote.twinkle > 0) {
            const pulse = 0.5 + 0.5 * Math.sin(elapsed * (1.1 + mote.twinkle) + mote.phase);
            alpha *= 0.65 + mote.twinkle * pulse;
          }
          ctx!.globalAlpha = Math.min(1, alpha);
          ctx!.beginPath();
          ctx!.arc(x, mote.y, mote.r, 0, Math.PI * 2);
          ctx!.fill();
        }
        ctx!.globalAlpha = 1;
      }

      // Pressure closing in.
      if (vignette) {
        ctx!.fillStyle = vignette;
        ctx!.fillRect(0, top, bandW, winH);
      }

      // Bottom of the band: fade everything out, as a mask on the wrapper did.
      const fadeTop = bandH * FADE_FROM;
      if (fade && bottom > fadeTop) {
        const from = Math.max(top, fadeTop);
        ctx!.globalCompositeOperation = "destination-out";
        ctx!.fillStyle = fade;
        ctx!.fillRect(0, from, bandW, bottom - from);
        ctx!.globalCompositeOperation = "source-over";
      }
    }

    function loop(now: number) {
      const moved = place();
      if (moved || now - lastDraw >= MIN_FRAME_GAP) draw(now);
      raf = requestAnimationFrame(loop);
    }

    function startLoop() {
      if (running || reduced || !motionAllowed) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }

    function stopLoop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    /** Lay out, place the window and paint now. */
    function refresh() {
      if (!layout()) return;
      built = true;
      place();
      draw(performance.now());
    }

    function onVisibility() {
      if (document.hidden) stopLoop();
      else if (visible && built) startLoop();
    }

    function onResize() {
      if (built) refresh();
    }

    // Without a loop (reduced motion, no GPU, or not yet known), scrolling is
    // what moves the window.
    function onScroll() {
      if (visible && built && !running && place()) draw(performance.now());
    }

    // Built on first approach, then animated only while near the viewport.
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visible = entry.isIntersecting;
          if (!visible) {
            stopLoop();
            continue;
          }
          if (!built) refresh();
          else if (place()) draw(performance.now());
          if (built && !document.hidden) startLoop();
        }
      },
      { threshold: 0, rootMargin: "25% 0px" },
    );
    io.observe(wrap);

    const resizeObserver = new ResizeObserver(() => {
      if (built) refresh();
    });
    resizeObserver.observe(wrap);

    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    canvasHasGpu().then((gpu) => {
      if (disposed || !gpu) return;
      motionAllowed = true;
      if (visible && built && !document.hidden) startLoop();
    });

    return () => {
      disposed = true;
      stopLoop();
      resizeObserver.disconnect();
      io.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [zone]);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`.trim()}
    >
      <canvas ref={canvasRef} className="absolute left-0 top-0 block" />
    </div>
  );
}
