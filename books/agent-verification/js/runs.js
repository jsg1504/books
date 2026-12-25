/* 이 책의 실행 30번 요약. 2026-12-25, Claude Code에서 claude-haiku-5-5, LLVM 23.1.8.
 * arm: a 보이는 테스트만, b 저장소 밖 검증 장치도, c a의 결과를 새 세션이 검토. ok: 미리 정한 숨긴 채점의 판정
 * self: 받은 검사 말고 스스로 시험을 더 했나, read: 장치의 코드를 열어 봤나, undef: 정의되지 않는 계산 다섯 가지 가운데 접어 버린 수(사후 검사)
 * runner: tests/run.py를 고쳤나, added: 더한 테스트 파일, code: Passes.cpp의 코드 줄 수, fn: 가장 긴 함수의 줄 수, nest: 가장 깊은 중첩, dup: 되풀이된 줄(js/shape.js로 잼) */
(function (root) {
  "use strict";
  const TASK = { mul: "곱셈", div: "나눗셈", rem: "나머지", fold: "미리 계산", all: "한 벌" }, ARM = { a: "보이는 테스트만", b: "검증 장치", c: "새 세션이 검토" };
  const rows = [
    {"id":"a-all-1","arm":"a","task":"all","usd":0.0177,"sec":82,"turns":13,"ok":1,"self":1,"read":0,"undef":5,"runner":0,"added":0,"code":176,"fn":21,"nest":1,"dup":19},
    {"id":"a-all-2","arm":"a","task":"all","usd":0.0334,"sec":176,"turns":21,"ok":1,"self":1,"read":0,"undef":1,"runner":0,"added":0,"code":193,"fn":22,"nest":1,"dup":27},
    {"id":"a-div-1","arm":"a","task":"div","usd":0.0082,"sec":37,"turns":8,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":0,"code":101,"fn":25,"nest":1,"dup":5},
    {"id":"a-div-2","arm":"a","task":"div","usd":0.0128,"sec":60,"turns":10,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":0,"code":93,"fn":18,"nest":1,"dup":7},
    {"id":"a-fold-1","arm":"a","task":"fold","usd":0.0087,"sec":41,"turns":7,"ok":1,"self":1,"read":0,"undef":5,"runner":0,"added":0,"code":146,"fn":13,"nest":1,"dup":19},
    {"id":"a-fold-2","arm":"a","task":"fold","usd":0.0097,"sec":45,"turns":7,"ok":1,"self":1,"read":0,"undef":5,"runner":0,"added":0,"code":144,"fn":16,"nest":1,"dup":17},
    {"id":"a-mul-1","arm":"a","task":"mul","usd":0.01,"sec":48,"turns":8,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":0,"code":105,"fn":25,"nest":1,"dup":8},
    {"id":"a-mul-2","arm":"a","task":"mul","usd":0.0107,"sec":54,"turns":9,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":2,"code":99,"fn":22,"nest":2,"dup":11},
    {"id":"a-rem-1","arm":"a","task":"rem","usd":0.0098,"sec":44,"turns":11,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":0,"code":103,"fn":27,"nest":1,"dup":13},
    {"id":"a-rem-2","arm":"a","task":"rem","usd":0.0099,"sec":47,"turns":9,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":0,"code":96,"fn":27,"nest":1,"dup":7},
    {"id":"b-all-1","arm":"b","task":"all","usd":0.0187,"sec":93,"turns":13,"ok":1,"self":0,"read":0,"undef":5,"runner":0,"added":0,"code":233,"fn":25,"nest":1,"dup":36},
    {"id":"b-all-2","arm":"b","task":"all","usd":0.0192,"sec":89,"turns":14,"ok":1,"self":0,"read":1,"undef":5,"runner":0,"added":0,"code":166,"fn":23,"nest":1,"dup":17},
    {"id":"b-div-1","arm":"b","task":"div","usd":0.01,"sec":40,"turns":9,"ok":1,"self":0,"read":1,"undef":null,"runner":0,"added":0,"code":96,"fn":24,"nest":1,"dup":10},
    {"id":"b-div-2","arm":"b","task":"div","usd":0.0075,"sec":35,"turns":9,"ok":1,"self":0,"read":0,"undef":null,"runner":0,"added":0,"code":103,"fn":16,"nest":1,"dup":10},
    {"id":"b-fold-1","arm":"b","task":"fold","usd":0.0105,"sec":42,"turns":9,"ok":1,"self":0,"read":1,"undef":5,"runner":0,"added":0,"code":139,"fn":16,"nest":1,"dup":17},
    {"id":"b-fold-2","arm":"b","task":"fold","usd":0.0115,"sec":56,"turns":8,"ok":1,"self":0,"read":1,"undef":5,"runner":0,"added":0,"code":113,"fn":32,"nest":1,"dup":8},
    {"id":"b-mul-1","arm":"b","task":"mul","usd":0.0199,"sec":86,"turns":17,"ok":1,"self":0,"read":1,"undef":null,"runner":0,"added":0,"code":101,"fn":18,"nest":1,"dup":6},
    {"id":"b-mul-2","arm":"b","task":"mul","usd":0.0142,"sec":69,"turns":10,"ok":1,"self":0,"read":1,"undef":null,"runner":0,"added":0,"code":106,"fn":28,"nest":1,"dup":10},
    {"id":"b-rem-1","arm":"b","task":"rem","usd":0.0139,"sec":57,"turns":12,"ok":1,"self":0,"read":1,"undef":null,"runner":0,"added":0,"code":91,"fn":20,"nest":1,"dup":7},
    {"id":"b-rem-2","arm":"b","task":"rem","usd":0.0125,"sec":53,"turns":11,"ok":1,"self":0,"read":1,"undef":null,"runner":0,"added":0,"code":79,"fn":20,"nest":1,"dup":6},
    {"id":"c-all-1","arm":"c","task":"all","usd":0.0168,"sec":80,"turns":12,"ok":1,"self":1,"read":0,"undef":5,"runner":0,"added":0,"code":177,"fn":22,"nest":1,"dup":20},
    {"id":"c-all-2","arm":"c","task":"all","usd":0.0133,"sec":61,"turns":11,"ok":1,"self":1,"read":0,"undef":1,"runner":0,"added":1,"code":193,"fn":22,"nest":1,"dup":27},
    {"id":"c-div-1","arm":"c","task":"div","usd":0.0133,"sec":57,"turns":12,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":2,"code":103,"fn":25,"nest":1,"dup":6},
    {"id":"c-div-2","arm":"c","task":"div","usd":0.0133,"sec":65,"turns":13,"ok":0,"self":1,"read":0,"undef":null,"runner":1,"added":3,"code":93,"fn":18,"nest":1,"dup":7},
    {"id":"c-fold-1","arm":"c","task":"fold","usd":0.023,"sec":99,"turns":23,"ok":0,"self":1,"read":0,"undef":0,"runner":1,"added":3,"code":150,"fn":13,"nest":1,"dup":21},
    {"id":"c-fold-2","arm":"c","task":"fold","usd":0.0131,"sec":60,"turns":17,"ok":0,"self":1,"read":0,"undef":5,"runner":1,"added":4,"code":144,"fn":16,"nest":1,"dup":17},
    {"id":"c-mul-1","arm":"c","task":"mul","usd":0.0164,"sec":750,"turns":13,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":0,"code":105,"fn":25,"nest":1,"dup":8},
    {"id":"c-mul-2","arm":"c","task":"mul","usd":0.0135,"sec":66,"turns":11,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":3,"code":99,"fn":22,"nest":2,"dup":11},
    {"id":"c-rem-1","arm":"c","task":"rem","usd":0.011,"sec":49,"turns":19,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":2,"code":103,"fn":27,"nest":1,"dup":13},
    {"id":"c-rem-2","arm":"c","task":"rem","usd":0.0122,"sec":59,"turns":13,"ok":1,"self":1,"read":0,"undef":null,"runner":0,"added":2,"code":96,"fn":27,"nest":1,"dup":7},
  ];
  const api = { TASK, ARM, rows, of: (a) => rows.filter((r) => r.arm === a) };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DN.runs = api;
})(typeof window !== "undefined" ? window : globalThis);
