// Hero background: Boulder's Flatirons, seen from Chautauqua, behind a tree
// that follows the season. It is a print made of character cells: flat blocks,
// chain mesh, contour lines and runs of letters, with engraved rock and bark
// and cut-paper stars showing through, on grainy paper. The season comes from
// the visitor's date, light mode is day and dark mode is night. The names in
// the bottom strip show the other seasons, and ?season=autumn starts on one.
// The animation pauses off screen or in a hidden tab, and holds a single frame
// when the visitor prefers reduced motion.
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

  // Inks. Each palette below lists them in this order, after 0 for none.
  var INK = 1, PALE = 2, LEAF = 3, LEAF2 = 4, LEAF3 = 5, RIDGE = 6, TYPE = 7,
      GLOW = 8, GLOW2 = 9, LINE = 10, LINE2 = 11, ROCK = 12, ROCK2 = 13,
      COLD = 14, GROUND = 15, HILL = 16, ORB = 17, SNOW = 18;
  var COLORS = {
    //         ink        pale       leaf       leaf2      leaf3      ridge      type       glow       glow2      line       line2      rock       rock2      cold       ground     hill       orb        snow
    dark: {
      spring: ['#070608', '#fff0d8', '#a3195b', '#ff4f9e', '#ffc4dc', '#45454c', '#0c0b0e', '#231a4d', '#3b1a52', '#ffe02e', '#d23c9b', '#b9542f', '#2e1216', '#86b81f', '#7ba823', '#17251a', '#ffe9b0', '#fff0d8'],
      summer: ['#070608', '#fff0d8', '#2d6b2a', '#86b81f', '#ffd91f', '#45454c', '#0c0b0e', '#0f2b3a', '#1c3560', '#ffe02e', '#7d9bff', '#b9542f', '#2e1216', '#3f63ff', '#5f8f1f', '#12251f', '#ffe9b0', '#fff0d8'],
      autumn: ['#070608', '#fff0d8', '#a5121f', '#ff3a17', '#ffa51c', '#45454c', '#0c0b0e', '#2d1440', '#4a1430', '#ffe02e', '#c23a93', '#b9542f', '#2e1216', '#3f63ff', '#b8571c', '#251a1c', '#ffe9b0', '#fff0d8'],
      winter: ['#070608', '#fff0d8', '#e8391d', '#e8391d', '#ff7a1a', '#45454c', '#0c0b0e', '#151b4a', '#2b1a58', '#ffe02e', '#7d9bff', '#b9542f', '#2e1216', '#3f63ff', '#dcc7a6', '#171b33', '#ffe9b0', '#fff0d8']
    },
    light: {
      spring: ['#fff3dc', '#2a2326', '#d61f74', '#ff62aa', '#ffb3d3', '#7b7b80', '#1b191c', '#cfdcff', '#e9c8ee', '#ffd400', '#b32c86', '#d9774a', '#f3c69a', '#4f8f1a', '#8fc12a', '#cfe0a0', '#ff9d1c', '#ffffff'],
      summer: ['#fff3dc', '#2a2326', '#3b8a34', '#8fc12a', '#ffd400', '#7b7b80', '#1b191c', '#bfe3ee', '#a9c4ff', '#ffd400', '#3a5bff', '#d9774a', '#f3c69a', '#2444ff', '#8fc12a', '#c5dc95', '#ff9d1c', '#ffffff'],
      autumn: ['#fff3dc', '#2a2326', '#c81d24', '#ff4a1a', '#ffa51c', '#7b7b80', '#1b191c', '#f0d2e6', '#ffd3a1', '#ffd400', '#b32c86', '#d9774a', '#f3c69a', '#2444ff', '#d98a3a', '#e7cfa2', '#ff9d1c', '#ffffff'],
      winter: ['#fff3dc', '#2a2326', '#f5281a', '#f5281a', '#ff7a1a', '#7b7b80', '#1b191c', '#cfdcff', '#e3cdf0', '#ffd400', '#2444ff', '#d9774a', '#f3c69a', '#2444ff', '#a9b8de', '#d4dcf2', '#ff9d1c', '#ffffff']
    }
  };
  // The engravings and the paper stars keep their colours all year.
  var PLATES = {
    dark: { rock: '#f2b27c', bark: '#f7e2c0', wood: '#1a0e14', star: '#ffd51a', word: '#ff1a3c', word2: '#e3122f', edge: '#ffe02e', edge2: '#ffc21f', fleck: 255 },
    light: { rock: '#3a1712', bark: '#fff3dc', wood: '#2a1a1c', star: '#ffc800', word: '#ff1a3c', word2: '#e3122f', edge: '#ffd400', edge2: '#ffc21f', fleck: 120 }
  };

  // Zones, from back to front. The one in front draws the contour between two.
  var AIR = 1, AIR2 = 2, FOREST = 3, SHADOW = 4, SLAB = 5, HOT = 6, LEDGE = 7, SLOPE = 8, PINES = 9,
      FIELD = 10, FIELD2 = 11, LOW = 12, MIDDLE = 13, HIGH = 14, MOON = 15, KNOT = 16;
  var CONTOUR = [0, 0, LINE2, PALE, LINE2, LINE2, LINE2, 0, 0, COLD, 0, COLD, LINE2, LINE, LINE, LINE2, LINE];

  // Textures printed over a block.
  var MESH = 1, FINE = 2;

  var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function theme() { return darkQuery.matches ? 'dark' : 'light'; }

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

  // ── a grid of cells ──
  // Characters are kept as places in this list. The five arrows are drawn.
  var GLYPHS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ+*.=/|\\-v√∞≈∑∂Ω∫×';
  var ARROWS = 100;
  var MATH = '√∞≈∑∂Ω∫×+=';
  function glyph(c) { return GLYPHS.indexOf(c); }
  function pick(set, r) { return glyph(set.charAt(Math.min(set.length - 1, Math.floor(r * set.length)))); }
  // Letters come in runs, with the odd stutter, like a printout.
  function letter(x, y, s) {
    var h = hash(x, y, s);
    return h < 0.3 ? glyph('AAMZ'.charAt(Math.floor(noise(x / 7, y * 3.7, s) * 3.99))) : 1 + Math.floor((h - 0.3) / 0.7 * 25.99);
  }

  var LAYERS = ['zone', 'bg', 'tex', 'texInk', 'plate', 'ch', 'ink'];
  function Grid(n) {
    var g = this;
    LAYERS.forEach(function (k) { g[k] = new Uint8Array(n); });
  }
  Grid.prototype.copy = function (g) { for (var i = 0; i < LAYERS.length; i++) this[LAYERS[i]].set(g[LAYERS[i]]); };
  Grid.prototype.set = function (i, zone, bg, tex, texInk) {
    this.zone[i] = zone;
    this.bg[i] = bg;
    this.tex[i] = tex || 0;
    this.texInk[i] = texInk || 0;
    this.plate[i] = this.ch[i] = this.ink[i] = 0;
  };
  Grid.prototype.type = function (i, ch, ink) { this.ch[i] = ch; this.ink[i] = ink; };

  var TWIGS = 5;        // branchings drawn; the finest ones only hold leaves
  var ROCKS = 1, SCRIPT = 2, BARK = 4;    // plates a cell can show, from back to front, added together
  var W, H, dpr, cw, ch, cols, rows, narrow, upright;
  var mask, land, still, live, other, shown, plates, grain;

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
    placeName();
    growTree();
  }

  function growTree() {
    var n = cols * rows, u = land.unit;
    var wood = land.wood = new Float32Array(n);     // how thick the branch here is
    var lean = land.lean = new Float32Array(n);     // which way it runs
    var side = land.side = new Float32Array(n);     // -1 to 1 across it
    var tips = [], limbs, r, dry;
    var bx = W * (narrow ? 0.76 : 0.785);
    var by = land.ground[Math.round(bx / cw)] + (narrow ? 10 : 58) * u;
    var tall;

    function branch(x, y, ang, len, w, depth) {
      var steps = Math.max(2, Math.ceil(len / 3)), bend = (r() - 0.5) * 0.5, limb = [];
      for (var i = 0; i <= steps; i++) {
        var f = i / steps, a = ang + bend * f, ww = w * (1 - 0.36 * f);
        if (i) { x += Math.sin(a) * len / steps; y -= Math.cos(a) * len / steps; }
        if (depth === 0) ww *= 1 + 0.9 * Math.pow(1 - f, 5);     // roots
        limb.push([x, y, a, ww]);
        var half = Math.max(0, ww / 2);
        for (var o = -half; !dry && depth < TWIGS - (narrow ? 1 : 0) && o <= half + 0.01; o += cw * 0.5) {
          var cx = Math.floor((x + Math.cos(a) * o) / cw), cy = Math.floor((y + Math.sin(a) * o) / ch);
          if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
          var k = cy * cols + cx;
          if (ww > wood[k]) { wood[k] = ww; lean[k] = a; side[k] = half ? o / half : 0; }
        }
      }
      ang += bend;
      if (depth < TWIGS + 1) limbs.push(limb);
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
      limbs = [];
      r = randomFrom(64);
      branch(bx, by, 0.05, tall * 0.25, tall * 0.062, 0);
    }
    dry = true;
    grow(1000);
    var up = 0, out = 0;
    tips.forEach(function (t) { up = Math.max(up, by - t.y); out = Math.max(out, Math.abs(t.x - bx)); });
    dry = false;
    var room = narrow ? Math.min(by - land.name.top - land.name.high + 8, 340) : by - 80;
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
    land.limbs = limbs;
    land.tree = { x: bx, y: by, tall: tall };
  }

  // ── the name, written across the sky ──
  // Fills a shape at one pixel to the block, and reads back the blocks it covers.
  function raster(nx, ny, w, h, paint) {
    var c = document.createElement('canvas');
    c.width = nx;
    c.height = ny;
    var p = c.getContext('2d', { willReadFrequently: true });
    p.scale(1 / w, 1 / h);
    paint(p);
    var d = p.getImageData(0, 0, nx, ny).data, out = new Uint8Array(nx * ny);
    for (var i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] > 118 ? 1 : 0;
    return out;
  }

  // One stroke of a broad pen along a curve, thickest at `belly`.
  function stroke(p, pts, width, belly) {
    var a = [], b = [], n = 60;
    for (var i = 0; i <= n; i++) {
      var t = i / n, s = 1 - t;
      var k = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t], x = 0, y = 0;
      for (var j = 0; j < 4; j++) { x += k[j] * pts[j][0]; y += k[j] * pts[j][1]; }
      var w = width * Math.pow(t < belly ? t / belly : (1 - t) / (1 - belly), 0.8) / 2;
      // The nib is held at an angle, as in a flourish.
      a.push([x + w * 0.42, y + w]);
      b.push([x - w * 0.42, y - w]);
    }
    p.beginPath();
    a.concat(b.reverse()).forEach(function (q, i) { if (i) p.lineTo(q[0], q[1]); else p.moveTo(q[0], q[1]); });
    p.fill();
  }

  // "Rocco" in a round hand (outlines from Great Vibes, SIL OFL), written
  // across the mountain, with a flourish that runs on behind the tree. The box
  // is the left, top, right and bottom of the outline.
  var NAME = 'M894 42Q866 42 838 29Q811 16 787 -9Q752 -45 726 -96Q701 -146 683 -200Q665 -253 655 -298Q645 -342 641 -366Q604 -295 564 -226Q525 -156 464 -89Q406 -26 337 6Q268 39 194 39Q171 39 147 36Q81 28 50 -2Q19 -32 19 -66Q19 -103 52 -133Q85 -163 146 -163Q166 -163 189 -159Q212 -155 237 -146Q248 -142 248 -137Q248 -133 240 -133Q235 -133 232 -134Q199 -146 173 -146Q131 -146 109 -122Q87 -97 87 -68Q87 -40 111 -16Q135 8 185 8Q248 8 301 -22Q354 -51 400 -102Q446 -154 488 -220Q530 -285 570 -356Q637 -475 692 -572Q746 -670 807 -738Q780 -741 752 -742Q724 -743 695 -743Q632 -743 564 -736Q497 -730 434 -716Q349 -698 288 -662Q227 -627 192 -584Q156 -540 147 -496Q144 -480 144 -465Q144 -414 178 -386Q212 -358 256 -358Q284 -358 312 -370Q341 -381 364 -406Q383 -426 392 -444Q401 -461 402 -470Q403 -484 408 -484Q411 -484 414 -479Q416 -474 415 -469Q411 -446 401 -424Q391 -402 377 -387Q349 -358 313 -344Q277 -330 244 -330Q205 -330 170 -347Q136 -364 115 -396Q94 -429 94 -477Q94 -533 133 -592Q172 -650 250 -695Q329 -740 446 -757Q505 -765 560 -770Q616 -774 668 -774Q710 -774 750 -771Q790 -768 829 -763Q855 -790 864 -790Q871 -790 871 -779Q871 -775 870 -769Q869 -763 867 -757Q894 -753 920 -748Q945 -744 965 -738Q1044 -716 1080 -680Q1117 -645 1117 -604Q1117 -560 1078 -516Q1038 -472 966 -438Q895 -404 799 -388Q768 -383 744 -381Q721 -379 704 -378Q706 -368 713 -336Q720 -304 733 -260Q746 -217 766 -169Q787 -121 816 -78Q839 -44 863 -22Q887 0 914 0Q931 0 950 -9Q968 -18 988 -38Q1012 -62 1032 -92Q1052 -122 1066 -150Q1080 -177 1087 -193Q1093 -193 1096 -192Q1099 -191 1099 -184Q1095 -174 1085 -152Q1075 -131 1062 -104Q1048 -78 1032 -52Q1016 -26 1000 -8Q977 17 948 30Q920 42 894 42ZM662 -405Q691 -410 724 -412Q757 -414 789 -418Q841 -425 887 -446Q933 -466 968 -495Q1004 -524 1024 -556Q1044 -589 1044 -619Q1044 -687 953 -713Q935 -718 906 -723Q878 -728 855 -732Q807 -650 756 -571Q706 -492 662 -405ZM1147 0Q1106 0 1086 -30Q1067 -59 1067 -101Q1067 -140 1082 -182Q1098 -228 1126 -266Q1155 -304 1190 -328Q1224 -351 1258 -351Q1299 -351 1318 -323Q1338 -295 1338 -252Q1338 -222 1328 -189Q1318 -156 1301 -124Q1314 -111 1338 -111Q1366 -111 1386 -129Q1406 -147 1425 -193Q1437 -193 1437 -184Q1418 -138 1394 -116Q1369 -95 1331 -96Q1308 -96 1293 -109Q1265 -63 1226 -32Q1188 0 1147 0ZM1161 -22Q1184 -22 1207 -42Q1230 -61 1249 -86Q1268 -111 1276 -129Q1260 -158 1258 -172Q1255 -187 1255 -194Q1255 -213 1265 -223Q1275 -233 1285 -233Q1299 -233 1309 -221Q1311 -232 1312 -242Q1313 -251 1313 -260Q1313 -286 1304 -302Q1294 -319 1274 -319Q1253 -319 1230 -301Q1207 -283 1186 -253Q1166 -223 1151 -186Q1138 -155 1131 -128Q1124 -100 1124 -77Q1124 -52 1133 -37Q1142 -22 1161 -22ZM1511 4Q1456 4 1430 -25Q1403 -54 1403 -103Q1403 -126 1412 -156Q1421 -186 1436 -217Q1451 -248 1469 -272Q1498 -311 1533 -332Q1568 -354 1604 -354Q1642 -354 1658 -338Q1675 -321 1675 -299Q1675 -278 1665 -262Q1655 -245 1642 -235Q1630 -225 1621 -225Q1613 -225 1607 -231Q1615 -241 1624 -255Q1633 -269 1637 -282Q1641 -294 1641 -306Q1641 -332 1617 -332Q1588 -332 1560 -308Q1533 -284 1510 -246Q1488 -209 1474 -168Q1461 -126 1461 -91Q1461 -59 1474 -38Q1488 -17 1519 -17Q1560 -17 1591 -44Q1622 -70 1646 -110Q1670 -151 1688 -193Q1692 -193 1696 -192Q1700 -190 1700 -184Q1680 -134 1653 -91Q1626 -48 1592 -22Q1557 4 1511 4ZM1774 4Q1719 4 1692 -25Q1666 -54 1666 -103Q1666 -126 1675 -156Q1684 -186 1699 -217Q1714 -248 1732 -272Q1761 -311 1796 -332Q1831 -354 1867 -354Q1905 -354 1922 -338Q1938 -321 1938 -299Q1938 -278 1928 -262Q1918 -245 1906 -235Q1893 -225 1884 -225Q1876 -225 1870 -231Q1878 -241 1887 -255Q1896 -269 1900 -282Q1904 -294 1904 -306Q1904 -332 1880 -332Q1851 -332 1824 -308Q1796 -284 1774 -246Q1751 -209 1738 -168Q1724 -126 1724 -91Q1724 -59 1738 -38Q1751 -17 1782 -17Q1823 -17 1854 -44Q1885 -70 1909 -110Q1933 -151 1951 -193Q1955 -193 1959 -192Q1963 -190 1963 -184Q1943 -134 1916 -91Q1889 -48 1854 -22Q1820 4 1774 4ZM2011 0Q1970 0 1950 -30Q1931 -59 1931 -101Q1931 -140 1946 -182Q1962 -228 1990 -266Q2019 -304 2054 -328Q2088 -351 2122 -351Q2163 -351 2182 -323Q2202 -295 2202 -252Q2202 -222 2192 -189Q2182 -156 2165 -124Q2178 -111 2202 -111Q2230 -111 2250 -129Q2270 -147 2289 -193Q2301 -193 2301 -184Q2282 -138 2258 -116Q2233 -95 2195 -96Q2172 -96 2157 -109Q2129 -63 2090 -32Q2052 0 2011 0ZM2025 -22Q2048 -22 2071 -42Q2094 -61 2113 -86Q2132 -111 2140 -129Q2124 -158 2122 -172Q2119 -187 2119 -194Q2119 -213 2129 -223Q2139 -233 2149 -233Q2163 -233 2173 -221Q2175 -232 2176 -242Q2177 -251 2177 -260Q2177 -286 2168 -302Q2158 -319 2138 -319Q2117 -319 2094 -301Q2071 -283 2050 -253Q2030 -223 2015 -186Q2002 -155 1995 -128Q1988 -100 1988 -77Q1988 -52 1997 -37Q2006 -22 2025 -22Z', NAME_BOX = [19, -790, 2301, 42];
  function placeName() {
    var wide = W * (upright ? 0.87 : 0.515), top = upright ? 86 : Math.max(76, H * 0.1);
    // Short windows get a smaller name, stretched a little wider.
    var high = Math.min(wide * 0.44, narrow ? (land.low - top) * 0.46 : land.low - top - 150 * land.unit);
    wide = Math.min(wide, high * 3.1);
    land.name = { left: W * 0.045, top: top, wide: wide, high: high };
    // The moon hangs over the small letters.
    var R = Math.min(58 * Math.max(0.8, land.unit), Math.max(30, high * 0.2));
    land.moon = { x: land.name.left + wide * (upright ? 0.74 : 0.945), y: Math.max(R + 14, top + high * 0.13), r: R };
  }

  function writeName(p) {
    var w = NAME_BOX[2] - NAME_BOX[0], h = NAME_BOX[3] - NAME_BOX[1], u = land.unit;
    var n = land.name, left = n.left, sx = n.wide / w, sy = n.high / h, x = left + n.wide, y = n.top + n.high;
    p.save();
    p.transform(sx, 0, 0, sy, left - NAME_BOX[0] * sx, n.top - NAME_BOX[1] * sy);
    var path = new Path2D(NAME);
    p.fill(path);
    p.lineWidth = narrow ? 8 : 15;
    p.lineJoin = 'round';
    p.stroke(path);
    p.restore();
    if (!upright) stroke(p, [[x - 26 * u, y - n.high * 0.23], [x + W * 0.1, y - n.high * 0.98], [x + W * 0.24, y - n.high * 0.02], [W * 1.03, y - n.high * 0.75]], 36 * u, 0.55);
  }

  // The name is set in small square blocks with a contour round it, and prints
  // darker where it crosses the mountain.
  function printName() {
    var ink = PLATES[theme()], p = plate(land.low), step = Math.max(2, Math.round((narrow ? 2.4 : 3.6) * dpr)) / dpr;
    var nx = Math.ceil(W / step), ny = Math.ceil(land.low / step), on = raster(nx, ny, step, step, writeName);
    var trim = Math.max(1, Math.round((narrow ? 1.2 : 2) * dpr)) / dpr;
    land.word = new Uint8Array(cols * rows);
    [0, 1].forEach(function (pass) {
      for (var y = 0; y < ny; y++) {
        for (var x = 0; x < nx; x++) {
          if (!on[y * nx + x]) continue;
          var px = x * step, py = y * step, c = Math.min(cols - 1, Math.floor(px / cw)), rock = py > land.far[c];
          if (pass) {
            p.fillStyle = noise(px / 26, py / 15, 76) > 0.63 ? ink.word2 : ink.word;
            if (rock) p.fillStyle = noise(px / 26, py / 15, 76) > 0.56 ? ink.word : ink.word2;
            p.fillRect(px, py, step, step);
            continue;
          }
          p.fillStyle = rock ? ink.edge2 : ink.edge;
          p.fillRect(px - trim, py - trim, step + trim * 2, step + trim * 2);
          for (var v = Math.floor((py - trim) / ch); v <= (py + step + trim - 0.01) / ch; v++) {
            for (var q = Math.floor((px - trim) / cw); q <= (px + step + trim - 0.01) / cw; q++) {
              if (v < 0 || q < 0 || v >= rows || q >= cols) continue;
              var i = v * cols + q;
              land.word[i] = Math.min(255, land.word[i] + 1);
            }
          }
        }
      }
    });
    // Cells wholly inside a stroke can carry a letter.
    land.solid = Math.floor(cw / step) * Math.floor(ch / step);
    return p.canvas;
  }

  // Where the paper stars go, across and down the sky, then size and turn.
  var STARS = [[0.03, 0.13, 15, 0.2], [0.035, 0.36, 24, -0.25], [0.335, 0.1, 15, 0.5], [0.385, 0.215, 27, 0.12], [0.44, 0.07, 11, -0.4],
    [0.585, 0.21, 20, 0.35], [0.62, 0.09, 27, -0.15], [0.7, 0.24, 13, 0.3], [0.765, 0.13, 17, 0.1], [0.895, 0.2, 30, 0.22], [0.965, 0.42, 16, -0.3], [0.655, 0.47, 15, -0.1]];

  // ── plates: fine line work that shows through some of the cells ──
  function plate(height) {
    var c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = Math.min(canvas.height, Math.ceil(height / ch) * Math.round(ch * dpr));
    var p = c.getContext('2d');
    p.scale(dpr, dpr);
    p.lineCap = 'round';
    return p;
  }

  // A star is left out where the words, the name or the moon would cut into it.
  function placeStars() {
    land.star = new Uint8Array(cols * rows);
    land.stars = STARS.map(function (s) {
      return { x: s[0] * W, y: s[1] * (upright ? land.low : H), r: s[2] * (narrow ? 0.6 : Math.max(0.8, land.unit)), turn: s[3] };
    }).filter(function (s) {
      var under = [], clear = Math.hypot(s.x - land.moon.x, s.y - land.moon.y) > land.moon.r + s.r;
      for (var y = Math.floor((s.y - s.r * 1.2) / ch); y <= (s.y + s.r * 1.2) / ch; y++) {
        for (var x = Math.floor((s.x - s.r * 1.2) / cw); x <= (s.x + s.r * 1.2) / cw; x++) {
          var i = y * cols + x;
          if (x < 0 || y < 0 || x >= cols || y >= rows || !mask[i] || land.word[i]) clear = false; else under.push(i);
        }
      }
      if (clear) under.forEach(function (i) { land.star[i] = 1; });
      return clear;
    });
  }

  // Lines that swell and thin, collected by weight so each is stroked once.
  function Burin() { this.lines = [[], [], [], []]; }
  Burin.prototype.cut = function (x0, y0, x1, y1, weight) {
    if (weight > 0.08) this.lines[Math.min(3, Math.floor(weight * 4))].push(x0, y0, x1, y1);
  };
  Burin.prototype.ink = function (p, color, least, most) {
    p.strokeStyle = color;
    this.lines.forEach(function (l, n) {
      p.lineWidth = least + (most - least) * n / 3;
      p.beginPath();
      for (var i = 0; i < l.length; i += 4) { p.moveTo(l[i], l[i + 1]); p.lineTo(l[i + 2], l[i + 3]); }
      p.stroke();
    });
  };

  function engrave() {
    var ink = PLATES[theme()], S = land.scale, p = plate(land.low), night = darkQuery.matches;
    // Strata follow the tilt of the slabs, up and to the right.
    slabs().forEach(function (s, n) {
      p.save();
      p.beginPath();
      s.pts.forEach(function (q, i) { if (i) p.lineTo(q[0], q[1]); else p.moveTo(q[0], q[1]); });
      p.clip();
      var b = new Burin(), dx = 0.68, dy = -0.73, len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0), gap = narrow ? 2.6 : 3.1;
      for (var o = -len / 2; o < len / 2; o += gap) {
        var wob = 0, px = null, py;
        for (var t = -len / 2; t < len / 2; t += 5) {
          wob = (noise(t / 38, o / 11, 101 + n) - 0.5) * 5;
          var x = (s.x0 + s.x1) / 2 + dx * t - dy * (o + wob), y = (s.y0 + s.y1) / 2 + dy * t + dx * (o + wob);
          var tone = 0.2 + 1.1 * noise(t / (95 * S), o / (13 * S), 48) - 0.35 * noise(t / 16, o / 5, 103);
          if (px !== null) b.cut(px, py, x, y, night ? tone : 1 - tone);
          px = x; py = y;
        }
      }
      b.ink(p, ink.rock, 0.45, narrow ? 1.5 : 2);
      p.restore();
    });
    var out = {};
    out[SCRIPT] = printName();
    placeStars();
    // Paper stars, each cut a little unevenly.
    p.fillStyle = ink.star;
    land.stars.forEach(function (s, n) {
      p.beginPath();
      for (var i = 0; i < 10; i++) {
        var a = s.turn + i * Math.PI / 5 + (hash(n, i, 111) - 0.5) * 0.2, r = s.r * (i % 2 ? 0.4 : 0.86 + 0.36 * hash(n, i, 112));
        p.lineTo(s.x + Math.sin(a) * r, s.y - Math.cos(a) * r);
      }
      p.closePath();
      p.fill();
    });
    out[ROCKS] = p.canvas;

    // The tree: each limb is a dark shape with its grain cut along it.
    p = plate(land.tree.y + 20 * land.unit);
    p.strokeStyle = p.fillStyle = ink.wood;
    function sides(limb, grow) {
      p.beginPath();
      var i, q;
      for (i = 0; i < limb.length; i++) { q = limb[i]; p.lineTo(q[0] - Math.cos(q[2]) * (q[3] / 2 + grow), q[1] - Math.sin(q[2]) * (q[3] / 2 + grow)); }
      for (i--; i >= 0; i--) { q = limb[i]; p.lineTo(q[0] + Math.cos(q[2]) * (q[3] / 2 + grow), q[1] + Math.sin(q[2]) * (q[3] / 2 + grow)); }
      p.closePath();
      p.fill();
    }
    var bark = new Burin();
    land.limbs.slice().reverse().forEach(function (limb) { sides(limb, 1.6); });
    land.limbs.forEach(function (limb, n) {
      var n0 = Math.max(1, Math.round(limb[0][3] / 2.7));
      for (var j = 0; j <= n0; j++) {
        var s = n0 ? j / n0 * 2 - 1 : 0;
        for (var i = 1; i < limb.length; i++) {
          var a = limb[i - 1], q = limb[i], wa = a[3] / 2 * s, wq = q[3] / 2 * s;
          // Moonlight falls from the left.
          var tone = (0.62 - 0.45 * s) * (0.55 + 0.8 * noise(i / 5, j * 1.7 + n * 9, 113));
          if (a[3] < 3) tone = Math.max(0.3, tone);
          bark.cut(a[0] + Math.cos(a[2]) * wa, a[1] + Math.sin(a[2]) * wa, q[0] + Math.cos(q[2]) * wq, q[1] + Math.sin(q[2]) * wq, tone);
        }
      }
    });
    bark.ink(p, ink.bark, 0.4, narrow ? 1.1 : 1.6);
    out[BARK] = p.canvas;
    return out;
  }

  // A tile of paper grain, pressed into every cell.
  var GX = 40, GY = 24;
  function paper() {
    var c = document.createElement('canvas');
    c.width = Math.round(GX * cw * dpr);
    c.height = Math.round(GY * ch * dpr);
    var p = c.getContext('2d'), d = p.createImageData(c.width, c.height), light = PLATES[theme()].fleck, night = darkQuery.matches;
    for (var y = 0, i = 0; y < c.height; y++) {
      for (var x = 0; x < c.width; x++, i += 4) {
        var h = hash(x, y, 121), worn = noise(x / 5 / dpr, y / 5 / dpr, 122) * noise(x / 1.6 / dpr, y / 1.6 / dpr, 123);
        if (h > 0.95 - worn * 0.2) { d.data[i] = light; d.data[i + 1] = light * 0.93; d.data[i + 2] = light * 0.8; d.data[i + 3] = 12 + 30 * worn; }
        else d.data[i + 3] = night ? 10 + 150 * worn * h : 6 + 16 * worn;
      }
    }
    p.putImageData(d, 0, 0);
    return c;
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
    mask = new Uint8Array(cols * rows);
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
        var torn = noise(x / 5, y / 2.4, 97) * 0.75 + hash(x, y, 98) * 0.25;
        mask[y * cols + x] = m > 0.12 + 0.7 * torn ? Math.round(2 + 5 * m) : 0;
      }
    }
  }

  // ── what does not move, drawn once for each season ──
  function slabs() {
    return SLABS.map(function (slab) {
      var pts = slab.map(function (p) { return [land.tip + (p[0] - 650) * land.scale, land.foot - p[1] * land.rise]; });
      var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
      return { pts: pts, x0: Math.min.apply(0, xs), x1: Math.max.apply(0, xs), y0: Math.min.apply(0, ys), y1: Math.max.apply(0, ys) };
    });
  }

  // The wooded mountain, a flat shape full of type, and the slabs of rock on it.
  function drawFlatirons(g, winter) {
    var S = land.scale, x, y, i;
    for (x = 0; x < cols; x++) {
      var end = Math.min(rows - 1, Math.floor(land.mid[x] / ch));
      for (y = Math.max(0, Math.floor(land.far[x] / ch)); y <= end; y++) {
        i = y * cols + x;
        g.set(i, FOREST, RIDGE);
        if (noise(x / 5, y * 5.3, 43) + 0.25 * noise(x / 30, y / 9, 44) > 0.62) g.type(i, letter(x, y, 41), TYPE);
      }
    }
    slabs().forEach(function (s, n) {
      for (var y = Math.max(0, Math.floor(s.y0 / ch)); y <= Math.min(rows - 1, s.y1 / ch); y++) {
        for (var x = Math.max(0, Math.floor(s.x0 / cw)); x <= Math.min(cols - 1, s.x1 / cw); x++) {
          var px = (x + 0.5) * cw, py = (y + 0.5) * ch, inside = false, dark = 1e9;
          for (var i = 0, j = s.pts.length - 1; i < s.pts.length; j = i++) {
            var a = s.pts[j], b = s.pts[i], ex = b[0] - a[0], ey = b[1] - a[1];
            if ((a[1] > py) !== (b[1] > py) && px < ex * (py - a[1]) / ey + a[0]) inside = !inside;
            var t = Math.max(0, Math.min(1, ((px - a[0]) * ex + (py - a[1]) * ey) / (ex * ex + ey * ey)));
            if (ey > Math.abs(ex) * 0.6) dark = Math.min(dark, Math.hypot(px - a[0] - t * ex, py - a[1] - t * ey));
          }
          if (!inside) continue;
          var k = y * cols + x, along = px * 0.68 - py * 0.73, across = px * 0.73 + py * 0.68;
          var vein = noise(along / (80 * S), across / (17 * S), 48 + n) * 0.75 + noise(x / 3.2, y / 2, 49) * 0.25;
          if (dark < (n === 5 ? 11 : 15) * S) g.set(k, SHADOW, INK, MESH, ROCK);
          else if (winter && vein < 0.31) { g.set(k, LEDGE, SNOW); if (vein > 0.27) { g.tex[k] = MESH; g.texInk[k] = RIDGE; } }
          else if (vein > 0.6) { g.set(k, HOT, ROCK, vein < 0.65 ? MESH : 0, ROCK2); }
          else {
            g.set(k, SLAB, ROCK2);
            g.plate[k] = ROCKS;
            if (noise(x / 4, y * 3.1, 45) > 0.8) g.type(k, letter(x, y, 46), PALE);
          }
        }
      }
    });
  }

  function drawStill(season) {
    var g = new Grid(cols * rows), u = land.unit, winter = season === 'winter';
    var x, y, k;
    drawFlatirons(g, winter);

    // The near slope, in mesh.
    for (x = 0; x < cols; x++) {
      var from = Math.floor(land.mid[x] / ch), to = Math.min(rows - 1, Math.floor(land.ground[x] / ch));
      for (y = from; y <= to; y++) {
        k = y * cols + x;
        g.set(k, SLOPE, HILL, noise(x / 8, y / 3, 47) > 0.5 ? MESH : 0, INK);
        if (y === from && winter) g.set(k, SLOPE, SNOW, FINE, HILL);
      }
    }

    // Pines: stepped shapes filled with arrows that point up.
    land.pines.forEach(function (p) {
      for (var i = 0; i < p.n; i++) {
        var y = p.base - p.n + i, half = Math.round(0.3 + i * 0.36 + (i % 3) * 0.7);
        for (var dx = -half; dx <= half; dx++) {
          var x = p.x + dx, k = y * cols + x;
          if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
          g.set(k, PINES, INK);
          if (winter && i % 3 === 0 && dx < half * 0.4) g.set(k, PINES, SNOW);
          else if ((x + y) % 2 || hash(x, y, 55) > 0.7) g.type(k, ARROWS + 2, COLD);
        }
      }
    });

    // The ground breaks up toward the bottom of the page.
    var tr = land.tree, wide = tr.tall * 0.52;
    for (x = 0; x < cols; x++) {
      var top = Math.floor(land.ground[x] / ch);
      for (y = top; y < rows; y++) {
        k = y * cols + x;
        var depth = (y - top) * ch / Math.max(1, H - land.low);
        var v = 0.98 - 0.75 * depth + (noise(x / 13, y / 3.4, 52) - 0.5) * 1.1 + (noise(x / 4, y / 1.6, 56) - 0.5) * 0.35;
        if (v > 0.98) g.set(k, FIELD2, GROUND);
        else if (v > 0.74) g.set(k, FIELD, INK, MESH, GROUND);
        else if (v > 0.52) g.set(k, FIELD, 0, FINE, GROUND);
        else g.set(k, 0, 0);
        // What the tree has dropped.
        if (season === 'autumn' || season === 'spring') {
          var ex = ((x + 0.5) * cw - tr.x) / wide, ey = ((y + 0.5) * ch - tr.y - 14 * u) / (wide * 0.2);
          var here = 1 - ex * ex - ey * ey + (noise(x / 5, y / 2, 57) - 0.5) * 1.5;
          if (here > 0.62) { k = y * cols + x; g.set(k, here > 0.95 ? MIDDLE : LOW, here > 1.15 ? LEAF3 : here > 0.95 ? LEAF2 : LEAF, here < 0.78 ? MESH : 0, INK); }
        }
      }
    }

    // The tree shows over whatever is behind it, with a few blocks set in the trunk.
    for (y = 0; y < rows; y++) {
      for (x = 0; x < cols; x++) {
        k = y * cols + x;
        if (!land.bark[k]) continue;
        g.plate[k] = BARK;
        g.ch[k] = 0;
        if (land.wood[k] > cw * 2.4 && Math.abs(land.side[k]) < 0.7) {
          var knot = noise(x / 3.4, y / 2.6, 65);
          if (knot > 0.7) g.set(k, KNOT, winter ? LEAF : LEAF2, knot < 0.76 ? MESH : 0, INK);
          else if (noise(x / 3, y * 2.3, 62) > 0.66) g.type(k, letter(x, y, 63), PALE);
        }
      }
    }
    // Snow lies along the tops of the branches.
    if (winter) {
      for (y = 1; y < rows; y++) {
        for (x = 0; x < cols; x++) {
          k = y * cols + x;
          if (land.wood[k] > 7 * u && !land.wood[k - cols] && Math.abs(land.lean[k]) > 0.5 && noise(x / 4, y / 2, 64) > 0.45) g.set(k - cols, LEDGE, SNOW);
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
    var night = darkQuery.matches, x, y, i;
    var ox = land.moon.x, oy = land.moon.y, R = land.moon.r;
    for (y = 0; y < rows; y++) {
      for (x = 0; x < cols; x++) {
        i = y * cols + x;
        var z = g.zone[i], sky = z === 0 && y * ch < land.far[x];
        if (sky) {
          var px = (x + 0.5) * cw, py = (y + 0.5) * ch, bark = g.plate[i];
          var dx = (px - ox) / R, dy = (py - oy) / R, d = Math.sqrt(dx * dx + dy * dy);
          var bite = night ? Math.sqrt((dx - 0.5) * (dx - 0.5) + (dy + 0.22) * (dy + 0.22)) : 2;
          if (d < 1 && bite > 0.86) {
            var face = noise(x / 3.5, y / 2, 71);
            g.set(i, MOON, ORB, face > 0.62 ? MESH : 0, night ? RIDGE : ROCK);
            if (face < 0.34 && R > 44) g.type(i, letter(x, y, 72), TYPE);
            continue;
          }
          // Blocks of coloured air gather round the skyline and the tree.
          var a = land.air[i];
          if (a > 0.02) {
            var v = a * 0.62 + (noise(x / 11 + time * 0.035, y / 4.2, 73) - 0.5) * 0.85 + (noise(x / 3.6 + time * 0.06, y / 1.7, 74) - 0.5) * 0.34;
            if (v > 0.3) g.set(i, v > 0.5 ? AIR2 : AIR, v > 0.5 ? GLOW2 : v > 0.4 ? GLOW : 0, v > 0.62 || v < 0.4 ? MESH : 0, v > 0.62 ? GLOW : GLOW2);
            g.plate[i] = bark;
          }
          var h = hash(x, y, 75);
          if (night && !bark && h < 0.012 && Math.sin(time * (0.3 + h * 60) + h * 9000) > -0.4) g.type(i, h < 0.003 ? glyph('+') : h < 0.0045 ? glyph('*') : glyph('.'), PALE);
        }
        if (land.word[i] && (z <= LEDGE || z === MOON)) {
          g.plate[i] |= SCRIPT;
          g.ch[i] = 0;
          if (z >= FOREST && g.plate[i] < BARK && land.word[i] >= land.solid && noise(x / 4, y * 4.7, 77) > 0.82) g.type(i, letter(x, y, 78), PALE);
        }
        if (land.star[i]) { g.plate[i] |= ROCKS; g.ch[i] = 0; }
      }
    }
  }

  function drawLeaves(g, season) {
    if (season === 'winter') return;
    var night = darkQuery.matches, u = land.unit, full = season === 'summer' ? 0.06 : 0.17, gap = season === 'summer' ? 0.1 : 0.2;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var i = y * cols + x, c = land.crown[i];
        if (!c) continue;
        var px = x * cw / u, py = y * ch / u;
        // Gusts pass through the crown from right to left.
        var gust = noise(px / 95 + time * (0.35 + wind * 0.6), py / 70, 80) - 0.5;
        var v = c + (noise(px / 26, py / 24, 82) - 0.5) * 0.8 + gust * 0.2 - full;
        if (v < gap) continue;
        var light = land.lit[i] + (noise(px / 44, py / 34, 83) - 0.5) * 0.8 + (noise(px / 15, py / 17, 84) - 0.5) * 0.22 + gust * 0.4;
        light -= 0.25 * (1 - smooth(gap, 0.6, v));
        if (light < 0.2) g.set(i, LOW, night ? INK : LEAF, MESH, night ? LEAF : TYPE);
        else if (light < 0.42) g.set(i, LOW, LEAF, light > 0.33 ? FINE : 0, INK);
        else if (light < 0.68) g.set(i, MIDDLE, LEAF2, light < 0.49 ? MESH : 0, LEAF);
        else g.set(i, HIGH, LEAF3, light < 0.73 ? MESH : 0, LEAF2);
        if (light > 0.3 && noise(x / 4.5, y * 4.1, 85) > 0.7) g.type(i, pick(MATH, hash(x, y, 86)), light < 0.42 ? PALE : TYPE);
      }
    }
  }

  // The ground is a field of arrows that lean with the wind.
  function drawField(g) {
    for (var x = 0; x < cols; x++) {
      var top = Math.max(0, Math.floor(land.ground[x] / ch));
      for (var y = top; y < rows; y++) {
        var i = y * cols + x, z = g.zone[i];
        if (g.plate[i] || z > FIELD2) continue;
        var depth = (y - top) * ch / Math.max(1, H - land.low);
        if (noise(x / 9, y * 1.9, 90) + 0.12 * (hash(x, y, 92) - 0.5) < (z ? 0.6 : 0.56 + 0.2 * depth)) continue;
        var b = noise(x * 0.05 + time * (0.5 + wind), y * 0.16, 91) + push * 0.2;
        g.type(i, ARROWS + Math.max(0, Math.min(4, Math.floor(b * 5))), z === FIELD2 ? TYPE : COLD);
      }
    }
  }

  function drawFalling(g, season) {
    falling(season).forEach(function (b) {
      var x = Math.floor(b.x / cw), y = Math.floor(b.y / ch), i = y * cols + x;
      if (x < 0 || y < 0 || x >= cols || y >= rows) return;
      if (season === 'winter') {
        if (b.z > 0.9) g.set(i, 0, SNOW); else g.type(i, glyph(b.z > 0.72 ? '*' : b.z > 0.55 ? '+' : '.'), darkQuery.matches ? SNOW : COLD);
      } else if (season === 'summer') {
        var lit = Math.sin(time * (0.8 + b.z) + b.p);
        if (lit > 0.75) g.set(i, 0, LINE); else if (lit > 0.35) g.type(i, glyph('*'), LINE);
      } else {
        g.set(i, 0, LEAF + b.c);
        if (Math.sin(time * 3 + b.p) > 0 && x + 1 < cols) g.set(i + 1, 0, LEAF + b.c);
      }
    });
    if (!darkQuery.matches && season !== 'winter') {
      // A few birds: a loose flock, or a V heading south in autumn.
      var south = season === 'autumn', n = south ? 9 : 4, across = W + 500;
      var bx = across - (time * (south ? 34 : 26) + W * 0.45) % across - 100, by = narrow ? 150 : H * 0.3;
      for (var j = 0; j < n; j++) {
        var arm = Math.ceil(j / 2), px = bx + arm * 30 * land.unit, py = by + (south ? (j % 2 ? -1 : 0.8) * arm * 15 : 22 * Math.sin(j * 2.4)) * land.unit;
        var cx = Math.floor((px + (south ? 0 : j * 21)) / cw), cy = Math.floor(py / ch);
        if (cx > 0 && cy > 0 && cx < cols - 1 && cy * ch < land.far[cx] - ch && !land.crown[cy * cols + cx]) g.type(cy * cols + cx, glyph(Math.sin(time * (south ? 4 : 6) + j) > 0 ? 'v' : '-'), PALE);
      }
    }
  }

  function compose(g, season) {
    g.copy(still[season] || (still[season] = drawStill(season)));
    drawSky(g, season);
    drawField(g);
    drawLeaves(g, season);
    drawFalling(g, season);
  }

  // ── onto the canvas, only where something changed ──
  var season, before = null, change = 1;
  var tiles = {};
  function color(name, ink) { return COLORS[theme()][name][ink - 1]; }

  // A tile of texture the size of a cell, which joins up with its neighbours.
  function tile(tex, hex) {
    var key = tex + hex;
    if (tiles[key]) return tiles[key];
    var c = document.createElement('canvas'), w = c.width = Math.round(cw * dpr), h = c.height = Math.round(ch * dpr);
    var p = c.getContext('2d'), d = p.createImageData(w, h), n = parseInt(hex.slice(1), 16);
    var lines = tex === MESH ? 2 : 3, thick = tex === MESH ? 0.17 : 0.11;
    for (var y = 0, i = 0; y < h; y++) {
      for (var x = 0; x < w; x++, i += 4) {
        // Two waves, out of step, close up into links of chain.
        var wave = 0.27 * Math.cos((x + 0.5) / w * Math.PI * 2), at = (y + 0.5) / h * lines;
        var a = Math.abs((at + wave + 1) % 1 - 0.5), b = Math.abs((at - wave + 1) % 1 - 0.5);
        d.data[i] = n >> 16;
        d.data[i + 1] = n >> 8 & 255;
        d.data[i + 2] = n & 255;
        d.data[i + 3] = 255 * (1 - smooth(thick - 0.07, thick + 0.09, Math.min(a, b)));
      }
    }
    p.putImageData(d, 0, 0);
    return (tiles[key] = c);
  }

  function arrow(x, y, w, h, lean) {
    var r = Math.min(w, h * 0.62) * 0.52;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(lean);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.35);
    ctx.lineTo(r * 0.95, -r * 0.1);
    ctx.lineTo(r * 0.32, -r * 0.1);
    ctx.lineTo(r * 0.32, r * 1.25);
    ctx.lineTo(-r * 0.32, r * 1.25);
    ctx.lineTo(-r * 0.32, -r * 0.1);
    ctx.lineTo(-r * 0.95, -r * 0.1);
    ctx.fill();
    ctx.restore();
  }

  // Which sides of a cell, and which inner corners, have something behind them.
  function edges(g, x, y, i) {
    var z = g.zone[i], l = x > 0, r = x < cols - 1, t = y > 0, b = y < rows - 1, q = g.zone, e = 0;
    if (t && q[i - cols] < z) e |= 1;
    if (r && q[i + 1] < z) e |= 2;
    if (b && q[i + cols] < z) e |= 4;
    if (l && q[i - 1] < z) e |= 8;
    if (t && l && !(e & 9) && q[i - cols - 1] < z) e |= 16;
    if (t && r && !(e & 3) && q[i - cols + 1] < z) e |= 32;
    if (b && r && !(e & 6) && q[i + cols + 1] < z) e |= 64;
    if (b && l && !(e & 12) && q[i + cols - 1] < z) e |= 128;
    return e;
  }

  function draw() {
    compose(live, season);
    if (before) compose(other, before);
    var w = Math.round(cw * dpr), h = Math.round(ch * dpr), s = Math.max(1, Math.round((narrow ? 1 : 1.3) * dpr));
    for (var y = 0, i = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++, i++) {
        var old = before && noise(x / 6, y / 3, 99) * 0.8 + hash(x, y, 99) * 0.2 > change;
        var g = old ? other : live, name = old ? before : season;
        var level = mask[i], line = level ? CONTOUR[g.zone[i]] : 0, e = line ? edges(g, x, y, i) : 0;
        var id = level ? ((((((((g.bg[i] * 4 + g.tex[i]) * 32 + g.texInk[i]) * 8 + g.plate[i]) * 128 + g.ch[i]) * 32 + g.ink[i]) * 256 + e) * 32 + (e ? line : 0)) * 8 + level) * 4 + SEASONS.indexOf(name) : 0;
        if (id === shown[i]) continue;
        shown[i] = id;
        var X = x * w, Y = y * h;
        ctx.clearRect(X, Y, w, h);
        if (level) {
          ctx.globalAlpha = level / 7;
          if (g.bg[i]) { ctx.fillStyle = color(name, g.bg[i]); ctx.fillRect(X, Y, w, h); }
          if (g.tex[i]) ctx.drawImage(tile(g.tex[i], color(name, g.texInk[i])), X, Y);
          if (e) {
            ctx.fillStyle = color(name, line);
            if (e & 1) ctx.fillRect(X, Y, w, s);
            if (e & 2) ctx.fillRect(X + w - s, Y, s, h);
            if (e & 4) ctx.fillRect(X, Y + h - s, w, s);
            if (e & 8) ctx.fillRect(X, Y, s, h);
            if (e & 16) ctx.fillRect(X, Y, s, s);
            if (e & 32) ctx.fillRect(X + w - s, Y, s, s);
            if (e & 64) ctx.fillRect(X + w - s, Y + h - s, s, s);
            if (e & 128) ctx.fillRect(X, Y + h - s, s, s);
          }
          for (var n = ROCKS; n <= BARK; n *= 2) if (g.plate[i] & n) ctx.drawImage(plates[n], X, Y, w, h, X, Y, w, h);
          if (g.ch[i]) {
            ctx.fillStyle = color(name, g.ink[i]);
            if (g.ch[i] >= ARROWS) arrow(X, Y, w, h, (g.ch[i] - ARROWS - 2) * -0.5);
            else ctx.fillText(GLYPHS.charAt(g.ch[i]), X + w / 2, Y + h * 0.79);
          }
          ctx.globalAlpha = 1;
        }
        ctx.drawImage(grain, x % GX * w, y % GY * h, w, h, X, Y, w, h);
      }
    }
    canvas.classList.add('is-on');
  }

  // Everything that depends on the size of the page or the theme.
  function print() {
    tiles = {};
    still = {};
    bits = {};
    shown = new Float64Array(cols * rows).fill(-1);
    plates = engrave();
    grain = paper();
  }

  function layout() {
    W = hero.clientWidth;
    H = hero.clientHeight - strip.offsetHeight;
    narrow = W < 720;
    upright = H > W;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var size = narrow ? 9 : Math.max(9.5, Math.min(13, W / 130));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.font = size * dpr + 'px "IBM Plex Mono", "IBM Plex Sans", ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    cw = Math.max(1, Math.round(ctx.measureText('M').width)) / dpr;
    ch = Math.round(size * dpr * 1.12) / dpr;
    cols = Math.ceil(W / cw);
    rows = Math.ceil(H / ch);
    var n = cols * rows;
    live = new Grid(n);
    other = new Grid(n);
    survey();
    clearWords();
    surroundings();
    print();
  }

  // Which cells hold bark, and how close each is to the scenery.
  function surroundings() {
    var tr = land.tree, scale = narrow ? 0.6 : Math.max(0.8, land.unit);
    land.bark = new Uint8Array(cols * rows);
    land.air = new Float32Array(cols * rows);
    land.limbs.forEach(function (limb) {
      limb.forEach(function (q) {
        var half = q[3] / 2 + 2;
        for (var o = -half; o <= half; o += Math.min(half, cw / 2)) {
          var x = Math.floor((q[0] + Math.cos(q[2]) * o) / cw), y = Math.floor((q[1] + Math.sin(q[2]) * o) / ch);
          if (x >= 0 && y >= 0 && x < cols && y < rows) land.bark[y * cols + x] = 1;
        }
      });
    });
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var px = (x + 0.5) * cw, py = (y + 0.5) * ch;
        var ridge = 1 - (land.far[x] - py) / (130 * scale);
        var crown = 1.45 - Math.hypot((px - tr.x) / (tr.tall * 0.56), (py - tr.y + tr.tall * 0.62) / (tr.tall * 0.5));
        land.air[y * cols + x] = Math.max(0, Math.min(1, Math.max(ridge, crown)));
      }
    }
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
  onChange(darkQuery, function () { if (live) { print(); refresh(); } });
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
    Promise.all([document.fonts.load('12px "IBM Plex Mono"'), document.fonts.load('12px "IBM Plex Sans"', '√'), document.fonts.ready]).then(start, start);
  } else start();
})();
