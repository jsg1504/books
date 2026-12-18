#!/usr/bin/env python3
"""공개된 책의 모든 쪽과 내부 링크·앵커, 서가 목록을 확인한다.

    python3 live_links.py <slug> [--base https://owner.github.io/repo/]

서가 첫 화면에 이 책의 카드와 바로가기가 있는지, 책의 모든 쪽이 200인지, 쪽 안의 내부 링크(다른 책 포함)와 #앵커가
살아 있는지 본다. --base를 주지 않으면 origin 주소에서 알아낸다. 로컬 빌드는 --base http://127.0.0.1:8772/ 로 본다.
"""
import argparse
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ID = re.compile(r"\bid=\"([^\"]+)\"")


def fetch(url, cache):
    key = url.split("#")[0]
    if key not in cache:
        try:
            req = urllib.request.Request(key, headers={"User-Agent": "books-link-check", "Cache-Control": "no-cache"})
            with urllib.request.urlopen(req, timeout=30) as r:
                cache[key] = (r.status, r.read().decode("utf-8", "replace"))
        except urllib.error.HTTPError as e:
            cache[key] = (e.code, "")
        except Exception as e:  # noqa: BLE001
            cache[key] = (0, str(e))
    return cache[key]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("slug")
    ap.add_argument("--base")
    a = ap.parse_args()
    base = a.base
    if not base:
        here = Path(__file__).resolve().parent
        remote = subprocess.run(["git", "-C", str(here), "remote", "get-url", "origin"], capture_output=True, text=True).stdout.strip()
        m = re.search(r"github\.com[:/]([^/]+)/([^/]+?)(?:\.git)?$", remote)
        if not m:
            sys.exit("--base를 준다")
        base = f"https://{m.group(1).lower()}.github.io/{m.group(2)}/"
    if not base.endswith("/"):
        base += "/"
    book = base + a.slug + "/"
    cache, bad = {}, []

    code, shelf = fetch(base, cache)
    if code != 200:
        bad.append(f"서가 첫 화면 {code}")
    else:
        # 서가 카드는 ./<slug>/ 로, 바로가기는 ./<slug>/chapters/x.html#sim-y 로 건다
        cards = len(re.findall(rf'href="(?:\./)?{re.escape(a.slug)}/"', shelf))
        jumps = sorted(set(re.findall(rf'href="((?:\./)?{re.escape(a.slug)}/[^"]*#[^"]+)"', shelf)))
        print(f"서가: 이 책으로 가는 링크 {cards}개, 바로가기 {len(jumps)}개")
        if not cards:
            bad.append("서가에 이 책의 카드가 없다(published가 true인지 본다)")
        for h in jumps:
            u = urllib.parse.urljoin(base, h)
            c, body = fetch(u, cache)
            if c != 200 or urllib.parse.urldefrag(u).fragment not in ID.findall(body):
                bad.append(f"서가 바로가기가 깨졌다: {h} ({c})")

    code, home = fetch(book, cache)
    if code != 200:
        sys.exit(f"!! {book} {code}")
    pages = [book] + sorted({urllib.parse.urljoin(book, h) for h in re.findall(r'href="((?:\./)?chapters/[\w-]+\.html)', home)})
    checked = 0
    for p in pages:
        code, html = fetch(p, cache)
        if code != 200:
            bad.append(f"{p} {code}")
            continue
        for h in re.findall(r'href="([^"]+)"', html):
            if h.startswith(("http:", "https:", "mailto:", "javascript:", "data:")) or "${" in h:
                continue
            u = urllib.parse.urljoin(p, h)
            if not u.startswith(base):
                continue
            c, body = fetch(u, cache)
            checked += 1
            if c != 200:
                bad.append(f"{p.replace(base, '')}: {h} → {c}")
                continue
            frag = urllib.parse.urldefrag(u).fragment
            if frag and frag not in ID.findall(body):
                bad.append(f"{p.replace(base, '')}: {h} → 없는 앵커")
    for b in bad:
        print("!!", b)
    print(f"쪽 {len(pages)}개, 내부 링크 {checked}개, 고유 주소 {len(cache)}개 확인, 문제 {len(bad)}건")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
