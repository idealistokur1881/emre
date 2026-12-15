/* KALBİMDEN GEÇİYOR — 9:16 mikro-drama, kare üretici.
   Ses ana zaman çizelgesidir; her plan sesten türetilmiştir. */
(function (G) {
  'use strict';
  const U = G.U, P = G.STYLE.PAL, C = G.CHARS, S = G.SETS, SUB = G.SUBS, E = U.E;
  const W = 1080, H = 1920;
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  let grain = null, TL = null, CUES = null, BLINK = {};

  // ---------------- hazırlık ----------------
  function init(timeline) {
    TL = timeline;
    CUES = SUB.build(TL.lines);
    grain = G.STYLE.makeGrain(W, H, 11);
    ['emre', 'anne', 'ela', 'dede'].forEach((w, i) => {
      const r = U.mulberry32(97 + i * 13);
      const arr = []; let t = 0.6 + r() * 2;
      while (t < TL.total + 2) { arr.push(t); t += 2.1 + r() * 3.2; }
      BLINK[w] = arr;
    });
    return true;
  }

  // ---------------- oyunculuk ----------------
  function speak(t) {
    for (const l of TL.lines) {
      if (t >= l.start - 0.04 && t <= l.start + l.dur + 0.08) {
        const f = Math.round((t - l.start) * TL.fps);
        const e = l.env[U.clamp(f, 0, l.env.length - 1)] || 0;
        let wi = 0;
        for (let i = 0; i < l.words.length; i++) if (t >= l.words[i].t) wi = i;
        return { who: l.kisi, e: e, wi: wi, line: l };
      }
    }
    return { who: null, e: 0, wi: 0 };
  }
  const SHAPES = ['A', 'E', 'O', 'A', 'E', 'M', 'A', 'O'];
  function blinkVal(who, t) {
    const arr = BLINK[who] || [];
    let v = 0;
    for (const b of arr) {
      const d = t - b;
      if (d > -0.02 && d < 0.17) v = Math.max(v, Math.sin(U.clamp(d / 0.17, 0, 1) * Math.PI));
    }
    return v;
  }
  function act(who, t, over) {
    const sp = speak(t);
    const on = sp.who === who;
    const st = {
      mouth: on ? sp.e : 0,
      shape: on ? SHAPES[(sp.wi + Math.floor(t * 7.3)) % SHAPES.length] : 'M',
      blink: blinkVal(who, t),
      breathe: t * 1.9 + who.length,
      brow: on ? 0.1 + sp.e * 0.25 : 0,
      gx: 0, gy: 0, turn: 0, tilt: Math.sin(t * 0.7 + who.length) * 0.08,
      armL: Math.sin(t * 0.9 + 1) * 0.03, armR: Math.sin(t * 0.8) * 0.03
    };
    return Object.assign(st, over || {});
  }

  // ---------------- kamera ----------------
  function camApply(ctx, c, t) {
    const sh = c.shake || 0;
    const nx = U.wob(t * 1.9, 1, 0.3) * 7 + Math.sin(t * 31) * sh * 26;
    const ny = U.wob(t * 1.7, 1, 2.1) * 9 + Math.cos(t * 27) * sh * 22;
    ctx.translate(W / 2, H / 2);
    ctx.scale(c.z, c.z);
    ctx.rotate((c.rot || 0) + U.wob(t * 1.3, 1, 5) * 0.0016);
    ctx.translate(-c.x + nx / c.z, -c.y + ny / c.z);
  }
  function lerpCam(a, b, u) {
    return { x: U.lerp(a[0], b[0], u), y: U.lerp(a[1], b[1], u), z: U.lerp(a[2], b[2], u), rot: U.lerp(a[3] || 0, b[3] || 0, u) };
  }

  // ---------------- kart tipografisi ----------------
  function titleCard(ctx, u) {
    ctx.fillStyle = '#0A0E16'; ctx.fillRect(0, 0, W, H);
    S.glow(ctx, W / 2, H * 0.5, 820, P.amber, 0.12 + 0.1 * Math.sin(u * 3.14));
    const a = U.ramp(u, 0, 0.28, E.outQuint), o = U.ramp(u, 0, 0.2, E.outCubic);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.translate(W / 2, H * 0.47);
    ctx.globalAlpha = o * (1 - U.ramp(u, 0.86, 1, E.inCubic));
    ctx.font = '400 96px ArchivoBlack, Inter, sans-serif';
    ctx.save(); ctx.translate(0, (1 - a) * 70); ctx.scale(1, a * 0.3 + 0.7);
    ctx.fillStyle = '#F6EEDF'; ctx.fillText('KALBİMDEN', 0, -58);
    ctx.restore();
    const a2 = U.ramp(u, 0.1, 0.42, E.outQuint);
    ctx.save(); ctx.translate(0, (1 - a2) * 70); ctx.scale(1, a2 * 0.3 + 0.7);
    ctx.fillStyle = P.amberLt; ctx.fillText('GEÇİYOR', 0, 56);
    ctx.restore();
    const wln = U.ramp(u, 0.3, 0.7, E.outQuint) * 300;
    ctx.fillStyle = U.rgba(P.rust, 0.95); ctx.fillRect(-wln / 2, 128, wln, 7);
    ctx.font = '500 34px SpecialElite, InterV, sans-serif';
    ctx.fillStyle = U.rgba('#CBBFA8', U.ramp(u, 0.45, 0.8, E.outCubic));
    ctx.fillText('bir mikro-drama', 0, 192);
    ctx.restore();
  }

  function hadithCard(ctx, t, line) {
    // kâğıt sayfanın üstüne basılı metin; kelimeler sesle birlikte görünür
    const rows = [
      { txt: 'Allah sizin suretlerinize', size: 60, c: '#2B2117' },
      { txt: 've mallarınıza bakmaz;', size: 60, c: '#2B2117' },
      { txt: 'kalplerinize', size: 76, c: '#7A2E22' },
      { txt: 've amellerinize bakar.', size: 76, c: '#7A2E22' }
    ];
    const words = line ? line.words : [];
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    let idx = 0;
    const y0 = H * 0.40, lh = 128, x0 = 150;
    let lastUnderline = null;
    rows.forEach((row, ri) => {
      ctx.font = `600 ${row.size}px InterV, Inter, sans-serif`;
      const ws = row.txt.split(' ');
      let x = x0;
      ws.forEach(w => {
        const wd = words[idx]; idx++;
        const a = wd ? U.ramp(t, wd.t - 0.12, wd.t + 0.18, E.outCubic) : 1;
        const wW = ctx.measureText(w).width;
        ctx.save();
        ctx.translate(x + wW / 2, y0 + ri * lh + (1 - a) * 10);
        ctx.globalAlpha = a;
        ctx.textAlign = 'center';
        ctx.fillStyle = row.c;
        ctx.fillText(w, 0, 0);
        ctx.restore();
        if (w.startsWith('amellerinize')) lastUnderline = { x: x, w: wW, y: y0 + ri * lh + 48, t: wd ? wd.t : 0 };
        x += wW + 20;
      });
    });
    // "amellerinize" altına elle çizilmiş kalem çizgisi
    if (lastUnderline) {
      const a = U.ramp(t, lastUnderline.t + 0.1, lastUnderline.t + 0.55, E.outCubic);
      ctx.save();
      ctx.strokeStyle = U.rgba('#2E4866', 0.85); ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lastUnderline.x - 6, lastUnderline.y);
      const n = 14;
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        if (u > a) break;
        ctx.lineTo(lastUnderline.x - 6 + (lastUnderline.w + 12) * u, lastUnderline.y + Math.sin(u * 7) * 4);
      }
      ctx.stroke();
      ctx.restore();
    }
    const a2 = U.ramp(t, 32.9, 33.5, E.outCubic);
    ctx.globalAlpha = a2;
    ctx.textAlign = 'left';
    ctx.font = '400 38px SpecialElite, InterV, sans-serif';
    ctx.fillStyle = U.rgba('#5A4A33', 0.95);
    ctx.fillText('Müslim, Birr 34  ·  Hadis no. 2564', x0, y0 + 4 * lh + 24);
    ctx.restore();
  }

  function finalCard(ctx, t, t0) {
    const u = t - t0;
    S.card(ctx, t, U.ramp(u, 0, 2.4, E.outCubic));
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const a1 = U.ramp(u, 0.15, 0.75, E.outQuint);
    const a2 = U.ramp(u, 1.0, 1.6, E.outQuint);
    ctx.font = '400 78px ArchivoBlack, Inter, sans-serif';
    ctx.save();
    ctx.translate(W / 2, H * 0.44 + (1 - a1) * 34);
    ctx.globalAlpha = a1; ctx.fillStyle = '#F6EEDF';
    ctx.fillText('Niyet kalpte durur.', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(W / 2, H * 0.44 + 112);
    ctx.globalAlpha = a2; ctx.scale(0.94 + 0.06 * a2, 0.94 + 0.06 * a2);
    ctx.fillStyle = P.amberLt;
    ctx.fillText('Amel kapıyı çalar.', 0, 0);
    ctx.restore();
    const wln = U.ramp(u, 1.7, 2.4, E.outQuint) * 360;
    ctx.fillStyle = U.rgba(P.rust, 0.9); ctx.fillRect(W / 2 - wln / 2, H * 0.44 + 196, wln, 6);
    ctx.globalAlpha = U.ramp(u, 2.1, 2.9, E.outCubic);
    ctx.font = '400 34px SpecialElite, InterV, sans-serif';
    ctx.fillStyle = U.rgba('#CBBFA8', 0.95);
    ctx.fillText('Müslim, Birr 33–34  ·  Hadis no. 2564', W / 2, H * 0.44 + 272);
    ctx.restore();
  }

  // ---------------- sarılma ----------------
  function hug(ctx, t, u) {
    const k = U.ramp(u, 0.1, 0.6, E.outCubic);
    const ex = U.lerp(860, 686, k), ey = U.lerp(980, 1012, k);
    // Emre'nin dedeye dolanan kolu (arkada)
    ctx.save();
    ctx.translate(ex - 40, 1140);
    ctx.rotate(0.95 + 0.5 * k);
    U.roundRect(ctx, -30, -30, 210 * k + 50, 62, 30);
    ctx.fillStyle = U.mix('#5C6672', '#000', 0.3); ctx.fill();
    ctx.restore();
    C.draw(ctx, 'dede', act('dede', t, {
      x: 470, y: 900, scale: 1.0, key: 1, turn: 0.3 * k, tilt: 0.12 * k,
      smile: 0.9, armL: 0.12, armR: 0.2, mouth: 0
    }));
    C.draw(ctx, 'emre', act('emre', t, {
      x: ex, y: ey, scale: 0.98, key: -1, flip: true,
      turn: -0.5 * k, tilt: -0.3 * k, smile: 0.5 * k, mouth: 0, blink: Math.max(blinkVal('emre', t), k * 0.75)
    }));
    // dedenin sırtı saran kolu (önde)
    ctx.save();
    ctx.translate(600, 1196);
    ctx.rotate(-0.30 - 0.12 * k);
    U.roundRect(ctx, -32, -34, 232 * k + 46, 68, 34);
    ctx.fillStyle = U.mix('#A98A5B', '#000', 0.16); ctx.fill();
    U.ellipse(ctx, 232 * k + 22, 0, 31, 35, 0.3);
    ctx.fillStyle = '#E3B994'; ctx.fill();
    ctx.restore();
  }

  // ---------------- PLANLAR ----------------
  const SH = [];
  const add = (t0, t1, set, from, to, ease, draw) => SH.push({ t0, t1, set, from, to, ease: ease || E.inOutSine, draw });

  // konumlar
  const A = { anne: { x: 300, y: 800, scale: 0.95 }, emre: { x: 792, y: 860, scale: 1.0 } };
  const R = { ela: { x: 430, y: 800, scale: 0.95 }, emre: { x: 890, y: 712, scale: 0.82 } };

  function earbud(ctx, t) {
    if (t > 4.45) return;
    const a = 1 - U.ramp(t, 4.1, 4.45, E.inCubic);
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(792 - 92, 860 + 10);
    U.roundRect(ctx, -16, -18, 32, 42, 14); ctx.fillStyle = '#F2EADA'; ctx.fill();
    U.roundRect(ctx, -9, 14, 18, 54, 9); ctx.fillStyle = '#E4DAC6'; ctx.fill();
    ctx.restore();
  }
  function hallPair(ctx, t, o) {
    S.hall(ctx, t);
    C.draw(ctx, 'anne', act('anne', t, Object.assign({}, A.anne, { turn: 0.34, gx: 0.45, key: 1 }, (o || {}).anne)));
    C.draw(ctx, 'emre', act('emre', t, Object.assign({}, A.emre, { flip: true, turn: -0.3, gx: -0.4, key: -1 }, (o || {}).emre)));
    earbud(ctx, t);
  }
  function roomScene(ctx, t, o) {
    S.room(ctx, t);
    if ((o || {}).withEmre) C.draw(ctx, 'emre', act('emre', t, Object.assign({}, R.emre, { flip: true, turn: -0.35, gx: -0.4, key: -1 }, o.emre)));
    C.draw(ctx, 'ela', act('ela', t, Object.assign({}, R.ela, { turn: 0.05, gy: 0.55, key: 1 }, (o || {}).ela)));
    S.table(ctx);
    S.book(ctx, 596, 1428, 1.0, 1, 7);
  }

  // 1 — kanca: koridor, iki kişilik plan, yavaş yaklaşma
  add(0.00, 3.45, 'hall', [540, 1010, 1.00, 0.004], [548, 975, 1.10, 0], E.outCubic, (ctx, t) =>
    hallPair(ctx, t, { emre: { brow: -0.1, gy: 0.1 } }));
  // 2 — Emre yakın: kulaklığı çıkarır
  add(3.45, 6.55, 'hall', [806, 902, 2.70, -0.006], [794, 886, 2.94, 0], E.inOutSine, (ctx, t) => {
    hallPair(ctx, t, { emre: { armR: 0.55 - U.ramp(t, 3.6, 4.3, E.outBack) * 0.5, brow: 0.15 } });
  });
  // 3 — iki kişilik orta plan
  add(6.55, 9.90, 'hall', [712, 930, 1.68, 0.006], [688, 912, 1.86, 0], E.inOutSine, (ctx, t) =>
    hallPair(ctx, t, { anne: { brow: -0.25, furrow: 0.5 } }));
  // 4 — Anne yakın: "Bunu nereden öğrendin?"
  add(9.90, 12.10, 'hall', [310, 846, 2.66, 0.004], [300, 832, 2.88, 0], E.inOutSine, (ctx, t) =>
    hallPair(ctx, t, { anne: { furrow: 0.35, brow: -0.1 } }));
  // 5 — Emre yakın: "Reels'ten." + şaka vuruşu
  add(12.10, 13.52, 'hall', [800, 892, 2.74, 0], [798, 880, 3.16, 0], E.outQuint, (ctx, t) =>
    hallPair(ctx, t, { emre: { smile: 0.5, brow: 0.35, gx: -0.2 } }));
  // 6 — başlık kartı
  add(13.52, 14.52, 'card', [540, 960, 1, 0], [540, 960, 1, 0], E.linear,
    (ctx, t) => { ctx.fillStyle = '#0A0E16'; ctx.fillRect(-400, -400, W + 800, H + 800); });
  // 7 — Anne yakın: dede sorusu
  add(14.52, 17.15, 'hall', [306, 852, 2.52, -0.004], [298, 834, 2.80, 0], E.inOutSine, (ctx, t) =>
    hallPair(ctx, t, { anne: { furrow: 0.25, brow: 0.1 }, emre: { gy: 0.2, brow: -0.2 } }));
  // 8 — iki kişilik, anne baskın
  add(17.15, 19.42, 'hall', [430, 912, 1.54, 0.004], [462, 928, 1.70, 0], E.inOutSine, (ctx, t) =>
    hallPair(ctx, t, { emre: { gy: 0.45, brow: -0.3, tilt: -0.12 } }));
  // 9 — Emre yakın: "Kalbimden geçiyor ama…"
  add(19.42, 22.00, 'hall', [800, 898, 2.70, 0], [806, 922, 3.04, -0.006], E.inOutSine, (ctx, t) =>
    hallPair(ctx, t, { emre: { gy: 0.6, brow: -0.35, tilt: -0.18, smile: -0.3 } }));
  // 10 — oda: Ela masada
  add(22.00, 25.85, 'room', [500, 1000, 1.14, 0.005], [520, 1016, 1.26, 0], E.outCubic, (ctx, t) =>
    roomScene(ctx, t, { ela: { gy: 0.6, turn: 0.0 } }));
  // 11 — kitaba yaklaşma
  add(25.85, 28.30, 'room', [442, 880, 2.20, -0.008], [434, 860, 2.46, 0.006], E.inOutSine, (ctx, t) =>
    roomScene(ctx, t, { ela: { gy: 0.75, brow: 0.1, turn: 0.04 } }));
  // 12 — hadis metni: sayfa tam kadrajda
  add(28.30, 33.95, 'page', [540, 960, 1.04, 0.014], [552, 942, 1.14, -0.008], E.inOutSine,
    (ctx, t) => S.pageInsert(ctx, t));
  // 13 — oda iki kişilik: "Amel ne?"
  add(33.95, 36.05, 'room', [664, 920, 1.22, -0.004], [644, 904, 1.34, 0], E.inOutSine, (ctx, t) =>
    roomScene(ctx, t, { withEmre: true, emre: { gy: 0.2, brow: -0.1 }, ela: { gy: 0.3, turn: 0.3, gx: 0.5 } }));
  // 14 — Ela yakın: tanım
  add(36.05, 39.95, 'room', [440, 856, 2.48, 0.005], [430, 840, 2.72, 0], E.inOutSine, (ctx, t) =>
    roomScene(ctx, t, { withEmre: true, ela: { turn: 0.3, gx: 0.55, gy: 0.1, brow: 0.15 } }));
  // 15 — telefon eklemesi (sessizlik)
  add(39.95, 43.40, 'phone', [540, 1000, 1.10, -0.004], [552, 1066, 1.52, 0.006], E.inOutCubic, (ctx, t) => {
    S.phone(ctx, t, U.ramp(t, 41.2, 42.6, E.inOutSine));
    // başparmak: sağ alttan girer, Dede satırında durur
    const up = U.ramp(t, 40.25, 41.75, E.outCubic);
    const hover = Math.sin((t - 41.8) * 2.1) * 9 * U.ramp(t, 41.8, 42.2, E.outCubic);
    ctx.save();
    ctx.translate(U.lerp(1210, 752, up), U.lerp(2240, 1046, up) + hover);
    ctx.rotate(U.lerp(-0.08, -0.5, up));
    ctx.fillStyle = U.rgba('#000', 0.3);
    U.roundRect(ctx, -76, 20, 174, 760, 86); ctx.fill();
    U.roundRect(ctx, -82, 0, 170, 760, 84); ctx.fillStyle = '#E6B189'; ctx.fill();
    U.roundRect(ctx, -82, 0, 58, 760, 54); ctx.fillStyle = U.rgba('#C08A62', 0.4); ctx.fill();
    U.ellipse(ctx, 2, 22, 82, 62, 0); ctx.fillStyle = '#F0C49E'; ctx.fill();
    U.roundRect(ctx, -34, -4, 74, 86, 32); ctx.fillStyle = U.rgba('#F6D9BC', 0.9); ctx.fill();
    ctx.restore();
  });
  // 16 — sahanlık: zile basma
  add(43.40, 45.70, 'landing', [640, 1060, 1.18, 0.006], [760, 1000, 1.46, 0], E.inOutSine, (ctx, t) => {
    S.landing(ctx, t, false);
    const reach = U.ramp(t, 43.6, 44.25, E.outCubic);
    const press = U.ramp(t, 44.25, 44.45, E.outCubic) * (1 - U.ramp(t, 44.6, 44.95, E.inCubic));
    C.draw(ctx, 'emre', act('emre', t, {
      x: 556, y: 1010, scale: 1.08, key: -1, turn: 0.2, gx: 0.4,
      armR: 0.15 - reach * 2.45 - press * 0.12, armL: 0.05, brow: -0.05
    }));
    if (press > 0.02) S.glow(ctx, 984, 952, 300, P.amberHi, 0.6 * press);
  });
  // 17 — kapı açılır
  add(45.70, 48.45, 'landing', [614, 1000, 1.22, -0.005], [574, 968, 1.38, 0], E.inOutSine, (ctx, t) => {
    S.landing(ctx, t, true);
    C.draw(ctx, 'dede', act('dede', t, { x: 470, y: 900, scale: 0.98, key: 1, turn: -0.18, smile: 0.4, brow: 0.3 }));
    C.draw(ctx, 'emre', act('emre', t, {
      x: 880, y: 1040, scale: 1.14, key: -1, flip: true, turn: -0.42, gy: 0.25, brow: -0.2, smile: -0.1
    }));
  });
  // 18 — dede yakın: "Kılığa bakan kim oğlum?"
  add(48.45, 52.60, 'landing', [496, 944, 2.26, 0.005], [482, 928, 2.50, 0], E.inOutSine, (ctx, t) => {
    S.landing(ctx, t, true);
    C.draw(ctx, 'dede', act('dede', t, { x: 470, y: 900, scale: 0.98, key: 1, turn: -0.16, smile: 0.85, brow: 0.35 }));
    C.draw(ctx, 'emre', act('emre', t, { x: 880, y: 1040, scale: 1.14, key: -1, flip: true, turn: -0.5, gy: 0.15 }));
  });
  // 19 — sarılma, geniş plan
  add(52.60, 56.40, 'landing', [620, 1000, 1.14, -0.006], [600, 1020, 1.02, 0], E.inOutCubic, (ctx, t) => {
    S.landing(ctx, t, true);
    hug(ctx, t, (t - 52.60) / 3.8);
  });
  // 20 — aforizma kartı
  add(56.40, 60.70, 'card', [540, 960, 1, 0], [540, 960, 1, 0], E.linear,
    (ctx, t) => { ctx.fillStyle = '#0A0E16'; ctx.fillRect(-400, -400, W + 800, H + 800); });
  // 21 — final: açılış karesine dönüş (boş koridor, kapı aralık)
  add(60.70, 61.60, 'hall', [548, 1000, 1.08, 0], [540, 1008, 1.03, 0], E.outCubic, (ctx, t) => {
    S.hall(ctx, t);
    S.glow(ctx, 120, 1000, 760, P.amberHi, 0.34);
    // kapı aralığı
    ctx.fillStyle = U.rgba(P.amberHi, 0.8);
    ctx.fillRect(292, 332, 46, 1252);
    ctx.fillStyle = U.rgba(P.amberLt, 0.4);
    ctx.fillRect(326, 332, 22, 1252);
    // yerdeki ışık havuzu
    const lg = ctx.createLinearGradient(0, 1580, 0, 1980);
    lg.addColorStop(0, U.rgba(P.amberHi, 0.66)); lg.addColorStop(1, U.rgba(P.amberLt, 0));
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.moveTo(292, 1580); ctx.lineTo(348, 1580); ctx.lineTo(680, 1990); ctx.lineTo(150, 1990);
    ctx.closePath(); ctx.fill();
    S.glow(ctx, 318, 980, 420, P.amberHi, 0.4);
  });

  function shotAt(t) { for (const s of SH) if (t >= s.t0 && t < s.t1) return s; return SH[SH.length - 1]; }

  // ---------------- kare ----------------
  function renderFrame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0A0E16'; ctx.fillRect(0, 0, W, H);
    const s = shotAt(t);
    const u = U.clamp((t - s.t0) / (s.t1 - s.t0), 0, 1);
    const c = lerpCam(s.from, s.to, s.ease(u));
    c.shake = Math.max(0, 1 - (t - s.t0) / 0.22) * (s.t0 > 0 ? 0.5 : 0);
    if (t >= 13.28 && t < 13.52) c.shake = Math.max(c.shake, 0.95);  // şaka vuruşu
    if (t >= 45.70 && t < 45.95) c.shake = Math.max(c.shake, 0.7);  // kapı açılışı
    ctx.save();
    camApply(ctx, c, t);
    s.draw(ctx, t, u);
    ctx.restore();

    // kart içerikleri (kamera dışı)
    if (s.t0 === 13.52) titleCard(ctx, u);
    if (s.t0 === 56.40) finalCard(ctx, t, 56.40);
    if (t >= 28.30 && t < 34.0) {
      hadithCard(ctx, t, TL.lines.find(l => l.id === '08_ela_lafiz'));
    }

    // ışık geçişi + vinyet
    const g = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.18, W / 2, H * 0.5, H * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(4,6,12,0.62)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // tanecik
    ctx.globalAlpha = 0.42; ctx.drawImage(grain, 0, 0); ctx.globalAlpha = 1;

    // altyazı (hadis kartında kapalı)
    if (!window.NOSUB && !(t >= 28.30 && t < 34.0) && !(t >= 56.40)) {
      SUB.draw(ctx, CUES, t, W, H, { size: 62, y: H * 0.618 });
    }

    // kesme parlaması
    const fl = Math.max(0, 1 - (t - s.t0) / 0.1);
    if (fl > 0 && s.t0 > 0) { ctx.fillStyle = U.rgba('#F6EEDF', fl * 0.1); ctx.fillRect(0, 0, W, H); }
    // açılış/kapanış kararması
    if (t < 0.25) { ctx.fillStyle = U.rgba('#05070C', 1 - U.ramp(t, 0, 0.25, E.outCubic)); ctx.fillRect(0, 0, W, H); }
    if (t > 61.3) { ctx.fillStyle = U.rgba('#05070C', U.ramp(t, 61.3, 61.6, E.inCubic)); ctx.fillRect(0, 0, W, H); }
  }

  G.FILM = { init, renderFrame, W, H, ctx, shots: SH };
})(window);
