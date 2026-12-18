// 여러 PNG를 한 장의 대조표로 모은다. 스크린샷을 한꺼번에 보기 좋다.
//   node sheet.mjs <저장할 png> <칸 너비> <열 수> a.png b.png ...
//   예) node sheet.mjs shots/all.png 375 4 shots/intro-*.png
// 동시에 여러 개를 돌려도 섞이지 않게, 임시 HTML은 저장할 파일 옆에 따로 만든다.
import { open, page } from "./cdp.mjs";
import fs from "node:fs";
import path from "node:path";

const [out, cw, cols, ...files] = process.argv.slice(2);
if (!out || !cw || !cols || !files.length) { console.error("사용법: node sheet.mjs <저장할 png> <칸 너비> <열 수> a.png ..."); process.exit(2); }
const W = +cw * +cols + 20 * (+cols + 1);
const html = `<body style="margin:0;padding:20px;background:#777;display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start;font:12px sans-serif">` +
  files.map((f) => `<div style="width:${cw}px"><div style="background:#222;color:#fff;padding:2px 6px">${path.basename(f)}</div><img style="width:100%;display:block" src="data:image/png;base64,${fs.readFileSync(f).toString("base64")}"></div>`).join("") + `</body>`;
const tmp = path.resolve(out + ".sheet.html");
fs.writeFileSync(tmp, html);
const b = await open(), p = await page(b);
await p.size(W, 900);
await p.go("file://" + tmp);
const H = await p.ev("document.body.scrollHeight");
await p.shot(out, { x: 0, y: 0, width: W, height: H });
console.log(out, W + "x" + H);
await p.close();
b.close();
