/* 규약 자료: 첫 화면의 지도, 1장의 지도, 12장의 채택 판단이 함께 쓴다.
   기준 시점 2026-12-20. 판과 날짜는 각 규약의 공식 문서, 저장소, 발표에서 확인했다.
   stage: stable(정식), beta(베타), draft(초안·미리보기), pilot(시범), merged(다른 규약에 합류) */
(function () {
  "use strict";
  HS.LAYERS = [
    { id: "screen", name: "화면", role: "accent-2", ch: "screen" },
    { id: "editor", name: "에디터", role: "accent", ch: "editor" },
    { id: "tool", name: "도구·데이터", role: "ctx", ch: "mcp" },
    { id: "agent", name: "다른 에이전트", role: "tool", ch: "a2a" },
    { id: "find", name: "발견·신원", role: "state", ch: "discover" },
    { id: "shop", name: "가게", role: "env", ch: "commerce" },
    { id: "pay", name: "지갑", role: "guard", ch: "pay" },
  ];
  HS.STAGE = { stable: "정식", beta: "베타", draft: "초안·미리보기", pilot: "시범", merged: "합류" };
  HS.SPECS = [
    { id: "mcp", name: "MCP", full: "Model Context Protocol", layer: "tool", by: "Anthropic에서 시작, 지금은 AAIF", first: "2024-11-25", ver: "2026-07-28", date: "2026-07-28", stage: "stable", does: "에이전트에 도구, 자원, 프롬프트를 꽂는다.", ch: "mcp", src: "https://modelcontextprotocol.io/specification/2026-07-28" },
    { id: "apps", name: "MCP Apps", full: "MCP Apps 확장", layer: "screen", by: "MCP의 공식 확장", first: "2026-01-26", ver: "2026-01-26", date: "2026-01-26", stage: "stable", does: "서버가 만든 작은 앱을 울타리(샌드박스) 안에서 보여 준다.", ch: "screen", src: "https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/" },
    { id: "agui", name: "AG-UI", full: "Agent-User Interaction Protocol", layer: "screen", by: "CopilotKit", ver: "1.0", date: "2026-09-18", stage: "stable", does: "에이전트가 하는 일을 이벤트로 화면에 흘려보낸다.", ch: "screen", src: "https://docs.ag-ui.com/spec/1.0/basic" },
    { id: "a2ui", name: "A2UI", full: "A2UI", layer: "screen", by: "Google", first: "2025-12-15", ver: "1.0", date: "2026-11-11", stage: "stable", does: "보여 줄 화면을 코드 대신 선언으로 적어 보낸다.", ch: "screen", src: "https://a2ui.org/specification/v1.0-a2ui/" },
    { id: "acpc", name: "ACP (에디터)", full: "Agent Client Protocol", layer: "editor", by: "Zed와 JetBrains", first: "2025-08-27", ver: "v1 (v2는 미리보기)", date: "2026-11-20", stage: "stable", does: "코딩 에이전트와 에디터를 잇는다.", ch: "editor", src: "https://agentclientprotocol.com/" },
    { id: "a2a", name: "A2A", full: "Agent2Agent Protocol", layer: "agent", by: "Google에서 시작, 지금은 AAIF", first: "2025-04-09", ver: "1.0.1", date: "2026-05-28", stage: "stable", does: "속을 모르는 다른 에이전트에게 일을 맡기고 결과를 받는다.", ch: "a2a", src: "https://a2a-protocol.org/latest/specification/" },
    { id: "ibm", name: "ACP (IBM)", full: "Agent Communication Protocol", layer: "agent", by: "IBM, 리눅스 재단", ver: "A2A에 합류", date: "2025-08-29", stage: "merged", does: "에이전트끼리 말하는 규약이었다. 2025년 8월 A2A로 합쳐졌다.", ch: "stack", src: "https://lfaidata.foundation/?p=7689" },
    { id: "anp", name: "ANP", full: "Agent Network Protocol", layer: "agent", by: "커뮤니티", ver: "1.2", date: "2026-09-24", stage: "beta", does: "분산 신원(DID)으로 에이전트끼리 서로를 확인하고 찾는다. 메타 프로토콜 부분은 아직 초안이다.", ch: "discover", src: "https://github.com/agent-network-protocol/AgentNetworkProtocol" },
    { id: "catalog", name: "AI Catalog", full: "AI Catalog", layer: "find", by: "여러 프로젝트 공동", ver: "0.9", date: "2026-11-19", stage: "draft", does: "한 도메인이 가진 에이전트, MCP 서버, 스킬을 한 파일에 적는다.", ch: "discover", src: "https://ai-catalog.io/" },
    { id: "dnsaid", name: "DNS-AID", full: "DNS for AI Discovery", layer: "find", by: "리눅스 재단", ver: "초안 00", date: "2026-05-27", stage: "draft", does: "에이전트의 주소를 DNS 기록으로 알린다.", ch: "discover", src: "https://www.linuxfoundation.org/press/linux-foundation-announces-dns-aid-project-to-advance-decentralized-ai-agent-discovery" },
    { id: "wba", name: "Web Bot Auth", full: "Web Bot Auth", layer: "find", by: "IETF 작업반", ver: "초안 01", date: "2026-10-29", stage: "draft", does: "봇이 보낸 HTTP 요청에 서명을 붙여 누구인지 밝힌다.", ch: "discover", src: "https://datatracker.ietf.org/doc/draft-ietf-webbotauth-httpsig-protocol/" },
    { id: "acps", name: "ACP (상거래)", full: "Agentic Commerce Protocol", layer: "shop", by: "OpenAI와 Stripe", first: "2025-09-29", ver: "2026-04-17", date: "2026-04-17", stage: "beta", does: "대화 안에서 장바구니를 만들고 결제까지 마친다.", ch: "commerce", src: "https://github.com/agentic-commerce-protocol/agentic-commerce-protocol" },
    { id: "ucp", name: "UCP", full: "Universal Commerce Protocol", layer: "shop", by: "Google, Shopify 등", first: "2026-01-11", ver: "2026-08-25", date: "2026-08-25", stage: "stable", does: "가게가 할 수 있는 일을 프로필로 내놓고 서로 맞춰 쓴다.", ch: "commerce", src: "https://ucp.dev/latest/specification/overview/" },
    { id: "ap2", name: "AP2", full: "Agent Payments Protocol", layer: "pay", by: "Google에서 시작, FIDO 얼라이언스에 기부", first: "2025-09-16", ver: "0.2.0", date: "2026-04-28", stage: "draft", does: "사람이 무엇을 허락했는지 서명된 위임장으로 증명한다.", ch: "pay", src: "https://github.com/google-agentic-commerce/AP2/blob/main/docs/ap2/specification.md" },
    { id: "x402", name: "x402", full: "x402", layer: "pay", by: "Coinbase에서 시작, 지금은 x402 재단", first: "2025-05", ver: "V2", date: "2025-12-11", stage: "stable", does: "HTTP 402 응답으로 값을 부르고 그 자리에서 치른다.", ch: "pay", src: "https://github.com/x402-foundation/x402" },
    { id: "mpp", name: "MPP", full: "Machine Payments Protocol", layer: "pay", by: "Stripe와 Tempo", first: "2026-03-18", ver: "IETF 초안 01", date: "2026-09-09", stage: "draft", does: "HTTP 인증 머리를 빌려 카드, 라이트닝, 스테이블코인 결제를 싣는다.", ch: "pay", src: "https://stripe.com/blog/machine-payments-protocol" },
    { id: "tap", name: "Visa TAP", full: "Trusted Agent Protocol", layer: "pay", by: "Visa", first: "2025-10-14", ver: "시범", date: "2025-12-18", stage: "pilot", does: "에이전트가 서명으로 자기가 누구이고 왜 왔는지 가게에 알린다.", ch: "pay", src: "https://corporate.visa.com/en/sites/visa-perspectives/newsroom/visa-unveils-trusted-agent-protocol-for-ai-commerce.html" },
  ];
  HS.spec = (id) => HS.SPECS.find((s) => s.id === id);
  HS.layer = (id) => HS.LAYERS.find((l) => l.id === id);
  /** "2026-07-28" → 2026.57 */
  HS.yr = (d) => { const [y, m, q] = d.split("-").map(Number); return y + (m - 1) / 12 + ((q || 15) - 1) / 365; };
})();
