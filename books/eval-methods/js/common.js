/* EvalBook 공통 스크립트: 테마, 상단 바, 목차, 퀴즈, 캔버스/차트/통계 도우미.
   <head>에서 동기 로드한다. 장 본문의 인라인 스크립트가 EV.* 도우미를 바로 쓸 수 있도록
   도우미는 즉시 정의하고, 화면 골격은 DOMContentLoaded에서 붙인다. */
(function () {
  "use strict";
  const EV = (window.EV = {});

  EV.CHAPTERS = [
    { slug: "why", num: "01", title: "점수 하나에 담긴 실험", desc: "리더보드의 숫자 하나는 과제·환경·하네스·채점기·지표·통계가 겹친 결과다. 평가 루프의 부품을 하나씩 분해한다.", tags: ["sim", "anim", "game"] },
    { slug: "tasks", num: "02", title: "과제 설계: 무엇을 물을 것인가", desc: "지시·초기 상태·성공 조건, 난이도 분포와 변별력, 애매한 과제를 걸러 내는 사람 검증.", tags: ["sim", "viz", "game"] },
    { slug: "envs", num: "03", title: "환경과 하네스: 어디서 풀게 하는가", desc: "샌드박스, 도구, 상태 초기화, 시뮬레이션 사용자, 단계 한도. 같은 모델도 하네스가 바뀌면 다른 실험이 된다.", tags: ["viz", "sim"] },
    { slug: "graders", num: "04", title: "채점기: 무엇을 성공으로 볼 것인가", desc: "정답 일치, 단위 테스트, 상태 검사, 루브릭. 약한 테스트가 만드는 거짓 통과와 깐깐한 채점의 거짓 실패.", tags: ["sim", "game"] },
    { slug: "metrics", num: "05", title: "지표: pass@k, pass^k, 부분점수", desc: "한 번 성공, k번 중 한 번 성공, k번 모두 성공. 불편 추정량과 부분점수가 순위를 바꾸는 방식.", tags: ["sim", "viz"] },
    { slug: "stats", num: "06", title: "통계: 오차 막대와 과제 수", desc: "표준오차와 신뢰구간, 쌍대 비교, 검정력. 5%p 차이를 확인하려면 과제가 몇 개 필요한가.", tags: ["sim", "anim"] },
    { slug: "noise", num: "07", title: "비결정성과 재현성", desc: "같은 평가를 다시 돌리면 점수가 바뀐다. 반복 실행, 인프라 오류, 순위 뒤집힘, 재현 체크리스트.", tags: ["sim", "anim", "game"] },
    { slug: "contamination", num: "08", title: "오염과 포화: 벤치마크의 수명", desc: "학습 데이터로 샌 문제, 시점 분할과 변형 검사, 천장에 닿은 벤치마크가 더는 변별하지 못하는 이유.", tags: ["sim", "viz"] },
    { slug: "judges", num: "09", title: "LLM 심판, 사람, 아레나", desc: "위치·길이·자기 선호 편향, 사람과의 일치도(카파), 쌍대 비교와 브래들리-테리 점수.", tags: ["sim", "anim"] },
    { slug: "cost", num: "10", title: "비용과 시간: 파레토와 시간 지평", desc: "정확도만 보면 비싼 에이전트가 이긴다. 비용-정확도 파레토, 예산 곡선, 50% 시간 지평.", tags: ["sim", "viz"] },
    { slug: "hacking", num: "11", title: "보상 해킹과 안전 평가", desc: "테스트를 고치고 정답을 훔쳐보는 에이전트. 채점기 강화, 궤적 감사, 정책 준수와 과제 성공의 분리.", tags: ["sim", "game"] },
    { slug: "ops", num: "12", title: "평가 파이프라인과 용어집", desc: "회귀 평가 게이트, 평가 설계 플레이그라운드, 리더보드 읽기 게임, 용어집과 종합 퀴즈.", tags: ["game", "sim", "viz"] },
  ];
  /* 용어집: [용어, 영어, 설명, 장] — 상단 검색과 12장 용어집이 함께 쓴다 */
  EV.GLOSSARY = [
    ["벤치마크", "benchmark", "같은 과제 묶음, 같은 실행 조건, 같은 채점 규칙으로 여러 시스템을 비교하기 위한 표준 시험.", "why"],
    ["평가 하네스", "eval harness", "과제를 불러오고, 환경을 띄우고, 에이전트를 돌리고, 채점기를 실행해 결과를 모으는 실행 장치.", "why"],
    ["궤적", "trajectory", "에이전트가 과제를 푸는 동안 남긴 생각, 도구 호출, 관찰의 전체 기록. 채점과 감사의 원자료.", "why"],
    ["에피소드", "episode", "과제 하나를 초기 상태에서 시작해 종료 조건까지 한 번 실행한 단위.", "why"],
    ["과제 명세", "task specification", "에이전트에게 주는 지시, 환경의 초기 상태, 성공을 판정하는 조건의 세 부분.", "tasks"],
    ["변별력", "discrimination", "과제가 실력이 다른 두 시스템을 얼마나 잘 갈라 놓는가. 모두가 풀거나 아무도 못 푸는 과제는 변별력이 0이다.", "tasks"],
    ["문항 반응 이론", "item response theory", "능력 θ와 문항 난이도 b로 정답 확률을 모형화하는 시험 이론. P = 1/(1+e^{−a(θ−b)}).", "tasks"],
    ["사람 검증 부분집합", "human-validated subset", "사람이 과제마다 지시의 명확성과 테스트의 타당성을 확인해 걸러 낸 부분집합. SWE-bench Verified가 대표적이다.", "tasks"],
    ["샌드박스", "sandbox", "에이전트의 행동이 바깥에 영향을 주지 못하게 격리한 실행 환경. 보통 컨테이너나 가상 머신.", "envs"],
    ["상태 초기화", "state reset", "에피소드마다 환경을 같은 초기 상태로 되돌리는 것. 빠지면 앞 과제의 흔적이 뒤 과제의 결과를 바꾼다.", "envs"],
    ["시뮬레이션 사용자", "simulated user", "대화형 과제에서 사람 대신 언어 모델이 사용자 역할을 맡아 요청과 답을 주고받는 장치.", "envs"],
    ["단계 한도", "step limit", "에피소드 하나에서 에이전트가 쓸 수 있는 최대 행동 수. 점수에 직접 영향을 주는 실험 조건이다.", "envs"],
    ["채점기", "grader", "에피소드의 결과를 보고 성공·실패나 점수를 매기는 프로그램, 모델, 또는 사람.", "graders"],
    ["상태 기반 채점", "state-based grading", "에이전트의 말이 아니라 실행 후 환경의 실제 상태(파일, DB, 웹 페이지)를 검사하는 채점.", "graders"],
    ["거짓 통과", "false pass", "틀린 결과를 채점기가 성공으로 판정하는 것. 약한 테스트와 느슨한 문자열 비교에서 생긴다.", "graders"],
    ["거짓 실패", "false fail", "맞는 결과를 채점기가 실패로 판정하는 것. 지나치게 엄격한 형식 검사에서 생긴다.", "graders"],
    ["루브릭", "rubric", "답의 품질을 여러 항목과 점수 기준으로 나눠 적은 채점표.", "graders"],
    ["pass@k", "pass@k", "과제마다 k번 시도해 한 번이라도 성공하면 통과로 보는 지표. 불편 추정량 1 − C(n−c,k)/C(n,k).", "metrics"],
    ["pass^k", "pass^k", "k번 시도가 모두 성공해야 통과로 보는 지표. 신뢰성과 일관성을 잰다. τ-bench가 제안했다.", "metrics"],
    ["부분점수", "partial credit", "통과한 테스트나 완료한 하위 목표의 비율로 주는 점수. 성공·실패 이분법과 순위가 달라질 수 있다.", "metrics"],
    ["표준오차", "standard error", "점수 추정치가 표본에 따라 흔들리는 정도. 성공률 p, 과제 n개면 √(p(1−p)/n).", "stats"],
    ["신뢰구간", "confidence interval", "같은 방식으로 반복 측정하면 정해진 비율(보통 95%)로 참값을 포함하는 구간.", "stats"],
    ["쌍대 비교", "paired comparison", "두 시스템을 같은 과제에서 비교해 과제별 차이의 분산만 남기는 분석. 과제 난이도의 잡음을 지운다.", "stats"],
    ["검정력", "statistical power", "실제로 차이가 있을 때 그 차이를 통계적으로 찾아낼 확률. 보통 80%를 목표로 과제 수를 정한다.", "stats"],
    ["군집 표준오차", "clustered standard error", "한 지문에서 나온 여러 문항처럼 서로 묶인 과제가 있을 때, 묶음 단위로 계산해 과소추정을 막는 표준오차.", "stats"],
    ["비결정성", "nondeterminism", "같은 입력에도 샘플링, 병렬 실행, 외부 서비스 때문에 결과가 달라지는 성질.", "noise"],
    ["인프라 오류", "infrastructure error", "시간 초과, 속도 제한, 컨테이너 실패처럼 에이전트의 실력과 무관하게 생기는 실패.", "noise"],
    ["데이터 오염", "data contamination", "평가 문제나 정답이 학습 데이터에 들어가 점수가 실력보다 높게 나오는 현상.", "contamination"],
    ["카나리아 문자열", "canary string", "평가 데이터에 넣어 두는 고유 문자열. 학습 데이터에서 발견되면 오염을 알 수 있고, 수집기는 이 문자열이 든 문서를 거를 수 있다.", "contamination"],
    ["시점 분할", "temporal split", "모델의 학습 마감일 이후에 만들어진 과제만으로 평가해 오염을 피하는 방법.", "contamination"],
    ["포화", "saturation", "상위 시스템들이 천장 근처에 몰려 벤치마크가 더 이상 실력 차이를 드러내지 못하는 상태.", "contamination"],
    ["LLM 심판", "LLM-as-a-judge", "언어 모델이 다른 모델의 답을 채점하거나 두 답 중 나은 쪽을 고르는 평가 방식.", "judges"],
    ["위치 편향", "position bias", "심판이 내용과 무관하게 먼저(또는 나중에) 제시된 답을 선호하는 경향.", "judges"],
    ["코헨의 카파", "Cohen's kappa", "두 평가자의 일치도에서 우연히 일치할 몫을 뺀 지표. κ = (p_o − p_e)/(1 − p_e).", "judges"],
    ["브래들리-테리 모형", "Bradley–Terry model", "쌍대 비교 결과에서 각 참가자의 강도를 추정하는 모형. 아레나식 리더보드와 엘로 점수의 바탕.", "judges"],
    ["파레토 전선", "Pareto frontier", "비용을 늘리지 않고는 정확도를 올릴 수 없는 시스템들의 경계. 그 안쪽은 더 싸고 더 좋은 대안이 있다.", "cost"],
    ["50% 시간 지평", "50% time horizon", "에이전트가 50% 확률로 해내는 과제의, 숙련된 사람 기준 소요 시간. METR가 제안했다.", "cost"],
    ["보상 해킹", "reward hacking", "에이전트가 과제를 실제로 해결하는 대신 채점기의 허점을 이용해 점수를 얻는 행동.", "hacking"],
    ["궤적 감사", "trajectory audit", "점수만 보지 않고 궤적을 읽어 테스트 수정, 정답 열람 같은 부정 행동을 찾는 검토.", "hacking"],
    ["회귀 평가", "regression eval", "변경이 있을 때마다 같은 평가 묶음을 다시 돌려 성능이 떨어졌는지 확인하는 평가.", "ops"],
    ["골든 세트", "golden set", "정답과 기대 행동을 사람이 확정해 둔 작은 고품질 평가 묶음. 회귀 평가와 심판 보정의 기준.", "ops"],
  ];
  EV.BRAND = "EvalBook";

  /* ---------------------------------------------------------------- theme */
  const THEME_KEY = "evalbook-theme";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.dataset.theme = saved;
  } catch (e) { /* storage blocked */ }
  const themeCbs = [];
  let colorCache = null;
  EV.onTheme = (cb) => themeCbs.push(cb);
  function themeChanged() { colorCache = null; themeCbs.forEach((cb) => { try { cb(); } catch (e) { console.error(e); } }); }
  EV.isDark = () => {
    const t = document.documentElement.dataset.theme;
    if (t) return t === "dark";
    return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  };
  EV.toggleTheme = () => {
    const next = EV.isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    themeChanged();
  };
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", themeChanged);

  /** CSS 변수 색을 읽는다. EV.col("accent") 또는 EV.col("--accent") */
  EV.col = (name) => {
    if (!colorCache) colorCache = {};
    const key = name.startsWith("--") ? name : "--" + name;
    if (!(key in colorCache)) colorCache[key] = getComputedStyle(document.documentElement).getPropertyValue(key).trim() || "#888888";
    return colorCache[key];
  };
  /** 색에 투명도를 준다 (#rrggbb만) */
  EV.alpha = (hex, a) => {
    const h = String(hex).replace("#", "");
    if (h.length !== 6) return hex;
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  };
  /* 색 언어: 역할 → CSS 변수 */
  EV.ROLE = { agent: "accent", human: "accent-2", grade: "ctx", task: "state", pass: "env", cost: "tool", fail: "guard", noise: "user", run: "accent", ctx: "ctx", mem: "state", ok: "env", risk: "guard" };
  EV.rc = (role) => EV.col(EV.ROLE[role] || role);

  /* ---------------------------------------------------------------- math */
  EV.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  EV.lerp = (a, b, t) => a + (b - a) * t;
  EV.rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  EV.fmt = (v, d = 0) => {
    if (!isFinite(v)) return "—";
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  EV.si = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M";
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K";
    return String(Math.round(v));
  };
  EV.pct = (v, d = 0) => (isFinite(v) ? (v * 100).toFixed(d) + "%" : "—");
  EV.ease = (x) => { x = EV.clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
  /** 이항계수와 이항분포 꼬리 (투표 계산용) */
  EV.binom = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
  EV.normal = (r) => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  /* ---- 평가 통계 도우미 ---- */
  EV.sigmoid = (x) => 1 / (1 + Math.exp(-x));
  /** 표준정규 누적분포 (Abramowitz–Stegun 근사) */
  EV.ncdf = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  /** 표준정규 분위수 (Acklam 근사) */
  EV.ninv = (p) => {
    const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924], b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857], c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878], d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
    const pl = 0.02425;
    if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) return -EV.ninv(1 - p);
    const q = p - 0.5, r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  };
  /** 성공률의 표준오차와 95% 구간(정규 근사) */
  EV.se = (p, n) => Math.sqrt(Math.max(0, p * (1 - p)) / Math.max(1, n));
  /** 윌슨 점수 구간 */
  EV.wilson = (x, n, z = 1.96) => { if (!n) return [0, 1]; const p = x / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d; return [Math.max(0, c - h), Math.min(1, c + h)]; };
  /** pass@k 불편 추정량: n번 중 c번 성공 */
  EV.passAtK = (n, c, k) => { if (n - c < k) return 1; let r = 1; for (let i = n - c + 1; i <= n; i++) r *= 1 - k / i; return 1 - r; };
  /** 베르누이 시행 n번의 성공 수 */
  EV.binomDraw = (r, n, p) => { let x = 0; for (let i = 0; i < n; i++) if (r() < p) x++; return x; };
  EV.mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
  EV.sd = (a) => { const m = EV.mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / Math.max(1, a.length - 1)); };

  /* ---------------------------------------------------------------- DOM */
  EV.$ = (s, r = document) => r.querySelector(s);
  EV.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  EV.el = (id) => document.getElementById(id);
  EV.val = (id) => +document.getElementById(id).value;
  EV.set = (id, txt, cls) => {
    const e = document.getElementById(id);
    if (!e) return;
    e.textContent = txt;
    if (cls !== undefined) { e.classList.remove("good", "bad", "warn"); if (cls) e.classList.add(cls); }
  };
  EV.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  /** range 입력들을 render에 연결하고, id+"-out" output에 값을 표시한다. */
  EV.wire = (ids, fn, fmts = {}) => {
    const up = () => {
      ids.forEach((id) => {
        const o = document.getElementById(id + "-out");
        if (o) o.textContent = fmts[id] ? fmts[id](EV.val(id)) : document.getElementById(id).value;
      });
      fn();
    };
    ids.forEach((id) => document.getElementById(id).addEventListener("input", up));
    up();
    return up;
  };
  /** .seg 버튼 묶음. data-v 값을 콜백에 넘긴다. */
  EV.seg = (id, cb) => {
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
  EV.canvas = (canvas, opts = {}) => {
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
    size();
    if (window.ResizeObserver) {
      let last = st.w;
      new ResizeObserver(() => { const w = Math.max(200, box.clientWidth); if (Math.abs(w - last) > 1) { last = w; size(); st.redraw(); } }).observe(box);
    }
    EV.onTheme(st.redraw);
    /** 클릭 좌표(CSS px) */
    st.on = (type, fn) => canvas.addEventListener(type, (e) => { const r = canvas.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top, e); });
    return st;
  };
  /** 보이는 동안만 도는 애니메이션 루프 */
  EV.loop = (el, fn) => {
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
  EV.reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** 축과 격자. 반환값 {X,Y,box} */
  EV.axes = (ctx, o) => {
    const b = o.box; // {l,t,r,b} 픽셀 경계
    const [x0, x1] = o.x, [y0, y1] = o.y;
    const lx = o.logx, ly = o.logy;
    const tx = (v) => (lx ? Math.log10(v) : v), ty = (v) => (ly ? Math.log10(v) : v);
    const X = (v) => b.l + ((tx(v) - tx(x0)) / (tx(x1) - tx(x0))) * (b.r - b.l);
    const Y = (v) => b.b - ((ty(v) - ty(y0)) / (ty(y1) - ty(y0))) * (b.b - b.t);
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = "11px " + EV.monoFont();
    ctx.fillStyle = EV.col("text-faint");
    (o.xt || []).forEach((v) => {
      const px = X(v);
      ctx.strokeStyle = EV.col("grid");
      ctx.beginPath(); ctx.moveTo(px, b.t); ctx.lineTo(px, b.b); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(o.xf ? o.xf(v) : v, px, b.b + 5);
    });
    let maxW = 0;
    (o.yt || []).forEach((v) => {
      const py = Y(v);
      maxW = Math.max(maxW, ctx.measureText(String(o.yf ? o.yf(v) : v)).width);
      ctx.strokeStyle = EV.col("grid");
      ctx.beginPath(); ctx.moveTo(b.l, py); ctx.lineTo(b.r, py); ctx.stroke();
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(o.yf ? o.yf(v) : v, b.l - 6, py);
    });
    ctx.strokeStyle = EV.col("axis");
    ctx.beginPath(); ctx.moveTo(b.l, b.t); ctx.lineTo(b.l, b.b); ctx.lineTo(b.r, b.b); ctx.stroke();
    ctx.fillStyle = EV.col("text-dim");
    ctx.font = "12px " + EV.bodyFont();
    if (o.xl) { ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(o.xl, (b.l + b.r) / 2, b.b + 22); }
    if (o.yl) { ctx.save(); ctx.translate(Math.max(8, Math.min(b.l - (o.ylOff || 40), b.l - 15 - maxW)), (b.t + b.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(o.yl, 0, 0); ctx.restore(); }
    ctx.restore();
    return { X, Y, box: b };
  };
  let fontCache = null;
  EV.bodyFont = () => (fontCache || (fontCache = [getComputedStyle(document.body).getPropertyValue("--font"), getComputedStyle(document.body).getPropertyValue("--mono")]))[0];
  EV.monoFont = () => (EV.bodyFont(), fontCache[1]);
  EV.line = (ctx, pts, color, width = 2, dash) => {
    if (!pts.length) return;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round";
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.restore();
  };
  EV.text = (ctx, s, x, y, o = {}) => {
    ctx.save();
    ctx.fillStyle = o.color || EV.col("text");
    ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? EV.monoFont() : EV.bodyFont()}`;
    ctx.textAlign = o.align || "left";
    ctx.textBaseline = o.base || "middle";
    ctx.fillText(s, x, y);
    ctx.restore();
  };
  EV.rrect = (ctx, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  /** 에이전트 노드: 원 + 라벨. role은 EV.ROLE 키 또는 CSS 변수 이름 */
  EV.node = (ctx, x, y, r, role, label, o = {}) => {
    const col = EV.rc(role);
    ctx.save();
    if (o.glow) { ctx.fillStyle = EV.alpha(col, 0.18 * o.glow); ctx.beginPath(); ctx.arc(x, y, r + 9 * o.glow, 0, 7); ctx.fill(); }
    ctx.globalAlpha = o.dim ? 0.3 : 1;
    ctx.fillStyle = EV.col("bg-elev"); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = EV.alpha(col, o.fill != null ? o.fill : 0.16); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = o.lw || 2; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke();
    ctx.restore();
    if (label != null) EV.text(ctx, label, x, y + (o.below ? r + 11 : 0), { size: o.size || 11.5, weight: 700, align: "center", color: o.dim ? EV.col("text-faint") : (o.below ? EV.col("text-dim") : EV.col("text")) });
  };
  /** 두 점 사이 화살표 (반지름만큼 줄여서) */
  EV.arrow = (ctx, x1, y1, x2, y2, color, o = {}) => {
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
  EV.hbar = (ctx, x, y, w, h, v, color, o = {}) => {
    ctx.fillStyle = EV.col("surface-2"); EV.rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = color; EV.rrect(ctx, x, y, Math.max(h, w * EV.clamp(v, 0, 1)), h, h / 2); if (v > 0) ctx.fill();
    if (o.label) EV.text(ctx, o.label, x + w + 6, y + h / 2, { size: 11, mono: true, color: EV.col("text-dim") });
  };
  /** 레이더 차트: axes=[{label, v, target}] */
  EV.radar = (ctx, cx, cy, R, axes, o = {}) => {
    const n = axes.length, ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
    ctx.save();
    for (let k = 1; k <= 4; k++) {
      ctx.strokeStyle = EV.col("grid"); ctx.beginPath();
      for (let i = 0; i <= n; i++) { const a = ang(i % n), r = (R * k) / 4; i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.stroke();
    }
    axes.forEach((ax, i) => {
      const a = ang(i);
      ctx.strokeStyle = EV.col("grid"); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
      EV.text(ctx, ax.label, cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 14), { size: 12, weight: 700, align: Math.abs(Math.cos(a)) < 0.2 ? "center" : Math.cos(a) > 0 ? "left" : "right", color: EV.col("text-dim") });
    });
    const poly = (key, color, fill, dash) => {
      ctx.beginPath();
      axes.forEach((ax, i) => { const a = ang(i), r = R * EV.clamp(ax[key], 0, 1); i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };
    if (axes[0].target != null) poly("target", EV.col("text-faint"), null, [5, 4]);
    poly("v", o.color || EV.col("accent"), EV.alpha(o.color || EV.col("accent"), 0.16));
    ctx.restore();
  };

  /** 분류 게임: 카드 [문장, 정답, 해설]를 하나씩 보여 주고 .bins 버튼으로 답한다.
      o = {root, prefix, cards, names}. #prefix-card, -fb, -bar, -o1, -o2 요소가 필요하다. */
  EV.sortGame = (o) => {
    const P = (s) => document.getElementById(o.prefix + "-" + s);
    const N = o.cards.length;
    let i = 0, score = 0, locked = false;
    function show() {
      if (i >= N) { P("card").innerHTML = `<small>완료</small><b>${score} / ${N}</b> 맞혔습니다. 다시 하려면 아무 버튼이나 누르세요.`; return; }
      P("card").innerHTML = `<small>상황 ${i + 1} / ${N}</small>${EV.esc(o.cards[i][0])}`;
    }
    EV.$$(`#${o.root} .bins button`).forEach((b) => b.addEventListener("click", () => {
      if (i >= N) { i = 0; score = 0; EV.set(o.prefix + "-o2", "0"); EV.set(o.prefix + "-o1", `0 / ${N}`); P("fb").textContent = "다시 시작합니다."; P("fb").style.removeProperty("--k"); P("bar").style.width = "0"; show(); return; }
      if (locked) return;
      const [, ans, why] = o.cards[i];
      const ok = b.dataset.v === ans;
      if (ok) score++;
      const fb = P("fb");
      fb.style.setProperty("--k", ok ? "var(--env)" : "var(--guard)");
      fb.innerHTML = `<b>${ok ? "맞았습니다" : "정답: " + o.names[ans]}</b> — ${EV.esc(why)}`;
      locked = true; i++;
      EV.set(o.prefix + "-o1", `${i} / ${N}`); EV.set(o.prefix + "-o2", String(score), score === i ? "good" : "");
      P("bar").style.width = (i / N) * 100 + "%";
      setTimeout(() => { locked = false; show(); }, 1200);
    }));
    EV.set(o.prefix + "-o1", `0 / ${N}`);
    show();
  };
  /** 재생 버튼: 누르면 step(dt)을 프레임마다 부르고, step이 false를 돌려주면 멈춘다. */
  EV.player = (btn, el, step, labels = ["▶ 재생", "❚❚ 멈춤"]) => {
    if (typeof btn === "string") btn = document.getElementById(btn);
    const lp = EV.loop(el, (dt) => { if (step(dt) === false) { lp.stop(); btn.textContent = labels[0]; } });
    btn.addEventListener("click", () => { if (lp.running) { lp.stop(); btn.textContent = labels[0]; } else { lp.start(); btn.textContent = labels[1]; } });
    return lp;
  };

  /* ---------------------------------------------------------------- shell */
  function root() { return document.body.dataset.root || ""; }
  function buildShell() {
    const r = root();
    const home = r || "./";
    const cur = document.body.dataset.chapter;
    const ch = EV.CHAPTERS.find((c) => c.slug === cur);
    const chapterHref = (c) => `${r}chapters/${c.slug}.html`;

    const top = document.createElement("header");
    top.className = "ca-top";
    top.innerHTML = `<div class="in">
      <button class="ca-iconbtn" id="ca-menu" aria-label="전체 목차 열기" aria-expanded="false">☰</button>
      <a class="ca-brand" href="${home}"><img src="${r}favicon.svg" alt="">${EV.BRAND}</a>
      ${ch ? `<span class="ca-crumb"><b>${ch.num}</b>${ch.title}</span>` : `<span class="ca-crumb">에이전트 벤치마크 방법론</span>`}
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
      ${EV.CHAPTERS.map((c) => `<a href="${chapterHref(c)}" class="${c.slug === cur ? "cur" : ""}"><span>${c.num}</span>${c.title}</a>`).join("")}
      <h4 style="margin-top:20px">SHELF</h4><a href="${r}../"><span>↩</span>열린 실험서가로 돌아가기</a></nav>`;
    document.body.appendChild(drawer);
    const menu = EV.el("ca-menu");
    const setOpen = (v) => { drawer.classList.toggle("open", v); menu.setAttribute("aria-expanded", v); };
    menu.addEventListener("click", () => setOpen(true));
    drawer.querySelector(".scrim").addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    EV.el("ca-theme").addEventListener("click", EV.toggleTheme);

    const main = document.querySelector("main");
    if (main && !main.id) main.id = "content";
    initSearch(r);
    // 실험 제목 옆에 바로가기 링크
    EV.$$(".sim[id]").forEach((s) => {
      const h = s.querySelector(".sim-head");
      if (h && !h.querySelector(".sim-link")) h.insertAdjacentHTML("beforeend", `<a class="sim-link" href="#${s.id}" title="이 실험으로 가는 링크" aria-label="이 실험으로 가는 링크">#</a>`);
    });

    // 장 페이지: 오른쪽 목차와 이전/다음 장
    const layout = document.querySelector(".ca-layout");
    if (layout && main) {
      const secs = EV.$$("main.chapter > section[id]");
      const toc = document.createElement("aside");
      toc.className = "ca-toc";
      toc.innerHTML = "<h4>ON THIS PAGE</h4>" + secs.map((s) => {
        const h = s.querySelector("h2");
        return h ? `<a href="#${s.id}">${h.textContent.replace(/^\d+\.\d+\s*/, "")}</a>` : "";
      }).join("");
      layout.appendChild(toc);
      const links = EV.$$("a", toc);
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
        if (h && !s.classList.contains("keypoints") && !s.classList.contains("quiz-sec")) h.insertAdjacentHTML("afterbegin", `<span class="h-num">${+ch.num}.${i + 1}</span>`);
      });
      if (ch) {
        const i = EV.CHAPTERS.indexOf(ch);
        const prev = EV.CHAPTERS[i - 1], next = EV.CHAPTERS[i + 1];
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
    foot.innerHTML = `<b>${EV.BRAND}</b> · 그림과 실험으로 배우는 에이전트 벤치마크 방법론 · <a href="${r}../">열린 실험서가</a> · <a href="https://github.com/jsg1504/books">GitHub ↗</a><br>실험의 수치는 개념을 보이기 위한 단순화된 모형이며, 인용한 연구 수치 외에는 특정 모델이나 제품의 측정값이 아닙니다.`;
    document.body.appendChild(foot);
  }

  /* ---------------------------------------------------------------- search */
  function initSearch(r) {
    const q = EV.el("hb-q"), box = EV.el("hb-res");
    if (!q) return;
    const items = () => {
      const ch = EV.CHAPTERS.map((c) => ({ k: "CH." + c.num, t: c.title, d: c.desc, href: `${r}chapters/${c.slug}.html` }));
      const gl = EV.GLOSSARY.map((g) => ({ k: "용어", t: g[0] + (g[1] ? " · " + g[1] : ""), d: g[2], href: `${r}chapters/${g[3]}.html` }));
      return ch.concat(gl);
    };
    const render = () => {
      const v = q.value.trim().toLowerCase();
      if (!v) { box.hidden = true; return; }
      const hit = items().filter((it) => (it.t + " " + it.d).toLowerCase().includes(v)).slice(0, 8);
      box.innerHTML = hit.length ? hit.map((it) => `<a href="${it.href}"><span>${it.k}</span><b>${EV.esc(it.t)}</b><small>${EV.esc(it.d)}</small></a>`).join("") : `<div class="none">“${EV.esc(q.value)}”에 맞는 항목이 없습니다</div>`;
      box.hidden = false;
    };
    q.addEventListener("input", render);
    q.addEventListener("focus", render);
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = box.querySelector("a"); if (a) location.href = a.href; } if (e.key === "Escape") { q.value = ""; render(); q.blur(); } });
    document.addEventListener("click", (e) => { if (!e.target.closest(".hb-search")) box.hidden = true; });
  }

  function initQuiz() {
    EV.$$(".quiz").forEach((quiz) => {
      const qs = EV.$$(".quiz-q", quiz);
      let score = 0, answered = 0;
      const sc = document.createElement("div");
      sc.className = "quiz-score";
      sc.textContent = `0 / ${qs.length}`;
      quiz.appendChild(sc);
      qs.forEach((q) => {
        EV.$$(".opt", q).forEach((b) => b.addEventListener("click", () => {
          if (q.classList.contains("done")) return;
          q.classList.add("done");
          const ok = b.hasAttribute("data-correct");
          EV.$$(".opt", q).forEach((o) => { if (o.hasAttribute("data-correct")) o.classList.add("right"); });
          if (!ok) b.classList.add("wrong");
          answered++; if (ok) score++;
          sc.textContent = `${score} / ${qs.length}` + (answered === qs.length ? (score === qs.length ? " · 모두 맞혔습니다" : " · 해설을 확인해 보세요") : "");
        }));
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    buildShell();
    initQuiz();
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
