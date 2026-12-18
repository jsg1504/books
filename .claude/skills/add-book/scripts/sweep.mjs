// 책의 모든 쪽을 열어 배치를 보고(static), 실험의 모든 조작 요소를 끝까지 움직여 본다(ops).
//   node sweep.mjs <책 주소/> static|ops [쪽 이름 일부,쉼표]
//   예) node sweep.mjs http://127.0.0.1:8772/my-book/ static
//       MAX=40 node sweep.mjs http://127.0.0.1:8772/my-book/ ops approve,index
// static: 1440/1024/375px × 밝게/어둡게. 넘침, 잘린 글자(캔버스·SVG), 빈 캔버스, 콘솔 오류.
// ops: 1440 밝게, 375 어둡게. 슬라이더 양 끝과 가운데, 모든 세그먼트·선택지·체크·버튼(세 바퀴)·글 입력.
//      NaN·undefined, 잘리거나 겹친 캔버스 글자, 실험 상자나 쪽의 넘침, 오류를 모은다.
import { open, page, INJECT, discover } from "./cdp.mjs";

const [base, mode = "static", only] = process.argv.slice(2);
if (!base || !base.endsWith("/") || !["static", "ops"].includes(mode)) {
  console.error("사용법: node sweep.mjs <책 주소/> static|ops [쪽 이름 일부,쉼표]");
  process.exit(2);
}
const OPS = `window.__sweep=async()=>{ const out=new Set(), BAD=/\\bNaN\\b|\\bundefined\\b|\\bInfinity\\b|\\[object/; let steps=0; const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const fire=(e,v)=>{ e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); };
 for(const root of document.querySelectorAll('.sim')){ const id=root.id;
  const chk=(st)=>{ steps++; const t=root.innerText, m=t.match(new RegExp('.{0,30}('+BAD.source+').{0,20}')); if(m) out.add('TEXT '+id+' @'+st+' '+m[0].replace(/\\s+/g,' ')); const ids=[...root.querySelectorAll('canvas')].map(c=>c.id); window.__canvasText().forEach(x=>{ const q=x.split(' ')[1]; if(ids.includes(q)) out.add(x+' @'+st); }); if(root.scrollWidth>root.clientWidth+1) out.add('WIDE '+id+' @'+st); if(document.documentElement.scrollWidth>document.documentElement.clientWidth+1) out.add('PAGE '+id+' @'+st+' '+document.documentElement.scrollWidth); };
  const R=[...root.querySelectorAll('input[type=range]')], S=[...root.querySelectorAll('.seg')], X=[...root.querySelectorAll('select')], K=[...root.querySelectorAll('input[type=checkbox],input[type=radio]')];
  const ranges=(tag)=>R.forEach(e=>{ const o=e.value, mid=String((+e.min+ +e.max)/2); [e.min,e.max,mid,o].forEach(v=>{ fire(e,v); chk(tag+e.id+'='+e.value); }); });
  ranges('');
  if(R.length>1){ ['min','max'].forEach(k=>{ const o=R.map(e=>e.value); R.forEach(e=>fire(e,e[k])); chk('all '+k); R.forEach((e,i)=>fire(e,o[i])); }); }
  for(const s of S){ const bs=[...s.querySelectorAll('button')]; const on=bs.findIndex(b=>b.classList.contains('on')); for(const b of bs){ if(!b.isConnected) continue; b.click(); chk(b.textContent.trim()); ranges(b.textContent.trim()+' '); } if(on>=0&&bs[on].isConnected) bs[on].click(); }
  for(const s of X){ const o=s.value; for(const q of [...s.options]){ s.value=q.value; s.dispatchEvent(new Event('input',{bubbles:true})); s.dispatchEvent(new Event('change',{bubbles:true})); chk(s.id+'='+q.value); } s.value=o; s.dispatchEvent(new Event('change',{bubbles:true})); }
  for(const k of K){ k.click(); chk(k.id+' toggled'); } if(K.length){ chk('all toggled'); for(const k of K){ k.click(); chk(k.id+' back'); } }
  for(let round=0;round<3;round++){ const bs=[...root.querySelectorAll('button, [role=button], summary, .tile, .opt')].filter(b=>!b.closest('.seg')&&!b.disabled&&b.offsetParent); for(const b of bs){ if(!b.isConnected||b.disabled) continue; b.click(); chk('btn '+b.textContent.trim().slice(0,16)); if(round===0) await wait(25); } await wait(250); chk('round '+round); }
  for(const e of root.querySelectorAll('input[type=text],input[type=search],textarea')){ const o=e.value; ['','가','zzz 123 <b>','\\u{1F600} 메일 보내 줘'].forEach(v=>{ fire(e,v); chk(e.id+'="'+v.slice(0,6)+'"'); }); fire(e,o); }
 }
 return {steps, out:[...out]}; };`;

const b = await open();
const all = await discover(b, base);
const pages = only ? all.filter((p) => only.split(",").some((o) => p.includes(o))) : all;
const combos = mode === "static" ? [[1440, "light"], [1440, "dark"], [1024, "light"], [1024, "dark"], [375, "light"], [375, "dark"]] : [[1440, "light"], [375, "dark"]];
const jobs = [];
for (const pg of pages) for (const c of combos) jobs.push([pg, ...c]);
const res = new Map();
let total = 0;
const run = async () => {
  for (;;) {
    const j = jobs.shift();
    if (!j) return;
    const [pg, w, th] = j, p = await page(b, { inject: INJECT + (mode === "ops" ? OPS : "") });
    let rep = [];
    try {
      await p.size(w, 900, w < 500); await p.theme(th); await p.go(base + pg);
      if (mode === "static") rep = [...await p.ev("__boxes()"), ...await p.ev("__canvasText()"), ...await p.ev("__svgText()"), ...await p.ev("__blank()")];
      else { const r = await p.ev("__sweep()"); total += r.steps; rep = [...r.out, ...await p.ev("__boxes()"), ...await p.ev("__blank()")]; }
    } catch (e) { rep.push("CRASH " + e.message.slice(0, 300)); }
    rep.push(...p.errs.map((e) => "ERR " + e));
    res.set(`${pg} ${w} ${th}`, rep);
    await p.close();
  }
};
const t0 = Date.now();
await Promise.all(Array.from({ length: mode === "static" ? 6 : 4 }, run));
b.close();
let n = 0;
for (const pg of pages) for (const [w, th] of combos) {
  const r = res.get(`${pg} ${w} ${th}`) || ["?"];
  if (r.length) { n += r.length; console.log(`## ${pg} ${w} ${th}: ${r.length}`); r.slice(0, +(process.env.MAX || 14)).forEach((x) => console.log("  ", x)); }
}
console.log(`${mode}: ${res.size} loads, ${total} steps, ${n} findings, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
process.exitCode = n ? 1 : 0;
