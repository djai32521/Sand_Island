/* 샌드 아일랜드 — 화면·입력·진행. 입자 규칙과 스테이지는 sim.js
 * Gemini 역할(선택): 주제 → 바위·모래 높이표와 집 자리(구조화 출력). 키가 없어도 여덟 스테이지와 자유 모드는 전부 플레이할 수 있다. */
import { $, $$, DEMO, S, initCore, store, t, esc, setupChrome, toast, gemini, langName, tone, noise } from "./core.js";
import { W, H, HZ, AIR, ROCK, SAND, WET, WATER, SNOW, LAVA, BASALT, HOUSE, STONE, GATE, STAGES, FREE, HW, HH, Sim, custom, line } from "./sim.js";
initCore("sandisland");

const cv = $("#cv"), cx = cv.getContext("2d"), ov = $("#ov"), ox = ov.getContext("2d"), img = cx.createImageData(W, H), px = new Uint32Array(img.data.buffer);
const RAD = [3, 5, 8];
let sim = null, stage = 0, mode = "menu", tool = "dig", size = 1, scale = 4, dpr = 1, acc = 0, last = performance.now(), overT = 0, ai = null, bg = null, clock = 0;
const prog = () => store.get("prog", { stars: [], score: [] });

/* ---------- 색 (청록산수: 석록·황토·쪽빛·주홍) ---------- */
const rgb = (h, a = 255) => { const n = parseInt(h.slice(1), 16); return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
const mix = (a, b, k) => "#" + [16, 8, 0].map((s) => Math.round(((parseInt(a.slice(1), 16) >> s) & 255) * (1 - k) + ((parseInt(b.slice(1), 16) >> s) & 255) * k).toString(16).padStart(2, "0")).join("");
const ramp = (a, b, n) => Array.from({ length: n }, (_, i) => rgb(mix(a, b, i / (n - 1))));
const GR = new Uint8Array(W * H); for (let i = 0, s = 9; i < GR.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; GR[i] = (s >> 12) & 7; }
const C = {
  sand: ramp("#d59a45", "#e6b566", 8), sandTop: rgb("#f6d694"), wet: ramp("#9a6431", "#b07a42", 8), wetTop: rgb("#c4935a"), snow: ramp("#e6edf3", "#ffffff", 8), snowTop: rgb("#ffffff"), snowEdge: rgb("#b9cbdb"),
  water: ramp("#3f86b5", "#1d3f70", 16), foam: rgb("#f4fbff"), drop: rgb("#3a78ab"), foam2: rgb("#9fcbe2"), lava: ramp("#d2391d", "#f59a2c", 8), lavaTop: rgb("#ffe08a"), basalt: ramp("#3b3638", "#575052", 8),
  jade: ramp("#3f8a74", "#2f6f63", 8), rock: ramp("#7d6a50", "#8d795c", 8), rock2: ramp("#5f5140", "#6c5c48", 8), ink: rgb("#2b2622"), stone: ramp("#8a939b", "#a9b1b6", 8), stoneL: rgb("#5b646d"), gate: rgb("#bf3f2b"), gate2: rgb("#8f2a1b"),
};
function paint(s, buf = px) {
  const { t } = s, f = clock;
  for (let x = 0; x < W; x++) {
    let wd = 0, rd = 0;
    for (let y = 0; y < H; y++) {
      const i = x + y * W, c = t[i], up = y ? t[i - W] : AIR, g = GR[i]; let o = 0;
      if (c === WATER) { wd++; o = up === AIR && y < H - 1 && t[i + W] === AIR ? C.drop : up === AIR || up === GATE ? C.foam : wd === 2 ? C.foam2 : C.water[Math.min(15, (wd >> 2) + (((x * 3 + y * 5 + (f >> 3)) & 15) === 0 ? 0 : 1))]; } else wd = 0;
      if (c === ROCK) { rd++; o = rd === 1 ? C.ink : rd < 6 + (g >> 1) ? C.jade[g] : rd < 26 + g * 2 ? C.rock[g] : C.rock2[g]; } else if (c !== HOUSE) rd = 0;
      if (c === SAND) o = up === AIR ? C.sandTop : C.sand[g]; else if (c === WET) o = up === AIR ? C.wetTop : C.wet[g];
      else if (c === SNOW) o = up === AIR ? C.snowTop : y < H - 1 && t[i + W] === ROCK ? C.snowEdge : C.snow[g];
      else if (c === LAVA) o = up === AIR ? C.lavaTop : C.lava[(g + (f >> 4)) & 7]; else if (c === BASALT) o = C.basalt[g];
      else if (c === STONE) o = y % 4 === 0 || (x + (y >> 2) * 3) % 6 === 0 ? C.stoneL : C.stone[g]; else if (c === GATE) o = (y >> 1) & 1 ? C.gate : C.gate2;
      buf[i] = o;
    }
  }
}
/* 종이 바탕: 해, 먼 산, 구름 */
function backdrop(g, w, h, n) {
  g.fillStyle = "#f3e7ca"; g.fillRect(0, 0, w, h); const k = w / W;
  const sk = g.createLinearGradient(0, 0, 0, h * 0.8), tone0 = n === 3 || n === 7 ? "70,84,104," : "215,155,69,"; sk.addColorStop(0, `rgba(${tone0}.26)`); sk.addColorStop(1, `rgba(${tone0}0)`); g.fillStyle = sk; g.fillRect(0, 0, w, h);
  g.fillStyle = n === 5 ? "#8f2a1b" : "#c8402c"; if (n !== 3) { g.beginPath(); g.arc((n % 2 ? 0.3 : 0.76) * w, 0.17 * h, 11 * k, 0, 7); g.fill(); }
  for (const [a, y, c, s] of [[0.022, 0.5, "rgba(63,127,109,.20)", 1.7], [0.034, 0.62, "rgba(35,57,91,.17)", 4.1]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= W; x += 2) g.lineTo(x * k, h * y - Math.abs(Math.sin(x * a + n * s) * 24 + Math.sin(x * a * 2.7 + s) * 9) * k); g.lineTo(w, h); g.fill(); }
  g.strokeStyle = "rgba(43,38,34,.35)"; g.lineWidth = Math.max(1, 0.6 * k); for (const [x, y] of [[40 + n * 9, 20], [150 - n * 6, 32]]) { g.beginPath(); g.arc(x * k, y * k, 5 * k, 2.6, 6); g.arc((x + 9) * k, (y - 1) * k, 6 * k, 3.4, 6.2); g.arc((x + 18) * k, y * k, 4 * k, 3.6, 6.8); g.moveTo((x - 8) * k, (y + 4) * k); g.lineTo((x + 26) * k, (y + 4) * k); g.stroke(); }
}
function drawHouse(g, h, k, now) {
  g.save(); g.translate(h.x * k, h.y * k); g.scale(k, k); if (h.lost) { g.translate(9, 14); g.rotate(0.16); g.translate(-9, -14); }
  g.fillStyle = "#8a7a63"; g.fillRect(0.5, 12, 17, 2.2); g.fillStyle = "#fbf3df"; g.fillRect(2, 6, 14, 6); g.strokeStyle = "#5a3a22"; g.lineWidth = 0.7; g.strokeRect(2, 6, 14, 6); g.beginPath(); g.moveTo(7, 6); g.lineTo(7, 12); g.moveTo(11.4, 6); g.lineTo(11.4, 12); g.stroke();
  g.fillStyle = "#a5633a"; g.fillRect(7.6, 7.4, 3.2, 4.6); g.strokeStyle = "#c9a77a"; g.lineWidth = 0.35; g.strokeRect(3, 7.6, 2.8, 2.6); g.strokeRect(12.4, 7.6, 2.6, 2.6);
  g.fillStyle = "#c99a4c"; g.beginPath(); g.moveTo(-1.4, 7); g.quadraticCurveTo(1, 1, 6, 0.2); g.quadraticCurveTo(9, -0.8, 12, 0.2); g.quadraticCurveTo(17, 1, 19.4, 7); g.quadraticCurveTo(9, 5, -1.4, 7); g.fill(); g.strokeStyle = "#7f5a24"; g.lineWidth = 0.5; g.stroke();
  g.beginPath(); for (let i = 0; i < 5; i++) { g.moveTo(3 + i * 3, 1.6 + Math.abs(i - 2) * 0.5); g.lineTo(1.4 + i * 3.8, 5.6); } g.lineWidth = 0.3; g.stroke();
  if (!h.lost) { g.strokeStyle = "rgba(43,38,34,.3)"; g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i < 9; i++) g.lineTo(14.5 + Math.sin(i * 0.9 - now / 600) * (0.3 + i * 0.12), 0.5 - i * 0.9); g.stroke(); }
  g.restore();
  if (h.wet > 2) { const w = HW * k; g.fillStyle = "rgba(43,38,34,.75)"; g.fillRect(h.x * k, (h.y - 6) * k, w, 2.4 * k); g.fillStyle = h.wet > 60 ? "#e0523b" : "#3f86b5"; g.fillRect(h.x * k + 1, (h.y - 6) * k + 1, (w - 2) * (h.wet / 100), 2.4 * k - 2); }
}
const pointers = new Map(); let hover = null;
function overlay(now) {
  const w = ov.width, h = ov.height, k = w / W, st = sim.st, g = ox; g.clearRect(0, 0, w, h);
  (st.ponds || []).forEach((p, i) => { // 연못: 연꽃 깃대와 목표선
    const ok = sim.pondNow[i] >= p.need; g.strokeStyle = ok ? "#3f7f6d" : "#bf3f2b"; g.lineWidth = Math.max(1.5, 0.8 * k); g.setLineDash([3 * k, 2 * k]); g.beginPath(); g.moveTo(p.x0 * k, p.y * k); g.lineTo(p.x1 * k, p.y * k); g.stroke(); g.setLineDash([]);
    const x = ((p.x0 + p.x1) / 2) * k, y = (p.y - 7) * k; g.font = `700 ${Math.max(12, 6.4 * k)}px system-ui,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; const s = `${Math.min(sim.pondNow[i], p.need)}/${p.need}`, tw = g.measureText(s).width + 6 * k; g.fillStyle = ok ? "#3f7f6d" : "#bf3f2b"; g.fillRect(x - tw / 2, y - 4.4 * k, tw, 8.8 * k); g.fillStyle = "#fff"; g.fillText(s, x, y + 0.4 * k);
  });
  sim.houses.forEach((x) => drawHouse(g, x, k, now));
  if (st.rain) { const on = sim.started && sim.clock < st.rain; g.fillStyle = on ? "rgba(52,62,82,.85)" : "rgba(52,62,82,.4)"; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse((i * 30 + Math.sin(now / 900 + i) * 3) * k, 0, 24 * k, (7 + (i % 3) * 3) * k, 0, 0, 7); g.fill(); } }
  if (st.wave && !sim.started) { g.strokeStyle = "rgba(191,63,43,.85)"; g.lineWidth = k * 1.4; const x = 214 + Math.sin(now / 300) * 4; g.beginPath(); g.moveTo((x + 14) * k, 88 * k); g.lineTo(x * k, 88 * k); g.moveTo((x + 5) * k, 83 * k); g.lineTo(x * k, 88 * k); g.lineTo((x + 5) * k, 93 * k); g.stroke(); }
  if (sim.sunOn) { const [x, y, r] = sim.sunOn, gr = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k * 1.5); gr.addColorStop(0, "rgba(255,210,90,.6)"); gr.addColorStop(1, "rgba(255,210,90,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,190,60,.45)"; g.lineWidth = r * k * 0.5; g.beginPath(); g.moveTo(x * k, -10); g.lineTo(x * k, y * k); g.stroke(); }
  for (const p of sim.puffs || []) { g.fillStyle = `rgba(255,255,255,${p.a * 0.6})`; g.beginPath(); g.arc(p.x * k, p.y * k, (3 + (1 - p.a) * 5) * k, 0, 7); g.fill(); }
  for (const p of pointers.size ? pointers.values() : hover ? [hover] : []) { const r = radius(); g.strokeStyle = "rgba(43,38,34,.85)"; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(p.x * k, p.y * k, (r + 0.5) * k, 0, 7); g.stroke(); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = dpr; g.beginPath(); g.arc(p.x * k, p.y * k, (r + 0.5) * k + 1.5 * dpr, 0, 7); g.stroke(); }
}
const radius = () => (tool === "sun" ? RAD[size] + 5 : tool === "stone" ? Math.max(1, RAD[size] - 2) : RAD[size]);

/* ---------- 도구 ---------- */
const ICON = {
  dig: '<path d="M14.5 3.5l6 6M17.5 6.5L10 14M11.5 10.5l3 3-4 5.5c-2 2.2-5 2-7 1.500-.5-2-.7-5 1.500-7z"/>', sand: '<path d="M3 20L10 8q2-3 4 0l7 12z"/><path d="M10 14h.01M14 16h.01M12 11h.01"/>', stone: '<path d="M3 5h18v14H3zM3 12h18M10 5v7M15 12v7M7 12v7"/>',
  sun: '<circle cx="12" cy="12" r="4.500"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>', water: '<path d="M12 3q7 8 7 12a7 7 0 0 1-14 0q0-4 7-12z"/>', snow: '<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10"/>', lava: '<path d="M4 21l5-10h6l5 10zM10 8q-2-3 1-5M14 8q2-2 0-4"/>',
};
function buildTools() {
  $("#toolBox").innerHTML = sim.st.tools.map((k, i) => `<button data-tool="${k}" title="${i + 1}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>${t("tool")[k]}<small></small></button>`).join("");
  $$("#toolBox button").forEach((b) => (b.onclick = () => setTool(b.dataset.tool)));
  $("#sizes").innerHTML = [8, 14, 22].map((d, i) => `<button data-size="${i}" aria-label="${t("sizes")[i]}"><i style="width:${d}px;height:${d}px"></i></button>`).join("");
  $$("#sizes button").forEach((b) => (b.onclick = () => { size = +b.dataset.size; marks(); })); marks();
}
function setTool(k) { if (!sim.st.tools.includes(k)) return; tool = k; tone([[520, 0.04]], "sine", 0.08); marks(); }
function marks() { $$("#toolBox button").forEach((b) => { b.classList.toggle("on", b.dataset.tool === tool); b.setAttribute("aria-pressed", b.dataset.tool === tool); }); $$("#sizes button").forEach((b) => b.classList.toggle("on", +b.dataset.size === size)); amounts(); }
const left = (k) => (sim.free || k === "dig" ? "" : k === "sand" ? sim.bag : k === "stone" ? sim.stone : k === "sun" ? Math.ceil((sim.sun / sim.st.sun) * 100) + "%" : "");
function amounts() { $$("#toolBox button").forEach((b) => { const v = String(left(b.dataset.tool)), e = b.lastElementChild; if (e.textContent !== v) e.textContent = v; }); }
let hiss = 0, warned = 0;
function use(x, y) {
  if (mode !== "play") return; if (sim.st.manual && tool === "sun" && !sim.started) begin();
  const n = sim.brush(tool, x, y, RAD[size]); if (tool === "sun" && (sim.sun > 0 || sim.free)) sim.sunOn = [x, y, RAD[size] + 5];
  const now = performance.now(); if (n && now - hiss > 70) { hiss = now; noise(0.07, tool === "stone" ? 0.14 : 0.09, tool === "stone" ? 500 : tool === "water" ? 900 : 2600); }
  if (!n && !sim.free && ((tool === "sand" && !sim.bag) || (tool === "stone" && !sim.stone) || (tool === "sun" && !sim.sun)) && now - warned > 2500) { warned = now; toast(t("empty", { t: t("tool")[tool] })); }
}
function stroke(p, x, y) { const n = Math.max(1, Math.ceil(Math.hypot(x - p.x, y - p.y) / Math.max(1.5, radius() * 0.5))); for (let i = 1; i <= n; i++) use(p.x + ((x - p.x) * i) / n, p.y + ((y - p.y) * i) / n); p.x = x; p.y = y; }
const loc = (e) => { const r = ov.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
ov.addEventListener("pointerdown", (e) => { if (mode !== "play") return; e.preventDefault(); try { ov.setPointerCapture(e.pointerId); } catch {} const [x, y] = loc(e); pointers.set(e.pointerId, { x, y }); use(x, y); });
ov.addEventListener("pointermove", (e) => { const [x, y] = loc(e), p = pointers.get(e.pointerId); if (e.pointerType === "mouse") hover = { x, y }; if (p) stroke(p, x, y); });
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) ov.addEventListener(ev, (e) => pointers.delete(e.pointerId));
ov.addEventListener("pointerleave", () => (hover = null)); ov.addEventListener("contextmenu", (e) => e.preventDefault()); addEventListener("blur", () => pointers.clear());
addEventListener("keydown", (e) => {
  if ($("dialog[open]") || mode !== "play" || /INPUT|SELECT/.test(e.target.tagName)) return; const n = +e.key;
  if (n >= 1 && n <= sim.st.tools.length) setTool(sim.st.tools[n - 1]); else if (e.code === "Space") { e.preventDefault(); if (!e.repeat) begin(); } else if (e.code === "KeyR") restart(); else if (e.code === "KeyM" || e.code === "Escape") menu(); else if (e.key === "[" || e.key === "]") { size = Math.max(0, Math.min(2, size + (e.key === "]" ? 1 : -1))); marks(); }
});

/* ---------- 스테이지 진행 ---------- */
function open(n) { // 0~7 스테이지, "free", "ai"
  stage = n; const st = n === "free" ? FREE : n === "ai" ? ai.st : STAGES[n]; sim = new Sim(st, 7); sim.puffs = []; tool = st.tools[0]; size = 1; mode = "play"; overT = 0; acc = 0; pointers.clear();
  $("#menu").hidden = true; $("#cardScr").hidden = true; $("#game").hidden = false; document.body.classList.add("play"); buildTools(); texts(); layout(); goals(true);
}
const restart = () => open(stage);
function texts() {
  const q = typeof stage === "number" ? t("st")[stage] : null; $("#gTitle").textContent = q ? `${stage + 1}. ${q.t}` : stage === "ai" ? ai.name : t("freeT"); $("#gHint").textContent = q ? q.h : stage === "ai" ? ai.hint : t("freeH");
  $("#goBtn").textContent = q ? q.go : t("st")[0].go; $("#goBtn").hidden = !!sim.free; $("#goBtn").disabled = sim.started;
}
function begin() { if (mode !== "play" || sim.started || sim.free) return; sim.start(); $("#goBtn").disabled = true; if (sim.st.manual) setTool("sun"); tone([[196, 0.12], [294, 0.2]], "triangle", 0.2); noise(0.5, 0.16, 400); }
function goals(full) {
  if (sim.free) { $("#gGoals").innerHTML = ""; return; }
  const st = sim.st, L = [], li = (a, b, k, c = "", s = "") => L.push(`<li class="${c}"><span>${a}</span><b>${b}</b>${k === null ? "" : `<i><u style="width:${Math.min(100, k * 100)}%"></u></i>`}${s ? `<small>${s}</small>` : ""}</li>`);
  st.ponds.forEach((p, i) => { const v = sim.pondNow[i]; li(st.ponds.length > 1 ? t("gPonds")[i] : t("gPond"), `${Math.min(v, p.need)}/${p.need}`, v / p.need, v >= p.need ? "ok" : ""); });
  if (sim.houses.length) { const w = Math.round(Math.max(...sim.houses.map((h) => h.wet))); li(t("gHouse"), `${100 - w}%`, 1 - w / 100, w > 60 ? "bad" : "", "★ " + t("s2")); }
  li(t("gSand"), sim.moved, null, sim.moved > st.par ? "bad" : "", "★ " + t("s3", { n: st.par })); li(st.ponds.length ? t("gTime") : t("gHold"), sim.started ? Math.max(0, Math.ceil(st.limit - sim.clock)) : t("gReady"), null);
  const h = L.join(""); if (goals.h !== h || full) $("#gGoals").innerHTML = goals.h = h;
}
const stars = (n) => `<div class="stars" aria-label="${n}/3">${"★".repeat(n)}<s>${"★".repeat(3 - n)}</s></div>`;
function finish(r) {
  mode = "card"; pointers.clear(); const win = r === "win", n = win ? sim.stars() : 0, st = sim.st, lav = !!st.lava; let html;
  if (win) {
    const sc = n * 300 + Math.round((Math.max(0, st.par * 1.5 - sim.moved) / (st.par * 1.5)) * 100), p = prog(), num = typeof stage === "number"; let nb = false;
    if (num) { nb = sc > (p.score[stage] || 0); p.stars[stage] = Math.max(p.stars[stage] || 0, n); p.score[stage] = Math.max(p.score[stage] || 0, sc); store.set("prog", p); }
    tone([[392, 0.12], [440, 0.12], [587, 0.12], [784, 0.35]], "triangle", 0.24);
    const dry = sim.houses.every((h) => h.peak < 25), li = (ok, s) => `<li class="${ok ? "" : "no"}">${s}</li>`;
    html = `<h2>${t(st.ponds.length ? "win" : "winH")}</h2>${stars(n)}<ul>${li(1, t("c1"))}${li(dry, t(!sim.houses.length ? "c2x" : dry ? "c2" : "c2n"))}${li(sim.moved <= st.par, t("c3", { m: sim.moved, p: st.par }))}</ul><b>${t("score", { s: sc })}${nb ? " · " + t("newBest") : ""}</b><div class="row"><button class="primary" id="nx">${num ? t("next") : t("list")}</button><button id="rt">${t("retry")}</button></div>`;
  } else { tone([[294, 0.2], [220, 0.4]], "triangle", 0.2); html = `<h2>${t("lose")}</h2><p>${t(sim.houses.some((h) => h.lost) ? (lav ? "loseHouseL" : "loseHouse") : "loseTime")}</p><div class="row"><button class="primary" id="rt">${t("retry")}</button><button id="nx">${t("list")}</button></div>`; }
  $("#card").innerHTML = html; $("#cardScr").hidden = false; $("#rt").onclick = restart; $("#nx").onclick = () => (win && typeof stage === "number" ? (stage < 7 ? open(stage + 1) : ending()) : menu());
}
function ending() {
  const p = prog(), n = p.stars.reduce((a, b) => a + (b || 0), 0), s = p.score.reduce((a, b) => a + (b || 0), 0), old = store.get("best", 0); store.set("best", Math.max(old, s)); mode = "card"; tone([[392, 0.15], [523, 0.15], [587, 0.15], [784, 0.15], [1047, 0.5]], "triangle", 0.24);
  $("#card").innerHTML = `<h2>${t("endT")}</h2><p>${t("endS")}</p><div class="big-n">${t("score", { s })}</div><p>${s > old ? t("newBest") : `${t("tBest")} ${t("score", { s: old })}`}</p><p><b>${t("tStar")} ${n}/24</b></p><div class="row"><button class="primary" id="nx">${t("list")}</button><button id="rt">${t("endAgain")}</button></div>`;
  $("#cardScr").hidden = false; $("#nx").onclick = menu; $("#rt").onclick = () => { store.set("prog", { stars: [], score: [] }); open(0); };
}
/* ---------- 병풍 목록 ---------- */
const thumbs = [];
function menu() {
  mode = "menu"; pointers.clear(); $("#cardScr").hidden = $("#game").hidden = true; $("#menu").hidden = false; document.body.classList.remove("play");
  const p = prog(), now = Math.min(7, p.stars.filter(Boolean).length), el = $("#screen"); el.innerHTML = "";
  STAGES.forEach((st, i) => {
    const b = document.createElement("button"), lock = i > now; b.className = "fold" + (i === now ? " now" : ""); b.setAttribute("aria-disabled", lock);
    if (!thumbs[i]) { const s = new Sim(st), c = document.createElement("canvas"), g = c.getContext("2d"), im = new ImageData(W, H), k = 3, tmp = document.createElement("canvas"); c.width = W * k; c.height = H * k; tmp.width = W; tmp.height = H; paint(s, new Uint32Array(im.data.buffer)); tmp.getContext("2d").putImageData(im, 0, 0); backdrop(g, c.width, c.height, i); g.imageSmoothingEnabled = false; g.drawImage(tmp, 0, 0, c.width, c.height); s.houses.forEach((h) => drawHouse(g, h, k, 0)); thumbs[i] = c; }
    const c = document.createElement("canvas"); c.width = 300; c.height = 480; const f = [0.36, 0.42, 0.18, 0.5, 0.5, 0.2, 0.3, 0.36][i]; c.getContext("2d").drawImage(thumbs[i], f * (W * 3 - 300), 0, 300, 480, 0, 0, 300, 480);
    const n = p.stars[i] || 0; b.append(c); b.insertAdjacentHTML("beforeend", `<b>${t("st")[i].t}</b><span>${n ? "★".repeat(n) + "☆".repeat(3 - n) : ""}</span>`); b.setAttribute("aria-label", `${i + 1}. ${t("st")[i].t} ${n}/3`); b.onclick = () => (lock ? toast(t("locked")) : open(i)); el.append(b);
  });
  const n = p.stars.reduce((a, b) => a + (b || 0), 0); $("#playBtn").textContent = now && p.stars.filter(Boolean).length < 8 ? t("cont", { n: now + 1 }) : t("play"); $("#playBtn").onclick = () => open(p.stars.filter(Boolean).length < 8 ? now : 0); $("#bestLine").textContent = n ? t("best", { n, s: Math.max(store.get("best", 0), p.score.reduce((a, b) => a + (b || 0), 0)) }) : "";
}
$("#freeBtn").onclick = () => open("free"); $("#listBtn").onclick = menu; $("#reBtn").onclick = restart; $("#goBtn").onclick = begin;

/* ---------- AI 도전 지형 ---------- */
const useAi = (o) => { if (!Array.isArray(o.rock) || o.rock.length < 6) throw new Error(t("aiBad")); ai = { name: String(o.name || t("aiBtn")).slice(0, 40), hint: String(o.hint || "").slice(0, 120), st: custom(o) }; $("#aiDlg").close(); open("ai"); };
$("#aiBtn").onclick = () => { $("#aiNote").textContent = t(DEMO ? "aiNoteDemo" : S.key ? "aiNoteOn" : "aiNoteKey"); $("#aiDlg").showModal(); };
$("#aiClose").onclick = () => $("#aiDlg").close(); $("#aiSample").onclick = () => useAi(t("sample"));
$("#aiGo").onclick = async () => {
  if (DEMO) return useAi(t("sample")); if (!S.key) { $("#aiDlg").close(); toast(t("needKey")); return $("#keyBtn").click(); }
  const b = $("#aiGo"), want = $("#aiIn").value.trim() || (S.lang === "ko" ? "낙타 등처럼 봉우리 두 개" : "two peaks like a camel"); b.disabled = true; $("#aiNote").textContent = t("aiWait");
  try {
    const arr = (d) => ({ type: "ARRAY", items: { type: "INTEGER" }, minItems: 12, maxItems: 12, description: d });
    useAi(await gemini(`You design one level of a 2D side-view falling-sand puzzle. Water is released from a high reservoir on the left and must reach a pond on the right without flooding houses. Theme: "${want}". Give 12 samples from left to right of the ground between them. rock: height of solid rock 0..90 (left side may be high, right side lower). sand: thickness of loose sand on top 0..55 that forms hills blocking the water. houses: 1 or 2 sample indexes 0..10 where a house stands (choose places with sand thickness 0 on that and the next two samples). name: short title, hint: one friendly sentence, both in ${langName()}.`,
      { type: "OBJECT", properties: { name: { type: "STRING" }, hint: { type: "STRING" }, rock: arr("rock height"), sand: arr("sand thickness"), houses: { type: "ARRAY", items: { type: "INTEGER" } } }, required: ["name", "hint", "rock", "sand", "houses"] }));
  } catch (e) { $("#aiNote").textContent = t("fail") + ": " + e.message; }
  b.disabled = false;
};

/* ---------- 크기·매 프레임 ---------- */
function layout() {
  if (mode === "menu" || !sim) return; const g = $("#game"), cs = getComputedStyle(g), land = innerHeight <= 480, narrow = innerWidth <= 820 && !land, f = $("#frame"); let w, h;
  if (narrow) { w = innerWidth; h = innerHeight - $(".info").offsetHeight - 330; } else { const cols = cs.gridTemplateColumns.split(" ").map(parseFloat); w = cols[1]; h = g.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (land ? 0 : $(".bar").offsetHeight + 12); }
  const b = narrow ? [0, 10] : [14, 14], cw = Math.floor(Math.min(w - b[0], Math.max(150, h - b[1]) * 1.5)); f.style.setProperty("--cw", cw + b[0] + "px"); f.style.setProperty("--ch", Math.round(cw / 1.5) + b[1] + "px");
  dpr = Math.min(2, devicePixelRatio || 1); ov.width = Math.round(cw * dpr); ov.height = Math.round((cw / 1.5) * dpr); bg = document.createElement("canvas"); bg.width = Math.round(cw * dpr); bg.height = ov.height; backdrop(bg.getContext("2d"), bg.width, bg.height, typeof stage === "number" ? stage : 0); f.style.backgroundImage = `url(${bg.toDataURL("image/jpeg", 0.9)})`; f.style.backgroundSize = "100% 100%"; f.style.backgroundOrigin = "content-box";
}
addEventListener("resize", layout);
let flow = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; clock++;
  if (mode === "menu" || !sim) return;
  if (!$("dialog[open]")) {
    acc = Math.min(acc + dt * HZ, 8); sim.sunOn = null; let r = "";
    while (acc >= 1) { acc--; if (mode === "play") for (const p of pointers.values()) use(p.x, p.y); sim.step(mode !== "play"); if (mode === "play" && !r) r = sim.status(); }
    if (r && mode === "play") finish(r);
    for (const [x, y] of sim.steam.splice(0)) if (sim.puffs.length < 40 && Math.random() < 0.3) sim.puffs.push({ x, y, a: 1 }); sim.puffs = sim.puffs.filter((p) => ((p.y -= dt * 22), (p.a -= dt * 1.4) > 0));
    if (sim.started && mode === "play" && now - flow > 240 && (sim.st.water || sim.st.tank || sim.st.rain || sim.st.wave) && sim.clock < 20) { flow = now; noise(0.3, 0.035, 500 + Math.random() * 500); }
  }
  paint(sim); cx.putImageData(img, 0, 0); overlay(now); if (clock % 6 === 0) { goals(); amounts(); }
}
setupChrome({ onLang() { if (mode === "menu") menu(); else { const m = mode; texts(); buildTools(); goals(true); if (m === "card") restart(); } } });
menu(); requestAnimationFrame(frame); document.fonts?.ready.then(layout);
window.__sand = { get sim() { return sim; }, get mode() { return mode; }, get stage() { return stage; }, STAGES };
