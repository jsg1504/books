# 점검: 로컬에서 공개 주소까지

"GitHub Pages에서 문제없이 보이는 것까지 확인"이 요청의 일부다. 로컬에서 0건이 되고, 공개 주소에서도 0건이 되어야 끝난다. 이 문서는 무엇을 어떤 순서로 돌리고, 결과를 어떻게 읽는지 적는다. 스크립트는 모두 `.claude/skills/add-book/scripts/`에 있다(아래에서는 `$S`).

## 목차
1. 환경
2. 로컬 점검 순서
3. 공개 뒤 점검 순서
4. 결과 읽는 법(찾는 것과 고치는 법)
5. 알려진 거짓 경보
6. 함정
7. 스크린샷을 볼 때

---

## 1. 환경

- 이 컴퓨터에는 Playwright, `gh`, 이미지 도구(PIL, ImageMagick)가 없다. 설치된 Google Chrome을 헤드리스로 띄우고 Node(22 이상)의 내장 WebSocket과 fetch로 DevTools 프로토콜(CDP)을 직접 쓴다. 추가로 설치할 것은 없다.
- `bash $S/qa_env.sh start <scratchpad>/qa`: 크롬(CDP 9333)과 정적 서버 셋을 켠다.
  - 8771 → `books/` 원본(빌드 없이 바로 본다. 고치고 새로 고침)
  - 8772 → `_site/` 공개 빌드(`python3 tools/shelf.py build`)
  - 8773 → `_preview/` 초안 포함 빌드(`python3 tools/shelf.py build --drafts`). 작업 중인 책은 `published: false`라 여기서 본다
- 끝나면 `bash $S/qa_env.sh stop <scratchpad>/qa`. 켠 프로세스만 끈다.
- 기본 포트가 바쁘면(다른 세션의 점검 환경 등) 다음 묶음(CDP 9343, 서버 8781~8783 …)을 쓰고 그렇다고 알려 준다. 그때는 점검 명령 앞에 `CDP_PORT=9343`을 붙이고 주소의 포트도 바꾼다. 쓴 포트는 `<scratchpad>/qa/ports`에 있다.
- 서버는 이 skill이 든 저장소를 보여 준다. 다른 사본(작업 트리, 복제본)을 보려면 `BOOKS_ROOT=<그 저장소> bash $S/qa_env.sh start …`.
- 쪽 목록은 첫 화면의 서랍 목차와 장 링크에서 자동으로 찾는다. 일부만 보려면 셋째 인자로 이름 일부(`intro,data`)를 준다.

## 2. 로컬 점검 순서

| 순서 | 명령 | 통과 기준 |
|---|---|---|
| 1 | `python3 $S/check_book.py books/<slug> --old <원본NS>.,<원본테마키>,<원본Brand> --urls <scratchpad>/urls.txt` | "문제 없음". `--old`의 이름이 다른 책 소개 문장에 나오는 것(`--` 줄)은 괜찮다 |
| 2 | `python3 tools/shelf.py build --drafts` | 성공 |
| 3 | `node $S/sweep.mjs http://127.0.0.1:8773/<slug>/ static` | 0 findings (1440/1024/375 × 밝게/어둡게, 쪽 × 6) |
| 4 | `node $S/sweep.mjs http://127.0.0.1:8773/<slug>/ ops` | 0 findings (모든 실험의 모든 조작을 끝까지) |
| 5 | `node $S/wide.mjs http://127.0.0.1:8773/<slug>/` | 375, 768, 1440 모두 "표시 없는 옆 스크롤 0곳", "아래가 숨은 상자 0곳"(남긴다면 까닭을 보고에 적는다). 768은 정적 점검(1440/1024/375)이 건너뛰는 태블릿 폭이다 |
| 6 | `node $S/ui_check.mjs http://127.0.0.1:8773/<slug>/` | "공통 기능 문제 없음"(검색, 서랍, 테마 유지, 퀴즈, 처음 온 방문자로 연 서가 바로가기, 375에서 서가 첫 화면 넘침) |
| 7 | `node $S/labshots.mjs http://127.0.0.1:8773/<slug>/ <scratchpad>/labs` → 대조표를 Read. 그림과 첫 화면은 `shot.mjs` | 눈으로 봐서 어색한 것 없음(7절) |
| 8 | 모형 함수로 숫자 검산 | 본문, 공식, "해볼 것", 첫 화면 숫자가 모형과 같다 |
| 9 | `python3 $S/links.py <scratchpad>/urls.txt` | 모두 200. 옮겨 간 주소(`--`)는 새 주소로 바꾸면 좋다 |
| 10 | CSS 정리(아래) | 달라진 요소 0개 |
| 11 | `published: true`, `python3 tools/shelf.py build` | 서가(`http://127.0.0.1:8772/`)에 카드와 표지가 보인다 |
| 12 | 3~6을 8772에서 한 번 더 | 0건 |

CSS 정리: 앞 책에서 물려받아 쓰지 않는 규칙을 지운다.

```
python3 tools/shelf.py build --drafts                     # 정리 전 CSS가 _preview에 남는다
python3 $S/prune_css.py books/<slug>                      # 무엇이 지워질지 본다
python3 $S/prune_css.py books/<slug> --write
node $S/css_diff.mjs http://127.0.0.1:8771/<slug>/ http://127.0.0.1:8773/<slug>/css/style.css
```

`css_diff`가 0이 아니면 지운 규칙 중 실제로 쓰이던 것이 있다(문자열을 이어 붙여 만드는 클래스 등). `git diff`로 되돌릴 규칙을 찾아 살린다.

숫자 검산: `shot.mjs`에 `js:`만 주면 쪽을 열어 식을 계산하고 결과를 찍는다.

```
node $S/shot.mjs http://127.0.0.1:8771/<slug>/chapters/wake.html 1440 light <scratchpad>/calc "js:XX.poll('poll', 5)"
```

## 3. 공개 뒤 점검 순서

푸시하면 Actions "Publish bookshelf"가 돌고 1~2분 뒤 공개된다.

| 순서 | 명령 | 통과 기준 |
|---|---|---|
| 1 | `python3 tools/shelf.py build` (푸시한 커밋에서) 후 `python3 $S/deployed.py <slug>` | Actions 성공, 공개 파일이 로컬 빌드와 모두 같다 |
| 2 | `python3 $S/live_links.py <slug>` | 서가 카드와 바로가기, 모든 쪽, 내부 링크와 앵커 문제 0건 |
| 3 | `node $S/sweep.mjs https://jsg1504.github.io/books/<slug>/ static` | 0 findings |
| 4 | `node $S/sweep.mjs https://jsg1504.github.io/books/<slug>/ ops` | 0 findings(5절의 거짓 경보는 내용을 보고 판단) |
| 5 | `node $S/wide.mjs https://jsg1504.github.io/books/<slug>/`, `node $S/ui_check.mjs https://jsg1504.github.io/books/<slug>/` | 문제 없음 |
| 6 | `node $S/labshots.mjs https://jsg1504.github.io/books/<slug>/ <scratchpad>/live-labs`, 서가와 첫 화면(3D는 여러 시점) 스크린샷 → Read | 로컬과 같고 어색한 것 없음 |

이미 공개된 책을 다시 점검해 달라는 요청(고치지 말고 알려만 달라는 경우 포함)도 이 표를 그대로 돈다. 정적 점검(2절 1)과 출처 링크(2절 9)를 더하고, 고칠 것은 보고에만 적는다.

`deployed.py`가 배포 단계(deploy-pages)만 실패했다고 하면 대개 일시적이다("No artifacts named github-pages"). `git commit --allow-empty -m "Retry the Pages deploy for <Brand>"`(커밋 꼬리 줄 포함)를 푸시하고 다시 확인한다. 공개 파일이 다르다고 나오면 CDN 캐시일 수 있으니 1~2분 뒤 다시 돌린다.

## 4. 결과 읽는 법

| 표시 | 뜻 | 흔한 원인과 고치는 법 |
|---|---|---|
| `PAGE-OVERFLOW 400>375` | 쪽 전체가 옆으로 밀린다 | 고정 폭 요소, 긴 낱말이나 주소. `min-width:0`, `overflow-wrap:anywhere`, 표는 `.scroll-x`로 감싼다 |
| `OUT 태그.클래스 412` | 요소가 화면 오른쪽 밖으로 나간다 | 위와 같음. 옆 스크롤 상자 안이면 보고하지 않는다 |
| `SCROLLX .formula …` | 공식, 수치, 제목, 단추 글자가 상자를 넘친다 | 글을 줄이거나, 좁은 화면에서 글자 크기를 줄이거나, 줄바꿈을 허용 |
| `BADVAL id NaN` | 수치 칸에 NaN·undefined·Infinity·null | 모형의 0 나누기, 빈 배열 평균, 범위 밖 입력 |
| `CLIP cv "글자" x…/W` | 캔버스 글자가 캔버스 밖으로 잘린다 | 정렬(`align`)을 끝에 맞게 바꾸거나 `XX.clamp`로 안쪽에 둔다 |
| `OVER cv "가" x "나"` | 캔버스 글자끼리 겹친다 | 자리 찾기, 375px에서 줄이기나 빼기, 범례로 옮기기 |
| `SVGCLIP`, `SVGOVER` | 그림(SVG) 글자가 잘리거나 겹친다 | viewBox 안으로 옮기고 칸을 넓힌다 |
| `BLANK cv` | 캔버스가 비어 있다 | 그리기 전 크기 0, 오류, 시작 전 빈 화면. 시작 전에도 안내를 그린다 |
| `TEXT sim @조작 …NaN…` (ops) | 어떤 조작 뒤 실험 글에 NaN 등 | `@` 뒤의 조작을 재현해 모형을 고친다 |
| `WIDE sim`, `PAGE sim` (ops) | 조작 뒤 실험 상자나 쪽이 넓어졌다 | 긴 결과 글, 늘어나는 표 |
| `ERR`, `EXC` | 콘솔 오류, 잡히지 않은 예외 | 메시지의 파일과 줄을 본다 |
| `CRASH` | 쪽을 열거나 실험을 돌리다 멈췄다 | 무한 루프, 너무 큰 계산. 해당 조작을 손으로 재현 |
| `아래가 숨은 상자 pre.raw#id … (약 N줄 숨음)` (wide) | max-height와 overflow:auto인 상자가 처음부터 아랫부분을 숨긴다. 맥과 휴대폰은 스크롤 막대를 숨겨 "여기서 끝"으로 보인다 | 높이를 늘리거나 `max-height`를 없앤다. 실험이 바꾸는 줄(한도, 시간 등)을 위쪽에 둔다. AideBook 12장 규칙 파일(26줄 중 13줄만 보임)과 6장 서명 상자(375에서 잘림)가 이렇게 남았다 |
| `바로가기 위치가 어색하다 … 375:41 1440:35` (ui_check) | 서가의 `#sim-…` 바로가기로 처음 온 사람에게 실험 머리가 상단 바 아래에 가린다 | 글꼴이 load 뒤에 와서 위쪽 높이가 바뀌기 때문이다. `common.js`의 load 처리에서 `document.fonts.ready.then(() => requestAnimationFrame(go))`로 한 번 더 맞춘다(또는 `html`의 `scroll-behavior: smooth`를 뺀다). 캐시가 있으면 재현되지 않으니 `ui_check`(처음 방문자 문맥)로 확인한다 |
| `서가 첫 화면이 375에서 옆으로 넘친다` (ui_check) | 서가 카드 소개 글이 칸보다 넓다 | 이 책 카드면 `book.json` 소개에서 끊을 수 없는 긴 낱말(가운뎃점으로만 이은 목록, 긴 영문)을 쪼갠다. 다른 책 카드 탓이면 보고에 적기만 한다 |

## 5. 알려진 거짓 경보

- 무작위 문자열 속 `NaN`: base64 같은 무작위 값이 글자 그대로 NaN을 품을 수 있다. 점검은 낱말 경계로 찾아 드물게 만들었지만, 같은 조작을 다시 돌려 사라지면 거짓 경보다.
- `check_book`의 "스크립트가 찾는 id가 없다": 템플릿 문자열(`` `${p}-cv` ``) 등으로 만드는 id는 찾지 못할 수 있다. 쪽에서 실제로 만들어지는지 확인하고 넘긴다.
- 서랍 목차 시험의 "검색 단추 숨음": 휴대폰에서 검색 칸을 접는 디자인이면 정상이다.
- 일부 사이트는 자동 요청에 403이나 429를 준다(`links.py`). 브라우저로 열리면 괜찮다.

## 6. 함정

- **캐시**: 고친 JS가 반영되지 않은 것처럼 보이면 캐시다. `cdp.mjs`는 캐시를 끄고 연다. 독자 쪽은 `shelf.py build`가 파일에 해시를 붙여 해결한다.
- **저장된 테마**: 책은 테마를 localStorage(`<brand>-theme`)에 저장하고, 이 값이 화면 설정보다 앞선다. 테마 단추를 누른 시험 뒤에 찍으면 밝게가 어둡게로 나온다. `cdp.mjs`가 쪽을 열 때마다 지운다(`KEEP_THEME=1`이면 남긴다).
- **서버**: `python -m http.server`는 동시 요청이 몰리면 연결을 끊는다. `serve.py`를 쓴다.
- **임시 파일**: 동시에 도는 도구끼리 같은 임시 파일을 쓰면 결과가 섞인다. 출력 이름을 다르게 준다.
- **보이지 않는 탭**: 데스크톱 앱의 숨은 브라우저 창이나 뒤쪽 탭에서는 애니메이션(rAF)이 거의 멈춘다. 멈춘 그림은 버그가 아닐 수 있다. 장면의 뒤 시점은 내놓은 `tick`(`XX.hero.tick(dt)`)을 직접 불러 확인한다.
- **zsh**: 따옴표 없는 변수를 낱말로 나누지 않는다. 목록을 도는 셸 코드는 `bash`로 돌린다.
- **bash 3.2와 한글**: macOS 기본 bash는 `"$p번"`처럼 변수 바로 뒤에 붙은 한글 바이트까지 변수 이름으로 읽는다(`set -u`면 멈춘다). 셸 코드에서 변수 뒤에 한글이 오면 `${p}번`으로 쓴다.
- **긴 명령**: 여러 줄 heredoc과 긴 `&&` 사슬이 섞인 명령은 Claude Code의 안전 검사가 거절할 수 있다. 파일 수정은 Edit/Write 도구로, 명령은 짧게 나눈다.
- **빌드 시점**: `deployed.py`는 로컬 `_site/`와 비교하므로, 푸시한 커밋에서 다시 빌드한 뒤 돌린다.
- **휴대폰 흉내와 넘침**: 휴대폰 흉내(mobile)에서는 쪽이 넘치면 브라우저가 화면을 넓혀(축소해) 맞춘다. 그래서 `innerWidth`가 내용 폭만큼 늘고, `scrollWidth > innerWidth`로는 넘침이 보이지 않는다. 레이아웃 폭 `document.documentElement.clientWidth`와 비교한다(점검 스크립트는 그렇게 고쳐 두었다).
- **처음 온 방문자**: 캐시와 저장소가 있는 탭에서는 글꼴이 먼저 와서 첫 방문에만 생기는 문제(바로가기 위치 등)가 숨는다. `page(b, { fresh: true })`는 새 브라우저 문맥으로 연다.
- **태블릿 폭**: 한 줄로 고정한 식(`white-space: nowrap`)은 휴대폰 규칙(560 이하)에서는 줄을 바꾸고 1024에서는 들어가도, 그 사이(600~790)에서만 옆으로 잘릴 수 있다. AideBook 4장 식이 600에서 185px 잘렸다. `wide.mjs`가 768을 함께 본다
- **키 큰 요소 찍기**: 넓은 화면 흉내에서 화면(900)보다 키 큰 요소를 `captureBeyondViewport`로 찍으면 아랫부분이 위쪽 내용으로 되풀이되어 찍힌다(휴대폰 흉내에서는 괜찮다). `shot.mjs`와 `labshots.mjs`는 찍는 동안 화면 키를 요소에 맞춘다. 다른 방법으로 찍을 때도 같은 처리를 한다
- **브라우저 범위**: 자동 점검은 크롬뿐이다. Safari와 Firefox, 실제 휴대폰은 확인하지 못했다고 보고에 적는다.

## 7. 스크린샷을 볼 때

자동 점검은 잘림, 겹침, 오류를 찾지만 "어색함"은 모른다. 모든 실험을 1440 밝게, 375 어둡게로 찍어 장마다 대조표로 모으고 Read로 하나씩 본다. 앞선 점검에서 상자 안에서 잘린 줄, 선에 가린 글자, 낱말 중간에서 꺾인 이름은 모두 이렇게 찾았다.

```
node $S/labshots.mjs http://127.0.0.1:8773/<slug>/ <scratchpad>/labs            # 모든 장, 두 화면, 대조표
node $S/shot.mjs http://127.0.0.1:8773/<slug>/chapters/<장>.html 375 dark <scratchpad>/shots/<장>-fig "figure.diagram"
node $S/shot.mjs http://127.0.0.1:8773/<slug>/ 1440 light <scratchpad>/shots/hero ".home-hero canvas" wait:7000 ".home-hero canvas" wait:7000 ".home-hero canvas" wait:7000 ".home-hero canvas"
```

볼 것:
- 그림과 실험의 글자가 읽히는가(어둡게에서 대비, 375px에서 크기)
- 색 언어가 지켜지는가(같은 역할은 같은 색)
- 비어 보이는 곳, 한쪽으로 쏠린 배치, 기본값에서 아무 일도 일어나지 않는 실험
- 넓은 그림에 밀어 보기 표시(아래 막대와 가장자리 흐림)가 있는가
- 첫 화면 3D가 1440과 375 모두에서 잘리지 않고 장면의 주인공이 보이는가. 카메라가 흔들리는 장면은 한 주기에 걸쳐 네 시점을 찍어, 글자가 물체 뒤나 기록 상자·범례(HTML) 밑에 가리지 않는지 본다(AideBook은 "12시"가 휴대폰 판 뒤에, "메일"이 "오늘" 상자 밑에 가렸다)
- 코드와 기록 상자가 처음 화면에서 끝까지 보이는가. 실험을 움직였을 때 바뀌는 줄이 보이는 곳에 있는가
- 서가(`_site/index.html`)에서 새 표지가 다른 표지들 사이에서 어울리는가
