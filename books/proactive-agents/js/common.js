/* ==========================================================================
   NudgeBook 공통 스크립트
   - 사이트 뼈대(상단 바, 목차, 이전/다음 장, 검색), 퀴즈 채점, 캔버스·수학 도우미
   - 시퀀스 재생기(NB.sequence), 분류 게임(NB.sortGame), 값 풍선(NB.tip), 점검표(NB.checks), 베타 난수(NB.beta)
   - 전역 네임스페이스: window.NB (head에서 로드하므로 본문 스크립트에서 바로 쓸 수 있다)
   ========================================================================== */
(function () {
  "use strict";
  const NB = (window.NB = {});

  NB.CHAPTERS = [
    { slug: "initiative", num: "01", title: "먼저 움직인다는 것", desc: "부탁을 기다리는 에이전트와 먼저 나서는 에이전트의 하루를 나란히 재생한다. 주도성을 여섯 단계로 나누고, 단계마다 얼마나 맡길지 손잡이로 정한다.", tags: ["anim", "sim", "game"] },
    { slug: "sense", num: "02", title: "신호: 무엇을 듣고 있나", desc: "하루에 쏟아지는 사건에서 볼 만한 것만 남긴다. 겹친 사건을 묶고, 작은 변화를 누적합으로 잡고, 드문 사건을 찾는 경보가 왜 자주 틀리는지 계산한다.", tags: ["sim", "viz"] },
    { slug: "infer", num: "03", title: "필요 읽기: 말하지 않은 부탁", desc: "단서 몇 개로 말하지 않은 부탁을 짐작한다. 베이즈 셈, 필요 맞히기 게임, 몇 걸음 앞까지 해 둘지 정하는 문턱, 확신의 보정을 다룬다.", tags: ["sim", "game"] },
    { slug: "decide", num: "04", title: "가만히, 묻기, 하기", desc: "나서거나 말거나에 묻기를 더하면 문턱이 둘로 는다. 1999년의 기대효용 셈을 직접 움직이고, 질문 하나의 값과 싼 문지기의 몫을 잰다.", tags: ["sim", "game"] },
    { slug: "timing", num: "05", title: "끼어들 순간", desc: "같은 말도 때가 다르면 값이 다르다. 작업의 마디를 찾고, 조금 기다렸다 말하고, 유명한 “23분 15초”가 어디서 왔는지 따라가 본다.", tags: ["game", "sim", "anim"] },
    { slug: "form", num: "06", title: "어떤 모습으로 나설까", desc: "흐린 표시부터 말없이 처리하기까지, 같은 제안을 다섯 가지 모습으로 내민다. 후보를 몇 개 보일지, 말릴 시간을 얼마나 줄지 정한다.", tags: ["sim", "game"] },
    { slug: "prepare", num: "07", title: "부탁받기 전에 해 두기", desc: "부탁이 오기 전에 미리 해 두면 빠르다. 틀리면 버린다. 미리 할 문턱, 투기적 실행, 쉬는 동안의 계산, 되돌릴 수 없는 일의 경계를 본다.", tags: ["sim", "anim", "game"] },
    { slug: "remember", num: "08", title: "나중에 할 일을 기억하기", desc: "“답장 오면 알려 줘”를 며칠 뒤에 지키는 법. 조건과 행동을 짝지은 규칙을 직접 돌리고, 열린 약속의 장부와 때를 놓친 할 일을 정리한다.", tags: ["sim", "game"] },
    { slug: "learn", num: "09", title: "반응에서 배우기", desc: "받아들임, 거절, 무응답에서 나설 때를 배운다. 톰슨 샘플링을 브라우저에서 돌리고, 침묵을 거절로 읽을 때 생기는 치우침을 본다.", tags: ["sim", "viz"] },
    { slug: "measure", num: "10", title: "주도성을 재는 법", desc: "맞게 나섬, 헛나섬, 놓침, 맞게 침묵함. 네 칸으로 채점하고, 이름만 같은 오경보율 셋을 가르고, 늘 말하는 에이전트가 왜 점수를 받는지 따진다.", tags: ["sim", "viz"] },
    { slug: "safety", num: "11", title: "시키지 않은 일의 위험", desc: "시키지 않은 일을 하는 에이전트에게만 있는 위험. 오염된 신호, 맥락을 벗어난 정보, 스스로를 깨우는 되먹임, 붙잡으려는 말 걸기를 막는다.", tags: ["anim", "game", "sim"] },
    { slug: "design", num: "12", title: "내 에이전트의 주도성 설계", desc: "여섯 제품의 설계를 견주고, 사고 기록에서 빠진 장치를 찾고, 규칙서를 써서 가상의 한 주를 함께 산다. 용어집과 종합 퀴즈.", tags: ["game", "sim"] },
  ];

  /* 용어집: [용어, 영어, 설명, 장slug]. 마지막 장의 용어집과 상단 검색이 함께 쓴다 */
  NB.GLOSSARY = [
    ["주도형 에이전트", "proactive agent", "부탁받지 않아도 언제, 무엇을 할지 스스로 정해 움직이는 에이전트.", "initiative"],
    ["반응형 에이전트", "reactive agent", "사람이 부탁하면 그때 움직이는 에이전트.", "initiative"],
    ["루미에르", "Lumiere", "1990년대 마이크로소프트의 연구. 사용자의 필요를 확률로 짐작해 나설 때를 정하려 했다.", "initiative"],
    ["사건", "event", "시스템에서 일어난 일 하나. 메일 도착, 빌드 실패, 일정 변경처럼 그대로 쏟아지는 것.", "sense"],
    ["신호", "signal", "사건 가운데 하린에게 뜻이 있을 만한 것. 사건을 거르고 묶어서 얻는다.", "sense"],
    ["디바운스", "debounce", "같은 일이 잇달아 울릴 때 잠잠해질 때까지 기다렸다 한 번만 다루는 방법.", "sense"],
    ["누적합", "CUSUM", "기준에서 벗어난 만큼을 차곡차곡 더해 작은 변화를 잡아내는 검사.", "sense"],
    ["기저율의 함정", "base rate fallacy", "드문 일을 찾는 경보는 꽤 정확해도 대부분 헛울린다는 것을 잊는 실수.", "sense"],
    ["베이즈 추론", "Bayesian inference", "단서를 볼 때마다 짐작의 확률을 고쳐 가는 셈.", "infer"],
    ["ProactiveBench", "proactive benchmark", "에이전트의 먼저 나선 제안을 사람이 받아들일지로 채점하는 시험. ICLR 2025.", "infer"],
    ["보정", "calibration", "“70%”라고 말한 것들이 정말 70%쯤 맞도록 확신을 맞추는 일.", "infer"],
    ["기대효용", "expected utility", "결과마다의 값에 확률을 곱해 더한 것. 가장 큰 행동을 고른다.", "decide"],
    ["정보의 가치", "value of information", "물어서 알게 되면 결정이 얼마나 나아지는지를 값으로 매긴 것.", "decide"],
    ["AUC", "area under the ROC curve", "필요한 순간의 점수가 그렇지 않은 순간보다 높을 확률. 0.5면 동전 던지기와 같다.", "decide"],
    ["마디", "breakpoint", "한 작업이 끝나고 다음 작업이 시작되는 틈. 끼어드는 값이 가장 싸다.", "timing"],
    ["상한 있는 미루기", "bounded deferral", "좋은 때를 기다리되 정한 시간이 지나면 말하는 방법.", "timing"],
    ["알림", "notify", "읽으면 끝나는 소식. 답이 필요 없다.", "form"],
    ["질문", "question", "답이 있어야 나아갈 수 있을 때 묻는 것.", "form"],
    ["검토", "review", "하려는 행동을 보여 주고 승인을 받는 것.", "form"],
    ["연속 계산", "continual computation", "쉬는 시간에 앞으로 물을 만한 것을 미리 풀어 두는 틀.", "prepare"],
    ["쉬는 시간 계산", "sleep-time compute", "대화가 없을 때 자료를 미리 정리해 두어 나중의 답을 빠르고 싸게 만드는 방법.", "prepare"],
    ["투기적 실행", "speculative execution", "다음 행동을 짐작해 먼저 해 보고, 틀리면 버리는 방법.", "prepare"],
    ["미래 기억", "prospective memory", "나중에 할 일을 알맞은 때에 떠올리는 능력.", "remember"],
    ["실행 의도", "implementation intention", "“이러면 저렇게 한다”는 꼴로 적은 계획.", "remember"],
    ["열린 고리", "open loop", "시작했지만 아직 끝나지 않은 일. 기다리는 답도 들어간다.", "remember"],
    ["확률 맞추기", "probability matching", "경보가 맞는 비율만큼만 반응하는 버릇.", "learn"],
    ["밴딧", "multi-armed bandit", "여러 선택 가운데 무엇이 나은지 해 보며 배우는 문제.", "learn"],
    ["톰슨 샘플링", "Thompson sampling", "믿음의 분포에서 하나씩 뽑아 가장 큰 쪽을 고르는 방법. 모르는 만큼 시험한다.", "learn"],
    ["후회", "regret", "처음부터 가장 좋은 것을 골랐다면 더 얻었을 몫.", "learn"],
    ["F1", "F1 score", "정밀도와 재현율을 하나로 묶은 점수. 맞게 침묵한 것은 세지 않는다.", "measure"],
    ["오경보율", "false alarm rate", "논문마다 뜻이 다르다. 나선 것 중 틀린 비율일 수도, 필요 없던 순간 중 나선 비율일 수도 있다.", "measure"],
    ["반사실", "counterfactual", "실제와 다르게 했다면 어떻게 되었을지. 지난 기록에는 답이 없다.", "measure"],
    ["간접 프롬프트 주입", "indirect prompt injection", "메일이나 문서에 에이전트를 향한 지시를 숨겨 두는 공격.", "safety"],
    ["맥락적 온전함", "contextual integrity", "정보가 처음 오간 자리의 규범에 맞게 흐르는지를 보는 틀.", "safety"],
    ["되먹임", "feedback loop", "내 행동이 다시 내 신호가 되어 끝없이 도는 고리.", "safety"],
    ["주도성 규칙서", "proactivity policy", "무엇을 듣고, 언제 묻고, 어디서 멈출지 적은 한 장. 이 책이 붙인 이름이다.", "design"],
    ["그림자 운영", "shadow mode", "말하지 않고 나섰다면 했을 말만 적어 보는 첫 단계.", "design"],
  ];
  NB.BRAND = "NudgeBook";

  /* ---------------------------------------------------------------- theme */
  const THEME_KEY = "nudgebook-theme";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.dataset.theme = saved;
  } catch (e) { /* storage blocked */ }
  const themeCbs = [];
  let colorCache = null;
  NB.onTheme = (cb) => themeCbs.push(cb);
  function themeChanged() { colorCache = null; themeCbs.forEach((cb) => { try { cb(); } catch (e) { console.error(e); } }); }
  NB.isDark = () => {
    const t = document.documentElement.dataset.theme;
    if (t) return t === "dark";
    return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  };
  NB.toggleTheme = () => {
    const next = NB.isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    themeChanged();
  };
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", themeChanged);
  /* 웹폰트가 늦게 도착하면 캔버스 글자를 새 글꼴로 다시 그린다 */
  if (document.fonts && document.fonts.addEventListener) { let t = 0; document.fonts.addEventListener("loadingdone", () => { clearTimeout(t); t = setTimeout(themeChanged, 60); }); }

  /** CSS 변수 색을 읽는다. NB.col("accent") 또는 NB.col("--accent") */
  NB.col = (name) => {
    if (!colorCache) colorCache = {};
    const key = name.startsWith("--") ? name : "--" + name;
    if (!(key in colorCache)) colorCache[key] = getComputedStyle(document.documentElement).getPropertyValue(key).trim() || "#888888";
    return colorCache[key];
  };
  /** 색에 투명도를 준다 (#rrggbb만) */
  NB.alpha = (hex, a) => {
    const h = String(hex).replace("#", "");
    if (h.length !== 6) return hex;
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  };
  /* 색 언어: 역할 이름 → CSS 변수. 첫 화면의 .colorlang, css 첫머리 주석과 같은 짝이다 */
  NB.ROLE = { agent: "accent", offer: "accent", me: "accent-2", human: "accent-2", signal: "ctx", event: "ctx", infer: "tool", prob: "tool", mem: "state", todo: "state", ok: "env", pass: "env", risk: "guard", deny: "guard", quiet: "user", wait: "user" };
  NB.rc = (role) => NB.col(NB.ROLE[role] || role);

  /* ---------------------------------------------------------------- math */
  NB.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  NB.lerp = (a, b, t) => a + (b - a) * t;
  NB.rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  NB.fmt = (v, d = 0) => {
    if (!isFinite(v)) return "—";
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  NB.si = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M";
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K";
    return String(Math.round(v));
  };
  NB.pct = (v, d = 0) => (isFinite(v) ? (v * 100).toFixed(d) + "%" : "—");
  NB.ease = (x) => { x = NB.clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
  NB.normal = (r) => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  NB.sigmoid = (x) => 1 / (1 + Math.exp(-x));
  /** 표준정규 누적분포 (Abramowitz–Stegun 근사) */
  NB.ncdf = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  NB.npdf = (x, m = 0, sd = 1) => Math.exp(-((x - m) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
  /** 평균 m인 푸아송 난수 */
  NB.poisson = (r, m) => { const L = Math.exp(-m); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
  /** 다음 도착까지의 시간 (비율 lam인 지수분포) */
  NB.expo = (r, lam) => -Math.log(1 - r()) / lam;
  NB.mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
  NB.quant = (a, q) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : NaN; };
  /** 하루 중 시각(시간 단위 실수)을 07:30 꼴로 */
  NB.hm = (h) => { const m = Math.round(h * 60), x = ((m % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0"); };
  NB.won = (v) => Math.round(v).toLocaleString("ko-KR") + "원";
  NB.usd = (v) => (v >= 100 ? "$" + v.toFixed(0) : v >= 1 ? "$" + v.toFixed(2) : "$" + v.toFixed(v >= 0.1 ? 2 : 3));
  NB.ms = (s) => (s >= 10 ? s.toFixed(1) + " s" : s >= 1 ? s.toFixed(2) + " s" : (s * 1000).toFixed(s * 1000 >= 100 ? 0 : 1) + " ms");
  /** JSON 문자열을 색칠한 HTML로. marks: 강조할 키 이름 배열 */
  NB.hl = (src, marks = []) => {
    const re = /"(?:[^"\\]|\\.)*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    let out = "", last = 0, m;
    while ((m = re.exec(src))) {
      out += NB.esc(src.slice(last, m.index));
      const t = m[0];
      let cls;
      if (t[0] === '"') { if (m[1]) { const k = JSON.parse(t.slice(0, t.length - m[1].length)); out += `<span class="k${marks.includes(k) ? " chg" : ""}">${NB.esc(t.slice(0, t.length - m[1].length))}</span>${m[1]}`; last = re.lastIndex; continue; } cls = "s"; }
      else if (t === "true" || t === "null") cls = "t"; else if (t === "false") cls = "f"; else cls = "n";
      out += `<span class="${cls}">${NB.esc(t)}</span>`;
      last = re.lastIndex;
    }
    return out + NB.esc(src.slice(last));
  };
  /** JSON을 짧게 접어 쓴다. 한 줄(W글자)에 들어가는 안쪽 배열과 객체는 펼치지 않는다 */
  NB.pack = (v, W = 44) => {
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
  NB.json = (o, marks) => NB.hl(NB.pack(o), marks);
  /** 글 상자의 키를 내용에 맞춘다. 값을 코드로 바꾼 뒤에도 부른다(아래가 조용히 숨지 않게) */
  NB.grow = (ta) => {
    const fit = () => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 4 + "px"; };
    if (!ta.dataset.grow) { ta.dataset.grow = "1"; ta.style.overflowY = "hidden"; ta.style.resize = "none"; ta.addEventListener("input", fit); let w = 0; new ResizeObserver(() => { if (ta.clientWidth !== w) { w = ta.clientWidth; fit(); } }).observe(ta); if (document.fonts) document.fonts.ready.then(fit); }
    fit();
  };
  /** 장난감 토크나이저: 공백을 앞에 붙인 단어 조각, 한글은 두 글자씩, 구두점은 하나씩 */
  NB.toyTok = (s) => {
    const out = [];
    const re = /(\s?[A-Za-z]{1,6})|(\s?[가-힣]{1,2})|(\s?\d{1,3})|(\s+)|([^\sA-Za-z가-힣\d])/g;
    let m; while ((m = re.exec(s))) out.push(m[0]);
    return out;
  };

  /* ---------------------------------------------------------------- DOM */
  NB.$ = (s, r = document) => r.querySelector(s);
  NB.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  NB.el = (id) => document.getElementById(id);
  NB.val = (id) => +document.getElementById(id).value;
  NB.set = (id, txt, cls) => {
    const e = document.getElementById(id);
    if (!e) return;
    e.textContent = txt;
    if (cls !== undefined) { e.classList.remove("good", "bad", "warn"); if (cls) e.classList.add(cls); }
  };
  NB.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  /** range 입력들을 render에 연결하고, id+"-out" output에 값을 표시한다. */
  NB.wire = (ids, fn, fmts = {}) => {
    const up = () => {
      ids.forEach((id) => {
        const o = document.getElementById(id + "-out");
        if (o) o.textContent = fmts[id] ? fmts[id](NB.val(id)) : document.getElementById(id).value;
      });
      fn();
    };
    ids.forEach((id) => document.getElementById(id).addEventListener("input", up));
    up();
    return up;
  };
  /** .seg 버튼 묶음. data-v 값을 콜백에 넘긴다. */
  NB.seg = (id, cb) => {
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
  NB.canvas = (canvas, opts = {}) => {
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
    NB.onTheme(st.redraw);
    /** 클릭 좌표(CSS px) */
    st.on = (type, fn) => canvas.addEventListener(type, (e) => { const r = canvas.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top, e); });
    return st;
  };
  /** 캔버스 위 값 풍선. probe(x, y)가 {x, y, html}을 주면 보이고 null이면 숨는다. st.hover에 결과를 남긴다 */
  NB.tip = (st, probe) => {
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
      t.style.left = NB.clamp(h.x + 12 + tw > st.w ? h.x - tw - 12 : h.x + 12, 2, Math.max(2, st.w - tw - 2)) + "px";
      t.style.top = NB.clamp(h.y - th - 10, 2, Math.max(2, st.h - th - 2)) + "px";
    };
    st.canvas.addEventListener("pointermove", move);
    st.canvas.addEventListener("pointerdown", move);
    st.canvas.addEventListener("pointerleave", hide);
  };
  /** 보이는 동안만 도는 애니메이션 루프 */
  NB.loop = (el, fn) => {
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
  NB.reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** 축과 격자. 반환값 {X,Y,box} */
  NB.axes = (ctx, o) => {
    const b = o.box; // {l,t,r,b} 픽셀 경계
    const [x0, x1] = o.x, [y0, y1] = o.y;
    const lx = o.logx, ly = o.logy;
    const tx = (v) => (lx ? Math.log10(v) : v), ty = (v) => (ly ? Math.log10(v) : v);
    const X = (v) => b.l + ((tx(v) - tx(x0)) / (tx(x1) - tx(x0))) * (b.r - b.l);
    const Y = (v) => b.b - ((ty(v) - ty(y0)) / (ty(y1) - ty(y0))) * (b.b - b.t);
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = "11px " + NB.monoFont();
    ctx.fillStyle = NB.col("text-faint");
    (o.xt || []).forEach((v) => {
      const px = X(v);
      ctx.strokeStyle = NB.col("grid");
      ctx.beginPath(); ctx.moveTo(px, b.t); ctx.lineTo(px, b.b); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(o.xf ? o.xf(v) : v, px, b.b + 5);
    });
    let maxW = 0;
    (o.yt || []).forEach((v) => {
      const py = Y(v);
      maxW = Math.max(maxW, ctx.measureText(String(o.yf ? o.yf(v) : v)).width);
      ctx.strokeStyle = NB.col("grid");
      ctx.beginPath(); ctx.moveTo(b.l, py); ctx.lineTo(b.r, py); ctx.stroke();
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(o.yf ? o.yf(v) : v, b.l - 6, py);
    });
    ctx.strokeStyle = NB.col("axis");
    ctx.beginPath(); ctx.moveTo(b.l, b.t); ctx.lineTo(b.l, b.b); ctx.lineTo(b.r, b.b); ctx.stroke();
    ctx.fillStyle = NB.col("text-dim");
    ctx.font = "12px " + NB.bodyFont();
    if (o.xl) { ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(o.xl, (b.l + b.r) / 2, b.b + 22); }
    if (o.yl) { ctx.save(); ctx.translate(Math.max(8, Math.min(b.l - (o.ylOff || 40), b.l - 15 - maxW)), (b.t + b.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(o.yl, 0, 0); ctx.restore(); }
    ctx.restore();
    return { X, Y, box: b };
  };
  let fontCache = null;
  NB.bodyFont = () => (fontCache || (fontCache = [getComputedStyle(document.body).getPropertyValue("--font"), getComputedStyle(document.body).getPropertyValue("--mono")]))[0];
  NB.monoFont = () => (NB.bodyFont(), fontCache[1]);
  NB.line = (ctx, pts, color, width = 2, dash) => {
    if (!pts.length) return;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round";
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.restore();
  };
  NB.text = (ctx, s, x, y, o = {}) => {
    ctx.save();
    ctx.fillStyle = o.color || NB.col("text");
    ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? NB.monoFont() : NB.bodyFont()}`;
    ctx.textAlign = o.align || "left";
    ctx.textBaseline = o.base || "middle";
    if (o.halo) { ctx.strokeStyle = NB.col("canvas-bg"); ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.strokeText(s, x, y); } /* 선 위에 놓인 글자에 바탕색 테두리 */
    ctx.fillText(s, x, y);
    ctx.restore();
  };
  /** 글자 폭 (NB.text와 같은 글꼴 기준) */
  NB.textW = (ctx, s, o = {}) => { ctx.save(); ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? NB.monoFont() : NB.bodyFont()}`; const w = ctx.measureText(s).width; ctx.restore(); return w; };
  /** 폭 maxW에 맞춰 낱말 단위로 줄을 바꿔 쓴다. 쓴 줄 수를 돌려준다 */
  NB.wrap = (ctx, s, x, y, maxW, o = {}) => {
    const lh = o.lh || (o.size || 12) * 1.45, words = String(s).split(" "), lines = [];
    let cur = "";
    words.forEach((w) => { const t = cur ? cur + " " + w : w; if (cur && NB.textW(ctx, t, o) > maxW) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    const out = o.max ? lines.slice(0, o.max) : lines;
    const y0 = o.middle ? y - ((out.length - 1) * lh) / 2 : y;
    out.forEach((l, i) => NB.text(ctx, l, x, y0 + i * lh, o));
    return out.length;
  };
  NB.rrect = (ctx, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  /** 에이전트 노드: 원 + 라벨. role은 NB.ROLE 키 또는 CSS 변수 이름 */
  NB.node = (ctx, x, y, r, role, label, o = {}) => {
    const col = NB.rc(role);
    ctx.save();
    if (o.glow) { ctx.fillStyle = NB.alpha(col, 0.18 * o.glow); ctx.beginPath(); ctx.arc(x, y, r + 9 * o.glow, 0, 7); ctx.fill(); }
    ctx.globalAlpha = o.dim ? 0.3 : 1;
    ctx.fillStyle = NB.col("bg-elev"); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = NB.alpha(col, o.fill != null ? o.fill : 0.16); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = o.lw || 2; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke();
    ctx.restore();
    if (label != null) NB.text(ctx, label, x, y + (o.below ? r + 11 : 0), { size: o.size || 11.5, weight: 700, align: "center", color: o.dim ? NB.col("text-faint") : (o.below ? NB.col("text-dim") : NB.col("text")) });
  };
  /** 두 점 사이 화살표 (반지름만큼 줄여서) */
  NB.arrow = (ctx, x1, y1, x2, y2, color, o = {}) => {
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
  NB.hbar = (ctx, x, y, w, h, v, color, o = {}) => {
    ctx.fillStyle = NB.col("surface-2"); NB.rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = color; NB.rrect(ctx, x, y, Math.max(h, w * NB.clamp(v, 0, 1)), h, h / 2); if (v > 0) ctx.fill();
    if (o.label) NB.text(ctx, o.label, x + w + 6, y + h / 2, { size: 11, mono: true, color: NB.col("text-dim") });
  };
  /** 레이더 차트: axes=[{label, v, target}] */
  NB.radar = (ctx, cx, cy, R, axes, o = {}) => {
    const n = axes.length, ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
    ctx.save();
    for (let k = 1; k <= 4; k++) {
      ctx.strokeStyle = NB.col("grid"); ctx.beginPath();
      for (let i = 0; i <= n; i++) { const a = ang(i % n), r = (R * k) / 4; i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.stroke();
    }
    axes.forEach((ax, i) => {
      const a = ang(i);
      ctx.strokeStyle = NB.col("grid"); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
      NB.text(ctx, ax.label, cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 14), { size: 12, weight: 700, align: Math.abs(Math.cos(a)) < 0.2 ? "center" : Math.cos(a) > 0 ? "left" : "right", color: NB.col("text-dim") });
    });
    const poly = (key, color, fill, dash) => {
      ctx.beginPath();
      axes.forEach((ax, i) => { const a = ang(i), r = R * NB.clamp(ax[key], 0, 1); i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };
    if (axes[0].target != null) poly("target", NB.col("text-faint"), null, [5, 4]);
    poly("v", o.color || NB.col("accent"), NB.alpha(o.color || NB.col("accent"), 0.16));
    ctx.restore();
  };

  /** 분류 게임: 카드 [문장, 정답, 해설]를 하나씩 보여 주고 .bins 버튼으로 답한다.
      o = {root, prefix, cards, names}. #prefix-card, -fb, -bar, -o1, -o2 요소가 필요하다. */
  NB.sortGame = (o) => {
    const P = (s) => document.getElementById(o.prefix + "-" + s);
    const N = o.cards.length;
    let i = 0, score = 0, locked = false;
    function show() {
      if (i >= N) { P("card").innerHTML = `<small>완료</small><b>${score} / ${N}</b> 맞혔습니다. 다시 하려면 아무 버튼이나 누르세요.`; return; }
      P("card").innerHTML = `<small>상황 ${i + 1} / ${N}</small>${NB.esc(o.cards[i][0])}`;
    }
    NB.$$(`#${o.root} .bins button`).forEach((b) => b.addEventListener("click", () => {
      if (i >= N) { i = 0; score = 0; NB.set(o.prefix + "-o2", "0"); NB.set(o.prefix + "-o1", `0 / ${N}`); P("fb").textContent = "다시 시작합니다."; P("fb").style.removeProperty("--k"); P("bar").style.width = "0"; show(); return; }
      if (locked) return;
      const [, ans, why] = o.cards[i];
      const ok = b.dataset.v === ans;
      if (ok) score++;
      const fb = P("fb");
      fb.style.setProperty("--k", ok ? "var(--env)" : "var(--guard)");
      fb.innerHTML = `<b>${ok ? "맞았습니다" : "정답: " + o.names[ans]}</b> ${NB.esc(why)}`;
      locked = true; i++;
      NB.set(o.prefix + "-o1", `${i} / ${N}`); NB.set(o.prefix + "-o2", String(score), score === i ? "good" : "");
      P("bar").style.width = (i / N) * 100 + "%";
      setTimeout(() => { locked = false; show(); }, 1200);
    }));
    NB.set(o.prefix + "-o1", `0 / ${N}`);
    show();
  };
  /** 재생 버튼: 누르면 step(dt)을 프레임마다 부르고, step이 false를 돌려주면 멈춘다. */
  NB.player = (btn, el, step, labels = ["▶ 재생", "❚❚ 멈춤"]) => {
    if (typeof btn === "string") btn = document.getElementById(btn);
    const lp = NB.loop(el, (dt) => { if (step(dt) === false) { lp.stop(); btn.textContent = labels[0]; } });
    btn.addEventListener("click", () => { if (lp.running) { lp.stop(); btn.textContent = labels[0]; } else { lp.start(); btn.textContent = labels[1]; } });
    return lp;
  };

  /** 시퀀스 재생기: 참여자 세로줄 사이로 화살표가 한 단계씩 나타난다.
      o = {p: id 접두사, sim: 실험 id, lanes: [[이름, 역할, 좁을 때 이름]], steps, onShow(step, i, steps)}
      steps = [{a, b, lab, k, cap, d}]  a,b=세로줄 번호(같으면 그 자리에서 하는 일), k=역할, d=문자열 또는 JSON 객체
      필요한 요소: #p-cv #p-steps #p-cap #p-data #p-prev #p-play #p-next */
  NB.sequence = (o) => {
    const $ = (s) => NB.el(o.p + "-" + s), TOP = 44, RH = o.rowH || 25;
    let S = o.steps, cur = 0, prog = 1, hold = 0;
    const cv = NB.canvas(o.p + "-cv", { height: () => TOP + 22 + S.length * RH, draw });
    function draw(c, w, h) {
      const n = o.lanes.length, X = (i) => 20 + (i + 0.5) * ((w - 30) / n);
      o.lanes.forEach(([nm, k, short], i) => {
        const hw = Math.min(86, (w - 30) / n - 4), col = NB.rc(k);
        c.fillStyle = NB.alpha(col, 0.15); NB.rrect(c, X(i) - hw / 2, 6, hw, 26, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 1; c.stroke();
        NB.text(c, hw < 70 && short ? short : nm, X(i), 19, { size: hw < 56 ? 9.5 : 11, weight: 700, align: "center" });
        c.save(); c.strokeStyle = NB.alpha(col, 0.4); c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(i), 34); c.lineTo(X(i), h - 6); c.stroke(); c.restore();
      });
      S.forEach((s, i) => {
        if (i > cur) return;
        const y = TOP + i * RH + 10, on = i === cur, x1 = X(s.a), x2 = X(s.b), col = NB.rc(s.k), f = { size: on ? 11 : 10, weight: on ? 800 : 500 };
        const tw = NB.textW(c, s.lab, f), tc = on ? NB.col("text") : NB.col("text-dim");
        NB.text(c, String(i + 1), 8, y, { size: 9.5, mono: true, color: NB.col("text-faint") });
        if (s.a === s.b) {
          c.fillStyle = NB.alpha(col, on ? 1 : 0.5); c.beginPath(); c.arc(x1, y, on ? 5.5 : 4, 0, 7); c.fill();
          const right = x1 + 11 + tw < w - 4;
          NB.text(c, s.lab, right ? x1 + 11 : x1 - 11, y, { ...f, align: right ? "left" : "right", color: tc });
          return;
        }
        const xe = NB.lerp(x1, x2, on ? NB.ease(prog) : 1);
        NB.arrow(c, x1, y + 3, xe, y + 3, NB.alpha(col, on ? 1 : 0.5), { w: on ? 2.4 : 1.4, hs: on ? 8 : 6, dash: s.dash ? [4, 3] : null });
        NB.text(c, s.lab, NB.clamp((x1 + x2) / 2, 18 + tw / 2, w - 4 - tw / 2), y - 6, { ...f, align: "center", color: tc });
      });
    }
    const bar = $("steps");
    function build() {
      bar.innerHTML = S.map((s, i) => `<button data-i="${i}" aria-label="${i + 1}단계">${i + 1}</button>`).join("");
      NB.$$("button", bar).forEach((b) => b.addEventListener("click", () => { cur = +b.dataset.i; prog = 1; show(); }));
    }
    function show() {
      const s = S[cur], kc = `var(--${NB.ROLE[s.k] || s.k})`;
      NB.$$("button", bar).forEach((b, i) => { b.classList.toggle("on", i === cur); b.classList.toggle("done", i < cur); b.style.setProperty("--k", `var(--${NB.ROLE[S[i].k] || S[i].k})`); });
      const cap = $("cap"); cap.style.setProperty("--k", kc);
      const who = s.a === s.b ? o.lanes[s.a][0] : `${o.lanes[s.a][0]} → ${o.lanes[s.b][0]}`;
      cap.innerHTML = `<b>${cur + 1}. ${NB.esc(who)}</b> ${NB.esc(s.cap)}`;
      const box = $("data");
      if (typeof s.d === "string") { box.className = "raw"; box.textContent = s.d; }
      else { box.className = "jsonbox sm"; box.innerHTML = NB.json(s.d, s.marks || []); }
      cv.redraw();
      if (o.onShow) o.onShow(s, cur, S);
    }
    $("prev").addEventListener("click", () => { cur = Math.max(0, cur - 1); prog = 1; show(); });
    $("next").addEventListener("click", () => { cur = (cur + 1) % S.length; prog = 1; show(); });
    NB.player(o.p + "-play", NB.el(o.sim), (dt) => {
      if (prog < 1) { prog = Math.min(1, prog + dt * 2.5); cv.redraw(); return; }
      hold += dt;
      if (hold > (o.hold || 2.4)) { hold = 0; if (cur >= S.length - 1) { cur = 0; prog = 1; show(); return false; } cur++; prog = 0; show(); }
    });
    build(); show();
    return { load(steps) { S = steps; cur = Math.min(cur, S.length - 1); prog = 1; build(); cv.resize(); show(); }, get cur() { return cur; }, go(i) { cur = i; prog = 1; show(); } };
  };

  /** 점검표 HTML. rows = [["ok"|"no"|"na"|"warn", 굵은 말, 설명]] */
  NB.checks = (rows) => `<ul class="ckl">${rows.map(([c, b, t]) => `<li class="${c === "ok" ? "" : c}"><span><b>${NB.esc(b)}</b>${t ? " " + NB.esc(t) : ""}</span></li>`).join("")}</ul>`;
  /** 베타 난수 (감마 둘의 비). 톰슨 샘플링에 쓴다 */
  NB.gamma = (r, k) => { if (k < 1) return NB.gamma(r, k + 1) * Math.pow(r() || 1e-12, 1 / k); const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { const x = NB.normal(r), v = Math.pow(1 + c * x, 3); if (v > 0 && Math.log(r() || 1e-12) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v; } };
  NB.beta = (r, a, b) => { const x = NB.gamma(r, a), y = NB.gamma(r, b); return x / (x + y); };

  /* ---------------------------------------------------------------- shell */
  function root() { return document.body.dataset.root || ""; }
  function buildShell() {
    const r = root();
    const home = r || "./";
    const cur = document.body.dataset.chapter;
    const ch = NB.CHAPTERS.find((c) => c.slug === cur);
    const chapterHref = (c) => `${r}chapters/${c.slug}.html`;

    const top = document.createElement("header");
    top.className = "ca-top";
    top.innerHTML = `<div class="in">
      <button class="ca-iconbtn" id="ca-menu" aria-label="전체 목차 열기" aria-expanded="false">☰</button>
      <a class="ca-brand" href="${home}"><img src="${r}favicon.svg" alt="">${NB.BRAND}</a>
      ${ch ? `<span class="ca-crumb"><b>${ch.num}</b>${ch.title}</span>` : `<span class="ca-crumb">먼저 움직이는 에이전트</span>`}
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
      ${NB.CHAPTERS.map((c) => `<a href="${chapterHref(c)}" class="${c.slug === cur ? "cur" : ""}"><span>${c.num}</span>${c.title}</a>`).join("")}
      <h4 style="margin-top:20px">SHELF</h4><a href="${r}../"><span>↩</span>열린 실험서가로 돌아가기</a></nav>`;
    document.body.appendChild(drawer);
    const menu = NB.el("ca-menu");
    const setOpen = (v) => { drawer.classList.toggle("open", v); menu.setAttribute("aria-expanded", v); };
    menu.addEventListener("click", () => setOpen(true));
    drawer.querySelector(".scrim").addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    NB.el("ca-theme").addEventListener("click", NB.toggleTheme);

    const main = document.querySelector("main");
    if (main && !main.id) main.id = "content";
    initSearch(r);
    // 실험 제목 옆에 바로가기 링크
    NB.$$(".sim[id]").forEach((s) => {
      const h = s.querySelector(".sim-head");
      if (h && !h.querySelector(".sim-link")) h.insertAdjacentHTML("beforeend", `<a class="sim-link" href="#${s.id}" title="이 실험으로 가는 링크" aria-label="이 실험으로 가는 링크">#</a>`);
    });

    // 장 페이지: 오른쪽 목차와 이전/다음 장
    const layout = document.querySelector(".ca-layout");
    if (layout && main) {
      const secs = NB.$$("main.chapter > section[id]");
      const toc = document.createElement("aside");
      toc.className = "ca-toc";
      toc.innerHTML = "<h4>ON THIS PAGE</h4>" + secs.map((s) => {
        const h = s.querySelector("h2");
        return h ? `<a href="#${s.id}">${h.textContent.replace(/^\d+\.\d+\s*/, "")}</a>` : "";
      }).join("");
      layout.appendChild(toc);
      const links = NB.$$("a", toc);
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
        const i = NB.CHAPTERS.indexOf(ch);
        const prev = NB.CHAPTERS[i - 1], next = NB.CHAPTERS[i + 1];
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
    foot.innerHTML = `<b>${NB.BRAND}</b> · 그림과 실험으로 배우는 먼저 움직이는 에이전트 · <a href="${r}../">열린 실험서가</a> · <a href="https://github.com/jsg1504/books">GitHub ↗</a><br>실험의 수치는 개념을 보이기 위한 단순화된 모형이며, 인용한 수치 외에는 특정 제품의 측정값이 아닙니다.<br>자료는 2026년 12월에 공개된 것을 기준으로 합니다.`;
    document.body.appendChild(foot);
  }

  /* ---------------------------------------------------------------- search */
  function initSearch(r) {
    const q = NB.el("hb-q"), box = NB.el("hb-res");
    if (!q) return;
    const items = () => {
      const ch = NB.CHAPTERS.map((c) => ({ k: "CH." + c.num, t: c.title, d: c.desc, href: `${r}chapters/${c.slug}.html` }));
      const gl = NB.GLOSSARY.map((g) => ({ k: "용어", t: g[0] + (g[1] ? " · " + g[1] : ""), d: g[2], href: `${r}chapters/${g[3]}.html` }));
      return ch.concat(gl);
    };
    const render = () => {
      const v = q.value.trim().toLowerCase();
      if (!v) { box.hidden = true; return; }
      const hit = items().filter((it) => (it.t + " " + it.d).toLowerCase().includes(v)).slice(0, 8);
      box.innerHTML = hit.length ? hit.map((it) => `<a href="${it.href}"><span>${it.k}</span><b>${NB.esc(it.t)}</b><small>${NB.esc(it.d)}</small></a>`).join("") : `<div class="none">“${NB.esc(q.value)}”에 맞는 항목이 없습니다</div>`;
      box.hidden = false;
    };
    q.addEventListener("input", render);
    q.addEventListener("focus", render);
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = box.querySelector("a"); if (a) location.href = a.href; } if (e.key === "Escape") { q.value = ""; render(); q.blur(); } });
    document.addEventListener("click", (e) => { if (!e.target.closest(".hb-search")) box.hidden = true; });
  }

  function initQuiz() {
    NB.$$(".quiz").forEach((quiz) => {
      const qs = NB.$$(".quiz-q", quiz);
      let score = 0, answered = 0;
      const sc = document.createElement("div");
      sc.className = "quiz-score";
      sc.textContent = `0 / ${qs.length}`;
      quiz.appendChild(sc);
      qs.forEach((q) => {
        NB.$$(".opt", q).forEach((b) => b.addEventListener("click", () => {
          if (q.classList.contains("done")) return;
          q.classList.add("done");
          const ok = b.hasAttribute("data-correct");
          NB.$$(".opt", q).forEach((o) => { if (o.hasAttribute("data-correct")) o.classList.add("right"); });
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
    NB.$$("figure.diagram").forEach((f) => {
      const g = f.querySelector(":scope > svg");
      if (!g) return;
      const box = document.createElement("div");
      box.className = "pan";
      g.before(box);
      box.append(g);
      f.classList.add("panned");
      follow(box);
    });
    NB.$$(".scroll-x").forEach((b) => { b.classList.add("pan"); follow(b); });
  }

  document.addEventListener("DOMContentLoaded", () => {
    buildShell();
    initQuiz();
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
