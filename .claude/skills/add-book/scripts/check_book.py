#!/usr/bin/env python3
"""책 폴더를 정적으로 점검한다. 문제는 '!!'로 시작하는 줄로 찍고, 하나라도 있으면 종료 코드 1을 낸다.

    python3 check_book.py books/<slug> [--old PA.,aidebook-theme,AideBook] [--sims 4] [--figs 3] [--quiz 4] [--urls urls.txt]

보는 것
  - 태그 짝, 중복 id, 스크립트가 찾는 id(XX.el/set/val/canvas/seg/wire, getElementById)가 쪽에 있는지
  - SVG의 url(#id) 대상(마커, 그라디언트, 필터)
  - 장마다: data-chapter, <title>의 책 이름, 그림 번호(그림 N-M에서 N은 장 번호, M은 1부터 차례), 그림 수,
    실험 수, 퀴즈(정답 하나, 보기 셋 이상), 출처 인용 번호의 범위
  - 내부 링크와 #앵커, 다른 책으로 가는 링크
  - common.js의 CHAPTERS와 장 파일, GLOSSARY의 장 slug
  - book.json의 필드, 표지, 바로가기 링크, details의 장·실험 수, README의 링크와 표 줄
  - 옛 책의 흔적(--old): 'XX.' 같은 이름공간과 '-theme' 키는 문제로, 그 밖의 낱말은 참고로 알린다
    (다른 책을 소개하는 문장일 수 있어서다)
  - 채우지 않은 자리: 【, TODO, FIXME, lorem
--urls를 주면 본문의 바깥 링크를 모아 적는다. links.py로 살아 있는지 본다.
"""
import argparse
import collections
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

VOID = set("area base br col embed hr img input link meta source track wbr".split())
URL_ATTRS = ("marker-end", "marker-start", "marker-mid", "fill", "stroke", "filter", "clip-path", "mask")


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.errors, self.ids, self.links, self.sims, self.urls = [], [], [], [], [], []
        self.title = ""
        self._in_title = False

    def _attrs(self, tag, attrs):
        d = dict(attrs)
        line = self.getpos()[0]
        if d.get("id"):
            self.ids.append(d["id"])
        if tag == "a" and d.get("href"):
            self.links.append((d["href"], line))
        if tag == "div" and "sim" in (d.get("class") or "").split():
            self.sims.append(d.get("id") or f"(id 없음, 줄 {line})")
        for k in URL_ATTRS:
            m = re.match(r"url\(#([\w-]+)\)", d.get(k) or "")
            if m:
                self.urls.append((m.group(1), line))

    def handle_starttag(self, tag, attrs):
        self._attrs(tag, attrs)
        if tag == "title":
            self._in_title = True
        if tag not in VOID:
            self.stack.append((tag, self.getpos()[0]))

    def handle_startendtag(self, tag, attrs):
        self._attrs(tag, attrs)

    def handle_data(self, data):
        if self._in_title:
            self.title += data

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        if tag in VOID:
            return
        if not self.stack or self.stack[-1][0] != tag:
            self.errors.append(f"줄 {self.getpos()[0]}: </{tag}>, 열린 태그 {self.stack[-1] if self.stack else '없음'}")
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break


def parse(path):
    src = path.read_text(encoding="utf-8")
    q = Page()
    q.feed(src)
    q.close()
    return q, src


def numbers(text):
    """'4–6', '1, 2', '3' 같은 인용 표기를 번호 집합으로."""
    out = set()
    for a, b in re.findall(r"(\d+)\s*[–\-~]\s*(\d+)", text):
        out.update(range(int(a), int(b) + 1))
    out.update(int(x) for x in re.findall(r"\d+", text))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("book", help="책 폴더, 예: books/my-book")
    ap.add_argument("--old", default="", help="옛 책의 흔적, 쉼표로: 예 PA.,aidebook-theme,AideBook")
    ap.add_argument("--sims", type=int, default=4, help="장마다 실험 수(기본 4)")
    ap.add_argument("--figs", type=int, default=3, help="장마다 최소 그림 수(기본 3)")
    ap.add_argument("--quiz", type=int, default=4, help="장마다 최소 퀴즈 수(기본 4)")
    ap.add_argument("--urls", help="바깥 링크를 모아 적을 파일")
    a = ap.parse_args()

    B = Path(a.book).resolve()
    BOOKS = B.parent
    ROOT = BOOKS.parent
    problems = []

    def bad(*x):
        problems.append(" ".join(str(v) for v in x))
        print("!!", *x)

    def note(*x):
        print("--", *x)

    if not (B / "js/common.js").exists():
        sys.exit(f"{B}/js/common.js가 없다. custom 형식 책 폴더를 준다.")
    cj = (B / "js/common.js").read_text(encoding="utf-8")
    m = re.search(r"window\.([A-Z]{2,3})\s*=", cj)
    ns = m.group(1) if m else None
    if not ns:
        bad("common.js에서 이름공간(window.XX =)을 찾지 못했다")
        ns = "XX"
    brand = (re.search(rf"\b{ns}\.BRAND\s*=\s*\"([^\"]+)\"", cj) or [None, ""])[1]
    chapters = re.findall(r"slug:\s*\"([\w-]+)\",\s*num:\s*\"(\d+)\",\s*title:\s*\"([^\"]*)\"", cj)
    slugs = [c[0] for c in chapters]
    nums = {c[0]: int(c[1]) for c in chapters}

    pages = [B / "index.html"] + sorted((B / "chapters").glob("*.html"))
    info, ext = {}, set()
    total = collections.Counter()

    for p in pages:
        if not p.exists():
            bad("파일 없음", p.relative_to(ROOT))
            continue
        q, s = parse(p)
        info[p] = (q, s)
        name = p.relative_to(B)
        if q.errors or q.stack:
            bad(name, "태그 짝", q.errors[:3], q.stack[:3])
        for k, n in collections.Counter(q.ids).items():
            if n > 1:
                bad(name, "중복 id", k, n)
        if brand and brand not in q.title:
            bad(name, "<title>에 책 이름이 없다", repr(q.title.strip()))
        # 스크립트가 찾는 id
        js = "\n".join(re.findall(r"<script>(.*?)</script>", s, re.S))
        # "a-o" + i 처럼 이어 붙여 만드는 id는 건너뛴다(뒤에 , 또는 )가 오는 온전한 문자열만 본다)
        used = set(re.findall(rf"\b{ns}\.(?:el|set|val|canvas|seg)\(\s*\"([\w-]+)\"\s*[,)]", js))
        used |= set(re.findall(r"getElementById\(\s*\"([\w-]+)\"\s*\)", js))
        for arr in re.findall(rf"\b{ns}\.wire\(\s*\[([^\]]*)\]", js):
            used |= set(re.findall(r"\"([\w-]+)\"", arr))
        for i in sorted(used - set(q.ids)):
            if i.endswith("-"):
                continue
            made = re.search(rf"id=\\?[\"']{re.escape(i)}\\?[\"']|\.id\s*=\s*[\"']{re.escape(i)}[\"']", js)
            if made:
                continue
            bad(name, "스크립트가 찾는 id가 쪽에 없다", i)
        for t, line in q.urls:
            if t not in q.ids:
                bad(name, f"줄 {line}", "url(#…) 대상 없음", t)
        figs = [(int(x), int(y)) for x, y in re.findall(r"<b>그림 (\d+)-(\d+)\.</b>", s)]
        if p.name == "index.html":
            total["figs"] += len(figs)
            continue
        stem = p.stem
        dc = (re.search(r"data-chapter=\"([\w-]+)\"", s) or [None, None])[1]
        if dc != stem:
            bad(name, "body의 data-chapter가 파일 이름과 다르다", dc)
        if stem not in nums:
            bad(name, "common.js의 CHAPTERS에 없는 장")
        else:
            n = nums[stem]
            if any(x != n for x, _ in figs):
                bad(name, "그림 번호의 장 번호가 다르다", sorted({x for x, _ in figs}), "≠", n)
            if [y for _, y in figs] != list(range(1, len(figs) + 1)):
                bad(name, "그림 번호가 차례가 아니다", [y for _, y in figs])
        if len(figs) < a.figs:
            bad(name, "그림이 적다", len(figs))
        if len(q.sims) != a.sims:
            bad(name, f"실험 수 {len(q.sims)}(기대 {a.sims})", q.sims)
        for sid in q.sims:
            if not sid.startswith("sim-"):
                bad(name, "실험 id는 sim-으로 시작한다", sid)
        quiz = re.findall(r"<div class=\"quiz-q\">(.*?)<div class=\"quiz-exp\">", s, re.S)
        for k, body in enumerate(quiz, 1):
            if body.count("data-correct") != 1:
                bad(name, f"퀴즈 {k}: 정답 표시 {body.count('data-correct')}개")
            if len(re.findall(r"class=\"opt\"", body)) < 3:
                bad(name, f"퀴즈 {k}: 보기가 셋보다 적다")
        if len(quiz) < a.quiz:
            bad(name, "퀴즈가 적다", len(quiz))
        # 출처
        sec = re.search(r"class=\"sources\"[^>]*>(.*?)</section>", s, re.S)
        cites = set()
        for sup in re.findall(r"<sup class=\"ref\">(.*?)</sup>", s, re.S):
            cites |= numbers(re.sub(r"<[^>]+>", "", sup))
        if sec:
            ol = re.search(r"<ol>(.*?)</ol>", sec.group(1), re.S)
            n_src = len(re.findall(r"<li>", ol.group(1))) if ol else 0
            if cites and max(cites) > n_src:
                bad(name, "인용 번호가 출처 목록보다 크다", max(cites), ">", n_src)
            un = [i for i in range(1, n_src + 1) if i not in cites]
            if un:
                note(name, "본문에서 인용하지 않은 출처", un)
            total["sources"] += n_src
        elif cites:
            bad(name, "인용 번호가 있는데 출처 목록(section.sources)이 없다")
        for h in re.findall(r"href=\"(https?://[^\"]+)\"", s):
            ext.add(h)
        total["chapters"] += 1
        total["figs"] += len(figs)
        total["sims"] += len(q.sims)
        total["quiz"] += len(quiz)
        print(f"{p.name}: 그림 {len(figs)}, 실험 {len(q.sims)}, 퀴즈 {len(quiz)}, {len(s.encode()) // 1024} KB")

    # 링크와 앵커
    for p, (q, s) in info.items():
        for h, line in q.links:
            if h.startswith(("http:", "https:", "mailto:", "javascript:", "data:")) or "${" in h:
                continue
            f, _, anchor = h.partition("#")
            t = (p.parent / f).resolve() if f else p
            if t.is_dir():
                t = t / "index.html"
            if not t.exists():
                bad(p.relative_to(B), f"줄 {line}", "깨진 링크", h)
                continue
            if anchor:
                ids = info[t][0].ids if t in info else re.findall(r"id=\"([\w-]+)\"", t.read_text(encoding="utf-8"))
                if anchor not in ids:
                    bad(p.relative_to(B), f"줄 {line}", "없는 앵커", h)

    # 장 목록과 용어집
    files = {p.stem for p in (B / "chapters").glob("*.html")}
    for sl in slugs:
        if sl not in files:
            bad("CHAPTERS의 장 파일이 없다", sl)
    for g in re.findall(r"\[\"([^\"]+)\",\s*\"([^\"]*)\",\s*\"([^\"]+)\",\s*\"([\w-]+)\"\]", cj):
        if g[3] not in slugs:
            bad("용어집의 장 slug가 없다", g[0], g[3])

    # 옛 책 흔적과 채우지 않은 자리
    olds = [o.strip() for o in a.old.split(",") if o.strip()]
    others = [B / "book.json"] + sorted(B.glob("js/*.js")) + sorted(B.glob("css/*.css")) + sorted(B.glob("*.svg"))
    for f in pages + others:
        if not f.exists():
            continue
        s = f.read_text(encoding="utf-8")
        rel = f.relative_to(B)
        for o in olds:
            pat = rf"(?<![\w.]){re.escape(o)}" if o.endswith(".") else re.escape(o)
            hits = [mm.start() for mm in re.finditer(pat, s)]
            if not hits:
                continue
            ctx = s[max(0, hits[0] - 40):hits[0] + 40].replace("\n", " ")
            if o.endswith(".") or o.endswith("-theme"):
                bad(rel, f"옛 책 흔적 {o} {len(hits)}곳", "…" + ctx + "…")
            else:
                note(rel, f"'{o}' {len(hits)}곳: 다른 책 소개라면 그대로 둔다", "…" + ctx + "…")
        holes = sorted((mm.start(), mm.group(0)) for mm in re.finditer(r"【[^】\n]{0,80}】?|\bTODO\b|\bFIXME\b|lorem ipsum", s))
        if holes:
            lines = sorted({s.count("\n", 0, i) + 1 for i, _ in holes})
            more = "" if len(lines) <= 8 else f" 외 {len(lines) - 8}줄"
            bad(rel, f"채우지 않은 자리 {len(holes)}곳, 줄 {', '.join(map(str, lines[:8]))}{more}", "예:", holes[0][1][:50])

    # book.json
    bj_path = B / "book.json"
    try:
        bj = json.loads(bj_path.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        bad("book.json을 읽지 못했다", e)
        bj = {}
    for k, typ in (("title", str), ("topic", str), ("description", str), ("published", bool), ("format", str), ("details", list), ("links", list)):
        if not isinstance(bj.get(k), typ):
            bad("book.json", k, "가 없거나 형식이 다르다")
    if bj.get("format") != "custom":
        bad("book.json의 format은 custom이어야 한다", bj.get("format"))
    if bj.get("cover") and not (B / bj["cover"]).exists():
        bad("book.json의 표지 파일이 없다", bj.get("cover"))
    for l in bj.get("links", []):
        f, _, anchor = l.get("href", "").partition("#")
        t = B / f
        if not t.exists() or (anchor and t in info and anchor not in info[t][0].ids):
            bad("book.json 바로가기가 깨졌다", l)
    det = " ".join(bj.get("details", []))
    for label, key in (("개 장", "chapters"), ("개 실험", "sims")):
        mm = re.search(rf"(\d+){label}", det)
        if mm and int(mm.group(1)) != total[key]:
            bad("book.json details", mm.group(0), "≠ 실제", total[key])

    # README
    readme = (ROOT / "README.md").read_text(encoding="utf-8") if (ROOT / "README.md").exists() else ""
    slug = B.name
    if f"books/{slug}/" not in readme:
        bad("README 표에 이 책의 줄(`books/" + slug + "/`)이 없다")
    if f"/{slug}/)" not in readme:
        bad("README 첫 링크 줄에 이 책의 주소가 없다")
    row = next((ln for ln in readme.splitlines() if f"books/{slug}/" in ln), "")
    mm = re.search(r"(\d+)개 장과 (\d+)개 실험", row)
    if mm and (int(mm.group(1)), int(mm.group(2))) != (total["chapters"], total["sims"]):
        bad("README의 장·실험 수", mm.group(0), "≠ 실제", total["chapters"], total["sims"])

    if a.urls:
        Path(a.urls).write_text("\n".join(sorted(ext)) + "\n", encoding="utf-8")
    print(f"\n{brand or slug}: 장 {total['chapters']}, 그림 {total['figs']}(첫 화면 포함), 실험 {total['sims']}, 퀴즈 {total['quiz']}, "
          f"출처 {total['sources']}, 바깥 링크 {len(ext)}" + (f" → {a.urls}" if a.urls else ""))
    print(f"문제 {len(problems)}건" if problems else "문제 없음")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
