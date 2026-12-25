/* 11장의 비용 모형. 모든 값은 지은이가 정한 가정이다(단순화한 모형). 시간 단위는 사람의 시간. */
(function (root) {
  const DN = root.DN || (root.DN = {}), DAY = 8, FALSE_H = 0.4;
  /* 문제: PR 100개에 생기는 건수, 놓쳤을 때 한 건에 드는 시간 */
  const ISSUES = { tamper: ["테스트나 CI를 약하게 고침", 2, 4], value: ["드문 입력에서 틀림", 6, 8], report: ["하지 않은 일을 했다고 보고", 5, 1.5], design: ["구조가 조용히 바뀜", 6, 5], read: ["읽고 고치기 어려움", 12, 2], again: ["겪은 실패가 되풀이됨", 5, 4] };
  /* 검사: 이름, 준비(일), PR마다 사람(분), 거짓 실패율, 잡는 비율, 장 */
  const GATES = {
    lock: ["검사 잠그기", 0.5, 1, 0.01, { tamper: 0.9, design: 0.15 }, 6], diff: ["보고와 기록 대조", 0.5, 1, 0.01, { report: 0.8 }, 2], audit: ["채점기 점검", 1, 0, 0, {}, 3],
    unit: ["단위별 검사", 3, 1, 0.01, { value: 0.35, again: 0.2 }, 4], fuzz: ["숨긴 테스트와 퍼징", 4, 0.5, 0.02, { value: 0.65 }, 5], struct: ["구조와 의존성 검사", 2, 0.5, 0.04, { design: 0.6, read: 0.3 }, 6],
    regress: ["실패를 검사로", 2, 2, 0.01, { again: 0.7 }, 8], judge: ["보정한 judge", 4, 2, 0.08, { read: 0.45 }, 7], proof: ["전수 검사와 증명", 8, 0, 0.01, { value: 0.25 }, 10],
  };
  const base = { pr: 20, days: 1, stake: 1, narrow: false, weeks: 26 };
  const gate = (k, o) => { const g = GATES[k]; return k === "proof" && o.narrow ? [g[0], 1, 0, 0.01, { value: 0.5 }, 10] : g; };
  /* 한 주에 새는 손실(시간)과 검사에 드는 시간 */
  function week(on, o) { o = { ...base, ...o }; const has = (k) => on.includes(k), eff = (has("lock") ? 1 : 0.8) * (has("audit") ? 1 : 0.75); let loss = 0, cost = 0; const left = {}; Object.entries(ISSUES).forEach(([i, [, n, h]]) => { let m = 1; on.forEach((k) => { const c = gate(k, o)[4][i]; if (c) m *= 1 - c * (k === "lock" ? 1 : eff); }); left[i] = m; loss += (n / 100) * o.pr * h * (i === "value" ? o.stake : 1) * m; }); on.forEach((k) => { const g = gate(k, o); cost += o.pr * (g[2] / 60 + g[3] * FALSE_H); }); return { loss, cost, left }; }
  /* 순서대로 들일 때 weeks주 동안의 순이익(시간): 줄인 손실 - 검사 비용 - 준비 */
  function run(order, o) { o = { ...base, ...o }; const none = week([], o).loss, on = []; let t = 0, net = 0; const at = []; let cur = 0; for (const k of order) { const d = gate(k, o)[1] / o.days, dt = Math.min(d, Math.max(0, o.weeks - t)); net += cur * dt; net -= dt * o.days * DAY; t += d; if (t > o.weeks) break; on.push(k); at.push([k, t]); const w = week(on, o); cur = none - w.loss - w.cost; } net += cur * Math.max(0, o.weeks - t); return { net, at, on, rate: cur, end: t }; }
  function perms(a, f) { const go = (h, r) => { if (!r.length) return f(h); r.forEach((x, i) => go([...h, x], r.filter((_, j) => j !== i))); }; go([], a); }
  const best = (keys, o) => { let b = null; perms(keys, (p) => { const r = run(p, o); if (!b || r.net > b.net) b = { ...r, order: p }; }); return b; };
  /* 추천: 한 자리씩 넣어 보며 가장 이득인 것을 고른다. 이득이 없으면 멈춘다 */
  function advise(o) { let ord = [], net = 0; for (;;) { let b = null; const rest = Object.keys(GATES).filter((k) => !ord.includes(k)), sets = rest.map((k) => [k]).concat(rest.flatMap((a, i) => rest.slice(i + 1).map((c) => [a, c]))); sets.forEach((s) => { let p = ord; s.forEach((k) => { let bb = null; for (let i = 0; i <= p.length; i++) { const q = [...p.slice(0, i), k, ...p.slice(i)], r = run(q, o); if (r.on.length === q.length && (!bb || r.net > bb.net)) bb = { q, net: r.net }; } if (bb) p = bb.q; }); const r = run(p, o); if (p.length === ord.length + s.length && r.net > net + 0.01 && (!b || r.net > b.net)) b = { p, net: r.net }; }); if (!b) break; ord = b.p; net = b.net; } return { order: ord, ...run(ord, o) }; }
  DN.plan = { ISSUES, GATES, DAY, FALSE_H, base, gate, week, run, best, advise };
  /* 관찰 모드: 거짓 실패율이 고칠수록 줄고, 헛경보가 많으면 사람들이 무시한다 */
  DN.observe = (obs, f0, prev, weeks = 12, pr = 50, c = 0.8) => { let f = f0, b = 0, stop = 0, miss = 0, wrong = 0; const h = []; for (let w = 0; w < weeks; w++) { const on = w >= obs, tp = pr * prev * c, fp = pr * (1 - prev) * f, q = tp / (tp + fp); if (on) { stop += tp * (1 - b); miss += tp * b; wrong += fp; const t = 1 - q; b += (t > b ? 0.5 : 0.15) * (t - b); f *= 0.9; } else { miss += tp; f *= 0.55; } h.push({ w, on, f, q, b, tp, fp }); } return { h, stop, miss, wrong, b, f }; };
  if (typeof module !== "undefined") module.exports = DN;
})(typeof window !== "undefined" ? window : globalThis);
