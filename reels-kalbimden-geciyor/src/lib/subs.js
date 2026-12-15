/* Gömülü altyazı: 1-4 kelimelik parça, sesle aynı anda giren kelime. */
(function (G) {
  'use strict';
  const U = G.U, P = G.STYLE.PAL;

  function chunk(words) {
    const out = [];
    let cur = [];
    const flush = () => { if (cur.length) { out.push(cur); cur = []; } };
    for (const w of words) {
      cur.push(w);
      const txt = cur.map(x => x.w).join(' ');
      const endsPunct = /[.,;:!?…]$/.test(w.w);
      if (cur.length >= 3 || txt.length >= 22 || (endsPunct && cur.length >= 2)) flush();
    }
    flush();
    // tek kelimelik parçayı komşusuna kat (yalnız vurgu kelimeleri kalsın)
    for (let i = out.length - 1; i > 0; i--) {
      if (out[i].length === 1 && out[i - 1].length < 3 && out[i][0].w.length < 7) {
        out[i - 1] = out[i - 1].concat(out[i]); out.splice(i, 1);
      }
    }
    return out;
  }

  function build(lines) {
    const all = [];
    lines.forEach(l => {
      chunk(l.words).forEach(c => {
        all.push({
          words: c,
          t0: c[0].t - 0.06,
          t1: c[c.length - 1].e + 0.28,
          kisi: l.kisi
        });
      });
    });
    // üst üste binmeyi engelle
    for (let i = 0; i < all.length - 1; i++) if (all[i].t1 > all[i + 1].t0) all[i].t1 = all[i + 1].t0 - 0.01;
    return all;
  }

  function draw(ctx, cues, t, W, H, opts) {
    const o = opts || {};
    const c = cues.find(c => t >= c.t0 && t <= c.t1);
    if (!c) return;
    const size = o.size || 60;
    const y = o.y || H * 0.615;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${size}px InterV, Inter, sans-serif`;
    const gap = size * 0.3;
    const widths = c.words.map(w => ctx.measureText(w.w).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
    let x = -total / 2;
    const appear = U.ramp(t, c.t0, c.t0 + 0.12, U.E.outCubic);
    ctx.translate(W / 2, y + (1 - appear) * 16);
    c.words.forEach((w, i) => {
      const live = U.ramp(t, w.t - 0.05, w.t + 0.09, U.E.outBack);
      const a = U.clamp(live, 0, 1);
      const cx = x + widths[i] / 2;
      ctx.save();
      ctx.translate(cx, 0);
      ctx.scale(0.86 + 0.14 * a, 0.86 + 0.14 * a);
      ctx.globalAlpha = a * appear;
      ctx.shadowColor = 'rgba(6,9,16,0.85)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#0A0E16';
      ctx.fillText(w.w, 0, 3);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      const hot = U.clamp(1 - (t - w.t) * 2.2, 0, 1);
      ctx.fillStyle = hot > 0.05 ? U.mix('#FFF8EC', P.amberHi, hot * 0.75) : '#FFF8EC';
      ctx.fillText(w.w, 0, 0);
      ctx.restore();
      x += widths[i] + gap;
    });
    ctx.restore();
  }

  G.SUBS = { build, draw, chunk };
})(window);
