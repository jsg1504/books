# 책의 구조: 파일, 서가, 공통 스크립트, 첫 화면

새 책을 만들거나 고칠 때 "어디에 무엇을 써야 하나"를 찾는 문서다. 장 본문을 쓰는 법은 `writing.md`, 점검은 `qa.md`에 있다.

## 목차
1. 저장소와 서가
2. 책 폴더
3. book.json
4. README
5. js/common.js
6. css/style.css와 색
7. 그림(SVG)의 약속
8. 첫 화면(index.html)
9. 3D 히어로(js/hero.js)
10. 표지와 파비콘
11. 책만의 자료 파일

---

## 1. 저장소와 서가

```
books/                     ← 저장소 루트(git)
├─ books/<slug>/           ← 책 한 권 = 폴더 하나, 공개 주소 https://jsg1504.github.io/books/<slug>/
├─ templates/shelf.html    ← 서가 첫 화면 틀
├─ shared/shelf.css        ← 서가 스타일
├─ tools/shelf.py          ← 서가 빌드
├─ .github/workflows/pages.yml   ← main에 푸시하면 빌드해서 Pages에 배포("Publish bookshelf")
└─ README.md
```

- `python3 tools/shelf.py build`: `published: true`인 책만 `_site/`로 복사하고 서가 카드를 만든다. CSS·JS 링크에 내용 해시를 붙인다(`style.css?v=…`). `_site/`는 git이 무시한다.
- `python3 tools/shelf.py build --drafts`: 초안까지 넣어 `_preview/`에 만든다. 작업 중인 책(`published: false`)은 여기서 본다.
- 서가 카드는 `./<slug>/`로, 바로가기는 `./<slug>/<href>`로 건다. 카드에는 표지, 제목, `details`, `links`가 보인다.
- slug `shared`는 서가가 쓰는 경로라 쓸 수 없다. slug는 영문 소문자, 숫자, 하이픈만 쓴다.
- `tools/shelf.py new`는 reader 형식(원고 HTML만 있는 단순한 책)을 만든다. 이 서가의 교과서들은 그것을 쓰지 않고 custom 형식이다.

## 2. 책 폴더

```
books/<slug>/
├─ book.json          서가 카드 정보
├─ index.html         첫 화면
├─ chapters/<장>.html 장마다 한 파일(파일 이름 = 장 slug)
├─ css/style.css      책 전체 스타일(색, 뼈대, 실험 부품)
├─ js/common.js       이름공간 XX, 장 목록, 용어집, 뼈대, 도우미
├─ js/hero.js         첫 화면 3D
├─ js/<자료>.js       (선택) 여러 장이 함께 쓰는 자료, 예: AideBook의 products.js
├─ cover.svg          서가 표지(400×470)
└─ favicon.svg        탭 아이콘
```

장 파일은 `<body data-root="../" data-chapter="<장 slug>">`, 첫 화면은 `<body data-root="">`이다. `common.js`가 이 값으로 상단 바, 서랍 목차, 이전/다음, 꼬리말을 만든다.

## 3. book.json

AideBook의 것을 본보기로 쓴다.

```json
{
  "title": "개인 AI 비서 교과서",
  "topic": "인공지능",
  "description": "뮤즈, 피클, 듀엣 같은 개인 AI 비서는 어떻게 … 애니메이션 도해와 실험으로 배웁니다.",
  "published": true,
  "format": "custom",
  "cover": "cover.svg",
  "details": ["12개 장", "48개 실험", "3D 비서의 하루"],
  "links": [
    {"label": "비서의 24시간", "href": "chapters/anatomy.html#sim-day", "kind": "첫 실험"},
    {"label": "메일 속 수상한 문장 찾기", "href": "chapters/security.html#sim-inject", "kind": "게임"},
    {"label": "비서와 한 주 살아 보기", "href": "chapters/design.html#sim-play", "kind": "종합"}
  ]
}
```

- `description`은 서가 카드 문장이라 "-ㅂ니다" 체로 쓴다(본문은 "-다" 체). 독자가 궁금해할 질문으로 시작한다.
- `details`의 "N개 장", "N개 실험"은 실제 수와 같아야 한다(`check_book.py`가 비교한다).
- `links`는 세 개: 첫 실험, 가장 재미있는 게임, 마지막 장의 종합 실험. `href`의 `#sim-…`은 실제로 있는 실험 id여야 한다.
- 작업 중에는 `published: false`. 마지막 빌드와 커밋 직전에 `true`로 바꾼다.

## 4. README

두 곳에 한 줄씩 더한다.

1. 맨 위 링크 줄의 끝: ` · [<제목>](https://jsg1504.github.io/books/<slug>/)`
2. "서가와 책" 표에서 `templates/`, `shared/` 줄 바로 위에 새 줄. 앞 책들의 줄과 같은 꼴로 쓴다.

```
| `books/<slug>/` | 12개 장과 48개 실험으로 구성된 <주제> 교과서(<Brand>). <앞 책 Brand>의 틀을 이어받아 공통 도우미는 `js/common.js`의 `XX.*`(새로 만든 도우미가 있으면 괄호에), 장 목록은 `XX.CHAPTERS`, 용어집은 `XX.GLOSSARY`. <다루는 내용 한두 문장>. <책 전용 스타일이 있으면> `css/style.css` 끝의 <Brand> 전용 요소 |
```

`check_book.py`가 줄의 "N개 장과 N개 실험"을 실제 수와 비교한다.

## 5. js/common.js

머리(`<head>`)에서 읽히므로 본문 스크립트가 바로 쓸 수 있다. `new_book.py`가 이름공간, 테마 키, 책 이름, 장 목록, 용어집, 부제, 꼬리말을 바꿔 둔다.

| 부분 | 할 일 |
|---|---|
| `window.XX = {}` | 이름공간. 대문자 두 글자, 다른 책과 다르게 |
| `XX.CHAPTERS` | `{ slug, num: "01", title, desc, tags: ["sim","anim","viz","game"] }`. 상단 바, 서랍 목차, 이전/다음, 첫 화면 장 카드, 검색이 모두 이것을 쓴다 |
| `XX.GLOSSARY` | `[용어, 영어, 설명, 장 slug]`. 상단 검색과 마지막 장의 용어집이 쓴다. 본문에서 `span.term`으로 처음 소개한 용어를 모은다 |
| `XX.BRAND`, `THEME_KEY` | `○○Book`, `○○book-theme`(소문자) |
| `XX.ROLE` | 색 언어의 역할 이름 → CSS 변수. 장 스크립트가 `XX.rc("역할")`로 쓴다 |
| 상단 바 부제(`ca-crumb`), 꼬리말 | 주제 이름과 "인용한 수치 외에는 단순화한 모형" 안내, 자료 기준 시점 |

이미 있는 도우미(이름만 바꿔 그대로 쓴다):

- 값과 형식: `clamp`, `lerp`, `rng(seed)`(재현되는 난수), `fmt`, `pct`, `si`, `ms`, `usd`, `won`, `hm`, `mean`, `quant`, `normal`, `poisson`, `expo`, `ncdf`, `sigmoid`
- DOM: `$`, `$$`, `el`, `val`, `set(id, 글, "good"|"bad"|"warn")`, `esc`, `wire(ids, fn, fmts)`(슬라이더와 `<output id="…-out">`), `seg(id, cb)`(버튼 묶음, 현재 값을 돌려주는 함수를 준다), `json`/`hl`(JSON 색칠)
- 캔버스: `canvas(id, {height, draw})`(고해상도, 크기 변화와 테마 변화에 다시 그림), `tip(st, probe)`(값 풍선), `loop(el, fn)`(보일 때만 도는 애니메이션), `player(btn, el, step)`(재생/멈춤), `reduced()`(동작 줄이기 설정), `axes`, `line`, `text(…{halo})`, `textW`, `wrap`, `rrect`, `node`, `arrow`, `hbar`, `radar`, `col("accent")`, `alpha(hex, a)`, `rc(role)`
- 실험 틀: `sortGame`(카드 분류 게임), `sequence`(참여자 세로줄 사이로 단계별 화살표, JSON 보기), `noti`(휴대폰 알림 조각)
- 뼈대: `buildShell`(상단 바, 검색, 서랍, 이전/다음, 꼬리말), `initQuiz`, `initPan`(좁은 화면에서 넓은 그림과 `.scroll-x`에 가장자리 흐림과 위치 막대), 테마 전환

새 도우미가 여러 장에서 쓰이면 `common.js`에 넣고 README 줄의 괄호에 적는다. 한 장에서만 쓰면 그 장의 `<script>`에 둔다.

## 6. css/style.css와 색

맨 위 `:root`(밝게), `@media (prefers-color-scheme: dark) :root:not([data-theme="light"])`, `:root[data-theme="dark"]` 세 블록에 같은 변수가 있다. 어둡게 두 블록은 똑같이 맞춘다.

- 책의 얼굴은 `--accent`(주인공)와 `--accent-2`(사람·상대)다. `inventory.py`로 다른 책의 색을 보고 겹치지 않는 짝을 고른다. 여러 책이 파랑 #1c64d4와 주황 #d9480f를 쓰고 있다.
- 배경(`--bg`, `--surface`, `--surface-2`, `--border`)과 글자(`--text-dim`, `--text-faint`)는 강조색 쪽으로 살짝 물들인다. 어둡게 배경은 아주 어두운 강조색 계열(AideBook: #100e20)로 하고, 그 값을 첫 화면 `<meta name="theme-color">`에 쓴다.
- 역할 색 여섯: `--ctx`, `--tool`, `--state`, `--env`(통과), `--guard`(위험), `--user`(대기·중립). 기존 값을 그대로 써도 되지만, 강조색과 헷갈리면 바꾼다.
- 색을 바꾼 뒤 확인: 밝게·어둡게 모두에서 본문 글자와 배경의 대비 4.5:1 이상, 강조색 글자 3:1 이상. 여러 역할 색이 한 그림에 함께 나오므로 서로 구별되는지도 본다. dataviz skill이 있으면 그 `validate_palette.js`로 확인한다.
- 색 언어(8역할)는 세 곳이 같아야 한다: CSS 첫머리 주석, `common.js`의 `XX.ROLE`, 첫 화면의 `.colorlang`.
- 장에서만 쓰는 스타일은 그 장의 `<style>`에, 여러 장이 쓰는 부품은 `style.css` 끝의 "<Brand> 전용 요소" 절에 둔다.
- 마지막에 `prune_css.py`로 물려받았지만 쓰지 않는 규칙을 지우고, `css_diff.mjs`로 화면이 그대로인지 증명한다(`qa.md`).

## 7. 그림(SVG)의 약속

- 장의 그림은 `<figure class="diagram wide">` 안에 `<svg viewBox="0 0 860 H" role="img" aria-label="그림 전체를 글로">`. 첫 화면 0-1은 `figure.diagram.chain`, viewBox 폭 1120 안팎.
- 글자 클래스: `t`(본문), `t-b`(굵게), `t-dim`(흐리게), `t-mono`(고정폭). 글꼴 크기를 직접 정하지 않는다.
- 칸 색 클래스: `soft-tool`, `soft-ctx`, `soft-state`, `soft-env`, `soft-guard`, `soft-user`, `f-acc-soft`, `f-acc2-soft`, `f-surface`, `f-elev`. 선: `s-line`, `s-dash`, `s-acc`. 직접 색을 쓸 때는 `var(--accent)`처럼 변수로 써서 어둡게 테마에서도 맞게 한다.
- 화살표 머리 `<marker id>`는 쪽 안에서 겹치지 않게 그림마다 다른 id를 쓴다(예: `a31`, `a32`).
- `<figcaption><b>그림 N-M.</b> …</figcaption>`. N은 장 번호, M은 1부터 차례.
- 넓은 그림은 375px 화면에서 옆으로 밀린다. `initPan`이 자동으로 밀어 보기 표시를 붙이므로 따로 할 일은 없다. 다만 그림 안 글자가 너무 작아지지 않게 `min-width: 640px`(기본)를 지킨다.

## 8. 첫 화면(index.html)

`assets/index.html` 틀의 순서를 따른다. 모든 책이 같은 순서라 독자가 서가를 옮겨 다녀도 길을 잃지 않는다.

1. `.home-hero`: eyebrow(영문 한 줄), 두 줄 제목(둘째 줄 `.grad`), 장면으로 시작하는 소개, 단추 둘(1장부터, 종합 실험), 배지(장 수, 실험 수, 3D 장면 이름, 기준 시점), 오른쪽 `.hero-viz#hero`(캔버스, 힌트, `.term-log`)
2. 흐름 그림 0-1(`figure.diagram.chain`): 주제의 한 바퀴. 칸을 `<a href="chapters/…">`로 감싸 장으로 보낸다
3. 색 언어 8역할(`.colorlang`)
4. 숫자 8개(`.numbers`): 출처가 있는 수치나 본문 모형으로 계산한 값, 끝에 (N장)
5. (선택) 주제 지도: 비교할 대상이 있으면 표나 지도로. AideBook은 제품 지도(`table.pmap` + `js/products.js`), 휴대폰에서는 첫 열을 붙여 둔다
6. 장 카드(`.ch-grid#chgrid`): `XX.CHAPTERS`로 그린다. `ICON`에 장마다 74×54 작은 그림
7. 학습 경로(`.paths`): "한 시간만 있다면"(실험 네 개), 독자 유형별 2~4개, "함께 읽으면 좋은 책"(서가의 이웃 책)
8. 사용법(`.flow`): 읽는다, 짐작한다, 끝까지 돌린다, 의심한다

## 9. 3D 히어로(js/hero.js)

`new_book.py`가 앞 책의 `hero.js`를 가져와 TODO를 달아 둔다. 틀은 그대로 쓰고 장면만 새로 짓는다.

- 틀: `project(p, w, h)`(회전과 원근), 끌어서 돌리기(pointer 이벤트, `yb`, `pitch`), 깊이 정렬(`put`으로 모아 `Q`를 먼 것부터 그림), 상자 `solid`, 빛나는 점 `orb`, 바닥 고리 `loopPath`, 경로를 따라 나는 입자 `fly`, 시간표 `DAY`와 `tick(dt)`, 아래 기록 줄 `log`
- 장면: 주제의 "한 바퀴"가 저절로 돌아가게 한다. 색은 색 언어를 따른다. 글자는 `XX.text(…{halo:true})`로 쓰고 375px 폭에서 줄인다(`small`)
- 글자와 가림: 바닥 글자(시각, 눈금 이름 등)를 물체보다 먼저 그리면 카메라가 돌 때 물체 뒤로 숨는다. 글자도 깊이 정렬(`put`)에 넣거나 물체 다음에 그리고, 위에 얹힌 HTML 상자(기록 줄, 범례) 자리를 피한다. AideBook은 이 둘을 놓쳐 흔들림 한 주기 동안 "12시", "18시", "메일", "6시"가 차례로 가렸다. 여러 시점을 찍어 확인한다(qa.md 7절)
- `XX.hero = { tick, redraw, … }`로 내놓는다. 숨은 창에서는 애니메이션이 멈추므로 점검 때 `tick`을 직접 불러 장면을 넘긴다
- `XX.reduced()`이면 돌리지 않고 의미 있는 한 장면을 그린다
- `aria-label`에 장면을 글로 설명한다

## 10. 표지와 파비콘

- `cover.svg`: 400×470. 책의 3D 장면이나 흐름 그림을 단순하게 옮긴 그림, 책 이름(○○Book)과 한국어 제목, 이 책의 색. 서가에서 다른 표지들과 나란히 보이므로 `_site/index.html`을 찍어 함께 본다
- `favicon.svg`: 64×64 안팎의 단순한 기호 하나, 강조색. 작은 크기에서도 알아보게
- `new_book.py`는 새 책 이름을 쓴 자리표시 표지와 첫 글자 아이콘(`assets/cover.svg`, `favicon.svg`)을 TODO 주석과 함께 만든다. 앞 책 표지를 그대로 두면 초안 서가에 앞 책 이름이 뜨기 때문이다. 3D 장면을 정한 뒤 주석을 지우면서 새 그림으로 바꾼다

## 11. 책만의 자료 파일

여러 장과 첫 화면이 같은 자료를 쓰면 `js/<이름>.js`로 뺀다(AideBook `products.js`의 `PA.PRODUCTS`, WikiBook `wiki.js`의 `WK.wiki`). 쓰는 쪽의 `<head>`에서 `common.js` 다음에 읽는다. 자료에 날짜가 있는 사실이 있으면 파일 머리에 기준 날짜를 적는다.
