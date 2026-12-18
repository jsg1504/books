#!/usr/bin/env python3
"""서가에 있는 책을 한눈에 본다: python3 inventory.py

새 책의 이름(○○Book), 이름공간(두 글자), 테마 키, 색을 고를 때 겹치지 않게 하고,
뼈대로 쓸 가장 최근 custom 책을 찾는 데 쓴다. 날짜는 book.json이 처음 커밋된 날이다(커밋 전이면 '새 책').
"""
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(subprocess.run(["git", "-C", str(Path(__file__).resolve().parent), "rev-parse", "--show-toplevel"],
                           capture_output=True, text=True).stdout.strip())


def added(slug):
    r = subprocess.run(["git", "-C", str(ROOT), "log", "--diff-filter=A", "--format=%ad", "--date=short", "--", f"books/{slug}/book.json"],
                       capture_output=True, text=True).stdout.split()
    return r[-1] if r else "새 책"


def var(css, block_pat, name):
    m = re.search(block_pat + r"\s*\{(.*?)\}", css, re.S)
    v = re.search(rf"--{name}:\s*([^;]+);", m.group(1)) if m else None
    return v.group(1).strip() if v else "-"


def main():
    rows = []
    for meta in sorted((ROOT / "books").glob("*/book.json")):
        B = meta.parent
        bj = json.loads(meta.read_text(encoding="utf-8"))
        cj = (B / "js/common.js").read_text(encoding="utf-8") if (B / "js/common.js").exists() else ""
        css = (B / "css/style.css").read_text(encoding="utf-8") if (B / "css/style.css").exists() else ""
        ns = (re.search(r"window\.([A-Z]{2,3})\s*=", cj) or [None, "-"])[1]
        brand = (re.search(r"\.BRAND\s*=\s*\"([^\"]+)\"", cj) or [None, "-"])[1]
        theme = (re.search(r"THEME_KEY\s*=\s*\"([^\"]+)\"", cj) or [None, "-"])[1]
        ch = sorted((B / "chapters").glob("*.html"))
        sims = sum(p.read_text(encoding="utf-8").count('class="sim"') for p in ch)
        figs = sum(len(re.findall(r"<b>그림 \d+-\d+\.</b>", p.read_text(encoding="utf-8"))) for p in ch)
        rows.append([added(B.name), B.name, bj.get("format", "-"), "공개" if bj.get("published") else "초안", brand, ns, theme,
                     var(css, r":root", "accent"), var(css, r":root", "accent-2"), var(css, r':root\[data-theme="dark"\]', "accent"),
                     var(css, r':root\[data-theme="dark"\]', "accent-2"), len(ch), sims, figs, bj.get("title", "")])
    rows.sort(key=lambda r: (r[0] == "새 책", r[0]))
    head = ["추가", "slug", "형식", "상태", "이름", "NS", "테마 키", "강조(밝게)", "강조2", "강조(어둡게)", "강조2", "장", "실험", "그림", "제목"]
    w = [max(len(str(x)) for x in col) for col in zip(head, *rows)]
    for r in [head] + rows:
        print("  ".join(str(x).ljust(n) for x, n in zip(r, w)))
    latest = [r for r in rows if r[2] == "custom" and r[0] != "새 책"]
    if latest:
        print(f"\n뼈대로 쓸 가장 최근 custom 책: books/{latest[-1][1]} ({latest[-1][4]}, {latest[-1][5]}.*)")
    used = sorted({r[5] for r in rows if r[5] != "-"})
    print("이미 쓰는 이름공간:", ", ".join(used))


if __name__ == "__main__":
    main()
