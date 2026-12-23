---
name: verify
description: 구현 후 앱을 직접 실행해 수용 기준 시나리오를 수행하고, 스크린샷을 보고 판단해 기준을 만족할 때까지 고친다. execute와 review 사이 단계.
---

## 입력

| 파라미터 | 필수 | 설명 |
|----------|------|------|
| `issue_id` | ✅ | 참조할 이슈번호 (예: SKT-42) |

## 목적

코드가 아니라 **실행 중인 앱**으로 완료를 판정한다. "이미지가 작다", "업로드가 언제 끝나는지 모르겠다" 같은 문제는 화면을 봐야 보인다.

## 원칙

1. **직접 써본다** - 수용 기준의 각 항목을 실제 조작으로 수행한다. 코드를 읽고 "될 것이다"로 통과시키지 않는다
2. **스크린샷을 실제로 열어 본다** - 찍기만 하지 않고 이미지 파일을 열어 보고 판단한다. 많으면 1차 판정을 sub agent에게 나눠 맡길 수 있지만(5.1), 최종 판정은 나(메인 에이전트)가 한다
3. **증거 없는 통과 금지** - 통과한 항목마다 스크린샷·영상·테스트 결과 중 하나를 남긴다
4. **고치고 다시 본다** - 미통과 항목은 수정 → 재빌드 → 같은 시나리오 재수행. 같은 항목이 3회 수정해도 통과하지 못하면 멈추고 사용자에게 보고한다
5. **수정은 메인만, 순차로** - sub agent는 판정 결과만 보고하고 코드를 고치지 않는다. 수정·재빌드·커밋은 메인 에이전트가 한 항목씩 처리한다
6. **기준을 낮추지 않는다** - 통과가 어렵다고 수용 기준을 고쳐 쓰지 않는다. 기준 자체가 틀렸다고 판단되면 사용자에게 확인한다

## 준비

1. Linear 이슈의 Plan 코멘트에서 **수용 기준**과 사용 맥락을 가져온다. 없으면 멈추고 create-plan으로 돌아가도록 안내한다
2. `ux-checklist` 스킬을 읽고, 수용 기준에 적힌 항목 ID와 이 화면에 해당하는 `[기본]` 항목을 검사 목록에 합친다. 프로젝트에 `docs/ux-checklist.md`가 있으면 함께 읽는다
3. 증거 폴더 `verify/[issue_id]/`를 만든다. 증거 파일은 커밋하지 않는다 — `.git/info/exclude`에 `verify/`를 추가한다 (공유되는 `.gitignore`는 건드리지 않음)

## 1. 실행 방법 찾기 — 프로젝트의 기존 방법 우선

새 방법을 만들기 전에 프로젝트에 이미 있는 것을 찾는다: README의 실행 안내, `Makefile`, `scripts/`, fastlane lane, UI 테스트 타깃, mock 서버·스텁 설정, launch argument로 켜는 테스트 모드.

플랫폼을 판별해 해당 절을 따른다.

| 프로젝트 신호 | 절 |
|---|---|
| `*.xcodeproj` / `*.xcworkspace`, Swift | **2. iOS 네이티브** (기본) |
| `package.json` + 웹 프레임워크, 브라우저로 여는 앱 | **3. 웹** |
| Android, React Native, Flutter 등 | **4. 기타** |

## 2. iOS 네이티브 (iOS 시뮬레이터)

### 2.1 기기 준비

```bash
xcrun simctl list devices available            # 설치된 시뮬레이터 확인 (이름은 Xcode 버전마다 다름)
xcrun simctl boot <UDID> && open -a Simulator
```

- 기본 기기: **프로젝트가 지원하는 가장 작은 iPhone**. 사용 맥락이 다른 기기를 지정하면 그것을 따른다
- 큰 글씨 사용자를 고려해야 하면: `xcrun simctl ui <UDID> content_size increment` (여러 번 실행해 단계 조정)

### 2.2 빌드·설치·실행

```bash
xcodebuild -scheme <Scheme> -destination 'platform=iOS Simulator,id=<UDID>' \
  -derivedDataPath build/verify build
xcrun simctl install <UDID> build/verify/Build/Products/Debug-iphonesimulator/<App>.app
xcrun simctl privacy <UDID> grant photos <bundle-id>     # 필요한 권한만
SIMCTL_CHILD_<ENV_NAME>=<값> xcrun simctl launch --terminate-running-process <UDID> <bundle-id>
```

- `SIMCTL_CHILD_` 접두어를 붙인 환경변수는 앱 프로세스에 전달된다. API 주소 전환, 테스트 모드 플래그에 쓴다
- 테스트용 사진·영상: `xcrun simctl addmedia <UDID> <파일>`. 큰 입력 기준이 있으면 그 크기의 파일을 준비해 넣는다
- **카메라는 시뮬레이터에서 쓸 수 없다.** 카메라 경로는 실기기 확인이 필요하다고 보고서에 명시한다

### 2.3 조작 — 아래 순서로 첫 번째 가능한 방법을 쓴다

1. **프로젝트에 UI 테스트 타깃이 있으면 XCUITest로 시나리오를 작성한다.** 수용 기준 1개 = 테스트 1개. 이 테스트는 그대로 회귀 테스트로 남긴다
   ```swift
   let shot = XCTAttachment(screenshot: app.screenshot())
   shot.name = "AC2-uploading"; shot.lifetime = .keepAlways; add(shot)
   ```
   ```bash
   xcodebuild test -scheme <Scheme> -destination 'platform=iOS Simulator,id=<UDID>' \
     -only-testing:<UITestTarget>/<TestClass> -resultBundlePath verify/<issue_id>/run.xcresult
   xcrun xcresulttool export attachments --path verify/<issue_id>/run.xcresult --output-path verify/<issue_id>/shots
   ```
2. **나(호스트 에이전트)에게 모바일·시뮬레이터 조작 도구(탭·입력·스와이프)가 있으면** 그것으로 시나리오를 수행한다
3. **둘 다 없으면 멈추고 사용자에게 선택을 요청한다**: Xcode에서 UI 테스트 타깃 추가(1회, 이후 1번으로 진행) / 모바일 UI 자동화 CLI 설치. 조작 없이 첫 화면 스크린샷만으로 통과 판정하지 않는다

사진 선택기(PHPicker)처럼 시스템 UI 조작이 불안정하면 DEBUG 빌드 전용 테스트 훅(launch argument로 미리 넣은 이미지를 선택한 것처럼 처리)을 쓴다. 테스트 훅은 `#if DEBUG` 안에만 둔다.

### 2.4 화면 기록

```bash
xcrun simctl io <UDID> screenshot verify/<issue_id>/<기준ID>-<상태>.png
xcrun simctl io <UDID> recordVideo verify/<issue_id>/<기준ID>.mov &   # 진행 표시처럼 시간에 따라 바뀌는 상태
kill -INT $!                                                          # 시나리오 끝난 뒤 종료 (INT로 끝내야 파일이 정상 저장됨)
```

영상은 내가 직접 볼 수 없으면 진행 중 여러 시점의 스크린샷으로 판단하고, 영상은 사람용 증거로만 남긴다.

파일 이름은 `AC<번호>-<상태>` (예: `AC2-uploading.png`, `AC3-failed.png`)로 해서 어떤 기준의 증거인지 드러나게 한다.

### 2.5 느린 네트워크·실패 재현

시뮬레이터는 Mac의 네트워크를 그대로 쓴다. 아래 순서로 찾는다.

1. 프로젝트에 이미 있는 mock 서버·스텁·테스트 모드
2. 지연·실패 응답을 내는 로컬 스텁 서버를 띄우고 `SIMCTL_CHILD_`(또는 XCUITest의 `app.launchEnvironment`)로 앱의 API 주소를 바꾼다. 스텁은 응답 지연(수 초), 5xx, 타임아웃, 연결 끊김을 낼 수 있어야 한다
3. 위 방법이 불가능하면 사용자에게 macOS Network Link Conditioner를 켜 달라고 요청한다 (Mac 전체에 적용되므로 끝나면 끄도록 안내)

## 3. 웹 (분기)

- 프로젝트의 개발 서버 실행 방법(`package.json` scripts 등)으로 앱을 띄운다
- 브라우저 자동화 도구로 사용 맥락의 화면 크기(모바일이면 가장 작은 지원 폭)에 맞춰 시나리오를 수행하고 스크린샷을 찍는다
- 느린 네트워크·실패는 브라우저 자동화 도구의 네트워크 스로틀링·요청 가로채기로 재현한다
- 프로젝트에 E2E 테스트 도구가 있으면 시나리오를 그 테스트로 작성해 회귀 테스트로 남긴다

## 4. 기타 플랫폼 (분기)

프로젝트에 있는 실행·E2E 방법을 찾아 2절과 같은 흐름(기기 준비 → 실행 → 조작 → 기록 → 네트워크 재현)으로 수행한다. 찾지 못하면 멈추고 사용자에게 실행 방법을 묻는다.

## 5. 판단

모든 스크린샷을 열어 보고(5.1로 나눠 맡긴 경우 sub agent가 연 것 포함) 수용 기준과 체크리스트 항목마다 판정한다. 판정할 때 스스로 묻는다.

- 이 화면을 사용 맥락의 사용자가 처음 보면 다음에 무엇을 해야 하는지 알 수 있는가?
- 작업이 진행 중인지, 끝났는지, 실패했는지 화면만 보고 알 수 있는가?
- 글자·이미지·버튼이 그 기기에서 읽고 누르기에 충분히 큰가?
- 실패 후 사용자가 입력한 내용이 남아 있고, 다시 시도할 방법이 보이는가?

### 5.1 스크린샷 판정 분담 (스크린샷이 10장 이상일 때)

10장 미만이면 메인이 직접 본다. 10장 이상이면 수용 기준 묶음별로 sub agent를 띄워 1차 판정을 맡긴다.

- **모델은 `sonnet`으로 고정한다**: Agent 도구 호출마다 `model: "sonnet"`을 지정한다. `subagent_type`은 `general-purpose`를 쓴다 (`fork`는 model 지정이 무시되므로 쓰지 않는다)
- 최대 4개까지, 한 메시지에서 동시에 띄운다. 같은 기준의 스크린샷은 한 agent에게 몰아준다
- 프롬프트에 넣을 것: 사용 맥락, 담당 수용 기준과 체크리스트 항목의 원문, 스크린샷 절대 경로, 위의 판단 질문 4개, 아래 규칙
  - 스크린샷을 모두 열어 본다. 파일 수정, 빌드, 테스트 실행, 커밋은 하지 않는다
  - 항목마다 `통과 / 미통과 / 애매`, 근거가 된 파일, 화면에서 실제로 보인 것을 보고한다. 확신이 없으면 `애매`로 한다
  - 담당 기준 밖에서 발견한 문제도 따로 적는다

메인 에이전트는 보고를 모두 받은 뒤 최종 판정한다.

- `미통과`, `애매` 항목은 해당 스크린샷을 직접 열어 확인한다
- `통과` 항목도 기준마다 대표 스크린샷 1장은 직접 연다
- 확정된 미통과 항목을 목록으로 모아 6절로 넘긴다

## 6. 수정 루프

메인 에이전트가 한 항목씩 순차로 처리한다. 수정을 sub agent에게 맡기지 않는다.

```
미통과 항목 → 원인 수정 (execute 원칙 준수) → 재빌드 → 같은 시나리오 재수행 → 다시 판단
```

- 수정은 같은 작업 브랜치에 커밋한다
- 수용 기준 밖의 문제를 발견하면 고치지 말고 보고서의 "추가 발견"에 적는다 (단, `ux-checklist` `[기본]` 위반은 고친다)

## 7. 보고

사용자에게 다음 형식으로 보고한다.

```markdown
## Verify 결과 — [issue_id]

환경: [기기/브라우저, OS, 화면 크기, 네트워크 조건]

| 기준 | 결과 | 증거 | 비고 |
|---|---|---|---|
| AC1 [요약] | ✅ | `verify/SKT-42/AC1-done.png` | |
| AC2 [요약] | ✅ (수정 1회) | `AC2-uploading.png`, `AC2.mov` | 진행률 표시 추가 |
| UX-A3 | ❌ | `AC3-failed.png` | 3회 수정 실패 — [원인] |

- 실기기 확인 필요: [카메라 등 시뮬레이터로 확인 불가한 항목]
- 추가 발견: [범위 밖 문제]
- 회귀 테스트로 남긴 시나리오: [테스트 이름]
```

Linear 이슈에는 위 표와 핵심 스크린샷(미통과 항목, 수정 전후)만 파일 업로드 도구로 첨부한 짧은 코멘트(`### ✅ Verify 완료 - [timestamp]`)를 남긴다.

## 다음 단계

- 모든 기준 ✅ → `/review [issue_id]` (코드 리뷰 + 사용자 역할 리뷰)
- ❌ 남음 → 사용자에게 판단 요청 (계속 수정 / 기준 조정 / 다음 이슈로 분리)
