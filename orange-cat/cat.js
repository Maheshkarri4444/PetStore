// The orange cat: its body, its tabby coat of single hairs, and the way it moves. Its things are in toys.js, what it does with them in play.js.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeToys, POST } from './toys.js';
import { makePlay } from './play.js';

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
    if(uFace > -.5) ao *= mix(.55, 1., smoothstep(-.02, .28, p.y + n.y*.12)); if(uFace > .5){ ao = mix(ao, 1., .45); sh = mix(sh, 1., .35); } return vec2(ao, sh);
  }`;
/* the face: where the eyes and the mouth are open the skin and its hair are left out, point by point, so every edge is smooth */
const FACE = { ex: .1400, ey: -.078, ez: .146, r: .134, yaw: .34, tilt: .16, a: .095, b: .086, mw: .066, lip: -.303 };
const f4 = x => x.toFixed(4), FACES = /* glsl */`
  uniform vec2 uMouth; uniform vec3 uLids; 
  float ell2(vec2 p, vec2 r){ float a = length(p/r), b = length(p/(r*r)); return a*(a - 1.)/max(b, 1e-3); }
  float eyeD(vec3 p){ vec3 q = vec3(abs(p.x) - ${f4(FACE.ex)}, p.y - ${f4(FACE.ey)}, p.z - ${f4(FACE.ez)}); float c = ${f4(Math.cos(FACE.yaw))}, s = ${f4(Math.sin(FACE.yaw))}, u = c*q.x - s*q.z, w = s*q.x + c*q.z; if(w < 0.) return 1.;
    vec2 e = vec2(${f4(Math.cos(FACE.tilt))}*u + ${f4(Math.sin(FACE.tilt))}*q.y, ${f4(Math.cos(FACE.tilt))}*q.y - ${f4(Math.sin(FACE.tilt))}*u); float k = uLids.x; e.y += uLids.z*e.x; float n = e.x/${f4(FACE.a)}; e.y -= k*${f4(FACE.b)}*(uLids.y*(max(1. - n*n, -.4) - .5) - .12);
    float m = max(0., 1. - n*n), h = ${f4(FACE.b)}*(1. - k)*pow(m, .70), sl = 1.4*${f4(FACE.b/FACE.a)}*(1. - k)*abs(n)*pow(max(m, .02), -.30); if(abs(n) > 1.) return length(vec2(abs(e.x) - ${f4(FACE.a)}, e.y)); return k > .97 ? abs(e.y) - .0014 : (abs(e.y) - max(h, .0014))/sqrt(1. + min(sl*sl, 9.)); }
  float lipY(float x){ float a = min(1., abs(x)/${f4(FACE.mw)}); return ${f4(FACE.lip)} - .019*sin(2.5133*pow(a + 1e-4, .9)) + (.012 + .022*uMouth.y)*a*a; }
  float mouthD(vec3 p){ if(uMouth.x < .01 || p.z < .2) return 1.; float w = ${f4(FACE.mw)}*(.80 + .10*uMouth.x), a = p.x/w, top = lipY(p.x), low = top - uMouth.x*0.105*pow(max(0., 1. - a*a), .72); return max(max(p.y - top, (low - p.y)*.8), abs(p.x) - w); }`;
/* how the parts move: the chin drops, the ears turn, the tail sways, a foreleg bends at elbow and wrist */
const MOVE = /* glsl */`
  uniform vec4 uJ1, uJ2, uJ3; uniform vec2 uEar; uniform vec4 uSpine; uniform float uSide; uniform vec3 uTp[16], uTn[16]; uniform float uBreath, uLift; uniform vec2 uNeck, uLong;
  vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
  void bend(vec4 J, float ry, inout vec3 q, inout vec3 n){ if(J.z == 0.) return; float a = J.z*smoothstep(J.x + J.w, J.x - J.w, ry); q.yz = rot(q.yz - J.xy, a) + J.xy; n.yz = rot(n.yz, a); }
  float atShoulder(vec3 r){ vec3 e = (r - vec3(-.130, .46, .24))/vec3(.150, .190, .190); return exp(-dot(e, e)); }          // the shoulder and the side of the chest that the foreleg hangs from
  void move(vec3 r, vec3 w, inout vec3 q, inout vec3 n){
    if(w.x > 0.){ q.y -= uMouth.x*.095*w.x; q.z -= uMouth.x*.016*w.x; }
    if(w.y != 0.){ float s = sign(w.y), k = abs(w.y); vec3 c = vec3(s*.225, .175, -.03); float a = (s > 0. ? uEar.x : uEar.y)*k; q.xy = rot(q.xy - c.xy, -s*a) + c.xy; n.xy = rot(n.xy, -s*a); q.xz = rot(q.xz - c.xz, -s*a*.9) + c.xz; n.xz = rot(n.xz, -s*a*.9); }
    if(w.z > 0.){ float t = clamp(q.y/.86, 0., 1.)*15., f = fract(t); int i = int(min(t, 14.)); if(t >= 15.) f = 1.; vec3 A = uTp[i], B = uTp[i + 1], T0 = normalize(B - A), T = i < 14 && f > .5 ? normalize(mix(T0, normalize(uTp[i + 2] - B), f - .5)) : i > 0 && f < .5 ? normalize(mix(T0, normalize(A - uTp[i - 1]), .5 - f)) : T0, X = mix(uTn[i], uTn[i + 1], f); X = normalize(X - T*dot(X, T)); vec3 Z = cross(X, T); q = mix(A, B, f) + X*q.x + Z*q.z + T*(q.y - clamp(q.y, 0., .86)); n = X*n.x + T*n.y + Z*n.z; }
    if(uLift != 0.) q += vec3(-.040, .085, .055)*uLift*atShoulder(r);
    if(uNeck.x != 0. || uNeck.y != 0.) { vec2 t = clamp((q.yz - vec2(.60, .02))/vec2(.20, .22), 0., 1.), w = t*t*(3. - 2.*t), g = 6.*t*(1. - t)/vec2(.20, .22)*w.yx; n.yz -= g*dot(uNeck, n.yz)/max(.35, 1. + dot(uNeck, g)); n = normalize(n); q.yz += uNeck*w.x*w.y; }
    if(uLong.x != 0.){ q.x *= 1. - uLong.y; q.y = .56 + (q.y - .56)*(1. - uLong.y); q.z = -.36 + (q.z + .36)*(1. + uLong.x); }
    if(uSpine.z != 0.){ float a = uSpine.z*smoothstep(uSpine.y - uSpine.w, uSpine.y + uSpine.w, r.z); q.yz = rot(q.yz - uSpine.xy, a) + uSpine.xy; n.yz = rot(n.yz, a); }
    if(uSide != 0.){ float a = uSide*smoothstep(uSpine.y - .30, uSpine.y + .30, r.z), c = cos(a), k = sin(a); q.xz = vec2(q.x*c + (q.z - uSpine.y)*k, uSpine.y - q.x*k + (q.z - uSpine.y)*c); n.xz = vec2(n.x*c + n.z*k, n.z*c - n.x*k); }
    if(uBreath != 0.){ float k = uBreath*smoothstep(.05, .5, r.y)*smoothstep(.95, .6, r.y); q += n*k; }
    bend(uJ3, r.y, q, n); bend(uJ2, r.y, q, n); bend(uJ1, r.y, q, n);
  }`;
const moves = () => ({ uSide: { value: 0 }, uMouth: { value: new THREE.Vector2() }, uLids: { value: new THREE.Vector3(0, 0, 0) }, uFace: { value: 0 }, uJ1: { value: new THREE.Vector4(-.15, 0, 0, .12) }, uJ2: { value: new THREE.Vector4(-.335, .0, 0, .055) }, uJ3: { value: new THREE.Vector4() }, uEar: { value: new THREE.Vector2() }, uSpine: { value: new THREE.Vector4(0, 0, 0, 1) }, uTp: { value: Array.from({ length: 16 }, () => new THREE.Vector3()) }, uTn: { value: Array.from({ length: 16 }, () => new THREE.Vector3(1, 0, 0)) }, uBlush: { value: 0 }, uBreath: { value: 0 }, uLift: { value: 0 }, uNeck: { value: new THREE.Vector2() }, uLong: { value: new THREE.Vector2() }, uFling: { value: new THREE.Vector3() } });
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/* the skin under the coat: what is bare (nose, lips, pads, the inside of ears and mouth) is seen, the rest only shows between the hairs */
const skinMaterial = u => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared, ...u },
  vertexShader: `attribute vec3 aCol, aW; attribute float aBare; varying vec3 vC, vN, vV; varying vec2 vO; varying float vB; varying vec3 vR, vD; ${LIGHTING} ${FACES} ${MOVE}
    void main(){ vec3 q = position, n = normal; move(position, aW, q, n); vR = position; vD = q; vec4 w = modelMatrix*vec4(q, 1.); vN = normalize(mat3(modelMatrix)*n); vV = cameraPosition - w.xyz; vC = aCol; vB = aBare; vO = occlude(w.xyz, vN); gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uL; varying vec3 vC, vN, vV; varying vec2 vO; varying float vB; varying vec3 vR, vD; uniform float uFace, uBlush; ${FACES}
    void main(){ vec3 tint = vC; if(uFace > .5){ tint = mix(tint, vec3(.95,.22,.20), uBlush*.62*smoothstep(1.15, .1, length((vec2(abs(vR.x), vR.y) - vec2(.215, -.205))/vec2(.088, .060)))); float e = eyeD(vR), m = mouthD(vD); if(e < 0. || m < 0.) discard; if(!gl_FrontFacing){ gl_FragColor = vec4(m < e ? vec3(.10,.018,.02) : vec3(.012,.006,.004), 1.); return; } tint = mix(tint, vec3(.045,.022,.016), smoothstep(.0058, .0030, e)); tint = mix(tint, vec3(.36,.10,.075), smoothstep(.0050, .0015, m));
        if(vR.z > .2 && abs(vR.x) < .070){ float l = vR.y - lipY(vR.x); tint = mix(tint, vec3(.24,.08,.06), smoothstep(.0052, .0024, abs(l))*smoothstep(.066, .050, abs(vR.x))); tint = mix(tint, vec3(.18,.065,.045), .9*smoothstep(.0036, .0014, abs(vR.x))*step(0., l)*step(vR.y, -.245)); } }
      vec3 N = normalize(vN), E = normalize(vV); float nl = dot(N, uL), wrap = clamp((nl + .4)/1.4, 0., 1.), sh = mix(.4, 1., vO.y);
      vec3 c = tint*(mix(vec3(.52,.42,.36), vec3(.52,.55,.58), N.y*.5 + .5)*vO.x*.95 + vec3(1.,.93,.84)*wrap*sh*1.05)*mix(.86, 1., vB);
      vec3 H = normalize(uL + E); c += vB*vec3(1.,.97,.94)*(pow(max(0., dot(N, H)), 40.)*.30 + pow(max(0., dot(N, H)), 9.)*.07)*sh; c += tint*vB*pow(1. - max(0., dot(N, E)), 3.)*.35; gl_FragColor = vec4(c, 1.); ${END} }` });

/* one hair: a thin strip that rises, leans with the coat and gets narrower toward its tip */
const SEG = 5, strip = (() => { const p = [], i = []; for (let k = 0; k <= SEG; k++) { p.push(-1, k/SEG, 0, 1, k/SEG, 0); if (k < SEG) i.push(k*2, k*2 + 1, k*2 + 2, k*2 + 1, k*2 + 3, k*2 + 2); } return { p: new THREE.Float32BufferAttribute(p, 3), i }; })();
const hairMaterial = u => new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...shared, ...u },
  vertexShader: `attribute vec4 iRoot, iNor, iComb, iCol, iLock; attribute vec3 iW; uniform float uTime, uPx, uBlush; uniform vec3 uFling; varying float vT, vA; varying vec3 vC, vN, vX, vV, vS; varying vec2 vO; ${LIGHTING} ${FACES} ${MOVE}
    vec3 J, K, nb; float len;
    vec3 hairAt(float h){ float pull = uLift == 0. ? 0. : uLift*min(1., 1.3*atShoulder(iRoot.xyz)); vec3 lean = mix(iComb.xyz, vec3(-.62, .62, .30), pull*.85)*(h*.70 + h*h*.60) + (J*.27 + vec3(sin(uTime*1.2 + iRoot.y*4.), 0., cos(uTime + iRoot.x*4.))*.025 + uFling*(.7 + .6*iLock.w))*h*h;
      vec3 q = iRoot.xyz - iNor.xyz*.003 + (iNor.xyz*h*(.66 - .36*h) + lean)*len + iLock.xyz*.45*h*h*smoothstep(.015, .08, len) + K*sin(h*4. + iNor.w*6.28)*len*.055*h; q.y -= h*h*len*iComb.w;
      nb = normalize(iNor.xyz + iComb.xyz*.25*h - iLock.xyz*7.*h + J*.10); move(iRoot.xyz, iW, q, nb); return q; }
    void main(){ vec3 q0 = iRoot.xyz, n0 = iNor.xyz; move(iRoot.xyz, iW, q0, n0); float mouthR = uFace > .5 ? mouthD(q0) : 1.; if(uFace > .5 && (eyeD(iRoot.xyz) < .0085 || mouthD(q0) < .004)){ gl_Position = vec4(0., 0., -9., 1.); return; }
      q0 = (modelMatrix*vec4(q0, 1.)).xyz;
      if(dot(normalize(mat3(modelMatrix)*n0), normalize(cameraPosition - q0)) < -.42){ gl_Position = vec4(0., 0., -9., 1.); return; }          // on the far side: nobody sees it
      float t = position.y, s = iNor.w, s2 = iCol.w; vT = t; vC = iCol.rgb; if(uFace > .5) vC = mix(vC, vec3(1.,.27,.25), uBlush*.62*smoothstep(1.15, .1, length((vec2(abs(iRoot.x), iRoot.y) - vec2(.215, -.205))/vec2(.088, .060)))); vS = vec3(s, s2, iLock.w);
      J = fract(vec3(s*17.3, s2*23.1, s*s2*91.7))*2. - 1.; K = normalize(cross(iNor.xyz, J) + 1e-4); if(s2 > .970) J *= 2.0;
      len = iRoot.w*mix(.53, 1.195, s)*mix(.80, 1.14, iLock.w); if(uFace > .5 && iRoot.z > .2 && abs(iRoot.x) < .064) len *= smoothstep(.0005, .008, abs(iRoot.y - lipY(iRoot.x)))*smoothstep(-.004, .030, mouthR); if(uLift != 0.) len *= 1. + .55*uLift*atShoulder(iRoot.xyz); vec3 d = hairAt(t + .06), p = hairAt(t); d -= p;
      vec4 w = modelMatrix*vec4(p, 1.); w.y = max(w.y, .004); vX = normalize(mat3(modelMatrix)*d); vN = normalize(mat3(modelMatrix)*nb); vV = cameraPosition - w.xyz; vO = occlude(w.xyz, vN);
      if(uFace < -.5) w.y = (modelMatrix*vec4(p, 1.)).y; float wide = (uFace > .5 ? .00080 : .00100)*clamp(iRoot.w/.08, .6, 1.)*mix(.75, 1.25, s2)*(1. - pow(t, 2.2)*.92), px = uPx*length(vV)*.55; vA = clamp((wide/px*1.26 - fract(s*53.7 + s2*7.3)*.82)/.18, 0., 1.); wide = max(wide, px);
      w.xyz += normalize(cross(vX, vV))*position.x*wide; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uL; uniform float uFace; varying float vT, vA; varying vec3 vC, vN, vX, vV, vS; varying vec2 vO;
    void main(){ float r1 = fract(vS.x*37.7), r2 = fract(vS.x*71.3), tip = smoothstep(-.05, .65, vT); vec3 al = vC*mix(vec3(.615,.48,.38), vec3(1.05), tip);
      al *= (uFace < -.5 ? mix(.93, 1.05, r1) : mix(.74, 1.14, r1))*mix(.86, 1.09, vS.z)*mix(vec3(1.), vec3(1.,.90,.76), r2*.7);
      vec3 T = normalize(vX), N = normalize(vN), E = normalize(vV); float tl = dot(T, uL), sl = sqrt(max(0., 1. - tl*tl)), nl = dot(N, uL), wrap = clamp((nl + .42)/1.42, 0., 1.); wrap *= wrap*.35 + .65;
      float shade = mix(.46, 1., vO.y), root = mix(.46, 1., smoothstep(0., .6, vT));
      vec3 c = al*(mix(vec3(.60,.49,.42), vec3(.62,.66,.71), N.y*.5 + .5)*vO.x*.86*root + vec3(1.,.93,.84)*wrap*mix(.72, 1., sl)*shade*mix(.66, 1., root)*1.04);
      vec3 H = normalize(uL + E); float h1 = dot(normalize(T + N*(-.10 + (vS.x - .5)*.22)), H), h2 = dot(normalize(T + N*(.16 + (vS.x - .5)*.25)), H), lit = smoothstep(-.15, .5, nl)*shade*root;
      c += vec3(1.,.96,.9)*pow(max(0., 1. - h1*h1), 60.)*.07*lit + al*vec3(1.,.9,.78)*pow(max(0., 1. - h2*h2), 10.)*.29*lit;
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
const C = Object.fromEntries(Object.entries({ orange: '#cf7427', light: '#e79f55', stripe: '#a9561a', cream: '#f5dfbf', white: '#f1e4d2', pink: '#e6a298', ear: '#eeb0a2', skin: '#b87440', plush: '#ecd3d3' }).map(([k, v]) => [k, new THREE.Color(v)]));
const wave = (x, sharp = .32) => ss(.5 - sharp, .5 + sharp, .5 + .5*Math.sin(x));
const flow = (p, f, a, out) => { out.x += (noise(p.x*f + 11, p.y*f, p.z*f) - .5)*a; out.y += (noise(p.x*f, p.y*f + 23, p.z*f) - .5)*a; out.z += (noise(p.x*f, p.y*f, p.z*f + 37) - .5)*a; };          // the coat does not lie perfectly
const cat = new THREE.Group(), headG = new THREE.Group(), rig = new THREE.Group(), skull = new THREE.Group(); scene.add(cat); cat.add(rig); rig.add(headG); headG.add(skull); const HS = .630; skull.scale.setScalar(HS); skull.position.set(0, .125, .085);

/* ---- head: a kitten's skull with a high forehead, the face low in it, broad whisker pads and ears at its sides ---- */
const lipY = x => { const a = Math.min(1, Math.abs(x)/FACE.mw); return FACE.lip - .017*Math.sin(Math.PI*.8*Math.pow(a, .9)) + .004*a*a; };
const earAt = (x, y, z, s) => { x = x*s - .222; y -= .165; z += .03; const c = Math.cos(.47), d = Math.sin(.47), u = c*x - d*y, v = d*x + c*y, e = Math.cos(.38), f = Math.sin(.38); return [e*u - f*z, v, f*u + e*z]; };          // across, up, thick
const EARH = .330, earWide = v => { const t = clamp(v/EARH, -.3, 1); return .148*Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 1.22)), .80) + .006; };
const earSDF = (x, y, z, s) => {
  const [u, v, w] = earAt(x, y, z, s), t = clamp(v/EARH), wide = earWide(v), deep = .070*(1 - t) + .018;
  let d = (Math.hypot(u/wide, w/deep) - 1)*Math.min(wide, deep); d = Math.max(d, v - EARH); const scoop = (Math.hypot(u/(wide*.84), (w - deep*1.2)/(deep*1.55)) - 1)*Math.min(wide, deep)*.9; return smax(d, -Math.max(scoop, .03 - v), .016);
};
const eyeAt = (x, y, z, s) => { x = x*s - FACE.ex; y -= FACE.ey; z -= FACE.ez; const c = Math.cos(FACE.yaw), d = Math.sin(FACE.yaw), u = c*x - d*z, w = d*x + c*z, e = Math.cos(FACE.tilt), f = Math.sin(FACE.tilt); return [e*u + f*y, e*y - f*u, w]; };          // across (outward), up, out
const headSDF = (x, y, z) => {
  const s = x < 0 ? -1 : 1, X = Math.abs(x);
  let d = ell(x, y - .032, z + .04, .368, .328, .350); d = smin(d, ell(X - .185, y + .150, z - .02, .200, .165, .215), .12); d = smin(d, cap(x, y, z, 0, -.03, .225, 0, -.195, .272, .088, .064), .07);
  d = smin(d, ell(X - .060, y + .268, z - .262, .092, .068, .094), .045); d = smin(d, ell(X - .135, y + .225, z - .165, .100, .095, .130), .08); d = smin(d, ell(x, y + .285, z - .10, .185, .105, .185), .08); d = smin(d, ell(x, y + .338, z - .246, .074, .050, .082), .035);
  const [u, v, w] = eyeAt(x, y, z, s), sk = Math.hypot(u, v, w); d = smin(d, sk - FACE.r*1.025, .02); return smin(d, earSDF(x, y, z, s), .05);
};
const eyeEdge = (x, y, z) => { const [u, v, w] = eyeAt(x, y, z, x < 0 ? -1 : 1); if (w < 0) return 1; const n = Math.min(1, Math.abs(u/FACE.a)), h = FACE.b*Math.pow(1 - n*n, .7); return Math.max((Math.abs(v) - h)*.8, Math.abs(u) - FACE.a); };
const headU = moves(); headU.uFace.value = 1;
furry(skull, { sdf: headSDF, lo: [-.56, -.42, -.46], hi: [.56, .56, .44], h: .0115 }, (p, n, o) => {
  const { x, y, z } = p, s = x < 0 ? -1 : 1, X = Math.abs(x), eye = eyeEdge(x, y, z), [eu, ev, ew] = eyeAt(x, y, z, s), [a, b, c] = earAt(x, y, z, s), ear = X > .1 && y > .08 ? ss(.0, .08, b) : 0, k = noise(x*11 + 5, y*11, z*11), k2 = noise(x*26, y*26 + 5, z*26), dl = y - lipY(x), front = ss(-.02, .25, z);
  o.w.set(ss(0, .075, -dl)*ss(.18, .05, X)*ss(.10, .24, z), s*ss(.02, .16, b)*ss(.19, .13, Math.abs(a))*(X > .08 && y > .05 ? 1 : 0), 0);
  // white: the muzzle and chin, a patch over each eye toward the brow, a soft edge below it
  const muzzle = Math.max(ss(.085, -.045, ell(X - .062, y + .275, z - .30, .125, .068, .12) + (k2 - .5)*.05), ss(-.235, -.30, y + (k - .5)*.05)*ss(-.1, .08, z)), patch = Math.max(ss(1.45, .35, Math.hypot((X - .118 - y*.2)/.040, (y - .052)/.060) + (k2 - .5)*.5)*.45, ss(1.4, .4, Math.hypot((X - .075)/.024, (y + .10)/.060))*.5, ss(1.5, .3, Math.hypot((X - .165)/.105, (y + .185)/.050) + (k2 - .5)*.4)*.7)*ss(.05, .15, z), cream = Math.max(muzzle, patch);
  // dark: the M on the brow running back over the head, a line from the corner of the eye, bars over the cheek
  const up = ss(.03, .10, y)*ss(-.42, -.05, z), lines = Math.max(ss(.022, .008, Math.abs(X - .030 - y*.05)), ss(.024, .009, Math.abs(X - .088 - (y - .1)*.22)), ss(.026, .010, Math.abs(X - .158 - (y - .1)*.30))*.9);
  let st = up*lines*(.65 + .5*k2); st = Math.max(st, ss(.20, .26, X)*ss(.10, .02, y)*ss(-.26, -.18, y)*ss(-.22, .02, z)*wave((y + .05 - X*.25)*50 + (k - .5)*2.4)*.95, ss(.015, .004, Math.abs(y + .105 + (X - .22)*.30))*ss(.195, .22, X)*ss(.33, .25, X), ss(-.02, -.16, z)*wave(y*30 + (k - .5)*4)*.7*(1 - ear));
  const brow = ss(.10, .03, y)*ss(.06, .02, X)*ss(.1, .2, z)*.25;
  o.col.copy(C.orange).lerp(C.light, clamp(.55*k + .35*(k2 - .3) + .25*up*(1 - lines))).lerp(C.stripe, clamp(st*.80 + brow)*(1 - cream)).lerp(C.white, cream*.95);
  // velvet round eyes and nose, longer over the brow, long loose tufts at the cheeks
  const r = Math.hypot(x, y + .16); o.comb.set(x*1.5, (y + .20)*1.25, -.42 - r*.5).normalize(); o.comb.lerp(V(x*.9, -.75, -.6), ss(.06, -.25, z)); const cheek = ss(.19, .33, X)*ss(.12, -.02, y)*(1 - ear); o.comb.lerp(V(s*.55, -.95, -.10), cheek*.85); flow(p, 9, .75*(1 - .75*front*(1 - cheek)), o.comb);
  o.len = lerp(.170, .036, front); o.len = lerp(o.len, .125, up*ss(.14, .36, y)); o.len = lerp(o.len, .165, cheek*ss(-.36, -.15, y)*ss(-.3, -.05, z)); o.len = lerp(o.len, .100, ss(-.28, -.36, y)*ss(.24, .1, z)); o.len = lerp(o.len, .0165, dl < 0 ? 0 : ss(.05, -.01, ell(X - .056, y + .268, z - .29, .095, .075, .09)));
  o.len *= lerp(.22, 1, ss(.0, .075, eye))*lerp(.75, 1.25, k2); if (eye < 0) o.len = .012; if (X < .006 && z > .3 && dl > 0 && y < -.24) o.len *= .3; o.skin = V2(o.col, lerp(.30, .04, muzzle));
  if (ear > .01) {
    const w = earWide(b), dp = .070*(1 - clamp(b/EARH)) + .018, inside = Math.max(ss(.05, .32, n.z*.95 - n.x*s*.05), ss(-.75, -.45, c/dp)*ss(.85, .65, Math.abs(a)/w)*ss(.03, .06, b))*ss(.97, .78, Math.abs(a)/w)*ear; o.comb.lerp(V(s*.45, .85, -.15), ear*(1 - inside)*.8); o.len = lerp(o.len, lerp(.105, .042, ss(.04, .24, b)), ear*(1 - inside)); o.fall = .05;
    if (inside > .4) { o.skin = new THREE.Color().copy(C.ear).lerp(C.pink, .5*ss(.2, .02, b)); o.bare = .1; const t = ss(.55, -.6, a/w)*ss(.24, .06, b); o.len = lerp(.018, .190, t)*lerp(.6, 1.2, k2); o.col.copy(C.cream).lerp(C.ear, .45*(1 - t)); o.comb.set(s*.55, .75, .35); flow(p, 20, .5, o.comb); o.fall = .05; }
  }
  const nose = ell(x, y + .222, z - .338, .054, .036, .042); if (nose < 0) o.len = 0; else o.len *= ss(-.008, .006, nose);
}, { u: headU, dense: 84000, lock: .050 });

/* ---- nose, and the inside of the mouth ---- */
const soft = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .55, clearcoat: .25, clearcoatRoughness: .4, ...o });
const solidOf = (sdf, lo, hi, h, material) => { const { P, N, I } = skinOf(sdf, lo, hi, h), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return new THREE.Mesh(g, material); };
const noseM = solidOf((x, y, z) => { const X = Math.abs(x), w = lerp(.012, .044, ss(-.032, .014, y)); let d = ell(x, y, z, w, .028, .030); d = smin(d, ell(X - .024, y - .003, z + .002, .020, .017, .026), .014); d = smax(d, -ell(X - .023, y + .005, z - .024, .0085, .0055, .011), .005); return smax(d, -(Math.hypot(X, z - .034) - .0022), .004); }, [-.065, -.045, -.05], [.065, .045, .05], .003, soft('#e39c8d', { emissive: '#a85a4c', emissiveIntensity: .20, roughness: .62 })); noseM.scale.setScalar(1.24); noseM.position.set(0, -.222, .336); noseM.rotation.x = -.10; skull.add(noseM);
const cave = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `varying vec3 vP; void main(){ gl_FragColor = vec4(mix(vec3(.13,.018,.022), vec3(.55,.14,.14), smoothstep(-.9, .5, vP.z)), 1.); ${END} }` })); cave.position.set(0, -.342, .240); cave.scale.set(.066, .054, .076); skull.add(cave);
const tongue = solidOf((x, y, z) => smax(ell(x, y, z, .040, .016, .062), -ell(x, y - .017, z, .006, .006, .06), .010), [-.06, -.04, -.08], [.06, .04, .08], .004, soft('#ec8086')); skull.add(tongue);
const fangs = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.ConeGeometry(.0055, .020, 12), soft('#fffaf0', { roughness: .3 })); m.position.set(s*.032, -.322, .318); m.rotation.x = Math.PI; skull.add(m); return m; });

/* ---- eyes: warm amber, with a big upright pupil ---- */
const eyeU = { ...shared, uLook: { value: new THREE.Vector2() }, uPupil: { value: .63 }, uShine: { value: new THREE.Vector2(-.22, .40) } }, eyeMat = new THREE.ShaderMaterial({ uniforms: eyeU,
  vertexShader: 'varying vec3 vP, vN, vV, vE; void main(){ vP = position; vec4 w = modelMatrix*vec4(position, 1.); vN = normalize(mat3(modelMatrix)*normal); vV = cameraPosition - w.xyz; vE = vV*mat3(modelMatrix); gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vP, vN, vV, vE; uniform vec2 uLook, uShine; uniform float uPupil;
    float h1(float n){ return fract(sin(n)*43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(h1(i), h1(i + 1.), f); }
    float spot(vec2 p, vec2 c, vec2 r){ return smoothstep(1.25, .75, length((p - c)/r)); }
    void main(){ vec3 P = normalize(vP), N = normalize(vN), E = normalize(vV); vec2 g = P.xy/.70;
      vec3 F = normalize(vec3(uLook, sqrt(max(.2, 1. - dot(uLook, uLook))))), X = normalize(cross(vec3(0., 1., 0.), F)), Y = cross(F, X), d = refract(-normalize(vE), P, .75); mat3 B = mat3(X, Y, F); vec3 Q = P*B, D = d*B; Q += D*max(0., Q.z - .69)/max(.35, -D.z); vec2 q = Q.xy/.72; float r = length(q), pr = length(q*vec2(1.26, 1.)), a = atan(q.y, q.x), fib = .55*n1(a*19. + 60. + n1(r*7.)*2.) + .45*n1(a*47. + 9.);
      vec3 iris = mix(vec3(.86,.43,.075), vec3(.47,.165,.022), smoothstep(.45, .95, r)); iris = mix(iris, vec3(.95,.62,.17), .65*smoothstep(uPupil + .26, uPupil, pr)); iris *= .72 + .55*fib; iris *= .66 + .75*smoothstep(.6, -.8, q.y + q.x*.25);
      vec3 c = mix(vec3(.006,.006,.008), iris, smoothstep(uPupil - .035, uPupil + .045, pr)); c = mix(c, vec3(.045,.020,.010), smoothstep(.86, 1.04, r)); c *= mix(.22, 1., smoothstep(1.02, .35, g.y));
      vec3 R = reflect(-E, N); float fr = .03 + .6*pow(1. - max(0., dot(N, E)), 4.); c += mix(vec3(.30,.22,.17), vec3(.72,.80,.88), smoothstep(-.3, .6, R.y))*fr*.45; c += vec3(.35,.42,.48)*.13*smoothstep(.62, .10, length((g - uShine)*vec2(.9, 1.)))*smoothstep(.95, .5, g.y);
      c = mix(c, vec3(1.), .96*spot(g, uShine, vec2(.150,.165))); c += vec3(.8,.82,.85)*.35*spot(g, vec2(.34,-.34), vec2(.10,.07));
      gl_FragColor = vec4(c, 1.); ${END} }` });
for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.SphereGeometry(FACE.r, 64, 48), eyeMat); g.position.set(s*FACE.ex, FACE.ey, FACE.ez); g.rotation.set(0, s*FACE.yaw, 0); skull.add(g); const back = new THREE.Mesh(new THREE.SphereGeometry(FACE.r*1.10, 32, 24), new THREE.MeshBasicMaterial({ color: '#170c08', side: THREE.BackSide })); g.add(back); }

/* ---- whiskers ---- */
const whiskers = [], hairline = (pts, r, material) => { const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, 24, r, 5), p = g.attributes.position, c = V(); for (let i = 0; i <= 24; i++) { curve.getPointAt(i/24, c); const k = 1 - .92*(i/24)**1.1; for (let j = 0; j <= 5; j++) { const q = i*6 + j; p.setXYZ(q, c.x + (p.getX(q) - c.x)*k, c.y + (p.getY(q) - c.y)*k, c.z + (p.getZ(q) - c.z)*k); } } return new THREE.Mesh(g, material); };
const whiskerMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .3, emissive: '#c8c0b6', emissiveIntensity: .5 });
for (const s of [-1, 1]) {
  const g = new THREE.Group(); g.position.set(s*.090, -.262, .325); skull.add(g); whiskers.push({ g, s });
  [[.020, .46, .09, .03], [.010, .54, .02, .0], [-.002, .56, -.07, .0], [-.013, .50, -.16, .02], [-.022, .40, -.22, .04], [.004, .38, -.02, .05], [-.010, .34, -.13, .06]].forEach(([y, l, d, f], i) => g.add(hairline([V(s*(i % 3)*.010, y, -.004*(i % 3)), V(s*l*.33, y + d*.35 + .030, .015 + f), V(s*l*.70, y + d*.8 + .020, -.01 + f), V(s*l, y + d*1.35 - .035, -.06 + f)], .00155, whiskerMat)));
  for (const [x, l, k] of [[.125, .20, .35], [.140, .17, .75], [.110, .15, .1]]) skull.add(hairline([V(s*(x + .03), .075, .235), V(s*(x + .03 + l*.25*k), .075 + l*.5, .29), V(s*(x + .03 + l*.75*k), .075 + l, .26)], .0011, whiskerMat));
}

/* ---- body: a grown cat, deep in the chest. It turns about its hips, and the spine bends when it sits ---- */
const HIP = V(0, .53, -.36), torso = new THREE.Group(), trunk = new THREE.Group(); rig.add(torso); torso.add(trunk); trunk.position.copy(HIP).negate();
const bodySDF = (x, y, z) => {
  const X = Math.abs(x); let d = ell(x, y - .580, z - .11, .195, .239, .215); d = smin(d, ell(x, y - .565, z + .13, .215, .215, .30), .10); d = smin(d, ell(x, y - .565, z + .37, .228, .228, .225), .10);
  d = smin(d, ell(X - .110, y - .555, z - .120, .099, .166, .119), .07); return smin(d, cap(x, y, z, 0, .66, .16, 0, .80, .29, .183, .157), .10) - .020*ss(.80, .66, y);
};
const trunkF = furry(trunk, { sdf: bodySDF, lo: [-.34, .25, -.71], hi: [.34, 1.02, .54], h: .0170 }, (p, n, o) => {
  const { x, y, z } = p, X = Math.abs(x), k = noise(x*7 + 3, y*7, z*7), k2 = noise(x*17, y*17 + 9, z*17), under = ss(.10, -.55, n.y), front = ss(.10, .26, z), bib = ss(.11, -.05, X - lerp(.07, .13, ss(.45, .75, y)) + (k - .5)*.12)*Math.max(front*ss(.92, .78, y), under), belly = under*ss(.20, .10, X + (k - .5)*.1);
  const pale = Math.max(bib*.70, belly*.7), st = wave(z*25 + Math.sin(y*9)*1.1 + (k - .5)*4, .42)*ss(-.35, .1, n.y)*(1 - pale)*(1 - front*.7), ruff = ss(.08, .24, z)*ss(.40, .56, y);
  o.col.copy(C.orange).lerp(C.light, clamp(.65*k + .4*(k2 - .3) + .3*under + .3*ruff)).lerp(C.stripe, clamp(st*.55 + ss(.07, .02, X)*ss(.3, .8, n.y)*.35)).lerp(C.cream, pale);
  o.comb.set(x*.9, -.55 - .4*under, -.85); if (front > 0) o.comb.lerp(V(x*1.3, -1, .10), front); flow(p, 6, 1.15, o.comb); o.len = lerp(lerp(.094, .068, under), .066, ss(.02, .20, z)*ss(.95, .45, n.y))*lerp(.78, 1.20, k2); o.len *= lerp(1, lerp(.55, 1, ss(.90, .78, y)), ss(.20, .30, z)); o.len *= lerp(1, .22, ss(.62, .72, y)*ss(.22, .34, z)*ss(.17, .11, X)*ss(.35, -.05, n.y)); if (o.len < .02) o.len = 0; o.skin = V2(o.col, .35); o.fall = .20;
}, { dense: 52000, lock: .062 }), bodyU = trunkF.u; bodyU.uSpine.value.set(.57, 0, 0, .30);

/* ---- legs: each hangs from its pivot; elbow and wrist, or knee, hock and toes, bend the skin ---- */
const FORE = { piv: [.122, .500, .165], sole: [-.500, .026], A: [-.200, 0], B: [-.392, 0], pw: 1, pz: .84 }, HIND = { piv: [.125, .515, -.355], sole: [-.515, .023], A: [-.141, .068], B: [-.298, -.054], T: [-.432, -.014], pw: 1.13, pz: 1 };
const pads = (x, y, z) => Math.min(ell(x, y - .007, z + .002, .033, .015, .027), ...[[-.043, .040], [-.0155, .060], [.0155, .060], [.043, .040]].map(([a, q]) => ell(x - a, y - .009, z - q + .004, .0128, .014, .0155)));
const padAt = (x, y, z, D) => pads(x/D.pw, (y - D.sole[0])/D.pw, (z - D.sole[1] + .004)/D.pw/D.pz)*D.pw*D.pz;
const paw = (x, y, z, D, d) => { const PW = D.pw; x /= PW; y = (y - D.sole[0])/PW; z = (z - D.sole[1] + .004)/PW/D.pz; d = smin(d/PW, ell(x, y - .040, z - .008, .066, .042, .072), .03); for (const [a, q] of [[-.043, .048], [-.015, .070], [.015, .070], [.043, .048]]) d = smin(d, ell(x - a, y - .034, z - q, .0235, .031, .030), .009); return smin(d, pads(x, y, z), .005)*PW; };
const foreSDF = (x, y, z) => paw(x, y, z, FORE, smin(cap(x, y, z, 0, .02, -.01, 0, -.20, 0, .104, .074), cap(x, y, z, 0, -.20, 0, 0, -.445, .010, .074, .060), .02));
const hindSDF = (x, y, z) => { let d = ell(x, y + .045, z - .014, .116, .176, .166); d = smin(d, cap(x, y, z, 0, -.130, .050, 0, -.290, -.052, .106, .067), .05); d = smin(d, cap(x, y, z, 0, -.290, -.052, 0, -.440, -.014, .062, .061), .02); return paw(x, y, z, HIND, d); };
/* small claws, one at the tip of every toe: they curve down out of the fur, and come out a little further when it scratches */
const clawG = (() => { const n = 9, m = 10, P = [], N = [], I = []; for (let i = 0; i <= n; i++) { const t = i/n, a = t*1.15, r = .0062*Math.pow(1 - t, .75), y = -.030*(1 - Math.cos(a)), z = .030*Math.sin(a); for (let k = 0; k < m; k++) { const q = k/m*Math.PI*2, c = Math.cos(q), s = Math.sin(q); P.push(c*r*.72, y + s*r*Math.cos(a), z + s*r*Math.sin(a)); N.push(c, s*Math.cos(a), s*Math.sin(a)); } } for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i*m + k, b = i*m + (k + 1) % m; I.push(a, b, a + m, b, b + m, a + m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; })(), clawM = soft('#b98672', { roughness: .32, clearcoat: .6, side: THREE.DoubleSide });
const TOES = [[-.043, .048], [-.015, .070], [.015, .070], [.043, .048]], clawAt = (D, [a, q]) => [a*1.04*D.pw, D.sole[0] + .034*D.pw, D.sole[1] - .004 + (q + .024)*D.pw*D.pz];
const clawsOf = D => { const g = new THREE.Group(); g.name = 'claws'; for (const T of TOES) { const m = new THREE.Mesh(clawG, clawM); m.position.set(...clawAt(D, T)); m.rotation.y = T[0]*4; m.scale.setScalar(D.pw*.78); g.add(m); } return g; };
const limbs = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([s, hind], i) => {
  const D = hind ? HIND : FORE, g = new THREE.Group(); g.rotation.order = 'YZX'; rig.add(g); const u = moves(); u.uJ1.value.set(D.A[0], D.A[1], 0, hind ? .115 : .085); u.uJ2.value.set(D.B[0], D.B[1], 0, hind ? .050 : .052); if (hind) u.uJ3.value.set(D.T[0], D.T[1], 0, .032);
  const f = furry(g, { sdf: hind ? hindSDF : foreSDF, lo: [-.15, -.55, -.20], hi: [.15, .18, .21], h: hind ? .0125 : .0092 }, (p, n, o) => {
    const { x, y, z } = p, k = noise(x*9 + i*3, y*9, z*9), k2 = noise(x*22, y*22 + i, z*22), low = D.sole[0], sock = ss(low + .13, low + .05, y + (k - .5)*.08)*.75, inner = ss(.2, .7, -n.x*s)*ss(.0, -.12, y)*.6; o.col.copy(C.orange).lerp(C.light, clamp(.65*k + .4*(k2 - .25))).lerp(C.stripe, wave((hind && y > -.14 ? Math.hypot(y - .10, z + .05)*36 : y*42) + (k - .5)*3)*.55*(1 - sock)).lerp(C.cream, Math.max(sock, inner));
    o.len = lerp(.044, .112, ss(-.36, .0, y))*lerp(.75, 1.25, k2); if (z < 0 && y > low + .10) o.len *= hind ? 1.25 : 1; if (!hind) { o.len *= .80; const top = ss(-.17, -.02, y); o.len *= lerp(1, .30, top); o.col.lerp(C.light, .5*top); } o.len = lerp(o.len, .027, ss(low + .10, low + .03, y)); o.comb.set(x*1.5, -1, hind ? -.35 : -.15); if (y < low + .055) o.comb.lerp(V(x*4, -.25, 1), ss(low + .055, low + .015, y)); flow(p, 9, .7*(1 - sock), o.comb); o.fall = .1; const pad = padAt(x, y, z, D); if (pad < .0030) { o.len = 0; o.bare = .6; o.col.copy(C.pink); } else { o.len *= ss(.002, .014, pad); o.skin = V2(o.col, .25); }
    if (z > D.sole[1] + .058 && y < low + .06 && Math.min(...[-.033, 0, .033].map(a => Math.abs(x - a))) < .0030) { o.col.lerp(C.stripe, .5); o.len *= .5; }
    { let m = 9; for (const T of TOES) { const c = clawAt(D, T); m = Math.min(m, Math.hypot(x - c[0], (y - c[1])*.8, (z - c[2] - .008)*.7)); } o.len *= lerp(.10, 1, ss(.009, .020, m)); }
  }, { dense: 50000, lock: .042, u });
  const toe = [D.A, D.B, ...(hind ? [D.T] : [])].reduceRight((c, [y, z]) => { const m = new THREE.Group(), n = new THREE.Group(); n.position.set(0, -y, -z); n.add(c); m.position.set(0, y, z); m.add(n); (c.userData.up ??= []).push(m); m.userData.up = c.userData.up; return m; }, clawsOf(D)); g.add(toe);
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), ang = (a, b) => Math.atan2(-(b[1] - a[1]), -(b[0] - a[0])), O = [0, 0];
  return { s, hind, g, up: toe.userData.up, claws: g.getObjectByName('claws').children, u: f.u, D, a: len(O, D.A), b: len(D.A, D.B), a0: ang(O, D.A), b0: ang(D.A, D.B), k: hind ? -1 : 1, at: V(), from: V(), swing: false, phase: [.25, .75, .0, .5][i], y: 0, tip: 0, set: false };
});

/* ---- tail: a long plume, made straight and laid along a curve that changes with what the cat does ---- */
const TL = .86, tail = furry(rig, { sdf: (x, y, z) => cap(x, y, z, 0, .02, 0, 0, TL - .03, 0, .043, .025), lo: [-.09, -.06, -.09], hi: [.09, TL + .04, .09], h: .0145 }, (p, n, o) => {
  const t = clamp(p.y/TL), k = noise(p.x*8, p.y*8, p.z*8), k2 = noise(p.x*20, p.y*20, p.z*20); o.comb.set(p.x*4, 1, p.z*4); flow(p, 9, .8, o.comb); o.col.copy(C.orange).lerp(C.light, .75*k).lerp(C.stripe, wave(t*34 + (k - .5)*2.5)*.60); o.len = lerp(.070, .092, ss(0, .35, t))*lerp(.75, 1.25, k2); o.fall = .05; o.w.z = 1; o.skin = V2(o.col, .35);
}, { dense: 44000 });
const TAILS = {
  stand: [[0, .60, -.54], [0, .62, -.71], [0, .74, -.83], [0, .91, -.87], [0, 1.07, -.82], [0, 1.19, -.71]], run: [[0, .60, -.54], [0, .64, -.71], [0, .665, -.88], [0, .70, -1.05], [0, .78, -1.20], [0, .90, -1.32]],
  low: [[0, .60, -.54], [0, .53, -.70], [0, .47, -.86], [0, .45, -1.03], [0, .48, -1.20], [0, .55, -1.35]], chase: [[0, .60, -.54], [-.05, .54, -.69], [-.15, .47, -.81], [-.30, .42, -.86], [-.45, .40, -.80], [-.57, .43, -.68]],
  sit: [[.02, .13, -.30], [.18, .075, -.36], [.34, .064, -.32], [.43, .060, -.18], [.46, .060, -.01], [.43, .060, .16]], lie: [[0, .20, -.56], [.10, .09, -.67], [.26, .064, -.70], [.40, .060, -.61], [.45, .060, -.45], [.43, .060, -.28]], nap: [[0, .19, -.55], [.13, .08, -.66], [.31, .064, -.66], [.47, .062, -.55], [.55, .062, -.39], [.55, .066, -.21]] };
const tailC = new THREE.CatmullRomCurve3(TAILS.sit.map(a => V(...a))), tT = V(), tN = V(), tA = V(), tP = TAILS.sit.map(() => V()), tD = [0, 1, 2, 3, 4].map(() => ({ d: V(), v: V(), on: false }));
/* the pose gives each piece of the tail a direction; the piece follows it on a soft spring, looser towards the tip, so turns and stops run down the tail. Its length never changes */
function layTail(w, move, root, h, dt) {
  const rest = Math.max(w.sit, w.lie), T = tP;
  T.forEach((p, i) => { const q = i/5, at = k => TAILS[k][i]; for (const [j, c] of ['x', 'y', 'z'].entries()) p[c] = lerp(lerp(lerp(lerp(lerp(at('stand')[j], at('run')[j], w.run), at('low')[j], w.low), at('chase')[j], w.chase), at('sit')[j], w.sit), at('lie')[j], w.lie); if (w.nap) for (const [j, c] of ['x', 'y', 'z'].entries()) p[c] = lerp(p[c], TAILS.nap[i][j], w.nap); const arc = Math.sin(Math.PI*w.sit)*(1 - w.lie); p.x += arc*.16*q; p.z -= arc*.20*q*(1 - q); move(p, q); });
  const ch = Math.cos(h), sh = Math.sin(h), n = Math.max(1, Math.ceil(dt*120)), e = dt/n; tailC.points[0].copy(T[0]).add(root);
  tD.forEach((S, i) => {
    tA.copy(T[i + 1]).sub(T[i]).normalize(); tT.set(ch*tA.x + sh*tA.z, tA.y, ch*tA.z - sh*tA.x); if (!S.on) { S.d.copy(tT); S.on = true; }
    let f = lerp(lerp(26, 12, i/4), 30, rest); f += 16*w.chase + 9*w.swing*(1 - rest)*(1 - w.chase); for (let q = 0; q < n; q++) { tN.copy(tT).sub(S.d).multiplyScalar(f*f*e).addScaledVector(S.v, -1.25*f*e); S.v.add(tN); S.d.addScaledVector(S.v, e); } S.d.normalize();
    tA.set(ch*S.d.x - sh*S.d.z, S.d.y, sh*S.d.x + ch*S.d.z); const p = tailC.points[i + 1].copy(tailC.points[i]).addScaledVector(tA, TL/5); p.y = Math.max(p.y, .056);
  });
  tN.set(1, 0, 0); for (let i = 0; i <= 15; i++) { tailC.getPoint(i/15, tA); tailC.getTangent(i/15, tT); tN.addScaledVector(tT, -tN.dot(tT)).normalize(); tail.u.uTp.value[i].copy(tA); tail.u.uTn.value[i].copy(tN); }
}

/* ---- floor: only the shadow it throws ---- */
const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, uToy: { value: Array.from({ length: 2 }, () => new THREE.Vector4(0, 0, 0, 0)) } }, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vW; uniform vec4 uOcc[12], uToy[2]; uniform vec3 uL; void main(){ float ao = 1., sh = 1.; for(int i=0;i<14;i++){ vec4 s = i < 12 ? uOcc[i] : uToy[i - 12]; if(s.w <= 0.) continue; vec3 v = s.xyz - vW; float d2 = dot(v, v), t = dot(v, uL), m = sqrt(max(d2 - t*t, 0.)); ao *= 1. - .75*min(1., pow(s.w*s.w/d2, 1.15)); sh *= 1. - .42*(1. - smoothstep(s.w*.25, s.w*1.75, m)); }
    gl_FragColor = vec4(.20,.13,.10, (1. - ao*sh)*.62); }` })); floor.rotation.x = -Math.PI/2; floor.position.y = .001; floor.renderOrder = 1; scene.add(floor);
scene.add(new THREE.HemisphereLight('#f4f9ff', '#d8b4a0', 1.9)); const sun = new THREE.DirectionalLight('#fff1de', 2.1); sun.position.copy(LIGHT).multiplyScalar(5); scene.add(sun);

/* --------------------------------------------------------------- animation */
const ease = (a, b, rate, dt) => a + (b - a)*(1 - Math.exp(-dt*rate)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), HOME = 0, NECK = V(0, .81, .29), WALK = .85, RUN = 2.35, soften = x => x*x*(3 - 2*x);
const act = { name: 'idle', t: 0, a: 0, stage: 0, u: 0 }, me = { x: 0, z: 0, h: HOME, v: 0, turn: 0, sit: 1, lie: 0, arm: 0, wave: 0, jaw: 0, tilt: 0, nod: 0, close: 0, happy: 0, smile: .3, blush: 0, drowsy: 0, ears: 0, whisk: 0, gait: 0, go: 0, soft: 0, run: 0, y: 0, vy: 0, low: 0, squash: 0, wig: 0, bow: 0, zoom: 1, bend: 0, chase: 0, swing: 0, wag: 0, fly: 0, fly0: 0, reach: 1, hit: 0, gv: 0, gw: 0, rear: 0, long: 0, proud: 0, tall: 0, nk: { x: 0, y: 0 }, dip: 0, curl: 0, hump: 0, hind: [0, 0], shake: 0, doze: 0, pull: 0, keep: 0, lap: 0, lick: 0, sweep: 0, fear: 0, paws: [0, 1].map(() => ({ w: 0, x: 0, y: 0, z: 0, t: 0 })), pawAt: [V(), V()] }, want = {};
const spring = (S, to, f, z, dt) => { const n = Math.max(1, Math.ceil(dt*120)), e = dt/n; for (let i = 0; i < n; i++) { S.v += ((to - S.x)*f*f - 2*z*f*S.v)*e; S.x += S.v*e; } return S.x; }, hiS = { lift: { x: 0, v: 0 }, up: { x: 0, v: 0 }, rock: { x: 0, v: 0 }, fz: { x: 0, v: 0 }, fx: { x: 0, v: 0 }, bz: { x: 0, v: 0 }, bx: { x: 0, v: 0 } };          // the hi: the arm does the work at its joints, the body only gives a touch, and the fur comes after
let now = 0, blink = 2.4, twitch = 3, flick = 1.5, puff = 0; const point = new THREE.Vector2(), look = new THREE.Vector2(), wp = V(), tq = V();
const down = () => act.name === 'lie', LIVELY = new Set(['meow', 'run', 'foot', 'ball', 'balloon']), hintP = document.getElementById('hint'), hint = t => { if (hintP.textContent !== t) hintP.textContent = t; }; let play;
function begin(name) {
  if (play.asleep()) { if (name === 'awake') play.rouse(); return; }        // asleep: the only thing to do is to wake it
  if (down() && name !== 'lie') return;                                     // lying down it can do nothing else: it has to get up first
  if (name === act.name && ['lie', 'awake', 'post', 'foot', 'ball', 'food', 'balloon'].includes(name)) name = 'idle'; play.leave(name); act.name = name; act.t = act.a = act.stage = act.u = act.b = 0; label();
}
function label() {
  const bed = play.asleep(), only = down() ? 'lie' : bed ? 'awake' : ''; act.shown = act.name + bed;
  for (const b of buttons) { const k = b.dataset.do; b.setAttribute('aria-pressed', String(k === act.name)); b.disabled = !!only && k !== only; if (k === 'lie') b.textContent = down() ? 'Get up' : 'Lay down'; if (k === 'awake') b.textContent = bed ? 'Wake up' : 'Awake'; }
}
/* one meow: opens quickly, closes slowly */
const call = (t, long) => { const u = t/long; return u <= 0 || u >= 1 ? 0 : ss(0, .26, u)*ss(1, .48, u); };
const face = (h, k = 5, top = 2.8) => { want.turn = clamp(wrap(h - me.h)*k, -top, top); };
const toward = (x, z, v, top = 3.4) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), e = wrap(Math.atan2(dx, dz) - me.h); want.turn = d > .04 ? clamp(e*5, -top, top) : 0; want.v = v*clamp(Math.cos(e)*1.5 - .35, .15, 1)*clamp(d*5, .25, 1); return d; };
/* home, facing you, and down on its haunches; true once it sits there */
function settle() {
  if (me.sit > .5 && Math.hypot(me.x, me.z) < .3) { want.sit = 1; return me.sit > .96 && me.lie < .04; } want.sit = 0;
  if (Math.hypot(me.x, me.z) > .13 && !act.stage) { toward(0, 0, WALK); return false; } act.stage = 1; face(HOME); if (Math.abs(wrap(HOME - me.h)) < .05) { want.turn = 0; want.sit = 1; } return false;
}
/* the way it runs when it is let loose, drawn once: a big lap, a dash across with a leap, a lap the other way round, twice round after its own tail, and straight home. The speed is worked out ahead for every bend, so it never brakes in a hurry or stalls */
const route = (pts, tail = () => 9e9) => {
  const n = 1100; let P = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(n).map(p => [p.x, p.z]);
  for (let q = 0; q < 4; q++) P = P.map((p, i) => { const w = Math.min(5, i, n - i); let x = 0, z = 0; for (let k = -w; k <= w; k++) { x += P[i + k][0]; z += P[i + k][1]; } return [x/(2*w + 1), z/(2*w + 1)]; });
  const s = [0], h = [0], v = []; for (let i = 1; i <= n; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = s[n], chase = tail(len);
  for (let i = 1; i <= n; i++) { const j = Math.min(i + 1, n), a = Math.atan2(P[j][0] - P[i - 1][0], P[j][1] - P[i - 1][1]); h.push(h[i - 1] + wrap(a - h[i - 1])); }
  for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 6), b = Math.min(n, i + 6), k = Math.abs(h[b] - h[a])/(s[b] - s[a]); v.push(Math.min(3.3, Math.sqrt(17/Math.max(k, .1)), s[i] > chase ? 1.65 : 9)); }
  v[0] = .5; v[n] = .30; for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1]**2 + 2*8*(s[i] - s[i - 1]))); for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1]**2 + 2*5*(s[i + 1] - s[i])));
  const near = (x, z, a, b) => { let m = 9, at = 0; for (let i = Math.round(a*n); i < b*n; i++) { const d = Math.hypot(P[i][0] - x, P[i][1] - z); if (d < m) { m = d; at = s[i]; } } return at; };
  return { len, chase, near, at: d => { let a = 0, b = n; while (b - a > 1) { const m = a + b >> 1; if (s[m] <= d) a = m; else b = m; } const f = clamp((d - s[a])/(s[b] - s[a] || 1)), L = (F) => lerp(F[a], F[b], f); return { x: lerp(P[a][0], P[b][0], f), z: lerp(P[a][1], P[b][1], f), h: L(h), v: L(v) }; } };
};
const ROUTE = (() => {
  const R = .31, cx = -.31, cz = -.50, pts = [[0, 0], [.01, .10], [.16, .26], [.52, .28], [.92, .06], [1.10, -.40], [.86, -.90], [.22, -1.12], [-.50, -1.06], [-1.02, -.74], [-1.06, -.22], [-.66, .08], [-.12, -.08], [.36, -.46], [.80, -.82], [1.16, -.66], [1.06, -.14], [.58, .16], [.02, .14], [-.52, -.02], [-1.00, -.34], [-1.02, -.86], [-.62, -1.04]];
  for (let a = -.36*Math.PI; a < 4*Math.PI - .05; a += Math.PI/8) pts.push([cx + R*Math.cos(a), cz + R*Math.sin(a)]); pts.push([0, -.48], [0, -.30], [0, -.14], [0, 0]);
  const W = route(pts, len => len - .52 - R*4.36*Math.PI); return { ...W, leaps: [W.near(-.02, -.14, .30, .55), W.near(.30, .16, .5, .75)] };
})();
function think(dt) {
  Object.assign(want, { v: 0, turn: 0, sit: 1, lie: 0, arm: 0, wave: 0, jaw: 0, tilt: calm ? 0 : .11*Math.sin(now*.31 + .5)**3, nod: 0, close: 0, happy: 0, smile: .3, blush: 0, drowsy: 0, gaze: 1, low: 0, wig: 0, bow: 0, zoom: 1, side: 0, bend: 0, chase: 0, at: null, long: 0, proud: 0, tall: 0, dip: 0, rear: 0, curl: 0, hump: 0, shake: 0, doze: 0, pull: 0, keep: 0, lap: 0, lick: 0, sweep: 0, fear: 0, tail: 0, eye: null, watch: null, share: 1, focus: null, neck: null }); want.hind = [0, 0]; want.paws = [null, null];
  if (act.name === 'idle') settle();
  else if (play.moves[act.name]) play.moves[act.name](dt);
  else if (act.name === 'lie') { if (me.lie > .02 || settle()) want.lie = 1; }
  else if (act.name === 'hi') {                                           // stays sitting: the paw goes up quickly and the smile, the blush, the eyes and the mouth grow along with it; a small wave; then all of it goes down together
    if (act.t === 0) { if (!settle()) return; act.t = Math.max(0, me.arm*.50 - .05); } act.t += dt; const t = act.t, up = (a, b, c, d) => ss(a, b, t)*ss(d, c, t), c = up(.08, .50, 1.35, 1.75);
    want.arm = Math.min(clamp((t + .05)/.50), clamp((2.10 - t)/.50)); want.wave = up(.30, .50, 1.50, 1.75); want.smile = lerp(.3, 1, up(-.15, .35, 1.65, 2.25)); want.blush = up(-.15, .40, 1.60, 2.30); want.happy = up(0, .28, 1.80, 2.10); want.close = up(.10, .46, 1.58, 1.92); want.jaw = .66*c; want.nod = -.06*c; want.tilt = 0; want.gaze = 0; if (t > 2.35) begin('idle');
  } else if (act.name === 'meow') {                                       // so happy it cannot sit still: hops on the spot, tears off, leaps, chases its tail, comes home, and tells you all about it with pink cheeks
    act.t += dt; act.u += dt; const u0 = act.u, go = k => { act.stage = k; act.u = 0; act.b = 0; }, hop = v => { if (me.y <= 0) me.vy = v; }; let c = 0;
    if (act.stage < 3) { const n = Math.floor(act.t/.80), u = act.t - n*.80; c = call(u - .04, [.62, .54, .68, .50][n % 4])*[1, .8, .95, .7][n % 4]; want.sit = 0; want.zoom = me.wide; want.smile = .8; }
    if (act.stage === 0) {                                                  // up, and two hops
      if (Math.hypot(me.x, me.z) > .30 && me.sit < .5) { toward(0, 0, RUN, 6); act.u = 0; } else { face(HOME, 9, 7);
        if (act.b < 2 && u0 > [.46, .88][act.b]) { hop([1.25, 1.45][act.b]); act.b++; } want.low = act.b < 2 && me.y <= 0 ? .35 : act.b === 2 && me.y <= 0 && u0 > 1.2 ? .55 : 0;
        if (u0 > 1.42 && me.y <= 0) { go(1); act.s = 0; act.o = [me.x, me.z, wrap(me.h)]; } } }
    else if (act.stage === 1) {                                             // the run, all in one go
      const o = act.o, p = ROUTE.at(act.s = Math.min(ROUTE.len, act.s + ROUTE.at(act.s).v*ss(-.12, .22, u0)*dt)), k = 1 - ss(0, 1.6, act.s), left = ROUTE.len - act.s; want.at = { x: p.x + o[0]*k, z: p.z + o[1]*k, h: p.h + o[2]*k, v: p.v }; want.gaze = left < .5 ? 1 : 0;
      if (act.b < 2 && act.s > ROUTE.leaps[act.b]) { hop([2.0, 1.65][act.b]); act.b++; }
      if (act.s > ROUTE.chase - .25 && left > .62) { want.chase = 1; want.bend = -.78; want.side = -(.52 + .14*Math.sin(u0*11)); want.nod += .34 + .10*Math.sin(u0*11 + 1); }
      if (left < .01) go(2); }
    else if (act.stage === 2) { face(HOME, 9, 7); if (act.b < 1 && u0 > .10) { hop(1.15); act.b = 1; } if (u0 > .30 && me.y <= 0) go(3); }          // one last hop
    else {                                                                  // sits down with pink cheeks and has the last word
      face(HOME, 6); want.sit = 1; c = call(u0 - .70, .85) + call(u0 - 1.75, 1.05)*.9; want.smile = 1; want.blush = u0 < 3.1 ? 1 : 0; want.happy = u0 > .55 && u0 < 2.95 ? 1 : 0; want.close = want.happy; if (u0 > 3.5) begin('idle'); }
    want.jaw = .72*c; want.nod += -.16*c;
  }
}
/* two bones to a point: the angles of the upper and the lower one, seen from the side */
const R2 = (y, z, a) => [Math.cos(a)*y - Math.sin(a)*z, Math.sin(a)*y + Math.cos(a)*z];
function plant(L, P, x, y, z, foot, toes, free, yaw, high = 0, open = 0) {                         // P: where the leg hangs; x y z: where the sole is; free: 0 on the floor .. 1 the given angles
  const D = L.D; let [oy, oz] = L.hind ? R2(D.T[0] - D.sole[0], D.T[1] - D.sole[1], toes) : R2(D.B[0] - D.sole[0], D.B[1] - D.sole[1], toes); if (L.hind) { const q = R2(D.B[0] - D.T[0], D.B[1] - D.T[1], foot); oy += q[0]; oz += q[1]; }
  const wx = x - P.x, wz = z - P.z, cy = Math.cos(yaw), sy = Math.sin(yaw), dy = Math.min(-.03 + high*.8, y + oy - P.y), dx = wx*cy - wz*sy, down = lerp(Math.hypot(dy, dx), -dy, high), full = L.a + L.b, near = full - lerp(.034, .008, open), give = lerp(.033, .007, open), dz1 = wx*sy + wz*cy + oz, dz = L.hind || me.bow < .01 ? dz1 : lerp(dz1, Math.min(dz1, Math.sqrt(Math.max(near*near - down*down, 0))), ss(.01, .25, me.bow)), d0 = Math.max(Math.hypot(down, dz), Math.abs(L.a - L.b) + .03), d = d0 < near ? d0 : near + give*(1 - Math.exp((near - d0)/give)), m = Math.atan2(-dz, down), A = Math.acos(clamp((L.a*L.a + d*d - L.b*L.b)/(2*L.a*d), -1, 1)), B = Math.acos(clamp((L.b*L.b + d*d - L.a*L.a)/(2*L.b*d), -1, 1));
  let r = m + L.k*A - L.a0, j = m - L.k*B - L.b0 - r, w = (L.hind ? foot : toes) - r - j, q = L.hind ? toes - foot : 0, rz = clamp(Math.atan2(dx, Math.max(-dy, .20)), -.6, .6); if (free) { const e = free.e, k = free.k; r = lerp(r, e[0], k); j = lerp(j, e[1], k); w = lerp(w, e[2], free.kw); rz = lerp(rz, e[3], k); }
  L.along = clamp(m - L.k*B + .90, -2, .9); L.g.position.copy(P); L.g.rotation.set(r, yaw, rz); L.u.uJ1.value.z = j; L.u.uJ2.value.z = w; if (L.hind) L.u.uJ3.value.z = q; const U = L.up, n = U.length; U[n - 1].rotation.x = j; U[n - 2].rotation.x = w; if (L.hind) U[0].rotation.x = q; const o = 1.02 + .12*(act.name === 'post' && !L.hind ? me.rear : 0); for (const c of L.claws) c.scale.setScalar(D.pw*o);
}
const hq = new THREE.Quaternion(), SH = V(0, .06, 4.3).normalize().add(LIGHT).normalize(), CURL = 1.62, CC = { x: 0, z: 0, ry: 1.30, rx: .10, rz: .26 }, SP = bodyU.uSpine.value, NK = bodyU.uNeck.value, LG = bodyU.uLong.value, hang = (x, y, z, v, neck = 0) => { x *= 1 - LG.y; const Y = .56 + (y + NK.x*neck - .56)*(1 - LG.y), Z = HIP.z + (z + NK.y*neck - HIP.z)*(1 + LG.x), [a, b] = R2(Y - SP.x, Z - SP.y, SP.z*ss(SP.y - SP.w, SP.y + SP.w, z)), w = bodyU.uSide.value*ss(SP.y - .30, SP.y + .30, z), c = Math.cos(w), k = Math.sin(w); return v.set(x*c + b*k - HIP.x, a + SP.x - HIP.y, SP.y + b*c - x*k - HIP.z).applyMatrix4(torso.matrix); };          // a point of the trunk, spine and all
function tick(dt) {
  now += dt; shared.uTime.value = calm ? 0 : now; think(dt); if (act.name + play.asleep() !== act.shown) label();
  const active = LIVELY.has(act.name) ? 1 : 0;
  me.sit = clamp(me.sit + (want.sit ? 1 : -1)*dt/(active && !want.sit ? .42 : .70)); me.lie = clamp(me.lie + (want.lie ? 1 : -1)*dt/(want.lie ? 1.2 : act.name === 'awake' ? 1.1 : .9)); const lie = soften(me.lie), sit = soften(me.sit)*(1 - lie), still0 = Math.max(me.sit, me.lie);
  if (want.at) { const A = want.at, w = clamp(wrap(A.h - me.h)/dt, -14, 14); me.x = A.x; me.z = A.z; me.h = wrap(A.h); me.v = A.v; me.turn = ease(me.turn, w, 22, dt); } else { me.v = me.y > 0 ? me.v : ease(me.v, want.v*(1 - ss(0, .4, still0)), active ? 4.5 : 5, dt); me.turn = me.y > 0 ? me.turn*Math.exp(-dt*6) : ease(me.turn, want.turn*(1 - ss(.1, .5, still0)), active ? 11 : 9, dt); me.h = wrap(me.h + me.turn*dt); me.x += Math.sin(me.h)*me.v*dt; me.z += Math.cos(me.h)*me.v*dt; }
  if (me.vy || me.y > 0) { me.y += me.vy*dt; me.vy -= 7.2*dt; if (me.y <= 0) { me.y = me.vy = 0; me.hit = 1.5; } } me.hit = ease(me.hit, 0, 9, dt); me.squash = ease(me.squash, me.hit, 15, dt); me.fly0 = ease(me.fly0, me.y > 0 ? 1 : 0, 24, dt); me.fly = ease(me.fly, me.fly0, 24, dt); if (me.y > 0) me.reach = ease(me.reach, clamp(me.vy/5.1 + .5), 14, dt); else if (me.fly < .02) me.reach = 1; for (const [k, r] of [['low', me.y > 0 ? 14 : 8], ['bow', act.name === 'awake' || act.name === 'foot' || act.name === 'food' ? 9 : 5], ['chase', 7], ['zoom', 2.2], ['rear', act.name === 'post' ? want.rear ? 8 : 3.4 : 6.5], ['long', 9], ['proud', 7], ['tall', 2.6], ['curl', 3.2], ['dip', 9], ['hump', 10], ['shake', 14], ['doze', 1.6], ['pull', 14], ['keep', 9], ['lap', 40], ['lick', 16], ['sweep', 14], ['fear', want.fear > me.fear ? 70 : 4]]) me[k] = ease(me[k], want[k], r, dt); me.wig = Math.sin(now*21)*want.wig; me.hind = me.hind.map((v, i) => ease(v, want.hind[i], 11, dt)); if (me.rear < .002 && !want.rear) me.rear = 0; me.run = ease(me.run, ss(.95, 1.9, me.v)*(1 - .85*want.chase), 7, dt); me.bend = ease(me.bend, (want.bend || clamp(me.turn*.080, -.42, .42))*(1 - still0), 6.5, dt);
  me.arm = ease(me.arm, want.arm, act.name === 'hi' ? 20 : 6, dt); me.wave = ease(me.wave, want.wave, 9, dt); me.wt = me.wave < .02 ? 0 : me.wt + dt*9; const sway = Math.sin(me.wt)*me.wave, arm = ss(0, .97, me.arm), arm0 = me.arm0 ?? 0, sway0 = me.sway0 ?? 0; me.arm0 = arm; me.sway0 = sway; me.wrist = ease(me.wrist ?? 0, arm, 13, dt); if (me.wrist < 5e-4) me.wrist = 0;
  const st = .16*spring(hiS.up, ss(0, .85, me.arm), 13, .85, dt), rock = .15*spring(hiS.rock, sway, 14, .8, dt), dts = Math.max(dt, 1e-3), fl = calm ? 0 : 1; spring(hiS.fz, clamp(-(arm - arm0)/dts*.022, -.07, .07), 12, 1, dt); spring(hiS.fx, clamp(-(sway - sway0)/dts*.003, -.02, .02), 12, 1, dt); spring(hiS.bz, clamp(-hiS.up.v*.035, -.2, .2), 12, 1, dt); spring(hiS.bx, clamp(-hiS.rock.v*.006 - hiS.up.v*.012, -.1, .1), 12, 1, dt);
  { const A = limbs[0].u; A.uFling.value.set(hiS.fx.x*fl, 0, hiS.fz.x*fl); bodyU.uFling.value.set(hiS.bx.x*fl, 0, hiS.bz.x*fl); headU.uFling.value.set(0, hiS.bz.x*.35*fl, 0); bodyU.uLift.value = .62*spring(hiS.lift, arm, 16, .9, dt); if (Math.abs(bodyU.uLift.value) < 1e-4) bodyU.uLift.value = 0; }
  for (const [k, r] of [['jaw', 26], ['tilt', 7], ['nod', 14], ['close', 18], ['happy', 20], ['smile', 8], ['blush', 4], ['drowsy', 6]]) me[k] = ease(me[k], want[k], r, dt); me.ears = ease(me.ears, .16*me.jaw + .06*me.happy, 14, dt); me.whisk = ease(me.whisk, me.jaw + .25*me.smile, 12, dt);
  if (me.y <= 0) play.solid(dt);
  // the view goes along with it, half the way
  wp.set(me.x - Math.sin(me.h)*.25, .5, me.z - Math.cos(me.h)*.25).applyMatrix4(camera.matrixWorldInverse); const side0 = want.focus ? want.focus[0]*me.zoom/(Math.tan(camera.fov*Math.PI/360)*camera.position.distanceTo(controls.target)*camera.aspect) : active ? clamp(wp.x/Math.max(1, -wp.z)/(Math.tan(camera.fov*Math.PI/360)*camera.aspect)*me.zoom, -1.2, 1.2)*.72 : 0; me.pan = ease(me.pan ?? 0, side0, active && !want.focus ? 5 : 2.4, dt); if (Math.abs(me.pan) < 5e-4 && !side0) me.pan = 0;
  if (Math.abs(camera.zoom - me.zoom) > 1e-4 || me.pan !== me.pan0 || me.rise - me.tall !== me.rise0) { camera.zoom = me.zoom; me.pan0 = me.pan; me.rise0 = me.rise - me.tall; if (me.pan || me.rise0) { const A = innerWidth/innerHeight; camera.setViewOffset(A, 1, me.pan*A*.5, me.rise0, A, 1); } else camera.clearViewOffset(); camera.updateProjectionMatrix(); shared.uPx.value = me.px/me.zoom; }
  me.base = limbs[0].set0 ? limbs.reduce((a, L) => a + toys.bed(L.at.x, L.at.z), 0)/4 : 0; limbs[0].set0 = true; rig.position.set(me.x, me.y + me.base, me.z); rig.rotation.y = me.h;
  // the feet: one unbroken round for each. On the floor it goes back exactly as fast as the body goes forward, then it swings to the front in a curve that starts and ends at that same speed. Nothing is switched on or off, so nothing can jerk
  const ch = Math.cos(me.h), sh = Math.sin(me.h), run = me.run, air = me.fly; me.gv = ease(me.gv, me.v, 14, dt); me.gw = ease(me.gw, me.turn, 14, dt);
  const sp = Math.hypot(me.gv, me.gw*.30), duty = lerp(lerp(.62, .52, ss(.7, 1.5, sp)), .38, run), rate = lerp(lerp(1.25, 1.95, ss(0, .85, sp)) + .55*ss(.9, 1.7, sp)*(1 - run), lerp(2.05, 3.0, ss(1.9, 3.1, sp)), run), going = ss(.02, .30, sp); me.gait = (me.gait + rate*going*(1 - air)*dt) % 1; me.soft = going;
  const walk = clamp(sp/WALK), g2 = me.gait*Math.PI*2, turnBy = (x, z, a) => [x*Math.cos(a) + (z - SP.y)*Math.sin(a), SP.y - x*Math.sin(a) + (z - SP.y)*Math.cos(a)];
  for (const [i, L] of limbs.entries()) {
    const f = (me.gait + lerp([.25, .75, .0, .5][i], [.55, .67, .05, .16][i], run)) % 1, u = clamp((f - duty)/(1 - duty)), m = -Math.min(1, (1 - duty)/duty), u2 = u*u, u3 = u2*u, along = f < duty ? .5 - f/duty : -.5*(2*u3 - 3*u2 + 1) + m*(u3 - 2*u2 + u) + .5*(3*u2 - 2*u3) + m*(u3 - u2);
    L.yaw = L.hind ? 0 : me.bend; const [rx, rz] = turnBy(L.s*(L.hind ? .130 : .120), L.D.piv[2] + L.D.sole[1] + .03*run, L.yaw), T = duty/rate; let lx = me.gw*rz*T, lz = (me.gv - me.gw*rx)*T; const l = Math.hypot(lx, lz), k = l > 1e-5 ? .44*Math.tanh(l/.44)/l : 0; lx *= k*along*(1 - air); lz *= k*along*(1 - air);
    const q = me.reach, arcs = Math.sin(Math.PI*u)**2, tip = ss(duty*.70, duty + .28*(1 - duty), f)*ss(duty + .92*(1 - duty), duty + .34*(1 - duty), f)*walk;
    const trail = L.hind ? me.hind[L.s < 0 ? 0 : 1] : 0; L.x = rx + lx; L.z = rz + lz + (L.hind ? .09*me.hump - .36*trail + .06*me.rear : .21*me.bow*(1 - me.keep) + .10*Math.max(...me.hind) - .09*me.hump + .34*me.long*(1 - me.rear)) + air*(L.hind ? lerp(.14, -.26, q) : lerp(.12, .22, q)); L.back = -lz - air*(L.hind ? lerp(.14, -.26, q) : lerp(.12, .22, q)); L.y = arcs*lerp(.028 + .042*walk, L.hind ? .105 : .125, run)*going*(1 - air) + air*(L.hind ? lerp(.10, 0, q) : lerp(0, .15, q)) - me.y*(1 - air);
    L.tip = lerp(tip*(L.hind ? lerp(.42, .70, run) : lerp(.70, 1.05, run)), L.hind ? lerp(0, .5, q) : lerp(0, .45, q), air); L.tip = Math.max(L.tip, 1.15*trail); L.y += .040*trail; L.yaw += clamp(me.gw*T*along*.55, -.35, .35)*(1 - air); L.at.set(me.x + ch*L.x + sh*L.z, 0, me.z - sh*L.x + ch*L.z); L.y += (toys.ground(L.at.x, L.at.z) + toys.bed(L.at.x, L.at.z) - me.base)*(1 - air)*(1 - Math.max(me.sit, me.lie));
  }
  // trunk: level on four legs, upright with a curved back when it sits
  const beat = me.gait*Math.PI*4, breathe = lerp(Math.sin(now*(active ? 5 : 2.1)), 2.1*Math.sin(now*1.7), soften(me.curl)), mv = me.soft*walk*(1 - run), gal = me.soft*run*(1 - air), arch = gal*Math.cos(g2 - .80*2*Math.PI), bob = mv*Math.sin(beat)*.009 + gal*(.020*Math.cos(2*g2 - .60*2*Math.PI) + .022*Math.cos(g2 - .30*2*Math.PI)), shift = mv*Math.sin(g2)*.013, lean = -clamp(me.turn*me.v*.024, -.26, .26)*(1 - sit), crouch = me.low + me.squash*.8*(1 - me.low), jump = air*lerp(-.28, .34, me.reach);
  const sideHi = (.150*st - .040*rock)*sit;
  torso.position.set(shift + me.wig*.022, HIP.y - .020 - .018*walk*me.soft - .030*run - crouch*.150 - lie*.285 - sit*.290 + bob, HIP.z + sit*.260 - me.bow*.13 - me.low*.05); torso.rotation.set(-1.12*sit + .02*lie + crouch*.10 + me.bow*.40 - jump - gal*.085*Math.cos(g2 - .20*2*Math.PI), shift*1.5 + me.wig*.07, shift*2.5 + lean); SP.z = .55*sit - .26*(1 - sit)*(1 - lie)*(1 - .75*run)*(1 - me.low*.6) - .10*lie + .26*arch - me.bow*.22 - .10*air; bodyU.uSide.value = me.bend + sideHi; bodyU.uBreath.value = breathe*.006 + .006*st; torso.rotation.x -= .110*st*sit; torso.position.y += .024*st*sit; SP.z -= .10*st*sit; torso.updateMatrix();          // in the hi the back straightens, the chest fills and the weight goes over to the other side
  LG.set(me.long, me.long*(me.long > 0 ? .62 : .5)); const rear = soften(clamp(me.rear)), curl = soften(clamp(me.curl)), hump = me.hump, fwd = Math.max(...me.hind), shiver = me.shake*Math.sin(now*34);
  if (rear || curl || hump > .001 || fwd > .001 || me.shake > .001) {      // up at the post, curled up asleep, the round back, the long stretch forward, the shake
    torso.position.y += (.050 - .03*me.pull)*rear - .055*hump - .165*fwd ; torso.position.z += .02*rear + .17*fwd - .02*rear*me.pull; torso.rotation.x += -(1.02 + .22*me.proud)*rear - .34*hump + .05*fwd; torso.rotation.z += .16*shiver + .10*curl; torso.rotation.y += .05*shiver - .45*curl;
    torso.rotation.x -= .16*me.proud*sit; SP.z += (.12 + .10*me.pull)*rear + .92*hump - .10*fwd + .95*curl; bodyU.uSide.value += CURL*curl; torso.updateMatrix(); }
  // legs
  for (const L of limbs) {
    const P = hang(L.s*L.D.piv[0], L.D.piv[1], L.D.piv[2], V()), up4 = (1 - sit)*(1 - lie); let x = L.x, z = L.z, y = L.y, free = null; const back = L.back*up4; let foot = L.tip + back*(L.hind ? 1.25 : 0), toes = L.tip + Math.max(0, back - .06)*.8*(1 - air); const lift = Math.sin(Math.PI*sit)*(1 - lie); if (!L.hind) toes += clamp(L.along ?? 0, -.55, 0)*.95*ss(.15, .9, me.bow);          // reaching out along the floor the paw stays in line with the arm
    if (L.hind) { P.x += L.s*(.050*lie + .058*sit); x = lerp(lerp(x, L.s*.270, sit), L.s*.215, lie); z = lerp(lerp(z, .035, sit), -.205, lie); foot = lerp(lerp(foot, -1.36, sit), -1.22, lie); x += (L.s < 0 ? .03 : .02)*curl; z += .02*curl; toes *= (1 - lie)*(1 - sit); y += lift*.03; P.z -= back*.12; }
    else {
      P.z -= back*.26; y += Math.sin(Math.PI*clamp(me.bow))*.03; P.y -= .100*sit*(1 - arm*.75*(L.s < 0 ? 1 : 0)); P.x -= L.s*.022*sit; x = lerp(lerp(x, L.s*.110, sit), L.s*.085, lie); z = lerp(lerp(z, .262, sit), .560, lie); y += Math.sin(Math.PI*me.lie)*.03;
      if (L.s > 0) { P.y -= .055*st*sit; P.x -= .045*st*sit; }          // the other paw stays on the floor
      if (L.s < 0 && Math.max(arm, me.wrist) > .001) { const mid = Math.sin(Math.PI*arm); free = { k: arm, kw: me.wrist, e: [-2.66, -.14 - .12*mid, 1.20, .62 + sway*.028] }; P.x -= .070*arm; P.y += .060*arm; P.z -= .030*arm; }          // it turns in the shoulder, and up there it only goes a very little left and right
    }
    let yaw = L.yaw*up4 + (L.hind ? L.s*.24*sit : 0), high = 0;
    if (!L.hind) {
      if (curl) { P.y += Math.max(0, .185 - P.y)*curl; const fx = lerp(x, P.x + .26, curl), fz = lerp(z, P.z + .10 + L.s*.03, curl); x = fx; z = fz; yaw = lerp(yaw, Math.atan2(x - P.x, Math.max(z - P.z, .08)), curl); y += .03*curl; high = curl; }          // the paws tucked in under the chin
      const i = L.s < 0 ? 0 : 1, A = me.paws[i], W = want.paws[i]; A.w = clamp(A.w + (W ? dt/.16 : -dt/(me.fear > .3 ? .09 : .20))); if (W) { const X = W.x - me.x, Z = W.z - me.z, k = A.w < .02 ? 1 : 1 - Math.exp(-dt*26), c = Math.cos(me.h), h = Math.sin(me.h); A.x += (X*c - Z*h - A.x)*k; A.z += (X*h + Z*c - A.z)*k; A.y += (W.y - me.y - A.y)*k; A.t += ((W.t ?? L.along ?? 0) - A.t)*k; }
      if (A.w > 0) { const k = soften(A.w); x = lerp(x, A.x, k); y = lerp(y, A.y, k); z = lerp(z, A.z, k); toes = lerp(toes, A.t, k); yaw = lerp(yaw, Math.atan2(x - P.x, Math.max(z - P.z, .14)), k); high = Math.max(high, k); } me.pawAt[i].set(x, y, z); rig.localToWorld(me.pawAt[i]); }
    plant(L, P, x, y, z, foot, toes, free, yaw, high, L.hind ? 0 : Math.max(high*(1 - curl), ss(0, .6, me.bow), air*.7));
  }
  // head: level whatever the body does, looking at you or at the pointer
  const you = Math.atan2(camera.position.x - me.x, camera.position.z - me.z), gx = calm ? 0 : Math.sin(now*.37)*.06 + Math.sin(now*.83 + 2)*.03, gy = calm ? 0 : Math.sin(now*.51 + 1)*.035, still = me.v < .1 && act.name === 'idle' || act.name === 'lie' ? 1 : 0;
  const EY = want.eye, WA = want.watch ?? EY, eyeR = EY ? Math.hypot(EY.x - me.x - Math.sin(me.h)*.3, EY.z - me.z - Math.cos(me.h)*.3) : 1, up = EY ? clamp(Math.atan2(EY.y - headG.position.y - .08, Math.max(eyeR, .22)), -1.1, .80)*want.share : 0, dn = Math.max(0, -up), reach = Math.min(1, dn*1.25); const side = EY ? wrap(Math.atan2(EY.x - me.x, EY.z - me.z) - me.h) : wrap(you - me.h), far = ss(2.6, 1.7, Math.abs(side)); look.x = ease(look.x, clamp(side, -.95, .95)*far*want.gaze + (point.x*.28 + gx)*still + (act.name === 'hi' ? clamp(-wrap(me.h), -.95, .95) : want.gaze ? 0 : clamp(me.turn*.11, -.45, .45)) + want.side, act.name === 'hi' || EY ? 9 : 6, dt); look.y = ease(look.y, EY ? (dn ? -dn*.36 : up)/.55 : (point.y*.15 + gy)*still, EY ? 11 : 4, dt);
  { const a = -(torso.rotation.x + SP.z), k = want.neck, ty = k ? k[0] : -.085*reach - .13*me.dip, tz = k ? k[1] : .105*reach + .10*me.dip; me.nk.y = ease(me.nk.y, ty, 9, dt); me.nk.x = ease(me.nk.x, tz, 9, dt); if (Math.abs(me.nk.x) + Math.abs(me.nk.y) < 1e-3 && !ty && !tz) me.nk.x = me.nk.y = 0; const [y, z] = R2(me.nk.y, me.nk.x, a); NK.set(y, z); }
  hang(NECK.x, NECK.y, NECK.z, headG.position, 1); headG.position.x -= .27*sideHi; headG.position.z += .045*st*sit; headG.position.y += .016*st*sit; headG.position.y += -.070*lie + .012*me.arm - .035*run - me.bow*.02 - .055*me.chase + bob*lerp(.3, -.45, run); headG.position.z += .035*lie + .055*sit + .045*run + .03*me.low; headG.position.y += -.05*hump - .015*fwd + (.070 + .015*me.proud)*rear - .05*me.dip; headG.position.z += (.095 - .030*me.proud)*rear; if (curl) { headG.position.y = lerp(headG.position.y, .156, curl); headG.position.x += CC.x*curl; headG.position.z += CC.z*curl; }
  { const t = act.name === 'foot' ? ss(.12, .62, -me.nod)*sit : 0; me.sunk = ease(me.sunk ?? 0, t, 16, dt); headG.position.y -= .085*me.sunk; headG.position.z -= .070*me.sunk; }          // head thrown back: it settles into the ruff, so the neck stays one piece
  headG.rotation.order = 'YXZ'; headG.rotation.set(-look.y*.55 + me.nod + .03*mv*Math.sin(beat + .8) + .05*run - .10*me.bow - jump*.3, look.x + me.bend*(act.name === 'hi' ? 0 : .8), me.tilt + shift*1.2 + .20*me.shake*Math.sin(now*34 + .9)); if (curl) { headG.rotation.y += CC.ry*curl; headG.rotation.x += CC.rx*curl; headG.rotation.z += CC.rz*curl; } 
  {                                                                      // the eyes finish what the head begins: they turn the rest of the way to what they watch
    let ex = clamp(side - look.x, -.7, .7)*.25*far*(Math.abs(side - look.x) < .3 ? 1 : .43), ey = clamp(look.y*.22, -.24, .24);
    if (WA) { const hx = WA.x - me.x - Math.sin(me.h)*(headG.position.z + .1), hz = WA.z - me.z - Math.cos(me.h)*(headG.position.z + .1), hd = Math.hypot(hx, hz), k = ss(.08, .30, hd); ex = clamp(wrap(Math.atan2(hx, hz) - me.h - headG.rotation.y)*.8, -.24, .24)*k; ey = clamp((Math.atan2(WA.y - rig.position.y - headG.position.y - .076, Math.max(hd, .12)) + headG.rotation.x), -.20, .27); }
    const er = act.name === 'post' ? 6 : 12; if (act.name === 'post') ex *= .65; me.ex = ease(me.ex ?? 0, ex, er, dt); me.ey = ease(me.ey ?? 0, ey, er, dt); eyeU.uLook.value.set(me.ex, me.ey);
    headG.getWorldQuaternion(hq).invert(); headG.getWorldPosition(wp); tq.copy(camera.position).sub(wp).normalize().add(LIGHT).normalize().applyQuaternion(hq); const S = eyeU.uShine.value.set(-.22 + clamp(tq.x - SH.x, -.6, .6)*.75, .40 + clamp(tq.y - SH.y, -.7, .7)*.75), l = S.length(); if (l > .50) S.multiplyScalar(.50/l); }
  headU.uMouth.value.set(me.jaw, me.smile); headU.uBlush.value = me.blush; cave.visible = tongue.visible = me.jaw > .01; for (const f of fangs) f.visible = me.jaw > .2; tongue.position.set(0, -.330 - me.jaw*.062, .226); tongue.rotation.set(.12 + me.jaw*.22, 0, 0); if (me.lap + me.lick > .01) { const a = me.lap, b = me.lick; tongue.position.z += .075*a + .112*b; tongue.position.y += -.020*a + .040*b; tongue.rotation.x += .75*a - 1.15*b; tongue.position.x = .026*me.sweep*b; tongue.rotation.y = .45*me.sweep*b; }
  if ((twitch -= dt) < 0) { twitch = 2.5 + Math.random()*4; me.tw = Math.random() < .5 ? 0 : 1; me.tt = 0; } me.tt = (me.tt ?? 9) + dt; const tw = calm ? 0 : Math.sin(me.tt*26)*Math.exp(-me.tt*7)*.18; me.ears += .10*Math.abs(shiver); const fe = .62*me.fear; headU.uEar.value.set(fe + me.ears + (me.tw ? tw : 0) + .02*Math.sin(now*.9), fe + me.ears + (me.tw ? 0 : tw) + .02*Math.sin(now*.8 + 1));
  if (me.fear > .3 || act.stage === 'paw' && act.u > .1) blink = Math.max(blink, .5); if ((blink -= dt) < -.22) blink = 2.4 + Math.random()*3.4; const shut = blink < 0 && me.close < .1 ? Math.sin(clamp(-blink/.22)*Math.PI) : 0; headU.uLids.value.set(Math.max(shut, me.close, (.10 + .10*lie)*(1 - me.fear)), lerp(-.45, .95, Math.max(me.happy, me.drowsy*.42)), .46*me.drowsy); eyeU.uPupil.value = .74 + .10*me.fear + .02*Math.sin(now*.7);
  for (const w of whiskers) w.g.rotation.set(0, -w.s*me.whisk*.18, w.s*(me.whisk*.10 + Math.sin(now*1.3 + w.s)*.010));
  // tail: up when it stands, round its paws when it sits; only the tip moves then. While it meows or says hi the whole tail swings left and right, the tip trailing behind, and sweeps the floor when it sits
  { const on = act.name === 'meow' || act.name === 'hi' && act.t > 0 && act.t < 1.9 ? 1 : want.tail; me.swing += (on - me.swing)*(1 - Math.exp(-dt*(active ? 7 : on ? 5 : 2.5))); me.wag = me.swing < .02 ? -1.4 : me.wag + dt*6; } const swing = me.swing*(calm ? 0 : 1);
  if ((flick -= dt) < 0) { flick = 2 + Math.random()*3; puff = 0; } puff += dt; { const free = (1 - sit)*(1 - lie), a = TAILS.stand[0], root = hang(0, a[1], a[2], tq); root.set(root.x*free, (root.y - a[1])*free, (root.z - a[2])*free); const tipUp = .05*Math.max(0, Math.sin(puff*5))*Math.exp(-puff*1.4), idle = calm ? 0 : 1, ch5 = me.chase;
    layTail({ sit, lie, nap: curl, run: Math.max(run, air*.8)*(1 - ch5), low: me.low, chase: ch5, swing }, (p, q) => {
      p.x += free*q*q*idle*((1 - ch5)*((1 - run)*.15*Math.sin(now*1.7 - q*1.8) + mv*.13*Math.sin(g2 - q*2) + me.low*.15*Math.sin(now*9 - q*2.4)) + ch5*.05*Math.sin(now*7 - q*2));
      p.y += free*q*idle*((1 - run)*(1 - me.low)*.025*Math.sin(now*2.3 - q*2.2) + gal*.075*Math.sin(g2 - q*2.4) + ch5*.05*Math.sin(now*5.5 - q*2)) + tipUp*q**4*(1 - free);
      p.z += (1 - free)*q**3*idle*.018*Math.sin(now*1.1);
      p.x += free*swing*(1 - ch5*.75)*lerp(.46, .50, run)*q*Math.sin(now*8.5 - q*1.1);
      const w = (1 - free)*swing*(1 - lie)*(.30 + .70*q)*(.42 + .42*Math.sin(me.wag - q*.5)), X = p.x - .02, Z = p.z + .30, c = Math.cos(w), k = Math.sin(w); if (w) { p.x = .02 + X*c + Z*k; p.z = -.30 + Z*c - X*k; p.y += w*.16*q*q; } }, root, me.h, dt); }
  cat.updateMatrixWorld(true); const O = shared.uOcc.value, put = (i, m, x, y, z, r) => { wp.set(x, y, z); m.localToWorld(wp); O[i].set(wp.x, wp.y, wp.z, r); }, putB = (i, y, z, r) => { hang(0, y, z, wp); rig.localToWorld(wp); O[i].set(wp.x, wp.y, wp.z, r); };
  put(0, skull, 0, -.02, 0, .30*HS); putB(1, .57, .11, .185); putB(2, .56, -.14, .170); putB(3, .56, -.37, .185);
  limbs.forEach((L, i) => { put(4 + i, L.g, 0, -.10, 0, .066); if (L.hind || arm < .3) { const X = L.hind ? L.s*lerp(.270, .215, lie) : L.s*.110, Z = L.hind ? lerp(.02, -.205, lie) : lerp(.262, .56, lie); tq.set(L.at.x, .038 + me.y + me.base, L.at.z); rig.localToWorld(wp.set(X, .038, Z)); tq.lerp(wp, Math.max(sit, lie)); O[8 + i].set(tq.x, tq.y + L.y, tq.z, .058); } else O[8 + i].w = 0; if (!L.hind) { const k = me.paws[L.s < 0 ? 0 : 1].w; if (k > .3 || curl > .4) O[8 + i].w = 0; } });
  play.moveBall(dt); play.meal.update(dt, now); play.fly.update(dt, now); toys.update(dt, act.name, Math.hypot(me.x - POST.x, me.z - POST.z) > .78); toys.doze(skull.getWorldPosition(wp), me.doze*soften(me.curl), now); { const B = play.ball, T = floor.material.uniforms.uToy.value; T[0].set(B.p.x, B.p.y, B.p.z, B.on ? B.r*.95 : 0); }
}

const toys = makeToys(scene, furry, moves); play = makePlay({ act, me, want, begin, face, toward, settle, route, toys, skull, limbs, shared, camera, canvas, controls, hint, V, clamp, lerp, ss, wrap, HOME, WALK, RUN });

/* ------------------------------------------------------------- interaction */
for (const b of buttons) b.addEventListener('click', () => begin(b.dataset.do));
canvas.addEventListener('keydown', e => { if (e.key === 'h' || e.key === 'Enter') begin('hi'); if (e.key === 'l') begin('lie'); const k = { r: 'run', a: 'awake', s: 'post', f: 'foot', t: 'ball', e: 'food', b: 'balloon' }[e.key]; if (k) begin(k); if (e.key === 'm' || e.key === ' ') { e.preventDefault(); begin('meow'); } });
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') point.set(e.clientX/innerWidth*2 - 1, 1 - e.clientY/innerHeight*2); }); document.addEventListener('pointerleave', () => point.set(0, 0));
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w/h; const far = Math.max(1, 1.12/camera.aspect)*4.6; if (!resize.done) { camera.position.set(0, 1.05, far); resize.done = true; } const half = Math.tan(camera.fov*Math.PI/360)*far*(w/h); me.wide = clamp(half*1.13/1.84, .60, .95); me.field = clamp(half/1.72, .5, .80); me.dine = clamp(half/1.36, .5, 1.0); me.half = half; me.high = Math.min(half/1.22, half/camera.aspect/1.42, .9); me.tallY = .36*me.high/(2*half/camera.aspect); me.span = Math.min(1.35, half/me.wide*.88); me.rise = clamp((document.getElementById('moves').offsetHeight - 60)/h*.45, 0, .16);
  controls.target.set(0, .66, 0); controls.minDistance = 1.3; controls.maxDistance = far*1.5; camera.updateProjectionMatrix(); me.px = 2*Math.tan(camera.fov*Math.PI/360)/(h*renderer.getPixelRatio()); shared.uPx.value = me.px/me.zoom;
}
addEventListener('resize', resize); resize();
const still = ask.get('pose');                                           // ?pose=hi&t=1.4 holds one moment, for renders
if (still) { document.getElementById('moves').style.display = 'none'; begin(still); point.set(0, 0); blink = 99; for (let q = 0, T = +(ask.get('t') || 1); q < T; q += 1/120) tick(1/120); }
let last = performance.now(), slow = 0, ratio = Math.min(devicePixelRatio, 2);
renderer.setAnimationLoop(t => { slow = lerp(slow, t - last > 42 && t - last < 200 ? 1 : 0, .02); if (slow > .6 && ratio > 1.3) { ratio = Math.max(1.25, ratio - .25); slow = 0; renderer.setPixelRatio(ratio); resize(); }          // a slower machine gets a slightly softer picture instead of a jerky one
  const dt = Math.min(.05, (t - last)/1000); last = t; if (!still && !window.CAT.hold) tick(Math.max(dt, 1e-4)); controls.update(); renderer.render(scene, camera); });
label();
window.CAT = { CC, headG, torso, tick, play, toys, want, ROUTE, limbs, tailC, begin, me, act, camera, controls, renderer, scene, hairs, render: () => renderer.render(scene, camera), hold: false, set blink(v) { blink = v; } };
canvas.classList.add('ready'); document.getElementById('wait').remove();
