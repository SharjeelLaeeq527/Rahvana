"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { DashboardChapter, DashboardPathStep } from "@/lib/journey/dashboard/types";
import { CHAPTER_COLORS } from "./palette";

const W = 500;
const H = 268;
type Box = { x: number; y: number; w: number; h: number };
const FULL: Box = { x: 0, y: 0, w: W, h: H };

/** Names are drawn at the same angle, so they never touch while the dots are this far apart (px, perpendicular). */
const MIN_PERP_PX = 12.5;
const LABEL_MAX_CHARS = 30;

/** Corner points of the line: flat, rise, flat, rise ... from bottom-left to top-right. */
function cornerPoints(n: number): [number, number][] {
  // The top stretch sits near the top of the box (y 64 of 268) so the route fills
  // the card instead of leaving an empty band above it.
  if (n === 3) return [[36, 236], [186, 236], [316, 64], [460, 64]];
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = 36 + (424 * i) / Math.max(1, n);
    const rises = Math.floor((i + 1) / 2);
    const totalRises = Math.max(1, Math.floor((n + 1) / 2));
    pts.push([x, 236 - (172 * rises) / totalRises]);
  }
  return pts;
}

// ── Label placement (screen px, relative to the .jl box) ─────────────────────
type Rect = { x: number; y: number; w: number; h: number };
type Pt = [number, number];
type Size = { w: number; h: number };

/** Shortest a zoomed step name may be cut to before it is left to the dot's number. */
const MIN_STEP_LABEL_PX = 40;
/** Clear space kept around the line, dots and other labels. */
const LINE_PAD = 7;
const LABEL_PAD = 4;
const EDGE = 2;

function rectOverlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Does the segment p-q cross the rectangle grown by pad? (Liang-Barsky clip) */
function segmentHitsRect(p: Pt, q: Pt, r: Rect, pad: number): boolean {
  const [x0, y0] = p;
  const dx = q[0] - x0;
  const dy = q[1] - y0;
  const xmin = r.x - pad, xmax = r.x + r.w + pad, ymin = r.y - pad, ymax = r.y + r.h + pad;
  let t0 = 0, t1 = 1;
  const edges: [number, number][] = [[-dx, x0 - xmin], [dx, xmax - x0], [-dy, y0 - ymin], [dy, ymax - y0]];
  for (const [pp, qq] of edges) {
    if (pp === 0) {
      if (qq < 0) return false;
    } else {
      const t = qq / pp;
      if (pp < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return false;
    }
  }
  return true;
}

/** Keep a rectangle inside the box when it fits. */
function clampRect(r: Rect, bw: number, bh: number): Rect {
  return {
    ...r,
    x: Math.max(EDGE, Math.min(bw - r.w - EDGE, r.x)),
    y: Math.max(EDGE, Math.min(bh - r.h - EDGE, r.y)),
  };
}

/**
 * First candidate that touches nothing; otherwise the one that touches least.
 * Candidates are in order of preference and are clamped into the box first.
 */
function pickSpot(candidates: Rect[], segs: [Pt, Pt][], obstacles: Rect[], bw: number, bh: number): Rect {
  let best: Rect | null = null;
  let bestScore = Infinity;
  for (const raw of candidates) {
    const r = clampRect(raw, bw, bh);
    let score = 0;
    for (const [p, q] of segs) if (segmentHitsRect(p, q, r, LINE_PAD)) score += 1e6;
    for (const o of obstacles) score += rectOverlap(r, { x: o.x - LABEL_PAD, y: o.y - LABEL_PAD, w: o.w + 2 * LABEL_PAD, h: o.h + 2 * LABEL_PAD });
    if (score === 0) return r;
    if (score < bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best ?? clampRect(candidates[0], bw, bh);
}

/** Spots around an anchor point, nearest-feeling first. */
function spotsAround([x, y]: Pt, s: Size, gap: number, rising: boolean): Rect[] {
  const above = { x: x - s.w / 2, y: y - gap - s.h, w: s.w, h: s.h };
  const below = { x: x - s.w / 2, y: y + gap, w: s.w, h: s.h };
  const aboveLeft = { x: x - s.w - gap / 2, y: y - gap - s.h, w: s.w, h: s.h };
  const aboveRight = { x: x + gap / 2, y: y - gap - s.h, w: s.w, h: s.h };
  const belowLeft = { x: x - s.w - gap / 2, y: y + gap, w: s.w, h: s.h };
  const belowRight = { x: x + gap / 2, y: y + gap, w: s.w, h: s.h };
  const left = { x: x - gap - s.w, y: y - s.h / 2, w: s.w, h: s.h };
  const right = { x: x + gap, y: y - s.h / 2, w: s.w, h: s.h };
  // A line rising to the right leaves the upper-left and lower-right sides free.
  return rising
    ? [aboveLeft, belowRight, left, right, above, below, aboveRight, belowLeft]
    : [above, below, aboveLeft, aboveRight, belowLeft, belowRight, left, right];
}

interface Placed extends DashboardPathStep {
  x: number;
  y: number;
  seg: number;
  k: number;
  n: number;
}

export function JourneyLine({
  chapters,
  path,
  onOpenStep,
}: {
  chapters: DashboardChapter[];
  path: DashboardPathStep[];
  onOpenStep: (chapterIndex: number, stepIndex: number) => void;
}) {
  const K = useMemo(() => cornerPoints(chapters.length), [chapters.length]);
  const segOf = useMemo(() => new Map(chapters.map((c, i) => [c.index, i])), [chapters]);

  const placed = useMemo<Placed[]>(() => {
    const bySeg = new Map<number, DashboardPathStep[]>();
    path.forEach((p) => {
      const s = segOf.get(p.chapterIndex);
      if (s === undefined) return;
      bySeg.set(s, [...(bySeg.get(s) || []), p]);
    });
    const out: Placed[] = [];
    bySeg.forEach((steps, seg) => {
      const [a, b] = [K[seg], K[seg + 1]];
      steps.forEach((p, k) => {
        const f = (k + 1) / (steps.length + 1);
        out.push({ ...p, seg, k, n: steps.length, x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f });
      });
    });
    return out;
  }, [path, K, segOf]);

  const current = placed.find((p) => p.state === "current") || null;
  // A step can be opened once the user has reached it (done, or at / before the
  // current step). Later steps show their name but do not open.
  const currentPos = current ? placed.indexOf(current) : -1;
  const canOpen = (p: Placed) => p.state === "done" || currentPos < 0 || placed.indexOf(p) <= currentPos;
  const progress = useMemo(() => {
    if (current) return { seg: current.seg, x: current.x, y: current.y };
    const lastDone = [...placed].reverse().find((p) => p.state === "done");
    if (!lastDone) return null;
    return placed.every((p) => p.state === "done")
      ? { seg: chapters.length - 1, x: K[K.length - 1][0], y: K[K.length - 1][1] }
      : { seg: lastDone.seg, x: lastDone.x, y: lastDone.y };
  }, [current, placed, chapters.length, K]);

  // Real rendered size (the SVG letterboxes when the hero is short).
  const rootRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: W, h: H });
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth || W, h: el.clientHeight || H });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Zoom (animated viewBox) ────────────────────────────────────────────────
  const [box, setBox] = useState<Box>(FULL);
  const [focus, setFocus] = useState<number | null>(null);
  const raf = useRef<number | null>(null);
  const boxRef = useRef(box);
  boxRef.current = box;

  const animateTo = (t: Box) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setBox(t);
      return;
    }
    const from = { ...boxRef.current };
    const start = performance.now();
    const dur = 520;
    if (raf.current) cancelAnimationFrame(raf.current);
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setBox({
        x: from.x + (t.x - from.x) * e,
        y: from.y + (t.y - from.y) * e,
        w: from.w + (t.w - from.w) * e,
        h: from.h + (t.h - from.h) * e,
      });
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(
    () => () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    },
    []
  );

  const frameFor = (seg: number): Box => {
    const [a, b] = [K[seg], K[seg + 1]];
    const flat = a[1] === b[1];
    const dx = Math.abs(b[0] - a[0]);
    const dy = Math.abs(b[1] - a[1]);
    // Tight on the chapter; names need room above (flat) or to the lower right (rising).
    const w = Math.max(150, Math.min(W, flat ? dx + 60 : Math.max(dx + 110, (dy + 70) * (W / H))));
    const h = (w * H) / W;
    const cx = (a[0] + b[0]) / 2 + (flat ? 0 : w * 0.12);
    const cy = (a[1] + b[1]) / 2 + (flat ? -h * 0.2 : h * 0.06);
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  };
  const zoomTo = (seg: number) => {
    setFocus(seg);
    animateTo(frameFor(seg));
  };
  const reset = () => {
    setFocus(null);
    animateTo(FULL);
  };

  useEffect(() => {
    if (focus === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && reset();
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) reset();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  // ── Screen mapping ─────────────────────────────────────────────────────────
  const fit = Math.min(size.w / W, size.h / H);
  const offX = (size.w - W * fit) / 2;
  const offY = (size.h - H * fit) / 2;
  const toScreen = (x: number, y: number) => [
    offX + ((x - box.x) / box.w) * W * fit,
    offY + ((y - box.y) / box.h) * H * fit,
  ];
  const z = box.w / W; // user units per CSS px at fit 1: keeps strokes the same size while zooming
  const zoomed = focus !== null;
  const settled = focus !== null && Math.abs(box.w - frameFor(focus).w) < 1;

  const [hover, setHover] = useState<Placed | null>(null);

  // Rendered sizes of the HTML labels, measured after each render that can change
  // them, so placement works from real text widths.
  const els = useRef(new Map<string, HTMLElement>());
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const measureRef = (key: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(key, el);
    else els.current.delete(key);
  };

  // Names for the zoomed chapter, all at one angle, leaning away from the line:
  // up-right on flat stretches, down-right (perpendicular) on rising ones.
  // Parallel labels cannot overlap while the dots are MIN_PERP_PX apart
  // across the label direction; tighter than that, only numbers show.
  const labels = useMemo(() => {
    if (!zoomed || !settled || focus === null) return [];
    const steps = placed.filter((p) => p.seg === focus);
    if (steps.length === 0) return [];
    const [a, b] = [K[focus], K[focus + 1]];
    const lineDeg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    const flat = Math.abs(lineDeg) < 5;
    const deg = flat ? -42 : lineDeg + 90;
    const screen = steps.map((p) => toScreen(p.x, p.y));
    if (steps.length > 1) {
      const gap = Math.hypot(screen[1][0] - screen[0][0], screen[1][1] - screen[0][1]);
      const perp = gap * Math.abs(Math.sin(((deg - lineDeg) * Math.PI) / 180));
      if (perp < MIN_PERP_PX) return [];
    }
    // Each name may run only until it reaches the edge of the route area (the
    // chapter cards sit right below it), the zoom header above, or anything drawn
    // in its path: another dot, the current-step marker, a corner, another stretch
    // of the line, or the close button.
    const rad = (deg * Math.PI) / 180;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    const top = (sizes.jh?.h ?? 40) + 10;
    const fitNow = Math.min(size.w / W, size.h / H);
    // On-screen radius of each marker (markers are drawn at scale(z): r * fit on screen).
    const radiusOf = (p: Placed) => (p === current ? 13.5 : p.seg === focus ? 9.5 : 4.5) * fitNow;
    const circles: { c: Pt; r: number; p?: Placed }[] = [
      ...placed.map((p) => ({ c: toScreen(p.x, p.y) as Pt, r: radiusOf(p), p })),
      ...K.map((pt) => ({ c: toScreen(pt[0], pt[1]) as Pt, r: 12 * fitNow })),
      { c: [size.w - 25, 23] as Pt, r: 19 }, // close button
    ];
    const otherSegs = K.slice(0, -1)
      .map((pt, i) => [toScreen(pt[0], pt[1]) as Pt, toScreen(K[i + 1][0], K[i + 1][1]) as Pt] as [Pt, Pt])
      .filter((_, i) => i !== focus);
    const HALF = 6; // half the label's height (line-height 12px)
    const CLEAR = 3;
    // Where a ray from o along u first meets segment s, or Infinity.
    const rayHit = (o: Pt, [p, q]: [Pt, Pt]) => {
      const ex = q[0] - p[0];
      const ey = q[1] - p[1];
      const den = ux * ey - uy * ex;
      if (Math.abs(den) < 1e-9) return Infinity;
      const wx = p[0] - o[0];
      const wy = p[1] - o[1];
      const t = (wx * ey - wy * ex) / den;
      const s = (wx * uy - wy * ux) / den;
      return t >= 0 && s >= 0 && s <= 1 ? t : Infinity;
    };
    const room = (self: Placed, x: number, y: number) => {
      // Start just clear of the label's own marker (the current one is larger).
      const start = Math.max(13, radiusOf(self) + 4);
      const sx = x + start * ux;
      const sy = y + start * uy;
      const lim: number[] = [];
      if (ux > 1e-3) lim.push((size.w - 6 - sx) / ux);
      if (ux < -1e-3) lim.push((sx - 6) / -ux);
      if (uy > 1e-3) lim.push((size.h - 8 - sy) / uy);
      if (uy < -1e-3) lim.push((sy - top) / -uy);
      // Markers inside the label's band (its height plus clearance).
      for (const o of circles) {
        if (o.p === self) continue;
        const vx = o.c[0] - sx;
        const vy = o.c[1] - sy;
        const along = vx * ux + vy * uy;
        const across = Math.abs(vx * uy - vy * ux);
        if (along > -o.r && across < HALF + o.r + CLEAR) lim.push(along - o.r - CLEAR);
      }
      // Other stretches of the line, checked along the label's top, middle and bottom edges.
      for (const sg of otherSegs) {
        for (const off of [-HALF, 0, HALF]) {
          const t = rayHit([sx - uy * off, sy + ux * off], sg);
          if (t < Infinity) lim.push(t - 7);
        }
      }
      return { start, maxW: Math.max(0, Math.min(...lim)) };
    };
    return steps.map((p, i) => {
      const { start, maxW } = room(p, screen[i][0], screen[i][1]);
      return { p, x: screen[i][0], y: screen[i][1], deg, start, maxW: Math.floor(maxW) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomed, settled, focus, placed, box, size, sizes.jh?.h, current]);
  const showNumbers = zoomed && settled && labels.length === 0;

  const tip = hover || (zoomed && showNumbers ? current && current.seg === focus ? current : null : !zoomed ? current : null);

  const chapterSub = (c: DashboardChapter) =>
    c.status === "done" ? "Complete" : c.status === "upcoming" || c.status === "locked" ? "Upcoming" : `${c.done} of ${c.total} steps`;

  const isHereTip = !!tip && tip.state === "current" && !hover;
  const tipKey = tip ? (isHereTip ? "here" : `tip-${tip.chapterIndex}-${tip.stepIndex}`) : null;

  // Measure after any render that can change a label's text or which labels show.
  const chapterText = chapters.map((c) => `${c.title}|${chapterSub(c)}`).join("/");
  useLayoutEffect(() => {
    const next: Record<string, Size> = {};
    els.current.forEach((el, key) => {
      next[key] = { w: el.offsetWidth, h: el.offsetHeight };
    });
    setSizes((prev) => {
      const merged = { ...prev, ...next };
      const changed = Object.keys(next).some((k) => prev[k]?.w !== next[k].w || prev[k]?.h !== next[k].h);
      return changed ? merged : prev;
    });
  }, [chapterText, tipKey, zoomed, focus]);

  // Everything the labels must stay clear of: the line, its corner dots and the current dot.
  const screenSegs: [Pt, Pt][] = K.slice(0, -1).map((pt, i) => [toScreen(pt[0], pt[1]) as Pt, toScreen(K[i + 1][0], K[i + 1][1]) as Pt]);
  // Markers are drawn at scale(z), so their on-screen radius is r * fit at any zoom.
  const dotRect = (x: number, y: number, r: number): Rect => {
    const [sx, sy] = toScreen(x, y);
    return { x: sx - r * fit, y: sy - r * fit, w: 2 * r * fit, h: 2 * r * fit };
  };
  const dots: Rect[] = [
    ...K.map((pt) => dotRect(pt[0], pt[1], 12)),
    ...(current ? [dotRect(current.x, current.y, 16)] : []),
  ];

  const tipSpot = (t: Placed, s: Size, avoid: Rect[]): Rect => {
    const [sx, sy] = toScreen(t.x, t.y);
    const seg = K[t.seg] && K[t.seg + 1] ? K[t.seg][1] !== K[t.seg + 1][1] : false;
    return pickSpot(spotsAround([sx, sy], s, 18, seg), screenSegs, [...dots, ...avoid], size.w, size.h);
  };

  // 1. The "You are here" bubble on the overview (always shown, so it goes first).
  const hereSize = sizes.here;
  const hereRect = !zoomed && current && hereSize ? tipSpot(current, hereSize, []) : null;

  // 2. Chapter names, each near its own stretch of line, clear of everything above.
  const chapterRects: (Rect | null)[] = [];
  if (!zoomed) {
    const taken: Rect[] = hereRect ? [hereRect] : [];
    chapters.forEach((c, i) => {
      const s = sizes[`cl-${i}`];
      if (!s) {
        chapterRects.push(null);
        return;
      }
      const [a, b] = screenSegs[i];
      const rising = Math.abs(a[1] - b[1]) > 1;
      const along = [0.5, 0.35, 0.65, 0.2, 0.8];
      const cands = along.flatMap((t) => spotsAround([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], s, 12, rising));
      const r = pickSpot(cands, screenSegs, [...dots, ...taken], size.w, size.h);
      taken.push(r);
      chapterRects.push(r);
    });
  }

  // 3. Any other bubble (hover), clear of the chapter names too.
  const tipRect = !tip
    ? null
    : isHereTip
      ? hereRect ?? (sizes.here ? tipSpot(tip, sizes.here, []) : null)
      : sizes[tipKey!]
        ? tipSpot(tip, sizes[tipKey!], chapterRects.filter((r): r is Rect => !!r))
        : null;

  if (chapters.length === 0 || placed.length === 0) return <div className="jl" ref={rootRef} />;

  return (
    <div ref={rootRef} className={`jl${zoomed ? " zm" : ""}`}>
      {zoomed && (
        <div className="jh" ref={measureRef("jh")}>
          <b style={{ color: CHAPTER_COLORS[focus % CHAPTER_COLORS.length].col }}>{chapters[focus].title}</b>
          <small>
            {chapters[focus].done} of {chapters[focus].total} steps done, open any step you have reached
          </small>
        </div>
      )}
      <svg
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        role="img"
        aria-label={`Your journey: ${placed.filter((p) => p.state === "done").length} of ${placed.length} steps done`}
        onClick={(e) => {
          if (e.target === e.currentTarget && zoomed) reset();
        }}
      >
        {chapters.map((c, i) => {
          const [a, b] = [K[i], K[i + 1]];
          const col = CHAPTER_COLORS[i % CHAPTER_COLORS.length].col;
          const dim = zoomed && focus !== i ? 0.15 : 1;
          let doneTo: [number, number] | null = null;
          if (progress) {
            if (i < progress.seg) doneTo = b;
            else if (i === progress.seg) doneTo = [progress.x, progress.y];
          }
          return (
            <g key={c.index} opacity={dim}>
              <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--locked-a)" strokeWidth={9 * z} strokeLinecap="round" />
              {doneTo && <line x1={a[0]} y1={a[1]} x2={doneTo[0]} y2={doneTo[1]} stroke={col} strokeWidth={9 * z} strokeLinecap="round" />}
            </g>
          );
        })}

        {placed.map((p) => {
          if (p === current) return null;
          const inFocus = zoomed && p.seg === focus;
          const col = p.state === "next" ? "var(--mute)" : CHAPTER_COLORS[p.seg % CHAPTER_COLORS.length].col;
          const dim = zoomed && !inFocus ? 0.15 : 1;
          return (
            <g
              key={`${p.chapterIndex}-${p.stepIndex}`}
              className={`st${focus === p.seg && !canOpen(p) ? " na" : ""}`}
              opacity={dim}
              transform={`translate(${p.x} ${p.y}) scale(${z})`}
              onPointerEnter={() => setHover(p)}
              onPointerLeave={() => setHover(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (focus !== p.seg) zoomTo(p.seg);
                else if (canOpen(p)) onOpenStep(p.chapterIndex, p.stepIndex);
              }}
            >
              <circle r={10} fill="transparent" />
              {inFocus && settled ? (
                <>
                  <circle r={7.5} fill={p.state === "done" ? col : "var(--surface)"} stroke={col} strokeWidth={1.6} />
                  <text className="sn" y={2.6} textAnchor="middle" fontSize={7.5} fontWeight={700} fill={p.state === "done" ? "var(--surface)" : "var(--mute)"}>
                    {p.number}
                  </text>
                </>
              ) : (
                <circle className="b" r={3.1} fill="#fff" stroke={col} strokeOpacity={0.6} strokeWidth={1.2} />
              )}
            </g>
          );
        })}

        {K.map((pt, i) => {
          const dim = zoomed && i !== focus && i !== focus + 1 ? 0.15 : 1;
          return (
            <g key={`k${i}`} opacity={dim} transform={`translate(${pt[0]} ${pt[1]}) scale(${z})`} pointerEvents="none">
              {i === 0 ? (
                <circle r={8} fill={CHAPTER_COLORS[0].col} stroke="#fff" strokeWidth={3.5} />
              ) : i === K.length - 1 ? (
                <>
                  <circle r={11} fill="var(--ink)" stroke="var(--surface)" strokeWidth={3} />
                  <path d="M-3 -5V5M-3 -5h7l-2 2.5 2 2.5h-7" stroke="var(--surface)" strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </>
              ) : (
                <circle r={9.5} fill="var(--surface)" stroke="var(--ink)" strokeWidth={3.6} />
              )}
            </g>
          );
        })}

        {current && (
          <g
            className="st"
            opacity={zoomed && focus !== current.seg ? 0.15 : 1}
            transform={`translate(${current.x} ${current.y}) scale(${z})`}
            onPointerEnter={() => setHover(current)}
            onPointerLeave={() => setHover(null)}
            onClick={(e) => {
              e.stopPropagation();
              if (focus === current.seg) onOpenStep(current.chapterIndex, current.stepIndex);
              else zoomTo(current.seg);
            }}
          >
            <circle r={16} fill="transparent" />
            <circle className="pu" r={10} fill="none" stroke={CHAPTER_COLORS[current.seg % CHAPTER_COLORS.length].col} strokeWidth={2} />
            <circle r={11} fill="#fff" stroke={CHAPTER_COLORS[current.seg % CHAPTER_COLORS.length].col} strokeWidth={4.5} />
            {zoomed && settled ? (
              <text y={3} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={CHAPTER_COLORS[current.seg % CHAPTER_COLORS.length].col}>
                {current.number}
              </text>
            ) : (
              <circle r={4} fill={CHAPTER_COLORS[current.seg % CHAPTER_COLORS.length].col} />
            )}
          </g>
        )}
      </svg>

      {/* Chapter labels on the overview */}
      {!zoomed &&
        chapters.map((c, i) => {
          const r = chapterRects[i];
          return (
            <button
              key={`l${c.index}`}
              ref={measureRef(`cl-${i}`)}
              type="button"
              className="cl"
              style={{
                left: r ? r.x : 0,
                top: r ? r.y : 0,
                // Hidden for the one frame before its size is known.
                visibility: r ? undefined : "hidden",
                color: CHAPTER_COLORS[i % CHAPTER_COLORS.length].col,
              }}
              onClick={() => zoomTo(i)}
              title="Zoom into this chapter"
            >
              <b>{c.title}</b>
              <small>{chapterSub(c)}</small>
            </button>
          );
        })}

      {/* Step names in the zoomed chapter: alternate rows, never overlapping */}
      {labels.map(({ p, x, y, deg, start, maxW }) => {
        // No room for a readable name: the dot keeps its number and the hover bubble.
        if (maxW < MIN_STEP_LABEL_PX) return null;
        const text = p.name.length > LABEL_MAX_CHARS ? p.name.slice(0, LABEL_MAX_CHARS - 1).trimEnd() + "." : p.name;
        const style = { left: x, top: y, maxWidth: maxW, transform: `rotate(${deg}deg) translate(${start}px, -50%)` };
        const lock = p.lock ? " lk" : "";
        // Not reached yet: readable, but not a link.
        return canOpen(p) ? (
          <button
            key={`n${p.chapterIndex}-${p.stepIndex}`}
            type="button"
            className={`sl2 ${p.state}${lock}`}
            style={style}
            onClick={() => onOpenStep(p.chapterIndex, p.stepIndex)}
            title={p.lock ? `${p.name} (needs ${planName(p.lock.requiredPlan)})` : p.name}
          >
            {text}
          </button>
        ) : (
          <span key={`n${p.chapterIndex}-${p.stepIndex}`} className={`sl2 ${p.state} na${lock}`} style={style} title={p.name}>
            {text}
          </span>
        );
      })}

      {tip &&
        (() => {
          const [sx, sy] = toScreen(tip.x, tip.y);
          if (sx < -10 || sx > size.w + 10 || sy < 0 || sy > size.h) return null;
          const isHere = isHereTip;
          const ch = chapters[tip.seg];
          return (
            <div
              key={tipKey!}
              ref={measureRef(tipKey!)}
              className={`jt on${isHere ? " dk" : ""}`}
              style={{
                left: tipRect ? tipRect.x : 0,
                top: tipRect ? tipRect.y : 0,
                visibility: tipRect ? undefined : "hidden",
              }}
            >
              {isHere ? (
                <>
                  <b>You are here, step {tip.number}</b>
                  <small>{tip.name}</small>
                </>
              ) : (
                <>
                  <b>{tip.name}</b>
                  <small>
                    Step {tip.number} of {tip.n}, {ch?.title}, {tip.state === "done" ? "done" : tip.state === "current" ? "you are here" : "upcoming"}
                  </small>
                  {tip.lock ? (
                    <small className="jt-l">Needs the {planName(tip.lock.requiredPlan)} plan</small>
                  ) : !canOpen(tip) ? (
                    <small className="jt-l">Opens when you reach it</small>
                  ) : null}
                </>
              )}
            </div>
          );
        })()}

      {zoomed && (
        <button type="button" className="jx" aria-label="Zoom out" onClick={reset}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}

function planName(plan: string) {
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}
