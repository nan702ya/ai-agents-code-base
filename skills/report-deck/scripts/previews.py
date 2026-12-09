#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""표지 · 목차 · 섹션 장의 배열 미리보기 — 덱을 만들기 전에 사용자에게 보여 주고 고르게 한다.

    python3 previews.py                                   # 기본 문구 · graphite → assets/previews/{cover,toc,section}.png
    python3 previews.py --theme navy-cream --out 폴더      # 고른 테마로
    python3 previews.py --out 폴더 --title "AI 활용 추진 경과" --title2 "및 계획 보고" \\
        --event "AT/DT 강화회의" --date 2026.11 --org "AI ADOPTION" --parts "추진 경과,추진 계획,다음 해"
        # 그 덱의 실제 제목·파트 이름으로 그려 보여 준다

종류마다 A~D 네 가지를 2×2 로 묶은 PNG 한 장이 나온다. 이름표의 클래스가 덱에 쓰는 값이다
(new_deck.py --cover · 목차/섹션 장의 클래스).
"""
import argparse, html, os, shutil, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import new_deck, verify  # noqa: E402

E = html.escape

COVERS = [('A', '아래 왼쪽 (기본)', ''), ('B', '가운데', 'cv-c'), ('C', '아래 띠', 'cv-band'), ('D', '세로 막대', 'cv-bar')]
TOCS = [('A', '세로 목록 (기본)', 'toc'), ('B', '왼쪽 제목 + 목록', 'toc-side'),
        ('C', '가로 열 · 본문 바탕', 'toc3'), ('D', '가로 열 · 표지 바탕', 'dark toc3')]
SECTIONS = [('A', '큰 번호 아래 왼쪽 (기본)', ''), ('B', '좌우 분할', 'sec-split'),
            ('C', '미리보기 두 칸', 'has-cols'), ('D', '목차 + 지금 위치', 'toc at')]


def cover(a, cls):
    sub = '<div class="sub">%s</div>' % E(a.sub) if a.sub else ''
    return ('<section class="slide dark cover no-pgno %s"><div class="org">%s</div>'
            '<h1>%s<br><span class="hl">%s</span></h1>%s'
            '<div class="meta foot r"><b>%s</b><span>%s</span></div></section>'
            % (cls, E(a.event), E(a.title), E(a.title2), sub, E(a.date), E(a.org)))


def toc_rows(parts, now=None):
    return ''.join('<div class="toc-row%s"><div class="toc-no">%02d</div><div><div class="eyebrow">PART %d</div>'
                   '<div class="toc-title">%s</div></div><div class="toc-pages">P. %s</div></div>'
                   % (' now' if now == i else '', i + 1, i + 1, E(p), pg) for i, (p, pg) in enumerate(parts))


def toc(parts, cls):
    if cls == 'toc':
        return '<section class="slide dark"><div class="topbar"><span class="l">CONTENTS</span></div><div class="toc">%s</div></section>' % toc_rows(parts)
    if cls == 'toc-side':
        return ('<section class="slide dark toc-side"><div class="ts-l"><div class="eyebrow">CONTENTS</div><h1>목차</h1></div>'
                '<div class="toc">%s</div></section>' % toc_rows(parts))
    cols = ''.join('<div><div class="no">%02d</div><div class="t">%s</div><ul><li>요약 한 줄</li><li>요약 한 줄</li></ul>'
                   '<div class="pg">P. %s</div></div>' % (i + 1, E(p), pg) for i, (p, pg) in enumerate(parts))
    if cls == 'toc3':
        return ('<section class="slide"><div class="eyebrow">CONTENTS</div><h2 class="headline">목차</h2>'
                '<div class="body toc3" style="--n:%d">%s</div></section>' % (len(parts), cols))
    return ('<section class="slide dark"><div class="topbar"><span class="l">CONTENTS</span></div>'
            '<div class="toc3" style="--n:%d">%s</div></section>' % (len(parts), cols))


def section(parts, cls):
    name = parts[1][0] if len(parts) > 1 else parts[0][0]
    no = 2 if len(parts) > 1 else 1
    if cls == 'toc at':
        return ('<section class="slide dark"><div class="topbar"><span class="l">CONTENTS</span></div>'
                '<div class="toc at">%s</div></section>' % toc_rows(parts, now=no - 1))
    cols = ('<div class="sec-cols"><div class="ta"><div class="k">잘한 점</div><div class="t">이 파트에서 볼 내용 한 줄</div></div>'
            '<div class="tb"><div class="k">생각해볼 점</div><div class="t">이 파트에서 볼 내용 한 줄</div></div></div>') if cls == 'has-cols' else ''
    return ('<section class="slide dark section no-pgno %s"><div class="outline-no">%02d</div>'
            '<div class="eyebrow">PART %d</div><h1>%s</h1>%s</section>' % (cls, no, no, E(name), cols))


def sheet(shots, labels, out):
    """네 장을 2×2 로 묶고 이름표(A · 이름 · 클래스)를 붙인다."""
    cells = ''.join(
        '<div><div style="font:800 26px -apple-system,sans-serif;color:#111;padding:4px 2px 10px">%s · %s'
        '<span style="color:#888;font-weight:500;margin-left:14px;font-size:21px">%s</span></div>'
        '<img src="%s" style="width:960px;display:block;border:1px solid #ccc;box-sizing:border-box"></div>'
        % (k, E(n), E(c or '클래스 없음'), E(verify.url(s))) for s, (k, n, c) in zip(shots, labels))
    with tempfile.NamedTemporaryFile('w', suffix='.html', delete=False, encoding='utf-8') as fh:
        fh.write('<html><body style="margin:0;padding:12px;background:#fff;display:grid;'
                 'grid-template-columns:960px 960px;gap:18px 12px">%s</body></html>' % cells)
        page = fh.name
    verify.chrome(['--window-size=1956,1206', '--screenshot=' + os.path.abspath(out), verify.url(page)])
    os.remove(page)


def main():
    ap = argparse.ArgumentParser(description='표지 · 목차 · 섹션 배열 미리보기')
    ap.add_argument('--out', default=os.path.join(HERE, '..', 'assets', 'previews'))
    ap.add_argument('--theme', default='graphite', help=', '.join(new_deck.themes()))
    ap.add_argument('--title', default='보고서 제목 첫 줄')
    ap.add_argument('--title2', default='둘째 줄은 강조색')
    ap.add_argument('--sub', default='부제 한 줄 — 보고 범위')
    ap.add_argument('--event', default='회의 이름')
    ap.add_argument('--date', default='2026.11')
    ap.add_argument('--org', default='팀 이름')
    ap.add_argument('--parts', default='추진 경과,추진 계획,다음 해', help='파트 이름을 쉼표로 (2~4개)')
    a = ap.parse_args()
    if not verify.CHROME:
        sys.exit('Chrome/Edge 를 찾지 못했습니다.')

    names = [p.strip() for p in a.parts.split(',') if p.strip()][:4]
    step = 30 // max(len(names), 1)
    parts = [(p, '%02d ~ %02d' % (3 + i * step, 2 + (i + 1) * step)) for i, p in enumerate(names)]
    kinds = [('cover', COVERS, [cover(a, c) for _, _, c in COVERS]),
             ('toc', TOCS, [toc(parts, c) for _, _, c in TOCS]),
             ('section', SECTIONS, [section(parts, c) for _, _, c in SECTIONS])]

    os.makedirs(a.out, exist_ok=True)
    work = tempfile.mkdtemp()
    try:
        slides = [s for _, _, ss in kinds for s in ss]
        src = new_deck.read('skeleton.html')
        body = src[src.index('<main'):src.index('</main>')]
        src = src.replace(body, '<main class="deck"><div class="stage">\n%s\n</div>' % '\n'.join(slides))
        deck = os.path.join(work, 'previews.html')
        with open(deck, 'w', encoding='utf-8') as f:
            f.write(new_deck.inject(src.replace('{{TITLE}}', '배열 미리보기'), a.theme))
        r = verify.check(deck) or {'issues': []}
        bad = [x for x in r['issues'] if x['level'] == 'error']
        for x in bad:
            print('  ✗ %d쪽 %s' % (x['slide'], x['msg']))
        jobs = [(os.path.join(work, '%02d.png' % i), verify.url(deck, 'mode=shot', str(i))) for i in range(1, len(slides) + 1)]
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(4) as ex:
            list(ex.map(lambda j: verify.chrome(['--window-size=1920,1080', '--screenshot=' + j[0], j[1]]), jobs))
        n = 0
        for kind, labels, ss in kinds:
            out = os.path.join(a.out, kind + '.png')
            sheet([j[0] for j in jobs[n:n + len(ss)]], labels, out)
            n += len(ss)
            print('미리보기:', os.path.abspath(out))
    finally:
        shutil.rmtree(work, ignore_errors=True)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
