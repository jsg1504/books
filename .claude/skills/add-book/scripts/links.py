#!/usr/bin/env python3
"""바깥 링크가 살아 있는지 본다: python3 links.py <주소 목록 파일>

check_book.py --urls 로 만든 목록을 준다. 200이 아닌 주소와, 다른 주소로 옮겨 간 주소를 알린다.
일부 사이트(뉴스, 학술지)는 자동 요청을 403으로 막는다. 그런 곳은 브라우저로 열리는지 따로 보거나,
같은 내용을 담은 다른 공개 주소(예: PMC 사본)로 바꾼다.
"""
import concurrent.futures as cf
import subprocess
import sys

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0 Safari/537.36"


def get(u):
    r = subprocess.run(["curl", "-s", "-o", "/dev/null", "-L", "--max-time", "20", "-A", UA, "-w", "%{http_code} %{url_effective}", u],
                       capture_output=True, text=True)
    return (r.stdout.strip() or "000 -"), u


def main():
    if len(sys.argv) != 2:
        sys.exit("사용법: python3 links.py <주소 목록 파일>")
    urls = [l.strip() for l in open(sys.argv[1], encoding="utf-8") if l.strip()]
    with cf.ThreadPoolExecutor(24) as ex:
        res = list(ex.map(get, urls))
    ok = [r for r in res if r[0].startswith("200")]
    for c, u in res:
        if not c.startswith("200"):
            print("!!", c.split(" ")[0], u)
    for c, u in ok:
        e = c.split(" ", 1)[1]
        if e.split("#")[0].rstrip("/") != u.split("#")[0].rstrip("/"):
            print("--", "옮겨 감", u, "→", e[:140])
    print(f"{len(ok)} / {len(urls)} 정상")
    sys.exit(0 if len(ok) == len(urls) else 1)


if __name__ == "__main__":
    main()
