#!/usr/bin/env python3
"""옛 책에서 물려받아 쓰지 않는 CSS 규칙을 찾고, --write면 지운다.

    python3 prune_css.py books/<slug>            # 쓰지 않는 클래스와 줄어들 크기만 보여 준다
    python3 prune_css.py books/<slug> --write    # css/style.css를 고쳐 쓴다

index.html, chapters/*.html, js/*.js에 나오는 낱말을 '쓰는 것'으로 본다. 문자열을 이어 붙여 만드는 클래스("k-" + x)는
앞부분이 보이면 쓰는 것으로 본다. 지운 뒤에는 css_diff.mjs로 모든 요소의 계산된 스타일이 그대로인지 확인한다.
"""
import re
import sys
from pathlib import Path


def parse(s):
    out, i, n = [], 0, len(s)
    ws = re.compile(r"\s+|/\*.*?\*/", re.S)
    while i < n:
        m = ws.match(s, i)
        if m:
            out.append(("raw", m.group(0)))
            i = m.end()
            continue
        j = i
        while j < n and s[j] not in "{;":
            j += 1
        if j >= n:
            out.append(("raw", s[i:]))
            break
        if s[j] == ";":
            out.append(("raw", s[i:j + 1]))
            i = j + 1
            continue
        d, k = 1, j + 1
        while d:
            d += (s[k] == "{") - (s[k] == "}")
            k += 1
        out.append(("rule", s[i:j], s[j + 1:k - 1]))
        i = k
    return out


def split(sel):
    r, d, b = [], 0, ""
    for ch in sel:
        if ch in "([":
            d += 1
        if ch in ")]":
            d -= 1
        if ch == "," and d == 0:
            r.append(b)
            b = ""
        else:
            b += ch
    r.append(b)
    return r


def main():
    if len(sys.argv) < 2:
        sys.exit("사용법: python3 prune_css.py books/<slug> [--write]")
    B = Path(sys.argv[1])
    css_path = B / "css/style.css"
    css = css_path.read_text(encoding="utf-8")
    src = "\n".join(p.read_text(encoding="utf-8") for p in [B / "index.html", *sorted((B / "chapters").glob("*.html")), *sorted((B / "js").glob("*.js"))])
    words = set(re.findall(r"[A-Za-z_][\w-]*", src))
    pre = set(re.findall(r"([A-Za-z][\w]*-)(?=[\"'`$]|\$\{)", src))

    def used(c):
        return c in words or any(c.startswith(x) for x in pre if len(x) > 1)

    dead, cut = set(), [0]

    def go(s):
        o = ""
        for x in parse(s):
            if x[0] == "raw":
                o += x[1]
                continue
            sel, body = x[1], x[2]
            if sel.startswith(("@media", "@supports")):
                nb = go(body)
                if not re.sub(r"/\*.*?\*/|\s", "", nb, flags=re.S):
                    cut[0] += 1
                    continue
                o += sel + "{" + nb + "}"
                continue
            if sel.startswith("@"):
                o += sel + "{" + body + "}"
                continue
            keep = []
            for q in split(sel):
                plain = re.sub(r":not\([^)]*\)", "", re.sub(r"\[[^\]]*\]", "", q))
                cl = re.findall(r"\.([A-Za-z_][\w-]*)", plain)
                ids = re.findall(r"#([A-Za-z_][\w-]*)", q)
                miss = [c for c in cl if not used(c)] + [c for c in ids if c not in words]
                if miss:
                    dead.update(miss)
                else:
                    keep.append(q)
            if not keep:
                cut[0] += 1
                continue
            lead = re.match(r"\s*", sel).group(0)
            tail = re.search(r"\s*$", sel).group(0)
            o += lead + ",".join(keep).strip() + tail + "{" + body + "}"
        return o

    new = re.sub(r"\n{3,}", "\n\n", go(css))
    print("쓰지 않는 클래스·id:", " ".join(sorted(dead)) or "없음")
    print(f"지울 규칙 {cut[0]}개, {len(css.encode())} → {len(new.encode())} 바이트")
    if "--write" in sys.argv[2:]:
        css_path.write_text(new, encoding="utf-8")
        print("고쳐 썼다:", css_path)


if __name__ == "__main__":
    main()
