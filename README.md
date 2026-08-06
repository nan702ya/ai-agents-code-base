# ai-agents-code-base

Claude Code, Codex, Cursor로 제품을 빌드하기 위한 사용자 기본 설정 및 스킬 베이스입니다.

## 구조

```
.claude/
  CLAUDE.md                      # CTO 역할 정의 및 워크플로우 규칙
  setting.json                   # 권한, 언어, 플러그인 설정
  claude-dashboard.local.json    # claude-dashboard 플러그인 설정
  skills/                        # Claude 사용자 Skills
    create-issue/SKILL.md        # Linear 이슈 생성
    create-plan/SKILL.md         # 실행 계획 수립
    document/SKILL.md            # 문서화
    execute/SKILL.md             # 계획 실행
    explore/SKILL.md             # 코드베이스 탐색
    handoff/SKILL.md             # 핸드오프 문서 작성
    learning-opportunity/SKILL.md # 학습 기회 식별
    peer-review/SKILL.md         # 피어 리뷰
    review/SKILL.md              # 코드 리뷰

.cursor/
  AGENTS.md                      # Cursor용 프로젝트 지시 파일
  skills/                        # Cursor 사용자 Skills
    create-issue/SKILL.md
    create-plan/SKILL.md
    document/SKILL.md
    execute/SKILL.md
    explore/SKILL.md
    handoff/SKILL.md
    learning-opportunity/SKILL.md
    peer-review/SKILL.md
    review/SKILL.md

.codex/
  AGENTS.md                      # Codex용 프로젝트 지시 파일
  skills/                        # Codex 사용자 Skills
    create-issue/SKILL.md
    create-plan/SKILL.md
    document/SKILL.md
    execute/SKILL.md
    explore/SKILL.md
    handoff/SKILL.md
    learning-opportunity/SKILL.md
    peer-review/SKILL.md
    review/SKILL.md
install.sh                       # 설치 스크립트
```

## 설치

```bash
git clone https://github.com/nan702ya/ai-agents-code-base.git
cd ai-agents-code-base
./install.sh
```

설치 스크립트가 수행하는 작업:

| 소스 | 대상 |
|---|---|
| `claude-dashboard.local.json` | `~/.claude/` |
| `setting.json` | `~/.claude/` |
| `.claude/skills/*` | `~/.claude/skills/` |
| `.cursor/skills/*` | `~/.cursor/skills/` |
| `.codex/skills/*` | `~/.codex/skills/` |
| `.codex/AGENTS.md` | `~/.codex/AGENTS.md` |

프로젝트 지시 파일은 자동 설치하지 않습니다. 실제 사용할 프로젝트 루트가 이 저장소의 상위 폴더라고 보장할 수 없기 때문입니다.
Codex는 전역 기본 지시로 `~/.codex/AGENTS.md`를 사용하고, 프로젝트별 지시는 프로젝트 루트의 `AGENTS.md`를 사용합니다.

프로젝트별로 필요할 때 직접 복사합니다:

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
- **기본 워크플로우**: create-issue → explore → create-plan → execute → review → peer-review/document → close-issue
