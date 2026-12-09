#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""덱의 쪽별 텍스트를 뽑는다 — 원자료 대조 검수(references/review.md)용.

    python3 deck_text.py deck.html > slides.txt

실제로 그려서 계산된 스타일을 보고, 강조로 보이는 글자를 표시한다:
    【색 …】  강조색(--acc · --acc-deep · --acc2) 글자
    【칠 …】  강조색 바탕 위 글자
    【진한 …】 진한 바탕(--ink · --pri) 위 글자 (표 머리칸은 빼고)
    【큰 …】  56px 이상 숫자·글자 (헤드라인·표지 계열 장 제외)
표시가 몰린 곳이 그 장에서 눈에 먼저 들어오는 곳이다. 헤드라인이 가리키는 것과 같은지 본다.
"""
import html, json, os, re, shutil, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verify  # noqa: E402

JS = r'''<script>
window.addEventListener('load', () => setTimeout(() => {
  const probe = document.createElement('i'); document.body.appendChild(probe);
  const rgb = v => { probe.style.color = ''; probe.style.color = v.trim(); return getComputedStyle(probe).color; };
  const BLOCK = /^(block|flex|grid|table|table-row|table-cell|list-item|inline-block|inline-flex)$/;
  const out = [];
  document.querySelectorAll('section.slide').forEach((sl, i) => {
    const cs = getComputedStyle(sl), v = n => rgb(cs.getPropertyValue(n) || 'transparent');
    const acc = new Set([v('--acc'), v('--acc-deep'), v('--acc2')]);
    const dark = new Set([v('--ink'), v('--pri')]);
    const structural = sl.classList.contains('dark');
    const bgOf = el => { for (let e = el; e && e !== sl; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return [b, e]; } return [null, null]; };
    sl.querySelectorAll('[data-in], [data-only]').forEach(e => e.classList.remove('hide'));   // 단계에만 나오는 글도 검수 텍스트에 넣는다
    let txt = '';
    const walk = el => {
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || el.matches('.pgno,.navbar,script,style,svg title')) return;
      const blk = BLOCK.test(st.display);
      if (blk) txt += '\n';
      for (const n of el.childNodes) {
        if (n.nodeType === 3) {
          const s = n.textContent.replace(/\s+/g, ' ');
          if (!s.trim()) { txt += s; continue; }
          const [bg, bgEl] = bgOf(el);
          let tag = '';
          if (!structural && !el.closest('h2.headline') && parseFloat(st.fontSize) >= 56) tag = '큰';
          else if (bg && acc.has(bg)) tag = '칠';
          else if (bg && dark.has(bg) && !bgEl.closest('th,thead')) tag = '진한';
          else if (!structural && !el.closest('.eyebrow') && acc.has(st.color)) tag = '색';
          txt += tag ? '【' + tag + ' ' + s.trim() + '】' : s;
        } else if (n.nodeType === 1) { if (n.tagName === 'BR') txt += ' / '; else { txt += ' '; walk(n); txt += ' '; } }
      }
      if (blk) txt += '\n';
    };
    walk(sl);
    out.push('=== ' + (i + 1) + '쪽' + (sl.className.match(/\b(cover|section|toc-side|say|spot|lt)\b/) ? ' (' + RegExp.$1 + ')' : '') + ' ===\n' +
      txt.split('\n').map(l => l.replace(/ {2,}/g, ' ').trim()).filter(Boolean).join('\n').replace(/】\s*【(색|칠|진한|큰) /g, ' '));
  });
  document.body.setAttribute('data-text', JSON.stringify(out));
}, 600));
</script>'''


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = open(sys.argv[1], encoding='utf-8').read()
    work = tempfile.mkdtemp()
    try:
        tmp = os.path.join(work, 'deck.html')
        with open(tmp, 'w', encoding='utf-8') as f:
            f.write(src.replace('</body>', JS + '</body>', 1))
        dom = verify.chrome(['--window-size=1920,1080', '--dump-dom', verify.url(tmp, 'mode=check')]).stdout
        m = re.search(r'data-text="([^"]*)"', dom)
        if not m:
            sys.exit('텍스트를 읽지 못했습니다.')
        print('\n\n'.join(json.loads(html.unescape(m.group(1)))))
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == '__main__':
    main()
