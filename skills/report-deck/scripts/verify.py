#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""덱 자가검증 — 헤드리스 Chrome 으로 실제로 그려서 잰다.

    python3 verify.py deck.html                    # 넘침·여백 침범·제목 줄 수 검사
    python3 verify.py deck.html --shots 폴더        # + 쪽마다 PNG (단계가 있는 쪽은 마지막 단계)
    python3 verify.py deck.html --shots 폴더 --all-steps   # 단계별로 모두
    python3 verify.py deck.html --pdf 출력.pdf      # + PDF (쪽마다 1920×1080, 마지막 단계)
    python3 verify.py deck.html --shots 폴더 --sheet  # + 4장씩 묶은 확인용 이미지 (폴더/sheet-01.png …)

종료 코드: 0 = 오류 없음 · 1 = 검사 오류(error) 있음 · 2 = 도구 실패(파일 · 브라우저 · 시간 초과). 경고(warn)는 보고만 한다.
브라우저 경로는 CHROME_PATH 환경 변수로 직접 지정할 수 있다.
스크린샷은 사람이 아니라 Claude 가 열어 보고 겹침·어색한 줄바꿈을 눈으로 확인하는 용도다.
"""
import argparse, glob, html, json, os, pathlib, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

try:   # Windows 콘솔(cp949)에서 ✗ · △ 를 찍다 죽지 않게
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

_LOCAL = os.environ.get('LOCALAPPDATA', '')
CANDIDATES = [
    os.environ.get('CHROME_PATH', ''),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    shutil.which('google-chrome') or '', shutil.which('google-chrome-stable') or '',
    shutil.which('chromium') or '', shutil.which('chromium-browser') or '', shutil.which('chrome') or '',
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
    os.path.join(_LOCAL, r'Google\Chrome\Application\chrome.exe') if _LOCAL else '',
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
]
CHROME = next((c for c in CANDIDATES if c and os.path.exists(c)), None)
FONT_BLOCK = '--host-resolver-rules=MAP cdn.jsdelivr.net ~NOTFOUND'   # 글꼴 서버가 응답 없이 막힌 망: 대체 글꼴로 잰다


class ToolError(Exception):
    pass


def chrome(args, timeout=120):
    prof = tempfile.mkdtemp(prefix='deck-chrome-')
    try:
        base = [CHROME, '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
                '--user-data-dir=' + prof, '--virtual-time-budget=5000']
        return subprocess.run(base + args, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        raise ToolError('브라우저가 %d초 안에 끝나지 않았습니다' % timeout)
    finally:
        shutil.rmtree(prof, ignore_errors=True)


def url(path, query='', frag=''):
    u = pathlib.Path(path).resolve().as_uri()   # 이름에 # · % · ? · 공백 · 한글이 있어도 안전하게
    return u + (('?' + query) if query else '') + (('#' + frag) if frag else '')


def check(path):
    """검사 결과와, 글꼴 서버가 막혀 대체 글꼴로 쟀는지를 돌려준다."""
    for extra, fallback in (([], False), ([FONT_BLOCK], True)):
        try:
            out = chrome(['--window-size=1920,1080'] + extra + ['--dump-dom', url(path, 'mode=check')], timeout=60).stdout
        except ToolError:
            continue
        m = re.search(r'data-check="([^"]*)"', out)
        return (json.loads(html.unescape(m.group(1))) if m else None), fallback
    raise ToolError('검사 페이지가 60초 안에 열리지 않았습니다 (글꼴 서버를 막아도 같음)')


def steps_of(path):
    """슬라이드별 단계 수를 HTML 에서 대략 센다 (data-in/only/focus 의 최대값)."""
    src = open(path, encoding='utf-8').read()
    body = src.split('<main', 1)[-1]
    parts = re.split(r'<section\b[^>]*class="(?:[^"]*\s)?slide(?:\s[^"]*)?"', body)[1:]
    res = []
    for p in parts:
        p = p.split('</section>')[0] if '</section>' in p else p
        vals = [int(v) for g in re.findall(r'data-(?:in|only|focus)="([^"]+)"', p) for v in re.split(r'[\s,]+', g) if v.isdigit()]
        res.append(max(vals) if vals else 0)
    return res


def stale_style(path):
    """덱에 박힌 스타일 지문이 지금 스킬과 다르면 테마 이름을 돌려준다."""
    src = open(path, encoding='utf-8').read()
    m = re.search(r'<style data-theme="([\w-]+)"(?: data-ver="(\w+)")?', src)
    if not m:
        return None
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import new_deck
    theme, ver = m.group(1), m.group(2)
    try:
        cur = new_deck.fingerprint(theme)
    except OSError:
        return None
    return theme if ver != cur else None


def sheets(shot_dir):
    """스크린샷을 2×2 로 묶어 한 장씩 만든다 — 여러 쪽을 한눈에 훑어볼 때."""
    files = sorted(f for f in os.listdir(shot_dir) if f.endswith('.png') and not f.startswith('sheet-'))
    outs = []
    for n in range(0, len(files), 4):
        group = files[n:n + 4]
        cells = ''.join('<div style="position:relative"><img src="%s" style="width:960px;display:block">'
                        '<b style="position:absolute;left:8px;top:6px;background:#111;color:#fff;font:600 16px sans-serif;padding:3px 8px;border-radius:4px">%s</b></div>'
                        % (html.escape(f), html.escape(f[:-4])) for f in group)
        page = os.path.join(shot_dir, '_sheet.html')
        try:
            with open(page, 'w', encoding='utf-8') as fh:
                fh.write('<html><body style="margin:0;background:#777;display:grid;grid-template-columns:960px 960px;gap:6px">%s</body></html>' % cells)
            out = os.path.join(shot_dir, 'sheet-%02d.png' % (n // 4 + 1))
            rows = (len(group) + 1) // 2
            chrome(['--window-size=1926,%d' % (rows * 546), '--screenshot=' + os.path.abspath(out), url(page)])
            outs.append(out)
        finally:
            if os.path.exists(page):
                os.remove(page)
    return outs


def main():
    ap = argparse.ArgumentParser(description='report-deck 자가검증')
    ap.add_argument('deck')
    ap.add_argument('--shots', help='PNG 저장 폴더')
    ap.add_argument('--all-steps', action='store_true')
    ap.add_argument('--pdf', help='PDF 출력 경로')
    ap.add_argument('--sheet', action='store_true', help='--shots 와 함께: 4장씩 묶은 확인용 이미지')
    a = ap.parse_args()
    try:
        run(a)
    except ToolError as e:
        print('도구 실패: %s' % e, file=sys.stderr)
        sys.exit(2)


def fail(msg):
    raise ToolError(msg)


def run(a):
    if not os.path.isfile(a.deck):
        fail('덱 파일이 없습니다: %s' % a.deck)
    if not CHROME:
        fail('Chrome/Edge 를 찾지 못했습니다. CHROME_PATH 로 경로를 지정하거나, 브라우저로 deck.html?mode=check 를 열고 콘솔에서 deckCheck() 를 실행하세요.')
    if a.sheet and not a.shots:
        print('── --sheet 는 --shots 와 함께 써야 합니다 (묶음 이미지 건너뜀)')

    r, fallback = check(a.deck)
    if r is None:
        fail('검사 결과를 읽지 못했습니다 — 덱에 엔진 블록이 있는지 확인 (new_deck.py <덱> --refresh)')
    if fallback:
        r['issues'].insert(0, {'slide': 0, 'level': 'warn', 'msg': '글꼴 서버(cdn.jsdelivr.net)가 응답하지 않아 대체 글꼴로 쟀음 — 실제 화면과 줄바꿈이 다를 수 있음'})
    old = stale_style(a.deck)
    if old:
        r['issues'].insert(0, {'slide': 0, 'level': 'warn', 'msg': '덱의 스타일·엔진이 지금 스킬보다 오래됨 → new_deck.py %s --refresh' % a.deck})
    errs = [x for x in r['issues'] if x['level'] == 'error']
    warns = [x for x in r['issues'] if x['level'] == 'warn']
    print('── 검사: %d쪽 · 오류 %d · 경고 %d' % (r['slides'], len(errs), len(warns)))
    for x in sorted(r['issues'], key=lambda x: (x['slide'], x['level'])):
        print('  %s %s  %s' % ('✗' if x['level'] == 'error' else '△', ('%2d쪽' % x['slide']) if x['slide'] else '전체', x['msg']))

    if a.shots:
        os.makedirs(a.shots, exist_ok=True)
        for f in glob.glob(os.path.join(a.shots, '[0-9][0-9]*.png')) + glob.glob(os.path.join(a.shots, 'sheet-*.png')):
            os.remove(f)   # 지난 실행의 이미지가 섞이지 않게
        jobs = []
        for i, n in enumerate(steps_of(a.deck), 1):
            ks = range(0, n + 1) if (a.all_steps and n) else [n]
            for k in ks:
                name = '%02d%s.png' % (i, ('-%d' % k) if (a.all_steps and n) else '')
                frag = '%d.%d' % (i, k) if k else str(i)
                jobs.append((os.path.join(a.shots, name), url(a.deck, 'mode=shot', frag)))
        with ThreadPoolExecutor(4) as ex:
            list(ex.map(lambda j: chrome(['--window-size=1920,1080', '--screenshot=' + j[0], j[1]]), jobs))
        made = sum(1 for j in jobs if os.path.exists(j[0]))
        print('── 스크린샷 %d장 → %s' % (made, a.shots) + ('' if made == len(jobs) else '  (%d장 실패)' % (len(jobs) - made)))
        if a.sheet:
            outs = sheets(a.shots)
            print('── 묶음 이미지 %d장 → %s/sheet-*.png' % (len(outs), a.shots))

    if a.pdf:
        chrome(['--no-pdf-header-footer', '--print-to-pdf=' + os.path.abspath(a.pdf), url(a.deck, 'mode=print')], timeout=180)
        print('── PDF →', a.pdf)

    sys.exit(1 if errs else 0)


if __name__ == '__main__':
    main()
