#!/usr/bin/env python3
"""푸시한 커밋이 GitHub Pages에 실제로 올라갔는지 확인한다.

    python3 deployed.py <slug> [--timeout 900]

1. origin 주소에서 저장소(owner/repo)와 사이트 주소(https://owner.github.io/repo/)를 알아낸다.
2. 지금 HEAD 커밋의 Actions 실행을 공개 API로 기다린다(gh 없이). 실패하면 실패한 단계 이름을 알린다.
   deploy-pages 단계만 실패한 경우는 대개 일시적이다: 빈 커밋을 푸시해 다시 돌린다.
3. 성공하면 로컬 _site/<slug>/의 모든 파일과 공개 주소의 같은 파일을 바이트 단위로 비교한다.
   먼저 python3 tools/shelf.py build로 _site를 같은 커밋에서 만들어 둔다.
"""
import argparse
import hashlib
import json
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

UA = {"User-Agent": "books-deploy-check", "Accept": "application/vnd.github+json"}


def get(url, raw=False):
    req = urllib.request.Request(url, headers=UA if not raw else {"User-Agent": "books-deploy-check", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = r.read()
    return data if raw else json.loads(data)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("slug")
    ap.add_argument("--timeout", type=int, default=900)
    a = ap.parse_args()
    here = Path(__file__).resolve().parent
    root = Path(subprocess.run(["git", "-C", str(here), "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip())
    remote = subprocess.run(["git", "-C", str(root), "remote", "get-url", "origin"], capture_output=True, text=True).stdout.strip()
    m = re.search(r"github\.com[:/]([^/]+)/([^/]+?)(?:\.git)?$", remote)
    if not m:
        sys.exit(f"origin이 GitHub 저장소가 아니다: {remote}")
    owner, repo = m.groups()
    site = f"https://{owner.lower()}.github.io/{repo}/"
    head = subprocess.run(["git", "-C", str(root), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
    ahead = subprocess.run(["git", "-C", str(root), "rev-list", "--count", "@{u}..HEAD"], capture_output=True, text=True).stdout.strip()
    if ahead not in ("", "0"):
        sys.exit(f"아직 푸시하지 않은 커밋이 {ahead}개 있다. 먼저 푸시한다.")
    print(f"{owner}/{repo} {head[:7]} → {site}{a.slug}/")

    t0, run = time.time(), None
    while time.time() - t0 < a.timeout:
        try:
            runs = get(f"https://api.github.com/repos/{owner}/{repo}/actions/runs?per_page=10&head_sha={head}")["workflow_runs"]
        except urllib.error.HTTPError as e:
            sys.exit(f"Actions API 오류 {e.code}. 잠시 뒤 다시 실행한다(익명 요청은 시간당 60번까지).")
        run = runs[0] if runs else None
        if run and run["status"] == "completed":
            break
        print(f"  {int(time.time() - t0)}s: {run['status'] if run else '실행을 기다리는 중'}", flush=True)
        time.sleep(20)
    if not run or run["status"] != "completed":
        sys.exit("시간 안에 끝나지 않았다. 다시 실행해 이어서 기다린다.")
    if run["conclusion"] != "success":
        jobs = get(run["jobs_url"])["jobs"]
        bad = [f"{j['name']} / {s['name']}" for j in jobs for s in j.get("steps", []) if s.get("conclusion") == "failure"]
        print(f"!! Actions 실패: {run['html_url']}")
        print("   실패한 단계:", ", ".join(bad) or "알 수 없음")
        if any("deploy" in b.lower() for b in bad):
            print('   배포 단계만 실패했다면 대개 일시적이다: git commit --allow-empty -m "Retry the Pages deploy for <책 이름>" 후 푸시하고 다시 확인한다.')
        sys.exit(1)
    print(f"Actions 성공: {run['html_url']}")

    local = root / "_site" / a.slug
    if not local.is_dir():
        sys.exit(f"{local}가 없다. python3 tools/shelf.py build를 먼저 실행한다.")
    files = sorted(p for p in local.rglob("*") if p.is_file())
    same, diff = 0, []
    for p in files:
        rel = p.relative_to(root / "_site").as_posix()
        for i in range(4):
            try:
                body = get(site + rel + f"?v={int(time.time())}", raw=True)
                break
            except urllib.error.HTTPError as e:
                body = f"HTTP {e.code}".encode()
                time.sleep(5)
        if hashlib.sha256(body).digest() == hashlib.sha256(p.read_bytes()).digest():
            same += 1
        else:
            diff.append(rel)
    for d in diff:
        print("!! 다르다:", d)
    print(f"공개 주소의 파일 {same}/{len(files)}개가 로컬 빌드와 같다")
    if diff:
        print("   방금 배포됐다면 CDN 캐시일 수 있다. 1~2분 뒤 다시 실행한다.")
    sys.exit(1 if diff else 0)


if __name__ == "__main__":
    main()
