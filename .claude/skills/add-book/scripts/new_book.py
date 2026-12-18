#!/usr/bin/env python3
"""새 custom 책의 뼈대를 만든다.

    python3 new_book.py <slug> --ns RB --brand RobotBook --title "로봇 파운데이션 모델 교과서" --topic 인공지능 \\
        --subject "로봇 파운데이션 모델" \\
        --chapter intro "로봇은 어떻게 배우는가" --chapter data "데이터: 시연과 시뮬레이션" ... \\
        [--from books/personal-assistant] [--dry-run]

하는 일
  1. 겹침 검사: slug 형식(영문 소문자·숫자·하이픈), 예약어 shared, 이미 있는 폴더,
     이름공간(대문자 2~3자)·책 이름·테마 키가 다른 책과 겹치는지
  2. 원본 책(기본: 가장 최근에 추가된 custom 책)에서 css/style.css, js/common.js, js/hero.js를 가져와
     이름공간(PA → RB), 테마 키, 책 이름, 상단 바 부제, 꼬리말을 바꾼다
  3. 장 목록(CHAPTERS)은 --chapter로 채우고, 용어집(GLOSSARY)은 자리표시로 비운다
  4. 이 skill의 assets/index.html, chapter.html, cover.svg, favicon.svg로 첫 화면, 장 파일, 새 이름을 쓴 자리표시 표지와 아이콘을 만든다
  5. book.json을 published=false(초안)로 만든다
새로 써야 할 자리는 【…】나 TODO로 남는다. check_book.py가 이것을 모두 문제로 알리므로 다 채우면 문제가 사라진다.
README는 건드리지 않는다. 장·실험 수가 정해진 뒤에 직접 쓴다.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SKILL = HERE.parent
ROOT = Path(subprocess.run(["git", "-C", str(HERE), "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip())
BOOKS = ROOT / "books"
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
RESERVED = {"shared"}


def git_added(folder):
    """book.json이 처음 커밋된 시각(유닉스 초). 아직 커밋되지 않았으면 0."""
    out = subprocess.run(["git", "-C", str(ROOT), "log", "--diff-filter=A", "--format=%at", "--", f"books/{folder.name}/book.json"],
                         capture_output=True, text=True).stdout.split()
    return int(out[-1]) if out else 0


def books():
    out = []
    for meta in sorted(BOOKS.glob("*/book.json")):
        B = meta.parent
        bj = json.loads(meta.read_text(encoding="utf-8"))
        cj = (B / "js/common.js").read_text(encoding="utf-8") if (B / "js/common.js").exists() else ""
        out.append({
            "dir": B, "format": bj.get("format"), "added": git_added(B),
            "ns": (re.search(r"window\.([A-Z]{2,3})\s*=", cj) or [None, None])[1],
            "brand": (re.search(r"\.BRAND\s*=\s*\"([^\"]+)\"", cj) or [None, None])[1],
            "theme": (re.search(r"THEME_KEY\s*=\s*\"([^\"]+)\"", cj) or [None, None])[1],
        })
    return out


def fill(text, v):
    for k, x in v.items():
        text = text.replace("{{" + k + "}}", x)
    return text


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("slug", help="책 경로 이름, 예: robot-models")
    ap.add_argument("--ns", required=True, help="JS 이름공간, 대문자 2~3자, 예: RB")
    ap.add_argument("--brand", required=True, help="책 이름, 예: RobotBook")
    ap.add_argument("--title", required=True, help="서가에 보일 제목, 예: 로봇 파운데이션 모델 교과서")
    ap.add_argument("--topic", default="인공지능", help="서가의 분류(기본 인공지능)")
    ap.add_argument("--subject", default="【주제 한 줄: 예) 로봇 파운데이션 모델】", help="꼬리말과 첫 화면 상단 바에 쓸 주제 이름")
    ap.add_argument("--chapter", nargs=2, action="append", metavar=("SLUG", "TITLE"), required=True, help="장 하나. 순서대로 여러 번 준다")
    ap.add_argument("--from", dest="src", help="뼈대로 쓸 책 폴더(기본: 가장 최근에 추가된 custom 책)")
    ap.add_argument("--dry-run", action="store_true", help="검사만 하고 아무것도 만들지 않는다")
    a = ap.parse_args()

    errs = []
    all_books = books()
    if not SLUG.fullmatch(a.slug):
        errs.append(f"slug는 영문 소문자, 숫자, 하이픈만: {a.slug}")
    if a.slug in RESERVED:
        errs.append(f"{a.slug}는 서가가 쓰는 경로다")
    dest = BOOKS / a.slug
    if dest.exists():
        errs.append(f"{dest.relative_to(ROOT)}가 이미 있다")
    if not re.fullmatch(r"[A-Z]{2,3}", a.ns):
        errs.append(f"이름공간은 대문자 2~3자: {a.ns}")
    theme = a.brand.lower() + "-theme"
    for b in all_books:
        if b["ns"] == a.ns:
            errs.append(f"이름공간 {a.ns}는 {b['dir'].name}가 쓴다")
        if b["brand"] and b["brand"].lower() == a.brand.lower():
            errs.append(f"책 이름 {a.brand}는 {b['dir'].name}가 쓴다")
        if b["theme"] == theme:
            errs.append(f"테마 키 {theme}는 {b['dir'].name}가 쓴다")
    slugs = [c[0] for c in a.chapter]
    for s in slugs:
        if not SLUG.fullmatch(s):
            errs.append(f"장 slug는 영문 소문자, 숫자, 하이픈만: {s}")
    if len(set(slugs)) != len(slugs):
        errs.append("장 slug가 겹친다")
    if a.src:
        src = (ROOT / a.src).resolve() if not Path(a.src).is_absolute() else Path(a.src)
    else:
        custom = [b for b in all_books if b["format"] == "custom" and b["ns"] and b["added"]]
        src = max(custom, key=lambda b: b["added"])["dir"] if custom else None
    if not src or not (src / "js/common.js").exists():
        errs.append(f"뼈대로 쓸 custom 책을 찾지 못했다: {src}")
    if errs:
        print("\n".join("!! " + e for e in errs))
        sys.exit(1)

    old = next(b for b in all_books if b["dir"] == src)
    o_ns, o_brand, o_theme = old["ns"], old["brand"], old["theme"]
    print(f"뼈대: {src.relative_to(ROOT)} ({o_brand}, {o_ns}.*, {o_theme}) → {a.slug} ({a.brand}, {a.ns}.*, {theme})")
    if a.dry_run:
        print("검사 통과(--dry-run이라 만들지 않았다)")
        return

    ns_re = re.compile(rf"\b{o_ns}\b")
    (dest / "css").mkdir(parents=True)
    (dest / "js").mkdir()
    (dest / "chapters").mkdir()

    # css: 머리 주석과 색 언어 주석. 팔레트 값은 그대로 두고 TODO로 바꾸게 한다
    css = (src / "css/style.css").read_text(encoding="utf-8")
    css = re.sub(r"\A/\*.*?\*/", f"/* ==========================================================================\n   {a.brand}: {a.title} 공통 스타일\n   ========================================================================== */", css, count=1, flags=re.S)
    todo = ("/* TODO 색: 아래 --accent, --accent-2와 배경 틴트(--bg, --surface, --border)를 이 책의 색으로 바꾸고, 밝게·어둡게 세 블록을 함께 고친다.\n"
            "   inventory.py로 다른 책과 겹치지 않는지 본다. 끝나면 이 줄을 '색 언어: 역할 = 변수' 설명으로 바꾼다. */")
    css, n = re.subn(r"/\* 색 언어:.*?\*/", todo, css, count=1, flags=re.S)
    if not n:
        css = css.replace(":root {", todo + "\n:root {", 1)
    (dest / "css/style.css").write_text(css, encoding="utf-8")

    # common.js
    cj = (src / "js/common.js").read_text(encoding="utf-8")
    cj = ns_re.sub(a.ns, cj)
    cj = cj.replace(o_theme, theme).replace(o_brand, a.brand)
    chapters = "\n".join(f'    {{ slug: "{s}", num: "{i:02d}", title: {json.dumps(t, ensure_ascii=False)}, desc: "【장 카드에 보일 설명 한두 문장】", tags: ["sim"] }},'
                         for i, (s, t) in enumerate(a.chapter, 1))
    cj, n1 = re.subn(rf"({a.ns}\.CHAPTERS\s*=\s*\[)\n.*?(\n\s*\];)", lambda m: m.group(1) + "\n" + chapters + m.group(2), cj, count=1, flags=re.S)
    gloss = "\n".join(f'    ["【용어】", "【English】", "【한 줄 설명】", "{s}"],' for s in slugs[:2])
    cj, n2 = re.subn(rf"({a.ns}\.GLOSSARY\s*=\s*\[)\n.*?(\n\s*\];)", lambda m: m.group(1) + "\n" + gloss + m.group(2), cj, count=1, flags=re.S)
    cj = re.sub(r"/\* 용어집:[^*]*\*/", "/* 용어집: [용어, 영어, 설명, 장slug]. 마지막 장의 용어집과 상단 검색이 함께 쓴다 */", cj, count=1)
    cj = re.sub(r"/\* 색 언어:.*?\*/(\s*" + a.ns + r"\.ROLE)", r"/* TODO 색 언어: 역할 이름 → CSS 변수. 첫 화면의 .colorlang, css 첫머리 주석과 같은 짝으로 맞춘다 */\1", cj, count=1, flags=re.S)
    cj, n3 = re.subn(r'(<span class="ca-crumb">)([^<$`]+)(</span>`)', lambda m: m.group(1) + a.subject + m.group(3), cj, count=1)
    cj, n4 = re.subn(r"(<b>\$\{" + a.ns + r"\.BRAND\}</b> · 그림과 실험으로 배우는 )([^<]+?)( · <a )", lambda m: m.group(1) + a.subject + m.group(3), cj, count=1)
    cj = re.sub(r"(GitHub ↗</a>)<br>.*?`;", r"\1<br>실험의 수치는 개념을 보이기 위한 단순화된 모형이며, 인용한 수치 외에는 특정 제품의 측정값이 아닙니다.<br>【자료 기준 시점, 예: 2026년 12월 공개 자료 기준입니다.】`;", cj, count=1, flags=re.S)
    for name, n in (("CHAPTERS", n1), ("GLOSSARY", n2), ("상단 바 부제", n3), ("꼬리말", n4)):
        if not n:
            print(f"-- common.js의 {name}를 찾지 못해 그대로 두었다. 손으로 고친다.")
    (dest / "js/common.js").write_text(cj, encoding="utf-8")

    # hero.js: 3D 틀은 살리고 장면은 새로 쓰게 한다
    if (src / "js/hero.js").exists():
        hj = ns_re.sub(a.ns, (src / "js/hero.js").read_text(encoding="utf-8"))
        hj = ("/* TODO 첫 화면 3D: 장면을 이 책의 주제로 바꾼다. 투영(project), 끌어 돌리기, 깊이 정렬(put과 Q), 입자(fly), 기록 줄(log),\n"
              f"   {a.ns}.hero 노출(숨은 창에서도 tick으로 장면을 검사한다) 틀은 그대로 써도 된다. 원본: {src.name}/js/hero.js */\n") + hj
        (dest / "js/hero.js").write_text(hj, encoding="utf-8")
    skipped = [p.name for p in sorted((src / "js").glob("*.js")) if p.name not in ("common.js", "hero.js")]

    # 표지와 파비콘: 원본 책의 것을 그대로 두면 초안 서가에 원본 이름이 뜬다. 새 이름을 쓴 자리표시로 시작한다
    word = a.brand[:-4] if a.brand.endswith("Book") and len(a.brand) > 4 else a.brand
    cv = {"WORD1": word, "WORD2": "Book" if word != a.brand else "", "SUB": " → ".join(c for c, _ in a.chapter[:4])[:52], "INITIAL": a.brand[0]}
    for f in ("cover.svg", "favicon.svg"):
        (dest / f).write_text(fill((SKILL / "assets" / f).read_text(encoding="utf-8"), cv), encoding="utf-8")

    # 첫 화면과 장
    v = {"NS": a.ns, "BRAND": a.brand, "TITLE": a.title, "FIRST": slugs[0]}
    (dest / "index.html").write_text(fill((SKILL / "assets/index.html").read_text(encoding="utf-8"), v), encoding="utf-8")
    tpl = (SKILL / "assets/chapter.html").read_text(encoding="utf-8")
    for i, (s, t) in enumerate(a.chapter, 1):
        (dest / f"chapters/{s}.html").write_text(fill(tpl, {**v, "SLUG": s, "NUM": f"{i:02d}", "N": str(i), "TITLE": t}), encoding="utf-8")

    bj = {
        "title": a.title, "topic": a.topic,
        "description": "【서가 카드에 보일 소개 두세 문장. 독자가 궁금해할 질문으로 시작하고, 무엇을 그림과 실험으로 배우는지 적는다】",
        "published": False, "format": "custom", "cover": "cover.svg",
        "details": [f"{len(slugs)}개 장", f"【{len(slugs) * 4}】개 실험", "【3D 장면 이름】"],
        "links": [{"label": "【첫 실험 이름】", "href": f"chapters/{slugs[0]}.html#sim-sample", "kind": "첫 실험"}],
    }
    (dest / "book.json").write_text(json.dumps(bj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"만들었다: {dest.relative_to(ROOT)}/ (장 {len(slugs)}개, 초안)")
    if skipped:
        print(f"-- 원본의 {', '.join(skipped)}는 그 책에만 쓰는 자료라 가져오지 않았다. 필요하면 새로 만든다.")
    print(f"다음: python3 {HERE.relative_to(ROOT)}/check_book.py books/{a.slug} --old {o_ns}.,{o_theme},{o_brand}  (남은 자리표시를 모두 보여 준다)")


if __name__ == "__main__":
    main()
