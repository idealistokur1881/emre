// ---- wall.glsl : perde duvarı ve zemin (gölge projeksiyonu alıcısı) ---------
// ebru.glsl bu dosyadan ÖNCE eklenir.
precision highp float;

uniform sampler2D uMask;      // R: 0 = gölge, 1 = boş ; G: engelin kandile uzaklığı (0..1)
uniform mat4  uShadowMat;     // shadowCam.projectionMatrix * matrixWorldInverse
uniform vec3  uLightPos;      // kandil alevinin konumu
uniform float uFar;           // shadowCam.far
uniform float uTexel;         // 1/RT boyutu
uniform float uTime;          // saniye
uniform vec3  uWarm;          // bölüm sıcak rengi
uniform vec3  uCool;          // bölüm soğuk rengi
uniform vec3  uInk;           // gölge içi
uniform vec3  uBase;          // kireç sıva rengi
uniform float uLightI;        // kandil yoğunluğu
uniform float uMoonI;         // ay ışığı yoğunluğu
uniform vec3  uMoonDir;
uniform float uIsFloor;
uniform float uShadowAmt;     // perde gölgesinin genel gücü (geçişler için)
uniform float uEbruAmt;       // kenar bandı gücü
uniform float uFlowSpeed;

varying vec3 vWorld;
varying vec3 vNrm;
varying vec2 vUv;

// maskeyi tek noktadan örnekle
vec2 sampleMask(vec2 uv) { return texture2D(uMask, uv).rg; }

void main() {
  // --- gölge maskesi projeksiyonu -------------------------------------------
  vec4 clip = uShadowMat * vec4(vWorld, 1.0);
  float m = 1.0;          // 1 = gölge yok
  float edge = 0.0;
  vec2 pUv = vec2(0.0);
  if (clip.w > 0.0001) {
    pUv = (clip.xy / clip.w) * 0.5 + 0.5;
    if (pUv.x > 0.0 && pUv.x < 1.0 && pUv.y > 0.0 && pUv.y < 1.0) {
      vec2 c = sampleMask(pUv);
      // engelin ve yüzeyin kandile uzaklıkları -> yarı gölge yarıçapı
      float dSurf = length(vWorld - uLightPos);
      float dOcc  = c.g * uFar;
      float gap   = max(0.0, dSurf - dOcc);
      // engel duvardan uzaklaştıkça yumuşa
      float radius = uTexel * (1.2 + 6.0 * clamp(gap / max(dOcc, 0.15), 0.0, 1.4));
      // 9 noktalı bulanıklık
      float s = 0.0;
      s += sampleMask(pUv).r * 0.2;
      s += sampleMask(pUv + vec2( radius, 0.0)).r * 0.1;
      s += sampleMask(pUv + vec2(-radius, 0.0)).r * 0.1;
      s += sampleMask(pUv + vec2(0.0,  radius)).r * 0.1;
      s += sampleMask(pUv + vec2(0.0, -radius)).r * 0.1;
      s += sampleMask(pUv + vec2( radius,  radius) * 0.75).r * 0.1;
      s += sampleMask(pUv + vec2(-radius,  radius) * 0.75).r * 0.1;
      s += sampleMask(pUv + vec2( radius, -radius) * 0.75).r * 0.1;
      s += sampleMask(pUv + vec2(-radius, -radius) * 0.75).r * 0.1;
      m = clamp(s, 0.0, 1.0);
      m = mix(1.0, m, uShadowAmt);
    }
  }

  // --- kireç sıva dokusu ----------------------------------------------------
  vec2 wp = uIsFloor > 0.5 ? vWorld.xz : vWorld.xy;
  float plaster = eFbm(wp * 9.0) * 0.5 + eFbm(wp * 31.0) * 0.28;
  float pit = smoothstep(0.62, 0.95, eFbm(wp * 17.0 + 3.1)) * 0.25;
  vec3 base = uBase * (0.82 + 0.3 * plaster - pit);
  if (uIsFloor > 0.5) {
    // sıkıştırılmış toprak + hasır dokusu
    float wv1 = abs(sin(vWorld.x * 42.0 + eFbm(wp * 6.0) * 2.0));
    float wv2 = abs(sin(vWorld.z * 42.0 + eFbm(wp * 6.0 + 7.0) * 2.0));
    float weave = mix(wv1, wv2, step(0.5, fract(vWorld.x * 2.0 + vWorld.z * 2.0)));
    float hasir = smoothstep(0.25, 1.0, weave);
    base = mix(base * 0.55, base * 0.78, hasir);
  }

  // --- ışık ------------------------------------------------------------------
  vec3 L = uLightPos - vWorld;
  float d = length(L);
  L /= max(d, 0.001);
  float ndl = max(dot(normalize(vNrm), L), 0.0);
  float atten = uLightI / (1.0 + 0.38 * d * d);
  vec3 lit = base * (uWarm * (0.25 + 0.95 * ndl) * atten);
  // ay ışığı dolgusu
  float ndlM = max(dot(normalize(vNrm), normalize(uMoonDir)), 0.0);
  lit += base * uCool * ndlM * uMoonI * 0.6;
  // ortam
  lit += base * uWarm * 0.085 * uLightI;

  // --- gölge içi + ebru kenar bandı ------------------------------------------
  vec3 inkC = uInk * (0.85 + 0.35 * uWarm);
  vec3 col = mix(inkC, lit, m);

  // kenar bandı: maskenin 0,2-0,8 arası
  float bandW = smoothstep(0.2, 0.42, m) * (1.0 - smoothstep(0.48, 0.8, m));
  bandW = pow(bandW, 0.9);
  if (bandW > 0.001 && uEbruAmt > 0.001) {
    vec2 euv = (uIsFloor > 0.5 ? vWorld.xz : vWorld.xy) * 1.35;
    vec3 eb = ebruPattern(euv, uTime * uFlowSpeed, inkC, mix(uWarm, uCool, 0.45), 26.0);
    col = mix(col, eb, bandW * uEbruAmt);
  }

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
