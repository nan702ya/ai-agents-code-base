---
name: handoff
description: Write or update a handoff document so the next agent with fresh context can continue this work.
---

새 컨텍스트로 시작하는 다음 에이전트가 이 작업을 이어갈 수 있도록 핸드오프 문서를 작성하거나 갱신한다.

## 파일 위치

핸드오프 문서는 **저장소 루트의 `HANDOFF.md`**에 두고, git에서는 `.git/info/exclude`로 로컬에서만 제외한다.

- 저장소 루트에 있어야 다음 세션에서 `@HANDOFF.md`로 바로 첨부되고, 어떤 에이전트(Claude Code·Cursor·Codex)든 작업 폴더에서 찾는다.
- `.git/info/exclude`는 커밋되지 않는 로컬 제외 목록이다. `git add -A`에도 섞이지 않고 `.gitignore`를 바꾸지 않는다.
- worktree에서 실행해도 원본 저장소 루트의 같은 파일을 쓴다(worktree를 지워도 문서가 남는다). 제외 목록도 worktree끼리 공유된다.
- git 저장소가 아니면 현재 프로젝트 폴더의 `HANDOFF.md`를 쓴다(제외 등록은 건너뛴다).

경로를 정하고 제외를 등록하는 명령:

```bash
common="$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)"
if [ -n "$common" ]; then
  repo_root="$(dirname "$common")"
  exclude="$(git rev-parse --path-format=absolute --git-path info/exclude)"
  mkdir -p "$(dirname "$exclude")"
  grep -qxF '/HANDOFF.md' "$exclude" 2>/dev/null || echo '/HANDOFF.md' >> "$exclude"
else
  repo_root="$(pwd)"
fi
handoff="$repo_root/HANDOFF.md"
legacy="$(dirname "$repo_root")/HANDOFF-$(basename "$repo_root").md"
echo "$handoff"
```

## 단계

1. 위 명령으로 경로를 정하고 제외를 등록한다.
2. git이 `HANDOFF.md`를 이미 추적하고 있으면(`git -C "$repo_root" ls-files --error-unmatch HANDOFF.md` 성공) 덮어쓰지 말고 사용자에게 알린 뒤 멈춘다.
3. 예전 위치(상위 폴더의 `HANDOFF-<저장소 이름>.md`, 위 `$legacy`)를 정리한다.
   - 일반 파일이고 `$handoff`가 없으면 `$handoff`로 옮긴다.
   - 일반 파일인데 `$handoff`도 있으면 둘 다 읽고 최신 내용을 `$handoff`에 합친 뒤 예전 파일을 지운다.
   - `$handoff`를 가리키는 심볼릭 링크면 지운다.
4. `$handoff`가 있으면 먼저 읽어 이전 맥락을 파악한 뒤 갱신한다.
5. 다음 항목으로 문서를 작성하거나 갱신한다.
   - **Goal**: 무엇을 이루려는가
   - **Current Progress**: 지금까지 한 일 (작업 브랜치·커밋 여부 포함)
   - **What Worked**: 통한 접근법
   - **What Didn't Work**: 실패한 접근법 (반복하지 않도록)
   - **Next Steps**: 이어서 할 일

저장한 파일의 **절대 경로**를 사용자에게 알리고, 다음 대화는 저장소 루트에서 `@HANDOFF.md`로 시작하면 된다고 안내한다. worktree에서 이어갈 때는 절대 경로로 첨부한다.
