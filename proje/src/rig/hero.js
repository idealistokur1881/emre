// §4 GENÇ SAVAŞÇI — düşük poligon, toon, kâğıt dokulu, hiyerarşik rig.
// Aynı kurucu silüet kipinde GÖLGE İKİZİ'ni de üretir (birebir kopya garantisi).
import * as THREE from 'three';
import { part, toon, addOutline } from '../core/materials.js';
import { Spring, clamp, lerp } from '../core/rng.js';
import { headGeometries } from './head.js';

const SKIN = 0xE3B587, SKIN_D = 0xC08F60;
const KAFTAN = 0x1E2740, KAFTAN_EDGE = 0x2C3858;
const MAIL = 0x7E8794, SASH = 0xA3272B, HAIR = 0x2A1C14;
const GOLD = 0xE8B23A, STEEL = 0xBFC6CE;

function node(parent, x = 0, y = 0, z = 0, name = '') {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  o.name = name;
  parent.add(o);
  return o;
}

export function buildHero(opts = {}) {
  const sil = !!opts.silhouette;
  const mk = (geo, color, o = {}) => {
    if (sil) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x000000 }));
      m.frustumCulled = false;
      return m;
    }
    return part(geo, color, o);
  };

  const root = new THREE.Group();          // ayak tabanı yerde
  root.name = sil ? 'shadowTwin' : 'hero';
  const J = {};

  // ================= GÖVDE ZİNCİRİ =================
  J.pelvis = node(root, 0, 0.92, 0, 'pelvis');
  J.bel    = node(J.pelvis, 0, 0.11, 0, 'bel');
  J.gogus  = node(J.bel, 0, 0.16, 0, 'gogus');
  J.boyun  = node(J.gogus, 0, 0.22, -0.005, 'boyun');
  J.kafa   = node(J.boyun, 0, 0.085, 0.004, 'kafa');

  // --- pelvis eti
  const pelvisM = mk(new THREE.BoxGeometry(0.235, 0.155, 0.17), KAFTAN, { repeat: 2 });
  pelvisM.position.y = 0.02; J.pelvis.add(pelvisM);
  // --- bel
  const belM = mk(new THREE.BoxGeometry(0.215, 0.16, 0.155), KAFTAN, { repeat: 2 });
  belM.position.y = 0.05; J.bel.add(belM);
  // --- göğüs: omuzlar yorgunluktan düşük, ince uzun yapı
  const chestGeo = new THREE.BoxGeometry(0.268, 0.255, 0.17);
  const chestM = mk(chestGeo, KAFTAN, { repeat: 2 });
  chestM.position.y = 0.105; J.gogus.add(chestM);
  // zincir zırh yelek (göğsün üstünde, biraz büyük)
  const mailM = mk(new THREE.BoxGeometry(0.284, 0.2, 0.184), MAIL, { repeat: 8 });
  mailM.position.set(0, 0.10, 0);
  if (!sil) { mailM.material.normalScale.set(1.25, 1.25); mailM.material.normalMap.repeat.set(14, 10); }
  J.gogus.add(mailM);
  // omuz pedleri (düşük omuz silueti)
  for (const s of [-1, 1]) {
    const sh = mk(new THREE.BoxGeometry(0.082, 0.062, 0.15), KAFTAN_EDGE, { repeat: 2 });
    sh.position.set(s * 0.158, 0.168, 0); sh.rotation.z = s * 0.3;
    J.gogus.add(sh);
  }
  const collar = mk(new THREE.CylinderGeometry(0.062, 0.078, 0.045, 10), KAFTAN_EDGE, { repeat: 1 });
  collar.position.y = 0.212; J.gogus.add(collar);
  // kaftanın V yakası zırhın üstüne biner
  const vneck = mk(new THREE.BoxGeometry(0.12, 0.09, 0.02), KAFTAN, { repeat: 1, outline: false });
  vneck.position.set(0, 0.182, 0.088); vneck.rotation.x = 0.1; J.gogus.add(vneck);
  for (const sgn of [-1, 1]) {
    const strap = mk(new THREE.BoxGeometry(0.042, 0.1, 0.02), KAFTAN_EDGE, { repeat: 1, outline: false });
    strap.position.set(sgn * 0.072, 0.16, 0.092); strap.rotation.z = sgn * 0.42; J.gogus.add(strap);
  }

  // --- göğüsteki ZAFER NİŞANI (yuvarlak, parlak, altın)
  const nisanGrp = new THREE.Group();
  const nisan = mk(new THREE.CylinderGeometry(0.047, 0.047, 0.012, 14), GOLD, { repeat: 1 });
  nisan.rotation.x = Math.PI / 2;
  if (!sil) { nisan.material.emissive = new THREE.Color(0x6A4A0E); nisan.material.emissiveIntensity = 0.55; }
  const nisanRim = mk(new THREE.TorusGeometry(0.047, 0.008, 5, 16), 0xF5D070, { repeat: 1 });
  nisanGrp.add(nisan, nisanRim);
  nisanGrp.position.set(0.055, 0.135, 0.105);
  J.gogus.add(nisanGrp);
  J.nisan = nisanGrp;

  // --- KUŞAK (kırmızı, uçları sarkık)
  const kusak = mk(new THREE.BoxGeometry(0.245, 0.075, 0.185), SASH, { repeat: 2 });
  kusak.position.y = 0.015; J.bel.add(kusak);
  J.sashEnds = [];
  for (let i = 0; i < 2; i++) {
    const a = node(J.bel, -0.085 + i * 0.02, -0.01, 0.095 - i * 0.02, 'sashA' + i);
    const b = node(a, 0, -0.14, 0, 'sashB' + i);
    const s1 = mk(new THREE.BoxGeometry(0.055, 0.145, 0.022), SASH, { repeat: 1 });
    s1.position.y = -0.07; a.add(s1);
    const s2 = mk(new THREE.BoxGeometry(0.048, 0.13, 0.02), SASH, { repeat: 1 });
    s2.position.y = -0.065; b.add(s2);
    J.sashEnds.push({ a, b, sx: new Spring(0, 150, 13), sz: new Spring(0, 150, 13), sx2: new Spring(0, 110, 11), sz2: new Spring(0, 110, 11) });
  }

  // --- KAFTAN ETEĞİ (gecikmeli takip)
  J.skirt = [];
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const a = node(J.pelvis, Math.sin(ang) * 0.072, -0.05, Math.cos(ang) * 0.066, 'skirtA' + i);
    const panel = mk(new THREE.BoxGeometry(0.155, 0.33, 0.028), KAFTAN, { repeat: 2 });
    panel.position.y = -0.165;
    a.rotation.y = ang;
    a.add(panel);
    // yıpranmış kenar
    const hem = mk(new THREE.BoxGeometry(0.158, 0.022, 0.032), KAFTAN_EDGE, { repeat: 1 });
    hem.position.y = -0.325; a.add(hem);
    a.rotation.x = 0.0;
    J.skirt.push({ a, ang, sx: new Spring(0, 130, 12), sz: new Spring(0, 130, 12) });
  }

  // ================= KAFA =================
  const HG = headGeometries();
  const skull = mk(HG.upper, SKIN, { repeat: 3 });
  skull.position.y = 0.0;
  J.kafa.add(skull);

  // kurumuş sıyrık (figürün sağ elmacığı = -X)
  if (!sil) {
    const scar = new THREE.Mesh(new THREE.PlaneGeometry(0.030, 0.006),
      new THREE.MeshBasicMaterial({ color: 0x8E3A28 }));
    scar.position.set(-0.056, -0.004, 0.059); scar.rotation.set(0, -0.88, 0.42);
    J.kafa.add(scar);
  }

  // --- ÇENE (menteşeli) ---
  J.cene = node(J.kafa, 0, 0, -0.02, 'cene');
  const jaw = mk(HG.jaw, SKIN, { repeat: 2 });
  jaw.position.z = 0.02;
  J.cene.add(jaw);
  // kısa, seyrek sakal
  const beard = mk(HG.jaw, 0x3A2A1C, { repeat: 2, outline: false });
  beard.position.set(0, -0.013, 0.0205); beard.scale.set(1.06, 1.0, 1.06);
  J.cene.add(beard);
  // ağız: koyu yarık (üst dudak hizası, üst kafaya bağlı)
  const mouth = mk(new THREE.BoxGeometry(0.034, 0.008, 0.01), 0x3A1510, { outline: false });
  mouth.position.set(0, -0.0605, 0.0695); J.kafa.add(mouth);
  // çene açılınca görünen koyu ağız boşluğu
  const mouthDark = mk(new THREE.BoxGeometry(0.05, 0.05, 0.03), 0x2A1008, { outline: false });
  mouthDark.position.set(0, -0.064, 0.055); J.kafa.add(mouthDark);

  // --- GÖZLER ---
  J.eyes = [];
  for (let i = 0; i < 2; i++) {
    const sgn = i === 0 ? -1 : 1;
    // göz halkası y=0.014 civarı; o yükseklikte yüzey z ~ 0.090
    const socket = node(J.kafa, sgn * 0.0395, 0.016, 0.0795, 'socket' + i);
    socket.rotation.y = sgn * 0.52;
    if (!sil) {
      const white = new THREE.Mesh(new THREE.CircleGeometry(0.0205, 12), toon(0xDED4C0, { repeat: 1, outline: false }));
      white.scale.set(1.0, 0.8, 1);
      socket.add(white);
    }
    const pupil = mk(new THREE.CircleGeometry(0.0096, 10), 0x16100A, { outline: false });
    pupil.position.set(0, -0.001, 0.0018); socket.add(pupil);
    // göz kapağı (kapanma = dikey ölçek)
    const lidPivot = node(socket, 0, 0.016, 0.0034, 'lid' + i);
    const lid = mk(new THREE.PlaneGeometry(0.046, 0.034), SKIN, { outline: false });
    lid.position.y = -0.017;
    if (!sil) lid.material.side = THREE.DoubleSide;
    lidPivot.add(lid);
    lidPivot.scale.y = 0.001;
    // kaş
    const browPivot = node(J.kafa, sgn * 0.041, 0.048, 0.0825, 'brow' + i);
    browPivot.rotation.y = sgn * 0.52;
    const brow = mk(new THREE.BoxGeometry(0.046, 0.0105, 0.009), HAIR, { outline: false });
    browPivot.add(brow);
    J.eyes.push({ socket, pupil, lidPivot, browPivot, side: sgn });
  }
  J.lidL = J.eyes[0].lidPivot; J.lidR = J.eyes[1].lidPivot;
  J.browL = J.eyes[0].browPivot; J.browR = J.eyes[1].browPivot;

  // kulaklar
  for (const sgn of [-1, 1]) {
    const ear = mk(new THREE.BoxGeometry(0.01, 0.036, 0.026), SKIN_D, { repeat: 1, outline: false });
    ear.position.set(sgn * 0.068, 0.0, -0.036); ear.rotation.z = sgn * 0.1;
    J.kafa.add(ear);
  }

  // --- SAÇ ---
  const hairCap = mk(HG.hair, HAIR, { repeat: 4 });
  J.kafa.add(hairCap);
  J.strands = [];
  for (let i = 0; i < 3; i++) {
    const a = node(J.kafa, (i - 1) * 0.032, 0.068, 0.062, 'strand' + i);
    const st = mk(new THREE.BoxGeometry(0.022, 0.058, 0.011), HAIR, { outline: false });
    st.position.y = -0.028; a.add(st);
    a.rotation.x = 0.5 + i * 0.1;
    a.rotation.z = (i - 1) * 0.22;
    J.strands.push({ a, base: 0.5 + i * 0.1, s: new Spring(0, 190, 12) });
  }

  // ================= KOLLAR =================
  const arm = (s, tag) => {
    const omuz = node(J.gogus, s * 0.16, 0.175, 0, 'omuz' + tag);
    const ust  = node(omuz, 0, -0.02, 0, 'ustKol' + tag);
    const on   = node(ust, 0, -0.235, 0, 'onKol' + tag);
    const el   = node(on, 0, -0.215, 0, 'el' + tag);
    const ustM = mk(new THREE.CylinderGeometry(0.044, 0.038, 0.235, 7), KAFTAN, { repeat: 2 });
    ustM.position.y = -0.117; ust.add(ustM);
    const onM = mk(new THREE.CylinderGeometry(0.037, 0.031, 0.215, 7), KAFTAN, { repeat: 2 });
    onM.position.y = -0.107; on.add(onM);
    const cuff = mk(new THREE.CylinderGeometry(0.034, 0.034, 0.028, 7), KAFTAN_EDGE, { repeat: 1 });
    cuff.position.y = -0.2; on.add(cuff);
    // el: avuç + 2 parça parmak
    const palm = mk(new THREE.BoxGeometry(0.052, 0.07, 0.034), SKIN, { repeat: 2 });
    palm.position.y = -0.033; el.add(palm);
    const f1 = node(el, 0, -0.068, 0.004, 'parmak1' + tag);
    const f1m = mk(new THREE.BoxGeometry(0.05, 0.045, 0.03), SKIN, { repeat: 1 });
    f1m.position.y = -0.022; f1.add(f1m);
    const f2 = node(f1, 0, -0.044, 0, 'parmak2' + tag);
    const f2m = mk(new THREE.BoxGeometry(0.046, 0.038, 0.027), SKIN, { repeat: 1 });
    f2m.position.y = -0.019; f2.add(f2m);
    const bas = node(el, -s * 0.03, -0.03, 0.022, 'basparmak' + tag);
    const basM = mk(new THREE.BoxGeometry(0.022, 0.044, 0.022), SKIN, { repeat: 1 });
    basM.position.y = -0.02; bas.add(basM);
    bas.rotation.z = s * 0.7;
    return { omuz, ust, on, el, f1, f2, bas };
  };
  const aR = arm(-1, 'R'), aL = arm(1, 'L');
  J.omuzL = aL.omuz; J.ustKolL = aL.ust; J.onKolL = aL.on; J.elL = aL.el; J.f1L = aL.f1; J.f2L = aL.f2; J.basL = aL.bas;
  J.omuzR = aR.omuz; J.ustKolR = aR.ust; J.onKolR = aR.on; J.elR = aR.el; J.f1R = aR.f1; J.f2R = aR.f2; J.basR = aR.bas;

  // ================= BACAKLAR =================
  const leg = (s, tag) => {
    const kalca = node(J.pelvis, s * 0.072, -0.065, 0, 'kalca' + tag);
    const uyluk = node(kalca, 0, 0, 0, 'uyluk' + tag);
    const baldir = node(uyluk, 0, -0.41, 0, 'baldir' + tag);
    const ayak = node(baldir, 0, -0.395, 0, 'ayak' + tag);
    const uM = mk(new THREE.CylinderGeometry(0.066, 0.054, 0.41, 7), KAFTAN, { repeat: 2 });
    uM.position.y = -0.205; uyluk.add(uM);
    const bM = mk(new THREE.CylinderGeometry(0.053, 0.04, 0.395, 7), 0x33302C, { repeat: 2 });
    bM.position.y = -0.197; baldir.add(bM);
    const aM = mk(new THREE.BoxGeometry(0.092, 0.058, 0.2), 0x3A2A1C, { repeat: 1 });
    aM.position.set(0, -0.026, 0.045); ayak.add(aM);
    return { kalca, uyluk, baldir, ayak };
  };
  const lR = leg(-1, 'R'), lL = leg(1, 'L');
  J.kalcaL = lL.kalca; J.uylukL = lL.uyluk; J.baldirL = lL.baldir; J.ayakL = lL.ayak;
  J.kalcaR = lR.kalca; J.uylukR = lR.uyluk; J.baldirR = lR.baldir; J.ayakR = lR.ayak;

  // ================= KILIÇ (sade, düz, uzun) =================
  const sword = new THREE.Group();
  const blade = mk(new THREE.BoxGeometry(0.044, 0.76, 0.012), STEEL, { repeat: 2 });
  blade.position.y = 0.42;
  const tip = mk(new THREE.ConeGeometry(0.024, 0.08, 4), STEEL, { repeat: 1 });
  tip.position.y = 0.84;
  const guard = mk(new THREE.BoxGeometry(0.15, 0.022, 0.03), 0x5A5248, { repeat: 1 });
  guard.position.y = 0.035;
  const grip = mk(new THREE.CylinderGeometry(0.017, 0.019, 0.115, 7), 0x3A2A1C, { repeat: 1 });
  grip.position.y = -0.03;
  const pommel = mk(new THREE.SphereGeometry(0.024, 7, 5), 0x5A5248, { repeat: 1 });
  pommel.position.y = -0.095;
  sword.add(blade, tip, guard, grip, pommel);
  J.sword = sword;
  // kılıç sağ ele bağlı
  J.swordHolder = node(J.elR, 0, -0.055, 0.02, 'swordHolder');
  J.swordHolder.add(sword);
  sword.rotation.x = -0.1;

  // ================= GÖLGEYE ÖZEL: AĞIZ KESİĞİ =================
  // Silüette gülümseme, profilde ayrı bir ağız kesiği (ışık aralığı) olarak okunur.
  if (sil) {
    const slitGeo = new THREE.PlaneGeometry(0.072, 0.013);
    const slit = new THREE.Mesh(slitGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    slit.userData.isCutter = true;
    slit.position.set(0, -0.062, 0.082);
    slit.renderOrder = 50;
    J.kafa.add(slit);
    J.mouthSlit = slit;
    J.smile = 0;
  }

  // ================= API =================
  const api = { root, J, sword, silhouette: sil, _dt: 1 / 30 };

  // Tüm eklemlerin başlangıç (bind) rotasyonları
  api.bind = {};
  for (const k of Object.keys(J)) {
    const v = J[k];
    if (v && v.isObject3D) api.bind[k] = v.rotation.clone();
  }

  // Omuzları yorgunluktan düşük varsayılan duruş
  api.rest = () => {
    J.omuzL.rotation.set(0, 0, 0.1); J.omuzR.rotation.set(0, 0, -0.1);
    J.ustKolL.rotation.set(0.06, 0, 0.17); J.ustKolR.rotation.set(0.06, 0, -0.17);
    J.onKolL.rotation.set(-0.32, 0, 0.06); J.onKolR.rotation.set(-0.32, 0, -0.06);
    J.gogus.rotation.set(0.05, 0, 0); J.bel.rotation.set(0.04, 0, 0);
    J.boyun.rotation.set(0.07, 0, 0); J.kafa.rotation.set(-0.02, 0, 0);
    J.uylukL.rotation.set(-0.04, 0, 0.02); J.uylukR.rotation.set(0.04, 0, -0.02);
    J.baldirL.rotation.set(0.06, 0, 0); J.baldirR.rotation.set(0.03, 0, 0);
  };
  api.rest();

  // İkincil hareket: eteğin, kuşağın ve saçın gövdeyi 4-8 kare geriden izlemesi
  api._prevPos = new THREE.Vector3();
  api._prevRotY = 0;
  api.updateSecondary = function (dt = 1 / 30) {
    root.updateWorldMatrix(true, false);
    const p = new THREE.Vector3().setFromMatrixPosition(root.matrixWorld);
    const vel = p.clone().sub(api._prevPos).multiplyScalar(1 / dt);
    api._prevPos.copy(p);
    const rotY = root.rotation.y;
    const angVel = (rotY - api._prevRotY) / dt;
    api._prevRotY = rotY;

    // yerel eksende hız (gövde dönüşünü hesaba kat)
    const cy = Math.cos(-rotY), sy = Math.sin(-rotY);
    const vx = vel.x * cy - vel.z * sy;
    const vz = vel.x * sy + vel.z * cy;

    for (const s of J.skirt) {
      const tx = clamp(-vz * 0.1 - angVel * 0.03 * Math.cos(s.ang), -0.5, 0.5);
      const tz = clamp(vx * 0.1 + angVel * 0.03 * Math.sin(s.ang), -0.5, 0.5);
      s.a.rotation.x = s.sx.step(tx, dt);
      s.a.rotation.z = s.sz.step(tz, dt);
    }
    for (const s of J.sashEnds) {
      const tx = clamp(-vz * 0.16 - angVel * 0.05, -0.8, 0.8);
      const tz = clamp(vx * 0.16, -0.8, 0.8);
      s.a.rotation.x = s.sx.step(tx, dt);
      s.a.rotation.z = s.sz.step(tz, dt);
      s.b.rotation.x = s.sx2.step(s.a.rotation.x * 1.25, dt);
      s.b.rotation.z = s.sz2.step(s.a.rotation.z * 1.25, dt);
    }
    for (const s of J.strands) {
      const t = s.base + clamp(-vz * 0.12 - angVel * 0.04, -0.5, 0.5);
      s.a.rotation.x = s.s.step(t, dt);
    }
  };

  // Kılıcın ucunu verilen DÜNYA yönüne çevirir (poz yazımını kolaylaştırır).
  const _m3 = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
  api.aimSword = function (worldDir) {
    J.elR.updateWorldMatrix(true, false);
    _m3.setFromMatrix4(J.elR.matrixWorld).invert();
    _v.copy(worldDir).normalize().applyMatrix3(_m3).normalize();
    _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _v);
    J.swordHolder.quaternion.copy(_q);
  };
  // Kılıcı sahneye bırakır (duvara yaslama) / tekrar ele alır.
  api.detachSword = function (parent) { parent.attach(sword); api.swordHeld = false; };
  api.attachSword = function () { J.swordHolder.attach(sword); sword.position.set(0, 0, 0); sword.rotation.set(0, 0, 0); api.swordHeld = true; };
  api.swordHeld = true;

  // Göz kırpma (0 = açık, 1 = kapalı)
  api.setBlink = function (v) {
    const a = Math.max(0.001, v);
    J.lidL.scale.y = a; J.lidR.scale.y = a;
  };
  // Çene açıklığı (0..1)
  api.setJaw = function (v) { J.cene.rotation.x = v * 0.40; };

  return api;
}
