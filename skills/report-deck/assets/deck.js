/* report-deck 엔진 — 화면 맞춤, 넘김, 단계 공개, 쪽 번호, 인쇄, 자가검사
   키:  → / Space / PageDown / Enter  다음   ← / PageUp  이전   Home / End   F 전체화면   P 인쇄 미리보기   E 차트 표 편집
   주소: deck.html#7 (7쪽)  deck.html#7.2 (7쪽 2단계)  ?mode=print (모든 쪽, 마지막 단계)  ?mode=check (검사)
   단계 속성 (슬라이드 안 요소):
     data-in="2"      2단계부터 보임
     data-only="1"    1단계에서만 보임
     data-focus="1 3" 1·3단계에서 강조, 다른 단계에서 강조가 있으면 흐리게 (class="frame" 이면 테두리)
   단계 0 은 아무 강조도 없는 기본 상태다. */
(function () {
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  // 화살표는 앞 단어에 붙인다 — 줄이 바뀌어도 「센터장 →」 처럼 줄 끝에 남고, 새 줄이 「→」로 시작하지 않는다
  slides.forEach(function (s) {
    var tw = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), n;
    while ((n = tw.nextNode())) if (/\s(→|⇒|->)/.test(n.nodeValue) && !n.parentElement.closest('pre, code, script, style'))
      n.nodeValue = n.nodeValue.replace(/[ \t\n]+(→|⇒|->)/g, '\u00a0$1');
  });
  if (!slides.length) return;
  var stage = document.querySelector('.stage');
  var mode = new URLSearchParams(location.search).get('mode');
  if (mode) document.body.classList.add('mode-' + mode);

  function nums(s, sel, attr) {
    var m = 0;
    s.querySelectorAll(sel).forEach(function (e) {
      String(e.getAttribute(attr)).split(/[\s,]+/).forEach(function (v) { var n = +v; if (n > m) m = n; });
    });
    return m;
  }
  slides.forEach(function (s, i) {
    s.dataset.idx = i + 1;
    s.dataset.steps = Math.max(nums(s, '[data-in]', 'data-in'), nums(s, '[data-only]', 'data-only'), nums(s, '[data-focus]', 'data-focus'));
    if (!s.classList.contains('no-pgno')) {
      var p = s.querySelector('.pgno');
      if (!p) { p = document.createElement('div'); p.className = 'pgno'; p.setAttribute('data-auto', ''); s.appendChild(p); }
      p.textContent = String(i + 1).padStart(2, '0');
    }
  });

  function apply(s, k) {
    s.dataset.cur = k;
    s.querySelectorAll('[data-in]').forEach(function (e) { e.classList.toggle('hide', k < +e.dataset.in); });
    s.querySelectorAll('[data-only]').forEach(function (e) {
      e.classList.toggle('hide', String(e.dataset.only).split(/[\s,]+/).indexOf(String(k)) < 0);
    });
    var any = false;
    s.querySelectorAll('[data-focus]').forEach(function (e) {
      var on = String(e.dataset.focus).split(/[\s,]+/).indexOf(String(k)) >= 0;
      e.classList.toggle('is-focus', on); if (on) any = true;
    });
    s.classList.toggle('has-focus', any);
  }

  /* ── 차트 (Chart.js) — 숫자는 차트 안의 표 하나에만 둔다. 표를 고치면 차트가 바뀐다.
     <div class="chart" data-type="line" data-unit="%">
       <div class="chart-cv"><canvas></canvas></div>
       <table class="chart-data">
         <tr><th></th><th>1월</th><th class="hl">4월</th>…</tr>      첫 행 = 가로축 (th.hl = 강조 구간 띠)
         <tr class="hl"><th>AI 매장</th><td>21</td>…</tr>           다음 행 = 계열 (tr.hl = 강조색)
       </table>
     </div>
     data-type : bar | hbar | stack | stack100 | line | area | scatter | radar
     data-unit / data-unit2 (오른쪽 축) · data-labels : all | hl | last | none · data-axis : show | none · data-catlabels="none" (가로축 이름 숨김) · data-ymin / data-ymax (꺾은선만) · data-dec (소수 자리)
     행 속성 : data-color="acc2|risk|ok|warn|plan|pri|ink|ghost|#hex" · data-type="line|bar" (섞기) · data-axis="y2" · data-dash · data-nolabel (기준선처럼 값 라벨 없이)
     산점도 : 첫 행 = [이름, X축 이름, Y축 이름], 다음 행 = 점 하나 (th 이름, td x, td y)
     화면에서 E → 표를 바로 고치고 「HTML 저장」 */
  function cssv(el, n) { return getComputedStyle(el).getPropertyValue(n).trim(); }
  function numOf(t) {   // 「−12」「–12」(긴 마이너스) · 「(12)」(회계식)도 음수로 읽는다
    t = String(t).replace(/,(?=\d{3})/g, '').replace(/[\u2212\u2013\u2012\uFE63\uFF0D]/g, '-').replace(/^\s*\((\d+(?:\.\d+)?)\)\s*$/, '-$1');
    var m = t.match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null;
  }
  function rgba(c, a) {
    c = c.trim();
    var m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m) { var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')'; }
    m = c.match(/^rgba?\(([^)]+)\)/); if (m) return 'rgba(' + m[1].split(',').slice(0, 3).join(',') + ',' + a + ')';
    return c;
  }
  function readTable(box) {
    var t = box.querySelector('table.chart-data'); if (!t || !t.rows.length) return null;
    var rows = Array.prototype.slice.call(t.rows), cats = [], hlCols = [];
    Array.prototype.slice.call(rows[0].cells, 1).forEach(function (c, j) {   // <br> 은 축 이름 줄바꿈
      var ln = c.innerHTML.split(/<br\s*\/?>/i).map(function (h) { var d = document.createElement('div'); d.innerHTML = h; return d.textContent.trim(); }).filter(Boolean);
      cats.push(ln.length > 1 ? ln : (ln[0] || '')); if (c.classList.contains('hl')) hlCols.push(j);
    });
    return { cats: cats, hlCols: hlCols, series: rows.slice(1).map(function (r) {
      return { name: r.cells[0] ? r.cells[0].textContent.trim() : '', vals: Array.prototype.slice.call(r.cells, 1).map(function (c) { return numOf(c.textContent); }),
        hl: r.classList.contains('hl'), color: r.dataset.color, type: r.dataset.type, y2: r.dataset.axis === 'y2', dash: r.hasAttribute('data-dash'), nolabel: r.hasAttribute('data-nolabel') };
    }) };
  }
  function chartConfig(box) {
    var d = readTable(box); if (!d) return null;
    var type = box.dataset.type || 'bar', unit = box.dataset.unit || '', unit2 = box.dataset.unit2 || '';
    var dec = box.dataset.dec;   // 소수 자리: 지정이 없으면 표에 적힌 숫자 중 가장 긴 소수 자리 (58.0 이 58 로 줄지 않게)
    if (dec == null) { dec = 0; Array.prototype.forEach.call(box.querySelectorAll('table.chart-data td'), function (c) { var m = c.textContent.replace(/,/g, '').match(/\.(\d+)/); if (m) dec = Math.max(dec, m[1].length); }); }
    dec = +dec;
    var horiz = type === 'hbar', stacked = type === 'stack' || type === 'stack100', pct = type === 'stack100';
    var lineish = type === 'line' || type === 'area';
    var acc = cssv(box, '--acc'), ink = cssv(box, '--ink'), muted = cssv(box, '--muted'), line2 = cssv(box, '--line-2'), surface = cssv(box, '--surface');
    var accTint = cssv(box, '--acc-tint');
    var pal = ['--ink-2', '--ghost', '--pri', '--acc2', '--faint'].map(function (n) { return cssv(box, n); });
    var font = cssv(document.body, '--font') || 'sans-serif';
    function colorOf(key) { if (!key) return null; return /^(#|rgb)/.test(key) ? key : (cssv(box, '--' + key) || key); }
    function fmt(v, d) { d = d == null ? dec : d; return v == null ? '' : Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
    var anyHl = d.series.some(function (s) { return s.hl; }), k = 0;
    var labels = box.dataset.labels || (lineish ? 'hl+last' : (type === 'radar' ? 'none' : 'all'));
    var ds;
    if (type === 'scatter') {
      ds = [{ type: 'scatter', label: d.cats[1] || '', data: d.series.map(function (s) { return { x: s.vals[0], y: s.vals[1], name: s.name, hl: s.hl }; }),
        pointRadius: d.series.map(function (s) { return s.hl ? 11 : 8; }), pointHoverRadius: 12,
        pointBackgroundColor: d.series.map(function (s) { return colorOf(s.color) || (s.hl ? acc : pal[0]); }), pointBorderColor: surface, pointBorderWidth: 2 }];
    } else {
      var totals = d.cats.map(function (_, j) { return d.series.reduce(function (a, s) { return a + (s.vals[j] || 0); }, 0); });
      ds = d.series.map(function (s) {
        var c = colorOf(s.color) || (s.hl ? acc : pal[k++ % pal.length]);
        var st = s.type || (lineish ? 'line' : (type === 'radar' ? 'radar' : 'bar'));
        var vals = pct ? s.vals.map(function (v, j) { return totals[j] ? (v || 0) / totals[j] * 100 : 0; }) : s.vals;
        var o = { type: type === 'radar' ? undefined : st, label: s.name, data: vals, raw: s.vals, backgroundColor: c, borderColor: c, _hl: s.hl, _y2: s.y2, _nolabel: s.nolabel };
        if (!horiz && type !== 'radar') o.yAxisID = s.y2 ? 'y2' : 'y';
        if (st === 'line' || type === 'radar') {
          o.borderWidth = s.hl ? 5 : 3; o.pointRadius = s.hl ? 7 : 5; o.pointBackgroundColor = c; o.pointBorderColor = surface; o.pointBorderWidth = 2;
          o.tension = 0; o.order = 0; o.fill = type === 'area' || type === 'radar' ? 'origin' : false;
          if (type === 'area' || type === 'radar') o.backgroundColor = rgba(c, s.hl || !anyHl ? .2 : .08);
          if (s.dash) o.borderDash = [10, 8];
        } else { o.borderRadius = stacked ? 0 : 6; o.maxBarThickness = horiz ? 54 : 110; o.categoryPercentage = .72; o.barPercentage = .86; o.order = 1; }
        return o;
      });
    }
    var tick = { color: muted, font: { size: 17, weight: '600' } };
    var showVal = box.dataset.axis ? box.dataset.axis !== 'none' : (lineish || type === 'scatter');
    var scales;
    if (type === 'radar') {
      scales = { r: { beginAtZero: true, angleLines: { color: line2 }, grid: { color: line2 }, ticks: { display: false }, pointLabels: { color: ink, font: { size: 20, weight: '700' } } } };
    } else if (type === 'scatter') {
      var ax = function (t) { return { title: { display: !!t, text: t, color: muted, font: { size: 18, weight: '700' } }, grid: { color: line2 }, ticks: tick, border: { display: false } }; };
      scales = { x: ax(d.cats[0]), y: ax(d.cats[1]) };
    } else {
      var val = { beginAtZero: true, stacked: stacked, grid: { color: line2, display: showVal }, border: { display: false },
        ticks: { display: showVal, color: muted, font: tick.font, callback: function (v) { return fmt(v, Number.isInteger(v) ? 0 : dec) + (pct ? '%' : unit); } } };
      if (lineish && box.dataset.ymin) { val.beginAtZero = false; val.min = +box.dataset.ymin; }   // 막대는 언제나 0 에서
      if (box.dataset.ymax) val.max = +box.dataset.ymax;
      if (pct) val.max = 100;
      var cat = { stacked: stacked, offset: true, grid: { display: false }, border: { color: ink, width: 3 }, ticks: { display: box.dataset.catlabels !== 'none', color: ink, font: { size: 19, weight: '700' } } };
      scales = horiz ? { x: val, y: cat } : { x: cat, y: val };
      if (ds.some(function (o) { return o._y2; })) scales.y2 = { position: 'right', beginAtZero: true, grid: { display: false }, border: { display: false },
        ticks: { display: showVal, color: muted, font: tick.font, callback: function (v) { return fmt(v, Number.isInteger(v) ? 0 : dec) + unit2; } } };
    }
    var plugins = [{   // 범례 아래 여백 — 맨 위 값 라벨이 범례와 겹치지 않게
      id: 'legendGap', afterInit: function (ch) {
        if (!ch.legend || labels === 'none') return;
        var fit = ch.legend.fit; ch.legend.fit = function () { fit.call(this); this.height += 26; };
      } }, {   // 강조 구간 띠 (첫 행 th.hl)
      id: 'hlBand', beforeDatasetsDraw: function (ch) {
        if (!d.hlCols.length || type === 'scatter' || type === 'radar') return;
        var c = ch.ctx, a = ch.chartArea, sc = horiz ? ch.scales.y : ch.scales.x, w = (horiz ? a.height : a.width) / Math.max(1, d.cats.length);
        c.save(); c.fillStyle = accTint;
        d.hlCols.forEach(function (j) { var p = sc.getPixelForValue(j); horiz ? c.fillRect(a.left, p - w / 2, a.width, w) : c.fillRect(p - w / 2, a.top, w, a.height); });
        c.restore();
      } }, {   // 값 라벨 — 막대·점 옆에 직접
      id: 'valueLabels', afterDatasetsDraw: function (ch) {
        if (labels === 'none') return;
        var c = ch.ctx; c.save();
        ch.data.datasets.forEach(function (o, di) {
          var meta = ch.getDatasetMeta(di); if (meta.hidden || o._nolabel) return;
          meta.data.forEach(function (el, j) {
            var v = o.data[j]; if (v == null) return;
            if (type === 'scatter') {
              c.font = (v.hl ? '800 19px ' : '700 17px ') + font; c.fillStyle = v.hl ? acc : muted; c.textAlign = 'left'; c.textBaseline = 'middle';
              c.fillText(v.name, el.x + 16, el.y); return;
            }
            var isLine = (o.type === 'line');
            var last = j === o.data.length - 1;
            var on = labels === 'all' || (labels === 'hl' && o._hl) || (labels === 'last' && last) || (labels === 'hl+last' && (o._hl || (!anyHl && last) || (anyHl && last)));
            if (!on) return;
            var u = o._y2 ? unit2 : (pct ? '%' : unit), txt = fmt(v, pct && box.dataset.dec == null ? 0 : dec) + u;
            c.font = (o._hl ? '800 23px ' : '800 19px ') + font; c.fillStyle = o._hl ? acc : (isLine ? muted : ink);
            if (stacked && !isLine) {
              var h = Math.abs((horiz ? el.x - el.base : el.base - el.y)); if (h < 34) return;
              c.fillStyle = o._hl || o.backgroundColor === pal[0] ? '#fff' : ink; c.textAlign = 'center'; c.textBaseline = 'middle';
              horiz ? c.fillText(txt, (el.x + el.base) / 2, el.y) : c.fillText(txt, el.x, (el.y + el.base) / 2);
            } else if (horiz) { c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(txt, el.x + 10, el.y); }
            else { c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(txt, el.x, el.y - (isLine ? 14 : 8)); }
          });
        });
        c.restore();
      } }];
    return {
      type: type === 'scatter' ? 'scatter' : (type === 'radar' ? 'radar' : (lineish ? 'line' : 'bar')),
      data: { labels: type === 'scatter' ? [] : d.cats, datasets: ds },
      options: {
        indexAxis: horiz ? 'y' : 'x', responsive: true, maintainAspectRatio: false, animation: false,
        devicePixelRatio: Math.max(2, window.devicePixelRatio || 1),
        layout: { padding: { top: labels === 'none' ? 6 : 36, right: horiz ? 90 : (type === 'scatter' ? 120 : (lineish ? 48 : 16)), left: lineish && !showVal ? 48 : 0 } },   // 값 축이 없으면 좌우 같게 — 아래에 칸을 맞춰 붙일 수 있다
        font: { family: font }, scales: scales,
        plugins: { legend: { display: type !== 'scatter' && ds.length > 1, position: 'top', align: 'end',
            labels: { color: muted, font: { family: font, size: 17, weight: '700' }, usePointStyle: true, boxWidth: 12, boxHeight: 12, padding: 18 } },
          tooltip: { enabled: true, titleFont: { family: font }, bodyFont: { family: font } } }
      },
      plugins: plugins
    };
  }
  function drawChart(box) {
    if (!window.Chart) return;
    var cv = box.querySelector('.chart-cv canvas'); if (!cv) return;
    if (box._chart) { box._chart.destroy(); box._chart = null; }
    var cfg = chartConfig(box); if (cfg) box._chart = new Chart(cv, cfg);
  }
  function renderCharts(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('.chart'), function (b) { if (b._chart) b._chart.resize(); else drawChart(b); });
  }

  /* 편집 모드 (E) — 지금 장의 차트 표를 띄워 바로 고친다. 「HTML 저장」은 고친 숫자를 담은 덱 파일을 내려받는다. */
  function chartEdit(on) {
    var boxes = slides[cur] ? slides[cur].querySelectorAll('.chart') : [];
    if (on === undefined) on = !document.body.classList.contains('chart-edit');
    if (on && !boxes.length) return;
    document.body.classList.toggle('chart-edit', on);
    document.querySelectorAll('.chart').forEach(function (box) {
      var t = box.querySelector('table.chart-data'), panel = box.querySelector('.chart-panel');
      if (!t) return;
      var open = on && slides[cur].contains(box);
      Array.prototype.forEach.call(t.querySelectorAll('th, td'), function (c) { open ? c.setAttribute('contenteditable', 'true') : c.removeAttribute('contenteditable'); });
      if (open && !panel) {
        panel = document.createElement('div'); panel.className = 'chart-panel';
        panel.innerHTML = '<div class="chart-edit-bar"><span>숫자·이름을 고치면 바로 반영 · 강조는 행·열에 class="hl"</span><button type="button" data-act="save">HTML 저장</button><button type="button" data-act="close">닫기 (E)</button></div>';
        box.appendChild(panel); panel.appendChild(t);
      } else if (!open && panel) { box.appendChild(t); panel.remove(); }
    });
  }
  function saveHtml() {
    chartEdit(false);
    var doc = document.documentElement.cloneNode(true);
    function q(sel) { return Array.prototype.slice.call(doc.querySelectorAll(sel)); }
    q('.navbar, .zoom-sizer, svg.cb-line, .chart-panel').forEach(function (e) { e.remove(); });
    var b = doc.querySelector('body');
    b.classList.remove('zoomed', 'panning', 'nav-pin');
    q('.pgno[data-auto]').forEach(function (e) { e.remove(); });   // 엔진이 붙인 쪽 번호 · 목차 이동 표시는 열 때마다 다시 붙는다
    q('.toc-go').forEach(function (e) { e.classList.remove('toc-go'); e.removeAttribute('title'); });
    q('.chart-cv').forEach(function (e) { e.innerHTML = '<canvas></canvas>'; });
    q('[contenteditable]').forEach(function (e) { e.removeAttribute('contenteditable'); });
    q('.slide').forEach(function (s) { s.classList.remove('active', 'has-focus'); ['idx', 'steps', 'cur'].forEach(function (k) { delete s.dataset[k]; }); });
    q('[data-in], [data-only]').forEach(function (e) { e.classList.remove('hide'); });
    q('[data-focus]').forEach(function (e) { e.classList.remove('is-focus'); });
    var st = doc.querySelector('.stage'); if (st) st.removeAttribute('style');
    b.className = b.className.replace(/\b(mode-\w+|chart-edit)\b/g, '').trim(); b.removeAttribute('data-check');
    q('[class=""]').forEach(function (e) { e.removeAttribute('class'); });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['<!doctype html>\n' + doc.outerHTML], { type: 'text/html' }));
    a.download = decodeURIComponent(location.pathname.split('/').pop() || 'deck.html');
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  document.addEventListener('input', function (e) {
    var box = e.target.closest && e.target.closest('.chart'); if (box && e.target.closest('table.chart-data')) drawChart(box);
  });
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.chart-edit-bar button'); if (!btn) return;
    btn.dataset.act === 'save' ? saveHtml() : chartEdit(false);
  });

  var cur = 0, step = 0, nav = null, jump = '', jumpT = 0, navT = 0;
  function show(i, k) {
    cur = Math.max(0, Math.min(slides.length - 1, i));
    var max = +slides[cur].dataset.steps;
    step = k === 'last' ? max : Math.max(0, Math.min(max, k || 0));
    if (document.body.classList.contains('chart-edit')) chartEdit(false);
    slides.forEach(function (s, j) { s.classList.toggle('active', j === cur); });
    apply(slides[cur], step);
    renderCharts(slides[cur]);
    var h = '#' + (cur + 1) + (step ? '.' + step : '');
    if (location.hash !== h) history.replaceState(null, '', h);
    navText();
  }
  function next() { if (step < +slides[cur].dataset.steps) show(cur, step + 1); else if (cur < slides.length - 1) show(cur + 1, 0); }
  function prev() { if (step > 0) show(cur, step - 1); else if (cur > 0) show(cur - 1, 'last'); }
  var zoom = 1, sizer = null, deckEl = stage.parentElement;
  // 이동 막대 (+ 확대 배율 · 바로 이동 숫자). 마우스를 움직이면 나타났다가 사라지고, N 으로 고정.
  // 버튼은 body 의 data-nav="home toc prev next" 로 고른다 (new_deck.py --nav). 없으면 넷 다, "none" 이면 막대 없음.
  // toc(☰) = 첫 목차 장(.toc · .toc3 · .toc-side)으로. 목차 장이 없으면 빠진다.
  var tocIdx = -1;
  slides.forEach(function (s, j) { if (tocIdx < 0 && j > 0 && (s.classList.contains('toc-side') || s.querySelector('.toc, .toc3'))) tocIdx = j; });
  var NAV_BTN = { home: ['⌂', '처음으로 (Home)'], toc: ['☰', '목차로'], prev: ['‹', '이전 (←)'], next: ['›', '다음 (→)'] };
  function navList() {
    var v = (document.body.getAttribute('data-nav') || 'home toc prev next').toLowerCase();
    return ['home', 'toc', 'prev', 'next'].filter(function (k) { return new RegExp('\\b' + k + '\\b').test(v) && (k !== 'toc' || tocIdx >= 0); });
  }
  function makeNav() {
    var list = navList(); if (!list.length) return;
    nav = document.createElement('div'); nav.className = 'navbar';
    nav.innerHTML = list.map(function (k) { return '<button type="button" data-go="' + k + '" title="' + NAV_BTN[k][1] + (k === 'toc' ? ' (' + (tocIdx + 1) + '쪽)' : '') + '">' + NAV_BTN[k][0] + '</button>'; }).join('') + '<span class="nav-info"></span>';
    nav.addEventListener('click', function (e) {
      var g = e.target.closest('button'); if (!g) return;
      e.stopPropagation();
      ({ home: function () { show(0, 0); }, toc: function () { show(tocIdx, 0); }, prev: prev, next: next })[g.dataset.go]();
    });
    nav.addEventListener('mouseenter', function () { clearTimeout(navT); });
    nav.addEventListener('mouseleave', peekNav);
    document.body.appendChild(nav);
    try { if (localStorage.getItem('deck-nav-pin') === '1') document.body.classList.add('nav-pin'); } catch (e) {}
  }
  function peekNav() {
    if (!nav) return;
    nav.classList.add('show'); clearTimeout(navT);
    navT = setTimeout(function () { nav.classList.remove('show'); }, 2200);
  }
  function navText() {
    if (!nav) return;
    var max = +slides[cur].dataset.steps, info = [];
    if (jump) info.push('→ ' + jump + '쪽');
    else {
      if (max) info.push(step + '/' + max);
      if (zoom > 1.001) info.push(Math.round(zoom * 100) + '%');
    }
    nav.querySelector('.nav-info').textContent = info.join('  ·  ');
    nav.classList.toggle('has-info', info.length > 0);
    var off = { home: cur === 0 && step === 0, toc: cur === tocIdx, prev: cur === 0 && step === 0, next: cur === slides.length - 1 && step >= max };
    Array.prototype.forEach.call(nav.querySelectorAll('button'), function (g) { g.disabled = off[g.dataset.go]; });
  }
  function fit() {
    var iw = window.innerWidth, ih = window.innerHeight;
    var base = Math.min(iw / 1920, ih / 1080), sc = base * zoom, zoomed = zoom > 1.001;
    document.body.classList.toggle('zoomed', zoomed);
    if (zoomed) {
      // 창에 맞춘 크기보다 크게: 바깥 틀(.deck)을 스크롤로 열고, 판을 왼쪽 위 기준으로 키운다
      if (!sizer) { sizer = document.createElement('div'); sizer.className = 'zoom-sizer'; deckEl.appendChild(sizer); }
      var w = 1920 * sc, h = 1080 * sc;
      sizer.style.width = w + 'px'; sizer.style.height = h + 'px';
      stage.style.left = Math.max(0, (iw - w) / 2) + 'px'; stage.style.top = Math.max(0, (ih - h) / 2) + 'px';
      stage.style.transform = 'scale(' + sc + ')';
    } else {
      stage.style.left = ''; stage.style.top = '';
      stage.style.transform = 'translate(-50%, -50%) scale(' + sc + ')';
      deckEl.scrollLeft = 0; deckEl.scrollTop = 0;
    }
    if (nav) nav.style.setProperty('--nu', Math.max(0.6, base / 0.75));   // 이동 막대도 창에 맞춘 크기 기준 — 확대해도 커지지 않는다
  }
  var ZOOMS = [1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];   // 키로 오가는 확대 단계 (브라우저 확대와 비슷하게)
  function stepZoom(dir) {
    if (dir > 0) { for (var i = 0; i < ZOOMS.length; i++) if (ZOOMS[i] > zoom + 0.001) return ZOOMS[i]; return ZOOMS[ZOOMS.length - 1]; }
    for (var j = ZOOMS.length - 1; j >= 0; j--) if (ZOOMS[j] < zoom - 0.001) return ZOOMS[j]; return 1;
  }
  function setZoom(z, cx, cy) {   // cx·cy: 이 화면 좌표가 확대 뒤에도 같은 곳에 오게
    z = Math.max(1, Math.min(4, z));
    if (Math.abs(z - zoom) < 0.001) return;
    var iw = window.innerWidth, ih = window.innerHeight;
    if (cx == null) { cx = iw / 2; cy = ih / 2; }
    var r = stage.getBoundingClientRect();
    var fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
    zoom = z; fit(); navText();
    if (zoom > 1.001) {
      var r2 = stage.getBoundingClientRect();
      deckEl.scrollLeft += (r2.left + fx * r2.width) - cx;
      deckEl.scrollTop += (r2.top + fy * r2.height) - cy;
    }
  }
  function fromHash() {
    var m = location.hash.match(/^#(\d+)(?:\.(\d+))?/);
    show(m ? +m[1] - 1 : 0, m && m[2] ? +m[2] : 0);
  }

  /* L29 콤보 차트: 열마다 style="--l:값(0~100)" 을 읽어 꺾은선을 긋는다. 점(.cb-pt)은 CSS 가 같은 높이에 놓는다. */
  Array.prototype.forEach.call(document.querySelectorAll('.cb-plot'), function (p) {
    var cols = p.querySelectorAll('.cb-col'), n = cols.length, pts = [];
    Array.prototype.forEach.call(cols, function (c, i) {
      var l = parseFloat(c.style.getPropertyValue('--l'));
      if (!isNaN(l)) pts.push(((i + 0.5) * 100 / n).toFixed(2) + ',' + (100 - l).toFixed(2));
    });
    if (pts.length < 2) return;
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), pl = document.createElementNS(ns, 'polyline');
    svg.setAttribute('class', 'cb-line'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
    pl.setAttribute('points', pts.join(' ')); pl.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(pl); p.appendChild(svg);
  });

  if (mode === 'print' || mode === 'check') {
    slides.forEach(function (s) { apply(s, +s.dataset.steps); });
    renderCharts(document);
  } else {
    if (mode !== 'shot') {
      makeNav();
      window.addEventListener('mousemove', peekNav);
    }
    fit(); fromHash();
    window.addEventListener('resize', fit);
    window.addEventListener('hashchange', fromHash);
    // 브라우저 인쇄(⌘P): 모든 장을 펼친 상태로 차트를 그려 둔다
    window.addEventListener('beforeprint', function () { document.body.classList.add('mode-print'); slides.forEach(function (s) { apply(s, +s.dataset.steps); }); renderCharts(document); });
    window.addEventListener('afterprint', function () { document.body.classList.remove('mode-print'); apply(slides[cur], step); renderCharts(slides[cur]); });
    document.addEventListener('keydown', function (e) {
      if (e.target.closest && e.target.closest('[contenteditable], input, textarea')) { if (e.key === 'Escape') e.target.blur(); return; }   // 표 편집 중
      var k = e.key, c = e.code || '';
      if (/^(Digit|Numpad)[0-9]$/.test(c)) k = c.slice(-1);   // 한글 입력 상태에서도 숫자 · E · N · F · P 가 듣게 실제 키 위치로 읽는다
      else if (/^Key[ENFP]$/.test(c)) k = c.slice(-1).toLowerCase();
      if (!e.altKey && (k === '=' || k === '+' || k === '-' || k === '_' || (k === '0' && (e.metaKey || e.ctrlKey)))) {   // 확대 · 축소 · 원래대로 (브라우저 확대 대신 덱이 키운다)
        e.preventDefault(); setZoom(k === '0' ? 1 : stepZoom((k === '-' || k === '_') ? -1 : 1)); return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (k === 'e' || k === 'E') { chartEdit(); return; }
      if (k === 'n' || k === 'N') { var on = document.body.classList.toggle('nav-pin'); try { localStorage.setItem('deck-nav-pin', on ? '1' : '0'); } catch (x) {} if (!on) peekNav(); return; }
      if (/^[0-9]$/.test(k)) { jump = (jump + k).slice(-3); clearTimeout(jumpT); jumpT = setTimeout(function () { jump = ''; navText(); }, 2500); peekNav(); navText(); return; }
      if (k === 'Enter' && jump) { e.preventDefault(); var n = +jump; jump = ''; clearTimeout(jumpT); if (n >= 1) show(Math.min(n, slides.length) - 1, 0); else navText(); return; }
      if (k === 'Escape' && jump) { jump = ''; navText(); return; }
      if (jump && k !== 'Enter') { jump = ''; clearTimeout(jumpT); navText(); }   // 쪽 번호를 치다가 다른 키로 넘기면 입력을 버린다
      if (k === 'ArrowRight' || k === ' ' || k === 'PageDown' || k === 'Enter' || k === 'ArrowDown') { e.preventDefault(); next(); }
      else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'ArrowUp') { e.preventDefault(); prev(); }
      else if (k === 'Home') show(0, 0);
      else if (k === 'End') show(slides.length - 1, 'last');
      else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
      else if (k === 'p' || k === 'P') { location.search = '?mode=print'; }
    });
    // 목차 줄(.toc-row · .toc3 열)을 누르면 그 파트 첫 장으로. 쪽 범위의 첫 숫자를 읽고, 바로 앞 장이 섹션 장이면 그 섹션 장으로 간다. data-go="쪽" 이 있으면 그 쪽.
    function tocGo(row) {
      var n = +row.dataset.go;
      if (!n) { var pg = row.querySelector('.toc-pages, .pg'), m = pg && pg.textContent.match(/\d+/); n = m ? +m[0] : 0; }
      if (n < 1 || n > slides.length) return -1;
      var i = n - 1, own = slides.indexOf(row.closest('.slide'));
      if (!row.dataset.go && i > 0 && i - 1 !== own && slides[i - 1].classList.contains('section')) i--;
      return i;
    }
    Array.prototype.forEach.call(document.querySelectorAll('.toc-row, .toc3 > div'), function (r) {
      var i = tocGo(r); if (i >= 0) { r.classList.add('toc-go'); r.title = (i + 1) + '쪽으로'; }
    });
    var drag = null, dragged = false;
    deckEl.addEventListener('pointerdown', function (e) {
      if (zoom <= 1.001 || e.button !== 0 || (e.target.closest && e.target.closest('a,button,input,select,textarea,[contenteditable],.chart-panel'))) return;
      drag = { x: e.clientX, y: e.clientY, l: deckEl.scrollLeft, t: deckEl.scrollTop }; dragged = false;
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!dragged && Math.abs(dx) + Math.abs(dy) > 4) { dragged = true; document.body.classList.add('panning'); }
      if (dragged) { deckEl.scrollLeft = drag.l - dx; deckEl.scrollTop = drag.t - dy; }
    });
    window.addEventListener('pointerup', function () { drag = null; document.body.classList.remove('panning'); });
    window.addEventListener('wheel', function (e) {   // 트랙패드 핀치 · Ctrl+휠 = 확대 (브라우저 확대 대신)
      if (!e.ctrlKey) return;
      e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    }, { passive: false });
    document.addEventListener('click', function (e) {
      if (zoom > 1.001 || dragged) { dragged = false; return; }   // 확대 중에는 클릭으로 넘기지 않는다 (끌어서 보는 중)
      if (e.target.closest('a,button,input,select,textarea,summary,[contenteditable],.chart-panel')) return;
      if (document.body.classList.contains('chart-edit')) return;   // 편집 중에는 클릭으로 넘기지 않는다
      var row = e.target.closest('.toc-row.toc-go, .toc3 > div.toc-go');
      if (row) { show(tocGo(row), 0); return; }
      (e.clientX < window.innerWidth * 0.25) ? prev() : next();
    });
  }
  // 글꼴이 늦게 오면 차트 글자를 다시 그린다 (캔버스는 글꼴이 바뀌어도 저절로 안 바뀜)
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
    Array.prototype.forEach.call(document.querySelectorAll('.chart'), function (b) { if (b._chart) drawChart(b); });
  });

  /* 차트 검사: 그림이 숫자와 맞는가 — 막대 길이·높이 ∝ 값(0에서 시작), 조각 합 100%, 변화율 계산, 콤보 점 높이 ∝ 값 */
  function ownNum(el) {   // 요소의 직접 글자(자식 <small> 제외)에서 첫 숫자
    if (!el) return NaN;
    var t = ''; Array.prototype.forEach.call(el.childNodes, function (n) { if (n.nodeType === 3) t += n.textContent; });
    if (!t.trim()) t = el.textContent;
    var m = t.replace(/,(?=\d{3})/g, '').match(/\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
  }
  function cssNum(el, name) { return el ? parseFloat(el.style.getPropertyValue(name)) : NaN; }
  function scaleCheck(items, tol, warn, label) {   // items: [{v: 그린 크기, val: 적힌 값, name}] — 가장 큰 값 기준 비율이 맞는가
    items = items.filter(function (x) { return !isNaN(x.v) && !isNaN(x.val); });
    if (items.length < 2) return;
    var top = items.reduce(function (a, b) { return b.val > a.val ? b : a; });
    if (!top.val) return;
    items.forEach(function (x) {
      var exp = x.val / top.val * top.v;
      if (Math.abs(x.v - exp) > tol) warn('warn', label + ' 「' + x.name + '」 크기가 값과 비례하지 않음 — 값 ' + x.val + ' 이면 약 ' + Math.round(exp) + ' (지금 ' + x.v + ')');
    });
  }
  function chartCheck(s, warn) {
    s.querySelectorAll('.hbar').forEach(function (h) {   // L20 가로 막대 (막대 묶음 .hbar 하나가 한 척도)
      scaleCheck(Array.prototype.map.call(h.querySelectorAll('.hbar-tr'), function (tr) {
        var row = tr.closest('.hbar-row'), lab = row && row.querySelector('.hbar-lab');
        return { v: cssNum(tr, '--v'), val: ownNum(tr.querySelector('.hbar-v')), name: lab && lab.firstChild ? lab.firstChild.textContent.trim().slice(0, 14) : '' };
      }), 3, warn, '가로 막대');
    });
    s.querySelectorAll('.vb-plot').forEach(function (p) {   // L27 세로 막대 (한 그림이 한 척도)
      scaleCheck(Array.prototype.map.call(p.querySelectorAll('.vb-col'), function (c) {
        return { v: cssNum(c.querySelector('.vb-bar'), '--v'), val: ownNum(c.querySelector('.vb-v')), name: ownNum(c.querySelector('.vb-v')) + '' };
      }), 3, warn, '세로 막대');
      p.querySelectorAll('.vb-d').forEach(function (d) {    // 변화율 = (뒤 − 앞) / 앞
        var a = d.previousElementSibling, b = d.nextElementSibling;
        var x = ownNum(a && a.querySelector('.vb-v')), y = ownNum(b && b.querySelector('.vb-v')), shown = ownNum(d.querySelector('span'));
        if (isNaN(x) || isNaN(y) || isNaN(shown) || !x) return;
        var real = Math.abs(y - x) / x * 100;
        if (Math.abs(real - shown) > 1) warn('warn', '변화율 「' + shown + '%」가 계산과 다름 — ' + x + ' → ' + y + ' 는 ' + real.toFixed(1) + '%');
        if ((d.classList.contains('dn') && y > x) || (d.classList.contains('up') && y < x)) warn('warn', '변화율 방향(▲▼)이 반대 — ' + x + ' → ' + y);
      });
    });
    s.querySelectorAll('.dd-col').forEach(function (c) {    // L28 비중 분해: 조각 합 100, 적힌 % = 높이
      var sum = 0;
      c.querySelectorAll('.dd-seg').forEach(function (g) {
        var p = cssNum(g, '--p'), t = ownNum(g.querySelector('.b')); sum += isNaN(p) ? 0 : p;
        if (!isNaN(p) && !isNaN(t) && Math.abs(p - t) > 0.6) warn('warn', '비중 조각 「' + t + '%」의 높이(--p:' + p + ')가 다름');
      });
      if (Math.abs(sum - 100) > 1.5) warn('warn', '비중 조각 합이 100 이 아님 (' + Math.round(sum * 10) / 10 + ')');
    });
    s.querySelectorAll('.sbar-bar').forEach(function (b) {  // L21 누적 막대: 조각 너비 합 100
      var sum = 0, n = 0;
      Array.prototype.forEach.call(b.children, function (k) { var w = parseFloat(k.style.width); if (!isNaN(w)) { sum += w; n++; } });
      if (n && Math.abs(sum - 100) > 1.5) warn('warn', '누적 막대 조각 너비 합이 100% 가 아님 (' + Math.round(sum * 10) / 10 + '%)');
    });
    s.querySelectorAll('.cb-plot').forEach(function (p) {   // L29 콤보: 막대·점 높이가 각각 값에 비례
      var cols = Array.prototype.slice.call(p.querySelectorAll('.cb-col'));
      scaleCheck(cols.map(function (c) { var l = c.querySelector('.cb-lab .c'); return { v: cssNum(c, '--b'), val: ownNum(c.querySelector('.cb-lab .v')), name: l ? l.textContent : '' }; }), 2.5, warn, '콤보 막대');
      scaleCheck(cols.map(function (c) { var l = c.querySelector('.cb-lab .c'); return { v: cssNum(c, '--l'), val: ownNum(c.querySelector('.cb-pt span')), name: l ? l.textContent : '' }; }), 2.5, warn, '콤보 꺾은선 점');
    });
  }

  /* 자가검사: 쪽마다 넘침·여백 침범·제목 줄 수를 잰다. ?mode=check 에서 body[data-check] 에 JSON 으로 남긴다. */
  // 표지 · 목차 · 섹션 · 끝 장 — 헤드라인 검사에서 뺀다 (진한 바탕 본문 장 L08 은 검사한다)
  function isFrame(s) { return /\b(cover|section|end|toc-side)\b/.test(s.className) || !!s.querySelector('.toc, .toc3'); }
  /* 마감 검사 (drawing.md 「마감 다듬기」): 거의 맞는 가장자리 · 외톨이 줄 · 같은 역할 다른 글자 크기 */
  function finishCheck(s, add) {
    var hidden = function (e) { return e.closest('.hide, svg, .chart, .hl-swap'); };
    var painted = function (c) { var bg = c.backgroundColor; return (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') || (parseFloat(c.borderTopWidth) || 0) > 0 || (parseFloat(c.borderLeftWidth) || 0) > 0; };
    var bodyEl = s.querySelector('.body') || s;
    // 1) 나란한 상자의 위 · 아래 가장자리가 2~16px 차이로 어긋남 — 같은 상자 안(또는 둘 다 맨 바깥)의 상자끼리만 비교
    var boxes = [];
    bodyEl.querySelectorAll('*').forEach(function (e) {
      if (hidden(e)) return;
      var c = getComputedStyle(e); if (c.position === 'absolute' || c.position === 'fixed' || c.display === 'inline' || !painted(c)) return;
      var r = e.getBoundingClientRect(); if (r.width < 120 || r.height < 56) return;
      var host = null;
      for (var p = e.parentElement; p && p !== bodyEl.parentElement; p = p.parentElement) { if (p !== bodyEl && painted(getComputedStyle(p))) { host = p; break; } }
      boxes.push({ e: e, r: r, host: host });
    });
    var miss = [];
    boxes.forEach(function (a, ai) {
      boxes.slice(ai + 1).forEach(function (b) {
        if (a.host !== b.host || a.e.contains(b.e) || b.e.contains(a.e)) return;
        var side = a.r.right <= b.r.left + 4 || b.r.right <= a.r.left + 4;
        var overlapV = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 20;
        if (!side || !overlapV) return;
        if (Math.min(a.r.height, b.r.height) / Math.max(a.r.height, b.r.height) < 0.5) return;   // 여러 줄을 묶는 큰 상자와 한 줄 상자는 비교하지 않는다
        [['top', '위'], ['bottom', '아래']].forEach(function (k) {
          var d = Math.abs(a.r[k[0]] - b.r[k[0]]);
          if (d > 2 && d <= 16) miss.push(k[1] + ' ' + Math.round(d) + 'px 「' + a.e.textContent.trim().slice(0, 8) + '」·「' + b.e.textContent.trim().slice(0, 8) + '」');
        });
      });
    });
    if (miss.length) add('warn', '나란한 상자 가장자리가 조금 어긋남 (' + miss.length + '곳) — 같은 종류의 나란한 상자면 한 격자에 넣어 선을 맞출 것: ' + miss[0]);
    // 2) 외톨이 줄 — 문단 마지막 줄에 두세 글자만 남음
    bodyEl.querySelectorAll('*').forEach(function (e) {
      if (hidden(e)) return;
      var c = getComputedStyle(e); if (c.display === 'inline' || c.position === 'absolute') return;
      var kids = e.children, ok = true;
      for (var k = 0; k < kids.length; k++) { var kd = getComputedStyle(kids[k]).display; if (kd !== 'inline' && kids[k].tagName !== 'BR') { ok = false; break; } }
      var txt = e.textContent.trim(); if (!ok || txt.length < 10 || e.querySelector('br')) return;   // <br> 로 일부러 나눈 줄은 뺀다
      var rg = document.createRange(); rg.selectNodeContents(e);
      var rects = Array.prototype.filter.call(rg.getClientRects(), function (q) { return q.width > 0.5; });
      if (rects.length < 2) return;
      var fs = parseFloat(c.fontSize) || 16, lines = [];
      rects.forEach(function (q) {
        var L = lines.filter(function (l) { return Math.abs(l.top - q.top) < fs * 0.6; })[0];
        if (L) { L.l = Math.min(L.l, q.left); L.r = Math.max(L.r, q.right); } else lines.push({ top: q.top, l: q.left, r: q.right });
      });
      if (lines.length < 2) return;
      lines.sort(function (x, y) { return x.top - y.top; });
      var last = lines[lines.length - 1];
      if (last.r - last.l < fs * 3.2) add('warn', '마지막 줄에 한두 단어만 남음 — 글자 크기 · 너비 · 자간을 조정할 것: 「…' + txt.slice(-10) + '」');
    });
    // 3) 같은 역할(같은 태그 · 같은 class)인데 글자 크기가 다름
    var groups = {};
    bodyEl.querySelectorAll('li, p, [class]').forEach(function (e) {
      if (hidden(e) || e.closest('table') || !e.textContent.trim()) return;
      if (e.tagName !== 'LI' && e.tagName !== 'P' && !e.className) return;
      var direct = Array.prototype.some.call(e.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
      if (!direct) return;
      // 역할 = class 있는 조상 + 자기 태그 · class (「.card .t」와 「.kpi .t」는 다른 역할)
      // class 는 모두 쓴다 — .on · .big 같은 꾸밈 class 가 붙은 것은 일부러 다르게 한 것으로 본다. 조상은 class 있는 것 둘까지 (「.yb-top .hd」 ≠ 「.yb-box .hd」)
      var cls = function (x) { return x.className.trim().split(/\s+/).sort().join('.'); };
      var ak = '', found = 0;
      for (var anc = e.parentElement; anc && anc !== bodyEl && found < 2; anc = anc.parentElement)
        if (typeof anc.className === 'string' && anc.className.trim()) { ak = cls(anc) + ' ' + ak; found++; }
      var key = ak + e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + cls(e) : '');
      var fs = Math.round(parseFloat(getComputedStyle(e).fontSize));
      (groups[key] = groups[key] || {})[fs] = (groups[key][fs] || 0) + 1;
    });
    Object.keys(groups).forEach(function (k) {
      var sizes = Object.keys(groups[k]).map(Number).sort(function (a, b) { return a - b; });
      if (sizes.length > 1 && sizes[sizes.length - 1] - sizes[0] >= 1) add('warn', '같은 역할 글자 크기가 다름 (' + k + ': ' + sizes.join(' · ') + 'px) — 한 크기로 맞출 것');
    });
  }
  window.deckCheck = function () {
    var out = { slides: slides.length, issues: [] };
    function add(i, level, msg) { out.issues.push({ slide: i + 1, level: level, msg: msg }); }
    if (document.querySelector('.slide .chart') && !window.Chart) out.issues.push({ slide: 0, level: 'error', msg: '차트(.chart)가 있는데 Chart.js 가 덱에 없음 — new_deck.py <덱> --refresh 를 돌릴 것' });
    slides.forEach(function (s, i) {
      s.querySelectorAll('.chart').forEach(function (b) {
        var t = b.querySelector('table.chart-data');
        if (!t) { add(i, 'error', '차트에 데이터 표(table.chart-data)가 없음'); return; }
        if (!b.querySelector('.chart-cv canvas')) add(i, 'error', '차트에 그림 자리(.chart-cv > canvas)가 없음');
        var bad = Array.prototype.filter.call(t.querySelectorAll('td'), function (c) { return c.textContent.trim() && numOf(c.textContent) === null; });
        if (bad.length) add(i, 'warn', '차트 표에 숫자가 아닌 값: ' + bad[0].textContent.trim().slice(0, 12));
        if (/^(bar|hbar|stack)$/.test(b.dataset.type || 'bar') && b.dataset.ymin && +b.dataset.ymin !== 0) add(i, 'warn', '막대 차트는 0 에서 시작해야 함 — data-ymin 을 지울 것');
        if (b.dataset.type === 'scatter' || b.dataset.type === 'radar') return;
        if (b._chart && b._chart.data.datasets.some(function (o) { return o.data.length !== t.rows[0].cells.length - 1; })) add(i, 'warn', '차트 표의 행마다 칸 수가 가로축 수와 다름');
      });
    });
    slides.forEach(function (s, i) {
      // 구조: 슬라이드가 .stage 밖으로 빠졌거나 다른 슬라이드 안에 들어감 = 닫는 태그가 하나 많거나 적음.
      // 1920 창에서는 티가 안 나지만 작은 창에서 그 뒤 장들이 확대돼 보인다.
      if (!s.closest('.stage')) add(i, 'error', '슬라이드가 화면 맞춤 영역(.stage) 밖에 있음 — 바로 앞 장에 닫는 </div> 가 하나 많음');
      if (s.parentElement && s.parentElement.closest('.slide')) add(i, 'error', '다른 슬라이드 안에 들어가 있음 — 앞 장에 닫는 태그가 빠짐');
      var r = s.getBoundingClientRect();
      var safeB = r.bottom - 60, safeR = r.right - 60;
      if (s.scrollHeight > s.clientHeight + 2) add(i, 'error', '세로 넘침 ' + (s.scrollHeight - s.clientHeight) + 'px');
      if (s.scrollWidth > s.clientWidth + 2) add(i, 'error', '가로 넘침 ' + (s.scrollWidth - s.clientWidth) + 'px');
      s.querySelectorAll('.headline, .ab-msg').forEach(function (h) {
        var lh = parseFloat(getComputedStyle(h).lineHeight) || 70;
        var lines = Math.round(h.getBoundingClientRect().height / lh);
        if (h.closest('.lt-l')) { if (lines >= 5) add(i, 'warn', '왼쪽 큰 제목이 ' + lines + '줄 — 4줄 이내로'); return; }   // L35 는 여러 줄이 기본
        if (lines >= 3) add(i, 'error', '헤드라인 ' + lines + '줄: ' + h.textContent.trim().slice(0, 24));
        else if (lines === 2 && !h.hasAttribute('data-2line')) add(i, 'warn', '헤드라인 2줄 (한 줄로 줄이거나 data-2line 표시): ' + h.textContent.trim().slice(0, 24));
      });
      s.querySelectorAll('*').forEach(function (e) {
        if (e.classList.contains('pgno') || e.classList.contains('src') || e.closest('.hide')) return;
        var cs = getComputedStyle(e);
        if (cs.position === 'absolute' && !e.closest('.body')) return;
        var b = e.getBoundingClientRect();
        if (!b.width || !b.height) return;
        if (b.bottom > safeB + 1 && e.children.length === 0 && e.textContent.trim()) add(i, 'error', '하단 여백 침범: ' + e.textContent.trim().slice(0, 20));
        if (b.right > safeR + 1 && e.children.length === 0 && e.textContent.trim()) add(i, 'error', '오른쪽 여백 침범: ' + e.textContent.trim().slice(0, 20));
        if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden') && e.scrollWidth > e.clientWidth + 2 && e.textContent.trim())
          add(i, 'warn', '잘린 내용: ' + e.textContent.trim().slice(0, 20));
      });
      // 세로로 잘린 내용 — overflow:hidden 상자 안에서 내용이 아래로 넘침 (flex 로 눌린 카드에서 흔함)
      s.querySelectorAll('*').forEach(function (e) {
        if (e.closest('.hide')) return;
        var cs = getComputedStyle(e);
        if ((cs.overflow === 'hidden' || cs.overflowY === 'hidden') && e.scrollHeight > e.clientHeight + 3 && e.clientHeight > 0 && e.textContent.trim())
          add(i, 'error', '세로로 잘린 내용 ' + (e.scrollHeight - e.clientHeight) + 'px: ' + e.textContent.trim().slice(0, 20));
      });
      // 박스 밖으로 삐져나온 글자 — 가장 가까운 배경·테두리 있는 상자를 기준으로 잰다
      function boxOf(e) {
        for (var p = e.parentElement; p && p !== s; p = p.parentElement) {
          var c = getComputedStyle(p);
          if (c.position === 'absolute' || c.position === 'fixed') return null;
          var bg = c.backgroundColor, bw = parseFloat(c.borderTopWidth) || 0;
          if ((bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') || bw > 0) return p;
        }
        return null;
      }
      s.querySelectorAll('*').forEach(function (e) {
        if (e.children.length || !e.textContent.trim() || e.closest('.hide')) return;
        var c = getComputedStyle(e); if (c.position === 'absolute' || c.position === 'fixed') return;
        var bx = boxOf(e); if (!bx) return;
        var a = e.getBoundingClientRect(), b = bx.getBoundingClientRect();
        if (a.bottom > b.bottom + 2 || a.right > b.right + 2) add(i, 'warn', '상자 밖으로 삐져나온 글자: ' + e.textContent.trim().slice(0, 20));
      });
      // 헤드라인 숫자가 본문에 있는가 — 헤드라인에 쓴 숫자는 본문에서 바로 보여야 한다
      var heads = Array.prototype.filter.call(s.querySelectorAll('.headline, .ab-msg'), function (h) { return !h.classList.contains('hide'); });
      if (heads.length && !isFrame(s)) {
        var htxt = heads.map(function (h) {   // 장 번호 배지(.hd-no)는 숫자 검사에서 뺀다
          var c = h.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('.hd-no'), function (x) { x.remove(); }); return c.textContent;
        }).join(' ');
        var btxt = '', tw = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
        while (tw.nextNode()) {
          var pe = tw.currentNode.parentElement;
          if (!pe || pe.closest('.headline') || pe.closest('.ab-msg') || pe.closest('.src') || pe.closest('.pgno')) continue;
          btxt += ' ' + tw.currentNode.textContent;
        }
        btxt = btxt.replace(/,(?=\d{3})/g, '');
        // 연도(’27년, 2026년)·기간(2년 만에)은 빼고 잰다
        (htxt.replace(/,(?=\d{3})/g, '').replace(/[‘’']\d{2}(?=\D|$)/g, ' ').replace(/\d+(?=\s*년)/g, ' ').match(/\d+(?:\.\d+)?/g) || []).forEach(function (n) {
          var re = new RegExp('(^|[^\\d.])' + n.replace('.', '\\.') + '(?![\\d])');   // 「2배를 넘었다」처럼 본문 2.4 · 2.6 을 가리키는 헤드라인도 통과시킨다
          if (!re.test(btxt)) add(i, 'warn', '헤드라인 숫자 「' + n + '」가 본문에 없음 — 본문에서 바로 보이게 하거나 헤드라인을 고칠 것');
        });
      }
      chartCheck(s, function (lv, m) { add(i, lv, m); });
      // 본문 아래쪽이 크게 빔 — 빈 공간은 없애거나, 생기면 위아래 같은 크기로
      if (!s.classList.contains('dark')) {
        var lowest = 0, topMost = 1e9, bodyEl = s.querySelector('.body');
        s.querySelectorAll('*').forEach(function (e) {
          if (e.closest('.hide') || e.classList.contains('pgno') || e.classList.contains('src') || e.closest('.src')) return;
          var rr = e.getBoundingClientRect(); if (!rr.height || !rr.width) return;
          var cs2 = getComputedStyle(e); if (cs2.visibility === 'hidden') return;
          lowest = Math.max(lowest, rr.bottom);
          if (!bodyEl || bodyEl.contains(e)) topMost = Math.min(topMost, rr.top);   // 본문 상자가 없는 장(L34 등)은 장 전체 기준
        });
        var floor = r.bottom - 80, gap = floor - lowest;
        var bt = bodyEl ? bodyEl.getBoundingClientRect().top : r.top + parseFloat(getComputedStyle(s).paddingTop), topGap = topMost < 1e9 ? topMost - bt : 0;
        if (gap > 110 && gap > topGap + 80) add(i, 'warn', '아래쪽 빈 공간 ' + Math.round(gap) + 'px — 내용을 채우거나 위아래 여백을 맞출 것');
      }
      // 대부분 비어 있는 카드 — 높이 260px 이상인데 내용이 위쪽 45% 안에 몰려 있음
      s.querySelectorAll('.card, .panel, .pillar, .kpi, .hf-step').forEach(function (e) {
        if (e.closest('.hide')) return;
        var b = e.getBoundingClientRect(); if (b.height < 260) return;
        var top = b.bottom, bot = b.top;
        Array.prototype.forEach.call(e.querySelectorAll('*'), function (k) {
          if (k.children.length || !(k.textContent.trim() || k.tagName === 'IMG' || k.tagName === 'svg')) return;
          var r = k.getBoundingClientRect(); if (!r.height) return;
          top = Math.min(top, r.top); bot = Math.max(bot, r.bottom);
        });
        var used = bot > top ? (bot - top) / b.height : 0;
        if (used < 0.45) add(i, 'warn', '카드 대부분이 비어 있음 (내용 ' + Math.round(used * 100) + '%): ' + e.textContent.trim().slice(0, 16));
      });
      s.querySelectorAll('.chip, .pill, .tag, .badge, .callout, .ms .l').forEach(function (e) {
        if (e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * 2.6) add(i, 'warn', '라벨 줄바꿈: ' + e.textContent.trim().slice(0, 16));
      });
      if (!isFrame(s)) finishCheck(s, function (lv, m) { add(i, lv, m); });
    });
    // 아이브로우(목차 위치 줄) — 본문 장에 넣었다면 모든 본문 장에 · 「01 / 02」 같은 분수 숫자 금지
    var body = slides.filter(function (s) { return !isFrame(s) && s.querySelector('.headline, .ab-msg'); });
    var withEb = body.filter(function (s) { return s.querySelector('.eyebrow'); });
    if (withEb.length && withEb.length < body.length) body.forEach(function (s) {
      if (!s.querySelector('.eyebrow, .progress')) add(slides.indexOf(s), 'warn', '아이브로우(목차 위치 줄)가 이 장에만 없음 — 본문 장은 모두 넣거나 모두 빼기');
    });
    withEb.forEach(function (s) {
      var t = s.querySelector('.eyebrow').textContent;
      var fr = t.match(/(^|[^\d])(0\d\s*\/\s*0?\d|\d{1,2}\s+\/\s+\d{1,2})(?!\d)/);   // 「01 / 03」만 — 날짜 「10/28」은 뺀다
      if (fr) add(slides.indexOf(s), 'warn', '아이브로우에 분수 숫자(「' + fr[2] + '」) — 무엇의 몇 번째인지 말로 쓸 것');
    });
    // 헤드라인 문체 — body data-tone: polite(기본, ~습니다) · plain(개조식, ~했음 · ~할 예정임). 덱 안에서 섞지 않는다.
    var tone = document.body.getAttribute('data-tone') === 'plain' ? 'plain' : 'polite';
    body.forEach(function (s) {
      s.querySelectorAll('.headline, .ab-msg').forEach(function (h) {
        var t = h.textContent.replace(/[\s.!?'"」』)\]*※¹²³”’]+$/, '');
        if (!t) return;
        var polite = /(니다|니까|요)$/.test(t);
        if (tone === 'polite' && !polite) add(slides.indexOf(s), 'warn', '헤드라인 문체가 다름 — 이 덱은 「~습니다」체 (지금 「…' + t.slice(-8) + '」)');
        if (tone === 'plain' && polite) add(slides.indexOf(s), 'warn', '헤드라인 문체가 다름 — 이 덱은 개조식 「~했음 · ~할 예정임」 (지금 「…' + t.slice(-8) + '」)');
      });
    });
    // 빈칸 — 목차만 받아 먼저 만든 뼈대 덱에서 자료를 기다리는 자리. .tbd 또는 글자 [ ] · [확인 필요 …]
    slides.forEach(function (s, i) {
      var c = s.cloneNode(true);
      var n = c.querySelectorAll('.tbd').length;
      c.querySelectorAll('.tbd').forEach(function (e) { e.remove(); });
      var m = c.textContent.match(/(^|[^\w\]])\[\s+\](?!\s*=)|\[\s*확인\s*필요[^\]]*\]|【\s*】/g);
      n += m ? m.length : 0;
      if (n) add(i, 'warn', '빈칸 ' + n + '곳 — 자료를 받아 채울 것');
    });
    // 같은 메시지 중복 제거
    var seen = {};
    out.issues = out.issues.filter(function (x) { var k = x.slide + '|' + x.msg; if (seen[k]) return false; seen[k] = 1; return true; });
    return out;
  };
  if (mode === 'check') {
    var run = function () { document.body.setAttribute('data-check', JSON.stringify(window.deckCheck())); };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { setTimeout(run, 300); });
  }
})();
