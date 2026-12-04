// Atrium "14 · Binder" Liquid Tab Physics Engine
// Exact 1/240s fixed-step asymmetric edge springs, width-coupled height crouch,
// 56-node 1D shallow-water ripple wave, hover lean anticipation, arrival bounce,
// horizontal panel shift (P), and auto-sleeping zero-leak scheduler.

import { Motion } from '../../../utils/atriumSprings';

const DT = 1 / 240;
const BASE_ZETA = 0.618; // 1 / phi
const WAVE_NODES = 56;
const HK = 520; // Leading-edge stiffness
const TK = 170; // Trailing-edge stiffness

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

export const BINDER_PY = 46; // Tab row height (px)
export const BINDER_DEFAULT_PH = 150; // Fallback height when wrapping header-only strip (px)
export const BINDER_RP = 16; // Outer rounded corner radius of the black binder page (px)
export const BINDER_F0 = 11; // Outward concave fillet radius (px)
export const BINDER_R = 9; // Raised tab top corner radius (px)
export const BINDER_TOP0 = 4; // Top headroom above raised tab (px)

interface BinderSpring {
  x: number;
  v: number;
  t: number;
  k: number;
  z: number | null;
}

function makeSpring(x: number, k: number, z?: number): BinderSpring {
  return { x, v: 0, t: x, k, z: z === undefined ? null : z };
}

function stepSpring(s: BinderSpring, dt: number, zeta: number) {
  const z = Motion.isReduced || Motion.tier !== 'full' ? 1 : s.z === null ? zeta : s.z;
  const c = 2 * z * Math.sqrt(s.k);
  s.v += (s.k * (s.t - s.x) - c * s.v) * dt;
  s.x += s.v * dt;
}

function isCalmSpring(s: BinderSpring, posTol = 0.02, velTol = 0.3): boolean {
  return Math.abs(s.t - s.x) < posTol && Math.abs(s.v) < velTol;
}

function snapSpring(s: BinderSpring) {
  s.x = s.t;
  s.v = 0;
}

export interface TabRect {
  x: number;
  w: number;
}

export class BinderTabsController {
  wrap: HTMLElement;
  svg: SVGSVGElement;
  bodyPath: SVGPathElement;
  lyA: HTMLElement;
  lyB: HTMLElement;
  lyC: HTMLElement;
  tA: HTMLElement[] = [];
  tB: HTMLElement[] = [];
  tC: HTMLButtonElement[] = [];
  panelEl: HTMLElement | null = null;

  idx = 0;
  old = 0;
  dir = 1;
  hov = -1;
  vis = true;
  sleep = true;

  private W = 0;
  private PH = BINDER_DEFAULT_PH;
  private rects: TabRect[] = [];
  private armed = false;
  private prevErr = 0;

  private h = new Float32Array(WAVE_NODES);
  private hv = new Float32Array(WAVE_NODES);

  private L = makeSpring(0, HK);
  private R = makeSpring(0, HK);
  private P = makeSpring(0, 260, 0.6);
  private lift: BinderSpring[] = [];

  private lastD = '';
  private lastLyAClip = '';
  private lastLyBClip = '';
  private lastPanelKey = '';
  private lastLiftTr: string[] = [];
  private willChangeActive = false;

  constructor(
    wrap: HTMLElement,
    svg: SVGSVGElement,
    bodyPath: SVGPathElement,
    lyA: HTMLElement,
    lyB: HTMLElement,
    lyC: HTMLElement,
    initialIndex: number
  ) {
    this.wrap = wrap;
    this.svg = svg;
    this.bodyPath = bodyPath;
    this.lyA = lyA;
    this.lyB = lyB;
    this.lyC = lyC;
    this.idx = Math.max(0, initialIndex);
    this.old = this.idx;
  }

  setPanelElement(el: HTMLElement | null) {
    if (this.panelEl && this.panelEl !== el) {
      this.panelEl.style.transform = '';
      this.panelEl.style.opacity = '';
      this.panelEl.style.willChange = '';
    }
    this.panelEl = el;
    this.lastPanelKey = '';
  }

  bindLayers(tA: HTMLElement[], tB: HTMLElement[], tC: HTMLButtonElement[]) {
    this.tA = tA;
    this.tB = tB;
    this.tC = tC;
    this.lift = tC.map(() => makeSpring(0, 300, 0.45));
    this.lastLiftTr = new Array(tC.length).fill('');
  }

  measure(): boolean {
    const W = this.wrap.offsetWidth;
    const H = this.wrap.offsetHeight || BINDER_PY + BINDER_DEFAULT_PH;
    if (!W || !H || this.tC.length === 0) return false;

    const wrapRect = this.wrap.getBoundingClientRect();
    if (!wrapRect.width) return false;

    this.W = W;
    this.PH = Math.max(BINDER_RP * 2 + 4, H - BINDER_PY);
    this.rects = this.tC.map((b) => {
      const br = b.getBoundingClientRect();
      return {
        x: br.left - wrapRect.left,
        w: br.width,
      };
    });

    this.svg.setAttribute('width', fmt(W));
    this.svg.setAttribute('height', fmt(BINDER_PY + this.PH));
    this.idx = clamp(this.idx, 0, Math.max(0, this.rects.length - 1));
    return true;
  }

  syncImmediate() {
    if (!this.measure()) return;
    this.snap();
    this.draw();
  }

  setIndex(nextIdx: number, animate: boolean) {
    const n = this.rects.length;
    if (n === 0) {
      this.idx = Math.max(0, nextIdx);
      return;
    }
    const clamped = clamp(nextIdx, 0, n - 1);
    if (clamped === this.idx) return;

    this.old = this.idx;
    this.idx = clamped;

    const nextRect = this.rects[this.idx];
    const oldRect = this.rects[this.old] || nextRect;
    this.dir = nextRect.x >= oldRect.x ? 1 : -1;

    if (animate && !Motion.isReduced && Motion.tier !== 'off') {
      this.R.k = this.dir > 0 ? HK : TK;
      this.L.k = this.dir > 0 ? TK : HK;
      const head = this.dir > 0 ? this.R : this.L;
      const ht = this.dir > 0 ? nextRect.x + nextRect.w : nextRect.x;
      this.prevErr = head.x - ht;
      this.armed = true;

      // Binder P spring horizontal panel slide
      this.P.x = this.dir * 24;
      this.P.v = 0;
      this.P.t = 0;

      wakeBinderBody(this);
    } else {
      this.snap();
      this.draw();
    }
  }

  setHover(hovIdx: number) {
    if (this.hov === hovIdx) return;
    this.hov = hovIdx;
    if (!Motion.isReduced && Motion.tier !== 'off') {
      wakeBinderBody(this);
    }
  }

  private hAt(x: number): number {
    if (this.W <= 0) return 0;
    const c = clamp((x / this.W) * (WAVE_NODES - 1), 0, WAVE_NODES - 1);
    const i = Math.floor(c);
    const fr = c - i;
    const a = this.h[i];
    const b = this.h[Math.min(WAVE_NODES - 1, i + 1)];
    return a + (b - a) * fr;
  }

  private poke(x: number, amp: number, width: number) {
    if (this.W <= 0) return;
    const c = (x / this.W) * (WAVE_NODES - 1);
    for (let i = 0; i < WAVE_NODES; i++) {
      const d = (i - c) / width;
      this.hv[i] += amp * Math.exp(-d * d);
    }
  }

  tick(dt: number) {
    const g = this.rects[this.idx];
    if (!g) return;

    for (let i = 0; i < this.lift.length; i++) {
      stepSpring(this.lift[i], dt, BASE_ZETA);
    }

    let lt = g.x;
    let rt = g.x + g.w;
    if (this.hov >= 0 && this.hov !== this.idx && this.rects[this.hov]) {
      const hg = this.rects[this.hov];
      if (hg.x > g.x) rt += 6;
      else lt -= 6;
    }

    this.L.t = lt;
    this.R.t = rt;
    stepSpring(this.L, dt, BASE_ZETA);
    stepSpring(this.R, dt, BASE_ZETA);
    stepSpring(this.P, dt, BASE_ZETA);

    const head = this.dir >= 0 ? this.R : this.L;
    const err = head.x - head.t;

    if (this.armed && this.prevErr * err <= 0 && Math.abs(head.v) > 120) {
      this.armed = false;
      this.poke(head.x, clamp(Math.abs(head.v) * 0.05, 10, 55), 2.6);
      if (this.lift[this.idx]) {
        this.lift[this.idx].v += 30;
      }
    }
    this.prevErr = err;

    if (Math.abs(head.v) > 60 && this.W > 0) {
      const c = clamp((head.x / this.W) * (WAVE_NODES - 1), 0, WAVE_NODES - 1);
      const k = clamp(head.v, -900, 900) * 0.7 * dt;
      for (let i = 0; i < WAVE_NODES; i++) {
        const d = (i - c) / 3;
        this.hv[i] += k * 0.12 * Math.exp(-d * d);
      }
    }

    // 56-node 1D shallow-water ripple wave PDE
    const h = this.h;
    const hv = this.hv;
    for (let i = 0; i < WAVE_NODES; i++) {
      const l = i > 0 ? h[i - 1] : 0;
      const r = i < WAVE_NODES - 1 ? h[i + 1] : 0;
      hv[i] += (-150 * h[i] - 6 * hv[i] + 520 * (l + r - 2 * h[i])) * dt;
    }
    for (let i = 0; i < WAVE_NODES; i++) {
      h[i] = clamp(h[i] + hv[i] * dt, -7, 7);
    }
  }

  draw() {
    const W = this.W;
    const g = this.rects[this.idx];
    if (!W || !g) return;

    const PY = BINDER_PY;
    const PH = this.PH;
    const f0 = BINDER_F0;
    const r = BINDER_R;
    const rp = BINDER_RP;
    const top0 = BINDER_TOP0;

    const Lc = Math.max(this.L.x, rp + f0);
    const Rc = Math.min(this.R.x, W - rp - f0);
    const w = Rc - Lc;

    if (w >= 20) {
      const s = w / Math.max(10, g.w);
      const base = PY - top0;
      const hb = clamp(base * Math.pow(1 / s, 0.6), base * 0.55, base * 1.12);
      const tt = PY - hb;

      const wy = (x: number) => PY - this.hAt(x) * 0.6;
      const yt = (x: number) => tt - this.hAt(x);

      let d = `M${fmt(rp)} ${fmt(PY)}`;
      for (let x = rp + 8; x < Lc - f0; x += 8) {
        d += `L${fmt(x)} ${fmt(wy(x))}`;
      }
      d += `L${fmt(Lc - f0)} ${fmt(PY)}Q${fmt(Lc)} ${fmt(PY)} ${fmt(Lc)} ${fmt(PY - f0)}`;
      d += `V${fmt(tt + r)}A${r} ${r} 0 0 1 ${fmt(Lc + r)} ${fmt(tt)}`;
      for (let x = Lc + r + 8; x < Rc - r; x += 8) {
        d += `L${fmt(x)} ${fmt(yt(x))}`;
      }
      d += `L${fmt(Rc - r)} ${fmt(tt)}A${r} ${r} 0 0 1 ${fmt(Rc)} ${fmt(tt + r)}`;
      d += `V${fmt(PY - f0)}Q${fmt(Rc)} ${fmt(PY)} ${fmt(Rc + f0)} ${fmt(PY)}`;
      for (let x = Rc + f0 + 8; x < W - rp; x += 8) {
        d += `L${fmt(x)} ${fmt(wy(x))}`;
      }
      d += `L${fmt(W - rp)} ${fmt(PY)}A${rp} ${rp} 0 0 1 ${fmt(W)} ${fmt(PY + rp)}`;
      d += `V${fmt(PY + PH - rp)}A${rp} ${rp} 0 0 1 ${fmt(W - rp)} ${fmt(PY + PH)}`;
      d += `H${fmt(rp)}A${rp} ${rp} 0 0 1 0 ${fmt(PY + PH - rp)}`;
      d += `V${fmt(PY + rp)}A${rp} ${rp} 0 0 1 ${fmt(rp)} ${fmt(PY)}Z`;

      if (d !== this.lastD) {
        this.lastD = d;
        this.bodyPath.setAttribute('d', d);
      }

      const lyBClip = `path('${d}')`;
      if (lyBClip !== this.lastLyBClip) {
        this.lastLyBClip = lyBClip;
        this.lyB.style.clipPath = lyBClip;
      }

      // Expand evenodd outer box vertically so upward lift bounce & ripples stay safely punched
      const lyAClip = `path(evenodd,'M0 -8H${fmt(W)}V${fmt(PY + PH + 8)}H0Z${d}')`;
      if (lyAClip !== this.lastLyAClip) {
        this.lastLyAClip = lyAClip;
        this.lyA.style.clipPath = lyAClip;
      }
    }

    // Horizontal panel shift (P spring) on connected drawer body
    if (this.panelEl) {
      const px = Math.abs(this.P.x) < 0.02 ? 0 : this.P.x;
      const op = px === 0 ? 1 : clamp(1 - Math.abs(px) / 26, 0, 1);
      const panelKey = `${fmt(px)}|${fmt(op)}`;
      if (panelKey !== this.lastPanelKey) {
        this.lastPanelKey = panelKey;
        if (px === 0) {
          this.panelEl.style.transform = '';
          this.panelEl.style.opacity = '';
        } else {
          this.panelEl.style.transform = `translate3d(${fmt(px)}px, 0, 0)`;
          this.panelEl.style.opacity = fmt(op);
        }
      }
    }

    // Vertical arrival bounce per tab
    for (let i = 0; i < this.lift.length; i++) {
      const ly = Math.abs(this.lift[i].x) < 0.02 ? 0 : this.lift[i].x;
      const tr = ly === 0 ? '' : `translate3d(0, ${fmt(ly)}px, 0)`;
      if (tr !== this.lastLiftTr[i]) {
        this.lastLiftTr[i] = tr;
        if (this.tA[i]) this.tA[i].style.transform = tr;
        if (this.tB[i]) this.tB[i].style.transform = tr;
      }
    }
  }

  settled(): boolean {
    if (!isCalmSpring(this.L) || !isCalmSpring(this.R) || !isCalmSpring(this.P, 0.02, 0.2)) {
      return false;
    }
    for (let i = 0; i < this.lift.length; i++) {
      if (!isCalmSpring(this.lift[i], 0.02, 0.2)) return false;
    }
    for (let i = 0; i < WAVE_NODES; i++) {
      if (Math.abs(this.h[i]) > 0.01 || Math.abs(this.hv[i]) > 0.05) return false;
    }
    return true;
  }

  snap() {
    this.armed = false;
    this.h.fill(0);
    this.hv.fill(0);
    const g = this.rects[this.idx];
    if (g) {
      let lt = g.x;
      let rt = g.x + g.w;
      if (this.hov >= 0 && this.hov !== this.idx && this.rects[this.hov]) {
        const hg = this.rects[this.hov];
        if (hg.x > g.x) rt += 6;
        else lt -= 6;
      }
      this.L.t = lt;
      this.R.t = rt;
    }
    snapSpring(this.L);
    snapSpring(this.R);
    this.P.t = 0;
    snapSpring(this.P);
    for (let i = 0; i < this.lift.length; i++) {
      this.lift[i].t = 0;
      snapSpring(this.lift[i]);
    }
  }

  onWake() {
    if (this.willChangeActive) return;
    this.willChangeActive = true;
    this.bodyPath.style.willChange = 'd';
    this.lyA.style.willChange = 'clip-path';
    this.lyB.style.willChange = 'clip-path';
    if (this.panelEl) this.panelEl.style.willChange = 'transform, opacity';
  }

  onSleep() {
    if (!this.willChangeActive) return;
    this.willChangeActive = false;
    this.bodyPath.style.willChange = '';
    this.lyA.style.willChange = '';
    this.lyB.style.willChange = '';
    if (this.panelEl) this.panelEl.style.willChange = '';
  }

  dispose() {
    this.onSleep();
    if (this.panelEl) {
      this.panelEl.style.transform = '';
      this.panelEl.style.opacity = '';
    }
    unscheduleBinderBody(this);
  }
}

// =====================================================================
// Shared Auto-Sleeping 1/240s Frame Scheduler (0% CPU when idle)
// =====================================================================
const activeBodies = new Set<BinderTabsController>();
let rafId = 0;
let lastTime = 0;
let acc = 0;

function tickLoop(now: number) {
  rafId = requestAnimationFrame(tickLoop);
  const delta = lastTime ? (now - lastTime) / 1000 : 1 / 60;
  lastTime = now;

  acc += Math.min(0.05, Math.max(0, delta));
  let steps = 0;
  while (acc >= DT && steps < 60) {
    for (const c of activeBodies) {
      if (!c.sleep && c.vis && c.wrap.isConnected) {
        c.tick(DT);
      }
    }
    acc -= DT;
    steps++;
  }
  if (steps === 60) acc = 0;

  let anyAwake = false;
  for (const c of activeBodies) {
    if (!c.wrap.isConnected) {
      c.dispose();
      continue;
    }
    if (c.sleep) continue;
    if (!c.vis || Motion.isInstant) {
      c.snap();
      c.draw();
      c.sleep = true;
      c.onSleep();
      continue;
    }
    c.draw();
    if (c.settled()) {
      c.snap();
      c.draw();
      c.sleep = true;
      c.onSleep();
    } else {
      anyAwake = true;
    }
  }

  if (!anyAwake && rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
    lastTime = 0;
    acc = 0;
  }
}

export function wakeBinderBody(c: BinderTabsController) {
  if (!c.wrap.isConnected) return;
  if (Motion.isInstant) {
    c.snap();
    c.draw();
    c.sleep = true;
    return;
  }
  activeBodies.add(c);
  if (c.sleep) {
    c.sleep = false;
    c.onWake();
  }
  if (!rafId && typeof requestAnimationFrame === 'function') {
    lastTime = performance.now();
    acc = 0;
    rafId = requestAnimationFrame(tickLoop);
  }
}

export function unscheduleBinderBody(c: BinderTabsController) {
  activeBodies.delete(c);
  if (activeBodies.size === 0 && rafId && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId);
    rafId = 0;
    lastTime = 0;
    acc = 0;
  }
}
