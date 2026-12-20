// 크롬 DevTools 프로토콜(CDP)의 작은 클라이언트. Node 22 이상의 내장 WebSocket과 fetch만 쓴다.
// 헤드리스 크롬은 qa_env.sh가 켠다. 포트는 CDP_PORT(기본 9333).
import { writeFileSync } from "node:fs";

const PORT = process.env.CDP_PORT || 9333;

// 책들은 테마를 localStorage의 "<책>-theme"에 저장하고, 저장값이 화면 설정(prefers-color-scheme)보다 앞선다.
// 앞선 점검이 남긴 값 때문에 밝은/어두운 캡처가 뒤바뀌지 않도록 쪽을 열 때마다 지운다.
const CLEAR_THEME = `try{Object.keys(localStorage).filter(k=>/-theme$/.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}`;

export async function open() {
  let v;
  for (let i = 0; i < 50 && !v; i++) {
    try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); }
    catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  if (!v) throw new Error(`헤드리스 크롬이 ${PORT}번 포트에 없다. 먼저 qa_env.sh start를 실행한다.`);
  const ws = new WebSocket(v.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const wait = new Map(), subs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = wait.get(d.id); wait.delete(d.id); if (w) d.error ? w[1](new Error(JSON.stringify(d.error))) : w[0](d.result); }
    else subs.forEach((f) => f(d));
  };
  const raw = (method, params = {}, sessionId) => new Promise((r, j) => { const i = ++id; wait.set(i, [r, j]); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  return { raw, on: (f) => subs.push(f), close: () => ws.close() };
}

/** 새 탭. inject는 모든 문서보다 먼저 실행할 코드, keepTheme이면 저장된 테마를 지우지 않는다.
 *  fresh면 캐시도 저장소도 없는 새 브라우저 문맥에서 연다(처음 온 방문자: 글꼴이 늦게 오는 첫 방문만의 문제를 본다). */
export async function page(b, { inject = "", keepTheme = !!process.env.KEEP_THEME, fresh = false } = {}) {
  const ctx = fresh ? (await b.raw("Target.createBrowserContext", { disposeOnDetach: true })).browserContextId : undefined;
  const { targetId } = await b.raw("Target.createTarget", ctx ? { url: "about:blank", browserContextId: ctx } : { url: "about:blank" });
  const { sessionId } = await b.raw("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => b.raw(m, p, sessionId), errs = [];
  let loaded = null;
  b.on((d) => {
    if (d.sessionId !== sessionId) return;
    if (d.method === "Runtime.exceptionThrown") errs.push("EXC " + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 400));
    if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) errs.push(d.params.type + " " + d.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300));
    // 서가 루트에는 favicon.ico가 없어 브라우저가 늘 404를 남긴다. 책과 상관없으니 뺀다.
    if (d.method === "Log.entryAdded" && d.params.entry.level === "error" && !/\/favicon\.ico$/.test(d.params.entry.url || "")) errs.push("LOG " + d.params.entry.text + " " + (d.params.entry.url || ""));
    if (d.method === "Page.loadEventFired" && loaded) { loaded(); loaded = null; }
  });
  await s("Page.enable"); await s("Runtime.enable"); await s("Log.enable"); await s("Network.enable");
  // 로컬 서버의 옛 JS가 캐시에서 나오면 고친 버그가 다시 보인다
  await s("Network.setCacheDisabled", { cacheDisabled: true });
  if (!keepTheme) await s("Page.addScriptToEvaluateOnNewDocument", { source: CLEAR_THEME });
  if (inject) await s("Page.addScriptToEvaluateOnNewDocument", { source: inject });
  const ev = async (expr, aw = true) => {
    const r = await s("Runtime.evaluate", { expression: expr, awaitPromise: aw, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text) + "\n in: " + expr.slice(0, 160));
    return r.result.value;
  };
  return {
    s, ev, errs, targetId,
    async size(w, h = 900, mobile = false) { await s("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile }); },
    async theme(t) { await s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: t }] }); },
    async go(url) {
      const p = new Promise((r) => (loaded = r));
      await s("Page.navigate", { url });
      // 쪽이 열리면 타이머를 치운다. 남겨 두면 일을 마친 스크립트가 15초 동안 끝나지 않는다
      let t;
      await Promise.race([p, new Promise((r) => (t = setTimeout(r, 15000)))]);
      clearTimeout(t);
      await ev("document.fonts.ready.then(()=>1)");
      await new Promise((r) => setTimeout(r, 350));
    },
    async shot(file, clip, scale = 1) {
      const r = await s("Page.captureScreenshot", { format: "png", captureBeyondViewport: !!clip, ...(clip ? { clip: { ...clip, scale } } : {}) });
      writeFileSync(file, Buffer.from(r.data, "base64"));
    },
    async clip(sel, pad = 6) {
      return ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.max(0,r.left+scrollX-${pad}),y:Math.max(0,r.top+scrollY-${pad}),width:r.width+${2 * pad},height:r.height+${2 * pad}}})()`);
    },
    async close() { await b.raw("Target.closeTarget", { targetId }); if (ctx) await b.raw("Target.disposeBrowserContext", { browserContextId: ctx }).catch(() => {}); },
  };
}

/** 책의 쪽 목록: index.html과, 서랍 목차(.ca-drawer)에 나오는 순서대로의 장. PAGES="index.html,chapters/a.html"로 바꿀 수 있다. */
export async function discover(b, base) {
  if (process.env.PAGES) return process.env.PAGES.split(",").map((x) => x.trim()).filter(Boolean);
  const p = await page(b);
  await p.go(base + "index.html");
  const list = await p.ev(`(()=>{const out=[];for(const a of [...document.querySelectorAll('.ca-drawer a[href]'),...document.querySelectorAll('a[href]')]){const h=(a.getAttribute('href')||'').replace(/^\\.\\//,'').split('#')[0];if(/^chapters\\/[\\w-]+\\.html$/.test(h)&&!out.includes(h))out.push(h);}return out;})()`);
  await p.close();
  if (!list.length) throw new Error(base + "index.html에서 장 링크를 찾지 못했다. 주소 끝에 /가 있는지, 서버가 떠 있는지 본다.");
  return ["index.html", ...list];
}

// 문서보다 먼저 심는 검사 도구. 캔버스에 그린 글자의 상자를 모아 잘림과 겹침을 찾고, SVG 글자, 넘치는 상자, 빈 캔버스를 본다.
export const INJECT = `(()=>{
 const P=CanvasRenderingContext2D.prototype, F=P.fillText, C=P.clearRect;
 P.clearRect=function(x,y,w,h){ if(x<=0&&y<=0) this.__tx=[]; return C.apply(this,arguments); };
 P.fillText=function(s,x,y){ try{ s=String(s); if(s.trim()){ const m=this.measureText(s), t=this.getTransform(), al=this.textAlign;
   const w=m.width, fs=parseFloat((this.font.match(/([\\d.]+)px/)||[0,12])[1]);
   let x0=x-(al==='center'?w/2:(al==='right'||al==='end')?w:0); const bl=this.textBaseline; let y0=y-(bl==='middle'?fs*.5:bl==='top'?0:bl==='bottom'?fs:fs*.82);
   const pts=[[x0,y0],[x0+w,y0],[x0,y0+fs],[x0+w,y0+fs]].map(([a,b])=>[t.a*a+t.c*b+t.e,t.b*a+t.d*b+t.f]); const k=this.canvas.width/(this.canvas.clientWidth||this.canvas.width);
   const X=pts.map(p=>p[0]/k),Y=pts.map(p=>p[1]/k);
   (this.__tx=this.__tx||[]).push({s,a:this.globalAlpha,x0:Math.min(...X),x1:Math.max(...X),y0:Math.min(...Y),y1:Math.max(...Y),fs}); this.canvas.__ctx=this; } }catch(e){} return F.apply(this,arguments); };
 window.__canvasText=()=>{ const out=[]; document.querySelectorAll('canvas').forEach(cv=>{ const c=cv.__ctx; if(!c||!c.__tx||!cv.clientWidth) return; const W=cv.clientWidth,H=cv.clientHeight,T=c.__tx.slice(-400),id=cv.id||(cv.parentElement&&cv.parentElement.id);
   T.forEach(t=>{ if(t.x0<-1.5||t.x1>W+1.5||t.y0<-2.5||t.y1>H+2.5) out.push('CLIP '+id+' "'+t.s+'" x'+t.x0.toFixed(0)+'..'+t.x1.toFixed(0)+'/'+W+' y'+t.y0.toFixed(0)+'..'+t.y1.toFixed(0)+'/'+H); });
   for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=T[i],b=T[j]; if(a.a<.2||b.a<.2)continue; const ox=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),oy=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0); if(ox>3&&oy>Math.min(a.fs,b.fs)*.38&&!(a.s===b.s&&Math.abs(a.x0-b.x0)<1&&Math.abs(a.y0-b.y0)<1)) out.push('OVER '+id+' "'+a.s+'" x "'+b.s+'" ox'+ox.toFixed(0)+' oy'+oy.toFixed(0)); } }); return [...new Set(out)]; };
 window.__svgText=()=>{ const out=[]; document.querySelectorAll('figure.diagram svg, .sim svg').forEach((sv,n)=>{ if(!sv.clientWidth&&!sv.getBoundingClientRect().width) return; const R=sv.getBoundingClientRect(),nm=(sv.closest('[id]')||{}).id+'#'+n; const k=R.width/((sv.viewBox.baseVal&&sv.viewBox.baseVal.width)||R.width);
   const T=[...sv.querySelectorAll('text')].filter(t=>t.textContent.trim()&&getComputedStyle(t).visibility!=='hidden').map(t=>({s:t.textContent.trim(),r:t.getBoundingClientRect(),fs:parseFloat(getComputedStyle(t).fontSize)*k}));
   T.forEach(t=>{ if(t.r.left<R.left-1.5||t.r.right>R.right+1.5||t.r.top<R.top-3||t.r.bottom>R.bottom+3) out.push('SVGCLIP '+nm+' "'+t.s+'"'); });
   for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=T[i].r,b=T[j].r,ox=Math.min(a.right,b.right)-Math.max(a.left,b.left),oy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top); if(ox>2&&oy>Math.min(T[i].fs,T[j].fs)*.55) out.push('SVGOVER '+nm+' "'+T[i].s+'" x "'+T[j].s+'"'); } }); return out; };
 window.__boxes=()=>{ const out=[]; const de=document.documentElement, W=de.clientWidth; /* 휴대폰 흉내에서는 넘친 만큼 innerWidth가 늘어 넘침이 숨는다. 레이아웃 폭(clientWidth)과 비교한다 */ if(de.scrollWidth>W+1) out.push('PAGE-OVERFLOW '+de.scrollWidth+'>'+W);
   const scroller=(e)=>{ for(let p=e;p&&p!==document.body;p=p.parentElement){const o=getComputedStyle(p).overflowX; if(o==='auto'||o==='scroll'||o==='hidden') return true;} return false; };
   document.querySelectorAll('main *').forEach(e=>{ if(e.closest('svg')) return; const r=e.getBoundingClientRect(); if(!r.width||!r.height) return; if(r.right>W+1.5&&!scroller(e)) out.push('OUT '+e.tagName+'.'+e.className+' '+r.right.toFixed(0)); });
   document.querySelectorAll('.formula,.stat .v,.sim-head h3,.seg button,.btn,.chip,.badge').forEach(e=>{ if(e.clientWidth&&e.scrollWidth>e.clientWidth+2) out.push('SCROLLX '+e.className+' "'+e.textContent.trim().slice(0,50)+'" '+e.scrollWidth+'>'+e.clientWidth); });
   document.querySelectorAll('.stat .v').forEach(e=>{ if(/\\b(NaN|undefined|Infinity|null)\\b/.test(e.textContent)) out.push('BADVAL '+e.id+' '+e.textContent); });
   return [...new Set(out)].slice(0,30); };
 window.__blank=()=>{ const out=[]; document.querySelectorAll('canvas').forEach(cv=>{ if(!cv.clientWidth) return; const c=cv.getContext('2d'); const d=c.getImageData(0,0,cv.width,cv.height).data; let n=0; for(let i=3;i<d.length;i+=4*97) if(d[i]) n++; if(n<20) out.push('BLANK '+(cv.id||cv.parentElement.id)+' '+n); }); return out; };
})();`;
