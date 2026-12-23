# ai-agents-code-base

Claude Code, Codex, Cursor로 제품을 빌드하기 위한 사용자 기본 설정 및 스킬 베이스입니다.

**스킬 원본은 `skills/` 한 곳에만 둡니다.** `install.sh` 가 세 에이전트의 전역 스킬 폴더에
심볼릭 링크를 걸기 때문에, 사본이 생기지 않고 저장소를 고치면 세 에이전트에 즉시 반영됩니다.

## 구조

```
skills/                          # 공통 스킬 원본 — 세 에이전트 모두에 링크
  close-issue/SKILL.md           # 이슈 완료 + 브랜치 병합/정리
  create-issue/SKILL.md          # Linear 이슈 생성
  create-plan/SKILL.md           # 실행 계획 수립
  document/SKILL.md              # 문서화
  execute/SKILL.md               # 계획 실행
  explore/SKILL.md               # 코드베이스 탐색
  handoff/SKILL.md               # 핸드오프 문서 작성
  learning-opportunity/SKILL.md  # 학습 기회 식별
  notion-to-confluence/          # Notion → Confluence 복사 (MCP 도구 사용)
  peer-review/SKILL.md           # 피어 리뷰
  review/SKILL.md                # 코드 리뷰 + 사용자 역할 리뷰
  ux-checklist/SKILL.md          # UX 품질 기준 (사람이 찾은 문제를 항목으로 누적)
  verify/SKILL.md                # 앱을 직접 실행해 수용 기준 검증

rules/                           # 모든 프로젝트에 적용할 공통 규칙 — Claude Code 전역에 링크
  parallel-issues.md             # 독립 이슈는 worktree + sub agent로 병렬 진행

.claude/
  CLAUDE.md                      # CTO 역할 정의 및 워크플로우 규칙 (프로젝트용)
  setting.json                   # 권한, 언어, 플러그인 설정
  claude-dashboard.local.json    # claude-dashboard 플러그인 설정
.codex/AGENTS.md                 # Codex 지시 파일
.cursor/AGENTS.md                # Cursor 지시 파일

install.sh                       # 설치 스크립트
```

### 스킬 작성 규칙

세 에이전트가 같은 파일을 공유하므로, 특정 에이전트에만 통하는 표현을 본문에 박지 않습니다.

- **자기 자신을 가리킬 때** — `Claude`, `Codex` 대신 `나(호스트 에이전트)` 처럼 중립적으로 씁니다.
- **도구 이름·설정 경로** — 에이전트마다 다를 수 있으므로 가능하면 "Notion 검색 도구"처럼
  기능으로 서술합니다. 구체적인 이름을 적어야 하면 어느 에이전트 기준인지 함께 밝힙니다.

한 스킬이 에이전트별로 도저히 통일되지 않으면 `overrides/<agent>/<이름>/` 에 대체 버전을 두면
됩니다. `install.sh` 가 해당 에이전트에만 그 버전을 링크합니다. (현재 사용 중인 오버라이드는 없습니다.)

## 설치

```bash
git clone https://github.com/nan702ya/ai-agents-code-base.git
cd ai-agents-code-base
./install.sh              # 설치
./install.sh --dry-run    # 수행할 작업만 확인
```

`install.sh` 동작:

| 대상 | 방식 |
|---|---|
| `skills/*` → `~/.claude/skills/`, `~/.codex/skills/`, `~/.cursor/skills/` | 심볼릭 링크 |
| `overrides/<agent>/*` → 해당 에이전트 전역 폴더 | 심볼릭 링크 (공통보다 우선) |
| `rules/*.md` → `~/.claude/rules/` | 심볼릭 링크 (Claude Code 전용) |
| `.claude/claude-dashboard.local.json`, `.claude/setting.json` | 복사 |
| `.codex/AGENTS.md` → `~/.codex/AGENTS.md` | 복사 |

동작 특성:

- **멱등** — 여러 번 실행해도 결과가 같습니다.
- **기존 사본 보존** — 링크가 아닌 실제 폴더가 있으면 `~/.<agent>/skills.backup/` 으로 옮긴 뒤 링크합니다.
- **에이전트 전용 스킬 보존** — 저장소에 없는 스킬(예: `~/.codex/skills/codex-primary-runtime`)은 건드리지 않습니다.
- **끊어진 링크 정리** — 저장소에서 삭제된 스킬의 링크는 다음 실행 때 제거됩니다.

> 저장소를 다른 경로로 옮기면 링크가 끊어집니다. 옮긴 뒤 `./install.sh` 를 다시 실행하세요.

## 프로젝트 지시 파일

프로젝트 지시 파일은 자동 설치하지 않습니다. 실제 사용할 프로젝트 루트가 이 저장소의
상위 폴더라고 보장할 수 없기 때문입니다.

Codex는 전역 기본 지시로 `~/.codex/AGENTS.md`를 사용하고, 프로젝트별 지시는 프로젝트 루트의
`AGENTS.md`를 사용합니다.

```bash
# Claude
mkdir -p <project-root>/.claude
cp .claude/CLAUDE.md <project-root>/.claude/CLAUDE.md

# Cursor
mkdir -p <project-root>/.cursor
cp .cursor/AGENTS.md <project-root>/.cursor/AGENTS.md

# Codex
cp .codex/AGENTS.md <project-root>/AGENTS.md
```

## 주요 설정

- **언어**: 한국어
- **Claude**: `CLAUDE.md`, `~/.claude/skills`, claude-dashboard
- **Cursor**: `.cursor/AGENTS.md`, `~/.cursor/skills`
- **Codex**: `AGENTS.md`, `~/.codex/skills`
- **기본 워크플로우**: create-issue → explore → create-plan → execute → verify → review → peer-review/document → close-issue
