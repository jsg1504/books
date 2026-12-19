/* ==========================================================================
   HandshakeBook 공통 스크립트
   - 사이트 뼈대(상단 바, 목차, 이전/다음 장, 검색), 퀴즈 채점, 캔버스·수학 도우미
   - 시퀀스 재생기(HS.sequence), 값 풍선(HS.tip), HTTP 메시지(HS.http), 점검표(HS.checks)
   - 규격대로 움직이는 작은 구현: JSON-RPC(HS.rpc), SSE(HS.sse), JSON Patch(HS.patch), JCS(HS.jcs), 서명(HS.keys, HS.jws)
   - 전역 네임스페이스: window.HS (head에서 로드하므로 본문 스크립트에서 바로 쓸 수 있다)
   ========================================================================== */
(function () {
  "use strict";
  const HS = (window.HS = {});

  HS.CHAPTERS = [
    { slug: "stack", num: "01", title: "에이전트는 누구와 말하는가: 층 지도", desc: "도구, 다른 에이전트, 화면, 에디터, 가게, 지갑. 상대가 바뀌면 규약도 바뀐다. 출장 예약 한 건을 따라가며 여섯 층의 지도를 그린다.", tags: ["anim", "sim", "game"] },
    { slug: "message", num: "02", title: "메시지의 뼈대: JSON-RPC와 전송로", desc: "거의 모든 규약이 같은 뼈대를 쓴다. 요청과 응답을 번호로 짝짓고, 잘려 온 스트림을 이어 붙이고, 판이 다른 둘을 말하게 한다.", tags: ["sim", "game"] },
    { slug: "mcp", num: "03", title: "MCP: 도구를 꽂는 자리", desc: "도구, 자원, 프롬프트는 저마다 쥐는 사람이 다르다. 요청 한 통을 손으로 조립하고, 브라우저 안의 작은 서버에 직접 보내 본다.", tags: ["sim", "game"] },
    { slug: "stateless", num: "04", title: "악수를 없앤 MCP: 무상태와 손잡이", desc: "2026년 7월, MCP는 접속 초기의 악수를 없앴다. 기억하지 않는 서버가 장바구니를 이어 가는 법, 되묻는 법, 캐시하는 법.", tags: ["sim", "anim"] },
    { slug: "a2a", num: "05", title: "A2A: 속을 모르는 상대에게 일 맡기기", desc: "명함을 읽고, 일을 맡기고, 여덟 가지 상태를 따라가고, 결과물을 받는다. 오래 걸리는 일의 소식을 듣는 세 가지 방법.", tags: ["sim", "game", "anim"] },
    { slug: "discover", num: "06", title: "발견과 신원: 처음 만난 상대 믿기", desc: "상대의 주소는 어디서 얻고, 명함이 진짜인지는 어떻게 알까. 순서가 달라도 같은 서명을 브라우저에서 직접 만들고 깨뜨린다.", tags: ["anim", "sim", "game"] },
    { slug: "screen", num: "07", title: "화면으로: AG-UI, A2UI, MCP Apps", desc: "에이전트의 일을 화면에 흘려보내는 이벤트, 코드 대신 선언으로 그리는 화면, 울타리 안에서 도는 앱. 셋을 모두 직접 돌려 본다.", tags: ["anim", "sim"] },
    { slug: "editor", num: "08", title: "에디터로: Agent Client Protocol", desc: "코딩 에이전트가 어느 에디터에서나 일하게 하는 규약. 한 턴에 오가는 편지, 허락을 구하는 순간, 실측한 한 턴의 길이.", tags: ["anim", "game", "sim"] },
    { slug: "commerce", num: "09", title: "가게와 말하기: ACP와 UCP", desc: "계산대는 상태 기계다. 서로 할 수 있는 일의 교집합을 찾고, 한도가 걸린 결제 토큰을 건네고, 세 가지 ACP를 구별한다.", tags: ["sim", "game"] },
    { slug: "pay", num: "10", title: "돈을 옮기는 규약: AP2, x402, 카드망", desc: "402라는 오래된 숫자가 계산대가 되는 과정, 열린 위임장과 닫힌 위임장, 필요한 칸만 보여 주는 증명서, 사용량 숫자를 의심하는 법.", tags: ["sim", "viz"] },
    { slug: "trust", num: "11", title: "경계를 넘을 때: 규약의 위험과 방어", desc: "승인한 뒤에 바뀐 도구, 남의 토큰, 안쪽을 가리키는 웹훅, 따로는 안전해도 함께 쓰면 생기는 구멍. 막는 장치를 직접 만든다.", tags: ["sim", "game"] },
    { slug: "design", num: "12", title: "함께 쓰기: 고르고, 옮기고, 설계하기", desc: "기록만 보고 규약을 알아맞히고, 옛 요청을 새 판으로 고치고, 지금 채택할지 따져 본 뒤, 나만의 규약 층을 쌓는다. 용어집과 종합 퀴즈.", tags: ["game", "sim"] },
  ];

  /* 용어집: [용어, 영어, 설명, 장slug]. 마지막 장의 용어집과 상단 검색이 함께 쓴다 */
  HS.GLOSSARY = [
    ["프로토콜", "protocol", "서로 다른 프로그램이 말을 주고받기 위해 미리 정한 약속. 규약이라고도 한다", "stack"],
    ["AAIF", "Agentic AI Foundation", "리눅스 재단 아래에서 MCP, A2A 같은 에이전트 규약을 맡아 관리하는 재단", "stack"],
    ["JSON-RPC", "JSON Remote Procedure Call", "부탁과 답을 JSON 한 덩어리로 적는 짧은 규격. 많은 에이전트 규약의 뼈대다", "message"],
    ["표준 입출력", "stdio", "한 컴퓨터 안의 두 프로그램이 글자를 흘려 주고받는 길", "message"],
    ["SSE", "Server-Sent Events", "HTTP 연결을 열어 둔 채 서버가 사건을 차례로 흘려보내는 방식", "message"],
    ["알림", "notification", "번호가 없어 답이 오지 않는 편지", "message"],
    ["MCP", "Model Context Protocol", "에이전트에 도구, 자원, 프롬프트를 꽂는 규약", "mcp"],
    ["호스트", "host", "사람이 쓰는 에이전트 앱. 무엇을 모델에게 보일지 정한다", "mcp"],
    ["클라이언트", "client", "호스트 안에서 서버 하나와 말하는 부품", "mcp"],
    ["서버", "server", "도구와 자료를 내놓는 쪽", "mcp"],
    ["도구", "tool", "모델이 판단해 부르는 기능", "mcp"],
    ["자원", "resource", "앱이 골라 붙이는 읽을거리", "mcp"],
    ["프롬프트", "prompt", "사람이 눌러 쓰는 미리 짠 부탁", "mcp"],
    ["세션", "session", "두 프로그램이 서로를 기억하며 이어 가는 대화 한 묶음", "stateless"],
    ["무상태", "stateless", "지난 대화를 기억하지 않아도 편지 한 통만으로 답할 수 있는 성질", "stateless"],
    ["손잡이", "handle", "서버가 간직한 것을 가리키는 이름표. 다음 부름에서 인자로 넘긴다", "stateless"],
    ["MRTR", "Multi Round-Trip Requests", "되물을 것이 있으면 답으로 돌려주고, 답을 채워 다시 부르게 하는 MCP의 방식", "stateless"],
    ["TTL", "time to live", "받은 내용을 새로 묻지 않고 믿어도 좋은 시간", "stateless"],
    ["A2A", "Agent2Agent Protocol", "주인이 다른 에이전트끼리 일을 맡기고 결과를 받는 규약", "a2a"],
    ["불투명한 실행", "opaque execution", "속의 생각과 도구를 보여 주지 않고 함께 일하는 원칙", "a2a"],
    ["명함", "Agent Card", "에이전트의 이름, 주소, 할 줄 아는 일을 적은 JSON 한 장", "a2a"],
    ["작업", "task", "맡긴 일 하나. 번호와 상태를 가진다", "a2a"],
    ["메시지", "message", "작업을 두고 오가는 말. 결과물을 담는 곳이 아니다", "a2a"],
    ["산출물", "artifact", "작업의 결과물. 작업에 붙어 남는다", "a2a"],
    ["폴링", "polling", "다 됐는지 일정한 간격으로 물어보는 방법", "a2a"],
    ["웹훅", "webhook", "끝나면 이 주소로 알려 달라고 맡겨 두는 방법", "a2a"],
    ["발견", "discovery", "말을 걸기 전에 상대를 찾고 주소와 할 줄 아는 일을 알아내는 일", "discover"],
    ["well-known 주소", "well-known URI", "도메인마다 같은 자리에 두기로 약속한 파일의 주소", "discover"],
    ["DNS", "Domain Name System", "이름을 서버의 주소로 바꿔 주는 인터넷의 이름표", "discover"],
    ["정규화", "canonicalization", "뜻이 같은 글을 한 가지 모양으로 다듬는 일. 서명하기 전에 한다", "discover"],
    ["Web Bot Auth", "", "에이전트가 보내는 HTTP 요청에 서명해 자기를 밝히는 방법. IETF 초안", "discover"],
    ["AG-UI", "Agent User Interaction Protocol", "에이전트의 진행을 이벤트로 앱에 흘려보내는 규약", "screen"],
    ["이벤트", "event", "방금 일어난 일 하나를 알리는 작은 편지", "screen"],
    ["스냅숏", "snapshot", "상태를 통째로 보내 갈아 끼우는 것", "screen"],
    ["델타", "delta", "상태에서 바뀐 곳만 보내는 것", "screen"],
    ["JSON Patch", "RFC 6902", "JSON을 고치는 명령을 차례로 적는 표준 형식", "screen"],
    ["A2UI", "Agent to UI", "그릴 화면을 부품 목록으로 적어 보내는 규약", "screen"],
    ["부품 목록", "catalog", "에이전트가 쓸 수 있는 화면 부품을 미리 정한 목록", "screen"],
    ["MCP Apps", "SEP-1865", "MCP 도구에 작은 화면을 달아 대화 안에서 돌리는 확장", "screen"],
    ["샌드박스", "sandbox", "남의 코드가 바깥을 만지지 못하게 가두는 틀", "screen"],
    ["Agent Client Protocol", "ACP", "에디터와 코딩 에이전트가 말하는 규약. Zed와 JetBrains가 함께 운영한다", "editor"],
    ["턴", "prompt turn", "사람이 말하고 에이전트가 다 마칠 때까지의 한 바퀴", "editor"],
    ["허락 요청", "permission request", "위험한 일을 하기 전에 사람의 뜻을 묻는 편지", "editor"],
    ["Agentic Commerce Protocol", "ACP", "에이전트가 가게의 계산대와 말하는 규약. OpenAI와 Stripe가 시작했다", "commerce"],
    ["UCP", "Universal Commerce Protocol", "상품 찾기부터 주문 뒤까지를 다루는 가게 규약. 구글과 유통사들이 시작했다", "commerce"],
    ["상태 기계", "state machine", "정해진 상태와 옮겨 가는 길만 있는 장치", "commerce"],
    ["능력", "capability", "상대와 맞춰 보고 켜는 기능 하나. 이름과 판이 있다", "commerce"],
    ["한도", "allowance", "결제 토큰에 묶인 금액, 횟수, 가게, 기한", "commerce"],
    ["멱등키", "idempotency key", "같은 요청을 다시 보내도 한 번만 일어나게 하는 표", "commerce"],
    ["x402", "HTTP 402 payments", "402 응답으로 값을 알리고 서명을 단 요청으로 돈을 받는 규약", "pay"],
    ["퍼실리테이터", "facilitator", "서명을 확인하고 돈 옮기는 일을 대신하는 곳", "pay"],
    ["위임장", "mandate", "사람의 허락을 서명으로 남긴 글. 열림은 조건, 닫힘은 정해진 거래 하나", "pay"],
    ["선택 공개", "selective disclosure", "서명을 깨지 않고 보여 줄 칸만 건네는 방법. SD-JWT, RFC 9901", "pay"],
    ["러그 풀", "rug pull", "승인을 받은 뒤에 도구의 정의를 몰래 바꾸는 일", "trust"],
    ["받는 쪽", "audience, aud", "토큰을 어느 서버에 쓰라고 주었는지 적은 칸", "trust"],
    ["SSRF", "server-side request forgery", "서버를 속여 안쪽 망으로 요청을 보내게 하는 일", "trust"],
    ["어댑터", "adapter", "규약의 말과 내 말을 옮겨 적는 얇은 층. 판이 바뀌면 이곳만 고친다", "design"],
  ];
  HS.BRAND = "HandshakeBook";

  /* ---------------------------------------------------------------- theme */
  const THEME_KEY = "handshakebook-theme";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.dataset.theme = saved;
  } catch (e) { /* storage blocked */ }
  const themeCbs = [];
  let colorCache = null;
  HS.onTheme = (cb) => themeCbs.push(cb);
  function themeChanged() { colorCache = null; themeCbs.forEach((cb) => { try { cb(); } catch (e) { console.error(e); } }); }
  HS.isDark = () => {
    const t = document.documentElement.dataset.theme;
    if (t) return t === "dark";
    return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  };
  HS.toggleTheme = () => {
    const next = HS.isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    themeChanged();
  };
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", themeChanged);
  /* 웹폰트가 늦게 도착하면 캔버스 글자를 새 글꼴로 다시 그린다 */
  if (document.fonts && document.fonts.addEventListener) { let t = 0; document.fonts.addEventListener("loadingdone", () => { clearTimeout(t); t = setTimeout(themeChanged, 60); }); }

  /** CSS 변수 색을 읽는다. HS.col("accent") 또는 HS.col("--accent") */
  HS.col = (name) => {
    if (!colorCache) colorCache = {};
    const key = name.startsWith("--") ? name : "--" + name;
    if (!(key in colorCache)) colorCache[key] = getComputedStyle(document.documentElement).getPropertyValue(key).trim() || "#888888";
    return colorCache[key];
  };
  /** 색에 투명도를 준다 (#rrggbb만) */
  HS.alpha = (hex, a) => {
    const h = String(hex).replace("#", "");
    if (h.length !== 6) return hex;
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  };
  /* 색 언어: 역할 이름 → CSS 변수. 첫 화면의 .colorlang, css 첫머리 주석과 같은 짝이다 */
  HS.ROLE = { agent: "accent", client: "accent", me: "accent-2", human: "accent-2", svc: "ctx", server: "ctx", mcp: "ctx", peer: "tool", a2a: "tool", mem: "state", handle: "state", ok: "env", pass: "env", risk: "guard", deny: "guard", net: "user", wait: "user" };
  HS.rc = (role) => HS.col(HS.ROLE[role] || role);

  /* ---------------------------------------------------------------- math */
  HS.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  HS.lerp = (a, b, t) => a + (b - a) * t;
  HS.rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  HS.fmt = (v, d = 0) => {
    if (!isFinite(v)) return "—";
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  HS.si = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M";
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K";
    return String(Math.round(v));
  };
  HS.pct = (v, d = 0) => (isFinite(v) ? (v * 100).toFixed(d) + "%" : "—");
  HS.ease = (x) => { x = HS.clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
  HS.normal = (r) => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  HS.sigmoid = (x) => 1 / (1 + Math.exp(-x));
  /** 표준정규 누적분포 (Abramowitz–Stegun 근사) */
  HS.ncdf = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  HS.npdf = (x, m = 0, sd = 1) => Math.exp(-((x - m) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
  /** 평균 m인 푸아송 난수 */
  HS.poisson = (r, m) => { const L = Math.exp(-m); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
  /** 다음 도착까지의 시간 (비율 lam인 지수분포) */
  HS.expo = (r, lam) => -Math.log(1 - r()) / lam;
  HS.mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
  HS.quant = (a, q) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : NaN; };
  /** 하루 중 시각(시간 단위 실수)을 07:30 꼴로 */
  HS.hm = (h) => { const m = Math.round(h * 60), x = ((m % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0"); };
  HS.won = (v) => Math.round(v).toLocaleString("ko-KR") + "원";
  HS.usd = (v) => (v >= 100 ? "$" + v.toFixed(0) : v >= 1 ? "$" + v.toFixed(2) : "$" + v.toFixed(v >= 0.1 ? 2 : 3));
  HS.ms = (s) => (s >= 10 ? s.toFixed(1) + " s" : s >= 1 ? s.toFixed(2) + " s" : (s * 1000).toFixed(s * 1000 >= 100 ? 0 : 1) + " ms");
  /** JSON 문자열을 색칠한 HTML로. marks: 강조할 키 이름 배열 */
  HS.hl = (src, marks = []) => {
    const re = /"(?:[^"\\]|\\.)*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    let out = "", last = 0, m;
    while ((m = re.exec(src))) {
      out += HS.esc(src.slice(last, m.index));
      const t = m[0];
      let cls;
      if (t[0] === '"') { if (m[1]) { const k = JSON.parse(t.slice(0, t.length - m[1].length)); out += `<span class="k${marks.includes(k) ? " chg" : ""}">${HS.esc(t.slice(0, t.length - m[1].length))}</span>${m[1]}`; last = re.lastIndex; continue; } cls = "s"; }
      else if (t === "true" || t === "null") cls = "t"; else if (t === "false") cls = "f"; else cls = "n";
      out += `<span class="${cls}">${HS.esc(t)}</span>`;
      last = re.lastIndex;
    }
    return out + HS.esc(src.slice(last));
  };
  /** JSON을 짧게 접어 쓴다. 한 줄(W글자)에 들어가는 안쪽 배열과 객체는 펼치지 않는다 */
  HS.pack = (v, W = 44) => {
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
  HS.json = (o, marks) => HS.hl(HS.pack(o), marks);
  /** 글 상자의 키를 내용에 맞춘다. 값을 코드로 바꾼 뒤에도 부른다(아래가 조용히 숨지 않게) */
  HS.grow = (ta) => {
    const fit = () => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 4 + "px"; };
    if (!ta.dataset.grow) { ta.dataset.grow = "1"; ta.style.overflowY = "hidden"; ta.style.resize = "none"; ta.addEventListener("input", fit); let w = 0; new ResizeObserver(() => { if (ta.clientWidth !== w) { w = ta.clientWidth; fit(); } }).observe(ta); if (document.fonts) document.fonts.ready.then(fit); }
    fit();
  };
  /** 장난감 토크나이저: 공백을 앞에 붙인 단어 조각, 한글은 두 글자씩, 구두점은 하나씩 */
  HS.toyTok = (s) => {
    const out = [];
    const re = /(\s?[A-Za-z]{1,6})|(\s?[가-힣]{1,2})|(\s?\d{1,3})|(\s+)|([^\sA-Za-z가-힣\d])/g;
    let m; while ((m = re.exec(s))) out.push(m[0]);
    return out;
  };

  /* ---------------------------------------------------------------- DOM */
  HS.$ = (s, r = document) => r.querySelector(s);
  HS.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  HS.el = (id) => document.getElementById(id);
  HS.val = (id) => +document.getElementById(id).value;
  HS.set = (id, txt, cls) => {
    const e = document.getElementById(id);
    if (!e) return;
    e.textContent = txt;
    if (cls !== undefined) { e.classList.remove("good", "bad", "warn"); if (cls) e.classList.add(cls); }
  };
  HS.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  /** range 입력들을 render에 연결하고, id+"-out" output에 값을 표시한다. */
  HS.wire = (ids, fn, fmts = {}) => {
    const up = () => {
      ids.forEach((id) => {
        const o = document.getElementById(id + "-out");
        if (o) o.textContent = fmts[id] ? fmts[id](HS.val(id)) : document.getElementById(id).value;
      });
      fn();
    };
    ids.forEach((id) => document.getElementById(id).addEventListener("input", up));
    up();
    return up;
  };
  /** .seg 버튼 묶음. data-v 값을 콜백에 넘긴다. */
  HS.seg = (id, cb) => {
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
  HS.canvas = (canvas, opts = {}) => {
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
    HS.onTheme(st.redraw);
    /** 클릭 좌표(CSS px) */
    st.on = (type, fn) => canvas.addEventListener(type, (e) => { const r = canvas.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top, e); });
    return st;
  };
  /** 캔버스 위 값 풍선. probe(x, y)가 {x, y, html}을 주면 보이고 null이면 숨는다. st.hover에 결과를 남긴다 */
  HS.tip = (st, probe) => {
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
      t.style.left = HS.clamp(h.x + 12 + tw > st.w ? h.x - tw - 12 : h.x + 12, 2, Math.max(2, st.w - tw - 2)) + "px";
      t.style.top = HS.clamp(h.y - th - 10, 2, Math.max(2, st.h - th - 2)) + "px";
    };
    st.canvas.addEventListener("pointermove", move);
    st.canvas.addEventListener("pointerdown", move);
    st.canvas.addEventListener("pointerleave", hide);
  };
  /** 보이는 동안만 도는 애니메이션 루프 */
  HS.loop = (el, fn) => {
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
  HS.reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** 축과 격자. 반환값 {X,Y,box} */
  HS.axes = (ctx, o) => {
    const b = o.box; // {l,t,r,b} 픽셀 경계
    const [x0, x1] = o.x, [y0, y1] = o.y;
    const lx = o.logx, ly = o.logy;
    const tx = (v) => (lx ? Math.log10(v) : v), ty = (v) => (ly ? Math.log10(v) : v);
    const X = (v) => b.l + ((tx(v) - tx(x0)) / (tx(x1) - tx(x0))) * (b.r - b.l);
    const Y = (v) => b.b - ((ty(v) - ty(y0)) / (ty(y1) - ty(y0))) * (b.b - b.t);
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = "11px " + HS.monoFont();
    ctx.fillStyle = HS.col("text-faint");
    (o.xt || []).forEach((v) => {
      const px = X(v);
      ctx.strokeStyle = HS.col("grid");
      ctx.beginPath(); ctx.moveTo(px, b.t); ctx.lineTo(px, b.b); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(o.xf ? o.xf(v) : v, px, b.b + 5);
    });
    let maxW = 0;
    (o.yt || []).forEach((v) => {
      const py = Y(v);
      maxW = Math.max(maxW, ctx.measureText(String(o.yf ? o.yf(v) : v)).width);
      ctx.strokeStyle = HS.col("grid");
      ctx.beginPath(); ctx.moveTo(b.l, py); ctx.lineTo(b.r, py); ctx.stroke();
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(o.yf ? o.yf(v) : v, b.l - 6, py);
    });
    ctx.strokeStyle = HS.col("axis");
    ctx.beginPath(); ctx.moveTo(b.l, b.t); ctx.lineTo(b.l, b.b); ctx.lineTo(b.r, b.b); ctx.stroke();
    ctx.fillStyle = HS.col("text-dim");
    ctx.font = "12px " + HS.bodyFont();
    if (o.xl) { ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(o.xl, (b.l + b.r) / 2, b.b + 22); }
    if (o.yl) { ctx.save(); ctx.translate(Math.max(8, Math.min(b.l - (o.ylOff || 40), b.l - 15 - maxW)), (b.t + b.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(o.yl, 0, 0); ctx.restore(); }
    ctx.restore();
    return { X, Y, box: b };
  };
  let fontCache = null;
  HS.bodyFont = () => (fontCache || (fontCache = [getComputedStyle(document.body).getPropertyValue("--font"), getComputedStyle(document.body).getPropertyValue("--mono")]))[0];
  HS.monoFont = () => (HS.bodyFont(), fontCache[1]);
  HS.line = (ctx, pts, color, width = 2, dash) => {
    if (!pts.length) return;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round";
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.restore();
  };
  HS.text = (ctx, s, x, y, o = {}) => {
    ctx.save();
    ctx.fillStyle = o.color || HS.col("text");
    ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? HS.monoFont() : HS.bodyFont()}`;
    ctx.textAlign = o.align || "left";
    ctx.textBaseline = o.base || "middle";
    if (o.halo) { ctx.strokeStyle = HS.col("canvas-bg"); ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.strokeText(s, x, y); } /* 선 위에 놓인 글자에 바탕색 테두리 */
    ctx.fillText(s, x, y);
    ctx.restore();
  };
  /** 글자 폭 (HS.text와 같은 글꼴 기준) */
  HS.textW = (ctx, s, o = {}) => { ctx.save(); ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? HS.monoFont() : HS.bodyFont()}`; const w = ctx.measureText(s).width; ctx.restore(); return w; };
  /** 폭 maxW에 맞춰 낱말 단위로 줄을 바꿔 쓴다. 쓴 줄 수를 돌려준다 */
  HS.wrap = (ctx, s, x, y, maxW, o = {}) => {
    const lh = o.lh || (o.size || 12) * 1.45, words = String(s).split(" "), lines = [];
    let cur = "";
    words.forEach((w) => { const t = cur ? cur + " " + w : w; if (cur && HS.textW(ctx, t, o) > maxW) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    const out = o.max ? lines.slice(0, o.max) : lines;
    const y0 = o.middle ? y - ((out.length - 1) * lh) / 2 : y;
    out.forEach((l, i) => HS.text(ctx, l, x, y0 + i * lh, o));
    return out.length;
  };
  HS.rrect = (ctx, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  /** 에이전트 노드: 원 + 라벨. role은 HS.ROLE 키 또는 CSS 변수 이름 */
  HS.node = (ctx, x, y, r, role, label, o = {}) => {
    const col = HS.rc(role);
    ctx.save();
    if (o.glow) { ctx.fillStyle = HS.alpha(col, 0.18 * o.glow); ctx.beginPath(); ctx.arc(x, y, r + 9 * o.glow, 0, 7); ctx.fill(); }
    ctx.globalAlpha = o.dim ? 0.3 : 1;
    ctx.fillStyle = HS.col("bg-elev"); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = HS.alpha(col, o.fill != null ? o.fill : 0.16); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = o.lw || 2; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke();
    ctx.restore();
    if (label != null) HS.text(ctx, label, x, y + (o.below ? r + 11 : 0), { size: o.size || 11.5, weight: 700, align: "center", color: o.dim ? HS.col("text-faint") : (o.below ? HS.col("text-dim") : HS.col("text")) });
  };
  /** 두 점 사이 화살표 (반지름만큼 줄여서) */
  HS.arrow = (ctx, x1, y1, x2, y2, color, o = {}) => {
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
  HS.hbar = (ctx, x, y, w, h, v, color, o = {}) => {
    ctx.fillStyle = HS.col("surface-2"); HS.rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = color; HS.rrect(ctx, x, y, Math.max(h, w * HS.clamp(v, 0, 1)), h, h / 2); if (v > 0) ctx.fill();
    if (o.label) HS.text(ctx, o.label, x + w + 6, y + h / 2, { size: 11, mono: true, color: HS.col("text-dim") });
  };
  /** 레이더 차트: axes=[{label, v, target}] */
  HS.radar = (ctx, cx, cy, R, axes, o = {}) => {
    const n = axes.length, ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
    ctx.save();
    for (let k = 1; k <= 4; k++) {
      ctx.strokeStyle = HS.col("grid"); ctx.beginPath();
      for (let i = 0; i <= n; i++) { const a = ang(i % n), r = (R * k) / 4; i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.stroke();
    }
    axes.forEach((ax, i) => {
      const a = ang(i);
      ctx.strokeStyle = HS.col("grid"); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
      HS.text(ctx, ax.label, cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 14), { size: 12, weight: 700, align: Math.abs(Math.cos(a)) < 0.2 ? "center" : Math.cos(a) > 0 ? "left" : "right", color: HS.col("text-dim") });
    });
    const poly = (key, color, fill, dash) => {
      ctx.beginPath();
      axes.forEach((ax, i) => { const a = ang(i), r = R * HS.clamp(ax[key], 0, 1); i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };
    if (axes[0].target != null) poly("target", HS.col("text-faint"), null, [5, 4]);
    poly("v", o.color || HS.col("accent"), HS.alpha(o.color || HS.col("accent"), 0.16));
    ctx.restore();
  };

  /** 분류 게임: 카드 [문장, 정답, 해설]를 하나씩 보여 주고 .bins 버튼으로 답한다.
      o = {root, prefix, cards, names}. #prefix-card, -fb, -bar, -o1, -o2 요소가 필요하다. */
  HS.sortGame = (o) => {
    const P = (s) => document.getElementById(o.prefix + "-" + s);
    const N = o.cards.length;
    let i = 0, score = 0, locked = false;
    function show() {
      if (i >= N) { P("card").innerHTML = `<small>완료</small><b>${score} / ${N}</b> 맞혔습니다. 다시 하려면 아무 버튼이나 누르세요.`; return; }
      P("card").innerHTML = `<small>상황 ${i + 1} / ${N}</small>${HS.esc(o.cards[i][0])}`;
    }
    HS.$$(`#${o.root} .bins button`).forEach((b) => b.addEventListener("click", () => {
      if (i >= N) { i = 0; score = 0; HS.set(o.prefix + "-o2", "0"); HS.set(o.prefix + "-o1", `0 / ${N}`); P("fb").textContent = "다시 시작합니다."; P("fb").style.removeProperty("--k"); P("bar").style.width = "0"; show(); return; }
      if (locked) return;
      const [, ans, why] = o.cards[i];
      const ok = b.dataset.v === ans;
      if (ok) score++;
      const fb = P("fb");
      fb.style.setProperty("--k", ok ? "var(--env)" : "var(--guard)");
      fb.innerHTML = `<b>${ok ? "맞았습니다" : "정답: " + o.names[ans]}</b> — ${HS.esc(why)}`;
      locked = true; i++;
      HS.set(o.prefix + "-o1", `${i} / ${N}`); HS.set(o.prefix + "-o2", String(score), score === i ? "good" : "");
      P("bar").style.width = (i / N) * 100 + "%";
      setTimeout(() => { locked = false; show(); }, 1200);
    }));
    HS.set(o.prefix + "-o1", `0 / ${N}`);
    show();
  };
  /** 재생 버튼: 누르면 step(dt)을 프레임마다 부르고, step이 false를 돌려주면 멈춘다. */
  HS.player = (btn, el, step, labels = ["▶ 재생", "❚❚ 멈춤"]) => {
    if (typeof btn === "string") btn = document.getElementById(btn);
    const lp = HS.loop(el, (dt) => { if (step(dt) === false) { lp.stop(); btn.textContent = labels[0]; } });
    btn.addEventListener("click", () => { if (lp.running) { lp.stop(); btn.textContent = labels[0]; } else { lp.start(); btn.textContent = labels[1]; } });
    return lp;
  };

  /** 시퀀스 재생기: 참여자 세로줄 사이로 화살표가 한 단계씩 나타난다.
      o = {p: id 접두사, sim: 실험 id, lanes: [[이름, 역할, 좁을 때 이름]], steps, onShow(step, i, steps)}
      steps = [{a, b, lab, k, cap, d}]  a,b=세로줄 번호(같으면 그 자리에서 하는 일), k=역할, d=문자열 또는 JSON 객체, h=HS.http가 만든 HTTP 편지
      필요한 요소: #p-cv #p-steps #p-cap #p-data #p-prev #p-play #p-next */
  HS.sequence = (o) => {
    const $ = (s) => HS.el(o.p + "-" + s), TOP = 44, RH = o.rowH || 25;
    let S = o.steps, cur = 0, prog = 1, hold = 0;
    const cv = HS.canvas(o.p + "-cv", { height: () => TOP + 22 + S.length * RH, draw });
    function draw(c, w, h) {
      const n = o.lanes.length, X = (i) => 20 + (i + 0.5) * ((w - 30) / n);
      o.lanes.forEach(([nm, k, short], i) => {
        const hw = Math.min(86, (w - 30) / n - 4), col = HS.rc(k);
        c.fillStyle = HS.alpha(col, 0.15); HS.rrect(c, X(i) - hw / 2, 6, hw, 26, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 1; c.stroke();
        HS.text(c, hw < 70 && short ? short : nm, X(i), 19, { size: hw < 56 ? 9.5 : 11, weight: 700, align: "center" });
        c.save(); c.strokeStyle = HS.alpha(col, 0.4); c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(i), 34); c.lineTo(X(i), h - 6); c.stroke(); c.restore();
      });
      S.forEach((s, i) => {
        if (i > cur) return;
        const y = TOP + i * RH + 10, on = i === cur, x1 = X(s.a), x2 = X(s.b), col = HS.rc(s.k), f = { size: on ? 11 : 10, weight: on ? 800 : 500 };
        const tw = HS.textW(c, s.lab, f), tc = on ? HS.col("text") : HS.col("text-dim");
        HS.text(c, String(i + 1), 8, y, { size: 9.5, mono: true, color: HS.col("text-faint") });
        if (s.a === s.b) {
          c.fillStyle = HS.alpha(col, on ? 1 : 0.5); c.beginPath(); c.arc(x1, y, on ? 5.5 : 4, 0, 7); c.fill();
          const right = x1 + 11 + tw < w - 4;
          HS.text(c, s.lab, right ? x1 + 11 : x1 - 11, y, { ...f, align: right ? "left" : "right", color: tc });
          return;
        }
        const xe = HS.lerp(x1, x2, on ? HS.ease(prog) : 1);
        HS.arrow(c, x1, y + 3, xe, y + 3, HS.alpha(col, on ? 1 : 0.5), { w: on ? 2.4 : 1.4, hs: on ? 8 : 6, dash: s.dash ? [4, 3] : null });
        HS.text(c, s.lab, HS.clamp((x1 + x2) / 2, 18 + tw / 2, w - 4 - tw / 2), y - 6, { ...f, align: "center", color: tc });
      });
    }
    const bar = $("steps");
    function build() {
      bar.innerHTML = S.map((s, i) => `<button data-i="${i}" aria-label="${i + 1}단계">${i + 1}</button>`).join("");
      HS.$$("button", bar).forEach((b) => b.addEventListener("click", () => { cur = +b.dataset.i; prog = 1; show(); }));
    }
    function show() {
      const s = S[cur], kc = `var(--${HS.ROLE[s.k] || s.k})`;
      HS.$$("button", bar).forEach((b, i) => { b.classList.toggle("on", i === cur); b.classList.toggle("done", i < cur); b.style.setProperty("--k", `var(--${HS.ROLE[S[i].k] || S[i].k})`); });
      const cap = $("cap"); cap.style.setProperty("--k", kc);
      const who = s.a === s.b ? o.lanes[s.a][0] : `${o.lanes[s.a][0]} → ${o.lanes[s.b][0]}`;
      cap.innerHTML = `<b>${cur + 1}. ${HS.esc(who)}</b> ${HS.esc(s.cap)}`;
      const box = $("data");
      if (s.h) { box.className = ""; box.innerHTML = s.h; }
      else if (typeof s.d === "string") { box.className = "raw"; box.textContent = s.d; }
      else { box.className = "jsonbox sm"; box.innerHTML = HS.json(s.d, s.marks || []); }
      cv.redraw();
      if (o.onShow) o.onShow(s, cur, S);
    }
    $("prev").addEventListener("click", () => { cur = Math.max(0, cur - 1); prog = 1; show(); });
    $("next").addEventListener("click", () => { cur = (cur + 1) % S.length; prog = 1; show(); });
    HS.player(o.p + "-play", HS.el(o.sim), (dt) => {
      if (prog < 1) { prog = Math.min(1, prog + dt * 2.5); cv.redraw(); return; }
      hold += dt;
      if (hold > (o.hold || 2.4)) { hold = 0; if (cur >= S.length - 1) { cur = 0; prog = 1; show(); return false; } cur++; prog = 0; show(); }
    });
    build(); show();
    return { load(steps) { S = steps; cur = Math.min(cur, S.length - 1); prog = 1; build(); cv.resize(); show(); }, get cur() { return cur; }, go(i) { cur = i; prog = 1; show(); } };
  };

  /* ---------------------------------------------------------------- 규약 부품 */
  /** HTTP 메시지 한 통을 HTML로. o = {line, headers: {이름: 값}, body(객체·문자열), marks: 강조할 키, hm: {머리 이름: "chg"|"bad"}, k: 역할} */
  HS.http = (o) => {
    const k = o.k ? ` style="--k:var(--${HS.ROLE[o.k] || o.k})"` : "";
    const hd = Object.entries(o.headers || {}).map(([n, v]) => `<div class="${(o.hm || {})[n] || ""}"><i>${HS.esc(n)}:</i> ${HS.esc(v)}</div>`).join("");
    const bd = o.body == null ? "" : `<div class="bd">${typeof o.body === "string" ? HS.esc(o.body) : HS.json(o.body, o.marks || [])}</div>`;
    return `<div class="http"${k}><div class="ln">${HS.esc(o.line)}</div>${hd ? `<div class="hd">${hd}</div>` : ""}${bd}</div>`;
  };
  /** 점검표 HTML. rows = [["ok"|"no"|"na"|"warn", 굵은 말, 설명]] */
  HS.checks = (rows) => `<ul class="ckl">${rows.map(([c, b, t]) => `<li class="${c === "ok" ? "" : c}"><span><b>${HS.esc(b)}</b>${t ? " " + HS.esc(t) : ""}</span></li>`).join("")}</ul>`;

  /** JSON-RPC 2.0 메시지 검사. {kind, errs, msg}를 돌려준다. kind: request, notification, result, error, invalid */
  HS.rpc = (src) => {
    let m = src;
    if (typeof src === "string") { try { m = JSON.parse(src); } catch (e) { return { kind: "invalid", msg: null, code: -32700, errs: ["JSON으로 읽을 수 없다"] }; } }
    const errs = [], has = (k) => Object.prototype.hasOwnProperty.call(m, k);
    if (m === null || typeof m !== "object" || Array.isArray(m)) return { kind: "invalid", msg: m, code: -32600, errs: [Array.isArray(m) ? "배열이다. 메시지 하나는 객체여야 한다" : "객체가 아니다"] };
    if (m.jsonrpc !== "2.0") errs.push('jsonrpc가 문자열 "2.0"이 아니다');
    const idOk = typeof m.id === "string" || (typeof m.id === "number" && Number.isFinite(m.id)) || m.id === null;
    let kind = "invalid";
    if (has("method")) {
      kind = has("id") ? "request" : "notification";
      if (typeof m.method !== "string") errs.push("method가 문자열이 아니다");
      if (has("id") && !idOk) errs.push("id는 문자열이나 숫자여야 한다");
      if (has("params") && (m.params === null || typeof m.params !== "object")) errs.push("params는 객체나 배열이어야 한다");
      if (has("result") || has("error")) errs.push("요청에 result나 error가 함께 있다");
    } else if (has("result") || has("error")) {
      kind = has("error") ? "error" : "result";
      if (has("result") && has("error")) errs.push("result와 error는 함께 올 수 없다");
      if (!has("id")) errs.push("응답에 id가 없어 어느 요청의 답인지 알 수 없다"); else if (!idOk) errs.push("id는 문자열이나 숫자여야 한다");
      if (has("error")) {
        const e = m.error;
        if (!e || typeof e !== "object") errs.push("error가 객체가 아니다");
        else { if (!Number.isInteger(e.code)) errs.push("error.code는 정수여야 한다"); if (typeof e.message !== "string") errs.push("error.message는 문자열이어야 한다"); }
      }
    } else errs.push("method도 result도 error도 없다");
    return { kind, errs, msg: m, code: errs.length ? -32600 : null };
  };

  /** SSE 해석기(WHATWG HTML 규격). 바이트 조각을 feed에 넣으면 완성된 이벤트만 돌려준다. 한글이 조각 사이에서 잘려도, 줄바꿈이 갈라져도 이어 붙인다 */
  HS.sse = () => {
    const dec = new TextDecoder("utf-8");
    let buf = "", data = [], type = "", id = "", cr = false;
    const api = {
      get pending() { return buf; }, get held() { return data.length; },
      feed(bytes) {
        let s = dec.decode(bytes, { stream: true });
        if (cr && s[0] === "\n") s = s.slice(1);
        if (s) cr = s[s.length - 1] === "\r";
        buf += s;
        const out = []; let m;
        while ((m = /\r\n|\n|\r/.exec(buf))) {
          const ln = buf.slice(0, m.index);
          buf = buf.slice(m.index + m[0].length);
          if (ln === "") { if (data.length) out.push({ event: type || "message", data: data.join("\n"), id }); data = []; type = ""; continue; }
          if (ln[0] === ":") { out.push({ comment: ln.slice(1).trim() }); continue; }
          const c = ln.indexOf(":"), f = c < 0 ? ln : ln.slice(0, c);
          let v = c < 0 ? "" : ln.slice(c + 1);
          if (v[0] === " ") v = v.slice(1);
          if (f === "data") data.push(v); else if (f === "event") type = v; else if (f === "id" && !v.includes("\0")) id = v;
        }
        return out;
      },
    };
    return api;
  };

  /** JSON Patch(RFC 6902). 하나라도 실패하면 원본을 그대로 두고 {ok:false, at, why}를 돌려준다 */
  HS.patch = (doc, ops) => {
    let d = JSON.parse(JSON.stringify(doc));
    const same = (a, b) => HS.jcs(a) === HS.jcs(b);
    const toks = (p) => { if (p === "") return []; if (typeof p !== "string" || p[0] !== "/") throw new Error("경로는 /로 시작해야 한다"); return p.slice(1).split("/").map((t) => t.replace(/~1/g, "/").replace(/~0/g, "~")); };
    const key = (o, t, add) => {
      if (!Array.isArray(o)) return t;
      if (add && t === "-") return o.length;
      if (!/^(0|[1-9]\d*)$/.test(t)) throw new Error(`배열 자리가 아니다: ${t}`);
      if (+t > (add ? o.length : o.length - 1)) throw new Error(`배열 범위를 벗어났다: ${t}`);
      return +t;
    };
    const own = (o, k) => o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
    const get = (p) => toks(p).reduce((o, t) => { if (!own(o, Array.isArray(o) ? key(o, t) : t)) throw new Error(`없는 자리다: ${p}`); return o[Array.isArray(o) ? key(o, t) : t]; }, d);
    const at = (p) => { const t = toks(p), last = t.pop(), o = t.reduce((x, k) => { if (!own(x, Array.isArray(x) ? key(x, k) : k)) throw new Error(`부모가 없다: ${p}`); return x[Array.isArray(x) ? key(x, k) : k]; }, d); if (o === null || typeof o !== "object") throw new Error(`부모가 객체나 배열이 아니다: ${p}`); return [o, last]; };
    const add = (p, v) => { if (p === "") { d = v; return; } const [o, l] = at(p); if (Array.isArray(o)) o.splice(key(o, l, true), 0, v); else Object.defineProperty(o, l, { value: v, writable: true, enumerable: true, configurable: true }); };
    const rem = (p) => { const v = get(p); if (p === "") { d = null; return v; } const [o, l] = at(p); if (Array.isArray(o)) o.splice(key(o, l), 1); else delete o[l]; return v; };
    const copy = (v) => JSON.parse(JSON.stringify(v));
    let i = 0;
    try {
      if (!Array.isArray(ops)) throw new Error("패치는 배열이어야 한다");
      for (; i < ops.length; i++) {
        const o = ops[i] || {};
        if (["add", "replace", "test"].includes(o.op) && !("value" in o)) throw new Error("value가 없다");
        if (o.op === "add") add(o.path, copy(o.value));
        else if (o.op === "remove") rem(o.path);
        else if (o.op === "replace") { get(o.path); if (o.path === "") d = copy(o.value); else { const [x, l] = at(o.path); x[Array.isArray(x) ? key(x, l) : l] = copy(o.value); } }
        else if (o.op === "move") { if (String(o.path).startsWith(o.from + "/")) throw new Error("자기 안으로는 옮길 수 없다"); add(o.path, rem(o.from)); }
        else if (o.op === "copy") add(o.path, copy(get(o.from)));
        else if (o.op === "test") { if (!same(get(o.path), o.value)) throw new Error(`값이 다르다: ${o.path}`); }
        else throw new Error(`모르는 연산이다: ${o.op}`);
      }
    } catch (e) { return { ok: false, doc, at: i, why: e.message }; }
    return { ok: true, doc: d };
  };

  /** JCS(RFC 8785): 키를 UTF-16 순서로 정렬하고 빈칸을 없앤 한 가지 표기. 숫자와 문자열 표기는 ECMAScript의 것과 같다 */
  HS.jcs = (v) => {
    if (v === null || typeof v !== "object") { if (typeof v === "number" && !Number.isFinite(v)) throw new Error("JSON에 쓸 수 없는 수다"); return JSON.stringify(v); }
    if (Array.isArray(v)) return "[" + v.map((x) => HS.jcs(x === undefined ? null : x)).join(",") + "]";
    return "{" + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + HS.jcs(v[k])).join(",") + "}";
  };
  const enc = new TextEncoder(), sub = window.crypto && window.crypto.subtle;
  HS.hasCrypto = !!sub;
  HS.b64u = (b) => { const a = typeof b === "string" ? enc.encode(b) : new Uint8Array(b); let s = ""; a.forEach((x) => (s += String.fromCharCode(x))); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  HS.b64 = (b) => { const a = typeof b === "string" ? enc.encode(b) : new Uint8Array(b); let s = ""; a.forEach((x) => (s += String.fromCharCode(x))); return btoa(s); };
  HS.unb64 = (s) => { const t = atob(s.replace(/-/g, "+").replace(/_/g, "/")); return new TextDecoder().decode(Uint8Array.from(t, (c) => c.charCodeAt(0))); };
  HS.sha = async (s) => HS.b64u(await sub.digest("SHA-256", typeof s === "string" ? enc.encode(s) : s));
  HS.sha16 = async (s) => [...new Uint8Array(await sub.digest("SHA-256", enc.encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  /** ES256 열쇠 한 벌과 JWS 서명. sign(내용 문자열) → 머리.내용.서명, verify(열쇠, jws) → 참/거짓 */
  HS.keys = () => sub.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  HS.jws = {
    async sign(kp, payload, header = { alg: "ES256" }) { const t = HS.b64u(JSON.stringify(header)) + "." + HS.b64u(payload); return t + "." + HS.b64u(await sub.sign({ name: "ECDSA", hash: "SHA-256" }, kp.privateKey, enc.encode(t))); },
    async verify(kp, jws) {
      const [h, p, s] = String(jws).split(".");
      try { const sig = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)); return await sub.verify({ name: "ECDSA", hash: "SHA-256" }, kp.publicKey, sig, enc.encode(h + "." + p)); } catch (e) { return false; }
    },
  };

  /* ---------------------------------------------------------------- shell */
  function root() { return document.body.dataset.root || ""; }
  function buildShell() {
    const r = root();
    const home = r || "./";
    const cur = document.body.dataset.chapter;
    const ch = HS.CHAPTERS.find((c) => c.slug === cur);
    const chapterHref = (c) => `${r}chapters/${c.slug}.html`;

    const top = document.createElement("header");
    top.className = "ca-top";
    top.innerHTML = `<div class="in">
      <button class="ca-iconbtn" id="ca-menu" aria-label="전체 목차 열기" aria-expanded="false">☰</button>
      <a class="ca-brand" href="${home}"><img src="${r}favicon.svg" alt="">${HS.BRAND}</a>
      ${ch ? `<span class="ca-crumb"><b>${ch.num}</b>${ch.title}</span>` : `<span class="ca-crumb">에이전트 프로토콜</span>`}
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
      ${HS.CHAPTERS.map((c) => `<a href="${chapterHref(c)}" class="${c.slug === cur ? "cur" : ""}"><span>${c.num}</span>${c.title}</a>`).join("")}
      <h4 style="margin-top:20px">SHELF</h4><a href="${r}../"><span>↩</span>열린 실험서가로 돌아가기</a></nav>`;
    document.body.appendChild(drawer);
    const menu = HS.el("ca-menu");
    const setOpen = (v) => { drawer.classList.toggle("open", v); menu.setAttribute("aria-expanded", v); };
    menu.addEventListener("click", () => setOpen(true));
    drawer.querySelector(".scrim").addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    HS.el("ca-theme").addEventListener("click", HS.toggleTheme);

    const main = document.querySelector("main");
    if (main && !main.id) main.id = "content";
    initSearch(r);
    // 실험 제목 옆에 바로가기 링크
    HS.$$(".sim[id]").forEach((s) => {
      const h = s.querySelector(".sim-head");
      if (h && !h.querySelector(".sim-link")) h.insertAdjacentHTML("beforeend", `<a class="sim-link" href="#${s.id}" title="이 실험으로 가는 링크" aria-label="이 실험으로 가는 링크">#</a>`);
    });

    // 장 페이지: 오른쪽 목차와 이전/다음 장
    const layout = document.querySelector(".ca-layout");
    if (layout && main) {
      const secs = HS.$$("main.chapter > section[id]");
      const toc = document.createElement("aside");
      toc.className = "ca-toc";
      toc.innerHTML = "<h4>ON THIS PAGE</h4>" + secs.map((s) => {
        const h = s.querySelector("h2");
        return h ? `<a href="#${s.id}">${h.textContent.replace(/^\d+\.\d+\s*/, "")}</a>` : "";
      }).join("");
      layout.appendChild(toc);
      const links = HS.$$("a", toc);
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
        const i = HS.CHAPTERS.indexOf(ch);
        const prev = HS.CHAPTERS[i - 1], next = HS.CHAPTERS[i + 1];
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
    foot.innerHTML = `<b>${HS.BRAND}</b> · 그림과 실험으로 배우는 에이전트 프로토콜 · <a href="${r}../">열린 실험서가</a> · <a href="https://github.com/jsg1504/books">GitHub ↗</a><br>실험의 수치는 개념을 보이기 위한 단순화된 모형이며, 인용한 수치 외에는 특정 제품의 측정값이 아닙니다.<br>규격과 제품 정보는 2026년 12월 20일에 확인한 공개 자료 기준입니다.`;
    document.body.appendChild(foot);
  }

  /* ---------------------------------------------------------------- search */
  function initSearch(r) {
    const q = HS.el("hb-q"), box = HS.el("hb-res");
    if (!q) return;
    const items = () => {
      const ch = HS.CHAPTERS.map((c) => ({ k: "CH." + c.num, t: c.title, d: c.desc, href: `${r}chapters/${c.slug}.html` }));
      const gl = HS.GLOSSARY.map((g) => ({ k: "용어", t: g[0] + (g[1] ? " · " + g[1] : ""), d: g[2], href: `${r}chapters/${g[3]}.html` }));
      return ch.concat(gl);
    };
    const render = () => {
      const v = q.value.trim().toLowerCase();
      if (!v) { box.hidden = true; return; }
      const hit = items().filter((it) => (it.t + " " + it.d).toLowerCase().includes(v)).slice(0, 8);
      box.innerHTML = hit.length ? hit.map((it) => `<a href="${it.href}"><span>${it.k}</span><b>${HS.esc(it.t)}</b><small>${HS.esc(it.d)}</small></a>`).join("") : `<div class="none">“${HS.esc(q.value)}”에 맞는 항목이 없습니다</div>`;
      box.hidden = false;
    };
    q.addEventListener("input", render);
    q.addEventListener("focus", render);
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = box.querySelector("a"); if (a) location.href = a.href; } if (e.key === "Escape") { q.value = ""; render(); q.blur(); } });
    document.addEventListener("click", (e) => { if (!e.target.closest(".hb-search")) box.hidden = true; });
  }

  function initQuiz() {
    HS.$$(".quiz").forEach((quiz) => {
      const qs = HS.$$(".quiz-q", quiz);
      let score = 0, answered = 0;
      const sc = document.createElement("div");
      sc.className = "quiz-score";
      sc.textContent = `0 / ${qs.length}`;
      quiz.appendChild(sc);
      qs.forEach((q) => {
        HS.$$(".opt", q).forEach((b) => b.addEventListener("click", () => {
          if (q.classList.contains("done")) return;
          q.classList.add("done");
          const ok = b.hasAttribute("data-correct");
          HS.$$(".opt", q).forEach((o) => { if (o.hasAttribute("data-correct")) o.classList.add("right"); });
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
    HS.$$("figure.diagram").forEach((f) => {
      const g = f.querySelector(":scope > svg");
      if (!g) return;
      const box = document.createElement("div");
      box.className = "pan";
      g.before(box);
      box.append(g);
      f.classList.add("panned");
      follow(box);
    });
    HS.$$(".scroll-x").forEach((b) => { b.classList.add("pan"); follow(b); });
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
