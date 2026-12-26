// Hero background: raccoons in front of a big moon, with "Rocco" in red
// cursive. It is made like a print: blocks, chain mesh, contour lines and runs
// of letters set in character cells, and cut-paper stars, on grainy paper. The
// raccoons are photographs typed out in smaller characters: one walks along the
// letters, and one leans on the line below, its eyes catching the light. Light
// mode is cream paper and dark mode is black. The animation pauses off screen or in a hidden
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
    dark: { star: '#ffd51a', word: '#ff1a3c', word2: '#e3122f', edge: '#ffe02e', fleck: 255 },
    light: { star: '#ffc800', word: '#ff1a3c', word2: '#e3122f', edge: '#ffd400', fleck: 120 }
  };
  // The raccoons run from shadow to light through these.
  var TONES = [[0, 5, 5, 12], [0.2, 38, 36, 66], [0.42, 104, 96, 112], [0.62, 176, 160, 146], [0.82, 240, 222, 190], [1, 255, 252, 244]];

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
  var name, low, reach, word, solid, star, coats, front, stare, walker, moon;
  var pictures = {};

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
    // One walks along the tops of the small letters, out from behind the R.
    var w = name.wide * (upright ? 0.56 : 0.535), h = w * 319 / 560, ledge = name.top + name.high * 0.66, most = ledge - (upright ? 46 : 22);
    if (h > most) { h = most; w = h * 560 / 319; }
    walker = { pic: 'side', x: name.left + name.wide * 0.985 - w, y: ledge - h, w: w, h: h, type: typeSize(w / 95, 3.5, 7) };
    // The other leans on the line under the picture, or over the words.
    var base = H, tall;
    if (upright) {
      base = low - (narrow ? 42 : 78);
      tall = Math.max(30, Math.min(base - name.top - name.high * 0.72, W * 0.68));
    } else tall = Math.min(H * 0.585, W * 0.345);
    w = tall * 730 / 506;
    // Beside the title its whole face shows, and its back runs off the page.
    var text = document.createRange(), left = W - w * 0.985;
    text.selectNodeContents(title);
    if (!upright) left = Math.max(left, Math.min(W - w * 0.76, text.getBoundingClientRect().right - hero.getBoundingClientRect().left + 88 - w * 0.06));
    stare = { pic: 'front', x: upright ? W * 0.52 - w * 0.5 : left, y: base - tall, w: w, h: tall, type: typeSize(w / 105, 4.5, 9), lit: 0.7, wait: 3, key: '' };
    stare.eyes = [[208 / 730, 267 / 506], [353 / 730, 251 / 506]].map(function (e) { return [stare.x + e[0] * w, stare.y + e[1] * tall]; });
    // One moon behind them both.
    moon = upright
      ? { x: W * 0.5, y: stare.y + tall * 0.42, r: Math.min(W * 0.46, tall * 0.8) }
      : { x: Math.min(W * 0.735, stare.x + w * 0.3), y: H * 0.42, r: Math.min(H * 0.37, W * 0.23) };
  }

  function shade(t, k) {
    for (var n = 1; n < TONES.length - 1 && t > TONES[n][0]; n++);
    var a = TONES[n - 1], b = TONES[n], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    return 'rgb(' + [1, 2, 3].map(function (c) { return Math.round((a[c] + (b[c] - a[c]) * u) * k); }) + ')';
  }

  var RAMP = " .':-~=+*oxa%&8#@";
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

  // Types a photograph out in characters. Each stands for two by two samples:
  // how light they are picks its weight, and a sharp change across them picks a
  // stroke that lies the same way, as fur and whiskers do.
  function typePicture(p, f, seen) {
    var pic = pictures[f.pic], z = f.type, gw = z * 0.6, gh = z * 0.9;
    if (!pic) return;
    var nx = Math.floor(f.w / gw), ny = Math.floor(f.h / gh), c = document.createElement('canvas');
    if (nx < 1 || ny < 1) return;
    c.width = nx * 2;
    c.height = ny * 2;
    var q = c.getContext('2d', { willReadFrequently: true });
    q.imageSmoothingQuality = 'high';
    q.drawImage(pic, 0, 0, c.width, c.height);
    var d;
    try { d = q.getImageData(0, 0, c.width, c.height).data; } catch (e) { return; }
    function at(x, y) { return (y * c.width + x) * 4; }
    var top = f.y + f.h - ny * gh, area = gw * gh / (cw * ch), sum = new Float32Array(cols * rows);
    setType(p, z);
    for (var y = 0; y < ny; y++) {
      for (var x = 0; x < nx; x++) {
        var k = [at(x * 2, y * 2), at(x * 2 + 1, y * 2), at(x * 2, y * 2 + 1), at(x * 2 + 1, y * 2 + 1)];
        var cover = (d[k[0] + 3] + d[k[1] + 3] + d[k[2] + 3] + d[k[3] + 3]) / 1020;
        if (cover < 0.3) continue;
        var v = k.map(function (i) { return d[i] / 255; }), t = (v[0] + v[1] + v[2] + v[3]) / 4;
        var px = f.x + x * gw, py = top + y * gh;
        if (cover > 0.55) {
          p.fillStyle = shade(t, 0.5);
          p.fillRect(px, py, gw + 0.3, gh + 0.3);
        }
        var across = Math.abs(v[0] + v[1] - v[2] - v[3]) / 2, along = Math.abs(v[0] + v[2] - v[1] - v[3]) / 2, slant = (v[1] + v[2] - v[0] - v[3]) / 2;
        var most = Math.max(across, along, Math.abs(slant)), char;
        if (most > 0.13 && t < 0.8) char = most === Math.abs(slant) ? (slant > 0 ? '/' : '\\') : most === across ? '-' : '|';
        else char = RAMP.charAt(Math.min(RAMP.length - 1, Math.floor((t * 1.05 + (hash(x, y, 131) - 0.5) * 0.1) * RAMP.length)));
        if (char && char !== ' ') strike(p, char, px + gw / 2, py + gh * 0.82, shade(Math.min(1, t * 1.12 + 0.07 + most * 0.35), 1));
        var i = Math.floor((py + gh / 2) / ch) * cols + Math.floor((px + gw / 2) / cw);
        if (px >= 0 && py >= 0 && px < W && py < H && i < sum.length) sum[i] += area * (cover > 0.55 ? 1 : 0.2);
      }
    }
    // 2 where it fills the cell, 1 where some of the sky shows, and round the edge.
    for (var j = 0; j < sum.length; j++) {
      if (!sum[j]) continue;
      seen[j] = sum[j] > 0.5 ? 2 : Math.max(seen[j], 1);
      if (j % cols && !seen[j - 1]) seen[j - 1] = 1;
      if ((j + 1) % cols && !seen[j + 1]) seen[j + 1] = 1;
      if (j >= cols && !seen[j - cols]) seen[j - cols] = 1;
      if (j + cols < sum.length && !seen[j + cols]) seen[j + cols] = 1;
    }
  }

  function printCoons() {
    var p = plate();
    coats = new Uint8Array(cols * rows);
    typePicture(p, walker, coats);
    // The one in front hides the one behind.
    var over = plate();
    typePicture(over, stare, coats);
    p.drawImage(over.canvas, 0, 0, W, H);
    // The walker's feet come down over the letters, but its tail is behind the R.
    front = new Uint8Array(cols * rows);
    var clear = name.left + name.wide * 0.47;
    for (var i = 0; i < coats.length; i++) {
      var x = (i % cols + 0.5) * cw, y = (Math.floor(i / cols) + 0.5) * ch;
      if (coats[i] && x > clear && x < walker.x + walker.w && y > walker.y && y < walker.y + walker.h) front[i] = 1;
    }
    stare.key = '';
    return p.canvas;
  }

  // Its eyes catch the light: brighter as the pointer comes near, and out for
  // a moment when it blinks.
  function watch(dt) {
    var to = 0.78 + 0.16 * Math.sin(time * 0.7);
    if (pointer.on) to = Math.max(0.6, 1.15 - Math.hypot(pointer.x - stare.eyes[0][0], pointer.y - stare.eyes[0][1]) / (W * 0.8));
    stare.wait -= dt;
    if (stare.wait < 0) to = 0;
    if (stare.wait < -0.2) stare.wait = 3 + 5 * Math.random();
    stare.lit += (Math.min(1, to) - stare.lit) * (1 - Math.exp(-dt * (to ? 9 : 40)));
  }
  function wakeEyes() {
    var lit = Math.round(stare.lit * 12) / 12, r = stare.w * 0.03;
    if (lit === stare.key) return false;
    stare.key = lit;
    stare.eyes.forEach(function (e) {
      for (var y = Math.floor((e[1] - r) / ch); y <= (e[1] + r) / ch; y++) {
        for (var x = Math.floor((e[0] - r) / cw); x <= (e[0] + r) / cw; x++) {
          if (x >= 0 && y >= 0 && x < cols && y < rows) shown[y * cols + x] = -1;
        }
      }
    });
    return true;
  }
  function drawEyes() {
    if (!pictures.front) return;
    var r = stare.w * 0.0165, z = stare.type * 0.8, gw = z * 0.6, gh = z * 0.8, lit = stare.key;
    ctx.save();
    ctx.scale(dpr, dpr);
    setType(ctx, z);
    stare.eyes.forEach(function (e) {
      var glow = ctx.createRadialGradient(e[0], e[1], 0, e[0], e[1], r * 1.25);
      glow.addColorStop(0, '#ffc24a');
      glow.addColorStop(0.55, '#c9740f');
      glow.addColorStop(1, 'rgba(120, 60, 0, 0)');
      ctx.globalAlpha = lit * 0.9;
      ctx.fillStyle = glow;
      ctx.fillRect(e[0] - r * 1.25, e[1] - r * 1.25, r * 2.5, r * 2.5);
      for (var v = -4; v <= 4; v++) {
        for (var u = -6; u <= 6; u++) {
          var d = Math.hypot(u * gw, v * gh) / r;
          if (d > 1) continue;
          ctx.globalAlpha = lit * (1 - d * 0.55);
          strike(ctx, d < 0.5 ? '@' : 'o', e[0] + u * gw, e[1] + v * gh + z * 0.32, d < 0.5 ? '#fff6d0' : '#ffc040');
        }
      }
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  }

  // Across and down the page, then size and turn.
  var STARS = [[0.03, 0.09, 15, 0.2], [0.345, 0.07, 13, 0.5], [0.962, 0.2, 26, 0.22], [0.915, 0.34, 13, -0.3], [0.025, 0.52, 20, -0.25], [0.56, 0.9, 15, 0.3]];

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
          if (sea < 0.42 && noise(x / 5, y * 5.3, 43) > 0.56) g.type(i, letter(x, y, 41), TYPE);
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
          if (coats[i] > 1) g.tex[i] = 0;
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
    var woke = wakeEyes();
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
    if (woke) drawEyes();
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
    plates[FACE] = plates[COON];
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
  // Two photographs, cut out and in greys (Jon Rawlinson and Jean, CC BY 2.0;
  // credited at the foot of the page). Without them the rest still draws.
  function picture(key, src) {
    return new Promise(function (done) {
      var im = new Image();
      im.onload = function () { pictures[key] = im; done(); };
      im.onerror = done;
      im.src = src;
    });
  }

  function start() {
    relayout();
    if ('ResizeObserver' in window) new ResizeObserver(function () {
      if (hero.clientWidth !== W || hero.clientHeight - strip.offsetHeight !== H) relayout();
    }).observe(hero);
    else window.addEventListener('resize', relayout);
  }
  if (document.fonts && document.fonts.load) {
    Promise.all([picture('front', 'images/raccoon-front.webp?v=1'), picture('side', 'images/raccoon-side.webp?v=1'), document.fonts.load('12px "IBM Plex Mono"'), document.fonts.load('12px "IBM Plex Sans"', '√'), document.fonts.ready]).then(start, start);
  } else Promise.all([picture('front', 'images/raccoon-front.webp?v=1'), picture('side', 'images/raccoon-side.webp?v=1')]).then(start);
})();
