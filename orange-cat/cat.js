// The orange cat: its body, its tabby coat of single hairs, and its two actions, saying hi and meowing.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ------------------------------------------------------------------ setup */
const canvas = document.getElementById('c'), buttons = [...document.querySelectorAll('#moves button')], ask = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = Math.min(innerWidth, innerHeight) < 600;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.setClearColor('#a3d0cd');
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
      ao *= 1. - .72*up*min(1., s.w*s.w/(d*d)); float t = dot(v, uL), m = sqrt(max(d*d - t*t, 0.)); sh *= 1. - (1.-smoothstep(s.w*.4, s.w*1.4, m))*smoothstep(s.w*.3, s.w*1.2, t)*.85; }
    ao *= mix(.55, 1., smoothstep(-.02, .28, p.y + n.y*.12)); return vec2(ao, sh);
  }`;
/* how the parts move: the jaw drops, the ears turn, the tail sways, a foreleg bends at elbow and wrist */
const MOVE = /* glsl */`
  uniform vec4 uJaw, uJ1, uJ2; uniform vec2 uEar, uTail; uniform float uBreath;
  vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
  void bend(vec4 J, float ry, inout vec3 q, inout vec3 n){ if(J.z == 0.) return; float a = J.z*smoothstep(J.x + J.w, J.x - J.w, ry); q.yz = rot(q.yz - J.xy, a) + J.xy; n.yz = rot(n.yz, a); }
  void move(vec3 r, vec3 w, inout vec3 q, inout vec3 n){
    if(w.x > 0.){ float a = uJaw.z*w.x; q.yz = rot(q.yz - uJaw.xy, a) + uJaw.xy; n.yz = rot(n.yz, a); q.x *= 1. - uJaw.w*w.x; }
    if(w.y != 0.){ float s = sign(w.y), k = abs(w.y); vec3 c = vec3(s*.27, .27, -.05); float a = (s > 0. ? uEar.x : uEar.y)*k; q.xy = rot(q.xy - c.xy, -s*a) + c.xy; n.xy = rot(n.xy, -s*a); q.xz = rot(q.xz - c.xz, -s*a*.9) + c.xz; n.xz = rot(n.xz, -s*a*.9); }
    if(w.z > 0.){ float k = w.z*w.z; q += vec3(uTail.x*k, uTail.y*k*w.z, 0.); }
    if(uBreath != 0.){ float k = uBreath*smoothstep(.05, .5, r.y)*smoothstep(.95, .6, r.y); q += n*k; }
    bend(uJ2, r.y, q, n); bend(uJ1, r.y, q, n);
  }`;
const moves = () => ({ uJaw: { value: new THREE.Vector4(-.10, .04, 0, 0) }, uJ1: { value: new THREE.Vector4(-.25, 0, 0, .09) }, uJ2: { value: new THREE.Vector4(-.455, .0, 0, .05) }, uEar: { value: new THREE.Vector2() }, uTail: { value: new THREE.Vector2() }, uBreath: { value: 0 } });
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/* the skin under the coat: what is bare (nose, lips, pads, the inside of ears and mouth) is seen, the rest only shows between the hairs */
const skinMaterial = u => new THREE.ShaderMaterial({ uniforms: { ...shared, ...u },
  vertexShader: `attribute vec3 aCol, aW; attribute float aBare; varying vec3 vC, vN, vV; varying vec2 vO; varying float vB; ${LIGHTING} ${MOVE}
    void main(){ vec3 q = position, n = normal; move(position, aW, q, n); vec4 w = modelMatrix*vec4(q, 1.); vN = normalize(mat3(modelMatrix)*n); vV = cameraPosition - w.xyz; vC = aCol; vB = aBare; vO = occlude(w.xyz, vN); gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uL; varying vec3 vC, vN, vV; varying vec2 vO; varying float vB;
    void main(){ vec3 N = normalize(vN), E = normalize(vV); float nl = dot(N, uL), wrap = clamp((nl + .4)/1.4, 0., 1.), sh = mix(.4, 1., vO.y);
      vec3 c = vC*(mix(vec3(.60,.50,.44), vec3(.62,.68,.74), N.y*.5 + .5)*vO.x*.95 + vec3(1.,.93,.84)*wrap*sh*1.05)*mix(.72, 1., vB);
      vec3 H = normalize(uL + E); c += vB*vec3(1.,.97,.94)*(pow(max(0., dot(N, H)), 40.)*.30 + pow(max(0., dot(N, H)), 9.)*.07)*sh; c += vC*vB*pow(1. - max(0., dot(N, E)), 3.)*.35; gl_FragColor = vec4(c, 1.); ${END} }` });

/* one hair: a thin strip that rises, leans with the coat and gets narrower toward its tip */
const SEG = 4, strip = (() => { const p = [], i = []; for (let k = 0; k <= SEG; k++) { p.push(-1, k/SEG, 0, 1, k/SEG, 0); if (k < SEG) i.push(k*2, k*2 + 1, k*2 + 2, k*2 + 1, k*2 + 3, k*2 + 2); } return { p: new THREE.Float32BufferAttribute(p, 3), i }; })();
const hairMaterial = u => new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...shared, ...u },
  vertexShader: `attribute vec4 iRoot, iNor, iComb, iCol, iLock; attribute vec3 iW; uniform float uTime, uPx; varying float vT, vA; varying vec3 vC, vN, vX, vV, vS; varying vec2 vO; ${LIGHTING} ${MOVE}
    vec3 J, K, nb; float len;
    vec3 hairAt(float h){ vec3 lean = iComb.xyz*(h*.70 + h*h*.60) + (J*.16 + vec3(sin(uTime*1.2 + iRoot.y*4.), 0., cos(uTime + iRoot.x*4.))*.025)*h*h;
      vec3 q = iRoot.xyz - iNor.xyz*.003 + (iNor.xyz*h*(.66 - .36*h) + lean)*len + iLock.xyz*.50*h*h*smoothstep(.015, .08, len) + K*sin(h*4. + iNor.w*6.28)*len*.03*h; q.y -= h*h*len*iComb.w;
      nb = normalize(iNor.xyz + iComb.xyz*.25*h - iLock.xyz*7.*h + J*.10); move(iRoot.xyz, iW, q, nb); return q; }
    void main(){ vec3 q0 = iRoot.xyz, n0 = iNor.xyz; move(iRoot.xyz, iW, q0, n0); q0 = (modelMatrix*vec4(q0, 1.)).xyz;
      if(dot(normalize(mat3(modelMatrix)*n0), normalize(cameraPosition - q0)) < -.42){ gl_Position = vec4(0., 0., -9., 1.); return; }          // on the far side: nobody sees it
      float t = position.y, s = iNor.w, s2 = iCol.w; vT = t; vC = iCol.rgb; vS = vec3(s, s2, iLock.w);
      J = fract(vec3(s*17.3, s2*23.1, s*s2*91.7))*2. - 1.; K = normalize(cross(iNor.xyz, J) + 1e-4); if(s2 > .982) J *= 2.;
      len = iRoot.w*mix(.68, 1.16, s)*mix(.90, 1.08, iLock.w)*(1. - iW.z*clamp(uJaw.z*7., 0., 1.)); vec3 d = hairAt(t + .06), p = hairAt(t); d -= p;
      vec4 w = modelMatrix*vec4(p, 1.); w.y = max(w.y, .004); vX = normalize(mat3(modelMatrix)*d); vN = normalize(mat3(modelMatrix)*nb); vV = cameraPosition - w.xyz; vO = occlude(w.xyz, vN);
      float wide = .00148*clamp(iRoot.w/.08, .6, 1.)*mix(.75, 1.25, s2)*(1. - pow(t, 2.2)*.92), px = uPx*length(vV)*.55; vA = min(1., wide/px); wide = max(wide, px);
      w.xyz += normalize(cross(vX, vV))*position.x*wide; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uL; varying float vT, vA; varying vec3 vC, vN, vX, vV, vS; varying vec2 vO;
    void main(){ float r1 = fract(vS.x*37.7), r2 = fract(vS.x*71.3), tip = smoothstep(-.05, .65, vT); vec3 al = vC*mix(vec3(.62,.50,.42), vec3(1.04), tip);
      al *= mix(.86, 1.10, r1)*mix(.93, 1.05, vS.z)*mix(vec3(1.), vec3(1.,.94,.84), r2*.8);
      vec3 T = normalize(vX), N = normalize(vN), E = normalize(vV); float tl = dot(T, uL), sl = sqrt(max(0., 1. - tl*tl)), nl = dot(N, uL), wrap = clamp((nl + .42)/1.42, 0., 1.); wrap *= wrap*.35 + .65;
      float shade = mix(.36, 1., vO.y), root = mix(.55, 1., smoothstep(0., .6, vT));
      vec3 c = al*(mix(vec3(.60,.49,.42), vec3(.60,.65,.72), N.y*.5 + .5)*vO.x*.86*root + vec3(1.,.93,.84)*wrap*mix(.72, 1., sl)*shade*mix(.66, 1., root)*1.04);
      vec3 H = normalize(uL + E); float h1 = dot(normalize(T + N*(-.10 + (vS.x - .5)*.22)), H), h2 = dot(normalize(T + N*(.16 + (vS.x - .5)*.25)), H), lit = smoothstep(-.15, .5, nl)*shade*root;
      c += vec3(1.,.96,.9)*pow(max(0., 1. - h1*h1), 60.)*.07*lit + al*vec3(1.,.9,.78)*pow(max(0., 1. - h2*h2), 11.)*.32*lit;
      vec3 B = normalize(vec3(.78,.5,-.62)); float tb = dot(T, B), rim = pow(1. - clamp(dot(N, E), 0., 1.), 2.4)*clamp(dot(N, B)*.6 + .45, 0., 1.); c += (al*.95 + .03)*rim*sqrt(max(0., 1. - tb*tb))*vec3(1.,.96,.9)*.95*mix(.4, 1., vO.x)*smoothstep(.1, .8, vT);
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
const C = Object.fromEntries(Object.entries({ orange: '#ee8a30', light: '#f8ab58', stripe: '#bb4f15', cream: '#fff1dc', white: '#fffaf0', pink: '#e58f86', lip: '#84493c', rim: '#4a2314', mouth: '#c4545a', deep: '#5a1519', ear: '#efae9d' }).map(([k, v]) => [k, new THREE.Color(v)]));
const wave = (x, sharp = .25) => ss(.5 - sharp, .5 + sharp, .5 + .5*Math.sin(x));
const cat = new THREE.Group(), headG = new THREE.Group(), rig = new THREE.Group(); scene.add(cat); cat.add(rig); rig.add(headG); headG.position.set(0, .90, .08); const HEAD = V(0, .27, .07), skull = new THREE.Group(); skull.position.copy(HEAD); headG.add(skull);

/* ---- head ---- */
const EYE = { x: .192, y: .022, z: .222, R: .142, yaw: .26, tilt: .20, a: .124, b: .108 }, MW = .118, BACK = .20;
const lipY = x => { const a = Math.min(1, Math.max(0, Math.sqrt(x*x/MW/MW + .008) - .0894)*1.09); return -.205 - .036*Math.sin(Math.PI*Math.min(1, a**.9)*.80) + .020*a*a; };
const earAt = (x, y, z, s) => { x = x*s - .27; y -= .27; z += .05; const c = Math.cos(.30), d = Math.sin(.30), u = c*x - d*y, v = d*x + c*y, e = Math.cos(.42), f = Math.sin(.42); return [e*u - f*z, v, f*u + e*z]; };          // across, up, thick
const earSDF = (x, y, z, s) => {
  const [u, v, w] = earAt(x, y, z, s), H = .40, t = clamp(v/H, -.4, 1), wide = .205*Math.pow(Math.max(0, 1 - t), .72) + .014, deep = .085*Math.max(0, 1 - t) + .016;
  let d = (Math.hypot(u/wide, w/deep) - 1)*Math.min(wide, deep)*1.0; d = Math.max(d, v - H - .004); const scoop = (Math.hypot(u/(wide*.80), (w - deep*1.15)/(deep*1.55)) - 1)*Math.min(wide, deep)*.9; return smax(d, -Math.max(scoop, .035 - v), .018);
};
const eyeAt = (x, y, z, s) => { x = x*s - EYE.x; y -= EYE.y; z -= EYE.z; const c = Math.cos(EYE.yaw), d = Math.sin(EYE.yaw), u = c*x - d*z, w = d*x + c*z, e = Math.cos(EYE.tilt), f = Math.sin(EYE.tilt); return [e*u + f*y, e*y - f*u, w]; };          // across (outward), up, out
const holeAt = (u, v) => { const a = EYE.a, b = v > 0 ? EYE.b : EYE.b*.88, d = (Math.hypot(u/a, v/b) - 1)*b, corner = (Math.hypot((u + a*.86)/.036, (v + .030)/.016) - 1)*.016; return smin(d, corner, .03); };
const eyeHole = (x, y, z, s) => { const [u, v, w] = eyeAt(x, y, z, s); return Math.max(holeAt(u, v), -w); };
const headSolid = (x, y, z) => {
  const s = x < 0 ? -1 : 1, X = Math.abs(x);
  let d = ell(x, y - .03, z + .05, .465, .395, .40); d = smin(d, ell(X - .215, y + .135, z - .075, .215, .175, .22), .12); d = smin(d, cap(x, y, z, 0, .10, .27, 0, -.085, .385, .085, .050), .09);
  d = smin(d, ell(X - .068, y + .165, z - .335, .098, .078, .105), .045); d = smin(d, ell(x, y + .262, z - .285, .078, .062, .088), .045);
  const [u, v, w] = eyeAt(x, y, z, s); d = smin(d, Math.hypot(u, v, w) - EYE.R*1.14, .06); return smin(d, earSDF(x, y, z, s), .055);
};
const slit = (x, y, z) => Math.max(Math.abs(y - lipY(x)) - .0105*Math.sqrt(Math.max(0, 1 - (x/MW)**2)) - .001, Math.abs(x) - MW, BACK - z);
const headSDF = (x, y, z) => { const s = x < 0 ? -1 : 1, [u, v, w] = eyeAt(x, y, z, s); let d = headSolid(x, y, z); d = Math.max(d, -(Math.hypot(u, v, w) - EYE.R*1.07)); d = smax(d, -eyeHole(x, y, z, s), .016); return Math.max(d, -slit(x, y, z)); };
const jawWeight = (x, y, z) => { const out = Math.max(0, Math.abs(x) - MW, BACK - z), soft = .003 + out*1.25; const down = lipY(x) - y, a = Math.min(1, Math.abs(x)/MW); return ss(-soft, soft, down)*lerp(Math.pow(1 - a**2.4, .8), 1, ss(.0, .11, down)*.75)*ss(-.06, .16, z)*ss(.30, .13, Math.abs(x)); };
const tabbyHead = (x, y, z, out) => {
  const X = Math.abs(x), n = noise(x*9 + 5, y*9, z*9), up = ss(.09, .20, y);
  let k = up*ss(.27, .20, X)*wave(X*47 + 1.5 + (n - .5)*1.6 - y*3)*ss(-.38, -.1, z + .1);                                                  // the M on its brow, running back over the head
  k = Math.max(k, ss(.235, .30, X)*ss(.20, .10, y)*ss(-.32, -.20, y)*wave((y + X*.55 - z*.35)*42 + 2.1 + (n - .5)*1.8)*ss(.30, .20, z)); k = Math.max(k, ss(.0, -.1, z)*wave(z*30 + n*2)*.8);
  const muzzle = ss(.10, -.03, ell(X - .06, y + .19, z - .34, .13, .10, .13)), chin = ss(-.20, -.27, y)*ss(.27, .17, X)*ss(-.05, .08, z), blaze = 0, round = ss(.052, .012, Math.abs(eyeHole(x, y, z, x < 0 ? -1 : 1)))*ss(.0, .06, z)*.75, cream = Math.max(muzzle, chin, round, ss(.10, .0, ell(X - .24, y + .23, z - .16, .13, .07, .12))*.55);
  out.copy(C.orange).lerp(C.light, .25 + .45*noise(x*4, y*4 + 9, z*4) - up*.15).lerp(C.stripe, k*.88*(1 - cream)).lerp(C.cream, cream);
};
const head = furry(skull, { sdf: headSDF, lo: [-.58, -.38, -.50], hi: [.58, .74, .50], h: .0122 }, (p, n, o) => {
  const { x, y, z } = p, s = x < 0 ? -1 : 1, X = Math.abs(x), [eu, ev, ew] = eyeAt(x, y, z, s), hole = eyeHole(x, y, z, s), inEye = Math.hypot(eu, ev, ew) < EYE.R*1.12 && ew > -.05, [a, b, t] = earAt(x, y, z, s), ear = ss(.0, .10, b)*(X > .1 ? 1 : 0);
  o.w.set(jawWeight(x, y, z), s*ss(-.02, .16, b)*(X > .08 ? 1 : 0), 0); tabbyHead(x, y, z, o.col);
  const face = ss(-.05, .30, z), r = Math.hypot(x, y + .07); o.comb.set(x*1.3, (y + .09)*1.1 - .12, -.55 - r).normalize(); o.comb.y -= .45*ss(-.02, -.20, y)*ss(.12, .3, X); o.comb.lerp(V(x*.4, -1, -.1), ss(.12, -.22, z)*(1 - ss(.1, .3, y)*ss(-.3, 0, z)));
  o.len = lerp(.075, .026, face)*lerp(1, 1.45, ss(.24, .38, X)*ss(.10, -.10, y)*ss(-.25, .0, z)*(1 - ear)); o.len = lerp(o.len, .020, ss(.06, -.01, ell(X - .06, y + .16, z - .36, .10, .08, .09))); if (y < Math.min(-.24, lipY(x) - .012)) o.len = Math.max(o.len, lerp(.035, .055, ss(.3, .1, z)));
  o.len *= ss(.002, .028, hole); o.col.lerp(C.rim, ss(.011, .002, hole)); if (hole < .008) { o.bare = .6; o.len = 0; } if (inEye && hole < .03 && Math.hypot(eu, ev, ew) < EYE.R*1.10) { o.len = 0; o.bare = .5; o.col.copy(C.rim); }
  if (ear > .01) {                                                       // thin short hair on the back of the ear, bare and pink inside, with long pale tufts from its inner edge
    const wide = .205*Math.pow(Math.max(0, 1 - b/.40), .72) + .014, front = n.z*.9 + n.x*-s*.1, inside = ss(.05, .35, front)*ss(1.02, .80, Math.abs(a)/wide)*ear;
    o.comb.lerp(V(s*.35, 1, -.1), ear*(1 - inside)); o.len = lerp(o.len, .030, ear); o.col.lerp(C.stripe, .30*ear*(1 - inside)*ss(.1, .4, b)); if (inside > .5) { o.col.copy(C.ear).lerp(C.pink, ss(.20, .02, b)*.6); o.bare = .35; const tuft = a < wide*.05 && b < .24; o.len = tuft ? .10*ss(.26, .1, b) : .012; o.fall = 0; if (tuft) { o.col.copy(C.cream).lerp(C.light, .15); o.comb.set(s*.8, .8, .15); } }
  }
  { const under = ss(-.08, -.22, y)*ss(.12, .0, z)*ss(.2, .3, X); o.len *= 1 - .5*under; o.comb.lerp(V(-s*.6, -.6, -.5), under*.8); }
  if (z > .2 && X < MW + .03) o.len *= lerp(.55, 1, ss(.008, .045, Math.abs(y - lipY(x))));
  const gap = Math.abs(y - lipY(x)), solid = X < MW + .01 && z > BACK - .02 ? headSolid(x, y, z) : 0;
  if (X < MW + .008 && z > BACK - .02 && gap < .016) { if (solid < -.010) { o.len = 0; o.bare = 1; o.col.copy(C.mouth).lerp(C.deep, ss(-.03, -.13, solid)); } else if (solid < -.0015 || gap < .012) { o.len = 0; o.bare = .7; o.col.copy(C.lip); } }
  const corner = Math.hypot(Math.max(0, X - MW + .012), gap); if (X > MW - .02 && z > BACK - .05 && corner < .05) {                             // around the corners: dark lip below the hair, and the hair makes way when the mouth opens
    if (headSolid(x, y, z) < -.005) { o.len = 0; o.bare = .8; o.col.copy(C.mouth).lerp(C.deep, .35); } else { o.skin = new THREE.Color().copy(o.col).lerp(C.lip, ss(.048, .034, corner)); o.bare = Math.max(o.bare, .7*ss(.048, .034, corner)); o.w.z = ss(.046, .036, corner); if (corner < .013) o.len = 0; }
  }
  if (X < .0055 && z > .3 && y < -.12 && y > lipY(0)) { o.len = 0; o.bare = .5; o.col.copy(C.lip); }          // the line from the nose to the lips
  const nose = ell(x, y + .100, z - .425, .046, .034, .045); if (nose < 0) o.len = 0; else o.len *= ss(-.004, .016, nose);
});
const jawG = new THREE.Group(); jawG.position.set(0, -.10, .04); skull.add(jawG);

/* ---- nose, tongue, teeth ---- */
const wet = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .42, clearcoat: .5, clearcoatRoughness: .3, ...o });
const solidOf = (sdf, lo, hi, h, material) => { const { P, N, I } = skinOf(sdf, lo, hi, h), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return new THREE.Mesh(g, material); };
const noseM = solidOf((x, y, z) => { const X = Math.abs(x), w = lerp(.018, .050, ss(-.030, .016, y)); let d = ell(x, y, z, w, .031, .036); d = smin(d, ell(X - .026, y - .004, z + .002, .022, .019, .028), .014); d = smax(d, -ell(X - .025, y + .006, z - .027, .0085, .0060, .013), .006); return smax(d, -(Math.hypot(X, z - .040) - .0032), .004) ; }, [-.08, -.05, -.06], [.08, .05, .06], .0035, wet('#ea938b', { roughness: .55, clearcoat: .3 })); noseM.scale.setScalar(.84); noseM.position.set(0, -.100, .428); noseM.rotation.x = -.18; skull.add(noseM);
const tongue = solidOf((x, y, z) => smax(ell(x, y, z, .053, .016, .115), -(ell(x, y - .018, z - .01, .010, .010, .10)), .012), [-.08, -.04, -.14], [.08, .04, .14], .006, wet('#e8828a', { roughness: .5 })); tongue.position.set(0, -.105, .225); tongue.rotation.x = .10; jawG.add(tongue);
const fang = (g, x, y, z, l, r, down) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, l, 14, 6), wet('#fffaf0', { roughness: .25 })); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + l/2)/l; p.setZ(i, p.getZ(i) - t*t*l*.18); } m.geometry.computeVertexNormals(); m.position.set(x, y, z); if (down) m.rotation.x = Math.PI; g.add(m); return m; };
const teeth = [-1, 1].flatMap(s => [fang(skull, s*.050, -.236, .352, .052, .0095, true), fang(jawG, s*.058, -.106, .292, .036, .0080, false)]); for (const s of [-2, -1, 0, 1, 2]) teeth.push(fang(skull, s*.012, -.222 + Math.abs(s)*-.002, .378, .014, .0055, true));

/* ---- eyes: a real ball behind an opening in the skin, with lids that close over it ---- */
const eyeU = { ...shared, uLook: { value: new THREE.Vector2() }, uPupil: { value: .62 }, uLid: { value: 0 } };
const eyeMat = new THREE.ShaderMaterial({ uniforms: eyeU,
  vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vec4 w = modelMatrix*vec4(position, 1.); vN = normalize(mat3(modelMatrix)*normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vP, vN, vV; uniform vec2 uLook; uniform vec3 uL; uniform float uPupil, uLid, uSide;
    float h1(float n){ return fract(sin(n)*43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(h1(i), h1(i + 1.), f); }
    float pane(vec3 R, vec3 c, vec2 s){ c = normalize(c); vec3 u = normalize(cross(vec3(0.,1.,0.), c)), v = cross(c, u); float f = dot(R, c); if(f <= 0.) return 0.; vec2 q = abs(vec2(dot(R, u), dot(R, v))/f) - s*.45; return smoothstep(.06, -.03, length(max(q, 0.)) - s.x*.55); }
    void main(){ vec3 N = normalize(vN), E = normalize(vV), P = normalize(vP); vec2 q = P.xy - uLook + vec2(uSide*.17, uSide*uSide*.02); float r = length(q)/.90, a = atan(q.y, q.x);
      float w = uPupil, pr = length(q/vec2(w*.88, w))/.90;                                               // a wide, slightly upright pupil
      float fib = n1(a*22. + n1(r*9.)*3.)*.6 + n1(a*57. + 9.)*.4;
      vec3 iris = mix(vec3(.62,.50,.075), vec3(.20,.40,.085), smoothstep(.55, .95, r + (fib - .5)*.25)); iris = mix(vec3(.80,.56,.10), iris, smoothstep(.0, .45, (r - w*.8)*2.2)); iris *= .62 + .75*fib;
      vec3 lamp = vec3(.45, -.65, .3); iris *= .75 + .9*pow(clamp(dot(normalize(vec3(q, .35)), normalize(lamp))*.5 + .5, 0., 1.), 2.5);         // the light that has gone through the cornea gathers on the far side
      iris *= 1. - .88*smoothstep(.86, 1.02, r); vec3 c = mix(vec3(.004,.0035,.003), iris, smoothstep(.93, 1.05, pr)); c = mix(c, vec3(.34,.25,.20), smoothstep(1.03, 1.14, r));
      float top = smoothstep(.98, .25, P.y*.92 + .10); c *= mix(.30, 1., top)*mix(.7, 1., smoothstep(-.95, -.5, P.y));
      vec3 R = reflect(-E, N); float fr = .04 + .5*pow(1. - max(0., dot(N, E)), 4.);
      c += vec3(1.,.985,.96)*(pane(R, vec3(-.50,.62,.75), vec2(.27,.31))*1.25 + pane(R, vec3(.52,-.30,.8), vec2(.13,.13))*.40 + pane(R, vec3(.15,-.75,.7), vec2(.45,.08))*.03) + mix(vec3(.45,.36,.30), vec3(.70,.85,.90), R.y*.5 + .5)*fr*.8*top;
      gl_FragColor = vec4(c, 1.); ${END} }` });
const lidStyle = (p, n, o) => { p.y > 0 ? o.col.copy(C.cream).lerp(C.light, .55 + .45*ss(.01, .07, p.y)).lerp(C.orange, .3) : o.col.copy(C.cream).lerp(C.light, .15); o.len = .022; o.comb.set(p.x*.8, p.y > 0 ? .5 : -.4, 0); if (p.z < -.02) o.len = 0; };
const liner = wet('#2c120b', { roughness: .4 });
/* half a shell over the ball, from the lash line back under the skin */
const shell = (up, R) => { const nu = 36, nv = 16, P = new Float32Array((nu + 1)*(nv + 1)*3), N = P.slice(), I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = Math.PI*(i/nu), b = 1.75*(j/nv), q = (i + j*(nu + 1))*3, n = [Math.cos(a), Math.sin(b)*Math.sin(a)*up, Math.cos(b)*Math.sin(a)]; for (let c = 0; c < 3; c++) { P[q + c] = n[c]*R; N[q + c] = n[c]; } if (i < nu && j < nv) { const k = i + j*(nu + 1); up > 0 ? I.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2) : I.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } return { P, N, I }; };
const eyes = [-1, 1].map(s => {
  const g = new THREE.Group(); g.position.set(s*EYE.x, EYE.y, EYE.z); g.rotation.order = 'YXZ'; g.rotation.set(0, s*EYE.yaw, s*EYE.tilt); skull.add(g); const m = eyeMat.clone(); m.uniforms = { ...eyeU, uSide: { value: s } }; g.add(new THREE.Mesh(new THREE.SphereGeometry(EYE.R, 64, 48), m));
  const lid = up => { const G = new THREE.Group(), R = EYE.R*1.035; furry(G, shell(up, R), (p, n, o) => { lidStyle(p, n, o); if (p.y*up < .006) { o.len = 0; o.bare = .5; o.col.copy(C.rim); } }, { dense: 42000 }); const edge = new THREE.Mesh(new THREE.TorusGeometry(R, .0040, 8, 48, Math.PI), liner); edge.rotation.x = Math.PI/2; G.add(edge); g.add(G); return G; };
  // the dark rim of the opening, laid along its edge
  const pts = []; for (let k = 0; k < 72; k++) { const t = k/72*Math.PI*2, c = Math.cos(t), d = Math.sin(t); let lo = .02, hi = .22; for (let q = 0; q < 24; q++) { const m = (lo + hi)/2; holeAt(c*m, d*m) < 0 ? lo = m : hi = m; } const u = c*lo, v = d*lo; let w = .25; const e = Math.cos(EYE.tilt), f = Math.sin(EYE.tilt), cy = Math.cos(EYE.yaw), sy = Math.sin(EYE.yaw); const D = w => { const a = e*u - f*v, b = f*u + e*v; return headSolid((cy*a + sy*w + EYE.x)*s, b + EYE.y, -sy*a + cy*w + EYE.z); }; for (let q = 0; q < 40; q++) { const d = D(w); if (d < 5e-4) break; w -= d*.8; } pts.push(V(u*s, v, w - .006)); }
  const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 144, .0056, 8, true), liner); g.add(rim);
  return { g, up: lid(1), low: lid(-1), s };
});

/* ---- whiskers ---- */
const whiskers = []; const hairline = (pts, r, material) => { const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, 24, r, 6), p = g.attributes.position, c = V(); for (let i = 0; i <= 24; i++) { curve.getPointAt(i/24, c); const k = 1 - .88*(i/24)**1.3; for (let j = 0; j <= 6; j++) { const q = i*7 + j; p.setXYZ(q, c.x + (p.getX(q) - c.x)*k, c.y + (p.getY(q) - c.y)*k, c.z + (p.getZ(q) - c.z)*k); } } return new THREE.Mesh(g, material); };
const whiskerMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .3, emissive: '#9a948c', emissiveIntensity: .35 });
for (const s of [-1, 1]) {
  const g = new THREE.Group(); g.position.set(s*.085, -.160, .385); skull.add(g); whiskers.push({ g, s });
  [[.026, .46, .05], [.010, .50, -.02], [-.008, .48, -.09], [-.026, .42, -.15], [.0, .36, .02], [-.018, .33, -.12]].forEach(([y, l, d], i) => { const x0 = s*(i > 3 ? .030 : .004 + (i % 2)*.014), z0 = i > 3 ? -.012 : .022; g.add(hairline([V(x0, y, z0 - .02), V(s*l*.35, y + d*.30 + .03, z0 - .02), V(s*l*.72, y + d*.75 + .025, -.09), V(s*l, y + d*1.3 - .025, -.17)], .0021, whiskerMat)); });
  for (const [x, l, k] of [[.13, .20, .5], [.155, .17, .9], [.115, .15, .2]]) skull.add(hairline([V(s*x, .165, .292), V(s*(x + l*.25*k), .165 + l*.55, .34), V(s*(x + l*.7*k), .165 + l, .28)], .0014, whiskerMat));
}

/* ---- body: it sits upright, haunches folded at its sides ---- */
const bodySDF = (x, y, z) => {
  const X = Math.abs(x); let d = cap(x, y, z, 0, .30, -.08, 0, .74, .005, .268, .212); d = smin(d, cap(x, y, z, 0, .74, .005, 0, .98, -.01, .212, .238), .08); d = smin(d, ell(x, y - .92, z + .11, .275, .17, .20), .08); d = smin(d, ell(x, y - .28, z + .22, .345, .285, .34), .12);
  d = smin(d, ell(X - .240, y - .205, z + .01, .150, .205, .245), .05); d = smin(d, cap(X, y, z, .262, .058, .12, .285, .052, .30, .058, .062), .035); for (const [a, b] of [[-.040, .335], [-.013, .352], [.015, .350], [.042, .330]]) d = smin(d, Math.hypot(X - .287 - a, y - .042, z - b) - .034, .010);
  return smax(d, -y + .004, .02);
};
const body = furry(rig, { sdf: bodySDF, lo: [-.50, -.03, -.62], hi: [.50, 1.12, .44], h: .0215 }, (p, n, o) => {
  const { x, y, z } = p, X = Math.abs(x), k = noise(x*6 + 3, y*6, z*6), foot = ss(.13, .09, y)*ss(.12, .2, z), bib = ss(.035, -.035, X - lerp(.055, .165, ss(.35, .85, y)) + (k - .5)*.09)*ss(.0, .10, z)*ss(.20, .34, y), belly = ss(.20, .10, X)*ss(.0, .1, z)*ss(.42, .2, y);
  const haunch = ss(.20, .28, X)*ss(.42, .30, y), band = haunch ? wave(Math.hypot(z + .02, y - .16)*46 + (k - .5)*2.2 + 1) : wave(y*33 - z*13 + (k - .5)*2.6), st = band*ss(.08, .18, X + Math.max(0, -z)*.8)*(1 - Math.max(foot, bib, belly));
  o.col.copy(C.orange).lerp(C.light, .25 + .45*noise(x*4 + 7, y*4, z*4)).lerp(C.stripe, st*.95).lerp(C.white, Math.max(foot*.95, bib, belly*.9));
  o.len = .078; o.len = lerp(o.len, .125, bib*ss(.45, .7, y)); o.len = lerp(o.len, .035, foot); o.comb.set(x*.6, -1, z > 0 ? .12 : -.15); if (foot > 0) o.comb.lerp(V(0, -.2, 1), foot); if (haunch > .3) o.comb.lerp(V(0, -.8, -.45), .7); o.fall = .16; o.len *= ss(.30, .40, Math.hypot(x, y - 1.17, z - .15));
}, { dense: 27000 });

/* ---- forelegs: a shoulder in the group, an elbow and a wrist that bend the skin; pink pads under the paw ---- */
const pads = (x, y, z) => Math.min(ell(x, y + .541, z - .018, .037, .018, .028), ...[[-.050, .072], [-.018, .098], [.018, .098], [.050, .072]].map(([a, b]) => ell(x - a, y + .536, z - b + .010, .0145, .016, .019)));
const pawSDF = (x, y, z) => { let d = cap(x, y, z, 0, .02, -.06, 0, -.25, .0, .112, .070); d = smin(d, cap(x, y, z, 0, -.25, .0, 0, -.47, .0, .070, .057), .03); d = smin(d, ell(x, y + .500, z - .028, .074, .048, .080), .03); for (const [a, b] of [[-.050, .080], [-.018, .104], [.018, .104], [.050, .080]]) d = smin(d, ell(x - a, y + .506, z - b, .025, .035, .034), .008); return smin(d, pads(x, y, z), .006); };
const arms = [-1, 1].map(s => {
  const g = new THREE.Group(); g.position.set(s*.122, .562, .185); rig.add(g);
  const f = furry(g, { sdf: pawSDF, lo: [-.15, -.60, -.20], hi: [.15, .16, .17], h: .0125 }, (p, n, o) => {
    const { x, y, z } = p, k = noise(x*8 + s*3, y*8, z*8), sock = ss(-.36, -.44, y + (k - .5)*.06), up = ss(-.06, .05, y); o.col.copy(C.orange).lerp(C.light, .3 + .4*k).lerp(C.stripe, wave(y*52 + (k - .5)*2)*.82*ss(-.10, .0, z + Math.abs(x)*.6 + .04)*(1 - sock)).lerp(C.white, Math.max(sock, up*.0, ss(-.02, -.08, x*s)*ss(-.30, -.05, y)*.35));
    o.len = lerp(.040, .070, ss(-.30, -.02, y)); o.len = lerp(o.len, .024, ss(-.42, -.49, y)); o.comb.set(0, -1, .1); if (y < -.45) o.comb.lerp(V(x*4, -.25, 1), ss(-.45, -.50, y)); const pad = pads(x, y, z); if (pad < .005) { o.len = 0; o.bare = 1; o.col.copy(C.pink); } else o.len *= ss(.004, .022, pad);
    const toe = Math.min(...[-.034, 0, .034].map(a => Math.abs(x - a))); if (z > .085 && y < -.47 && toe < .0035) { o.col.multiplyScalar(.55); o.len *= .5; }
  }, { dense: 34000 });
  return { g, s, u: f.u };
});

/* ---- tail: round its side to the front ---- */
const tailLine = new THREE.CatmullRomCurve3([V(.05, .13, -.48), V(.24, .09, -.56), V(.46, .075, -.42), V(.555, .072, -.16), V(.545, .074, .10), V(.455, .085, .30), V(.385, .115, .40)]), tailPts = tailLine.getSpacedPoints(26);
const alongTail = (x, y, z) => { let best = 9, t = 0; for (let i = 0; i < 26; i++) { const a = tailPts[i], b = tailPts[i + 1], bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, u = clamp(((x - a.x)*bx + (y - a.y)*by + (z - a.z)*bz)/(bx*bx + by*by + bz*bz)), d = Math.hypot(x - a.x - bx*u, y - a.y - by*u, z - a.z - bz*u); if (d < best) { best = d; t = (i + u)/26; } } return [best, t]; };
const tail = furry(rig, { sdf: (x, y, z) => { const [d, t] = alongTail(x, y, z); return d - lerp(.066, .046, t); }, lo: [-.06, -.02, -.68], hi: [.66, .24, .50], h: .02 }, (p, n, o) => {
  const [, t] = alongTail(p.x, p.y, p.z), k = noise(p.x*7, p.y*7, p.z*7); tailLine.getTangentAt(clamp(t, .001, .999), o.comb); o.col.copy(C.orange).lerp(C.light, .3 + .4*k).lerp(C.stripe, wave(t*58 + (k - .5)*2)*.88).lerp(C.stripe, ss(.90, .97, t)*.8); o.len = lerp(.075, .095, t); o.fall = .05; o.w.z = t;
}, { dense: 24000 });

/* ---- floor ---- */
const floor = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uArm: { value: 0 } }, vertexShader: 'varying vec2 vP; void main(){ vP = vec2(position.x, -position.y); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
  fragmentShader: `varying vec2 vP; uniform float uArm; float blob(vec2 c, vec2 r){ vec2 d = (vP - c)/r; return exp(-dot(d, d)); }
    void main(){ float a = .62*blob(vec2(.0,-.12), vec2(.46,.42)) + .34*blob(vec2(.30,-.28), vec2(.75,.55)) + .40*blob(vec2(.0,.20), vec2(.36,.15))*(1. - uArm*.35) + .40*blob(vec2(.50,-.1), vec2(.12,.40)); gl_FragColor = vec4(.045,.16,.17, min(.62, a)); }` })); floor.rotation.x = -Math.PI/2; floor.position.y = .001; scene.add(floor);
scene.add(new THREE.HemisphereLight('#eef6ff', '#c79a80', 1.9)); const sun = new THREE.DirectionalLight('#fff1de', 2.4); sun.position.copy(LIGHT).multiplyScalar(5); scene.add(sun);

/* --------------------------------------------------------------- animation */
const ease = (a, b, rate, dt) => a + (b - a)*(1 - Math.exp(-dt*rate)), act = { name: 'idle', t: 0 }, me = { arm: 0, sway: 0, jaw: 0, round: 0, tilt: 0, nod: 0, yaw: 0, squint: 0, glad: 0, ears: 0, whisk: 0, lean: 0 };
let now = 0, blink = 2.4, twitch = 3, flick = 1.5, puff = 0; const point = new THREE.Vector2(), look = new THREE.Vector2(), wp = V();
const HI = 3.5, MEOW = 3.1;
function begin(name) { act.name = name; act.t = 0; for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.do === name)); }
/* one meow: a breath, the mouth opens wide, closes slowly into a round "ow", and shuts */
const call = (t, long) => { const u = t/long; return u <= 0 || u >= 1 ? 0 : ss(.0, .20, u)*(1 - ss(.38, 1., u)*(1 - .22*ss(1., .86, u))); };
function tick(dt) {
  now += dt; act.t += dt; shared.uTime.value = calm ? 0 : now; const t = act.t; let arm = 0, sway = 0, jaw = 0, round = 0, tilt = 0, nod = 0, squint = 0, glad = 0, ears = 0, whisk = 0, lean = 0, busy = false;
  if (act.name === 'hi') {
    busy = true; arm = ss(.05, .50, t)*ss(3.3, 2.75, t); const w = ss(.45, .7, t)*ss(2.85, 2.6, t); sway = Math.sin((t - .5)*9.4)*w; tilt = .13*ss(.1, .6, t)*ss(3.3, 2.8, t); glad = ss(.4, .8, t)*ss(3.1, 2.7, t); lean = -.05*arm; nod = -.04*arm; whisk = .5*glad; if (t > HI) begin('idle');
  } else if (act.name === 'meow') {
    busy = true; const a = call(t - .22, 1.35), b = call(t - 1.86, .85)*.72, m = Math.max(a, b), breath = ss(.0, .18, t)*ss(.42, .24, t); jaw = m; round = ss(.72, 1.25, t)*ss(1.6, 1.4, t)*.55 + ss(2.15, 2.45, t)*ss(2.75, 2.6, t)*.5; nod = -.20*m + .06*breath; squint = .44*m; ears = .34*m; whisk = m; lean = .035*m; tilt = -.04*b; if (t > MEOW) begin('idle');
  }
  me.arm = arm; me.sway = sway; me.jaw = jaw; me.round = round; for (const [k, v, r] of [['tilt', tilt, 12], ['nod', nod, 14], ['squint', squint, 18], ['glad', glad, 12], ['ears', ears, 14], ['whisk', whisk, 12], ['lean', lean, 10]]) me[k] = ease(me[k], v, r, dt);
  // it looks around, or at the pointer
  const gx = calm ? 0 : Math.sin(now*.37)*.10 + Math.sin(now*.83 + 2)*.05, gy = calm ? 0 : Math.sin(now*.51 + 1)*.05; look.x = ease(look.x, busy ? 0 : point.x*.34 + gx, 5, dt); look.y = ease(look.y, busy ? 0 : point.y*.16 + gy, 5, dt);
  headG.rotation.set(-look.y*.55 + me.nod + Math.sin(now*1.7)*.006, look.x*.8, me.tilt + look.x*-.10 + Math.sin(now*.6)*.012); eyeU.uLook.value.set(look.x*.30, look.y*.35 + me.nod*-.12);
  rig.rotation.set(me.lean, 0, 0); body.u.uBreath.value = Math.sin(now*2.1)*.0045 + me.jaw*-.006; headG.position.y = .90 + Math.sin(now*2.1 + .4)*.003;
  // jaw, tongue
  const open = -.045*(1 - Math.min(1, me.jaw*6)) + me.jaw*.56; head.u.uJaw.value.z = open; head.u.uJaw.value.w = me.round*.20; jawG.rotation.x = open; tongue.visible = me.jaw > .02; for (const m of teeth) m.visible = me.jaw > .05; tongue.scale.set(1 - me.round*.2, 1, 1); tongue.rotation.x = .10 - me.jaw*.10;
  // ears turn on their own now and then
  if ((twitch -= dt) < 0) { twitch = 2.5 + Math.random()*4; me.tw = Math.random() < .5 ? 0 : 1; me.tt = 0; } me.tt = (me.tt ?? 9) + dt; const tw = calm ? 0 : Math.sin(me.tt*26)*Math.exp(-me.tt*7)*.20; head.u.uEar.value.set(me.ears + (me.tw ? tw : 0) + .02*Math.sin(now*.9), me.ears + (me.tw ? 0 : tw) + .02*Math.sin(now*.8 + 1));
  // lids: 0 open, 1 shut
  if ((blink -= dt) < -.20) blink = 2 + Math.random()*3.2; const shut = blink < 0 ? Math.sin(clamp(-blink/.20)*Math.PI) : 0; for (const e of eyes) { const up = Math.max(shut, me.squint, me.glad*.22), low = Math.max(shut*.5, me.squint*.9, me.glad*.62); e.up.rotation.x = lerp(-1.02, .20, up); e.low.rotation.x = lerp(.90, .18, low); }
  eyeU.uPupil.value = .66 + .02*Math.sin(now*.7) - me.squint*.08;
  // whiskers fan forward
  for (const w of whiskers) { w.g.rotation.set(0, -w.s*me.whisk*.28, w.s*(me.whisk*.10 + Math.sin(now*1.3 + w.s)*.012)); w.g.position.y = -.160 + me.jaw*.006; }
  // the paw: up beside the face with the pads to you, and from side to side
  const [A] = arms, k = me.arm, lift = k*k*(3 - 2*k); A.g.rotation.set(-1.05*lift, -.12*lift, -(.52*lift + me.sway*.17)); A.g.position.set(-.122 - .055*lift, .562 + .075*lift, .185 + .03*lift); A.u.uJ1.value.z = -(1.42*lift + Math.sin(Math.PI*clamp(k))*.25); A.u.uJ2.value.z = .92*lift; arms[1].g.rotation.x = -me.lean; floor.material.uniforms.uArm.value = lift;
  // tail tip
  if ((flick -= dt) < 0) { flick = 2 + Math.random()*3; puff = 0; } puff += dt; tail.u.uTail.value.set((calm ? 0 : Math.sin(now*1.1)*.035) + Math.sin(puff*7)*Math.exp(-puff*2)*.06, .02 + .03*Math.sin(now*.9) + Math.max(0, Math.sin(puff*5))*Math.exp(-puff*1.6)*.12);
  cat.updateMatrixWorld(true); const O = shared.uOcc.value; skull.getWorldPosition(wp); O[0].set(wp.x, wp.y, wp.z, .40); O[1].set(0, .62, .02, .19); O[2].set(0, .30, -.12, .30); O[3].set(.24, .2, 0, .16); O[4].set(-.24, .2, 0, .16); O[5].set(.12, .28, .16, .075); O[6].set(-.12, .28, .16, .075*(1 - lift)); arms[0].g.localToWorld(wp.set(0, -.2, .05)); O[7].set(wp.x, wp.y, wp.z, .06*lift);
}

/* ------------------------------------------------------------- interaction */
for (const b of buttons) b.addEventListener('click', () => begin(b.dataset.do));
canvas.addEventListener('keydown', e => { if (e.key === 'h' || e.key === 'Enter') begin('hi'); if (e.key === 'm' || e.key === ' ') { e.preventDefault(); begin('meow'); } });
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') point.set(e.clientX/innerWidth*2 - 1, 1 - e.clientY/innerHeight*2); }); document.addEventListener('pointerleave', () => point.set(0, 0));
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w/h; const far = Math.max(1, .84/camera.aspect)*5.35; if (!resize.done) { camera.position.set(.55, 1.28, 1).sub(V(0, .80, 0)).normalize().multiplyScalar(far).add(V(0, .80, 0)); camera.position.set(.62, 1.22, far); resize.done = true; }
  controls.target.set(0, .74, 0); controls.minDistance = 1.6; controls.maxDistance = far*1.5; camera.updateProjectionMatrix(); shared.uPx.value = 2*Math.tan(camera.fov*Math.PI/360)/(h*renderer.getPixelRatio());
}
addEventListener('resize', resize); resize();
const still = ask.get('pose');                                           // ?pose=hi&t=1.4 holds one moment, for renders
if (still) { document.getElementById('moves').style.display = 'none'; begin(still); point.set(0, 0); blink = 99; for (let q = 0, T = +(ask.get('t') || 1); q < T; q += 1/120) tick(1/120); }
let last = performance.now(), slow = 0, ratio = Math.min(devicePixelRatio, 2);
renderer.setAnimationLoop(t => { slow = lerp(slow, t - last > 42 && t - last < 200 ? 1 : 0, .02); if (slow > .6 && ratio > 1.3) { ratio = Math.max(1.25, ratio - .25); slow = 0; renderer.setPixelRatio(ratio); resize(); }          // a slower machine gets a slightly softer picture instead of a jerky one
  const dt = Math.min(.05, (t - last)/1000); last = t; if (!still && !window.CAT.hold) tick(Math.max(dt, 1e-4)); controls.update(); renderer.render(scene, camera); });
window.CAT = { tick, begin, me, act, camera, controls, renderer, scene, hairs, render: () => renderer.render(scene, camera), hold: false, set blink(v) { blink = v; } };
canvas.classList.add('ready'); document.getElementById('wait').remove();
