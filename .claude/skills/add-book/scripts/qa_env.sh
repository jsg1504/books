#!/bin/bash
# 점검 환경을 켜고 끈다: 헤드리스 크롬(CDP)과 정적 서버 셋.
#   bash qa_env.sh start <작업 폴더>     # 작업 폴더는 세션의 scratchpad 안에 둔다
#   bash qa_env.sh stop <작업 폴더>
# 기본 포트: CDP 9333, 8771 → books/ 원본, 8772 → _site/ 공개 빌드, 8773 → _preview/ 초안 포함 빌드(shelf.py build --drafts).
# 기본 포트가 바쁘면(다른 세션의 점검 환경 등) 10씩 더한 다음 묶음(9343, 8781~8783 …)을 쓴다. 그때는 점검 명령 앞에
# CDP_PORT=<번호>를 붙이고 주소의 포트도 바꾼다. 쓴 포트는 <작업 폴더>/ports에 남는다.
# 켠 프로세스 번호는 <작업 폴더>/pids에 적고, stop은 그 번호만 끈다. 다른 크롬이나 서버는 건드리지 않는다.
# 서버가 보여 줄 저장소는 이 스크립트가 든 저장소다. 다른 사본(작업 트리, 복제본)을 보려면 BOOKS_ROOT=<그 저장소>를 앞에 붙인다.
# 주의: macOS의 bash 3.2는 "$x한글"의 한글 바이트까지 변수 이름으로 읽는다. 변수 뒤에 한글이 오면 꼭 ${x}로 쓴다.
set -u
cmd=${1:-}
dir=${2:-}
if [ -z "$cmd" ] || [ -z "$dir" ]; then echo "사용법: bash qa_env.sh start|stop <작업 폴더>"; exit 2; fi
here=$(cd "$(dirname "$0")" && pwd)
root=${BOOKS_ROOT:-$(git -C "$here" rev-parse --show-toplevel)}

find_chrome() {
  for c in "${CHROME:-}" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "$(command -v google-chrome 2>/dev/null)" "$(command -v chromium 2>/dev/null)"; do
    if [ -n "$c" ] && [ -x "$c" ]; then echo "$c"; return; fi
  done
}
busy() { curl -s -o /dev/null --max-time 1 "http://127.0.0.1:${1}/"; }

case $cmd in
start)
  mkdir -p "$dir"
  if [ -s "${dir}/pids" ]; then echo "${dir} 에서 켠 환경이 아직 있다. 먼저 stop 한다."; exit 1; fi
  off=-1
  for o in 0 10 20 30 40 50; do
    if ! busy $((9333 + o)) && ! busy $((8771 + o)) && ! busy $((8772 + o)) && ! busy $((8773 + o)); then off=$o; break; fi
  done
  if [ "$off" -lt 0 ]; then echo "쓸 수 있는 포트 묶음이 없다. 남아 있는 점검 환경을 끈다."; exit 1; fi
  cdp=$((9333 + off)); src=$((8771 + off)); site=$((8772 + off)); pre=$((8773 + off))
  chrome=$(find_chrome)
  if [ -z "$chrome" ]; then echo "크롬을 찾지 못했다. CHROME=<실행 파일 경로> 로 알려 준다."; exit 1; fi
  : > "${dir}/pids"
  "$chrome" --headless=new --remote-debugging-port="${cdp}" --user-data-dir="${dir}/chrome-profile" --no-first-run --disable-extensions --hide-scrollbars --mute-audio --window-size=1440,900 about:blank > "${dir}/chrome.log" 2>&1 &
  echo $! >> "${dir}/pids"
  python3 "${here}/serve.py" "${src}" "${root}/books" > "${dir}/serve-books.log" 2>&1 &
  echo $! >> "${dir}/pids"
  python3 "${here}/serve.py" "${site}" "${root}/_site" > "${dir}/serve-site.log" 2>&1 &
  echo $! >> "${dir}/pids"
  python3 "${here}/serve.py" "${pre}" "${root}/_preview" > "${dir}/serve-preview.log" 2>&1 &
  echo $! >> "${dir}/pids"
  printf 'CDP_PORT=%s\nSRC=http://127.0.0.1:%s/\nSITE=http://127.0.0.1:%s/\nPREVIEW=http://127.0.0.1:%s/\n' "${cdp}" "${src}" "${site}" "${pre}" > "${dir}/ports"
  for i in $(seq 1 50); do
    if curl -s -o /dev/null "http://127.0.0.1:${cdp}/json/version" && busy "${src}" && busy "${site}" && busy "${pre}"; then
      echo "준비됨. 원본 http://127.0.0.1:${src}/<slug>/ , 공개 빌드 http://127.0.0.1:${site}/<slug>/ , 초안 빌드 http://127.0.0.1:${pre}/<slug>/ (빌드 쪽은 shelf.py build [--drafts] 뒤에 보인다)"
      if [ "$off" -ne 0 ]; then echo "기본 포트가 바빠 다른 묶음을 썼다. 점검 명령 앞에 CDP_PORT=${cdp} 를 붙인다."; else echo "크롬 CDP ${cdp}"; fi
      exit 0
    fi
    sleep 0.2
  done
  echo "10초 안에 준비되지 않았다. ${dir}/chrome.log 와 serve-*.log 를 본다."; exit 1;;
stop)
  if [ ! -s "${dir}/pids" ]; then echo "${dir}/pids 가 비어 있다. 켠 것이 없다."; exit 0; fi
  while read -r p; do
    if [ -n "$p" ]; then kill "$p" 2>/dev/null; fi
  done < "${dir}/pids"
  : > "${dir}/pids"
  echo "점검 환경을 껐다.";;
*) echo "사용법: bash qa_env.sh start|stop <작업 폴더>"; exit 2;;
esac
