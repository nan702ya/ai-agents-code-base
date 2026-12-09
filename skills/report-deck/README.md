# report-deck

컨설팅 보고서 스타일의 16:9 HTML 보고 덱을 만드는 Claude Code 스킬.

- 장 제목이 결론 문장 → 헤드라인만 이어 읽어도 보고가 되는 구조
- 원자료 목차와 덱 쪽을 짝지은 **대응표**를 먼저 만들고, 구성이 달라지면 두 안을 비교해 고르게 한다
- 레이아웃 36종 (표지 · 목차 · 섹션 배열 각 A~D 포함)
- 차트: CSS 차트 5종(가로 막대 · 누적 막대 · 세로 막대 + 변화율 · 비중 분해 · 콤보) + Chart.js 4.4.4(추이선 · 산점도 · 계열 막대 등, 발표 화면에서 `E` 로 숫자 편집)
- 테마 7종: 밝은 표지 4 (**기본 Graphite** · Paper Violet · Sky Blue · Mint) + 어두운 표지 3 (Ink & Violet · Deep Blue · Navy & Cream)
- 결과물은 HTML 한 파일: 키보드로 넘기고, 단계 공개(빌드업)하고, PDF 로 인쇄
- 만든 뒤 두 번 검사한다 — 모양(넘침 · 잘림 · 빈 카드 · 헤드라인 숫자 · 차트 비율, `verify.py`)과 내용(원자료 대조 검수, `references/review.md`)

## 쓰는 법

Claude Code 에서 이렇게 말하면 된다.

> 이 자료로 경과 보고 덱 만들어줘 (12쪽 안팎, 본부장 보고)
> 지난 분기 결과를 장표로 정리해줘. 마지막에 논의 요청 장 넣고
> 밝은 톤(sky-blue)으로 만들어줘
> 이 목차로 보고서 구성 잡아줘 — 자료는 아직 다 없어 (목차에서 시작하기 → `references/outline-mode.md`)

목차만 줬을 때: 먼저 **쪽 계획표**(목차 항목 → 쪽 · 헤드라인 초안 · 레이아웃 · 빈칸)와 **질문 묶음**(보고 자리 · 이전 보고 · 숫자 기준 · 빈칸 담당)을 받는다. 답하면 빈칸이 점선 상자로 표시된 **뼈대 덱**과 **빈칸 목록(자료 요청서)** 이 나온다. 자료가 차면 아래 순서로 이어진다.

Claude 가 묻는 순서:
1. 원자료 목차 대응표 — 원자료 절이 덱 몇 쪽에서 어떤 메시지가 되는지, 바꾼 점, 확인이 필요한 용어 · 숫자
2. 같은 차례에 모양 고르기 — 빠진 표지 정보(회의 이름 · 날짜 · 팀), 헤드라인 문체(~습니다 / 개조식 ~했음), 테마, 표지 · 목차 · 섹션 배열(A~D 미리보기 이미지)
3. 쪽마다 「메시지 → 근거의 모양 → 레이아웃」 스토리라인 표
4. 다 만든 뒤 검수 결과 — 수정한 것 · 확인이 필요한 것(질문) · 이상 없는 쪽

덱 보기 (예시 덱 `assets/example-deck.html` 을 브라우저로 열어 확인):

| 키 · 동작 | 하는 일 |
|---|---|
| `→` · `Space` · `Enter` / `←` | 다음 / 이전 (단계 공개 장은 한 단계씩) |
| `F` · `P` | 전체화면 · 인쇄(PDF, 모든 단계를 펼쳐 인쇄) |
| `⌘ +` · `⌘ −` · `⌘ 0` 또는 핀치 | 확대(최대 400%, 끌어서 이동) · 원래대로 |
| 숫자 + `Enter` | 그 쪽으로 바로 이동 |
| 마우스 움직임 · `N` | 아래 이동 막대(⌂ 처음 · ☰ 목차 · ‹ 이전 · › 다음) 잠깐 표시 · 항상 표시 |
| 목차 장의 파트 줄 클릭 | 그 파트 첫 장(바로 앞이 섹션 장이면 섹션 장)으로 |
| `E` (차트 장) | 차트 숫자 표를 바로 고치고 「HTML 저장」으로 내려받기 |

한글 입력 상태에서도 단축키가 듣는다. 이동 막대 버튼 고르기: `python3 scripts/new_deck.py <덱> --refresh --nav home,prev,next` (`all` 넷 다 · `none` 막대 없음).

## 설치 (zip)

필요한 것: **Claude Code**, Python 3, Google Chrome (검사 · PDF · 미리보기용). 추가 패키지 없음.
claude.ai 웹 · 데스크톱 앱 채팅의 「스킬 업로드」로는 쓸 수 없다 — 내 컴퓨터에서 스크립트와 Chrome 을 실행하기 때문.

받는 곳은 두 가지 — 편한 쪽을 쓴다. 둘 다 같은 판이다.
- **zip**: 받은 `report-deck_v<판>.zip` (aiadoption-skills 저장소 `releases/` 에도 있다)
- **저장소**: [aiadoption-skills](https://gitlab.tde.sktelecom.com/DIAAS/aiadoption/aiadoption-skills) 의 `.claude/skills/report-deck/` — 저장소를 받아 두고 `git pull` 로 갱신하려면 아래 「저장소에서 쓰기」

**처음 설치 (zip)** — 받은 `report-deck_v<판>.zip` 을 개인 스킬 폴더에 푼다. `~/.claude/skills/report-deck/SKILL.md` 가 생기면 맞다.

```bash
mkdir -p ~/.claude/skills && unzip report-deck_v0.9.3.zip -d ~/.claude/skills/
```

Windows 는 `%USERPROFILE%\.claude\skills\` 아래에 풀어 `report-deck` 폴더가 생기게 한다.
개인 스킬 폴더라서 어느 저장소에서 Claude Code 를 열든 쓸 수 있다. 열려 있던 Claude Code 는 다시 시작한다.

**설치 확인** — 예시 덱 검사가 「오류 0」이면 된다.

```bash
python3 ~/.claude/skills/report-deck/scripts/verify.py ~/.claude/skills/report-deck/assets/example-deck.html
```

**새 판으로 바꾸기** — 옛 폴더를 지우고 새 zip 을 푼다(덮어 풀면 없어진 파일이 남는다). 지금 판은 `VERSION`, 바뀐 점은 `CHANGELOG.md`.

```bash
rm -rf ~/.claude/skills/report-deck && unzip report-deck_v<새 판>.zip -d ~/.claude/skills/
```

**저장소에서 쓰기** — 저장소를 한 번 받고, 스킬 폴더를 개인 스킬 폴더에 링크로 건다. 새 판은 `git pull` 한 번.

```bash
git clone https://gitlab.tde.sktelecom.com/DIAAS/aiadoption/aiadoption-skills.git ~/aiadoption-skills
ln -s ~/aiadoption-skills/.claude/skills/report-deck ~/.claude/skills/report-deck
```

aiadoption-skills 폴더에서 Claude Code 를 열 때는 링크 없이도 바로 인식된다. zip 으로 설치했던 사람은 옛 폴더(`~/.claude/skills/report-deck`)를 지운 뒤 링크를 건다.

**스킬 파일은 직접 고치지 않는다.** 새 판을 풀면 덮어써져 사라진다. 고칠 점 · 불편한 점은 report-deck 담당자에게 알려 주면 다음 판에 반영한다. 이미 만든 덱은 새 판에서 `new_deck.py <덱> --refresh` 로 스타일 · 엔진만 갱신할 수 있다.

## 구조

```
report-deck/
  SKILL.md                    Claude 가 읽는 작업 순서(0~7단계)와 가드레일
  references/
    writing-rules.md          헤드라인·문장·라벨 규칙
    layouts.md                레이아웃 36종 카탈로그 (언제 쓰나 · 담을 양 · 클래스)
    theme.md                  색의 의미(상태색 고정), 테마 7종과 바꾸는 법
    review.md                 원자료 대조 검수 기준 · 실제로 나온 함정 · 판정과 보고
    drawing.md                장을 그리는 규칙 (원자료 그림 · 숫자의 흐름 · 배치)
    charts.md                 차트 고르기 · 그리기 · 확인
    outline-mode.md           목차에서 시작하기 — 쪽 계획표 · 질문 목록 · 빈칸 든 뼈대 덱
  assets/
    example-deck.html         레이아웃 원본 겸 예시 42쪽 (내용은 가상)
    components.css            레이아웃 스타일
    themes/*.css              테마 7종 (변수 값만 다름)
    deck.js                   넘김·단계 공개·인쇄·자가검사·차트 편집 엔진
    skeleton.html             새 덱 뼈대
    previews/*.png            표지 · 목차 · 섹션 배열 A~D 기본 미리보기
    vendor/chart.umd.min.js   Chart.js 4.4.4 (MIT) — 차트(L33) 장이 있는 덱에만 들어간다
  scripts/
    new_deck.py               새 덱 생성 / --refresh 로 스타일·엔진 갱신
    verify.py                 모양 검사, 쪽별 PNG, 4장 묶음 이미지, PDF (종료 코드 0 · 1 오류 · 2 도구 실패, CHROME_PATH)
    previews.py               그 덱의 제목·파트·테마로 배열 미리보기 다시 그리기
    deck_text.py              강조 표시가 들어간 쪽별 텍스트 (검수용)
```

## 고칠 때

- 레이아웃 스타일을 바꾸면 `python3 scripts/new_deck.py assets/example-deck.html --refresh` 후
  `python3 scripts/verify.py assets/example-deck.html --shots /tmp/shots --all-steps --sheet` 로 오류 0 과 화면을 확인한다.
  표지 · 목차 · 섹션 모양을 바꿨으면 `python3 scripts/previews.py` 로 기본 미리보기도 다시 그린다.
- 덱에 박힌 스타일이 스킬보다 오래되면 verify 가 경고한다 → `new_deck.py 덱.html --refresh` (슬라이드와 덱 전용 스타일은 그대로).
- 새 레이아웃은 `components.css` 에 `/* Lxx 이름 */` 블록으로 추가하고, 예시 덱에 `LAYOUT Lxx` 슬라이드와 `layouts.md` 행을 같이 넣는다.
- 덱을 만들다 사용자에게 지적받은 것은 **해당 reference 에** 넣고(그리기 → `drawing.md`, 차트 → `charts.md`, 문장 → `writing-rules.md`, 색 → `theme.md`, 검수 함정 → `review.md` 함정 표), SKILL.md 에는 꼭 필요할 때만 한 줄로 남긴다. SKILL.md 는 순서와 포인터만 둔다.
