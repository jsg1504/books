// 쪽 하나를 열어 고른 요소들을 PNG로 찍고, 배치 검사 결과와 콘솔 오류를 알린다.
//   node shot.mjs <쪽 주소> <폭> <light|dark> <저장 접두사> 선택자1 [선택자2 ...]
//   - 선택자 앞에 js: 를 붙이면 그 코드를 실행한다(슬라이더 옮기기, 스크롤 등). 결과가 있으면 출력한다.
//   - 선택자 full 은 쪽 전체를 찍는다.
//   - wait:<밀리초> 는 그만큼 기다린다. 움직이는 장면(3D 히어로, 재생 실험)을 여러 시점에서 찍을 때 쓴다.
//     예) ... shots/hero ".home-hero canvas" wait:7000 ".home-hero canvas" wait:7000 ".home-hero canvas"
//   예) node shot.mjs http://127.0.0.1:8771/my-book/chapters/intro.html 375 dark shots/intro "#sim-a" "js:document.getElementById('a-n').value=9" "#sim-a"
//   찍은 파일은 Read 도구로 열어 직접 본다. 여러 장은 sheet.mjs로 한 장에 모은다.
import { open, page, INJECT } from "./cdp.mjs";

const [url, w, th, pre, ...sels] = process.argv.slice(2);
if (!url || !w || !th || !pre) { console.error("사용법: node shot.mjs <쪽 주소> <폭> <light|dark> <저장 접두사> 선택자..."); process.exit(2); }
const b = await open(), p = await page(b, { inject: INJECT });
await p.size(+w, 900, +w < 500);
// 붙박이 상단 바가 다른 요소를 가리지 않게 찍는 동안만 풀어 둔다
await p.s("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("DOMContentLoaded",()=>{const s=document.createElement("style");s.textContent=".ca-top{position:static!important}";document.head.appendChild(s)})` });
await p.theme(th);
await p.go(url);
let n = 0;
for (const s of sels) {
  if (s.startsWith("wait:")) { await new Promise((r) => setTimeout(r, +s.slice(5) || 0)); continue; }
  if (s.startsWith("js:")) {
    const r = await p.ev(s.slice(3));
    if (r !== undefined) console.log("js →", JSON.stringify(r));
    await new Promise((r) => setTimeout(r, 250));
    continue;
  }
  await p.ev(`document.querySelector(${JSON.stringify(s)})?.scrollIntoView({block:'center'})`);
  await new Promise((r) => setTimeout(r, 180));
  let c = s === "full" ? await p.ev("({x:0,y:0,width:innerWidth,height:document.documentElement.scrollHeight})") : await p.clip(s);
  if (!c) { console.log("없음", s); continue; }
  // 화면(900)보다 키 큰 요소는 넓은 화면 흉내에서 아래쪽이 위쪽 내용으로 되풀이되어 찍힌다. 찍는 동안만 화면을 요소 키에 맞춘다
  const tall = s !== "full" && c.height > 880;
  if (tall) {
    await p.size(+w, Math.ceil(c.height) + 40, +w < 500);
    await p.ev(`document.querySelector(${JSON.stringify(s)})?.scrollIntoView({block:'center'})`);
    await new Promise((r) => setTimeout(r, 180));
    c = await p.clip(s);
  }
  await p.shot(`${pre}-${++n}.png`, c);
  if (tall) await p.size(+w, 900, +w < 500);
  console.log(`${pre}-${n}.png`, s, Math.round(c.width) + "x" + Math.round(c.height));
}
const rep = [...await p.ev("__boxes()"), ...await p.ev("__canvasText()"), ...await p.ev("__svgText()"), ...await p.ev("__blank()")];
console.log(rep.length ? rep.join("\n") : "layout clean");
console.log(p.errs.length ? "ERR " + p.errs.join("\nERR ") : "no console errors");
await p.close();
b.close();
