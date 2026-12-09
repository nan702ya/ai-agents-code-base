#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""보고서 덱 HTML 을 만들거나, 기존 덱의 스타일·엔진을 최신으로 갈아끼운다.

    python3 new_deck.py 출력.html --title "AI 활용 추진 경과" --title2 "및 계획 보고" --event "AT/DT 강화회의" --org "AI ADOPTION" --date 2026.10 --sub "부제 한 줄"
    표지: 왼쪽 위 = --event(회의·자리 이름) · 제목 · 부제 · 오른쪽 아래 = --date 와 그 아래 --org(팀 이름)
    표지 배열: --cover A(기본 · 아래 왼쪽) B(가운데) C(아래 띠) D(세로 막대) — 미리보기 assets/previews/cover.png (previews.py)
    python3 new_deck.py 출력.html --refresh                 # 스타일·엔진만 최신으로 (슬라이드는 그대로)
    python3 new_deck.py 출력.html --refresh --theme deep-blue
    python3 new_deck.py 출력.html --refresh --tone plain            # 헤드라인 문체: polite(~습니다, 기본) · plain(개조식 ~했음 / ~할 예정임)
    python3 new_deck.py 출력.html --refresh --nav home,prev,next   # 이동 막대 버튼 고르기 (home · toc · prev · next · all · none)
    차트(.chart) 장을 넣었으면 --refresh 를 한 번 돌린다 → Chart.js 가 덱 안에 들어간다 (차트가 없으면 빠진다).

결과물은 CSS·JS 가 모두 안에 들어간 HTML 한 파일이라, 메일·메신저로 그대로 보내도 열린다.
(폰트 Pretendard 만 CDN 에서 받는다. 막힌 망에서는 Apple SD Gothic Neo / 맑은 고딕으로 대체된다.)
"""
import html, argparse, hashlib, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', 'assets')


def read(*p):
    with open(os.path.join(ASSETS, *p), encoding='utf-8') as f:
        return f.read()


def themes():
    return sorted(n[:-4] for n in os.listdir(os.path.join(ASSETS, 'themes')) if n.endswith('.css'))


def fingerprint(theme):
    """테마 + 컴포넌트 + 엔진의 지문. verify.py 가 덱에 박힌 값과 비교해 「스타일이 오래됨」을 알린다."""
    h = hashlib.sha1()
    for part in (read('themes', theme + '.css'), read('components.css'), read('deck.js'), read('vendor', 'chart.umd.min.js')):
        h.update(part.encode('utf-8'))
    return h.hexdigest()[:10]


def style_block(theme):
    return ('<!-- deck:style:start -->\n<style data-theme="%s" data-ver="%s">\n%s\n%s\n</style>\n<!-- deck:style:end -->'
            % (theme, fingerprint(theme), read('themes', theme + '.css'), read('components.css')))


def engine_block():
    return '<!-- deck:engine:start -->\n<script>\n%s\n</script>\n<!-- deck:engine:end -->' % read('deck.js')


USES_CHART = re.compile(r'class="(?:[^"]*\s)?chart(?:\s[^"]*)?"')
CHART_RE = re.compile(r'<!-- deck:chartjs:start -->.*?<!-- deck:chartjs:end -->\n?', re.S)


def chart_block():
    """Chart.js (MIT, assets/vendor) — 차트(.chart)를 쓰는 덱에만 넣는다. CDN 없이 파일 하나로 열리게."""
    return '<!-- deck:chartjs:start -->\n<script>\n%s\n</script>\n<!-- deck:chartjs:end -->\n' % read('vendor', 'chart.umd.min.js')


def inject(src, theme):
    src = re.sub(r'<!-- deck:style:start -->.*?<!-- deck:style:end -->', lambda m: style_block(theme), src, flags=re.S)
    src = CHART_RE.sub('', src)
    slides = re.sub(r'<!-- deck:(style|engine):start -->.*?<!-- deck:\1:end -->', '', src, flags=re.S)  # 스타일·엔진 속 예시는 빼고 슬라이드만 본다
    slides = re.sub(r'<!--.*?-->', '', slides, flags=re.S)  # HTML 주석 속 예시 마크업도 뺀다
    if '<!-- deck:engine:start -->' not in src:   # 엔진이 빠진 덱이면 </body> 앞에 다시 넣는다
        src = src.replace('</body>', '<!-- deck:engine:start -->\n<!-- deck:engine:end -->\n</body>', 1)
    if USES_CHART.search(slides):
        src = src.replace('<!-- deck:engine:start -->', chart_block() + '<!-- deck:engine:start -->', 1)
    src = re.sub(r'<!-- deck:engine:start -->.*?<!-- deck:engine:end -->', lambda m: engine_block(), src, flags=re.S)
    return src


NAV_KEYS = ['home', 'toc', 'prev', 'next']


def set_nav(src, spec):
    """이동 막대 버튼을 <body data-nav="…"> 로 적는다. all = 넷 다(속성 지움), none = 막대 없음."""
    spec = spec.strip().lower()
    if spec == 'all':
        val = None
    elif spec == 'none':
        val = 'none'
    else:
        keys = [k for k in re.split(r'[,\s]+', spec) if k]
        bad = [k for k in keys if k not in NAV_KEYS]
        if bad:
            sys.exit('--nav 에 없는 버튼: %s (가능: %s · all · none)' % (', '.join(bad), ' · '.join(NAV_KEYS)))
        val = ' '.join(k for k in NAV_KEYS if k in keys) or 'none'
    return set_body_attr(src, 'data-nav', val)


def set_body_attr(src, name, val):
    """<body> 에 속성을 쓰거나(val) 지운다(None). 갱신해도 body 는 그대로라 설정이 남는다."""
    def body(m):
        tag = re.sub(r'\s+%s="[^"]*"' % name, '', m.group(0))
        return tag if val is None else tag[:-1] + ' %s="%s">' % (name, val)
    return re.sub(r'<body\b[^>]*>', body, src, count=1)


COVERS = {'A': '', 'B': ' cv-c', 'C': ' cv-band', 'D': ' cv-bar'}


def main():
    ap = argparse.ArgumentParser(description='report-deck 덱 생성 / 갱신')
    ap.add_argument('out')
    ap.add_argument('--refresh', action='store_true', help='기존 파일의 스타일·엔진만 교체')
    ap.add_argument('--theme', default=None, help='테마 이름: ' + ', '.join(themes()))
    ap.add_argument('--title', default='보고서 제목')
    ap.add_argument('--title2', default='', help='표지 둘째 줄 (강조색)')
    ap.add_argument('--org', default='', help='팀 이름 — 표지 오른쪽 아래, 날짜 다음 줄')
    ap.add_argument('--event', default='', help='회의·자리 이름 — 표지 왼쪽 위 (예: AT/DT 강화회의)')
    ap.add_argument('--date', default='')
    ap.add_argument('--sub', default='', help='표지 부제 한 줄 (제목 아래 회색 글씨)')
    ap.add_argument('--cover', default='A', type=str.upper, choices=sorted(COVERS),
                    help='표지 배열 A 아래 왼쪽 · B 가운데 · C 아래 띠 · D 세로 막대 (assets/previews/cover.png)')
    ap.add_argument('--nav', default=None,
                    help='이동 막대 버튼: home,toc,prev,next 중 고르기 (쉼표) · all(기본) · none(막대 없음). 갱신 때 주지 않으면 그대로 둔다')
    ap.add_argument('--tone', default=None, choices=['polite', 'plain'],
                    help='헤드라인 문체: polite = ~습니다(기본) · plain = 개조식 ~했음 / ~할 예정임. verify.py 가 어긋난 헤드라인을 경고한다')
    a = ap.parse_args()

    if a.refresh:
        if not os.path.exists(a.out):
            sys.exit('파일이 없습니다: ' + a.out)
        src = open(a.out, encoding='utf-8').read()
        if 'deck:style:start' not in src:
            sys.exit('report-deck 마커가 없는 파일입니다.')
        theme = a.theme or (re.search(r'<style data-theme="([\w-]+)"', src) or [None, 'graphite'])[1]
    else:
        if os.path.exists(a.out):
            sys.exit('이미 있는 파일입니다 (갱신은 --refresh): ' + a.out)
        theme = a.theme or 'graphite'
        src = read('skeleton.html')
        E = html.escape   # 「R&D <전략>」 같은 표지 문구가 마크업을 깨지 않게
        for k, v in {'{{TITLE}}': E((a.title + ' ' + a.title2).strip()), '{{TITLE_LINE1}}': E(a.title),
                     '{{TITLE_LINE2}}': E(a.title2), '{{ORG}}': E(a.org), '{{DATE}}': E(a.date), '{{EVENT}}': E(a.event), '{{COVER}}': COVERS[a.cover]}.items():
            src = src.replace(k, v)
        sub = ('\n  <div class="sub">%s</div>' % E(a.sub)) if a.sub else ''
        src = src.replace('{{SUB}}', sub)
    if theme not in themes():
        sys.exit('없는 테마: %s (가능: %s)' % (theme, ', '.join(themes())))
    if a.nav is not None:
        src = set_nav(src, a.nav)
    if a.tone is not None:
        src = set_body_attr(src, 'data-tone', None if a.tone == 'polite' else 'plain')
    tone = 'plain' if re.search(r'<body\b[^>]*\bdata-tone="plain"', src) else 'polite'
    nav = re.search(r'<body\b[^>]*\bdata-nav="([^"]*)"', src)
    with open(a.out, 'w', encoding='utf-8') as f:
        f.write(inject(src, theme))
    print(('갱신' if a.refresh else '생성') + ':', a.out, '· 테마', theme, '· 이동 막대', nav.group(1) if nav else 'home toc prev next',
          '· 문체', '개조식(~했음)' if tone == 'plain' else '~습니다')


if __name__ == '__main__':
    main()
