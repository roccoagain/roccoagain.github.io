// Hero background: Boulder's Flatirons drawn in text characters, seen from
// Chautauqua, behind a tree that follows the season. The season comes from the visitor's date, light mode is
// day and dark mode is night. The names in the bottom strip show the other
// seasons, and ?season=autumn starts on one. The animation pauses off screen
// or in a hidden tab, and holds a single frame when the visitor prefers
// reduced motion.
(function () {
  var hero = document.querySelector('.hero');
  var canvas = document.querySelector('.hero-scene');
  var title = document.querySelector('.title');
  var index = document.querySelector('.index');
  var strip = document.querySelector('.strip');
  var ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!hero || !ctx || !title || !index || !strip) return;

  var SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  var FPS = 15;
  var DISSOLVE = 1.4; // seconds to change season

  // Colour slots. Each palette below lists them in this order.
  var SKY = 0, ORB = 1, FAR = 2, MID = 3, PINE = 4, GROUND = 5, BLOOM = 6,
      BARK = 7, LEAF = 8, LEAF2 = 9, LEAF3 = 10, FALL = 11, SNOW = 12, ROCK = 13, SHADE = 14;
  var COLORS = {
    light: {
      spring: ['#9fb4c9', '#e2a63a', '#8ea3ba', '#6f8f88', '#4f7d63', '#6f9e58', '#d8709a', '#6b5148', '#b9527d', '#d9779f', '#eba6c0', '#de85a9', '#8fa3b8', '#b58d7e', '#8d6658'],
      summer: ['#9fb9d0', '#e39a1f', '#8aa3b5', '#648c7c', '#3d6f52', '#5c8f45', '#d69a2d', '#5f4a3c', '#2f6b3c', '#4d8c47', '#7fb055', '#6aa04d', '#8fa3b8', '#b58a77', '#8b6251'],
      autumn: ['#b5b0ae', '#dd8a35', '#9f929e', '#87777b', '#5c7360', '#b08a48', '#c0562f', '#5a4238', '#a83a26', '#d0672a', '#e39a3c', '#cf6a2c', '#8fa3b8', '#ad8779', '#876053'],
      winter: ['#b4c0ce', '#c9b98f', '#7e94ae', '#5f7f86', '#3b5a62', '#a3b2c3', '#a3b2c3', '#353a46', '#8fa3b8', '#8fa3b8', '#8fa3b8', '#5f7d9f', '#6f89a6', '#a28a83', '#77605a']
    },
    dark: {
      spring: ['#5d6d8c', '#f0e6c4', '#526891', '#5a8478', '#5b9a7c', '#5d8a58', '#d583a8', '#8d7268', '#a34d74', '#d6779f', '#f6b5cd', '#eaa0bd', '#a9b8d6', '#a98a80', '#75594f'],
      summer: ['#5d6d8c', '#f2e4b4', '#4a6687', '#4d8068', '#4a8f69', '#4c7d47', '#c9a94e', '#85695a', '#2f6e45', '#4c9455', '#8cc26a', '#f3e27a', '#a9b8d6', '#a8887b', '#74574c'],
      autumn: ['#6a6580', '#f4d9a0', '#645a82', '#66806c', '#688c74', '#8f6e3e', '#c9623a', '#8a6a5a', '#a63f2a', '#dd7434', '#f2ae52', '#e58a42', '#a9b8d6', '#a88677', '#745448'],
      winter: ['#64779a', '#f3f0dc', '#6680a8', '#6f959c', '#7ba3ab', '#6f86a3', '#6f86a3', '#c9b59f', '#c3d2e6', '#c3d2e6', '#c3d2e6', '#dbe6f5', '#d3e0f0', '#a89790', '#716260']
    }
  };

  var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ── numbers ──
  function hash(x, y, s) {
    var n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, s) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    var a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function smooth(a, b, v) {
    v = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return v * v * (3 - 2 * v);
  }
  function randomFrom(seed) {
    var i = 0;
    return function () { return hash(++i, seed, 77); };
  }
  function pick(set, r) { return set.charCodeAt(Math.min(set.length - 1, Math.floor(r * set.length))); }

  // ── a grid of characters ──
  var SPACE = 32;
  function Grid(n) {
    this.ch = new Uint8Array(n);
    this.col = new Uint8Array(n);
    this.a = new Float32Array(n);
  }
  Grid.prototype.copy = function (g) { this.ch.set(g.ch); this.col.set(g.col); this.a.set(g.a); };

  var TWIGS = 5;        // branchings drawn; the finest ones only hold leaves
  var W, H, dpr, cw, ch, cols, rows, narrow;
  var mask, land, still, live, other, shown;
  var clouds = null;

  function put(g, x, y, c, col, a) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    var i = y * cols + x;
    g.ch[i] = c;
    g.col[i] = col;
    g.a[i] = a;
  }

  // The Flatirons, traced from a photo, with x to the right and y up from the
  // tree line. Each slab goes clockwise from its tip, so its overhanging side,
  // which is in shadow, comes first. The First Flatiron's tip is at x = 650.
  var SLABS = [
    [[66, 125], [60, 95], [25, 72], [14, 92], [42, 118]],
    [[190, 157], [186, 125], [160, 90], [100, 62], [66, 66], [95, 108], [140, 132]],
    [[405, 160], [400, 140], [366, 120], [342, 126], [370, 150]],
    [[314, 180], [312, 140], [300, 102], [256, 60], [214, 38], [160, 38], [190, 78], [236, 136], [286, 170]],
    [[519, 198], [515, 150], [490, 110], [430, 70], [343, 40], [360, 78], [402, 126], [456, 166], [500, 188]],
    [[652, 257], [692, 240], [714, 214], [740, 193], [728, 140], [690, 100], [640, 68], [590, 52], [569, 108], [580, 180], [610, 228], [634, 251]],
    [[759, 176], [753, 140], [737, 128], [743, 160]]
  ];
  var SKYLINE = [[-420, 40], [-240, 66], [-90, 58], [22, 102], [60, 122], [105, 135], [150, 150], [190, 165], [250, 185], [310, 193],
    [390, 188], [440, 178], [480, 172], [522, 184], [586, 198], [612, 226], [652, 252], [700, 228], [750, 198], [795, 188], [890, 112],
    [1060, 100], [1250, 128], [1500, 96], [1900, 118]];

  // ── the place: the same hills and the same tree all year ──
  function survey() {
    var box = hero.getBoundingClientRect();
    var name = title.getBoundingClientRect().top - box.top;
    var low = narrow ? name - 34 : Math.min(name - 10, H * 0.66);
    land = { low: low, unit: narrow ? Math.min(1, low / 430) * 0.74 : Math.min(1.25, H / 860) };
    var u = land.unit;

    function line(f) {
      var t = new Float32Array(cols);
      for (var x = 0; x < cols; x++) t[x] = f(x * cw / u, x * cw / W);
      return t;
    }
    // A little taller than life, so the slabs stand clear of the pines.
    var S = land.scale = narrow ? 0.6 : Math.min(Math.max(0.74, W / 1290), (low - 120) / 380), V = land.rise = S * 1.3;
    land.foot = low - 12 * u;
    var tip = land.tip = W * (narrow ? 0.3 : W < 1000 ? 0.37 : 0.445);
    land.far = line(function (x, f) {
      var at = (f * W - tip) / S + 650, i = 1;
      while (i < SKYLINE.length - 1 && SKYLINE[i][0] < at) i++;
      var p = SKYLINE[i - 1], q = SKYLINE[i], k = Math.max(0, Math.min(1, (at - p[0]) / (q[0] - p[0])));
      return land.foot - V * (p[1] + (q[1] - p[1]) * k - 6 + 7 * noise(at / 9, 0.5, 6));
    });
    land.mid = line(function (x) { return low - u * (8 + 34 * noise(x / 210 + 8, 0.5, 9) + 10 * noise(x / 46, 0.5, 10)); });
    land.ground = line(function (x, f) {
      return low + u * (6 - 20 * Math.sin(x / 270 + 0.6) + 10 * noise(x / 90, 0.5, 12) + (narrow ? 0 : 60 * smooth(0.5, 0.95, f)));
    });

    // Pines along the ground, smaller where they stand further off.
    var r = randomFrom(21), pines = [];
    var gap = 27 * u;
    for (var x = -10; x < W + 10; x += gap * (0.45 + 1.3 * r())) {
      var thick = noise(x / u / 190, 0.5, 31);
      if (thick < 0.3) continue;
      var c = Math.max(0, Math.min(cols - 1, Math.round(x / cw)));
      pines.push({ x: c, base: Math.round((land.ground[c] + 2) / ch), n: Math.max(3, Math.round(u * (32 + 78 * r() * thick * 1.5) / ch)), s: pines.length });
    }
    pines.sort(function (a, b) { return a.n - b.n; });
    land.pines = pines;
    growTree();
  }

  function growTree() {
    var n = cols * rows, u = land.unit;
    var wood = land.wood = new Float32Array(n);     // how thick the branch here is
    var lean = land.lean = new Float32Array(n);     // which way it runs
    var side = land.side = new Float32Array(n);     // -1 to 1 across it
    var tips = [], r, dry;
    var bx = W * (narrow ? 0.76 : 0.785);
    var by = land.ground[Math.round(bx / cw)] + (narrow ? 10 : 58) * u;
    var tall;

    function branch(x, y, ang, len, w, depth) {
      var steps = Math.max(2, Math.ceil(len / 3)), bend = (r() - 0.5) * 0.5;
      for (var i = 0; i <= steps; i++) {
        var f = i / steps, a = ang + bend * f, ww = w * (1 - 0.36 * f);
        if (i) { x += Math.sin(a) * len / steps; y -= Math.cos(a) * len / steps; }
        if (depth === 0) ww *= 1 + 0.9 * Math.pow(1 - f, 5);     // roots
        var half = Math.max(0, ww / 2);
        for (var o = -half; !dry && depth < TWIGS - (narrow ? 1 : 0) && o <= half + 0.01; o += cw * 0.5) {
          var cx = Math.floor((x + Math.cos(a) * o) / cw), cy = Math.floor((y + Math.sin(a) * o) / ch);
          if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
          var k = cy * cols + cx;
          if (ww > wood[k]) { wood[k] = ww; lean[k] = a; side[k] = half ? o / half : 0; }
        }
      }
      ang += bend;
      if (depth >= 3) tips.push({ x: x, y: y, d: depth });
      if (depth >= 6 || len < tall * 0.022) return;
      var forks = depth === 0 ? 4 : depth < 3 && r() < 0.3 ? 3 : 2;
      for (var j = 0; j < forks; j++) {
        var spread = depth === 0 ? 1.45 : 0.9 + 0.35 * r();
        var turn = (j / (forks - 1) - 0.5) * spread + (r() - 0.5) * 0.3;
        var next = ang * 0.93 + turn;
        next = Math.max(-1.75, Math.min(1.75, next));
        branch(x, y, next, len * (depth === 0 ? 0.62 + 0.16 * r() : 0.7 + 0.18 * r()), w * (forks > 2 ? 0.52 : 0.6), depth + 1);
      }
    }
    // Grown once to see how far it spreads, then again at the size that fits.
    function grow(size) {
      tall = size;
      tips = [];
      r = randomFrom(64);
      branch(bx, by, 0.05, tall * 0.25, tall * 0.062, 0);
    }
    dry = true;
    grow(1000);
    var up = 0, out = 0;
    tips.forEach(function (t) { up = Math.max(up, by - t.y); out = Math.max(out, Math.abs(t.x - bx)); });
    dry = false;
    var room = narrow ? Math.min(by - 74, 340) : by - 80;
    grow(1000 * Math.min(room / (up + 70), (W - bx + (narrow ? 0.2 : 0.09) * W) / (out + 60)));

    // The crown: clumps of leaves round the ends of the branches.
    var crown = land.crown = new Float32Array(n), lit = land.lit = new Float32Array(n);
    var cr = tall * 0.082;
    tips.forEach(function (t, ti) {
      var rad = cr * (0.75 + 0.6 * hash(ti, 1, 5));
      for (var cy = Math.floor((t.y - rad) / ch); cy <= (t.y + rad) / ch; cy++) {
        for (var cx = Math.floor((t.x - rad) / cw); cx <= (t.x + rad) / cw; cx++) {
          if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
          var dx = ((cx + 0.5) * cw - t.x) / rad, dy = ((cy + 0.5) * ch - t.y) / rad;
          var v = 1 - dx * dx - dy * dy, k = cy * cols + cx;
          if (v > crown[k]) { crown[k] = v; lit[k] = 0.5 - 0.42 * dy - 0.3 * dx; }
        }
      }
    });
    land.tips = tips;
    land.tree = { x: bx, y: by, tall: tall };
  }

  // Everything fades out softly round the words, so they stay easy to read. Each
  // clear patch is measured from a smaller box inside the words, which rounds it.
  function clearWords() {
    var box = hero.getBoundingClientRect();
    var name = document.createRange();
    name.selectNodeContents(title);
    var soft = narrow ? 64 : 135, inset = narrow ? 14 : 34;
    var areas = [[name.getBoundingClientRect(), soft, inset], [index.getBoundingClientRect(), soft, inset]];
    Array.prototype.forEach.call(document.querySelectorAll('.topbar-links a'), function (a) {
      areas.push([a.getBoundingClientRect(), 44, 8]);
    });
    // The top bar is fixed, so its words are measured from the top of the window.
    mask = new Float32Array(cols * rows);
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var px = (x + 0.5) * cw, py = (y + 0.5) * ch, m = 1;
        for (var i = 0; i < areas.length; i++) {
          var r = areas[i][0], top = i < 2 ? r.top - box.top : r.top, left = r.left - box.left;
          var ix = Math.min(areas[i][2], r.width / 2), iy = Math.min(areas[i][2], r.height / 2);
          var dx = Math.max(left + ix - px, px - left - r.width + ix, 0), dy = Math.max(top + iy - py, py - top - r.height + iy, 0);
          var clear = Math.sqrt(ix * ix + iy * iy);
          m *= smooth(clear, clear + areas[i][1], Math.sqrt(dx * dx + dy * dy));
        }
        mask[y * cols + x] = m;
      }
    }
  }

  // ── what does not move, drawn once for each season ──
  function slopeChar(t, x) {
    var d = (t[Math.min(cols - 1, x + 1)] - t[Math.max(0, x - 1)]) / (2 * cw);
    return d < -0.35 ? 47 : d > 0.35 ? 92 : pick(Math.abs(d) < 0.12 ? '_.-_ ' : '-~.-', hash(x, 3, 40)); // / and \ on slopes
  }

  // The wooded mountain, and the bare slabs of rock leaning against it.
  function drawFlatirons(g, winter) {
    var S = land.scale, night = darkQuery.matches, x, y;
    for (x = 0; x < cols; x++) {
      var top = Math.floor(land.far[x] / ch), end = Math.min(rows - 1, Math.floor(land.mid[x] / ch));
      for (y = Math.max(0, top); y <= end; y++) {
        var h = hash(x, y, 41), woods = 0.02 + 0.62 * noise(x * 0.09, y * 0.2, 43) - 0.1 * (y - top) / Math.max(1, end - top);
        if (y === top) put(g, x, y, pick('^^.^\'', h), MID, 0.75);
        else if (winter && h > 0.93) put(g, x, y, pick('.*\'', hash(x, y, 44)), SNOW, 0.9);
        else put(g, x, y, h < woods ? pick('^^\':,^', hash(x, y, 42)) : SPACE, MID, 0.5);
      }
    }
    SLABS.forEach(function (slab, n) {
      var pts = slab.map(function (p) { return [land.tip + (p[0] - 650) * S, land.foot - p[1] * land.rise]; });
      var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
      var x1 = Math.ceil(Math.max.apply(0, xs) / cw), y1 = Math.ceil(Math.max.apply(0, ys) / ch);
      for (var y = Math.floor(Math.min.apply(0, ys) / ch); y <= y1; y++) {
        for (var x = Math.floor(Math.min.apply(0, xs) / cw); x <= x1; x++) {
          var px = (x + 0.5) * cw, py = (y + 0.5) * ch, inside = false, near = 1e9, edge = 0, dark = 1e9;
          for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            var a = pts[j], b = pts[i], ex = b[0] - a[0], ey = b[1] - a[1];
            if ((a[1] > py) !== (b[1] > py) && px < ex * (py - a[1]) / ey + a[0]) inside = !inside;
            var t = Math.max(0, Math.min(1, ((px - a[0]) * ex + (py - a[1]) * ey) / (ex * ex + ey * ey)));
            var d = Math.hypot(px - a[0] - t * ex, py - a[1] - t * ey);
            if (d < near) { near = d; edge = Math.atan2(ey, ex); }
            if (ey > Math.abs(ex) * 0.6 && d < dark) dark = d;
          }
          if (!inside) continue;
          var hh = hash(x, y, 46 + n), c, col = ROCK, al = night ? 0.6 : 0.68;    // faint, so the tree stands out
          // Cracks follow the tilt of the slab, up and to the right.
          var along = px * 0.68 - py * 0.73, across = px * 0.73 + py * 0.68;
          var crack = noise(along / (90 * S), across / (8 * S), 48) + (hh - 0.5) * 0.08;
          if (dark < (n === 5 ? 9 : 15) * S) {
            c = night ? pick('. :. ', hh) : pick('#%&%', hh);
            col = SHADE;
          } else if (near < cw * 0.8) {
            var lean = Math.tan(edge);
            c = Math.abs(lean) > 3.2 ? 124 : Math.abs(lean) < 0.35 ? 45 : lean < 0 ? 47 : 92;
            if (!night) col = SHADE;
          } else if (winter && crack > 0.8) {
            c = pick('*".\'', hh); col = SNOW; al = 0.75;    // snow on the ledges
          } else if (crack < 0.27) {
            c = night ? pick(' .', hh) : pick('%/%', hh);
            col = SHADE;
          } else c = night && crack > 0.62 ? pick('%#/', hh) : !night && crack > 0.74 ? pick(':.', hh) : 47;
          put(g, x, y, c, col, al);
        }
      }
    });
  }

  function drawStill(season) {
    var g = new Grid(cols * rows), u = land.unit, winter = season === 'winter';
    var x, y, k;
    function range(t, col, a, seed, bottom) {
      for (var x = 0; x < cols; x++) {
        var top = Math.floor(t[x] / ch), d = t[Math.min(cols - 1, x + 2)] - t[Math.max(0, x - 2)];
        var end = Math.min(rows - 1, Math.floor(bottom[x] / ch));
        put(g, x, top, slopeChar(t, x), col, a);
        for (var y = top + 1; y <= end; y++) {
          // The side away from the light is hatched; mist gathers lower down.
          var f = (y - top) / Math.max(1, end - top);
          var grain = noise(x * 0.16 + y * 0.12, y * 0.35, seed), h = hash(x, y, seed);
          var dark = (d > 0 ? 0.85 : 0.24) + (grain - 0.5) * 0.9 - f * 0.55;
          if (winter && f < 0.4) dark -= d > 0 ? 0.25 : 0.5;    // snow on top
          var c = h < dark ? pick(d > 0 ? '\\\\:;' : '/.:\'', hash(x, y, seed + 1)) : SPACE;
          put(g, x, y, c, col, a * (0.85 - 0.5 * f));
        }
      }
    }
    drawFlatirons(g, winter);
    range(land.mid, MID, 0.9, 42, land.ground);

    land.pines.forEach(function (p) {
      for (var i = 0; i < p.n; i++) {
        var y = p.base - p.n + i, tier = i % 3, half = Math.round(0.5 + i * 0.42 + tier * 0.5);
        for (var dx = -half; dx <= half; dx++) {
          var h = hash(p.x + dx, y, p.s), edge = Math.abs(dx) === half;
          var c = i === 0 ? 94 : edge ? (dx < 0 ? 47 : 92) : pick('^/\\|;:\'^ ', h), col = PINE;
          if (winter && i > 0 && (tier === 0 || dx < 0) && h > 0.45) { c = pick('*\'"^', h * 7 % 1); col = SNOW; }
          put(g, p.x + dx, y, c, col, edge ? 0.95 : 0.8);
        }
      }
      put(g, p.x, p.base, 124, BARK, 0.8);
    });

    // The ground thins out toward the bottom of the page.
    for (x = 0; x < cols; x++) {
      var top = Math.floor(land.ground[x] / ch);
      for (y = top; y < rows; y++) {
        var depth = (y - top) * ch / Math.max(1, H - land.low), hh = hash(x, y, 51);
        var patch = noise(x * 0.05, y * 0.14, 52);
        if (y === top && winter) { put(g, x, y, slopeChar(land.ground, x), SNOW, 0.75); continue; }
        var full = winter ? 0.1 + 0.26 * patch : (0.95 - 0.55 * depth) * (0.4 + 0.75 * patch);
        put(g, x, y, hh < full ? pick(winter ? '..\'`,' : ',.\'`"', hash(x, y, 53)) : SPACE, winter ? SNOW : GROUND, 0.85 - 0.4 * depth);
        if (season === 'spring' && hash(x, y, 54) < 0.022 * patch * 2) put(g, x, y, pick('*o*', hh), hh < 0.6 ? BLOOM : ORB, 0.9);
        if (season === 'summer' && hash(x, y, 54) < 0.012 * patch * 2) put(g, x, y, pick('*o', hh), BLOOM, 0.85);
      }
    }
    // What the tree has dropped.
    if (season === 'autumn' || season === 'spring') {
      var tr = land.tree, wide = tr.tall * 0.5;
      for (x = 0; x < cols; x++) {
        for (y = Math.floor(land.ground[x] / ch) + 1; y < rows; y++) {
          var ex = ((x + 0.5) * cw - tr.x) / wide, ey = ((y + 0.5) * ch - tr.y) / (wide * 0.2);
          var here = 1 - ex * ex - ey * ey;
          if (hash(x, y, 57) < here * (season === 'autumn' ? 0.62 : 0.34)) put(g, x, y, pick(',*\'~.o', hash(x, y, 58)), LEAF + Math.floor(hash(x, y, 59) * 3), 0.9);
        }
      }
    }

    // The tree's wood.
    for (y = 0; y < rows; y++) {
      for (x = 0; x < cols; x++) {
        k = y * cols + x;
        var w = land.wood[k];
        if (!w) continue;
        var a = land.lean[k], s = land.side[k], c;
        if (w > cw * 2.4) {
          c = Math.abs(s) > 0.8 ? (a > 0.4 ? 47 : a < -0.4 ? 92 : 124) : pick(s < -0.1 ? '|:. ;' : '#|H;%|', hash(x, y, 61));
        } else {
          var q = Math.abs(a);
          c = q < 0.3 ? 124 : q > 1.3 ? (hash(x, y, 62) < 0.5 ? 95 : 45) : a > 0 ? 47 : 92;
        }
        put(g, x, y, c, BARK, w > 5 * u ? 1 : 0.62 + 0.38 * w / (5 * u));
      }
    }
    // Snow lies along the tops of the branches.
    if (winter) {
      for (y = 1; y < rows; y++) {
        for (x = 0; x < cols; x++) {
          k = y * cols + x;
          if (land.wood[k] > 1.6 * u && !land.wood[k - cols] && Math.abs(land.lean[k]) > 0.42 && hash(x, y, 63) < 0.72) {
            put(g, x, y - 1, pick('.*"\'', hash(x, y, 64)), SNOW, 1);
          }
        }
      }
    }
    return g;
  }

  // ── what moves ──
  var time = 0, wind = 0.3, push = 0;
  var bits = {};          // what is falling, kept for each season
  var pointer = { x: -999, y: -999, on: false };

  function drop(b, season, first) {
    var tr = land.tree;
    if (season === 'winter') {
      b.x = Math.random() * (W + 200) - 100;
      b.y = first ? Math.random() * H : -10;
      b.z = 0.35 + 0.65 * Math.random();
    } else if (season === 'summer') {
      b.x = Math.random() * W;
      b.y = land.low - 60 * land.unit + Math.random() * (H - land.low) * 0.9;
      b.z = Math.random();
    } else {
      var t = land.tips[Math.floor(Math.random() * land.tips.length)];
      b.x = t.x;
      b.y = t.y;
      b.z = 0.45 + 0.55 * Math.random();
      if (first) { var f = Math.random(); b.x -= f * 260 * land.unit; b.y += f * (tr.y - t.y); }
    }
    b.end = tr.y + (Math.random() - 0.4) * 70 * land.unit;
    b.p = Math.random() * 6.3;
    b.c = Math.floor(Math.random() * 3);
    return b;
  }

  function falling(season) {
    if (bits[season]) return bits[season];
    var n = season === 'winter' ? W * H / 5200 : season === 'summer' ? (darkQuery.matches ? W / 26 : 0) : season === 'autumn' ? 46 : 34;
    if (narrow && season !== 'winter') n *= 0.6;
    var list = [];
    for (var i = 0; i < n; i++) list.push(drop({}, season, true));
    return (bits[season] = list);
  }

  function move(season, dt) {
    var u = land.unit, w = wind + push;
    falling(season).forEach(function (b) {
      if (season === 'winter') {
        b.y += dt * (26 + 52 * b.z);
        b.x += dt * (Math.sin(time * 0.9 + b.p) * 12 - w * 60 * b.z);
        if (b.y > H || b.x < -120 || b.x > W + 120) drop(b, season, false);
      } else if (season === 'summer') {
        b.x += dt * Math.sin(time * 0.5 + b.p) * 16;
        b.y += dt * Math.cos(time * 0.37 + b.p * 2) * 9;
      } else {
        b.y += dt * u * (22 + 26 * b.z) * (1 + 0.5 * Math.sin(time * 2.1 + b.p));
        b.x += dt * u * (Math.cos(time * 1.7 + b.p) * 26 - w * 85 * b.z);
        if (b.y > b.end || b.x < -20) drop(b, season, false);
      }
      if (pointer.on) {
        var dx = b.x - pointer.x, dy = b.y - pointer.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 90) { b.x += dx / (d + 1) * (90 - d) * dt * 5; b.y += dy / (d + 1) * (90 - d) * dt * 3; }
      }
    });
  }

  function drawSky(g, season) {
    var night = darkQuery.matches, u = land.unit, x, y, i;
    var ox = W * 0.2, oy = narrow ? 118 : Math.max(150, H * 0.22), R = (narrow ? 25 : 46) * Math.max(0.8, u);
    for (y = 0; y < rows; y++) {
      for (x = 0; x < cols; x++) {
        i = y * cols + x;
        if (g.ch[i] !== 0) continue;
        var px = (x + 0.5) * cw, py = (y + 0.5) * ch;
        var dx = (px - ox) / R, dy = (py - oy) / R, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 1) {
          var bite = night && Math.sqrt((dx - 0.5) * (dx - 0.5) + (dy + 0.22) * (dy + 0.22)) < 0.88;
          if (!bite) { put(g, x, y, d > 0.8 ? pick('*+', hash(x, y, 70)) : pick(night ? '@%#&' : 'o*%o', hash(x, y, 71)), ORB, 0.95); continue; }
        }
        if (night) {
          var h = hash(x, y, 72);
          if (h < 0.011) put(g, x, y, h < 0.0012 ? 42 : h < 0.004 ? 43 : 46, SKY, 0.45 + 0.55 * Math.abs(Math.sin(time * (0.3 + h * 60) + h * 9000)));
        } else {
          // Clouds, flat underneath, drifting slowly.
          var cx = px / (210 * u) + time * 0.012, v = noise(cx, py / (52 * u), 73) * 0.62 + noise(cx * 2.7, py / (21 * u), 74) * 0.38;
          v -= (season === 'winter' ? 0.52 : 0.6) + 0.35 * smooth(0.25, 0.75, py / land.low);
          if (v > 0) put(g, x, y, v < 0.035 ? 46 : v < 0.08 ? 45 : v < 0.14 ? 126 : 61, SKY, 0.4 + 3.2 * v);
        }
      }
    }
  }

  function drawLeaves(g, season) {
    if (season === 'winter') return;
    var night = darkQuery.matches, u = land.unit;
    var full = season === 'summer' ? 0.06 : season === 'spring' ? 0.17 : 0.2;
    // Dense characters are the shaded side by day and the moonlit side by night.
    var ramp = season === 'spring' ? '.\',*o*%&@' : season === 'summer' ? '.,\'*%o&8@' : '.\',~*v%&#';
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var i = y * cols + x, c = land.crown[i];
        if (!c) continue;
        var px = x * cw / u, py = y * ch / u;
        // Gusts pass through the crown from right to left.
        var gust = noise(px / 95 + time * (0.5 + wind), py / 70, 80) - 0.5;
        var h = hash(x, y, 81), v = c + (noise(px / 26, py / 24, 82) - 0.5) * 0.75 + gust * 0.24 - full;
        if (v < 0.12 + 0.22 * h) continue;
        var light = land.lit[i] + (noise(px / 34, py / 28, 83) - 0.5) * 0.7 + gust * 0.55 + (h - 0.5) * 0.24;
        var tone = Math.max(0, Math.min(0.999, night ? light : 1 - light * 0.9));
        tone *= smooth(0, 0.55, v) * 0.6 + 0.4;
        put(g, x, y, ramp.charCodeAt(Math.floor(tone * ramp.length)), light < 0.36 ? LEAF : light < 0.68 ? LEAF2 : LEAF3, 1);
      }
    }
  }

  function drawGrass(g, season) {
    if (season === 'winter') return;
    // Blades along the edge of the hill and in tufts below it lean as the wind passes.
    for (var x = 0; x < cols; x++) {
      var top = Math.floor(land.ground[x] / ch);
      for (var y = top - 1; y < rows; y++) {
        var h = hash(x, y, 90), depth = (y - top) * ch / Math.max(1, H - land.low);
        if (h > (y <= top ? 0.62 : 0.17 * (1 - depth) * (season === 'summer' ? 1.7 : 1))) continue;
        var i = y * cols + x;
        if (y >= 0 && g.col[i] === BARK && g.ch[i] !== SPACE) continue;
        var b = noise(x * 0.07 + time * (0.8 + wind), y * 0.2, 91) + (h * 97 % 1 - 0.5) * 0.35;
        put(g, x, y, b > 0.62 ? 92 : b > 0.38 ? 124 : 47, GROUND, 0.9 - 0.4 * Math.max(0, depth));
      }
    }
  }

  function drawFalling(g, season) {
    falling(season).forEach(function (b) {
      var x = Math.floor(b.x / cw), y = Math.floor(b.y / ch);
      if (season === 'winter') put(g, x, y, b.z > 0.86 ? 42 : b.z > 0.62 ? 43 : 46, FALL, 0.4 + 0.6 * b.z);
      else if (season === 'summer') {
        var glow = Math.pow(Math.max(0, Math.sin(time * (0.8 + b.z) + b.p)), 3);
        if (glow > 0.08) put(g, x, y, glow > 0.55 ? 42 : 46, FALL, glow);
      } else put(g, x, y, pick(season === 'spring' ? '\',`*' : ',~v*', (Math.sin(time * 3 + b.p) + 1) / 2), LEAF + b.c, 0.95);
    });
    if (!darkQuery.matches && season !== 'winter') {
      // A few birds: a loose flock, or a V heading south in autumn.
      var south = season === 'autumn', n = south ? 9 : 4, across = W + 500;
      var bx = across - (time * (south ? 34 : 26) + W * 0.45) % across - 100, by = narrow ? 150 : H * 0.3;
      for (var i = 0; i < n; i++) {
        var arm = Math.ceil(i / 2), px = bx + arm * 30 * land.unit, py = by + (south ? (i % 2 ? -1 : 0.8) * arm * 15 : 22 * Math.sin(i * 2.4)) * land.unit;
        var flap = Math.sin(time * (south ? 4 : 6) + i) > 0;
        var cx = Math.floor((px + (south ? 0 : i * 21)) / cw), cy = Math.floor(py / ch);
        var k = cy * cols + cx;
        if (cx > 0 && cx < cols - 1 && (land.crown[k] || cy * ch > land.far[cx] - ch)) continue;
        put(g, cx, cy, flap ? 118 : 45, BARK, 0.75);
      }
    }
  }

  function compose(g, season) {
    g.copy(still[season] || (still[season] = drawStill(season)));
    drawSky(g, season);
    drawGrass(g, season);
    drawLeaves(g, season);
    drawFalling(g, season);
  }

  // ── onto the canvas, only where something changed ──
  var season, before = null, change = 1;
  var shades = {};
  function shade(name, col, level) {
    var key = name + col + '.' + level;
    if (!shades[key]) {
      var n = parseInt(COLORS[darkQuery.matches ? 'dark' : 'light'][name][col].slice(1), 16);
      shades[key] = 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + level / 20 + ')';
    }
    return shades[key];
  }

  function draw() {
    compose(live, season);
    if (before) compose(other, before);
    var last = '';
    for (var y = 0, i = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++, i++) {
        var old = before && hash(x, y, 99) > change;
        var g = old ? other : live, name = old ? before : season;
        var m = mask[i], c = g.ch[i];
        if (c === SPACE || m <= 0 || hash(x, y, 98) > 0.25 + m * 1.5) c = 0;
        var level = c ? Math.round(Math.min(1, g.a[i]) * m * 20) : 0;
        if (!level) c = 0;
        var id = c ? (c * 4096 + g.col[i] * 256 + level * 4 + SEASONS.indexOf(name)) : 0;
        if (id === shown[i]) continue;
        shown[i] = id;
        ctx.clearRect(x * cw * dpr, y * ch * dpr, cw * dpr, ch * dpr);
        if (!c) continue;
        var style = shade(name, g.col[i], level);
        if (style !== last) ctx.fillStyle = last = style;
        ctx.fillText(String.fromCharCode(c), x * cw * dpr, (y + 0.78) * ch * dpr);
      }
    }
    canvas.classList.add('is-on');
  }

  function layout() {
    W = hero.clientWidth;
    H = hero.clientHeight - strip.offsetHeight;
    narrow = W < 720;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var size = narrow ? 9 : Math.max(9.5, Math.min(13, W / 144));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.font = size * dpr + 'px "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
    cw = Math.max(1, Math.round(ctx.measureText('M').width)) / dpr;
    ch = Math.round(size * dpr * 1.12) / dpr;
    cols = Math.ceil(W / cw);
    rows = Math.ceil(H / ch);
    var n = cols * rows;
    live = new Grid(n);
    other = new Grid(n);
    shown = new Float64Array(n);
    still = {};
    bits = {};
    survey();
    clearWords();
  }

  // ── running ──
  var raf = 0, last = 0, onScreen = true;
  function running() { return onScreen && !document.hidden && !motionQuery.matches; }

  function frame(now) {
    raf = 0;
    if (!running()) return;
    raf = requestAnimationFrame(frame);
    var dt = (now - last) / 1000;
    if (dt < 1 / FPS - 0.004) return;
    last = now;
    dt = Math.min(dt, 0.1);
    time += dt;
    wind = 0.1 + 0.55 * noise(time * 0.11, 0.5, 95);
    push *= Math.exp(-dt * 1.6);
    if (before) {
      change += dt / DISSOLVE;
      if (change >= 1) before = null; else move(before, dt);
    }
    move(season, dt);
    draw();
  }
  function refresh() {
    if (!live) return;
    draw();
    if (running() && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  function relayout() { layout(); refresh(); }

  // ── the season ──
  function today() {
    // March to May is spring, and so on.
    return SEASONS[Math.floor((new Date().getMonth() + 10) % 12 / 3)];
  }
  var buttons = {};
  function setSeason(name) {
    if (season && name !== season && !motionQuery.matches) { before = season; change = 0; }
    season = name;
    SEASONS.forEach(function (s) { buttons[s].setAttribute('aria-pressed', String(s === name)); });
    refresh();
  }
  var group = document.createElement('div');
  group.className = 'seasons';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Season of the background');
  SEASONS.forEach(function (s) {
    var b = buttons[s] = document.createElement('button');
    b.type = 'button';
    b.textContent = s.charAt(0).toUpperCase() + s.slice(1);
    b.addEventListener('click', function () { setSeason(s); });
    group.appendChild(b);
  });
  strip.insertBefore(group, strip.firstChild);
  var asked = (/[?&]season=(\w+)/.exec(location.search) || [])[1];
  setSeason(SEASONS.indexOf(asked) >= 0 ? asked : today());

  // Moving the pointer stirs the air.
  hero.addEventListener('pointermove', function (e) {
    var r = hero.getBoundingClientRect(), x = e.clientX - r.left;
    if (pointer.on) push = Math.max(-1.6, Math.min(1.6, push - (x - pointer.x) * 0.004));
    pointer.x = x;
    pointer.y = e.clientY - r.top;
    pointer.on = true;
  });
  function release() { pointer.on = false; }
  hero.addEventListener('pointerleave', release);
  hero.addEventListener('pointercancel', release);
  hero.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') release(); });

  function onChange(q, fn) {
    if (q.addEventListener) q.addEventListener('change', fn); else if (q.addListener) q.addListener(fn);
  }
  onChange(darkQuery, function () { shades = {}; if (live) { still = {}; bits = {}; shown.fill(-1); refresh(); } });
  onChange(motionQuery, refresh);
  document.addEventListener('visibilitychange', refresh);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      if (onScreen) refresh();
    }).observe(hero);
  }

  // The characters and the name need their fonts before anything is measured.
  function start() {
    relayout();
    if ('ResizeObserver' in window) new ResizeObserver(function () {
      if (hero.clientWidth !== W || hero.clientHeight - strip.offsetHeight !== H) relayout();
    }).observe(hero);
    else window.addEventListener('resize', relayout);
  }
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('12px "IBM Plex Mono"'), document.fonts.ready]).then(start, start);
  } else start();
})();
