// Hero background: raccoons in front of a big moon, with "Rocco" in red
// cursive. It is made like a print: blocks, chain mesh, contour lines and runs
// of letters set in character cells, raccoons typed in smaller characters, and
// cut-paper stars, on grainy paper. The raccoons watch the pointer and blink. Light mode is cream
// paper and dark mode is black. The animation pauses off screen or in a hidden
// tab, and holds a single frame when the visitor prefers reduced motion.
(function () {
  var hero = document.querySelector('.hero');
  var canvas = document.querySelector('.hero-scene');
  var title = document.querySelector('.title');
  var index = document.querySelector('.index');
  var strip = document.querySelector('.strip');
  var ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!hero || !ctx || !title || !index || !strip) return;

  var FPS = 15;

  // Inks, in the order the palettes list them, after 0 for none.
  var PALE = 1, TYPE = 2, GLOW = 3, GLOW2 = 4, LINE = 5, LINE2 = 6, MOON = 7, MOON2 = 8, COLD = 9;
  var COLORS = {
    //      pale       type       glow       glow2      line       line2      moon       moon2      cold
    dark: ['#fff0d8', '#5a2a08', '#151b4a', '#2b1a58', '#ffe02e', '#7d9bff', '#ffb52e', '#f0861c', '#3f63ff'],
    light: ['#2a2326', '#7a3a0c', '#cfdcff', '#e3cdf0', '#ffd400', '#2444ff', '#ffb52e', '#f58a1f', '#2444ff']
  };
  var PLATES = {
    dark: { star: '#ffd51a', word: '#ff1a3c', word2: '#e3122f', edge: '#ffe02e', rim: '#8fa6ff', fleck: 255 },
    light: { star: '#ffc800', word: '#ff1a3c', word2: '#e3122f', edge: '#ffd400', rim: '#1d1a26', fleck: 120 }
  };
  // The coat: the ground behind each part, its shaded, middle and lit
  // characters, and how light it is from 0 to 1.
  var COAT = [null,
    ['#2b2731', '#857c86', '#bdb0a8', '#f3e6d0', 0.5],     // grey fur
    ['#08070d', '#37326a', '#544d9c', '#7a72d0', 0.32],     // the mask, the rings and the feet
    ['#75675a', '#e0ceb0', '#fff2da', '#ffffff', 0.84],    // brows, muzzle and cheeks
    ['#050408', '#26222f', '#4a4458', '#8d86a0', 0.3],     // nose
    ['#3f2226', '#a85a4c', '#e08a68', '#ffbd98', 0.5],     // inside the ears
    ['#584c48', '#c2b09a', '#f0dec2', '#fff8ea', 0.78],    // pale rings
    ['#3a2219', '#a8623e', '#e39458', '#ffc68c', 0.55]     // brown back
  ];
  var FUR = 1, DARK = 2, WHITE = 3, NOSE = 4, EAR = 5, RING = 6, BACK = 7;

  // Zones, from back to front. The one in front draws the contour between two.
  var AIR = 1, AIR2 = 2, DISC = 3;
  var CONTOUR = [0, 0, LINE2, LINE];

  // Textures printed over a block.
  var MESH = 1;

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
  // ── a grid of cells ──
  // Characters are kept as places in this list.
  var GLYPHS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ+*.';
  function glyph(c) { return GLYPHS.indexOf(c); }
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
  Grid.prototype.set = function (i, zone, bg, tex, texInk) {
    this.zone[i] = zone;
    this.bg[i] = bg;
    this.tex[i] = tex || 0;
    this.texInk[i] = texInk || 0;
    this.plate[i] = this.ch[i] = this.ink[i] = 0;
  };
  Grid.prototype.type = function (i, ch, ink) { this.ch[i] = ch; this.ink[i] = ink; };

  var STAR = 1, COON = 2, SCRIPT = 4, FACE = 8;    // plates a cell can show, from back to front, added together
  var W, H, dpr, cw, ch, cols, rows, narrow, upright, unit;
  var mask, live, shown, plates, grain;
  var name, low, reach, word, solid, star, coats, faces, front, back, eyes, moon, look;

  // ── the name ──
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

  // "Rocco" in a round hand (outlines from Great Vibes, SIL OFL). The box is
  // the left, top, right and bottom of the outline.
  var NAME = 'M894 42Q866 42 838 29Q811 16 787 -9Q752 -45 726 -96Q701 -146 683 -200Q665 -253 655 -298Q645 -342 641 -366Q604 -295 564 -226Q525 -156 464 -89Q406 -26 337 6Q268 39 194 39Q171 39 147 36Q81 28 50 -2Q19 -32 19 -66Q19 -103 52 -133Q85 -163 146 -163Q166 -163 189 -159Q212 -155 237 -146Q248 -142 248 -137Q248 -133 240 -133Q235 -133 232 -134Q199 -146 173 -146Q131 -146 109 -122Q87 -97 87 -68Q87 -40 111 -16Q135 8 185 8Q248 8 301 -22Q354 -51 400 -102Q446 -154 488 -220Q530 -285 570 -356Q637 -475 692 -572Q746 -670 807 -738Q780 -741 752 -742Q724 -743 695 -743Q632 -743 564 -736Q497 -730 434 -716Q349 -698 288 -662Q227 -627 192 -584Q156 -540 147 -496Q144 -480 144 -465Q144 -414 178 -386Q212 -358 256 -358Q284 -358 312 -370Q341 -381 364 -406Q383 -426 392 -444Q401 -461 402 -470Q403 -484 408 -484Q411 -484 414 -479Q416 -474 415 -469Q411 -446 401 -424Q391 -402 377 -387Q349 -358 313 -344Q277 -330 244 -330Q205 -330 170 -347Q136 -364 115 -396Q94 -429 94 -477Q94 -533 133 -592Q172 -650 250 -695Q329 -740 446 -757Q505 -765 560 -770Q616 -774 668 -774Q710 -774 750 -771Q790 -768 829 -763Q855 -790 864 -790Q871 -790 871 -779Q871 -775 870 -769Q869 -763 867 -757Q894 -753 920 -748Q945 -744 965 -738Q1044 -716 1080 -680Q1117 -645 1117 -604Q1117 -560 1078 -516Q1038 -472 966 -438Q895 -404 799 -388Q768 -383 744 -381Q721 -379 704 -378Q706 -368 713 -336Q720 -304 733 -260Q746 -217 766 -169Q787 -121 816 -78Q839 -44 863 -22Q887 0 914 0Q931 0 950 -9Q968 -18 988 -38Q1012 -62 1032 -92Q1052 -122 1066 -150Q1080 -177 1087 -193Q1093 -193 1096 -192Q1099 -191 1099 -184Q1095 -174 1085 -152Q1075 -131 1062 -104Q1048 -78 1032 -52Q1016 -26 1000 -8Q977 17 948 30Q920 42 894 42ZM662 -405Q691 -410 724 -412Q757 -414 789 -418Q841 -425 887 -446Q933 -466 968 -495Q1004 -524 1024 -556Q1044 -589 1044 -619Q1044 -687 953 -713Q935 -718 906 -723Q878 -728 855 -732Q807 -650 756 -571Q706 -492 662 -405ZM1147 0Q1106 0 1086 -30Q1067 -59 1067 -101Q1067 -140 1082 -182Q1098 -228 1126 -266Q1155 -304 1190 -328Q1224 -351 1258 -351Q1299 -351 1318 -323Q1338 -295 1338 -252Q1338 -222 1328 -189Q1318 -156 1301 -124Q1314 -111 1338 -111Q1366 -111 1386 -129Q1406 -147 1425 -193Q1437 -193 1437 -184Q1418 -138 1394 -116Q1369 -95 1331 -96Q1308 -96 1293 -109Q1265 -63 1226 -32Q1188 0 1147 0ZM1161 -22Q1184 -22 1207 -42Q1230 -61 1249 -86Q1268 -111 1276 -129Q1260 -158 1258 -172Q1255 -187 1255 -194Q1255 -213 1265 -223Q1275 -233 1285 -233Q1299 -233 1309 -221Q1311 -232 1312 -242Q1313 -251 1313 -260Q1313 -286 1304 -302Q1294 -319 1274 -319Q1253 -319 1230 -301Q1207 -283 1186 -253Q1166 -223 1151 -186Q1138 -155 1131 -128Q1124 -100 1124 -77Q1124 -52 1133 -37Q1142 -22 1161 -22ZM1511 4Q1456 4 1430 -25Q1403 -54 1403 -103Q1403 -126 1412 -156Q1421 -186 1436 -217Q1451 -248 1469 -272Q1498 -311 1533 -332Q1568 -354 1604 -354Q1642 -354 1658 -338Q1675 -321 1675 -299Q1675 -278 1665 -262Q1655 -245 1642 -235Q1630 -225 1621 -225Q1613 -225 1607 -231Q1615 -241 1624 -255Q1633 -269 1637 -282Q1641 -294 1641 -306Q1641 -332 1617 -332Q1588 -332 1560 -308Q1533 -284 1510 -246Q1488 -209 1474 -168Q1461 -126 1461 -91Q1461 -59 1474 -38Q1488 -17 1519 -17Q1560 -17 1591 -44Q1622 -70 1646 -110Q1670 -151 1688 -193Q1692 -193 1696 -192Q1700 -190 1700 -184Q1680 -134 1653 -91Q1626 -48 1592 -22Q1557 4 1511 4ZM1774 4Q1719 4 1692 -25Q1666 -54 1666 -103Q1666 -126 1675 -156Q1684 -186 1699 -217Q1714 -248 1732 -272Q1761 -311 1796 -332Q1831 -354 1867 -354Q1905 -354 1922 -338Q1938 -321 1938 -299Q1938 -278 1928 -262Q1918 -245 1906 -235Q1893 -225 1884 -225Q1876 -225 1870 -231Q1878 -241 1887 -255Q1896 -269 1900 -282Q1904 -294 1904 -306Q1904 -332 1880 -332Q1851 -332 1824 -308Q1796 -284 1774 -246Q1751 -209 1738 -168Q1724 -126 1724 -91Q1724 -59 1738 -38Q1751 -17 1782 -17Q1823 -17 1854 -44Q1885 -70 1909 -110Q1933 -151 1951 -193Q1955 -193 1959 -192Q1963 -190 1963 -184Q1943 -134 1916 -91Q1889 -48 1854 -22Q1820 4 1774 4ZM2011 0Q1970 0 1950 -30Q1931 -59 1931 -101Q1931 -140 1946 -182Q1962 -228 1990 -266Q2019 -304 2054 -328Q2088 -351 2122 -351Q2163 -351 2182 -323Q2202 -295 2202 -252Q2202 -222 2192 -189Q2182 -156 2165 -124Q2178 -111 2202 -111Q2230 -111 2250 -129Q2270 -147 2289 -193Q2301 -193 2301 -184Q2282 -138 2258 -116Q2233 -95 2195 -96Q2172 -96 2157 -109Q2129 -63 2090 -32Q2052 0 2011 0ZM2025 -22Q2048 -22 2071 -42Q2094 -61 2113 -86Q2132 -111 2140 -129Q2124 -158 2122 -172Q2119 -187 2119 -194Q2119 -213 2129 -223Q2139 -233 2149 -233Q2163 -233 2173 -221Q2175 -232 2176 -242Q2177 -251 2177 -260Q2177 -286 2168 -302Q2158 -319 2138 -319Q2117 -319 2094 -301Q2071 -283 2050 -253Q2030 -223 2015 -186Q2002 -155 1995 -128Q1988 -100 1988 -77Q1988 -52 1997 -37Q2006 -22 2025 -22Z', NAME_BOX = [19, -790, 2301, 42];
  function placeName() {
    var box = hero.getBoundingClientRect();
    low = title.getBoundingClientRect().top - box.top;
    var top = upright ? 84 : Math.max(66, H * 0.09), room = low - top - (narrow ? 26 : 44);
    var wide = W * (upright ? 0.88 : 0.585), high = Math.max(20, Math.min(wide * 0.45, room * (upright ? 0.42 : 1)));
    // Short windows get a smaller name, stretched a little wider.
    wide = Math.min(wide, high * 3);
    name = { left: upright ? (W - wide) / 2 : W * 0.045, top: top + (upright ? 0 : (room - high) * 0.4), wide: wide, high: high };
    placeCoons();
  }

  function writeName(p) {
    var sx = name.wide / (NAME_BOX[2] - NAME_BOX[0]), sy = name.high / (NAME_BOX[3] - NAME_BOX[1]);
    p.save();
    p.transform(sx, 0, 0, sy, name.left - NAME_BOX[0] * sx, name.top - NAME_BOX[1] * sy);
    var path = new Path2D(NAME);
    p.fill(path);
    p.lineWidth = narrow ? 8 : 13;
    p.lineJoin = 'round';
    p.stroke(path);
    p.restore();
  }

  // It is set in small square blocks with a contour round it.
  function printName() {
    var ink = PLATES[theme()], p = plate(), step = Math.max(2, Math.round((narrow ? 2.4 : 4) * dpr)) / dpr;
    var nx = Math.ceil(W / step), ny = Math.ceil(H / step), on = raster(nx, ny, step, step, writeName);
    var trim = Math.max(1, Math.round((narrow ? 1.2 : 2.2) * dpr)) / dpr;
    word = new Uint8Array(cols * rows);
    [0, 1].forEach(function (pass) {
      p.fillStyle = ink.edge;
      for (var y = 0; y < ny; y++) {
        for (var x = 0; x < nx; x++) {
          if (!on[y * nx + x]) continue;
          var px = x * step, py = y * step;
          if (pass) {
            p.fillStyle = noise(px / 30, py / 17, 76) > 0.6 ? ink.word2 : ink.word;
            p.fillRect(px, py, step, step);
            continue;
          }
          p.fillRect(px - trim, py - trim, step + trim * 2, step + trim * 2);
          for (var v = Math.floor((py - trim) / ch); v <= (py + step + trim - 0.01) / ch; v++) {
            for (var q = Math.floor((px - trim) / cw); q <= (px + step + trim - 0.01) / cw; q++) {
              if (v >= 0 && q >= 0 && v < rows && q < cols) word[v * cols + q] = Math.min(255, word[v * cols + q] + 1);
            }
          }
        }
      }
    });
    // Cells wholly inside a stroke can carry a letter.
    solid = Math.floor(cw / step) * Math.floor(ch / step);
    return p.canvas;
  }

  // ── plates: fine work that shows through some of the cells ──
  function plate() {
    var c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    var p = c.getContext('2d');
    p.scale(dpr, dpr);
    p.lineCap = 'round';
    return p;
  }

  // ── the raccoons ──
  // Each is placed by the middle of its head and half the width of it. The
  // little one hides behind the name, so only its head and paws are drawn.
  function typeSize(z, least, most) { return Math.round(Math.max(least, Math.min(most, z)) * 2) / 2; }
  function placeCoons() {
    var s, big, small = null;
    if (upright) {
      var gap = low - name.top - name.high;
      // The chin stays clear of the space kept round the words.
      var chin = low - (narrow ? 58 : 112);
      s = Math.min(W * 0.3, Math.max(24, (chin - name.top - name.high) / 1.6));
      big = { x: W * 0.5, y: chin - s * 0.9, s: s, base: low + s * 0.3 };
    } else {
      s = Math.min(H * 0.235, W * 0.137);
      big = { x: W - s * 1.78, y: H * 0.5, s: s, base: H };
    }
    // It sits in the gap over the small letters, beside the R.
    var t = name.high * 0.235;
    small = { x: name.left + name.wide * 0.69, y: name.top + name.high * 0.335, s: t, base: name.top + name.high * 0.565 };
    // The size of the characters each is typed in.
    big.type = typeSize(s / 18, 6, 12);
    small.type = typeSize(t / 12.5, 4.5, 8.5);
    back = big;
    faces = [big, small];
    moon = { x: big.x - s * 0.12, y: big.y - s * 0.2, r: s * 1.52 };
    look = faces.map(function (f, n) { return { x: 0, y: 0, lid: 0, wait: 1.5 + n * 1.7, key: '' }; });
  }

  // Closed shapes through points given as [x, y], rounded at every corner.
  function round(p, pts) {
    var n = pts.length;
    p.beginPath();
    for (var i = 0; i <= n; i++) {
      var a = pts[i % n], b = pts[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (i) p.quadraticCurveTo(a[0], a[1], mx, my); else p.moveTo(mx, my);
    }
    p.fill();
  }
  function oval(p, x, y, rx, ry, turn) { p.beginPath(); p.ellipse(x, y, rx, ry, turn || 0, 0, Math.PI * 2); p.fill(); }
  function both(f) { return function (p) { f(p); p.scale(-1, 1); f(p); }; }

  // The parts of a head, from back to front, with the nose near 0, 0.3.
  var HEAD = [
    [FUR, both(function (p) { round(p, [[0.36, -0.6], [0.52, -1.02], [0.82, -1.14], [1.0, -0.9], [0.98, -0.5], [0.7, -0.3]]); })],
    [WHITE, both(function (p) { round(p, [[0.46, -0.6], [0.58, -0.96], [0.8, -1.06], [0.93, -0.87], [0.9, -0.52], [0.7, -0.36]]); })],
    [EAR, both(function (p) { round(p, [[0.5, -0.56], [0.62, -0.86], [0.78, -0.94], [0.86, -0.8], [0.84, -0.5], [0.66, -0.36]]); })],
    [FUR, function (p) {
      round(p, [[0, -0.98], [0.4, -0.93], [0.78, -0.56], [0.98, -0.16], [1.2, 0.16], [0.98, 0.34], [0.82, 0.56], [0.46, 0.72], [0.24, 0.92], [-0.24, 0.92], [-0.46, 0.72], [-0.82, 0.56], [-0.98, 0.34], [-1.2, 0.16], [-0.98, -0.16], [-0.78, -0.56], [-0.4, -0.93]]);
    }],
    [WHITE, both(function (p) { round(p, [[0.07, 0.1], [0.1, -0.24], [0.34, -0.44], [0.68, -0.4], [0.96, -0.1], [1.1, 0.14], [0.9, 0.1], [0.5, -0.1]]); })],
    [WHITE, both(function (p) { round(p, [[0.1, 0.1], [0.5, 0.3], [0.94, 0.3], [0.84, 0.5], [0.46, 0.66], [0.1, 0.76]]); })],
    [DARK, both(function (p) { round(p, [[0.1, 0.1], [0.16, -0.12], [0.36, -0.27], [0.62, -0.2], [0.88, 0.06], [1.04, 0.3], [0.84, 0.46], [0.58, 0.36], [0.38, 0.28], [0.2, 0.24]]); })],
    [WHITE, function (p) { round(p, [[0, 0.08], [0.2, 0.16], [0.34, 0.4], [0.34, 0.66], [0.16, 0.84], [-0.16, 0.84], [-0.34, 0.66], [-0.34, 0.4], [-0.2, 0.16]]); }],
    [DARK, function (p) { round(p, [[0, -0.98], [0.13, -0.5], [0.07, -0.2], [0.1, 0.1], [0.13, 0.32], [-0.13, 0.32], [-0.1, 0.1], [-0.07, -0.2], [-0.13, -0.5]]); }],
    [NOSE, function (p) { round(p, [[0, 0.24], [0.17, 0.25], [0.2, 0.36], [0.07, 0.49], [-0.07, 0.49], [-0.2, 0.36], [-0.17, 0.25]]); }],
    [NOSE, function (p) {
      p.lineWidth = 0.032;
      p.lineCap = 'round';
      p.beginPath();
      p.moveTo(0, 0.46);
      p.lineTo(0, 0.58);
      p.moveTo(-0.24, 0.57);
      p.quadraticCurveTo(-0.12, 0.7, 0, 0.58);
      p.quadraticCurveTo(0.12, 0.7, 0.24, 0.57);
      p.stroke();
    }]
  ];

  function paws(y) {
    return both(function (p) {
      oval(p, 0.44, y - 0.12, 0.2, 0.15);
      for (var i = 0; i < 4; i++) oval(p, 0.3 + i * 0.095, y - 0.03 - (i === 0 || i === 3 ? 0.02 : 0), 0.05, 0.1, (1.5 - i) * 0.1);
    });
  }

  // Sets a list of parts in blocks: a contour and a dark ground. The coat is
  // then typed over it, `size` high, in characters that get denser with the
  // light and lean the way the hair lies.
  function press(p, step, parts, seen) {
    var nx = Math.ceil(W / step), ny = Math.ceil(H / step), part = new Uint8Array(nx * ny), size = new Float32Array(nx * ny), lie = new Float32Array(nx * ny);
    var ink = PLATES[theme()], x, y, i;
    parts.forEach(function (q) {
      var on = raster(nx, ny, step, step, q.paint);
      for (var i = 0; i < on.length; i++) {
        if (!on[i]) continue;
        part[i] = q.coat;
        size[i] = q.size;
        lie[i] = q.lie((i % nx + 0.5) * step, (Math.floor(i / nx) + 0.5) * step);
        var c = Math.floor((i % nx + 0.5) * step / cw), r = Math.floor((Math.floor(i / nx) + 0.5) * step / ch);
        if (c < cols && r < rows) seen[r * cols + c] = 1;
      }
    });
    var trim = Math.max(1, Math.round((narrow ? 1.2 : 2) * dpr)) / dpr;
    p.fillStyle = ink.rim;
    for (y = 0, i = 0; y < ny; y++) {
      for (x = 0; x < nx; x++, i++) {
        if (!part[i] || (x && y && x < nx - 1 && y < ny - 1 && part[i - 1] && part[i + 1] && part[i - nx] && part[i + nx])) continue;
        p.fillRect(x * step - trim, y * step - trim, step + trim * 2, step + trim * 2);
        for (var v = Math.floor((y * step - trim) / ch); v <= (y * step + step + trim - 0.01) / ch; v++) {
          for (var q = Math.floor((x * step - trim) / cw); q <= (x * step + step + trim - 0.01) / cw; q++) {
            if (v >= 0 && q >= 0 && v < rows && q < cols && !seen[v * cols + q]) seen[v * cols + q] = 1;
          }
        }
      }
    }
    for (y = 0, i = 0; y < ny; y++) {
      for (x = 0; x < nx; x++, i++) {
        if (!part[i]) continue;
        p.fillStyle = COAT[part[i]][0];
        p.fillRect(x * step, y * step, step, step);
      }
    }
    var sizes = parts.map(function (q) { return q.size; }).filter(function (v, i, all) { return all.indexOf(v) === i; });
    sizes.forEach(function (z) {
      var gw = z * 0.6, gh = z * 0.9;
      setType(p, z);
      for (var v = 0; v * gh < H; v++) {
        for (var u = 0; u * gw < W; u++) {
          var px = (u + 0.5) * gw, py = (v + 0.5) * gh, k = Math.floor(py / step) * nx + Math.floor(px / step);
          if (px >= W || py >= H || !part[k] || size[k] !== z) continue;
          // Locks of the coat catch the light together, more so from above.
          var coat = COAT[part[k]], a = lie[k] + (noise(px / 26, py / 26, 132) - 0.5) * 0.7, h = hash(u, v, 137);
          var lock = noise((px * Math.cos(a) + py * Math.sin(a)) / (z * 2.6), (py * Math.cos(a) - px * Math.sin(a)) / (z * 0.95), 136);
          var tone = Math.max(0, Math.min(0.999, coat[4] + (lock - 0.5) * 0.7 + (h - 0.5) * 0.2 - Math.sin(lie[k]) * 0.07));
          var shade = coat[tone < coat[4] - 0.12 ? 1 : tone < coat[4] + 0.12 ? 2 : 3];
          var hair = tone > 0.22 && tone < 0.62 && h < 0.62;
          strike(p, hair ? '-\\|/'.charAt(((Math.round(a / (Math.PI / 4)) % 4) + 4) % 4) : RAMP.charAt(Math.floor(tone * RAMP.length)), px, py + z * 0.32, shade);
        }
      }
    });
  }

  // Characters from sparse to dense.
  var RAMP = '.:;~=+*oxa%&8#@';
  function setType(p, z) {
    p.font = z + 'px "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
    p.textAlign = 'center';
    p.lineWidth = z * 0.07;
  }
  function strike(p, c, x, y, color) {
    p.fillStyle = p.strokeStyle = color;
    p.fillText(c, x, y);
    p.strokeText(c, x, y);    // pressed a little harder than the regular weight
  }

  function headParts(f) {
    return HEAD.map(function (h) {
      return {
        coat: h[0], size: f.type,
        paint: function (p) { p.translate(f.x, f.y); p.scale(f.s, f.s); h[1](p); },
        lie: function (x, y) { return Math.atan2(y - f.y - f.s * 0.18, x - f.x); }
      };
    });
  }
  function pawParts(f) {
    return { coat: DARK, size: f.type, paint: function (p) { p.translate(f.x, f.base); p.scale(f.s, f.s); paws(0)(p); }, lie: function () { return Math.PI / 2; } };
  }

  function printCoons() {
    var f = back, s = f.s, p = plate(), parts = [], step = Math.max(2, Math.round((narrow ? 2.4 : 4) * dpr)) / dpr;
    coats = new Uint8Array(cols * rows);
    // The tail curls up beside it, in rings.
    var end = f.base, tail = upright
      ? [[f.x + s * 0.7, end], [f.x + s * 1.9, end], [f.x + s * 1.5, f.y + s * 0.2], [f.x + s * 1.42, f.y - s * 0.75]]
      : [[f.x + s * 0.7, end + s * 0.05], [f.x + s * 1.85, end + s * 0.1], [f.x + s * 1.35, f.y + s * 0.35], [f.x + s * 1.5, f.y - s * 0.85]];
    function along(t) {
      var u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], x = 0, y = 0;
      for (var j = 0; j < 4; j++) { x += k[j] * tail[j][0]; y += k[j] * tail[j][1]; }
      return [x, y];
    }
    var RINGS = 11;
    for (var n = 0; n < RINGS; n++) {
      (function (n) {
        var a = along(n / RINGS), b = along((n + 1) / RINGS), way = Math.atan2(b[1] - a[1], b[0] - a[0]);
        parts.push({
          coat: n % 2 ? RING : DARK, size: f.type,
          paint: function (p) {
            for (var i = 0; i <= 14; i++) {
              var t = (n + i / 14) / RINGS, q = along(t);
              oval(p, q[0], q[1], s * 0.235 * Math.pow(Math.sin(Math.PI * (0.16 + 0.8 * t)), 0.45), s * 0.235 * Math.pow(Math.sin(Math.PI * (0.16 + 0.8 * t)), 0.45));
            }
          },
          lie: function (x, y) { return way + ((x - a[0]) * -Math.sin(way) + (y - a[1]) * Math.cos(way)) / s * 1.6; }
        });
      })(n);
    }
    // A hunched back, a paler chest, and the front legs.
    var top = f.y + s * 0.1, tall = end - top;
    function down(x, y) { return Math.PI / 2 + Math.max(-0.9, Math.min(0.9, -(x - f.x) / s * 0.75)); }
    function body(coat, pts) {
      parts.push({ coat: coat, size: f.type, lie: down, paint: function (p) { round(p, pts.map(function (q) { return [f.x + q[0] * s, top + q[1] * tall]; })); } });
    }
    body(BACK, [[0, -0.1], [0.75, 0], [1.0, 0.45], [1.14, 0.9], [1.1, 1.25], [-1.1, 1.25], [-1.14, 0.9], [-1.0, 0.45], [-0.75, 0]]);
    body(FUR, [[0, 0.1], [0.7, 0.3], [0.86, 0.75], [0.8, 1.25], [-0.8, 1.25], [-0.86, 0.75], [-0.7, 0.3]]);
    body(RING, [[0, 0.3], [0.34, 0.45], [0.3, 0.85], [0.12, 1.2], [-0.12, 1.2], [-0.3, 0.85], [-0.34, 0.45]]);
    parts = parts.concat(headParts(f), headParts(faces[1]));
    press(p, step, parts, coats);
    return p.canvas;
  }

  // What lies over the name: the paws, and the faces, which move.
  function printFronts() {
    var p = plate(), step = Math.max(2, Math.round((narrow ? 1.6 : 2.4) * dpr)) / dpr;
    front = new Uint8Array(cols * rows);
    press(p, step, upright ? [pawParts(faces[1])] : faces.map(pawParts), front);
    eyes = p;
    faces.forEach(function (f, n) {
      look[n].key = '';
      f.cells = [];
      for (var y = Math.floor((f.y - f.s * 0.24) / ch); y <= (f.y + f.s * 0.26) / ch; y++) {
        for (var x = Math.floor((f.x - f.s * 0.6) / cw); x <= (f.x + f.s * 0.6) / cw; x++) {
          var i = y * cols + x;
          // Letters stay in front of the little one.
          if (x < 0 || y < 0 || x >= cols || y >= rows || front[i] || (n && word[i])) continue;
          front[i] = 1;
          f.cells.push(i);
        }
      }
    });
    return p.canvas;
  }

  function drawFaces() {
    faces.forEach(function (f, n) {
      var l = look[n], s = f.s, qx = Math.round(l.x * 12) / 12, qy = Math.round(l.y * 12) / 12, lid = Math.round(l.lid * 5) / 5;
      var key = qx + ',' + qy + ',' + lid;
      if (key === l.key || !f.cells.length) return;
      l.key = key;
      f.cells.forEach(function (i) {
        eyes.clearRect(i % cols * cw, Math.floor(i / cols) * ch, cw, ch);
        shown[i] = -1;
      });
      [-1, 1].forEach(function (side) {
        var x = f.x + side * s * 0.39, y = f.y + s * 0.03, r = s * (n ? 0.14 : 0.15);
        eyes.fillStyle = '#050408';
        oval(eyes, x, y, r * 1.22, r * 1.16);
        eyes.fillStyle = '#a85f08';
        oval(eyes, x, y, r, r * Math.max(0.06, 1 - lid));
        eyes.fillStyle = '#050408';
        if (lid < 0.5) oval(eyes, x + qx * r * 0.36, y + qy * r * 0.32, r * 0.6, r * 0.62);
        // Eyes are typed too, a little finer: pupil, iris and two glints.
        var z = f.type * 0.8, gw = z * 0.6, gh = z * 0.9, open = Math.max(0.1, 1 - lid);
        setType(eyes, z);
        for (var v = -Math.ceil(r / gh); v <= r / gh; v++) {
          for (var u = -Math.ceil(r / gw); u <= r / gw; u++) {
            var ex = u * gw / r, ey = v * gh / r, c;
            if (ex * ex + ey * ey / (open * open) > 1.02) continue;
            var color;
            var pupil = Math.hypot(ex - qx * 0.36, ey - qy * 0.32), glint = Math.hypot(ex - qx * 0.3 + 0.26, ey - qy * 0.26 + 0.3);
            if (glint < 0.24) { color = '#ffffff'; c = '@'; }
            else if (Math.hypot(ex - qx * 0.3 - 0.24, ey - qy * 0.26 - 0.24) < 0.11) { color = '#ffffff'; c = '*'; }
            else if (pupil < 0.6) { color = '#3a3358'; c = '.'; }
            else { color = ey > 0.3 ? '#ffe27a' : '#ffab1a'; c = pupil < 0.78 ? '0' : '@'; }
            strike(eyes, c, x + u * gw, y + v * gh + z * 0.32, color);
          }
        }
      });
    });
  }

  // The eyes follow the pointer, or wander, and blink now and then.
  function watch(dt) {
    faces.forEach(function (f, n) {
      var l = look[n], tx, ty;
      if (pointer.on) {
        var dx = pointer.x - f.x, dy = pointer.y - f.y, d = Math.hypot(dx, dy) + f.s * 0.8;
        tx = dx / d;
        ty = dy / d;
      } else {
        tx = (noise(time * 0.35, n * 9.5, 141) - 0.5) * 2.2;
        ty = (noise(time * 0.3, n * 7.5, 142) - 0.4) * 1.4;
      }
      var k = 1 - Math.exp(-dt * 7);
      l.x += (Math.max(-1, Math.min(1, tx)) - l.x) * k;
      l.y += (Math.max(-1, Math.min(1, ty)) - l.y) * k;
      l.wait -= dt;
      l.lid = l.wait < 0 ? Math.max(0, 1 - Math.abs(l.wait + 0.14) / 0.14) : 0;
      if (l.wait < -0.28) l.wait = 2 + 4 * Math.random();
    });
  }

  // Across and down the page, then size and turn.
  var STARS = [[0.025, 0.1, 15, 0.2], [0.028, 0.5, 20, -0.25], [0.36, 0.06, 17, 0.5], [0.4, 0.17, 27, 0.12], [0.5, 0.06, 13, -0.4], [0.585, 0.15, 20, 0.35],
    [0.65, 0.06, 26, -0.15], [0.72, 0.12, 14, 0.3], [0.9, 0.17, 18, 0.1], [0.965, 0.2, 28, 0.22], [0.97, 0.38, 14, -0.3], [0.61, 0.74, 24, -0.1], [0.56, 0.92, 15, 0.3], [0.16, 0.4, 12, 0.2]];

  // Paper stars, each cut a little unevenly. One is left out where the words or
  // the name would cut into it.
  function cutStars() {
    var p = plate();
    star = new Uint8Array(cols * rows);
    var stars = STARS.map(function (s) {
      return { x: s[0] * W, y: s[1] * (upright ? low * 1.6 : H), r: s[2] * (narrow ? 0.6 : Math.max(0.8, unit)), turn: s[3] };
    }).filter(function (s) {
      var under = [], clear = Math.abs(Math.hypot(s.x - moon.x, s.y - moon.y) - moon.r) > s.r && Math.hypot(s.x - moon.x, s.y - moon.y) > moon.r;
      for (var y = Math.floor((s.y - s.r * 1.2) / ch); y <= (s.y + s.r * 1.2) / ch; y++) {
        for (var x = Math.floor((s.x - s.r * 1.2) / cw); x <= (s.x + s.r * 1.2) / cw; x++) {
          var i = y * cols + x;
          if (x < 0 || y < 0 || x >= cols || y >= rows || mask[i] < 6 || word[i] || coats[i]) clear = false; else under.push(i);
        }
      }
      if (clear) under.forEach(function (i) { star[i] = 1; });
      return clear;
    });
    p.fillStyle = PLATES[theme()].star;
    stars.forEach(function (s, n) {
      p.beginPath();
      for (var i = 0; i < 10; i++) {
        var a = s.turn + i * Math.PI / 5 + (hash(n, i, 111) - 0.5) * 0.2, r = s.r * (i % 2 ? 0.4 : 0.86 + 0.36 * hash(n, i, 112));
        p.lineTo(s.x + Math.sin(a) * r, s.y - Math.cos(a) * r);
      }
      p.closePath();
      p.fill();
    });
    return p.canvas;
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

  // ── the print ──
  var time = 0;
  var pointer = { x: 0, y: 0, on: false };

  // How thick the coloured air is at each cell: round the moon and the name.
  function surroundings() {
    reach = new Float32Array(cols * rows);
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var px = (x + 0.5) * cw, py = (y + 0.5) * ch, d = (py - name.top - name.high * 0.62) / (name.high * 0.62);
        var glow = 1.25 - (Math.hypot(px - moon.x, py - moon.y) - moon.r) / (moon.r * 0.62);
        reach[y * cols + x] = Math.max(0, Math.min(1, Math.max(glow, 0.9 * (1 - d * d))));
      }
    }
  }

  function compose(g) {
    var night = darkQuery.matches;
    for (var y = 0, i = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++, i++) {
        g.set(i, 0, 0);
        if (!mask[i]) continue;
        var px = (x + 0.5) * cw, py = (y + 0.5) * ch, r = reach[i];
        if (Math.hypot(px - moon.x, py - moon.y) < moon.r) {
          // Seas on the moon are mesh, and letters run across the plains.
          var sea = noise(x / 13, y / 5.4, 71) * 0.7 + noise(x / 4.5, y / 2, 72) * 0.3;
          g.set(i, DISC, sea > 0.66 ? MOON2 : MOON, sea > 0.56 && sea < 0.7 ? MESH : 0, sea > 0.66 ? MOON : MOON2);
          if (sea < 0.42 && noise(x / 5, y * 5.3, 43) > 0.45) g.type(i, letter(x, y, 41), TYPE);
        } else if (r > 0) {
          var v = r * 0.6 + (noise(x / 22 + time * 0.025, y / 7.5, 73) - 0.5) * 0.9 + (noise(x / 7 + time * 0.04, y / 2.7, 74) - 0.5) * 0.4;
          if (v > 0.24) g.set(i, v < 0.45 ? AIR : AIR2, v < 0.32 ? 0 : v < 0.45 ? GLOW : GLOW2, v < 0.36 || v > 0.6 ? MESH : 0, v < 0.36 ? GLOW2 : GLOW);
        }
        if (g.zone[i] <= AIR2) {
          var h = hash(x, y, 79);
          if (h < 0.018 && Math.sin(time * (0.3 + h * 60) + h * 9000) > -0.4) g.type(i, glyph(h < 0.005 ? '+' : h < 0.008 ? '*' : '.'), night ? PALE : COLD);
        }
        if (star[i]) { g.plate[i] |= STAR; g.ch[i] = 0; }
        if (coats[i]) {
          g.plate[i] |= COON;
          g.ch[i] = 0;
          g.tex[i] = 0;
        }
        if (word[i]) {
          g.plate[i] |= SCRIPT;
          g.ch[i] = 0;
          if (g.zone[i] >= AIR2 && word[i] >= solid && noise(x / 4, y * 4.7, 80) > 0.82) g.type(i, letter(x, y, 81), night ? PALE : MOON);
        }
        if (front[i]) { g.plate[i] |= FACE; g.ch[i] = 0; }
      }
    }
  }

  // ── onto the canvas, only where something changed ──
  var tiles = {};
  function color(ink) { return COLORS[theme()][ink - 1]; }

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
    var g = live;
    compose(g);
    drawFaces();
    var w = Math.round(cw * dpr), h = Math.round(ch * dpr), s = Math.max(1, Math.round((narrow ? 1 : 1.3) * dpr));
    for (var y = 0, i = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++, i++) {
        var level = mask[i], line = level ? CONTOUR[g.zone[i]] : 0, e = line ? edges(g, x, y, i) : 0;
        var id = level ? (((((((g.bg[i] * 4 + g.tex[i]) * 16 + g.texInk[i]) * 8 + g.plate[i]) * 128 + g.ch[i]) * 16 + g.ink[i]) * 256 + e) * 16 + (e ? line : 0)) * 8 + level : 0;
        if (id === shown[i]) continue;
        shown[i] = id;
        var X = x * w, Y = y * h;
        ctx.clearRect(X, Y, w, h);
        if (level) {
          ctx.globalAlpha = level / 7;
          if (g.bg[i]) { ctx.fillStyle = color(g.bg[i]); ctx.fillRect(X, Y, w, h); }
          if (g.tex[i]) ctx.drawImage(tile(g.tex[i], color(g.texInk[i])), X, Y);
          if (e) {
            ctx.fillStyle = color(line);
            if (e & 1) ctx.fillRect(X, Y, w, s);
            if (e & 2) ctx.fillRect(X + w - s, Y, s, h);
            if (e & 4) ctx.fillRect(X, Y + h - s, w, s);
            if (e & 8) ctx.fillRect(X, Y, s, h);
            if (e & 16) ctx.fillRect(X, Y, s, s);
            if (e & 32) ctx.fillRect(X + w - s, Y, s, s);
            if (e & 64) ctx.fillRect(X + w - s, Y + h - s, s, s);
            if (e & 128) ctx.fillRect(X, Y + h - s, s, s);
          }
          for (var n = STAR; n <= FACE; n *= 2) {
            if (!(g.plate[i] & n)) continue;
            ctx.globalAlpha = 1;
            ctx.drawImage(plates[n], X, Y, w, h, X, Y, w, h);
          }
          if (g.ch[i]) {
            ctx.fillStyle = color(g.ink[i]);
            ctx.fillText(GLYPHS.charAt(g.ch[i]), X + w / 2, Y + h * 0.79);
          }
          ctx.globalAlpha = 1;
        }
        ctx.drawImage(grain, x % GX * w, y % GY * h, w, h, X, Y, w, h);
      }
    }
    canvas.classList.add('is-on');
  }

  // Everything that depends on the theme or the size of the page.
  function print() {
    tiles = {};
    shown = new Float64Array(cols * rows).fill(-1);
    clearWords();
    plates = {};
    plates[SCRIPT] = printName();
    plates[COON] = printCoons();
    plates[FACE] = printFronts();
    plates[STAR] = cutStars();
    grain = paper();
    // The name is never torn, and nor are the raccoons in front of it.
    for (var i = 0; i < word.length; i++) if ((word[i] || front[i]) && !mask[i]) mask[i] = 1;
  }

  function layout() {
    W = hero.clientWidth;
    H = hero.clientHeight - strip.offsetHeight;
    narrow = W < 720;
    upright = H > W;
    unit = narrow ? 0.6 : Math.min(1.3, H / 860);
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
    live = new Grid(cols * rows);
    placeName();
    surroundings();
    print();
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
    watch(dt);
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

  hero.addEventListener('pointermove', function (e) {
    var r = hero.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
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

  // The characters and the title need their fonts before anything is measured.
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
