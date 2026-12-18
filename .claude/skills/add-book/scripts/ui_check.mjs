// 책의 공통 기능을 실제로 눌러 본다: 검색, 서랍 목차(휴대폰), 테마 유지, 퀴즈, 서가에서 들어오는 실험 바로가기.
//   node ui_check.mjs <책 주소/>
//   예) node ui_check.mjs http://127.0.0.1:8772/my-book/       (빌드 결과: 서가 루트가 있어 바로가기까지 본다)
//       node ui_check.mjs https://jsg1504.github.io/books/my-book/
import { open, page } from "./cdp.mjs";

const base = process.argv[2];
if (!base || !base.endsWith("/")) { console.error("사용법: node ui_check.mjs <책 주소/>"); process.exit(2); }
const b = await open(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const fail = (...a) => { bad++; console.log("!!", ...a); };
const ok = (...a) => console.log("ok", ...a);

/* 1. 검색: 첫 장 제목의 첫 낱말, 용어집의 처음과 끝 용어, 없는 말 */
{
  const g = await page(b);
  await g.size(1440, 900); await g.go(base + "index.html");
  const ns = await g.ev(`Object.keys(window).find(k=>window[k]&&window[k].CHAPTERS&&window[k].GLOSSARY)||''`);
  if (!ns) fail("CHAPTERS와 GLOSSARY를 가진 이름공간(window.XX)을 찾지 못했다");
  else {
    const terms = await g.ev(`(()=>{const N=window[${JSON.stringify(ns)}];const G=N.GLOSSARY||[],t=[N.CHAPTERS[0].title.split(/[\\s:,.·]/)[0]];if(G.length)t.push(G[0][0]);if(G.length>1)t.push(G[G.length-1][0]);t.push('zzzz없는말');return t})()`);
    if (terms.length < 3) console.log("-- 용어집이 비어 있어 장 제목으로만 검색했다(뼈대 단계라면 정상)");
    for (const q of terms) {
      const r = await g.ev(`(async()=>{const i=document.querySelector('.ca-top input[type=search]');if(!i)return null;i.focus();i.value=${JSON.stringify(q)};i.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,80));const w=i.parentElement;return [...w.querySelectorAll('a')].filter(a=>a.offsetParent).map(a=>a.href)})()`);
      if (r === null) { fail("상단 바에 검색 입력이 없다"); break; }
      if (q === "zzzz없는말") { if (r.length) fail("없는 말에 결과가 나왔다", r.length); else ok("검색: 없는 말에는 결과 없음"); continue; }
      if (!r.length) { fail("검색 결과 없음:", q); continue; }
      const resp = await fetch(r[0]);
      if (!resp.ok) fail("검색 결과 링크가 깨졌다", r[0], resp.status); else ok(`검색 "${q}": ${r.length}건 → ${r[0].replace(base, "")}`);
    }
    // 결과를 실제로 눌러 그 쪽으로 가는지 본다(마지막 검색이 '없는 말'이었으므로 첫 낱말로 다시 찾는다)
    const first = await g.ev(`(async()=>{const i=document.querySelector('.ca-top input[type=search]');i.value=${JSON.stringify(terms[0])};i.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,80));const a=[...i.parentElement.querySelectorAll('a')].find(a=>a.offsetParent);if(!a)return null;const h=a.href;a.click();return h})()`).catch(() => null);
    await wait(1500);
    if (!first) fail("검색 결과를 누를 수 없었다");
    else { const at = await g.ev("location.href"); if (at !== first) fail("검색 결과를 눌렀는데 이동하지 않았다", at, first); else ok("검색 결과를 누르면 이동한다:", at.replace(base, "")); }
  }
  if (g.errs.length) fail("콘솔 오류", g.errs.slice(0, 3));
  await g.close();
}

/* 2. 휴대폰 서랍 목차: 열고, 장 링크가 있고, Esc로 닫힌다 */
{
  const g = await page(b);
  await g.size(375, 812, true); await g.go(base + "index.html");
  const r = await g.ev(`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),m=document.getElementById('ca-menu'),d=document.querySelector('.ca-drawer');if(!m||!d)return null;m.click();await W(350);const o=d.classList.contains('open'),n=d.querySelectorAll('a[href*="chapters/"]').length;document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));await W(350);return {open:o,chapters:n,closed:!d.classList.contains('open'),search:!!document.querySelector('.ca-top input[type=search]')?.offsetParent}})()`);
  if (!r) fail("서랍 목차(#ca-menu, .ca-drawer)가 없다");
  else if (!r.open || !r.closed || !r.chapters) fail("서랍 목차", JSON.stringify(r));
  else ok(`휴대폰 서랍 목차: 장 ${r.chapters}개, 열리고 닫힘, 검색 단추 ${r.search ? "보임" : "숨음"}`);
  await g.close();
}

/* 3. 테마: 누르면 바뀌고, 다른 장으로 가도 유지된다 */
{
  const g = await page(b, { keepTheme: true });
  await g.size(1440, 900); await g.theme("light"); await g.go(base + "index.html");
  const key = await g.ev(`(()=>{const k=Object.keys(localStorage).filter(k=>/-theme$/.test(k));k.forEach(x=>localStorage.removeItem(x));return k.join(',')})()`);
  await g.go(base + "index.html");
  const bg = () => g.ev("getComputedStyle(document.body).backgroundColor");
  const a = await bg();
  await g.ev("document.getElementById('ca-theme').click()");
  const c = await bg();
  const ch = await g.ev(`(document.querySelector('.ca-drawer a[href*="chapters/"]')||{}).href||''`);
  await g.go(ch || base + "index.html");
  const d = await bg();
  await g.ev(`Object.keys(localStorage).filter(k=>/-theme$/.test(k)).forEach(k=>localStorage.removeItem(k))`);
  if (a === c) fail("테마 단추를 눌러도 배경이 그대로다", a);
  else if (c !== d) fail("다른 장으로 가니 테마가 돌아갔다", c, d);
  else ok(`테마: ${a} → ${c}, 다른 장에서도 유지`);
  await g.close();
}

/* 4. 퀴즈: 틀린 답을 누르면 정답과 해설이 보이고, 다시 누를 수 없다 */
{
  const g = await page(b);
  await g.size(1440, 900); await g.go(base + "index.html");
  const ch = await g.ev(`(document.querySelector('.ca-drawer a[href*="chapters/"]')||{}).href||''`);
  if (ch) {
    await g.go(ch);
    const r = await g.ev(`(()=>{const q=document.querySelector('.quiz-q');if(!q)return null;const w=q.querySelector('.opt:not([data-correct])');w.click();const right=q.querySelector('[data-correct]').classList.contains('right'),wrong=w.classList.contains('wrong'),exp=getComputedStyle(q.querySelector('.quiz-exp')).display!=='none';q.querySelector('[data-correct]').click();return {done:q.classList.contains('done'),right,wrong,exp,score:(document.querySelector('.quiz-score')||{}).textContent||''}})()`);
    if (!r) fail("첫 장에 퀴즈가 없다");
    else if (!r.done || !r.right || !r.wrong || !r.exp) fail("퀴즈 채점", JSON.stringify(r));
    else ok(`퀴즈: 오답 표시, 정답 표시, 해설 보임, 점수 "${r.score}"`);
    if (g.errs.length) fail("콘솔 오류", g.errs.slice(0, 3));
  }
  await g.close();
}

/* 5. 서가에서 들어오는 바로가기(book.json의 links): 대상이 있고 상단 바 아래에 보인다 */
{
  const s = await page(b);
  await s.size(1440, 900); await s.go(new URL("../", base).href);
  const slug = new URL(base).pathname.split("/").filter(Boolean).pop();
  const A = await s.ev(`[...document.querySelectorAll('a[href]')].map(a=>a.href).filter(h=>h.includes('/${slug}/')&&h.includes('#'))`);
  // 서가 첫 화면이 휴대폰에서 옆으로 밀리는지: 이 책 카드 탓이면 문제, 다른 책 카드 탓이면 알리기만 한다
  await s.size(375, 812, true); await s.go(new URL("../", base).href);
  const ov = await s.ev(`(()=>{const W=document.documentElement.clientWidth,sw=document.documentElement.scrollWidth;if(sw<=W+1)return null;const o=[];for(const e of document.querySelectorAll('body *')){const r=e.getBoundingClientRect();if(r.width&&r.right>W+1&&![...e.children].some(c=>c.getBoundingClientRect().right>W+1)){const v=e.closest('article');const h=v&&v.querySelector('a[href]');o.push([(h?h.getAttribute('href'):'?'),e.tagName.toLowerCase()+'.'+(e.className.baseVal??e.className),Math.round(r.right),(e.textContent||'').trim().slice(0,50)])}}return [sw,o.slice(0,4)]})()`);
  if (ov) {
    const mine = ov[1].filter((x) => x[0].includes(`${slug}/`));
    const line = ov[1].map((x) => `${x[0]} ${x[1]} right ${x[2]} "${x[3]}"`).join(" | ");
    if (mine.length) fail("서가 첫 화면이 375에서 옆으로 넘친다(이 책 카드)", "폭", ov[0], line);
    else console.log(`-- 서가 첫 화면이 375에서 옆으로 넘친다(다른 책 카드 탓, 이 책과 무관): 폭 ${ov[0]} ${line}`);
  } else ok("서가 첫 화면: 375에서 옆으로 넘치지 않는다");
  await s.close();
  if (!A.length) console.log("-- 서가에서 이 책의 #바로가기를 찾지 못했다(로컬 원본 서버라면 정상, 빌드 결과나 공개 주소에서 다시 본다)");
  // 서가에서 처음 온 사람처럼 캐시 없는 새 문맥으로 연다. 캐시가 있으면 글꼴이 먼저 와서 어긋남이 숨는다
  // (AideBook에서 실제로 그랬다: 캐시가 있으면 72px, 처음 오면 12~41px로 상단 바 58px에 가렸다)
  for (const u of [...new Set(A)]) {
    const id = decodeURIComponent(u.split("#")[1]), tops = [];
    let bad = null;
    for (const [w, h, mob] of [[375, 812, true], [1440, 900, false]]) {
      const q = await page(b, { fresh: true });
      await q.size(w, h, mob); await q.go(u); await wait(1500);
      const r = await q.ev(`(()=>{const e=document.getElementById(${JSON.stringify(id)});if(!e)return null;return [Math.round(e.getBoundingClientRect().top),Math.round(document.querySelector('.ca-top').getBoundingClientRect().bottom)]})()`);
      if (q.errs.length) fail("콘솔 오류", u, q.errs.slice(0, 3));
      await q.close();
      if (!r) { bad = ["바로가기 대상 없음", u]; break; }
      tops.push(`${w}:${r[0]}`);
      if (r[0] < r[1] - 2 || r[0] > 240) bad = ["바로가기 위치가 어색하다(상단 바에 가리거나 너무 아래)", u, "top", r[0], "header", r[1], "width", w];
    }
    if (bad) fail(...bad, "열 때마다:", tops.join(" "));
    else ok(`바로가기 ${u.replace(base, "")}: top ${tops.join(" ")} (상단 바 아래)`);
  }
}

b.close();
console.log(bad ? `문제 ${bad}건` : "공통 기능 문제 없음");
process.exitCode = bad ? 1 : 0;
