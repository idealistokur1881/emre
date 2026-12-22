// Su + renk/bloom/halka geçişi gölgelendiricileri (WebGL).
const VS = `attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;v.y=1.-v.y;gl_Position=vec4(a,0.,1.);}`;
const NO = `
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+7.1));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
const WATER = `precision highp float;varying vec2 v;uniform sampler2D R;uniform vec2 res;uniform float ys,t,z,cx,amp,spark,sunx,night,ice,pool,snowc;uniform vec2 pc;uniform vec3 deep,shal,sunc,haze;uniform vec4 rg[10];${NO}
float gn(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 vec2 a=h22(i)*2.-1.,b=h22(i+vec2(1,0))*2.-1.,c=h22(i+vec2(0,1))*2.-1.,d=h22(i+vec2(1,1))*2.-1.;
 return .5+.62*mix(mix(dot(a,f),dot(b,f-vec2(1,0)),u.x),mix(dot(c,f-vec2(0,1)),dot(d,f-vec2(1,1)),u.x),u.y);}
float H(vec2 q){return gn(q+vec2(t*.21,t*.16))*.56+gn(q*2.1+vec2(-t*.33,t*.27))*.30+gn(q*4.3+vec2(t*.5,-t*.42))*.14;}
void main(){vec2 p=v*res;float wy=(p.y-ys)/z;if(wy<0.){gl_FragColor=vec4(0.);return;}
 float wx=(p.x-res.x*.5)/z+cx;float inv=1./(wy+95.);
 vec2 q=vec2((wx-540.)*inv*6.5+sin(wy*.01+t*.2)*.15,27.*log(wy+95.));
 float e=.06;float h=H(q),hx=H(q+vec2(e,0.))-h,hy=H(q+vec2(0.,e))-h;vec2 n=vec2(hx,hy)/e;
 float far=smoothstep(0.,260.,wy);float A=mix(2.5,30.,smoothstep(0.,900.,wy))*amp*z;
 vec2 d=vec2(n.x*.55,n.y*1.25)*A;float ringL=0.;
 for(int i=0;i<10;i++){vec4 r=rg[i];if(r.w<=0.)continue;vec2 k=vec2(p.x-r.x,(p.y-r.y)*2.9)/z;float l=length(k),f=r.z*150.,w=34.+r.z*26.;
  float en=exp(-pow((l-f*.82)/w,2.)*1.1)*r.w/(1.+r.z*1.1);float s=sin((l-f)*.19);d+=normalize(k+.001)*s*en*13.*z;ringL+=s*en;}
 float m=1.;float icem=0.;
 if(ice>0.){vec2 g=vec2(wx,wy*2.6);float nb=vn(g*.012)*.6+vn(g*.034)*.28+vn(g*.11)*.12;float dd=length((vec2(wx,wy)-pc)*vec2(1.,2.3));icem=smoothstep(pool-10.,pool+10.,dd+ (nb-.5)*190.)*ice;m=1.-icem*.88;}
 vec2 s=(p+d*m)/res;s=clamp(s,vec2(.002),vec2(.998));
 vec3 c=texture2D(R,s).rgb*.5+texture2D(R,s+vec2(0.,.0045)).rgb*.25+texture2D(R,s+vec2(0.,-.0045)).rgb*.25;
 float g=smoothstep(0.,1000.,wy);vec3 wat=mix(shal,deep,smoothstep(.0,.75,g));
 float k=mix(.14,.52,smoothstep(0.,.8,g))+clamp(n.y,-1.,1.)*.10;c=mix(c,wat,clamp(k,0.,1.));
 float band=smoothstep(.555,.585,h)-smoothstep(.62,.68,h);c+=band*mix(.02,.075,g)*sunc*(1.-night*.4);
 float dk=smoothstep(.45,.39,h);c*=1.-dk*.10*far;
 float gl=smoothstep(.70,.80,gn(q*vec2(3.2,2.3)+vec2(t*.9,-t*.7)))*smoothstep(.49,.60,h);float col=exp(-pow((p.x-sunx)/(res.x*(.10+.22*g)),2.));
 c+=sunc*gl*spark*(col*.95+.13)*mix(.6,1.,far);c+=sunc*col*spark*.09;
 c+=sunc*ringL*.24;
 c=mix(c,haze,.55*exp(-wy/48.));
 if(ice>0.&&icem>0.){vec2 g=vec2((wx-540.)*inv*5.2+3.,15.*log(wy+95.));
  vec2 u=g*1.25;vec2 iu=floor(u),fu=fract(u);float a1=9.,a2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));vec2 rr=o+h22(iu+o)-fu;float dq=dot(rr,rr);if(dq<a1){a2=a1;a1=dq;}else if(dq<a2)a2=dq;}
  float cr=1.-smoothstep(0.,.028,sqrt(a2)-sqrt(a1));float sn=vn(g*vec2(.9,1.4))*.6+vn(g*vec2(3.1,4.))*.4;
  vec3 ic=mix(c,vec3(.80,.88,.96)*mix(vec3(1.),haze,.35),.50);ic=mix(ic,vec3(.96,.98,1.)*mix(vec3(1.),haze,.22),smoothstep(.42,.62,sn)*snowc);ic+=cr*.16*(1.-snowc*.5);
  float ed=smoothstep(0.,.5,icem)*(1.-smoothstep(.5,1.,icem));c=mix(c,ic,smoothstep(.3,.7,icem));c+=ed*.30;}
 gl_FragColor=vec4(c,1.);}`;
const GRADE = `precision highp float;varying vec2 v;uniform sampler2D T,B;uniform vec2 res;uniform float t,sat,con,vig,grain,bloom,exp0,fog;uniform vec3 lift,gain,fogc;${NO}
void main(){vec3 c=texture2D(T,v).rgb;vec3 b=texture2D(B,v).rgb;b=max(b-.42,0.)*1.55;c=1.-(1.-c)*(1.-b*bloom);
 c=mix(c,fogc,fog);c*=exp0;c=c*gain+lift*(1.-c);float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);c=mix(c,smoothstep(0.,1.,c),con);
 vec2 q=v-.5;q.x*=.8;float vg=1.-vig*smoothstep(.28,.82,length(q));c*=vg;
 vec2 p=v*res;float pa=vn(p*.42)*.5+vn(p*.9+9.)*.5-.5;c+=pa*.028;c+=(h21(p+fract(t)*vec2(91.7,37.3))-.5)*grain;
 gl_FragColor=vec4(c,1.);}`;
const RING = `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform vec2 res,c;uniform float r,w;uniform vec3 tint;${NO}
void main(){vec2 p=v*res;vec2 d=(p-c)*vec2(1.,mix(2.6,1.05,smoothstep(100.,1500.,r)));float l=length(d)+ (vn(p*.012)-.5)*46.*smoothstep(0.,400.,r);
 float x=(l-r)/w;float en=exp(-x*x*1.4);vec2 off=normalize(p-c+.01)*sin(x*3.4)*en*34.;vec2 s=clamp(v+off/res,.001,.999);
 vec3 a=texture2D(A,s).rgb,b=texture2D(B,s).rgb;vec3 o=mix(b,a,smoothstep(-.12,.12,x));
 float e2=exp(-pow((l-r*.72)/w,2.)*2.);o=mix(o,texture2D(B,clamp(v+normalize(p-c+.01)*sin((l-r*.72)/w*3.)*e2*15./res,.001,.999)).rgb,step(x,-.12));
 o+=tint*(exp(-x*x*16.)*.42+en*.10+e2*.06*step(x,0.));gl_FragColor=vec4(o,1.);}`;
export class GL {
  constructor(w, h) {
    this.w = w; this.h = h; this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h;
    const g = this.g = this.cv.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false, alpha: true });
    const sh = (ty, s) => { const o = g.createShader(ty); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
    const pr = f => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, f)); g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); return p; };
    this.P = { water: pr(WATER), grade: pr(GRADE), ring: pr(RING) };
    const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.tx = [0, 1].map(i => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; });
  }
  run(name, texs, U) {
    const g = this.g, p = this.P[name]; g.useProgram(p); g.viewport(0, 0, this.w, this.h);
    texs.forEach(([n, cv], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, this.tx[i]); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, cv); g.uniform1i(g.getUniformLocation(p, n), i); });
    g.uniform2f(g.getUniformLocation(p, 'res'), this.w, this.h);
    for (const k in U) { const l = g.getUniformLocation(p, k), v = U[k]; if (!l) continue; if (typeof v === 'number') g.uniform1f(l, v); else if (v.length === 2) g.uniform2fv(l, v); else if (v.length === 3) g.uniform3fv(l, v); else g.uniform4fv(l, v); }
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3); return this.cv;
  }
}
