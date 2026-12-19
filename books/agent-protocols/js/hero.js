/* 표지 3D: 규약의 탑. 가운데 기둥을 오르내리는 청록 구슬이 내 에이전트다.
   여섯 고리가 층이고 층마다 상대가 하나씩 있다(화면, 에디터, 도구, 다른 에이전트, 가게, 지갑).
   맨 아래 보라 바닥은 모든 층이 함께 쓰는 발견과 신원이다. 출장 예약 한 건의 편지 스무 통이
   층을 옮겨 다니며 오가고, 아래 기록 줄에 그 순간의 메시지가 찍힌다. */
(function () {
  "use strict";
  const box = document.getElementById("hero");
  if (!box) return;
  const logEl = box.querySelector(".term-log"), hintEl = box.querySelector(".hint"), TAU = Math.PI * 2, UP = [0, 1, 0];
  const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  /* 층: [이름, 역할색, 대표 규약, 기록 줄의 색 이름, 그림(앞면에 긋는 선, 칸은 -1~1)] */
  const L = [
    ["화면", "accent-2", "AG-UI", "acc2", [[[-0.7, 0.55], [0.7, 0.55]], [[-0.7, 0.1], [0.35, 0.1]], [[0.15, -0.5], [0.7, -0.5]]]],
    ["에디터", "accent", "ACP", "acc", [[[-0.35, 0.55], [-0.75, 0], [-0.35, -0.55]], [[0.35, 0.55], [0.75, 0], [0.35, -0.55]], [[0.12, 0.6], [-0.12, -0.6]]]],
    ["도구", "ctx", "MCP", "ctx", [[[-0.7, 0.6], [0.7, 0.6], [0.7, -0.65], [-0.7, -0.65], [-0.7, 0.6]], [[-0.7, 0.2], [0.7, 0.2]], [[-0.35, 0.8], [-0.35, 0.45]], [[0.35, 0.8], [0.35, 0.45]]]],
    ["다른 에이전트", "tool", "A2A", "tool", [[[-0.6, 0.45], [0.6, 0.45], [0.6, -0.6], [-0.6, -0.6], [-0.6, 0.45]], [[0, 0.45], [0, 0.85]], [[-0.25, 0.05], [-0.25, -0.15]], [[0.25, 0.05], [0.25, -0.15]]]],
    ["가게", "env", "UCP", "env", [[[-0.75, 0.15], [-0.55, 0.65], [0.55, 0.65], [0.75, 0.15], [-0.75, 0.15]], [[-0.6, 0.15], [-0.6, -0.7], [0.6, -0.7], [0.6, 0.15]], [[-0.15, -0.7], [-0.15, -0.2], [0.25, -0.2], [0.25, -0.7]]]],
    ["지갑", "guard", "AP2", "guard", [[[-0.75, 0.5], [0.75, 0.5], [0.75, -0.55], [-0.75, -0.55], [-0.75, 0.5]], [[0.75, 0.2], [0.25, 0.2], [0.25, -0.25], [0.75, -0.25]]]],
    ["발견과 신원", "state", "명함", "state", [[[-0.7, 0.4], [-0.25, 0.4], [-0.25, -0.2], [-0.7, -0.2], [-0.7, 0.4]], [[0, 0.35], [0.7, 0.35]], [[0, 0], [0.7, 0]], [[-0.7, -0.55], [0.5, -0.55]]]],
  ].map(([n, k, pr, chip, ico], i) => ({ n, k, pr, chip, ico, y: i < 6 ? 0.76 - i * 0.245 : -0.78, r: i < 6 ? 0.6 + i * 0.11 : 1.32, a: 0.9 + i * 2.15, flash: 0, count: 0 }));
  L.forEach((l) => (l.p = at(l.a, l.r, l.y + (l.n === "발견과 신원" ? 0.1 : 0))));
  /* 편지 스무 통: [층, 나가면 1 들어오면 0, 기록] */
  const S = [
    [0, 0, "“다음 주 부산 출장 잡아 줘”"],
    [2, 1, 'tools/call find_free_days {"week":"2027-W01"}'],
    [2, 0, '{"free":["2027-01-06","2027-01-07"]}'],
    [6, 1, "GET /.well-known/agent-card.json"],
    [6, 0, "200 OK, 서명이 맞다"],
    [3, 1, "SendMessage “서울-부산 열차와 1박”"],
    [3, 0, "TASK_STATE_INPUT_REQUIRED “창가로 할까요?”"],
    [0, 1, 'RUN_FINISHED {"outcome":{"type":"interrupt"}}'],
    [0, 0, 'resume {"seat":"window"}'],
    [3, 1, 'SendMessage {"taskId":"task-9"}'],
    [3, 0, 'TASK_STATE_COMPLETED {"total":214000}'],
    [4, 1, "POST /checkout-sessions"],
    [4, 0, '{"id":"chk_31","status":"ready_for_complete"}'],
    [5, 1, 'mandate.payment.1 {"amount":214000}'],
    [5, 0, '{"status":"Success"}'],
    [4, 1, "POST /checkout-sessions/chk_31/complete"],
    [4, 0, '{"status":"completed"}'],
    [1, 1, "session/request_permission “trip.md 만들기”"],
    [1, 0, '{"outcome":"selected","optionId":"allow-once"}'],
    [0, 1, 'STATE_DELTA {"path":"/trip/status","value":"예약 끝"}'],
  ];
  const CLIMB = 0.5, FLY = 0.95, REST = 0.45;
  let k = 0, t = 0, done = false, orbY = L[0].y, fromY = L[0].y, yb = -0.7, yaw = yb, pitch = 0.42, sway = 0, spin = 0, drag = null, lines = [], hub = 0;
  box.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, yb, pitch }; box.setPointerCapture(e.pointerId); });
  box.addEventListener("pointermove", (e) => { if (!drag) return; yb = drag.yb + (e.clientX - drag.x) * 0.008; pitch = HS.clamp(drag.pitch + (e.clientY - drag.y) * 0.006, 0.1, 1.2); if (HS.reduced()) st.redraw(); });
  ["pointerup", "pointercancel"].forEach((x) => box.addEventListener(x, () => (drag = null)));

  function project(p, w, h) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), H = h - 92;
    const x1 = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy, y2 = p[1] * cp + z1 * sp, z2 = z1 * cp - p[1] * sp;
    const f = 5 / (5 + z2), s = Math.min(w * 0.92, H * 1.25) * 0.33;
    return { x: w * (w < 430 ? 0.46 : 0.45) + x1 * s * f, y: H * 0.47 - y2 * s * f, f, z: z2, s };
  }
  function log(l, out, s) {
    lines.push(`<div><span class="chip k-${l.chip}">${l.pr}</span> ${out ? "→" : "←"} ${HS.esc(s)}</div>`);
    logEl.innerHTML = lines.slice(-3).join("");
  }
  function tick(dt) {
    if (!(dt > 0)) return;
    const [li, out, msg] = S[k], l = L[li], c = Math.abs(fromY - l.y) < 1e-6 ? 0.12 : CLIMB;
    t += dt; spin += dt;
    orbY = HS.lerp(fromY, l.y, HS.ease(HS.clamp(t / c, 0, 1)));
    if (!done && t >= c + FLY) { done = true; l.count++; if (out) l.flash = 1; else hub = 1; log(l, out, msg); }
    if (t >= c + FLY + REST + (k === S.length - 1 ? 1.6 : 0)) { fromY = l.y; t = 0; done = false; k = (k + 1) % S.length; if (!k) L.forEach((x) => (x.count = 0)); }
    L.forEach((x) => (x.flash = Math.max(0, x.flash - dt * 0.9))); hub = Math.max(0, hub - dt * 0.9);
  }
  /** 지금 날아가는 편지의 자리와 진행(0~1). 쉬는 동안은 null */
  function letter() {
    const [li, out] = S[k], l = L[li], c = Math.abs(fromY - l.y) < 1e-6 ? 0.12 : CLIMB, u = (t - c) / FLY;
    if (u < 0 || u > 1) return null;
    const e = HS.ease(u), v = out ? e : 1 - e, hubP = [0, l.y, 0];
    return { l, p: hubP.map((q, i) => HS.lerp(q, l.p[i], v) + (i === 1 ? Math.sin(v * Math.PI) * 0.08 : 0)) };
  }

  const add = (p, u, q) => [p[0] + u[0] * q, p[1] + u[1] * q, p[2] + u[2] * q];
  function solid(c, w, h, o, ax, hf, col, a) {
    const V = (i, j, m) => project(add(add(add(o, ax[0], i * hf[0]), ax[1], j * hf[1]), ax[2], m * hf[2]), w, h);
    const F = [[[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1], 1], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], 0.62], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], 0.62], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1], 0.4], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], 0.4]];
    F.map((f) => ({ p: f.slice(0, 4).map((v) => V(...v)), b: f[4] })).map((f) => ({ ...f, z: f.p.reduce((s, q) => s + q.z, 0) })).sort((x, y) => y.z - x.z).forEach(({ p, b }) => {
      c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.closePath();
      c.fillStyle = HS.col("canvas-bg"); c.globalAlpha = 0.86; c.fill(); c.globalAlpha = 1; c.fillStyle = HS.alpha(col, b * a); c.fill(); c.strokeStyle = HS.alpha(col, 0.85); c.lineWidth = 1.3; c.stroke();
    });
  }
  function orb(c, p, col, r, glow) {
    const R = r * 3 * p.f, g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
    g.addColorStop(0, HS.alpha(col, glow)); g.addColorStop(1, HS.alpha(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, R, 0, TAU); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, r * p.f, 0, TAU); c.fill();
  }

  function draw(c, w, h) {
    const C = (q) => HS.col(q), P = (p) => project(p, w, h), small = w < 430, fs = small ? 10.5 : 12, Q = [], cur = L[S[k][0]], fly = letter();
    const put = (p, fn) => Q.push([P(p).z, fn]);
    yaw = yb + Math.sin(sway) * 0.4;
    /* 상대의 판은 언제나 보는 쪽으로 조금만 돌려 세운다. N은 화면의 오른쪽, D는 보는 쪽이다 */
    const cy = Math.cos(yaw), sy = Math.sin(yaw), q = 0.32, a1 = Math.cos(q), b1 = Math.sin(q), N = [cy * a1 + sy * b1, 0, cy * b1 - sy * a1], D = [sy * a1 - cy * b1, 0, cy * a1 + sy * b1];

    /* 고리의 바닥면(아래 층부터)과 고리, 고리를 도는 점 */
    L.slice().reverse().forEach((l) => {
      c.beginPath(); for (let i = 0; i <= 56; i++) { const p = P(at((i / 56) * TAU, l.r, l.y)); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }
      const on = l === cur; c.fillStyle = HS.alpha(C(l.k), on ? 0.13 : l.y < -0.7 ? 0.1 : 0.035); c.fill();
    });
    L.forEach((l) => {
      const on = l === cur, M = 28;
      for (let i = 0; i < M; i++) { const u0 = (i / M) * TAU, u1 = ((i + 1) / M) * TAU; put(at((u0 + u1) / 2, l.r, l.y), () => { const a = P(at(u0, l.r, l.y)), m = P(at((u0 + u1) / 2, l.r, l.y)), b = P(at(u1, l.r, l.y)); c.strokeStyle = HS.alpha(C(l.k), (on ? 0.95 : 0.42) * HS.clamp(1.15 - (a.z + 1.2) * 0.28, 0.45, 1)); c.lineWidth = on ? 2.8 : 1.5; c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(2 * m.x - (a.x + b.x) / 2, 2 * m.y - (a.y + b.y) / 2, b.x, b.y); c.stroke(); }); }
      for (let j = 0; j < 2; j++) { const p = at(l.a + 1.6 + j * 2.6 + spin * (0.16 + l.r * 0.05), l.r, l.y); put(p, () => { const z = P(p); c.fillStyle = HS.alpha(C(l.k), 0.7); c.beginPath(); c.arc(z.x, z.y, 2.2 * z.f, 0, TAU); c.fill(); }); }
    });

    /* 기둥: 에이전트만이 모든 층에 닿는다 */
    for (let i = 0; i < 12; i++) { const y0 = HS.lerp(L[6].y, L[0].y + 0.12, i / 12), y1 = HS.lerp(L[6].y, L[0].y + 0.12, (i + 1) / 12); put([0, (y0 + y1) / 2, 0], () => { const a = P([0, y0, 0]), b = P([0, y1, 0]); c.strokeStyle = HS.alpha(C("accent"), 0.16); c.lineWidth = 9; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.strokeStyle = HS.alpha(C("accent"), 0.6); c.lineWidth = 1.6; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }); }
    L.forEach((l) => put([0, l.y, 0], () => { const p = P([0, l.y, 0]); c.fillStyle = C("canvas-bg"); c.strokeStyle = HS.alpha(C(l.k), 0.9); c.lineWidth = 1.6; c.beginPath(); c.arc(p.x, p.y, 3.6 * p.f, 0, TAU); c.fill(); c.stroke(); }));

    /* 지금 쓰는 길 */
    if (t > 0.1) { const o = [0, cur.y, 0]; put(o.map((v, i) => (v + cur.p[i]) / 2), () => { const a = P(o), b = P(cur.p); c.strokeStyle = HS.alpha(C(cur.k), 0.65); c.lineWidth = 1.6; c.setLineDash([4, 5]); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]); }); }

    /* 상대: 앞면에 그림이 있는 작은 판 */
    const T = [], OB = {}, hf = [small ? 0.15 : 0.135, small ? 0.12 : 0.108, 0.022];
    const rectOf = (ps) => { const xs = ps.map((z) => z.x), ys = ps.map((z) => z.y), x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; };
    L.forEach((l, i) => {
      const col = C(l.k), on = l === cur;
      OB["l" + i] = rectOf([-1, 1].flatMap((u) => [-1, 1].map((v) => P(add(add(l.p, N, u * hf[0]), UP, v * hf[1])))));
      put(add(l.p, D, -0.02), () => {
        if (l.flash > 0) orb(c, P(l.p), HS.alpha(col, 0.01), 17, 0.55 * l.flash);
        solid(c, w, h, l.p, [N, UP, D], hf, col, (on ? 0.42 : 0.2) + 0.35 * l.flash);
        const front = P(add(l.p, D, 0.1)).z < P(add(l.p, D, -0.1)).z ? 1 : -1; c.strokeStyle = C("text"); c.lineWidth = small ? 1.3 : 1.6; c.lineJoin = c.lineCap = "round";
        l.ico.forEach((ln) => { c.beginPath(); ln.forEach(([u, v], m) => { const z = P(add(add(add(l.p, N, u * hf[0] * 0.78), UP, v * hf[1] * 0.78), D, front * hf[2])); m ? c.lineTo(z.x, z.y) : c.moveTo(z.x, z.y); }); c.stroke(); }); c.lineJoin = "miter"; c.lineCap = "butt";
      });
      const z = OB["l" + i]; T.push({ s: l.n, x: z[0] + z[2] / 2, y: z[1] + z[3] + 9, own: "l" + i, o: { size: fs, weight: on ? 800 : 600, align: "center", halo: true, color: on ? C("text") : C("text-dim") } });
    });

    /* 에이전트와 편지 */
    put([0, orbY, 0], () => { const p = P([0, orbY, 0]); orb(c, p, C("accent"), small ? 8 : 9.5, 0.35 + 0.4 * hub); c.strokeStyle = HS.alpha(C("accent"), 0.8); c.lineWidth = 1.8; c.beginPath(); c.arc(p.x, p.y, (small ? 12 : 14.5) * p.f, spin * 2, spin * 2 + 4.2); c.stroke(); });
    { const p = P([0, orbY, 0]); OB.me = [p.x - 15, p.y - 15, 30, 30]; const top = P([0, L[0].y + 0.12, 0]); T.push({ s: "내 에이전트", x: top.x, y: top.y - 14, own: "me", o: { size: fs, weight: 700, align: "center", halo: true } }); }
    if (fly) Q.push([P(fly.p).z - 0.4, () => {
      const p = P(fly.p), bw = (small ? 17 : 21) * p.f, bh = bw * 0.68, x = p.x - bw / 2, y = p.y - bh / 2, col = C(fly.l.k);
      orb(c, p, HS.alpha(col, 0.01), 11, 0.45); c.fillStyle = C("bg-elev"); HS.rrect(c, x, y, bw, bh, 3); c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(x + 1.5, y + 2); c.lineTo(p.x, y + bh * 0.58); c.lineTo(x + bw - 1.5, y + 2); c.stroke();
    }]);
    Q.sort((a, b) => b[0] - a[0]).forEach((z) => z[1]());

    /* 이름표 층: 오른쪽 위 표, 기록 줄, 안내, 다른 물체, 먼저 놓인 이름표를 피해 가까운 빈자리에 쓴다 */
    const pw = small ? 66 : 136, px = w - pw - 16, py = 12, rh = small ? 0 : 18, LEG = [px - 8, py - 4, pw + 16, 26 + rh * 7];
    const html = (e) => (e && e.offsetParent ? [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight] : null);
    {
      const over = (r, U) => U.reduce((s, u) => s + (u ? Math.max(0, Math.min(r[0] + r[2], u[0] + u[2]) - Math.max(r[0], u[0])) * Math.max(0, Math.min(r[1] + r[3], u[1] + u[3]) - Math.max(r[1], u[1])) : 0), 0);
      const used = [LEG, html(logEl), html(hintEl)], keep = fly ? [P(fly.p).x - 14, P(fly.p).y - 11, 28, 22] : null;
      T.forEach((l) => {
        const tw = HS.textW(c, l.s, l.o) + 6, th = l.o.size + 6, mine = OB[l.own], others = Object.keys(OB).filter((z) => z !== l.own).map((z) => OB[z]);
        let best = null;
        for (const dx of [0, -tw / 2 - 12, tw / 2 + 12, -tw / 2 - 24, tw / 2 + 24]) for (const dy of [0, -8, 8, -16, 16, -26, 26, -38, -46]) {
          const x = l.x + dx, y = l.y + dy, r = [x - tw / 2, y - th / 2, tw, th];
          if (r[0] < 1 || r[0] + tw > w - 1 || r[1] < 1 || r[1] + th > h - 1) continue;
          const sc = Math.abs(dx) * 0.8 + Math.abs(dy) + 4 * over(r, used) + 0.7 * over(r, others) + 0.7 * over(r, [mine]) + 0.2 * over(r, [keep]);
          if (!best || sc < best[3]) best = [x, y, r, sc];
        }
        if (!best) best = [l.x, l.y, [l.x - tw / 2, l.y - th / 2, tw, th]];
        used.push(best[2]); HS.text(c, l.s, best[0], best[1], l.o);
      });
    }
    /* 편지 수와 층의 규약 */
    c.fillStyle = HS.alpha(C("bg-elev"), 0.9); HS.rrect(c, ...LEG, 9); c.fill(); c.strokeStyle = C("border"); c.lineWidth = 1; c.stroke();
    HS.text(c, "편지", px, py + 9, { size: fs, weight: 700 }); HS.text(c, `${k + (done ? 1 : 0)} / ${S.length}`, px + pw, py + 9, { size: fs, weight: 700, mono: true, align: "right" });
    if (!small) L.forEach((l, i) => { const y = py + 28 + i * rh, on = l === cur; if (on) { c.fillStyle = HS.alpha(C(l.k), 0.16); HS.rrect(c, px - 4, y - 8.5, pw + 8, 17, 5); c.fill(); } c.fillStyle = C(l.k); c.beginPath(); c.arc(px + 4, y, 3.5, 0, TAU); c.fill(); HS.text(c, l.n, px + 13, y, { size: 11, weight: on ? 700 : 400, color: on ? C("text") : C("text-dim") }); HS.text(c, l.pr, px + pw, y, { size: 11, mono: l.pr !== "명함", align: "right", color: on ? C("text") : C("text-dim") }); });
  }
  const st = HS.canvas(box.querySelector("canvas"), { height: () => box.clientHeight, draw });
  const ahead = (n, part) => { let g = 0; while ((k < n || t < part) && g++ < 4000) tick(0.04); };
  if (HS.reduced()) { ahead(11, 1.1); st.redraw(); } else { ahead(2, 0.2); st.redraw(); HS.loop(box, (dt) => { if (!drag) sway += dt * 0.2; tick(dt); st.redraw(); }).start(); }
  HS.hero = { tick, redraw: () => st.redraw(), steps: S, get step() { return k; } };
})();
