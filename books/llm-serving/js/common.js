/* ServeBook 공통 스크립트: 테마, 상단 바, 목차, 퀴즈, 캔버스/차트 도우미, 모델·GPU 사양 표.
   <head>에서 동기 로드한다. 장 본문의 인라인 스크립트가 SV.* 도우미를 바로 쓸 수 있도록
   도우미는 즉시 정의하고, 화면 골격은 DOMContentLoaded에서 붙인다. */
(function () {
  "use strict";
  const SV = (window.SV = {});

  SV.CHAPTERS = [
    { slug: "stack", num: "01", title: "요청 하나의 여행: 에이전트에서 GPU까지", desc: "에이전트가 보낸 HTTP 요청 하나가 API 서버, 토크나이저, 스케줄러, GPU를 거쳐 토큰으로 돌아오기까지. 층마다 무엇이 오가는지 본다.", tags: ["anim", "sim", "game"] },
    { slug: "tokens", num: "02", title: "토큰과 채팅 템플릿", desc: "messages 배열은 모델이 읽는 한 줄의 텍스트로 렌더링된다. BPE 토크나이저, 특수 토큰, 모델마다 다른 채팅 템플릿.", tags: ["sim", "viz"] },
    { slug: "model", num: "03", title: "모델 안에서: forward 한 번과 샘플링", desc: "임베딩, 어텐션, MLP, 로짓. 토큰 하나를 만드는 데 드는 연산과 메모리, 그리고 temperature·top-p가 다음 토큰을 고르는 법.", tags: ["anim", "sim"] },
    { slug: "phases", num: "04", title: "프리필과 디코드: 두 단계의 물리", desc: "프롬프트를 한꺼번에 읽는 프리필은 연산에, 한 토큰씩 쓰는 디코드는 메모리 대역폭에 묶인다. TTFT, TPOT, 루프라인.", tags: ["anim", "sim", "viz"] },
    { slug: "kvcache", num: "05", title: "KV 캐시와 PagedAttention", desc: "지난 토큰의 키·값을 저장하는 KV 캐시는 GPU 메모리를 가장 많이 먹는다. 크기 계산, GQA·MLA, 페이지 단위 할당과 블록 테이블.", tags: ["sim", "anim"] },
    { slug: "batching", num: "06", title: "스케줄러: 연속 배칭과 청크 프리필", desc: "여러 요청을 한 번의 forward에 태우는 법. 정적 배칭과 연속 배칭, 청크 프리필, 선점, 부하와 지연의 무릎.", tags: ["anim", "sim"] },
    { slug: "prefix", num: "07", title: "프리픽스 캐싱과 프롬프트 캐시", desc: "같은 앞부분은 다시 계산하지 않는다. 블록 해시 체인, 래딕스 트리, 제공자 프롬프트 캐시의 가격과 TTL, 캐시를 깨는 프롬프트 배치.", tags: ["sim", "game"] },
    { slug: "api", num: "08", title: "서빙 API 형식 비교", desc: "Chat Completions, Responses, Anthropic Messages, Gemini, Ollama. 같은 대화가 형식마다 어떻게 다르게 적히는가.", tags: ["viz", "sim", "game"] },
    { slug: "streaming", num: "09", title: "스트리밍: SSE 이벤트의 흐름", desc: "토큰이 생기는 즉시 보내는 서버 전송 이벤트. 형식별 이벤트 종류, 조각난 도구 인자 JSON, 체감 지연.", tags: ["anim", "sim"] },
    { slug: "react", num: "10", title: "도구 호출과 ReAct 루프의 API 흐름", desc: "생각하고, 도구를 부르고, 결과를 읽고, 다시 부른다. 턴마다 오가는 요청과 응답, 늘어나는 컨텍스트, 엔진 안의 도구 호출 파서.", tags: ["anim", "sim"] },
    { slug: "speed", num: "11", title: "더 빠르고 싸게: 양자화, 추측 디코딩, 병렬화", desc: "가중치를 줄이고, 작은 모델이 미리 쓰고 큰 모델이 검증하고, 여러 GPU에 나눠 싣는다. 각 기법이 무엇을 사고 무엇을 파는지.", tags: ["sim", "anim"] },
    { slug: "ops", num: "12", title: "운영: 라우팅, 관측, 배포 설계와 용어집", desc: "캐시를 아는 라우터, 프리필·디코드 분리, /metrics 대시보드로 장애 읽기, 배포 설계 플레이그라운드, 용어집과 종합 퀴즈.", tags: ["sim", "game", "viz"] },
  ];
  /* 용어집: [용어, 영어, 설명, 장] — 상단 검색과 12장 용어집이 함께 쓴다 */
  SV.GLOSSARY = [
    ["추론 서빙", "inference serving", "학습된 모델을 API 뒤에 올려 여러 사용자의 요청을 받아 토큰을 생성해 돌려주는 일. 처리량, 지연, 비용을 함께 다룬다.", "stack"],
    ["서빙 엔진", "serving engine", "요청을 받아 스케줄링하고 GPU에서 모델을 돌려 토큰을 만드는 소프트웨어. vLLM, SGLang, TensorRT-LLM, TGI, llama.cpp 등.", "stack"],
    ["OpenAI 호환 서버", "OpenAI-compatible server", "/v1/chat/completions 같은 OpenAI API 경로와 형식을 그대로 받는 서버. vLLM, SGLang, Ollama, llama.cpp가 제공해 클라이언트 코드를 바꾸지 않고 모델을 갈아 끼울 수 있다.", "stack"],
    ["엔진 코어", "engine core", "vLLM에서 스케줄러, KV 캐시 관리자, 모델 실행기를 묶어 매 단계 배치를 만들고 forward를 돌리는 핵심 루프. V1에서는 API 서버와 다른 프로세스로 돈다.", "stack"],
    ["토큰", "token", "모델이 읽고 쓰는 최소 단위. 단어 조각, 바이트, 특수 기호가 하나의 정수 ID로 매핑된다.", "tokens"],
    ["BPE", "byte-pair encoding", "가장 자주 붙어 나오는 두 조각을 반복해서 합쳐 어휘를 만드는 토크나이저 학습법. 바이트 단위 BPE는 어떤 문자열도 표현할 수 있다.", "tokens"],
    ["특수 토큰", "special token", "<|im_start|>, <|eot_id|>처럼 역할 경계, 문장 끝, 도구 호출을 표시하는 예약 토큰. 일반 텍스트로는 만들어지지 않는다.", "tokens"],
    ["채팅 템플릿", "chat template", "messages 배열을 모델이 학습한 형식의 한 줄 문자열로 바꾸는 규칙. 보통 토크나이저 설정에 Jinja 템플릿으로 들어 있다.", "tokens"],
    ["생성 프롬프트", "generation prompt", "템플릿 끝에 붙이는 ‘이제 assistant 차례’ 표시. 이것이 있어야 모델이 사용자 말을 이어 쓰지 않고 답을 시작한다.", "tokens"],
    ["forward 패스", "forward pass", "입력 토큰을 임베딩부터 마지막 층까지 한 번 통과시켜 다음 토큰의 로짓을 얻는 계산.", "model"],
    ["어텐션", "attention", "각 토큰의 쿼리가 앞선 토큰들의 키와 비교해 가중치를 정하고, 값들을 그 가중치로 섞는 연산.", "model"],
    ["로짓", "logits", "어휘의 각 토큰에 대해 모델이 내놓는 정규화 전 점수. softmax를 거쳐 확률이 된다.", "model"],
    ["온도", "temperature", "로짓을 나누는 값. 낮으면 가장 확률 높은 토큰에 몰리고, 높으면 분포가 평평해진다. 0은 탐욕 디코딩.", "model"],
    ["top-p", "nucleus sampling", "확률이 높은 순으로 더해 누적 p에 닿을 때까지의 토큰만 남기고 그 안에서 뽑는 샘플링.", "model"],
    ["프리필", "prefill", "프롬프트 전체를 한 번의 forward로 처리해 KV 캐시를 채우고 첫 토큰을 내는 단계. 행렬 곱이 커서 연산에 묶인다.", "phases"],
    ["디코드", "decode", "토큰을 하나씩 만드는 단계. 매 단계 가중치 전체와 KV 캐시를 읽어야 해서 메모리 대역폭에 묶인다.", "phases"],
    ["TTFT", "time to first token", "요청을 보낸 뒤 첫 토큰이 도착할 때까지의 시간. 대기열, 프리필, 네트워크가 합쳐진다.", "phases"],
    ["TPOT", "time per output token", "첫 토큰 이후 출력 토큰 하나당 걸리는 평균 시간. 토큰 간 지연(ITL)이라고도 한다.", "phases"],
    ["루프라인", "roofline model", "연산 강도(바이트당 연산)에 따라 성능 상한이 메모리 대역폭 직선이나 연산 천장으로 정해지는 모습을 그린 모형.", "phases"],
    ["연산 강도", "arithmetic intensity", "메모리에서 읽은 바이트당 수행하는 연산 수. GPU의 연산/대역폭 비보다 낮으면 메모리에 묶인다.", "phases"],
    ["KV 캐시", "KV cache", "이미 처리한 토큰의 층별 키·값 벡터를 저장해, 다음 토큰을 만들 때 다시 계산하지 않게 하는 메모리.", "kvcache"],
    ["GQA", "grouped-query attention", "여러 쿼리 헤드가 하나의 키·값 헤드를 공유하는 어텐션. KV 캐시를 헤드 공유 비율만큼 줄인다.", "kvcache"],
    ["MLA", "multi-head latent attention", "키·값을 작은 잠재 벡터로 압축해 저장하는 DeepSeek의 어텐션. 토큰당 KV 크기를 크게 줄인다.", "kvcache"],
    ["PagedAttention", "PagedAttention", "KV 캐시를 고정 크기 블록으로 나눠 흩어진 물리 메모리에 두고 블록 테이블로 찾아가는 방식. vLLM의 출발점.", "kvcache"],
    ["블록 테이블", "block table", "요청의 논리 블록 번호를 GPU의 물리 블록 번호로 바꾸는 표. 운영체제의 페이지 테이블과 같은 역할.", "kvcache"],
    ["쓰기 시 복사", "copy-on-write", "여러 시퀀스가 같은 블록을 공유하다가 한쪽이 내용을 바꿀 때만 복사하는 기법. 병렬 샘플링과 빔 검색의 메모리를 아낀다.", "kvcache"],
    ["연속 배칭", "continuous batching", "배치를 반복(iteration) 단위로 다시 짜서, 끝난 요청 자리에 새 요청을 바로 넣는 스케줄링. Orca 논문이 제안했다.", "batching"],
    ["청크 프리필", "chunked prefill", "긴 프롬프트의 프리필을 여러 조각으로 나눠 디코드 요청들과 같은 배치에 섞는 기법. 디코드 지연이 튀는 것을 막는다.", "batching"],
    ["토큰 예산", "token budget", "한 스케줄링 단계에서 처리할 최대 토큰 수(vLLM의 max_num_batched_tokens). 프리필 조각과 디코드 토큰이 이 예산을 나눠 쓴다.", "batching"],
    ["선점", "preemption", "KV 캐시가 모자랄 때 실행 중인 요청을 잠시 내리고 블록을 회수하는 일. 나중에 다시 계산(recompute)하거나 CPU로 옮긴다(swap).", "batching"],
    ["프리픽스 캐싱", "prefix caching", "앞부분이 같은 요청끼리 KV 캐시 블록을 재사용해 프리필을 건너뛰는 기법. vLLM은 블록 해시로, SGLang은 래딕스 트리로 찾는다.", "prefix"],
    ["래딕스 트리", "radix tree", "공통 접두사를 한 가지로 합친 트리. SGLang의 RadixAttention이 요청들의 KV 캐시를 이 트리로 관리한다.", "prefix"],
    ["프롬프트 캐시", "prompt caching", "API 제공자가 같은 앞부분의 입력 토큰을 캐시해 싸고 빠르게 처리하는 기능. 캐시 쓰기·읽기 가격과 유지 시간(TTL)이 있다.", "prefix"],
    ["캐시 중단점", "cache breakpoint", "Anthropic API에서 cache_control로 ‘여기까지 캐시하라’고 표시하는 지점. 도구 → 시스템 → 메시지 순서로 앞부분이 캐시된다.", "prefix"],
    ["Chat Completions", "Chat Completions API", "OpenAI의 /v1/chat/completions 형식. messages 배열을 받아 choices[].message를 돌려준다. 사실상의 업계 표준 형식.", "api"],
    ["Responses API", "Responses API", "OpenAI의 /v1/responses 형식. input 항목 목록과 output 항목 목록, 서버 쪽 대화 상태(previous_response_id), 내장 도구를 지원한다.", "api"],
    ["Messages API", "Anthropic Messages API", "Anthropic의 /v1/messages 형식. system이 최상위 필드이고 content가 블록 배열이며 도구 호출은 tool_use, 결과는 tool_result 블록이다.", "api"],
    ["종료 이유", "finish reason / stop reason", "생성이 멈춘 까닭. stop·length·tool_calls(OpenAI), end_turn·max_tokens·tool_use(Anthropic), STOP·MAX_TOKENS(Gemini).", "api"],
    ["SSE", "server-sent events", "HTTP 응답을 끊지 않고 ‘data: …’ 줄을 이어 보내는 단방향 스트리밍 형식. 대부분의 LLM API가 스트리밍에 쓴다.", "streaming"],
    ["델타", "delta", "스트리밍 조각마다 새로 생긴 부분만 담은 필드. 클라이언트가 이어 붙여 전체 메시지를 복원한다.", "streaming"],
    ["부분 JSON", "partial JSON", "도구 인자가 문자열 조각으로 흘러올 때 아직 닫히지 않은 JSON. 끝날 때까지 기다리거나 관대한 파서로 미리 읽는다.", "streaming"],
    ["ReAct", "reasoning and acting", "생각(추론)과 행동(도구 호출), 관찰(도구 결과)을 번갈아 반복하는 에이전트 패턴. API에서는 요청-응답을 여러 번 주고받는 루프가 된다.", "react"],
    ["도구 호출", "tool calling / function calling", "모델이 정해진 스키마에 맞춰 함수 이름과 인자를 출력하면, 애플리케이션이 실제로 실행하고 결과를 다시 넣어 주는 방식.", "react"],
    ["도구 호출 파서", "tool-call parser", "모델이 낸 원문(<tool_call>{…}</tool_call> 등)을 API의 tool_calls 구조로 바꾸는 서버 쪽 부품. vLLM의 --tool-call-parser.", "react"],
    ["제약 디코딩", "constrained decoding", "JSON 스키마나 문법을 어기는 토큰의 로짓을 매 단계 가려(마스크) 출력이 항상 형식을 지키게 하는 디코딩. 구조화 출력.", "react"],
    ["양자화", "quantization", "가중치나 KV 캐시를 16비트보다 적은 비트(FP8, INT8, INT4)로 저장해 메모리와 대역폭을 줄이는 기법.", "speed"],
    ["추측 디코딩", "speculative decoding", "작은 초안 모델(또는 n-gram, EAGLE 헤드)이 토큰 여러 개를 미리 쓰고, 큰 모델이 한 번의 forward로 검증해 받아들이는 기법. 출력 분포는 그대로다.", "speed"],
    ["텐서 병렬", "tensor parallelism", "한 층의 행렬을 여러 GPU에 쪼개 나눠 계산하고 층마다 all-reduce로 합치는 병렬화. 같은 노드 안 빠른 연결이 필요하다.", "speed"],
    ["파이프라인 병렬", "pipeline parallelism", "층을 구간별로 나눠 GPU마다 다른 층을 맡기는 병렬화. 통신은 적지만 파이프라인 거품이 생긴다.", "speed"],
    ["분리 서빙", "disaggregated serving", "프리필과 디코드를 서로 다른 GPU 풀에서 돌리고 KV 캐시를 넘겨주는 구조. 두 단계의 간섭을 없애고 각각 따로 확장한다.", "ops"],
    ["캐시 인지 라우팅", "cache-aware routing", "같은 앞부분을 가진 요청을 그 KV 캐시를 가진 복제본으로 보내는 부하 분산. 프리픽스 캐시 적중률을 높인다.", "ops"],
    ["굿풋", "goodput", "지연 목표(SLO)를 지킨 요청만 센 처리량. 처리량은 높은데 대부분 SLO를 넘기면 굿풋은 낮다.", "ops"],
  ];
  SV.BRAND = "ServeBook";

  /* ---------------------------------------------------------------- theme */
  const THEME_KEY = "servebook-theme";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.dataset.theme = saved;
  } catch (e) { /* storage blocked */ }
  const themeCbs = [];
  let colorCache = null;
  SV.onTheme = (cb) => themeCbs.push(cb);
  function themeChanged() { colorCache = null; themeCbs.forEach((cb) => { try { cb(); } catch (e) { console.error(e); } }); }
  SV.isDark = () => {
    const t = document.documentElement.dataset.theme;
    if (t) return t === "dark";
    return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  };
  SV.toggleTheme = () => {
    const next = SV.isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    themeChanged();
  };
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", themeChanged);

  /** CSS 변수 색을 읽는다. SV.col("accent") 또는 SV.col("--accent") */
  SV.col = (name) => {
    if (!colorCache) colorCache = {};
    const key = name.startsWith("--") ? name : "--" + name;
    if (!(key in colorCache)) colorCache[key] = getComputedStyle(document.documentElement).getPropertyValue(key).trim() || "#888888";
    return colorCache[key];
  };
  /** 색에 투명도를 준다 (#rrggbb만) */
  SV.alpha = (hex, a) => {
    const h = String(hex).replace("#", "");
    if (h.length !== 6) return hex;
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  };
  /* 색 언어: 역할 → CSS 변수 */
  /* 색 언어: 역할 → CSS 변수. 에이전트=accent, 서빙 엔진=ctx, 모델·GPU 연산=state, KV 캐시·메모리=tool,
     캐시 적중·완료=env, 미스·오류·선점=guard, 도구·사람·바깥 세계=accent-2, 네트워크·대기=user */
  SV.ROLE = { agent: "accent", client: "accent", engine: "ctx", sched: "ctx", model: "state", gpu: "state", kv: "tool", mem: "tool", hit: "env", ok: "env", miss: "guard", err: "guard", fail: "guard", tool: "accent-2", human: "accent-2", net: "user", wait: "user", cost: "tool", pass: "env", risk: "guard" };
  SV.rc = (role) => SV.col(SV.ROLE[role] || role);

  /* ---------------------------------------------------------------- math */
  SV.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  SV.lerp = (a, b, t) => a + (b - a) * t;
  SV.rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  SV.fmt = (v, d = 0) => {
    if (!isFinite(v)) return "—";
    return Number(v).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  SV.si = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M";
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "K";
    return String(Math.round(v));
  };
  SV.pct = (v, d = 0) => (isFinite(v) ? (v * 100).toFixed(d) + "%" : "—");
  SV.ease = (x) => { x = SV.clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
  /** 이항계수와 이항분포 꼬리 (투표 계산용) */
  SV.binom = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
  SV.normal = (r) => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  /* ---- 평가 통계 도우미 ---- */
  SV.sigmoid = (x) => 1 / (1 + Math.exp(-x));
  /** 표준정규 누적분포 (Abramowitz–Stegun 근사) */
  SV.ncdf = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  /** 표준정규 분위수 (Acklam 근사) */
  SV.ninv = (p) => {
    const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924], b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857], c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878], d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
    const pl = 0.02425;
    if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) return -SV.ninv(1 - p);
    const q = p - 0.5, r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  };
  /** 성공률의 표준오차와 95% 구간(정규 근사) */
  SV.se = (p, n) => Math.sqrt(Math.max(0, p * (1 - p)) / Math.max(1, n));
  /** 윌슨 점수 구간 */
  SV.wilson = (x, n, z = 1.96) => { if (!n) return [0, 1]; const p = x / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d; return [Math.max(0, c - h), Math.min(1, c + h)]; };
  /** pass@k 불편 추정량: n번 중 c번 성공 */
  SV.passAtK = (n, c, k) => { if (n - c < k) return 1; let r = 1; for (let i = n - c + 1; i <= n; i++) r *= 1 - k / i; return 1 - r; };
  /** 베르누이 시행 n번의 성공 수 */
  SV.binomDraw = (r, n, p) => { let x = 0; for (let i = 0; i < n; i++) if (r() < p) x++; return x; };
  SV.mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
  SV.sd = (a) => { const m = SV.mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / Math.max(1, a.length - 1)); };

  /* ---- 서빙 사양표: 공개 사양을 둥글린 근사치 (밀집 BF16 TFLOPS, HBM TB/s, 메모리 GB) ---- */
  SV.GPUS = {
    a100: { name: "A100 80GB", tflops: 312, bw: 2.04, mem: 80, fp8: false, price: 1.6 },
    h100: { name: "H100 SXM", tflops: 989, bw: 3.35, mem: 80, fp8: true, price: 2.5 },
    h200: { name: "H200", tflops: 989, bw: 4.8, mem: 141, fp8: true, price: 3.4 },
    b200: { name: "B200", tflops: 2250, bw: 8.0, mem: 180, fp8: true, price: 5.0 },
    l40s: { name: "L40S", tflops: 362, bw: 0.864, mem: 48, fp8: true, price: 0.9 },
    r4090: { name: "RTX 4090", tflops: 165, bw: 1.01, mem: 24, fp8: true, price: 0.4 },
  };
  /* 모델 구조 (공개된 config.json 값). kvh: KV 헤드 수, hd: 헤드 차원, mla: 토큰·층당 잠재 KV 원소 수 */
  SV.MODELS = {
    l8: { name: "Llama 3.1 8B", P: 8.0, L: 32, d: 4096, h: 32, kvh: 8, hd: 128, ff: 14336, V: 128256 },
    l70: { name: "Llama 3.1 70B", P: 70.6, L: 80, d: 8192, h: 64, kvh: 8, hd: 128, ff: 28672, V: 128256 },
    q7: { name: "Qwen2.5 7B", P: 7.6, L: 28, d: 3584, h: 28, kvh: 4, hd: 128, ff: 18944, V: 152064 },
    l2: { name: "Llama 2 7B (MHA)", P: 6.7, L: 32, d: 4096, h: 32, kvh: 32, hd: 128, ff: 11008, V: 32000 },
    ds3: { name: "DeepSeek-V3 (MLA, MoE)", P: 671, Pact: 37, L: 61, d: 7168, h: 128, kvh: 128, hd: 128, mla: 576, V: 129280 },
  };
  /** 토큰 하나·전체 층의 KV 바이트 */
  SV.kvBytesPerToken = (m, bytes = 2) => (m.mla ? m.L * m.mla * bytes : 2 * m.L * m.kvh * m.hd * bytes);
  SV.bytes = (b) => { const a = Math.abs(b); if (a >= 1024 ** 3) return (b / 1024 ** 3).toFixed(a >= 1024 ** 3 * 100 ? 0 : 1) + " GiB"; if (a >= 1024 ** 2) return (b / 1024 ** 2).toFixed(a >= 1024 ** 2 * 100 ? 0 : 1) + " MiB"; if (a >= 1024) return (b / 1024).toFixed(a >= 10240 ? 0 : 1) + " KiB"; return Math.round(b) + " B"; };
  SV.ms = (s) => (s >= 10 ? s.toFixed(1) + " s" : s >= 1 ? s.toFixed(2) + " s" : (s * 1000).toFixed(s * 1000 >= 100 ? 0 : 1) + " ms");
  /** JSON 문자열을 색칠한 HTML로. marks: 강조할 키 이름 배열 */
  SV.hl = (src, marks = []) => {
    const re = /"(?:[^"\\]|\\.)*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    let out = "", last = 0, m;
    while ((m = re.exec(src))) {
      out += SV.esc(src.slice(last, m.index));
      const t = m[0];
      let cls;
      if (t[0] === '"') { if (m[1]) { const k = JSON.parse(t.slice(0, t.length - m[1].length)); out += `<span class="k${marks.includes(k) ? " chg" : ""}">${SV.esc(t.slice(0, t.length - m[1].length))}</span>${m[1]}`; last = re.lastIndex; continue; } cls = "s"; }
      else if (t === "true" || t === "null") cls = "t"; else if (t === "false") cls = "f"; else cls = "n";
      out += `<span class="${cls}">${SV.esc(t)}</span>`;
      last = re.lastIndex;
    }
    return out + SV.esc(src.slice(last));
  };
  SV.json = (o, marks) => SV.hl(JSON.stringify(o, null, 2), marks);
  /** 장난감 토크나이저: 공백을 앞에 붙인 단어 조각, 한글은 두 글자씩, 구두점은 하나씩 */
  SV.toyTok = (s) => {
    const out = [];
    const re = /(\s?[A-Za-z]{1,6})|(\s?[가-힣]{1,2})|(\s?\d{1,3})|(\s+)|([^\sA-Za-z가-힣\d])/g;
    let m; while ((m = re.exec(s))) out.push(m[0]);
    return out;
  };

  /* ---------------------------------------------------------------- DOM */
  SV.$ = (s, r = document) => r.querySelector(s);
  SV.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  SV.el = (id) => document.getElementById(id);
  SV.val = (id) => +document.getElementById(id).value;
  SV.set = (id, txt, cls) => {
    const e = document.getElementById(id);
    if (!e) return;
    e.textContent = txt;
    if (cls !== undefined) { e.classList.remove("good", "bad", "warn"); if (cls) e.classList.add(cls); }
  };
  SV.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  /** range 입력들을 render에 연결하고, id+"-out" output에 값을 표시한다. */
  SV.wire = (ids, fn, fmts = {}) => {
    const up = () => {
      ids.forEach((id) => {
        const o = document.getElementById(id + "-out");
        if (o) o.textContent = fmts[id] ? fmts[id](SV.val(id)) : document.getElementById(id).value;
      });
      fn();
    };
    ids.forEach((id) => document.getElementById(id).addEventListener("input", up));
    up();
    return up;
  };
  /** .seg 버튼 묶음. data-v 값을 콜백에 넘긴다. */
  SV.seg = (id, cb) => {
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
  SV.canvas = (canvas, opts = {}) => {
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
    SV.onTheme(st.redraw);
    /** 클릭 좌표(CSS px) */
    st.on = (type, fn) => canvas.addEventListener(type, (e) => { const r = canvas.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top, e); });
    return st;
  };
  /** 보이는 동안만 도는 애니메이션 루프 */
  SV.loop = (el, fn) => {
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
  SV.reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** 축과 격자. 반환값 {X,Y,box} */
  SV.axes = (ctx, o) => {
    const b = o.box; // {l,t,r,b} 픽셀 경계
    const [x0, x1] = o.x, [y0, y1] = o.y;
    const lx = o.logx, ly = o.logy;
    const tx = (v) => (lx ? Math.log10(v) : v), ty = (v) => (ly ? Math.log10(v) : v);
    const X = (v) => b.l + ((tx(v) - tx(x0)) / (tx(x1) - tx(x0))) * (b.r - b.l);
    const Y = (v) => b.b - ((ty(v) - ty(y0)) / (ty(y1) - ty(y0))) * (b.b - b.t);
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = "11px " + SV.monoFont();
    ctx.fillStyle = SV.col("text-faint");
    (o.xt || []).forEach((v) => {
      const px = X(v);
      ctx.strokeStyle = SV.col("grid");
      ctx.beginPath(); ctx.moveTo(px, b.t); ctx.lineTo(px, b.b); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(o.xf ? o.xf(v) : v, px, b.b + 5);
    });
    let maxW = 0;
    (o.yt || []).forEach((v) => {
      const py = Y(v);
      maxW = Math.max(maxW, ctx.measureText(String(o.yf ? o.yf(v) : v)).width);
      ctx.strokeStyle = SV.col("grid");
      ctx.beginPath(); ctx.moveTo(b.l, py); ctx.lineTo(b.r, py); ctx.stroke();
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText(o.yf ? o.yf(v) : v, b.l - 6, py);
    });
    ctx.strokeStyle = SV.col("axis");
    ctx.beginPath(); ctx.moveTo(b.l, b.t); ctx.lineTo(b.l, b.b); ctx.lineTo(b.r, b.b); ctx.stroke();
    ctx.fillStyle = SV.col("text-dim");
    ctx.font = "12px " + SV.bodyFont();
    if (o.xl) { ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(o.xl, (b.l + b.r) / 2, b.b + 22); }
    if (o.yl) { ctx.save(); ctx.translate(Math.max(8, Math.min(b.l - (o.ylOff || 40), b.l - 15 - maxW)), (b.t + b.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(o.yl, 0, 0); ctx.restore(); }
    ctx.restore();
    return { X, Y, box: b };
  };
  let fontCache = null;
  SV.bodyFont = () => (fontCache || (fontCache = [getComputedStyle(document.body).getPropertyValue("--font"), getComputedStyle(document.body).getPropertyValue("--mono")]))[0];
  SV.monoFont = () => (SV.bodyFont(), fontCache[1]);
  SV.line = (ctx, pts, color, width = 2, dash) => {
    if (!pts.length) return;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round";
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.restore();
  };
  SV.text = (ctx, s, x, y, o = {}) => {
    ctx.save();
    ctx.fillStyle = o.color || SV.col("text");
    ctx.font = `${o.weight || 400} ${o.size || 12}px ${o.mono ? SV.monoFont() : SV.bodyFont()}`;
    ctx.textAlign = o.align || "left";
    ctx.textBaseline = o.base || "middle";
    ctx.fillText(s, x, y);
    ctx.restore();
  };
  SV.rrect = (ctx, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  /** 에이전트 노드: 원 + 라벨. role은 SV.ROLE 키 또는 CSS 변수 이름 */
  SV.node = (ctx, x, y, r, role, label, o = {}) => {
    const col = SV.rc(role);
    ctx.save();
    if (o.glow) { ctx.fillStyle = SV.alpha(col, 0.18 * o.glow); ctx.beginPath(); ctx.arc(x, y, r + 9 * o.glow, 0, 7); ctx.fill(); }
    ctx.globalAlpha = o.dim ? 0.3 : 1;
    ctx.fillStyle = SV.col("bg-elev"); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = SV.alpha(col, o.fill != null ? o.fill : 0.16); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = o.lw || 2; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke();
    ctx.restore();
    if (label != null) SV.text(ctx, label, x, y + (o.below ? r + 11 : 0), { size: o.size || 11.5, weight: 700, align: "center", color: o.dim ? SV.col("text-faint") : (o.below ? SV.col("text-dim") : SV.col("text")) });
  };
  /** 두 점 사이 화살표 (반지름만큼 줄여서) */
  SV.arrow = (ctx, x1, y1, x2, y2, color, o = {}) => {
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
  SV.hbar = (ctx, x, y, w, h, v, color, o = {}) => {
    ctx.fillStyle = SV.col("surface-2"); SV.rrect(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = color; SV.rrect(ctx, x, y, Math.max(h, w * SV.clamp(v, 0, 1)), h, h / 2); if (v > 0) ctx.fill();
    if (o.label) SV.text(ctx, o.label, x + w + 6, y + h / 2, { size: 11, mono: true, color: SV.col("text-dim") });
  };
  /** 레이더 차트: axes=[{label, v, target}] */
  SV.radar = (ctx, cx, cy, R, axes, o = {}) => {
    const n = axes.length, ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
    ctx.save();
    for (let k = 1; k <= 4; k++) {
      ctx.strokeStyle = SV.col("grid"); ctx.beginPath();
      for (let i = 0; i <= n; i++) { const a = ang(i % n), r = (R * k) / 4; i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.stroke();
    }
    axes.forEach((ax, i) => {
      const a = ang(i);
      ctx.strokeStyle = SV.col("grid"); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
      SV.text(ctx, ax.label, cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 14), { size: 12, weight: 700, align: Math.abs(Math.cos(a)) < 0.2 ? "center" : Math.cos(a) > 0 ? "left" : "right", color: SV.col("text-dim") });
    });
    const poly = (key, color, fill, dash) => {
      ctx.beginPath();
      axes.forEach((ax, i) => { const a = ang(i), r = R * SV.clamp(ax[key], 0, 1); i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };
    if (axes[0].target != null) poly("target", SV.col("text-faint"), null, [5, 4]);
    poly("v", o.color || SV.col("accent"), SV.alpha(o.color || SV.col("accent"), 0.16));
    ctx.restore();
  };

  /** 분류 게임: 카드 [문장, 정답, 해설]를 하나씩 보여 주고 .bins 버튼으로 답한다.
      o = {root, prefix, cards, names}. #prefix-card, -fb, -bar, -o1, -o2 요소가 필요하다. */
  SV.sortGame = (o) => {
    const P = (s) => document.getElementById(o.prefix + "-" + s);
    const N = o.cards.length;
    let i = 0, score = 0, locked = false;
    function show() {
      if (i >= N) { P("card").innerHTML = `<small>완료</small><b>${score} / ${N}</b> 맞혔습니다. 다시 하려면 아무 버튼이나 누르세요.`; return; }
      P("card").innerHTML = `<small>상황 ${i + 1} / ${N}</small>${SV.esc(o.cards[i][0])}`;
    }
    SV.$$(`#${o.root} .bins button`).forEach((b) => b.addEventListener("click", () => {
      if (i >= N) { i = 0; score = 0; SV.set(o.prefix + "-o2", "0"); SV.set(o.prefix + "-o1", `0 / ${N}`); P("fb").textContent = "다시 시작합니다."; P("fb").style.removeProperty("--k"); P("bar").style.width = "0"; show(); return; }
      if (locked) return;
      const [, ans, why] = o.cards[i];
      const ok = b.dataset.v === ans;
      if (ok) score++;
      const fb = P("fb");
      fb.style.setProperty("--k", ok ? "var(--env)" : "var(--guard)");
      fb.innerHTML = `<b>${ok ? "맞았습니다" : "정답: " + o.names[ans]}</b> — ${SV.esc(why)}`;
      locked = true; i++;
      SV.set(o.prefix + "-o1", `${i} / ${N}`); SV.set(o.prefix + "-o2", String(score), score === i ? "good" : "");
      P("bar").style.width = (i / N) * 100 + "%";
      setTimeout(() => { locked = false; show(); }, 1200);
    }));
    SV.set(o.prefix + "-o1", `0 / ${N}`);
    show();
  };
  /** 재생 버튼: 누르면 step(dt)을 프레임마다 부르고, step이 false를 돌려주면 멈춘다. */
  SV.player = (btn, el, step, labels = ["▶ 재생", "❚❚ 멈춤"]) => {
    if (typeof btn === "string") btn = document.getElementById(btn);
    const lp = SV.loop(el, (dt) => { if (step(dt) === false) { lp.stop(); btn.textContent = labels[0]; } });
    btn.addEventListener("click", () => { if (lp.running) { lp.stop(); btn.textContent = labels[0]; } else { lp.start(); btn.textContent = labels[1]; } });
    return lp;
  };

  /* ---------------------------------------------------------------- shell */
  function root() { return document.body.dataset.root || ""; }
  function buildShell() {
    const r = root();
    const home = r || "./";
    const cur = document.body.dataset.chapter;
    const ch = SV.CHAPTERS.find((c) => c.slug === cur);
    const chapterHref = (c) => `${r}chapters/${c.slug}.html`;

    const top = document.createElement("header");
    top.className = "ca-top";
    top.innerHTML = `<div class="in">
      <button class="ca-iconbtn" id="ca-menu" aria-label="전체 목차 열기" aria-expanded="false">☰</button>
      <a class="ca-brand" href="${home}"><img src="${r}favicon.svg" alt="">${SV.BRAND}</a>
      ${ch ? `<span class="ca-crumb"><b>${ch.num}</b>${ch.title}</span>` : `<span class="ca-crumb">LLM · 서빙 엔진 · 에이전트</span>`}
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
      ${SV.CHAPTERS.map((c) => `<a href="${chapterHref(c)}" class="${c.slug === cur ? "cur" : ""}"><span>${c.num}</span>${c.title}</a>`).join("")}
      <h4 style="margin-top:20px">SHELF</h4><a href="${r}../"><span>↩</span>열린 실험서가로 돌아가기</a></nav>`;
    document.body.appendChild(drawer);
    const menu = SV.el("ca-menu");
    const setOpen = (v) => { drawer.classList.toggle("open", v); menu.setAttribute("aria-expanded", v); };
    menu.addEventListener("click", () => setOpen(true));
    drawer.querySelector(".scrim").addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    SV.el("ca-theme").addEventListener("click", SV.toggleTheme);

    const main = document.querySelector("main");
    if (main && !main.id) main.id = "content";
    initSearch(r);
    // 실험 제목 옆에 바로가기 링크
    SV.$$(".sim[id]").forEach((s) => {
      const h = s.querySelector(".sim-head");
      if (h && !h.querySelector(".sim-link")) h.insertAdjacentHTML("beforeend", `<a class="sim-link" href="#${s.id}" title="이 실험으로 가는 링크" aria-label="이 실험으로 가는 링크">#</a>`);
    });

    // 장 페이지: 오른쪽 목차와 이전/다음 장
    const layout = document.querySelector(".ca-layout");
    if (layout && main) {
      const secs = SV.$$("main.chapter > section[id]");
      const toc = document.createElement("aside");
      toc.className = "ca-toc";
      toc.innerHTML = "<h4>ON THIS PAGE</h4>" + secs.map((s) => {
        const h = s.querySelector("h2");
        return h ? `<a href="#${s.id}">${h.textContent.replace(/^\d+\.\d+\s*/, "")}</a>` : "";
      }).join("");
      layout.appendChild(toc);
      const links = SV.$$("a", toc);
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
        const i = SV.CHAPTERS.indexOf(ch);
        const prev = SV.CHAPTERS[i - 1], next = SV.CHAPTERS[i + 1];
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
    foot.innerHTML = `<b>${SV.BRAND}</b> · 그림과 실험으로 배우는 LLM 서빙과 에이전트 · <a href="${r}../">열린 실험서가</a> · <a href="https://github.com/jsg1504/books">GitHub ↗</a><br>실험의 수치는 개념을 보이기 위한 단순화된 모형이며, 인용한 연구 수치 외에는 특정 모델이나 제품의 측정값이 아닙니다.`;
    document.body.appendChild(foot);
  }

  /* ---------------------------------------------------------------- search */
  function initSearch(r) {
    const q = SV.el("hb-q"), box = SV.el("hb-res");
    if (!q) return;
    const items = () => {
      const ch = SV.CHAPTERS.map((c) => ({ k: "CH." + c.num, t: c.title, d: c.desc, href: `${r}chapters/${c.slug}.html` }));
      const gl = SV.GLOSSARY.map((g) => ({ k: "용어", t: g[0] + (g[1] ? " · " + g[1] : ""), d: g[2], href: `${r}chapters/${g[3]}.html` }));
      return ch.concat(gl);
    };
    const render = () => {
      const v = q.value.trim().toLowerCase();
      if (!v) { box.hidden = true; return; }
      const hit = items().filter((it) => (it.t + " " + it.d).toLowerCase().includes(v)).slice(0, 8);
      box.innerHTML = hit.length ? hit.map((it) => `<a href="${it.href}"><span>${it.k}</span><b>${SV.esc(it.t)}</b><small>${SV.esc(it.d)}</small></a>`).join("") : `<div class="none">“${SV.esc(q.value)}”에 맞는 항목이 없습니다</div>`;
      box.hidden = false;
    };
    q.addEventListener("input", render);
    q.addEventListener("focus", render);
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = box.querySelector("a"); if (a) location.href = a.href; } if (e.key === "Escape") { q.value = ""; render(); q.blur(); } });
    document.addEventListener("click", (e) => { if (!e.target.closest(".hb-search")) box.hidden = true; });
  }

  function initQuiz() {
    SV.$$(".quiz").forEach((quiz) => {
      const qs = SV.$$(".quiz-q", quiz);
      let score = 0, answered = 0;
      const sc = document.createElement("div");
      sc.className = "quiz-score";
      sc.textContent = `0 / ${qs.length}`;
      quiz.appendChild(sc);
      qs.forEach((q) => {
        SV.$$(".opt", q).forEach((b) => b.addEventListener("click", () => {
          if (q.classList.contains("done")) return;
          q.classList.add("done");
          const ok = b.hasAttribute("data-correct");
          SV.$$(".opt", q).forEach((o) => { if (o.hasAttribute("data-correct")) o.classList.add("right"); });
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
