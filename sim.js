/* sim.js — 모래·물·눈·용암 입자 시뮬레이션과 스테이지 데이터 (화면 없음, Node에서도 실행됨) */
export const W = 240, H = 160, HZ = 90;                    // 칸 크기, 초당 계산 횟수
export const AIR = 0, ROCK = 1, SAND = 2, WET = 3, WATER = 4, SNOW = 5, LAVA = 6, BASALT = 7, HOUSE = 8, STONE = 9, GATE = 10;
const at = (x, y) => x + y * W;

/* ---------- 스테이지: rock/sand 는 [x, 윗면 y] 꺾은선, y는 아래로 증가 ---------- */
export const STAGES = [
  { // 1 첫 물길
    rock: [[0, 26], [8, 26], [10, 66], [58, 66], [66, 66], [100, 88], [128, 106], [160, 106], [166, 132], [222, 132], [228, 90], [240, 86]],
    sand: [[96, 160], [100, 84], [112, 46], [134, 46], [150, 104], [153, 160]],
    water: [[11, 36, 58, 65]], gate: [59, 24, 61, 65], houses: [], ponds: [{ x0: 164, x1: 226, y: 104, need: 420 }], bag: 0, stone: 0, sun: 0, tools: ["dig"], par: 1300, limit: 45,
  },
  { // 2 지붕 위 물길
    rock: [[0, 26], [8, 26], [10, 60], [58, 60], [66, 60], [86, 76], [92, 104], [146, 104], [152, 82], [164, 86], [170, 134], [224, 134], [229, 90], [240, 86]],
    sand: [], water: [[11, 32, 58, 59]], gate: [59, 20, 61, 59], houses: [[112, 104]], ponds: [{ x0: 167, x1: 227, y: 106, need: 420 }], bag: 0, stone: 420, sun: 0, tools: ["stone", "dig"], par: 370, limit: 50,
  },
  { // 3 눈 녹이기
    rock: [[0, 44], [40, 40], [62, 58], [84, 72], [90, 100], [120, 100], [126, 84], [140, 90], [146, 126], [182, 126], [187, 100], [240, 102]],
    sand: [[126, 160], [127, 72], [139, 74], [141, 160]], snow: [[2, 14, 54, 58]], houses: [[204, 101]], ponds: [{ x0: 143, x1: 186, y: 104, need: 360 }], bag: 420, stone: 0, sun: 100, tools: ["sun", "sand", "dig"], par: 700, limit: 75, manual: true,
  },
  { // 4 소나기
    rock: [[0, 70], [40, 76], [70, 84], [84, 112], [148, 112], [152, 118], [170, 150], [216, 150], [222, 84], [240, 78]],
    sand: [[146, 160], [147, 112], [154, 74], [166, 74], [176, 150], [178, 160]], houses: [[96, 112], [122, 112]], ponds: [], rain: 16, bag: 260, stone: 300, sun: 0, tools: ["stone", "dig", "sand"], par: 1000, limit: 24,
  },
  { // 5 두 연못
    rock: [[0, 86], [10, 90], [14, 134], [60, 134], [66, 104], [104, 84], [150, 88], [176, 104], [182, 134], [228, 134], [232, 92], [240, 88]],
    sand: [[92, 160], [94, 86], [112, 58], [124, 74], [136, 86], [138, 160]], tank: [96, 14, 144, 44, 120], houses: [], ponds: [{ x0: 12, x1: 63, y: 108, need: 480 }, { x0: 179, x1: 230, y: 108, need: 480 }], bag: 200, stone: 80, sun: 0, tools: ["dig", "sand", "stone"], par: 600, limit: 50,
  },
  { // 6 불의 산
    rock: [[0, 24], [10, 24], [12, 64], [48, 64], [52, 68], [70, 90], [106, 108], [112, 136], [166, 136], [172, 114], [240, 113]],
    sand: [[106, 107], [172, 112]], lava: [[13, 34, 48, 63]], gate: [49, 22, 51, 68], houses: [[192, 113], [215, 113]], ponds: [], bag: 0, stone: 0, sun: 0, tools: ["dig", "sand"], par: 1200, limit: 45,
  },
  { // 7 눈사태
    slick: true,
    rock: [[0, 30], [52, 34], [58, 38], [92, 92], [120, 112], [126, 130], [176, 130], [181, 100], [240, 104]],
    sand: [], snow: [[2, 2, 54, 32]], gate: [55, 0, 57, 38], houses: [[196, 101], [216, 102]], ponds: [{ x0: 123, x1: 180, y: 106, need: 340 }], bag: 260, stone: 240, sun: 150, tools: ["stone", "sun", "sand", "dig"], par: 700, limit: 80,
  },
  { // 8 큰 파도
    rock: [[0, 84], [40, 90], [44, 100], [112, 100], [150, 112], [190, 138], [240, 142]],
    sand: [[104, 100], [112, 94], [150, 106], [186, 132], [200, 141]], water: [[150, 112, 239, 145]], houses: [[56, 100], [84, 100]], ponds: [], wave: [3, 9, 15], bag: 420, stone: 160, sun: 0, tools: ["sand", "dig", "stone"], par: 1300, limit: 24,
  },
];
/** AI(또는 준비된 예시)가 준 높이표 → 항상 풀 수 있는 스테이지. 돌담으로 곧은 물길을 놓을 수 있도록 바위 높이를 제한한다 */
export function custom({ rock = [], sand = [], houses = [] }) {
  const n = 12, r = [], q = [], num = (v, d) => (Number.isFinite(+v) ? +v : d);
  for (let i = 0; i < n; i++) { const x = 72 + i * 7.6, floor = 68 + (x - 64) * 0.42, y = Math.min(130, Math.max(floor, 130 - num(rock[i], 20) * 0.7)); r.push([x, y]); q.push([x, y - Math.min(55, Math.max(0, num(sand[i], 0)))]); }
  return { rock: [[0, 26], [8, 26], [10, 62], [58, 62], [66, 63], ...r, [160, 104], [166, 134], [224, 134], [229, 90], [240, 86]], sand: q, water: [[11, 32, 58, 61]], gate: [59, 20, 61, 61], houses: houses.slice(0, 2).map((h, i) => [Math.round(76 + Math.min(58, Math.max(0, num(h, i * 30) * 5.5))), 100]).filter((h, i, a) => !i || Math.abs(h[0] - a[0][0]) > 26), ponds: [{ x0: 163, x1: 227, y: 106, need: 400 }], bag: 200, stone: 320, sun: 0, tools: ["dig", "sand", "stone"], par: 900, limit: 60 };
}
export const FREE = { free: true, rock: [[0, 60], [30, 70], [60, 104], [100, 118], [150, 118], [190, 100], [214, 92], [240, 88]], sand: [[60, 104], [84, 96], [112, 104], [150, 104], [176, 107]], houses: [[196, 100]], ponds: [], bag: 0, stone: 0, sun: 100, tools: ["sand", "water", "snow", "lava", "stone", "sun", "dig"], par: 0, limit: 0 };
const HW = 18, HH = 14; export { HW, HH };
export const line = (pts, x) => { if (!pts.length || x < pts[0][0] || x > pts[pts.length - 1][0]) return H; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + ((d - b) * (x - a)) / (c - a || 1); } return H; };

export class Sim {
  constructor(st, seed = 7) {
    this.st = st; this.t = new Uint8Array(W * H); this.stamp = new Uint8Array(W * H); this.seed = seed; this.tick = 0; this.started = false; this.clock = 0; this.moved = 0; this.hold = 0;
    this.bag = st.bag; this.stone = st.stone; this.sun = st.sun; this.free = !!st.free; this.steam = []; this.build(); this.settle();
  }
  rnd() { let a = (this.seed = (this.seed + 0x6d2b79f5) | 0); a = Math.imul(a ^ (a >>> 15), 1 | a); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }
  get(x, y) { return x < 0 || x >= W || y >= H ? ROCK : y < 0 ? AIR : this.t[at(x, y)]; }
  rect(x0, y0, x1, y1, v, only = AIR) { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) if (only < 0 || this.t[at(x, y)] === only) this.t[at(x, y)] = v; }
  build() {
    const s = this.st;
    for (let x = 0; x < W; x++) { const r = Math.round(line(s.rock, x)), d = Math.round(line(s.sand || [], x)); for (let y = 0; y < H; y++) if (y >= r) this.t[at(x, y)] = ROCK; else if (y >= d) this.t[at(x, y)] = SAND; }
    if (s.tank) { const [x0, y0, x1, y1, hole] = s.tank; this.rect(x0, y1, x1, y1 + 3, ROCK, -1); this.rect(x0, y0, x0 + 2, y1, ROCK, -1); this.rect(x1 - 2, y0, x1, y1, ROCK, -1); this.rect(hole - 2, y1, hole + 2, y1 + 3, GATE, -1); this.rect(x0 + 3, y0 + 2, x1 - 3, y1 - 1, WATER); }
    this.houses = (s.houses || []).map(([x, y]) => { let g = Math.min(H - 1, Math.round(line(s.rock, x + HW / 2))); if (s.free || s.onSand) { g = H - 1; for (let k = 0; k < HW; k++) { let q = 0; while (q < H && this.t[at(x + k, q)] === AIR) q++; g = Math.min(g, q); } } this.rect(x, g - HH, x + HW - 1, g - 1, HOUSE, -1); this.rect(x, g, x + HW - 1, g + 1, ROCK, -1); return { x, y: g - HH, wet: 0, peak: 0, lost: false }; });
    if (s.gate) this.rect(...s.gate, GATE);
    for (const r of s.water || []) this.rect(...r, WATER); for (const r of s.snow || []) this.rect(...r, SNOW); for (const r of s.lava || []) this.rect(...r, LAVA);
    this.pondNow = (s.ponds || []).map(() => 0);
  }
  settle() { for (let i = 0; i < 240; i++) this.step(true); this.houses.forEach((h) => { h.wet = h.peak = 0; }); this.tick = 0; this.count(); }
  start() { if (this.started) return; this.started = true; for (let i = 0; i < this.t.length; i++) if (this.t[i] === GATE) this.t[i] = AIR; }
  swap(a, b) { const v = this.t[a]; this.t[a] = this.t[b]; this.t[b] = v; this.stamp[a] = this.stamp[b] = this.k; }

  step(quiet) {
    const { t, stamp, st } = this; this.tick++; this.k = (this.k || 0) === 1 ? 2 : 1; const k = this.k, dir = this.tick & 2 ? 1 : -1;
    if (this.started && !quiet) {
      this.clock += 1 / HZ;
      if (st.rain && this.clock < st.rain && this.tick % 2 === 0) for (let n = 0; n < 2; n++) { const i = at(1 + Math.floor(this.rnd() * (W - 2)), 0); if (t[i] === AIR) t[i] = WATER; }
      if (st.wave) for (const w of st.wave) if (this.clock > w && this.clock < w + 2.2) for (let y = 80; y < 142; y++) for (let x = 226; x < W; x++) if (t[at(x, y)] === AIR && this.rnd() < 0.5) t[at(x, y)] = WATER;
      if (st.wave && this.clock > 18) for (let y = 60; y < 112; y++) if (t[at(W - 1, y)] === WATER) t[at(W - 1, y)] = AIR;
    }
    for (let y = H - 1; y >= 0; y--) for (let n = 0; n < W; n++) {
      const x = dir > 0 ? n : W - 1 - n, i = at(x, y), c = t[i];
      if (c < SAND || c > LAVA || stamp[i] === k) continue;
      const b = y + 1 < H ? t[i + W] : ROCK;
      if (c === SAND || c === WET) {
        if (b === AIR || b === WATER) { this.swap(i, i + W); continue; }
        if (c === SAND) {
          const d = this.rnd() < 0.5 ? 1 : -1; let go = false;
          for (const e of [d, -d]) { const X = x + e; if (X < 0 || X >= W || y + 1 >= H) continue; const s = t[at(X, y)], q = t[at(X, y + 1)]; if ((s === AIR || s === WATER) && (q === AIR || q === WATER)) { this.swap(i, at(X, y + 1)); go = true; break; } }
          if (!go && this.rnd() < 0.05 && this.touch(x, y, WATER)) t[i] = WET;
        }
        if (this.touch(x, y, LAVA) && this.rnd() < 0.002) t[i] = AIR;
      } else if (c === WATER) {
        if (this.touch(x, y, LAVA)) { this.quench(x, y); continue; }
        if (b === AIR) { this.swap(i, i + W); continue; }
        const d = this.rnd() < 0.5 ? 1 : -1; let go = false;
        for (const e of [d, -d]) { const X = x + e; if (X < 0 || X >= W || y + 1 >= H) continue; if (t[at(X, y)] === AIR && t[at(X, y + 1)] === AIR) { this.swap(i, at(X, y + 1)); go = true; break; } }
        if (go) continue;
        // 옆으로 최대 7칸 흐르다가 떨어질 곳을 만나면 멈춘다
        let e = (x * 7 + y * 13 + (this.tick >> 5)) & 1 ? 1 : -1, m = 0; if (this.get(x + e, y) !== AIR) e = -e;
        while (m < 7 && x + e * (m + 1) >= 0 && x + e * (m + 1) < W && t[i + e * (m + 1)] === AIR) { m++; if (y + 1 < H && t[i + e * m + W] === AIR) break; }
        if (m) this.swap(i, i + e * m);
      } else if (c === SNOW) {
        if (this.touch(x, y, LAVA)) { t[i] = WATER; continue; }
        if (b === AIR) { this.swap(i, i + W); continue; }
        if ((b === WATER || this.touch(x, y, WATER)) && this.rnd() < 0.012) { t[i] = WATER; continue; }
        if (this.rnd() < 0.55) { const e = this.rnd() < 0.5 ? 1 : -1, X = x + e; if (X >= 0 && X < W && y + 1 < H && t[at(X, y)] === AIR) { if (t[at(X, y + 1)] === AIR) this.swap(i, at(X, y + 1)); else if (st.slick && this.started && this.clock < 14) { const Z = X + e; if (Z >= 0 && Z < W && t[at(Z, y)] === AIR && t[at(Z, y + 1)] === AIR) this.swap(i, at(Z, y + 1)); } } }
      } else if (c === LAVA) {
        if (this.rnd() > 0.65) continue;
        if (b === AIR) { this.swap(i, i + W); continue; }
        const e = this.rnd() < 0.5 ? 1 : -1; let go = false;
        for (const q of [e, -e]) { const X = x + q; if (X < 0 || X >= W || y + 1 >= H) continue; if (t[at(X, y)] === AIR && t[at(X, y + 1)] === AIR) { this.swap(i, at(X, y + 1)); go = true; break; } }
        if (go) continue; let m = 0; while (m < 4 && this.get(x + e * (m + 1), y) === AIR) m++; if (m) this.swap(i, i + e * m);
      }
    }
    if (this.tick % 4 === 0 && !quiet) this.hurt(); if (this.tick % 20 === 0) this.count();
  }
  touch(x, y, v) { const { t } = this, i = at(x, y); return (x > 0 && t[i - 1] === v) || (x < W - 1 && t[i + 1] === v) || (y > 0 && t[i - W] === v) || (y < H - 1 && t[i + W] === v); }
  quench(x, y) { const { t } = this; for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (this.get(x + a, y + b) === LAVA && y + b >= 0) t[at(x + a, y + b)] = BASALT; t[at(x, y)] = AIR; if (this.steam.length < 60) this.steam.push([x, y]); }
  hurt() {
    for (const h of this.houses) {
      if (h.lost) continue; let n = 0; const v = (x, y) => { const c = this.get(x, y); if (c === WATER) n++; else if (c === LAVA) n += 25; else if (c === SNOW) n += 0.4; };
      for (let y = h.y + 1; y < h.y + HH - 3; y++) { v(h.x - 1, y); v(h.x + HW, y); } for (let x = h.x; x < h.x + HW; x += 2) v(x, h.y - 1);
      h.wet = Math.max(0, h.wet + (n > 2.5 ? Math.min(3, n * 0.09) : -0.12)); h.peak = Math.max(h.peak, h.wet); if (h.wet >= 100) { h.wet = h.peak = 100; h.lost = true; }
    }
  }
  count() { (this.st.ponds || []).forEach((p, i) => { let n = 0; for (let y = p.y; y < H; y++) for (let x = p.x0; x <= p.x1; x++) if (this.t[at(x, y)] === WATER) n++; this.pondNow[i] = n; }); }
  /** win | lose | "" */
  status() {
    if (this.free) return ""; if (this.houses.some((h) => h.lost)) return "lose"; if (!this.started && !this.st.manual) return "";
    const { ponds, limit } = this.st; if (ponds.length) { if (ponds.every((p, i) => this.pondNow[i] >= p.need)) { if (++this.hold > 40) return "win"; } else this.hold = 0; return this.clock > limit ? "lose" : ""; }
    return this.clock > limit ? "win" : "";
  }
  stars() { return 1 + (this.houses.every((h) => h.peak < 25) ? 1 : 0) + (this.moved <= this.st.par ? 1 : 0); }

  /** 도구를 (x,y)에 반지름 r 로 사용. 바뀐 칸 수를 돌려준다 */
  brush(tool, x, y, r) {
    const { t } = this; let n = 0, cap = tool === "sand" || tool === "water" || tool === "snow" || tool === "lava" ? 26 : 1e9; x = Math.round(x); y = Math.round(y);
    if (tool === "sun") { if (this.sun <= 0 && !this.free) return 0; if (!this.free) this.sun = Math.max(0, this.sun - 0.075); r += 5; }
    if (tool === "stone") r = Math.min(r, Math.max(1, r - 2));
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      if (a * a + b * b > r * r + 0.5) continue; const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = at(X, Y), c = t[i];
      if (tool === "dig") { if (c === SAND || c === WET) { t[i] = AIR; this.bag++; n++; this.moved++; } else if (c === SNOW) { t[i] = AIR; n++; } else if (c === STONE) { t[i] = AIR; this.stone++; n++; this.moved++; } else if (this.free && c !== HOUSE && c !== AIR) { t[i] = AIR; n++; } }
      else if (tool === "sun") { if (c === SNOW && this.rnd() < 0.05) { t[i] = WATER; n++; } else if (c === WET && this.rnd() < 0.03) { t[i] = SAND; } }
      else if (c === AIR && n < cap) {
        if (tool === "sand" && (this.free || this.bag > 0) && this.rnd() < 0.5) { t[i] = SAND; if (!this.free) this.bag--; n++; this.moved++; }
        if (tool === "stone" && (this.free || this.stone > 0)) { t[i] = STONE; if (!this.free) this.stone--; n++; this.moved++; }
        if (this.free && this.rnd() < 0.5) { const v = { water: WATER, snow: SNOW, lava: LAVA }[tool]; if (v) { t[i] = v; n++; } }
      }
    }
    return n;
  }
}
