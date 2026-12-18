/* ==========================================================================
   AideBook 공통 스크립트
   - 사이트 뼈대(상단 바, 목차, 이전/다음 장, 검색), 퀴즈 채점, 캔버스·수학 도우미
   - 시퀀스 재생기(PA.sequence), 값 풍선(PA.tip), 휴대폰 화면 조각(PA.noti)
   - 전역 네임스페이스: window.PA (head에서 로드하므로 본문 스크립트에서 바로 쓸 수 있다)
   ========================================================================== */
(function () {
  "use strict";
  const PA = (window.PA = {});

  PA.CHAPTERS = [
    { slug: "anatomy", num: "01", title: "비서의 해부: 먼저 움직이는 소프트웨어", desc: "챗봇은 물어야 답하고 비서는 먼저 움직인다. 비서의 하루를 재생하고, 아홉 부품으로 해부하고, 뮤즈·피클·듀엣의 설계를 나란히 놓는다.", tags: ["anim", "sim", "game"] },
    { slug: "computer", num: "02", title: "클라우드 속 내 컴퓨터", desc: "두뇌, 손, 기록을 나눈 구조. 심부름 한 건의 여정, 두뇌가 꺼져도 이어지는 일, 잠드는 컴퓨터의 요금, 모델 섞어 쓰기.", tags: ["anim", "sim"] },
    { slug: "wake", num: "03", title: "깨어나는 시간: 심박, 예약, 이벤트", desc: "비서는 왜 몇 시간마다 깨어날까. 확인 주기와 발견 지연, 시간대가 있는 예약, 심박의 비용, 겹치고 놓친 실행.", tags: ["sim", "anim"] },
    { slug: "interrupt", num: "04", title: "언제 말을 걸까", desc: "끼어들기는 공짜가 아니다. 오경보와 놓침의 값으로 알림 문턱을 정하고, 하루 예산 안에서 아침 브리핑을 조립한다.", tags: ["sim", "game"] },
    { slug: "connect", num: "05", title: "커넥터: 계정의 열쇠를 맡기는 법", desc: "비밀번호 대신 OAuth, 전부 대신 최소 권한, 진짜 열쇠 대신 대리 토큰. 그리고 수천 개 도구 가운데 하나를 찾는 검색.", tags: ["anim", "game", "sim"] },
    { slug: "browser", num: "06", title: "브라우저: API가 없을 때", desc: "같은 화면을 픽셀, DOM, 접근성 트리로 보기. 예약 폼 조종, 성공률의 곱, 그리고 진짜 서명으로 봇의 신원을 증명하기.", tags: ["sim", "game", "viz"] },
    { slug: "phone", num: "07", title: "전화 대행: 0.2초의 예절", desc: "입에서 귀까지 지연을 쪼개고 소리로 들어 본다. 말이 끝났는지 알아채기, 되읽기로 오류 잡기, 식당 예약 통화.", tags: ["sim", "game"] },
    { slug: "context", num: "08", title: "나를 아는 기억", desc: "관찰이 취향이 되기까지, 하나의 긴 대화를 접는 법, 밖으로 보내도 되는 정보의 선, 잊어 달라는 말의 무게.", tags: ["sim", "game"] },
    { slug: "pay", num: "09", title: "결제: 지갑을 통째로 맡기지 않기", desc: "일회용 카드, 서명된 위임장, 멱등키, 자동 승인 한도. 돈이 움직이는 순간을 좁히는 네 가지 장치.", tags: ["sim", "viz"] },
    { slug: "approve", num: "10", title: "승인: 언제 멈춰 물어볼까", desc: "너무 자주 물으면 아무도 읽지 않는다. 위험 지도, 승인 피로, 2단 분류기, 그리고 좋은 승인 카드의 조건.", tags: ["game", "sim"] },
    { slug: "security", num: "11", title: "보안: 비서를 노리는 문장", desc: "개인 데이터, 낯선 글, 바깥 통신이 만나면 길이 열린다. 치명적 삼박자, 오염 추적, 주입 찾기, 방어 층 쌓기.", tags: ["sim", "anim", "game"] },
    { slug: "design", num: "12", title: "비서끼리, 규칙, 내 비서 설계", desc: "비서끼리 약속을 잡게 하고, 사고 기록에서 막을 층을 찾고, 나만의 규칙 파일과 비서를 설계한다. 용어집과 종합 퀴즈.", tags: ["anim", "game", "sim"] },
  ];

  /* 용어집: [용어, 영어, 설명, 장slug]. 12장 용어집과 상단 검색이 함께 쓴다 */
  PA.GLOSSARY = [
    ["개인 AI 비서", "personal AI agent", "내 계정과 맥락을 위임받아, 시키지 않은 시간에도 깨어나 일하고 결과를 먼저 알리는 에이전트", "anatomy"],
    ["선제성", "proactivity", "요청이 없어도 스스로 일을 시작하거나 먼저 말을 거는 성질", "anatomy"],
    ["트리거", "trigger", "비서를 깨우는 신호. 사람의 말, 시각, 바깥의 이벤트로 나뉜다", "anatomy"],
    ["위임", "delegation", "내 권한의 일부를 비서가 대신 쓰도록 맡기는 일. 범위와 기한이 있어야 한다", "anatomy"],
    ["에이전트 루프", "agent loop", "모델이 판단하고, 도구를 쓰고, 결과를 읽는 일을 끝날 때까지 되풀이하는 구조", "computer"],
    ["하네스", "harness", "모델을 부르고 도구 호출을 실행 환경으로 전달하는, 두뇌를 둘러싼 프로그램", "computer"],
    ["세션 기록", "append-only session log", "일어난 일을 순서대로 덧붙이기만 하는 기록. 두뇌가 꺼져도 여기서 이어 간다", "computer"],
    ["샌드박스", "sandbox", "명령과 파일 작업을 가둬 두는 격리된 실행 공간. 비서의 손이 일하는 곳", "computer"],
    ["마이크로VM", "microVM", "컨테이너처럼 빨리 뜨면서 커널까지 따로 쓰는 가벼운 가상 머신", "computer"],
    ["중단과 재개", "suspend and resume", "쉴 때 메모리 상태를 저장하고 멈췄다가 필요할 때 그대로 깨우는 방식", "computer"],
    ["모델 라우팅", "model routing", "일의 난도에 따라 싼 모델과 비싼 모델을 나눠 쓰는 일", "computer"],
    ["심박", "heartbeat", "정해진 간격으로 깨어나 할 일이 있는지 훑어보는 실행. 없으면 조용히 다시 잔다", "wake"],
    ["폴링", "polling", "바뀐 것이 있는지 주기적으로 물어보는 방식. 주기의 절반만큼 늦게 안다", "wake"],
    ["웹훅", "webhook", "일이 생긴 쪽이 정해 둔 주소로 먼저 알려 주는 방식", "wake"],
    ["크론 표현식", "cron expression", "분, 시, 일, 월, 요일 다섯 칸으로 반복 시각을 적는 표기", "wake"],
    ["활동 시간", "active hours", "심박이나 알림이 허용되는 시간대. 밤에는 쉬게 한다", "wake"],
    ["최소 한 번 전달", "at-least-once delivery", "빠뜨리지 않는 대신 같은 신호가 두 번 올 수 있는 전달 보장", "wake"],
    ["지수 백오프", "exponential backoff", "실패할 때마다 다음 시도까지의 간격을 늘리는 재시도 방식", "wake"],
    ["오경보", "false alarm", "필요 없는데 말을 건 경우. 신뢰를 깎는다", "interrupt"],
    ["끼어들기 비용", "interruption cost", "하던 일을 멈추고 알림을 읽은 뒤 다시 돌아오는 데 드는 값", "interrupt"],
    ["모아 알리기", "digest", "급하지 않은 소식을 정해진 시각에 묶어 전하는 방식. 아침 브리핑이 대표적이다", "interrupt"],
    ["혼합 주도권", "mixed initiative", "사람과 시스템이 상황에 따라 주도권을 주고받는 상호작용", "interrupt"],
    ["커넥터", "connector", "메일, 일정, 쇼핑 같은 서비스의 공식 API에 비서를 잇는 부품", "connect"],
    ["인가 코드", "authorization code", "OAuth에서 로그인 뒤 잠깐 쓰는 교환권. 비밀번호 대신 이것이 앱으로 온다", "connect"],
    ["PKCE", "Proof Key for Code Exchange", "코드를 요청한 앱만 토큰으로 바꿀 수 있게 하는 일회용 증거", "connect"],
    ["권한 범위", "scope", "토큰으로 할 수 있는 일의 목록. 좁을수록 사고가 작다", "connect"],
    ["MCP", "Model Context Protocol", "모델이 쓸 도구와 자료를 표준 형식으로 내놓는 규약", "connect"],
    ["대리 토큰", "surrogate token", "비서에게 주는 가짜 열쇠. 밖으로 나가는 문에서 진짜로 바꿔 끼운다", "connect"],
    ["도구 검색", "tool search", "수많은 도구 정의를 다 싣지 않고, 필요할 때 찾아 몇 개만 싣는 방식", "connect"],
    ["접근성 트리", "accessibility tree", "화면 낭독기를 위해 브라우저가 만드는 역할과 이름의 나무. 비서도 이것을 읽는다", "browser"],
    ["CDP", "Chrome DevTools Protocol", "프로그램이 크로미움 브라우저를 조종하는 통로", "browser"],
    ["사람 인계", "takeover", "로그인이나 본인 확인처럼 사람이 해야 하는 단계에서 조종간을 넘기는 일", "browser"],
    ["웹봇 인증", "Web Bot Auth", "자동화된 요청에 서명을 붙여 누가 보냈는지 증명하는 표준 초안", "browser"],
    ["HTTP 메시지 서명", "HTTP Message Signatures", "요청의 일부를 개인 키로 서명해 변조와 사칭을 막는 규격 (RFC 9421)", "browser"],
    ["입에서 귀까지 지연", "mouth-to-ear latency", "상대가 말을 마친 순간부터 비서의 목소리가 들리기까지의 시간", "phone"],
    ["끝점 검출", "endpointing", "상대가 말을 끝냈는지 침묵과 문장으로 알아채는 일", "phone"],
    ["말 끊기", "barge-in", "비서가 말하는 도중 상대가 끼어들면 바로 멈추고 듣는 기능", "phone"],
    ["되읽기", "read-back", "들은 내용을 되풀이해 상대에게 확인받는 절차", "phone"],
    ["AI 고지", "AI disclosure", "통화나 대화를 시작할 때 사람이 아니라 AI임을 밝히는 일", "phone"],
    ["프로필 기억", "profile memory", "이름, 취향, 습관처럼 오래가는 사실을 모아 둔 기억", "context"],
    ["압축", "compaction", "대화가 창을 넘치기 전에 오래된 부분을 요약으로 바꾸는 일", "context"],
    ["맥락 무결성", "contextual integrity", "정보가 처음 나눈 자리의 규범에 맞게 흘러야 한다는 프라이버시 원칙", "context"],
    ["민감도 등급", "sensitivity tier", "절대 보내지 않을 것, 물어볼 것, 보내도 되는 것으로 정보를 나눈 단계", "context"],
    ["지출 요청", "spend request", "금액, 가맹점, 이유, 만료 시각을 적어 올리는 결제 신청서", "pay"],
    ["일회용 카드", "single-use card", "승인된 조건에서 한 번만 쓸 수 있는 가상 카드 번호", "pay"],
    ["위임장", "mandate", "무엇을 얼마까지 사도 되는지 사용자가 서명한 증명서", "pay"],
    ["멱등키", "idempotency key", "같은 요청이 여러 번 가도 한 번만 처리되게 하는 고유 번호", "pay"],
    ["되돌릴 수 있음", "reversibility", "실수했을 때 원래대로 돌릴 수 있는 정도. 승인 여부를 정하는 첫 기준", "approve"],
    ["승인 피로", "approval fatigue", "승인 창이 너무 잦아 내용을 읽지 않고 누르게 되는 현상", "approve"],
    ["권한 부여 기간", "grant duration", "한 번, 이번 작업, 정해진 시간, 계속처럼 허락이 유효한 길이", "approve"],
    ["2단 분류기", "two-stage classifier", "빠른 1차가 의심스러운 것만 골라내고 신중한 2차가 다시 판단하는 구조", "approve"],
    ["프롬프트 주입", "prompt injection", "읽는 글 속에 숨긴 지시로 모델을 엉뚱하게 움직이려는 공격", "security"],
    ["치명적 삼박자", "lethal trifecta", "개인 데이터 접근, 낯선 콘텐츠, 바깥 통신이 한곳에 모인 위험한 조합", "security"],
    ["외부 통신 문지기", "egress gateway", "밖으로 나가는 모든 요청을 검사해 허용, 질문, 거부를 정하는 관문", "security"],
    ["오염 추적", "taint tracking", "개인 데이터를 읽은 프로세스에 표시를 붙여 바깥 통신을 더 엄하게 다루는 방법", "security"],
    ["심층 방어", "defense in depth", "한 겹이 뚫려도 다음 겹이 막도록 서로 다른 방어를 겹치는 원칙", "security"],
    ["에이전트 간 통신", "agent-to-agent", "비서가 다른 사람의 비서와 직접 정보를 주고받으며 일을 맞추는 것", "design"],
    ["자율성 단계", "autonomy level", "어디까지 묻지 않고 해도 되는지 정한 등급", "design"],
    ["규칙 파일", "policy", "허용, 승인 필요, 차단을 코드로 적어 두는 비서의 취업 규칙", "design"],
  ];
  PA.BRAND = "AideBook";

  /* ---------------------------------------------------------------- theme */
  const THEME_KEY = "aidebook-theme";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.dataset.theme = saved;
  } catch (e) { /* storage blocked */ }
  const themeCbs = [];
  let colorCache = null;
  PA.onTheme = (cb) => themeCbs.push(cb);
  function themeChanged() { colorCache = null; themeCbs.forEach((cb) => { try { cb(); } catch (e) { console.error(e); } }); }
  PA.isDark = () => {
    const t = document.documentElement.dataset.theme;
    if (t) return t === "dark";
    return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  };
  PA.toggleTheme = () => {
    const next = PA.isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    themeChanged();
  };
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", themeChanged);
  /* 웹폰트가 늦게 도착하면 캔버스 글자를 새 글꼴로 다시 그린다 */
  if (document.fonts && document.fonts.addEventListener) { let t = 0; document.fonts.addEventListener("loadingdone", () => { clearTimeout(t); t = setTimeout(themeChanged, 60); }); }

  /** CSS 변수 색을 읽는다. PA.col("accent") 또는 PA.col("--accent") */
  PA.col = (name) => {
    if (!colorCache) colorCache = {};
    const key = name.startsWith("--") ? name : "--" + name;
    if (!(key in colorCache)) colorCache[key] = getComputedStyle(document.documentElement).getPropertyValue(key).trim() || "#888888";
    return colorCache[key];
  };
  /** 색에 투명도를 준다 (#rrggbb만) */
  PA.alpha = (hex, a) => {
    const h = String(hex).replace("#", "");
    if (h.length !== 6) return hex;
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  };
  /* 색 언어: 역할 → CSS 변수. 비서의 판단=accent, 나(사람)=accent-2, 커넥터·바깥 서비스=ctx, 시간·트리거=tool,
     기억·개인 맥락=state, 승인·통과=env, 위험·차단=guard, 대기·네트워크=user */
  PA.ROLE = { aide: "accent", brain: "accent", me: "accent-2", human: "accent-2", svc: "ctx", conn: "ctx", time: "tool", trigger: "tool", mem: "state", ok: "env", pass: "env", risk: "guard", deny: "guard", net: "user", wait: "user" };
  PA.rc = (role) => PA.col(PA.ROLE[role] || role);

  /* ---------------------------------------------------------------- math */
  PA.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  PA.lerp = (a, b, t) => a + (b - a) * t;
  PA.rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  PA.fmt = (v, d = 0) => {
    if (!isFinite(v)) return "—";
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  PA.si = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M";
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K";
    return String(Math.round(v));
  };
  PA.pct = (v, d = 0) => (isFinite(v) ? (v * 100).toFixed(d) + "%" : "—");
  PA.ease = (x) => { x = PA.clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
  PA.normal = (r) => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  PA.sigmoid = (x) => 1 / (1 + Math.exp(-x));
  /** 표준정규 누적분포 (Abramowitz–Stegun 근사) */
  PA.ncdf = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  PA.npdf = (x, m = 0, sd = 1) => Math.exp(-((x - m) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
  /** 평균 m인 푸아송 난수 */
  PA.poisson = (r, m) => { const L = Math.exp(-m); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
  /** 다음 도착까지의 시간 (비율 lam인 지수분포) */
  PA.expo = (r, lam) => -Math.log(1 - r()) / lam;
  PA.mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
  PA.quant = (a, q) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : NaN; };
  /** 하루 중 시각(시간 단위 실수)을 07:30 꼴로 */
  PA.hm = (h) => { const m = Math.round(h * 60), x = ((m % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0"); };
  PA.won = (v) => Math.round(v).toLocaleString("ko-KR") + "원";
  PA.usd = (v) => (v >= 100 ? "$" + v.toFixed(0) : v >= 1 ? "$" + v.toFixed(2) : "$" + v.toFixed(v >= 0.1 ? 2 : 3));
  PA.ms = (s) => (s >= 10 ? s.toFixed(1) + " s" : s >= 1 ? s.toFixed(2) + " s" : (s * 1000).toFixed(s * 1000 >= 100 ? 0 : 1) + " ms");
  /** JSON 문자열을 색칠한 HTML로. marks: 강조할 키 이름 배열 */
  PA.hl = (src, marks = []) => {
    const re = /"(?:[^"\\]|\\.)*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    let out = "", last = 0, m;
    while ((m = re.exec(src))) {
      out += PA.esc(src.slice(last, m.index));
      const t = m[0];
      let cls;
      if (t[0] === '"') { if (m[1]) { const k = JSON.parse(t.slice(0, t.length - m[1].length)); out += `<span class="k${marks.includes(k) ? " chg" : ""}">${PA.esc(t.slice(0, t.length - m[1].length))}</span>${m[1]}`; last = re.lastIndex; continue; } cls = "s"; }
      else if (t === "true" || t === "null") cls = "t"; else if (t === "false") cls = "f"; else cls = "n";
      out += `<span class="${cls}">${PA.esc(t)}</span>`;
      last = re.lastIndex;
    }
    return out + PA.esc(src.slice(last));
  };
  PA.json = (o, marks) => PA.hl(JSON.stringify(o, null, 2), marks);
  /** 장난감 토크나이저: 공백을 앞에 붙인 단어 조각, 한글은 두 글자씩, 구두점은 하나씩 */
  PA.toyTok = (s) => {
    const out = [];
    const re = /(\s?[A-Za-z]{1,6})|(\s?[가-힣]{1,2})|(\s?\d{1,3})|(\s+)|([^\sA-Za-z가-힣\d])/g;
    let m; while ((m = re.exec(s))) out.push(m[0]);
    return out;
  };

  /* ---------------------------------------------------------------- DOM */
  PA.$ = (s, r = document) => r.querySelector(s);
  PA.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  PA.el = (id) => document.getElementById(id);
  PA.val = (id) => +document.getElementById(id).value;
  PA.set = (id, txt, cls) => {
    const e = document.getElementById(id);
    if (!e) return;
    e.textContent = txt;
    if (cls !== undefined) { e.classList.remove("good", "bad", "warn"); if (cls) e.classList.add(cls); }
  };
  PA.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  /** range 입력들을 render에 연결하고, id+"-out" output에 값을 표시한다. */
  PA.wire = (ids, fn, fmts = {}) => {
    const up = () => {
      ids.forEach((id) => {
        const o = document.getElementById(id + "-out");
        if (o) o.textContent = fmts[id] ? fmts[id](PA.val(id)) : document.getElementById(id).value;
      });
      fn();
    };
    ids.forEach((id) => document.getElementById(id).addEventListener("input", up));
    up();
    return up;
  };
  /** .seg 버튼 묶음. data-v 값을 콜백에 넘긴다. */
  PA.seg = (id, cb) => {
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
  PA.canvas = (canvas, opts = {}) => {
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
    PA.onTheme(st.redraw);
    /** 클릭 좌표(CSS px) */
    st.on = (type, fn) => canvas.addEventListener(type, (e) => { const r = canvas.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top, e); });
    return st;
  };
  /** 캔버스 위 값 풍선. probe(x, y)가 {x, y, html}을 주면 보이고 null이면 숨는다. st.hover에 결과를 남긴다 */
  PA.tip = (st, probe) => {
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
      t.style.left = PA.clamp(h.x + 12 + tw > st.w ? h.x - tw - 12 : h.x + 12, 2, Math.max(2, st.w - tw - 2)) + "px";
      t.style.top = PA.clamp(h.y - th - 10, 2, Math.max(2, st.h - th - 2)) + "px";
    };
    st.canvas.addEventListener("pointermove", move);
    st.canvas.addEventListener("pointerdown", move);
    st.canvas.addEventListener("pointerleave", hide);
  };
  /** 보이는 동안만 도는 애니메이션 루프 */
  PA.loop = (el, fn) => {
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
  PA.reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** 축과 격자. 반환값 {X,Y,box} */
  PA.axes = (ctx, o) => {
    const b = o.box; // {l,t,r,b} 픽셀 경계
    const [x0, x1] = o.x, [y0, y1] = o.y;
    const lx = o.logx, ly = o.logy;
    const tx = (v) => (lx ? Math.log10(v) : v), ty = (v) => (ly ? Math.log10(v) : v);
    const X = (v) => b.l + ((tx(v) - tx(x0)) / (tx(x1) - tx(x0))) * (b.r - b.l);
    const Y = (v) => b.b - ((ty(v) - ty(y0)) / (ty(y1) - ty(y0))) * (b.b - b.t);
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = "11px " + PA.monoFont();
    ctx.fillStyle = PA.col("text-faint");
    (o.xt || []).forEach((v) => {
      const px = X(v);
      ctx.strokeStyle = PA.col("grid");
      ctx.beginPath(); ctx.moveTo(px, b.t); ctx.lineTo(px, b.b); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(o.xf ? o.xf(v) : v, px, b.b + 5);
    });
    let maxW = 0;
    (o.yt || []).forEach((v) => {
      const py = Y(v);
      maxW = Math.max(maxW, ctx.measureText(String(o.yf ? o.yf(v) : v)).width);
      ctx.strokeStyle = PA.col("grid");
      ctx.beginPath(); ctx.moveTo(b.l, py); ctx.lineTo(b.r, py); ctx.stroke();
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(o.yf ? o.yf(v) : v, b.l - 6, py);
    });
    ctx.strokeStyle = PA.col("axis");
    ctx.beginPath(); ctx.moveTo(b.l, b.t); ctx.lineTo(b.l, b.b); ctx.lineTo(b.r, b.b); ctx.stroke();
    ctx.fillStyle = PA.col("text-dim");
    ctx.font = "12px " + PA.bodyFont();
    if (o.xl) { ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(o.xl, (b.l + b.r) / 2, b.b + 22); }
    if (o.yl) { ctx.save(); ctx.translate(Math.max(8, Math.min(b.l - (o.ylOff || 40), b.l - 15 - maxW)), (b.t + b.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(o.yl, 0, 0); ctx.restore(); }
    ctx.restore();
    return { X, Y, box: b };
  };
  let fontCache = null;
  PA.bodyFont = () => (fontCache || (fontCache = [getComputedStyle(document.body).getPropertyValue("--font"), getComputedStyle(document.body).getPropertyValue("--mono")]))[0];
  PA.monoFont = () => (PA.bodyFont(), fontCache[1]);
  PA.line = (ctx, pts, color, width = 2, dash) => {
    if (!pts.length) return;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round";
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.restore();
  };
  PA.text = (ctx, s, x, y, o = {}) => {
    ctx.save();
    ctx.fillStyle = o.color || PA.col("text");
    ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? PA.monoFont() : PA.bodyFont()}`;
    ctx.textAlign = o.align || "left";
    ctx.textBaseline = o.base || "middle";
    if (o.halo) { ctx.strokeStyle = PA.col("canvas-bg"); ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.strokeText(s, x, y); } /* 선 위에 놓인 글자에 바탕색 테두리 */
    ctx.fillText(s, x, y);
    ctx.restore();
  };
  /** 글자 폭 (PA.text와 같은 글꼴 기준) */
  PA.textW = (ctx, s, o = {}) => { ctx.save(); ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? PA.monoFont() : PA.bodyFont()}`; const w = ctx.measureText(s).width; ctx.restore(); return w; };
  /** 폭 maxW에 맞춰 낱말 단위로 줄을 바꿔 쓴다. 쓴 줄 수를 돌려준다 */
  PA.wrap = (ctx, s, x, y, maxW, o = {}) => {
    const lh = o.lh || (o.size || 12) * 1.45, words = String(s).split(" "), lines = [];
    let cur = "";
    words.forEach((w) => { const t = cur ? cur + " " + w : w; if (cur && PA.textW(ctx, t, o) > maxW) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    const out = o.max ? lines.slice(0, o.max) : lines;
    const y0 = o.middle ? y - ((out.length - 1) * lh) / 2 : y;
    out.forEach((l, i) => PA.text(ctx, l, x, y0 + i * lh, o));
    return out.length;
  };
  PA.rrect = (ctx, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  /** 에이전트 노드: 원 + 라벨. role은 PA.ROLE 키 또는 CSS 변수 이름 */
  PA.node = (ctx, x, y, r, role, label, o = {}) => {
    const col = PA.rc(role);
    ctx.save();
    if (o.glow) { ctx.fillStyle = PA.alpha(col, 0.18 * o.glow); ctx.beginPath(); ctx.arc(x, y, r + 9 * o.glow, 0, 7); ctx.fill(); }
    ctx.globalAlpha = o.dim ? 0.3 : 1;
    ctx.fillStyle = PA.col("bg-elev"); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = PA.alpha(col, o.fill != null ? o.fill : 0.16); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = o.lw || 2; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke();
    ctx.restore();
    if (label != null) PA.text(ctx, label, x, y + (o.below ? r + 11 : 0), { size: o.size || 11.5, weight: 700, align: "center", color: o.dim ? PA.col("text-faint") : (o.below ? PA.col("text-dim") : PA.col("text")) });
  };
  /** 두 점 사이 화살표 (반지름만큼 줄여서) */
  PA.arrow = (ctx, x1, y1, x2, y2, color, o = {}) => {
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
  PA.hbar = (ctx, x, y, w, h, v, color, o = {}) => {
    ctx.fillStyle = PA.col("surface-2"); PA.rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = color; PA.rrect(ctx, x, y, Math.max(h, w * PA.clamp(v, 0, 1)), h, h / 2); if (v > 0) ctx.fill();
    if (o.label) PA.text(ctx, o.label, x + w + 6, y + h / 2, { size: 11, mono: true, color: PA.col("text-dim") });
  };
  /** 레이더 차트: axes=[{label, v, target}] */
  PA.radar = (ctx, cx, cy, R, axes, o = {}) => {
    const n = axes.length, ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
    ctx.save();
    for (let k = 1; k <= 4; k++) {
      ctx.strokeStyle = PA.col("grid"); ctx.beginPath();
      for (let i = 0; i <= n; i++) { const a = ang(i % n), r = (R * k) / 4; i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.stroke();
    }
    axes.forEach((ax, i) => {
      const a = ang(i);
      ctx.strokeStyle = PA.col("grid"); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
      PA.text(ctx, ax.label, cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 14), { size: 12, weight: 700, align: Math.abs(Math.cos(a)) < 0.2 ? "center" : Math.cos(a) > 0 ? "left" : "right", color: PA.col("text-dim") });
    });
    const poly = (key, color, fill, dash) => {
      ctx.beginPath();
      axes.forEach((ax, i) => { const a = ang(i), r = R * PA.clamp(ax[key], 0, 1); i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };
    if (axes[0].target != null) poly("target", PA.col("text-faint"), null, [5, 4]);
    poly("v", o.color || PA.col("accent"), PA.alpha(o.color || PA.col("accent"), 0.16));
    ctx.restore();
  };

  /** 분류 게임: 카드 [문장, 정답, 해설]를 하나씩 보여 주고 .bins 버튼으로 답한다.
      o = {root, prefix, cards, names}. #prefix-card, -fb, -bar, -o1, -o2 요소가 필요하다. */
  PA.sortGame = (o) => {
    const P = (s) => document.getElementById(o.prefix + "-" + s);
    const N = o.cards.length;
    let i = 0, score = 0, locked = false;
    function show() {
      if (i >= N) { P("card").innerHTML = `<small>완료</small><b>${score} / ${N}</b> 맞혔습니다. 다시 하려면 아무 버튼이나 누르세요.`; return; }
      P("card").innerHTML = `<small>상황 ${i + 1} / ${N}</small>${PA.esc(o.cards[i][0])}`;
    }
    PA.$$(`#${o.root} .bins button`).forEach((b) => b.addEventListener("click", () => {
      if (i >= N) { i = 0; score = 0; PA.set(o.prefix + "-o2", "0"); PA.set(o.prefix + "-o1", `0 / ${N}`); P("fb").textContent = "다시 시작합니다."; P("fb").style.removeProperty("--k"); P("bar").style.width = "0"; show(); return; }
      if (locked) return;
      const [, ans, why] = o.cards[i];
      const ok = b.dataset.v === ans;
      if (ok) score++;
      const fb = P("fb");
      fb.style.setProperty("--k", ok ? "var(--env)" : "var(--guard)");
      fb.innerHTML = `<b>${ok ? "맞았습니다" : "정답: " + o.names[ans]}</b> — ${PA.esc(why)}`;
      locked = true; i++;
      PA.set(o.prefix + "-o1", `${i} / ${N}`); PA.set(o.prefix + "-o2", String(score), score === i ? "good" : "");
      P("bar").style.width = (i / N) * 100 + "%";
      setTimeout(() => { locked = false; show(); }, 1200);
    }));
    PA.set(o.prefix + "-o1", `0 / ${N}`);
    show();
  };
  /** 재생 버튼: 누르면 step(dt)을 프레임마다 부르고, step이 false를 돌려주면 멈춘다. */
  PA.player = (btn, el, step, labels = ["▶ 재생", "❚❚ 멈춤"]) => {
    if (typeof btn === "string") btn = document.getElementById(btn);
    const lp = PA.loop(el, (dt) => { if (step(dt) === false) { lp.stop(); btn.textContent = labels[0]; } });
    btn.addEventListener("click", () => { if (lp.running) { lp.stop(); btn.textContent = labels[0]; } else { lp.start(); btn.textContent = labels[1]; } });
    return lp;
  };

  /** 시퀀스 재생기: 참여자 세로줄 사이로 화살표가 한 단계씩 나타난다.
      o = {p: id 접두사, sim: 실험 id, lanes: [[이름, 역할, 좁을 때 이름]], steps, onShow(step, i, steps)}
      steps = [{a, b, lab, k, cap, d}]  a,b=세로줄 번호(같으면 그 자리에서 하는 일), k=역할, d=문자열 또는 JSON 객체
      필요한 요소: #p-cv #p-steps #p-cap #p-data #p-prev #p-play #p-next */
  PA.sequence = (o) => {
    const $ = (s) => PA.el(o.p + "-" + s), TOP = 44, RH = o.rowH || 25;
    let S = o.steps, cur = 0, prog = 1, hold = 0;
    const cv = PA.canvas(o.p + "-cv", { height: () => TOP + 22 + S.length * RH, draw });
    function draw(c, w, h) {
      const n = o.lanes.length, X = (i) => 20 + (i + 0.5) * ((w - 30) / n);
      o.lanes.forEach(([nm, k, short], i) => {
        const hw = Math.min(86, (w - 30) / n - 4), col = PA.rc(k);
        c.fillStyle = PA.alpha(col, 0.15); PA.rrect(c, X(i) - hw / 2, 6, hw, 26, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 1; c.stroke();
        PA.text(c, hw < 70 && short ? short : nm, X(i), 19, { size: hw < 56 ? 9.5 : 11, weight: 700, align: "center" });
        c.save(); c.strokeStyle = PA.alpha(col, 0.4); c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(i), 34); c.lineTo(X(i), h - 6); c.stroke(); c.restore();
      });
      S.forEach((s, i) => {
        if (i > cur) return;
        const y = TOP + i * RH + 10, on = i === cur, x1 = X(s.a), x2 = X(s.b), col = PA.rc(s.k), f = { size: on ? 11 : 10, weight: on ? 800 : 500 };
        const tw = PA.textW(c, s.lab, f), tc = on ? PA.col("text") : PA.col("text-dim");
        PA.text(c, String(i + 1), 8, y, { size: 9.5, mono: true, color: PA.col("text-faint") });
        if (s.a === s.b) {
          c.fillStyle = PA.alpha(col, on ? 1 : 0.5); c.beginPath(); c.arc(x1, y, on ? 5.5 : 4, 0, 7); c.fill();
          const right = x1 + 11 + tw < w - 4;
          PA.text(c, s.lab, right ? x1 + 11 : x1 - 11, y, { ...f, align: right ? "left" : "right", color: tc });
          return;
        }
        const xe = PA.lerp(x1, x2, on ? PA.ease(prog) : 1);
        PA.arrow(c, x1, y + 3, xe, y + 3, PA.alpha(col, on ? 1 : 0.5), { w: on ? 2.4 : 1.4, hs: on ? 8 : 6, dash: s.dash ? [4, 3] : null });
        PA.text(c, s.lab, PA.clamp((x1 + x2) / 2, 18 + tw / 2, w - 4 - tw / 2), y - 6, { ...f, align: "center", color: tc });
      });
    }
    const bar = $("steps");
    function build() {
      bar.innerHTML = S.map((s, i) => `<button data-i="${i}" aria-label="${i + 1}단계">${i + 1}</button>`).join("");
      PA.$$("button", bar).forEach((b) => b.addEventListener("click", () => { cur = +b.dataset.i; prog = 1; show(); }));
    }
    function show() {
      const s = S[cur], kc = `var(--${PA.ROLE[s.k] || s.k})`;
      PA.$$("button", bar).forEach((b, i) => { b.classList.toggle("on", i === cur); b.classList.toggle("done", i < cur); b.style.setProperty("--k", `var(--${PA.ROLE[S[i].k] || S[i].k})`); });
      const cap = $("cap"); cap.style.setProperty("--k", kc);
      const who = s.a === s.b ? o.lanes[s.a][0] : `${o.lanes[s.a][0]} → ${o.lanes[s.b][0]}`;
      cap.innerHTML = `<b>${cur + 1}. ${PA.esc(who)}</b> ${PA.esc(s.cap)}`;
      const box = $("data");
      if (typeof s.d === "string") { box.className = "raw"; box.textContent = s.d; }
      else { box.className = "jsonbox sm"; box.innerHTML = PA.json(s.d, s.marks || []); }
      cv.redraw();
      if (o.onShow) o.onShow(s, cur, S);
    }
    $("prev").addEventListener("click", () => { cur = Math.max(0, cur - 1); prog = 1; show(); });
    $("next").addEventListener("click", () => { cur = (cur + 1) % S.length; prog = 1; show(); });
    PA.player(o.p + "-play", PA.el(o.sim), (dt) => {
      if (prog < 1) { prog = Math.min(1, prog + dt * 2.5); cv.redraw(); return; }
      hold += dt;
      if (hold > (o.hold || 2.4)) { hold = 0; if (cur >= S.length - 1) { cur = 0; prog = 1; show(); return false; } cur++; prog = 0; show(); }
    });
    build(); show();
    return { load(steps) { S = steps; cur = Math.min(cur, S.length - 1); prog = 1; build(); cv.resize(); show(); }, get cur() { return cur; }, go(i) { cur = i; prog = 1; show(); } };
  };
  /** 휴대폰 화면 조각: 알림 하나의 HTML */
  PA.noti = (o) => `<div class="noti${o.cls ? " " + o.cls : ""}"><b>${PA.esc(o.title)}</b><span class="tm">${PA.esc(o.time || "")}</span><p>${PA.esc(o.body)}</p></div>`;

  /* ---------------------------------------------------------------- shell */
  function root() { return document.body.dataset.root || ""; }
  function buildShell() {
    const r = root();
    const home = r || "./";
    const cur = document.body.dataset.chapter;
    const ch = PA.CHAPTERS.find((c) => c.slug === cur);
    const chapterHref = (c) => `${r}chapters/${c.slug}.html`;

    const top = document.createElement("header");
    top.className = "ca-top";
    top.innerHTML = `<div class="in">
      <button class="ca-iconbtn" id="ca-menu" aria-label="전체 목차 열기" aria-expanded="false">☰</button>
      <a class="ca-brand" href="${home}"><img src="${r}favicon.svg" alt="">${PA.BRAND}</a>
      ${ch ? `<span class="ca-crumb"><b>${ch.num}</b>${ch.title}</span>` : `<span class="ca-crumb">비서 · 클라우드 컴퓨터 · 신뢰</span>`}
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
      ${PA.CHAPTERS.map((c) => `<a href="${chapterHref(c)}" class="${c.slug === cur ? "cur" : ""}"><span>${c.num}</span>${c.title}</a>`).join("")}
      <h4 style="margin-top:20px">SHELF</h4><a href="${r}../"><span>↩</span>열린 실험서가로 돌아가기</a></nav>`;
    document.body.appendChild(drawer);
    const menu = PA.el("ca-menu");
    const setOpen = (v) => { drawer.classList.toggle("open", v); menu.setAttribute("aria-expanded", v); };
    menu.addEventListener("click", () => setOpen(true));
    drawer.querySelector(".scrim").addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    PA.el("ca-theme").addEventListener("click", PA.toggleTheme);

    const main = document.querySelector("main");
    if (main && !main.id) main.id = "content";
    initSearch(r);
    // 실험 제목 옆에 바로가기 링크
    PA.$$(".sim[id]").forEach((s) => {
      const h = s.querySelector(".sim-head");
      if (h && !h.querySelector(".sim-link")) h.insertAdjacentHTML("beforeend", `<a class="sim-link" href="#${s.id}" title="이 실험으로 가는 링크" aria-label="이 실험으로 가는 링크">#</a>`);
    });

    // 장 페이지: 오른쪽 목차와 이전/다음 장
    const layout = document.querySelector(".ca-layout");
    if (layout && main) {
      const secs = PA.$$("main.chapter > section[id]");
      const toc = document.createElement("aside");
      toc.className = "ca-toc";
      toc.innerHTML = "<h4>ON THIS PAGE</h4>" + secs.map((s) => {
        const h = s.querySelector("h2");
        return h ? `<a href="#${s.id}">${h.textContent.replace(/^\d+\.\d+\s*/, "")}</a>` : "";
      }).join("");
      layout.appendChild(toc);
      const links = PA.$$("a", toc);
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
        const i = PA.CHAPTERS.indexOf(ch);
        const prev = PA.CHAPTERS[i - 1], next = PA.CHAPTERS[i + 1];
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
    foot.innerHTML = `<b>${PA.BRAND}</b> · 그림과 실험으로 배우는 개인 AI 비서 · <a href="${r}../">열린 실험서가</a> · <a href="https://github.com/jsg1504/books">GitHub ↗</a><br>실험의 수치는 개념을 보이기 위한 단순화된 모형이며, 인용한 수치 외에는 특정 제품의 측정값이 아닙니다.<br>제품 정보는 2026년 12월 공개 자료 기준입니다. 제품 이름은 각 회사의 것이고, 이 책은 어느 회사의 공식 문서도 아닙니다.`;
    document.body.appendChild(foot);
  }

  /* ---------------------------------------------------------------- search */
  function initSearch(r) {
    const q = PA.el("hb-q"), box = PA.el("hb-res");
    if (!q) return;
    const items = () => {
      const ch = PA.CHAPTERS.map((c) => ({ k: "CH." + c.num, t: c.title, d: c.desc, href: `${r}chapters/${c.slug}.html` }));
      const gl = PA.GLOSSARY.map((g) => ({ k: "용어", t: g[0] + (g[1] ? " · " + g[1] : ""), d: g[2], href: `${r}chapters/${g[3]}.html` }));
      return ch.concat(gl);
    };
    const render = () => {
      const v = q.value.trim().toLowerCase();
      if (!v) { box.hidden = true; return; }
      const hit = items().filter((it) => (it.t + " " + it.d).toLowerCase().includes(v)).slice(0, 8);
      box.innerHTML = hit.length ? hit.map((it) => `<a href="${it.href}"><span>${it.k}</span><b>${PA.esc(it.t)}</b><small>${PA.esc(it.d)}</small></a>`).join("") : `<div class="none">“${PA.esc(q.value)}”에 맞는 항목이 없습니다</div>`;
      box.hidden = false;
    };
    q.addEventListener("input", render);
    q.addEventListener("focus", render);
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = box.querySelector("a"); if (a) location.href = a.href; } if (e.key === "Escape") { q.value = ""; render(); q.blur(); } });
    document.addEventListener("click", (e) => { if (!e.target.closest(".hb-search")) box.hidden = true; });
  }

  function initQuiz() {
    PA.$$(".quiz").forEach((quiz) => {
      const qs = PA.$$(".quiz-q", quiz);
      let score = 0, answered = 0;
      const sc = document.createElement("div");
      sc.className = "quiz-score";
      sc.textContent = `0 / ${qs.length}`;
      quiz.appendChild(sc);
      qs.forEach((q) => {
        PA.$$(".opt", q).forEach((b) => b.addEventListener("click", () => {
          if (q.classList.contains("done")) return;
          q.classList.add("done");
          const ok = b.hasAttribute("data-correct");
          PA.$$(".opt", q).forEach((o) => { if (o.hasAttribute("data-correct")) o.classList.add("right"); });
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
    PA.$$("figure.diagram").forEach((f) => {
      const g = f.querySelector(":scope > svg");
      if (!g) return;
      const box = document.createElement("div");
      box.className = "pan";
      g.before(box);
      box.append(g);
      f.classList.add("panned");
      follow(box);
    });
    PA.$$(".scroll-x").forEach((b) => { b.classList.add("pan"); follow(b); });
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
