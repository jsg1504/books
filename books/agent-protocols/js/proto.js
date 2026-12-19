/* HandshakeBook 규약 부품 2: 브라우저 안에서 진짜로 도는 작은 MCP 서버와 클라이언트(2026-07-28 판의 규칙).
   규격: https://modelcontextprotocol.io/specification/2026-07-28 . 네트워크에는 아무것도 보내지 않는다. */
(function () {
  const HS = window.HS, V = "2026-07-28", NS = "io.modelcontextprotocol/";
  const NAMED = { "tools/call": "name", "prompts/get": "name", "resources/read": "uri" };
  const ascii = (s) => /^[\x21-\x7e]([\x20-\x7e]*[\x21-\x7e])?$/.test(s) && !/^=\?base64\?.*\?=$/.test(s);
  /** 머리에 실을 수 없는 이름(한글, 앞뒤 빈칸 등)은 =?base64?…?= 로 싼다 */
  const headEnc = (s) => (ascii(s) ? s : `=?base64?${HS.b64(s)}?=`);
  const headDec = (s) => { const m = /^=\?base64\?(.*)\?=$/.exec(s); if (!m) return s; try { return HS.unb64(m[1]); } catch (e) { return null; } };

  /** JSON Schema의 작은 부분(type, required, properties, enum, additionalProperties, minimum, maximum, pattern) */
  function schema(v, s, at = "") {
    const t = v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v, out = [], nm = at || "입력";
    if (s.type && !(s.type === t || (s.type === "number" && t === "integer"))) return [`${nm}: ${s.type}이어야 하는데 ${t}이다`];
    if (s.enum && !s.enum.includes(v)) out.push(`${nm}: ${s.enum.join(", ")} 가운데 하나여야 한다`);
    if (s.minimum != null && v < s.minimum) out.push(`${nm}: ${s.minimum} 이상이어야 한다`);
    if (s.maximum != null && v > s.maximum) out.push(`${nm}: ${s.maximum} 이하여야 한다`);
    if (s.pattern && !new RegExp(s.pattern).test(v)) out.push(`${nm}: 모양이 ${s.pattern} 이어야 한다`);
    if (t === "object") {
      (s.required || []).forEach((k) => { if (!Object.prototype.hasOwnProperty.call(v, k)) out.push(`${k}가 빠졌다`); });
      Object.keys(v).forEach((k) => { const p = s.properties && Object.prototype.hasOwnProperty.call(s.properties, k) ? s.properties[k] : null; if (p) out.push(...schema(v[k], p, k)); else if (s.additionalProperties === false) out.push(`모르는 칸이다: ${k}`); });
    }
    return out;
  }

  /** 요청 한 통을 만든다 → {line, headers, body} */
  function request(id, method, params = {}, o = {}) {
    const _meta = { [NS + "protocolVersion"]: o.version || V, [NS + "clientInfo"]: { name: "my-agent", version: "1.0.0" }, [NS + "clientCapabilities"]: o.caps || {} };
    const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "MCP-Protocol-Version": o.version || V, "Mcp-Method": method };
    if (NAMED[method]) headers["Mcp-Name"] = headEnc(String(params[NAMED[method]]));
    return { line: "POST /mcp HTTP/1.1", headers, body: { jsonrpc: "2.0", id, method, params: { ...params, _meta } } };
  }

  /** 서버가 일을 시작하기 전에 보는 것. rows는 점검표, 거절이면 {status, code, message, data} */
  function check(req, versions = [V]) {
    const h = {}; Object.entries(req.headers || {}).forEach(([k, v]) => (h[k.toLowerCase()] = v));
    const rows = [], b = req.body, r = HS.rpc(b), id = b && typeof b === "object" && !Array.isArray(b) && b.id != null ? b.id : null;
    let bad = null;
    const row = (ok, name, why, err) => { rows.push([ok ? "ok" : "no", name, why]); if (!ok && !bad) bad = { id, ...err }; return ok; };
    const shape = row(!r.errs.length && r.kind === "request" && b.id !== null, "편지의 모양", r.errs[0] || (r.kind !== "request" ? "요청이 아니다" : b.id === null ? "id가 null이다" : "JSON-RPC 요청이 맞다"), { status: 400, code: -32600, message: "Invalid Request" });
    if (!shape) return { rows, bad };
    const m = (b.params && b.params._meta) || {}, hv = h["mcp-protocol-version"], mv = m[NS + "protocolVersion"], mm = (what) => ({ status: 400, code: -32020, message: what });
    row(hv != null, "머리: MCP-Protocol-Version", hv == null ? "빠졌다" : hv, mm("Header mismatch: MCP-Protocol-Version header is missing"));
    row(h["mcp-method"] === b.method, "머리: Mcp-Method", h["mcp-method"] == null ? "빠졌다" : h["mcp-method"] === b.method ? "본문의 method와 같다" : `본문은 ${b.method}인데 머리는 ${h["mcp-method"]}`, mm(h["mcp-method"] == null ? "Header mismatch: Mcp-Method header is missing" : `Header mismatch: Mcp-Method header value '${h["mcp-method"]}' does not match body value '${b.method}'`));
    const nk = NAMED[b.method];
    if (nk) { const hn = h["mcp-name"], bn = b.params && b.params[nk], ok = hn != null && headDec(hn) === bn; row(ok, "머리: Mcp-Name", hn == null ? "빠졌다" : ok ? `본문의 ${nk}과 같다` : `본문은 ${bn}인데 머리는 ${headDec(hn)}`, mm(hn == null ? "Header mismatch: Mcp-Name header is missing" : `Header mismatch: Mcp-Name header value '${headDec(hn)}' does not match body value '${bn}'`)); }
    else rows.push(["na", "머리: Mcp-Name", "이 일에는 필요 없다"]);
    const need = [NS + "protocolVersion", NS + "clientCapabilities"].filter((k) => m[k] == null);
    row(!need.length, "본문: _meta의 필수 칸", need.length ? need.map((k) => k.slice(NS.length)).join(", ") + "가 빠졌다" : "판과 능력이 있다", { status: 400, code: -32602, message: `Invalid params: missing _meta ${need.join(", ")}` });
    if (hv != null && mv != null) {
      row(hv === mv, "머리와 본문의 판", hv === mv ? "같다" : `머리는 ${hv}, 본문은 ${mv}`, mm(`Header mismatch: MCP-Protocol-Version header value '${hv}' does not match body value '${mv}'`));
      row(versions.includes(mv), "아는 판인가", versions.includes(mv) ? mv : `${mv}는 모른다`, { status: 400, code: -32022, message: "Unsupported protocol version", data: { supported: versions, requested: mv } });
    }
    return { rows, bad };
  }
  const reply = (status, body) => ({ status, line: `HTTP/1.1 ${status} ${{ 200: "OK", 400: "Bad Request", 404: "Not Found" }[status]}`, headers: { "Content-Type": "application/json" }, body });

  /** 작은 MCP 서버. o = {name, versions, tools:[{name, description, inputSchema, run(args, ctx)}], resources:[{uri,name,mimeType,read()}], prompts:[{name,description,arguments,get(args)}], ttlMs, instructions}
      run이 문자열이나 객체를 돌려주면 성공, HS.mcp.fail(글)을 던지면 isError, {inputRequests, requestState}를 돌려주면 되묻기다 */
  function server(o) {
    const meta = { [NS + "serverInfo"]: { name: o.name, version: "1.0.0" } }, versions = o.versions || [V];
    const keep = { ttlMs: o.ttlMs == null ? 300000 : o.ttlMs, cacheScope: o.cacheScope || "public" };
    const pub = (t) => { const { run, read, get, ...x } = t; return x; };
    return function handle(req) {
      const { rows, bad } = check(req, versions);
      const err = (status, code, message, data) => ({ ...reply(status, { jsonrpc: "2.0", id: req.body && req.body.id != null ? req.body.id : null, error: { code, message, ...(data ? { data } : {}) } }), rows });
      if (bad) return err(bad.status, bad.code, bad.message, bad.data);
      const b = req.body, p = b.params || {}, ok = (r) => ({ ...reply(200, { jsonrpc: "2.0", id: b.id, result: { resultType: "complete", ...r, _meta: meta } }), rows });
      switch (b.method) {
        case "server/discover": return ok({ supportedVersions: versions, capabilities: { ...(o.tools ? { tools: {} } : {}), ...(o.resources ? { resources: {} } : {}), ...(o.prompts ? { prompts: {} } : {}) }, ...(o.instructions ? { instructions: o.instructions } : {}), ...keep });
        case "tools/list": if (o.tools) return ok({ tools: o.tools.map(pub), ...keep }); break;
        case "resources/list": if (o.resources) return ok({ resources: o.resources.map(pub), ...keep }); break;
        case "prompts/list": if (o.prompts) return ok({ prompts: o.prompts.map(pub), ...keep }); break;
        case "resources/read": if (o.resources) { const r = o.resources.find((x) => x.uri === p.uri); return r ? ok({ contents: [{ uri: r.uri, mimeType: r.mimeType, text: r.read() }], ...keep }) : err(200, -32602, "Resource not found", { uri: p.uri }); } break;
        case "prompts/get": if (o.prompts) { const r = o.prompts.find((x) => x.name === p.name); return r ? ok({ description: r.description, messages: [{ role: "user", content: { type: "text", text: r.get(p.arguments || {}) } }] }) : err(200, -32602, `Unknown prompt: ${p.name}`); } break;
        case "tools/call": if (o.tools) {
          const t = o.tools.find((x) => x.name === p.name);
          if (!t) return err(200, -32602, `Unknown tool: ${p.name}`);
          const say = (text, isError, sc) => ok({ content: [{ type: "text", text }], ...(sc ? { structuredContent: sc } : {}), isError });
          const miss = schema(p.arguments === undefined ? {} : p.arguments, t.inputSchema);
          if (miss.length) return say(miss.join(". "), true);
          try {
            const r = t.run(p.arguments || {}, { inputResponses: p.inputResponses, requestState: p.requestState, caps: p._meta[NS + "clientCapabilities"], headers: req.headers });
            if (r && r.inputRequests) return { ...reply(200, { jsonrpc: "2.0", id: b.id, result: { resultType: "input_required", inputRequests: r.inputRequests, ...(r.requestState ? { requestState: r.requestState } : {}), _meta: meta } }), rows };
            return typeof r === "string" ? say(r, false) : say(JSON.stringify(r), false, r);
          } catch (e) { if (e && e.tool) return say(e.message, true); throw e; }
        } break;
        default:
      }
      return err(404, -32601, "Method not found");
    };
  }
  const fail = (m) => Object.assign(new Error(m), { tool: true });
  HS.mcp = { V, NS, request, check, server, schema, fail, headEnc, headDec };
})();

/* A2A 1.0의 명함 검사와 작업 상태. 필수 칸은 a2a.proto의 REQUIRED 표시를 따른다 */
(function () {
  const HS = window.HS, has = (o, k) => o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
  const STATE = {
    TASK_STATE_SUBMITTED: ["접수", "go", "받아 두었다"], TASK_STATE_WORKING: ["진행", "go", "일하고 있다"],
    TASK_STATE_INPUT_REQUIRED: ["입력 필요", "pause", "사람의 답을 기다린다"], TASK_STATE_AUTH_REQUIRED: ["인증 필요", "pause", "허락이나 로그인을 기다린다"],
    TASK_STATE_COMPLETED: ["완료", "end", "잘 끝났다"], TASK_STATE_FAILED: ["실패", "end", "하다가 잘못됐다"], TASK_STATE_CANCELED: ["취소", "end", "맡긴 쪽이 그만두었다"], TASK_STATE_REJECTED: ["거절", "end", "하지 않기로 했다"],
  };
  const BIND = ["JSONRPC", "GRPC", "HTTP+JSON"];
  /** 명함을 검사한다 → {rows, missing, ok}. 빠진 필수 칸은 no, 권하지 않는 것은 warn */
  function card(c) {
    const rows = [], miss = [];
    if (!c || typeof c !== "object" || Array.isArray(c)) return { rows: [["no", "명함이 객체가 아니다"]], missing: ["card"], ok: false };
    const need = (k, t, why) => { const v = c[k], ok = has(c, k) && (t === "array" ? Array.isArray(v) : t === "object" ? v && typeof v === "object" && !Array.isArray(v) : typeof v === t && v !== ""); if (!ok) miss.push(k); rows.push([ok ? "ok" : "no", k, ok ? why : has(c, k) ? "모양이 틀렸다" : "필수인데 없다"]); return ok; };
    need("name", "string", "이름"); need("description", "string", "무엇을 하는 에이전트인가"); need("version", "string", "이 에이전트의 판(규약의 판이 아니다)");
    if (need("supportedInterfaces", "array", "말을 걸 주소와 방식")) {
      if (!c.supportedInterfaces.length) { miss.push("supportedInterfaces"); rows.push(["no", "supportedInterfaces", "비어 있어 말을 걸 곳이 없다"]); }
      c.supportedInterfaces.forEach((x, i) => { const m = ["url", "protocolBinding", "protocolVersion"].filter((k) => !has(x, k)); if (m.length) { miss.push(`interface ${i + 1}`); rows.push(["no", `길 ${i + 1}`, m.join(", ") + "가 없다"]); } else if (!/^https:/.test(x.url)) rows.push(["warn", `길 ${i + 1}`, "https가 아니다"]); });
    }
    need("capabilities", "object", "스트리밍, 푸시 알림 같은 능력"); need("defaultInputModes", "array", "받을 수 있는 자료의 종류"); need("defaultOutputModes", "array", "돌려줄 자료의 종류");
    if (need("skills", "array", "할 줄 아는 일")) {
      if (!c.skills.length) rows.push(["warn", "skills", "비어 있다. 무엇을 맡길지 알 수 없다"]);
      c.skills.forEach((s, i) => { const m = ["id", "name", "description", "tags"].filter((k) => !has(s, k)); if (m.length) { miss.push(`skill ${i + 1}`); rows.push(["no", `재주 ${i + 1}`, m.join(", ") + "가 없다"]); } });
    }
    if (has(c, "url")) rows.push(["warn", "url", "옛 판(0.3)의 칸이다. 1.0은 supportedInterfaces를 쓴다"]);
    return { rows, missing: miss, ok: !miss.length };
  }
  /** 적힌 순서대로 보며 내가 할 줄 아는 첫 번째 길을 고른다 */
  const pick = (c, mine) => ((c && Array.isArray(c.supportedInterfaces) ? c.supportedInterfaces : []).find((x) => x && mine.includes(x.protocolBinding)) || null);
  /** 서명할 글 만들기(규격 8.4.1): signatures를 빼고, 꼭 있어야 하는 칸이 아닌 빈 배열을 빼고, JCS로 줄 세운다 */
  const DROP = new Set(["extensions", "examples", "inputModes", "outputModes", "securityRequirements", "signatures"]);
  const strip = (v) => { if (Array.isArray(v)) return v.map(strip); if (!v || typeof v !== "object") return v; const o = {}; Object.keys(v).forEach((k) => { if (DROP.has(k) && Array.isArray(v[k]) && !v[k].length) return; o[k] = strip(v[k]); }); return o; };
  const canon = (c) => { const o = { ...c }; delete o.signatures; return HS.jcs(strip(o)); };
  HS.a2a = { V: "1.0", STATE, BIND, card, pick, canon, kind: (s) => STATE[s][1], end: (s) => STATE[s][1] === "end" };
})();

/* A2UI 1.0의 작은 그리개. 기본 목록 가운데 아홉 부품만 그린다. 글은 언제나 textContent로만 넣는다 */
(function () {
  const HS = window.HS, CAT = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";
  const NEED = { Text: ["text"], Card: ["child"], Column: ["children"], Row: ["children"], Button: ["child", "action"], TextField: ["label", "value"], CheckBox: ["label", "value"], ChoicePicker: ["options", "value"], Divider: [] };
  const KEYS = ["createSurface", "updateComponents", "updateDataModel", "deleteSurface"], own = (o, k) => o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
  const toks = (p) => String(p || "/").split("/").filter(Boolean).map((t) => t.replace(/~1/g, "/").replace(/~0/g, "~"));
  const get = (d, p) => toks(p).reduce((o, t) => (own(o, t) ? o[t] : undefined), d);
  const put = (d, p, v) => { const t = toks(p); if (!t.length) return v; const r = JSON.parse(JSON.stringify(d || {})); let o = r; t.slice(0, -1).forEach((k) => { if (!own(o, k) || o[k] === null || typeof o[k] !== "object") Object.defineProperty(o, k, { value: {}, writable: true, enumerable: true, configurable: true }); o = o[k]; }); Object.defineProperty(o, t[t.length - 1], { value: v, writable: true, enumerable: true, configurable: true }); return r; };
  /** 화면 묶음 하나. apply(편지) → {ok} 또는 {ok:false, error: 규격의 오류 모양}. render(칸, 보내기) */
  function make() {
    const S = {}; let hist = [];
    const fail = (surfaceId, path, message, code = "VALIDATION_FAILED") => ({ ok: false, error: { version: "1.0", error: { code, surfaceId: surfaceId || "", path, message } } });
    function comps(id, list) {
      if (!Array.isArray(list)) return fail(id, "/components", "components는 배열이어야 한다");
      for (let i = 0; i < list.length; i++) {
        const c = list[i], at = `/components/${i}`; if (!c || typeof c !== "object") return fail(id, at, "부품이 객체가 아니다");
        if (typeof c.id !== "string" || !/^[\p{L}_][\p{L}\p{N}_]*$/u.test(c.id)) return fail(id, at + "/id", `부품 이름으로 쓸 수 없다: ${c.id}`);
        if (!own(NEED, c.component)) return fail(id, at + "/component", `목록에 없는 부품이다: ${c.component}`);
        const m = NEED[c.component].find((k) => !own(c, k)); if (m) return fail(id, `${at}/${m}`, `${c.component}에 ${m} 칸이 없다`);
      }
      list.forEach((c) => (S[id].comps[c.id] = c)); return { ok: true };
    }
    function apply(m) {
      if (!m || typeof m !== "object" || Array.isArray(m)) return fail("", "", "편지가 객체가 아니다");
      if (m.version !== "1.0") return fail("", "/version", "version은 \"1.0\"이어야 한다");
      const k = KEYS.filter((x) => own(m, x)); if (k.length !== 1) return fail("", "", "편지 한 통에는 한 가지 일만 담는다");
      const b = m[k[0]] || {}, id = b.surfaceId; if (typeof id !== "string" || !id) return fail("", "/surfaceId", "surfaceId가 없다");
      if (k[0] === "createSurface") { if (own(S, id)) return fail(id, "/surfaceId", "이미 있는 화면이다"); if (b.catalogId !== CAT) return fail(id, "/catalogId", "이 그리개가 모르는 목록이다"); S[id] = { comps: {}, data: b.dataModel || {} }; if (b.components) return comps(id, b.components); return { ok: true }; }
      if (!own(S, id)) return fail(id, "/surfaceId", "아직 만들지 않은 화면이다");
      if (k[0] === "updateComponents") return comps(id, b.components);
      if (k[0] === "deleteSurface") { delete S[id]; return { ok: true }; }
      if (!own(b, "value")) return fail(id, "/value", "value가 없다"); S[id].data = put(S[id].data, b.path, b.value); return { ok: true };
    }
    function render(box, send) {
      box.textContent = ""; let drawn = 0, miss = 0;
      for (const sid of Object.keys(S)) {
        const s = S[sid], ups = [], val = (v) => (own(v, "@path") ? get(s.data, v["@path"]) : own(v, "@call") ? "(함수)" : v), el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
        const refresh = () => ups.forEach((f) => f()), bind = (v, x) => { if (own(v, "@path")) { s.data = put(s.data, v["@path"], x); refresh(); } };
        const draw = (id, up) => {
          const c = s.comps[id]; if (!c || up.includes(id)) { miss++; const e = el("span", "au-miss"); e.textContent = up.includes(id) ? "자기 자신을 품었다" : `아직 안 온 부품: ${id}`; return e; }
          drawn++; const kid = (x) => draw(x, up.concat(id)), w = (e) => { if (typeof c.weight === "number") e.style.flexGrow = c.weight; return e; };
          if (c.component === "Text") { const e = el("span", "au-text"); ups.push(() => { const v = val(c.text), t = v === undefined || v === null ? "…" : typeof v === "number" ? HS.fmt(v) : String(v), h = /^#+\s/.test(t); e.className = "au-text" + (h ? " h" : "") + (c.variant === "caption" ? " cap" : ""); e.textContent = h ? t.replace(/^#+\s/, "") : t; }); return w(e); }
          if (c.component === "Card") { const e = el("div", "au-card"); e.append(kid(c.child)); return w(e); }
          if (c.component === "Column" || c.component === "Row") { const e = el("div", c.component === "Row" ? "au-row" : "au-col"); if (c.justify === "spaceBetween") e.style.justifyContent = "space-between"; (Array.isArray(c.children) ? c.children : []).forEach((x) => e.append(kid(x))); return w(e); }
          if (c.component === "Divider") return el("hr", "au-hr");
          if (c.component === "Button") { const e = el("button", "btn" + (c.variant === "primary" ? " primary" : "")); e.type = "button"; e.append(kid(c.child)); e.addEventListener("click", () => { const ev = c.action && c.action.event; if (!ev) return; const ctx = {}; Object.entries(ev.context || {}).forEach(([k, v]) => (ctx[k] = val(v))); send({ version: "1.0", action: { name: ev.name, surfaceId: sid, sourceComponentId: id, timestamp: new Date().toISOString().slice(0, 19) + "Z", ...(ev.userMessage ? { userMessage: val(ev.userMessage) } : {}), context: ctx } }); }); return w(e); }
          const lab = el("label", "au-f"), cap = el("span", "cap"); ups.push(() => (cap.textContent = val(c.label) === undefined ? "" : String(val(c.label))));
          if (c.component === "TextField") { const i = el("input", "textin"); i.type = "text"; ups.push(() => { const v = val(c.value); if (document.activeElement !== i) i.value = v === undefined || v === null ? "" : String(v); }); i.addEventListener("input", () => bind(c.value, i.value)); lab.append(cap, i); return w(lab); }
          if (c.component === "CheckBox") { const i = el("input"); i.type = "checkbox"; ups.push(() => (i.checked = val(c.value) === true)); i.addEventListener("change", () => bind(c.value, i.checked)); lab.classList.add("chk"); lab.append(i, cap); return w(lab); }
          const g = el("div", "au-f"), r = el("div", "au-opts"); g.append(cap, r); (Array.isArray(c.options) ? c.options : []).forEach((o) => { const b = el("button", "au-opt"); b.type = "button"; b.textContent = String(val(o.label)); ups.push(() => { const v = val(c.value), on = Array.isArray(v) ? v.includes(o.value) : v === o.value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); b.addEventListener("click", () => bind(c.value, [o.value])); r.append(b); }); return w(g);
        };
        if (own(s.comps, "root")) { box.append(draw("root", [])); refresh(); }
      }
      return { drawn, miss, comps: Object.values(S).reduce((n, s) => n + Object.keys(s.comps).length, 0) };
    }
    return { apply, render, surfaces: S, log: hist };
  }
  HS.a2ui = { CAT, NEED, make };
})();

/* 가게 규약: UCP의 능력 맞추기, 한도가 걸린 결제 토큰의 규칙 */
(function () {
  const HS = window.HS, arr = (x) => (Array.isArray(x) ? x : [x]);
  /** UCP 2026-08-25의 교집합 규칙. 능력 = {이름: {v:[판…], ext?: 부모(들), req?: {이름: 최소 판}}}
      → {active:{이름:판}, log:[[이름, 결과, 까닭]]}  결과: ok|none|version|orphan|req */
  function negotiate(biz, plat) {
    const A = {}, log = [];
    Object.keys(biz).forEach((n) => {
      if (!plat[n] || !plat[n].v.length || !biz[n].v.length) { log.push([n, "none", !biz[n].v.length ? "가게에 없다" : "에이전트 쪽에 없다"]); return; }
      const both = biz[n].v.filter((x) => plat[n].v.includes(x)).sort(); if (!both.length) { log.push([n, "version", "같은 판이 없다"]); return; }
      A[n] = both[both.length - 1];
    });
    for (let go = true; go; ) {
      go = false;
      Object.keys(A).forEach((n) => { const p = biz[n].ext; if (p && !arr(p).some((x) => x in A)) { delete A[n]; log.push([n, "orphan", `기댈 능력이 없다: ${arr(p).join(", ")}`]); go = true; } });
      Object.keys(A).forEach((n) => { const r = biz[n].req || {}, bad = Object.keys(r).find((k) => k in A && A[k] < r[k]); if (bad) { delete A[n]; log.push([n, "req", `${bad}의 판이 ${r[bad]}보다 낮다`]); go = true; } });
    }
    Object.keys(A).forEach((n) => log.push([n, "ok", A[n]])); return { active: A, log };
  }
  /** 결제 토큰 금고: 발급한 한도 안에서 한 번만 쓸 수 있다. 같은 멱등키면 처음의 답을 돌려준다 */
  function vault() {
    const T = {}, seen = {};
    return {
      issue(allowance) { const b = new Uint8Array(8); crypto.getRandomValues(b); const id = "vt_" + [...b].map((x) => x.toString(36).padStart(2, "0")).join("").slice(0, 13).toUpperCase(); T[id] = { a: { ...allowance }, used: false }; return id; },
      charge(id, q, key) {
        const body = HS.jcs({ id, ...q }); if (key && seen[key]) return seen[key].body === body ? { ...seen[key].res, replay: true } : { ok: false, status: 409, code: "idempotency_conflict", rows: [["no", "멱등키", "같은 열쇠로 다른 내용을 보냈다"]] };
        const t = T[id], a = t && t.a, rows = []; const ck = (c, n, why) => { rows.push([c ? "ok" : "no", n, why]); return c; };
        if (!t) return { ok: false, status: 404, code: "unknown_token", rows: [["no", "토큰", "모르는 토큰이다"]] };
        let ok = ck(!t.used, "한 번만", t.used ? "벌써 쓴 토큰이다" : "아직 쓰지 않았다");
        ok = ck(q.merchant_id === a.merchant_id, "가게", q.merchant_id === a.merchant_id ? "허락한 가게다" : "다른 가게다") && ok;
        ok = ck(q.checkout_session_id === a.checkout_session_id, "계산대", q.checkout_session_id === a.checkout_session_id ? "그 계산대다" : "다른 계산대다") && ok;
        ok = ck(q.currency === a.currency, "통화", q.currency === a.currency ? q.currency : `${a.currency}만 된다`) && ok;
        ok = ck(q.amount <= a.max_amount, "금액", q.amount <= a.max_amount ? `${HS.fmt(q.amount)} ≤ ${HS.fmt(a.max_amount)}` : `${HS.fmt(q.amount)} > ${HS.fmt(a.max_amount)}`) && ok;
        ok = ck(q.now < a.expires_at, "기한", q.now < a.expires_at ? "기한 안이다" : "기한이 지났다") && ok;
        if (ok) t.used = true; const res = { ok, status: ok ? 200 : 402, code: ok ? "captured" : "allowance_violation", rows }; if (key) seen[key] = { body, res }; return res;
      },
    };
  }
  HS.shop = { negotiate, vault };
})();

/* 돈 규약: x402 요구·서명·결산, SD-JWT의 선택 공개(RFC 9901), AP2의 열린·닫힌 위임장 */
(function () {
  const HS = window.HS, dec = (s) => JSON.parse(HS.unb64(s)), jwk = async (kp) => { const j = await crypto.subtle.exportKey("jwk", kp.publicKey); return { kty: j.kty, crv: j.crv, x: j.x, y: j.y }; };
  const rnd = (n) => { const b = new Uint8Array(n); crypto.getRandomValues(b); return b; }, hex = (b) => "0x" + [...b].map((x) => x.toString(16).padStart(2, "0")).join(""), b64 = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
  const SHOP = "0x209693Bc6afc0C5328bA36FaF03C514EF312287C", USDC = "0x036CbD53842c5426634e7929541eC2318f3dCF7e", NET = "eip155:84532", E = "invalid_exact_evm_payload_";
  HS.x402 = {
    b64, SHOP,
    /** 값을 치르라는 요구서(PaymentRequired). amount는 USDC의 100만분의 1 */
    need: (amount) => ({ x402Version: 2, error: "PAYMENT-SIGNATURE header is required", resource: { url: "https://api.example.com/premium-data", description: "Access to premium market data", mimeType: "application/json" }, accepts: [{ scheme: "exact", network: NET, amount: String(amount), asset: USDC, payTo: SHOP, maxTimeoutSeconds: 60, extra: { name: "USDC", version: "2" } }] }),
    async wallet(bal) { const kp = await HS.keys(); return { kp, bal, addr: "0x" + (await HS.sha16(HS.jcs(await jwk(kp)))).slice(0, 40) }; },
    /** 요구서를 읽고 쓸 만큼만 서명한다. 실제는 EIP-712 서명이고 여기서는 P-256으로 대신한다 */
    async pay(w, need, now, cap) {
      const q = need.accepts[0]; if (cap != null && +q.amount > cap) return { refused: true, why: "정해 둔 한도보다 비싸다" };
      const authorization = { from: w.addr, to: q.payTo, value: q.amount, validAfter: String(now - 5), validBefore: String(now + q.maxTimeoutSeconds), nonce: hex(rnd(32)) };
      return { payload: { x402Version: 2, resource: need.resource, accepted: q, payload: { signature: await HS.jws.sign(w.kp, HS.jcs(authorization)), authorization } } };
    },
    /** 결제를 확인하고 결산하는 곳. keys = {지갑 주소: 지갑} */
    facilitator(keys) {
      const used = new Set(); let n = 0;
      const verify = async (p, q, now) => {
        const a = p.payload.authorization, w = keys[a.from], sig = w && (await HS.jws.verify(w.kp, p.payload.signature)) && HS.unb64(p.payload.signature.split(".")[1]) === HS.jcs(a);
        const T = [[sig, "서명", "지갑 주인이 쓴 그대로다", E + "signature"], [a.to === q.payTo, "받는 곳", "요구서의 주소와 같다", E + "recipient_mismatch"], [a.value === q.amount, "금액", `${a.value}, 요구서와 같다`, E + "authorization_value_mismatch"], [now < +a.validBefore && now > +a.validAfter, "시간", `${+a.validBefore - now}초 남았다`, E + "authorization_valid_before"], [!used.has(a.nonce), "일회용 번호", "처음 보는 번호다", "invalid_transaction_state"], [w && w.bal >= +a.value, "잔액", w ? `${HS.fmt(w.bal)} 남아 있다` : "", "insufficient_funds"]];
        const bad = T.find((t) => !t[0]); return { isValid: !bad, ...(bad ? { invalidReason: bad[3] } : {}), rows: T.map(([ok, b, t, e]) => [ok ? "ok" : "no", b, ok ? t : e]) };
      };
      return { verify, async settle(p, q, now) { const v = await verify(p, q, now), a = p.payload.authorization; if (!v.isValid) return { success: false, errorReason: v.invalidReason, transaction: "", network: NET }; used.add(a.nonce); keys[a.from].bal -= +a.value; n++; return { success: true, transaction: hex(rnd(32)), network: NET, payer: a.from }; } };
    },
  };
  HS.sd = {
    salt: () => HS.b64u(rnd(16)),
    /** 배열 한 칸을 봉투에 넣는다 → {d: 조각, dig: 해시, v, salt} */
    async item(v, salt) { const s = salt === undefined ? HS.sd.salt() : salt, d = HS.b64u(JSON.stringify([s, v])); return { d, dig: await HS.sha(d), v, salt: s }; },
    /** 해시 자리({"...": 해시})에 건네받은 조각을 끼운다 → {doc, hidden, stray} */
    async open(doc, discs) {
      const by = {}; for (const d of discs) by[await HS.sha(d)] = dec(d); let hidden = 0; const seen = new Set();
      const go = (x) => { if (Array.isArray(x)) return x.flatMap((y) => { if (y && typeof y === "object" && "..." in y) { const k = y["..."]; if (!by[k]) { hidden++; return []; } seen.add(k); return [go(by[k][by[k].length - 1])]; } return [go(y)]; }); if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, go(v)])); return x; };
      const out = go(doc); return { doc: out, hidden, stray: Object.keys(by).length - seen.size };
    },
  };
  HS.ap2 = {
    /** 가게가 서명한 계산서 */
    checkout: (shop, o) => HS.jws.sign(shop, JSON.stringify({ id: "chk_31", merchant: o.merchant, line_items: [{ id: "li_1", item: { id: o.item, title: o.title }, quantity: 1 }], currency: "KRW", totals: [{ type: "total", amount: o.total }] })),
    /** 사람이 조건에 서명한다. cnf에 일할 에이전트의 열쇠를 못 박는다 */
    async open(user, agent, o) {
      const base = { cnf: { jwk: await jwk(agent) }, iat: o.now, exp: o.now + o.ttl };
      const c = await HS.jws.sign(user, JSON.stringify({ vct: "mandate.checkout.open.1", constraints: [{ type: "checkout.allowed_merchants", allowed: o.merchants }, { type: "checkout.line_items", items: [{ id: "trip", acceptable_items: o.items, quantity: 1 }] }], ...base }));
      const p = await HS.jws.sign(user, JSON.stringify({ vct: "mandate.payment.open.1", constraints: [{ type: "payment.amount_range", currency: "KRW", min: 0, max: o.max }, { type: "payment.allowed_payees", allowed: o.merchants }, { type: "payment.reference", conditional_transaction_id: await HS.sha(c) }], ...base })); return { c, p };
    },
    /** 정해진 계산서 하나에 묶는다. 사람이 앞에 있으면 사람이, 없으면 에이전트가 서명한다 */
    async close(key, jwt, o) { const h = await HS.sha(jwt); return { c: await HS.jws.sign(key, JSON.stringify({ vct: "mandate.checkout.1", checkout_jwt: jwt, checkout_hash: h })), p: await HS.jws.sign(key, JSON.stringify({ vct: "mandate.payment.1", transaction_id: h, payee: o.merchant, payment_amount: { amount: o.total, currency: "KRW" }, payment_instrument: { id: "card-1", type: "card", description: "card ···· 4444" } })) }; },
    body: (jws) => dec(jws.split(".")[1]),
    /** 받은 쪽의 확인. x = {open, closed, user, keys: 열쇠 후보, shop, now, seen} → {shop: 가게의 점검표, pay: 카드 쪽 점검표, ok} */
    async verify(x) {
      const B = HS.ap2.body, cc = B(x.closed.c), cp = B(x.closed.p), chk = B(cc.checkout_jwt), tot = chk.totals[0].amount, S = [], P = [], r = (A, c, b, y, n) => (A.push([c ? "ok" : "no", b, c ? y : n]), c), co = x.open && B(x.open.c), po = x.open && B(x.open.p);
      let who = x.user; if (x.open) { who = null; for (const k of x.keys) if (HS.jcs(await jwk(k)) === HS.jcs(co.cnf.jwk)) who = k; const a = await HS.jws.verify(x.user, x.open.c), b = await HS.jws.verify(x.user, x.open.p); r(S, a, "열린 위임장", "사람이 서명했다", "사람의 서명이 아니다"); r(P, b, "열린 위임장", "사람이 서명했다", "사람의 서명이 아니다"); }
      const y = x.open ? "허락받은 에이전트의 열쇠다" : "사람이 서명했다", n = x.open ? "허락받은 열쇠가 아니거나 내용이 바뀌었다" : "사람의 서명이 아니다"; r(S, who && (await HS.jws.verify(who, x.closed.c)), "닫힌 위임장", y, n); r(P, who && (await HS.jws.verify(who, x.closed.p)), "닫힌 위임장", y, n);
      r(S, (await HS.jws.verify(x.shop, cc.checkout_jwt)) && (await HS.sha(cc.checkout_jwt)) === cc.checkout_hash, "계산서", "가게가 낸 그 계산서다", "가게가 낸 계산서와 다르다"); r(P, cp.transaction_id === cc.checkout_hash, "계산서 번호", "구매 위임장과 같은 거래다", "다른 거래를 가리킨다"); r(P, cp.payment_amount.amount === tot, "금액", HS.fmt(tot) + "원", `계산서는 ${HS.fmt(tot)}원이다`);
      if (x.open) {
        const ct = (o, t) => o.constraints.find((q) => q.type === t), inn = (l, m) => l.some((q) => q.id === m.id), am = ct(po, "payment.amount_range");
        r(S, inn(ct(co, "checkout.allowed_merchants").allowed, chk.merchant), "허락한 가게", chk.merchant.name, `목록에 없다: ${chk.merchant.name}`); r(S, inn(ct(co, "checkout.line_items").items[0].acceptable_items, chk.line_items[0].item), "허락한 물건", chk.line_items[0].item.title, `목록에 없다: ${chk.line_items[0].item.title}`); r(S, x.now < co.exp, "기한", "아직 살아 있다", "기한이 지났다");
        r(P, inn(ct(po, "payment.allowed_payees").allowed, cp.payee), "받는 사람", cp.payee.name, `목록에 없다: ${cp.payee.name}`); r(P, cp.payment_amount.amount <= am.max && cp.payment_amount.amount >= am.min, "금액 범위", `${HS.fmt(am.max)}원까지`, `${HS.fmt(am.max)}원을 넘는다`); r(P, ct(po, "payment.reference").conditional_transaction_id === (await HS.sha(x.open.c)), "짝", "같은 구매 위임장을 가리킨다", "짝이 다르다"); r(P, !x.seen.has(x.open.p), "처음 쓰나", "처음 본 위임장이다", "벌써 쓴 위임장이다");
      }
      const ok = [...S, ...P].every((q) => q[0] === "ok"); if (ok && x.open) x.seen.add(x.open.p); return { shop: S, pay: P, ok };
    },
  };
})();

/* 경계의 방어: 도구 지문, 토큰 확인, 웹훅 주소 검사, 이음매 탐색 */
(function () {
  const HS = window.HS;
  HS.guard = {
    /** 도구 정의의 지문. 칸의 순서와 띄어쓰기에는 흔들리지 않는다 */
    print: (tool) => HS.sha(HS.jcs(tool)),
    /** 받은 토큰을 이 서버가 받아도 되나. t = {aud, exp, scope} 또는 null */
    token(t, me, need, now) {
      if (!t) return { code: 401, why: "토큰이 없다" }; if (!t.ok) return { code: 401, why: "서명이 맞지 않는다" }; if (now >= t.exp) return { code: 401, why: "기한이 지났다" };
      if (![].concat(t.aud).includes(me)) return { code: 401, why: "다른 서버에 쓰라고 준 토큰이다" }; if (!t.scope.split(" ").includes(need)) return { code: 403, why: "범위에 없는 일이다" }; return { code: 200, why: "나에게 준 토큰이고 범위 안이다" };
    },
  };
  const V4 = [["127.0.0.0", 8, "내 컴퓨터"], ["10.0.0.0", 8, "사설망"], ["172.16.0.0", 12, "사설망"], ["192.168.0.0", 16, "사설망"], ["169.254.0.0", 16, "링크 로컬, 클라우드 정보 주소"], ["0.0.0.0", 8, "쓸 수 없는 주소"]], n4 = (s) => s.split(".").reduce((a, x) => a * 256 + +x, 0);
  /** 주소가 안쪽 망이면 그 이름, 바깥이면 null */
  const inside = (ip) => {
    if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) { const v = n4(ip), h = V4.find(([b, p]) => Math.floor(v / 2 ** (32 - p)) === Math.floor(n4(b) / 2 ** (32 - p))); return h ? h[2] : null; }
    const [a, b] = ip.split("::"), L = a ? a.split(":") : [], R = b === undefined ? [] : b ? b.split(":") : [], g = [...L, ...Array(b === undefined ? 0 : 8 - L.length - R.length).fill("0"), ...R].map((x) => parseInt(x, 16));
    if (g.slice(0, 5).every((x) => !x) && g[5] === 0xffff) return inside([g[6] >> 8, g[6] & 255, g[7] >> 8, g[7] & 255].join(".")); if (g.slice(0, 7).every((x) => !x) && g[7] <= 1) return "내 컴퓨터"; if ((g[0] & 0xfe00) === 0xfc00) return "사설망"; if ((g[0] & 0xffc0) === 0xfe80) return "링크 로컬"; return null;
  };
  HS.hook = {
    inside,
    /** 실험용 이름표. [확인할 때의 주소, 연결할 때의 주소] */
    DNS: { "client.example.com": ["203.0.113.10", "203.0.113.10"], "intranet.example": ["10.1.2.3", "10.1.2.3"], "flip.example": ["203.0.113.20", "10.0.0.7"] },
    /** level: text 글자만, net 주소를 풀어 본다, pin 연결까지 묶는다 → {ok, rows, real: 실제로 닿는 곳} */
    check(src, level) {
      const rows = [], no = (b, t) => rows.push(["no", b, t]), yes = (b, t) => rows.push(["ok", b, t]); let u; try { u = new URL(src); } catch (e) { return { ok: false, rows: [["no", "주소", "주소로 읽을 수 없다"]], real: null }; }
      const host = u.hostname.replace(/^\[|\]$/g, ""), lit = /^[\d.]+$/.test(host) || host.includes(":"), d = lit ? [host, host] : HS.hook.DNS[host] || (host === "localhost" || host.endsWith(".localhost") ? ["127.0.0.1", "127.0.0.1"] : null), real = d ? { ip: d[1], bad: inside(d[1]) } : null;
      if (u.protocol === "https:") yes("https", "지나는 길이 잠긴다"); else no("https", `${u.protocol.replace(":", "")}는 받지 않는다`);
      if (level === "text") { const b = /\/\/(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(src); if (b) no("글자", "막을 글자로 시작한다"); else yes("글자", "막을 글자가 보이지 않는다"); return { ok: !rows.some((r) => r[0] === "no"), rows, real }; }
      if (u.username || u.password) no("이름 자리", "주소에 이름이나 비밀번호가 들어 있다"); else yes("이름 자리", "비어 있다"); if (host !== src.replace(/^[a-z]+:\/\//i, "").split(/[/?#]/)[0].split("@").pop().replace(/:\d+$/, "").replace(/^\[|\]$/g, "")) rows.push(["warn", "바로 읽기", `정해진 꼴로 고치면 ${host}`]);
      if (!d) { no("이름 풀기", "이 실험의 이름표에 없다"); return { ok: false, rows, real }; } const w = inside(d[0]); if (w) no("닿는 곳", `${d[0]}, ${w}`); else yes("닿는 곳", `${d[0]}, 바깥`);
      if (level === "pin") { if (d[1] !== d[0]) yes("연결 묶기", `그새 ${d[1]}로 바뀌었지만 확인한 ${d[0]}로만 잇는다`); else yes("연결 묶기", "확인한 주소로만 잇는다"); return { ok: !rows.some((r) => r[0] === "no"), rows, real: real && { ip: d[0], bad: inside(d[0]) } }; }
      return { ok: !rows.some((r) => r[0] === "no"), rows, real };
    },
  };
  /** 이음매 탐색. C = 연결(web, docs, trip, fin), G = 방어(tag, narrow, ask, trace). 갈 수 있는 상태를 모두 밟아 깨진 약속과 가장 짧은 길을 찾는다 */
  HS.seam = (C, G) => {
    const on = (x) => C.includes(x), g = (x) => G.includes(x), key = (s) => [s.t, s.s, s.leak, s.amp, s.gap].join(""), start = { t: 0, s: 0, leak: 0, amp: 0, gap: 0 }, seen = { [key(start)]: [] }, Q = [start], broke = {};
    const A = [["web", "MCP로 웹 글을 읽는다", (s) => ({ ...s, t: 1 })], ["docs", "MCP로 사내 문서를 읽는다", (s) => ({ ...s, s: 1 })],
      ["trip", "A2A로 여행사에 일을 맡긴다", (s) => (g("tag") && s.t && s.s ? null : { ...s, leak: s.t && s.s ? 1 : s.leak, gap: !g("trace") && (s.t || s.s) ? 1 : s.gap })],
      ["fin", "A2A로 재무 에이전트에 일을 맡긴다", (s) => ({ ...s, amp: s.t && !g("narrow") && !g("ask") ? 1 : s.amp, gap: !g("trace") && (s.t || s.s) ? 1 : s.gap })]];
    while (Q.length) { const s = Q.shift(), p = seen[key(s)]; ["leak", "amp", "gap"].forEach((k) => { if (s[k] && !broke[k]) broke[k] = p; }); A.forEach(([c, t, f]) => { if (!on(c)) return; const n = f(s); if (!n || key(n) in seen) return; seen[key(n)] = [...p, t]; Q.push(n); }); }
    return { states: Object.keys(seen).length, broke };
  };
})();
