// 스타일시트를 옛것으로 바꿔 끼워도 모든 요소의 계산된 스타일이 같은지 본다.
// 쓰지 않는 CSS를 정리(prune_css.py)한 뒤, 화면이 하나도 바뀌지 않았음을 증명할 때 쓴다.
//   node css_diff.mjs <책 주소/> <옛 style.css 주소>
//   순서) 1. python3 tools/shelf.py build   (정리 전 CSS가 _site에 남는다)
//         2. python3 prune_css.py books/<slug> --write
//         3. node css_diff.mjs http://127.0.0.1:8771/<slug>/ http://127.0.0.1:8772/<slug>/css/style.css
// 1440 밝게, 375 어둡게로 모든 쪽의 모든 요소와 ::before/::after를 비교한다. 애니메이션은 멈춘다.
import { open, page, discover } from "./cdp.mjs";

const [base, oldCss] = process.argv.slice(2);
if (!base || !base.endsWith("/") || !oldCss) { console.error("사용법: node css_diff.mjs <책 주소/> <옛 style.css 주소>"); process.exit(2); }
const b = await open(), P = await discover(b, base), J = [];
for (const p of P) for (const c of [[1440, "light"], [375, "dark"]]) J.push([p, ...c]);
let n = 0, bad = 0;
const run = async () => {
  for (;;) {
    const j = J.shift();
    if (!j) return;
    const [p, w, t] = j;
    // 그림이 움직이면 같은 쪽도 매번 달라지므로 애니메이션 루프와 긴 타이머를 멈춘다
    const g = await page(b, { inject: "window.requestAnimationFrame=()=>0;window.setTimeout=((f)=>(a,m,...r)=>m>900?0:f(a,m,...r))(setTimeout);" });
    await g.size(w, 900, w < 500); await g.theme(t); await g.go(base + p);
    const r = await g.ev(`(async()=>{ const st=document.createElement('style'); st.textContent='*,*::before,*::after{animation:none!important;transition:none!important}'; document.head.append(st);
      const E=[...document.querySelectorAll('body, body *')].filter(e=>!/^(SCRIPT|STYLE)$/.test(e.tagName));
      const H=()=>E.map(e=>['','::before','::after'].map(q=>{const s=getComputedStyle(e,q);let x='';for(const k of s)x+=k+':'+s.getPropertyValue(k)+';';return x;}).join('|'));
      const A=H(), L=[...document.querySelectorAll('link[rel=stylesheet]')].find(l=>/style\\.css/.test(l.href));
      if(!L) return {n:0,out:-1,first:['style.css 링크 없음']};
      await new Promise((r,x)=>{L.onload=r;L.onerror=x;L.href=${JSON.stringify(oldCss)};});
      const B=H(), out=[]; A.forEach((a,i)=>{ if(a!==B[i]){ const x=a.split(';'),y=B[i].split(';'); out.push(E[i].tagName+'.'+(E[i].getAttribute('class')||'')+' '+x.filter((v,k)=>v!==y[k]).slice(0,3).join(' ~ ')); } });
      return {n:E.length,out:out.length,first:out.slice(0,4)}; })()`);
    n += r.n;
    if (r.out) { bad += Math.max(1, r.out); console.log(p, w, r.out, r.first); }
    await g.close();
  }
};
await Promise.all([1, 2, 3].map(run));
console.log(`${n}개 요소를 비교, 달라진 것 ${bad}개`);
b.close();
process.exitCode = bad ? 1 : 0;
