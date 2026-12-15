/* Mekânlar. Hepsi 1080x1920 dünya koordinatında, kenarlardan taşarak çizilir
   (kamera kayarken boşluk görünmesin). */
(function (G) {
  'use strict';
  const U = G.U, P = G.STYLE.PAL;
  const M = 320; // taşma payı

  function glow(ctx, x, y, r, color, a0) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, U.rgba(color, a0));
    g.addColorStop(0.45, U.rgba(color, a0 * 0.4));
    g.addColorStop(1, U.rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function wallWash(ctx, x, y, w, h, top, bot) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }

  function frame(ctx, x, y, w, h, c1, c2) {
    U.roundRect(ctx, x, y, w, h, 6); ctx.fillStyle = c1; ctx.fill();
    U.roundRect(ctx, x + 14, y + 14, w - 28, h - 28, 3); ctx.fillStyle = c2; ctx.fill();
  }

  // ---------- 1. GİRİŞ KORİDORU (anne & emre) ----------
  function hall(ctx, t) {
    wallWash(ctx, -M, -M, 1080 + M * 2, 1500 + M, '#22304A', '#16202F');
    // duvar kâğıdı şeritleri
    for (let x = -M; x < 1080 + M; x += 58) {
      ctx.fillStyle = U.rgba('#4A5C72', 0.055); ctx.fillRect(x, -M, 24, 1500 + M);
    }
    ctx.fillStyle = U.rgba('#0A0E16', 0.18); ctx.fillRect(-M, 1090, 1080 + M * 2, 80);
    // lambri
    ctx.fillStyle = '#17212F'; ctx.fillRect(-M, 1180, 1080 + M * 2, 420);
    ctx.fillStyle = U.rgba('#4A5C72', 0.55); ctx.fillRect(-M, 1168, 1080 + M * 2, 10);
    for (let x = -M; x < 1080 + M; x += 150) {
      ctx.fillStyle = U.rgba('#0C121C', 0.5); ctx.fillRect(x, 1200, 5, 380);
    }
    // kapı (sol)
    ctx.fillStyle = '#121A26'; ctx.fillRect(-120, 300, 470, 1300);
    ctx.fillStyle = '#263548'; ctx.fillRect(-100, 320, 430, 1270);
    ctx.fillStyle = U.rgba('#0D131D', 0.55);
    ctx.fillRect(-60, 380, 340, 440); ctx.fillRect(-60, 880, 340, 560);
    U.ellipse(ctx, 296, 1010, 15, 15, 0); ctx.fillStyle = P.amberLt; ctx.fill();
    // duvar lambası
    ctx.fillStyle = '#2E3C4E';
    ctx.beginPath(); ctx.moveTo(760, 430); ctx.lineTo(900, 430); ctx.lineTo(936, 560); ctx.lineTo(724, 560); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.amberHi; ctx.fillRect(728, 552, 204, 12);
    glow(ctx, 830, 600, 760, P.amberLt, 0.5);
    glow(ctx, 830, 640, 380, P.amberHi, 0.3);
    // askılık + palto
    ctx.fillStyle = '#3A4A5E'; ctx.fillRect(700, 760, 300, 16);
    [760, 860, 960].forEach(x => { ctx.fillRect(x - 5, 776, 10, 34); });
    U.curve(ctx, [[922, 800], [876, 980], [888, 1280], [986, 1306], [1012, 980], [986, 800]], true, 0.55);
    ctx.fillStyle = '#2F4150'; ctx.fill();
    U.curve(ctx, [[952, 806], [938, 1000], [950, 1298], [1004, 1306], [1010, 980], [986, 802]], true, 0.55);
    ctx.fillStyle = U.rgba('#1C2B38', 0.6); ctx.fill();
    // çerçeveli fotoğraf
    frame(ctx, 470, 520, 170, 210, '#5C4A33', '#2C3A4C');
    ctx.fillStyle = U.rgba(P.amberLt, 0.35);
    U.ellipse(ctx, 555, 600, 30, 34, 0); ctx.fill();
    ctx.fillRect(500, 640, 110, 70);
    // zemin
    ctx.fillStyle = '#0E151F'; ctx.fillRect(-M, 1580, 1080 + M * 2, 700);
    // yolluk halı
    ctx.fillStyle = '#7A3A2C'; ctx.fillRect(-60, 1640, 1200, 420);
    ctx.fillStyle = U.rgba('#D8A05E', 0.35);
    ctx.fillRect(-60, 1668, 1200, 8); ctx.fillRect(-60, 2010, 1200, 8);
    for (let x = -40; x < 1140; x += 120) {
      ctx.beginPath(); ctx.moveTo(x, 1800); ctx.lineTo(x + 36, 1760); ctx.lineTo(x + 72, 1800);
      ctx.lineTo(x + 36, 1840); ctx.closePath();
      ctx.fillStyle = U.rgba('#E4B870', 0.28); ctx.fill();
    }
    // ayakkabılık
    ctx.fillStyle = '#1B2534'; ctx.fillRect(840, 1430, 340, 200);
    ctx.fillStyle = U.rgba('#38485C', 0.8); ctx.fillRect(840, 1430, 340, 12); ctx.fillRect(840, 1530, 340, 10);
    [890, 1000, 1110].forEach((x, i) => {
      U.ellipse(ctx, x, 1510, 40, 16, -0.1); ctx.fillStyle = ['#3C2A22', '#24303F', '#53392C'][i]; ctx.fill();
    });
    glow(ctx, 540, 1700, 900, '#0A0E16', 0.5);
  }

  // ---------- 2. MASA / ODA (ela) ----------
  function room(ctx, t) {
    wallWash(ctx, -M, -M, 1080 + M * 2, 1420 + M, '#1E2C42', '#141E2D');
    // pencere
    ctx.fillStyle = '#2B3A52'; ctx.fillRect(560, 180, 640, 760);
    ctx.fillStyle = '#101A2B'; ctx.fillRect(584, 204, 592, 712);
    const rnd = U.mulberry32(5);
    for (let i = 0; i < 46; i++) {
      const x = 600 + rnd() * 560, y = 520 + rnd() * 380;
      ctx.fillStyle = U.rgba(i % 5 ? P.amberLt : P.tealLt, 0.22 + rnd() * 0.5);
      ctx.fillRect(x, y, 7 + rnd() * 9, 5 + rnd() * 7);
    }
    ctx.fillStyle = U.rgba('#1A2740', 0.9);
    ctx.fillRect(584, 540, 592, 10); ctx.fillRect(872, 204, 10, 712);
    ctx.fillStyle = '#2B3A52'; ctx.fillRect(540, 150, 680, 34);
    // perde
    U.curve(ctx, [[1120, 140], [1210, 520], [1180, 980], [1250, 990], [1270, 140]], true, 0.5);
    ctx.fillStyle = '#44304A'; ctx.fill();
    // raf + kitaplar
    ctx.fillStyle = '#4A3A28'; ctx.fillRect(-120, 660, 500, 20);
    for (let i = 0; i < 9; i++) {
      const h = 110 + ((i * 37) % 60), w = 34 + ((i * 23) % 18);
      ctx.fillStyle = ['#7A3A2C', '#2D6A62', '#B8863A', '#4A3B6B', '#8E4350'][i % 5];
      ctx.fillRect(-100 + i * (w + 10), 660 - h, w, h);
    }
    // masa lambası
    ctx.fillStyle = '#2E3C4E';
    ctx.beginPath(); ctx.moveTo(130, 700); ctx.lineTo(310, 700); ctx.lineTo(346, 860); ctx.lineTo(94, 860); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.amberHi; ctx.fillRect(98, 852, 244, 12);
    ctx.fillStyle = '#2E3C4E'; ctx.fillRect(208, 860, 18, 420);
    glow(ctx, 220, 920, 820, P.amberLt, 0.55);
    glow(ctx, 220, 980, 420, P.amberHi, 0.3);
  }

  // masa yüzeyi (karakterlerin ÖNÜNE çizilir)
  function table(ctx) {
    ctx.fillStyle = '#6A4A30'; ctx.fillRect(-M, 1280, 1080 + M * 2, 60);
    ctx.fillStyle = '#4E351F'; ctx.fillRect(-M, 1340, 1080 + M * 2, 900);
    ctx.fillStyle = U.rgba(P.amberHi, 0.12); ctx.fillRect(-M, 1280, 1080 + M * 2, 22);
    ctx.fillStyle = U.rgba('#000', 0.3); ctx.fillRect(-M, 1340, 1080 + M * 2, 40);
  }

  // açık kitap (masanın üstünde, ayrı çizilir)
  function book(ctx, x, y, s, textAlpha, lineCount) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = U.rgba('#000', 0.35);
    U.ellipse(ctx, 0, 40, 330, 60, 0); ctx.fill();
    [-1, 1].forEach(k => {
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.lineTo(k * 322, -92);
      ctx.quadraticCurveTo(k * 346, 0, k * 310, 78);
      ctx.quadraticCurveTo(k * 160, 108, 0, 40);
      ctx.closePath();
      ctx.fillStyle = k < 0 ? '#E6D9BC' : '#F4E9D2'; ctx.fill();
    });
    ctx.strokeStyle = U.rgba('#8A7452', 0.7); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, 40); ctx.stroke();
    ctx.fillStyle = U.rgba('#8A7452', 0.22);
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.quadraticCurveTo(-28, 0, 0, 40);
    ctx.quadraticCurveTo(28, 0, 0, -46); ctx.fill();
    const n = lineCount == null ? 7 : lineCount;
    for (let i = 0; i < n; i++) {
      const a = U.clamp((textAlpha || 1) * 1.6 - i * 0.12, 0, 1);
      ctx.fillStyle = U.rgba('#4A3B2A', 0.5 * a);
      ctx.fillRect(-296 + i * 3, -66 + i * 17, 262 - i * 7, 5);
      ctx.fillRect(40 + i * 3, -62 + i * 17, 258 - i * 9, 5);
    }
    ctx.restore();
  }

  // ---------- 3. TELEFON EKRANI ----------
  function phone(ctx, t, hi) {
    ctx.fillStyle = '#0B0F18'; ctx.fillRect(-M, -M, 1080 + M * 2, 1920 + M * 2);
    glow(ctx, 540, 900, 1000, '#2E4866', 0.4);
    U.roundRect(ctx, 150, 240, 780, 1500, 76);
    ctx.fillStyle = '#1B2432'; ctx.fill();
    U.roundRect(ctx, 174, 264, 732, 1452, 60);
    ctx.fillStyle = '#F2EADA'; ctx.fill();
    ctx.save();
    U.roundRect(ctx, 174, 264, 732, 1452, 60); ctx.clip();
    ctx.fillStyle = '#E4D9C4'; ctx.fillRect(174, 264, 732, 150);
    ctx.fillStyle = '#2A3242'; ctx.font = '600 44px InterV, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('Son Aramalar', 216, 372);
    const rows = [
      ['Kargo', 'bugün  ·  14:20', false],
      ['Mert', 'dün  ·  22:05', false],
      ['Dede', 'son arama: 11 ay önce', true],
      ['Berk', '2 gün önce', false],
      ['Anne', '3 gün önce', false]
    ];
    rows.forEach((r, i) => {
      const y = 460 + i * 232;
      if (r[2]) { ctx.fillStyle = U.rgba(P.amber, 0.12 + 0.1 * (hi || 0)); ctx.fillRect(174, y - 60, 732, 212); }
      U.ellipse(ctx, 268, y + 42, 56, 56, 0);
      ctx.fillStyle = r[2] ? P.rust : '#C3B79E'; ctx.fill();
      ctx.fillStyle = '#F2EADA'; ctx.font = '700 46px InterV, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(r[0][0], 268, y + 60);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#20283A'; ctx.font = '600 48px InterV, sans-serif';
      ctx.fillText(r[0], 356, y + 32);
      ctx.fillStyle = r[2] ? P.rust : '#7A6F5C'; ctx.font = '500 36px InterV, sans-serif';
      ctx.fillText(r[1], 356, y + 92);
      ctx.fillStyle = U.rgba('#9A8E78', 0.5); ctx.fillRect(356, y + 148, 500, 2);
    });
    ctx.restore();
  }

  // ---------- 4. SAHANLIK (dedenin kapısı) ----------
  function landing(ctx, t, open) {
    wallWash(ctx, -M, -M, 1080 + M * 2, 1560 + M, '#1D2A28', '#121B1C');
    // fayans duvar alt
    ctx.fillStyle = '#17211F'; ctx.fillRect(-M, 1080, 1080 + M * 2, 560);
    ctx.strokeStyle = U.rgba('#3E524C', 0.5); ctx.lineWidth = 3;
    for (let y = 1080; y < 1640; y += 90) { ctx.beginPath(); ctx.moveTo(-M, y); ctx.lineTo(1080 + M, y); ctx.stroke(); }
    // kapı kasası
    ctx.fillStyle = '#0E1517'; ctx.fillRect(170, 200, 760, 1420);
    ctx.fillStyle = '#5A3A28'; ctx.fillRect(196, 226, 708, 1394);
    if (!open) {
      ctx.fillStyle = '#6B452F'; ctx.fillRect(210, 240, 680, 1366);
      ctx.fillStyle = U.rgba('#3A2518', 0.6);
      ctx.fillRect(262, 310, 576, 470); ctx.fillRect(262, 850, 576, 660);
      ctx.fillStyle = U.rgba('#D9B070', 0.9);
      U.ellipse(ctx, 836, 980, 20, 20, 0); ctx.fill();
      ctx.fillRect(610, 300, 160, 60);
      ctx.fillStyle = '#2A1C12'; ctx.font = '700 46px InterV, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('12', 690, 346);
    } else {
      // açık kapı: içeriden sıcak ışık
      ctx.fillStyle = '#2A1A12'; ctx.fillRect(210, 240, 680, 1366);
      const g = ctx.createLinearGradient(210, 0, 890, 0);
      g.addColorStop(0, U.rgba(P.amberHi, 0.1));
      g.addColorStop(0.55, U.rgba(P.amberLt, 0.85));
      g.addColorStop(1, U.rgba(P.amber, 0.5));
      ctx.fillStyle = g; ctx.fillRect(240, 240, 650, 1366);
      ctx.fillStyle = '#6B452F'; ctx.fillRect(196, 226, 70, 1394);
      glow(ctx, 560, 900, 980, P.amberLt, 0.55);
    }
    // zil
    ctx.fillStyle = '#2B3836'; U.roundRect(ctx, 952, 900, 64, 104, 14); ctx.fill();
    U.ellipse(ctx, 984, 952, 22, 22, 0);
    ctx.fillStyle = U.rgba(P.amberHi, 0.9); ctx.fill();
    // otomat ışığı
    ctx.fillStyle = '#2B3836'; U.roundRect(ctx, 40, 520, 110, 150, 16); ctx.fill();
    ctx.fillStyle = U.rgba('#BFE2C8', 0.85); U.roundRect(ctx, 56, 540, 78, 110, 10); ctx.fill();
    glow(ctx, 96, 600, 620, '#9FD8B4', 0.3);
    // paspas + zemin
    ctx.fillStyle = '#0C1214'; ctx.fillRect(-M, 1620, 1080 + M * 2, 600);
    ctx.fillStyle = '#4A3A26'; ctx.fillRect(240, 1660, 620, 170);
    ctx.strokeStyle = U.rgba('#1A1308', 0.5); ctx.lineWidth = 6;
    for (let x = 260; x < 860; x += 40) { ctx.beginPath(); ctx.moveTo(x, 1660); ctx.lineTo(x, 1830); ctx.stroke(); }
    // merdiven korkuluğu (önde)
    ctx.fillStyle = '#17211F';
    ctx.fillRect(-M, 1840, 1080 + M * 2, 400);
    ctx.fillStyle = '#2B3836';
    for (let x = -60; x < 1200; x += 130) { ctx.fillRect(x, 1500, 16, 420); }
    ctx.fillRect(-M, 1470, 1080 + M * 2, 26);
  }

  // ---------- 5. KART ZEMİNİ ----------
  function card(ctx, t, warm) {
    ctx.fillStyle = '#0D121C'; ctx.fillRect(-M, -M, 1080 + M * 2, 1920 + M * 2);
    glow(ctx, 540, 1040, 1100, P.amberLt, 0.16 + 0.12 * (warm || 0));
  }

  // ---------- 6. SAYFA EKLEMESİ (hadis metni) ----------
  function pageInsert(ctx, t) {
    const g = ctx.createLinearGradient(0, -M, 0, 1920 + M);
    g.addColorStop(0, '#F0E3C6'); g.addColorStop(0.55, '#E7D8B8'); g.addColorStop(1, '#D6C49F');
    ctx.fillStyle = g; ctx.fillRect(-M, -M, 1080 + M * 2, 1920 + M * 2);
    // cilt payı (sol)
    const gg = ctx.createLinearGradient(-M, 0, 180, 0);
    gg.addColorStop(0, U.rgba('#4A3B2A', 0.55)); gg.addColorStop(1, U.rgba('#4A3B2A', 0));
    ctx.fillStyle = gg; ctx.fillRect(-M, -M, 180 + M, 1920 + M * 2);
    // sayfa kıvrımı (sağ)
    const gr = ctx.createLinearGradient(1080 + M, 0, 860, 0);
    gr.addColorStop(0, U.rgba('#6A5536', 0.4)); gr.addColorStop(1, U.rgba('#6A5536', 0));
    ctx.fillStyle = gr; ctx.fillRect(860, -M, 220 + M, 1920 + M * 2);
    // üst ve alt paragraf çizgileri
    ctx.fillStyle = U.rgba('#4A3B2A', 0.3);
    for (let i = 0; i < 6; i++) ctx.fillRect(210, 300 + i * 46, 620 - (i % 3) * 90, 7);
    for (let i = 0; i < 7; i++) ctx.fillRect(210, 1430 + i * 46, 640 - (i % 4) * 70, 7);
    // başlık
    ctx.fillStyle = U.rgba('#7A2E22', 0.85);
    ctx.fillRect(210, 232, 300, 10);
    // kenar notu: elle çizilmiş daire içinde 34
    ctx.save();
    ctx.translate(936, 1300); ctx.rotate(-0.12);
    ctx.strokeStyle = U.rgba('#2E4866', 0.75); ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(0, 0, 54, 44, 0.2, 0.4, 6.0); ctx.stroke();
    ctx.font = '600 56px Caveat, InterV, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = U.rgba('#2E4866', 0.9); ctx.fillText('34', 0, 20);
    ctx.restore();
    // lamba ışığı
    glow(ctx, 160, 180, 1500, '#FFE9B8', 0.5);
    glow(ctx, 900, 1860, 1100, '#3A2A16', 0.5);
  }
  G.SETS = { hall, room, table, phone, landing, card, book, pageInsert, glow };
})(window);
