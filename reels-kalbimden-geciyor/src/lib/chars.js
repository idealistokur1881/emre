/* Karakter kuklaları: katmanlı düz vektör, kesik kâğıt hissi.
   Yerel birim: kafa merkezi (0,0), kafa yarıçapı ~100, gövde y=640'a kadar. */
(function (G) {
  'use strict';
  const U = G.U, P = G.STYLE.PAL;

  const CAST = {
    emre: {
      skin: P.skin, skinSh: P.skinSh, hair: '#2B2229', hair2: '#3C3038',
      style: 'emre', top: '#5C6672', top2: '#434C57', trim: '#7B8694',
      stubble: true, headR: [96, 112], shoulder: 172, neck: 40
    },
    anne: {
      skin: '#EDBC95', skinSh: '#CE9070', hair: '#3A2A2B', hair2: '#4B383A',
      style: 'anne', top: '#8E4350', top2: '#6E3340', trim: '#E7DCC6',
      headR: [92, 108], shoulder: 158, neck: 35
    },
    ela: {
      skin: '#F0C49E', skinSh: '#D09B77', hair: '#33262A', hair2: '#453339',
      style: 'ela', top: '#2D6A62', top2: '#23524C', trim: '#E7DCC6',
      headR: [88, 102], shoulder: 142, neck: 32
    },
    dede: {
      skin: '#E3B994', skinSh: '#C2916E', hair: '#D8D1C6', hair2: '#BDB5A9',
      style: 'dede', top: '#A98A5B', top2: '#8A6F46', trim: '#E7DCC6',
      beard: true, headR: [98, 112], shoulder: 178, neck: 42
    }
  };

  const DEF = {
    mouth: 0, shape: 'A', blink: 0, brow: 0, furrow: 0,
    gx: 0, gy: 0, smile: 0, turn: 0, tilt: 0,
    lean: 0, breathe: 0, armL: 0, armR: 0, shrug: 0, flip: false,
    key: 1, warm: 0.5 // ışık yönü/sıcaklığı
  };

  // --- ağız ---
  function mouth(ctx, c, s) {
    const o = U.clamp(s.mouth, 0, 1);
    let w, h;
    switch (s.shape) {
      case 'O': w = 20 + o * 12; h = 6 + o * 26; break;
      case 'E': w = 34 + o * 16; h = 3 + o * 13; break;
      case 'M': w = 26; h = 2 + o * 3; break;
      default:  w = 26 + o * 10; h = 3 + o * 22;
    }
    const y = 54, sm = s.smile * 7;
    ctx.save();
    ctx.translate(s.gx * 0.25, 0);
    if (h < 6) {
      // kapalı: eğri çizgi
      ctx.beginPath();
      ctx.moveTo(-w / 2, y - sm * 0.4);
      ctx.quadraticCurveTo(0, y + 5 + sm, w / 2, y - sm * 0.4);
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.strokeStyle = U.mix(c.skinSh, '#3A1F18', 0.6); ctx.stroke();
    } else {
      U.ellipse(ctx, 0, y + h * 0.18, w / 2, h / 2, 0);
      ctx.fillStyle = '#4A2119'; ctx.fill();
      // üst diş hattı
      ctx.save(); ctx.clip();
      ctx.fillStyle = U.rgba('#F7F1E6', 0.9);
      ctx.fillRect(-w, y - h / 2 + h * 0.18, w * 2, h * 0.26);
      ctx.restore();
      // alt dudak
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 2, y + h * 0.42);
      ctx.quadraticCurveTo(0, y + h * 0.42 + 9, w / 2 + 2, y + h * 0.42);
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.strokeStyle = U.rgba(c.skinSh, 0.85); ctx.stroke();
    }
    ctx.restore();
  }

  // --- göz ---
  function eye(ctx, c, s, side) {
    const x = side * 40 + s.turn * 16;
    const y = 2;
    const open = 1 - U.clamp(s.blink, 0, 1);
    const w = 24, h = 15 * open + 1.5;
    ctx.save();
    ctx.translate(x, y);
    // göz çukuru gölgesi
    U.ellipse(ctx, 0, -1, w * 0.95, h * 0.95 + 3, 0);
    ctx.fillStyle = U.rgba(c.skinSh, 0.35); ctx.fill();
    // ak
    U.ellipse(ctx, 0, 0, w, h, 0);
    ctx.fillStyle = '#F4EDE2'; ctx.fill();
    ctx.save(); ctx.clip();
    // iris
    const ix = U.clamp(s.gx, -1, 1) * 8, iy = U.clamp(s.gy, -1, 1) * 5;
    U.ellipse(ctx, ix, iy + 1, 9.5, 9.5, 0);
    ctx.fillStyle = '#2E2520'; ctx.fill();
    U.ellipse(ctx, ix - 3, iy - 2.5, 3, 3, 0);
    ctx.fillStyle = U.rgba('#FFFFFF', 0.85); ctx.fill();
    // üst kapak gölgesi
    ctx.fillStyle = U.rgba(c.skinSh, 0.55);
    ctx.fillRect(-w, -h - 1, w * 2, h * 0.55);
    ctx.restore();
    // kapak çizgisi
    ctx.beginPath();
    ctx.moveTo(-w, -h * 0.25);
    ctx.quadraticCurveTo(0, -h - 3, w, -h * 0.25);
    ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.strokeStyle = U.mix(c.skinSh, '#2A1812', 0.7); ctx.stroke();
    ctx.restore();
  }

  function brow(ctx, c, s, side) {
    const x = side * 41 + s.turn * 17;
    const lift = -s.brow * 10 + s.furrow * 5;
    const ang = side * (s.furrow * 0.22 - s.brow * 0.05);
    ctx.save();
    ctx.translate(x, -26 + lift); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-17, 2); ctx.quadraticCurveTo(0, -5, 17, 1);
    ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.strokeStyle = c.hair; ctx.stroke();
    ctx.restore();
  }

  // --- saç ---
  function hairBack(ctx, c, s) {
    const [rx, ry] = c.headR;
    switch (c.style) {
      case 'anne': {
        U.ellipse(ctx, 0, -6, rx * 1.1, ry * 1.08, 0);
        ctx.fillStyle = c.hair2; ctx.fill();
        U.ellipse(ctx, -rx * 1.18 + s.turn * 10, -ry * 0.62, 40, 46, -0.3); // topuz
        ctx.fillStyle = c.hair; ctx.fill();
        break;
      }
      case 'ela': {
        U.ellipse(ctx, 0, -8, rx * 1.08, ry * 1.06, 0);
        ctx.fillStyle = c.hair2; ctx.fill();
        // at kuyruğu
        ctx.save();
        U.curve(ctx, [[rx * 0.78, -ry * 0.55], [rx * 1.55, -ry * 0.05], [rx * 1.48, ry * 1.1], [rx * 0.82, ry * 1.55], [rx * 0.6, ry * 0.6]], true, 0.6);
        ctx.fillStyle = c.hair; ctx.fill();
        ctx.restore();
        break;
      }
      case 'dede':
        U.ellipse(ctx, 0, 6, rx * 1.02, ry * 0.98, 0);
        ctx.fillStyle = c.hair2; ctx.fill();
        break;
      default: // kısa kesim: sadece tepede ince bir hat, yanlardan taşmaz
        U.ellipse(ctx, 0, -16, rx * 1.015, ry * 0.95, 0);
        ctx.fillStyle = c.hair2; ctx.fill();
    }
  }

  function hairFront(ctx, c, s) {
    const [rx, ry] = c.headR;
    const t = s.turn * 12;
    ctx.save();
    switch (c.style) {
      case 'emre': {
        const t2 = s.turn * 4; // saç kafadan kaymasın (boşluk açılıyordu)
        // kısa, yana taranmış kesim: taç + doğal saç çizgisi (boşluk bırakmaz)
        ctx.beginPath();
        ctx.moveTo(-rx * 1.06 + t2, -ry * 0.10);
        ctx.bezierCurveTo(-rx * 1.34 + t2, -ry * 1.30, rx * 0.55 + t2, -ry * 1.75, rx * 1.06 + t2, -ry * 0.30);
        ctx.bezierCurveTo(rx * 0.76 + t2, -ry * 0.46, rx * 0.34 + t2, -ry * 0.38, -rx * 0.05 + t2, -ry * 0.63);
        ctx.bezierCurveTo(-rx * 0.46 + t2, -ry * 0.80, -rx * 0.84 + t2, -ry * 0.56, -rx * 1.06 + t2, -ry * 0.10);
        ctx.closePath();
        ctx.fillStyle = c.hair; ctx.fill();
        // favori
        ctx.beginPath();
        ctx.moveTo(-rx * 1.00 + t2, -ry * 0.26);
        ctx.quadraticCurveTo(-rx * 0.97 + t2, ry * 0.02, -rx * 0.86 + t2, ry * 0.06);
        ctx.quadraticCurveTo(-rx * 0.90 + t2, -ry * 0.16, -rx * 0.86 + t2, -ry * 0.34);
        ctx.closePath();
        ctx.fillStyle = U.rgba(c.hair, 0.85); ctx.fill();
        break;
      }
      case 'anne':
        U.curve(ctx, [
          [-rx * 1.04 + t, -ry * 0.1], [-rx * 0.95 + t, -ry * 0.8], [-rx * 0.1 + t, -ry * 1.1],
          [rx * 0.8 + t, -ry * 0.8], [rx * 1.0 + t, -ry * 0.05], [rx * 0.86 + t, -ry * 0.42],
          [rx * 0.1 + t, -ry * 0.74], [-rx * 0.62 + t, -ry * 0.58], [-rx * 0.86 + t, -ry * 0.22]
        ], true, 0.6);
        ctx.fillStyle = c.hair; ctx.fill();
        break;
      case 'ela':
        U.curve(ctx, [
          [-rx * 1.03 + t, -ry * 0.12], [-rx * 0.9 + t, -ry * 0.88], [0 + t, -ry * 1.12],
          [rx * 0.9 + t, -ry * 0.82], [rx * 1.02 + t, -ry * 0.12], [rx * 0.55 + t, -ry * 0.46],
          [-rx * 0.1 + t, -ry * 0.3], [-rx * 0.7 + t, -ry * 0.5]
        ], true, 0.6);
        ctx.fillStyle = c.hair; ctx.fill();
        break;
      case 'dede':
        // yanlarda beyaz saç
        ctx.beginPath();
        ctx.ellipse(-rx * 0.86 + t, -ry * 0.1, rx * 0.3, ry * 0.42, 0.1, 0, 6.2832);
        ctx.ellipse(rx * 0.86 + t, -ry * 0.1, rx * 0.3, ry * 0.42, -0.1, 0, 6.2832);
        ctx.fillStyle = c.hair; ctx.fill();
        U.curve(ctx, [
          [-rx * 0.98 + t, -ry * 0.42], [-rx * 0.6 + t, -ry * 0.92], [0 + t, -ry * 1.0],
          [rx * 0.62 + t, -ry * 0.9], [rx * 0.98 + t, -ry * 0.4], [rx * 0.6 + t, -ry * 0.66],
          [0 + t, -ry * 0.72], [-rx * 0.6 + t, -ry * 0.66]
        ], true, 0.6);
        ctx.fillStyle = c.hair; ctx.fill();
        break;
    }
    ctx.restore();
  }

  function face(ctx, c, s) {
    const [rx, ry] = c.headR;
    // kafa
    U.curve(ctx, [
      [-rx, -ry * 0.35], [-rx * 0.92, -ry * 0.88], [0, -ry * 1.05], [rx * 0.92, -ry * 0.88],
      [rx, -ry * 0.35], [rx * 0.9, ry * 0.3], [rx * 0.48, ry * 0.86], [0, ry * 1.0],
      [-rx * 0.48, ry * 0.86], [-rx * 0.9, ry * 0.3]
    ], true, 0.55);
    ctx.fillStyle = c.skin; ctx.fill();
    // yan gölge (clip içinde)
    ctx.save(); ctx.clip();
    const sgn = s.key >= 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(sgn * rx * 0.28, -ry * 1.3);
    ctx.quadraticCurveTo(sgn * rx * 0.62, 0, sgn * rx * 0.34, ry * 1.3);
    ctx.lineTo(sgn * rx * 2, ry * 1.3); ctx.lineTo(sgn * rx * 2, -ry * 1.3);
    ctx.closePath();
    ctx.fillStyle = U.rgba(c.skinSh, 0.42); ctx.fill();
    // sıcak kenar ışığı
    ctx.beginPath();
    ctx.moveTo(-sgn * rx * 0.72, -ry * 1.3);
    ctx.quadraticCurveTo(-sgn * rx * 1.02, 0, -sgn * rx * 0.66, ry * 1.3);
    ctx.lineTo(-sgn * rx * 2, ry * 1.3); ctx.lineTo(-sgn * rx * 2, -ry * 1.3);
    ctx.closePath();
    ctx.fillStyle = U.rgba(P.amberHi, 0.26); ctx.fill();
    // kulak altı / çene gölgesi
    if (c.stubble) {
      ctx.beginPath();
      ctx.moveTo(-rx * 0.82, ry * 0.18);
      ctx.quadraticCurveTo(0, ry * 1.25, rx * 0.82, ry * 0.18);
      ctx.quadraticCurveTo(0, ry * 0.82, -rx * 0.82, ry * 0.18);
      ctx.fillStyle = U.rgba('#3A3038', 0.22); ctx.fill();
    }
    ctx.restore();
    // kulaklar
    [-1, 1].forEach(k => {
      U.ellipse(ctx, k * rx * 0.97 + s.turn * 8, ry * 0.08, 13, 21, 0);
      ctx.fillStyle = c.skin; ctx.fill();
      U.ellipse(ctx, k * rx * 0.97 + s.turn * 8, ry * 0.08, 6, 11, 0);
      ctx.fillStyle = U.rgba(c.skinSh, 0.5); ctx.fill();
    });
    // burun
    ctx.save();
    ctx.translate(s.turn * 20, 0);
    ctx.beginPath();
    ctx.moveTo(-5, 10); ctx.quadraticCurveTo(-2, 34, 7, 36);
    ctx.quadraticCurveTo(0, 41, -7, 36);
    ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = U.rgba(c.skinSh, 0.9); ctx.stroke();
    ctx.restore();
    // yaş çizgileri
    if (c.style === 'dede') {
      ctx.strokeStyle = U.rgba(c.skinSh, 0.5); ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      [-1, 1].forEach(k => {
        ctx.beginPath();
        ctx.moveTo(k * 58, 6); ctx.quadraticCurveTo(k * 70, 16, k * 62, 28); ctx.stroke();
      });
      ctx.beginPath(); ctx.moveTo(-28, -46); ctx.quadraticCurveTo(0, -52, 28, -46); ctx.stroke();
    }
    eye(ctx, c, s, -1); eye(ctx, c, s, 1);
    brow(ctx, c, s, -1); brow(ctx, c, s, 1);
    mouth(ctx, c, s);
    // sakal
    if (c.beard) {
      ctx.save();
      U.curve(ctx, [
        [-rx * 0.86, ry * 0.02], [-rx * 0.74, ry * 0.78], [0, ry * 1.28], [rx * 0.74, ry * 0.78],
        [rx * 0.86, ry * 0.02], [rx * 0.6, ry * 0.42], [0, ry * 0.3], [-rx * 0.6, ry * 0.42]
      ], true, 0.6);
      ctx.fillStyle = c.hair; ctx.fill();
      // bıyık
      U.ellipse(ctx, 0, 40, 34, 11, 0);
      ctx.fillStyle = c.hair; ctx.fill();
      ctx.restore();
      // ağzı tekrar üstüne bas (sakalın altında kalmasın)
      ctx.save(); ctx.translate(0, 6); mouth(ctx, c, s); ctx.restore();
    }
    hairFront(ctx, c, s);
  }

  function torso(ctx, c, s) {
    const sh = c.shoulder, chin = c.headR[1] * 0.92;
    // boyun
    ctx.beginPath();
    ctx.moveTo(-c.neck, chin - 24); ctx.lineTo(-c.neck * 0.94, chin + 62);
    ctx.lineTo(c.neck * 0.94, chin + 62); ctx.lineTo(c.neck, chin - 24);
    ctx.closePath();
    ctx.fillStyle = U.mix(c.skin, '#000', 0.22); ctx.fill();
    // gövde silüeti: omuz eğimli, bele doğru hafif daralan
    const top = chin + 48, bot = 760;
    U.curve(ctx, [
      [-sh * 0.34, top - 16], [-sh * 0.82, top + 18], [-sh, top + 96],
      [-sh * 0.93, top + 330], [-sh * 0.9, bot],
      [sh * 0.9, bot], [sh * 0.93, top + 330],
      [sh, top + 96], [sh * 0.82, top + 18], [sh * 0.34, top - 16]
    ], true, 0.42);
    ctx.fillStyle = c.top; ctx.fill();
    ctx.save(); ctx.clip();
    const sgn = s.key >= 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(sgn * sh * 0.06, top - 60);
    ctx.quadraticCurveTo(sgn * sh * 0.5, top + 300, sgn * sh * 0.2, bot + 40);
    ctx.lineTo(sgn * sh * 2.4, bot + 40); ctx.lineTo(sgn * sh * 2.4, top - 60);
    ctx.closePath();
    ctx.fillStyle = U.rgba(c.top2, 0.8); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-sgn * sh * 0.72, top - 80);
    ctx.quadraticCurveTo(-sgn * sh * 1.06, top + 300, -sgn * sh * 0.8, bot + 40);
    ctx.lineTo(-sgn * sh * 2.4, bot + 40); ctx.lineTo(-sgn * sh * 2.4, top - 80);
    ctx.closePath();
    ctx.fillStyle = U.rgba(P.amberHi, 0.2); ctx.fill();
    if (c.style === 'emre') {
      // kapüşon
      ctx.beginPath();
      ctx.moveTo(-sh * 0.62, top - 4);
      ctx.quadraticCurveTo(0, top + 104, sh * 0.62, top - 4);
      ctx.quadraticCurveTo(0, top - 44, -sh * 0.62, top - 4);
      ctx.fillStyle = U.rgba(c.top2, 0.95); ctx.fill();
      ctx.strokeStyle = U.rgba(c.trim, 0.8); ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-24, top + 36); ctx.quadraticCurveTo(-16, top + 130, -20, top + 182); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, top + 38); ctx.quadraticCurveTo(32, top + 132, 28, top + 188); ctx.stroke();
      // kanguru cebi
      ctx.strokeStyle = U.rgba('#000', 0.14); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-sh * 0.62, top + 330); ctx.quadraticCurveTo(0, top + 300, sh * 0.62, top + 330); ctx.stroke();
    } else if (c.style === 'anne') {
      // hırka yakası + içteki krem bluz
      ctx.beginPath();
      ctx.moveTo(-46, top - 24); ctx.quadraticCurveTo(0, top + 128, 46, top - 24);
      ctx.quadraticCurveTo(0, top + 18, -46, top - 24);
      ctx.fillStyle = c.trim; ctx.fill();
      ctx.fillStyle = U.rgba(c.top2, 0.9);
      [-1, 1].forEach(k => {
        ctx.beginPath();
        ctx.moveTo(k * 40, top - 26);
        ctx.quadraticCurveTo(k * 16, top + 150, k * 48, bot);
        ctx.lineTo(k * sh * 1.1, bot); ctx.lineTo(k * sh * 1.1, top - 26);
        ctx.closePath(); ctx.fill();
      });
    } else if (c.style === 'dede') {
      // gömlek yakası + yelek
      ctx.fillStyle = c.trim;
      ctx.beginPath();
      ctx.moveTo(-34, top - 26); ctx.lineTo(34, top - 26);
      ctx.lineTo(24, bot); ctx.lineTo(-24, bot); ctx.closePath(); ctx.fill();
      ctx.fillStyle = U.rgba('#4A3A28', 0.75);
      for (let i = 0; i < 4; i++) { U.ellipse(ctx, 0, top + 120 + i * 130, 7, 7, 0); ctx.fill(); }
      ctx.strokeStyle = U.rgba(c.top2, 0.65); ctx.lineWidth = 4;
      [-1, 1].forEach(k => {
        ctx.beginPath(); ctx.moveTo(k * 36, top - 22); ctx.quadraticCurveTo(k * 54, top + 60, k * 44, bot); ctx.stroke();
      });
    } else if (c.style === 'ela') {
      ctx.strokeStyle = U.rgba(c.trim, 0.45); ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-44, top - 20); ctx.quadraticCurveTo(0, top + 54, 44, top - 20); ctx.stroke();
    }
    ctx.restore();
  }

  function arm(ctx, c, s, side) {
    const sh = c.shoulder, top = c.headR[1] * 0.92 + 70;
    const a = side < 0 ? s.armL : s.armR;
    ctx.save();
    ctx.translate(side * sh * 0.97, top);
    ctx.rotate(side * (0.09 + a));
    U.roundRect(ctx, -34, -36, 68, 352, 34);
    ctx.fillStyle = U.mix(c.top, side * s.key > 0 ? '#000' : '#fff', 0.2); ctx.fill();
    U.ellipse(ctx, 0, 340, 29, 33, 0);
    ctx.fillStyle = U.mix(c.skin, '#000', 0.05); ctx.fill();
    ctx.restore();
  }

  function draw(ctx, who, st) {
    const c = CAST[who];
    const s = Object.assign({}, DEF, st);
    ctx.save();
    ctx.translate(s.x || 0, s.y || 0);
    ctx.scale((s.flip ? -1 : 1) * (s.scale || 1), s.scale || 1);
    const br = Math.sin(s.breathe) * 4;
    ctx.translate(0, br);
    ctx.rotate(s.lean * 0.04);
    arm(ctx, c, s, -1);
    arm(ctx, c, s, 1);
    torso(ctx, c, s);
    ctx.save();
    ctx.translate(s.turn * 6, -br * 0.5);
    ctx.rotate(s.tilt * 0.12);
    hairBack(ctx, c, s);
    face(ctx, c, s);
    ctx.restore();
    ctx.restore();
  }

  G.CHARS = { CAST, draw };
})(window);
