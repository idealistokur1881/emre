// ---- ebru.glsl : domain-warp fbm + sinüs bantları (mermer/ebru deseni) -------
float eHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float eNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = eHash(i), b = eHash(i + vec2(1.0, 0.0));
  float c = eHash(i + vec2(0.0, 1.0)), d = eHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float eFbm(vec2 p) {
  float s = 0.0, a = 0.5;
  mat2 R = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) { s += a * eNoise(p); p = R * p * 2.03; a *= 0.5; }
  return s;
}
// iki kademeli domain warp
float eWarp(vec2 p, float t, out vec2 q) {
  q = vec2(eFbm(p + vec2(0.0, t)), eFbm(p + vec2(5.2, 1.3 - t)));
  vec2 r = vec2(eFbm(p + 4.0 * q + vec2(1.7, 9.2)), eFbm(p + 4.0 * q + vec2(8.3, 2.8)));
  return eFbm(p + 4.0 * r);
}
// Ebru damarı: akışkan kıvrımlar + taranmış sinüs bantları
// uv: desen uzayı, t: akış (0,05 birim/sn), band: bant sıklığı
vec3 ebruPattern(vec2 uv, float t, vec3 colA, vec3 colB, float band) {
  vec2 q;
  float w = eWarp(uv * 2.6, t, q);
  // tarak çizgileri (ebru tarağı): warp ile bükülmüş sinüs
  float comb = sin((uv.y + w * 0.55) * band + q.x * 3.0 - t * 2.0);
  comb = 0.5 + 0.5 * comb;
  float veins = smoothstep(0.35, 0.95, w * 0.75 + comb * 0.45);
  vec3 c = mix(colA, colB, clamp(veins, 0.0, 1.0));
  // ince beyazımsı damar çizgileri
  float thin = smoothstep(0.86, 0.995, comb * (0.55 + 0.45 * w));
  c += thin * 0.22;
  return c;
}
