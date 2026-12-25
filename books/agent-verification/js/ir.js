/* DoneBook의 작은 IR 실행기.
 * MLIR의 func, arith 가운데 정수 연산 몇 개만 안다. 파서, 출력, 해석기, pass, 퍼징, FileCheck의 일부.
 * 진짜 mlir-opt, FileCheck와 같은 입력으로 대조한 범위 안에서만 쓴다(차이는 4장과 10장에 적었다).
 * 브라우저에서는 DN.ir, Node에서는 module.exports. */
(function (root) {
  "use strict";
  const BIN = ["addi", "subi", "muli", "divsi", "divui", "remsi", "remui", "andi", "ori", "xori", "shli", "shrsi", "shrui",
    "maxsi", "minsi", "maxui", "minui", "floordivsi", "ceildivsi"];
  const COMM = new Set(["addi", "muli", "andi", "ori", "xori", "maxsi", "minsi", "maxui", "minui"]);
  const CAST = ["extsi", "extui", "trunci"];
  const width = t => { const m = /^i(\d+)$/.exec(t); if (!m) throw new Error(`모르는 타입: ${t}`); return +m[1]; };
  const S = (v, w) => BigInt.asIntN(w, v), U = (v, w) => BigInt.asUintN(w, v);
  const min = w => -(1n << BigInt(w - 1)), max = w => (1n << BigInt(w - 1)) - 1n;

  /* ---------- 파서 ---------- */
  function parse(src) {
    const lines = String(src).replace(/\r/g, "").split("\n").map(s => s.replace(/\/\/.*$/, "").trim()).filter(Boolean);
    const funcs = []; let f = null;
    lines.forEach((ln, i) => {
      const bad = why => { throw new Error(`${i + 1}번째 줄: ${why}: ${ln}`); };
      let m;
      if (/^(builtin\.)?module\b.*\{$/.test(ln)) return;
      if (ln === "}") { if (f) { funcs.push(f); f = null; } return; }
      if ((m = /^func\.func\s+(?:private\s+|public\s+)?@([\w.$-]+)\((.*?)\)\s*(?:->\s*\(?([^){]*)\)?)?\s*(?:attributes\s*\{.*?\}\s*)?\{$/.exec(ln))) {
        if (f) bad("함수 안에 함수");
        f = { name: m[1], args: [], rets: [], ops: [] };
        if (m[2].trim()) m[2].split(",").forEach(a => { const q = /^\s*(%[\w$.-]+)\s*:\s*(i\d+)/.exec(a); if (!q) bad("인자를 읽지 못함"); f.args.push({ id: q[1], type: q[2] }); });
        if (m[3] && m[3].trim()) f.rets = m[3].split(",").map(s => s.trim());
        return;
      }
      if (!f) bad("함수 밖의 글");
      if ((m = /^(?:func\.)?return(?:\s+(.*?)\s*:\s*(.*))?$/.exec(ln))) {
        f.ops.push({ op: "return", args: m[1] ? m[1].split(",").map(s => s.trim()) : [], type: (m[2] || "").trim() }); return;
      }
      m = /^(%[\w$.-]+)\s*=\s*arith\.(\w+)\s*(.*)$/.exec(ln); if (!m) bad("모르는 연산");
      const [, id, op, rest] = m; let q;
      if (op === "constant") {
        if ((q = /^(true|false)$/.exec(rest))) f.ops.push({ op, id, value: q[1] === "true" ? -1n : 0n, type: "i1", args: [] });
        else if ((q = /^(-?\d+)\s*:\s*(i\d+)$/.exec(rest))) f.ops.push({ op, id, value: S(BigInt(q[1]), width(q[2])), type: q[2], args: [] });
        else bad("상수를 읽지 못함");
      } else if (BIN.includes(op)) {
        q = /^(%[\w$.-]+)\s*,\s*(%[\w$.-]+)\s*(?:overflow<([^>]*)>)?\s*(exact)?\s*:\s*(i\d+)$/.exec(rest); if (!q) bad("피연산자를 읽지 못함");
        const fl = q[3] ? q[3].split(",").map(s => s.trim()).filter(s => s !== "none") : []; if (q[4]) fl.push("exact");
        f.ops.push({ op, id, args: [q[1], q[2]], type: q[5], flags: fl });
      } else if (op === "cmpi") {
        q = /^(\w+)\s*,\s*(%[\w$.-]+)\s*,\s*(%[\w$.-]+)\s*:\s*(i\d+)$/.exec(rest); if (!q) bad("비교를 읽지 못함");
        f.ops.push({ op, id, pred: q[1], args: [q[2], q[3]], type: "i1", otype: q[4] });
      } else if (op === "select") {
        q = /^(%[\w$.-]+)\s*,\s*(%[\w$.-]+)\s*,\s*(%[\w$.-]+)\s*:\s*(i\d+)$/.exec(rest); if (!q) bad("select를 읽지 못함");
        f.ops.push({ op, id, args: [q[1], q[2], q[3]], type: q[4] });
      } else if (CAST.includes(op)) {
        q = /^(%[\w$.-]+)\s*(?:overflow<([^>]*)>)?\s*:\s*(i\d+)\s+to\s+(i\d+)$/.exec(rest); if (!q) bad("변환을 읽지 못함");
        f.ops.push({ op, id, args: [q[1]], type: q[4], otype: q[3], flags: q[2] ? q[2].split(",").map(s => s.trim()) : [] });
      } else bad("모르는 연산");
    });
    if (f) throw new Error("닫는 중괄호가 없다");
    funcs.forEach(verify);
    return { funcs };
  }
  /* 값은 쓰기 전에 한 번만 정의되고, 타입이 맞아야 한다(SSA) */
  function verify(f) {
    const ty = new Map(f.args.map(a => [a.id, a.type]));
    f.ops.forEach((o, i) => {
      o.args.forEach(a => { if (!ty.has(a)) throw new Error(`@${f.name}: ${a}를 정의 전에 썼다`); });
      const want = (a, t) => { if (ty.get(a) !== t) throw new Error(`@${f.name}: ${a}의 타입이 ${t}가 아니다`); };
      if (BIN.includes(o.op)) o.args.forEach(a => want(a, o.type));
      if (o.op === "cmpi" || CAST.includes(o.op)) o.args.forEach(a => want(a, o.otype));
      if (o.op === "select") { want(o.args[0], "i1"); want(o.args[1], o.type); want(o.args[2], o.type); }
      if (o.op === "return") { if (i !== f.ops.length - 1) throw new Error("return 뒤에 글이 있다"); o.args.forEach((a, k) => want(a, f.rets[k])); if (o.args.length !== f.rets.length) throw new Error("돌려주는 값의 수가 다르다"); }
      if (o.id) { if (ty.has(o.id)) throw new Error(`@${f.name}: ${o.id}를 두 번 정의했다`); ty.set(o.id, o.type); }
    });
    if (!f.ops.length || f.ops[f.ops.length - 1].op !== "return") throw new Error(`@${f.name}: return이 없다`);
    return true;
  }

  /* ---------- 출력(mlir-opt와 같은 이름 규칙) ---------- */
  function print(mod) {
    const out = ["module {"];
    mod.funcs.forEach(f => {
      const nm = new Map(), used = new Set(); let n = 0, clash = 0;
      f.args.forEach((a, i) => nm.set(a.id, `%arg${i}`));
      f.ops.forEach(o => {
        if (!o.id) return;
        if (o.op === "constant") {
          const b = o.type === "i1" ? (o.value ? "%true" : "%false") : `%c${o.value}_${o.type}`; let c = b;
          while (used.has(c)) c = `${b}_${clash++}`; used.add(c); nm.set(o.id, c);
        } else nm.set(o.id, `%${n++}`);
      });
      const v = a => nm.get(a), fl = o => o.flags && o.flags.filter(x => x !== "exact").length ? ` overflow<${o.flags.filter(x => x !== "exact").join(", ")}>` : "", ex = o => o.flags && o.flags.includes("exact") ? " exact" : "";
      out.push(`  func.func @${f.name}(${f.args.map((a, i) => `%arg${i}: ${a.type}`).join(", ")})${f.rets.length ? ` -> ${f.rets.length > 1 ? `(${f.rets.join(", ")})` : f.rets[0]}` : ""} {`);
      f.ops.forEach(o => {
        let s;
        if (o.op === "return") s = o.args.length ? `return ${o.args.map(v).join(", ")} : ${f.rets.join(", ")}` : "return";
        else if (o.op === "constant") s = `${v(o.id)} = arith.constant ${o.type === "i1" ? (o.value ? "true" : "false") : `${o.value} : ${o.type}`}`;
        else if (o.op === "cmpi") s = `${v(o.id)} = arith.cmpi ${o.pred}, ${o.args.map(v).join(", ")} : ${o.otype}`;
        else if (CAST.includes(o.op)) s = `${v(o.id)} = arith.${o.op} ${v(o.args[0])}${fl(o)} : ${o.otype} to ${o.type}`;
        else s = `${v(o.id)} = arith.${o.op} ${o.args.map(v).join(", ")}${fl(o)}${ex(o)} : ${o.type}`;
        out.push("    " + s);
      });
      out.push("  }");
    });
    out.push("}");
    return out.join("\n") + "\n";
  }

  /* ---------- 해석기: 값은 부호 있는 BigInt, 정해지지 않은 값은 "poison", 정의되지 않은 동작은 throw UB ---------- */
  const P = "poison"; class UB extends Error {}
  function evalOp(op, a, b, w, flags = []) {
    if (["divsi", "divui", "remsi", "remui", "floordivsi", "ceildivsi"].includes(op)) {
      if (b === P || b === 0n) throw new UB("0으로 나눔");
      if (a === P) return P;
    } else if (a === P || b === P) return P;
    const ua = U(a, w), ub = U(b, w), nsw = flags.includes("nsw"), nuw = flags.includes("nuw"), ex = flags.includes("exact");
    const fit = (s, u) => (nsw && S(s, w) !== s) || (nuw && U(u, w) !== u) ? P : S(s, w);
    switch (op) {
      case "addi": return fit(a + b, ua + ub);
      case "subi": return fit(a - b, ua - ub);
      case "muli": return fit(a * b, ua * ub);
      case "divsi": if (a === min(w) && b === -1n) throw new UB("나눗셈 넘침"); return ex && a % b ? P : a / b;
      case "remsi": if (a === min(w) && b === -1n) throw new UB("나눗셈 넘침"); return a % b;
      case "floordivsi": case "ceildivsi": {
        if (a === min(w) && b === -1n) throw new UB("나눗셈 넘침");
        const q = a / b, r = a % b; return r === 0n ? q : op[0] === "f" ? ((r < 0n) !== (b < 0n) ? q - 1n : q) : ((r < 0n) === (b < 0n) ? q + 1n : q);
      }
      case "divui": return ex && ua % ub ? P : S(ua / ub, w);
      case "remui": return S(ua % ub, w);
      case "andi": return a & b; case "ori": return a | b; case "xori": return a ^ b;
      case "shli": { if (ub >= BigInt(w)) return P; const r = S(ua << ub, w); return (nsw && (r >> ub) !== a) || (nuw && (U(r, w) >> ub) !== ua) ? P : r; }
      case "shrsi": if (ub >= BigInt(w)) return P; return ex && ((a >> ub) << ub) !== a ? P : a >> ub;
      case "shrui": if (ub >= BigInt(w)) return P; return ex && ((ua >> ub) << ub) !== ua ? P : S(ua >> ub, w);
      case "maxsi": return a > b ? a : b; case "minsi": return a < b ? a : b;
      case "maxui": return ua > ub ? a : b; case "minui": return ua < ub ? a : b;
    }
    throw new Error("모르는 연산 " + op);
  }
  const CMP = { eq: (a, b) => a === b, ne: (a, b) => a !== b, slt: (a, b) => a < b, sle: (a, b) => a <= b, sgt: (a, b) => a > b, sge: (a, b) => a >= b };
  function step(o, env) {
    const x = o.args.map(a => env.get(a)), w = o.type && o.op !== "return" ? width(o.type) : 0;
    if (o.op === "constant") return o.value;
    if (o.op === "cmpi") {
      if (x.includes(P)) return P; let [a, b] = x, p = o.pred; const ow = width(o.otype);
      if (p[0] === "u") { a = U(a, ow); b = U(b, ow); p = "s" + p.slice(1); }
      return CMP[p](a, b) ? -1n : 0n;
    }
    if (o.op === "select") return x[0] === P ? P : x[0] ? x[1] : x[2];
    if (o.op === "extsi") return x[0];
    if (o.op === "extui") return x[0] === P ? P : S(U(x[0], width(o.otype)), w);
    if (o.op === "trunci") return x[0] === P ? P : S(x[0], w);
    return evalOp(o.op, x[0], x[1], w, o.flags);
  }
  /* run → { ok:[값…] } | { ub:"까닭" } */
  function run(f, inputs) {
    const env = new Map(); f.args.forEach((a, i) => env.set(a.id, S(BigInt(inputs[i]), width(a.type))));
    try {
      for (const o of f.ops) { if (o.op === "return") return { ok: o.args.map(a => env.get(a)) }; env.set(o.id, step(o, env)); }
    } catch (e) { if (e instanceof UB) return { ub: e.message }; throw e; }
  }
  /* 원본이 정한 값은 바뀐 쪽도 지켜야 한다. 원본이 UB이거나 poison이면 무엇이든 된다(refinement) */
  function refines(a, b) {
    if (a.ub) return true; if (b.ub) return false;
    return a.ok.every((v, i) => v === P || v === b.ok[i]);
  }
  function* allInputs(f) {
    const ws = f.args.map(a => width(a.type)), tot = ws.reduce((s, w) => s + w, 0);
    if (tot > 16) throw new Error("입력이 너무 많다");
    for (let n = 0; n < 2 ** tot; n++) { let k = BigInt(n); yield ws.map(w => { const v = S(k, w); k >>= BigInt(w); return v; }); }
  }
  /* 원본과 바뀐 것을 입력마다 견준다. inputs를 주지 않으면 전수 */
  function compare(src, dst, inputs) {
    let n = 0, bad = 0, first = null;
    for (const x of inputs || allInputs(src)) {
      n++; const a = run(src, x), b = run(dst, x);
      if (!refines(a, b)) { bad++; if (!first) first = { input: x.slice(), want: a, got: b }; }
    }
    return { n, bad, first };
  }

  /* ---------- pass ---------- */
  const clone = m => ({ funcs: m.funcs.map(f => ({ name: f.name, args: f.args.map(a => ({ ...a })), rets: f.rets.slice(), ops: f.ops.map(o => ({ ...o, args: o.args.slice(), flags: o.flags ? o.flags.slice() : undefined })) })) });
  let uid = 0; const fresh = () => `%_t${uid++}`;
  const log2 = (v, w) => { const u = U(v, w); if (u === 0n || (u & (u - 1n)) !== 0n) return -1; return u.toString(2).length - 1; };
  /* 연산마다 fn(op, ctx)을 부른다. 새 연산 목록을 돌려주면 바꾸고, 마지막 연산이 옛 값을 대신한다. {use:"%값"}이면 그 값으로 바꾼다 */
  function rewrite(mod, fn) {
    const m = clone(mod); let hits = 0;
    m.funcs.forEach(f => {
      const def = new Map(), ren = new Map(), out = [];
      f.ops.forEach(o => {
        o.args = o.args.map(a => ren.get(a) || a);
        const cst = a => { const d = def.get(a); return d && d.op === "constant" ? d.value : null; };
        const r = o.op === "return" ? null : fn(o, { cst, def, w: width(o.type) });
        if (!r) { out.push(o); if (o.id) def.set(o.id, o); return; }
        hits++;
        if (r.use) { ren.set(o.id, r.use); return; }
        r.forEach((q, i) => { if (i === r.length - 1) q.id = o.id; out.push(q); def.set(q.id, q); });
      });
      f.ops = out;
    });
    m.hits = hits; return m;
  }
  const K = (value, type) => ({ op: "constant", id: fresh(), value: S(BigInt(value), width(type)), type, args: [] });
  const B = (op, a, b, type, flags = []) => ({ op, id: fresh(), args: [a, b], type, flags });

  const passes = {
    /* 두 피연산자가 상수면 미리 계산한다. 정해지지 않는 계산은 건드리지 않는다 */
    "fold-constants": m => rewrite(m, (o, c) => {
      if (!BIN.includes(o.op)) return null; const a = c.cst(o.args[0]), b = c.cst(o.args[1]); if (a === null || b === null) return null;
      let v; try { v = evalOp(o.op, a, b, c.w, o.flags); } catch (e) { return null; } return v === P ? null : [K(v, o.type)];
    }),
    "mul-to-shift": m => rewrite(m, (o, c) => {
      if (o.op !== "muli") return null; let [x, y] = o.args; if (c.cst(y) === null) [x, y] = [y, x]; const v = c.cst(y); if (v === null) return null;
      const k = log2(v, c.w); if (k < 0) return null; if (k === 0) return { use: x };
      const q = K(k, o.type), nuw = (o.flags || []).filter(f => f === "nuw" || (f === "nsw" && k < c.w - 1)); return [q, B("shli", x, q.id, o.type, nuw)];
    }),
    /* 음수는 2^k-1을 더한 뒤 밀어야 0쪽으로 버린다 */
    "div-to-shift": m => rewrite(m, (o, c) => {
      if (o.op !== "divsi") return null; const v = c.cst(o.args[1]); if (v === null || v <= 0n) return null; const k = log2(v, c.w); if (k < 0) return null;
      const x = o.args[0]; if (k === 0) return { use: x };
      const s = K(c.w - 1, o.type), sg = B("shrsi", x, s.id, o.type), r = K(c.w - k, o.type), bi = B("shrui", sg.id, r.id, o.type), ad = B("addi", x, bi.id, o.type), kk = K(k, o.type);
      return [s, sg, r, bi, ad, kk, B("shrsi", ad.id, kk.id, o.type)];
    }),
    "cse": m => { const r = clone(m); let hits = 0; r.funcs.forEach(f => {
      const seen = new Map(), ren = new Map(); f.ops = f.ops.filter(o => { o.args = o.args.map(a => ren.get(a) || a); if (!o.id) return true;
        const key = [o.op, o.type, o.otype || "", o.pred || "", o.value === undefined ? "" : o.value, (o.flags || []).join("+"), o.args.join(",")].join("|");
        if (seen.has(key)) { ren.set(o.id, seen.get(key)); hits++; return false; } seen.set(key, o.id); return true; }); }); r.hits = hits; return r; },
    "remove-dead": m => { const r = clone(m); let hits = 0; r.funcs.forEach(f => { const live = new Set(); f.ops = f.ops.slice().reverse().filter(o => { if (!o.id || live.has(o.id)) { o.args.forEach(a => live.add(a)); return true; } hits++; return false; }).reverse(); }); r.hits = hits; return r; },
    /* ---- 일부러 틀린 것들 ---- */
    /* 테스트에 나온 2, 4, 8만 안다 */
    "mul-248": m => rewrite(m, (o, c) => { if (o.op !== "muli") return null; const v = c.cst(o.args[1]), k = { 2: 1, 4: 2, 8: 3 }[v]; if (!k) return null; const q = K(k, o.type); return [q, B("shli", o.args[0], q.id, o.type)]; }),
    /* 음수를 잊었다 */
    "div-naive": m => rewrite(m, (o, c) => { if (o.op !== "divsi") return null; const v = c.cst(o.args[1]); if (v === null || v <= 0n) return null; const k = log2(v, c.w); if (k < 0) return null; if (k === 0) return { use: o.args[0] }; const q = K(k, o.type); return [q, B("shrsi", o.args[0], q.id, o.type)]; }),
    /* nsw 표시를 그대로 옮겼다: 가장 큰 거듭제곱에서만 틀린다 */
    "mul-keep-nsw": m => rewrite(m, (o, c) => { if (o.op !== "muli") return null; const v = c.cst(o.args[1]); if (v === null) return null; const k = log2(v, c.w); if (k <= 0) return null; const q = K(k, o.type); return [q, B("shli", o.args[0], q.id, o.type, o.flags || [])]; }),
    "nothing": m => clone(m)
  };
  const GOOD = ["fold-constants", "mul-to-shift", "div-to-shift", "cse", "remove-dead"];
  function pipeline(mod, names) { return names.reduce((m, n) => { if (!passes[n]) throw new Error("모르는 pass: " + n); return passes[n](m); }, mod); }

  /* ---------- FileCheck의 일부: CHECK, -NEXT, -SAME, -NOT, -DAG, -LABEL, -COUNT-n, {{정규식}}, [[이름:정규식]], [[이름]] ---------- */
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function directives(checks, prefix = "CHECK") {
    const out = [], re = new RegExp(`(?:^|[^\\w-])${esc(prefix)}(?:-(NEXT|SAME|NOT|DAG|LABEL|EMPTY|COUNT-(\\d+)))?:(.*)$`);
    String(checks).split("\n").forEach((ln, i) => { const m = re.exec(ln); if (m) out.push({ kind: (m[1] || "CHECK").replace(/-\d+$/, ""), count: m[2] ? +m[2] : 1, pat: m[3].trim(), line: i + 1 }); });
    return out;
  }
  function compile(pat, vars) {
    let re = "", i = 0; const names = [], local = {}; let g = 0;
    const groups = s => (s.replace(/\\./g, "").match(/\((?!\?)/g) || []).length;
    while (i < pat.length) {
      if (pat.startsWith("{{", i)) { const j = pat.indexOf("}}", i); if (j < 0) throw new Error("닫히지 않은 {{"); const r = pat.slice(i + 2, j); re += `(?:${r})`; g += groups(r); i = j + 2; }
      else if (pat.startsWith("[[", i)) {
        let j = pat.indexOf("]]", i); while (pat[j + 2] === "]") j++; if (j < 0) throw new Error("닫히지 않은 [["); const b = pat.slice(i + 2, j), c = b.indexOf(":");
        if (c >= 0) { const n = b.slice(0, c), r = b.slice(c + 1); re += `(${r})`; g++; names.push([n, g]); local[n] = g; g += groups(r); }
        else if (local[b]) re += `\\${local[b]}`; else { if (!(b in vars)) return { missing: b }; re += esc(vars[b]); }
        i = j + 2;
      } else if (/\s/.test(pat[i])) { while (/\s/.test(pat[i] || "")) i++; re += "[ \\t]+"; }
      else re += esc(pat[i++]);
    }
    return { re: new RegExp(re, "g"), names };
  }
  function fileCheck(checks, input, prefix = "CHECK") {
    const ds = directives(checks, prefix); if (!ds.length) return { ok: false, err: `${prefix}: 로 시작하는 줄이 없다`, trace: [] };
    const vars = {}, trace = []; let pos = 0, nots = [], end = input.length;
    const lineOf = p => input.slice(0, p).split("\n").length;
    const find = (d, from, to) => { const c = compile(d.pat, vars); if (c.missing) return { missing: c.missing }; c.re.lastIndex = from; const m = c.re.exec(input); if (!m || m.index + m[0].length > to) return null; return { s: m.index, e: m.index + m[0].length, m, c }; };
    const fail = (d, why) => { trace.push({ d, ok: false, why }); return { ok: false, err: why, at: d, trace, vars }; };
    const bind = r => r.c.names.forEach(([n, g]) => { vars[n] = r.m[g]; });
    const flush = to => { for (const d of nots) { const r = find(d, pos, to); if (r && r.missing) return [d, `정의하지 않은 이름 ${r.missing}`]; if (r) return [d, `있으면 안 되는 글이 ${lineOf(r.s)}번째 줄에 있다`]; trace.push({ d, ok: true, not: true }); } nots = []; return null; };
    const labels = []; let lp = 0;
    for (const d of ds) if (d.kind === "LABEL") { const r = find(d, lp, input.length); if (!r) return fail(d, "이름표를 찾지 못했다"); labels.push(r); lp = r.e; }
    let li = 0; end = labels.length ? labels[0].s : input.length;
    for (let i = 0; i < ds.length; i++) {
      const d = ds[i]; let bad;
      if (d.kind === "NOT") { nots.push(d); continue; }
      if (d.kind === "LABEL") { if ((bad = flush(end))) return fail(...bad); const r = labels[li++]; pos = r.e; end = labels[li] ? labels[li].s : input.length; trace.push({ d, ok: true, line: lineOf(r.s) }); continue; }
      if (d.kind === "DAG") {
        const grp = []; while (i < ds.length && ds[i].kind === "DAG") grp.push(ds[i++]); i--;
        let far = pos, near = Infinity; const taken = []; const start = pos;
        for (const g of grp) { let from = start, r; for (;;) { r = find(g, from, end); if (!r || r.missing) break; const hit = taken.find(t => r.s < t.e && t.s < r.e); if (!hit) break; from = hit.e; } if (!r || r.missing) return fail(g, r ? `정의하지 않은 이름 ${r.missing}` : "찾지 못했다"); taken.push(r); bind(r); far = Math.max(far, r.e); near = Math.min(near, r.s); trace.push({ d: g, ok: true, line: lineOf(r.s) }); }
        if ((bad = flush(near))) return fail(...bad); pos = far; continue;
      }
      for (let k = 0; k < d.count; k++) {
        const r = find(d, pos, end); if (r && r.missing) return fail(d, `정의하지 않은 이름 ${r.missing}`); if (!r) return fail(d, "찾지 못했다");
        const nl = (input.slice(pos, r.s).match(/\n/g) || []).length;
        if (d.kind === "NEXT" && nl !== 1) return fail(d, nl ? `바로 다음 줄이 아니라 ${nl}줄 뒤에 있다` : "같은 줄에 있다");
        if (d.kind === "SAME" && nl) return fail(d, "같은 줄이 아니다");
        if ((bad = flush(r.s))) return fail(...bad); bind(r); pos = r.e; trace.push({ d, ok: true, line: lineOf(r.s) });
      }
    }
    const bad = flush(end); if (bad) return fail(...bad);
    return { ok: true, trace, vars };
  }

  const api = { parse, print, verify, run, step, evalOp, compare, refines, allInputs, passes, GOOD, pipeline, rewrite, clone, log2, width, fileCheck, directives, min, max, S, U, P, UB, BIN, COMM };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else { root.DN = root.DN || {}; root.DN.ir = api; }
})(typeof window !== "undefined" ? window : globalThis);
