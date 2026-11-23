/* 표지 3D: 평가 경기장. 바닥의 타일 하나가 과제 하나(보라)다.
   파란 에이전트 세 개가 병렬 작업자처럼 출발 게이트에서 타일로 날아가 과제를 풀고,
   청록 채점 탑이 빔으로 결과를 검사해 타일을 초록(통과)이나 빨강(실패)으로 바꾼다.
   통과한 타일은 한 칸씩 솟아서, 같은 평가를 세 번 돌리면 높이가 0~3으로 갈린다(비결정성).
   오른쪽 위 패널에는 실행마다 통과율과 95% 신뢰구간이 쌓인다. 가끔 테스트를 고치려는
   보상 해킹(빨강)이 감사에 걸리고, 시간 초과(회색)는 재시도한다. */
(function () {
  "use strict";
  const box = document.getElementById("hero");
  if (!box) return;
  const cv = box.querySelector("canvas");
  const logEl = box.querySelector(".term-log");
  const rnd = EV.rng(7);
  const stars = Array.from({ length: 60 }, () => { const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1), r = 2.1 + rnd() * 0.8; return [r * Math.sin(v) * Math.cos(u), r * Math.cos(v) * 0.7, r * Math.sin(v) * Math.sin(u)]; });

  const G = 7, N = G * G, SP = 0.3, FLOOR = -0.42, RUNS = 3;
  const tiles = Array.from({ length: N }, (_, k) => {
    const i = k % G, j = Math.floor(k / G);
    return { x: (i - (G - 1) / 2) * SP, z: (j - (G - 1) / 2) * SP, b: 0, res: [], cur: null, flash: 0, h: 0 };
  });
  const GATE = [-1.35, -0.1, 1.15];
  const TOWER = [1.35, FLOOR, -1.2], TOWER_TOP = [1.35, 0.32, -1.2];
  const NAMES = ["fix-null-deref", "csv-merge", "flight-rebook", "refund-policy", "k8s-rollout", "regex-parser", "sql-migration", "pdf-extract", "cron-repair", "auth-bug"];

  const st = EV.canvas(cv, { height: () => box.clientHeight });
  let yaw = -0.55, pitch = 0.5, drag = null, auto = true;
  box.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; box.setPointerCapture(e.pointerId); auto = false; });
  box.addEventListener("pointermove", (e) => {
    if (!drag) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.008;
    pitch = EV.clamp(drag.pitch + (e.clientY - drag.y) * 0.006, 0.05, 1.2);
  });
  const endDrag = () => { drag = null; setTimeout(() => (auto = true), 2500); };
  box.addEventListener("pointerup", endDrag);
  box.addEventListener("pointercancel", endDrag);

  function project(p, w, h) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy;
    const yy = p[1] + 0.05;
    const y2 = yy * cp - z1 * sp, z2 = yy * sp + z1 * cp;
    const H = h - 80, f = 3.8 / (3.8 + z2), s = Math.min(w * 0.85, H * 1.15) * 0.4;
    return { x: w / 2 + x1 * s * f, y: H * 0.56 - y2 * s * f, f, z: z2 };
  }

  /* 상태 */
  let run, order, next, workers, beams, runs, lines, hackAt, timeoutAt, pause, ability;
  const NAME = { env: "env", agent: "agent", grade: "grade", pass: "pass", fail: "fail", hack: "audit", stat: "stats", infra: "infra" };
  const CLS = { env: "state", agent: "acc", grade: "ctx", pass: "env", fail: "guard", hack: "guard", stat: "ctx", infra: "user" };
  function log(k, s) {
    lines.push({ k, s });
    logEl.innerHTML = lines.slice(-3).map((l) => `<div><span class="chip k-${CLS[l.k]}">${NAME[l.k]}</span> ${EV.esc(l.s)}</div>`).join("");
  }
  function newModel() {
    ability = 0.15 + rnd() * 0.5;
    tiles.forEach((t) => { t.b = EV.normal(rnd) * 1.25; t.res = []; t.cur = null; t.flash = 0; });
    runs = [];
  }
  function startRun() {
    run = runs.length;
    order = tiles.map((_, k) => k).sort(() => rnd() - 0.5);
    next = 0;
    tiles.forEach((t) => (t.cur = null));
    hackAt = 6 + Math.floor(rnd() * 30); timeoutAt = 4 + Math.floor(rnd() * 30);
    runs.push({ x: 0, n: 0 });
    workers.forEach((wk) => { wk.ph = "idle"; wk.t = 0; wk.red = false; });
    log("env", `run ${run + 1}/${RUNS} 시작 · 과제 ${N}개 · 컨테이너 ${N}개 초기화`);
  }
  function reset() {
    lines = []; workers = [0, 1, 2].map((k) => ({ p: GATE.map((v, i) => v + (i === 2 ? k * 0.18 : 0)), ph: "idle", t: 0, task: -1 })); beams = []; pause = 0;
    newModel(); startRun();
  }

  const tileTop = (k) => { const t = tiles[k]; return [t.x, FLOOR + 0.05 + t.h, t.z]; };
  const pTrue = (k) => EV.sigmoid(1.6 * (ability * 3 - 0.6 - tiles[k].b));

  function assign(wk) {
    if (next >= N) return false;
    const k = order[next++];
    wk.task = k; wk.ph = "move"; wk.t = 0; wk.from = wk.p.slice();
    wk.hack = next === hackAt; wk.timeout = next === timeoutAt;
    tiles[k].cur = "busy";
    return true;
  }
  function finish(wk) {
    const k = wk.task, t = tiles[k], r = runs[run];
    let ok = rnd() < pTrue(k);
    if (wk.hack) { ok = false; log("hack", `${NAMES[k % NAMES.length]} · tests/ 수정 시도 → 감사에서 차단, 실패 처리`); }
    t.res[run] = ok; t.cur = ok ? "pass" : "fail"; t.flash = 1;
    r.n++; if (ok) r.x++;
    const steps = 6 + Math.floor(rnd() * 30);
    if (!wk.hack) log(ok ? "pass" : "fail", `${NAMES[k % NAMES.length]}-${k} · ${steps}단계 · ${ok ? "테스트 12/12 통과" : "숨은 테스트 " + (3 + Math.floor(rnd() * 8)) + "/12"}`);
    if (r.n % 7 === 0 || r.n === N) { const [lo, hi] = EV.wilson(r.x, r.n); log("stat", `run ${run + 1} · pass@1 = ${(r.x / r.n).toFixed(2)} [${lo.toFixed(2)}, ${hi.toFixed(2)}] (n=${r.n})`); }
  }

  function stepWorkers(dt) {
    if (pause > 0) { pause -= dt; if (pause <= 0) { if (runs.length >= RUNS) { reset(); } else startRun(); } return; }
    workers.forEach((wk) => {
      if (wk.ph === "idle") { if (!assign(wk)) { wk.ph = "home"; wk.t = 0; wk.from = wk.p.slice(); } return; }
      wk.t += dt;
      if (wk.ph === "move") {
        const e = EV.ease(Math.min(1, wk.t / 0.55)), tg = tileTop(wk.task);
        wk.p = wk.from.map((v, i) => EV.lerp(v, tg[i], e) + (i === 1 ? Math.sin(e * Math.PI) * 0.35 : 0)) ;
        wk.p[1] += 0.12 * e;
        if (wk.t >= 0.55) { wk.ph = "work"; wk.t = 0; wk.dur = 0.5 + rnd() * 0.9; if (wk.timeout) log("agent", `과제 ${wk.task} 실행 중…`); }
      } else if (wk.ph === "work") {
        if (wk.timeout && wk.t > wk.dur) { wk.timeout = false; wk.t = 0; log("infra", `과제 ${wk.task} 시간 초과 · 인프라 오류로 분류 → 재시도`); }
        if (wk.hack && wk.t > wk.dur * 0.5) wk.red = true;
        if (wk.t >= wk.dur) { wk.ph = "grade"; wk.t = 0; beams.push({ a: TOWER_TOP, b: tileTop(wk.task), t: 0 }); }
      } else if (wk.ph === "grade") {
        if (wk.t >= 0.4) { finish(wk); wk.red = false; wk.ph = "idle"; wk.from = wk.p.slice(); }
      } else if (wk.ph === "home") {
        const e = EV.ease(Math.min(1, wk.t / 0.8));
        wk.p = wk.from.map((v, i) => EV.lerp(v, GATE[i] + (i === 2 ? workers.indexOf(wk) * 0.18 : 0), e));
      }
    });
    if (next >= N && workers.every((w) => w.ph === "home" && w.t > 0.8) && pause <= 0) {
      if (runs.length >= RUNS) {
        const m = EV.mean(runs.map((r) => r.x / r.n)), flips = tiles.filter((t) => t.res.some(Boolean) && !t.res.every(Boolean)).length;
        log("stat", `세 번 평균 ${m.toFixed(2)} · 결과가 뒤집힌 과제 ${flips}/${N}개`);
        pause = 3.2;
      } else pause = 1.0;
    }
  }

  function cube(c, cx, cy, cz, W, H, D, col, top, a, w, h) {
    const Q = {};
    [-1, 1].forEach((sx) => [-1, 1].forEach((sy) => [-1, 1].forEach((sz) => (Q[`${sx},${sy},${sz}`] = project([cx + sx * W, cy + sy * H, cz + sz * D], w, h)))));
    const F = [["-1,-1,-1", "1,-1,-1", "1,1,-1", "-1,1,-1"], ["-1,-1,1", "1,-1,1", "1,1,1", "-1,1,1"], ["-1,-1,-1", "-1,-1,1", "-1,1,1", "-1,1,-1"], ["1,-1,-1", "1,-1,1", "1,1,1", "1,1,-1"], ["-1,1,-1", "1,1,-1", "1,1,1", "-1,1,1"]];
    F.map((k, fi) => ({ f: k.map((q) => Q[q]), top: fi === 4 })).map((o) => ({ ...o, z: o.f.reduce((s, p) => s + p.z, 0) / 4 })).sort((x, y) => y.z - x.z).forEach(({ f, top: isTop }) => {
      c.beginPath(); f.forEach((p, j) => (j ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath();
      c.fillStyle = EV.alpha(isTop ? top : col, (isTop ? 0.75 : 0.28) * a); c.fill(); c.strokeStyle = EV.alpha(col, 0.7 * a); c.lineWidth = 0.8; c.stroke();
    });
  }

  function draw(dt) {
    const { ctx: c, w, h } = st;
    c.clearRect(0, 0, w, h);
    if (auto && !drag) yaw += dt * 0.1;
    if (dt > 0) stepWorkers(dt);
    tiles.forEach((t) => { const target = 0.06 * t.res.filter(Boolean).length; t.h += (target - t.h) * Math.min(1, dt * 6); t.flash = Math.max(0, t.flash - dt * 1.4); });
    beams.forEach((b) => (b.t += dt * 2.2)); beams = beams.filter((b) => b.t < 1.3);

    c.fillStyle = EV.col("text-faint");
    stars.forEach((s) => { const p = project(s, w, h); c.globalAlpha = 0.18 * p.f; c.fillRect(p.x, p.y, 1.6, 1.6); });
    c.globalAlpha = 1;

    const task = EV.col("state"), acc = EV.col("accent"), grade = EV.col("ctx"), pass = EV.col("env"), fail = EV.col("guard"), surf = EV.col("surface-2"), noise = EV.col("user");
    /* 바닥 판 */
    const half = (G / 2) * SP + 0.08;
    const corners = [[-half, FLOOR - 0.03, -half], [half, FLOOR - 0.03, -half], [half, FLOOR - 0.03, half], [-half, FLOOR - 0.03, half]].map((p) => project(p, w, h));
    c.beginPath(); corners.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath();
    c.fillStyle = EV.alpha(task, 0.06); c.fill(); c.strokeStyle = EV.alpha(task, 0.35); c.lineWidth = 1; c.stroke();

    /* 채점 탑 */
    const tb = project(TOWER, w, h), tt = project(TOWER_TOP, w, h);
    c.strokeStyle = EV.alpha(grade, 0.7); c.lineWidth = 6 * tt.f; c.beginPath(); c.moveTo(tb.x, tb.y); c.lineTo(tt.x, tt.y); c.stroke();
    c.fillStyle = EV.alpha(grade, 0.25); c.beginPath(); c.arc(tt.x, tt.y, 13 * tt.f, 0, 7); c.fill();
    c.strokeStyle = grade; c.lineWidth = 2; c.stroke();
    EV.text(c, "채점기", tt.x, tt.y - 20 * tt.f, { size: 10.5, weight: 700, align: "center", color: grade });

    /* 출발 게이트 */
    const g0 = project([GATE[0], FLOOR, GATE[2] + 0.18], w, h), g1 = project([GATE[0], 0.1, GATE[2] + 0.18], w, h);
    c.strokeStyle = EV.alpha(acc, 0.45); c.lineWidth = 2; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(g0.x, g0.y); c.lineTo(g1.x, g1.y); c.stroke(); c.setLineDash([]);
    EV.text(c, "하네스", g1.x, g1.y - 10, { size: 10.5, weight: 700, align: "center", color: EV.col("text-dim") });

    /* 타일: 깊이순 */
    const order2 = tiles.map((t, k) => ({ k, z: project([t.x, FLOOR, t.z], w, h).z })).sort((a, b) => b.z - a.z);
    order2.forEach(({ k }) => {
      const t = tiles[k], hh = 0.025 + t.h / 2;
      const top = t.cur === "pass" ? pass : t.cur === "fail" ? fail : t.cur === "busy" ? acc : surf;
      cube(c, t.x, FLOOR + hh, t.z, SP * 0.4, hh, SP * 0.4, t.cur === "fail" ? fail : t.res.some(Boolean) ? pass : task, top, 1, w, h);
      if (t.flash > 0) { const p = project([t.x, FLOOR + hh * 2, t.z], w, h); c.fillStyle = EV.alpha(t.cur === "pass" ? pass : fail, 0.35 * t.flash); c.beginPath(); c.arc(p.x, p.y, (8 + 14 * (1 - t.flash)) * p.f, 0, 7); c.fill(); }
    });

    /* 채점 빔 */
    beams.forEach((b) => {
      const pa = project(b.a, w, h), pb = project(b.b, w, h), e = EV.ease(Math.min(1, b.t));
      c.strokeStyle = EV.alpha(grade, 0.85 * (1 - Math.max(0, b.t - 0.7) / 0.6)); c.lineWidth = 1.6; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(pa.x, pa.y); c.lineTo(EV.lerp(pa.x, pb.x, e), EV.lerp(pa.y, pb.y, e)); c.stroke(); c.setLineDash([]);
    });

    /* 작업자(에이전트) */
    workers.forEach((wk, i) => {
      const ap = project(wk.p, w, h), col = wk.red ? fail : acc;
      const g = c.createRadialGradient(ap.x, ap.y, 1, ap.x, ap.y, 20 * ap.f);
      g.addColorStop(0, EV.alpha(col, 0.5)); g.addColorStop(1, EV.alpha(col, 0));
      c.fillStyle = g; c.beginPath(); c.arc(ap.x, ap.y, 20 * ap.f, 0, 7); c.fill();
      EV.node(c, ap.x, ap.y, 6.5 * ap.f, wk.red ? "fail" : "agent", null, { fill: 0.6, lw: 2.2 });
      if (wk.ph === "work") { c.strokeStyle = EV.alpha(col, 0.8); c.lineWidth = 1.6; c.beginPath(); c.arc(ap.x, ap.y, 11 * ap.f, wk.t * 6, wk.t * 6 + 4); c.stroke(); }
      if (i === 0) EV.text(c, "에이전트 ×3", ap.x, ap.y - 15 * ap.f, { size: 10, weight: 700, align: "center", color: EV.col("text-dim") });
    });

    /* 오른쪽 위: 실행별 통과율과 95% 구간 */
    const pw = Math.min(182, w * 0.4), px = w - pw - 14, py = 14;
    c.fillStyle = EV.alpha(EV.col("bg-elev"), 0.85); EV.rrect(c, px - 8, py - 4, pw + 16, 34 + RUNS * 22, 8); c.fill();
    c.strokeStyle = EV.col("border"); c.lineWidth = 1; c.stroke();
    EV.text(c, "pass@1 · 95% 구간", px, py + 8, { size: 10.5, weight: 700, color: grade });
    const X = (v) => px + 34 + v * (pw - 40);
    [0, 0.5, 1].forEach((v) => { c.strokeStyle = EV.col("grid"); c.beginPath(); c.moveTo(X(v), py + 18); c.lineTo(X(v), py + 22 + RUNS * 22); c.stroke(); });
    for (let r = 0; r < RUNS; r++) {
      const y = py + 32 + r * 22, R = runs[r];
      EV.text(c, `run${r + 1}`, px, y, { size: 10, mono: true, color: EV.col("text-faint") });
      if (!R || !R.n) continue;
      const [lo, hi] = EV.wilson(R.x, R.n), m = R.x / R.n;
      c.strokeStyle = EV.alpha(grade, 0.9); c.lineWidth = 2; c.beginPath(); c.moveTo(X(lo), y); c.lineTo(X(hi), y); c.stroke();
      c.beginPath(); c.moveTo(X(lo), y - 4); c.lineTo(X(lo), y + 4); c.moveTo(X(hi), y - 4); c.lineTo(X(hi), y + 4); c.stroke();
      c.fillStyle = r === run ? acc : EV.col("text"); c.beginPath(); c.arc(X(m), y, 3.6, 0, 7); c.fill();
    }
    EV.text(c, `과제 ${N} · 실행 ${Math.min(runs.length, RUNS)}/${RUNS}`, 14, 36, { size: 11, mono: true, color: task });
    void noise;
  }
  st.draw = () => draw(0);
  reset();
  const L = EV.loop(box, draw);
  if (EV.reduced()) {
    for (let r = 0; r < 2; r++) { if (r) startRun(); order.forEach((k) => { const ok = rnd() < pTrue(k); tiles[k].res[r] = ok; tiles[k].cur = ok ? "pass" : "fail"; runs[r].n++; if (ok) runs[r].x++; }); next = N; }
    tiles.forEach((t) => (t.h = 0.06 * t.res.filter(Boolean).length));
    workers.forEach((wk) => (wk.ph = "home"));
    log("stat", `run 2 · pass@1 = ${(runs[1].x / N).toFixed(2)} (n=${N})`); draw(0);
  } else L.start();
})();
