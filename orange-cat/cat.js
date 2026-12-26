// The orange cat: its body, its tabby coat of single hairs, and its two actions, saying hi and meowing.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ------------------------------------------------------------------ setup */
const canvas = document.getElementById('c'), buttons = [...document.querySelectorAll('#moves button')], ask = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = Math.min(innerWidth, innerHeight) < 600;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.setClearColor('#ddd6cf');
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, .5, 40), controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enablePan: false, enableDamping: true, minPolarAngle: .8, maxPolarAngle: 1.52 });
const LIGHT = new THREE.Vector3(-.5, 1, .8).normalize();

/* ------------------------------------------------------------- math helpers */
const V2 = (c, d) => new THREE.Color().copy(c).multiplyScalar(1 - d);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a)*t;
const ss = (a, b, x) => { const t = clamp((x - a)/(b - a)); return t*t*(3 - 2*t); };
const smin = (a, b, k) => { const h = clamp(.5 + .5*(b - a)/k); return lerp(b, a, h) - k*h*(1 - h); };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const k0 = Math.hypot(x/a, y/b, z/c), k1 = Math.hypot(x/a/a, y/b/b, z/c/c); return k1 < 1e-6 ? -Math.min(a, b, c) : k0*(k0 - 1)/k1; };
const cap = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => { bx -= ax; by -= ay; bz -= az; x -= ax; y -= ay; z -= az; const t = clamp((x*bx + y*by + z*bz)/(bx*bx + by*by + bz*bz)); return Math.hypot(x - bx*t, y - by*t, z - bz*t) - lerp(r1, r2, t); };
let seed = 11; const rnd = () => (seed = seed*16807 % 2147483647)/2147483647;
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0)/4294967296; };
const noise = (x, y, z) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; x = x*x*(3 - 2*x); y = y*y*(3 - 2*y); z = z*z*(3 - 2*z);
  const L = (a, b, c) => lerp(hash(X + a, Y + b, Z + c), hash(X + a + 1, Y + b, Z + c), x); return lerp(lerp(L(0, 0, 0), L(0, 1, 0), y), lerp(L(0, 0, 1), L(0, 1, 1), y), z);
};

/* ---- a surface out of a distance field: one point in every cell the surface runs through, then pulled exactly onto it ---- */
function skinOf(sdf, lo, hi, h) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i])/h) + 1), [nx, ny, nz] = n, F = new Float32Array(nx*ny*nz), at = (i, j, k) => i + nx*(j + ny*k), B = 5, far = h*B*.9;
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {          // blocks far from the surface need no closer look
    const d = sdf(lo[0] + (I + 2)*h, lo[1] + (J + 2)*h, lo[2] + (K + 2)*h), skip = Math.abs(d) > far*1.6;
    for (let k = K; k < Math.min(nz, K + B); k++) for (let j = J; j < Math.min(ny, J + B); j++) for (let i = I; i < Math.min(nx, I + B); i++) F[at(i, j, k)] = skip ? d : sdf(lo[0] + i*h, lo[1] + j*h, lo[2] + k*h);
  }
  const id = new Int32Array(nx*ny*nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0; const edge = (a, b, p, axis) => { const A = F[a], C = F[b]; if (A < 0 === C < 0) return; const t = A/(A - C); c++; x += p[0] + (axis === 0 ? t : 0); y += p[1] + (axis === 1 ? t : 0); z += p[2] + (axis === 2 ? t : 0); };
    for (let q = 0; q < 4; q++) { const u = q & 1, v = q >> 1; edge(at(i, j + u, k + v), at(i + 1, j + u, k + v), [0, u, v], 0); edge(at(i + u, j, k + v), at(i + u, j + 1, k + v), [u, 0, v], 1); edge(at(i + u, j + v, k), at(i + u, j + v, k + 1), [u, v, 0], 2); }
    if (!c) continue; id[at(i, j, k)] = pos.length/3; pos.push(lo[0] + (i + x/c)*h, lo[1] + (j + y/c)*h, lo[2] + (k + z/c)*h);
  }
  const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const P = new Float32Array(pos), N = new Float32Array(P.length), e = h*.35;
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2], gx, gy, gz;
    for (let r = 0; r < 3; r++) { gx = sdf(x + e, y, z) - sdf(x - e, y, z); gy = sdf(x, y + e, z) - sdf(x, y - e, z); gz = sdf(x, y, z + e) - sdf(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1, d = r < 2 ? clamp(sdf(x, y, z)*2*e/l, -h*.35, h*.35) : 0; gx /= l; gy /= l; gz /= l; x -= gx*d; y -= gy*d; z -= gz*d; }
    P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = gx; N[i + 1] = gy; N[i + 2] = gz;
  }
  return { P, N, I: idx };
}

/* ------------------------------------------------------------------ shaders */
const shared = { uTime: { value: 0 }, uL: { value: LIGHT }, uPx: { value: .001 }, uOcc: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) } };
const LIGHTING = /* glsl */`
  uniform vec4 uOcc[12]; uniform vec3 uL; uniform float uFace;
  vec2 occlude(vec3 p, vec3 n){                                            // x: the light of the room, y: the lamp
    float ao = 1., sh = 1.;
    for(int i=0;i<12;i++){ vec4 s = uOcc[i]; if(s.w <= 0.) continue; vec3 v = s.xyz - p; float d = max(length(v), 1e-3), up = clamp(dot(n, v/d)*.6+.4, 0., 1.);
      ao *= 1. - .66*up*min(1., s.w*s.w/(d*d)); float t = dot(v, uL), m = sqrt(max(d*d - t*t, 0.)); sh *= 1. - (1.-smoothstep(s.w*.4, s.w*1.4, m))*smoothstep(s.w*.3, s.w*1.2, t)*.85; }
    if(uFace > -.5) ao *= mix(.55, 1., smoothstep(-.02, .28, p.y + n.y*.12)); return vec2(ao, sh);
  }`;
/* the face: where the eyes and the mouth are open the skin and its hair are left out, point by point, so every edge is smooth */
const FACE = { ex: .1150, ey: -.092, ez: .160, r: .110, yaw: .36, tilt: .10, a: .069, b: .063, mw: .062, lip: -.303 };
const f4 = x => x.toFixed(4), FACES = /* glsl */`
  uniform vec2 uMouth, uLids; 
  float ell2(vec2 p, vec2 r){ float a = length(p/r), b = length(p/(r*r)); return a*(a - 1.)/max(b, 1e-3); }
  float eyeD(vec3 p){ vec3 q = vec3(abs(p.x) - ${f4(FACE.ex)}, p.y - ${f4(FACE.ey)}, p.z - ${f4(FACE.ez)}); float c = ${f4(Math.cos(FACE.yaw))}, s = ${f4(Math.sin(FACE.yaw))}, u = c*q.x - s*q.z, w = s*q.x + c*q.z; if(w < 0.) return 1.;
    vec2 e = vec2(${f4(Math.cos(FACE.tilt))}*u + ${f4(Math.sin(FACE.tilt))}*q.y, ${f4(Math.cos(FACE.tilt))}*q.y - ${f4(Math.sin(FACE.tilt))}*u); float k = uLids.x, n = e.x/${f4(FACE.a)}; e.y -= k*${f4(FACE.b)}*(uLids.y*(max(1. - n*n, -.4) - .5) - .12);
    float side = abs(e.x) - ${f4(FACE.a)}*(1. - .10*k), lid = abs(e.y) - .0012; return k > .97 ? max(lid, side) : max(ell2(e, vec2(${f4(FACE.a)}, max(${f4(FACE.b)}*(1. - k), .0012))), side); }
  float lipY(float x){ float a = min(1., abs(x)/${f4(FACE.mw)}); return ${f4(FACE.lip)} - .019*sin(2.5133*pow(a + 1e-4, .9)) + .015*a*a; }
  float mouthD(vec3 p){ if(uMouth.x < .01 || p.z < .2) return 1.; float w = ${f4(FACE.mw)}*(.80 + .10*uMouth.x), a = p.x/w, top = lipY(p.x), low = top - uMouth.x*0.105*pow(max(0., 1. - a*a), .72); return max(max(p.y - top, (low - p.y)*.8), abs(p.x) - w); }`;
/* how the parts move: the chin drops, the ears turn, the tail sways, a foreleg bends at elbow and wrist */
const MOVE = /* glsl */`
  uniform vec4 uJ1, uJ2, uJ3; uniform vec2 uEar, uTail; uniform float uBreath;
  vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
  void bend(vec4 J, float ry, inout vec3 q, inout vec3 n){ if(J.z == 0.) return; float a = J.z*smoothstep(J.x + J.w, J.x - J.w, ry); q.yz = rot(q.yz - J.xy, a) + J.xy; n.yz = rot(n.yz, a); }
  void move(vec3 r, vec3 w, inout vec3 q, inout vec3 n){
    if(w.x > 0.){ q.y -= uMouth.x*.095*w.x; q.z -= uMouth.x*.016*w.x; }
    if(w.y != 0.){ float s = sign(w.y), k = abs(w.y); vec3 c = vec3(s*.225, .175, -.03); float a = (s > 0. ? uEar.x : uEar.y)*k; q.xy = rot(q.xy - c.xy, -s*a) + c.xy; n.xy = rot(n.xy, -s*a); q.xz = rot(q.xz - c.xz, -s*a*.9) + c.xz; n.xz = rot(n.xz, -s*a*.9); }
    if(w.z > 0.){ float a = uTail.y*smoothstep(.12, .80, w.z); vec2 c = vec2(.20, -.12); q.yz = rot(q.yz - c, a) + c; n.yz = rot(n.yz, a); q.x += uTail.x*w.z*w.z; }
    if(uBreath != 0.){ float k = uBreath*smoothstep(.05, .5, r.y)*smoothstep(.95, .6, r.y); q += n*k; }
    bend(uJ3, r.y, q, n); bend(uJ2, r.y, q, n); bend(uJ1, r.y, q, n);
  }`;
const moves = () => ({ uMouth: { value: new THREE.Vector2() }, uLids: { value: new THREE.Vector2() }, uFace: { value: 0 }, uJ1: { value: new THREE.Vector4(-.15, 0, 0, .12) }, uJ2: { value: new THREE.Vector4(-.335, .0, 0, .055) }, uJ3: { value: new THREE.Vector4() }, uEar: { value: new THREE.Vector2() }, uTail: { value: new THREE.Vector2() }, uBreath: { value: 0 } });
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/* the skin under the coat: what is bare (nose, lips, pads, the inside of ears and mouth) is seen, the rest only shows between the hairs */
const skinMaterial = u => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared, ...u },
  vertexShader: `attribute vec3 aCol, aW; attribute float aBare; varying vec3 vC, vN, vV; varying vec2 vO; varying float vB; varying vec3 vR, vD; ${LIGHTING} ${FACES} ${MOVE}
    void main(){ vec3 q = position, n = normal; move(position, aW, q, n); vR = position; vD = q; vec4 w = modelMatrix*vec4(q, 1.); vN = normalize(mat3(modelMatrix)*n); vV = cameraPosition - w.xyz; vC = aCol; vB = aBare; vO = occlude(w.xyz, vN); gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uL; varying vec3 vC, vN, vV; varying vec2 vO; varying float vB; varying vec3 vR, vD; uniform float uFace; ${FACES}
    void main(){ vec3 tint = vC; if(uFace > .5){ float e = eyeD(vR), m = mouthD(vD); if(e < 0. || m < 0.) discard; if(!gl_FrontFacing){ gl_FragColor = vec4(m < e ? vec3(.10,.018,.02) : vec3(.012,.006,.004), 1.); return; } tint = mix(tint, vec3(.045,.022,.016), smoothstep(.0058, .0030, e)); tint = mix(tint, vec3(.36,.10,.075), smoothstep(.0050, .0015, m));
        if(vR.z > .2 && abs(vR.x) < .070){ float l = vR.y - lipY(vR.x); tint = mix(tint, vec3(.36,.12,.08), smoothstep(.0042, .0018, abs(l))*smoothstep(.066, .050, abs(vR.x))); tint = mix(tint, vec3(.45,.17,.12), .8*smoothstep(.0030, .0010, abs(vR.x))*step(0., l)*step(vR.y, -.245)); } }
      vec3 N = normalize(vN), E = normalize(vV); float nl = dot(N, uL), wrap = clamp((nl + .4)/1.4, 0., 1.), sh = mix(.4, 1., vO.y);
      vec3 c = tint*(mix(vec3(.52,.42,.36), vec3(.52,.55,.58), N.y*.5 + .5)*vO.x*.95 + vec3(1.,.93,.84)*wrap*sh*1.05)*mix(.86, 1., vB);
      vec3 H = normalize(uL + E); c += vB*vec3(1.,.97,.94)*(pow(max(0., dot(N, H)), 40.)*.30 + pow(max(0., dot(N, H)), 9.)*.07)*sh; c += tint*vB*pow(1. - max(0., dot(N, E)), 3.)*.35; gl_FragColor = vec4(c, 1.); ${END} }` });

/* one hair: a thin strip that rises, leans with the coat and gets narrower toward its tip */
const SEG = 5, strip = (() => { const p = [], i = []; for (let k = 0; k <= SEG; k++) { p.push(-1, k/SEG, 0, 1, k/SEG, 0); if (k < SEG) i.push(k*2, k*2 + 1, k*2 + 2, k*2 + 1, k*2 + 3, k*2 + 2); } return { p: new THREE.Float32BufferAttribute(p, 3), i }; })();
const hairMaterial = u => new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...shared, ...u },
  vertexShader: `attribute vec4 iRoot, iNor, iComb, iCol, iLock; attribute vec3 iW; uniform float uTime, uPx; varying float vT, vA; varying vec3 vC, vN, vX, vV, vS; varying vec2 vO; ${LIGHTING} ${FACES} ${MOVE}
    vec3 J, K, nb; float len;
    vec3 hairAt(float h){ vec3 lean = iComb.xyz*(h*.70 + h*h*.60) + (J*.30 + vec3(sin(uTime*1.2 + iRoot.y*4.), 0., cos(uTime + iRoot.x*4.))*.025)*h*h;
      vec3 q = iRoot.xyz - iNor.xyz*.003 + (iNor.xyz*h*(.66 - .36*h) + lean)*len + iLock.xyz*.50*h*h*smoothstep(.015, .08, len) + K*sin(h*4. + iNor.w*6.28)*len*.055*h; q.y -= h*h*len*iComb.w;
      nb = normalize(iNor.xyz + iComb.xyz*.25*h - iLock.xyz*7.*h + J*.10); move(iRoot.xyz, iW, q, nb); return q; }
    void main(){ vec3 q0 = iRoot.xyz, n0 = iNor.xyz; move(iRoot.xyz, iW, q0, n0); if(uFace > .5 && (eyeD(iRoot.xyz) < .0055 || mouthD(q0) < .002)){ gl_Position = vec4(0., 0., -9., 1.); return; }
      q0 = (modelMatrix*vec4(q0, 1.)).xyz;
      if(dot(normalize(mat3(modelMatrix)*n0), normalize(cameraPosition - q0)) < -.42){ gl_Position = vec4(0., 0., -9., 1.); return; }          // on the far side: nobody sees it
      float t = position.y, s = iNor.w, s2 = iCol.w; vT = t; vC = iCol.rgb; vS = vec3(s, s2, iLock.w);
      J = fract(vec3(s*17.3, s2*23.1, s*s2*91.7))*2. - 1.; K = normalize(cross(iNor.xyz, J) + 1e-4); if(s2 > .965) J *= 2.2;
      len = iRoot.w*mix(.50, 1.22, s)*mix(.78, 1.16, iLock.w); vec3 d = hairAt(t + .06), p = hairAt(t); d -= p;
      vec4 w = modelMatrix*vec4(p, 1.); w.y = max(w.y, .004); vX = normalize(mat3(modelMatrix)*d); vN = normalize(mat3(modelMatrix)*nb); vV = cameraPosition - w.xyz; vO = occlude(w.xyz, vN);
      if(uFace < -.5) w.y = (modelMatrix*vec4(p, 1.)).y; float wide = .00098*clamp(iRoot.w/.08, .6, 1.)*mix(.75, 1.25, s2)*(1. - pow(t, 2.2)*.92), px = uPx*length(vV)*.55; vA = min(1., wide/px); wide = max(wide, px);
      w.xyz += normalize(cross(vX, vV))*position.x*wide; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uL; uniform float uFace; varying float vT, vA; varying vec3 vC, vN, vX, vV, vS; varying vec2 vO;
    void main(){ float r1 = fract(vS.x*37.7), r2 = fract(vS.x*71.3), tip = smoothstep(-.05, .65, vT); vec3 al = vC*mix(vec3(.58,.44,.34), vec3(1.05), tip);
      al *= (uFace < -.5 ? mix(.93, 1.05, r1) : mix(.70, 1.16, r1))*mix(.84, 1.10, vS.z)*mix(vec3(1.), vec3(1.,.90,.76), r2*.7);
      vec3 T = normalize(vX), N = normalize(vN), E = normalize(vV); float tl = dot(T, uL), sl = sqrt(max(0., 1. - tl*tl)), nl = dot(N, uL), wrap = clamp((nl + .42)/1.42, 0., 1.); wrap *= wrap*.35 + .65;
      float shade = mix(.46, 1., vO.y), root = mix(.42, 1., smoothstep(0., .6, vT));
      vec3 c = al*(mix(vec3(.60,.49,.42), vec3(.62,.66,.71), N.y*.5 + .5)*vO.x*.86*root + vec3(1.,.93,.84)*wrap*mix(.72, 1., sl)*shade*mix(.66, 1., root)*1.04);
      vec3 H = normalize(uL + E); float h1 = dot(normalize(T + N*(-.10 + (vS.x - .5)*.22)), H), h2 = dot(normalize(T + N*(.16 + (vS.x - .5)*.25)), H), lit = smoothstep(-.15, .5, nl)*shade*root;
      c += vec3(1.,.96,.9)*pow(max(0., 1. - h1*h1), 60.)*.07*lit + al*vec3(1.,.9,.78)*pow(max(0., 1. - h2*h2), 11.)*.32*lit;
      vec3 B = normalize(vec3(.78,.5,-.62)); float tb = dot(T, B), rim = pow(1. - clamp(dot(N, E), 0., 1.), 2.4)*clamp(dot(N, B)*.6 + .45, 0., 1.); c += (al*.95 + .03)*rim*sqrt(max(0., 1. - tb*tb))*vec3(1.,.95,.88)*.80*mix(.4, 1., vO.x)*smoothstep(.1, .8, vT);
      gl_FragColor = vec4(c, vA); ${END} }` });

/* ---- a furry part. style(p, n, out) says for every point: colour, how long the hair is, which way it is combed, bare or not, what moves it ---- */
const thick = small ? .55 : .82; let hairs = 0;
function furry(parent, shape, style, { dense = 34000, lock = .045, u = moves() } = {}) {
  const { P, N, I } = shape.sdf ? skinOf(shape.sdf, shape.lo, shape.hi, shape.h) : shape, n = P.length/3, col = new Float32Array(P.length), bare = new Float32Array(n), W = new Float32Array(P.length), len = new Float32Array(n), p = V(), nn = V();
  const o = { col: new THREE.Color(), len: 0, comb: V(), bare: 0, w: V(), fall: .1 }, look = () => { o.bare = 0; o.skin = null; o.w.set(0, 0, 0); o.fall = .1; style(p, nn, o); };
  for (let i = 0; i < n; i++) { p.fromArray(P, i*3); nn.fromArray(N, i*3); look(); (o.skin || o.col).toArray(col, i*3); bare[i] = o.bare; o.w.toArray(W, i*3); len[i] = o.len; }
  const g = new THREE.BufferGeometry(), A = (k, a, z) => g.setAttribute(k, new THREE.BufferAttribute(a, z)); A('position', P, 3); A('normal', N, 3); A('aCol', col, 3); A('aW', W, 3); A('aBare', bare, 1); g.setIndex(I);
  const skin = new THREE.Mesh(g, skinMaterial(u)); skin.frustumCulled = false; parent.add(skin);
  const cum = new Float32Array(I.length/3), a = V(), b = V(), c = V(); let total = 0;
  for (let f = 0; f < I.length; f += 3) { const l = (len[I[f]] + len[I[f + 1]] + len[I[f + 2]])/3; a.fromArray(P, I[f]*3); b.fromArray(P, I[f + 1]*3).sub(a); c.fromArray(P, I[f + 2]*3).sub(a); total += b.cross(c).length()*.5*(l < .005 ? 0 : clamp(.10/l, .8, 3.2)); cum[f/3] = total; }
  const count = Math.round(total*dense*thick), R = new Float32Array(count*4), Q = new Float32Array(count*4), C = new Float32Array(count*4), K = new Float32Array(count*4), L = new Float32Array(count*4), X = new Float32Array(count*3); let m = 0;
  for (let q = 0; q < count; q++) {
    const pick = rnd()*total; let s = 0, e = cum.length - 1; while (s < e) { const mid = s + e >> 1; if (cum[mid] < pick) s = mid + 1; else e = mid; }
    let v = rnd(), w = rnd(); if (v + w > 1) { v = 1 - v; w = 1 - w; } const t = 1 - v - w, i = I[s*3]*3, j = I[s*3 + 1]*3, k = I[s*3 + 2]*3, mix = (F, z) => F[i + z]*t + F[j + z]*v + F[k + z]*w;
    p.set(mix(P, 0), mix(P, 1), mix(P, 2)); nn.set(mix(N, 0), mix(N, 1), mix(N, 2)).normalize(); look(); if (o.len < .004) continue;
    o.comb.addScaledVector(nn, -o.comb.dot(nn)); if (o.comb.length() > 1) o.comb.normalize();
    // the lock it belongs to: hairs lean toward the middle of theirs
    const S = lock, x0 = Math.floor(p.x/S - .5), y0 = Math.floor(p.y/S - .5), z0 = Math.floor(p.z/S - .5); let best = 9, bx = 0, by = 0, bz = 0, bi = 0;
    for (let z = z0; z < z0 + 2; z++) for (let y = y0; y < y0 + 2; y++) for (let x = x0; x < x0 + 2; x++) { const r = hash(x, y, z), dx = (x + r)*S - p.x, dy = (y + r*7.3 % 1)*S - p.y, dz = (z + r*13.7 % 1)*S - p.z, d = dx*dx + dy*dy + dz*dz; if (d < best) { best = d; bx = dx; by = dy; bz = dz; bi = r; } }
    R.set([p.x, p.y, p.z, o.len], m*4); Q.set([nn.x, nn.y, nn.z, rnd()], m*4); C.set([o.comb.x, o.comb.y, o.comb.z, o.fall], m*4); K.set([o.col.r, o.col.g, o.col.b, rnd()], m*4); L.set([bx, by, bz, bi], m*4); o.w.toArray(X, m*3); m++;
  }
  const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', strip.p); G.setIndex(strip.i); for (const [k, d, z] of [['iRoot', R, 4], ['iNor', Q, 4], ['iComb', C, 4], ['iCol', K, 4], ['iLock', L, 4], ['iW', X, 3]]) G.setAttribute(k, new THREE.InstancedBufferAttribute(d.subarray(0, m*z), z)); G.instanceCount = m; hairs += m;
  const coat = new THREE.Mesh(G, hairMaterial(u)); coat.frustumCulled = false; coat.renderOrder = 2; parent.add(coat); return { skin, coat, u };
}

/* ------------------------------------------------------------------ the coat */
const C = Object.fromEntries(Object.entries({ orange: '#d1752a', light: '#eaa259', stripe: '#98450f', cream: '#f3dfc4', white: '#f1e4d2', pink: '#e6a298', ear: '#eeb0a2', skin: '#b87440', plush: '#ecd3d3' }).map(([k, v]) => [k, new THREE.Color(v)]));
const wave = (x, sharp = .32) => ss(.5 - sharp, .5 + sharp, .5 + .5*Math.sin(x));
const flow = (p, f, a, out) => { out.x += (noise(p.x*f + 11, p.y*f, p.z*f) - .5)*a; out.y += (noise(p.x*f, p.y*f + 23, p.z*f) - .5)*a; out.z += (noise(p.x*f, p.y*f, p.z*f + 37) - .5)*a; };          // the coat does not lie perfectly
const cat = new THREE.Group(), headG = new THREE.Group(), rig = new THREE.Group(), skull = new THREE.Group(); scene.add(cat); cat.add(rig); rig.add(headG); headG.add(skull); skull.position.set(0, .165, .175);

/* ---- head: a kitten's skull with a high forehead, the face low in it, broad whisker pads and ears at its sides ---- */
const lipY = x => { const a = Math.min(1, Math.abs(x)/FACE.mw); return FACE.lip - .017*Math.sin(Math.PI*.8*Math.pow(a, .9)) + .004*a*a; };
const earAt = (x, y, z, s) => { x = x*s - .232; y -= .165; z += .03; const c = Math.cos(.60), d = Math.sin(.60), u = c*x - d*y, v = d*x + c*y, e = Math.cos(.38), f = Math.sin(.38); return [e*u - f*z, v, f*u + e*z]; };          // across, up, thick
const EARH = .300, earWide = v => { const t = clamp(v/EARH, -.3, 1); return .148*Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 1.22)), .80) + .006; };
const earSDF = (x, y, z, s) => {
  const [u, v, w] = earAt(x, y, z, s), t = clamp(v/EARH), wide = earWide(v), deep = .070*(1 - t) + .018;
  let d = (Math.hypot(u/wide, w/deep) - 1)*Math.min(wide, deep); d = Math.max(d, v - EARH); const scoop = (Math.hypot(u/(wide*.84), (w - deep*1.2)/(deep*1.55)) - 1)*Math.min(wide, deep)*.9; return smax(d, -Math.max(scoop, .03 - v), .016);
};
const eyeAt = (x, y, z, s) => { x = x*s - FACE.ex; y -= FACE.ey; z -= FACE.ez; const c = Math.cos(FACE.yaw), d = Math.sin(FACE.yaw), u = c*x - d*z, w = d*x + c*z, e = Math.cos(FACE.tilt), f = Math.sin(FACE.tilt); return [e*u + f*y, e*y - f*u, w]; };          // across (outward), up, out
const headSDF = (x, y, z) => {
  const s = x < 0 ? -1 : 1, X = Math.abs(x);
  let d = ell(x, y - .048, z + .04, .372, .346, .350); d = smin(d, ell(X - .165, y + .135, z - .02, .195, .165, .215), .12); d = smin(d, cap(x, y, z, 0, -.03, .225, 0, -.195, .272, .088, .064), .07);
  d = smin(d, ell(X - .056, y + .268, z - .262, .086, .066, .090), .055); d = smin(d, ell(X - .135, y + .225, z - .165, .100, .095, .130), .08); d = smin(d, ell(x, y + .285, z - .10, .185, .105, .185), .08); d = smin(d, ell(x, y + .338, z - .246, .074, .050, .082), .035);
  const [u, v, w] = eyeAt(x, y, z, s), sk = Math.hypot(u, v, w); d = smin(d, sk - FACE.r*1.025, .02); return smin(d, earSDF(x, y, z, s), .05);
};
const eyeEdge = (x, y, z) => { const [u, v, w] = eyeAt(x, y, z, x < 0 ? -1 : 1); if (w < 0) return 1; return (Math.hypot(u/FACE.a, v/FACE.b) - 1)*FACE.a; };
const headU = moves(); headU.uFace.value = 1;
furry(skull, { sdf: headSDF, lo: [-.56, -.42, -.46], hi: [.56, .56, .44], h: .0108 }, (p, n, o) => {
  const { x, y, z } = p, s = x < 0 ? -1 : 1, X = Math.abs(x), eye = eyeEdge(x, y, z), [eu, ev, ew] = eyeAt(x, y, z, s), [a, b, c] = earAt(x, y, z, s), ear = X > .1 && y > .08 ? ss(.0, .08, b) : 0, k = noise(x*11 + 5, y*11, z*11), k2 = noise(x*26, y*26 + 5, z*26), dl = y - lipY(x), front = ss(-.02, .25, z);
  o.w.set(ss(0, .075, -dl)*ss(.18, .05, X)*ss(.10, .24, z), s*ss(.02, .16, b)*ss(.19, .13, Math.abs(a))*(X > .08 && y > .05 ? 1 : 0), 0);
  // white: the muzzle and chin, a patch over each eye toward the brow, a soft edge below it
  const muzzle = Math.max(ss(.085, -.045, ell(X - .062, y + .275, z - .30, .125, .068, .12) + (k2 - .5)*.05), ss(-.235, -.30, y + (k - .5)*.05)*ss(-.1, .08, z)), patch = Math.max(ss(1.45, .35, Math.hypot((X - .112 - y*.2)/.034, (y - .015)/.070) + (k2 - .5)*.5)*.66, ss(1.4, .4, Math.hypot((X - .088)/.028, (y + .10)/.065))*.8, ss(1.5, .3, Math.hypot((X - .165)/.105, (y + .185)/.050) + (k2 - .5)*.4)*.85)*ss(.05, .15, z), cream = Math.max(muzzle, patch);
  // dark: the M on the brow running back over the head, a line from the corner of the eye, bars over the cheek
  const up = ss(.03, .10, y)*ss(-.42, -.05, z), lines = Math.max(ss(.022, .008, Math.abs(X - .030 - y*.05)), ss(.024, .009, Math.abs(X - .088 - (y - .1)*.22)), ss(.026, .010, Math.abs(X - .158 - (y - .1)*.30))*.9);
  let st = up*lines*(.65 + .5*k2); st = Math.max(st, ss(.20, .26, X)*ss(.10, .02, y)*ss(-.26, -.18, y)*ss(-.22, .02, z)*wave((y + .05 - X*.25)*50 + (k - .5)*2.4)*.95, ss(.015, .004, Math.abs(y + .105 + (X - .22)*.30))*ss(.195, .22, X)*ss(.33, .25, X), ss(-.02, -.16, z)*wave(y*30 + (k - .5)*4)*.7*(1 - ear));
  const brow = ss(.10, .03, y)*ss(.06, .02, X)*ss(.1, .2, z)*.25;
  o.col.copy(C.orange).lerp(C.light, clamp(.55*k + .35*(k2 - .3) + .25*up*(1 - lines))).lerp(C.stripe, clamp(st*.9 + brow)*(1 - cream)).lerp(C.white, cream);
  // velvet round eyes and nose, longer over the brow, long loose tufts at the cheeks
  const r = Math.hypot(x, y + .16); o.comb.set(x*1.5, (y + .20)*1.25, -.42 - r*.5).normalize(); o.comb.lerp(V(x*.9, -.75, -.6), ss(.06, -.25, z)); const cheek = ss(.19, .33, X)*ss(.12, -.02, y)*(1 - ear); o.comb.lerp(V(s*.95, -.42, -.15), cheek*.75); flow(p, 9, .75*(1 - .75*front*(1 - cheek)), o.comb);
  o.len = lerp(.115, .034, front); o.len = lerp(o.len, .110, up*ss(.14, .36, y)); o.len = lerp(o.len, .150, cheek*ss(-.36, -.15, y)*ss(-.3, -.05, z)); o.len = lerp(o.len, .085, ss(-.28, -.36, y)*ss(.24, .1, z)); o.len = lerp(o.len, .0165, dl < 0 ? 0 : ss(.05, -.01, ell(X - .056, y + .268, z - .29, .095, .075, .09)));
  o.len *= lerp(.42, 1, ss(.0, .06, eye))*lerp(.75, 1.25, k2); if (eye < 0) o.len = .012; if (Math.abs(X) < .062 && z > .2 && Math.abs(dl) < .008) o.len *= ss(.0005, .008, Math.abs(dl)); if (X < .006 && z > .3 && dl > 0 && y < -.24) o.len *= .3; o.skin = V2(o.col, lerp(.30, .04, muzzle));
  if (ear > .01) {
    const w = earWide(b), dp = .070*(1 - clamp(b/EARH)) + .018, inside = Math.max(ss(.05, .32, n.z*.95 - n.x*s*.05), ss(-.75, -.45, c/dp)*ss(.85, .65, Math.abs(a)/w)*ss(.03, .06, b))*ss(.97, .78, Math.abs(a)/w)*ear; o.comb.lerp(V(s*.45, .85, -.15), ear*(1 - inside)*.8); o.len = lerp(o.len, lerp(.105, .042, ss(.04, .24, b)), ear*(1 - inside)); o.fall = .05;
    if (inside > .4) { o.skin = new THREE.Color().copy(C.ear).lerp(C.pink, .5*ss(.2, .02, b)); o.bare = .1; const t = ss(.55, -.6, a/w)*ss(.24, .06, b); o.len = lerp(.018, .150, t)*lerp(.6, 1.2, k2); o.col.copy(C.cream).lerp(C.ear, .45*(1 - t)); o.comb.set(s*.55, .75, .35); flow(p, 20, .5, o.comb); o.fall = .05; }
  }
  const nose = ell(x, y + .222, z - .338, .050, .033, .040); if (nose < 0) o.len = 0; else o.len *= ss(-.008, .006, nose);
}, { u: headU, dense: 72000 });

/* ---- nose, and the inside of the mouth ---- */
const soft = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .55, clearcoat: .25, clearcoatRoughness: .4, ...o });
const solidOf = (sdf, lo, hi, h, material) => { const { P, N, I } = skinOf(sdf, lo, hi, h), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return new THREE.Mesh(g, material); };
const noseM = solidOf((x, y, z) => { const X = Math.abs(x), w = lerp(.012, .044, ss(-.032, .014, y)); let d = ell(x, y, z, w, .028, .030); d = smin(d, ell(X - .024, y - .003, z + .002, .020, .017, .026), .014); d = smax(d, -ell(X - .023, y + .005, z - .024, .0085, .0055, .011), .005); return smax(d, -(Math.hypot(X, z - .034) - .0022), .004); }, [-.065, -.045, -.05], [.065, .045, .05], .003, soft('#f4958c', { emissive: '#a8433c', emissiveIntensity: .22 })); noseM.scale.setScalar(1.14); noseM.position.set(0, -.222, .336); noseM.rotation.x = -.10; skull.add(noseM);
const cave = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `varying vec3 vP; void main(){ gl_FragColor = vec4(mix(vec3(.13,.018,.022), vec3(.55,.14,.14), smoothstep(-.9, .5, vP.z)), 1.); ${END} }` })); cave.position.set(0, -.342, .240); cave.scale.set(.066, .054, .076); skull.add(cave);
const tongue = solidOf((x, y, z) => smax(ell(x, y, z, .040, .016, .062), -ell(x, y - .017, z, .006, .006, .06), .010), [-.06, -.04, -.08], [.06, .04, .08], .004, soft('#ec8086')); skull.add(tongue);
const fangs = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.ConeGeometry(.0055, .020, 12), soft('#fffaf0', { roughness: .3 })); m.position.set(s*.032, -.322, .318); m.rotation.x = Math.PI; skull.add(m); return m; });

/* ---- eyes: blue-grey, as kittens have them, with a wide pupil ---- */
const eyeU = { ...shared, uLook: { value: new THREE.Vector2() }, uPupil: { value: .63 } }, eyeMat = new THREE.ShaderMaterial({ uniforms: eyeU,
  vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vec4 w = modelMatrix*vec4(position, 1.); vN = normalize(mat3(modelMatrix)*normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vP, vN, vV; uniform vec2 uLook; uniform float uPupil;
    float h1(float n){ return fract(sin(n)*43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(h1(i), h1(i + 1.), f); }
    float spot(vec2 p, vec2 c, vec2 r){ return smoothstep(1.25, .75, length((p - c)/r)); }
    void main(){ vec3 P = normalize(vP), N = normalize(vN), E = normalize(vV); vec2 g = P.xy/.645, q = (P.xy - uLook)/.67; float r = length(q), a = atan(q.y, q.x), fib = .55*n1(a*19. + 60. + n1(r*7.)*2.) + .45*n1(a*47. + 9.);
      vec3 iris = mix(vec3(.19,.255,.30), vec3(.065,.105,.14), smoothstep(.55, .95, r)); iris = mix(iris, vec3(.24,.25,.215), .5*smoothstep(uPupil + .22, uPupil + .02, r)); iris *= .62 + .75*fib; iris *= .60 + .95*smoothstep(.6, -.8, q.y + q.x*.25);
      vec3 c = mix(vec3(.006,.006,.008), iris, smoothstep(uPupil - .035, uPupil + .045, r)); c = mix(c, vec3(.018,.022,.028), smoothstep(.80, 1.0, r)); c *= mix(.22, 1., smoothstep(1.02, .35, g.y));
      vec3 R = reflect(-E, N); float fr = .03 + .6*pow(1. - max(0., dot(N, E)), 4.); c += mix(vec3(.30,.22,.17), vec3(.72,.80,.88), smoothstep(-.3, .6, R.y))*fr*.7; c += vec3(.35,.42,.48)*.16*smoothstep(.15, .75, R.y)*smoothstep(.95, .5, g.y);
      c = mix(c, vec3(1.), .96*spot(g, vec2(-.22,.40), vec2(.135,.155))); c += vec3(.8,.82,.85)*.35*spot(g, vec2(.34,-.34), vec2(.10,.07));
      gl_FragColor = vec4(c, 1.); ${END} }` });
for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.SphereGeometry(FACE.r, 64, 48), eyeMat); g.position.set(s*FACE.ex, FACE.ey, FACE.ez); g.rotation.set(0, s*FACE.yaw, 0); skull.add(g); const back = new THREE.Mesh(new THREE.SphereGeometry(FACE.r*1.10, 32, 24), new THREE.MeshBasicMaterial({ color: '#170c08', side: THREE.BackSide })); g.add(back); }

/* ---- whiskers ---- */
const whiskers = [], hairline = (pts, r, material) => { const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, 24, r, 5), p = g.attributes.position, c = V(); for (let i = 0; i <= 24; i++) { curve.getPointAt(i/24, c); const k = 1 - .92*(i/24)**1.1; for (let j = 0; j <= 5; j++) { const q = i*6 + j; p.setXYZ(q, c.x + (p.getX(q) - c.x)*k, c.y + (p.getY(q) - c.y)*k, c.z + (p.getZ(q) - c.z)*k); } } return new THREE.Mesh(g, material); };
const whiskerMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .3, emissive: '#c8c0b6', emissiveIntensity: .5 });
for (const s of [-1, 1]) {
  const g = new THREE.Group(); g.position.set(s*.090, -.262, .325); skull.add(g); whiskers.push({ g, s });
  [[.020, .46, .09, .03], [.010, .54, .02, .0], [-.002, .56, -.07, .0], [-.013, .50, -.16, .02], [-.022, .40, -.22, .04], [.004, .38, -.02, .05], [-.010, .34, -.13, .06]].forEach(([y, l, d, f], i) => g.add(hairline([V(s*(i % 3)*.010, y, -.004*(i % 3)), V(s*l*.33, y + d*.35 + .030, .015 + f), V(s*l*.70, y + d*.8 + .020, -.01 + f), V(s*l, y + d*1.35 - .035, -.06 + f)], .00155, whiskerMat)));
  for (const [x, l, k] of [[.125, .20, .35], [.140, .17, .75], [.110, .15, .1]]) skull.add(hairline([V(s*x, .015, .268), V(s*(x + l*.25*k), .015 + l*.5, .33), V(s*(x + l*.75*k), .015 + l, .30)], .0011, whiskerMat));
}

/* ---- body: standing; it turns about its hips ---- */
const HIP = V(0, .46, -.36), torso = new THREE.Group(), trunk = new THREE.Group(); rig.add(torso); torso.add(trunk); trunk.position.copy(HIP).negate();
const bodySDF = (x, y, z) => {
  let d = ell(x, y - .505, z - .10, .205, .215, .235); d = smin(d, ell(x, y - .490, z + .13, .205, .200, .30), .10); d = smin(d, ell(x, y - .495, z + .37, .205, .205, .215), .10); return smin(d, cap(x, y, z, 0, .58, .15, 0, .73, .29, .185, .165), .10);
};
const trunkF = furry(trunk, { sdf: bodySDF, lo: [-.30, .22, -.66], hi: [.30, .96, .54], h: .0165 }, (p, n, o) => {
  const { x, y, z } = p, X = Math.abs(x), k = noise(x*7 + 3, y*7, z*7), k2 = noise(x*17, y*17 + 9, z*17), under = ss(.10, -.55, n.y), front = ss(.12, .26, z), bib = ss(.06, -.05, X - lerp(.10, .145, ss(.45, .75, y)) + (k - .5)*.10)*Math.max(front*ss(.86, .74, y), under), belly = under*ss(.20, .10, X + (k - .5)*.1);
  const pale = Math.max(bib, belly*.9), st = wave(z*27 + Math.sin(y*9)*1.1 + (k - .5)*4, .40)*ss(-.35, .1, n.y)*(1 - pale);
  o.col.copy(C.orange).lerp(C.light, clamp(.6*k + .4*(k2 - .35) + .25*under)).lerp(C.stripe, clamp(st*.74 + ss(.07, .02, X)*ss(.3, .8, n.y)*.4)).lerp(C.white, pale);
  o.comb.set(x*.9, -.55 - .4*under, -.85); if (front > 0) o.comb.lerp(V(x*1.1, -1, .12), front); flow(p, 6, 1.0, o.comb); o.len = lerp(lerp(.088, .072, under), .125, front*ss(.44, .58, y))*lerp(.74, 1.26, k2); o.skin = V2(o.col, .35); o.fall = .18;
}, { dense: 56000, lock: .052 }), bodyU = trunkF.u;

/* ---- legs: each hangs from its pivot; elbow and wrist, or knee, hock and toes, bend the skin ---- */
const FORE = { piv: [.112, .425, .165], sole: [-.425, .024], A: [-.17, 0], B: [-.33, 0] }, HIND = { piv: [.118, .445, -.355], sole: [-.445, .020], A: [-.125, .060], B: [-.262, -.048], T: [-.378, -.012] };
const pads = (x, y, z, b, c) => Math.min(ell(x, y - b - .013, z - c + .002, .033, .015, .027), ...[[-.043, .040], [-.0155, .060], [.0155, .060], [.043, .040]].map(([a, q]) => ell(x - a, y - b - .016, z - c - q + .006, .0135, .014, .0165)));
const paw = (x, y, z, b, c, d) => { d = smin(d, ell(x, y - b - .040, z - c - .008, .066, .042, .072), .03); for (const [a, q] of [[-.043, .048], [-.015, .070], [.015, .070], [.043, .048]]) d = smin(d, ell(x - a, y - b - .034, z - c - q, .0235, .031, .030), .009); return smin(d, pads(x, y, z, b, c), .005); };
const foreSDF = (x, y, z) => paw(x, y, z, FORE.sole[0], FORE.sole[1] - .004, smin(cap(x, y, z, 0, .03, -.01, 0, -.17, 0, .100, .064), cap(x, y, z, 0, -.17, 0, 0, -.355, 0, .064, .052), .02));
const hindSDF = (x, y, z) => { let d = ell(x, y + .035, z - .012, .092, .150, .135); d = smin(d, cap(x, y, z, 0, -.115, .045, 0, -.255, -.046, .078, .045), .05); d = smin(d, cap(x, y, z, 0, -.255, -.046, 0, -.385, -.012, .044, .046), .02); return paw(x, y, z, HIND.sole[0], HIND.sole[1] - .004, d); };
const limbs = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([s, hind], i) => {
  const D = hind ? HIND : FORE, g = new THREE.Group(); g.rotation.order = 'ZYX'; rig.add(g); const u = moves(); u.uJ1.value.set(D.A[0], D.A[1], 0, hind ? .055 : .06); u.uJ2.value.set(D.B[0], D.B[1], 0, hind ? .035 : .040); if (hind) u.uJ3.value.set(D.T[0], D.T[1], 0, .028);
  const f = furry(g, { sdf: hind ? hindSDF : foreSDF, lo: [-.13, -.475, -.17], hi: [.13, .16, .18], h: .0115 }, (p, n, o) => {
    const { x, y, z } = p, k = noise(x*9 + i*3, y*9, z*9), k2 = noise(x*22, y*22 + i, z*22), top = hind ? -.30 : -.29, sock = ss(top + .035, top - .035, y + (k - .5)*.09), inner = ss(.2, .7, -n.x*s)*ss(.0, -.12, y)*.75; o.col.copy(C.orange).lerp(C.light, clamp(.6*k + .4*(k2 - .3))).lerp(C.stripe, wave((hind && y > -.12 ? Math.hypot(y - .10, z + .05)*40 : y*48) + (k - .5)*3)*.70*(1 - sock)).lerp(C.white, Math.max(sock, inner));
    o.len = lerp(.030, .082, ss(-.34, .0, y))*lerp(.75, 1.25, k2); o.len = lerp(o.len, .021, ss(-.33, -.40, y)); o.comb.set(x*1.5, -1, hind ? -.35 : -.15); if (y < -.37) o.comb.lerp(V(x*4, -.25, 1), ss(-.37, -.41, y)); flow(p, 9, .6*(1 - sock), o.comb); o.fall = .1; const pad = pads(x, y, z, D.sole[0], D.sole[1] - .004); if (pad < .0085) { o.len = 0; o.bare = .6; o.col.copy(C.pink); } else { o.len *= ss(.007, .019, pad); o.skin = V2(o.col, .25); }
    if (z > D.sole[1] + .052 && y < -.37 && Math.min(...[-.029, 0, .029].map(a => Math.abs(x - a))) < .0028) { o.col.lerp(C.orange, .45); o.len *= .5; }
  }, { dense: 58000, lock: .036, u });
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), ang = (a, b) => Math.atan2(-(b[1] - a[1]), -(b[0] - a[0])), O = [0, 0];
  return { s, hind, g, u: f.u, D, a: len(O, D.A), b: len(D.A, D.B), a0: ang(O, D.A), b0: ang(D.A, D.B), k: hind ? -1 : 1, at: V(), from: V(), swing: false, phase: [.25, .75, .0, .5][i], y: 0, tip: 0, set: false };
});

/* ---- tail: held up with a soft hook, as a friendly cat does ---- */
const tailLine = new THREE.CatmullRomCurve3([V(0, -.02, .06), V(0, .03, -.09), V(0, .14, -.19), V(0, .28, -.225), V(0, .41, -.20), V(0, .50, -.13)]), tailPts = tailLine.getSpacedPoints(26);
const alongTail = (x, y, z) => { let best = 9, t = 0; for (let i = 0; i < 26; i++) { const a = tailPts[i], b = tailPts[i + 1], bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, u = clamp(((x - a.x)*bx + (y - a.y)*by + (z - a.z)*bz)/(bx*bx + by*by + bz*bz)), d = Math.hypot(x - a.x - bx*u, y - a.y - by*u, z - a.z - bz*u); if (d < best) { best = d; t = (i + u)/26; } } return [best, t]; };
const tailG = new THREE.Group(); tailG.rotation.order = 'YXZ'; rig.add(tailG); const TAIL = V(0, .565, -.545);
const tail = furry(tailG, { sdf: (x, y, z) => { const [d, t] = alongTail(x, y, z); return d - lerp(.047, .022, t); }, lo: [-.09, -.10, -.31], hi: [.09, .56, .14], h: .013 }, (p, n, o) => {
  const [, t] = alongTail(p.x, p.y, p.z), k = noise(p.x*8, p.y*8, p.z*8); tailLine.getTangentAt(clamp(t, .001, .999), o.comb); flow(p, 9, .6, o.comb); o.col.copy(C.orange).lerp(C.light, .7*k).lerp(C.stripe, wave(t*40 + (k - .5)*2.5)*.78); o.len = lerp(.080, .075, t); o.fall = .04; o.w.z = Math.max(.001, t); o.skin = V2(o.col, .35);
}, { dense: 46000 });

/* ---- floor: only the shadow it throws ---- */
const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: shared, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vW; uniform vec4 uOcc[12]; uniform vec3 uL; void main(){ float ao = 1., sh = 1.; for(int i=0;i<12;i++){ vec4 s = uOcc[i]; if(s.w <= 0.) continue; vec3 v = s.xyz - vW; float d2 = dot(v, v), t = dot(v, uL), m = sqrt(max(d2 - t*t, 0.)); ao *= 1. - .75*min(1., pow(s.w*s.w/d2, 1.15)); sh *= 1. - .42*(1. - smoothstep(s.w*.25, s.w*1.75, m)); }
    gl_FragColor = vec4(.20,.13,.10, (1. - ao*sh)*.62); }` })); floor.rotation.x = -Math.PI/2; floor.position.y = .001; floor.renderOrder = 1; scene.add(floor);
scene.add(new THREE.HemisphereLight('#f4f9ff', '#d8b4a0', 1.9)); const sun = new THREE.DirectionalLight('#fff1de', 2.1); sun.position.copy(LIGHT).multiplyScalar(5); scene.add(sun);

/* --------------------------------------------------------------- animation */
const ease = (a, b, rate, dt) => a + (b - a)*(1 - Math.exp(-dt*rate)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), HOME = .55, NECK = V(0, .70, .27), WALK = .56, STEP = .19, DUTY = .62;
const act = { name: 'idle', t: 0, a: 0, stage: 0 }, me = { x: 0, z: 0, h: HOME, v: 0, turn: 0, lie: 0, rear: 0, wave: 0, sway: 0, jaw: 0, tilt: 0, nod: 0, close: 0, ears: 0, whisk: 0, gait: 0, go: 0, call: 0, soft: 1 }, want = {};
let now = 0, blink = 2.4, twitch = 3, flick = 1.5, puff = 0, reach = .8; const point = new THREE.Vector2(), look = new THREE.Vector2(), wp = V(), tq = V();
const down = () => act.name === 'lie';
function begin(name) {
  if (down() && (name === 'hi' || name === 'meow')) return;               // lying down it can do neither: it has to get up first
  if (name === 'lie' && down()) name = 'idle'; act.name = name; act.t = act.a = act.stage = 0; for (const b of buttons) { b.setAttribute('aria-pressed', String(b.dataset.do === name)); b.disabled = name === 'lie' && b.dataset.do !== 'lie'; if (b.dataset.do === 'lie') b.textContent = name === 'lie' ? 'Get up' : 'Lay down'; }
}
/* one meow: opens quickly, closes slowly */
const call = (t, long) => { const u = t/long; return u <= 0 || u >= 1 ? 0 : ss(0, .26, u)*ss(1, .48, u); };
const face = (h, k = 5, top = 2.8) => { want.turn = clamp(wrap(h - me.h)*k, -top, top); };
const toward = (x, z, v) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), e = wrap(Math.atan2(dx, dz) - me.h); want.turn = d > .04 ? clamp(e*4.5, -2.8, 2.8) : 0; want.v = v*clamp(Math.cos(e)*1.5 - .35, .15, 1)*clamp(d*5, .25, 1); return d; };
function think(dt) {
  Object.assign(want, { v: 0, turn: 0, lie: 0, rear: 0, wave: 0, jaw: 0, tilt: calm ? 0 : .13*Math.sin(now*.31 + .5)**3, nod: 0, close: 0, gaze: 1 });
  if ((act.name === 'hi' || act.name === 'meow') && me.lie > .04) { face(me.h); return; }          // it has to get up first: lying down it neither waves nor meows
  act.t += dt; const t = act.t, you = Math.atan2(camera.position.x - me.x, camera.position.z - me.z);
  if (act.name === 'idle') { if (Math.hypot(me.x, me.z) > .10 && !act.stage) { if (toward(0, 0, WALK) < .12) act.stage = 1; } else { act.stage = 1; face(HOME); if (Math.abs(wrap(HOME - me.h)) < .02) want.turn = 0; } }
  else if (act.name === 'lie') { want.lie = 1; if (me.lie < .2) face(HOME); }
  else if (act.name === 'hi') {                                           // turns to you, up on its back legs, a quick wave, and drops down again
    if (t < 3.3) face(you, 6, 3.4); want.rear = t > .45 && t < 3.0 ? 1 : 0; want.wave = t > .75 && t < 2.85 ? 1 : 0; want.tilt = -.13*want.wave; want.jaw = .22*ss(1, 1.3, t)*ss(2.9, 2.6, t); if (t > 3.9) begin('idle');
  } else if (act.name === 'meow') {                                       // walks a round, calling again and again, the head going up with every call
    const n = Math.floor(t/1.12), u = t - n*1.12, size = [1, .8, 1, .65, .9][n % 5], c = call(u - .08, [.95, .72, .98, .62, .85][n % 5])*size; want.jaw = .66*c; want.nod = -.26*c + .06*ss(.0, .1, u)*ss(.25, .12, u); want.tilt = .12*c*(n % 2 ? 1 : -1); want.close = n % 5 === 2 ? ss(.15, .3, u)*ss(.85, .65, u) : .06*c; want.gaze = .35 + .5*c;
    if (t > .75 && act.stage === 0) { const px = a => reach*Math.sin(a), pz = a => .52*(Math.cos(a) - 1); while (Math.hypot(px(act.a) - me.x, pz(act.a) - me.z) < .34 && act.a < 6.6) act.a += .02; toward(px(act.a), pz(act.a), WALK); if (act.a > 6.2) act.stage = 1; }
    if (act.stage === 1 && toward(0, 0, WALK) < .13) act.stage = 2; if (act.stage === 2) { want.v = 0; face(HOME); if (Math.abs(wrap(HOME - me.h)) < .06 && u > 1.0) begin('idle'); }
  }
}
/* two bones to a point: the angles of the upper and the lower one, seen from the side */
const R2 = (y, z, a) => [Math.cos(a)*y - Math.sin(a)*z, Math.sin(a)*y + Math.cos(a)*z];
function plant(L, P, x, y, z, foot, toes, free) {                         // P: where the leg hangs; x y z: where the sole is; free: 0 on the floor .. 1 the given angles
  const D = L.D; let [oy, oz] = L.hind ? R2(D.T[0] - D.sole[0], D.T[1] - D.sole[1], toes) : R2(D.B[0] - D.sole[0], D.B[1] - D.sole[1], toes); if (L.hind) { const q = R2(D.B[0] - D.T[0], D.B[1] - D.T[1], foot); oy += q[0]; oz += q[1]; }
  const dy = Math.min(-.03, y + oy - P.y), dz = z + oz - P.z, dx = x - P.x, down = Math.hypot(dy, dx), d = clamp(Math.hypot(down, dz), Math.abs(L.a - L.b) + .01, L.a + L.b - .0005), m = Math.atan2(-dz, down), A = Math.acos(clamp((L.a*L.a + d*d - L.b*L.b)/(2*L.a*d), -1, 1)), B = Math.acos(clamp((L.b*L.b + d*d - L.a*L.a)/(2*L.b*d), -1, 1));
  let r = m + L.k*A - L.a0, j = m - L.k*B - L.b0 - r, w = (L.hind ? foot : toes) - r - j, q = L.hind ? toes - foot : 0, rz = clamp(Math.atan2(dx, -dy), -.6, .6), e = [0, 0, 0, 0]; if (free) { e = free.e; const k = free.k; r = lerp(r, e[0], k); j = lerp(j, e[1], k); w = lerp(w, e[2], k); rz = lerp(rz, e[3], k); }
  L.g.position.copy(P); L.g.rotation.set(r, 0, rz); L.u.uJ1.value.z = j; L.u.uJ2.value.z = w; if (L.hind) L.u.uJ3.value.z = q;
}
const spin = (a, b, c) => { const m = Math.max(Math.abs(a), Math.abs(b)); return m*c; };
function tick(dt) {
  now += dt; shared.uTime.value = calm ? 0 : now; think(dt);
  me.v = ease(me.v, want.v*(1 - me.lie)*(1 - me.rear), 5, dt); me.turn = ease(me.turn, want.turn*(1 - ss(.1, .5, me.lie)), 9, dt); me.h = wrap(me.h + me.turn*dt); me.x += Math.sin(me.h)*me.v*dt; me.z += Math.cos(me.h)*me.v*dt;
  me.lie = clamp(me.lie + (want.lie ? 1 : -1)*dt/(want.lie ? 1.25 : .85)); const lie = me.lie*me.lie*(3 - 2*me.lie), pull = want.rear ? 34 : 46; me.rv = (me.rv ?? 0) + ((want.rear - me.rear)*pull - (me.rv ?? 0)*(want.rear ? 10.5 : 12))*dt; me.rear = clamp(me.rear + me.rv*dt, 0, 1.05); const rear = me.rear;
  me.wave = ease(me.wave, want.wave, want.wave ? 9 : 11, dt); me.sway = Math.sin(now*17)*me.wave; for (const [k, r] of [['jaw', 26], ['tilt', 7], ['nod', 14], ['close', 24]]) me[k] = ease(me[k], want[k], r, dt); me.ears = ease(me.ears, .16*me.jaw + .10*lie*0, 14, dt); me.whisk = ease(me.whisk, me.jaw, 12, dt);
  rig.position.set(me.x, 0, me.z); rig.rotation.y = me.h;
  // the walk: four feet, one after the other, each staying where it stands until its turn comes
  const ch = Math.cos(me.h), sh = Math.sin(me.h), rate = Math.max(me.v*DUTY/STEP, Math.min(1.7, Math.abs(me.turn)*.85)); let off = 0;
  for (const L of limbs) { const rx = L.s*(L.hind ? .108 : .098), rz = L.D.piv[2] + L.D.sole[1]; L.rx = rx; L.rz = rz; wp.set(me.x + ch*rx + sh*rz, 0, me.z - sh*rx + ch*rz); if (!L.set) { L.at.copy(wp); L.set = true; } if (!L.hind && rear > .3) L.at.copy(wp); if (lie > .5) L.at.copy(wp); off = Math.max(off, L.at.distanceTo(wp)); }
  me.go = rear > .25 && !limbs.some(L => L.swing) ? 0 : rate > .12 || off > .035 || limbs.some(L => L.swing) ? Math.max(rate, 1.25) : 0; me.gait = (me.gait + me.go*dt) % 1; me.soft = ease(me.soft, me.go ? 1 : 0, 8, dt); const walk = clamp(me.v/WALK);
  for (const L of limbs) {
    const f = (me.gait + L.phase) % 1, up = me.go > 0 && f > DUTY; wp.set(me.x + ch*L.rx + sh*L.rz, 0, me.z - sh*L.rx + ch*L.rz);
    if (up && !L.swing) { L.swing = L.at.distanceTo(wp) > .012 || me.v > .05; L.from.copy(L.at); } if (!up && L.swing) L.swing = false;
    if (L.swing) { const u = clamp((f - DUTY)/(1 - DUTY)), q = u*u*(3 - 2*u), lead = STEP*.5*walk; wp.x += sh*lead; wp.z += ch*lead; L.at.lerpVectors(L.from, wp, q); L.y = Math.sin(Math.PI*u)*(.030 + .030*walk); L.tip = Math.sin(Math.PI*u)*(u < .5 ? .75 : .35)*walk; } else { L.y = ease(L.y, 0, 30, dt); L.tip = ease(L.tip, 0, 22, dt); }
  }
  // trunk
  const beat = me.gait*Math.PI*4, breathe = Math.sin(now*2.1), bob = me.soft*walk*Math.sin(beat)*.006, shift = me.soft*walk*Math.sin(me.gait*Math.PI*2)*.010;
  torso.position.set(shift, HIP.y - .010 - .016*walk*me.soft - lie*.232 - rear*.055 + bob, HIP.z - rear*.045); torso.rotation.set(-1.13*rear + .02*lie, -.03*me.turn*(1 - rear) + shift*1.5, shift*2.5); trunkF.u.uBreath.value = breathe*.005;
  torso.updateMatrix(); const hang = (x, y, z, v) => v.set(x - HIP.x, y - HIP.y, z - HIP.z).applyMatrix4(torso.matrix);
  // legs
  for (const L of limbs) {
    const P = hang(L.s*L.D.piv[0], L.D.piv[1], L.D.piv[2], V()), dx = L.at.x - me.x, dz = L.at.z - me.z; let x = ch*dx - sh*dz, z = sh*dx + ch*dz, y = L.y, foot = L.tip*.9, toes = L.tip, free = null;
    if (L.hind) { P.x += L.s*.055*lie; x = lerp(x, L.s*.195, lie); z = lerp(z, -.215, lie); foot = lerp(foot, -1.22, lie) - .62*rear; toes *= 1 - lie; x += L.s*.035*rear; z += .045*rear; }
    else {
      x = lerp(x, L.s*.080, lie); z = lerp(z, .505, lie); y += Math.sin(Math.PI*me.lie)*.03; const hello = L.s < 0 ? me.wave : 0;          // its right paw waves, the other one hangs folded before the chest
      const fold = [-.62, -1.05, 1.15, -L.s*.05], hi = [-2.40, -.30, 1.15, 1.02 + me.sway*.24]; if (rear > .01) free = { k: ss(.08, .55, rear), e: fold.map((v, i) => lerp(v, hi[i], hello)) }; if (hello) { P.x -= .060*hello; P.z += .075*hello; P.y += .02*hello; }
    }
    plant(L, P, x, y, z, foot, toes, free);
  }
  // head: level whatever the body does, looking at you or at the pointer
  const you = Math.atan2(camera.position.x - me.x, camera.position.z - me.z), gx = calm ? 0 : Math.sin(now*.37)*.07 + Math.sin(now*.83 + 2)*.04, gy = calm ? 0 : Math.sin(now*.51 + 1)*.04, still = me.v < .1 && act.name !== 'hi' ? 1 : 0;
  const side = wrap(you - me.h), far = ss(2.6, 1.7, Math.abs(side)); look.x = ease(look.x, clamp(side, -.95, .95)*far*want.gaze + (point.x*.30 + gx)*still, 4.5, dt); look.y = ease(look.y, (point.y*.16 + gy)*still, 4, dt);
  hang(NECK.x, NECK.y, NECK.z, headG.position); headG.position.y += -.085*lie - .02*rear + bob*.8; headG.position.z += .035*lie + .03*rear; headG.position.x += .045*me.wave; headG.rotation.order = 'YXZ'; headG.rotation.set(-look.y*.55 + me.nod + .035*me.soft*walk*Math.sin(beat + .8) - .05*rear, look.x, me.tilt + shift*1.2); eyeU.uLook.value.set(clamp(side - look.x, -.3, .3)*.25*far, look.y*.22);
  headU.uMouth.value.set(me.jaw, 0); cave.visible = tongue.visible = me.jaw > .01; for (const f of fangs) f.visible = me.jaw > .2; tongue.position.set(0, -.330 - me.jaw*.062, .226); tongue.rotation.x = .12 + me.jaw*.22;
  if ((twitch -= dt) < 0) { twitch = 2.5 + Math.random()*4; me.tw = Math.random() < .5 ? 0 : 1; me.tt = 0; } me.tt = (me.tt ?? 9) + dt; const tw = calm ? 0 : Math.sin(me.tt*26)*Math.exp(-me.tt*7)*.18; headU.uEar.value.set(me.ears + (me.tw ? tw : 0) + .02*Math.sin(now*.9), me.ears + (me.tw ? 0 : tw) + .02*Math.sin(now*.8 + 1));
  if ((blink -= dt) < -.22) blink = 2.4 + Math.random()*3.4; const shut = blink < 0 && me.close < .1 ? Math.sin(clamp(-blink/.22)*Math.PI) : 0; headU.uLids.value.set(Math.max(shut, me.close, .05 + .16*lie), -.45); eyeU.uPupil.value = .63 + .02*Math.sin(now*.7);
  for (const w of whiskers) w.g.rotation.set(0, -w.s*me.whisk*.18, w.s*(me.whisk*.08 + Math.sin(now*1.3 + w.s)*.010));
  // tail: up when it stands, laid round its side when it lies
  hang(TAIL.x, TAIL.y, TAIL.z, tailG.position); if ((flick -= dt) < 0) { flick = 2 + Math.random()*3; puff = 0; } puff += dt; const sw = calm ? 0 : Math.sin(now*1.5)*.10 + Math.sin(now*3.1)*.05*walk; tailG.position.y -= .165*lie; tailG.position.z += .05*lie; tailG.rotation.set(-.12*rear*1 - .25*rear, -.35*lie, sw*(1 - lie) + 1.72*lie); tailG.rotation.x += -.10*lie;
  tail.u.uTail.value.set((calm ? 0 : Math.sin(now*1.5 - .9)*.07*(1 - lie)) + Math.sin(puff*7)*Math.exp(-puff*2)*.05*(1 - lie), lerp(.12 + .12*Math.sin(now*.8), 2.15 + .10*Math.max(0, Math.sin(puff*5))*Math.exp(-puff*1.6), lie));
  cat.updateMatrixWorld(true); const O = shared.uOcc.value, put = (i, m, x, y, z, r) => { wp.set(x, y, z); m.localToWorld(wp); O[i].set(wp.x, wp.y, wp.z, r); };
  put(0, skull, 0, 0, 0, .33); put(1, trunk, 0, .50, .10, .175); put(2, trunk, 0, .49, -.14, .165); put(3, trunk, 0, .49, -.37, .175);
  limbs.forEach((L, i) => { put(4 + i, L.g, 0, -.08, 0, .062); if (L.hind || rear < .3) { tq.set(L.at.x, .035, L.at.z); if (lie > .02) { rig.localToWorld(wp.set(L.hind ? L.s*.195 : L.s*.08, .035, L.hind ? -.215 : .505)); tq.lerp(wp, lie); } O[8 + i].set(tq.x, tq.y + L.y, tq.z, .052); } else O[8 + i].w = 0; });
}

/* ------------------------------------------------------------- interaction */
for (const b of buttons) b.addEventListener('click', () => begin(b.dataset.do));
canvas.addEventListener('keydown', e => { if (e.key === 'h' || e.key === 'Enter') begin('hi'); if (e.key === 'l') begin('lie'); if (e.key === 'm' || e.key === ' ') { e.preventDefault(); begin('meow'); } });
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') point.set(e.clientX/innerWidth*2 - 1, 1 - e.clientY/innerHeight*2); }); document.addEventListener('pointerleave', () => point.set(0, 0));
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w/h; const far = Math.max(1, 1.12/camera.aspect)*4.9; if (!resize.done) { camera.position.set(0, 1.31, far); resize.done = true; } reach = clamp(Math.tan(camera.fov*Math.PI/360)*far*camera.aspect - .92, .14, .85);
  controls.target.set(0, .76, 0); controls.minDistance = 1.3; controls.maxDistance = far*1.5; camera.updateProjectionMatrix(); shared.uPx.value = 2*Math.tan(camera.fov*Math.PI/360)/(h*renderer.getPixelRatio());
}
addEventListener('resize', resize); resize();
const still = ask.get('pose');                                           // ?pose=hi&t=1.4 holds one moment, for renders
if (still) { document.getElementById('moves').style.display = 'none'; begin(still); point.set(0, 0); blink = 99; for (let q = 0, T = +(ask.get('t') || 1); q < T; q += 1/120) tick(1/120); }
let last = performance.now(), slow = 0, ratio = Math.min(devicePixelRatio, 2);
renderer.setAnimationLoop(t => { slow = lerp(slow, t - last > 42 && t - last < 200 ? 1 : 0, .02); if (slow > .6 && ratio > 1.3) { ratio = Math.max(1.25, ratio - .25); slow = 0; renderer.setPixelRatio(ratio); resize(); }          // a slower machine gets a slightly softer picture instead of a jerky one
  const dt = Math.min(.05, (t - last)/1000); last = t; if (!still && !window.CAT.hold) tick(Math.max(dt, 1e-4)); controls.update(); renderer.render(scene, camera); });
window.CAT = { tick, begin, me, act, camera, controls, renderer, scene, hairs, render: () => renderer.render(scene, camera), hold: false, set blink(v) { blink = v; } };
canvas.classList.add('ready'); document.getElementById('wait').remove();
