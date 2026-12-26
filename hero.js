// Hero background: "Rocco Antoniou" in slanted pink block letters, climbing across a big
// moon. It is made like a print: blocks, chain mesh, contour lines and runs of letters set in character
// cells, and cut-paper stars, on grainy paper. Light mode is pink paper and dark
// mode is black. The animation pauses off screen or in a hidden tab, and holds a
// single frame when the visitor prefers reduced motion.
(function () {
  var hero = document.querySelector('.hero');
  var canvas = document.querySelector('.hero-scene');
  var strip = document.querySelector('.strip');
  var ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!hero || !ctx || !strip) return;

  var FPS = 15;

  // Inks, in the order the palettes list them, after 0 for none.
  var PALE = 1, TYPE = 2, GLOW = 3, GLOW2 = 4, LINE = 5, LINE2 = 6, MOON = 7, MOON2 = 8, COLD = 9;
  var COLORS = {
    //      pale       type       glow       glow2      line       line2      moon       moon2      cold
    dark: ['#ffe3ef', '#8a0f4c', '#23071a', '#3a0b2a', '#fff0f6', '#ff6fb1', '#ffb0d0', '#ff7db6', '#ff4fa0'],
    light: ['#1a0a12', '#7a0d44', '#ffc9df', '#ffb5d3', '#1a0a12', '#e0207c', '#ff9cc6', '#ff6bac', '#c2136a']
  };
  var PLATES = {
    dark: { star: '#ffd3e5', word: '#ff2389', word2: '#e50f73', shadow: '#6d0a3c', edge: '#ffe0ec', fleck: 255 },
    light: { star: '#1a0a12', word: '#ff2389', word2: '#e50f73', shadow: '#6d0a3c', edge: '#1a0a12', fleck: 120 }
  };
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

  var STAR = 1, SCRIPT = 2;    // plates a cell can show, from back to front, added together
  var W, H, dpr, cw, ch, cols, rows, narrow, upright, unit;
  var mask, live, shown, plates, grain;
  var name, reach, word, solid, star, moon;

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

  // "Rocco" over "Antoniou" in IBM Plex Sans Bold (SIL OFL, see fonts/IBM-Plex-OFL.txt), slanted
  // and turned to climb. The box is the left, top, right and bottom of the outline.
  var NAME = 'M232 -41 0 0 78 -1112 583 -1201Q656 -1214 714 -1199Q772 -1184 810 -1144Q849 -1105 867 -1043Q886 -982 880 -903Q872 -789 818 -697Q764 -604 664 -548L842 -149L584 -103L427 -478L260 -449ZM519 -696Q571 -705 602 -738Q634 -771 638 -825L643 -895Q647 -950 619 -972Q591 -995 539 -986L295 -943L275 -653ZM1306 -211Q1218 -196 1151 -214Q1083 -232 1039 -281Q995 -330 975 -406Q955 -483 962 -583Q969 -684 1000 -770Q1032 -855 1084 -920Q1136 -985 1208 -1028Q1279 -1070 1368 -1086Q1456 -1102 1523 -1084Q1591 -1066 1635 -1018Q1679 -969 1699 -893Q1719 -816 1712 -716Q1705 -615 1674 -530Q1642 -444 1590 -378Q1538 -312 1466 -270Q1395 -227 1306 -211ZM1319 -398Q1387 -410 1426 -459Q1466 -509 1471 -588L1483 -759Q1489 -838 1455 -875Q1422 -912 1355 -900Q1287 -888 1248 -838Q1208 -789 1203 -709L1191 -539Q1185 -459 1219 -423Q1252 -386 1319 -398ZM2132 -357Q2042 -341 1974 -360Q1906 -379 1863 -427Q1819 -475 1800 -552Q1782 -629 1789 -729Q1796 -830 1826 -914Q1856 -999 1907 -1065Q1958 -1130 2031 -1173Q2103 -1216 2193 -1232Q2315 -1253 2393 -1210Q2470 -1167 2498 -1070L2309 -955Q2302 -1001 2271 -1028Q2240 -1056 2180 -1045Q2111 -1033 2073 -980Q2035 -927 2029 -847L2018 -691Q2013 -611 2044 -571Q2076 -531 2145 -543Q2206 -554 2244 -595Q2283 -635 2303 -694L2473 -645Q2425 -519 2338 -448Q2251 -378 2132 -357ZM2887 -490Q2797 -474 2729 -493Q2661 -512 2618 -560Q2575 -608 2556 -685Q2537 -762 2544 -862Q2551 -963 2581 -1048Q2611 -1132 2663 -1198Q2714 -1264 2786 -1306Q2858 -1349 2949 -1365Q3071 -1386 3148 -1343Q3226 -1300 3254 -1203L3065 -1088Q3057 -1134 3026 -1161Q2995 -1189 2935 -1178Q2867 -1166 2828 -1113Q2790 -1060 2784 -980L2774 -824Q2768 -745 2800 -705Q2832 -665 2900 -677Q2961 -687 3000 -728Q3038 -769 3059 -827L3229 -779Q3181 -652 3093 -582Q3006 -511 2887 -490ZM3644 -624Q3556 -608 3488 -626Q3421 -644 3377 -693Q3333 -742 3313 -819Q3292 -895 3299 -996Q3307 -1096 3338 -1182Q3370 -1268 3422 -1333Q3474 -1398 3545 -1440Q3617 -1483 3705 -1498Q3794 -1514 3861 -1496Q3929 -1478 3973 -1430Q4017 -1382 4037 -1305Q4057 -1228 4050 -1128Q4043 -1028 4012 -942Q3980 -856 3928 -790Q3876 -724 3804 -682Q3733 -639 3644 -624ZM3657 -810Q3724 -822 3764 -871Q3804 -921 3809 -1001L3821 -1171Q3827 -1251 3793 -1287Q3760 -1324 3692 -1312Q3625 -1300 3586 -1251Q3546 -1201 3540 -1121L3528 -951Q3523 -871 3557 -835Q3590 -798 3657 -810ZM419 787 381 625 152 666 91 845 -61 872 216 114 401 82 574 760ZM296 240 291 241 197 527 354 499ZM648 747 686 207 832 181 825 273 831 272Q848 227 884 190Q921 153 982 143Q1062 129 1099 177Q1136 225 1129 328L1105 666L959 692L982 366Q986 314 972 291Q958 269 917 276Q900 279 883 287Q866 294 852 307Q837 319 829 336Q820 352 818 372L794 721ZM1402 614Q1327 627 1291 594Q1254 561 1260 484L1278 219L1205 232L1214 114L1250 108Q1280 102 1292 86Q1303 69 1305 41L1312 -47L1443 -71L1432 75L1535 57L1526 176L1424 194L1403 497L1497 480L1489 599ZM1794 557Q1736 567 1693 555Q1650 544 1621 512Q1593 481 1580 431Q1567 382 1571 317Q1576 252 1596 197Q1616 141 1650 99Q1684 58 1730 30Q1776 3 1833 -7Q1890 -17 1934 -6Q1977 6 2005 37Q2034 68 2047 117Q2060 167 2056 232Q2051 296 2031 352Q2010 407 1977 450Q1943 492 1897 520Q1851 547 1794 557ZM1802 437Q1845 429 1871 397Q1896 365 1900 314L1908 204Q1911 152 1890 129Q1868 105 1825 113Q1781 121 1756 152Q1730 184 1727 236L1719 346Q1715 397 1737 421Q1759 444 1802 437ZM2126 486 2164 -54 2310 -79 2303 12 2309 11Q2326 -33 2363 -70Q2399 -107 2460 -118Q2540 -132 2577 -84Q2614 -35 2607 67L2583 406L2437 431L2460 105Q2464 53 2450 31Q2436 8 2396 15Q2378 18 2361 26Q2344 34 2330 46Q2316 59 2307 75Q2298 91 2296 111L2272 460ZM2814 -225Q2770 -217 2751 -235Q2732 -252 2735 -285L2736 -308Q2739 -341 2760 -365Q2782 -390 2826 -398Q2870 -406 2889 -388Q2908 -371 2906 -338L2904 -315Q2902 -282 2880 -258Q2858 -233 2814 -225ZM2737 -155 2883 -180 2845 359 2699 385ZM3176 313Q3119 323 3076 312Q3032 300 3004 268Q2975 237 2962 187Q2949 138 2954 73Q2958 8 2979 -47Q2999 -102 3033 -144Q3066 -186 3112 -214Q3159 -241 3216 -251Q3273 -261 3316 -250Q3360 -238 3388 -207Q3417 -176 3430 -126Q3443 -77 3438 -12Q3434 53 3413 108Q3393 163 3359 206Q3326 248 3280 276Q3233 303 3176 313ZM3185 193Q3228 185 3254 153Q3279 121 3283 70L3290 -40Q3294 -91 3272 -115Q3251 -139 3207 -131Q3164 -123 3138 -91Q3113 -59 3109 -8L3102 102Q3098 153 3120 177Q3141 201 3185 193ZM3821 98 3816 99Q3807 121 3795 141Q3782 162 3763 179Q3745 197 3720 209Q3695 222 3664 227Q3584 241 3547 194Q3510 146 3517 43L3541 -296L3687 -322L3664 4Q3660 53 3675 77Q3690 101 3730 94Q3747 91 3764 83Q3781 75 3795 62Q3808 50 3817 35Q3826 19 3827 -1L3852 -351L3998 -377L3960 163L3814 189Z', NAME_BOX = [-61, -1506, 4052, 872];
  function placeName() {
    // Tall windows get taller letters, so the name still fills them.
    var wide = W * (upright ? 0.9 : 0.84), shape = upright ? 0.71 : 0.58, high = Math.max(20, Math.min(wide * shape, H * 0.79));
    wide = Math.min(wide, high / shape);
    name = { left: (W - wide) / 2 + wide * 0.009, top: (H - high) * 0.58, wide: wide, high: high };
    moon = upright
      ? { x: W * 0.55, y: H * 0.5, r: Math.min(W * 0.43, H * 0.36) }
      : { x: W * 0.62, y: H * 0.5, r: Math.min(H * 0.41, W * 0.27) };
  }

  function writeName(p) {
    var sx = name.wide / (NAME_BOX[2] - NAME_BOX[0]), sy = name.high / (NAME_BOX[3] - NAME_BOX[1]);
    p.save();
    p.transform(sx, 0, 0, sy, name.left - NAME_BOX[0] * sx, name.top - NAME_BOX[1] * sy);
    var path = new Path2D(NAME);
    p.fill(path);
    p.lineWidth = 2;
    p.lineJoin = 'round';
    p.stroke(path);
    p.restore();
  }

  // It is set in small square blocks with a contour round it, over a solid
  // shadow that runs down and to the left.
  function printName() {
    var ink = PLATES[theme()], p = plate(), step = Math.max(2, Math.round((narrow ? 2.4 : 4) * dpr)) / dpr;
    var nx = Math.ceil(W / step), ny = Math.ceil(H / step), face = raster(nx, ny, step, step, writeName);
    var deep = Math.max(3, Math.round(name.wide * 0.018 / step)), under = new Uint8Array(nx * ny);
    for (var i = 0; i < face.length; i++) {
      if (!face[i]) continue;
      for (var k = 0; k <= deep && i % nx - k >= 0 && i + k * nx < face.length; k++) under[i + k * nx - k] = 1;
    }
    var trim = Math.max(1, Math.round((narrow ? 1.2 : 2.2) * dpr)) / dpr;
    word = new Uint8Array(cols * rows);
    [[under, 0, 1], [under, 1, 1], [face, 0], [face, 1]].forEach(function (layer) {
      var on = layer[0], pass = layer[1];
      p.fillStyle = ink.edge;
      for (var y = 0; y < ny; y++) {
        for (var x = 0; x < nx; x++) {
          if (!on[y * nx + x]) continue;
          var px = x * step, py = y * step;
          if (pass) {
            p.fillStyle = layer[2] ? ink.shadow : noise(px / 30, py / 17, 76) > 0.6 ? ink.word2 : ink.word;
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

  // ── the stars ──
  // Across and down the page, then size and turn.
  var STARS = [[0.045, 0.13, 20, 0.2], [0.2, 0.07, 13, 0.5], [0.4, 0.13, 17, -0.2], [0.962, 0.24, 26, 0.22], [0.93, 0.44, 13, -0.3], [0.03, 0.56, 14, -0.25], [0.09, 0.9, 22, 0.3], [0.33, 0.94, 13, -0.2], [0.9, 0.9, 18, 0.15]];

  // Paper stars, each cut a little unevenly. One is left out where the links
  // or the name would cut into it.
  function cutStars() {
    var p = plate();
    star = new Uint8Array(cols * rows);
    var stars = STARS.map(function (s) {
      return { x: s[0] * W, y: s[1] * H, r: s[2] * (narrow ? 0.6 : Math.max(0.8, unit)), turn: s[3] };
    }).filter(function (s) {
      var under = [], clear = Math.abs(Math.hypot(s.x - moon.x, s.y - moon.y) - moon.r) > s.r && Math.hypot(s.x - moon.x, s.y - moon.y) > moon.r;
      for (var y = Math.floor((s.y - s.r * 1.2) / ch); y <= (s.y + s.r * 1.2) / ch; y++) {
        for (var x = Math.floor((s.x - s.r * 1.2) / cw); x <= (s.x + s.r * 1.2) / cw; x++) {
          var i = y * cols + x;
          if (x < 0 || y < 0 || x >= cols || y >= rows || mask[i] < 6 || word[i]) clear = false; else under.push(i);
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
        if (h > 0.95 - worn * 0.2) { d.data[i] = light; d.data[i + 1] = light * 0.86; d.data[i + 2] = light * 0.93; d.data[i + 3] = 12 + 30 * worn; }
        else d.data[i + 3] = night ? 10 + 150 * worn * h : 6 + 16 * worn;
      }
    }
    p.putImageData(d, 0, 0);
    return c;
  }

  // Everything fades out softly round the links at the top, so they stay easy to read. Each
  // clear patch is measured from a smaller box inside the words, which rounds it.
  function clearWords() {
    var box = hero.getBoundingClientRect();
    var areas = [];
    Array.prototype.forEach.call(document.querySelectorAll('.topbar-links a'), function (a) {
      var r = a.getBoundingClientRect();
      if (r.width) areas.push([r, 44, 8]);
    });
    // The top bar is fixed, so its words are measured from the top of the window.
    mask = new Uint8Array(cols * rows);
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var px = (x + 0.5) * cw, py = (y + 0.5) * ch, m = 1;
        for (var i = 0; i < areas.length; i++) {
          var r = areas[i][0], top = r.top, left = r.left - box.left;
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
        if (word[i]) {
          g.plate[i] |= SCRIPT;
          g.ch[i] = 0;
          if (g.zone[i] >= AIR2 && word[i] >= solid && noise(x / 4, y * 4.7, 80) > 0.82) g.type(i, letter(x, y, 81), night ? PALE : MOON);
        }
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
          for (var n = STAR; n <= SCRIPT; n *= 2) {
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
    plates[STAR] = cutStars();
    grain = paper();
    // The name is never torn.
    for (var i = 0; i < word.length; i++) if (word[i] && !mask[i]) mask[i] = 1;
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

  // The characters need their fonts before anything is measured.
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
