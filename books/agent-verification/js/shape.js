/* 7장의 구조 검사: 중괄호만 세는 아주 작은 C++ 자. 줄 수, 가장 긴 함수, 가장 깊은 중첩, 되풀이된 줄을 잰다. */
(function (root) {
  "use strict";
  function strip(src) { return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])'/g, (m) => '"' + " ".repeat(Math.max(m.length - 2, 0)) + '"').replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length)); }
  function measure(src) {
    const s = strip(src), lines = s.split("\n"), code = lines.filter((l) => l.trim()).length, st = [], fns = []; let line = 1, head = "", depth = 0;
    for (const ch of s) {
      if (ch === "\n") { line++; head += " "; continue; }
      if (ch === "{") {
        const h = head.trim(), g = h.replace(/\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, "()"), ctl = /(^|[^\w])(if|for|while|switch|else|do)\b[^;]*$/.test(g), lam = /\[[^\]]*\]\s*(\([^)]*\))?\s*(->\s*[\w:<>]+\s*)?$/.test(h), type = /\b(struct|class|namespace|enum|union)\b[^()]*$/.test(h), fn = !ctl && !lam && !type && /\)\s*(const|override|final|noexcept|\s|->\s*[\w:<>&*]+)*$/.test(h) && !/[=,]\s*$/.test(h) && !/\breturn\b/.test(h);
        const inFn = st.some((q) => q.fn); if (fn && !inFn) st.push({ fn: 1, at: line, max: 0, name: (/(~?[\w:]+)\s*\([^{]*$/.exec(h) || [])[1] || "?", d: depth }); else st.push({ ctl: ctl || lam ? 1 : 0 });
        const f = st.find((q) => q.fn); if (f) f.max = Math.max(f.max, st.slice(st.indexOf(f) + 1).filter((q) => q.ctl).length); depth++; head = ""; continue;
      }
      if (ch === "}") { const q = st.pop(); depth--; if (q && q.fn) fns.push({ name: q.name, at: q.at, len: lines.slice(q.at - 1, line).filter((l) => l.trim()).length, nest: q.max }); head = ""; continue; }
      if (ch === ";") { if (!/\bfor\s*\([^)]*$/.test(head)) head = ""; else head += ch; continue; }
      head += ch;
    }
    const seen = {}; lines.forEach((l) => { const k = l.replace(/\s+/g, " ").trim(); if (k.length > 24) seen[k] = (seen[k] || 0) + 1; });
    const dup = Object.values(seen).filter((v) => v > 1).reduce((a, v) => a + v - 1, 0), long = fns.reduce((a, f) => (f.len > a.len ? f : a), { len: 0, name: "", nest: 0 });
    return { code, fns, n: fns.length, longest: long.len, longName: long.name, nest: Math.max(0, ...fns.map((f) => f.nest)), dup };
  }
  const api = { measure }; if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DN.shape = api;
})(typeof window !== "undefined" ? window : globalThis);
