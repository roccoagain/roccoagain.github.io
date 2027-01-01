// GitHub contribution graph.
(function () {
  var USER = 'roccoagain';
  var PROFILE = 'https://github.com/' + USER;
  var CACHE_TTL = 10 * 60 * 1000;

  // Fetch JSON, reusing a localStorage copy for CACHE_TTL to spare the rate limit.
  function fetchCached(key, url) {
    key = 'gh:' + key;
    try {
      var hit = JSON.parse(localStorage.getItem(key));
      if (hit && Date.now() - hit.t < CACHE_TTL) return Promise.resolve(hit.v);
    } catch (e) {}
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    }).then(function (value) {
      try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v: value })); } catch (e) {}
      return value;
    });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function externalLink(href, text) {
    var a = el('a', null, text);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }

  function parseDay(date) { return new Date(date + 'T00:00:00'); }

  function formatDay(date, month) {
    return date.toLocaleDateString(undefined, { month: month, day: 'numeric' });
  }

  function showError(id, message) {
    var p = document.getElementById(id);
    p.textContent = message + ' ';
    p.appendChild(externalLink(PROFILE, 'github.com/' + USER));
  }

  function renderContributions(data) {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var days = data.contributions.filter(function (d) { return parseDay(d.date) <= today; });
    var graph = document.getElementById('contrib-graph');
    var wrap = graph.parentNode;
    var months = el('div', 'graph-months');
    graph.textContent = '';

    // Pad so the first column starts on Sunday.
    var offset = parseDay(days[0].date).getDay();
    for (var p = 0; p < offset; p++) graph.appendChild(el('i', 'cell pad'));

    // Shade by quartile among active days rather than GitHub's levels, which
    // scale linearly to the busiest day and let one outlier dim everything else.
    var active = days.map(function (d) { return d.count; })
      .filter(function (c) { return c > 0; })
      .sort(function (a, b) { return a - b; });
    var cuts = [0.25, 0.5, 0.75].map(function (q) {
      return active[Math.floor(q * (active.length - 1))];
    });
    function level(count) {
      if (!count) return 0;
      var l = 1;
      cuts.forEach(function (c) { if (count > c) l++; });
      return l;
    }

    var lastMonth = -1;
    days.forEach(function (d, i) {
      var date = parseDay(d.date);
      var cell = el('i', 'cell l' + level(d.count));
      cell.title = d.count + (d.count === 1 ? ' contribution' : ' contributions') + ' on ' + formatDay(date, 'short');
      graph.appendChild(cell);

      // Label each month above the first column that starts in it.
      var column = Math.floor((i + offset) / 7);
      if (date.getDate() <= 7 && date.getMonth() !== lastMonth && column > 0) {
        lastMonth = date.getMonth();
        var label = el('span', null, date.toLocaleDateString(undefined, { month: 'short' }));
        label.style.gridColumnStart = column + 1;
        months.appendChild(label);
      }
    });
    wrap.insertBefore(months, graph);
    wrap.scrollLeft = wrap.scrollWidth;

    var total = 0, streak = 0, best = days[0];
    days.forEach(function (d) {
      total += d.count;
      if (d.count > best.count) best = d;
    });
    for (var i = days.length - 1; i >= 0 && days[i].count > 0; i--) streak++;

    document.getElementById('contrib-lede').textContent =
      total.toLocaleString() + ' contributions in the last year'
      + (streak > 1 ? ', ' + streak + ' days running' : '')
      + '. Busiest day was ' + formatDay(parseDay(best.date), 'long')
      + ' with ' + best.count + '.';
  }

  fetchCached('contrib', 'https://github-contributions-api.jogruber.de/v4/' + USER + '?y=last')
    .then(renderContributions)
    .catch(function () { showError('contrib-lede', "Couldn't load the graph right now. It lives at"); });
})();
