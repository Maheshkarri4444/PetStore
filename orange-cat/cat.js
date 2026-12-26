// The orange cat: its body, its tabby coat of single hairs, and its two actions, saying hi and meowing.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ------------------------------------------------------------------ setup */
const canvas = document.getElementById('c'), buttons = [...document.querySelectorAll('#moves button')], ask = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = Math.min(innerWidth, innerHeight) < 600;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.setClearColor('#b9dbea');
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, .5, 40), controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enablePan: false, enableDamping: true, minPolarAngle: .8, maxPolarAngle: 1.52 });
const LIGHT = new THREE.Vector3(-.5, 1, .8).normalize();

/* ------------------------------------------------------------- math helpers */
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
const shared = { uTime: { value: 0 }, uL: { value: LIGHT }, uPx: { value: .001 }, uOcc: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } };
const LIGHTING = /* glsl */`
  uniform vec4 uOcc[8]; uniform vec3 uL;
  vec2 occlude(vec3 p, vec3 n){                                            // x: the light of the room, y: the lamp
    float ao = 1., sh = 1.;
    for(int i=0;i<8;i++){ vec4 s = uOcc[i]; if(s.w <= 0.) continue; vec3 v = s.xyz - p; float d = max(length(v), 1e-3), up = clamp(dot(n, v/d)*.6+.4, 0., 1.);
      ao *= 1. - .48*up*min(1., s.w*s.w/(d*d)); float t = dot(v, uL), m = sqrt(max(d*d - t*t, 0.)); sh *= 1. - (1.-smoothstep(s.w*.4, s.w*1.4, m))*smoothstep(s.w*.3, s.w*1.2, t)*.85; }
    ao *= mix(.55, 1., smoothstep(-.02, .28, p.y + n.y*.12)); return vec2(ao, sh);
  }`;
/* the face: where the eyes and the mouth are open the skin and its hair are left out, point by point, so every edge is smooth */
const FACE = { ex: .168, ey: -.030, ez: .180, r: .170, yaw: .28, tilt: .05, a: .106, b: .115, mw: .056, lip: -.166 };
const f4 = x => x.toFixed(4), FACES = /* glsl */`
  uniform vec2 uMouth, uLids; uniform float uFace;
  float ell2(vec2 p, vec2 r){ float a = length(p/r), b = length(p/(r*r)); return a*(a - 1.)/max(b, 1e-3); }
  float eyeD(vec3 p){ vec3 q = vec3(abs(p.x) - ${f4(FACE.ex)}, p.y - ${f4(FACE.ey)}, p.z - ${f4(FACE.ez)}); float c = ${f4(Math.cos(FACE.yaw))}, s = ${f4(Math.sin(FACE.yaw))}, u = c*q.x - s*q.z, w = s*q.x + c*q.z; if(w < 0.) return 1.;
    vec2 e = vec2(${f4(Math.cos(FACE.tilt))}*u + ${f4(Math.sin(FACE.tilt))}*q.y, ${f4(Math.cos(FACE.tilt))}*q.y - ${f4(Math.sin(FACE.tilt))}*u); float k = uLids.x, n = e.x/${f4(FACE.a)}; e.y -= k*${f4(FACE.b)}*(uLids.y*(max(1. - n*n, -.4) - .5) - .12);
    float side = abs(e.x) - ${f4(FACE.a)}*(1. - .10*k), lid = abs(e.y) - .0012; return k > .97 ? max(lid, side) : max(ell2(e, vec2(${f4(FACE.a)}, max(${f4(FACE.b)}*(1. - k), .0012))), side); }
  float lipY(float x){ float a = min(1., abs(x)/${f4(FACE.mw)}); return ${f4(FACE.lip)} - .019*sin(2.5133*pow(a + 1e-4, .9)) + .015*a*a; }
  float mouthD(vec3 p){ if(uMouth.x < .01 || p.z < .2) return 1.; float w = ${f4(FACE.mw)}*(.80 + .10*uMouth.x), a = p.x/w, top = lipY(p.x), low = top - uMouth.x*.086*pow(max(0., 1. - a*a), .72); return max(max(p.y - top, (low - p.y)*.8), abs(p.x) - w); }`;
/* how the parts move: the chin drops, the ears turn, the tail sways, a foreleg bends at elbow and wrist */
const MOVE = /* glsl */`
  uniform vec4 uJ1, uJ2; uniform vec2 uEar, uTail; uniform float uBreath;
  vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
  void bend(vec4 J, float ry, inout vec3 q, inout vec3 n){ if(J.z == 0.) return; float a = J.z*smoothstep(J.x + J.w, J.x - J.w, ry); q.yz = rot(q.yz - J.xy, a) + J.xy; n.yz = rot(n.yz, a); }
  void move(vec3 r, vec3 w, inout vec3 q, inout vec3 n){
    if(w.x > 0.){ q.y -= uMouth.x*.078*w.x; q.z -= uMouth.x*.016*w.x; }
    if(w.y != 0.){ float s = sign(w.y), k = abs(w.y); vec3 c = vec3(s*.245, .235, -.03); float a = (s > 0. ? uEar.x : uEar.y)*k; q.xy = rot(q.xy - c.xy, -s*a) + c.xy; n.xy = rot(n.xy, -s*a); q.xz = rot(q.xz - c.xz, -s*a*.9) + c.xz; n.xz = rot(n.xz, -s*a*.9); }
    if(w.z > 0.){ float k = w.z*w.z; q += vec3(uTail.x*k, uTail.y*k*w.z, 0.); }
    if(uBreath != 0.){ float k = uBreath*smoothstep(.05, .5, r.y)*smoothstep(.95, .6, r.y); q += n*k; }
    bend(uJ2, r.y, q, n); bend(uJ1, r.y, q, n);
  }`;
const moves = () => ({ uMouth: { value: new THREE.Vector2() }, uLids: { value: new THREE.Vector2() }, uFace: { value: 0 }, uJ1: { value: new THREE.Vector4(-.15, 0, 0, .12) }, uJ2: { value: new THREE.Vector4(-.335, .0, 0, .055) }, uEar: { value: new THREE.Vector2() }, uTail: { value: new THREE.Vector2() }, uBreath: { value: 0 } });
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/* the skin under the coat: what is bare (nose, lips, pads, the inside of ears and mouth) is seen, the rest only shows between the hairs */
const skinMaterial = u => new THREE.ShaderMaterial({ uniforms: { ...shared, ...u },
  vertexShader: `attribute vec3 aCol, aW; attribute float aBare; varying vec3 vC, vN, vV; varying vec2 vO; varying float vB; varying vec3 vR, vD; ${LIGHTING} ${FACES} ${MOVE}
    void main(){ vec3 q = position, n = normal; move(position, aW, q, n); vR = position; vD = q; vec4 w = modelMatrix*vec4(q, 1.); vN = normalize(mat3(modelMatrix)*n); vV = cameraPosition - w.xyz; vC = aCol; vB = aBare; vO = occlude(w.xyz, vN); gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uL; varying vec3 vC, vN, vV; varying vec2 vO; varying float vB; varying vec3 vR, vD; ${FACES}
    void main(){ vec3 tint = vC; if(uFace > .5){ float e = eyeD(vR), m = mouthD(vD); if(e < 0. || m < 0.) discard; tint = mix(tint, vec3(.105,.034,.018), smoothstep(.0078, .0045, e)); tint = mix(tint, vec3(.36,.10,.075), smoothstep(.0065, .003, m));
        if(vR.z > .2 && abs(vR.x) < .062){ float l = vR.y - lipY(vR.x); tint = mix(tint, vec3(.36,.12,.08), smoothstep(.0042, .0018, abs(l))*smoothstep(.062, .054, abs(vR.x))); tint = mix(tint, vec3(.45,.17,.12), .8*smoothstep(.0030, .0010, abs(vR.x))*step(0., l)*step(vR.y, -.115)); } }
      vec3 N = normalize(vN), E = normalize(vV); float nl = dot(N, uL), wrap = clamp((nl + .4)/1.4, 0., 1.), sh = mix(.4, 1., vO.y);
      vec3 c = tint*(mix(vec3(.74,.63,.56), vec3(.68,.72,.77), N.y*.5 + .5)*vO.x*.95 + vec3(1.,.93,.84)*wrap*sh*1.05)*mix(.86, 1., vB);
      vec3 H = normalize(uL + E); c += vB*vec3(1.,.97,.94)*(pow(max(0., dot(N, H)), 40.)*.30 + pow(max(0., dot(N, H)), 9.)*.07)*sh; c += tint*vB*pow(1. - max(0., dot(N, E)), 3.)*.35; gl_FragColor = vec4(c, 1.); ${END} }` });

/* one hair: a thin strip that rises, leans with the coat and gets narrower toward its tip */
const SEG = 4, strip = (() => { const p = [], i = []; for (let k = 0; k <= SEG; k++) { p.push(-1, k/SEG, 0, 1, k/SEG, 0); if (k < SEG) i.push(k*2, k*2 + 1, k*2 + 2, k*2 + 1, k*2 + 3, k*2 + 2); } return { p: new THREE.Float32BufferAttribute(p, 3), i }; })();
const hairMaterial = u => new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...shared, ...u },
  vertexShader: `attribute vec4 iRoot, iNor, iComb, iCol, iLock; attribute vec3 iW; uniform float uTime, uPx; varying float vT, vA; varying vec3 vC, vN, vX, vV, vS; varying vec2 vO; ${LIGHTING} ${FACES} ${MOVE}
    vec3 J, K, nb; float len;
    vec3 hairAt(float h){ vec3 lean = iComb.xyz*(h*.70 + h*h*.60) + (J*.16 + vec3(sin(uTime*1.2 + iRoot.y*4.), 0., cos(uTime + iRoot.x*4.))*.025)*h*h;
      vec3 q = iRoot.xyz - iNor.xyz*.003 + (iNor.xyz*h*(.66 - .36*h) + lean)*len + iLock.xyz*.50*h*h*smoothstep(.015, .08, len) + K*sin(h*4. + iNor.w*6.28)*len*.03*h; q.y -= h*h*len*iComb.w;
      nb = normalize(iNor.xyz + iComb.xyz*.25*h - iLock.xyz*7.*h + J*.10); move(iRoot.xyz, iW, q, nb); return q; }
    void main(){ vec3 q0 = iRoot.xyz, n0 = iNor.xyz; move(iRoot.xyz, iW, q0, n0); if(uFace > .5 && (eyeD(iRoot.xyz) < .0055 || mouthD(q0) < .004)){ gl_Position = vec4(0., 0., -9., 1.); return; }
      q0 = (modelMatrix*vec4(q0, 1.)).xyz;
      if(dot(normalize(mat3(modelMatrix)*n0), normalize(cameraPosition - q0)) < -.42){ gl_Position = vec4(0., 0., -9., 1.); return; }          // on the far side: nobody sees it
      float t = position.y, s = iNor.w, s2 = iCol.w; vT = t; vC = iCol.rgb; vS = vec3(s, s2, iLock.w);
      J = fract(vec3(s*17.3, s2*23.1, s*s2*91.7))*2. - 1.; K = normalize(cross(iNor.xyz, J) + 1e-4); if(s2 > .982) J *= 2.;
      len = iRoot.w*mix(.68, 1.16, s)*mix(.90, 1.08, iLock.w); vec3 d = hairAt(t + .06), p = hairAt(t); d -= p;
      vec4 w = modelMatrix*vec4(p, 1.); w.y = max(w.y, .004); vX = normalize(mat3(modelMatrix)*d); vN = normalize(mat3(modelMatrix)*nb); vV = cameraPosition - w.xyz; vO = occlude(w.xyz, vN);
      float wide = .00148*clamp(iRoot.w/.08, .6, 1.)*mix(.75, 1.25, s2)*(1. - pow(t, 2.2)*.92), px = uPx*length(vV)*.55; vA = min(1., wide/px); wide = max(wide, px);
      w.xyz += normalize(cross(vX, vV))*position.x*wide; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uL; varying float vT, vA; varying vec3 vC, vN, vX, vV, vS; varying vec2 vO;
    void main(){ float r1 = fract(vS.x*37.7), r2 = fract(vS.x*71.3), tip = smoothstep(-.05, .65, vT); vec3 al = vC*mix(vec3(.80,.66,.56), vec3(1.04), tip);
      al *= mix(.86, 1.10, r1)*mix(.93, 1.05, vS.z)*mix(vec3(1.), vec3(1.,.94,.84), r2*.8);
      vec3 T = normalize(vX), N = normalize(vN), E = normalize(vV); float tl = dot(T, uL), sl = sqrt(max(0., 1. - tl*tl)), nl = dot(N, uL), wrap = clamp((nl + .42)/1.42, 0., 1.); wrap *= wrap*.35 + .65;
      float shade = mix(.62, 1., vO.y), root = mix(.72, 1., smoothstep(0., .6, vT));
      vec3 c = al*(mix(vec3(.76,.64,.56), vec3(.66,.70,.75), N.y*.5 + .5)*vO.x*.86*root + vec3(1.,.93,.84)*wrap*mix(.72, 1., sl)*shade*mix(.66, 1., root)*1.04);
      vec3 H = normalize(uL + E); float h1 = dot(normalize(T + N*(-.10 + (vS.x - .5)*.22)), H), h2 = dot(normalize(T + N*(.16 + (vS.x - .5)*.25)), H), lit = smoothstep(-.15, .5, nl)*shade*root;
      c += vec3(1.,.96,.9)*pow(max(0., 1. - h1*h1), 60.)*.07*lit + al*vec3(1.,.9,.78)*pow(max(0., 1. - h2*h2), 11.)*.32*lit;
      vec3 B = normalize(vec3(.78,.5,-.62)); float tb = dot(T, B), rim = pow(1. - clamp(dot(N, E), 0., 1.), 2.4)*clamp(dot(N, B)*.6 + .45, 0., 1.); c += (al*.95 + .03)*rim*sqrt(max(0., 1. - tb*tb))*vec3(1.,.96,.9)*.55*mix(.4, 1., vO.x)*smoothstep(.1, .8, vT);
      gl_FragColor = vec4(c, vA); ${END} }` });

/* ---- a furry part. style(p, n, out) says for every point: colour, how long the hair is, which way it is combed, bare or not, what moves it ---- */
const thick = small ? .55 : .82; let hairs = 0;
function furry(parent, shape, style, { dense = 34000, u = moves() } = {}) {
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
    const S = .045, x0 = Math.floor(p.x/S - .5), y0 = Math.floor(p.y/S - .5), z0 = Math.floor(p.z/S - .5); let best = 9, bx = 0, by = 0, bz = 0, bi = 0;
    for (let z = z0; z < z0 + 2; z++) for (let y = y0; y < y0 + 2; y++) for (let x = x0; x < x0 + 2; x++) { const r = hash(x, y, z), dx = (x + r)*S - p.x, dy = (y + r*7.3 % 1)*S - p.y, dz = (z + r*13.7 % 1)*S - p.z, d = dx*dx + dy*dy + dz*dz; if (d < best) { best = d; bx = dx; by = dy; bz = dz; bi = r; } }
    R.set([p.x, p.y, p.z, o.len], m*4); Q.set([nn.x, nn.y, nn.z, rnd()], m*4); C.set([o.comb.x, o.comb.y, o.comb.z, o.fall], m*4); K.set([o.col.r, o.col.g, o.col.b, rnd()], m*4); L.set([bx, by, bz, bi], m*4); o.w.toArray(X, m*3); m++;
  }
  const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', strip.p); G.setIndex(strip.i); for (const [k, d, z] of [['iRoot', R, 4], ['iNor', Q, 4], ['iComb', C, 4], ['iCol', K, 4], ['iLock', L, 4], ['iW', X, 3]]) G.setAttribute(k, new THREE.InstancedBufferAttribute(d.subarray(0, m*z), z)); G.instanceCount = m; hairs += m;
  const coat = new THREE.Mesh(G, hairMaterial(u)); coat.frustumCulled = false; coat.renderOrder = 2; parent.add(coat); return { skin, coat, u };
}

/* ------------------------------------------------------------------ the coat */
const C = Object.fromEntries(Object.entries({ orange: '#f39a48', light: '#fcc07e', stripe: '#d9742b', cream: '#fff3e2', white: '#fffaf2', pink: '#f2a39b', ear: '#f7bfb0' }).map(([k, v]) => [k, new THREE.Color(v)]));
const wave = (x, sharp = .32) => ss(.5 - sharp, .5 + sharp, .5 + .5*Math.sin(x));
const cat = new THREE.Group(), headG = new THREE.Group(), rig = new THREE.Group(), skull = new THREE.Group(), NECK = .60; scene.add(cat); cat.add(rig); rig.add(headG); headG.position.set(0, NECK, .02); headG.add(skull); skull.position.set(0, .33, .05);

/* ---- head: round, with full cheeks, a tiny muzzle, and small round ears ---- */
const lipY = x => { const a = Math.min(1, Math.abs(x)/FACE.mw); return FACE.lip - .019*Math.sin(Math.PI*.8*Math.pow(a, .9)) + .015*a*a; };
const earAt = (x, y, z, s) => { x = x*s - .245; y -= .235; z += .03; const c = Math.cos(.40), d = Math.sin(.40), u = c*x - d*y, v = d*x + c*y, e = Math.cos(.32), f = Math.sin(.32); return [e*u - f*z, v, f*u + e*z]; };          // across, up, thick
const EARH = .335, earWide = v => { const t = clamp(v/EARH, -.3, 1); return .168*Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 1.35)), .74) + .006; };
const earSDF = (x, y, z, s) => {
  const [u, v, w] = earAt(x, y, z, s), t = clamp(v/EARH), wide = earWide(v), deep = .075*(1 - t) + .022;
  let d = (Math.hypot(u/wide, w/deep) - 1)*Math.min(wide, deep); d = Math.max(d, v - EARH); const scoop = (Math.hypot(u/(wide*.80), (w - deep*1.25)/(deep*1.5)) - 1)*Math.min(wide, deep)*.9; return smax(d, -Math.max(scoop, .03 - v), .02);
};
const eyeAt = (x, y, z, s) => { x = x*s - FACE.ex; y -= FACE.ey; z -= FACE.ez; const c = Math.cos(FACE.yaw), d = Math.sin(FACE.yaw), u = c*x - d*z, w = d*x + c*z, e = Math.cos(FACE.tilt), f = Math.sin(FACE.tilt); return [e*u + f*y, e*y - f*u, w]; };          // across (outward), up, out
const headSDF = (x, y, z) => {
  const s = x < 0 ? -1 : 1, X = Math.abs(x);
  let d = ell(x, y - .035, z + .03, .450, .410, .400); d = smin(d, ell(X - .175, y + .110, z - .05, .235, .190, .235), .14); d = smin(d, cap(x, y, z, 0, .0, .29, 0, -.10, .345, .075, .048), .10); d = smin(d, ell(x, y + .20, z - .10, .20, .185, .20), .12);
  d = smin(d, ell(X - .040, y + .150, z - .345, .058, .046, .058), .035); d = smin(d, ell(x, y + .205, z - .315, .052, .036, .052), .04);
  const [u, v, w] = eyeAt(x, y, z, s); d = smin(d, Math.hypot(u, v, w) - FACE.r*1.03, .03); return smin(d, earSDF(x, y, z, s), .06);
};
const eyeEdge = (x, y, z) => { const [u, v, w] = eyeAt(x, y, z, x < 0 ? -1 : 1); if (w < 0) return 1; const k = Math.hypot(u/FACE.a, v/FACE.b); return (k - 1)*FACE.a; };
const headU = moves(); headU.uFace.value = 1;
const head = furry(skull, { sdf: headSDF, lo: [-.62, -.42, -.50], hi: [.62, .66, .46], h: .0122 }, (p, n, o) => {
  const { x, y, z } = p, s = x < 0 ? -1 : 1, X = Math.abs(x), eye = eyeEdge(x, y, z), [a, b, c] = earAt(x, y, z, s), ear = X > .1 && y > .1 ? ss(.0, .09, b) : 0, k = noise(x*9 + 5, y*9, z*9), dl = y - lipY(x), front = ss(-.05, .28, z);
  o.w.set(ss(0, .045, -dl)*ss(.18, .05, X)*ss(.12, .26, z), s*ss(-.02, .14, b)*(X > .08 && y > .05 ? 1 : 0), 0);
  // colour: soft orange, cream round the mouth and down the cheeks, a gentle M on the brow
  const cream = Math.max(ss(.075, -.035, ell(X - .035, y + .175, z - .34, .10, .075, .10)), ss(-.17, -.27, y + (k - .5)*.05)*ss(-.12, .06, z)*.95), up = ss(.10, .19, y)*ss(-.42, -.1, z);
  let st = up*Math.max(ss(.026, .010, X)*ss(.12, .17, y), ss(.026, .010, Math.abs(X - .072 - (y - .15)*.12)), ss(.024, .010, Math.abs(X - .142 - (y - .15)*.20))*.9); const q = (y + .06 - z*.22)*30 + (k - .5)*1.3;
  st = Math.max(st, ss(.27, .34, X)*ss(.16, .06, y)*ss(-.22, -.12, y)*ss(-.25, 0, z)*wave(q)*.85, ss(-.05, -.18, z)*wave(y*24 + (k - .5)*2)*.9*(1 - ear));
  o.col.copy(C.orange).lerp(C.light, .15 + .45*noise(x*4, y*4 + 9, z*4) + .25*ss(.10, -.10, y)*front).lerp(C.stripe, st*.92*(1 - cream)).lerp(C.cream, cream);
  // length and direction: velvety on the face, fluffy on the cheeks, lying back over the head
  const r = Math.hypot(x, y + .07); o.comb.set(x*1.3, (y + .10)*1.1, -.5 - r*.6).normalize(); o.comb.lerp(V(x*.5, -1, -.25), ss(.10, -.25, z)); o.comb.y -= .35*ss(.2, .34, X)*ss(.05, -.1, y);
  o.len = lerp(.062, .028, front); o.len = lerp(o.len, .088, ss(.27, .40, X)*ss(.10, -.06, y)*ss(-.28, .0, z)*(1 - ear)); o.len = lerp(o.len, .017, ss(.045, -.01, ell(X - .035, y + .15, z - .36, .07, .055, .07)));
  o.len *= lerp(.55, 1, ss(.0, .05, eye)); if (eye < 0) o.len = .014; if (Math.hypot(X < .06 ? 0 : X - .06, dl) < .012 && z > .2) o.len *= ss(.002, .012, Math.abs(dl)); if (X < .006 && z > .3 && y < -.12 && dl > 0) o.len *= .3;
  if (ear > .01) {
    const w = earWide(b), inside = Math.max(ss(.05, .32, n.z*.95 - n.x*s*.05), ss(-.75, -.45, c/(.075*(1 - clamp(b/EARH)) + .022))*ss(.85, .65, Math.abs(a)/w)*ss(.03, .06, b))*ss(.96, .74, Math.abs(a)/w)*ear; o.comb.lerp(V(s*.35, 1, -.05), ear*(1 - inside)); o.len = lerp(o.len, .034, ear);
    if (inside > .45) { o.skin = new THREE.Color().copy(C.ear).lerp(C.pink, ss(.16, .02, b)*.5); o.bare = .15; const t = ss(.15, -.75, a/w)*ss(.21, .06, b); o.len = lerp(.016, .10, t); o.col.copy(C.cream).lerp(C.ear, .5*(1 - t)); o.comb.set(s*.65, .8, .22); o.fall = 0; }
  }
  const nose = ell(x, y + .108, z - .395, .032, .024, .035); if (nose < 0) o.len = 0; else o.len *= ss(-.004, .012, nose);
}, { u: headU, dense: 40000 });

/* ---- nose, and the inside of the mouth ---- */
const soft = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .35, clearcoatRoughness: .35, ...o });
const solidOf = (sdf, lo, hi, h, material) => { const { P, N, I } = skinOf(sdf, lo, hi, h), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return new THREE.Mesh(g, material); };
const noseM = solidOf((x, y, z) => { const X = Math.abs(x), w = lerp(.010, .034, ss(-.024, .012, y)); let d = ell(x, y, z, w, .021, .024); d = smin(d, ell(X - .017, y - .004, z, .015, .013, .019), .012); return smax(d, -ell(X - .015, y + .004, z - .019, .0045, .0032, .007), .004); }, [-.05, -.035, -.04], [.05, .035, .04], .0025, soft('#f0958f')); noseM.position.set(0, -.106, .392); noseM.rotation.x = -.15; skull.add(noseM);
const cave = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `varying vec3 vP; void main(){ gl_FragColor = vec4(mix(vec3(.17,.022,.03), vec3(.62,.15,.17), smoothstep(-.9, .5, vP.z)), 1.); ${END} }` })); cave.position.set(0, -.205, .30); cave.scale.set(.082, .085, .085); skull.add(cave);
const tongue = solidOf((x, y, z) => smax(ell(x, y, z, .040, .018, .062), -ell(x, y - .019, z, .006, .006, .06), .010), [-.06, -.04, -.08], [.06, .04, .08], .004, soft('#f58f97')); skull.add(tongue);

/* ---- eyes: big, dark and warm, with the light glowing up from below ---- */
const eyeU = { ...shared, uLook: { value: new THREE.Vector2() }, uPupil: { value: .76 } }, eyeMat = new THREE.ShaderMaterial({ uniforms: eyeU,
  vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vec4 w = modelMatrix*vec4(position, 1.); vN = normalize(mat3(modelMatrix)*normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vP, vN, vV; uniform vec2 uLook; uniform float uPupil;
    float h1(float n){ return fract(sin(n)*43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(h1(i), h1(i + 1.), f); }
    float spot(vec2 p, vec2 c, vec2 r){ return smoothstep(1.12, .86, length((p - c)/r)); }
    void main(){ vec3 P = normalize(vP), N = normalize(vN), E = normalize(vV); vec2 g = P.xy/.60, q = (P.xy - uLook)/.62; float r = length(q), a = atan(q.y, q.x), fib = .6*n1(a*16. + 40.) + .4*n1(a*41. + 9.);
      float low = smoothstep(.55, -.85, q.y); vec3 iris = mix(vec3(.13,.045,.018), vec3(.78,.36,.085), low)*(.80 + .40*fib); iris = mix(iris, vec3(1.,.62,.22), .55*spot(q, vec2(.0,-.62), vec2(.62,.34))*(.7 + .3*fib));
      vec3 c = mix(vec3(.014,.008,.007), iris, smoothstep(uPupil - .07, uPupil + .10, r)); c = mix(c, vec3(.045,.017,.010), smoothstep(.86, 1.06, r)); c *= mix(.35, 1., smoothstep(1.05, .30, g.y));
      float fr = pow(1. - max(0., dot(N, E)), 4.); c += vec3(.55,.68,.80)*(fr*.35 + .05*smoothstep(-.2, .9, g.y));
      vec2 h = g - uLook*.35; c = mix(c, vec3(1.), spot(h, vec2(-.30,.40), vec2(.27,.30))); c = mix(c, vec3(1.,.98,.95), .85*spot(h, vec2(.36,-.38), vec2(.115,.125))); c = mix(c, vec3(1.,.97,.93), .55*spot(h, vec2(.10,.60), vec2(.07,.06)));
      gl_FragColor = vec4(c, 1.); ${END} }` });
for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.SphereGeometry(FACE.r, 64, 48), eyeMat); g.position.set(s*FACE.ex, FACE.ey, FACE.ez); g.rotation.set(0, s*FACE.yaw, 0); skull.add(g); }

/* ---- whiskers ---- */
const whiskers = [], hairline = (pts, r, material) => { const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, 24, r, 6), p = g.attributes.position, c = V(); for (let i = 0; i <= 24; i++) { curve.getPointAt(i/24, c); const k = 1 - .9*(i/24)**1.2; for (let j = 0; j <= 6; j++) { const q = i*7 + j; p.setXYZ(q, c.x + (p.getX(q) - c.x)*k, c.y + (p.getY(q) - c.y)*k, c.z + (p.getZ(q) - c.z)*k); } } return new THREE.Mesh(g, material); };
const whiskerMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .3, emissive: '#b8b0a8', emissiveIntensity: .4 });
for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s*.062, -.148, .375); skull.add(g); whiskers.push({ g, s }); [[.014, .36, .035], [0, .39, -.03], [-.014, .34, -.09]].forEach(([y, l, d], i) => g.add(hairline([V(s*i*.004, y, 0), V(s*l*.35, y + d*.3 + .022, .012), V(s*l*.72, y + d*.75 + .015, -.05), V(s*l, y + d*1.3 - .02, -.12)], .0015, whiskerMat))); }

/* ---- body: small and chubby, the head sits right on it ---- */
const bodySDF = (x, y, z) => {
  const X = Math.abs(x); let d = ell(x, y - .25, z + .09, .315, .255, .315); d = smin(d, ell(x, y - .46, z + .02, .240, .25, .215), .13); d = smin(d, ell(X - .215, y - .150, z - .01, .140, .155, .20), .07);
  d = smin(d, cap(X, y, z, .235, .058, .10, .262, .056, .255, .062, .070), .04); for (const [a, b] of [[-.040, .300], [0, .318], [.040, .300]]) d = smin(d, Math.hypot(X - .264 - a, y - .048, z - b) - .037, .012); return smax(d, -y + .004, .02);
};
furry(rig, { sdf: bodySDF, lo: [-.46, -.03, -.46], hi: [.46, .76, .40], h: .018 }, (p, n, o) => {
  const { x, y, z } = p, X = Math.abs(x), k = noise(x*6 + 3, y*6, z*6), foot = ss(.13, .085, y)*ss(.13, .2, z), bib = ss(.04, -.05, X - .150 + (k - .5)*.09)*ss(.02, .12, z), haunch = ss(.19, .27, X)*ss(.34, .24, y);
  const st = (haunch > .5 ? wave(Math.hypot(z + .02, y - .10)*42 + (k - .5)*2) : wave(y*27 - z*10 + (k - .5)*2.4))*ss(.08, .18, X + Math.max(0, -z)*.8)*(1 - Math.max(foot, bib));
  o.col.copy(C.orange).lerp(C.light, .15 + .45*noise(x*4 + 7, y*4, z*4)).lerp(C.stripe, st*.80).lerp(C.white, Math.max(foot, bib));
  o.len = lerp(lerp(.082, .115, bib*ss(.3, .5, y)), .030, foot); o.comb.set(x*.8, -1, z > 0 ? .2 : -.3); if (foot > 0) o.comb.lerp(V(0, -.2, 1), foot); if (haunch > .3) o.comb.lerp(V(x > 0 ? .2 : -.2, -.8, -.35), .7); o.fall = .12; o.len *= ss(.24, .36, Math.hypot(x, y - .95, z - .07));
}, { dense: 30000 }).u.uBreath.value = 0; const bodyU = rig.children.at(-1).material.uniforms;

/* ---- forelegs: short and straight, a round mitten at the end; pink pads under it ---- */
const pads = (x, y, z) => Math.min(ell(x, y + .424, z - .012, .040, .020, .030), ...[[-.055, .048], [-.020, .074], [.020, .074], [.055, .048]].map(([a, b]) => ell(x - a, y + .418, z - b, .0165, .018, .020)));
const armSDF = (x, y, z) => { let d = cap(x, y, z, 0, 0, -.04, 0, -.22, 0, .108, .080); d = smin(d, cap(x, y, z, 0, -.22, 0, 0, -.35, .004, .080, .072), .03); d = smin(d, ell(x, y + .378, z - .022, .088, .052, .086), .03); for (const [a, b] of [[-.055, .070], [-.020, .098], [.020, .098], [.055, .070]]) d = smin(d, ell(x - a, y + .386, z - b, .031, .038, .036), .010); return smin(d, pads(x, y, z), .006); };
const SHOULDER = .432, arms = [-1, 1].map(s => {
  const g = new THREE.Group(); g.position.set(s*.118, SHOULDER, .155); g.rotation.order = 'ZYX'; rig.add(g);
  const f = furry(g, { sdf: armSDF, lo: [-.15, -.47, -.18], hi: [.15, .13, .16], h: .0125 }, (p, n, o) => {
    const { x, y, z } = p, k = noise(x*8 + s*3, y*8, z*8), sock = ss(-.24, -.31, y + (k - .5)*.06); o.col.copy(C.orange).lerp(C.light, .2 + .45*k).lerp(C.stripe, wave(y*46 + (k - .5)*2)*.55*ss(-.10, .0, z + Math.abs(x)*.5 + .04)*(1 - sock)).lerp(C.white, sock);
    o.len = lerp(.034, .068, ss(-.28, -.02, y)); o.len = lerp(o.len, .024, ss(-.32, -.38, y)); o.comb.set(0, -1, .1); if (y < -.34) o.comb.lerp(V(x*4, -.25, 1), ss(-.34, -.39, y)); const pad = pads(x, y, z); if (pad < .004) { o.len = 0; o.bare = .7; o.col.copy(C.pink); } else o.len *= ss(.003, .018, pad);
    if (z > .08 && y < -.35 && Math.min(...[-.038, 0, .038].map(a => Math.abs(x - a))) < .003) { o.col.lerp(C.light, .5); o.len *= .5; }
  }, { dense: 36000 }); return { g, s, u: f.u };
});

/* ---- tail: a plump, soft curl round its side ---- */
const tailLine = new THREE.CatmullRomCurve3([V(.05, .13, -.34), V(.27, .10, -.43), V(.445, .088, -.27), V(.485, .085, -.03), V(.435, .088, .18), V(.36, .105, .315)]), tailPts = tailLine.getSpacedPoints(26);
const alongTail = (x, y, z) => { let best = 9, t = 0; for (let i = 0; i < 26; i++) { const a = tailPts[i], b = tailPts[i + 1], bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, u = clamp(((x - a.x)*bx + (y - a.y)*by + (z - a.z)*bz)/(bx*bx + by*by + bz*bz)), d = Math.hypot(x - a.x - bx*u, y - a.y - by*u, z - a.z - bz*u); if (d < best) { best = d; t = (i + u)/26; } } return [best, t]; };
const tail = furry(rig, { sdf: (x, y, z) => { const [d, t] = alongTail(x, y, z); return d - lerp(.070, .058, t); }, lo: [-.06, -.02, -.56], hi: [.60, .24, .42], h: .02 }, (p, n, o) => {
  const [, t] = alongTail(p.x, p.y, p.z), k = noise(p.x*7, p.y*7, p.z*7); tailLine.getTangentAt(clamp(t, .001, .999), o.comb); o.col.copy(C.orange).lerp(C.light, .2 + .45*k).lerp(C.stripe, wave(t*42 + (k - .5)*1.6)*.82).lerp(C.white, ss(.84, .92, t + (k - .5)*.06)); o.len = .088; o.fall = .04; o.w.z = t;
}, { dense: 27000 });

/* ---- floor ---- */
const floor = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uArm: { value: 0 } }, vertexShader: 'varying vec2 vP; void main(){ vP = vec2(position.x, -position.y); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
  fragmentShader: `varying vec2 vP; uniform float uArm; float blob(vec2 c, vec2 r){ vec2 d = (vP - c)/r; return exp(-dot(d, d)); }
    void main(){ float a = .50*blob(vec2(.0,-.06), vec2(.42,.40)) + .24*blob(vec2(.22,-.22), vec2(.75,.55)) + .30*blob(vec2(.0,.20), vec2(.34,.14))*(1. - uArm*.35) + .32*blob(vec2(.44,-.04), vec2(.13,.36)); gl_FragColor = vec4(.09,.17,.27, min(.5, a)); }` })); floor.rotation.x = -Math.PI/2; floor.position.y = .001; scene.add(floor);
scene.add(new THREE.HemisphereLight('#f4f9ff', '#e6bfa8', 2.3)); const sun = new THREE.DirectionalLight('#fff1de', 2.2); sun.position.copy(LIGHT).multiplyScalar(5); scene.add(sun);

/* --------------------------------------------------------------- animation */
const ease = (a, b, rate, dt) => a + (b - a)*(1 - Math.exp(-dt*rate)), act = { name: 'idle', t: 0 }, me = { arm: 0, sway: 0, jaw: 0, tilt: 0, nod: 0, close: 0, ears: 0, whisk: 0, side: 0 };
let now = 0, blink = 2.4, twitch = 3, flick = 1.5, puff = 0; const point = new THREE.Vector2(), look = new THREE.Vector2(), wp = V();
const HI = 3.6, MEOW = 2.9;
function begin(name) { act.name = name; act.t = 0; for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.do === name)); }
const call = (t, long) => { const u = t/long; return u <= 0 || u >= 1 ? 0 : ss(0, .24, u)*ss(1, .45, u); };
function tick(dt) {
  now += dt; act.t += dt; shared.uTime.value = calm ? 0 : now; const t = act.t; let arm = 0, sway = 0, jaw = 0, tilt = 0, nod = 0, close = 0, ears = 0, whisk = 0, side = 0, busy = false;
  if (act.name === 'hi') {                                                // the paw goes up beside its cheek and waves; it smiles, and for a moment its eyes close with joy
    busy = true; arm = ss(.05, .60, t)*ss(3.45, 2.85, t); sway = Math.sin((t - .6)*8.6)*ss(.5, .75, t)*ss(2.95, 2.65, t); tilt = -.13*ss(.1, .6, t)*ss(3.4, 2.8, t); close = ss(1.35, 1.5, t)*ss(2.45, 2.25, t); jaw = .42*ss(.35, .6, t)*ss(2.95, 2.6, t); side = arm; whisk = .4*arm; if (t > HI) begin('idle');
  } else if (act.name === 'meow') {                                       // one meow with big eyes, and a little one with its eyes shut
    busy = true; const a = call(t - .15, 1.25), b = call(t - 1.65, .95)*.85; jaw = Math.max(a, b); nod = -.15*jaw + .05*ss(0, .12, t)*ss(.3, .15, t); close = ss(1.7, 1.85, t)*ss(2.6, 2.42, t); ears = .12*jaw; whisk = jaw; tilt = .07*a - .08*b; if (t > MEOW) begin('idle');
  }
  me.arm = arm; me.sway = sway; me.jaw = jaw; for (const [k, v, r] of [['tilt', tilt, 12], ['nod', nod, 14], ['close', close, 40], ['ears', ears, 14], ['whisk', whisk, 12], ['side', side, 10]]) me[k] = ease(me[k], v, r, dt);
  // it looks around, or at the pointer
  const gx = calm ? 0 : Math.sin(now*.37)*.10 + Math.sin(now*.83 + 2)*.05, gy = calm ? 0 : Math.sin(now*.51 + 1)*.05; look.x = ease(look.x, busy ? 0 : point.x*.34 + gx, 5, dt); look.y = ease(look.y, busy ? 0 : point.y*.16 + gy, 5, dt);
  headG.rotation.set(-look.y*.55 + me.nod + Math.sin(now*1.7)*.006, look.x*.8, me.tilt + look.x*-.10 + Math.sin(now*.6)*.014); eyeU.uLook.value.set(look.x*.22, look.y*.25); rig.rotation.z = -.025*me.side;
  bodyU.uBreath.value = Math.sin(now*2.1)*.004; headG.position.y = NECK + Math.sin(now*2.1 + .4)*.003;
  headU.uMouth.value.set(me.jaw, 0); cave.visible = tongue.visible = me.jaw > .01; tongue.position.set(0, -.192 - me.jaw*.052, .296); tongue.rotation.x = .12 + me.jaw*.22;
  if ((twitch -= dt) < 0) { twitch = 2.5 + Math.random()*4; me.tw = Math.random() < .5 ? 0 : 1; me.tt = 0; } me.tt = (me.tt ?? 9) + dt; const tw = calm ? 0 : Math.sin(me.tt*26)*Math.exp(-me.tt*7)*.18; headU.uEar.value.set(me.ears + (me.tw ? tw : 0) + .02*Math.sin(now*.9), me.ears + (me.tw ? 0 : tw) + .02*Math.sin(now*.8 + 1));
  // lids: a blink closes in a soft downward curve, joy in an upward one
  if ((blink -= dt) < -.20) blink = 2 + Math.random()*3.2; const shut = blink < 0 && me.close < .05 ? Math.sin(clamp(-blink/.20)*Math.PI) : 0; headU.uLids.value.set(Math.max(shut, me.close), me.close > .05 ? .75 : -.45); eyeU.uPupil.value = .76 + .02*Math.sin(now*.7);
  for (const w of whiskers) w.g.rotation.set(0, -w.s*me.whisk*.18, w.s*(me.whisk*.08 + Math.sin(now*1.3 + w.s)*.012));
  // the arm swings forward and up, out beside the head, the palm to you
  const [A] = arms, k = me.arm; A.g.rotation.set(-2.72*k, 0, .88*k + me.sway*.20); A.g.position.set(-.118 - .085*k, SHOULDER + .005*k, .155 - .005*k); A.u.uJ1.value.z = -.55*Math.sin(Math.PI*clamp(k)); A.u.uJ2.value.z = 1.25*k; arms[1].g.rotation.x = 0; floor.material.uniforms.uArm.value = k;
  if ((flick -= dt) < 0) { flick = 2 + Math.random()*3; puff = 0; } puff += dt; tail.u.uTail.value.set((calm ? 0 : Math.sin(now*1.1)*.03) + Math.sin(puff*7)*Math.exp(-puff*2)*.05, .01 + .02*Math.sin(now*.9) + Math.max(0, Math.sin(puff*5))*Math.exp(-puff*1.6)*.10);
  cat.updateMatrixWorld(true); const O = shared.uOcc.value; skull.getWorldPosition(wp); O[0].set(wp.x, wp.y, wp.z, .37); O[1].set(0, .46, -.02, .18); O[2].set(0, .25, -.09, .26); O[3].set(.21, .15, 0, .13); O[4].set(-.21, .15, 0, .13); O[5].set(.118, .22, .155, .07); O[6].set(-.118, .22, .155, .07*(1 - k)); arms[0].g.localToWorld(wp.set(0, -.2, 0)); O[7].set(wp.x, wp.y, wp.z, .05*k);
}

/* ------------------------------------------------------------- interaction */
for (const b of buttons) b.addEventListener('click', () => begin(b.dataset.do));
canvas.addEventListener('keydown', e => { if (e.key === 'h' || e.key === 'Enter') begin('hi'); if (e.key === 'm' || e.key === ' ') { e.preventDefault(); begin('meow'); } });
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') point.set(e.clientX/innerWidth*2 - 1, 1 - e.clientY/innerHeight*2); }); document.addEventListener('pointerleave', () => point.set(0, 0));
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w/h; const far = Math.max(1, .84/camera.aspect)*4.55; if (!resize.done) { camera.position.set(.55, 1.28, 1).sub(V(0, .68, 0)).normalize().multiplyScalar(far).add(V(0, .68, 0)); camera.position.set(.45, 1.02, far); resize.done = true; }
  controls.target.set(0, .64, 0); controls.minDistance = 1.6; controls.maxDistance = far*1.5; camera.updateProjectionMatrix(); shared.uPx.value = 2*Math.tan(camera.fov*Math.PI/360)/(h*renderer.getPixelRatio());
}
addEventListener('resize', resize); resize();
const still = ask.get('pose');                                           // ?pose=hi&t=1.4 holds one moment, for renders
if (still) { document.getElementById('moves').style.display = 'none'; begin(still); point.set(0, 0); blink = 99; for (let q = 0, T = +(ask.get('t') || 1); q < T; q += 1/120) tick(1/120); }
let last = performance.now(), slow = 0, ratio = Math.min(devicePixelRatio, 2);
renderer.setAnimationLoop(t => { slow = lerp(slow, t - last > 42 && t - last < 200 ? 1 : 0, .02); if (slow > .6 && ratio > 1.3) { ratio = Math.max(1.25, ratio - .25); slow = 0; renderer.setPixelRatio(ratio); resize(); }          // a slower machine gets a slightly softer picture instead of a jerky one
  const dt = Math.min(.05, (t - last)/1000); last = t; if (!still && !window.CAT.hold) tick(Math.max(dt, 1e-4)); controls.update(); renderer.render(scene, camera); });
window.CAT = { tick, begin, me, act, camera, controls, renderer, scene, hairs, render: () => renderer.render(scene, camera), hold: false, set blink(v) { blink = v; } };
canvas.classList.add('ready'); document.getElementById('wait').remove();
