// Duruş kitaplığı — her duruş, rest() üstüne EKLENEN açılardır (radyan).
// Anahtar: eklem adı, değer: [rx, ry, rz]. 'pos' ve 'look' özel alanlardır.
export const POSES = {
  // --- P1: kapıdan giriş, kılıç omuzda ---
  girisA: {
    bel: [0.06, 0.10, 0], gogus: [-0.04, 0.14, 0], boyun: [-0.05, -0.10, 0], kafa: [-0.06, -0.14, 0.03],
    omuzR: [0, 0, -0.16], ustKolR: [-0.30, 0.16, -0.26], onKolR: [-1.05, 0, 0.18],
    omuzL: [0, 0, 0.06], ustKolL: [0.34, -0.10, 0.10], onKolL: [-0.30, 0, 0.06],
    uylukR: [-0.34, 0, 0], baldirR: [0.42, 0, 0], ayakR: [-0.10, 0, 0],
    uylukL: [0.26, 0, 0], baldirL: [0.05, 0, 0], ayakL: [0.12, 0, 0],
    sword: [0.35, 0, 0],
  },
  girisB: {
    bel: [0.05, -0.06, 0], gogus: [-0.03, -0.09, 0], boyun: [-0.04, 0.08, 0], kafa: [-0.04, 0.10, -0.02],
    omuzR: [0, 0, -0.12], ustKolR: [-0.22, 0.12, -0.20], onKolR: [-1.14, 0, 0.14],
    omuzL: [0, 0, 0.04], ustKolL: [-0.34, 0.08, 0.08], onKolL: [-0.22, 0, 0.05],
    uylukR: [0.30, 0, 0], baldirR: [0.06, 0, 0], ayakR: [0.10, 0, 0],
    uylukL: [-0.30, 0, 0], baldirL: [0.46, 0, 0], ayakL: [-0.08, 0, 0],
    sword: [0.30, 0, 0],
  },
  // --- P2: sırtı kapıya, nefes nefese ---
  kapiyaYaslan: {
    bel: [-0.10, 0.05, -0.03], gogus: [-0.16, 0.06, 0.02], boyun: [-0.22, -0.04, 0], kafa: [-0.26, -0.05, 0.04],
    omuzR: [0, 0, 0.06], ustKolR: [0.16, 0.10, 0.10], onKolR: [0.22, 0, -0.06],
    omuzL: [0, 0, -0.04], ustKolL: [0.14, -0.08, -0.06], onKolL: [0.18, 0, 0.04],
    uylukR: [0.10, 0, -0.04], baldirR: [-0.06, 0, 0], ayakR: [0.06, 0, 0],
    uylukL: [-0.06, 0, 0.03], baldirL: [0.10, 0, 0], ayakL: [-0.02, 0, 0],
    sword: [-0.55, 0, 0],
  },
  nefes1: {
    bel: [-0.06, 0.03, -0.02], gogus: [-0.20, 0.04, 0], boyun: [-0.18, -0.02, 0], kafa: [-0.20, -0.03, 0.02],
    ustKolR: [0.26, 0.12, 0.13], onKolR: [0.14, 0, -0.04],
    ustKolL: [0.22, -0.10, -0.09], onKolL: [0.12, 0, 0.03],
    sword: [-0.50, 0, 0],
  },
  nefes2: {
    bel: [-0.13, 0.06, -0.04], gogus: [-0.08, 0.07, 0.03], boyun: [-0.26, -0.05, 0], kafa: [-0.30, -0.06, 0.05],
    ustKolR: [0.10, 0.07, 0.07], onKolR: [0.30, 0, -0.08],
    ustKolL: [0.08, -0.05, -0.03], onKolL: [0.26, 0, 0.06],
    sword: [-0.60, 0, 0],
  },
  // --- P3: duvara bakış, kılıcı indirme ---
  duvaraBak: {
    bel: [0.02, -0.08, 0], gogus: [0.03, -0.16, 0], boyun: [0.02, -0.22, -0.03], kafa: [0.05, -0.26, -0.05],
    omuzR: [0, 0, 0.02], ustKolR: [0.34, 0.16, 0.16], onKolR: [0.10, 0, -0.04],
    ustKolL: [0.18, -0.06, -0.04], onKolL: [0.14, 0, 0.03],
    uylukR: [0.06, 0, -0.03], baldirR: [-0.04, 0, 0],
    sword: [-0.80, 0, 0],
  },
  kilicIndir: {
    bel: [0.04, -0.04, 0.02], gogus: [0.06, -0.10, 0], boyun: [0.06, -0.14, -0.02], kafa: [0.12, -0.18, -0.04],
    omuzR: [0, 0, 0.12], ustKolR: [0.46, 0.20, 0.22], onKolR: [0.04, 0, -0.02],
    ustKolL: [0.14, -0.04, -0.02], onKolL: [0.10, 0, 0.02],
    sword: [-1.00, 0, 0],
  },
  // --- P4: yakın plan, şaşkınlık ---
  sasir: {
    bel: [0.01, -0.06, 0], gogus: [0.02, -0.12, 0.01], boyun: [-0.06, -0.18, -0.02], kafa: [-0.10, -0.22, -0.03],
    ustKolR: [0.42, 0.18, 0.20], onKolR: [0.06, 0, -0.03],
    ustKolL: [0.12, -0.04, -0.02], onKolL: [0.08, 0, 0.02],
    sword: [-1.05, 0, 0],
  },
  yutkun: {
    bel: [0.02, -0.05, 0], gogus: [0.00, -0.11, 0], boyun: [0.06, -0.17, -0.02], kafa: [0.10, -0.21, -0.02],
    ustKolR: [0.40, 0.17, 0.19], onKolR: [0.08, 0, -0.03],
    ustKolL: [0.13, -0.05, -0.02], onKolL: [0.09, 0, 0.02],
    sword: [-1.02, 0, 0],
  },
  // --- P5: geri çekilme ---
  geriCekil: {
    bel: [-0.05, -0.02, 0.02], gogus: [-0.07, -0.08, 0.01], boyun: [-0.10, -0.12, -0.02], kafa: [-0.14, -0.16, -0.03],
    omuzR: [0, 0, 0.16], ustKolR: [0.52, 0.24, 0.26], onKolR: [0.02, 0, -0.02],
    ustKolL: [0.26, -0.12, -0.10], onKolL: [0.22, 0, 0.05],
    uylukR: [0.16, 0, -0.04], baldirR: [-0.10, 0, 0], ayakR: [0.08, 0, 0],
    uylukL: [-0.10, 0, 0.03], baldirL: [0.14, 0, 0],
    sword: [-1.10, 0, 0],
  },
  // --- GÖLGE: kılıcı bırakmayan kol (ayrışma) ---
  golgeKilicYukari: {
    omuzR: [0, 0, -0.52], ustKolR: [-2.05, 0.26, -0.62], onKolR: [-0.42, 0, 0.18],
    sword: [0.55, 0, 0],
  },
  golgeDik: {
    bel: [0.02, 0, 0], gogus: [0.04, 0, 0], boyun: [0.02, 0, 0], kafa: [0.06, 0, 0],
    ustKolL: [0.10, -0.04, -0.02], onKolL: [0.08, 0, 0.02],
    uylukR: [0.02, 0, 0], uylukL: [-0.02, 0, 0],
  },
  golgeBasCevir: {
    boyun: [0.02, 0.30, 0], kafa: [0.04, 0.34, 0.03],
  },
};
