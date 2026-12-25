/**
 * Galaxy - SYIA Portfolio
 * A galaxy around the home page violin: a soft nebula, tilted rings of small stars, and bright stars that are the
 * site itself - one per concert (js/concerts.js, one ring per year, the newest nearest the violin) and one per page.
 * Choosing a star (hover, or a tap on a touch screen) sends light to everything it is linked to and opens a label;
 * a click (or a second tap) opens its page.
 * The links are worked out from the concert data: the same series, the same venue, and the Concert page with every concert.
 *
 * js/hero.js draws the violin and calls window.SYIA_GALAXY.behind(state) before it and .front(state) after it,
 * on the same canvas. This file must be loaded before it, and after js/concerts.js and js/violin-sound.js.
 * Add ?debug to the address to reach the stars' screen positions from the console (window.__galaxy).
 */
(function () {
  'use strict';

  var hero = document.getElementById('hero'), canvas = document.getElementById('heroArt');
  if (!hero || !canvas || !canvas.getContext) return;

  var TAU = Math.PI * 2;
  var BIRTH = 3.7;            // seconds: the violin has settled, the stars leave it
  var FLIGHT = 1.9;           // seconds one star takes to reach its orbit
  var HIT_MOUSE = 18, HIT_KEEP = 27, HIT_TOUCH = 25;   // px
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.innerWidth < 900;

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function easeOut(x) { x = 1 - clamp(x, 0, 1); return 1 - x * x * x; }
  var seed = 90929;
  function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function gauss() { return (rand() + rand() + rand() - 1.5) / .75; }   // about -2 ... 2, mostly near 0

  // ========================================
  // The bright stars and their links, from the data
  // ========================================
  // Series, by title: a new series needs a line here, [a name of its own, what its titles contain] (the ids do not always tell: "violin-piano-showcase" is a workshop, not one of the Showcases)
  var SERIES = [['msp', /Marunouchi Street Park/i], ['showcase', /Showcase/i], ['lfj', /ラ・フォル・ジュルネ/]];
  function seriesOf(c) {
    for (var i = 0; i < SERIES.length; i++) if (SERIES[i][1].test(c.title || '')) return SERIES[i][0];
    return '';
  }
  // Venues, without the floor, the room or a date: "メズム東京 16階ロビー" -> "メズム東京"; two venues in one entry are two
  function venuesOf(c) {
    return String(c.venue || '').split(/[）)]\s*・/).map(function (v) {
      return v.replace(/[（(].*$/, '').replace(/\s*(地下)?\d+階.*$/, '').replace(/\s*CROSS PARK$/i, '').trim();
    }).filter(Boolean);
  }
  // the same format as js/main.js and scripts/build.mjs: "2026.12/12 (Sat) – 12/25 (Fri)"
  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function dateText(c) {
    if (c.dateText) return c.dateText;
    var day = function (iso, withYear) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
      if (!m) return iso || '';
      return (withYear ? m[1] + '.' : '') + m[2] + '/' + m[3] + ' (' + WEEKDAYS[new Date(+m[1], +m[2] - 1, +m[3]).getDay()] + ')';
    };
    var text = day(c.date, true);
    if (c.dateEnd) text += ' – ' + day(c.dateEnd, String(c.dateEnd).slice(0, 4) !== String(c.date).slice(0, 4));
    return text;
  }

  // radii, as parts of the galaxy's size: the pages' orbit (just outside the violin), the years' orbits, and beyond them
  // two belts of small stars with dark sky between
  var INNER = .31, YEAR0 = .39, YEAR1 = .665, BELT_A = .79, BELT_B = .985;
  var PAGES = [['concert', 'Concert', '演奏会'], ['biography', 'Biography', 'プロフィール'], ['information', 'Information', 'お知らせ'],
    ['lesson', 'Lesson', 'レッスン'], ['artist-statement', 'Artist Statement', 'ステートメント'], ['contact', 'Contact', 'お問い合わせ']];
  var stars = [], rings = [];   // rings: radius of each year's orbit, as a part of the galaxy's size

  function addStar(o) {
    o.links = []; o.series = 0; o.place = 0;
    o.x = o.y = o.d = 0; o.born = 0; o.lit = 0; o.flare = 0; o.dim = 1; o.name = 0;
    o.tw = rand() * TAU; o.delay = rand();
    stars.push(o);
    return o;
  }
  function link(a, b) { if (a.links.indexOf(b) < 0) { a.links.push(b); b.links.push(a); } }

  (function () {
    PAGES.forEach(function (p, i) {
      addStar({ page: true, id: p[0], href: p[0], title: p[1], ja: p[2], short: p[1], ring: INNER, phi: 2.05 + i / PAGES.length * TAU,
        h: gauss() * .012, size: p[0] === 'concert' ? 1.4 : 1.08 });
    });
    var hub = stars[0], byYear = {};
    (window.SYIA_CONCERTS || []).filter(function (c) { return c && c.id; })
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })
      .forEach(function (c) { var y = String(c.date).slice(0, 4); (byYear[y] = byYear[y] || []).push(c); });
    var years = Object.keys(byYear).sort().reverse();
    years.forEach(function (y, k) {
      var radius = years.length > 1 ? YEAR0 + (YEAR1 - YEAR0) * k / (years.length - 1) : .5, list = byYear[y];
      rings.push(radius);
      list.forEach(function (c, i) {
        var s = addStar({ page: false, id: c.id, href: 'concert/' + encodeURIComponent(c.id), title: c.title, date: dateText(c),
          venue: c.venue || '', short: String(c.date).slice(0, 7).replace('-', '.'), ring: radius, h: gauss() * .014,
          phi: k * 2.4 + 1 + (i + gauss() * .13) / list.length * TAU, size: 1 - .05 * k, series: 0 });
        s.data = c;
        link(s, hub);
      });
    });
    var concerts = stars.filter(function (s) { return !s.page; });
    concerts.forEach(function (a, i) {
      concerts.forEach(function (b, j) {
        if (i === j) return;
        var va = venuesOf(a.data), series = seriesOf(a.data) && seriesOf(a.data) === seriesOf(b.data);
        var place = venuesOf(b.data).some(function (v) { return va.indexOf(v) >= 0; });
        if (series) a.series++;
        if (place) a.place++;
        if (series || place) link(a, b);
      });
    });
  })();
  var nStars = stars.length;

  // ========================================
  // Small stars: arrays, one entry per star
  // ========================================
  // colours: 0 blue-white, 1 lavender, 2 amber, 3 cream
  var COLOURS = ['214,224,255', '170,160,255', '255,190,104', '255,236,206'];
  var nDust = 0, uR, uPhi, uH, uSize, uAlpha, uCol, uTw, uDelay, uX, uY, uA, uNear;
  function buildDust() {
    var list = [], k = small ? .5 : 1;
    // radius, thickness (flat, and off the plane), size, brightness, colours, how uneven along the way
    var belt = function (n, radius, spread, lift, size, alpha, cols, clump) {
      for (var i = 0; i < n; i++) {
        var a = rand() * TAU;
        while (rand() > 1 - clump * (.5 + .5 * Math.sin(a * 2 + radius * 9))) a = rand() * TAU;   // thicker and thinner stretches
        list.push([radius + gauss() * spread, a, gauss() * lift, size * (.6 + rand() * .6 + (rand() < .08 ? .6 : 0)), alpha * (.5 + rand() * .5), cols[Math.floor(rand() * cols.length)]]);
      }
    };
    // the inner belt: fine, dense, warm and pale
    belt(1150 * k, BELT_A, .017, .009, 3.2, 1, [3, 3, 3, 0, 0, 2, 1], .3);
    belt(260 * k, BELT_A, .034, .014, 2.4, .6, [3, 0, 2], .4);
    // the outer belt: fewer, larger, blue-white, in a breath of fine dust
    belt(360 * k, BELT_B, .017, .009, 7.2, 1, [0, 0, 0, 1, 1], .35);
    belt(420 * k, BELT_B, .026, .012, 2.5, .7, [0, 1, 1, 3], .4);
    // and a little everywhere else
    belt(230 * k, .5, .14, .02, 2.3, .4, [0, 0, 1, 2], 0);
    belt(90 * k, 1.16, .06, .03, 2.4, .45, [0, 1, 3], 0);

    nDust = list.length;
    var F = function () { return new Float32Array(nDust); };
    uR = F(); uPhi = F(); uH = F(); uSize = F(); uAlpha = F(); uTw = F(); uDelay = F(); uX = F(); uY = F(); uA = F();
    uCol = new Uint8Array(nDust); uNear = new Uint8Array(nDust);
    list.sort(function (a, b) { return a[5] - b[5]; });   // one sprite after another
    list.forEach(function (d, i) {
      uR[i] = d[0]; uPhi[i] = d[1]; uH[i] = d[2]; uSize[i] = d[3]; uAlpha[i] = d[4]; uCol[i] = d[5]; uTw[i] = rand() * TAU; uDelay[i] = rand();
    });
  }
  buildDust();

  // ========================================
  // Light, drawn once and reused
  // ========================================
  function surface(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function glowSprite(size, stops) {
    var c = surface(size, size), x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    return c;
  }
  var dustSprites = COLOURS.map(function (c) {
    return glowSprite(16, [[0, 'rgba(255,255,255,1)'], [.3, 'rgba(' + c + ',.95)'], [.6, 'rgba(' + c + ',.28)'], [1, 'rgba(' + c + ',0)']]);
  });
  var COOL = '178,196,255', WARM = '255,184,96';
  function starSprite(c) { return glowSprite(64, [[0, 'rgba(255,255,255,1)'], [.09, 'rgba(255,255,255,1)'], [.2, 'rgba(' + c + ',.72)'], [.42, 'rgba(' + c + ',.16)'], [1, 'rgba(' + c + ',0)']]); }
  function haloSprite(c) { return glowSprite(128, [[0, 'rgba(' + c + ',.5)'], [.25, 'rgba(' + c + ',.2)'], [.6, 'rgba(' + c + ',.05)'], [1, 'rgba(' + c + ',0)']]); }
  var coolStar = starSprite(COOL), warmStar = starSprite(WARM), coolHalo = haloSprite(COOL), warmHalo = haloSprite(WARM);

  // a flare: many fine rays of uneven length around a star
  function flareSprite(c) {
    var s = 320, cv = surface(s, s), x = cv.getContext('2d');
    x.translate(s / 2, s / 2); x.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 90; i++) {
      var a = rand() * TAU, len = s / 2 * (.25 + .75 * Math.pow(rand(), 1.7)), g = x.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(.25, 'rgba(' + c + ',.2)'); g.addColorStop(1, 'rgba(' + c + ',0)');
      x.strokeStyle = g; x.lineWidth = .5 + rand() * .9;
      x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * len, Math.sin(a) * len); x.stroke();
    }
    return cv;
  }
  var coolFlare = flareSprite('190,206,255'), warmFlare = flareSprite('255,220,164');

  // a ray of light lying along x: a thin bright core in a soft glow, brightest at its source
  function raySprite(r, g, b) {
    var w = 256, h = 32, cv = surface(w, h), x = cv.getContext('2d'), im = x.createImageData(w, h), i = 0;
    for (var v = 0; v < h; v++) {
      for (var u = 0; u < w; u++, i += 4) {
        var t = u / (w - 1), q = (v - h / 2 + .5) / (h / 2), core = Math.exp(-q * q / .012), soft = Math.exp(-q * q / .13) * .2;
        var along = (.34 + .66 * Math.pow(1 - t, 1.8)) * Math.min(1, u / 5, (w - u) / 5), white = core * .55;
        im.data[i] = r + (255 - r) * white; im.data[i + 1] = g + (255 - g) * white; im.data[i + 2] = b + (255 - b) * white;
        im.data[i + 3] = 255 * Math.min(1, (core + soft) * (1 - q * q)) * along;
      }
    }
    x.putImageData(im, 0, 0);
    return cv;
  }
  var coolRay = raySprite(176, 194, 255), warmRay = raySprite(255, 214, 150);

  // ----- nebula: clouds of folded noise, thick behind and above the violin, gone before the edges -----
  // (a dark veil in the shape of the violin comes first: see drawVeil)
  function buildVeil() {
    var w = 96, h = 224, cv = surface(w, h), x = cv.getContext('2d'), im = x.createImageData(w, h), i = 0;
    var shape = [[-40, 6], [0, 22], [40, 40], [100, 34], [130, 16], [215, 20], [245, 62], [300, 86], [350, 78], [410, 60], [450, 72], [520, 104], [570, 98], [600, 52], [640, 10]];
    for (var py = 0; py < h; py++) {
      var my = -60 + 720 * py / h, half = 0;
      for (var k = 1; k < shape.length; k++) {
        var a = shape[k - 1], b = shape[k];
        if (my >= a[0] && my <= b[0]) half = a[1] + (b[1] - a[1]) * ease((my - a[0]) / (b[0] - a[0]));
      }
      for (var px = 0; px < w; px++, i += 4) {
        var edge = Math.abs(px / w * 2 - 1) * 160 - half, top = ease((my + 50) / 60) * ease((655 - my) / 70);
        im.data[i] = 10; im.data[i + 1] = 14; im.data[i + 2] = 62; im.data[i + 3] = 255 * ease((44 - edge) / 56) * top;
      }
    }
    x.putImageData(im, 0, 0);
    return cv;
  }
  var veil = buildVeil();
  function buildNebula() {
    var w = small ? 300 : 520, h = small ? 260 : 360, cv = surface(w, h), x = cv.getContext('2d'), im = x.createImageData(w, h);
    var P = new Float32Array(4096), i;
    seed = 31337;   // which clouds (chosen by eye)
    for (i = 0; i < 4096; i++) P[i] = rand();
    var noise = function (a, b) {
      var ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib;
      fa = fa * fa * (3 - 2 * fa); fb = fb * fb * (3 - 2 * fb);
      var k = (ia & 63) + ((ib & 63) << 6), kr = ((ia + 1) & 63) + ((ib & 63) << 6), kd = (ia & 63) + (((ib + 1) & 63) << 6), kq = ((ia + 1) & 63) + (((ib + 1) & 63) << 6);
      return (P[k] * (1 - fa) + P[kr] * fa) * (1 - fb) + (P[kd] * (1 - fa) + P[kq] * fa) * fb;
    };
    var fbm = function (a, b, n) { var s = 0, amp = .5; while (n--) { s += amp * noise(a, b); a = a * 2.03 + 11.3; b = b * 2.03 + 5.7; amp *= .56; } return s; };
    i = 0;
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++, i += 4) {
        var u = px / w * 2 - 1, v = py / h * 2 - 1, a = u * 3.7 + 20, b = v * 2.7 + 20;
        var wx = fbm(a + 3.1, b + 7.7, 3), wy = fbm(a + 13.4, b + 1.9, 3);
        var n = fbm(a + wx * 1.7, b + wy * 1.7, 6), lane = fbm(a * 1.5 + wy * 2.4 + 9, b * 1.5 + wx * 2.4, 4);
        var env = Math.max(0, 1 - Math.pow(u * u * 1.02 + v * v * 1.04, .8)); env = env * env * (3 - 2 * env);
        var cloud = ease((n - .4) / .3), dark = ease((lane - .54) / .15);
        var glow = env * (.24 + .76 * cloud) * (1 - .72 * dark * (1 - .3 * cloud));
        var violet = .85 * ease((wx - .38) / .34), dust = ease((n - .58) / .2) * ease((.15 - v) / .8);   // a little warm dust on the upper edges
        im.data[i] = 56 + 40 * violet + 58 * dust;
        im.data[i + 1] = 80 - 6 * violet + 36 * dust;
        im.data[i + 2] = 190 - 6 * violet + 4 * dust;
        im.data[i + 3] = 255 * clamp(glow, 0, 1);
      }
    }
    x.putImageData(im, 0, 0);
    return cv;
  }
  var nebula = buildNebula();

  // ========================================
  // Where things are on the screen
  // ========================================
  var W = 0, H = 0, CX = 0, CY = 0, U = 300, mobile = false, now = 0, viewSC = 1;   // CX, CY: the galaxy's centre; U: its size in px
  var view = 0, lastTh = null, orbit = 0, flow = 1;                       // view: how far the galaxy has turned; flow: 1 orbiting ... 0 held still
  var tilt = .42, tiltDrag = 0, sinT = .4, cosT = .9, cosR = 1, sinR = 0, roll = 0;
  var PX = 0, PY = 0, PD = 0;
  // r: radius, a: angle, h: height off the plane (all in units of U) -> PX, PY (px) and PD (-1 far ... 1 near, by radius 1)
  function project(r, a, h) {
    var x = r * Math.cos(a) * U, d = r * Math.sin(a), y = d * U * sinT - h * U * cosT;
    PX = CX + x * cosR - y * sinR; PY = CY + x * sinR + y * cosR; PD = d;
  }

  // the text on the page: stars behind it are dimmed so that it stays easy to read
  var boxes = [], boxesAt = -1e9;
  function measureText() {
    var o = canvas.getBoundingClientRect(), range = document.createRange();
    boxes = [];
    hero.querySelectorAll('.hero__kicker,.hero__title__name,.hero__title__role,.hero__lead,.hero__latest__title,.hero__latest__date,.hero__latest__name,.hero__bottom a,.hero__copyright small').forEach(function (el) {
      range.selectNodeContents(el);
      var r = range.getBoundingClientRect();
      if (r.width) boxes.push([r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]);
    });
  }
  function textDim(x, y, floor) {
    var k = 1;
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i], dx = x < b[0] ? b[0] - x : x > b[2] ? x - b[2] : 0, dy = y < b[1] ? b[1] - y : y > b[3] ? y - b[3] : 0;
      if (dx > 40 || dy > 40) continue;
      k = Math.min(k, floor + (1 - floor) * ease(Math.sqrt(dx * dx + dy * dy) / 40));
    }
    return k;
  }

  // ========================================
  // Choosing a star
  // ========================================
  var chosen = -1, byTouch = false, chosenAt = 0, held = 0;   // held: 0 ... 1, how much a star is being held
  var bursts = [];                                             // light leaving a star: {i, age, a, on}
  var wave = { x: 0, y: 0, t: -99 };
  var mouse = { x: -9999, y: -9999, on: false, link: false, speed: 0, at: 0 };
  var press = null, comets = [], nextComet = BIRTH + FLIGHT + 2.4, pulse = null, nextPulse = BIRTH + FLIGHT + 1.6;

  function starAt(x, y, reach) {
    var best = -1, bd = reach;
    for (var i = 0; i < nStars; i++) {
      var s = stars[i], d = Math.hypot(s.x - x, s.y - y);
      if (s.born > .95 && d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function choose(i, touch) {
    if (i === chosen) return;
    bursts.forEach(function (b) { b.on = false; });
    chosen = i; byTouch = !!touch;
    hero.classList.toggle('is-star', i >= 0 && !touch);
    if (i < 0) { hideCard(); return; }
    chosenAt = performance.now();
    bursts.push({ i: i, age: 0, a: 0, on: true });
    if (bursts.length > 4) bursts.shift();
    wave.x = stars[i].x; wave.y = stars[i].y; wave.t = now;
    showCard(i);
    ring(i);
  }

  // ----- sound: small bells in the harmony of the moment (the same slow Gmaj7 - Em7 - Cmaj7 - D7 as js/hero.js) -----
  var CHORDS = [[7, 11, 2, 6], [4, 7, 11, 2], [0, 4, 7, 11], [2, 6, 9, 0]], rungAt = -1e9;
  function ring(i) {
    var sound = window.SYIA_VIOLIN_SOUND, ms = performance.now();
    if (!sound || ms - rungAt < 110) return;
    rungAt = ms;
    var chord = CHORDS[Math.floor(ms / 1000 / 6) % CHORDS.length], notes = [], m;
    for (m = 67; m <= 93; m++) if (chord.indexOf(m % 12) >= 0) notes.push(m);
    var hz = function (n) { return 440 * Math.pow(2, (n - 69) / 12); };
    var s = stars[i], pan = clamp((s.x - CX) / (U * .7), -1, 1) * .5;
    // inner orbits sound lower, the far side a little higher
    var k = clamp(Math.round((s.ring - INNER) * 11 + (s.page ? 0 : 1) - s.d), 0, notes.length - 4);
    sound.bell({ freq: hz(notes[k]), vel: .32, gain: .62, pan: pan });
    // and the stars it reaches answer: a few glassy notes, more for the Concert star
    var answers = Math.min(s.links.length, s.id === 'concert' ? 5 : 3);
    for (var a = 0; a < answers; a++) {
      var to = s.links[Math.floor(a * s.links.length / answers)];
      sound.harmonic({ freq: hz(notes[Math.min(notes.length - 1, k + 1 + a)]), vel: .1, gain: .42 - a * .04, decay: 2.2,
        pan: clamp((to.x - CX) / (U * .7), -1, 1) * .6, delay: .16 + a * .085 });
    }
  }

  // ----- the label -----
  var card = document.createElement('a'), cardW = 0, cardH = 0;
  card.className = 'galaxy-card';
  card.tabIndex = -1;
  card.setAttribute('aria-hidden', 'true');
  card.innerHTML = '<span class="galaxy-card__date"></span><span class="galaxy-card__title"></span><span class="galaxy-card__venue"></span><span class="galaxy-card__links"></span>';
  hero.appendChild(card);
  function showCard(i) {
    var s = stars[i], part = card.children, links = [];
    if (s.page) {
      if (s.links.length) links.push(s.links.length + ' の演奏会');
    } else {
      if (s.series) links.push('同じシリーズ ' + s.series);
      if (s.place) links.push('同じ会場 ' + s.place);
    }
    part[0].textContent = s.page ? '' : s.date;
    part[1].textContent = s.title;
    part[2].textContent = s.page ? s.ja : s.venue;
    part[3].textContent = links.join(' ・ ');
    card.href = s.href;
    card.classList.toggle('is-page', s.page);
    card.classList.toggle('is-touch', byTouch);
    card.classList.remove('is-on');
    cardW = card.offsetWidth; cardH = card.offsetHeight;   // (also restarts its opening motion)
    findPlace(); placeCard();
    card.classList.add('is-on');
  }
  function hideCard() { card.classList.remove('is-on', 'is-touch'); }
  // The label goes where it hides least: away from the light leaving the star, the text of the page and the violin.
  // The place is found once, when the star is chosen; after that it only follows the star.
  var cardDX = 0, cardDY = 0;
  function cardRoom() {
    var r = hero.getBoundingClientRect(), m = 14;
    return { l: m, r: r.width - m, t: Math.max(0, -r.top) + m, b: Math.min(r.height, window.innerHeight - r.top) - m };
  }
  function findPlace() {
    var s = stars[chosen], room = cardRoom(), gap = 22, best = 1e9, w = cardW, h = cardH;
    var xs = [gap, -gap - w, -w / 2, 14 - w, -14], ys = [-20, 20 - h, -h / 2, gap, -gap - h];
    var overlap = function (x, y, b) {
      return Math.max(0, Math.min(x + w, b[2]) - Math.max(x, b[0])) * Math.max(0, Math.min(y + h, b[3]) - Math.max(y, b[1])) / (w * h);
    };
    var body = [CX - viewSC * 104, CY - viewSC * 178, CX + viewSC * 104, CY + viewSC * 178];
    if (mobile) boxes.forEach(function (b) { if (b[1] > CY) ys.push(b[1] - h - 12 - s.y); });   // a phone: over the foot of the violin, above the text
    xs.forEach(function (ox) {
      ys.forEach(function (oy) {
        var x = clamp(s.x + ox, room.l, room.r - w), y = clamp(s.y + oy, room.t, Math.max(room.t, room.b - h));
        if (s.x > x - 11 && s.x < x + w + 11 && s.y > y - 11 && s.y < y + h + 11) return;   // not over the star itself
        var cost = overlap(x, y, body) * (mobile ? 5 : 12) + Math.hypot(x + w / 2 - s.x, y + h / 2 - s.y) / 60;
        boxes.forEach(function (b) {   // by how much of the text it would hide
          var o = overlap(x, y, b) * w * h / ((b[2] - b[0]) * (b[3] - b[1]));
          if (o > 0) cost += (mobile ? 26 : 3) + o * 22;
        });
        s.links.concat([{ x: CX, y: CY }]).forEach(function (to) {
          for (var k = 1; k <= 8; k++) {
            var px = s.x + (to.x - s.x) * k / 8, py = s.y + (to.y - s.y) * k / 8;
            if (px > x - 6 && px < x + w + 6 && py > y - 6 && py < y + h + 6) cost += (k === 8 ? 3 : .8) / Math.sqrt(s.links.length + 1) * 2;
          }
        });
        if (cost < best) { best = cost; cardDX = x - s.x; cardDY = y - s.y; }
      });
    });
  }
  function placeCard() {
    if (chosen < 0) return;
    var s = stars[chosen], room = cardRoom();
    var x = clamp(s.x + cardDX, room.l, Math.max(room.l, room.r - cardW)), y = clamp(s.y + cardDY, room.t, Math.max(room.t, room.b - cardH));
    card.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  }
  // the tap that opened the label does not also follow it
  card.addEventListener('click', function (e) { if (performance.now() - chosenAt < 350) e.preventDefault(); });

  function open(i, newTab) {
    if (newTab) window.open(stars[i].href, '_blank', 'noopener'); else window.location.href = stars[i].href;
  }

  // ========================================
  // Pointer (its own listeners: they also run with reduced motion, where js/hero.js has only the sound)
  // ========================================
  function onLink(e) { return !!(e.target && e.target.closest && e.target.closest('a, button')); }
  function point(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  // which star the mouse is on now. A quick sweep over the violin plays it, and does not catch on the stars.
  function look() {
    if (byTouch && chosen >= 0) return;
    if (!mouse.on || mouse.link || (press && press.moved)) { choose(-1); return; }
    var i = starAt(mouse.x, mouse.y, HIT_MOUSE);
    if (chosen >= 0) {
      var s = stars[chosen], d = Math.hypot(s.x - mouse.x, s.y - mouse.y);
      if (d < HIT_KEEP && (i < 0 || i === chosen || Math.hypot(stars[i].x - mouse.x, stars[i].y - mouse.y) > d - 5)) return;
    }
    if (i >= 0 && !reduceMotion && mouse.speed > .9 && performance.now() - mouse.at < 60) i = -1;
    choose(i);
  }
  hero.addEventListener('pointermove', function (e) {
    var p = point(e), ms = e.timeStamp || performance.now();
    if (e.pointerType === 'touch') return;
    if (byTouch) choose(-1);
    var gap = ms - mouse.at;
    if (gap > 0) mouse.speed = gap > 120 ? 0 : mouse.speed * .5 + Math.hypot(p[0] - mouse.x, p[1] - mouse.y) / gap * .5;
    if (press) {
      if (Math.hypot(p[0] - press.x, p[1] - press.y) > 6) press.moved = true;
      if (press.moved) tiltDrag = clamp(tiltDrag + (p[1] - mouse.y) * .0018, -.36, .5);
    }
    mouse.x = p[0]; mouse.y = p[1]; mouse.at = ms; mouse.on = true; mouse.link = onLink(e);
    if (reduceMotion) { var was = chosen; look(); if (chosen !== was) redraw(); }
  }, { passive: true });
  hero.addEventListener('pointerleave', function (e) {
    if (e.pointerType === 'touch') return;
    mouse.on = false;
    if (reduceMotion && chosen >= 0) { choose(-1); redraw(); }
  });
  hero.addEventListener('pointerdown', function (e) {
    var p = point(e);
    press = { x: p[0], y: p[1], t: e.timeStamp, touch: e.pointerType === 'touch', link: onLink(e), moved: false,
      star: e.pointerType === 'touch' ? -1 : chosen, button: e.button };
  }, { passive: true });
  window.addEventListener('pointerup', function (e) {
    var was = press, p = point(e);
    press = null;
    if (!was) return;
    var still = !was.moved && Math.hypot(p[0] - was.x, p[1] - was.y) < (was.touch ? 12 : 6);
    if (was.link || was.button) return;
    if (!was.touch) {
      if (still && was.star >= 0 && was.star === chosen) open(chosen, e.metaKey || e.ctrlKey);
      return;
    }
    if (!still || e.timeStamp - was.t > 500) return;
    var i = tapped(was.x, was.y);
    if (i >= 0 && i === chosen) { open(i); return; }
    choose(i, i >= 0);
    if (reduceMotion) redraw();
  }, { passive: true });
  window.addEventListener('pointercancel', function () { press = null; });
  // a tap finds the nearest star; the one already chosen keeps its place among close neighbours
  function tapped(x, y) {
    if (chosen >= 0 && Math.hypot(stars[chosen].x - x, stars[chosen].y - y) < HIT_TOUCH * .8) return chosen;
    return starAt(x, y, HIT_TOUCH);
  }
  function redraw() { if (api.redraw) api.redraw(); }

  // ========================================
  // Every frame
  // ========================================
  function toward(v, to, rate, dt) { return reduceMotion ? to : v + (to - v) * (1 - Math.pow(1 - rate, dt)); }
  // on their way out the stars cross the text side quietly
  function arrive(e, x) { return e >= 1 || x > W * .56 ? 1 : 1 - .8 * (1 - e * e * e) * ease((W * .56 - x) / (W * .12)); }
  function birth(t, delay) { return reduceMotion ? 1 : clamp((t - BIRTH - delay * .75) / FLIGHT, 0, 1); }

  function update(g) {
    var t = g.t, dt = g.dt, i, s;
    if (g.W !== W || g.H !== H || t - boxesAt > 2.5) { boxesAt = t; measureText(); }
    now = t; W = g.W; H = g.H; mobile = g.mobile; viewSC = g.SC;
    CX = g.OX; CY = g.OY + g.bodyY * g.SC;

    // held by a chosen star: the orbits come to rest, and the turning of the violin no longer moves the stars
    held = toward(held, chosen >= 0 ? 1 : 0, chosen >= 0 ? .16 : .035, dt);
    var pressing = press && press.moved;
    flow = 1 - held;
    if (lastTh !== null) view += (g.th - lastTh) * (pressing ? 1 : flow);
    lastTh = g.th;
    orbit += dt / 60 * flow;

    // the camera: it breathes, and tips with the pointer's height
    var base = mobile ? .47 : .335, lift = mouse.on && !mobile && t > BIRTH + 1 ? clamp(mouse.y / H - .52, -.5, .5) * .2 : 0;
    if (!pressing) tiltDrag = toward(tiltDrag, 0, .012, dt * flow);
    tilt = toward(tilt, clamp(base + (reduceMotion ? 0 : .025 * Math.sin(t * .17) + lift) + tiltDrag, .12, 1.05), pressing ? .16 : .03 * flow, dt);
    roll = (mobile ? -.17 : .06) + (reduceMotion ? 0 : .02 * Math.sin(orbit * .11));
    sinT = Math.sin(tilt); cosT = Math.cos(tilt); cosR = Math.cos(roll); sinR = Math.sin(roll);
    // wide enough to fill the sky behind the page, and never so small that the inner orbit cuts through the violin
    U = mobile ? g.SC * 400 : Math.max(W * .44, g.SC * 443);

    for (i = 0; i < nStars; i++) {
      s = stars[i];
      var b = birth(t, s.delay * .8), e = easeOut(b);
      project(s.ring * e, s.phi + orbit * .034 * Math.pow(INNER / s.ring, 1.2) - view - (1 - e) * 2.8, s.h + (1 - e) * (s.delay - .4) * .8);
      s.x = PX; s.y = PY; s.d = PD / s.ring * e; s.born = b;
      s.dim = textDim(PX, PY, .4) * arrive(e, PX);
    }
    if (!reduceMotion && t > BIRTH + FLIGHT + .3) look();
    if (reduceMotion && chosen >= 0) placeCard();

    // light on its way
    for (i = bursts.length - 1; i >= 0; i--) {
      var u = bursts[i];
      u.age = reduceMotion ? 9 : u.age + dt / 60;
      u.a = toward(u.a, u.on ? 1 : 0, u.on ? .22 : .085, dt);
      if (!u.on && u.a < .012) bursts.splice(i, 1);
    }
    for (i = 0; i < nStars; i++) { stars[i].want = 0; stars[i].flareTo = 0; }
    bursts.forEach(function (u) {
      var from = stars[u.i];
      from.flareTo = Math.max(from.flareTo, u.a);
      from.links.forEach(function (to, n) { to.want = Math.max(to.want, u.a * ease((grown(u, n) - .8) / .2)); });
    });
    for (i = 0; i < nStars; i++) {
      s = stars[i];
      s.lit = toward(s.lit, s.want, .2, dt); s.flare = toward(s.flare, s.flareTo, .24, dt);
      // the names of the stars around the pointer, very quietly
      var d = Math.hypot(s.x - mouse.x, s.y - mouse.y);
      s.name = toward(s.name, mouse.on && !mouse.link && !press && chosen < 0 && s.born >= 1 && t > 7 ? ease((130 - d) / 70) : 0, .1, dt);
    }

    // now and then, light travels between two linked stars
    if (!reduceMotion && t > nextComet) {
      nextComet = t + 2.6 + Math.random() * 3.4;
      if (chosen < 0) {
        s = stars[Math.floor(Math.random() * nStars)];
        if (s.links.length) comets.push({ a: s, b: s.links[Math.floor(Math.random() * s.links.length)], t: t, dur: 1.5 + Math.random() * .7, bow: (Math.random() < .5 ? -1 : 1) * (.16 + Math.random() * .16) });
      }
    }

    // a phone: every few seconds one of the stars swells and sends out a ring, as if to be touched
    if (mobile && !reduceMotion && t > nextPulse) {
      nextPulse = t + 2.6 + Math.random() * 1.6;
      var ready = stars.filter(function (o) { return o.born >= 1 && o.d > -.3 && o.x > 24 && o.x < W - 24 && Math.abs(o.x - CX) > g.SC * 60; });
      if (chosen < 0 && ready.length) pulse = { s: ready[Math.floor(Math.random() * ready.length)], t: t };
    }

    // the small stars
    var rip = t - wave.t, ripOn = !reduceMotion && rip >= 0 && rip < 1.9, front = rip * (mobile ? 480 : 900), fade = 1 - rip / 1.9, quiet = 1 - .36 * held;
    var glowR = mobile ? 0 : 150, scale = mobile ? .8 : clamp(U / 634, .9, 1.25);
    for (i = 0; i < nDust; i++) {
      var bd = birth(t, uDelay[i]);
      if (bd <= 0) { uA[i] = 0; continue; }
      var ed = easeOut(bd), r = uR[i];
      project(r * ed, uPhi[i] + orbit * .02 * Math.pow(.6 / r, 1.2) - view - (1 - ed) * 3.1, uH[i] + (1 - ed) * (uDelay[i] - .4) * .9);
      if (PX < -6 || PX > W + 6 || PY < -6 || PY > H + 6) { uA[i] = 0; continue; }
      var depth = PD / r, a = uAlpha[i] * quiet * (.76 + .24 * depth);
      if (!reduceMotion) a *= .8 + .2 * Math.sin(t * (.7 + uDelay[i] * 1.6) + uTw[i]);
      if (bd < 1) a *= Math.min(1, bd * 5) * (1 + .4 * (1 - bd)) * arrive(ed, PX);
      if (ripOn) {
        var q = (Math.hypot(PX - wave.x, PY - wave.y) - front) / 80;
        if (q > -3 && q < 3) a += Math.exp(-q * q) * fade * .9;
      }
      if (glowR && mouse.on) {
        var gx = PX - mouse.x, gy = PY - mouse.y, gd = gx * gx + gy * gy;
        if (gd < glowR * glowR) { gd = 1 - Math.sqrt(gd) / glowR; a += gd * gd * .45; }
      }
      uX[i] = PX; uY[i] = PY; uNear[i] = PD > 0 ? 1 : 0;
      uA[i] = Math.min(1, a) * textDim(PX, PY, .22);
      uSizeNow[i] = uSize[i] * scale * (1 + .2 * depth) * (ripOn && a > uAlpha[i] ? 1.25 : 1);
    }
    placeCard();
  }
  var uSizeNow = new Float32Array(nDust);

  // how far the ray to a star's n-th link has grown (0 ... 1)
  function grown(u, n) { return easeOut((u.age - .02 - (n % 7) * .01) / .4); }

  function drawDust(ctx, near) {
    for (var i = 0; i < nDust; i++) {
      if (uNear[i] !== near || uA[i] < .015) continue;
      var z = uSizeNow[i];
      ctx.globalAlpha = uA[i];
      ctx.drawImage(dustSprites[uCol[i]], uX[i] - z / 2, uY[i] - z / 2, z, z);
    }
  }
  function drawStars(ctx, near) {
    for (var i = 0; i < nStars; i++) {
      var s = stars[i];
      if ((s.d > 0 ? 1 : 0) !== near || s.born <= 0) continue;
      var tw = reduceMotion ? 1 : .88 + .12 * Math.sin(now * 1.3 + s.tw), up = Math.max(s.lit, s.flare);
      var a = Math.min(1, s.born * 5) * s.dim * (1 - .22 * held * (1 - up));
      var z = (mobile ? 13.5 : 17) * s.size * (1 + .2 * s.d) * (1 + .28 * s.lit + .6 * s.flare);
      var h = z * (3.1 + (mobile ? .3 : .9) * up);
      ctx.globalAlpha = Math.min(1, a * (.5 + .18 * s.d + (mobile ? .1 : .3) * up) * tw);
      ctx.drawImage(s.page ? warmHalo : coolHalo, s.x - h / 2, s.y - h / 2, h, h);
      ctx.globalAlpha = Math.min(1, a * (.82 + .18 * s.d + up) * tw);
      ctx.drawImage(s.page ? warmStar : coolStar, s.x - z / 2, s.y - z / 2, z, z);
    }
  }
  // half an ellipse in the plane of the rings: the far half before the violin, the near half after it
  function half(ctx, r, near) {
    ctx.beginPath();
    ctx.ellipse(CX, CY, r * U, r * U * sinT, roll, near ? 0 : Math.PI, near ? Math.PI : TAU);
    ctx.stroke();
  }
  // the belts' own faint light, so that they look like matter; and the orbit of the chosen star, only while it is chosen
  function drawOrbits(ctx, near) {
    var k = (reduceMotion ? 1 : ease((now - BIRTH - 1.3) / 2.2)) * (near ? 1 : .7) * (1 - .3 * held);
    [[BELT_A, '255,226,190'], [BELT_B, '176,186,255']].forEach(function (b) {
      for (var w = 0; w < 5; w++) {
        ctx.lineWidth = U * [.012, .024, .038, .054, .072][w];
        ctx.strokeStyle = 'rgba(' + b[1] + ',' + .013 * k + ')';
        half(ctx, b[0], near);
      }
    });
    if (chosen >= 0 && held > .02) {
      ctx.lineWidth = .8;
      ctx.strokeStyle = 'rgba(' + (stars[chosen].page ? '255,214,160' : '186,200,255') + ',' + held * (near ? .3 : .18) + ')';
      half(ctx, stars[chosen].ring, near);
    }
  }
  // while a star is chosen the violin steps back a little, so that the stars and the light in front of it can be read
  function drawVeil(ctx, g) {
    if (held < .01) return;
    var w = g.SC * 320 * (.45 * Math.abs(g.sT) + Math.abs(g.cT)), h = g.SC * 720;
    ctx.globalAlpha = held * .52;
    ctx.drawImage(veil, CX - w / 2, g.OY - 60 * g.SC, w, h);
    ctx.globalAlpha = 1;
  }

  function behind(g) {
    var ctx = g.ctx;
    update(g);
    var shown = reduceMotion ? 1 : ease((g.t - BIRTH + .2) / 3.2);
    if (shown <= 0) return;

    // nebula: it drifts, and leans the other way from the stars, being further off
    var drift = reduceMotion ? 0 : g.t, nw = U * (mobile ? 1.75 : 2.3), nh = nw * nebula.height / nebula.width;
    var nx = CX - U * .05 + Math.sin(drift * .031) * U * .03 - Math.sin(view) * U * .04;
    var ny = CY - U * (mobile ? .16 : .24) + Math.cos(drift * .023) * U * .02 - (tilt - .34) * U * .2;
    ctx.save();
    ctx.translate(nx, ny); ctx.rotate(roll + Math.sin(drift * .017) * .05);
    ctx.globalAlpha = shown * (mobile ? .56 : .63) * (1 - .1 * held);
    ctx.drawImage(nebula, -nw / 2, -nh / 2, nw, nh);
    ctx.restore();

    ctx.globalCompositeOperation = 'lighter';
    // light lying in the plane of the rings
    ctx.save();
    ctx.translate(CX, CY); ctx.rotate(roll); ctx.scale(1, sinT);
    ctx.globalAlpha = shown * .5;
    ctx.drawImage(coolHalo, -U * .95, -U * .95, U * 1.9, U * 1.9);
    ctx.restore();
    drawOrbits(ctx, 0);
    drawDust(ctx, 0);
    drawStars(ctx, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  function drawRay(ctx, img, x0, y0, x1, y1, thick, alpha) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy);
    if (len < 2 || alpha < .01) return;
    ctx.save();
    ctx.translate(x0, y0); ctx.rotate(Math.atan2(dy, dx));
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(img, 0, -thick / 2, len, thick);
    ctx.restore();
  }
  function drawBurst(ctx, u, g) {
    var s = stars[u.i], warm = s.page, img = warm ? warmRay : coolRay, n = s.links.length, many = n > 10 ? .7 : .86, breathe = reduceMotion ? 1 : .9 + .1 * Math.sin(now * 2.1);
    for (var k = -1; k < n; k++) {
      // k = -1: the line every star has to the violin
      var to = k < 0 ? null : s.links[k], tx = to ? to.x : CX, ty = to ? to.y : CY, e = grown(u, k < 0 ? 0 : k);
      if (e <= 0) continue;
      var hx = s.x + (tx - s.x) * e, hy = s.y + (ty - s.y) * e;
      var kin = !to || (to.page !== s.page && !s.page) ? .5 : 1;   // the lines to the violin and to the Concert page are quieter
      drawRay(ctx, img, s.x, s.y, hx, hy, (mobile ? 9 : 12) * (1 + .7 * (1 - e)), u.a * kin * breathe * (many + .5 * (1 - e)));
      if (e < .995) {   // the bright head
        var z = 15 * (1 - e * .45), v = Math.min(1, (1 - e) * 6);
        ctx.globalAlpha = u.a * v * (kin + .2 > 1 ? 1 : kin + .2);
        ctx.drawImage(warm ? warmStar : coolStar, hx - z / 2, hy - z / 2, z, z);
      } else if (!reduceMotion) {   // then a little light keeps running along the line
        var p = ((u.age * .42 + k * .37) % 1 + 1) % 1, w = Math.sin(Math.PI * p);
        ctx.globalAlpha = u.a * w * .75 * kin;
        ctx.drawImage(warm ? warmStar : coolStar, s.x + (tx - s.x) * p - 3.5, s.y + (ty - s.y) * p - 3.5, 7, 7);
      }
    }
    // the star itself flares: more for a star with many links
    var size = (mobile ? 92 : 128) * (1 + Math.min(1, n / 20) * .75) * (.55 + .45 * easeOut(u.age / .5)), pop = reduceMotion ? 0 : Math.exp(-u.age * 5);
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(reduceMotion ? 0 : u.age * .05);
    ctx.globalAlpha = Math.min(1, u.a * (.8 + pop) * breathe);
    ctx.drawImage(warm ? warmFlare : coolFlare, -size / 2, -size / 2, size, size);
    ctx.restore();
    if (pop > .02) {   // a thin ring opening at the moment it is chosen
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(' + (warm ? '255,220,164' : '190,206,255') + ',' + (u.a * pop * .5) + ')';
      ctx.lineWidth = .8;
      ctx.beginPath(); ctx.arc(s.x, s.y, 8 + 56 * easeOut(u.age / .7), 0, TAU); ctx.stroke();
    }
  }
  function drawComets(ctx) {
    for (var i = comets.length - 1; i >= 0; i--) {
      var c = comets[i], p = (now - c.t) / c.dur;
      if (p > 1.35) { comets.splice(i, 1); continue; }
      var dx = c.b.x - c.a.x, dy = c.b.y - c.a.y, mx = (c.a.x + c.b.x) / 2 - dy * c.bow, my = (c.a.y + c.b.y) / 2 + dx * c.bow;
      for (var k = 0; k < 26; k++) {
        var q = ease(p) - k * .013;
        if (p > 1) q = 1 - k * .013;
        if (q <= 0 || q > 1) continue;
        var o = 1 - q, x = o * o * c.a.x + 2 * o * q * mx + q * q * c.b.x, y = o * o * c.a.y + 2 * o * q * my + q * q * c.b.y;
        var f = 1 - k / 26, z = k ? 1.6 + 2.6 * f : 8;
        ctx.globalAlpha = f * f * .8 * (p > 1 ? 1 - (p - 1) / .35 : 1) * (1 - held);
        ctx.drawImage(k ? dustSprites[0] : coolStar, x - z / 2, y - z / 2, z, z);
      }
      if (p > .92 && !c.done) { c.done = true; c.b.lit = Math.max(c.b.lit, .9 * (1 - held)); }
    }
  }
  function drawPulse(ctx) {
    var p = pulse ? (now - pulse.t) / 2.2 : 2;
    if (p >= 1) return;
    var s = pulse.s, swell = Math.sin(Math.PI * Math.min(1, p * 1.25)) * (1 - held), z = 46 + 26 * swell;
    ctx.globalAlpha = swell * .85;
    ctx.drawImage(s.page ? warmHalo : coolHalo, s.x - z / 2, s.y - z / 2, z, z);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(' + (s.page ? '255,220,164' : '200,212,255') + ',' + .5 * (1 - p) * Math.min(1, p * 6) * (1 - held) + ')';
    ctx.lineWidth = .8;
    ctx.beginPath(); ctx.arc(s.x, s.y, 5 + 17 * easeOut(p), 0, TAU); ctx.stroke();
  }
  function drawNames(ctx) {
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = 'italic 13px "Cormorant Garamond","Times New Roman",serif';
    for (var i = 0; i < nStars; i++) {
      var s = stars[i];
      if (s.name < .02) continue;
      ctx.globalAlpha = s.name * .72 * s.dim;
      ctx.fillStyle = s.page ? 'rgb(255,226,186)' : 'rgb(212,220,255)';
      if (s.x > W - 110) { ctx.textAlign = 'right'; ctx.fillText(s.short, s.x - 11, s.y); ctx.textAlign = 'left'; }
      else ctx.fillText(s.short, s.x + 11, s.y);
    }
  }

  function front(g) {
    var ctx = g.ctx, shown = reduceMotion ? 1 : ease((g.t - BIRTH + .2) / 3.2);
    if (shown <= 0) return;
    ctx.lineCap = 'butt';
    drawVeil(ctx, g);
    ctx.globalCompositeOperation = 'lighter';
    drawOrbits(ctx, 1);
    drawDust(ctx, 1);
    drawStars(ctx, 1);
    drawComets(ctx);
    drawPulse(ctx);
    for (var i = 0; i < bursts.length; i++) drawBurst(ctx, bursts[i], g);
    for (i = 0; i < nStars; i++) {   // the far stars that the light reaches shine through the violin
      var s = stars[i], up = Math.max(s.lit, s.flare);
      if (s.d > 0 || up < .03) continue;
      var z = (mobile ? 13.5 : 17) * s.size * (1 + .5 * s.flare);
      ctx.globalAlpha = Math.min(1, up) * s.dim; ctx.drawImage(s.page ? warmStar : coolStar, s.x - z / 2, s.y - z / 2, z, z);
    }
    ctx.globalCompositeOperation = 'source-over';
    drawNames(ctx);
    ctx.globalAlpha = 1;
    // the site's own cursor opens up over a star as it does over a link (js/cursor.js)
    if (chosen >= 0 && !byTouch) { var glow = document.querySelector('.cursor__glow'); if (glow) glow.classList.add('is-link'); }
  }

  var api = {
    behind: behind, front: front, redraw: null,
    // the mouse is on a star: the violin under it stays silent
    holds: function (e) { return e.pointerType !== 'touch' && chosen >= 0 && !byTouch && !(press && press.moved); },
    // a tap here would choose a star
    hit: function (x, y) { return tapped(x, y) >= 0; }
  };
  window.SYIA_GALAXY = api;

  if (/[?&]debug\b/.test(window.location.search)) {
    window.__galaxy = {
      stars: function () {
        return stars.map(function (s) {
          return { id: s.id, page: s.page, x: s.x, y: s.y, near: s.d > 0, born: s.born, series: s.series, place: s.place, links: s.links.map(function (l) { return l.id; }) };
        });
      },
      state: function () { return { chosen: chosen < 0 ? null : stars[chosen].id, held: held, tilt: tilt, view: view, bursts: bursts.length, U: U, CX: CX, CY: CY, t: now }; },
      groups: function () {
        var out = { series: {}, venue: {} };
        stars.forEach(function (s) {
          if (s.page) return;
          var k = seriesOf(s.data);
          if (k) (out.series[k] = out.series[k] || []).push(s.id);
          venuesOf(s.data).forEach(function (v) { (out.venue[v] = out.venue[v] || []).push(s.id); });
        });
        return out;
      }
    };
  }
})();
