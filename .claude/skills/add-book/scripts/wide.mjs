// 상자 안에 숨은 내용을 찾는다: 표시 없이 옆으로 밀리는 요소와, 세로로 잘린 채 아래 내용이 숨은 상자.
//   node wide.mjs <책 주소/> [폭들=375,768,1440]   (768은 태블릿·가로 휴대폰. 560~860 사이에서만 넘치는 식이 있었다)
// 옆: 넓은 그림(figure.diagram)과 .scroll-x는 common.js의 initPan이 가장자리 흐림과 위치 막대를 붙인다(.pan).
//     그런 표시 없이 밀리는 요소(표, 코드, 수식 등)는 잘린 것처럼 보이므로 하나씩 보고 고친다.
// 세로: max-height와 overflow:auto인 상자(.jsonbox, .chat, .raw 등)는 맥과 휴대폰에서 스크롤 막대가 숨어
//     "여기서 끝"처럼 보인다. 아래가 숨은 상자(처음 열었을 때 맨 위)는 높이를 늘리거나, 실험이 바꾸는 줄을
//     보이는 곳에 두거나, 더 있다는 표시를 붙인다. 위가 숨은 상자(새 줄을 따라 내려간 기록)는 대개 의도한 것이다.
import { open, page, discover } from "./cdp.mjs";

const [base, wArg] = process.argv.slice(2);
if (!base || !base.endsWith("/")) { console.error("사용법: node wide.mjs <책 주소/> [폭들=375,768,1440]"); process.exit(2); }
const widths = (wArg || "375,768,1440").split(",").map(Number), b = await open(), pages = await discover(b, base);
const tally = {};
for (const w of widths) {
  const P = [...pages], t = (tally[w] = { cued: 0, bare: 0, below: 0, above: 0 });
  const run = async () => {
    for (;;) {
      const pg = P.shift();
      if (pg === undefined) return;
      const g = await page(b);
      await g.size(w, 812, w < 500); await g.go(base + pg);
      await new Promise((r) => setTimeout(r, 500));
      const r = await g.ev(`(()=>{const d=e=>e.tagName.toLowerCase()+'.'+(e.className.baseVal??e.className)+(e.id?'#'+e.id:''),at=e=>((e.closest('.sim')||e.closest('section')||{}).id||''),o=[];
        for(const e of document.querySelectorAll('main *')){if(!e.offsetParent)continue;const s=getComputedStyle(e);
          if(e.scrollWidth>e.clientWidth+2&&/auto|scroll/.test(s.overflowX))o.push(['x',e.classList.contains('pan'),d(e),at(e),e.clientWidth,e.scrollWidth]);
          const lh=parseFloat(s.lineHeight)||parseFloat(s.fontSize)*1.4||16;if(e.clientHeight>30&&e.scrollHeight>e.clientHeight+lh*.6&&/auto|scroll/.test(s.overflowY)){o.push(['y',e.scrollTop>0,d(e),at(e),e.clientHeight,e.scrollHeight,Math.round((e.scrollHeight-e.clientHeight)/lh)])}}
        return o})()`);
      for (const [axis, flag, k, where, c, s, lines] of r) {
        if (axis === "x") { if (flag) t.cued++; else { t.bare++; console.log(`${w}px ${pg} · ${where}: 옆 ${k} ${c} < ${s}`); } }
        else if (flag) { t.above++; if (process.env.ALL) console.log(`${w}px ${pg} · ${where}: 위가 숨은 기록 ${k} ${c} < ${s}`); }
        else { t.below++; console.log(`${w}px ${pg} · ${where}: 아래가 숨은 상자 ${k} 높이 ${c} < 내용 ${s} (약 ${lines}줄 숨음)`); }
      }
      await g.close();
    }
  };
  await Promise.all([1, 2, 3, 4].map(run));
}
for (const w of widths) {
  const t = tally[w];
  console.log(`${w}px: 표시가 붙은 옆 스크롤 ${t.cued}곳, 표시 없는 옆 스크롤 ${t.bare}곳, 아래가 숨은 상자 ${t.below}곳, 위가 숨은 기록 ${t.above}곳(ALL=1이면 목록)`);
}
b.close();
