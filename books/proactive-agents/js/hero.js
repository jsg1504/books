/* 표지 3D: 하린의 책상으로 떨어지는 한 주의 신호. js/week.js의 신호 52개가 제 시각에 위에서 내려와
   거름망 세 겹을 지난다. 감지(광고, 뉴스레터, 택배, 저절로 풀린 빌드는 여기서 거른다), 필요(p가 0.5보다 낮으면 가만히),
   때(다음 마디까지 기다린다). 남은 것만 책상에 닿는다. 책상 둘레의 띠는 하린의 하루이고 색이 짙을수록 몰입한 때다.
   모든 자리는 시각 T 하나로 정해지므로 NB.hero.seek(요일, 시각)으로 아무 순간이나 볼 수 있다. */
(function () {
  "use strict";
  const box = document.getElementById("hero");
  if (!box) return;
  const W = NB.WEEK, logEl = box.querySelector(".term-log"), hintEl = box.querySelector(".hint"), TAU = Math.PI * 2, UP = [0, 1, 0];
  const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const R = [{ n: "감지", k: "ctx", y: 0.8, r: 1.16 }, { n: "필요", k: "tool", y: 0.38, r: 0.94 }, { n: "때", k: "accent-2", y: -0.02, r: 0.72 }], DESK = -0.66, DAY = { r: 1.06, y: -0.8 };
  const IN = 0.55, STEP = 0.4, DROP = 0.45, FADE = 1.1, T0 = 8.35, T1 = 19.3, TH = 0.5;
  /* 신호마다 어디까지 가는지와 그 시각을 미리 정한다 */
  const S = W.sig.map((s, i) => {
    const cut = ["news", "promo", "ship"].includes(s.kind) || s.s.includes("다시 성공"), stop = cut ? 0 : s.p < TH ? 1 : 3, t3 = s.t + STEP * 2, go = Math.max(t3, W.nextBreak(s.d, s.t));
    return { s, i, stop, a: i * 2.39996, q: 0.32 + 0.52 * ((i * 0.618) % 1), out: s.t + STEP * stop, t3, go, land: go + DROP };
  });
  const TOT = { all: S.length, desk: S.filter((x) => x.stop === 3).length, right: S.filter((x) => x.stop === 3 && x.s.need).length };
  let d = 0, T = 9.6, yb = -0.5, yaw = yb, pitch = 0.36, sway = 0, drag = null, lines = [], pulse = 0;
  box.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, yb, pitch }; box.setPointerCapture(e.pointerId); });
  box.addEventListener("pointermove", (e) => { if (!drag) return; yb = drag.yb + (e.clientX - drag.x) * 0.008; pitch = NB.clamp(drag.pitch + (e.clientY - drag.y) * 0.006, 0.08, 1.1); if (NB.reduced()) st.redraw(); });
  ["pointerup", "pointercancel"].forEach((x) => box.addEventListener(x, () => (drag = null)));

  function project(p, w, h) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), H = h - 92;
    const x1 = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy, y2 = p[1] * cp + z1 * sp, z2 = z1 * cp - p[1] * sp;
    const f = 5 / (5 + z2), s = Math.min(w * 0.92, H * 1.2) * (w < 430 ? 0.315 : 0.325);
    return { x: w * (w < 430 ? 0.42 : 0.4) + x1 * s * f, y: H * (w < 430 ? 0.55 : 0.51) - y2 * s * f, f, z: z2, s };
  }
  function log(k, tag, s) { lines.push(`<div><span class="chip k-${k}">${tag}</span> ${NB.esc(s)}</div>`); lines = lines.slice(-3); logEl.innerHTML = lines.join(""); }
  function tick(dt) {
    if (!(dt > 0)) return;
    const a = T; T += dt * 0.62; pulse = Math.max(0, pulse - dt);
    const hit = (t) => t > a && t <= T;
    S.forEach((x) => { if (x.s.d !== d) return; if (x.stop === 0 && hit(x.out)) log("ctx", "감지", `거른다: ${x.s.s}`); if (x.stop === 1 && hit(x.out)) log("tool", "필요", `${Math.round(x.s.p * 100)}%, 가만히: ${x.s.s}`); if (x.stop === 3 && hit(x.land)) { pulse = 1; log("acc", NB.hm(x.go), x.s.act + ": " + x.s.s); } });
    if (T >= T1) { T = T0; d = (d + 1) % 5; }
  }
  /** 신호 하나의 자리. 아직 안 왔거나 사라졌으면 null */
  function where(x) {
    if (x.s.d !== d) return null;
    const s = x.s, u = T - (s.t - IN); if (u < 0) return null;
    const on = (i) => at(x.a + (T - 9) * 0.05, R[i].r * x.q, R[i].y), mix = (p, q, v) => p.map((z, i) => NB.lerp(z, q[i], v)), E = (v) => { const z = NB.clamp(v, 0, 1); return z * z * (3 - 2 * z); };
    if (T < s.t) { const p = on(0); return { p: [p[0] * 1.05, NB.lerp(1.5, p[1], (u / IN) ** 1.6), p[2] * 1.05], al: Math.min(1, (u / IN) * 2.5), live: 1 }; }
    if (T >= x.out && x.stop < 3) { const v = (T - x.out) / FADE; if (v >= 1) return null; const ring = R[x.stop], p = on(x.stop), z = at(x.a + (T - 9) * 0.05, ring.r * 1.1 + 0.12, ring.y), e = E(v * 1.7), g = Math.max(0, v - 0.55) / 0.45; const q = mix(p, z, e); q[1] -= g * g * 0.5; return { p: q, al: 1 - g, live: 0 }; }
    if (T < x.t3) { const v = (T - s.t) / STEP, i = Math.min(1, Math.floor(v)); return { p: mix(on(i), on(i + 1), E((v - i) * 1.35 - 0.35)), al: 1, live: 1 }; }
    if (T < x.go) return { p: on(2), al: 1, live: 1, wait: 1 };
    if (T < x.land) { const v = (T - x.go) / DROP; return { p: mix(on(2), at(x.a, 0.3, DESK + 0.14), v * v), al: 1, live: 1 }; }
    const v = (T - x.land) / 0.9; return v < 1 ? { p: at(x.a, 0.3, DESK + 0.14), al: 1 - v, live: 1, done: v } : null;
  }

  const add = (p, u, q) => [p[0] + u[0] * q, p[1] + u[1] * q, p[2] + u[2] * q];
  function solid(c, P, o, hf, col, a) {
    const V = (i, j, m) => P([o[0] + i * hf[0], o[1] + j * hf[1], o[2] + m * hf[2]]);
    const F = [[[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1], 1], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], 0.6], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], 0.6], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1], 0.42], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], 0.42]];
    F.map((f) => ({ p: f.slice(0, 4).map((v) => V(...v)), b: f[4] })).map((f) => ({ ...f, z: f.p.reduce((s, q) => s + q.z, 0) })).sort((x, y) => y.z - x.z).forEach(({ p, b }) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.closePath(); c.fillStyle = NB.col("canvas-bg"); c.globalAlpha = 0.9; c.fill(); c.globalAlpha = 1; c.fillStyle = NB.alpha(col, b * a); c.fill(); c.strokeStyle = NB.alpha(col, 0.85); c.lineWidth = 1.2; c.stroke(); });
  }
  function halo(c, p, col, r, g) { if (g <= 0) return; const q = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); q.addColorStop(0, NB.alpha(col, g)); q.addColorStop(1, NB.alpha(col, 0)); c.fillStyle = q; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fill(); }

  function draw(c, w, h) {
    const C = (q) => NB.col(q), P = (p) => project(p, w, h), small = w < 430, fs = small ? 11 : 12, Q = [], put = (p, fn, b = 0) => Q.push([P(p).z - b, fn]);
    yaw = yb + Math.sin(sway) * 0.35;
    const now = NB.clamp(T, 9, 18), seg = W.at(d, Math.min(17.99, now)), circle = (r, y) => { c.beginPath(); for (let i = 0; i <= 64; i++) { const p = P(at((i / 64) * TAU, r, y)); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); } };

    /* 하루 띠: 9시부터 18시까지 한 바퀴의 11/12 */
    const ang = (t) => -Math.PI / 2 + ((t - 9) / 9) * TAU * 0.92;
    W.seg[d].forEach(([a, b, , f]) => { const n = Math.max(2, Math.ceil((b - a) * 6)), pts = []; for (let i = 0; i <= n; i++) pts.push(P(at(ang(NB.lerp(a, b, i / n)) + (i === n ? -0.012 : 0), DAY.r, DAY.y))); for (let i = n; i >= 0; i--) pts.push(P(at(ang(NB.lerp(a, b, i / n)) + (i === n ? -0.012 : 0), DAY.r - 0.13, DAY.y))); c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); const on = a === seg[0]; c.fillStyle = NB.alpha(C("accent-2"), 0.1 + f * 0.42 + (on ? 0.15 : 0)); c.fill(); if (on) { c.strokeStyle = C("accent-2"); c.lineWidth = 1.8; c.stroke(); } });
    { const a = P(at(ang(now), DAY.r + 0.07, DAY.y)), b = P(at(ang(now), DAY.r - 0.2, DAY.y)); c.strokeStyle = C("text"); c.lineWidth = 2.6; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }

    /* 거름망: 아래부터 바닥면, 그물, 테 */
    const wait = S.filter((x) => x.s.d === d && x.stop === 3 && T >= x.t3 && T < x.go).length;
    R.slice().reverse().forEach((g) => { circle(g.r, g.y); c.fillStyle = NB.alpha(C(g.k), g.n === "때" && wait ? 0.17 : 0.085); c.fill(); c.strokeStyle = NB.alpha(C(g.k), 0.16); c.lineWidth = 1; for (let i = -3; i <= 3; i++) { const o = (i / 4) * g.r, m = Math.sqrt(g.r * g.r - o * o); [[[o, g.y, -m], [o, g.y, m]], [[-m, g.y, o], [m, g.y, o]]].forEach(([u, v]) => { const a = P(u), b = P(v); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }); } });
    R.forEach((g) => { const M = 32; for (let i = 0; i < M; i++) { const u = (i / M) * TAU, v = ((i + 1) / M) * TAU; put(at((u + v) / 2, g.r, g.y), () => { const a = P(at(u, g.r, g.y)), b = P(at(v, g.r, g.y)); c.strokeStyle = NB.alpha(C(g.k), NB.clamp(0.95 - (a.z + 1.2) * 0.26, 0.4, 0.95)); c.lineWidth = 2.2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }); } });

    /* 책상, 화면, 하린 */
    put([0, DESK, 0], () => { if (pulse) halo(c, P([0, DESK + 0.1, 0]), C("accent"), 78 * pulse + 18, 0.55 * pulse); solid(c, P, [0, DESK, 0], [0.42, 0.022, 0.25], C("accent-2"), 0.42); solid(c, P, [0, DESK + 0.12, 0.02], [0.15, 0.085, 0.01], C("accent"), 0.3 + 0.6 * pulse); });
    { const o = [0, 0, 0.42]; put([0, DESK, 0.42], () => { const a = P([o[0] - 0.13, DESK - 0.16, o[2]]), b = P([o[0] + 0.13, DESK - 0.16, o[2]]), m = P([o[0] + 0.075, DESK + 0.13, o[2]]), n = P([o[0] - 0.075, DESK + 0.13, o[2]]), H = P([0, DESK + 0.235, o[2]]), col = C("accent-2"), r = 0.085 * H.s * H.f; c.lineJoin = "round"; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(m.x, m.y); c.lineTo(n.x, n.y); c.closePath(); c.fillStyle = C("canvas-bg"); c.fill(); c.fillStyle = NB.alpha(col, 0.55); c.fill(); c.strokeStyle = col; c.lineWidth = 1.8; c.stroke(); c.beginPath(); c.arc(H.x, H.y, r, 0, TAU); c.fillStyle = C("canvas-bg"); c.fill(); c.fillStyle = NB.alpha(col, 0.8); c.fill(); c.stroke(); }); }

    /* 신호: 살아 있으면 연두, 걸러지면 회색 */
    const OB = {}, live = [];
    S.forEach((x) => {
      const z = where(x); if (!z || z.al <= 0) return; live.push(x);
      put(z.p, () => { const p = P(z.p), r = (small ? 5.2 : 6.2) * p.f, col = z.live ? C(T < x.s.t ? "ctx" : "accent") : C("user"); c.globalAlpha = z.al; if (z.live) { const q = P(add(z.p, UP, 0.16)); if (!z.wait && !z.done) { c.strokeStyle = NB.alpha(col, 0.4); c.lineWidth = 2; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(p.x, p.y); c.stroke(); } halo(c, p, col, r * 2.6, z.wait ? 0.55 : 0.35); } c.fillStyle = C("canvas-bg"); NB.rrect(c, p.x - r * 1.25, p.y - r * 0.85, r * 2.5, r * 1.7, 2.5); c.fill(); c.fillStyle = NB.alpha(col, z.live ? 0.9 : 0.35); c.fill(); c.strokeStyle = col; c.lineWidth = 1.2; c.stroke(); c.strokeStyle = z.live ? C("canvas-bg") : col; c.beginPath(); c.moveTo(p.x - r * 1.05, p.y - r * 0.6); c.lineTo(p.x, p.y + r * 0.2); c.lineTo(p.x + r * 1.05, p.y - r * 0.6); c.stroke(); c.globalAlpha = 1; }, 0.05);
    });
    Q.sort((a, b) => b[0] - a[0]).forEach((z) => z[1]());

    /* 이름표: 거름망의 화면 왼쪽 끝에 붙인다 */
    R.forEach((g) => { let L = null; for (let i = 0; i < 48; i++) { const p = P(at((i / 48) * TAU, g.r, g.y)); if (!L || p.x < L.x) L = p; } const o = { size: fs + 0.5, weight: 700, halo: true, color: C(g.k) }, tw = NB.textW(c, g.n, o); NB.text(c, g.n, Math.max(4, L.x - tw - 7), L.y, o); });
    /* 오른쪽 위 표 */
    const pw = small ? 100 : 158, px = w - pw - 16, py = 12, done = S.filter((x) => x.s.d < d || (x.s.d === d && T >= x.s.t)), LEG = [px - 9, py - 5, pw + 18, small ? 62 : 80];
    c.fillStyle = NB.alpha(C("bg-elev"), 0.9); NB.rrect(c, ...LEG, 9); c.fill(); c.strokeStyle = C("border"); c.lineWidth = 1; c.stroke();
    NB.text(c, `${W.DAYS[d]}요일 ${NB.hm(now)}`, px, py + 9, { size: fs + 0.5, weight: 700 }); if (!small) NB.text(c, T > 18 ? "퇴근" : seg[2], px + pw, py + 9, { size: fs, align: "right", color: C("accent-2"), weight: 700 });
    const row = (y, s, n, k) => { c.fillStyle = C(k); c.beginPath(); c.arc(px + 4, y, 3.5, 0, TAU); c.fill(); NB.text(c, s, px + 13, y, { size: 11, color: C("text-dim") }); NB.text(c, String(n), px + pw, y, { size: 11.5, mono: true, weight: 700, align: "right" }); };
    row(py + 29, "온 신호", done.length, "ctx"); row(py + 47, "책상에 닿은 것", S.filter((x) => x.stop === 3 && (x.s.d < d || (x.s.d === d && T >= x.land))).length, "accent"); if (!small) row(py + 65, "마디를 기다리는 것", wait, "accent-2");
  }
  const st = NB.canvas(box.querySelector("canvas"), { height: () => box.clientHeight, draw });
  const ahead = (sec) => { for (let i = 0; i < sec / 0.04; i++) tick(0.04); };
  if (NB.reduced()) { ahead(3.6); st.redraw(); } else { ahead(1.2); st.redraw(); NB.loop(box, (dt) => { if (!drag) sway += dt * 0.2; tick(dt); st.redraw(); }).start(); }
  NB.hero = { tick, redraw: () => st.redraw(), seek(dd, tt) { d = dd; T = tt; st.redraw(); }, TOT, S };
})();
