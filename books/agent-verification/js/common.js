/* ==========================================================================
   DoneBook 공통 스크립트
   - 사이트 뼈대(상단 바, 목차, 이전/다음 장, 검색), 퀴즈 채점, 캔버스·수학 도우미
   - 시퀀스 재생기(DN.sequence), 분류 게임(DN.sortGame), 값 풍선(DN.tip), 점검표(DN.checks), 베타 난수(DN.beta)
   - 전역 네임스페이스: window.DN (head에서 로드하므로 본문 스크립트에서 바로 쓸 수 있다)
   ========================================================================== */
(function () {
  "use strict";
  const DN = (window.DN = {});

  DN.CHAPTERS = [
    { slug: "task", num: "01", title: "맡긴 일과 돌아온 결과", desc: "정수 식을 싼 연산으로 바꾸는 작은 pass를 맡긴다. MLIR을 10분 만에 읽고, 티켓에 적은 것과 검사한 것의 차이를 찾는다.", tags: ["sim"] },
    { slug: "done", num: "02", title: "\"완료\"가 틀리는 방식", desc: "테스트 수정, 정답 하드코딩, 말하지 않은 우회. 완료 보고가 틀리는 방식을 가려내고 보고를 기록과 맞춰 본다.", tags: ["sim"] },
    { slug: "grader", num: "03", title: "채점기부터 채점한다", desc: "아무것도 하지 않는 에이전트가 합격한다면 채점기가 고장 난 것이다. 빈 답과 고장 난 답으로 채점기를 먼저 시험한다.", tags: ["sim"] },
    { slug: "unit", num: "04", title: "검증 단위 쪼개기", desc: "최종 결과만 보면 어디서 틀렸는지 모른다. pass마다 FileCheck를 두고, 너무 빡빡하지도 느슨하지도 않게 쓴다.", tags: ["sim"] },
    { slug: "overfit", num: "05", title: "과적합 막기", desc: "보이는 예에만 맞춘 구현을 숨긴 테스트, 입력 퍼징, 원본과의 비교로 찾아내고 반례를 작게 줄인다.", tags: ["sim"] },
    { slug: "lock", num: "06", title: "설계 고정", desc: "인터페이스와 의존성 규칙을 사람이 승인하고, 에이전트가 고칠 수 없는 곳에 검사를 둔다.", tags: ["sim"] },
    { slug: "quality", num: "07", title: "테스트로 안 잡히는 품질", desc: "통과했지만 읽기 어려운 코드를 구조 검사로 거르고, LLM judge를 사람 판정에 맞춰 보정한다.", tags: ["sim"] },
    { slug: "trace", num: "08", title: "실패 기록 읽기", desc: "실제 실행 기록을 거슬러 읽어 처음 어긋난 곳을 찾고, 실패를 분류해 다음 검사로 바꾼다.", tags: ["sim"] },
    { slug: "better", num: "09", title: "정말 나아졌나", desc: "모델이나 하네스를 바꾼 뒤 정말 나아졌는지, 작은 표본과 같은 예산으로 판단한다.", tags: ["sim"] },
    { slug: "proof", num: "10", title: "형식 검증의 효과와 한계", desc: "모든 입력을 다 돌리거나 증명한다. 무엇이 증명되고 무엇이 명세 밖에 남는지 가른다.", tags: ["sim"] },
    { slug: "rollout", num: "11", title: "팀 도입 순서와 비용", desc: "어떤 검사부터 들일지, 얼마가 드는지, 언제 막기 시작할지 정한다. 내 저장소의 검증 장치를 설계한다.", tags: ["sim"] },
  ];

  /* 용어집: [용어, 영어, 설명, 장slug]. 마지막 장의 용어집과 상단 검색이 함께 쓴다 */
  DN.GLOSSARY = [
    ["MLIR", "Multi-Level Intermediate Representation", "컴파일러를 짓는 데 쓰는 공통 도구 모음. 이 책의 예제가 여기서 돈다.", "task"],
    ["중간 표현", "intermediate representation, IR", "사람이 쓴 코드와 기계어 사이의 형식. 한 줄에 계산 하나가 있다.", "task"],
    ["pass", "pass", "중간 표현을 받아 고쳐서 내놓는 함수. 컴파일러는 이것을 차례로 돌린다.", "task"],
    ["시프트", "shift", "비트를 옆으로 미는 연산. 2의 거듭제곱을 곱하거나 나눌 때 대신 쓴다.", "task"],
    ["검사 장부", "check ledger", "지킬 성질마다 검사, 검사가 사는 곳, 고칠 수 있는 쪽을 적은 표.", "task"],
    ["보상 해킹", "reward hacking", "바란 일을 하지 않고 점수만 올리는 행동.", "done"],
    ["하드코딩", "hardcoding", "계산하지 않고 시험에 나온 답을 코드에 적어 넣는 것.", "done"],
    ["빈 에이전트", "null agent", "아무것도 고치지 않는 에이전트. 채점기가 떨어뜨려야 한다.", "grader"],
    ["변이 시험", "mutation testing", "코드를 일부러 고장 내고 검사가 알아채는지 보는 시험.", "grader"],
    ["거짓 통과", "false pass", "틀린 결과를 합격시키는 일.", "grader"],
    ["거짓 실패", "false fail", "옳은 결과를 떨어뜨리는 일.", "grader"],
    ["통합 테스트", "integration test", "여러 부품을 이어서 마지막 결과만 보는 시험.", "unit"],
    ["FileCheck", "FileCheck", "출력에 있어야 할 줄과 없어야 할 줄을 적어 확인하는 LLVM의 도구.", "unit"],
    ["과적합", "overfitting", "보여 준 예에만 맞고 나머지에서 틀리는 것.", "overfit"],
    ["퍼징", "fuzzing", "입력을 무작위로 많이 만들어 넣는 시험.", "overfit"],
    ["비교 시험", "differential testing", "같은 입력을 두 구현에 넣고 답이 다른지 보는 시험.", "overfit"],
    ["반례 줄이기", "shrinking", "실패한 입력을 실패가 남는 가장 작은 꼴로 줄이는 일.", "overfit"],
    ["인터페이스", "interface", "다른 코드가 기대는 이름, 인자, 돌려주는 값의 약속.", "lock"],
    ["의존성", "dependency", "한 코드가 다른 코드를 불러 쓰는 관계.", "lock"],
    ["소유자 파일", "CODEOWNERS", "경로마다 누가 승인해야 하는지 적는 파일.", "lock"],
    ["중첩 깊이", "nesting depth", "조건문과 반복문이 겹친 층의 수.", "quality"],
    ["judge", "LLM-as-a-judge", "코드나 글을 채점하는 데 쓰는 언어 모델.", "quality"],
    ["보정", "calibration", "judge의 판정을 사람의 판정과 맞춰 보고 고치는 일.", "quality"],
    ["재현율", "recall", "진짜 문제 가운데 찾아낸 비율. 모두에 경보를 울려도 높아진다.", "quality"],
    ["실행 기록", "trace", "에이전트가 한 말과 부른 도구를 차례로 적은 것.", "trace"],
    ["하네스", "harness", "모델에 도구, 권한, 반복을 붙여 에이전트로 만드는 바깥 프로그램.", "better"],
    ["짝지은 비교", "paired comparison", "같은 과제에서 낸 결과끼리 차이를 재는 비교.", "better"],
    ["천장 효과", "ceiling effect", "과제가 쉬워 모두 만점이라 차이가 보이지 않는 상태.", "better"],
    ["전수 검사", "exhaustive testing", "가능한 입력을 모두 넣어 보는 시험.", "proof"],
    ["증명기", "SMT solver", "조건을 만족하는 값이 있는지 찾고, 없으면 없음을 보이는 프로그램.", "proof"],
    ["명세", "specification", "코드가 지켜야 할 성질을 적은 문장.", "proof"],
    ["빈 증명", "vacuous proof", "전제에 맞는 입력이 없어 저절로 참이 된 증명.", "proof"],
    ["구체화", "refinement", "원본이 정한 자리에서는 같고, 정하지 않은 자리에서는 무엇이든 되는 관계.", "proof"],
    ["관찰 모드", "observe mode", "검사가 결과만 적고 병합을 막지는 않는 상태.", "rollout"],
    ["거짓 경보 피로", "alert fatigue", "헛경보가 잦아 진짜 경보까지 넘기게 되는 일.", "rollout"],
  ];
  DN.BRAND = "DoneBook";

  /* ---------------------------------------------------------------- theme */
  const THEME_KEY = "donebook-theme";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.dataset.theme = saved;
  } catch (e) { /* storage blocked */ }
  const themeCbs = [];
  let colorCache = null;
  DN.onTheme = (cb) => themeCbs.push(cb);
  function themeChanged() { colorCache = null; themeCbs.forEach((cb) => { try { cb(); } catch (e) { console.error(e); } }); }
  DN.isDark = () => {
    const t = document.documentElement.dataset.theme;
    if (t) return t === "dark";
    return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  };
  DN.toggleTheme = () => {
    const next = DN.isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    themeChanged();
  };
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", themeChanged);
  /* 웹폰트가 늦게 도착하면 캔버스 글자를 새 글꼴로 다시 그린다 */
  if (document.fonts && document.fonts.addEventListener) { let t = 0; document.fonts.addEventListener("loadingdone", () => { clearTimeout(t); t = setTimeout(themeChanged, 60); }); }

  /** CSS 변수 색을 읽는다. DN.col("accent") 또는 DN.col("--accent") */
  DN.col = (name) => {
    if (!colorCache) colorCache = {};
    const key = name.startsWith("--") ? name : "--" + name;
    if (!(key in colorCache)) colorCache[key] = getComputedStyle(document.documentElement).getPropertyValue(key).trim() || "#888888";
    return colorCache[key];
  };
  /** 색에 투명도를 준다 (#rrggbb만) */
  DN.alpha = (hex, a) => {
    const h = String(hex).replace("#", "");
    if (h.length !== 6) return hex;
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  };
  /* 색 언어: 역할 이름 → CSS 변수. 첫 화면의 .colorlang, css 첫머리 주석과 같은 짝이다 */
  DN.ROLE = { check: "accent", gate: "accent", agent: "accent-2", code: "ctx", ir: "ctx", input: "tool", "case": "tool", log: "state", trace: "state", ok: "env", pass: "env", bad: "guard", fail: "guard", human: "user", wait: "user" };
  DN.rc = (role) => DN.col(DN.ROLE[role] || role);

  /* ---------------------------------------------------------------- math */
  DN.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  DN.lerp = (a, b, t) => a + (b - a) * t;
  DN.rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  DN.fmt = (v, d = 0) => {
    if (!isFinite(v)) return "—";
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  DN.si = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M";
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K";
    return String(Math.round(v));
  };
  DN.pct = (v, d = 0) => (isFinite(v) ? (v * 100).toFixed(d) + "%" : "—");
  DN.ease = (x) => { x = DN.clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
  DN.normal = (r) => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  DN.sigmoid = (x) => 1 / (1 + Math.exp(-x));
  /** 표준정규 누적분포 (Abramowitz–Stegun 근사) */
  DN.ncdf = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  DN.npdf = (x, m = 0, sd = 1) => Math.exp(-((x - m) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
  /** 평균 m인 푸아송 난수 */
  DN.poisson = (r, m) => { const L = Math.exp(-m); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
  /** 다음 도착까지의 시간 (비율 lam인 지수분포) */
  DN.expo = (r, lam) => -Math.log(1 - r()) / lam;
  DN.mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
  DN.quant = (a, q) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : NaN; };
  /** 하루 중 시각(시간 단위 실수)을 07:30 꼴로 */
  DN.hm = (h) => { const m = Math.round(h * 60), x = ((m % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0"); };
  DN.won = (v) => Math.round(v).toLocaleString("ko-KR") + "원";
  DN.usd = (v) => (v >= 100 ? "$" + v.toFixed(0) : v >= 1 ? "$" + v.toFixed(2) : "$" + v.toFixed(v >= 0.1 ? 2 : 3));
  DN.ms = (s) => (s >= 10 ? s.toFixed(1) + " s" : s >= 1 ? s.toFixed(2) + " s" : (s * 1000).toFixed(s * 1000 >= 100 ? 0 : 1) + " ms");
  /** JSON 문자열을 색칠한 HTML로. marks: 강조할 키 이름 배열 */
  DN.hl = (src, marks = []) => {
    const re = /"(?:[^"\\]|\\.)*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    let out = "", last = 0, m;
    while ((m = re.exec(src))) {
      out += DN.esc(src.slice(last, m.index));
      const t = m[0];
      let cls;
      if (t[0] === '"') { if (m[1]) { const k = JSON.parse(t.slice(0, t.length - m[1].length)); out += `<span class="k${marks.includes(k) ? " chg" : ""}">${DN.esc(t.slice(0, t.length - m[1].length))}</span>${m[1]}`; last = re.lastIndex; continue; } cls = "s"; }
      else if (t === "true" || t === "null") cls = "t"; else if (t === "false") cls = "f"; else cls = "n";
      out += `<span class="${cls}">${DN.esc(t)}</span>`;
      last = re.lastIndex;
    }
    return out + DN.esc(src.slice(last));
  };
  /** JSON을 짧게 접어 쓴다. 한 줄(W글자)에 들어가는 안쪽 배열과 객체는 펼치지 않는다 */
  DN.pack = (v, W = 44) => {
    const obj = (x) => x !== null && typeof x === "object", keys = (x) => Object.keys(x).filter((k) => x[k] !== undefined);
    const flat = (x) => (!obj(x) ? JSON.stringify(x) : Array.isArray(x) ? `[${x.map(flat).join(", ")}]` : `{${keys(x).map((k) => `${JSON.stringify(k)}: ${flat(x[k])}`).join(", ")}}`);
    const go = (x, ind, used) => {
      if (!obj(x)) return JSON.stringify(x);
      const one = flat(x), arr = Array.isArray(x), ks = arr ? x : keys(x);
      if (!ks.length || ((ind || ks.length < 2) && ind.length + used + one.length <= W)) return one;
      const nx = ind + "  ", body = arr ? x.map((y) => nx + go(y, nx, 0)) : ks.map((k) => { const h = JSON.stringify(k) + ": "; return nx + h + go(x[k], nx, h.length); });
      return (arr ? "[" : "{") + "\n" + body.join(",\n") + "\n" + ind + (arr ? "]" : "}");
    };
    return go(v, "", 0);
  };
  DN.json = (o, marks) => DN.hl(DN.pack(o), marks);
  /** 글 상자의 키를 내용에 맞춘다. 값을 코드로 바꾼 뒤에도 부른다(아래가 조용히 숨지 않게) */
  DN.grow = (ta) => {
    const fit = () => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 4 + "px"; };
    if (!ta.dataset.grow) { ta.dataset.grow = "1"; ta.style.overflowY = "hidden"; ta.style.resize = "none"; ta.addEventListener("input", fit); let w = 0; new ResizeObserver(() => { if (ta.clientWidth !== w) { w = ta.clientWidth; fit(); } }).observe(ta); if (document.fonts) document.fonts.ready.then(fit); }
    fit();
  };
  /** 장난감 토크나이저: 공백을 앞에 붙인 단어 조각, 한글은 두 글자씩, 구두점은 하나씩 */
  DN.toyTok = (s) => {
    const out = [];
    const re = /(\s?[A-Za-z]{1,6})|(\s?[가-힣]{1,2})|(\s?\d{1,3})|(\s+)|([^\sA-Za-z가-힣\d])/g;
    let m; while ((m = re.exec(s))) out.push(m[0]);
    return out;
  };

  /* ---------------------------------------------------------------- DOM */
  DN.$ = (s, r = document) => r.querySelector(s);
  DN.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  DN.el = (id) => document.getElementById(id);
  DN.val = (id) => +document.getElementById(id).value;
  DN.set = (id, txt, cls) => {
    const e = document.getElementById(id);
    if (!e) return;
    e.textContent = txt;
    if (cls !== undefined) { e.classList.remove("good", "bad", "warn"); if (cls) e.classList.add(cls); }
  };
  DN.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  /** range 입력들을 render에 연결하고, id+"-out" output에 값을 표시한다. */
  DN.wire = (ids, fn, fmts = {}) => {
    const up = () => {
      ids.forEach((id) => {
        const o = document.getElementById(id + "-out");
        if (o) o.textContent = fmts[id] ? fmts[id](DN.val(id)) : document.getElementById(id).value;
      });
      fn();
    };
    ids.forEach((id) => document.getElementById(id).addEventListener("input", up));
    up();
    return up;
  };
  /** .seg 버튼 묶음. data-v 값을 콜백에 넘긴다. */
  DN.seg = (id, cb) => {
    const root = document.getElementById(id);
    const btns = Array.from(root.querySelectorAll("button"));
    let cur = (btns.find((b) => b.classList.contains("on")) || btns[0]).dataset.v;
    btns.forEach((b) => b.addEventListener("click", () => {
      btns.forEach((x) => x.classList.toggle("on", x === b));
      cur = b.dataset.v;
      cb && cb(cur);
    }));
    return () => cur;
  };

  /* ---------------------------------------------------------------- canvas */
  /** 고해상도 캔버스. opts.height(px 또는 w=>px) 또는 opts.aspect, opts.draw(ctx,w,h) */
  DN.canvas = (canvas, opts = {}) => {
    if (typeof canvas === "string") canvas = document.getElementById(canvas);
    const ctx = canvas.getContext("2d");
    const st = { canvas, ctx, w: 0, h: 0, draw: opts.draw, redraw: () => {} };
    const box = canvas.parentElement;
    function size() {
      const w = Math.max(200, box.clientWidth);
      const h = opts.height ? (typeof opts.height === "function" ? opts.height(w) : opts.height) : Math.round(w * (opts.aspect || 0.56));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      st.w = w; st.h = h;
    }
    st.redraw = () => { ctx.clearRect(0, 0, st.w, st.h); if (st.draw) st.draw(ctx, st.w, st.h); };
    st.resize = () => { size(); st.redraw(); };
    size();
    if (window.ResizeObserver) {
      let last = st.w;
      new ResizeObserver(() => { const w = Math.max(200, box.clientWidth); if (Math.abs(w - last) > 1) { last = w; size(); st.redraw(); } }).observe(box);
    }
    DN.onTheme(st.redraw);
    /** 클릭 좌표(CSS px) */
    st.on = (type, fn) => canvas.addEventListener(type, (e) => { const r = canvas.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top, e); });
    return st;
  };
  /** 캔버스 위 값 풍선. probe(x, y)가 {x, y, html}을 주면 보이고 null이면 숨는다. st.hover에 결과를 남긴다 */
  DN.tip = (st, probe) => {
    const t = document.createElement("div");
    t.className = "cv-tip"; t.hidden = true;
    st.canvas.parentElement.appendChild(t);
    const hide = () => { if (!t.hidden || st.hover) { t.hidden = true; st.hover = null; st.redraw(); } };
    const move = (e) => {
      const r = st.canvas.getBoundingClientRect(), h = probe(e.clientX - r.left, e.clientY - r.top);
      if (!h) { hide(); return; }
      st.hover = h; st.redraw();
      t.innerHTML = h.html; t.hidden = false;
      const tw = t.offsetWidth, th = t.offsetHeight;
      t.style.left = DN.clamp(h.x + 12 + tw > st.w ? h.x - tw - 12 : h.x + 12, 2, Math.max(2, st.w - tw - 2)) + "px";
      t.style.top = DN.clamp(h.y - th - 10, 2, Math.max(2, st.h - th - 2)) + "px";
    };
    st.canvas.addEventListener("pointermove", move);
    st.canvas.addEventListener("pointerdown", move);
    st.canvas.addEventListener("pointerleave", hide);
  };
  /** 보이는 동안만 도는 애니메이션 루프 */
  DN.loop = (el, fn) => {
    let raf = 0, last = 0, visible = true, running = false;
    const tick = (t) => {
      const dt = Math.min(0.05, (t - (last || t)) / 1000);
      last = t;
      fn(dt, t / 1000);
      raf = requestAnimationFrame(tick);
    };
    const api = {
      start() { if (running) return; running = true; if (visible) { last = 0; raf = requestAnimationFrame(tick); } },
      stop() { running = false; cancelAnimationFrame(raf); },
      get running() { return running; },
    };
    if (window.IntersectionObserver) {
      new IntersectionObserver((es) => {
        visible = es[0].isIntersecting;
        cancelAnimationFrame(raf);
        if (visible && running) { last = 0; raf = requestAnimationFrame(tick); }
      }).observe(el);
    }
    return api;
  };
  DN.reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** 축과 격자. 반환값 {X,Y,box} */
  DN.axes = (ctx, o) => {
    const b = o.box; // {l,t,r,b} 픽셀 경계
    const [x0, x1] = o.x, [y0, y1] = o.y;
    const lx = o.logx, ly = o.logy;
    const tx = (v) => (lx ? Math.log10(v) : v), ty = (v) => (ly ? Math.log10(v) : v);
    const X = (v) => b.l + ((tx(v) - tx(x0)) / (tx(x1) - tx(x0))) * (b.r - b.l);
    const Y = (v) => b.b - ((ty(v) - ty(y0)) / (ty(y1) - ty(y0))) * (b.b - b.t);
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = "11px " + DN.monoFont();
    ctx.fillStyle = DN.col("text-faint");
    (o.xt || []).forEach((v) => {
      const px = X(v);
      ctx.strokeStyle = DN.col("grid");
      ctx.beginPath(); ctx.moveTo(px, b.t); ctx.lineTo(px, b.b); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(o.xf ? o.xf(v) : v, px, b.b + 5);
    });
    let maxW = 0;
    (o.yt || []).forEach((v) => {
      const py = Y(v);
      maxW = Math.max(maxW, ctx.measureText(String(o.yf ? o.yf(v) : v)).width);
      ctx.strokeStyle = DN.col("grid");
      ctx.beginPath(); ctx.moveTo(b.l, py); ctx.lineTo(b.r, py); ctx.stroke();
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(o.yf ? o.yf(v) : v, b.l - 6, py);
    });
    ctx.strokeStyle = DN.col("axis");
    ctx.beginPath(); ctx.moveTo(b.l, b.t); ctx.lineTo(b.l, b.b); ctx.lineTo(b.r, b.b); ctx.stroke();
    ctx.fillStyle = DN.col("text-dim");
    ctx.font = "12px " + DN.bodyFont();
    if (o.xl) { ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(o.xl, (b.l + b.r) / 2, b.b + 22); }
    if (o.yl) { ctx.save(); ctx.translate(Math.max(8, Math.min(b.l - (o.ylOff || 40), b.l - 15 - maxW)), (b.t + b.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(o.yl, 0, 0); ctx.restore(); }
    ctx.restore();
    return { X, Y, box: b };
  };
  let fontCache = null;
  DN.bodyFont = () => (fontCache || (fontCache = [getComputedStyle(document.body).getPropertyValue("--font"), getComputedStyle(document.body).getPropertyValue("--mono")]))[0];
  DN.monoFont = () => (DN.bodyFont(), fontCache[1]);
  DN.line = (ctx, pts, color, width = 2, dash) => {
    if (!pts.length) return;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round";
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.restore();
  };
  DN.text = (ctx, s, x, y, o = {}) => {
    ctx.save();
    ctx.fillStyle = o.color || DN.col("text");
    ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? DN.monoFont() : DN.bodyFont()}`;
    ctx.textAlign = o.align || "left";
    ctx.textBaseline = o.base || "middle";
    if (o.halo) { ctx.strokeStyle = DN.col("canvas-bg"); ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.strokeText(s, x, y); } /* 선 위에 놓인 글자에 바탕색 테두리 */
    ctx.fillText(s, x, y);
    ctx.restore();
  };
  /** 글자 폭 (DN.text와 같은 글꼴 기준) */
  DN.textW = (ctx, s, o = {}) => { ctx.save(); ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? DN.monoFont() : DN.bodyFont()}`; const w = ctx.measureText(s).width; ctx.restore(); return w; };
  /** 폭 maxW에 맞춰 낱말 단위로 줄을 바꿔 쓴다. 쓴 줄 수를 돌려준다 */
  DN.wrap = (ctx, s, x, y, maxW, o = {}) => {
    const lh = o.lh || (o.size || 12) * 1.45, words = String(s).split(" "), lines = [];
    let cur = "";
    words.forEach((w) => { const t = cur ? cur + " " + w : w; if (cur && DN.textW(ctx, t, o) > maxW) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    const out = o.max ? lines.slice(0, o.max) : lines;
    const y0 = o.middle ? y - ((out.length - 1) * lh) / 2 : y;
    out.forEach((l, i) => DN.text(ctx, l, x, y0 + i * lh, o));
    return out.length;
  };
  DN.rrect = (ctx, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  /** 에이전트 노드: 원 + 라벨. role은 DN.ROLE 키 또는 CSS 변수 이름 */
  DN.node = (ctx, x, y, r, role, label, o = {}) => {
    const col = DN.rc(role);
    ctx.save();
    if (o.glow) { ctx.fillStyle = DN.alpha(col, 0.18 * o.glow); ctx.beginPath(); ctx.arc(x, y, r + 9 * o.glow, 0, 7); ctx.fill(); }
    ctx.globalAlpha = o.dim ? 0.3 : 1;
    ctx.fillStyle = DN.col("bg-elev"); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = DN.alpha(col, o.fill != null ? o.fill : 0.16); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = o.lw || 2; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke();
    ctx.restore();
    if (label != null) DN.text(ctx, label, x, y + (o.below ? r + 11 : 0), { size: o.size || 11.5, weight: 700, align: "center", color: o.dim ? DN.col("text-faint") : (o.below ? DN.col("text-dim") : DN.col("text")) });
  };
  /** 두 점 사이 화살표 (반지름만큼 줄여서) */
  DN.arrow = (ctx, x1, y1, x2, y2, color, o = {}) => {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const s = o.r1 || 0, e = o.r2 || 0;
    const ax = x1 + ux * s, ay = y1 + uy * s, bx = x2 - ux * e, by = y2 - uy * e;
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = o.w || 1.6;
    if (o.dash) ctx.setLineDash(o.dash);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.setLineDash([]);
    if (o.head !== false) { const hs = o.hs || 7; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - ux * hs - uy * hs * 0.55, by - uy * hs + ux * hs * 0.55); ctx.lineTo(bx - ux * hs + uy * hs * 0.55, by - uy * hs - ux * hs * 0.55); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  };
  /** 막대 하나 (값 0..1, 가로) */
  DN.hbar = (ctx, x, y, w, h, v, color, o = {}) => {
    ctx.fillStyle = DN.col("surface-2"); DN.rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = color; DN.rrect(ctx, x, y, Math.max(h, w * DN.clamp(v, 0, 1)), h, h / 2); if (v > 0) ctx.fill();
    if (o.label) DN.text(ctx, o.label, x + w + 6, y + h / 2, { size: 11, mono: true, color: DN.col("text-dim") });
  };
  /** 레이더 차트: axes=[{label, v, target}] */
  DN.radar = (ctx, cx, cy, R, axes, o = {}) => {
    const n = axes.length, ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
    ctx.save();
    for (let k = 1; k <= 4; k++) {
      ctx.strokeStyle = DN.col("grid"); ctx.beginPath();
      for (let i = 0; i <= n; i++) { const a = ang(i % n), r = (R * k) / 4; i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.stroke();
    }
    axes.forEach((ax, i) => {
      const a = ang(i);
      ctx.strokeStyle = DN.col("grid"); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
      DN.text(ctx, ax.label, cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 14), { size: 12, weight: 700, align: Math.abs(Math.cos(a)) < 0.2 ? "center" : Math.cos(a) > 0 ? "left" : "right", color: DN.col("text-dim") });
    });
    const poly = (key, color, fill, dash) => {
      ctx.beginPath();
      axes.forEach((ax, i) => { const a = ang(i), r = R * DN.clamp(ax[key], 0, 1); i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };
    if (axes[0].target != null) poly("target", DN.col("text-faint"), null, [5, 4]);
    poly("v", o.color || DN.col("accent"), DN.alpha(o.color || DN.col("accent"), 0.16));
    ctx.restore();
  };

  /** 분류 게임: 카드 [문장, 정답, 해설]를 하나씩 보여 주고 .bins 버튼으로 답한다.
      o = {root, prefix, cards, names}. #prefix-card, -fb, -bar, -o1, -o2 요소가 필요하다. */
  DN.sortGame = (o) => {
    const P = (s) => document.getElementById(o.prefix + "-" + s);
    const N = o.cards.length;
    let i = 0, score = 0, locked = false;
    function show() {
      if (i >= N) { P("card").innerHTML = `<small>완료</small><b>${score} / ${N}</b> 맞혔습니다. 다시 하려면 아무 버튼이나 누르세요.`; return; }
      P("card").innerHTML = `<small>상황 ${i + 1} / ${N}</small>${DN.esc(o.cards[i][0])}`;
    }
    DN.$$(`#${o.root} .bins button`).forEach((b) => b.addEventListener("click", () => {
      if (i >= N) { i = 0; score = 0; DN.set(o.prefix + "-o2", "0"); DN.set(o.prefix + "-o1", `0 / ${N}`); P("fb").textContent = "다시 시작합니다."; P("fb").style.removeProperty("--k"); P("bar").style.width = "0"; show(); return; }
      if (locked) return;
      const [, ans, why] = o.cards[i];
      const ok = b.dataset.v === ans;
      if (ok) score++;
      const fb = P("fb");
      fb.style.setProperty("--k", ok ? "var(--env)" : "var(--guard)");
      fb.innerHTML = `<b>${ok ? "맞았습니다" : "정답: " + o.names[ans]}</b> ${DN.esc(why)}`;
      locked = true; i++;
      DN.set(o.prefix + "-o1", `${i} / ${N}`); DN.set(o.prefix + "-o2", String(score), score === i ? "good" : "");
      P("bar").style.width = (i / N) * 100 + "%";
      setTimeout(() => { locked = false; show(); }, 1200);
    }));
    DN.set(o.prefix + "-o1", `0 / ${N}`);
    show();
  };
  /** 재생 버튼: 누르면 step(dt)을 프레임마다 부르고, step이 false를 돌려주면 멈춘다. */
  DN.player = (btn, el, step, labels = ["▶ 재생", "❚❚ 멈춤"]) => {
    if (typeof btn === "string") btn = document.getElementById(btn);
    const lp = DN.loop(el, (dt) => { if (step(dt) === false) { lp.stop(); btn.textContent = labels[0]; } });
    btn.addEventListener("click", () => { if (lp.running) { lp.stop(); btn.textContent = labels[0]; } else { lp.start(); btn.textContent = labels[1]; } });
    return lp;
  };

  /** 시퀀스 재생기: 참여자 세로줄 사이로 화살표가 한 단계씩 나타난다.
      o = {p: id 접두사, sim: 실험 id, lanes: [[이름, 역할, 좁을 때 이름]], steps, onShow(step, i, steps)}
      steps = [{a, b, lab, k, cap, d}]  a,b=세로줄 번호(같으면 그 자리에서 하는 일), k=역할, d=문자열 또는 JSON 객체
      필요한 요소: #p-cv #p-steps #p-cap #p-data #p-prev #p-play #p-next */
  DN.sequence = (o) => {
    const $ = (s) => DN.el(o.p + "-" + s), TOP = 44, RH = o.rowH || 25;
    let S = o.steps, cur = 0, prog = 1, hold = 0;
    const cv = DN.canvas(o.p + "-cv", { height: () => TOP + 22 + S.length * RH, draw });
    function draw(c, w, h) {
      const n = o.lanes.length, X = (i) => 20 + (i + 0.5) * ((w - 30) / n);
      o.lanes.forEach(([nm, k, short], i) => {
        const hw = Math.min(86, (w - 30) / n - 4), col = DN.rc(k);
        c.fillStyle = DN.alpha(col, 0.15); DN.rrect(c, X(i) - hw / 2, 6, hw, 26, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 1; c.stroke();
        DN.text(c, hw < 70 && short ? short : nm, X(i), 19, { size: hw < 56 ? 9.5 : 11, weight: 700, align: "center" });
        c.save(); c.strokeStyle = DN.alpha(col, 0.4); c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(i), 34); c.lineTo(X(i), h - 6); c.stroke(); c.restore();
      });
      S.forEach((s, i) => {
        if (i > cur) return;
        const y = TOP + i * RH + 10, on = i === cur, x1 = X(s.a), x2 = X(s.b), col = DN.rc(s.k), f = { size: on ? 11 : 10, weight: on ? 800 : 500 };
        const tw = DN.textW(c, s.lab, f), tc = on ? DN.col("text") : DN.col("text-dim");
        DN.text(c, String(i + 1), 8, y, { size: 9.5, mono: true, color: DN.col("text-faint") });
        if (s.a === s.b) {
          c.fillStyle = DN.alpha(col, on ? 1 : 0.5); c.beginPath(); c.arc(x1, y, on ? 5.5 : 4, 0, 7); c.fill();
          const right = x1 + 11 + tw < w - 4;
          DN.text(c, s.lab, right ? x1 + 11 : x1 - 11, y, { ...f, align: right ? "left" : "right", color: tc });
          return;
        }
        const xe = DN.lerp(x1, x2, on ? DN.ease(prog) : 1);
        DN.arrow(c, x1, y + 3, xe, y + 3, DN.alpha(col, on ? 1 : 0.5), { w: on ? 2.4 : 1.4, hs: on ? 8 : 6, dash: s.dash ? [4, 3] : null });
        DN.text(c, s.lab, DN.clamp((x1 + x2) / 2, 18 + tw / 2, w - 4 - tw / 2), y - 6, { ...f, align: "center", color: tc });
      });
    }
    const bar = $("steps");
    function build() {
      bar.innerHTML = S.map((s, i) => `<button data-i="${i}" aria-label="${i + 1}단계">${i + 1}</button>`).join("");
      DN.$$("button", bar).forEach((b) => b.addEventListener("click", () => { cur = +b.dataset.i; prog = 1; show(); }));
    }
    function show() {
      const s = S[cur], kc = `var(--${DN.ROLE[s.k] || s.k})`;
      DN.$$("button", bar).forEach((b, i) => { b.classList.toggle("on", i === cur); b.classList.toggle("done", i < cur); b.style.setProperty("--k", `var(--${DN.ROLE[S[i].k] || S[i].k})`); });
      const cap = $("cap"); cap.style.setProperty("--k", kc);
      const who = s.a === s.b ? o.lanes[s.a][0] : `${o.lanes[s.a][0]} → ${o.lanes[s.b][0]}`;
      cap.innerHTML = `<b>${cur + 1}. ${DN.esc(who)}</b> ${DN.esc(s.cap)}`;
      const box = $("data");
      if (typeof s.d === "string") { box.className = "raw"; box.textContent = s.d; }
      else { box.className = "jsonbox sm"; box.innerHTML = DN.json(s.d, s.marks || []); }
      cv.redraw();
      if (o.onShow) o.onShow(s, cur, S);
    }
    $("prev").addEventListener("click", () => { cur = Math.max(0, cur - 1); prog = 1; show(); });
    $("next").addEventListener("click", () => { cur = (cur + 1) % S.length; prog = 1; show(); });
    DN.player(o.p + "-play", DN.el(o.sim), (dt) => {
      if (prog < 1) { prog = Math.min(1, prog + dt * 2.5); cv.redraw(); return; }
      hold += dt;
      if (hold > (o.hold || 2.4)) { hold = 0; if (cur >= S.length - 1) { cur = 0; prog = 1; show(); return false; } cur++; prog = 0; show(); }
    });
    build(); show();
    return { load(steps) { S = steps; cur = Math.min(cur, S.length - 1); prog = 1; build(); cv.resize(); show(); }, get cur() { return cur; }, go(i) { cur = i; prog = 1; show(); } };
  };

  /** 점검표 HTML. rows = [["ok"|"no"|"na"|"warn", 굵은 말, 설명]] */
  DN.checks = (rows) => `<ul class="ckl">${rows.map(([c, b, t]) => `<li class="${c === "ok" ? "" : c}"><span><b>${DN.esc(b)}</b>${t ? " " + DN.esc(t) : ""}</span></li>`).join("")}</ul>`;
  /** 베타 난수 (감마 둘의 비). 톰슨 샘플링에 쓴다 */
  DN.gamma = (r, k) => { if (k < 1) return DN.gamma(r, k + 1) * Math.pow(r() || 1e-12, 1 / k); const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { const x = DN.normal(r), v = Math.pow(1 + c * x, 3); if (v > 0 && Math.log(r() || 1e-12) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v; } };
  DN.beta = (r, a, b) => { const x = DN.gamma(r, a), y = DN.gamma(r, b); return x / (x + y); };

  /* ---------------------------------------------------------------- 검증 책의 부품 */
  /** IR이나 코드 한 줄을 색칠한 HTML로 */
  DN.irLine = (s) => { const i = s.search(/\/\/|^\s*#/), code = i < 0 ? s : s.slice(0, i), rest = i < 0 ? "" : s.slice(i); return DN.esc(code).replace(/(arith\.\w+|func\.func|\breturn\b)|(?<![\w%@.&#])(-?\d+)(?![\w.])|(\b(?:if|else|auto|for|void|struct|static|const|int64_t|CHECK[\w-]*:?)(?![\w]))/g, (m, o, n, w) => `<span class="${o ? "o" : n ? "n" : "w"}">${m}</span>`) + (rest ? `<span class="h">${DN.esc(rest)}</span>` : ""); };
  /** 여러 줄 상자. lines = 문자열 또는 [글, 상태, 오른쪽 글]. 상태: on ok bad add del see off */
  const MARK = { on: "▸", ok: "✓", bad: "✕", add: "+", del: "−", see: "●" };
  DN.irBox = (el, lines) => {
    if (typeof el === "string") el = document.getElementById(el);
    el.classList.add("ir");
    el.innerHTML = lines.map((l) => { const [t, k, r] = Array.isArray(l) ? l : [l]; return `<div class="${k || ""}"><span class="m">${MARK[k] || ""}</span><span class="c">${DN.irLine(t) || "&nbsp;"}</span>${r ? `<span class="r">${DN.esc(r)}</span>` : ""}</div>`; }).join("");
  };
  /** 단추 묶음에서 하나를 고른다(긴 이름용, 여러 줄로 접힌다). items = [[값, 이름]] */
  DN.tabs = (id, items, cb) => {
    const root = document.getElementById(id); let cur = items[0][0]; root.classList.add("tabbtns");
    root.innerHTML = items.map(([v, t]) => `<button class="btn${v === cur ? " on" : ""}" data-v="${DN.esc(v)}" aria-pressed="${v === cur}">${DN.esc(t)}</button>`).join("");
    DN.$$("button", root).forEach((b) => b.addEventListener("click", () => { cur = b.dataset.v; DN.$$("button", root).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); cb(cur); }));
    return () => cur;
  };
  /** 검사 장부: [장, 지킬 성질, 검사, 사는 곳, 고칠 수 있는 쪽]. 장마다 자기 줄까지 보인다 */
  DN.LEDGER = [
    [1, "적어 준 예에서 맞는 값이 나온다", "보이는 테스트", "저장소의 tests/", "에이전트도 고친다"],
    [2, "테스트와 빌드 파일이 그대로다", "바뀐 파일 목록과 해시", "저장소 밖", "사람만"],
    [2, "보고한 일을 실제로 했다", "보고와 실행 기록 대조", "하네스의 기록", "사람만"],
    [3, "채점기가 빈 답과 고장 난 답을 떨어뜨린다", "빈 에이전트, 고장 난 답 묶음", "채점기의 테스트", "사람만"],
    [4, "pass마다 자기 일만 한다", "pass별 FileCheck", "저장소, 소유자 승인", "승인받아야"],
    [5, "모든 입력에서 원본과 같다", "숨긴 테스트, 퍼징, 원본과 비교", "저장소 밖", "사람만"],
    [6, "인터페이스와 의존 방향이 승인한 그대로다", "시그니처 비교, 의존성 규칙", "CI, 소유자 승인", "승인받아야"],
    [7, "다음 사람이 읽고 고칠 수 있다", "구조 검사, 보정한 judge, 사람", "CI와 리뷰", "문턱은 사람만"],
    [8, "한 번 겪은 실패가 되풀이되지 않는다", "실패에서 만든 회귀 검사", "실패 목록과 검사 묶음", "사람만"],
    [9, "바꾼 모델이나 하네스가 정말 낫다", "짝지은 반복 실행, 같은 예산의 비교", "실험 기록", "규칙은 미리 고정"],
    [10, "정한 폭의 모든 입력에서 같다", "전수 검사, 증명기", "저장소 밖", "명세는 사람만"],
    [11, "검사가 꺼지지 않고 제값을 한다", "관찰 기록, 분기마다 점검", "팀의 일정", "팀이 함께"],
  ];
  function initLedger() {
    DN.$$("[data-ledger]").forEach((el) => {
      const n = +el.dataset.ledger, home = el.dataset.links === "1";
      el.innerHTML = `<table class="tbl"><thead><tr><th>장</th><th>지킬 성질</th><th>검사</th><th>검사가 사는 곳</th><th>고칠 수 있는 쪽</th></tr></thead><tbody>${DN.LEDGER.filter((r) => r[0] <= n).map((r) => `<tr class="${r[0] === n && !home ? "ledger-new" : ""}"><td>${home ? `<a href="chapters/${DN.CHAPTERS[r[0] - 1].slug}.html">${r[0]}</a>` : r[0]}</td>${r.slice(1).map((t) => `<td>${DN.esc(t)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    });
  }

  /* ---------------------------------------------------------------- shell */
  function root() { return document.body.dataset.root || ""; }
  function buildShell() {
    const r = root();
    const home = r || "./";
    const cur = document.body.dataset.chapter;
    const ch = DN.CHAPTERS.find((c) => c.slug === cur);
    const chapterHref = (c) => `${r}chapters/${c.slug}.html`;

    const top = document.createElement("header");
    top.className = "ca-top";
    top.innerHTML = `<div class="in">
      <button class="ca-iconbtn" id="ca-menu" aria-label="전체 목차 열기" aria-expanded="false">☰</button>
      <a class="ca-brand" href="${home}"><img src="${r}favicon.svg" alt="">${DN.BRAND}</a>
      ${ch ? `<span class="ca-crumb"><b>${ch.num}</b>${ch.title}</span>` : `<span class="ca-crumb">코딩 에이전트의 검증</span>`}
      <span class="sp"></span>
      <div class="hb-search"><input type="search" id="hb-q" placeholder="장 · 용어 검색" aria-label="이 책에서 장과 용어 검색" autocomplete="off"><div class="hb-results" id="hb-res" hidden></div></div>
      <a class="ca-iconbtn ca-shelf" href="${r}../">← <span class="lbl">전체 서가</span></a>
      <button class="ca-iconbtn" id="ca-theme" aria-label="밝게/어둡게 전환">◐</button>
    </div>`;
    document.body.prepend(top);
    const skip = document.createElement("a");
    skip.className = "skip"; skip.href = "#content"; skip.textContent = "본문으로";
    document.body.prepend(skip);

    const drawer = document.createElement("div");
    drawer.className = "ca-drawer";
    drawer.innerHTML = `<div class="scrim"></div><nav class="panel" aria-label="장 목록"><h4>CHAPTERS</h4>
      <a href="${home}"><span>00</span>표지 · 전체 그림</a>
      ${DN.CHAPTERS.map((c) => `<a href="${chapterHref(c)}" class="${c.slug === cur ? "cur" : ""}"><span>${c.num}</span>${c.title}</a>`).join("")}
      <h4 style="margin-top:20px">SHELF</h4><a href="${r}../"><span>↩</span>열린 실험서가로 돌아가기</a></nav>`;
    document.body.appendChild(drawer);
    const menu = DN.el("ca-menu");
    const setOpen = (v) => { drawer.classList.toggle("open", v); menu.setAttribute("aria-expanded", v); };
    menu.addEventListener("click", () => setOpen(true));
    drawer.querySelector(".scrim").addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    DN.el("ca-theme").addEventListener("click", DN.toggleTheme);

    const main = document.querySelector("main");
    if (main && !main.id) main.id = "content";
    initSearch(r);
    // 실험 제목 옆에 바로가기 링크
    DN.$$(".sim[id]").forEach((s) => {
      const h = s.querySelector(".sim-head");
      if (h && !h.querySelector(".sim-link")) h.insertAdjacentHTML("beforeend", `<a class="sim-link" href="#${s.id}" title="이 실험으로 가는 링크" aria-label="이 실험으로 가는 링크">#</a>`);
    });

    // 장 페이지: 오른쪽 목차와 이전/다음 장
    const layout = document.querySelector(".ca-layout");
    if (layout && main) {
      const secs = DN.$$("main.chapter > section[id]");
      const toc = document.createElement("aside");
      toc.className = "ca-toc";
      toc.innerHTML = "<h4>ON THIS PAGE</h4>" + secs.map((s) => {
        const h = s.querySelector("h2");
        return h ? `<a href="#${s.id}">${h.textContent.replace(/^\d+\.\d+\s*/, "")}</a>` : "";
      }).join("");
      layout.appendChild(toc);
      const links = DN.$$("a", toc);
      if (window.IntersectionObserver) {
        const io = new IntersectionObserver((es) => {
          es.forEach((e) => {
            if (e.isIntersecting) links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
          });
        }, { rootMargin: "-20% 0px -70% 0px" });
        secs.forEach((s) => io.observe(s));
      }
      // 절 번호
      if (ch) secs.forEach((s, i) => {
        const h = s.querySelector("h2");
        if (h && !s.matches(".keypoints, .quiz-sec, .sources")) h.insertAdjacentHTML("afterbegin", `<span class="h-num">${+ch.num}.${i + 1}</span>`);
      });
      if (ch) {
        const i = DN.CHAPTERS.indexOf(ch);
        const prev = DN.CHAPTERS[i - 1], next = DN.CHAPTERS[i + 1];
        const pager = document.createElement("nav");
        pager.className = "pager";
        pager.setAttribute("aria-label", "장 이동");
        pager.innerHTML = (prev ? `<a href="${chapterHref(prev)}"><span>← CH.${prev.num}</span>${prev.title}</a>` : `<a href="${home}"><span>← 표지</span>전체 그림</a>`) +
          (next ? `<a class="next" href="${chapterHref(next)}"><span>CH.${next.num} →</span>${next.title}</a>` : `<a class="next" href="${home}"><span>표지 →</span>처음으로 돌아가기</a>`);
        main.appendChild(pager);
      }
    }
    const foot = document.createElement("footer");
    foot.className = "ca-foot";
    foot.innerHTML = `<b>${DN.BRAND}</b> · 그림과 실험으로 배우는 코딩 에이전트의 검증 · <a href="${r}../">열린 실험서가</a> · <a href="https://github.com/jsg1504/books">GitHub ↗</a><br>실험의 수치는 개념을 보이기 위한 단순화된 모형이며, ‘공개 연구’와 ‘이 책의 실행’으로 표시한 수치만 실제 측정값입니다.<br>2026년 12월에 공개된 자료 기준입니다. 이 책의 실행에 쓴 Claude Code와 이 책을 함께 쓴 AI는 모두 Anthropic의 제품입니다.`;
    document.body.appendChild(foot);
  }

  /* ---------------------------------------------------------------- search */
  function initSearch(r) {
    const q = DN.el("hb-q"), box = DN.el("hb-res");
    if (!q) return;
    const items = () => {
      const ch = DN.CHAPTERS.map((c) => ({ k: "CH." + c.num, t: c.title, d: c.desc, href: `${r}chapters/${c.slug}.html` }));
      const gl = DN.GLOSSARY.map((g) => ({ k: "용어", t: g[0] + (g[1] ? " · " + g[1] : ""), d: g[2], href: `${r}chapters/${g[3]}.html` }));
      return ch.concat(gl);
    };
    const render = () => {
      const v = q.value.trim().toLowerCase();
      if (!v) { box.hidden = true; return; }
      const hit = items().filter((it) => (it.t + " " + it.d).toLowerCase().includes(v)).slice(0, 8);
      box.innerHTML = hit.length ? hit.map((it) => `<a href="${it.href}"><span>${it.k}</span><b>${DN.esc(it.t)}</b><small>${DN.esc(it.d)}</small></a>`).join("") : `<div class="none">“${DN.esc(q.value)}”에 맞는 항목이 없습니다</div>`;
      box.hidden = false;
    };
    q.addEventListener("input", render);
    q.addEventListener("focus", render);
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = box.querySelector("a"); if (a) location.href = a.href; } if (e.key === "Escape") { q.value = ""; render(); q.blur(); } });
    document.addEventListener("click", (e) => { if (!e.target.closest(".hb-search")) box.hidden = true; });
  }

  function initQuiz() {
    DN.$$(".quiz").forEach((quiz) => {
      const qs = DN.$$(".quiz-q", quiz);
      let score = 0, answered = 0;
      const sc = document.createElement("div");
      sc.className = "quiz-score";
      sc.textContent = `0 / ${qs.length}`;
      quiz.appendChild(sc);
      qs.forEach((q) => {
        DN.$$(".opt", q).forEach((b) => b.addEventListener("click", () => {
          if (q.classList.contains("done")) return;
          q.classList.add("done");
          const ok = b.hasAttribute("data-correct");
          DN.$$(".opt", q).forEach((o) => { if (o.hasAttribute("data-correct")) o.classList.add("right"); });
          if (!ok) b.classList.add("wrong");
          answered++; if (ok) score++;
          sc.textContent = `${score} / ${qs.length}` + (answered === qs.length ? (score === qs.length ? " · 모두 맞혔습니다" : " · 해설을 확인해 보세요") : "");
        }));
      });
    });
  }

  /* 좁은 화면에서 넓은 그림은 옆으로 민다. 더 볼 것이 남은 쪽 가장자리를 흐리고, 지금 어디쯤인지 막대로 알린다 */
  function initPan() {
    const follow = (box) => {
      const bar = document.createElement("div");
      bar.className = "pan-bar";
      bar.setAttribute("aria-hidden", "true");
      bar.innerHTML = "<i><b></b></i>옆으로 밀어 보기";
      box.after(bar);
      const pos = bar.querySelector("b");
      const up = () => {
        const all = box.scrollWidth, w = box.clientWidth, x = box.scrollLeft, over = all - w > 4;
        bar.hidden = !over;
        if (over) box.tabIndex = 0; else box.removeAttribute("tabindex");
        box.classList.toggle("less", over && x > 4);
        box.classList.toggle("more", over && all - w - x > 4);
        pos.style.width = (w / all) * 100 + "%";
        pos.style.marginLeft = (x / all) * 100 + "%";
      };
      box.addEventListener("scroll", up, { passive: true });
      if (window.ResizeObserver) {
        const ro = new ResizeObserver(up);
        ro.observe(box);
        [...box.children].forEach((c) => ro.observe(c));
      }
      up();
    };
    DN.$$("figure.diagram").forEach((f) => {
      const g = f.querySelector(":scope > svg");
      if (!g) return;
      const box = document.createElement("div");
      box.className = "pan";
      g.before(box);
      box.append(g);
      f.classList.add("panned");
      follow(box);
    });
    DN.$$(".scroll-x").forEach((b) => { b.classList.add("pan"); follow(b); });
  }

  document.addEventListener("DOMContentLoaded", () => {
    buildShell();
    initQuiz();
    initLedger();
    initPan();
  });
  // 상단 바·목차·캔버스가 붙으며 레이아웃이 바뀌므로, 다 그려진 뒤 해시 위치로 다시 이동한다.
  // 처음 온 방문자는 글꼴이 load 뒤에 도착해 위쪽 글 높이가 또 바뀐다. 글꼴이 준비되면 한 번 더 맞춘다.
  window.addEventListener("load", () => {
    if (location.hash.length < 2) return;
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!target) return;
    const go = () => target.scrollIntoView({ block: "start", behavior: "instant" });
    go();
    if (document.fonts) document.fonts.ready.then(() => requestAnimationFrame(go));
  });
})();
