/* 표지 3D: 서빙 엔진 단면. 위쪽 고리의 파란 에이전트들이 요청 구슬을 쏘면 청록 스케줄러 고리에서
   줄을 서고, 자리가 나면 아래 보라색 GPU 판 위로 내려간다. GPU 판의 블록은 KV 캐시 블록이다.
   노랑 = 이번 요청이 새로 채운 블록, 초록 = 다시 쓰인 프리픽스 블록(공통 시스템 프롬프트 + 지난 턴).
   디코드가 돌 때마다 토큰 점이 에이전트로 올라가고, 도구 호출로 끝나면 주황 도구 상자에 다녀와
   더 긴 대화로 다시 요청한다. 블록이 모자라면 오래 안 쓴 캐시 블록을 쫓아낸다(빨강). */
(function () {
  "use strict";
  const box = document.getElementById("hero");
  if (!box) return;
  const cv = box.querySelector("canvas");
  const logEl = box.querySelector(".term-log");
  const rnd = SV.rng(11);
  const stars = Array.from({ length: 60 }, () => { const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1), r = 2.1 + rnd() * 0.8; return [r * Math.sin(v) * Math.cos(u), r * Math.cos(v) * 0.7, r * Math.sin(v) * Math.sin(u)]; });

  const G = 8, NB = G * G, SP = 0.24, FLOOR = -0.5, SHARED = 3, MAXRUN = 5;
  const blocks = Array.from({ length: NB }, (_, k) => ({ x: ((k % G) - (G - 1) / 2) * SP, z: (Math.floor(k / G) - (G - 1) / 2) * SP, owner: -1, kind: "free", used: 0, flash: 0, ev: 0 }));
  const NA = 4, AG_Y = 0.95, AG_R = 1.15, Q_Y = 0.22, Q_R = 0.62;
  const TOOLP = [1.55, 0.35, 0.9];
  const TOOLS = ["run_tests", "read_file", "grep", "get_weather", "apply_patch"];

  const st = SV.canvas(cv, { height: () => box.clientHeight });
  let yaw = -0.6, pitch = 0.42, drag = null, auto = true;
  box.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; box.setPointerCapture(e.pointerId); auto = false; });
  box.addEventListener("pointermove", (e) => {
    if (!drag) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.008;
    pitch = SV.clamp(drag.pitch + (e.clientY - drag.y) * 0.006, 0.05, 1.2);
  });
  const endDrag = () => { drag = null; setTimeout(() => (auto = true), 2500); };
  box.addEventListener("pointerup", endDrag);
  box.addEventListener("pointercancel", endDrag);

  function project(p, w, h) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy;
    const yy = p[1];
    const y2 = yy * cp - z1 * sp, z2 = yy * sp + z1 * cp;
    const H = h - 80, f = 3.8 / (3.8 + z2), s = Math.min(w * 0.85, H * 1.15) * 0.4;
    return { x: w / 2 + x1 * s * f, y: H * 0.54 - y2 * s * f, f, z: z2 };
  }

  let agents, reqs, parts, lines, clock, rid, step, stats;
  const NAME = { agent: "agent", http: "http", sched: "sched", kv: "kv", gpu: "gpu", hit: "cache", tool: "tool", evict: "evict" };
  const CLS = { agent: "acc", http: "user", sched: "ctx", kv: "tool", gpu: "state", hit: "env", tool: "acc2", evict: "guard" };
  function log(k, s) {
    lines.push({ k, s });
    logEl.innerHTML = lines.slice(-3).map((l) => `<div><span class="chip k-${CLS[l.k]}">${NAME[l.k]}</span> ${SV.esc(l.s)}</div>`).join("");
  }
  const agentPos = (i) => { const a = (i / NA) * Math.PI * 2 + 0.4; return [Math.cos(a) * AG_R, AG_Y, Math.sin(a) * AG_R]; };
  const queuePos = (k) => { const a = k * 0.55 - 1.2; return [Math.cos(a) * Q_R, Q_Y, Math.sin(a) * Q_R]; };
  const runPos = (k) => { const a = (k / MAXRUN) * Math.PI * 2; return [Math.cos(a) * 0.42, FLOOR + 0.32, Math.sin(a) * 0.42]; };

  function reset() {
    lines = []; reqs = []; parts = []; clock = 0; rid = 0; step = 0; stats = { tokIn: 0, tokHit: 0, gen: 0, t0: 0 };
    blocks.forEach((b, k) => { b.owner = k < SHARED ? -2 : -1; b.kind = k < SHARED ? "shared" : "free"; b.used = 0; b.flash = 0; });
    agents = Array.from({ length: NA }, (_, i) => ({ i, ph: "think", t: 0.4 + i * 0.7, turn: 0, cached: [] }));
  }
  const freeBlocks = () => blocks.filter((b) => b.kind === "free");
  function grab(owner) {
    let f = freeBlocks();
    if (!f.length) {
      /* LRU: 지금 아무도 안 쓰는 캐시 블록 중 가장 오래된 것 */
      const idle = blocks.filter((b) => b.kind === "cached" && !reqs.some((r) => r.ph === "run" && r.agent === b.owner)).sort((a, b) => a.used - b.used);
      if (!idle.length) return null;
      const v = idle[0];
      agents[v.owner].cached = agents[v.owner].cached.filter((x) => x !== v);
      v.kind = "free"; v.ev = 1;
      log("evict", `KV 블록 부족 · agent-${v.owner + 1}의 캐시 블록 축출 (LRU)`);
      f = [v];
    }
    const b = f[Math.floor(rnd() * f.length)];
    b.kind = "own"; b.owner = owner; b.flash = 1; b.used = clock;
    return b;
  }

  function newRequest(a) {
    const promptTok = 1800 + a.turn * 900 + Math.floor(rnd() * 300);
    const hitTok = 1536 + a.cached.length * 256;
    const r = { id: rid++, agent: a.i, ph: "fly", t: 0, from: agentPos(a.i), p: agentPos(a.i), promptTok, hitTok: Math.min(hitTok, promptTok - 64), own: [], gen: 0, target: 10 + Math.floor(rnd() * 22), tool: a.turn < 2 && rnd() < 0.72, tick: 0 };
    reqs.push(r);
    log("http", `agent-${a.i + 1} → POST /v1/chat/completions · messages ${3 + a.turn * 2}개 · ${promptTok.toLocaleString()} tok`);
  }

  function admit() {
    const running = reqs.filter((r) => r.ph === "run" || r.ph === "drop").length;
    const q = reqs.filter((r) => r.ph === "queue");
    if (!q.length || running >= MAXRUN) return;
    const r = q[0];
    const slot = [...Array(MAXRUN).keys()].find((k) => !reqs.some((x) => (x.ph === "run" || x.ph === "drop") && x.slot === k));
    r.ph = "drop"; r.t = 0; r.from = r.p.slice(); r.slot = slot;
  }

  function startRun(r) {
    r.ph = "run"; r.t = 0;
    const a = agents[r.agent];
    a.cached.forEach((b) => { b.used = clock; b.flash = 0.8; });
    blocks.slice(0, SHARED).forEach((b) => (b.flash = 0.6));
    const need = 2 + Math.floor(rnd() * 2);
    for (let k = 0; k < need; k++) { const b = grab(a.i); if (b) r.own.push(b); }
    stats.tokIn += r.promptTok; stats.tokHit += r.hitTok;
    log("hit", `prefill ${r.promptTok.toLocaleString()} tok 중 ${r.hitTok.toLocaleString()} tok 프리픽스 적중 (${Math.round((100 * r.hitTok) / r.promptTok)}%)`);
  }

  function finishReq(r) {
    const a = agents[r.agent];
    r.ph = "done";
    if (r.tool) {
      /* 이번 턴 블록은 다음 턴의 프리픽스로 남는다 */
      r.own.forEach((b) => (b.kind = "cached"));
      a.cached.push(...r.own);
      const tn = TOOLS[(r.id + r.agent) % TOOLS.length];
      log("tool", `finish_reason=tool_calls → ${tn}() 실행`);
      a.ph = "tool"; a.t = 0; a.tool = tn;
      parts.push({ a: agentPos(r.agent), b: TOOLP, t: 0, col: "accent-2", dur: 0.7, big: true });
    } else {
      log("agent", `finish_reason=stop · ${r.target}토큰 · agent-${r.agent + 1} 작업 완료`);
      r.own.concat(a.cached).forEach((b) => { b.kind = "free"; b.owner = -1; });
      a.cached = []; a.turn = 0; a.ph = "think"; a.t = 1.2 + rnd() * 1.5;
    }
  }

  function tick(dt) {
    clock += dt;
    agents.forEach((a) => {
      if (a.ph === "think") { a.t -= dt; if (a.t <= 0) { a.ph = "wait"; newRequest(a); } }
      else if (a.ph === "tool") { a.t += dt; if (a.t > 1.5) { a.turn++; a.ph = "think"; a.t = 0.2; parts.push({ a: TOOLP, b: agentPos(a.i), t: 0, col: "accent-2", dur: 0.6, big: true }); log("tool", `${a.tool} → 결과 ${20 + Math.floor(rnd() * 200)}줄 · role=tool 메시지로 추가`); } }
    });
    reqs.forEach((r) => {
      r.t += dt;
      if (r.ph === "fly") {
        const k = reqs.filter((x) => x.ph === "queue").length, tg = queuePos(k), e = SV.ease(Math.min(1, r.t / 0.7));
        r.p = r.from.map((v, i) => SV.lerp(v, tg[i], e));
        if (r.t >= 0.7) { r.ph = "queue"; r.t = 0; }
      } else if (r.ph === "queue") {
        const k = reqs.filter((x) => x.ph === "queue").indexOf(r), tg = queuePos(k);
        r.p = r.p.map((v, i) => SV.lerp(v, tg[i], Math.min(1, dt * 5)));
      } else if (r.ph === "drop") {
        const tg = runPos(r.slot), e = SV.ease(Math.min(1, r.t / 0.5));
        r.p = r.from.map((v, i) => SV.lerp(v, tg[i], e));
        if (r.t >= 0.5) startRun(r);
      } else if (r.ph === "run") {
        r.p = runPos(r.slot);
      }
    });
    admit();
    /* 디코드 한 단계 = 실행 중인 모든 요청이 토큰 하나씩 */
    const run = reqs.filter((r) => r.ph === "run" && r.t > 0.35);
    if (run.length) {
      stats.acc = (stats.acc || 0) + dt;
      while (stats.acc > 0.11) {
        stats.acc -= 0.11; step++;
        run.forEach((r) => {
          if (r.ph !== "run") return;
          r.gen++; stats.gen++;
          parts.push({ a: r.p.slice(), b: agentPos(r.agent), t: 0, col: r.tool && r.gen > r.target - 6 ? "accent-2" : "accent", dur: 0.55 });
          if (r.gen % 9 === 0) { const b = grab(r.agent); if (b) r.own.push(b); }
          if (r.gen >= r.target) finishReq(r);
        });
        if (step % 40 === 0) { const used = blocks.filter((b) => b.kind !== "free").length; log("gpu", `decode step ${step} · 배치 ${run.length} · KV ${used}/${NB} 블록 (${Math.round((100 * used) / NB)}%)`); }
      }
    }
    reqs = reqs.filter((r) => r.ph !== "done");
    parts.forEach((p) => (p.t += dt)); parts = parts.filter((p) => p.t < p.dur);
  }

  function cube(c, cx, cy, cz, W, H, D, col, top, a, w, h) {
    const Q = {};
    [-1, 1].forEach((sx) => [-1, 1].forEach((sy) => [-1, 1].forEach((sz) => (Q[`${sx},${sy},${sz}`] = project([cx + sx * W, cy + sy * H, cz + sz * D], w, h)))));
    const F = [["-1,-1,-1", "1,-1,-1", "1,1,-1", "-1,1,-1"], ["-1,-1,1", "1,-1,1", "1,1,1", "-1,1,1"], ["-1,-1,-1", "-1,-1,1", "-1,1,1", "-1,1,-1"], ["1,-1,-1", "1,-1,1", "1,1,1", "1,1,-1"], ["-1,1,-1", "1,1,-1", "1,1,1", "-1,1,1"]];
    F.map((k, fi) => ({ f: k.map((q) => Q[q]), top: fi === 4 })).map((o) => ({ ...o, z: o.f.reduce((s, p) => s + p.z, 0) / 4 })).sort((x, y) => y.z - x.z).forEach(({ f, top: isTop }) => {
      c.beginPath(); f.forEach((p, j) => (j ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath();
      c.fillStyle = SV.alpha(isTop ? top : col, (isTop ? 0.8 : 0.3) * a); c.fill(); c.strokeStyle = SV.alpha(col, 0.7 * a); c.lineWidth = 0.8; c.stroke();
    });
  }
  function ring(c, y, R, col, w, h, dash) {
    c.beginPath();
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, p = project([Math.cos(a) * R, y, Math.sin(a) * R], w, h); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }
    c.strokeStyle = col; c.lineWidth = 1.4; if (dash) c.setLineDash(dash); c.stroke(); c.setLineDash([]);
  }
  function orb(c, p, col, r) {
    const g = c.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 2.6 * p.f);
    g.addColorStop(0, SV.alpha(col, 0.5)); g.addColorStop(1, SV.alpha(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r * 2.6 * p.f, 0, 7); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, r * p.f, 0, 7); c.fill();
  }

  function draw(dt) {
    const { ctx: c, w, h } = st;
    c.clearRect(0, 0, w, h);
    if (auto && !drag) yaw += dt * 0.1;
    if (dt > 0) tick(dt);
    blocks.forEach((b) => { b.flash = Math.max(0, b.flash - dt * 1.6); b.ev = Math.max(0, b.ev - dt * 1.2); });

    c.fillStyle = SV.col("text-faint");
    stars.forEach((s) => { const p = project(s, w, h); c.globalAlpha = 0.18 * p.f; c.fillRect(p.x, p.y, 1.6, 1.6); });
    c.globalAlpha = 1;
    const acc = SV.col("accent"), eng = SV.col("ctx"), gpu = SV.col("state"), kv = SV.col("tool"), hit = SV.col("env"), miss = SV.col("guard"), tool = SV.col("accent-2"), surf = SV.col("surface-2");

    /* GPU 판 */
    const half = (G / 2) * SP + 0.1;
    const corners = [[-half, FLOOR - 0.05, -half], [half, FLOOR - 0.05, -half], [half, FLOOR - 0.05, half], [-half, FLOOR - 0.05, half]].map((p) => project(p, w, h));
    c.beginPath(); corners.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath();
    c.fillStyle = SV.alpha(gpu, 0.1); c.fill(); c.strokeStyle = SV.alpha(gpu, 0.5); c.lineWidth = 1.2; c.stroke();
    const lab = project([-half, FLOOR - 0.05, half + 0.1], w, h);
    SV.text(c, "GPU · KV 캐시 블록", lab.x, lab.y + 10, { size: 10.5, weight: 700, color: gpu });

    /* 스케줄러 고리와 에이전트 고리 */
    ring(c, Q_Y, Q_R, SV.alpha(eng, 0.6), w, h, [4, 4]);
    const ql = project([Q_R + 0.05, Q_Y, 0], w, h);
    SV.text(c, "스케줄러 대기열", ql.x + 6, ql.y, { size: 10.5, weight: 700, color: eng });
    ring(c, AG_Y, AG_R, SV.alpha(acc, 0.25), w, h);

    /* 블록: 깊이순 */
    blocks.map((b, k) => ({ k, z: project([b.x, FLOOR, b.z], w, h).z })).sort((a, b) => b.z - a.z).forEach(({ k }) => {
      const b = blocks[k];
      const running = b.kind === "shared" ? reqs.some((r) => r.ph === "run") : b.kind === "cached" ? reqs.some((r) => r.ph === "run" && r.agent === b.owner) : false;
      let col = surf, top = surf, a = 0.55, hh = 0.012;
      if (b.kind === "own") { col = kv; top = kv; a = 1; hh = 0.03; }
      else if (b.kind === "shared" || b.kind === "cached") { col = hit; top = hit; a = running ? 1 : 0.45; hh = running ? 0.04 : 0.02; }
      if (b.ev > 0) { col = miss; top = miss; a = 0.4 + b.ev * 0.6; }
      cube(c, b.x, FLOOR + hh, b.z, SP * 0.4, hh, SP * 0.4, col, top, a, w, h);
      if (b.flash > 0) { const p = project([b.x, FLOOR + hh * 2, b.z], w, h); c.fillStyle = SV.alpha(b.kind === "own" ? kv : hit, 0.35 * b.flash); c.beginPath(); c.arc(p.x, p.y, (6 + 12 * (1 - b.flash)) * p.f, 0, 7); c.fill(); }
    });

    /* 도구 상자 */
    const tp = project(TOOLP, w, h);
    cube(c, TOOLP[0], TOOLP[1], TOOLP[2], 0.09, 0.09, 0.09, tool, tool, 0.9, w, h);
    SV.text(c, "도구", tp.x, tp.y - 18 * tp.f, { size: 10.5, weight: 700, align: "center", color: tool });

    /* 요청 구슬 */
    reqs.forEach((r) => {
      const p = project(r.p, w, h);
      if (r.ph === "run") {
        const slab = project([r.p[0], FLOOR + 0.05, r.p[2]], w, h);
        c.strokeStyle = SV.alpha(gpu, 0.5); c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(slab.x, slab.y); c.stroke(); c.setLineDash([]);
        const prefill = r.t < 0.35;
        orb(c, p, prefill ? gpu : acc, 5.5);
        c.strokeStyle = SV.alpha(prefill ? gpu : acc, 0.8); c.lineWidth = 1.5; c.beginPath(); c.arc(p.x, p.y, 10 * p.f, clock * 5, clock * 5 + (prefill ? 5.5 : 2.5)); c.stroke();
      } else orb(c, p, acc, r.ph === "queue" ? 4.5 : 5);
    });
    /* 토큰 점 */
    parts.forEach((q) => {
      const e = Math.min(1, q.t / q.dur), pos = q.a.map((v, i) => SV.lerp(v, q.b[i], e) + (i === 1 ? Math.sin(e * Math.PI) * 0.12 : 0));
      const p = project(pos, w, h);
      c.fillStyle = SV.alpha(SV.col(q.col), 0.9 * (1 - e * 0.4)); c.beginPath(); c.arc(p.x, p.y, (q.big ? 3.4 : 1.9) * p.f, 0, 7); c.fill();
    });
    /* 에이전트 */
    agents.forEach((a) => {
      const p = project(agentPos(a.i), w, h);
      const col = a.ph === "tool" ? tool : acc;
      orb(c, p, col, 7);
      if (a.ph === "wait") { c.strokeStyle = SV.alpha(acc, 0.7); c.lineWidth = 1.5; c.beginPath(); c.arc(p.x, p.y, 12 * p.f, clock * 4, clock * 4 + 2); c.stroke(); }
      SV.text(c, `agent-${a.i + 1}${a.turn ? " · 턴" + (a.turn + 1) : ""}`, p.x, p.y - 17 * p.f, { size: 10, weight: 700, align: "center", color: SV.col("text-dim") });
    });

    /* 오른쪽 위 계기판 */
    const pw = Math.min(176, w * 0.4), px = w - pw - 14, py = 14;
    c.fillStyle = SV.alpha(SV.col("bg-elev"), 0.86); SV.rrect(c, px - 8, py - 4, pw + 16, 98, 8); c.fill();
    c.strokeStyle = SV.col("border"); c.lineWidth = 1; c.stroke();
    const used = blocks.filter((b) => b.kind !== "free").length, running = reqs.filter((r) => r.ph === "run").length, queued = reqs.filter((r) => r.ph === "queue").length;
    SV.text(c, "엔진 상태", px, py + 8, { size: 10.5, weight: 700, color: eng });
    const row = (y, k, v, frac, col) => { SV.text(c, k, px, y, { size: 10, color: SV.col("text-dim") }); SV.text(c, v, px + pw, y, { size: 10, mono: true, align: "right", color: SV.col("text") }); if (frac != null) SV.hbar(c, px, y + 8, pw, 4, frac, col); };
    row(py + 26, "KV 사용률", `${used}/${NB}`, used / NB, kv);
    row(py + 46, "프리픽스 적중", stats.tokIn ? Math.round((100 * stats.tokHit) / stats.tokIn) + "%" : "—", stats.tokIn ? stats.tokHit / stats.tokIn : 0, hit);
    row(py + 68, "실행 / 대기", `${running} / ${queued}`, null);
    row(py + 84, "decode step", String(step), null);
    SV.text(c, `동시 에이전트 ${NA} · 최대 배치 ${MAXRUN}`, 14, 36, { size: 11, mono: true, color: acc });
  }
  st.draw = () => draw(0);
  reset();
  const L = SV.loop(box, draw);
  if (SV.reduced()) { for (let i = 0; i < 400; i++) tick(0.05); draw(0); }
  else L.start();
})();
