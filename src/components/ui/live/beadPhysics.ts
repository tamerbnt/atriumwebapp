// Atrium "12 · Bead" Liquid Tab Physics Engine
// Exact 1/240s fixed-step spring integration, staggered hop queue, gooey drop pinching,
// pointer hover bead, arrival kicks, and auto-sleeping zero-leak scheduler.

import { Motion } from '../../../utils/atriumSprings';

const DT = 1 / 240;
const BASE_ZETA = 0.618; // 1 / phi
const K_DROPS = 5;
const BEAD_THICKNESS = 6;
const DROP_STIFFNESS: readonly number[] = [150, 190, 240, 310, 400];

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

interface BeadSpring {
  x: number;
  v: number;
  t: number;
  k: number;
  z: number | null;
  a: number;
}

function makeSpring(x: number, k: number, z?: number): BeadSpring {
  return { x, v: 0, t: x, k, z: z === undefined ? null : z, a: 0 };
}

function stepSpring(s: BeadSpring, dt: number, zeta: number) {
  const z = Motion.isReduced || Motion.tier !== 'full' ? 1 : (s.z === null ? zeta : s.z);
  const k = s.k;
  s.a = k * (s.t - s.x) - 2 * z * Math.sqrt(k) * s.v;
  s.v += s.a * dt;
  s.x += s.v * dt;
}

function isCalm(s: BeadSpring): boolean {
  return Math.abs(s.v) < 0.02 && Math.abs(s.t - s.x) < 0.003;
}

function snapSpring(s: BeadSpring) {
  s.x = s.t;
  s.v = 0;
  s.a = 0;
}

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  return (
    `M${fmt(x + rad)} ${fmt(y)}` +
    `H${fmt(x + w - rad)}` +
    `A${fmt(rad)} ${fmt(rad)} 0 0 1 ${fmt(x + w)} ${fmt(y + rad)}` +
    `V${fmt(y + h - rad)}` +
    `A${fmt(rad)} ${fmt(rad)} 0 0 1 ${fmt(x + w - rad)} ${fmt(y + h)}` +
    `H${fmt(x + rad)}` +
    `A${fmt(rad)} ${fmt(rad)} 0 0 1 ${fmt(x)} ${fmt(y + h - rad)}` +
    `V${fmt(y + rad)}` +
    `A${fmt(rad)} ${fmt(rad)} 0 0 1 ${fmt(x + rad)} ${fmt(y)}Z`
  );
}

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  const rrx = Math.max(0.1, rx);
  const rry = Math.max(0.1, ry);
  return (
    `M${fmt(cx - rrx)} ${fmt(cy)}` +
    `A${fmt(rrx)} ${fmt(rry)} 0 1 0 ${fmt(cx + rrx)} ${fmt(cy)}` +
    `A${fmt(rrx)} ${fmt(rry)} 0 1 0 ${fmt(cx - rrx)} ${fmt(cy)}Z`
  );
}

interface PendingHop {
  t: number;
  i: number;
}

export class BeadTabsController {
  row: HTMLElement;
  tabs: HTMLButtonElement[] = [];
  icos: (HTMLElement | null)[] = [];
  labs: (HTMLElement | null)[] = [];
  bdsPath: SVGPathElement;
  hvbPath: SVGPathElement;
  railPath: SVGPathElement;
  filterEl: SVGFilterElement | null;

  idx = 0;
  hov = -1;
  press = false;
  vis = true;
  sleep = true;

  private rw = 0;
  private rh = 48;
  private geo: Array<[number, number]> = [];
  private ins = 12;
  private pend: PendingHop[] = [];
  private landed = true;

  private bx: BeadSpring[] = [];
  private bw: BeadSpring[] = [];
  private by: BeadSpring[] = [];
  private act: BeadSpring[] = [];
  private ik: BeadSpring[] = [];
  private lf: BeadSpring[] = [];
  private hx = makeSpring(0, 420, 0.55);
  private ho = makeSpring(0, 300, 1);
  private sy = makeSpring(1, 360);
  private allSprings: BeadSpring[] = [];

  // Dirty-write caches to avoid unnecessary DOM/style mutations
  private lastRail = '';
  private lastFilterKey = '';
  private lastBds = '';
  private lastHvb = '';
  private lastActPct: number[] = [];
  private lastTf: string[] = [];
  private willChangeActive = false;

  constructor(
    row: HTMLElement,
    bdsPath: SVGPathElement,
    hvbPath: SVGPathElement,
    railPath: SVGPathElement,
    filterEl: SVGFilterElement | null,
    initialIndex: number
  ) {
    this.row = row;
    this.bdsPath = bdsPath;
    this.hvbPath = hvbPath;
    this.railPath = railPath;
    this.filterEl = filterEl;
    this.idx = Math.max(0, initialIndex);

    for (let i = 0; i < K_DROPS; i++) {
      this.bx.push(makeSpring(0, DROP_STIFFNESS[i]));
      this.bw.push(makeSpring(0, 200));
      this.by.push(makeSpring(0, 300, 0.45));
    }
  }

  bindTabs(tabs: HTMLButtonElement[]) {
    this.tabs = tabs;
    this.icos = tabs.map((t) => t.querySelector<HTMLElement>('.atr-bead-ico'));
    this.labs = tabs.map((t) => t.querySelector<HTMLElement>('.atr-bead-lab'));
    this.act = tabs.map((_, j) => makeSpring(j === this.idx ? 1 : 0, 160));
    this.ik = tabs.map(() => makeSpring(1, 420, 0.35));
    this.lf = tabs.map(() => makeSpring(0, 200));
    this.lastActPct = new Array(tabs.length).fill(-1);
    this.lastTf = new Array(tabs.length).fill('');
    this.allSprings = [
      this.hx,
      this.ho,
      this.sy,
      ...this.bx,
      ...this.bw,
      ...this.by,
      ...this.act,
      ...this.ik,
      ...this.lf,
    ];
  }

  measure(): boolean {
    const rw = this.row.scrollWidth || this.row.offsetWidth || 0;
    const rh = this.row.offsetHeight || 48;
    const nextGeo: Array<[number, number]> = this.tabs.map((t) => [
      t.offsetLeft,
      t.offsetLeft + t.offsetWidth,
    ]);

    let changed = rw !== this.rw || rh !== this.rh || nextGeo.length !== this.geo.length;
    if (!changed) {
      for (let i = 0; i < nextGeo.length; i++) {
        if (nextGeo[i][0] !== this.geo[i][0] || nextGeo[i][1] !== this.geo[i][1]) {
          changed = true;
          break;
        }
      }
    }

    this.rw = rw;
    this.rh = rh;
    this.geo = nextGeo;

    // Update tight SVG filter bounds only when dimensions change (eliminates GPU layer overdraw)
    if (this.filterEl && rw > 0 && rh > 0) {
      const fY = Math.round(rh - 36);
      const fW = Math.round(rw + 80);
      const fKey = `${fY}|${fW}`;
      if (fKey !== this.lastFilterKey) {
        this.lastFilterKey = fKey;
        this.filterEl.setAttribute('x', '-40');
        this.filterEl.setAttribute('y', String(fY));
        this.filterEl.setAttribute('width', String(fW));
        this.filterEl.setAttribute('height', '56');
      }
    }

    const railD = rw > 0 && rh > 0 ? `M0 ${fmt(rh - 1)}H${fmt(rw)}` : 'M0 0';
    if (railD !== this.lastRail) {
      this.lastRail = railD;
      this.railPath.setAttribute('d', railD);
    }

    return changed;
  }

  private restW(): number {
    const g = this.geo[this.idx];
    if (!g) return 8;
    const width = g[1] - g[0];
    const inset = Math.min(this.ins, Math.max(4, width * 0.18));
    return Math.max(4, (width - 2 * inset) / K_DROPS + 7);
  }

  private aimAt() {
    const g = this.geo[this.idx];
    if (!g) return;
    const width = g[1] - g[0];
    const inset = Math.min(this.ins, Math.max(4, width * 0.18));
    const s0 = g[0] + inset;
    const step = Math.max(0, (width - 2 * inset) / K_DROPS);
    for (let i = 0; i < K_DROPS; i++) {
      this.bx[i].t = s0 + (i + 0.5) * step;
    }
  }

  private setStaticTargets() {
    for (let j = 0; j < this.tabs.length; j++) {
      this.act[j].t = j === this.idx ? 1 : this.hov === j ? 0.4 : 0;
    }
    const rw = this.restW();
    for (let i = 0; i < K_DROPS; i++) {
      this.bw[i].t = rw;
    }
  }

  sync() {
    this.measure();
    if (this.tabs.length === 0 || !this.geo[this.idx]) return;
    this.aimAt();
    this.setStaticTargets();
    this.snap();
    this.draw();
  }

  setIndex(nextIdx: number, animate: boolean) {
    const clampedIdx = clamp(nextIdx, 0, Math.max(0, this.tabs.length - 1));
    if (animate && clampedIdx === this.idx) return;

    const prevIdx = this.idx;
    const hasGeo = Boolean(this.geo[prevIdx] && this.geo[clampedIdx]);
    // Physical X direction (naturally handles both LTR and RTL without assumptions)
    const movingRight = hasGeo
      ? this.geo[clampedIdx][0] > this.geo[prevIdx][0]
      : clampedIdx > prevIdx;

    this.idx = clampedIdx;
    this.aimAt();

    if (!animate || Motion.isInstant || !hasGeo) {
      this.pend.length = 0;
      this.landed = true;
      this.setStaticTargets();
      this.snap();
      this.draw();
      return;
    }

    const reduced = Motion.isReduced || Motion.tier !== 'full';
    this.pend.length = 0;
    for (let i = 0; i < K_DROPS; i++) {
      this.bx[i].k = movingRight ? DROP_STIFFNESS[i] : DROP_STIFFNESS[K_DROPS - 1 - i];
      if (!reduced) {
        const rank = movingRight ? i : K_DROPS - 1 - i;
        this.pend.push({ t: (K_DROPS - 1 - rank) * 0.035, i });
      }
    }
    this.landed = reduced;
    wakeBeadBody(this);
  }

  setHover(tabIndex: number) {
    if (this.hov === tabIndex) return;
    this.hov = tabIndex;
    wakeBeadBody(this);
  }

  setPress(pressed: boolean) {
    if (this.press === pressed) return;
    this.press = pressed;
    wakeBeadBody(this);
  }

  tick(dt: number) {
    const reduced = Motion.isReduced || Motion.tier !== 'full';

    for (let q = this.pend.length - 1; q >= 0; q--) {
      const p = this.pend[q];
      p.t -= dt;
      if (p.t <= 0) {
        if (!reduced) {
          this.by[p.i].v -= 120;
        }
        this.pend.splice(q, 1);
      }
    }

    const rw = this.restW();
    for (let i = 0; i < K_DROPS; i++) {
      this.bw[i].t = Math.abs(this.bx[i].x - this.bx[i].t) > 8 ? 6.5 : rw;
    }

    this.sy.t = this.press ? 1.3 : 1;

    for (let j = 0; j < this.tabs.length; j++) {
      this.act[j].t = j === this.idx ? 1 : this.hov === j ? 0.4 : 0;
    }

    const hoverOn = this.hov >= 0 && this.hov !== this.idx && Boolean(this.geo[this.hov]);
    this.ho.t = hoverOn ? 1 : 0;
    if (hoverOn) {
      const g = this.geo[this.hov];
      this.hx.t = (g[0] + g[1]) / 2;
      if (this.ho.x < 0.05) {
        this.hx.x = this.hx.t;
        this.hx.v = 0;
      }
    }

    if (
      !this.landed &&
      this.pend.length === 0 &&
      Math.abs(this.bx[K_DROPS - 1].x - this.bx[K_DROPS - 1].t) < 10 &&
      Math.abs(this.bx[0].x - this.bx[0].t) < 10
    ) {
      this.landed = true;
      if (!reduced) {
        if (this.ik[this.idx]) this.ik[this.idx].v += 5.5;
        if (this.lf[this.idx]) this.lf[this.idx].v -= 90;
      }
    }

    for (let s = 0; s < this.allSprings.length; s++) {
      stepSpring(this.allSprings[s], dt, BASE_ZETA);
    }
  }

  draw() {
    if (!this.geo[this.idx] || this.rw <= 0) return;

    const rh = this.rh;
    const yc = rh - 1 - BEAD_THICKNESS / 2 - 1;
    let d = '';

    for (let i = 0; i < K_DROPS; i++) {
      const v = Math.abs(this.bx[i].v);
      const w = Math.max(0, this.bw[i].x) + clamp(v * 0.02, 0, 26);
      const h = (BEAD_THICKNESS * this.sy.x) / (1 + clamp(v * 0.0015, 0, 0.35));
      if (w < 0.6) continue;
      d += roundedRectPath(this.bx[i].x - w / 2, yc + this.by[i].x - h / 2, w, h, h / 2);
    }

    const nextBds = d || 'M0 0';
    if (nextBds !== this.lastBds) {
      this.lastBds = nextBds;
      this.bdsPath.setAttribute('d', nextBds);
    }

    const o = clamp(this.ho.x, 0, 1);
    const nextHvb =
      o > 0.02
        ? ellipsePath(
            this.hx.x,
            yc,
            15 * o * (1 + clamp(Math.abs(this.hx.v) * 0.0015, 0, 0.6)),
            3 * o
          )
        : 'M0 0';

    if (nextHvb !== this.lastHvb) {
      this.lastHvb = nextHvb;
      this.hvbPath.setAttribute('d', nextHvb);
    }

    const n = this.tabs.length;
    for (let j = 0; j < n; j++) {
      const pct = Math.round(clamp(this.act[j]?.x ?? 0, 0, 1) * 1000) / 10;
      if (pct !== this.lastActPct[j]) {
        this.lastActPct[j] = pct;
        this.tabs[j].style.color =
          pct <= 0
            ? 'var(--bead-mut)'
            : pct >= 100
            ? 'var(--bead-ink)'
            : `color-mix(in srgb, var(--bead-ink) ${pct}%, var(--bead-mut))`;
      }

      const lfY = fmt(this.lf[j]?.x ?? 0);
      const ikS = fmt(this.ik[j]?.x ?? 1);
      const tfKey = `${lfY}|${ikS}`;
      if (tfKey !== this.lastTf[j]) {
        this.lastTf[j] = tfKey;
        const ts = lfY === '0' ? '' : `translate3d(0, ${lfY}px, 0)`;
        const ico = this.icos[j];
        const lab = this.labs[j];
        if (ico) {
          ico.style.transform =
            ts || ikS !== '1' ? `${ts || 'translate3d(0, 0, 0)'} scale(${ikS})` : '';
        }
        if (lab) {
          lab.style.transform = ts;
        }
      }
    }
  }

  settled(): boolean {
    if (this.pend.length > 0) return false;
    for (let s = 0; s < this.allSprings.length; s++) {
      if (!isCalm(this.allSprings[s])) return false;
    }
    return true;
  }

  snap() {
    this.pend.length = 0;
    this.landed = true;
    for (let s = 0; s < this.allSprings.length; s++) {
      snapSpring(this.allSprings[s]);
    }
  }

  onWake() {
    if (this.willChangeActive) return;
    this.willChangeActive = true;
    this.bdsPath.style.willChange = 'd';
  }

  onSleep() {
    if (!this.willChangeActive) return;
    this.willChangeActive = false;
    this.bdsPath.style.willChange = '';
  }

  dispose() {
    this.pend.length = 0;
    this.onSleep();
    unscheduleBeadBody(this);
  }
}

// =====================================================================
// Shared Auto-Sleeping 1/240s Frame Scheduler (0% CPU when idle)
// =====================================================================
const activeBodies = new Set<BeadTabsController>();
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
      if (!c.sleep && c.vis && c.row.isConnected) {
        c.tick(DT);
      }
    }
    acc -= DT;
    steps++;
  }
  if (steps === 60) acc = 0;

  let anyAwake = false;
  for (const c of activeBodies) {
    if (!c.row.isConnected) {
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

export function wakeBeadBody(c: BeadTabsController) {
  if (!c.row.isConnected) return;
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

export function unscheduleBeadBody(c: BeadTabsController) {
  activeBodies.delete(c);
  if (activeBodies.size === 0 && rafId && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId);
    rafId = 0;
    lastTime = 0;
    acc = 0;
  }
}
