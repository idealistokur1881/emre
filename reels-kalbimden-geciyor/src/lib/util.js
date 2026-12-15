/* Temel yardımcılar: easing, deterministik gürültü, renk, yol çizimi. */
(function (G) {
  'use strict';

  // ---- easing (DOĞRUSAL YOK) ----
  const E = {
    linear: t => t, // sadece kamera gürültüsü gibi yerlerde
    outCubic: t => 1 - Math.pow(1 - t, 3),
    outQuint: t => 1 - Math.pow(1 - t, 5),
    inCubic: t => t * t * t,
    inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
    inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
    outElastic: t => {
      if (t === 0 || t === 1) return t;
      const p = 0.36;
      return Math.pow(2, -10 * t) * Math.sin((t - p / 4) * (2 * Math.PI) / p) + 1;
    },
    outBounceSoft: t => 1 - Math.pow(1 - t, 2) * Math.cos(t * Math.PI * 1.2)
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  // 0..1 aralığına kırp + easing uygula
  const ramp = (t, t0, t1, ease) => {
    if (t1 <= t0) return t >= t1 ? 1 : 0;
    const u = clamp((t - t0) / (t1 - t0), 0, 1);
    return (ease || E.outCubic)(u);
  };
  // giriş-çıkış zarfı
  const env = (t, t0, tIn, tOut, t1, easeIn, easeOut) =>
    ramp(t, t0, tIn, easeIn || E.outCubic) * (1 - ramp(t, tOut, t1, easeOut || E.inCubic));

  // ---- deterministik rastgelelik ----
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // yumuşak, periyodik olmayan salınım (kamera nefesi)
  const wob = (t, f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 1.618 + p * 2.3) * 0.4;

  // ---- renk ----
  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const rgba = (h, a) => { const c = hexToRgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  function mix(h1, h2, t) {
    const a = hexToRgb(h1), b = hexToRgb(h2);
    return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
  }
  function shade(h, t) { return t < 0 ? mix(h, '#000000', -t) : mix(h, '#ffffff', t); }

  // ---- yol çizimi ----
  // noktalar: [[x,y], ...] -> yumuşak kapalı/açık eğri (Catmull-Rom -> bezier)
  function curve(ctx, pts, closed, tension) {
    const T = tension == null ? 0.5 : tension;
    const n = pts.length;
    if (n < 2) return;
    const P = i => pts[(i + n) % n];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = closed ? P(i - 1) : pts[Math.max(i - 1, 0)];
      const p1 = P(i), p2 = P(i + 1);
      const p3 = closed ? P(i + 2) : pts[Math.min(i + 2, n - 1)];
      ctx.bezierCurveTo(
        p1[0] + (p2[0] - p0[0]) / 6 * T, p1[1] + (p2[1] - p0[1]) / 6 * T,
        p2[0] - (p3[0] - p1[0]) / 6 * T, p2[1] - (p3[1] - p1[1]) / 6 * T,
        p2[0], p2[1]
      );
    }
    if (closed) ctx.closePath();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function ellipse(ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2);
  }

  // kesik kâğıt hissi: aynı şekli ikinci mürekkeple kaydırıp altına basmak
  function riso(ctx, drawPath, fill, offx, offy, inkColor, inkAlpha) {
    if (inkColor) {
      ctx.save(); ctx.translate(offx, offy);
      ctx.globalAlpha = inkAlpha == null ? 0.5 : inkAlpha;
      drawPath(); ctx.fillStyle = inkColor; ctx.fill();
      ctx.restore();
    }
    drawPath(); ctx.fillStyle = fill; ctx.fill();
  }

  G.U = { E, clamp, lerp, ramp, env, mulberry32, wob, hexToRgb, rgba, mix, shade, curve, roundRect, ellipse, riso };
})(window);
