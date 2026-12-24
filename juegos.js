/* La sala de juegos. Todo vive dentro de crearJuegos; no hay más variables globales. */
window.crearJuegos = function (el, api) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Utilidades                                                          */
  /* ------------------------------------------------------------------ */
  var TAU = Math.PI * 2;
  var parado = true;
  var actual = null; // juego abierto: {id, pausar, seguir, nombres, salir}
  var quieto = false;
  try { quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function az(a, b) { return a + Math.random() * (b - a); }
  function uno(lista) { return lista[Math.floor(Math.random() * lista.length)]; }
  function lim(v, a, b) { return v < a ? a : v > b ? b : v; }
  function guardar(k, v) { try { localStorage.setItem('pn-' + k, JSON.stringify(v)); } catch (e) {} }
  function leer(k, def) {
    try { var v = JSON.parse(localStorage.getItem('pn-' + k)); return v === null || v === undefined ? def : v; }
    catch (e) { return def; }
  }
  function nota(f, d, r, v) { try { api.nota(f, d || 0.4, r || 0, v === undefined ? 0.08 : v); } catch (e) {} }
  function arpegio(fs, paso, v) { fs.forEach(function (f, i) { nota(f, 0.6, i * (paso || 0.1), v); }); }
  function nombres() {
    var n = [];
    try { n = (api.nombres() || []).filter(function (x) { return x && String(x).trim(); }).map(String); } catch (e) {}
    if (!n.length) n = ['Jugadora 1', 'Jugadora 2'];
    if (n.length === 1) n.push('Jugadora 2');
    return n;
  }
  function crear(tag, clase, padre, texto) {
    var e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto !== undefined) e.textContent = texto;
    if (padre) padre.appendChild(e);
    return e;
  }
  function boton(texto, clase, padre, fn) {
    var b = crear('button', 'jg-b ' + (clase || ''), padre, texto);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function mezcla(hex, con, q) {
    function p(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
    var a = p(hex), b = p(con);
    return '#' + a.map(function (v, i) { return ('0' + Math.round(v + (b[i] - v) * q).toString(16)).slice(-2); }).join('');
  }
  function claro(c, q) { return mezcla(c, '#ffffff', q || 0.35); }
  function oscuro(c, q) { return mezcla(c, '#0a1420', q || 0.35); }

  /* ------------------------------------------------------------------ */
  /* Dibujos: una sola lista de trazos sirve para SVG y para canvas      */
  /* trazo = [camino, relleno, borde, grosor, opacidad, guiones, clase]  */
  /* ------------------------------------------------------------------ */
  function ov(x, y, a, b) { return 'M' + (x - a) + ' ' + y + 'a' + a + ' ' + b + ' 0 1 0 ' + 2 * a + ' 0a' + a + ' ' + b + ' 0 1 0 ' + (-2 * a) + ' 0z'; }
  function ci(x, y, r) { return ov(x, y, r, r); }
  function rr(x, y, w, h, r) {
    return 'M' + (x + r) + ' ' + y + 'h' + (w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + (h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + (-r) + ' ' + r +
      'h' + (2 * r - w) + 'a' + r + ' ' + r + ' 0 0 1 ' + (-r) + ' ' + (-r) + 'v' + (2 * r - h) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + (-r) + 'z';
  }
  function V(y0, y1) { return { l: [0, y0, 0, y1], c: [].slice.call(arguments, 2) }; }
  function HZ(x0, x1) { return { l: [x0, 0, x1, 0], c: [].slice.call(arguments, 2) }; }
  function R(x, y, r) { return { r: [x, y, r], c: [].slice.call(arguments, 3) }; }

  function pinta(c, arte) {
    arte.forEach(function (t) {
      var p = t[7] || (t[7] = new Path2D(t[0]));
      c.save();
      if (t[4] !== undefined && t[4] !== null) c.globalAlpha *= t[4];
      if (t[1]) {
        if (typeof t[1] === 'string') c.fillStyle = t[1];
        else {
          var g = t[1].l ? c.createLinearGradient(t[1].l[0], t[1].l[1], t[1].l[2], t[1].l[3])
            : c.createRadialGradient(t[1].r[0], t[1].r[1], 0, t[1].r[0], t[1].r[1], t[1].r[2]);
          t[1].c.forEach(function (col, i) { g.addColorStop(i / (t[1].c.length - 1), col); });
          c.fillStyle = g;
        }
        c.fill(p);
      }
      if (t[2]) {
        c.strokeStyle = t[2]; c.lineWidth = t[3] || 2; c.lineJoin = 'round'; c.lineCap = t[5] ? 'butt' : 'round';
        if (t[5]) c.setLineDash(t[5]);
        c.stroke(p);
      }
      c.restore();
    });
  }
  var idg = 0;
  function trazos(arte) {
    var defs = '', s = '';
    arte.forEach(function (t) {
      var f = 'none';
      if (typeof t[1] === 'string') f = t[1];
      else if (t[1]) {
        var id = 'jg-g' + (++idg), par = t[1].c.map(function (c, i) { return '<stop offset="' + i / (t[1].c.length - 1) + '" stop-color="' + c + '"/>'; }).join('');
        defs += t[1].l ? '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + t[1].l[0] + '" y1="' + t[1].l[1] + '" x2="' + t[1].l[2] + '" y2="' + t[1].l[3] + '">' + par + '</linearGradient>'
          : '<radialGradient id="' + id + '" gradientUnits="userSpaceOnUse" cx="' + t[1].r[0] + '" cy="' + t[1].r[1] + '" r="' + t[1].r[2] + '">' + par + '</radialGradient>';
        f = 'url(#' + id + ')';
      }
      s += '<path d="' + t[0] + '" fill="' + f + '"' + (t[2] ? ' stroke="' + t[2] + '" stroke-width="' + (t[3] || 2) + '" stroke-linejoin="round" stroke-linecap="' + (t[5] ? 'butt' : 'round') + '"' : '') +
        (t[5] ? ' stroke-dasharray="' + t[5].join(' ') + '"' : '') + (t[4] !== undefined && t[4] !== null ? ' opacity="' + t[4] + '"' : '') + (t[6] ? ' class="' + t[6] + '"' : '') + '/>';
    });
    return (defs ? '<defs>' + defs + '</defs>' : '') + s;
  }
  function gr(arte, x, y, s, rot, clase) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ') scale(' + (s || 1) + ')"><g' + (clase ? ' class="' + clase + '"' : '') + '>' + trazos(arte) + '</g></g>';
  }
  function svg(caja, dentro, clase, extra) {
    return '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="' + (clase || '') + '" viewBox="' + caja + '" ' + (extra || '') + '>' + dentro + '</svg>';
  }

  var OJOS = '#4a2608';
  var A = {
    regalo: function (c, cinta) {
      return [
        [rr(-36, -14, 72, 56, 7), V(-14, 42, c, oscuro(c, 0.4))],
        [ci(-23, 4, 4) + ci(-23, 27, 4) + ci(23, 4, 4) + ci(23, 27, 4) + ci(-14, 16, 3) + ci(14, 16, 3), '#fff', null, 0, 0.35],
        [rr(16, -14, 20, 56, 7), '#000', null, 0, 0.14],
        [rr(-8, -14, 16, 56, 1), V(-14, 42, cinta, oscuro(cinta, 0.3))],
        [rr(-36, -12, 72, 9, 2), '#000', null, 0, 0.22],
        [rr(-42, -28, 84, 21, 6), V(-28, -7, claro(c, 0.3), c)],
        [rr(-9, -28, 18, 21, 1), V(-28, -7, claro(cinta, 0.4), cinta)],
        ['M0-28C-8-60-46-58-36-36C-29-25-10-26 0-28zM0-28C8-60 46-58 36-36C29-25 10-26 0-28z', V(-56, -24, claro(cinta, 0.35), cinta), oscuro(cinta, 0.3), 1.5],
        ['M-6-31C-12-46-30-48-27-38C-22-31-12-31-6-31zM6-31C12-46 30-48 27-38C22-31 12-31 6-31z', oscuro(cinta, 0.35), null, 0, 0.6],
        [rr(-8, -37, 16, 13, 6), V(-37, -24, claro(cinta, 0.5), cinta)],
        ['M-34-22H-18', null, '#fff', 4, 0.55]
      ];
    },
    estrella: function (c, cara) {
      c = c || '#ffc93c';
      var d = '';
      for (var i = 0; i < 10; i++) { var r = i % 2 ? 23 : 44, a = -Math.PI / 2 + i * Math.PI / 5; d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r + 3).toFixed(1); }
      d += 'z';
      var t = [[d, oscuro(c, 0.3), oscuro(c, 0.3), 14], [d, V(-42, 42, claro(c, 0.6), c, mezcla(c, '#d3661b', 0.35)), claro(c, 0.15), 7],
        ['M-3-30L-10-13L-27-10', null, '#fff', 5, 0.75]];
      if (cara !== false) t.push([ov(-9, 2, 3.4, 5) + ov(9, 2, 3.4, 5), OJOS], [ci(-8, 0, 1.3) + ci(10, 0, 1.3), '#fff'],
        ['M-7 12q7 8 14 0', null, OJOS, 3], [ov(-17, 11, 4.5, 3) + ov(17, 11, 4.5, 3), '#ff7a5c', null, 0, 0.7]);
      return t;
    },
    carbon: function () {
      var d = 'M-36 16L-31-14L-9-33L18-29L37-8L34 20L11 35L-19 33z';
      return [[d, '#93a5b1', '#93a5b1', 11], [d, V(-34, 36, '#566673', '#1b252d'), '#2b3740', 5],
        ['M-31-14L-9-33L-4-13L-20 0z', '#7c8e9b', null, 0, 0.7], ['M18-29L37-8L16-9z', '#6d7f8b', null, 0, 0.6],
        ['M34 20L11 35L14 18z', '#0d141a', null, 0, 0.5],
        [ci(-10, 5, 7) + ci(11, 5, 7), '#fff'], [ci(-8, 7, 3.4) + ci(9, 7, 3.4), '#111'],
        ['M-20-6L-5-1M21-6L6-1', null, '#111a20', 4], ['M-8 23q8-8 16 0', null, '#fff', 3]];
    },
    campana: function (c) {
      c = c || '#ffc93c';
      return [[ci(0, -47, 7), null, oscuro(c, 0.25), 5], [ci(0, 40, 9), V(31, 49, c, oscuro(c, 0.5))],
        ['M0-44C-26-44-28-16-30 6C-31 18-39 22-42 30H42C39 22 31 18 30 6C28-16 26-44 0-44z', HZ(-40, 40, c, claro(c, 0.45), c, oscuro(c, 0.35))],
        ['M-30 10C-12 16 12 16 30 10L31 16C12 22-12 22-31 16z', oscuro(c, 0.3), null, 0, 0.45],
        [rr(-45, 26, 90, 11, 5.5), HZ(-45, 45, claro(c, 0.2), claro(c, 0.6), c, oscuro(c, 0.3))],
        ['M-15-28C-20-16-20-6-21 4', null, '#fff', 6, 0.7]];
    },
    bola: function (c) {
      return [[ci(0, -39, 6), null, '#d9a634', 3.5], [rr(-9, -36, 18, 12, 3), HZ(-9, 9, '#ffe9a3', '#c98f1f')],
        [ci(0, 6, 32), R(-11, -8, 48, claro(c, 0.6), c, oscuro(c, 0.45))],
        ['M-31 2q31 16 62 0v9q-31 16-62 0z', '#fff', null, 0, 0.32], [ci(-18, 12, 2.6) + ci(0, 16, 2.6) + ci(18, 12, 2.6), '#fff', null, 0, 0.8],
        [ov(-12, -9, 6, 9), '#fff', null, 0, 0.75]];
    },
    baston: function (c) {
      var d = 'M-13 42V-14C-13-42 23-42 23-14V-6';
      return [[d, null, oscuro(c, 0.4), 21], [d, null, '#fff', 16], [d, null, c, 16, null, [9, 9]], ['M-17 40V-14C-17-26-10-34 0-36', null, '#fff', 3.5, 0.6]];
    },
    lazo: function (c) {
      return [['M-6 2L-26 42L-13 37L-6 44L6 6zM6 2L26 42L13 37L6 44L-6 6z', V(0, 44, c, oscuro(c, 0.4))],
        ['M0-2C-10-34-48-36-43-6C-40 18-12 12 0-2zM0-2C10-34 48-36 43-6C40 18 12 12 0-2z', V(-30, 14, claro(c, 0.35), c, oscuro(c, 0.25)), oscuro(c, 0.35), 2],
        ['M-8-4C-16-20-33-20-32-7C-30 4-16 4-8-4zM8-4C16-20 33-20 32-7C30 4 16 4 8-4z', oscuro(c, 0.45), null, 0, 0.55],
        [rr(-10, -13, 20, 21, 8), V(-13, 8, claro(c, 0.5), c)], ['M-36-14C-34-22-28-24-22-23', null, '#fff', 4, 0.6]];
    },
    galleta: function (c) {
      var b = 'M0 0V12M-24 2H24M-5 14L-14 37M5 14L14 37', k = '#cc7f3a';
      return [[b, null, '#7d4316', 24], [ci(0, -23, 20), '#7d4316'], [b, null, k, 19], [ci(0, -23, 17.5), V(-41, -5, '#e09a54', k)],
        [ov(-6, -26, 2.4, 3.4) + ov(6, -26, 2.4, 3.4), '#fff'], ['M-7-17q7 7 14 0', null, '#fff', 3], ['M-31-5v13M31-5v13M-24 33l12 6M24 33l-12 6', null, '#fff', 3],
        [ci(0, 1, 3.6) + ci(0, 12, 3.6), c, '#fff', 1.2]];
    },
    corazon: function (c) {
      var d = 'M0 36C-48 6-42-32-19-32C-8-32-2-24 0-18C2-24 8-32 19-32C42-32 48 6 0 36z';
      return [[ci(0, -30, 5), null, '#d9a634', 3], [d, V(-32, 36, claro(c, 0.3), c, oscuro(c, 0.4)), oscuro(c, 0.3), 2.5],
        ['M0 24C-30 4-28-20-18-21', null, '#fff', 3, 0.5, [5, 5]], [ov(-20, -18, 6, 8), '#fff', null, 0, 0.7]];
    },
    copo: function (c) {
      c = c || '#e8f7ff';
      var d = '';
      for (var i = 0; i < 6; i++) {
        var a = i * Math.PI / 3, p = function (r, da) { return (Math.cos(a + da) * r).toFixed(1) + ' ' + (Math.sin(a + da) * r).toFixed(1); };
        d += 'M0 0L' + p(42, 0) + 'M' + p(34, 0.32) + 'L' + p(25, 0) + 'L' + p(34, -0.32) + 'M' + p(21, 0.42) + 'L' + p(13, 0) + 'L' + p(21, -0.42);
      }
      return [[d, null, c, 11, 0.2], [d, null, oscuro(c, 0.25), 6.5], [d, null, claro(c, 0.45), 4], [ci(0, 0, 5), '#fff']];
    },
    luna: function (cara) {
      var t = [[ci(0, 0, 44), R(-14, -16, 66, '#fffbe4', '#ffe9a6', '#e2b765')], [ci(-22, 20, 7) + ci(26, -18, 8) + ci(24, 24, 5) + ci(-24, -20, 5), '#d9ab59', null, 0, 0.35]];
      if (cara) t.push(['M-19-3q6-7 12 0M7-3q6-7 12 0', null, '#7a5221', 3.5], ['M-9 11q9 10 18 0', null, '#7a5221', 3.5], [ov(-22, 8, 6, 4) + ov(22, 8, 6, 4), '#ff9270', null, 0, 0.6]);
      return t;
    },
    nube: function (despierta) {
      var d = 'M-46 24C-74 24-72-8-48-9C-47-34-14-40-4-22C8-40 38-31 37-9C64-12 68 24 42 24z';
      var t = [[d, V(-36, 26, '#ffffff', '#d5e6ee', '#8fb0c0'), '#eef7fb', 2], ['M-38-6C-36-22-20-26-12-18M6-20C14-28 26-24 28-14', null, '#fff', 5, 0.9]];
      if (despierta) t.push([ci(-14, 0, 4) + ci(12, 0, 4), '#33505f'], [ov(-1, 11, 5, 6), '#33505f'], ['M-22-9L-10-7M20-9L8-7', null, '#33505f', 3]);
      else t.push(['M-21 0q6 6 12 0M7 0q6 6 12 0', null, '#33505f', 3.2], ['M-5 9q4 5 8 0', null, '#33505f', 3]);
      t.push([ov(-26, 9, 6, 4) + ov(24, 9, 6, 4), '#ff9c8c', null, 0, 0.6]);
      return t;
    },
    sacoAtras: function () {
      return [[ov(0, -42, 47, 13), V(-55, -30, '#2a0a0d', '#5b1015')], ['M-47-42C-24-58 24-58 47-42', null, '#b9cad0', 13]];
    },
    saco: function () {
      return [['M-46-42C-66-6-68 34-46 50C-24 61 24 61 46 50C68 34 66-6 46-42C20-30-20-30-46-42z', V(-42, 58, '#ee3c43', '#c81f2a', '#7f0f1a')],
        ['M46-42C66-6 68 34 46 50C36 55 24 57 12 58C40 40 44 0 34-36z', '#000', null, 0, 0.16],
        ['M-26-32C-34-10-36 6-34 24M28-32C32-14 33-4 32 8', null, '#8d121d', 3.5, 0.6],
        ['M-52-8C-58 8-57 26-50 38', null, '#fff', 6, 0.35],
        ['M-48-42C-22-29 22-29 48-42', null, '#c3d3d8', 17], ['M-48-44C-22-31 22-31 48-44', null, '#fff', 13],
        ['M0-14L7 4L26 5L11 17L16 36L0 25L-16 36L-11 17L-26 5L-7 4z', V(-14, 36, '#fff0ad', '#ffc93c'), '#e09a20', 3]];
    },
    trineo: function () {
      return [
        ['M-104 0C-112-36-94-54-82-48C-66-46-58-22-62 2z', V(-50, 0, '#d89a55', '#8a5424')], ['M-92-43C-86-38-78-38-72-42', null, '#ffd257', 5],
        [rr(-78, -62, 18, 17, 3), V(-62, -45, '#4bb184', '#1f6b4a')], ['M-69-62v17M-78-54h18', null, '#ffd257', 3.5],
        ['M-116 46H0C20 46 26 32 14 25', null, '#8a5a12', 9], ['M-116 45H0C19 45 25 32 14 26', null, '#ffd257', 5.5], ['M-88 28V44M-28 28V44', null, '#ffd257', 5],
        [ci(-42, -8, 21), V(-28, 10, '#ea3b42', '#9d1420')],
        [ci(-38, -34, 13), '#f7c9a5'], ['M-52-36C-54-10-24-10-25-34C-32-28-44-28-52-36z', V(-36, -12, '#fff', '#d6e3e8')],
        ['M-53-40C-56-70-34-74-24-62C-16-56-14-50-14-44C-22-54-26-50-25-40z', V(-70, -40, '#f2454b', '#b81924')], [ci(-14, -43, 5.5), '#fff'],
        [rr(-56, -45, 34, 8, 4), '#fff'], [ci(-33, -33, 2), '#33231a'], [ci(-26, -30, 3.2), '#ee9f82'],
        ['M-116-24C-106 10-102 32-78 32H-20C6 32 14 12 14-10C4-6-2-6-10-10C-20-14-26-6-34 0H-74C-84-4-88-24-98-34C-108-42-122-34-116-24z', V(-34, 34, '#f0474c', '#c31f2a', '#7c101a')],
        ['M-100-33C-90-24-84-3-74 0H-34C-26-6-20-14-10-10', null, '#ffd257', 5], ['M-92 18C-80 24-20 24-2 12', null, '#ffd257', 3, 0.8],
        [ci(-66, 13, 3) + ci(-46, 14, 3) + ci(-26, 13, 3), '#fff', null, 0, 0.9],
        ['M-38-14L-16-16', null, '#c9222c', 11], [ci(-12, -17, 6), '#fff'],
        ['M66 14L52 32L42 32M96 16L112 30L124 26', null, '#6b3d1c', 7], ['M74 18L68 38L56 43M90 18L100 38L112 41', null, '#8f5a2e', 7],
        [ov(56, -2, 8, 5), '#fff'], [ov(82, 5, 29, 16), V(-10, 20, '#c1834a', '#8a5329')], [ov(80, 14, 18, 6), '#e6c096', null, 0, 0.6],
        ['M94 2C104-6 106-18 108-28L126-22C120-8 114 8 104 14z', V(-28, 14, '#c1834a', '#a4683a')],
        ['M113-38C108-50 100-54 98-64M105-50L92-52M119-38C118-52 126-56 128-66M121-51L133-52', null, '#f0d5a2', 4.5],
        [ov(106, -36, 8, 4), '#a4683a'], [ov(124, -29, 17, 12), V(-40, -18, '#cf9156', '#a4683a')],
        [ci(127, -32, 2.6), '#241207'], [ci(141, -29, 11), '#ff4038', null, 0, 0.28], [ci(140, -29, 6.5), R(138, -32, 9, '#ffb3a5', '#ff3b30', '#b3121a')],
        ['M97-7L116 3', null, '#ffd257', 5.5], [ci(110, 6, 4.5), '#ffd257', '#a86f10', 1.5],
        ['M-10-18C20-34 66-18 100-6', null, '#ffe39a', 2.5]
      ];
    },
    cabeza: function () { // reno de frente
      return [['M-18-34C-28-46-42-48-44-68M-34-49L-52-50M-28-45L-28-64M18-34C28-46 42-48 44-68M34-49L52-50M28-45L28-64', null, '#8d6433', 9], ['M-18-34C-28-46-42-48-44-68M-34-49L-52-50M-28-45L-28-64M18-34C28-46 42-48 44-68M34-49L52-50M28-45L28-64', null, '#f0d5a2', 6],
        ['M-26-20C-46-34-58-26-56-18C-50-8-36-8-26-12zM26-20C46-34 58-26 56-18C50-8 36-8 26-12z', '#a4683a'], ['M-34-18C-44-24-50-22-49-18C-46-13-38-13-32-15zM34-18C44-24 50-22 49-18C46-13 38-13 32-15z', '#eec2a0'],
        ['M-31-14C-31-42 31-42 31-14C33 8 26 20 24 32C20 52-20 52-24 32C-26 20-33 8-31-14z', V(-40, 48, '#d2955a', '#a4683a')],
        [ov(0, 28, 25, 19), V(10, 46, '#f6dcbb', '#dbb185')],
        [ov(-13, -5, 5.5, 7.5) + ov(13, -5, 5.5, 7.5), '#241207'], [ci(-11, -8, 2.2) + ci(15, -8, 2.2), '#fff'],
        ['M-21-17q7-6 14-2M21-17q-7-6-14-2', null, '#7c4a22', 3], [ov(-20, 10, 6, 4) + ov(20, 10, 6, 4), '#ff8a70', null, 0, 0.55],
        ['M-10 33q10 10 20 0', null, '#6b3d1c', 3.5], [ci(0, 17, 22), R(0, 17, 22, '#ff5a40', '#ff5a40'), null, 0, 0, null, 'jg-halo'],
        [ci(0, 17, 11), R(-4, 13, 15, '#ffc2b5', '#ff3b30', '#b3121a')], [ov(-4, 12, 3.5, 2.5), '#fff', null, 0, 0.8]];
    }
  };
  // Dibujos sueltos ya hechos, para canvas
  var sprites = {};
  function sprite(clave, arte, medio, escala) {
    var k = clave + '|' + Math.round(escala * 100);
    if (sprites[k]) return sprites[k];
    var c = document.createElement('canvas'), n = Math.ceil(medio * 2 * escala);
    c.width = c.height = n;
    var x = c.getContext('2d');
    x.translate(n / 2, n / 2); x.scale(escala, escala);
    pinta(x, arte());
    c.medio = medio;
    return (sprites[k] = c);
  }

  /* ------------------------------------------------------------------ */
  /* Estilos                                                             */
  /* ------------------------------------------------------------------ */
  var css = crear('style');
  css.textContent = [
    '.jg-root{--jg-s:var(--snow,#f3f7f2);--jg-o:var(--gold,#ffd257);--jg-r:var(--red,#d3222b);box-sizing:border-box;width:100%;color:var(--jg-s);font-family:inherit;font-size:17px;line-height:1.25;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}',
    '.jg-root *,.jg-root *:before{box-sizing:border-box}',
    '.jg-root.jg-parado *{animation-play-state:paused!important}',
    '.jg-b{font:inherit;font-weight:700;font-size:17px;min-height:46px;min-width:46px;padding:8px 18px;border:0;border-radius:23px;cursor:pointer;color:#33210a;background:linear-gradient(#ffe48f,#ffc93c);box-shadow:0 4px 0 #b87d12,0 8px 18px rgba(0,0,0,.35);touch-action:manipulation;transition:transform .12s,box-shadow .12s}',
    '.jg-b:active{transform:translateY(3px);box-shadow:0 1px 0 #b87d12}',
    '.jg-b:focus-visible,.jg-carta:focus-visible,.jg-ico:focus-visible,.jg-camp:focus-visible{outline:3px solid #fff;outline-offset:2px}',
    '.jg-b2{color:var(--jg-s);background:#1c4252;box-shadow:0 4px 0 #0b222d,0 8px 18px rgba(0,0,0,.3)}.jg-b2:active{box-shadow:0 1px 0 #0b222d}',
    '.jg-b[aria-pressed=true]{color:#33210a;background:linear-gradient(#ffe48f,#ffc93c)}',
    '.jg-b[disabled],.jg-ico[disabled]{opacity:.4}',
    /* menú */
    '.jg-menu{padding:14px 14px 28px;max-width:820px;margin:0 auto}',
    '.jg-tit{margin:2px 0 2px;font-size:28px;font-weight:800;line-height:1.1;text-wrap:balance}',
    '.jg-sub{margin:0 0 14px;color:#c3d6da;font-size:17px}',
    '.jg-cartas{display:grid;grid-template-columns:1fr 1fr;gap:14px}',
    '.jg-carta{position:relative;font:inherit;color:#fff;text-align:left;padding:0;border:0;border-radius:24px;overflow:hidden;cursor:pointer;height:194px;background:#0d3546;box-shadow:0 5px 0 rgba(0,0,0,.4),0 12px 26px rgba(0,0,0,.35),inset 0 0 0 2px rgba(255,255,255,.14);touch-action:manipulation;transition:transform .14s}',
    '.jg-carta:active{transform:scale(.97) rotate(-.6deg)}',
    '.jg-carta svg{position:absolute;inset:0;width:100%;height:100%}',
    '.jg-carta span{position:absolute;left:0;right:0;bottom:0;padding:20px 14px 10px;font-weight:800;font-size:19px;line-height:1.08;text-shadow:0 2px 4px rgba(0,0,0,.6);background:linear-gradient(transparent,rgba(3,14,22,.82) 55%)}',
    '.jg-carta small{display:block;margin-top:3px;font-size:15px;font-weight:500;line-height:1.15;color:#e4eef0}',
    '.jg-ancha{grid-column:1/-1}',
    '@media(min-width:640px){.jg-cartas{grid-template-columns:repeat(6,1fr)}.jg-carta{grid-column:span 2;height:210px}.jg-carta.jg-ancha,.jg-carta:nth-child(2){grid-column:span 3}}',
    /* juego */
    '.jg-juego{display:flex;flex-direction:column;overflow:hidden}',
    '.jg-barra{flex:none;display:flex;align-items:center;gap:10px;height:56px;padding:4px 10px 6px}',
    '.jg-barra h2{flex:1;margin:0;font-size:19px;font-weight:800;line-height:1.05;text-align:center;text-wrap:balance}',
    '.jg-barra .jg-b{padding:6px 14px;font-size:16px}',
    '.jg-volver:before{content:"";display:inline-block;width:9px;height:9px;margin:0 6px 1px 0;border:solid currentColor;border-width:0 0 3px 3px;transform:rotate(45deg)}',
    '.jg-area{flex:1;min-height:0;position:relative;overflow:hidden;border-radius:20px 20px 0 0}',
    '.jg-area canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block}',
    '.jg-tapa{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(3,15,23,.6);animation:jg-ap .25s both}',
    '.jg-caja{width:min(100%,360px);max-height:100%;overflow:auto;padding:16px 18px 20px;border-radius:26px;text-align:center;color:#2b1a10;background:radial-gradient(circle at 30% 0,#fffdf3,#f7e8c8);box-shadow:0 0 0 4px #d3222b,0 0 0 8px #fff,0 18px 40px rgba(0,0,0,.5);animation:jg-pop .45s cubic-bezier(.2,1.5,.4,1) both}',
    '.jg-caja>svg{height:84px;max-width:100%;display:block;margin:0 auto 4px;overflow:visible}',
    '.jg-caja h3{margin:0 0 6px;font-size:24px;line-height:1.1;font-weight:800;color:#a8141f;text-wrap:balance}',
    '.jg-caja p{margin:0 0 12px;font-size:17px;white-space:pre-line}',
    '.jg-fila{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}',
    '.jg-fila .jg-b small{display:block;font-size:15px;font-weight:500}',
    '.jg-chispa{position:absolute;z-index:4;pointer-events:none;width:12px;height:12px;margin:-6px}',
    /* herramientas */
    '.jg-tools{flex:none;padding:4px 4px 6px;background:#0c2b38;display:flex;flex-direction:column;gap:1px}',
    '.jg-tira{display:flex;gap:3px;padding:3px;justify-content:safe center;overflow-x:auto;scrollbar-width:none}',
    '.jg-tira::-webkit-scrollbar{display:none}',
    '.jg-ico{flex:none;width:44px;height:44px;padding:4px;border:0;border-radius:14px;background:#17404f;color:#fff;cursor:pointer;touch-action:manipulation;transition:transform .15s}',
    '.jg-ico svg{width:100%;height:100%;display:block;overflow:visible}',
    '.jg-ico[aria-pressed=true]{background:#f3f7f2;box-shadow:0 0 0 3px var(--jg-o);transform:scale(1.04)}',
    '.jg-col{border-radius:50%;padding:0;background:none;display:grid;place-items:center}.jg-col i{width:32px;height:32px;border-radius:50%;box-shadow:inset -4px -5px 8px rgba(0,0,0,.35),inset 4px 5px 7px rgba(255,255,255,.55)}',
    '.jg-col[aria-pressed=true]{background:none;box-shadow:inset 0 0 0 3px #fff}',
    '.jg-tira .jg-b{flex:none;min-height:44px;padding:6px 14px;font-size:16px;box-shadow:none}',
    /* árbol */
    '.jg-escena{position:absolute;inset:0;width:100%;height:100%;overflow:visible;touch-action:none}',
    '.jg-cielo{background:radial-gradient(circle at 50% 45%,#1d5c70 0,#0d3444 45%,#071d2a 100%)}',
    '.jg-cuelga{transform-origin:0 -20px;animation:jg-cae .6s cubic-bezier(.2,1.6,.4,1) both}',
    '.jg-luz circle{transition:opacity .4s}.jg-luz .jg-res{opacity:0}.jg-luz .jg-bom{opacity:.5}',
    '.jg-on .jg-luz .jg-res{opacity:.5}.jg-on .jg-luz .jg-bom{opacity:1}',
    '.jg-punta{transition:opacity .6s;opacity:0}.jg-on .jg-punta{opacity:1}',
    /* campanas */
    '.jg-music{display:flex;flex-direction:column;background:radial-gradient(circle at 50% 10%,#1b5a62 0,#0c3543 55%,#071f2c 100%)}',
    '.jg-tabs{flex:none;display:flex;gap:6px;justify-content:center;padding:8px 8px 4px}.jg-tabs .jg-b{flex:1;max-width:150px;padding:6px 4px;font-size:16px;box-shadow:none}',
    '.jg-esc{flex:1;min-height:84px;display:flex;align-items:center;gap:8px;padding:2px 12px;max-width:560px;width:100%;margin:0 auto}',
    '.jg-esc>svg{flex:none;height:100%;max-height:170px;width:104px;overflow:visible}.jg-halo{transition:opacity .25s}.jg-canta .jg-halo{opacity:.75!important}.jg-canta{animation:jg-asi .3s}',
    '.jg-globo{flex:1;padding:10px 14px;border-radius:18px;background:#fff8e6;color:#2b1a10;font-size:17px;position:relative}.jg-globo b{display:block;font-size:18px;color:#a8141f;line-height:1.1}',
    '.jg-globo:before{content:"";position:absolute;left:-9px;top:50%;margin-top:-9px;border:9px solid transparent;border-left:0;border-right-color:#fff8e6}',
    '.jg-acc{flex:none;display:flex;justify-content:center;gap:10px;min-height:50px;padding:2px 8px}.jg-acc .jg-b{font-size:16px;padding:6px 14px;min-height:44px}',
    '.jg-camps{flex:none;display:grid;grid-template-columns:repeat(4,1fr);gap:2px 6px;padding:2px 10px 8px;max-width:560px;width:100%;margin:0 auto;touch-action:none}',
    '.jg-camp{position:relative;height:clamp(88px,15vh,130px);border:0;padding:0;background:none;color:#fff;font:inherit;font-weight:700;font-size:16px;cursor:pointer;touch-action:none;border-radius:20px}',
    '.jg-camp svg{width:100%;height:calc(100% - 20px);display:block;overflow:visible;transform-origin:50% 8%;pointer-events:none;filter:drop-shadow(0 5px 5px rgba(0,0,0,.35))}',
    '.jg-camp.jg-pide{background:radial-gradient(closest-side,rgba(255,240,170,.75),transparent)}.jg-camp.jg-pide svg{animation:jg-late .8s infinite}',
    '.jg-camp.jg-da{background:radial-gradient(closest-side,rgba(255,255,255,.85),transparent)}.jg-camp.jg-da svg{animation:jg-tan .55s}',
    '@keyframes jg-ap{from{opacity:0}}@keyframes jg-pop{from{opacity:0;transform:scale(.6) rotate(-3deg)}}',
    '@keyframes jg-cae{from{transform:translateY(-26px) scale(1.5);opacity:0}}',
    '@keyframes jg-tan{20%{transform:rotate(15deg)}50%{transform:rotate(-12deg)}75%{transform:rotate(6deg)}}',
    '@keyframes jg-late{50%{transform:scale(1.13)}}@keyframes jg-asi{50%{transform:translateY(-6px) rotate(3deg)}}',
    '@media(prefers-reduced-motion:no-preference){',
    '.jg-bot{animation:jg-bot 2.6s ease-in-out infinite}.jg-bot2{animation:jg-bot 3.1s -1.4s ease-in-out infinite}.jg-gira{animation:jg-gira 26s linear infinite}.jg-mece{transform-origin:0 -46px;animation:jg-mece 2.4s ease-in-out infinite}.jg-mece2{transform-origin:0 -46px;animation:jg-mece 2.1s -.9s ease-in-out infinite}',
    '.jg-tit1{animation:jg-tit 2.4s ease-in-out infinite}.jg-nieva{animation:jg-nieva 9s linear infinite}',
    '.jg-on .jg-luz{animation:jg-tit 1.5s ease-in-out infinite}.jg-on .jg-luz:nth-child(3n+1){animation-delay:-.5s}.jg-on .jg-luz:nth-child(3n+2){animation-delay:-1s}}',
    '@keyframes jg-bot{50%{transform:translateY(-9px) rotate(4deg)}}@keyframes jg-gira{to{transform:rotate(360deg)}}@keyframes jg-mece{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}',
    '@keyframes jg-tit{50%{opacity:.35}}@keyframes jg-nieva{from{transform:translateY(-40px)}to{transform:translate(24px,420px)}}'
  ].join('\n');

  /* ------------------------------------------------------------------ */
  /* Armazón                                                             */
  /* ------------------------------------------------------------------ */
  el.appendChild(css);
  var root = crear('div', 'jg-root jg-parado', el);
  root.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  root.addEventListener('dragstart', function (e) { e.preventDefault(); });

  function medir() {
    if (!actual) { root.style.height = ''; return; }
    var cs = getComputedStyle(el), alto = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (cs.overflowY === 'visible' || alto < 120) alto = window.innerHeight - 120;
    alto = Math.round(lim(alto, 400, 1000));
    if (root.style.height !== alto + 'px') root.style.height = alto + 'px';
  }
  if (window.ResizeObserver) new ResizeObserver(function () { if (!parado) medir(); }).observe(el);

  function esc(n, x0, x1, y0, y1) { // estrellitas para fondos SVG
    var s = '';
    for (var i = 0; i < n; i++) s += '<circle cx="' + az(x0, x1).toFixed(0) + '" cy="' + az(y0, y1).toFixed(0) + '" r="' + az(0.7, 1.8).toFixed(1) + '" fill="#fff" opacity="' + az(0.4, 0.95).toFixed(2) + '"/>';
    return s;
  }
  function suelo(y, c1, c2) { return trazos([['M-200 ' + (y + 12) + 'C-60 ' + (y - 20) + ' 80 ' + (y + 16) + ' 180 ' + y + 'S420 ' + (y - 14) + ' 560 ' + (y + 8) + 'V' + (y + 300) + 'H-200z', V(y - 14, y + 70, c1 || '#f7fcff', c2 || '#a9c8d5')]]); }
  function pino(x, y, s, c) { return gr([['M0-46L20-16H12L28 8H14L34 34H-34L-14 8H-28L-12-16H-20z', V(-46, 34, claro(c, 0.18), oscuro(c, 0.35)), oscuro(c, 0.35), 3], ['M0-46L20-16C8-22-8-12-20-16z', '#fff', null, 0, 0.85], [rr(-5, 34, 10, 12, 2), '#6b4526']], x, y, s); }

  var MENU = [
    { id: 'regalos', t: 'Atrapa los regalos', s: 'Mueve el saco y no dejes caer ni uno', ancha: 1, c: '0 0 340 176',
      d: function () { return '<rect x="-200" width="900" height="200" fill="#0f5366"/>' + trazos([[ci(290, 34, 90), R(290, 34, 90, '#ffe9a6', '#0f5366'), null, 0, 0.55]]) + esc(26, -150, 480, 4, 90) + gr(A.luna(), 292, 36, 0.5) + pino(20, 118, 1, '#1b6b5b') + pino(330, 122, 1.1, '#1b6b5b') + suelo(130) + gr(A.sacoAtras(), 172, 112, 0.78) + gr(A.regalo('#2f9e77', '#ffd257'), 160, 62, 0.42, -16) + gr(A.saco(), 172, 112, 0.78) + gr(A.regalo('#3f8fd0', '#ffffff'), 84, 52, 0.55, -14, 'jg-bot') + gr(A.estrella(), 238, 58, 0.5, 12, 'jg-bot2') + gr(A.regalo('#e8542f', '#ffe08a'), 34, 32, 0.36, 18, 'jg-bot2'); } },
    { id: 'arbol', t: 'Decora el árbol', s: 'Bolas, lazos y luces', c: '0 0 170 176',
      d: function () { return '<rect x="-200" width="600" height="200" fill="#7c1822"/>' + trazos([[ci(85, 70, 100), R(85, 70, 100, '#d9503f', '#7c1822')]]) + suelo(136, '#fff6ea', '#e3b9a9') + '<g transform="translate(10 -10) scale(.5)">' + arbolSVG() + '</g>' + gr(A.bola('#f0474c'), 66, 98, 0.22) + gr(A.bola('#ffc93c'), 104, 82, 0.2) + gr(A.lazo('#ffd257'), 85, 60, 0.2) + gr(A.campana('#ffc93c'), 108, 118, 0.2) + gr(A.galleta('#d3222b'), 82, 120, 0.22) + gr(A.estrella('#ffc93c', false), 85, 10, 0.26, 0, 'jg-tit1'); } },
    { id: 'copos', t: 'Copos mágicos', s: 'Dibuja tu propia nieve', c: '0 0 170 176',
      d: function () { return '<rect x="-200" width="600" height="200" fill="#1c6f96"/>' + trazos([[ci(85, 62, 100), R(85, 62, 100, '#8fdcf0', '#1c6f96')]]) + gr(A.copo('#ffffff'), 85, 66, 1.18, 0, 'jg-gira') + gr(A.copo('#ffe39a'), 24, 30, 0.4, 0, 'jg-gira') + gr(A.copo('#ffd0c9'), 150, 26, 0.34, 0, 'jg-gira') + gr(A.copo('#d5f5e4'), 146, 112, 0.42, 0, 'jg-gira') + suelo(146); } },
    { id: 'trineo', t: 'El trineo de las dos', s: 'Volad juntas y llenad la luna de luz', c: '0 0 170 176',
      d: function () { return '<rect x="-200" width="600" height="200" fill="#0c3a5a"/>' + esc(26, -40, 220, 4, 110) + gr(A.luna(true), 128, 36, 0.62) + gr(A.trineo(), 78, 84, 0.52, -10, 'jg-bot') + gr(A.nube(), 22, 128, 0.62) + gr(A.nube(), 130, 136, 0.8); } },
    { id: 'campanas', t: 'Campanas musicales', s: 'Toca villancicos', c: '0 0 170 176',
      d: function () { return '<rect x="-200" width="600" height="200" fill="#1b6b52"/>' + trazos([[ci(85, 60, 95), R(85, 60, 95, '#58b58a', '#1b6b52')], ['M-40 8Q85 38 210 6', null, '#0c4736', 12], ['M-40 6Q85 36 210 4', null, '#2f8f69', 6, null, [6, 5]]]) + gr(A.campana('#f0474c'), 34, 62, 0.68, 0, 'jg-mece') + gr(A.campana('#ffc93c'), 86, 74, 0.84, 0, 'jg-mece2') + gr(A.campana('#4aa8dd'), 138, 60, 0.68, 0, 'jg-mece'); } }
  ];

  function menu() {
    if (actual) { var a = actual; actual = null; a.pausar(); a.salir(); }
    root.className = 'jg-root' + (parado ? ' jg-parado' : '');
    root.textContent = ''; root.style.height = '';
    var m = crear('div', 'jg-menu', root);
    crear('h2', 'jg-tit', m, 'La sala de juegos');
    crear('p', 'jg-sub', m, 'Para que la espera se pase volando.');
    var g = crear('div', 'jg-cartas', m);
    MENU.forEach(function (j, i) {
      var b = crear('button', 'jg-carta' + (j.ancha ? ' jg-ancha' : ''), g);
      b.type = 'button';
      b.innerHTML = svg(j.c, j.d(), '', 'preserveAspectRatio="xMidYMid slice"');
      var s = crear('span', '', b, j.t); crear('small', '', s, j.s);
      b.addEventListener('click', function () { arpegio([523, 659, 784], 0.07); abrir(j, i); });
    });
    el.scrollTop = 0;
  }

  function abrir(j) {
    root.textContent = '';
    root.classList.add('jg-juego');
    var barra = crear('div', 'jg-barra', root);
    boton('Volver', 'jg-b2 jg-volver', barra, function () { nota(440, 0.3); menu(); });
    crear('h2', '', barra, j.t);
    actual = { pausar: function () {}, seguir: function () {}, nombres: function () {}, salir: function () {} };
    medir(); el.scrollTop = 0;
    var area = crear('div', 'jg-area', root);
    actual = JUEGOS[j.id](area, barra);
    if (!parado) actual.seguir();
  }

  function tapa(area, o) {
    quitarTapa(area);
    var t = crear('div', 'jg-tapa', area), c = crear('div', 'jg-caja', t);
    if (o.arte) c.innerHTML = o.arte;
    crear('h3', '', c, o.titulo);
    if (o.texto) crear('p', '', c, o.texto);
    var f = crear('div', 'jg-fila', c);
    o.botones.forEach(function (b) {
      var x = boton(b.t, b.sec ? 'jg-b2' : '', f, function () { nota(660, 0.3); if (!b.queda) quitarTapa(area); b.fn(); });
      if (b.s) crear('small', '', x, b.s);
    });
    return t;
  }
  function quitarTapa(area) { var t = area.querySelector('.jg-tapa'); if (t) t.remove(); }

  // Bucle de animación que solo corre cuando la pestaña está a la vista
  function bucle(paso) {
    var id = 0, antes = 0;
    function f(t) { id = requestAnimationFrame(f); var dt = Math.min(0.04, (t - antes) / 1000 || 0.016); antes = t; paso(dt, t / 1000); }
    return { on: function () { if (!id) { antes = performance.now(); id = requestAnimationFrame(f); } }, off: function () { cancelAnimationFrame(id); id = 0; } };
  }
  function lienzo(area, alMedir) {
    var c = crear('canvas', '', area), o = { c: c, x: c.getContext('2d'), W: 0, H: 0, d: 1 };
    var ff = getComputedStyle(root).fontFamily;
    o.letra = function (n, peso) { o.x.font = (peso || 800) + ' ' + n + 'px ' + ff; };
    o.medir = function () {
      var w = area.clientWidth, h = area.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !h || (w === o.W && h === o.H && d === o.d)) return;
      o.W = w; o.H = h; o.d = d; c.width = Math.round(w * d); c.height = Math.round(h * d);
      alMedir(o);
    };
    o.ro = window.ResizeObserver ? new ResizeObserver(function () { o.medir(); }) : null;
    if (o.ro) o.ro.observe(area);
    o.pon = function (s, x, y, esc, rot, sx, sy) {
      var g = o.x, n = s.medio * 2 * esc;
      g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sx) g.scale(sx, sy); g.drawImage(s, -n / 2, -n / 2, n, n); g.restore();
    };
    o.punto = function (e) { var r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    o.fuera = function () { if (o.ro) o.ro.disconnect(); };
    o.fondo = function (dibuja) { var f = document.createElement('canvas'); f.width = c.width; f.height = c.height; var g = f.getContext('2d'); g.scale(o.d, o.d); dibuja(g, o.W, o.H); return f; };
    return o;
  }
  function deg(g, y0, y1) { var q = g.createLinearGradient(0, y0, 0, y1), c = [].slice.call(arguments, 3); c.forEach(function (k, i) { q.addColorStop(i / (c.length - 1), k); }); return q; }
  function redondo(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function capturar(c, e) { try { c.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); }

  // Partículas y letreros que flotan
  function fiesta(L) {
    var ps = [], ls = [];
    return {
      suelta: function (x, y, n, cols, fuerza, g) {
        if (quieto) n = Math.ceil(n / 3);
        for (var i = 0; i < n && ps.length < 260; i++) { var a = az(0, TAU), f = az(0.25, 1) * (fuerza || 180); ps.push({ x: x, y: y, vx: Math.cos(a) * f, vy: Math.sin(a) * f - 40, g: g === undefined ? 320 : g, r: az(2.5, 6.5), c: uno(cols), v: 1, d: az(0.9, 1.9), s: Math.random() < 0.5, a: a, w: az(-6, 6) }); }
      },
      di: function (t, x, y, c, n) { ls.push({ t: t, x: x, y: y, c: c || '#ffd257', n: n || 24, v: 1 }); },
      pinta: function (dt) {
        var g = L.x;
        for (var i = ps.length - 1; i >= 0; i--) {
          var p = ps[i]; p.v -= dt * p.d; if (p.v <= 0) { ps.splice(i, 1); continue; }
          p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt;
          g.globalAlpha = Math.min(1, p.v * 1.6); g.fillStyle = p.c;
          if (p.s) { g.save(); g.translate(p.x, p.y); g.rotate(p.a); var r = p.r * 1.5; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(0, 0, r, 0); g.quadraticCurveTo(0, 0, 0, r); g.quadraticCurveTo(0, 0, -r, 0); g.quadraticCurveTo(0, 0, 0, -r); g.fill(); g.restore(); }
          else { g.beginPath(); g.arc(p.x, p.y, p.r * (0.4 + p.v * 0.6), 0, TAU); g.fill(); }
        }
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        for (i = ls.length - 1; i >= 0; i--) {
          var l = ls[i]; l.v -= dt * 0.9; if (l.v <= 0) { ls.splice(i, 1); continue; }
          l.y -= 46 * dt * l.v; g.globalAlpha = Math.min(1, l.v * 2.5);
          var q = Math.min(1, (1 - l.v) * 9); L.letra(l.n * (0.5 + 0.5 * q + Math.sin(q * Math.PI) * 0.25));
          var an = g.measureText(l.t).width / 2 + 8, lx = lim(l.x, an, Math.max(an, L.W - an));
          g.lineWidth = 6; g.strokeStyle = '#06202c'; g.strokeText(l.t, lx, l.y); g.fillStyle = l.c; g.fillText(l.t, lx, l.y);
        }
        g.globalAlpha = 1;
      }
    };
  }
  // Chispas para los juegos hechos con HTML
  function chispas(area, x, y, n, cols, fuerza) {
    if (quieto || !area.animate) return;
    for (var i = 0; i < n; i++) (function () {
      var c = crear('span', 'jg-chispa', area), a = az(0, TAU), f = az(0.4, 1) * (fuerza || 90);
      c.style.left = x + 'px'; c.style.top = y + 'px';
      c.innerHTML = svg('-10 -10 20 20', '<path d="M0-10Q0 0 10 0Q0 0 0 10Q0 0-10 0Q0 0 0-10z" fill="' + uno(cols) + '"/>');
      c.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * f + 'px,' + (Math.sin(a) * f - 20) + 'px) scale(1.5) rotate(120deg)', opacity: 1, offset: 0.6 }, { transform: 'translate(' + Math.cos(a) * f * 1.2 + 'px,' + (Math.sin(a) * f * 1.2 + 24) + 'px) scale(.2) rotate(240deg)', opacity: 0 }],
        { duration: az(600, 1100), easing: 'cubic-bezier(.1,.7,.5,1)' }).onfinish = function () { c.remove(); };
    })();
  }
  var FIESTA = ['#ffd257', '#ffffff', '#f0474c', '#5fd0a0', '#7fd1f5'];

  function cielo(g, W, H, cols) {
    g.fillStyle = deg.apply(null, [g, 0, H].concat(cols)); g.fillRect(0, 0, W, H);
    for (var i = 0; i < W * H / 2600; i++) { g.globalAlpha = az(0.25, 0.95); g.fillStyle = Math.random() < 0.2 ? '#ffe9a6' : '#fff'; g.beginPath(); g.arc(az(0, W), Math.pow(Math.random(), 1.5) * H * 0.8, az(0.5, 1.6), 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }
  function resplandor(g, x, y, r, c, a) { var q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c + '00'); g.save(); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); }
  function casa(g, x, y, s, c) {
    g.save(); g.translate(x, y); g.scale(s, s);
    pinta(g, [[rr(14, -66, 11, 24, 2), '#5a3a33'], [rr(12, -70, 15, 7, 3), '#fff'], [rr(-28, -36, 56, 40, 3), V(-36, 4, c, oscuro(c, 0.45))],
      ['M-38-32L0-66L38-32z', '#6d2b2b', '#6d2b2b', 5], ['M-40-32L0-69L40-32C32-24 26-36 18-29C10-23 4-35-4-29C-12-23-18-35-26-29C-32-24-38-26-40-32z', V(-69, -26, '#fff', '#cfe2ea')],
      [rr(-19, -20, 14, 14, 2) + rr(6, -20, 14, 14, 2), '#ffdf7d'], ['M-12-20v14M-19-13h14M13-20v14M6-13h14', null, '#8a5a2a', 2], [rr(-6, -3, 12, 8, 1), '#7a2d22']]);
    g.restore();
    resplandor(g, x - 12 * s, y - 13 * s, 26 * s, '#ffd257', 0.4); resplandor(g, x + 13 * s, y - 13 * s, 26 * s, '#ffd257', 0.4);
  }
  function abeto(g, x, y, s, c) {
    g.save(); g.translate(x, y); g.scale(s, s);
    pinta(g, [[rr(-5, -8, 10, 10, 2), '#5a3a22'], ['M0-88L20-58H12L28-34H14L34-6H-34L-14-34H-28L-12-58H-20z', V(-88, -6, claro(c, 0.15), oscuro(c, 0.3)), oscuro(c, 0.3), 3], ['M0-90L21-58C8-64-8-54-21-58zM-28-34C-12-42 12-28 28-34L22-42H-22z', '#eef7fa', null, 0, 0.9]]);
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 1. Atrapa los regalos                                               */
  /* ------------------------------------------------------------------ */
  var COL_REG = [['#d9343c', '#ffe08a'], ['#2f9e77', '#ffd257'], ['#3f8fd0', '#ffffff'], ['#f08a2c', '#fff1c4'], ['#e86a8a', '#ffffff']];

  function juegoRegalos(area) {
    var fondo, k = 1, L = lienzo(area, function (l) {
      k = lim(Math.min(l.W / 390, l.H / 420), 0.8, 1.5);
      fondo = l.fondo(function (g, W, H) {
        cielo(g, W, H, ['#06202f', '#0f4a5f', '#3f8792']);
        resplandor(g, W * 0.82, H * 0.3, 120, '#ffe9a6', 0.5);
        g.save(); g.translate(W * 0.82, H * 0.3); g.scale(0.7, 0.7); pinta(g, A.luna(true)); g.restore();
        g.fillStyle = deg(g, H * 0.6, H, '#6fa9b5', '#35707f'); g.beginPath(); g.moveTo(0, H);
        for (var x = 0; x <= W + 10; x += 10) g.lineTo(x, H * 0.74 - Math.sin(x * 0.012 + 1) * 26 - Math.sin(x * 0.031) * 9);
        g.lineTo(W, H); g.fill();
        var n = Math.ceil(W / 62);
        for (var i = 0; i <= n; i++) { var px = i * 62 + 8; if (i % 3 === 1) casa(g, px, H * 0.84, 0.8, uno(['#b5553c', '#3f7f86', '#c98b3d'])); else abeto(g, px, H * 0.84 + (i % 2) * 6, 0.72 + (i % 2) * 0.16, '#1d6a5a'); }
        g.fillStyle = deg(g, H * 0.8, H, '#ffffff', '#a8c9d6'); g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.84); g.bezierCurveTo(W * 0.3, H * 0.79, W * 0.6, H * 0.88, W, H * 0.82); g.lineTo(W, H); g.fill();
      });
      saco.x = saco.meta = l.W / 2;
    });
    var saco = { x: 0, meta: 0, v: 0, rebote: 0, ang: 0 }, F = fiesta(L), cosas = [], nieve = [], turno = 0, jugando = false;
    var t = 0, puntos = 0, sigue = 0, racha = 0, iman = 0, siguienteIman = 14, copia = 0, agita = 0, ultimoSeg = 99;
    var rec = leer('regalos-record', [0, 0]), ronda = [null, null], lluvia = false;
    for (var i = 0; i < 40; i++) nieve.push({ x: Math.random(), y: Math.random(), r: az(1, 3), v: az(0.04, 0.1) });

    function spr(tipo, i) {
      var e = k * L.d * 0.62;
      if (tipo === 'regalo') return sprite('reg' + i, function () { return A.regalo(COL_REG[i][0], COL_REG[i][1]); }, 60, e);
      if (tipo === 'estrella') return sprite('est', function () { return A.estrella(); }, 60, e);
      if (tipo === 'carbon') return sprite('carb', A.carbon, 60, e);
      return sprite('campi', function () { return A.campana('#ffc93c'); }, 60, e);
    }
    function trineoX() { return L.W / 2 + Math.sin(copia * 0.8) * L.W * 0.34; }
    function nueva(tipo, x, y) {
      cosas.push({ tipo: tipo, i: Math.floor(az(0, COL_REG.length)), x: x, y: y, vy: az(105, 150) * L.H / 420 * (1 + (40 - t) / 75), f: az(0, TAU), a: az(-0.3, 0.3), va: az(-1.4, 1.4), e: 0, suelo: 0 });
    }
    function empezar(q) {
      turno = q; t = 40; puntos = 0; cosas = []; racha = 0; iman = 0; siguienteIman = 14; sigue = 0.5; jugando = true; lluvia = false; ultimoSeg = 99;
      F.di('¡Ya!', L.W / 2, L.H * 0.45, '#fff', 54); arpegio([523, 659, 784, 1047], 0.09);
    }
    function portada() {
      jugando = false;
      var n = nombres(), bs = [0, 1].map(function (q) { return { t: n[q], s: rec[q] ? 'Récord: ' + rec[q] : 'Sin récord aún', fn: function () { empezar(q); } }; });
      tapa(area, { arte: svg('-150 -62 300 124', gr(A.regalo('#2f9e77', '#ffd257'), -104, 0, 0.72, -8, 'jg-bot') + gr(A.estrella(), -34, 0, 0.72, 0, 'jg-bot2') + gr(A.campana(), 36, 0, 0.7, 0, 'jg-bot') + gr(A.carbon(), 106, 4, 0.72)),
        titulo: '¿Quién atrapa ahora?', texto: 'Regalo, 10. Estrella, 30.\nLa campana lo atrae todo.\n¡Esquiva el carbón gruñón!', botones: bs });
    }
    function fin() {
      jugando = false; cosas = [];
      var nuevo = puntos > (rec[turno] || 0), n = nombres(), otra = 1 - turno;
      if (nuevo) { rec[turno] = puntos; guardar('regalos-record', rec); }
      ronda[turno] = puntos;
      arpegio([523, 659, 784, 1047, 1319], 0.12);
      for (var i = 0; i < 5; i++) F.suelta(az(40, L.W - 40), az(40, L.H * 0.6), 18, FIESTA, 240);
      var tx = puntos + ' puntos. ' + (nuevo ? '¡Es tu mejor marca!' : puntos > 400 ? '¡Qué manos tan rápidas!' : '¡Buen trabajo, ayudante!');
      if (ronda[0] !== null && ronda[1] !== null) tx += '\nEntre las dos: ' + (ronda[0] + ronda[1]) + '.';
      tapa(area, { arte: svg('-70 -66 140 132', gr(A.sacoAtras(), 0, 0) + gr(A.regalo('#2f9e77', '#ffd257'), -16, -44, 0.5, -14) + gr(A.estrella(), 18, -48, 0.5, 12) + gr(A.saco(), 0, 0)),
        titulo: '¡Bravo, ' + n[turno] + '!', texto: tx, botones: [{ t: 'Turno de ' + n[otra], fn: function () { empezar(otra); } }, { t: 'Otra vez', sec: 1, fn: function () { empezar(turno); } }] });
    }
    function atrapa(c, boca) {
      saco.rebote = 1;
      if (c.tipo === 'carbon') {
        racha = 0; puntos = Math.max(0, puntos - 10); agita = 0.35; F.di('¡Puaj! -10', c.x, boca - 24, '#d5e2e8', 24); F.suelta(c.x, boca, 16, ['#3b4852', '#8798a5', '#1b252d'], 150);
        nota(196, 0.25); nota(165, 0.35, 0.12); return;
      }
      racha++;
      var p = c.tipo === 'estrella' ? 30 : c.tipo === 'iman' ? 20 : 10;
      if (racha % 8 === 0) { p += 25; F.di('¡Racha de ' + racha + '!', L.W / 2, L.H * 0.42, '#7fe0b3', 32); arpegio([784, 988, 1175], 0.06); }
      puntos += p; F.di('+' + p, c.x, boca - 26, c.tipo === 'regalo' ? '#fff' : '#ffd257', c.tipo === 'regalo' ? 24 : 32);
      F.suelta(c.x, boca, c.tipo === 'regalo' ? 10 : 24, c.tipo === 'regalo' ? [COL_REG[c.i][0], COL_REG[c.i][1], '#fff'] : ['#ffd257', '#fff3b0', '#fff'], c.tipo === 'regalo' ? 150 : 230);
      var esc = [523, 587, 659, 784, 880, 1047, 1175, 1319];
      nota(esc[Math.min(7, racha % 9)], 0.35); if (c.tipo === 'estrella') nota(1568, 0.6, 0.08, 0.06);
      if (c.tipo === 'iman') { iman = 5; F.di('¡Magia!', L.W / 2, L.H * 0.36, '#ffd257', 40); arpegio([1047, 1319, 1568, 2093], 0.07, 0.06); }
    }
    var B = bucle(function (dt, reloj) {
      if (!L.W) return;
      var g = L.x, W = L.W, H = L.H, S = 0.78 * k, sy = H - 52 * S - 8, boca = sy - 44 * S, i, c;
      copia += dt; agita = Math.max(0, agita - dt); iman = Math.max(0, iman - dt);
      g.setTransform(L.d, 0, 0, L.d, 0, 0);
      g.drawImage(fondo, 0, 0, W, H);
      if (agita) g.translate(Math.sin(copia * 70) * 5 * agita * 2, 0);
      g.fillStyle = '#fff'; g.globalAlpha = 0.75;
      nieve.forEach(function (n) { n.y += n.v * dt; if (n.y > 1) n.y = 0; g.beginPath(); g.arc((n.x * W + Math.sin(copia + n.r * 9) * 9 + W) % W, n.y * H, n.r, 0, TAU); g.fill(); });
      g.globalAlpha = 1;
      // trineo que reparte
      var tx = trineoX(), dir = Math.cos(copia * 0.8) >= 0 ? 1 : -1, ts = sprite('tri', A.trineo, 150, 0.42 * k * L.d), ty = 84 * k + Math.sin(copia * 2.4) * 5;
      L.pon(ts, tx, ty, 0.42 * k, -0.06 * dir, dir, 1);
      if (!quieto && Math.random() < 0.35) F.suelta(tx - dir * 50 * k, ty + 14, 1, ['#ffd257', '#fff3b0'], 30, 60);
      if (jugando) {
        t -= dt; sigue -= dt; siguienteIman -= dt;
        if (sigue <= 0) {
          var final = t < 8;
          if (final && !lluvia) { lluvia = true; F.di('¡Lluvia de estrellas!', W / 2, H * 0.4, '#ffd257', 30); arpegio([880, 1047, 1319, 1760], 0.08); }
          var r = Math.random(), tipo = final ? (r < 0.6 ? 'estrella' : 'regalo') : r < 0.18 ? 'carbon' : r < 0.34 ? 'estrella' : 'regalo';
          if (siguienteIman <= 0 && !final) { tipo = 'iman'; siguienteIman = 15; }
          if (t > 1.6) nueva(tipo, final ? az(30, W - 30) : lim(tx + az(-14, 14), 28, W - 28), ty + 16);
          sigue = final ? 0.28 : 0.4 + 0.32 * (t / 40);
        }
        if (t < 3.05 && Math.ceil(t) < ultimoSeg && t > 0) { ultimoSeg = Math.ceil(t); F.di(String(ultimoSeg), W / 2, H * 0.5, '#fff', 60); nota(784, 0.2); }
        if (t <= 0) fin();
      }
      // saco
      var mx = saco.x; saco.x += (lim(saco.meta, 48 * S, W - 48 * S) - saco.x) * Math.min(1, dt * 18);
      saco.v = (saco.x - mx) / Math.max(dt, 0.001); saco.ang += (lim(saco.v / 2600, -0.3, 0.3) - saco.ang) * Math.min(1, dt * 10); saco.rebote = Math.max(0, saco.rebote - dt * 3);
      var q = Math.sin(saco.rebote * Math.PI * 2) * saco.rebote * 0.16, es = S;
      g.fillStyle = 'rgba(20,60,80,.35)'; g.beginPath(); g.ellipse(saco.x, H - 7, 50 * S, 8 * S, 0, 0, TAU); g.fill();
      if (iman) resplandor(g, saco.x, boca + 10, (90 + Math.sin(copia * 9) * 10) * k, '#ffd257', 0.75);
      L.pon(sprite('sacA', A.sacoAtras, 70, S * L.d), saco.x, sy, es, saco.ang, 1 + q, 1 - q);
      for (i = cosas.length - 1; i >= 0; i--) {
        c = cosas[i]; c.e = Math.min(1, c.e + dt * 5);
        if (c.suelo) {
          c.suelo -= dt; c.vy += 900 * dt; c.y += c.vy * dt; if (c.y > H - 18) { c.y = H - 18; c.vy *= -0.45; }
          if (c.suelo <= 0) { cosas.splice(i, 1); F.suelta(c.x, c.y, 6, ['#fff', '#dcecf2'], 80); continue; }
          g.globalAlpha = Math.min(1, c.suelo * 3);
        } else {
          c.f += dt * 2.2; c.x += Math.sin(c.f) * 26 * dt; c.a += c.va * dt; c.y += c.vy * dt;
          if (iman && c.tipo !== 'carbon' && c.y > H * 0.25) c.x += (saco.x - c.x) * Math.min(1, dt * 5);
          c.x = lim(c.x, 20, W - 20);
          if (c.y > boca - 6 && c.y < boca + 34 * S && Math.abs(c.x - saco.x) < 52 * S) { atrapa(c, boca); cosas.splice(i, 1); continue; }
          if (c.y > H - 20) { c.suelo = 0.9; c.vy = -c.vy * 0.9; F.suelta(c.x, H - 12, 6, ['#fff', '#cfe2ea'], 90); if (c.tipo === 'regalo') racha = 0; }
        }
        if (c.tipo === 'estrella' || c.tipo === 'iman') resplandor(g, c.x, c.y, 44 * k, '#ffd257', 0.55);
        L.pon(spr(c.tipo, c.i), c.x, c.y, 0.62 * k * c.e, c.a); g.globalAlpha = 1;
      }
      L.pon(sprite('sacD', A.saco, 70, S * L.d), saco.x, sy, es, saco.ang, 1 + q, 1 - q);
      F.pinta(dt);
      if (jugando) {
        // marcador
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(4,24,34,.72)'; redondo(g, 8, 8, 104, 36, 18); g.fill(); redondo(g, W - 82, 8, 74, 36, 18); g.fill();
        L.pon(sprite('estm', function () { return A.estrella(undefined, false); }, 60, 0.25 * L.d), 27, 26, 0.25); L.letra(21); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(puntos, 46, 27);
        g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(W - 62, 26, 10, 0, TAU); g.stroke();
        g.strokeStyle = t < 8 ? '#ff6a58' : '#ffd257'; g.beginPath(); g.arc(W - 62, 26, 10, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, t) / 40); g.stroke(); g.fillText(Math.max(0, Math.ceil(t)), W - 44, 27);
        L.letra(17); g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#06202c'; g.strokeText(nombres()[turno], W / 2 + 13, 27, W - 220); g.fillText(nombres()[turno], W / 2 + 13, 27, W - 220);
      }
    });
    function mueve(e) { saco.meta = L.punto(e).x; }
    L.c.addEventListener('pointerdown', function (e) { capturar(L.c, e); mueve(e); });
    L.c.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'mouse') mueve(e); });
    L.medir(); portada();
    return { pausar: B.off, seguir: function () { L.medir(); B.on(); }, salir: L.fuera, nombres: function () { if (!jugando) portada(); } };
  }

  /* ------------------------------------------------------------------ */
  /* 2. Decora el árbol                                                  */
  /* ------------------------------------------------------------------ */
  var PISOS = [[168, 292, 118], [118, 234, 96], [72, 176, 74], [32, 118, 50]];
  function anchoArbol(y) { var m = 0; PISOS.forEach(function (p) { if (y >= p[0] && y <= p[1]) m = Math.max(m, (y - p[0]) / (p[1] - p[0]) * p[2]); }); return m; }
  function arbolSVG() {
    var t = [[rr(136, 280, 28, 36, 4), HZ(136, 164, '#8a5a30', '#4e2f17')], ['M128 316h44l-6 14h-32z', '#b3222b']];
    PISOS.forEach(function (p, i) {
      var n = 7 - i, w = p[2] * 2 / n, x0 = 150 + p[2], d = 'M150 ' + p[0] + 'Q' + (150 + p[2] * 0.42) + ' ' + (p[0] + (p[1] - p[0]) * 0.62) + ' ' + x0 + ' ' + p[1], s = '';
      for (var j = 0; j < n; j++) s += 'q' + (-w / 2) + ' ' + (15 + (j % 2) * 3) + ' ' + (-w) + ' 0';
      d += s + 'Q' + (150 - p[2] * 0.42) + ' ' + (p[0] + (p[1] - p[0]) * 0.62) + ' 150 ' + p[0] + 'z';
      t.push([d, HZ(150 - p[2], 150 + p[2], '#1c7a55', '#2fa06f', '#1a7050', '#0c4636'), '#0b4434', 2]);
      t.push(['M' + x0 + ' ' + p[1] + s, null, '#fff', 6, 0.92]);
      t.push(['M' + x0 + ' ' + (p[1] + 3) + s, null, '#a9cfdb', 2.5, 0.8]);
      var a = ''; // agujas
      for (j = 0; j < 20 - i * 3; j++) { var y = az(p[0] + 26, p[1] - 6), h = (y - p[0]) / (p[1] - p[0]) * p[2] * 0.8, x = 150 + az(-h, h); a += 'M' + x.toFixed(0) + ' ' + y.toFixed(0) + 'l' + (x < 150 ? -5 : 5) + ' 9'; }
      t.push([a, null, '#6fd0a0', 2.2, 0.5]);
    });
    return trazos(t);
  }
  var COLORES = ['#e2333c', '#ffc02e', '#2f9e6f', '#3b93d9', '#f2f6f8', '#f07fa0'];
  var ADORNOS = [['bola', 'Bola'], ['estrella', 'Estrella'], ['baston', 'Bastón'], ['lazo', 'Lazo'], ['campana', 'Campana'], ['galleta', 'Galleta'], ['copo', 'Copo'], ['corazon', 'Corazón']];
  function adorno(tipo, c) { return tipo === 'estrella' ? A.estrella(COLORES[c]) : A[tipo](COLORES[c]); }

  function juegoArbol(area, barra) {
    var bLuz = boton('Luces', '', barra, luces);
    bLuz.setAttribute('aria-label', 'Encender las luces');
    area.classList.add('jg-cielo');
    var gui = '', bulbos = ['#ff5a4e', '#ffd257', '#59d99a', '#6cc6ff', '#ffffff'], nb = 0;
    [[104, 6], [160, 8], [218, 10], [276, 12]].forEach(function (f, j) {
      var y = f[0], n = f[1], w = anchoArbol(y) * 0.93, d = 'M' + (150 - w) + ' ' + (y - 6) + 'Q150 ' + (y + 22) + ' ' + (150 + w) + ' ' + (y - 10);
      gui += '<path d="' + d + '" fill="none" stroke="#0a3327" stroke-width="2.5"/>';
      for (var i = 0; i < n; i++) {
        var q = (i + 0.5) / n, x = 150 - w + 2 * w * q, yy = (1 - q) * (1 - q) * (y - 6) + 2 * q * (1 - q) * (y + 22) + q * q * (y - 10) + 4, c = bulbos[nb++ % 5];
        gui += '<g class="jg-luz"><circle class="jg-res" cx="' + x + '" cy="' + yy + '" r="13" fill="url(#jg-br' + (nb % 5) + ')"/><circle class="jg-bom" cx="' + x + '" cy="' + yy + '" r="4.6" fill="' + c + '"/><circle cx="' + (x - 1.4) + '" cy="' + (yy - 1.6) + '" r="1.4" fill="#fff" opacity=".8"/></g>';
      }
    });
    var defs = '<defs>' + [4, 0, 1, 2, 3].map(function (ci2, i) { return '<radialGradient id="jg-br' + i + '"><stop offset="0" stop-color="' + bulbos[ci2] + '"/><stop offset="1" stop-color="' + bulbos[ci2] + '" stop-opacity="0"/></radialGradient>'; }).join('') + '<radialGradient id="jg-brp"><stop offset="0" stop-color="#fff3b0"/><stop offset=".4" stop-color="#ffd257" stop-opacity=".6"/><stop offset="1" stop-color="#ffd257" stop-opacity="0"/></radialGradient></defs>';
    var nev = '';
    for (var i = 0; i < 16; i++) nev += '<circle class="jg-nieva" style="animation-delay:' + az(-9, 0).toFixed(1) + 's" cx="' + az(-60, 360).toFixed(0) + '" cy="0" r="' + az(1.5, 3).toFixed(1) + '" fill="#fff" opacity=".75"/>';
    area.innerHTML = svg('0 -10 300 346', defs + esc(46, -200, 500, -40, 200) + pino(-22, 262, 1.5, '#17594f') + pino(322, 266, 1.3, '#17594f') + pino(24, 272, 0.9, '#1b6b5b') + suelo(306) +
      '<ellipse cx="150" cy="324" rx="92" ry="11" fill="#3f7488" opacity=".5"/>' + arbolSVG() + '<g>' + gui + '</g><circle class="jg-punta" cx="150" cy="30" r="58" fill="url(#jg-brp)"/>' + gr(A.estrella(), 150, 27, 0.5) + '<g class="jg-puestos"></g>' + nev, 'jg-escena');
    var S = area.querySelector('svg'), capa = area.querySelector('.jg-puestos'), NS = 'http://www.w3.org/2000/svg';
    var g0 = leer('arbol', {}), puestos = (Array.isArray(g0.p) ? g0.p : []).filter(function (p) { return p && ADORNOS[p.t] && COLORES[p.c] && isFinite(p.x) && isFinite(p.y); }), hist = [], tipo = 0, color = 0, on = !!g0.on;
    function salva() { guardar('arbol', { p: puestos, on: on }); }
    function nodo(p, anim) {
      var g = document.createElementNS(NS, 'g'); g.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') rotate(' + p.r + ') scale(.42)');
      g.innerHTML = '<ellipse cx="4" cy="8" rx="32" ry="34" fill="#04231b" opacity=".28"/><g' + (anim ? ' class="jg-cuelga"' : '') + '>' + trazos(adorno(ADORNOS[p.t][0], p.c)) + '</g>'; capa.appendChild(g); return g;
    }
    function repinta() { capa.textContent = ''; puestos.forEach(function (p) { nodo(p); }); botones(); }
    function foto() { hist.push(JSON.stringify(puestos)); if (hist.length > 60) hist.shift(); }

    var tools = crear('div', 'jg-tools', root), f1 = crear('div', 'jg-tira', tools), f2 = crear('div', 'jg-tira', tools), bA = [], bC = [];
    ADORNOS.forEach(function (a, i) {
      var b = crear('button', 'jg-ico', f1); b.type = 'button'; b.setAttribute('aria-label', a[1]); bA.push(b);
      b.addEventListener('click', function () { tipo = i; nota(523 + i * 60, 0.25); botones(); });
    });
    COLORES.forEach(function (c, i) {
      var b = crear('button', 'jg-ico jg-col', f2); b.type = 'button'; b.setAttribute('aria-label', ['Rojo', 'Dorado', 'Verde', 'Azul', 'Blanco', 'Rosa'][i]); crear('i', '', b).style.background = c; bC.push(b);
      b.addEventListener('click', function () { color = i; nota(440 + i * 50, 0.25); botones(); });
    });
    var bD = crear('button', 'jg-ico', f2), bV = crear('button', 'jg-ico', f2);
    bD.type = bV.type = 'button'; bD.setAttribute('aria-label', 'Deshacer'); bV.setAttribute('aria-label', 'Vaciar el árbol');
    bD.innerHTML = ICO.deshacer; bV.innerHTML = ICO.vaciar;
    bD.addEventListener('click', function () { if (!hist.length) return; puestos = JSON.parse(hist.pop()); nota(392, 0.25); repinta(); salva(); });
    bV.addEventListener('click', function () {
      if (!puestos.length) return; foto(); var r = area.getBoundingClientRect();
      [].slice.call(capa.children, 0, 14).forEach(function (n) { var q = n.getBoundingClientRect(); chispas(area, q.left + q.width / 2 - r.left, q.top + q.height / 2 - r.top, 3, FIESTA, 60); });
      puestos = []; arpegio([784, 659, 523], 0.08); repinta(); salva();
    });
    var pintado = -1;
    function botones() {
      if (pintado !== color) { pintado = color; bA.forEach(function (b, i) { b.innerHTML = svg('-56 -58 112 112', trazos(adorno(ADORNOS[i][0], color))); }); }
      bA.forEach(function (b, i) { b.setAttribute('aria-pressed', i === tipo); }); bC.forEach(function (b, i) { b.setAttribute('aria-pressed', i === color); });
      bD.disabled = !hist.length; bV.disabled = !puestos.length;
      S.classList.toggle('jg-on', on); bLuz.textContent = on ? 'Apagar' : 'Luces'; bLuz.setAttribute('aria-label', on ? 'Apagar las luces' : 'Encender las luces');
    }
    function luces() {
      on = !on; botones(); salva();
      if (on) { arpegio([659, 659, 659, 659, 659, 659, 659, 784, 523, 587, 659], 0.2, 0.06); for (var i = 0; i < 5; i++) chispas(area, area.clientWidth * az(0.25, 0.75), area.clientHeight * az(0.1, 0.8), 7, FIESTA, 80); }
      else nota(330, 0.4);
    }
    function pt(e) { var m = S.getScreenCTM().inverse(); return { x: m.a * e.clientX + m.e, y: m.d * e.clientY + m.f }; }
    function ajusta(p) { // siempre dentro de las ramas
      p.y = Math.round(lim(p.y, 48, 296)); var w = Math.max(6, anchoArbol(Math.min(p.y, 291)) - 5); p.x = Math.round(lim(p.x, 150 - w, 150 + w)); return p;
    }
    var mano = {};
    S.addEventListener('pointerdown', function (e) {
      capturar(S, e); var p = pt(e), cerca = -1, dm = 13;
      puestos.forEach(function (q, i) { var d = Math.hypot(q.x - p.x, q.y - p.y); if (d < dm) { dm = d; cerca = i; } });
      foto(); var o, n;
      if (cerca >= 0) { o = puestos[cerca]; n = capa.children[cerca]; mano[e.pointerId] = { o: o, n: n }; nota(587, 0.2, 0, 0.05); }
      else {
        if (puestos.length >= 130) { hist.pop(); nota(262, 0.3); return; }
        o = ajusta(p); o = { t: tipo, c: color, x: o.x, y: o.y, r: Math.round(az(-9, 9)) }; puestos.push(o); n = nodo(o, true); mano[e.pointerId] = { o: o, n: n };
        nota([523, 587, 659, 784, 880, 1047, 1175, 1319][lim(Math.floor((300 - o.y) / 32), 0, 7)], 0.5);
        var r = area.getBoundingClientRect(), b = S.getScreenCTM(); chispas(area, b.a * o.x + b.e - r.left, b.d * o.y + b.f - r.top, 8, [COLORES[color], '#ffd257', '#fff'], 46);
      }
      botones(); salva();
    });
    S.addEventListener('pointermove', function (e) { var m = mano[e.pointerId]; if (!m) return; var p = ajusta(pt(e)); m.o.x = p.x; m.o.y = p.y; m.n.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') rotate(' + m.o.r + ') scale(.42)'); });
    function suelta(e) { if (mano[e.pointerId]) { delete mano[e.pointerId]; salva(); } }
    S.addEventListener('pointerup', suelta); S.addEventListener('pointercancel', suelta);
    repinta();
    return { pausar: function () { mano = {}; }, seguir: function () {}, salir: function () {}, nombres: function () {} };
  }
  var ICO = {
    deshacer: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5L4 9l4 4M4 9h9.500a5 5 0 0 1 0 10H9"/></svg>',
    vaciar: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4l-7.500 8.500M12.500 9.500l3 3c-1 5-4 7-10.500 7.500 2-1.500 2-3 1.500-5 1.500-3 3-4.500 6-5.500zM9 14l3 3"/></svg>'
  };

  /* ------------------------------------------------------------------ */
  /* 3. Copos mágicos                                                    */
  /* ------------------------------------------------------------------ */
  var COL_COPO = ['#ffffff', '#8fe3ff', '#ffd257', '#ff9fb0', '#8df0c0'];
  var PENTA = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  function juegoCopos(area, barra) {
    var bVer = boton('Mi nieve', '', barra, function () { ver = !ver; nota(784, 0.4); botones(); });
    var tools = crear('div', 'jg-tools', root), f1 = crear('div', 'jg-tira', tools), f2 = crear('div', 'jg-tira', tools);
    var trz = [], color = 0, ver = false, firma = 0, vivos = {}, fondo, R0 = 100, cx = 0, cy = 0, reloj = 0, demo = 0;
    var lz = document.createElement('canvas'); lz.width = lz.height = 600; var lx = lz.getContext('2d');
    var base = [
      { f: -1, s: [{ c: 0, p: [0, 0, 0.9, 0] }, { c: 0, p: [0.5, 0, 0.72, 0.2] }, { c: 1, p: [0.3, 0, 0.42, 0.18, 0.3, 0.172] }] },
      { f: -1, s: [{ c: 1, p: [0.15, 0, 0.55, 0.12, 0.85, 0] }, { c: 0, p: [0, 0, 0.9, 0] }, { c: 2, p: [0.62, 0.2, 0.7, 0.25] }] },
      { f: -1, s: [{ c: 0, p: [0, 0, 0.5, 0, 0.75, 0.22, 0.9, 0] }, { c: 3, p: [0.3, 0, 0.35, 0.2] }] }];
    var g0 = leer('copos', []), copos = (Array.isArray(g0) ? g0 : []).filter(function (c) { return c && Array.isArray(c.s); });
    var cielo1 = [];
    function rayos(g, s, desde) { // un trazo repetido con simetría de copo
      var p = s.p, n = p.length;
      for (var k = 0; k < 12; k++) {
        var a = Math.floor(k / 2) * Math.PI / 3 - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), m = k % 2 ? -1 : 1;
        g.beginPath();
        for (var i = desde; i < n; i += 2) { var x = p[i], y = p[i + 1] * m, X = (x * ca - y * sa) * 280 + 300, Y = (x * sa + y * ca) * 280 + 300; if (i === desde) g.moveTo(X, Y); else g.lineTo(X, Y); }
        if (n - desde <= 2) g.lineTo(X + 0.1, Y);
        g.stroke();
      }
    }
    function dibujaTrazo(g, s, desde) {
      g.lineCap = g.lineJoin = 'round';
      g.strokeStyle = COL_COPO[s.c] || '#fff'; g.globalAlpha = 0.16; g.lineWidth = 26; rayos(g, s, desde);
      g.globalAlpha = 1; g.lineWidth = 12; rayos(g, s, desde); g.strokeStyle = '#fff'; g.globalAlpha = 0.85; g.lineWidth = 4; rayos(g, s, desde); g.globalAlpha = 1;
    }
    function repinta() { lx.clearRect(0, 0, 600, 600); trz.forEach(function (s) { dibujaTrazo(lx, s, 0); }); }
    function alCielo(c, x, y, r) {
      var g = document.createElement('canvas'), t = document.createElement('canvas'); t.width = t.height = 600; g.width = g.height = 220; var q = t.getContext('2d');
      c.s.forEach(function (s) { if (s && Array.isArray(s.p)) dibujaTrazo(q, s, 0); }); g.getContext('2d').drawImage(t, 0, 0, 220, 220);
      var o = { img: g, f: c.f, x: x, y: y, r: r, meta: az(24, 42), v: az(16, 34), vy: 0, a: az(0, 6), va: az(-0.5, 0.5), w: az(0, 6), giro: 0, nom: 0 }; cielo1.push(o); return o;
    }
    var L = lienzo(area, function (l) {
      fondo = l.fondo(function (g, W, H) {
        cielo(g, W, H, ['#0a2e49', '#1a6486', '#7cc4d4']);
        for (var i = 0; i < W / 44; i++) abeto(g, i * 46 + (i % 2) * 9, H - 14 + (i % 3) * 4, 0.6 + (i % 3) * 0.2, '#2a7f83');
        g.fillStyle = deg(g, H - 34, H, '#fff', '#bcdbe5'); g.beginPath(); g.moveTo(0, H); g.lineTo(0, H - 22); g.bezierCurveTo(W * 0.35, H - 44, W * 0.6, H - 4, W, H - 28); g.lineTo(W, H); g.fill();
      });
      R0 = Math.min(l.W / 2 - 14, l.H / 2 - 12, 300); cx = l.W / 2; cy = l.H / 2;
      if (!cielo1.length) { base.concat(base, copos).forEach(function (c) { var r = az(24, 42); alCielo(c, az(20, l.W - 20), az(0, l.H), r).meta = r; }); }
    });
    var F = fiesta(L), bC = COL_COPO.map(function (c, i) {
      var b = crear('button', 'jg-ico jg-col', f1); b.type = 'button'; b.setAttribute('aria-label', ['Blanco', 'Azul hielo', 'Dorado', 'Rosa', 'Verde menta'][i]); crear('i', '', b).style.background = c;
      b.addEventListener('click', function () { color = i; nota(PENTA[i], 0.3); ver = false; botones(); }); return b;
    });
    var bD = crear('button', 'jg-ico', f1), bV = crear('button', 'jg-ico', f1); bD.type = bV.type = 'button'; bD.innerHTML = ICO.deshacer; bV.innerHTML = ICO.vaciar; bD.setAttribute('aria-label', 'Deshacer'); bV.setAttribute('aria-label', 'Borrar el dibujo');
    bD.addEventListener('click', function () { trz.pop(); nota(392, 0.2); repinta(); botones(); });
    bV.addEventListener('click', function () { trz = []; nota(330, 0.3); repinta(); botones(); });
    var bF = boton('', 'jg-b2', f2, function () { firma = 1 - firma; nota(659, 0.2); botones(); });
    var bS = boton('¡A volar!', '', f2, function () {
      if (!trz.length) return;
      var c = { f: firma, s: trz }; copos.push(c); if (copos.length > 16) copos.shift(); guardar('copos', copos);
      if (cielo1.length > 20) cielo1.splice(3, 1);
      var o = alCielo(c, cx, cy, R0); o.vy = -190; o.a = 0; o.va = 1.6; o.nom = 3; o.sale = 1;
      trz = []; repinta(); ver = true; botones(); F.suelta(cx, cy, 60, ['#fff', '#bff0ff', '#ffd257'], 320, 60); arpegio([523, 659, 784, 1047, 1319, 1568], 0.08);
    });
    function botones() {
      bC.forEach(function (b, i) { b.setAttribute('aria-pressed', i === color); }); bD.disabled = bV.disabled = bS.disabled = !trz.length;
      bF.textContent = 'Firma: ' + nombres()[firma]; bVer.textContent = ver ? 'Dibujar' : 'Mi nieve';
    }
    function norm(e) { var p = L.punto(e); return { x: (p.x - cx) / (R0 * 0.94), y: (p.y - cy) / (R0 * 0.94) }; }
    function girado(p) { return [Math.round(-p.y * 1000) / 1000, Math.round(p.x * 1000) / 1000]; } // el primer brazo mira hacia arriba
    L.c.addEventListener('pointerdown', function (e) {
      capturar(L.c, e);
      if (ver) {
        var p = L.punto(e), m = null; cielo1.forEach(function (c) { if (Math.hypot(c.x - p.x, c.y - p.y) < c.r + 12) m = c; });
        if (m) { m.giro = 9; m.nom = 2.4; F.suelta(m.x, m.y, 22, ['#fff', '#bff0ff', '#ffd257'], 170, 40); arpegio([uno(PENTA), uno(PENTA)], 0.09); } else { F.suelta(p.x, p.y, 8, ['#fff'], 90, 60); nota(uno(PENTA), 0.3, 0, 0.04); }
        return;
      }
      var q = norm(e); if (Math.hypot(q.x, q.y) > 1) return; demo = -1;
      var s = { c: color, p: girado(q) }; vivos[e.pointerId] = s; trz.push(s); if (trz.length > 60) { trz.shift(); repinta(); } dibujaTrazo(lx, s, 0); botones(); nota(PENTA[Math.floor(Math.hypot(q.x, q.y) * 8)], 0.4, 0, 0.05);
    });
    L.c.addEventListener('pointermove', function (e) {
      var s = vivos[e.pointerId]; if (!s) return; var q = norm(e), r = Math.hypot(q.x, q.y); if (r > 1) { q.x /= r; q.y /= r; r = 1; }
      var g = girado(q), n = s.p.length; if (Math.hypot(g[0] - s.p[n - 2], g[1] - s.p[n - 1]) < 0.025 || n > 500) return;
      s.p.push(g[0], g[1]); dibujaTrazo(lx, s, n - 2);
      s.l = (s.l || 0) + 1; if (s.l % 6 === 0) nota(PENTA[lim(Math.floor(r * 8.9), 0, 8)], 0.35, 0, 0.04);
      if (s.l % 2 === 0) { var p = L.punto(e); F.suelta(p.x, p.y, 1, [COL_COPO[s.c]], 40, 60); }
    });
    function fin(e) { var s = vivos[e.pointerId]; if (s) { delete s.l; delete vivos[e.pointerId]; repinta(); } }
    L.c.addEventListener('pointerup', fin); L.c.addEventListener('pointercancel', fin);
    var B = bucle(function (dt) {
      if (!L.W) return; reloj += dt; var g = L.x, W = L.W, H = L.H; g.setTransform(L.d, 0, 0, L.d, 0, 0); g.drawImage(fondo, 0, 0, W, H);
      cielo1.forEach(function (c) {
        c.vy += (c.v - c.vy) * Math.min(1, dt * 1.1); c.y += c.vy * dt; c.x += Math.sin(reloj * 0.7 + c.w) * 10 * dt; c.r += (c.meta - c.r) * Math.min(1, dt * 1.6);
        c.giro *= Math.pow(0.25, dt); c.a += (c.va + c.giro) * dt; if (c.y > H + 50) { c.y = -50; c.x = az(24, W - 24); }
        g.save(); g.translate(c.x, c.y); g.rotate(c.a); if (!ver && !c.sale) g.globalAlpha = 0.55; g.drawImage(c.img, -c.r, -c.r, c.r * 2, c.r * 2); g.restore();
        if (c.nom > 0) { c.nom -= dt; g.globalAlpha = Math.min(1, c.nom * 2); L.letra(18); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#0a2e49'; var tx = c.f < 0 ? 'Copo del Polo Norte' : 'Copo de ' + (nombres()[c.f] || ''), an = g.measureText(tx).width / 2 + 6, X = lim(c.x, an, W - an); g.strokeText(tx, X, c.y + c.r + 14); g.fillStyle = '#fff'; g.fillText(tx, X, c.y + c.r + 14); g.globalAlpha = 1; } else c.sale = 0;
      });
      if (!ver) {
        g.save(); g.shadowColor = 'rgba(160,235,255,.7)'; g.shadowBlur = 22; g.fillStyle = '#0a3650'; g.beginPath(); g.arc(cx, cy, R0, 0, TAU); g.fill(); g.restore();
        var q = g.createRadialGradient(cx - R0 * 0.3, cy - R0 * 0.4, 0, cx, cy, R0); q.addColorStop(0, '#1d6586'); q.addColorStop(1, '#092c43'); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, R0, 0, TAU); g.fill();
        g.lineWidth = 5; g.strokeStyle = '#d8f4fb'; g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(200,240,250,.2)'; g.setLineDash([3, 8]); g.lineCap = 'round';
        for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3 - Math.PI / 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R0 * 0.94, cy + Math.sin(a) * R0 * 0.94); g.stroke(); } g.setLineDash([]);
        var e = R0 * 0.94 * 600 / 560; g.drawImage(lz, cx - e, cy - e, 2 * e, 2 * e);
        if (!trz.length && demo >= 0) { // una lucecita enseña cómo se hace
          var u = (reloj * 0.35) % 1, rr1 = (0.15 + 0.7 * u) * R0, on = Math.sin(u * 9) * 0.22;
          for (i = 0; i < 12; i++) { a = Math.floor(i / 2) * Math.PI / 3 - Math.PI / 2 + on * (i % 2 ? -1 : 1); var X = cx + Math.cos(a) * rr1, Y = cy + Math.sin(a) * rr1; resplandor(g, X, Y, i ? 13 : 24, '#bff0ff', Math.sin(u * Math.PI) * (i ? 0.7 : 1)); }
        }
        if (!trz.length) { L.letra(18, 700); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.strokeStyle = '#0c3850'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeText('Dibuja aquí con el dedo', cx, cy + R0 * 0.55); g.fillText('Dibuja aquí con el dedo', cx, cy + R0 * 0.55); }
      }
      F.pinta(dt);
    });
    L.medir(); botones();
    return { pausar: function () { vivos = {}; B.off(); }, seguir: function () { L.medir(); B.on(); }, salir: L.fuera, nombres: botones };
  }

  /* ------------------------------------------------------------------ */
  /* 4. El trineo de las dos (cooperativo)                               */
  /* ------------------------------------------------------------------ */
  function juegoTrineo(area) {
    var fondo, tiraA, tiraB, LARGO = 1200, k = 1;
    var L = lienzo(area, function (l) {
      k = lim(Math.min(l.W / 390, l.H / 420), 0.8, 1.6);
      fondo = l.fondo(function (g, W, H) { cielo(g, W, H, ['#061f3a', '#0f4a70', '#3d8fa3']); });
      tiraA = tira(function (g, H) {
        g.fillStyle = deg(g, H - 150, H, '#3c8596', '#1b5468'); cerro(g, H, 88, 34, 2, 16, 5);
        g.globalAlpha = 0.7; for (var i = 0; i < 12; i++) abeto(g, i * 100 + 40, H - 76 - Math.sin((i * 100 + 40) / LARGO * TAU * 2) * 34, 0.36, '#2a7280'); g.globalAlpha = 1;
      });
      tiraB = tira(function (g, H) {
        g.fillStyle = deg(g, H - 40, H, '#2a86a3', '#0d4a68'); g.fillRect(0, H - 34, LARGO, 34);
        g.strokeStyle = 'rgba(255,240,190,.55)'; g.lineWidth = 2; g.lineCap = 'round'; for (var i = 0; i < 40; i++) { var x = az(650, 1180), y = az(H - 28, H - 4), w = az(8, 26); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke(); }
        g.save(); g.translate(930, H - 30); // faro
        pinta(g, [['M-46 22C-40-4-20-12 0-12C24-12 42-2 48 22z', V(-12, 20, '#7a8a92', '#3c4b53')], ['M-13-10L-9-78H9L13-10z', HZ(-13, 13, '#ffffff', '#b9ccd4')], ['M-12-26L-11-42H11L12-26zM-10-58L-9.500-72H9.500L10-58z', HZ(-13, 13, '#e23c42', '#8e1620')], [rr(-13, -84, 26, 7, 2), '#33454e'], [rr(-7, -98, 14, 15, 2), '#ffe58c'], ['M-10-98L0-110L10-98z', '#c5252f', '#c5252f', 2]]); g.restore();
        g.save(); g.beginPath(); g.fillStyle = 'rgba(255,240,170,.22)'; g.moveTo(930, H - 121); g.lineTo(1090, H - 158); g.lineTo(1090, H - 92); g.fill(); g.moveTo(930, H - 121); g.beginPath(); g.moveTo(930, H - 121); g.lineTo(770, H - 158); g.lineTo(770, H - 92); g.fill(); g.restore(); resplandor(g, 930, H - 121, 50, '#fff0a8', 0.9);
        for (i = 0; i < 9; i++) { var hx = 60 + i * 62, hy = H - 22 - Math.sin(hx / 620 * Math.PI) * 14; if (i % 3 === 2) abeto(g, hx, hy, 0.62, '#1d6a5a'); else casa(g, hx, hy, 0.72, ['#b5553c', '#3f7f86', '#c98b3d', '#8e3f4b'][i % 4]); }
        g.fillStyle = deg(g, H - 40, H, '#fff', '#abcbd8'); g.beginPath(); g.moveTo(-10, H); g.bezierCurveTo(60, H - 34, 200, H - 44, 330, H - 36); g.bezierCurveTo(470, H - 34, 590, H - 26, 660, H); g.fill();
      });
    });
    function tira(f) { var c = document.createElement('canvas'), h = 200; c.width = LARGO * L.d; c.height = h * L.d; var g = c.getContext('2d'); g.scale(L.d, L.d); f(g, h); return c; }
    function cerro(g, H, b, a1, n1, a2, n2) { g.beginPath(); g.moveTo(0, H); for (var x = 0; x <= LARGO; x += 8) g.lineTo(x, H - b - Math.sin(x / LARGO * TAU * n1) * a1 - Math.sin(x / LARGO * TAU * n2) * a2 + 14); g.lineTo(LARGO, H); g.fill(); }
    var F = fiesta(L), man = [{ y: 0.5, m: 0.5, id: null }, { y: 0.5, m: 0.5, id: null }], cosas = [], km = 0, luz = 0, META = 30, viaje = leer('trineo-viajes', 0) || 0, jugando = false, reloj = 0;
    var ty = 0.5, ang = 0, susto = 0, sigE = 0, sigN = 0, fase = az(0, 6), union = 0, unidas = false, fin = 0, lunaV = 0;

    function portada() {
      jugando = false;
      tapa(area, { arte: svg('-150 -74 310 140', gr(A.trineo(), 0, 0, 1, -4, 'jg-bot')), titulo: 'Un trineo para dos', texto: 'Cada una coge una estrella: izquierda y derecha. Subid y bajad a la vez, y recoged luz para la luna.', botones: [{ t: '¡A volar!', fn: empezar }] });
    }
    function empezar() { luz = 0; lunaV = 0; cosas = []; META = Math.min(60, 28 + viaje * 4); jugando = true; sigE = 200; sigN = 420; susto = 0; fin = 0; F.di('¡Arriba!', L.W / 2, L.H * 0.4, '#fff', 44); arpegio([523, 659, 784, 1047], 0.1); }
    function lleno() {
      jugando = false; viaje++; guardar('trineo-viajes', viaje); fin = 2.6; cosas.forEach(function (c) { F.suelta(c.x, c.y, 5, ['#ffd257', '#fff'], 100); }); cosas = [];
      F.di('¡Luna llena de luz!', L.W / 2, L.H * 0.42, '#ffd257', 32); arpegio([523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.13);
    }
    function final() {
      tapa(area, { arte: svg('-60 -56 120 112', trazos([[ci(0, 0, 56), R(0, 0, 56, '#ffd257', '#f9ecd0')]]) + gr(A.luna(true), 0, 0, 1, 0, 'jg-bot')), titulo: '¡Lo habéis logrado juntas!', texto: 'La luna brilla gracias a las dos.\nViajes completados: ' + viaje + '.', botones: [{ t: 'Volar más lejos', fn: empezar }] });
    }
    function camino(d) { return 0.47 + Math.sin(d * 0.0052 + fase) * 0.2 + Math.sin(d * 0.0113 + fase * 2) * 0.11; }
    var B = bucle(function (dt) {
      if (!L.W) return; reloj += dt; var g = L.x, W = L.W, H = L.H, vel = (120 + Math.min(viaje, 8) * 9) * (susto > 0 ? 0.45 : 1) * (W > 600 ? 1.3 : 1), i, c;
      km += vel * dt; susto = Math.max(0, susto - dt); g.setTransform(L.d, 0, 0, L.d, 0, 0); g.drawImage(fondo, 0, 0, W, H);
      // luna que se llena
      var lx = W / 2, ly = 44, lr = 31; lunaV += (Math.min(1, luz / META) - lunaV) * Math.min(1, dt * 4);
      resplandor(g, lx, ly, 50 + lunaV * 90, '#ffe9a6', 0.25 + lunaV * 0.65);
      g.fillStyle = '#2b5a74'; g.beginPath(); g.arc(lx, ly, lr, 0, TAU); g.fill(); g.save(); g.beginPath(); var alto = ly + lr - lunaV * lr * 2; g.moveTo(lx - lr - 2, alto); g.quadraticCurveTo(lx - lr / 2, alto - 4 * Math.sin(reloj * 3), lx, alto); g.quadraticCurveTo(lx + lr / 2, alto + 4 * Math.sin(reloj * 3), lx + lr + 2, alto); g.lineTo(lx + lr + 2, ly + lr + 2); g.lineTo(lx - lr - 2, ly + lr + 2); g.clip();
      L.pon(sprite('luna', function () { return A.luna(true); }, 60, lr / 44 * L.d), lx, ly, lr / 44); g.restore(); g.strokeStyle = 'rgba(255,240,190,.7)'; g.lineWidth = 2.5; g.beginPath(); g.arc(lx, ly, lr, 0, TAU); g.stroke();
      // paisaje
      [[tiraA, 0.16], [tiraB, 0.42]].forEach(function (p) { var d = (km * p[1]) % LARGO; for (var x = -d; x < W; x += LARGO) g.drawImage(p[0], x, H - 200, LARGO, 200); });
      // manos
      var asas = 30, y0 = 96, y1 = H - 46;
      man.forEach(function (m) { m.y += (m.m - m.y) * Math.min(1, dt * 14); });
      var ay = y0 + man[0].y * (y1 - y0), by = y0 + man[1].y * (y1 - y0), jun = Math.abs(ay - by) < 34 * k;
      union = lim(union + (jun ? dt : -dt * 3), 0, 0.6); var ahora = union >= 0.6;
      if (jugando && ahora && !unidas) { F.di('¡A la vez!', W / 2, (ay + by) / 2 - 46, '#7fe0b3', 24); nota(988, 0.4, 0, 0.05); } unidas = ahora;
      ty += ((man[0].y + man[1].y) / 2 - ty) * Math.min(1, dt * 9); ang += (lim(Math.atan2(by - ay, W - 60) * 0.9, -0.6, 0.6) - ang) * Math.min(1, dt * 9);
      var X = W / 2, Y = y0 + ty * (y1 - y0) + Math.sin(reloj * 2.6) * 3, es = 0.44 * k;
      // cosas del cielo
      if (jugando) {
        sigE -= vel * dt; sigN -= vel * dt;
        if (sigE <= 0) { cosas.push({ t: 'e', x: W + 34, y: y0 + camino(km) * (y1 - y0), a: az(0, 6), g: Math.random() < 0.12 }); sigE = 66; }
        if (sigN <= 0) { var cam = camino(km); cosas.push({ t: 'n', x: W + 70, y: y0 + (cam > 0.47 ? az(0, Math.max(0, cam - 0.36)) : az(Math.min(1, cam + 0.36), 1)) * (y1 - y0), a: az(0, 6), s: az(0.6, 0.85) }); sigN = az(300, 460); }
      }
      for (i = cosas.length - 1; i >= 0; i--) {
        c = cosas[i]; c.x -= vel * dt * (c.t === 'n' ? 1.1 : 1); c.a += dt; if (c.x < -90) { cosas.splice(i, 1); continue; }
        if (c.t === 'e') {
          var e = (c.g ? 0.5 : 0.34) * k; resplandor(g, c.x, c.y, 100 * e, '#ffd257', 0.55); L.pon(sprite('est2', function () { return A.estrella(); }, 60, 0.5 * k * L.d), c.x, c.y + Math.sin(c.a * 3) * 3, e, Math.sin(c.a * 2) * 0.25);
          if (jugando && Math.abs(c.x - X) < 72 * k && Math.abs(c.y - Y - (c.x - X) * Math.tan(ang)) < 40 * k) {
            cosas.splice(i, 1); var p = (c.g ? 3 : 1) * (ahora ? 2 : 1); luz += p; F.suelta(c.x, c.y, 12, ['#ffd257', '#fff3b0', '#fff'], 170, 80); F.di('+' + p, c.x, c.y - 20, ahora ? '#7fe0b3' : '#ffd257', 22); nota(PENTA[Math.min(8, Math.floor(luz / META * 9))], 0.4); if (luz >= META) { lleno(); break; }
          }
        } else {
          L.pon(sprite(c.o ? 'nubD' : 'nub', function () { return A.nube(c.o); }, 80, k * L.d), c.x, c.y + Math.sin(c.a * 1.4) * 5, c.s * k, 0, 1 + (c.o ? Math.sin(c.a * 24) * 0.06 : 0), 1);
          if (jugando && !c.o && Math.abs(c.x - X) < (50 + 46 * c.s) * k && Math.abs(c.y - Y) < (22 + 26 * c.s) * k) { c.o = 1; susto = 0.8; F.di('¡Achís!', c.x, c.y - 30, '#fff', 30); F.suelta(c.x, c.y, 30, ['#fff', '#dcecf2', '#bcdbe5'], 220, 160); nota(330, 0.2); nota(494, 0.35, 0.12); }
        }
      }
      // riendas de luz
      var col = ahora ? '#8df0c0' : '#ffe08a';
      [[asas, ay, -1], [W - asas, by, 1]].forEach(function (r) {
        var qx = X + r[2] * 50 * k * Math.cos(ang), qy = Y + r[2] * 50 * k * Math.sin(ang); g.lineCap = 'round';
        [[12, 0.16], [6, 0.35], [2.5, 1]].forEach(function (w) { g.globalAlpha = w[1]; g.lineWidth = w[0]; g.strokeStyle = col; g.beginPath(); g.moveTo(r[0], r[1]); g.quadraticCurveTo((r[0] + qx) / 2, (r[1] + qy) / 2 + 18 + Math.sin(reloj * 5) * 3, qx, qy); g.stroke(); }); g.globalAlpha = 1;
      });
      if (!quieto && Math.random() < 0.5) F.suelta(X - 46 * k, Y + 16 * k, 1, ahora ? ['#8df0c0', '#fff'] : ['#ffd257', '#fff'], 40, 50);
      if (ahora) resplandor(g, X, Y, 90 * k, '#8df0c0', 0.35);
      L.pon(sprite('tri2', A.trineo, 150, es * L.d), X, Y, es, ang + (susto > 0 ? Math.sin(reloj * 40) * 0.12 * susto : 0));
      // asas
      var n = nombres();
      [[asas, ay, '#f0474c', 0], [W - asas, by, '#35b583', 1]].forEach(function (r) {
        g.globalAlpha = 0.35; g.fillStyle = '#04202e'; redondo(g, r[0] - 13, y0 - 26, 26, y1 - y0 + 52, 13); g.fill(); g.globalAlpha = 1; var cog = man[r[3]].id !== null; resplandor(g, r[0], r[1], cog ? 52 : 38, '#ffd257', cog ? 0.9 : 0.6);
        g.fillStyle = r[2]; g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.beginPath(); g.arc(r[0], r[1], cog ? 28 : 25, 0, TAU); g.fill(); g.stroke(); L.pon(sprite('estm2', function () { return A.estrella(undefined, false); }, 60, 0.36 * L.d), r[0], r[1], 0.36, cog ? 0 : Math.sin(reloj * 3) * 0.2);
        L.letra(16); g.textAlign = r[3] ? 'right' : 'left'; g.textBaseline = 'middle'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#06202c'; var nx = r[3] ? W - 10 : 10, mw = W / 2 - 50; g.strokeText(n[r[3]], nx, 24, mw); g.fillStyle = '#fff'; g.fillText(n[r[3]], nx, 24, mw);
      });
      if (fin > 0) { fin -= dt; if (Math.random() < 0.18) F.suelta(az(40, W - 40), az(60, H * 0.6), 22, FIESTA, 230, 160); if (fin <= 0) final(); }
      F.pinta(dt);
    });
    function pon(m, e) { m.m = lim((L.punto(e).y - 96) / (L.H - 142), 0, 1); }
    L.c.addEventListener('pointerdown', function (e) { capturar(L.c, e); var q = L.punto(e).x < L.W / 2 ? 0 : 1; man[q].id = e.pointerId; pon(man[q], e); nota(q ? 784 : 659, 0.2, 0, 0.04); });
    L.c.addEventListener('pointermove', function (e) { man.forEach(function (m) { if (m.id === e.pointerId) pon(m, e); }); });
    function suelta(e) { man.forEach(function (m) { if (m.id === e.pointerId) m.id = null; }); }
    L.c.addEventListener('pointerup', suelta); L.c.addEventListener('pointercancel', suelta);
    L.medir(); portada();
    return { pausar: function () { man[0].id = man[1].id = null; B.off(); }, seguir: function () { L.medir(); B.on(); }, salir: L.fuera, nombres: function () {} };
  }

  /* ------------------------------------------------------------------ */
  /* 5. Campanas musicales                                               */
  /* ------------------------------------------------------------------ */
  var TONOS = [['Sol', 392, '#e2333c'], ['La', 440, '#f08a2c'], ['Si', 494, '#ffc93c'], ['Do', 523, '#5cc46e'], ['Re', 587, '#2fb3a3'], ['Mi', 659, '#4aa8dd'], ['Fa', 698, '#f07fa0'], ['Sol', 784, '#e9eff2']];
  // número = campana (0 a 7); lo que va detrás es cuánto dura
  var CANCIONES = [
    { t: 'Navidad, Navidad', n: '5 1 5 1 5 2 5 1 5 1 5 2 5 1 7 1 3 1.5 4 .5 5 3 6 1 6 1 6 1.5 6 .5 6 1 5 1 5 1 5 .5 5 .5 7 1 7 1 6 1 4 1 3 3', b: 0.36 },
    { t: 'Feliz Navidad a todos', n: '0 1 3 1 3 .5 4 .5 3 .5 2 .5 1 1 1 1 1 1 4 1 4 .5 5 .5 4 .5 3 .5 2 1 0 1 0 1 5 1 5 .5 6 .5 5 .5 4 .5 3 1 1 1 0 .5 0 .5 1 1 4 1 2 1 3 2', b: 0.42 },
    { t: 'Abeto de Navidad', n: '0 1 3 .75 3 .25 3 1.5 4 .5 5 .75 5 .25 5 1.5 5 .5 4 .5 5 .5 6 1 2 1 4 1 3 2', b: 0.55 },
    { t: 'La ronda de invierno', n: '7 1.5 6 .5 5 1 4 1 3 1 4 1 5 1 3 1 4 .5 5 .5 6 .5 4 .5 5 1.5 4 .5 3 1 2 1 3 2', b: 0.38 }
  ].map(function (c) { var a = c.n.split(' ').map(Number), r = []; for (var i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1] * c.b]); return { t: c.t, n: r }; });

  function juegoCampanas(area) {
    area.classList.add('jg-music');
    var tabs = crear('div', 'jg-tabs', area), esce = crear('div', 'jg-esc', area);
    esce.innerHTML = svg('-60 -76 120 130', trazos(A.cabeza()));
    var reno = esce.firstChild, globo = crear('div', 'jg-globo', esce), gT = crear('b', '', globo), gX = crear('span', '', globo), acc = crear('div', 'jg-acc', area), cs = crear('div', 'jg-camps', area);
    var modo = 0, cancion = 0, pos = 0, relojes = [], suena = false, melodia = [], eco = 0, ronda = 0, libre = [], ult = 0, mejor = leer('eco-record', 0) || 0;
    var bT = ['Aprender', 'El eco', 'Inventar'].map(function (t, i) { return boton(t, 'jg-b2', tabs, function () { nota(659, 0.25); cambia(i); }); });
    var bC = TONOS.map(function (t, i) {
      var b = crear('button', 'jg-camp', cs); b.type = 'button'; b.innerHTML = svg('-50 -58 100 112', trazos(A.campana(t[2]))); crear('span', '', b, t[0]);
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); toca(i); });
      b.addEventListener('click', function (e) { if (e.detail === 0) toca(i); }); // teclado o lector
      return b;
    });
    function espera(f, s) { relojes.push(setTimeout(f, s * 1000)); }
    function calla() { relojes.forEach(clearTimeout); relojes = []; suena = false; bC.forEach(function (b) { b.classList.remove('jg-da', 'jg-pide'); }); reno.classList.remove('jg-canta'); }
    function tanear(i, d) {
      var b = bC[i]; nota(TONOS[i][1], Math.max(0.7, d || 0), 0, 0.11); nota(TONOS[i][1] * 2, 0.5, 0.01, 0.025);
      [b, reno].forEach(function (x, q) { var c = q ? 'jg-canta' : 'jg-da'; x.classList.remove(c); void x.getBoundingClientRect(); x.classList.add(c); clearTimeout(x.jgT); x.jgT = setTimeout(function () { x.classList.remove(c); }, 420); });
      var r = area.getBoundingClientRect(), q = b.getBoundingClientRect(); chispas(area, q.left + q.width / 2 - r.left, q.top + q.height * 0.4 - r.top, 5, [TONOS[i][2], '#fff', '#ffd257'], 60);
    }
    function habla(t, x) { gT.textContent = t; gX.textContent = x; }
    function reproduce(lista, alFin) { calla(); suena = true; pide(); var t = 0.25; lista.forEach(function (n) { espera(function () { tanear(n[0], n[1]); }, t); t += n[1]; }); espera(function () { suena = false; alFin(); }, t + 0.25); }
    function pide() { bC.forEach(function (b, i) { b.classList.toggle('jg-pide', modo === 0 && !suena && CANCIONES[cancion].n[pos] && CANCIONES[cancion].n[pos][0] === i); }); }
    function fiestaC() { for (var i = 0; i < 6; i++) chispas(area, area.clientWidth * az(0.1, 0.9), area.clientHeight * az(0.1, 0.6), 8, FIESTA, 110); }
    function toca(i) {
      if (suena) { if (modo === 1) return; calla(); aviso(); }
      tanear(i);
      if (modo === 0) {
        var n = CANCIONES[cancion].n; if (n[pos][0] === i) { pos++; if (pos >= n.length) { pos = 0; fiestaC(); suena = true; pide(); habla('¡Precioso!', 'Ahora escuchad cómo suena.'); espera(function () { reproduce(n, function () { fiestaC(); aviso(); pide(); }); }, 1.3); return; } }
        aviso(); pide();
      } else if (modo === 1) {
        if (!melodia.length) return;
        if (melodia[eco] === i) {
          eco++; if (eco >= melodia.length) {
            ronda = melodia.length; suena = true; if (ronda > mejor) { mejor = ronda; guardar('eco-record', mejor); } habla(uno(['¡Muy bien!', '¡Qué oído!', '¡Perfecto!']), ronda + ' campanas seguidas.'); fiestaC(); espera(function () { melodia.push(nuevaNota()); cantaEco(); }, 1.3);
          } else habla('Tu turno', 'Llevas ' + eco + ' de ' + melodia.length + '.');
        } else { suena = true; eco = 0; habla('¡Casi!', 'Escúchala otra vez. Sin prisa.'); espera(function () { cantaEco(); }, 1.5); }
      } else { var a = performance.now(); if (libre.length) libre[libre.length - 1][1] = lim((a - ult) / 1000, 0.12, 1.4); ult = a; libre.push([i, 0.6]); if (libre.length > 80) libre.shift(); aviso(); acciones(); }
    }
    function nuevaNota() { var u = melodia[melodia.length - 1], n; do n = Math.floor(az(0, 8)); while (n === u); return n; }
    function cantaEco() { eco = 0; habla('Escucha', 'Mira qué campanas se encienden.'); var p = Math.max(0.42, 0.68 - melodia.length * 0.02); reproduce(melodia.map(function (m) { return [m, p]; }), function () { habla('Tu turno', 'Repite la melodía.'); }); }
    function aviso() {
      if (modo === 0) { var c = CANCIONES[cancion]; habla(c.t, pos ? 'Nota ' + pos + ' de ' + c.n.length + '. ¡Sigue la luz!' : 'Toca la campana que brilla.'); }
      else if (modo === 1) habla('El eco', mejor ? 'Vuestra mejor melodía: ' + mejor + ' campanas.' : 'Yo canto una melodía y tú la repites.');
      else habla('Vuestro villancico', libre.length ? 'Lleváis ' + libre.length + (libre.length === 1 ? ' nota.' : ' notas.') : 'Tocad lo que queráis. Yo lo recuerdo.');
    }
    var nAcc = '';
    function acciones() {
      var k = modo + (modo === 2 ? String(!!libre.length) : ''); if (k === nAcc) return; nAcc = k; acc.textContent = '';
      if (modo === 0) {
        boton('Otra canción', 'jg-b2', acc, function () { calla(); cancion = (cancion + 1) % CANCIONES.length; pos = 0; aviso(); pide(); nota(784, 0.3); });
        boton('Escuchar', '', acc, function () { habla(CANCIONES[cancion].t, 'Escucha qué bonita.'); pos = 0; reproduce(CANCIONES[cancion].n, function () { aviso(); pide(); }); });
      } else if (modo === 1) boton('Empezar', '', acc, function () { calla(); melodia = []; melodia.push(nuevaNota()); melodia.push(nuevaNota()); cantaEco(); });
      else {
        var a = boton('Borrar', 'jg-b2', acc, function () { calla(); libre = []; aviso(); acciones(); }), b = boton('Escuchar', '', acc, function () { habla('Vuestro villancico', '¡Qué bien suena!'); reproduce(libre, function () { fiestaC(); aviso(); }); }); a.disabled = b.disabled = !libre.length;
      }
    }
    function cambia(m) { calla(); modo = m; pos = 0; melodia = []; bT.forEach(function (b, i) { b.setAttribute('aria-pressed', i === m); }); aviso(); acciones(); pide(); }
    cambia(0);
    return { pausar: function () { if (suena || relojes.length) { calla(); melodia = []; } }, seguir: function () { calla(); melodia = []; aviso(); pide(); }, salir: calla, nombres: function () {} };
  }

  var JUEGOS = { regalos: juegoRegalos, arbol: juegoArbol, copos: juegoCopos, trineo: juegoTrineo, campanas: juegoCampanas };
  menu();

  return {
    start: function () { if (!parado) return; parado = false; root.classList.remove('jg-parado'); medir(); if (actual) actual.seguir(); },
    stop: function () { if (parado) return; parado = true; root.classList.add('jg-parado'); if (actual) actual.pausar(); },
    refresh: function () { if (actual) actual.nombres(); }
  };
};
