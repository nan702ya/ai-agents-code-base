---
name: handoff
description: Write or update a handoff document so the next agent with fresh context can continue this work.
---

새 컨텍스트로 시작하는 다음 에이전트가 이 작업을 이어갈 수 있도록 핸드오프 문서를 작성하거나 갱신한다.

## 파일 위치

핸드오프 문서는 저장소 **밖**, 저장소의 상위 폴더에 `HANDOFF-<저장소 이름>.md`로 둔다.
저장소 안에 두면 `git add -A` 같은 명령에 섞여 커밋되기 쉽다.

- 예: 저장소가 `~/Develop/mno-jarvis`이면 `~/Develop/HANDOFF-mno-jarvis.md`
- git 저장소가 아니면 현재 프로젝트 폴더를 저장소로 보고 같은 규칙을 적용한다.

경로는 다음 명령으로 정한다. worktree에서 실행해도 원본 저장소 기준의 같은 파일을 가리킨다.

```bash
common="$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)"
if [ -n "$common" ]; then repo_root="$(dirname "$common")"; else repo_root="$(pwd)"; fi
handoff="$(dirname "$repo_root")/HANDOFF-$(basename "$repo_root").md"
echo "$handoff"
```

## 단계

1. 위 규칙으로 `HANDOFF-<저장소 이름>.md` 경로를 정한다.
2. 그 파일이 있으면 먼저 읽어 이전 맥락을 파악한 뒤 갱신한다.
3. 그 파일이 없고 저장소 루트에 예전 방식의 `HANDOFF.md`가 있으면, 읽어서 새 경로로 옮긴다.
   - git이 추적하지 않는 파일이면 새 경로에 쓴 뒤 루트의 `HANDOFF.md`를 지운다.
   - git이 추적하는 파일이면 지우지 말고 사용자에게 알린다.
   - `.gitignore`에 `HANDOFF.md` 항목이 있으면 더는 필요 없다고 사용자에게 알린다(직접 지우지 않는다).
4. 다음 항목으로 문서를 작성하거나 갱신한다.
   - **Goal**: 무엇을 이루려는가
   - **Current Progress**: 지금까지 한 일 (작업 브랜치·커밋 여부 포함)
   - **What Worked**: 통한 접근법
   - **What Didn't Work**: 실패한 접근법 (반복하지 않도록)
   - **Next Steps**: 이어서 할 일
5. 문서 첫머리에 대상 저장소의 절대 경로를 적는다. 파일이 저장소 밖에 있으므로 어느 저장소의 문서인지 파일만 보고 알 수 있어야 한다.

저장한 파일의 **절대 경로**를 사용자에게 알려, 그 경로 하나만으로 새 대화를 시작할 수 있게 한다.
