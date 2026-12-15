/* Görsel kimlik: kesik kâğıt / riso gece paleti + kâğıt dokusu. */
(function (G) {
  'use strict';
  const U = G.U;

  const PAL = {
    paper:   '#EADCC4',
    paperHi: '#F6EBD8',
    night:   '#141B2A',
    nightSo: '#1E2A3F',
    ink:     '#0E131E',
    blue:    '#2E4866',
    blueLt:  '#476A8E',
    teal:    '#2D6A62',
    tealLt:  '#54968B',
    amber:   '#E0872F',
    amberLt: '#F4BE62',
    amberHi: '#FBE3A8',
    rust:    '#B74A33',
    rose:    '#D4766A',
    plum:    '#6B3A52',
    olive:   '#6E7B45',
    skin:    '#E8B48A',
    skinSh:  '#C98A64',
    skinLt:  '#F6D3AE',
    skinOld: '#E3B994',
    hairDk:  '#2A2026',
    hairGr:  '#CFC5BC',
    white:   '#F7F1E6'
  };

  // --- statik tanecik/halftone dokusu: bir kez üret, her karede aynı ---
  function makeGrain(w, h, seed) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    const img = x.createImageData(w, h);
    const rnd = U.mulberry32(seed || 7);
    const d = img.data;
    for (let i = 0; i < w * h; i++) {
      const v = rnd();
      // ağırlıklı: çoğu nötr, az sayıda koyu/açık benek
      let a = 0;
      if (v > 0.93) a = (v - 0.93) * 9 * 255;      // açık benek
      else if (v < 0.07) a = (0.07 - v) * 9 * 255; // koyu benek
      const dark = v < 0.5;
      d[i * 4] = dark ? 20 : 255;
      d[i * 4 + 1] = dark ? 24 : 250;
      d[i * 4 + 2] = dark ? 32 : 240;
      d[i * 4 + 3] = Math.min(a, 90);
    }
    x.putImageData(img, 0, 0);
    // kâğıt lifi: ince çizgiler
    x.globalAlpha = 0.05;
    x.strokeStyle = '#2b2317';
    for (let i = 0; i < 140; i++) {
      const y0 = rnd() * h, len = 60 + rnd() * 320;
      const x0 = rnd() * w;
      x.lineWidth = 0.6 + rnd() * 1.1;
      x.beginPath(); x.moveTo(x0, y0);
      x.bezierCurveTo(x0 + len * 0.3, y0 + (rnd() - 0.5) * 8, x0 + len * 0.7, y0 + (rnd() - 0.5) * 8, x0 + len, y0 + (rnd() - 0.5) * 4);
      x.stroke();
    }
    return c;
  }

  // noktalı (halftone) gölge dokusu — şekillerin üstüne clip'lenerek kullanılır
  function makeDots(size, step, r, color, seed) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    const rnd = U.mulberry32(seed || 3);
    x.fillStyle = color;
    for (let yy = 0; yy < size; yy += step) {
      for (let xx = 0; xx < size; xx += step) {
        const off = ((yy / step) % 2) * step / 2;
        x.beginPath();
        x.arc(xx + off + (rnd() - 0.5) * 0.8, yy + (rnd() - 0.5) * 0.8, r, 0, 6.2832);
        x.fill();
      }
    }
    return c;
  }

  G.STYLE = { PAL, makeGrain, makeDots };
})(window);
