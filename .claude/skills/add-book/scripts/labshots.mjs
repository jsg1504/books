// 책의 모든 실험을 두 화면(1440 밝게, 375 어둡게)에서 찍고, 장과 화면마다 대조표를 만든다.
//   node labshots.mjs <책 주소/> <저장 폴더> [장 거르개]
//   예) node labshots.mjs https://jsg1504.github.io/books/my-book/ <scratchpad>/labs
//       node labshots.mjs http://127.0.0.1:8773/my-book/ <scratchpad>/labs intro   # 한 장만
// 대조표(sheet-<장>-<화면>.png)를 Read 도구로 하나씩 열어 본다(qa.md 7절). 자동 점검이 모르는 것,
// 예를 들어 상자 안에서 잘린 줄, 겹친 선과 글자, 낱말 중간에서 꺾인 이름은 이렇게 봐야 찾는다.
import { open, page, discover, INJECT } from "./cdp.mjs";
import { execFile } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const [base, out, filter = ""] = process.argv.slice(2);
if (!base || !base.endsWith("/") || !out) { console.error("사용법: node labshots.mjs <책 주소/> <저장 폴더> [장 거르개]"); process.exit(2); }
mkdirSync(out, { recursive: true });
const VIEWS = [["1440l", 1440, "light", 892, 2], ["375d", 375, "dark", 355, 4]];
const b = await open();
const chapters = (await discover(b, base)).filter((p) => p !== "index.html" && p.includes(filter));
const jobs = chapters.flatMap((pg) => VIEWS.map((v) => [pg, v]));
const made = {};
let n = 0;
const run = async () => {
  for (;;) {
    const job = jobs.shift();
    if (!job) return;
    const [pg, [tag, w, th]] = job, ch = path.basename(pg, ".html");
    const p = await page(b, { inject: INJECT });
    await p.size(w, 900, w < 500);
    // 붙박이 상단 바가 실험을 가리지 않게 찍는 동안만 풀어 둔다
    await p.s("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("DOMContentLoaded",()=>{const s=document.createElement("style");s.textContent=".ca-top{position:static!important}";document.head.appendChild(s)})` });
    await p.theme(th);
    await p.go(base + pg);
    const ids = await p.ev(`[...document.querySelectorAll('.sim[id]')].map(e=>e.id)`);
    const files = [];
    for (const [i, id] of ids.entries()) {
      await p.ev(`document.getElementById(${JSON.stringify(id)}).scrollIntoView({block:'center'})`);
      await new Promise((r) => setTimeout(r, 220));
      let c = await p.clip("#" + id);
      if (!c) continue;
      // 화면(900)보다 키 큰 실험은 넓은 화면 흉내에서 아래쪽이 위쪽 내용으로 되풀이되어 찍힌다. 찍는 동안만 화면을 실험 키에 맞춘다
      const tall = c.height > 880;
      if (tall) {
        await p.size(w, Math.ceil(c.height) + 40, w < 500);
        await p.ev(`document.getElementById(${JSON.stringify(id)}).scrollIntoView({block:'center'})`);
        await new Promise((r) => setTimeout(r, 220));
        c = await p.clip("#" + id);
      }
      const f = path.join(out, `${ch}-${tag}-${i + 1}.png`);
      await p.shot(f, c);
      if (tall) await p.size(w, 900, w < 500);
      files.push(f); n++;
    }
    if (p.errs.length) console.log(`${pg} ${tag}: ERR ${p.errs.slice(0, 3).join(" | ")}`);
    made[`${ch}-${tag}`] = files;
    await p.close();
  }
};
await Promise.all([1, 2, 3, 4].map(run));
b.close();

const sheetJs = path.join(path.dirname(fileURLToPath(import.meta.url)), "sheet.mjs");
const sheets = [];
for (const [ch] of chapters.map((p) => [path.basename(p, ".html")])) {
  for (const [tag, , , cw, cols] of VIEWS) {
    const files = made[`${ch}-${tag}`] || [];
    if (!files.length) continue;
    const s = path.join(out, `sheet-${ch}-${tag}.png`);
    await new Promise((res) => execFile("node", [sheetJs, s, String(cw), String(cols), ...files], (e) => { if (e) console.log("대조표 실패", s, e.message.slice(0, 200)); res(); }));
    sheets.push(s);
  }
}
console.log(`실험 사진 ${n}장, 대조표 ${sheets.length}장. 대조표를 차례로 Read로 연다:`);
for (const s of sheets) console.log(s);
