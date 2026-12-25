/* 4장의 FileCheck 예. 여기 있는 검사와 출력의 모든 짝은 LLVM 23.1.8의 진짜 FileCheck와 판정을 대조했다 */
(function (root) {
  "use strict";
  const ir = root.DN ? root.DN.ir : require("./ir.js"), pr = root.DN ? root.DN.pr : require("./pr.js");
  const out = (src, ps) => ir.print(ir.pipeline(ir.parse(src), ps)), D4 = pr.one("d4", "divsi", 4), M8 = pr.one("m8", "muli", 8);
  const base = out(D4, ["div-to-shift", "remove-dead"]);
  const fn = (body) => `module {\n  func.func @d4(%arg0: i8) -> i8 {\n${body.trim().split("\n").map((l) => "    " + l.trim()).join("\n")}\n  }\n}\n`;
  /* 나눗셈 pass의 출력 여덟 가지 */
  const OUTS = {
    base: { t: "지금 출력", x: base },
    hoist: { t: "상수를 위로 모음", x: fn("%c7_i8 = arith.constant 7 : i8\n%c6_i8 = arith.constant 6 : i8\n%c2_i8 = arith.constant 2 : i8\n%0 = arith.shrsi %arg0, %c7_i8 : i8\n%1 = arith.shrui %0, %c6_i8 : i8\n%2 = arith.addi %arg0, %1 : i8\n%3 = arith.shrsi %2, %c2_i8 : i8\nreturn %3 : i8") },
    name: { t: "이름이 바뀜", x: fn("%cst = arith.constant 7 : i8\n%sign = arith.shrsi %arg0, %cst : i8\n%cst_0 = arith.constant 6 : i8\n%bias = arith.shrui %sign, %cst_0 : i8\n%sum = arith.addi %arg0, %bias : i8\n%cst_1 = arith.constant 2 : i8\n%r = arith.shrsi %sum, %cst_1 : i8\nreturn %r : i8") },
    swap: { t: "더하는 순서가 바뀜", x: base.replace("arith.addi %arg0, %1", "arith.addi %1, %arg0") },
    same: { t: "안 바꿈", x: ir.print(ir.parse(D4)) },
    neg: { t: "음수를 잊음", x: out(D4, ["div-naive", "remove-dead"]) },
    both: { t: "시프트도 나눗셈도 있음", x: fn("%c4_i8 = arith.constant 4 : i8\n%c7_i8 = arith.constant 7 : i8\n%0 = arith.shrsi %arg0, %c7_i8 : i8\n%1 = arith.divsi %arg0, %c4_i8 : i8\nreturn %1 : i8") },
    amount: { t: "한 칸 덜 밈", x: base.replace("%c2_i8 = arith.constant 2", "%c1_i8 = arith.constant 1").replace("%2, %c2_i8", "%2, %c1_i8") },
  };
  const tight = "// CHECK-LABEL: func.func @d4\n" + base.split("\n").slice(2, 10).map((l) => "// CHECK-NEXT: " + l.trim()).join("\n");
  const fit = "// CHECK-LABEL: func.func @d4(\n// CHECK-SAME:    %[[X:.*]]: i8)\n// CHECK-NOT:     arith.divsi\n// CHECK-DAG:     %[[K:.*]] = arith.constant 2 : i8\n// CHECK-DAG:     %[[S:.*]] = arith.shrsi %[[X]],\n// CHECK-DAG:     %[[B:.*]] = arith.shrui %[[S]],\n// CHECK-DAG:     %[[A:.*]] = arith.addi %[[X]], %[[B]]\n// CHECK-DAG:     %[[R:.*]] = arith.shrsi %[[A]], %[[K]]\n// CHECK-NOT:     arith.divsi\n// CHECK:         return %[[R]]";
  const STYLES = { tight: { t: "그대로 베낌", c: tight }, fit: { t: "필요한 만큼", c: fit }, loose: { t: "너무 느슨함", c: "// CHECK: arith.shrsi" } };
  /* 놀이터의 보기 */
  const PLAY = {
    has: { t: "있는가", src: M8, ps: ["mul-to-shift", "remove-dead"], c: "// CHECK: arith.shli" },
    not: { t: "사라졌는가", src: M8, ps: ["mul-to-shift", "remove-dead"], c: "// CHECK-LABEL: func.func @m8\n// CHECK-NOT: arith.muli\n// CHECK: arith.shli\n// CHECK-NOT: arith.muli" },
    name: { t: "이름을 묶는다", src: M8, ps: ["mul-to-shift", "remove-dead"], c: "// CHECK-LABEL: func.func @m8(\n// CHECK-SAME: %[[X:.*]]: i8)\n// CHECK: %[[K:.*]] = arith.constant 3 : i8\n// CHECK: %[[R:.*]] = arith.shli %[[X]], %[[K]]\n// CHECK: return %[[R]]" },
    wrong: { t: "틀린 검사", src: M8, ps: ["mul-to-shift", "remove-dead"], c: "// CHECK-LABEL: func.func @m8\n// CHECK: arith.constant 8 : i8\n// CHECK-NEXT: arith.shli" },
  };
  const api = { OUTS, STYLES, PLAY, D4, M8, out };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DN.checks4 = api;
})(typeof window !== "undefined" ? window : globalThis);
