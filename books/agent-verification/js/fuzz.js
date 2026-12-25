/* 5장의 퍼징: 임의의 식을 만들고, pass 앞뒤를 견주고, 반례를 줄인다. ir.js 위에서 실제로 돈다 */
(function (root) {
  "use strict";
  const ir = root.DN ? root.DN.ir : require("./ir.js"), pr = root.DN ? root.DN.pr : require("./pr.js");
  const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  /* 인자 하나를 받는 i8 식. 곱셈과 나눗셈의 오른쪽은 상수로 두어 고친 pass가 할 일이 있게 한다 */
  function gen(seed, n = 8) {
    const r = rng(seed * 7919 + 13), pick = (a) => a[Math.floor(r() * a.length)], ops = [], vals = ["%x"]; let k = 0;
    const cst = (v) => { const id = `%k${k++}`; ops.push(`${id} = arith.constant ${v} : i8`); return id; };
    for (let i = 0; i < n; i++) { const op = pick(["muli", "divsi", "addi", "subi", "xori", "andi", "muli", "divsi"]), a = pick(vals.slice(-3)), id = `%v${i}`;
      const b = op === "muli" || op === "divsi" ? cst(pick([2, 3, 4, 5, 8, 16, 32, 64, 7, 6])) : r() < 0.5 ? pick(vals) : cst(Math.floor(r() * 256) - 128);
      ops.push(`${id} = arith.${op} ${a}, ${b} : i8`); vals.push(id); }
    return `func.func @f(%x: i8) -> i8 {\n${ops.map((o) => "  " + o).join("\n")}\n  return ${vals[vals.length - 1]} : i8\n}`;
  }
  const apply = (set, m) => pr.NAMES.reduce((q, n) => (set[n] ? set[n](q) : q), m);
  /* 원본과 바꾼 것을 입력 256개로 견준다 */
  function diff(set, mod) { const src = mod.funcs[0], out = apply(set, mod).funcs[0]; let bad = 0, first = null; for (let x = -128; x < 128; x++) { const a = ir.run(src, [x]), b = ir.run(out, [x]); if (!ir.refines(a, b)) { bad++; if (!first || Math.abs(x) < Math.abs(first.x)) first = { x, a, b }; } } return { bad, first, out }; }
  /* 반례를 유지한 채 한 걸음 줄인다. 줄일 것이 없으면 null */
  function shrink(set, mod) {
    const f = mod.funcs[0], ok = (m) => { try { m.funcs.forEach(ir.verify); return diff(set, m).bad > 0; } catch (e) { return false; } }, dce = (m) => ir.passes["remove-dead"](m);
    const n0 = f.ops.length;
    for (let i = f.ops.length - 1; i >= 0; i--) { const o = f.ops[i]; if (!o.id || o.op === "constant") continue;
      for (const to of o.args) { const m = ir.clone(mod), g = m.funcs[0]; g.ops.splice(i, 1); g.ops.forEach((q) => { q.args = q.args.map((a) => (a === o.id ? to : a)); }); const d = dce(m); if (d.funcs[0].ops.length < n0 && ok(d)) return { m: d, why: `${f.ops[i].op} 줄을 지워도 여전히 다르다` }; } }
    for (let i = 0; i < f.ops.length; i++) { const o = f.ops[i]; if (o.op !== "constant") continue; for (const v of [0n, 1n, 2n, 4n]) { if (v >= (o.value < 0n ? -o.value : o.value)) break; const m = ir.clone(mod); m.funcs[0].ops[i].value = v; if (ok(m)) return { m, why: `상수 ${o.value}을 ${v}로 줄여도 여전히 다르다` }; } }
    return null;
  }
  const api = { gen, apply, diff, shrink, rng };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DN.fz = api;
})(typeof window !== "undefined" ? window : globalThis);
