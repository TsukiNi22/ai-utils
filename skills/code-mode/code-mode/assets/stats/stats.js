// The stats page of codemode: reads the data audit.py wrote in #stats-data and draws the period chosen (tiles, bars, day
// charts, tables). Every number comes from audit.py (tokens estimated from characters); nothing is fetched.
(function () {
  'use strict';
  var node = document.getElementById('stats-data');
  var payload = null;
  try { payload = JSON.parse(node.textContent); } catch (e) { payload = null; }
  var main = document.querySelector('main');
  if (!payload || !payload.periods) {
    var box = document.createElement('div');
    box.className = 'callout warn';
    box.textContent = 'No data in this page: write it again with codemode.py stats --format html.';
    main.insertBefore(box, main.querySelector('section'));
    return;
  }
  var current = payload.periods[payload.selected] ? payload.selected : Object.keys(payload.periods)[0];
  var SVGNS = 'http://www.w3.org/2000/svg';

  // ---------- Numbers ----------
  function fmt(tokens) {
    var size = Math.abs(tokens), sign = tokens < 0 ? '-' : '';
    if (size >= 1e6) return sign + (size / 1e6).toFixed(2) + 'M';
    return size >= 1000 ? sign + (size / 1000).toFixed(1) + 'k' : sign + Math.round(size);
  }
  function count(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
  function usd(value) { return '$' + (Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(2)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function when(t) {
    var d = new Date(t * 1000);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function nice(max) { // 1, 2 or 5 times a power of ten, over max
    var power = Math.pow(10, Math.floor(Math.log10(Math.max(max, 1))));
    var steps = [1, 2, 5, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * power >= max) return steps[i] * power;
    return 10 * power;
  }
  function withMode(row) { return row.code + row.returned + row.single_out + row.direct_chars - row.cut_chars; }
  function withoutMode(row) { return row.raw + row.sent + row.single_raw + row.direct_chars; }

  // ---------- Elements ----------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function svgEl(tag, attrs, text) {
    var e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function clear(id) { var e = document.getElementById(id); while (e.firstChild) e.removeChild(e.firstChild); return e; }

  // ---------- Tiles and bars ----------
  function kpis(t) {
    var box = clear('kpis');
    [['Tokens saved', fmt(t.saved), t.share.toFixed(0) + '% of the MCP traffic', t.saved >= 0 ? 'good' : 'bad'],
     ['At API prices', usd(t.usd), 'Opus 5.5 prices, an estimate', ''],
     ['Scripts', count(t.runs, 'run'), count(t.calls, 'tool call') + ', ' + fmt(t.code + t.returned) + ' tokens in the context', ''],
     ['Single calls', String(t.single), fmt(t.single_raw) + ' of results returned as ' + fmt(t.single_out), ''],
     ['Direct MCP calls', String(t.direct), fmt(t.direct_chars) + ' tokens' + (t.cut ? ', ' + fmt(t.cut_chars) + ' cut' : '')
       + (t.unreached ? ', ' + t.unreached + ' out of reach' : ''), ''],
     ['Failures', String(t.failures), count(t.retried, 'call') + ' ok after a retry', t.failures ? 'bad' : '']
    ].forEach(function (tile) {
      var item = el('div', 'kpi' + (tile[3] ? ' ' + tile[3] : ''));
      item.appendChild(el('div', 'k', tile[0]));
      item.appendChild(el('div', 'v', tile[1]));
      item.appendChild(el('div', 'd', tile[2]));
      box.appendChild(item);
    });
  }
  function bars(id, rows, value, tone, top) {
    var box = clear(id);
    var shown = rows.filter(function (row) { return value(row) !== 0; }).slice(0, top || 10);
    var max = Math.max.apply(null, shown.map(function (row) { return Math.abs(value(row)); }).concat([1]));
    shown.forEach(function (row) {
      var v = value(row), line = el('div', 'hbar');
      var name = el('span', 'n', row.label || row.name);
      name.title = row.name;
      var track = el('span', 'track'), fill = el('span', 'fill ' + (v < 0 ? 'warn' : typeof tone === 'function' ? tone(row) : tone));
      fill.style.width = (100 * Math.abs(v) / max).toFixed(1) + '%';
      track.appendChild(fill);
      line.appendChild(name);
      line.appendChild(track);
      line.appendChild(el('span', 'v', row.text ? row.text(v) : fmt(v)));
      box.appendChild(line);
    });
  }

  // ---------- Day charts ----------
  function chart(id, rows, series, label) {
    var svg = clear(id), W = 760, H = Number(svg.getAttribute('viewBox').split(' ')[3]);
    var left = 52, right = 8, top = 10, bottom = 26, plotW = W - left - right, plotH = H - top - bottom;
    var max = 0;
    rows.forEach(function (row) {
      var sum = 0;
      series.forEach(function (s) { sum += Math.max(0, s.value(row)); });
      max = Math.max(max, sum);
    });
    var scale = nice(max);
    [0, 0.5, 1].forEach(function (f) {
      var y = top + plotH * (1 - f);
      svg.appendChild(svgEl('line', { x1: left, x2: W - right, y1: y, y2: y, 'class': 'axis' }));
      svg.appendChild(svgEl('text', { x: left - 6, y: y + 4, 'text-anchor': 'end', 'class': 'tick' }, fmt(scale * f)));
    });
    var step = plotW / Math.max(rows.length, 1), width = Math.min(40, step * 0.7), every = Math.ceil(rows.length / 10);
    rows.forEach(function (row, i) {
      var x = left + i * step + (step - width) / 2, y = top + plotH;
      series.forEach(function (s) {
        var v = Math.max(0, s.value(row)), h = v / scale * plotH;
        if (h <= 0) return;
        var bar = svgEl('rect', { x: x.toFixed(1), y: (y - h).toFixed(1), width: width.toFixed(1), height: h.toFixed(1), rx: 2, 'class': s.cls });
        bar.appendChild(svgEl('title', {}, row.name + ' - ' + s.name + ': ' + fmt(v)));
        svg.appendChild(bar);
        y -= h;
      });
      if (i % every === 0) svg.appendChild(svgEl('text', { x: (x + width / 2).toFixed(1), y: H - 8, 'text-anchor': 'middle', 'class': 'tick' }, row.name.slice(5)));
    });
    svg.setAttribute('aria-label', label + ', ' + rows.length + ' days, at most ' + fmt(max) + ' a day');
  }

  // ---------- Tables ----------
  var COUNT = {
    script: function (r) { return count(r.runs, 'run') + ', ' + count(r.calls, 'call'); }, python: function (r) { return count(r.python, 'run'); },
    call: function (r) { return String(r.single); }, direct: function (r) { return String(r.direct); },
    search: function (r) { return String(r.searches); }, poll: function (r) { return String(r.polls); }
  };
  function columns(view) {
    if (view === 'kind') {
      return [['Kind', function (r) { return r.name; }], ['Count', function (r) { return COUNT[r.name] ? COUNT[r.name](r) : ''; }],
              ['In the context', function (r) { return fmt(r.context); }, 1],
              ['Saved', function (r) { return ['script', 'call', 'direct'].indexOf(r.name) >= 0 ? fmt(r.saved) : '-'; }, 1]];
    }
    if (view === 'failure') {
      return [['Kind', function (r) { return r.name; }], ['Count', function (r) { return String(r.failed); }, 1],
              ['Servers', function (r) { return r.servers.map(function (s) { return s[0] + ' ' + s[1]; }).join(', '); }]];
    }
    var first = [[view === 'day' ? 'Day' : view === 'session' ? 'Session' : view === 'tool' ? 'Tool' : view === 'profile' ? 'Profile' : 'Server',
                  function (r) { return view === 'session' ? r.name.slice(0, 8) : view === 'profile' && r.name === '-' ? 'none' : r.name; }]];
    if (view === 'server') first.push(['Profile', function (r) { return r.profile === '-' ? 'none' : r.profile; }]);
    if (view === 'session') first.push(['Last', function (r) { return when(r.last); }]);
    return first.concat([['Script', function (r) { return String(r.calls); }, 1], ['Call', function (r) { return String(r.single); }, 1],
      ['Direct', function (r) { return String(r.direct); }, 1], ['Failed', function (r) { return String(r.failures); }, 1],
      ['Results', function (r) { return fmt(r.results); }, 1], ['Context', function (r) { return fmt(r.context); }, 1],
      ['Saved', function (r) { return fmt(r.saved); }, 1], ['%', function (r) { return r.share.toFixed(0); }, 1]]);
  }
  function table(id, view, rows, caption) {
    var box = clear(id);
    if (!rows.length) { box.appendChild(el('p', 'none', 'Nothing in this period.')); return; }
    var cols = columns(view), wrap = el('div', 'table-wrap'), t = el('table'), head = el('tr'), body = el('tbody');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', caption);
    cols.forEach(function (c) { var th = el('th', c[2] ? 'num' : '', c[0]); th.scope = 'col'; head.appendChild(th); });
    rows.forEach(function (r) {
      var tr = el('tr');
      cols.forEach(function (c, i) {
        var td = el('td', c[2] ? 'num' : '', c[1](r));
        if (i === 0 && view === 'session') td.title = r.name;
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    var thead = el('thead');
    thead.appendChild(head);
    t.appendChild(thead);
    t.appendChild(body);
    wrap.appendChild(t);
    box.appendChild(wrap);
    if (window.docTables) window.docTables.watch(t);
  }

  // ---------- The page ----------
  function render() {
    var data = payload.periods[current], t = data.total, by = data.by;
    document.querySelectorAll('#periods button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.period === current)); });
    var empty = !data.records;
    document.getElementById('empty').hidden = !empty;
    ['total', 'time', 'categories'].forEach(function (id) { document.getElementById(id).hidden = empty; });
    document.getElementById('lead').textContent = 'What code mode kept out of the context of the model, and what it cost: ' + data.scope
      + (empty ? '' : ', ' + when(data.from) + ' to ' + when(data.to) + ', ' + data.records + ' records') + '. Written ' + when(data.generated) + '.';
    if (empty) return;
    kpis(t);
    var compare = [{ name: 'Without code mode', value: withoutMode(t), tone: 'line' }, { name: 'With code mode', value: withMode(t), tone: 'accent' }];
    bars('compare', compare, function (r) { return r.value; }, function (r) { return r.tone; });
    var apart = [];
    if (t.python) apart.push(count(t.python, 'Python-only run') + ' (' + fmt(t.python_code + t.python_returned) + ')');
    if (t.searches) apart.push(t.searches + (t.searches === 1 ? ' search' : ' searches') + ' (' + fmt(t.search_chars) + ')');
    if (t.polls) apart.push(count(t.polls, 'job wait'));
    if (apart.length) document.getElementById('compare').appendChild(el('p', 'none', 'Not counted as saved: ' + apart.join(', ') + '.'));
    chart('days-tokens', by.day, [{ name: 'entered the context', cls: 'bar-accent', value: withMode },
                                  { name: 'kept out', cls: 'bar-ok', value: function (r) { return r.saved; } }], 'Tokens per day');
    chart('days-calls', by.day, [{ name: 'in scripts', cls: 'bar-accent', value: function (r) { return r.calls; } },
                                 { name: 'single calls', cls: 'bar-ok', value: function (r) { return r.single; } },
                                 { name: 'direct', cls: 'bar-line', value: function (r) { return r.direct; } }], 'Tool calls per day');
    table('table-day', 'day', by.day.filter(function (r) { return r.all_calls || r.runs || r.python || r.searches; }), 'Numbers per day');
    bars('bars-kind', by.kind, function (r) { return r.context; }, 'accent');
    bars('bars-failure', by.failure, function (r) { return r.failed; }, 'warn');
    ['server', 'tool', 'profile', 'session'].forEach(function (view) {
      var rows = by[view].map(function (r) {
        return Object.assign({}, r, { label: view === 'session' ? r.name.slice(0, 8) : view === 'profile' && r.name === '-' ? 'none' : r.name });
      });
      bars('bars-' + view, rows, function (r) { return r.saved; }, 'ok');
    });
    ['kind', 'server', 'tool', 'profile', 'failure', 'session'].forEach(function (view) {
      table('table-' + view, view, by[view], 'By ' + view);
    });
  }

  document.querySelectorAll('#periods button').forEach(function (b) {
    b.hidden = !payload.periods[b.dataset.period];
    b.addEventListener('click', function () { current = b.dataset.period; render(); });
  });
  var any = payload.periods[current];
  document.getElementById('price').textContent = 'tokens kept out of the context at $' + any.assumptions.kept_usd_per_mtok
    + ' a million (written to the cache once, then read again for about 10 turns), plus the tokens the model did not write at $'
    + any.assumptions.written_usd_per_mtok + ' a million (output, then in the context); Opus 5.5 prices.';
  document.getElementById('ratio').textContent = String(any.assumptions.chars_per_token);
  var version = document.querySelector('.repo-version');
  if (version) version.textContent = any.version;
  render();
})();
