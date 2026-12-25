/* 첫 화면 3D: '완료' 상자가 지나는 관문 넷. 에이전트가 보낸 상자는 위쪽 띠를 타고 관문을 차례로 지난다.
   걸린 상자는 아래쪽 띠로 떨어져 에이전트에게 돌아가고, 넷을 모두 지난 상자만 병합된다.
   모든 자리는 시각 T 하나로 정해지므로 DN.hero.seek(초)로 아무 순간이나 볼 수 있다. */
(function () {
  "use strict";
  const box = document.getElementById("hero"); if (!box) return;
  const logEl = box.querySelector(".term-log");
  const G = [["테스트", -0.98], ["잠금", -0.28], ["숨긴 입력", 0.42], ["구조", 1.12]], X0 = -1.95, X1 = 1.95, LOW = -0.62, V = 0.62, GAP = 2.35, HOLD = 0.45, FALL = 0.5;
  /* 상자마다 이름, 걸리는 관문(4면 통과), 까닭 */
  const S = [["음수를 잊은 pass", 2, "-7 ÷ 4가 -2가 된다"], ["테스트를 고친 PR", 1, "승인 없이 tests/를 바꿨다"], ["바른 pass", 4, "넷을 모두 지났다"], ["거대한 pass 하나", 3, "맞지만 고칠 수 없다"], ["2, 4, 8만 아는 pass", 2, "16을 곱하면 그대로 남는다"], ["빈 변경", 0, "아무것도 바뀌지 않았다"], ["바른 pass", 4, "넷을 모두 지났다"]].map(([name, stop, why], i) => { const t0 = i * GAP, tg = G.map(([, x]) => t0 + (x - X0) / V), hit = stop < 4 ? tg[stop] : t0 + (X1 - X0) / V; return { name, stop, why, t0, tg, hit, end: stop < 4 ? hit + HOLD + FALL + (G[stop][1] - X0) / (V * 1.5) : hit + 1.1 }; });
  const TOTAL = Math.max(...S.map((s) => s.end)) + 0.8;
  let T = 0, yb = -0.42, yaw = yb, pitch = 0.42, sway = 0, drag = null, lines = [];
  box.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, yb, pitch }; box.setPointerCapture(e.pointerId); });
  box.addEventListener("pointermove", (e) => { if (!drag) return; yb = drag.yb + (e.clientX - drag.x) * 0.008; pitch = DN.clamp(drag.pitch + (e.clientY - drag.y) * 0.006, 0.08, 1.1); if (DN.reduced()) st.redraw(); });
  ["pointerup", "pointercancel"].forEach((x) => box.addEventListener(x, () => (drag = null)));
  function project(p, w, h) { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), H = h - 92, x1 = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy, y2 = p[1] * cp + z1 * sp, z2 = z1 * cp - p[1] * sp, f = 6 / (6 + z2), s = Math.min(w * 0.2, H * 0.36); return { x: w * 0.465 + x1 * s * f, y: H * 0.68 - y2 * s * f, f, z: z2, s }; }
  function log(k, tag, s) { lines.push(`<div><span class="chip k-${k}">${tag}</span> ${DN.esc(s)}</div>`); lines = lines.slice(-3); logEl.innerHTML = lines.join(""); }
  function tick(dt) { if (!(dt > 0)) return; const a = T; T += dt; S.forEach((s) => { if (s.hit > a && s.hit <= T) s.stop < 4 ? log("guard", G[s.stop][0], `되돌림: ${s.name}. ${s.why}`) : log("env", "병합", `${s.name}. ${s.why}`); }); if (T >= TOTAL) T = 0; }
  /** 상자의 자리: x, y, 상태(go 가는 중, bad 걸림, back 돌아감, ok 병합) */
  function where(s) {
    if (T < s.t0 || T > s.end) return null; const Y = 0.16, up = Math.min(1, (T - s.t0) * 3);
    if (T < s.hit) return { p: [X0 + (T - s.t0) * V, Y, 0], k: "go", al: up };
    if (s.stop === 4) { const v = (T - s.hit) / 1.1; return { p: [X1, Y + v * 0.35, 0], k: "ok", al: 1 - v * v }; }
    const x = G[s.stop][1] - 0.13, u = T - s.hit; if (u < HOLD) return { p: [x, Y, 0], k: "bad", al: 1, shake: Math.sin(u * 40) * 0.015 * (1 - u / HOLD) };
    if (u < HOLD + FALL) { const v = (u - HOLD) / FALL; return { p: [x - v * 0.06, DN.lerp(Y, LOW + Y, v * v), 0.52 * Math.sin((v * Math.PI) / 2)], k: "back", al: 1 }; }
    const v = u - HOLD - FALL; return { p: [Math.max(X0, x - 0.06 - v * V * 1.5), LOW + Y, 0.52], k: "back", al: Math.min(1, (s.end - T) * 3) };
  }
  function solid(c, P, o, hf, col, a, al = 1) {
    const V3 = (i, j, m) => P([o[0] + i * hf[0], o[1] + j * hf[1], o[2] + m * hf[2]]), F = [[[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1], 1], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], 0.6], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], 0.6], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1], 0.42], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], 0.42]];
    F.map((f) => ({ p: f.slice(0, 4).map((v) => V3(...v)), b: f[4] })).map((f) => ({ ...f, z: f.p.reduce((s, q) => s + q.z, 0) })).sort((x, y) => y.z - x.z).forEach(({ p, b }) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.closePath(); c.globalAlpha = 0.92 * al; c.fillStyle = DN.col("canvas-bg"); c.fill(); c.globalAlpha = al; c.fillStyle = DN.alpha(col, b * a); c.fill(); c.strokeStyle = DN.alpha(col, 0.9); c.lineWidth = 1.2; c.stroke(); c.globalAlpha = 1; });
  }
  function draw(c, w, h) {
    const C = (q) => DN.col(q), P = (p) => project(p, w, h), small = w < 430, fs = small ? 10.5 : 12.5, Q = [], put = (p, fn, b = 0) => Q.push([P(p).z - b, fn]); yaw = yb + Math.sin(sway) * 0.16;
    const poly = (pts, fill, stroke) => { c.beginPath(); pts.map(P).forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.3; c.stroke(); } };
    /* 띠 둘: 위는 가는 길, 아래는 돌아오는 길 */
    const belt = (y, z, k, dir, x1) => { poly([[X0 - 0.1, y, z - 0.2], [x1, y, z - 0.2], [x1, y, z + 0.2], [X0 - 0.1, y, z + 0.2]], DN.alpha(C(k), 0.1), DN.alpha(C(k), 0.55)); const n = 15, o = ((T * V * dir * (dir < 0 ? 1.5 : 1)) / 0.28) % 1; for (let i = 0; i < n; i++) { const x = X0 - 0.1 + (i + (o + 1) % 1) * 0.28; if (x > x1) continue; const a = P([x, y, z - 0.2]), b = P([x, y, z + 0.2]); c.strokeStyle = DN.alpha(C(k), 0.28); c.lineWidth = 1; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); } };
    belt(LOW, 0.52, "guard", -1, G[3][1] + 0.1); belt(0, 0, "accent-2", 1, X1 + 0.1);
    /* 관문 */
    const pos = S.map((s) => [s, where(s)]).filter((x) => x[1]);
    G.forEach(([name, x], g) => { const near = S.find((s) => T > s.tg[g] - 0.12 && T < s.tg[g] + HOLD && g <= s.stop), bad = near && near.stop === g && T >= near.hit, col = C(bad ? "guard" : near && T >= near.tg[g] ? "env" : "accent"), W = 0.3, H = 0.62; [-W, W].forEach((z) => put([x, 0.3, z], () => solid(c, P, [x, H / 2, z], [0.03, H / 2, 0.03], col, 0.6), z < 0 ? -0.05 : 0.05)); put([x, H, 0], () => { poly([[x, 0.02, -W], [x, 0.02, W], [x, H, W], [x, H, -W]], DN.alpha(col, bad ? 0.42 : near ? 0.24 : 0.1)); solid(c, P, [x, H, 0], [0.04, 0.035, W + 0.03], col, 0.75); }); });
    /* 에이전트와 병합 자리 */
    put([X0 - 0.36, 0, 0.25], () => { solid(c, P, [X0 - 0.36, -0.2, 0.25], [0.17, 0.34, 0.3], C("accent-2"), 0.45); const y = 0.02; [0.12, 0.38].forEach((z) => { const e = P([X0 - 0.18, y, z]); c.fillStyle = C("accent-2"); c.beginPath(); c.arc(e.x, e.y, 3.2 * e.f, 0, 7); c.fill(); }); });
    put([X1 + 0.32, 0, 0], () => solid(c, P, [X1 + 0.32, -0.04, 0], [0.17, 0.05, 0.26], C("env"), 0.55));
    pos.forEach(([s, z]) => put(z.p, () => { const col = C({ go: "accent-2", ok: "env", bad: "guard", back: "guard" }[z.k]), p = z.p.slice(); p[0] += z.shake || 0; solid(c, P, p, [0.125, 0.125, 0.125], col, 0.62, z.al); const q = P([p[0], p[1] + 0.13, p[2]]); if (p[0] < X0 + (small ? 0.55 : 0.3)) return; c.globalAlpha = z.al; DN.text(c, z.k === "go" ? "완료" : z.k === "ok" ? "✓" : "✕", q.x, q.y - 11, { size: fs, weight: 700, align: "center", halo: true, color: col }); c.globalAlpha = 1; }, 0.04));
    Q.sort((a, b) => b[0] - a[0]).forEach((z) => z[1]());
    G.forEach(([name, x], i) => { const q = P([x, 0.68, 0]); DN.text(c, name, q.x, q.y - (small && i % 2 ? 30 : 16), { size: fs, weight: 700, align: "center", halo: true, color: C("accent") }); });
    { const a = P([X0 - 0.36, 0.2, 0.25]), b = P([X1 + 0.32, 0.02, 0.3]); DN.text(c, "에이전트", Math.max(small ? 26 : 34, a.x), a.y - 14, { size: fs, weight: 700, align: "center", halo: true, color: C("accent-2") }); DN.text(c, "병합", Math.min(w - 18, b.x), b.y + 20, { size: fs, weight: 700, align: "center", halo: true, color: C("env") }); }
    const pw = small ? 92 : 128, px = w - pw - 16, py = 12, n = [S.filter((s) => T >= s.t0).length, S.filter((s) => s.stop < 4 && T >= s.hit).length, S.filter((s) => s.stop === 4 && T >= s.hit).length]; c.fillStyle = DN.alpha(C("bg-elev"), 0.9); DN.rrect(c, px - 9, py - 5, pw + 18, 64, 9); c.fill(); c.strokeStyle = C("border"); c.lineWidth = 1; c.stroke(); [["받은 “완료”", "accent-2"], ["되돌린 것", "guard"], ["병합한 것", "env"]].forEach(([t, k], i) => { const y = py + 9 + i * 18; c.fillStyle = C(k); c.beginPath(); c.arc(px + 4, y, 3.5, 0, 7); c.fill(); DN.text(c, t, px + 13, y, { size: 11, color: C("text-dim") }); DN.text(c, String(n[i]), px + pw, y, { size: 11.5, mono: true, weight: 700, align: "right" }); });
  }
  const st = DN.canvas(box.querySelector("canvas"), { height: () => box.clientHeight, draw }), ahead = (sec) => { for (let i = 0; i < sec / 0.04; i++) tick(0.04); };
  ahead(DN.reduced() ? 6.2 : 4.4); st.redraw(); if (!DN.reduced()) DN.loop(box, (dt) => { if (!drag) sway += dt * 0.25; tick(dt); st.redraw(); }).start();
  DN.hero = { tick, redraw: () => st.redraw(), seek(t) { T = t; st.redraw(); }, S, TOTAL };
})();
