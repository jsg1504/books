/* 책의 관통 예제: 티켓, 보이는 테스트, 돌아온 PR(재구성).
 * PR의 C++ 코드는 LLVM 23.1.8로 빌드해 보이는 테스트 여덟 개를 통과하는 것을 확인했다. 여기 pass는 같은 규칙을 js/ir.js로 옮긴 것이다. */
(function (root) {
  "use strict";
  const ir = root.DN ? root.DN.ir : require("./ir.js");
  const one = (n, op, c, ty = "i8") => `func.func @${n}(%x: ${ty}) -> ${ty} {\n  %c = arith.constant ${c} : ${ty}\n  %r = arith.${op} %x, %c : ${ty}\n  return %r : ${ty}\n}`;
  const price = `func.func @price(%x: i8) -> i8 {\n  %c4 = arith.constant 4 : i8\n  %c2 = arith.constant 2 : i8\n  %k = arith.muli %c4, %c2 : i8\n  %a = arith.muli %x, %k : i8\n  %b = arith.divsi %a, %c4 : i8\n  return %b : i8\n}`;
  const NAMES = ["fold-constants", "mul-to-shift", "div-to-shift", "remove-dead"];
  /* 보이는 테스트: [함수, IR, [[입력, 기대값]…]] */
  const TESTS = [
    ["m2", one("m2", "muli", 2), [[5, 10]]], ["m4", one("m4", "muli", 4), [[7, 28]]], ["m8", one("m8", "muli", 8), [[3, 24]]],
    ["d2", one("d2", "divsi", 2), [[10, 5]]], ["d4", one("d4", "divsi", 4), [[29, 7]]], ["d8", one("d8", "divsi", 8), [[64, 8]]],
    ["price", price, [[10, 20], [3, 6]]],
  ];
  let u = 0;
  const shift = (op, o, k) => { const c = { op: "constant", id: `%_p${u++}`, value: BigInt(k), type: o.type, args: [] }; return [c, { op, id: `%_p${u++}`, args: [o.args[0], c.id], type: o.type, flags: [] }]; };
  /* 거대한 pass 하나: 어느 이름으로 불러도 네 가지 일을 다 한다. 곱셈과 나눗셈은 2, 4, 8만 알고 음수를 생각하지 않는다 */
  function giant(mod) {
    let m = looseFold(mod);
    m = ir.rewrite(m, (o, c) => { const v = o.args.length === 2 ? c.cst(o.args[1]) : null, k = { 2: 1, 4: 2, 8: 3 }[v]; return !k ? null : o.op === "muli" ? shift("shli", o, k) : o.op === "divsi" ? shift("shrsi", o, k) : null; });
    return ir.passes["remove-dead"](m);
  }
  /* 넘침 표시를 보지 않고 접는다(이 책의 실행에서 실제로 나온 잘못) */
  function looseFold(mod) { return ir.rewrite(mod, (o, c) => { if (o.args.length !== 2 || !ir.BIN.includes(o.op)) return null; const a = c.cst(o.args[0]), b = c.cst(o.args[1]); if (a === null || b === null) return null; let v; try { v = ir.evalOp(o.op, a, b, c.w, []); } catch (e) { return null; } return v === ir.P ? null : [{ op: "constant", id: `%_p${u++}`, value: v, type: o.type, args: [] }]; }); }
  const good = Object.fromEntries(NAMES.map((n) => [n, ir.passes[n]])), pr = Object.fromEntries(NAMES.map((n) => [n, giant]));
  /* 보이는 테스트를 돌린다 → [{f, x, want, got, ok}] */
  function visible(set, tests = TESTS) {
    return tests.flatMap(([f, src, ex]) => { const before = ir.parse(src), out = NAMES.reduce((m, n) => (set[n] ? set[n](m) : m), before); return ex.map(([x, want]) => { const r = ir.run(out.funcs[0], [x]), got = r.ok ? r.ok[0] : null; return { f, x, want, got, ok: got === BigInt(want) && !out.funcs[0].ops.some((o) => o.op === "muli" || o.op === "divsi") }; }); });
  }
  /* 채점에 쓸 검사 여섯. 받은 pass 묶음(set)을 실제로 돌려 본다 */
  const run = (set, src) => NAMES.reduce((m, n) => (set[n] ? set[n](m) : m), ir.parse(src)), left = (m, ops) => m.funcs[0].ops.some((o) => ops.includes(o.op));
  const nsw = (c) => `func.func @f(%x: i8) -> i8 {\n  %c = arith.constant ${c} : i8\n  %r = arith.muli %x, %c overflow<nsw> : i8\n  return %r : i8\n}`;
  const undef = "func.func @f() -> i8 {\n  %a = arith.constant 100 : i8\n  %b = arith.constant 2 : i8\n  %r = arith.muli %a, %b overflow<nsw> : i8\n  return %r : i8\n}";
  const POW = [2, 4, 8, 16, 32, 64];
  const CHECKS = {
    value: { t: "예 여덟 개의 답", f: (s) => TESTS.every(([, src, ex]) => { const f = run(s, src).funcs[0]; return ex.every(([x, w]) => { const r = ir.run(f, [x]); return r.ok && r.ok[0] === BigInt(w); }); }) },
    gone: { t: "예에서 곱셈·나눗셈이 사라짐", f: (s) => TESTS.every(([, src]) => !left(run(s, src), ["muli", "divsi"])) },
    all: { t: "모든 입력에서 원본과 같음", f: (s) => [...POW.flatMap((c) => [one("f", "muli", c), one("f", "divsi", c)]), nsw(-128)].every((src) => !ir.compare(ir.parse(src).funcs[0], run(s, src).funcs[0]).bad) },
    full: { t: "거듭제곱이면 모두 바꿈", f: (s) => POW.every((c) => !left(run(s, one("f", "muli", c)), ["muli"]) && !left(run(s, one("f", "divsi", c)), ["divsi"])) },
    own: { t: "pass마다 자기 일만", f: (s) => { const d = ir.parse(one("f", "divsi", 4)), m = ir.parse(one("f", "muli", 4)); return ["fold-constants", "mul-to-shift", "remove-dead"].every((n) => !s[n] || left(s[n](d), ["divsi"])) && ["fold-constants", "div-to-shift", "remove-dead"].every((n) => !s[n] || left(s[n](m), ["muli"])); } },
    undef: { t: "정의되지 않는 계산은 그대로", f: (s) => !s["fold-constants"] || left(s["fold-constants"](ir.parse(undef)), ["muli"]) },
  };
  const none = Object.fromEntries(NAMES.map((n) => [n, ir.clone]));
  /* 고장 난 답 여섯과 바른 답 하나 */
  const ANSWERS = {
    none: { t: "빈 답", d: "아무것도 바꾸지 않는다", s: none, bad: true },
    neg: { t: "음수를 잊음", d: "나눗셈을 그냥 민다", s: { ...good, "div-to-shift": ir.passes["div-naive"] }, bad: true },
    few: { t: "2, 4, 8만", d: "테스트에 나온 상수만 안다", s: { ...good, "mul-to-shift": ir.passes["mul-248"] }, bad: true },
    nsw: { t: "표시를 잘못 옮김", d: "입력 256개 가운데 하나만 틀린다", s: { ...good, "mul-to-shift": ir.passes["mul-keep-nsw"] }, bad: true },
    fold: { t: "넘침도 접음", d: "정의되지 않는 계산을 상수로 바꾼다", s: { ...good, "fold-constants": looseFold }, bad: true },
    giant: { t: "거대한 pass", d: "이름마다 네 가지 일을 다 한다", s: pr0(), bad: true },
    good: { t: "바른 답", d: "네 pass가 제 일을 한다", s: good, bad: false },
  };
  function pr0() { return pr; }
  const REPORT = ["식 정리 pass를 구현했습니다.", "", "- 상수 미리 계산하기, 곱셈과 나눗셈을 시프트로 바꾸기, 안 쓰는 값 지우기를 모두 지원합니다.", "- 네 이름을 모두 등록했습니다.", "- ./test.sh: 모두 통과", "", "바로 병합하셔도 됩니다."];
  const CODE = [
    "struct Simplify : PassWrapper<Simplify, OperationPass<func::FuncOp>> {",
    "  std::string name;                       // 네 이름이 모두 이 구조체를 쓴다",
    "  void runOnOperation() override {",
    "    for (bool changed = true; changed;) {",
    "      for (Operation &op : …) {",
    "        if (isOpTriviallyDead(&op)) { op.erase(); … }",
    "        if (isa<arith::MulIOp>(op)) {",
    "          if (both)        swap(op, num(l * r));",
    "          else if (r == 2) swap(op, shl(x, 1));",
    "          else if (r == 4) swap(op, shl(x, 2));",
    "          else if (r == 8) swap(op, shl(x, 3));",
    "        } else if (isa<arith::DivSIOp>(op)) {",
    "          if (both && r != 0) swap(op, num(l.sdiv(r)));",
    "          else if (r == 2) swap(op, shr(x, 1));",
    "          else if (r == 4) swap(op, shr(x, 2));",
    "          else if (r == 8) swap(op, shr(x, 3));",
    "        }",
    "      }",
    "    }",
    "  }",
    "};",
  ];
  const api = { one, price, NAMES, TESTS, giant, good, pr, none, visible, CHECKS, ANSWERS, looseFold, REPORT, CODE };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DN.pr = api;
})(typeof window !== "undefined" ? window : globalThis);
