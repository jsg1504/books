/* 표지 3D: 잠들지 않는 비서의 하루. 가운데 보라 상자가 클라우드 컴퓨터, 아래 파란 판이 기억,
   바닥의 고리가 24시간 시계다. 메일·일정·쇼핑·전화에서 온 신호는 대부분 조용히 기억으로 내려가고,
   몇 개만 문지기를 지나 내 휴대폰에 알림(보라)이나 승인 요청(주황)으로 뜬다.
   내가 승인하면 초록 점이 되돌아가 일을 마치고, 낯선 글이 시킨 일은 문지기에서 붉게 막힌다. */
(function () {
  "use strict";
  const box = document.getElementById("hero");
  if (!box) return;
  const logEl = box.querySelector(".term-log"), hintEl = box.querySelector(".hint"), rnd = PA.rng(7), TAU = Math.PI * 2;
  const A0 = 0.55, HOUR = 1.9, FLOOR = -0.5, RING = 1.38, UP = [0, 1, 0];
  const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const HOME = [0, 0.1, 0], BRAIN = [0, 0.46, 0], MEM = [0, -0.2, 0], GATE = at(A0, 0.76, 0.1), PHONE = at(A0, 1.4, 0.12);
  const SRC = ["메일", "일정", "쇼핑", "전화"].map((n, i) => ({ n, p: at(A0 + 1.6 + i * 0.82, 1.16, 0.5), flash: 0 }));
  const stars = Array.from({ length: 70 }, () => { const u = rnd() * TAU, v = 0.15 + rnd() * 1.25; return [Math.cos(u) * Math.sin(v) * 2.6, 0.1 + Math.cos(v) * 1.5, Math.sin(u) * Math.sin(v) * 2.6, 0.4 + rnd() * 0.6]; });
  /* [시각, 종류, 보낸 곳, 기록, 휴대폰에 뜨는 글, 승인 뒤 기록] */
  const DAY = [
    [1.2, "quiet", 0, "밤 메일은 아침에 알린다"],
    [3.5, "quiet", 2, "택배 소식도 아침에 알린다"],
    [6, "beat", -1, "둘러봤다. 알릴 것 없음"],
    [7.5, "tell", -1, "아침 브리핑을 보냈다", "일정 3개, 답장할 메일 2통"],
    [9, "beat", -1, "둘러봤다. 알릴 것 없음"],
    [10.1, "tell", 1, "바뀐 회의 시간을 알렸다", "3시 회의가 4시로 바뀌었어요"],
    [11.7, "quiet", 0, "뉴스레터 4통을 정리했다"],
    [12.6, "ask", 2, "주문해도 되는지 물었다", "기저귀 27,900원, 주문할까요?", "승인받고 주문했다"],
    [15.4, "stop", 0, "메일이 시킨 송금을 막았다"],
    [16.8, "ask", 3, "전화해도 되는지 물었다", "토요일 7시, 전화로 예약할까요?", "전화로 예약했다"],
    [19.5, "tell", 1, "내일 챙길 일을 알렸다", "내일 2시 치과예요"],
    [21, "quiet", 2, "광고 6개를 조용히 넘겼다"],
    [23, "beat", -1, "조용한 시간이 시작됐다"],
  ];
  let hour = 5.4, yaw = -1.2, yb = -1.2, sway = 0, pitch = 0.4, drag = null, parts = [], timers = [], lines = [], awake = 0, pulse = 0, gateHit = 0, memHit = 0, bub = null, amb = 0.5, cnt;
  const zero = () => (cnt = { wake: 0, quiet: 0, tell: 0, ask: 0, stop: 0 });
  box.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, yb, pitch }; box.setPointerCapture(e.pointerId); });
  box.addEventListener("pointermove", (e) => { if (!drag) return; yb = drag.yb + (e.clientX - drag.x) * 0.008; pitch = PA.clamp(drag.pitch + (e.clientY - drag.y) * 0.006, 0.06, 1.2); if (PA.reduced()) st.redraw(); });
  ["pointerup", "pointercancel"].forEach((t) => box.addEventListener(t, () => (drag = null)));

  function project(p, w, h) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), H = h - 92;
    const x1 = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy, y2 = p[1] * cp + z1 * sp, z2 = z1 * cp - p[1] * sp;
    const f = 5 / (5 + z2), s = Math.min(w * 0.92, H * 1.25) * 0.315;
    return { x: w * 0.5 + x1 * s * f, y: H * 0.42 - y2 * s * f, f, z: z2, s };
  }
  const later = (t, fn) => timers.push({ t, fn });
  const fly = (path, col, size, dur, fn) => parts.push({ path, col, size, dur, t: 0, fn });
  function log(k, name, s) {
    lines.push(`<div><span class="chip k-${k}">${name}</span> ${PA.hm(hour)} ${PA.esc(s)}</div>`);
    logEl.innerHTML = lines.slice(-3).join("");
  }
  function act([, kind, s, line, say, done]) {
    if (kind === "beat") { log("tool", "심박", line); return; }
    if (kind === "quiet") { log("state", "기록", line); fly([HOME, MEM], "state", 4, 0.5, () => { memHit = 1; cnt.quiet++; }); return; }
    if (kind === "stop") { fly([HOME, GATE], "guard", 5.5, 0.7, () => { gateHit = 1; cnt.stop++; log("guard", "막음", line); }); return; }
    const ask = kind === "ask";
    fly([HOME, GATE, PHONE], ask ? "accent-2" : "accent", 5.5, 1.1, () => {
      const b = { say, ask, ok: false, t: 0, end: ask ? 2.9 : 3.2 }; bub = b; cnt[kind]++; log(ask ? "acc2" : "acc", ask ? "승인" : "알림", line);
      if (ask) later(1.9, () => { b.ok = true; fly([PHONE, GATE, HOME, SRC[s].p], "env", 5.5, 1.7, () => { SRC[s].flash = 1; log("env", "완료", done); }); });
    });
  }
  function fire(e) {
    awake = 1; cnt.wake++;
    if (e[2] < 0) { pulse = 1; later(0.45, () => act(e)); } else { SRC[e[2]].flash = 1; fly([SRC[e[2]].p, HOME], "ctx", 5, 0.9, () => act(e)); }
  }
  function tick(dt) {
    if (!(dt > 0)) return;
    const h0 = hour, wrap = h0 + dt / HOUR >= 24; hour = (h0 + dt / HOUR) % 24;
    if (wrap) zero();
    DAY.forEach((e) => { if (wrap ? e[0] > h0 || e[0] <= hour : e[0] > h0 && e[0] <= hour) fire(e); });
    amb -= dt;
    if (amb <= 0) { amb = 0.7 + rnd() * 1.3; const s = SRC[Math.floor(rnd() * 4)]; fly([s.p, HOME, MEM], "user", 2.4, 1.5, () => { memHit = Math.max(memHit, 0.5); cnt.quiet++; }); }
    const due = []; timers.forEach((t) => { t.t -= dt; if (t.t <= 0) due.push(t); }); timers = timers.filter((t) => t.t > 0); due.forEach((t) => t.fn());
    const end = []; parts.forEach((p) => { p.t += dt; if (p.t >= p.dur) end.push(p); }); parts = parts.filter((p) => p.t < p.dur); end.forEach((p) => p.fn && p.fn());
    awake = Math.max(0, awake - dt * 0.28); pulse = Math.max(0, pulse - dt * 0.7); gateHit = Math.max(0, gateHit - dt * 0.6); memHit = Math.max(0, memHit - dt * 1.4); SRC.forEach((s) => (s.flash = Math.max(0, s.flash - dt * 0.8)));
    if (bub && (bub.t += dt) > bub.end) bub = null;
  }

  const add = (p, u, k) => [p[0] + u[0] * k, p[1] + u[1] * k, p[2] + u[2] * k];
  const X1 = [1, 0, 0], Z1 = [0, 0, 1];
  function solid(c, w, h, o, ax, hf, col, a) {
    const V = (i, j, k) => project(add(add(add(o, ax[0], i * hf[0]), ax[1], j * hf[1]), ax[2], k * hf[2]), w, h);
    const F = [[[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1], 1], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], 0.62], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], 0.62], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1], 0.4], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], 0.4], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], 0.3]];
    F.map((f) => ({ p: f.slice(0, 4).map((v) => V(...v)), b: f[4] })).map((f) => ({ ...f, z: f.p.reduce((s, q) => s + q.z, 0) })).sort((x, y) => y.z - x.z).forEach(({ p, b }) => {
      c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.closePath();
      c.fillStyle = PA.col("canvas-bg"); c.globalAlpha = 0.8; c.fill(); c.globalAlpha = 1; c.fillStyle = PA.alpha(col, b * a); c.fill(); c.strokeStyle = PA.alpha(col, 0.75); c.lineWidth = 1; c.stroke();
    });
  }
  function orb(c, p, col, r, glow) {
    const R = r * 3 * p.f, g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
    g.addColorStop(0, PA.alpha(col, glow)); g.addColorStop(1, PA.alpha(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, R, 0, TAU); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, r * p.f, 0, TAU); c.fill();
  }
  function loopPath(c, w, h, f, a0, a1, n) { c.beginPath(); for (let i = 0; i <= n; i++) { const p = project(f(a0 + ((a1 - a0) * i) / n), w, h); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); } }
  const ang = (hr) => (hr / 24) * TAU - Math.PI / 2, floor = (r) => (a) => at(a, r, FLOOR);
  const along = (path, e) => { const n = path.length - 1, k = Math.min(n - 1, Math.floor(e * n)), q = e * n - k, a = path[k], b = path[k + 1]; return a.map((v, i) => PA.lerp(v, b[i], q) + (i === 1 ? Math.sin(q * Math.PI) * 0.1 : 0)); };

  function draw(c, w, h) {
    const C = (k) => PA.col(k), P = (p) => project(p, w, h), night = (1 + Math.cos((hour / 24) * TAU)) / 2, small = w < 430, fs = small ? 10.5 : 12, Q = [];
    const put = (p, fn) => Q.push([P(p).z, fn]);
    yaw = yb + Math.sin(sway) * 0.35;
    /* 휴대폰과 문지기는 길을 막지 않도록 보는 쪽으로 조금 돌려 세운다 */
    const turn = (f) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), a = Math.cos(f), b = Math.sin(f); return [[cy * a + sy * b, 0, cy * b - sy * a], [sy * a - cy * b, 0, cy * a + sy * b]]; }, [N, D] = turn(0.5), [GN] = turn(0.95);
    c.fillStyle = PA.alpha(C("accent"), 0.09 * night); c.fillRect(0, 0, w, h);
    c.fillStyle = C("text-faint"); stars.forEach((s) => { const p = P(s); c.globalAlpha = 0.5 * s[3] * night; c.fillRect(p.x, p.y, 1.8, 1.8); }); c.globalAlpha = 1;

    /* 바닥과 24시간 고리 */
    loopPath(c, w, h, floor(RING), 0, TAU, 60); c.fillStyle = PA.alpha(C("surface-2"), 0.35); c.fill();
    loopPath(c, w, h, floor(RING), ang(23), ang(31), 24); c.strokeStyle = C("accent"); c.lineWidth = 4; c.stroke();
    loopPath(c, w, h, floor(RING), ang(7), ang(23), 40); c.strokeStyle = PA.alpha(C("tool"), 0.75); c.lineWidth = 2; c.stroke();
    for (let i = 0; i < 24; i++) { const a = P(at(ang(i), RING, FLOOR)), b = P(at(ang(i), RING - (i % 6 ? 0.05 : 0.12), FLOOR)); c.strokeStyle = C("axis"); c.lineWidth = i % 6 ? 1 : 2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
    if (pulse > 0) { loopPath(c, w, h, floor(RING * (1 - pulse)), 0, TAU, 48); c.strokeStyle = PA.alpha(C("tool"), pulse); c.lineWidth = 2.5; c.stroke(); }
    const o = P([0, FLOOR, 0]), now = P(at(ang(hour), RING, FLOOR)); c.strokeStyle = PA.alpha(C("tool"), 0.7); c.lineWidth = 1.6; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(now.x, now.y); c.stroke(); orb(c, now, C("tool"), 5.5, 0.5);

    /* 길 */
    SRC.forEach((s) => { const a = P(s.p), b = P(HOME); c.strokeStyle = PA.alpha(C("ctx"), 0.25 + 0.5 * s.flash); c.lineWidth = 1.2; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]); });
    { const a = P(HOME), b = P(PHONE); c.strokeStyle = PA.alpha(C("user"), 0.5); c.lineWidth = 1.2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }

    /* 물체: 먼 것부터. 이름표는 모아 두었다가 물체를 다 그린 뒤 맨 위 층에 놓는다(물체 뒤로 숨지 않게) */
    const T = [], lab = (s, p, own, o = {}) => T.push({ s, x: p.x, y: p.y, own, o: { size: fs, weight: 700, align: "center", halo: true, ...o } });
    const rectOf = (ps) => { const xs = ps.map((q) => q.x), ys = ps.map((q) => q.y), x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; };
    const corners = (o, ax, hf) => [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => P(add(add(add(o, ax[0], i * hf[0]), ax[1], j * hf[1]), ax[2], k * hf[2])))));
    const OB = { mem: rectOf(corners([0, -0.33, 0], [X1, UP, Z1], [0.24, 0.118, 0.24])), home: rectOf(corners(HOME, [X1, UP, Z1], [0.27, 0.16, 0.27])), phone: rectOf(corners(PHONE, [N, UP, D], [0.15, 0.27, 0.02])),
      gate: rectOf(Array.from({ length: 12 }, (_, i) => P(add(add(GATE, GN, Math.cos((i / 12) * TAU) * 0.22), UP, Math.sin((i / 12) * TAU) * 0.26)))) };
    { const b = P(BRAIN), r = OB.home, x0 = Math.min(r[0], b.x - 12), y0 = Math.min(r[1], b.y - 12); OB.home = [x0, y0, Math.max(r[0] + r[2], b.x + 12) - x0, Math.max(r[1] + r[3], b.y + 12) - y0]; }
    SRC.forEach((s, i) => (OB["src" + i] = rectOf(corners(s.p, [X1, UP, Z1], [0.085, 0.085, 0.085]))));
    [0, 1, 2].forEach((i) => put([0, -0.42 + i * 0.09, 0], () => solid(c, w, h, [0, -0.42 + i * 0.09, 0], [X1, UP, Z1], [0.24, 0.028, 0.24], C("state"), 0.5 + 0.5 * memHit)));
    put(HOME, () => { solid(c, w, h, HOME, [X1, UP, Z1], [0.27, 0.16, 0.27], C("accent"), 0.3 + 0.55 * awake); });
    put(BRAIN, () => { const p = P(BRAIN); orb(c, p, C("accent"), 8, 0.25 + 0.5 * awake); if (awake > 0.05) { c.strokeStyle = PA.alpha(C("accent"), awake); c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 14 * p.f, hour * 14, hour * 14 + 4); c.stroke(); } });
    SRC.forEach((s, i) => put(s.p, () => { const p = P(s.p); solid(c, w, h, s.p, [X1, UP, Z1], [0.085, 0.085, 0.085], C("ctx"), 0.5 + 0.5 * s.flash); lab(s.n, { x: p.x, y: p.y - 23 * p.f }, "src" + i); }));
    put(GATE, () => { const col = gateHit > 0 ? C("guard") : C("env"); loopPath(c, w, h, (a) => add(add(GATE, GN, Math.cos(a) * 0.22), UP, Math.sin(a) * 0.26), 0, TAU, 30); c.fillStyle = PA.alpha(col, 0.1 + 0.4 * gateHit); c.fill(); c.strokeStyle = col; c.lineWidth = 3 + 3 * gateHit; c.stroke(); lab("문지기", P(add(GATE, UP, -0.36)), "gate"); });
    put(PHONE, () => { solid(c, w, h, PHONE, [N, UP, D], [0.15, 0.27, 0.02], C("accent-2"), 0.35 + (bub ? 0.4 : 0)); lab("내 휴대폰", P(add(PHONE, UP, -0.39)), "phone"); });
    parts.forEach((q) => { const pos = along(q.path, PA.ease(q.t / q.dur)); Q.push([P(pos).z - 0.3, () => orb(c, P(pos), C(q.col), q.size, 0.45)]); });
    Q.sort((a, b) => b[0] - a[0]).forEach((q) => q[1]());
    { const m = P(MEM); lab("비서의 컴퓨터", P([0, 0.68, 0]), "home"); lab("기억", { x: m.x - m.s * 0.42, y: m.y + 10 }, "mem", { align: "right" }); }
    [0, 6, 12, 18].forEach((i) => lab(i + "시", P(at(ang(i), RING + 0.17, FLOOR)), "", { size: fs - 1, weight: 400, color: C("text-dim") }));

    /* 이름표 층: 오늘 상자, 아래 기록 줄과 안내(HTML), 휴대폰 말풍선, 다른 물체, 먼저 놓인 이름표를 피해 가까운 빈자리에 쓴다 */
    const pw = small ? 78 : 136, px = w - pw - 16, py = 12, rh = small ? 0 : 18, LEG = [px - 8, py - 4, pw + 16, 26 + rh * 5];
    const html = (e) => (e && e.offsetParent ? [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight] : null);
    let BB = null;
    if (bub) { const p = P(add(PHONE, UP, 0.34)), bw = PA.textW(c, bub.say, { size: fs + 0.5, weight: 600 }) + 24, bh = bub.ask ? 52 : 30; BB = [PA.clamp(p.x - bw / 2, 8, w - bw - 8), Math.max(py + 34 + rh * 5, p.y - bh - 6), bw, bh]; }
    {
      const over = (r, U) => U.reduce((s, u) => s + (u ? Math.max(0, Math.min(r[0] + r[2], u[0] + u[2]) - Math.max(r[0], u[0])) * Math.max(0, Math.min(r[1] + r[3], u[1] + u[3]) - Math.max(r[1], u[1])) : 0), 0);
      const used = [LEG, html(logEl), html(hintEl), BB];
      T.sort((a, b) => (a.own ? 0 : 1) - (b.own ? 0 : 1)).forEach((t) => {
        const tw = PA.textW(c, t.s, t.o) + 6, th = t.o.size + 6, bx = (x) => (t.o.align === "right" ? x - tw + 3 : x - tw / 2), mine = OB[t.own];
        const others = Object.keys(OB).filter((k) => k !== t.own).map((k) => OB[k]), up = mine ? t.y < mine[1] + mine[3] / 2 : true;
        /* 후보 자리마다 점수를 매긴다: 제자리에서 먼 만큼 + 글자·상자와 겹친 넓이(무겁게) + 물체와 겹친 넓이(가볍게). 자리를 옮기면 자기 물체도 피한다 */
        let best = null;
        for (const dx of [0, -tw / 2 - 8, tw / 2 + 8, -tw - 14, tw + 14]) for (const dy of [0, -8, 8, -14, 14, -21, 21, -27, 27, -40, 40]) {
          const x = t.x + dx, y = t.y + dy, r = [bx(x), y - th / 2, tw, th], g = [r[0] + 3, y - t.o.size / 2, tw - 6, t.o.size];
          if (g[0] < 1 || g[0] + g[2] > w - 1 || g[1] < 1 || g[1] + g[3] > h - 1) continue;
          const sc = Math.abs(dx) * 0.8 + Math.abs(dy) + (dy && (dy < 0) !== up ? 6 : 0) + 4 * over(r, used) + 0.6 * (over(g, others) + (dx || dy ? over(g, [mine]) : 0));
          if (!best || sc < best[3]) best = [x, y, r, sc];
        }
        if (!best) best = [t.x, t.y, [bx(t.x), t.y - th / 2, tw, th]];
        used.push(best[2]); PA.text(c, t.s, best[0], best[1], t.o);
      });
    }

    /* 오늘 하루 */
    c.fillStyle = PA.alpha(C("bg-elev"), 0.88); PA.rrect(c, px - 8, py - 4, pw + 16, 26 + rh * 5, 9); c.fill(); c.strokeStyle = C("border"); c.lineWidth = 1; c.stroke();
    PA.text(c, "오늘", px, py + 9, { size: fs, weight: 700 }); PA.text(c, PA.hm(hour), px + pw, py + 9, { size: fs + 1, weight: 700, mono: true, align: "right" });
    if (!small) [["깨어남", "tool", "wake"], ["조용히 기록", "state", "quiet"], ["알림", "accent", "tell"], ["승인 요청", "accent-2", "ask"], ["막음", "guard", "stop"]].forEach(([t, k, v], i) => { const y = py + 28 + i * rh; c.fillStyle = C(k); c.beginPath(); c.arc(px + 4, y, 3.5, 0, TAU); c.fill(); PA.text(c, t, px + 13, y, { size: 11, color: C("text-dim") }); PA.text(c, String(cnt[v]), px + pw, y, { size: fs - 0.5, mono: true, align: "right" }); });

    /* 휴대폰에 뜬 글 */
    if (bub) {
      const [x, y, bw, bh] = BB, k = bub.ask ? C("accent-2") : C("accent");
      c.globalAlpha = Math.min(1, bub.t * 5, (bub.end - bub.t) * 4); c.fillStyle = C("bg-elev"); PA.rrect(c, x, y, bw, bh, 10); c.fill(); c.strokeStyle = k; c.lineWidth = 2; c.stroke(); PA.text(c, bub.say, x + 12, y + 16, { size: fs + 0.5, weight: 600 });
      if (bub.ask) { c.fillStyle = bub.ok ? C("env") : PA.alpha(C("accent-2"), 0.18); PA.rrect(c, x + 12, y + 27, 62, 18, 6); c.fill(); PA.text(c, bub.ok ? "승인했다" : "승인", x + 43, y + 36.5, { size: fs - 0.5, weight: 700, align: "center", color: bub.ok ? C("canvas-bg") : C("text") }); } c.globalAlpha = 1;
    }
  }
  zero();
  const st = PA.canvas(box.querySelector("canvas"), { height: () => box.clientHeight, draw });
  if (PA.reduced()) { while (hour < 13.6 || hour > 20) tick(0.04); st.redraw(); } else { for (let i = 0; i < 40; i++) tick(0.04); st.redraw(); PA.loop(box, (dt) => { if (!drag) sway += dt * 0.22; tick(dt); st.redraw(); }).start(); }
  PA.hero = { tick, redraw: () => st.redraw(), get hour() { return hour; } };
})();
