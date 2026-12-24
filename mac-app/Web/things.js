// Everything that stands on the base line: the same models the puppy plays with on its page, in the same sizes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const LIGHT = V(-.38, 1.25, .66).normalize();
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a)*t, ss = (a, b, x) => { const t = clamp((x - a)/(b - a)); return t*t*(3 - 2*t); };
const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: 1, clearcoatRoughness: .15, ...o });


/* ------------------------------------------------------------------ materials, grown from noise */
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0)/4294967296; };
const noise = (x, y, wx = 1e6, wy = 1e6) => { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f*f*(3 - 2*f), v = g*g*(3 - 2*g), a = ((X % wx) + wx) % wx, b = ((Y % wy) + wy) % wy, c = (a + 1) % wx, d = (b + 1) % wy; return lerp(lerp(hash(a, b), hash(c, b), u), lerp(hash(a, d), hash(c, d), u), v); };
const cloud = (x, y, wx, wy) => .55*noise(x, y, wx, wy) + .28*noise(x*2 + 5, y*2, wx*2, wy*2) + .17*noise(x*4, y*4 + 9, wx*4, wy*4);
const rgb = c => { const k = parseInt(c.slice(1), 16); return [k >> 16, k >> 8 & 255, k & 255]; };
/* paints a picture and its relief point by point: f(u, v) gives [colour, height] */
const grow = (W, H, f, o = {}, repeat = true) => {
  const cv = document.createElement('canvas'), bp = document.createElement('canvas'); cv.width = bp.width = W; cv.height = bp.height = H; const c = cv.getContext('2d'), b = bp.getContext('2d'), im = c.createImageData(W, H), ib = b.createImageData(W, H), ir = b.createImageData(W, H); let rough = false;
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k += 4) { const [col, high, dull] = f(x/W, y/H); if (dull != null) { rough = true; ir.data[k] = ir.data[k + 1] = ir.data[k + 2] = dull*255; ir.data[k + 3] = 255; } im.data[k] = col[0]; im.data[k + 1] = col[1]; im.data[k + 2] = col[2]; ib.data[k] = ib.data[k + 1] = ib.data[k + 2] = high*255; im.data[k + 3] = ib.data[k + 3] = 255; }
  c.putImageData(im, 0, 0); b.putImageData(ib, 0, 0); const map = new THREE.CanvasTexture(cv), bump = new THREE.CanvasTexture(bp); map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bump]) { if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; }
  if (rough) { const rp = document.createElement('canvas'); rp.width = W; rp.height = H; rp.getContext('2d').putImageData(ir, 0, 0); const t = new THREE.CanvasTexture(rp); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; o = { roughnessMap: t, ...o, roughness: 1 }; }
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 2, roughness: .75, ...o });
};
/* wood the way it comes from the saw: the year rings of a log, cut lengthwise. four different boards lie above each other, each .25 wide and 2.4 long */
const timber = (dark, light, S, o = {}) => { const D = rgb(dark), L = rgb(light); return grow(S, S, (u, v) => {
  const i = Math.min(3, Math.floor(v*4)), f = v*4 - i, y = (f - .5)*.25, wave = k => Math.sin((u + hash(i, k))*Math.PI*2), slow = cloud(u*3, f*2 + i*7, 3, 1e6), depth = .035 + .09*hash(i, 2) + .050*wave(3) + .006*Math.sin((u*2 + hash(i, 4))*Math.PI*2);
  let R = Math.hypot(y - (hash(i, 1) - .5)*.17, depth)*(44 + 22*hash(i, 6)) + slow*1.5, core = 0, halo = 0;
  for (let n = 0; n < 2; n++) if (hash(i, 20 + n) > .35) { const du = (((u - hash(i, 30 + n) + 1.5) % 1) - .5)*2.4, q = Math.hypot(du*.62, y - (hash(i, 40 + n) - .5)*.15), big = .009 + .010*hash(i, 50 + n); halo = Math.max(halo, Math.exp(-(q*q)/(big*big*7))); core = Math.max(core, ss(big*1.15, big*.7, q)); R += 3*Math.exp(-(q*q)/(big*big*9)); }
  const p = R - Math.floor(R), late = ss(.30, .90, p)*ss(1, .93, p), fibre = noise(u*20, v*S*.42, 20, 1e6), pore = noise(u*S*.11, v*S*.5, Math.floor(S*.11), 1e6) > .83 ? 1 : 0, split = ss(.955, .985, noise(u*4 + 2, v*170 + 31, 4, 1e6))*ss(.45, .6, slow);
  const t = clamp(.68 - .20*late + .30*(fibre - .5) + .55*(slow - .5) - .10*pore - .42*halo), m = (1 - .62*core)*(1 - .75*split), warm = 1 + .10*(cloud(u*3, f*1.3 + i*11, 3, 1e6) - .5);
  return [[clamp(lerp(D[0], L[0], t)*m*warm, 0, 255), clamp(lerp(D[1], L[1], t)*m, 0, 255), clamp(lerp(D[2], L[2], t)*m/warm, 0, 255)], clamp(.66 - .09*late + .20*(fibre - .5) - .12*pore - .5*split - .10*core), clamp(.60 + .16*late + .16*(fibre - .5) + .1*pore)];
}, o); };
/* time leaves its marks: extra lines for the surface, where o is the place on the thing itself */
const AGE = `varying vec3 vO; varying vec3 vL; float h3(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fb(vec3 p){ return .6*n3(p) + .4*n3(p*2.7 + 4.); }\n`;
const aged = (mat, lines, uv = '') => { mat.onBeforeCompile = s => {
  s.vertexShader = 'varying vec3 vO; varying vec3 vL;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n' + uv).replace('#include <begin_vertex>', `#include <begin_vertex>
    vL = position; vO = position;
    #ifdef USE_INSTANCING
      vO = (instanceMatrix*vec4(position, 1.)).xyz;
    #endif`);
  s.fragmentShader = AGE + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 c = diffuseColor.rgb; ' + lines + ' diffuseColor.rgb = c; }');
}; mat.customProgramCacheKey = () => lines + uv; return mat; };
/* lays the grain along a board. along, across: 0 x, 1 y, 2 z. each board is cut from its own part of the wood and has its own tone */
let cutSeed = 7; const cutRn = () => (cutSeed = cutSeed*16807 % 2147483647)/2147483647;
const sawn = (g, along, across, tone = [1, 1, 1], same = null) => {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count*2), col = new Float32Array(p.count*3), third = 3 - along - across; g.computeBoundingBox(); const lo = g.boundingBox.min.getComponent(across), size = g.boundingBox.max.getComponent(across) - lo, lo3 = g.boundingBox.min.getComponent(third);
  const [strip, off] = same || [Math.floor(cutRn()*4), cutRn()], q = V(), m = V(), wide = Math.max(.25, size);
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i); const a = Math.abs(m.getComponent(across)) > .7 ? q.getComponent(third) - lo3 : q.getComponent(across) - lo; uv[i*2] = q.getComponent(along)/2.4 + off; uv[i*2 + 1] = (strip + .05 + clamp(a/wide)*(Math.abs(m.getComponent(along)) > .7 ? .22 : .9))/4; col.set(tone, i*3); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
};
/* many pieces, one body */
const joined = list => { const g = new THREE.BufferGeometry(); for (const [name, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const all = new Float32Array(list.reduce((a, q) => a + q.attributes.position.count, 0)*k); let at = 0; for (const q of list) { all.set(q.attributes[name].array, at); at += q.attributes.position.count*k; } g.setAttribute(name, new THREE.BufferAttribute(all, k)); } return g; };
const tone = (k = .16, warm = .05) => { const b = 1 + (cutRn() - .5)*2*k, w = (cutRn() - .5)*2*warm; return [b*(1 + w), b, b*(1 - w)]; };
/* a real pile of short fibres on any shape: thin layers, fewer fibres the further out, dark down at the roots */
const pileMap = (() => { const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), im = c.createImageData(S, S); for (let i = 0; i < S*S; i++) { const v = Math.random()*255; im.data.set([v, v, v, 255], i*4); } c.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
const pile = (geo, to, { n = 14, high = .05, a, b, dens = 1, clump = 9, puff = 0 }) => {
  geo = geo.index ? geo : geo; const p = geo.attributes.position, nr = geo.attributes.normal, uv = geo.attributes.uv, N = p.count, P = new Float32Array(N*n*3), R = new Float32Array(N*n*3), U = new Float32Array(N*n*2), K = new Float32Array(N*n), I = [];
  for (let l = 0; l < n; l++) { const k = l/(n - 1); for (let i = 0; i < N; i++) { const o = l*N + i, x = p.getX(i), y = p.getY(i), z = p.getZ(i), lump = (noise((x + 9)*clump, (y + z*1.7 + 9)*clump) - .5)*puff, h = lump + k*high; P.set([x + nr.getX(i)*h, y + nr.getY(i)*h, z + nr.getZ(i)*h], o*3); R.set([nr.getX(i), nr.getY(i), nr.getZ(i)], o*3); U.set([uv.getX(i)*dens, uv.getY(i)*dens], o*2); K[o] = k; } for (const q of geo.index.array) I.push(q + l*N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(R, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('lay', new THREE.BufferAttribute(K, 1)); g.setIndex(I);
  const A = new THREE.Color(a), B = new THREE.Color(b), mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 1, sheen: .6, sheenRoughness: .6, sheenColor: '#fff3e0' });
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, { uPile: { value: pileMap }, uA: { value: A }, uB: { value: B } }); s.vertexShader = 'attribute float lay; varying float vK; varying vec3 vO; varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vK = lay; vO = position; vU = uv;');
    s.fragmentShader = AGE.replace('varying vec3 vL;', 'varying float vK; varying vec2 vU; uniform sampler2D uPile; uniform vec3 uA, uB;') + s.fragmentShader.replace('#include <color_fragment>', `float lump = fb(vO*${clump.toFixed(1)}), f1 = texture2D(uPile, vU + (lump - .5)*.05*vK).r; if (vK > .01 && f1 < .10 + vK*(.62 + .3*(1. - lump))) discard;
      diffuseColor.rgb = mix(uA, uB, clamp(.25 + .75*lump + .25*(f1 - .5), 0., 1.))*mix(.42, 1.08, pow(vK, .7))*(.82 + .36*lump);`); };
  mat.customProgramCacheKey = () => 'pile' + clump; const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; to.add(m); return m;
};
/* real wood: long grain that bends round knots, every board cut from another part of the tree. lap: boards lie over each other like on a house */
const wood = (dark, light, boards, { lap = false, seed = 0, tint = .16, ...o } = {}) => {
  const D = rgb(dark), L = rgb(light);
  return grow(512, 512, (u, v) => {
    const i = Math.min(boards - 1, Math.floor(v*boards)), f = v*boards - i, r = hash(i + seed, 71), kx = hash(i + seed, 5), ky = .25 + .5*hash(i + seed, 9), dx = Math.abs(((u - kx + 1.5) % 1) - .5)*8, dy = (f - ky)*1.5, knot = r > .45 ? Math.exp(-(dx*dx*5 + dy*dy*14)) : 0;
    const y = f*1.7 + r*9 + knot*1.1*Math.sign(dy || 1), warp = cloud(u*3, y*1.3 + i*7, 3, 1e6), ring = .5 + .5*Math.sin((y + warp*1.5)*11), fine = noise(u*12, v*330 + i*13, 12, 1e6), pore = noise(u*46, v*512, 46, 1e6);
    let t = .34 + .22*Math.pow(ring, .7) + .15*fine + .22*warp; if (pore > .88) t -= .09; t -= knot*knot*.85; const k = 1 + (hash(i + seed, 33) - .5)*2*tint, edge = Math.min(f, 1 - f)*1.0;
    const gap = boards < 2 ? 0 : lap ? ss(.075, 0, 1 - f) : ss(.022, .004, edge), under = lap ? 1 - .42*ss(.26, 0, f) : 1; const m = k*under*(1 - .80*gap);
    return [[0, 1, 2].map(n => clamp(lerp(D[n], L[n], clamp(t))*m*(n === 2 ? 1 - (k - 1)*.6 : 1), 0, 255)), clamp((lap ? .25 + .5*f : .7) + .05*fine + .04*ring - .6*gap - knot*.06)];
  }, { roughness: .72, ...o });
};
const walls = wood('#7a4f2c', '#c99c68', 8, { lap: true, bumpScale: 4 });          // only inside the home
const lum = 'float g = dot(c, vec3(.30, .59, .11));';
const siding = aged(timber('#7f5230', '#d9ae7c', 1024, { bumpScale: 3, vertexColors: true }), lum + `
  float bd = fract(vMapUv.y*4.); c *= (1. - .74*smoothstep(.54, .80, bd))*(1. - .45*smoothstep(.085, .052, bd));          // each board lies in the shade of the one above it
  float w = fb(vO*vec3(1.3, 2.1, 1.3) + 3.), low = smoothstep(.62, .0, vO.y + (fb(vO*vec3(5., 2., 5.)) - .5)*.55); c = mix(c, g*vec3(1.06, .99, .90), .10 + .38*smoothstep(.45, .8, w));          // the sun has bleached it here and there
  c = mix(c, c*vec3(.50, .45, .40), low*.62); float eaves = 3.0 - 1.2*abs(vO.x)/1.35 - vO.y; c *= 1. - .50*smoothstep(.42, .0, eaves) ; c *= 1. - .16*smoothstep(.55, .85, fb(vec3(vO.x*7., vO.y*.7, vO.z*7.)));`);          // rain has run down the boards, mud splashed up from the ground, and it is dark under the roof
const oak = aged(timber('#7b4d29', '#d8ad78', 1024, { bumpScale: 2.2, vertexColors: true, clearcoat: .10, clearcoatRoughness: .55 }), `c *= .90 + .22*fb(vO*3.1); c *= mix(vec3(.62, .57, .52), vec3(1.), smoothstep(-.02, .22, vO.y + (fb(vO*9.) - .5)*.16));`);
const trim = (() => { const P = rgb('#e9e3d5'), W = rgb('#a58a6a'); const m = grow(512, 512, (u, v) => { const brush = noise(u*6, v*230, 6, 1e6), n = cloud(u*5, v*5, 5, 5), chip = ss(.785, .815, .7*cloud(u*13, v*26, 13, 26) + .3*noise(u*90, v*90, 90, 90)), crack = ss(.94, .97, noise(u*5 + 3, v*120, 5, 120))*ss(.5, .65, n), k = .90 + .05*brush + .10*n; return [P.map((c, i) => lerp(c*k*(i === 2 ? .97 + .03*n : 1), W[i]*(.7 + .5*brush), chip)*(1 - .45*crack)), .62 + .13*brush - .35*chip - .3*crack, .46 + .22*brush + .3*chip]; }, { bumpScale: 1.6, vertexColors: true });
  return aged(m, `float low = smoothstep(.50, .0, vO.y + (fb(vO*vec3(6., 2.5, 6.)) - .5)*.5); c = mix(c, c*vec3(.62, .55, .46), low*.60); c *= .90 + .16*fb(vO*2.3);`); })();
/* loops of wool: carpet on the steps, and the bed */
const wool = (a, b, n, o = {}) => { const A = rgb(a), B = rgb(b); return grow(512, 512, (u, v) => { const X = u*n, Y = v*n + (Math.floor(X) % 2)*.5, dx = X - Math.floor(X) - .5, dy = Y - Math.floor(Y) - .5, h = clamp(1 - (dx*dx + dy*dy)*3.4), r = hash(Math.floor(X), Math.floor(Y) % n), t = clamp(.25 + .6*h + .35*(r - .5) + .3*(cloud(u*5, v*5, 5, 5) - .5)); return [A.map((c, i) => lerp(c, B[i], t)), h*(.7 + .3*r)]; }, { roughness: 1, bumpScale: 5, sheen: .5, sheenRoughness: .7, sheenColor: '#fff4e2', ...o }); };
/* what everything mirrors: a bright soft window on the upper left, open sky, a warm floor */
export function daylight() {
  const s = new THREE.Scene(), flat = (c, k, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide, ...o });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float h = normalize(p).y; vec3 c = mix(vec3(.62,.60,.56), vec3(.50,.62,.80), smoothstep(-.02,.7,h)); c = mix(c, vec3(.20,.16,.13), smoothstep(.04,-.25,h)); gl_FragColor = vec4(c, 1.); }' })));
  const panel = (w, h, x, y, z, k, c = '#fff6e8') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(c, k)); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(7, 6, -8, 9, 7, 11); panel(3, 8, 11, 5, 4, 2.6, '#dbe8ff'); panel(10, 2, 0, 5, -12, 2.4); return s;
}
const add = (geo, mat, to, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
const spread = (g, k) => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); uv.setXY(i, (ax > .6 ? p.getZ(i) : p.getX(i))*k, (ay > .6 ? p.getZ(i) : p.getY(i))*k); } return g; };   // boards keep their real size

/* the dark where something touches the ground */
function touch(to, w, d, strong, round) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  c.shadowColor = '#0b1626'; c.shadowBlur = 34; c.shadowOffsetX = 1000; c.beginPath(); c.roundRect(54 - 1000, 54, 148, 148, round ? 74 : 6); c.fill();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w*256/148, d*256/148), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: strong, toneMapped: false }));
  m.rotation.x = -Math.PI/2; m.position.y = .001; to.add(m); return m;
}

/* ------------------------------------------------------------------ the home */
export const DEN = { w: 2.7, d: 2.4, eave: 1.8, peak: 3.0, r: .9, y: 1.05 };
export function home(den) {
  const { w, d, eave, peak, r, y: spring } = DEN, X = w/2, T = .09;
  const gable = () => { const s = new THREE.Shape(); s.moveTo(-X, 0); s.lineTo(X, 0); s.lineTo(X, eave); s.lineTo(0, peak); s.lineTo(-X, eave); s.closePath(); return s; };
  const arch = (R, low = 0) => { const s = new THREE.Path(); s.moveTo(-R, low); s.lineTo(R, low); s.lineTo(R, spring); s.absarc(0, spring, R, 0, Math.PI, false); s.lineTo(-R, low); return s; };
  // the walls: real boards, one over the other, each a little different
  const all = [], white = [], H = .205, slopeX = y => y <= eave ? X : X*(1 - (y - eave)/(peak - eave)), door = y => y < spring ? r + .03 : y < spring + r + .03 ? Math.sqrt(Math.max(0, (r + .03)**2 - (y - spring)**2)) : 0;
  for (const z of [1, -1]) for (let y0 = 0; y0 < peak - .06; y0 += H) {
    const y1 = Math.min(peak - .01, y0 + H + .012), n = 7, ys = Array.from({ length: n + 1 }, (_, i) => lerp(y0, y1, i/n)), t = tone(), same = [Math.floor(cutRn()*4), cutRn()], open = z > 0 && door(y0) > 0;
    for (const side of open ? [-1, 1] : [0]) {
      const shape = new THREE.Shape(), out = ys.map(y => [slopeX(y) - .02, y]), inn = [...ys].reverse().map(y => [side ? Math.min(door(y), slopeX(y) - .03) : -(slopeX(y) - .02), y]), pts = [...out, ...inn].map(([x, y]) => new THREE.Vector2(side < 0 ? -x : x, y)); shape.setFromPoints(side < 0 ? pts.reverse() : pts);
      const g = sawn(new THREE.ExtrudeGeometry(shape, { depth: .030, bevelEnabled: true, bevelSize: .004, bevelThickness: .005, bevelSegments: 1, curveSegments: 1 }), 0, 1, t, same), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + .034*(1 - (p.getY(i) - y0)/H)*z + z*(d/2 - .035) - (z < 0 ? .030 : 0)); g.computeVertexNormals(); all.push(g);
    }
  }
  for (const s of [-1, 1]) for (let y0 = 0; y0 < eave - .02; y0 += H) { const h = Math.min(H + .012, eave - y0), g = sawn(new RoundedBoxGeometry(.032, h, d - .06, 1, .006), 2, 1, tone()), p = g.attributes.position; g.translate(s*(X - .012), y0 + h/2, 0); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + s*.034*(1 - (p.getY(i) - y0)/H)); all.push(g); }
  add(joined(all), siding, den);
  { const shell = gable(); shell.holes.push(arch(r + .02, .001)); const dark = new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 1 }); add(new THREE.ExtrudeGeometry(shell, { depth: .03, bevelEnabled: false, curveSegments: 40 }), dark, den, 0, 0, d/2 - T + .012).scale.setScalar(.985); }
  { const heads = [], m4 = new THREE.Matrix4(); for (let y = .10; y < eave; y += H) for (const s of [-1, 1]) { heads.push([s*(X - .15), y, d/2 + .030]); if (y > .2 && y < spring) heads.push([s*(r + .15), y, d/2 + .030]); } const m = new THREE.InstancedMesh(new THREE.SphereGeometry(.0105, 8, 6), new THREE.MeshStandardMaterial({ color: '#3d3732', metalness: .7, roughness: .6 }), heads.length); heads.forEach((h, i) => m.setMatrixAt(i, m4.makeTranslation(...h))); m.userData.many = true; den.add(m); }
  for (const s of [-1, 1]) for (const e of [-1, 1]) white.push(sawn(new RoundedBoxGeometry(.15, eave, .15, 2, .010), 1, 0).translate(s*(X - .028), eave/2, e*(d/2 - .028)));
  // inside: the same boards, out of the sun
  const dim = walls.clone(); dim.side = THREE.BackSide; dim.color.set('#6b4a35'); dim.envMapIntensity = .35;
  const room = new THREE.Mesh(spread(new THREE.ExtrudeGeometry(gable(), { depth: d - T*2 - .04, bevelEnabled: false }), .5), dim); room.scale.set(.93, .95, 1); room.position.set(0, .02, -d/2 + T + .03); room.receiveShadow = true; den.add(room);
  { // the shade gets deeper toward the top of the doorway
    const g = new THREE.ShapeGeometry(new THREE.Shape(arch(r).getPoints(40)), 1);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float h; void main(){ h = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying float h; void main(){ gl_FragColor = vec4(.045,.022,.012, mix(.10,.80,smoothstep(.30,1.95,h))); }` }));
    m.position.z = d/2 - T - .01; m.renderOrder = 3; den.add(m);
  }
  // frame round the door
  const rim = new THREE.Shape(arch(r + .10).getPoints(48)); rim.holes.push(new THREE.Path(arch(r - .015).getPoints(48)));
  white.push(sawn(new THREE.ExtrudeGeometry(rim, { depth: .05, bevelEnabled: true, bevelSize: .014, bevelThickness: .014, bevelSegments: 3 }), 1, 0).translate(0, 0, d/2 + .012)); add(joined(white), trim, den);
  add(joined([sawn(new RoundedBoxGeometry(r*2 + .02, .055, .20, 2, .012), 0, 2, [.80, .76, .72]).translate(0, .030, d/2 - .02)]), oak, den);          // a worn sill in the doorway
  // roof: hand split shingles, each with its own colour, width and tilt
  const slope = Math.atan2(peak - eave, X), long = Math.hypot(X, peak - eave) + .34, rows = 9, deep = d + .5, q = long/rows, reds = ['#9a5140', '#7d4236', '#a9604b', '#8b4a3b', '#6d3a31', '#94594a', '#a36f5c'];
  const shakes = side => aged(timber('#8c847d', '#fbf7f2', 512, { bumpScale: 5 }), `float down = .5 + vL.x*(${side.toFixed(1)}), w = fb(vO*vec3(1.6, 1., 1.6) + 7.), g = dot(c, vec3(.3, .59, .11));
      c = mix(c, g*vec3(1.16, 1.08, 1.0), .16 + .34*smoothstep(.4, .75, w)); c *= mix(.42, 1., smoothstep(.10, .44, down)); c *= 1. + .16*smoothstep(.80, .97, down); c *= .78 + .44*fb(vO*vec3(4., 1., 13.));
      float moss = smoothstep(.60, .74, fb(vO*vec3(2.6, 1., 2.6) + 20.))*smoothstep(.25, .5, down); c = mix(c, vec3(.155, .175, .070)*(.7 + .8*n3(vO*60.)), moss*.55);`,
      `{ float a = fract(instanceMatrix[3][0]*3.71 + instanceMatrix[3][2]*5.37), b = floor(4.*fract(instanceMatrix[3][2]*7.77 + instanceMatrix[3][0]*2.3)); vMapUv = vec2(uv.x*.20 + a, (b + .08 + uv.y*.84)/4.); vBumpMapUv = vMapUv; vRoughnessMapUv = vMapUv; }`), slates = { 1: shakes(1), [-1]: shakes(-1) }, shake = timber('#8c847d', '#fbf7f2', 256, { bumpScale: 3 }), under = new THREE.MeshPhysicalMaterial({ color: '#3b2018', roughness: .9 }), many = [], o3 = new THREE.Object3D(), col = new THREE.Color();
  let seed = 23; const rn = () => (seed = seed*16807 % 2147483647)/2147483647;
  for (const s of [-1, 1]) {
    const side = new THREE.Group(); side.position.set(0, peak + .05, 0); side.rotation.z = -s*slope; den.add(side); add(new THREE.BoxGeometry(long - .05, .045, deep - .06), under, side, s*(long/2 - .02), 0, 0);
    many.length = 0; for (let i = 0; i < rows; i++) for (let z = -deep/2 - rn()*.12; z < deep/2;) { const w0 = .15 + rn()*.20, a = Math.max(z, -deep/2), b = Math.min(z + w0, deep/2); z += w0; if (b - a > .05) many.push([i, a, b, rn(), rn(), rn()]); }
    const m = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 1, .02), slates[s], many.length); m.castShadow = m.receiveShadow = true; m.userData.many = true; side.add(m);
    many.forEach(([i, a, b, r1, r2, r3], n) => { o3.position.set(s*((i + .5)*q + .03 + (r1 - .5)*.060), .052 + r2*.010, (a + b)/2); o3.scale.set(q + .13, .042 + r3*.018, b - a - .012); o3.rotation.set((r2 - .5)*.05, (r1 - .5)*.05, s*(.100 + r3*.03)); o3.updateMatrix(); m.setMatrixAt(n, o3.matrix); m.setColorAt(n, col.set(reds[Math.floor(r3*7)]).multiplyScalar(.86 + .3*r1)); });
    // the white boards along the gable
    for (const e of [-1, 1]) add(sawn(new RoundedBoxGeometry(long - .02, .13, .05, 2, .010), 0, 1), trim, side, s*(long/2 - .02), -.045, e*(deep/2 - .045));
  }
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { const m = add(new RoundedBoxGeometry(.24, .035, deep/11 + .07, 1, .01), shake.clone(), den, s*.095, peak + .125 + (i % 2)*.006, -deep/2 + (i + .5)*deep/11); m.rotation.set(-.05, 0, -s*slope); m.material.color.set(reds[(i*3 + (s > 0 ? 1 : 0)) % 7]).multiplyScalar(.95); }
  // the board with its name, above the door
  const board = new THREE.Group(); board.position.set(0, 2.25, d/2 + .045); den.add(board); board.visible = false;
  const back = add(sawn(new RoundedBoxGeometry(1.62, .43, .06, 3, .02), 0, 1).translate(0, 1, 0), trim, board, 0, -1, 0), face = document.createElement('canvas'); face.width = 1024; face.height = 256; const ink = new THREE.CanvasTexture(face); ink.colorSpace = THREE.SRGBColorSpace; ink.anisotropy = 16;
  add(sawn(new RoundedBoxGeometry(1.52, .335, .03, 3, .012), 0, 1, [.72, .66, .60]).translate(0, 1, 0), oak, board, 0, -1, .028); const words = new THREE.Mesh(new THREE.PlaneGeometry(1.44, .36), new THREE.MeshBasicMaterial({ map: ink, transparent: true, depthWrite: false })); words.position.z = .0465; board.add(words); back.castShadow = true;
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.022, 14, 10), gloss('#d9b36a', { metalness: .8, roughness: .3 }), board, s*.70, .10, .045);
  den.userData.name = text => {
    board.visible = !!text; const c = face.getContext('2d'); c.clearRect(0, 0, 1024, 256); c.textAlign = 'center'; c.textBaseline = 'middle'; let size = 214; const font = () => { c.font = `800 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; }; font(); while (size > 60 && c.measureText(text).width > 890) { size -= 4; font(); }
    c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = '#4a2410'; c.strokeText(text, 512, 140); c.fillStyle = '#ffffff'; c.fillText(text, 512, 135); ink.needsUpdate = true;
  };
  den.userData.words = words;
  // its bed: a soft ring with a cushion
  const ring = new THREE.TorusGeometry(.76, .165, 26, 96), rp = ring.attributes.position, ruv = ring.attributes.uv; for (let i = 0; i < rp.count; i++) { const k = 1 + .07*Math.sin(Math.atan2(rp.getY(i), rp.getX(i))*9) + .05*(noise(rp.getX(i)*4 + 9, rp.getY(i)*4 + 9) - .5); rp.setXYZ(i, rp.getX(i), rp.getY(i), rp.getZ(i)*k); ruv.setXY(i, ruv.getX(i)*5, ruv.getY(i)*1.2); } ring.computeVertexNormals();
  const soft = pile(ring, den, { n: 16, high: .055, a: '#a8957a', b: '#f6ecda', clump: 13, puff: .06 }); soft.position.set(0, .16, .05); soft.rotation.x = -Math.PI/2; soft.scale.set(1.12, 1, .95);
  const pad = pile(new THREE.SphereGeometry(.80, 56, 24, 0, Math.PI*2, 0, Math.PI/2), den, { n: 10, high: .03, a: '#54677a', b: '#a9bac8', dens: 3, clump: 8, puff: .05 }); pad.position.set(0, .05, .05); pad.scale.set(1.08, .20, .96);
  touch(den, w, d, .62);
}

/* ------------------------------------------------------------------ three steps, each one higher by the same amount */
export const STEP = .60, GAP = 1.62, TABLE = { w: 1.42, d: 1.2, th: .13 };
export function steps(to, turn) {
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), top = STEP*(i + 1), W = 1.42, D = 1.2, th = .13; g.position.x = (i - 1)*GAP; g.rotation.y = Math.PI/2 + turn; to.add(g);      // x across, z the way up
    const parts = [], put = (w, h, d, x, y, z, along, across, t = tone(.13), r = .010) => parts.push(sawn(new RoundedBoxGeometry(w, h, d, 2, r), along, across, t).translate(x, y, z)), tall = top - th, n = 5, q = D/n;
    for (let k = 0; k < n; k++) put(W + (cutRn() - .5)*.014, th - .045, q - .007, 0, top - (th - .045)/2 - .028 - cutRn()*.004, -D/2 + (k + .5)*q, 0, 2, tone(.17, .06), .014);          // five boards with a gap between them
    for (const x of [-1, 1]) for (const z of [-1, 1]) put(.115, tall, .115, x*(W/2 - .12), tall/2, z*(D/2 - .12), 1, 0, tone(.10), .016);
    for (const z of [-1, 1]) put(W - .34, .11, .045, 0, tall - .055, z*(D/2 - .12), 0, 1); for (const x of [-1, 1]) put(.045, .11, D - .34, x*(W/2 - .12), tall - .055, 0, 2, 1);
    if (i) { for (const z of [-1, 1]) put(W - .32, .065, .045, 0, tall*.36, z*(D/2 - .12), 0, 1); for (const x of [-1, 1]) put(.045, .065, D - .32, x*(W/2 - .12), tall*.44, 0, 2, 1); }
    add(joined(parts), oak, g);
    const mat = new THREE.PlaneGeometry(W - .20, D - .20, 60, 52), p = mat.attributes.position, uv = mat.attributes.uv; mat.rotateX(-Math.PI/2); for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), e = Math.min((W - .2)/2 - Math.abs(x), (D - .2)/2 - Math.abs(z)); p.setY(k, top - .032*(1 - Math.sqrt(clamp(e/.035)))  - .030); uv.setXY(k, x*2.2, z*2.2); } mat.computeVertexNormals();
    pile(mat, g, { n: 12, high: .032, a: '#7d705e', b: '#d8cbb4', dens: 1, clump: 11, puff: .012 });          // a thick rug on top
    const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.017, .019, .012, 10), new THREE.MeshStandardMaterial({ color: '#8d8a84', metalness: .85, roughness: .42 }), 8), o = new THREE.Object3D(); let b = 0; for (const x of [-1, 1]) for (const z of [-1, 1]) { o.rotation.set(Math.PI/2, 0, 0); o.position.set(x*(W/2 - .12), tall - .06, z*(D/2 - .058)); o.updateMatrix(); bolts.setMatrixAt(b++, o.matrix); o.rotation.set(0, 0, Math.PI/2); o.position.set(x*(W/2 - .058), tall - .06, z*(D/2 - .12)); o.updateMatrix(); bolts.setMatrixAt(b++, o.matrix); } bolts.userData.many = true; g.add(bolts);
    touch(g, W - .1, D - .1, .26);
  }
}

/* ------------------------------------------------------------------ food and water */
export const BOWL = { rim: .22, low: .065, r0: .285, r1: .352, water: .168, in: .366, out: .392, foot: .458 }, FOOD = { x: .08, z: -.30 }, WATER = { x: .78, z: .40 }, PACKET = { x: -.85, z: -.80, h: 1.06*1.22, w: .66*1.22 }, KR = .040;
const START = 1.05, POUR = 1.7, END = START + POUR + .1;          // when the food starts to fall, for how long, and when the packet goes back
export function bowls(to) {
  const foodBowl = new THREE.Group(), waterBowl = new THREE.Group(), shade = m => { m.castShadow = m.receiveShadow = true; return m; };
  foodBowl.position.set(FOOD.x, 0, FOOD.z); waterBowl.position.set(WATER.x, 0, WATER.z);          // the row stands at an angle: the pet comes from its open end, and is seen from the side at both bowls
  to.add(foodBowl, waterBowl); for (const g of [foodBowl, waterBowl]) touch(g, .92, .92, .5, true);
  const icons = (base, draw) => {                                 // a band of little pictures round the outside
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 192; const c = cv.getContext('2d'); c.fillStyle = base; c.fillRect(0, 0, 2048, 192); c.fillStyle = '#fffaf0';
    for (let i = 0; i < 8; i++) { c.save(); c.translate(128 + i*256, 100); draw(c); c.restore(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
  };
  const boneIcon = c => { c.beginPath(); c.roundRect(-46, -14, 92, 28, 8); for (const x of [-48, 48]) for (const y of [-15, 15]) { c.moveTo(x + 21, y); c.arc(x, y, 21, 0, 7); } c.fill(); };
  const dropIcon = c => { c.beginPath(); c.moveTo(0, -56); c.bezierCurveTo(14, -26, 36, -6, 36, 18); c.arc(0, 18, 36, 0, Math.PI); c.bezierCurveTo(-36, -6, -14, -26, 0, -56); c.fill(); };
  const { rim, low, r0, r1 } = BOWL;
  const bowl = (g, color, inner, draw) => {
    const P = (x, y) => new THREE.Vector2(x, y);
    const side = new THREE.LatheGeometry([P(.455, .022), P(.404, rim - .035)], 96), top = new THREE.LatheGeometry([P(.404, rim - .036), P(.398, rim - .012), P(.385, rim), P(.370, rim), P(.358, rim - .012), P(r1, rim - .03), P(lerp(r0, r1, .5), lerp(low, rim, .5)), P(r0 + .012, low + .03), P(r0 - .02, low + .006), P(r0 - .07, low), P(0, low)], 96);
    const foot = new THREE.LatheGeometry([P(0, .002), P(.45, .002), P(.462, .010), P(.455, .023)], 96);
    g.add(shade(new THREE.Mesh(side, new THREE.MeshPhysicalMaterial({ map: icons(color, draw), roughness: .22, clearcoat: .8, clearcoatRoughness: .08, side: THREE.DoubleSide }))));
    g.add(shade(new THREE.Mesh(top, new THREE.MeshPhysicalMaterial({ color: inner, metalness: 1, roughness: .24 })))); g.children[g.children.length - 1].castShadow = false; g.add(shade(new THREE.Mesh(foot, gloss('#30343c', { roughness: .8, clearcoat: 0, side: THREE.DoubleSide }))));
  };
  bowl(foodBowl, '#b83a30', '#d9d9d6', boneIcon); bowl(waterBowl, '#2b6ea8', '#d5dade', dropIcon);
  // the water: clear, with rings that run out from the tongue
  const water = new THREE.Mesh(new THREE.CircleGeometry(lerp(r0, r1, (BOWL.water - low)/(rim - low)) + .006, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uL: { value: LIGHT } },
    vertexShader: 'varying vec3 w; varying vec2 q; void main(){ q=position.xy; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w; varying vec2 q; uniform vec3 uL;
      void main(){ vec2 g = vec2(cos(q.x*13.)+cos(q.y*9.), sin(q.y*12.+1.)+cos(q.x*8.))*.010;
        vec3 N=normalize(vec3(-g.x,1.,g.y)), V=normalize(cameraPosition-w), H=normalize(V+uL);
        float F=.03+.6*pow(1.-max(dot(N,V),0.),4.), edge=smoothstep(.22,.30,length(q));
        vec3 R=reflect(-V,N), sky=mix(vec3(.42,.58,.70),vec3(.93,.97,1.),smoothstep(.1,.95,R.y));
        vec3 c=mix(vec3(.30,.60,.80),vec3(.55,.80,.92),edge*.6+dot(g,vec2(.7,-.5))*2.2); float s=pow(max(dot(N,H),0.),190.)*1.6;
        gl_FragColor=vec4(mix(c,sky,F)+s, clamp(.55+F+s+abs(g.x+g.y)*.8,0.,1.));
        #include <colorspace_fragment>
      }` }));
  water.rotation.x = -Math.PI/2; water.position.y = BOWL.water; water.renderOrder = 2; waterBowl.add(water);
  const pack = new THREE.Group(), PACK = { w: .66, h: 1.06 }; pack.scale.setScalar(1.22); to.add(pack); const packShade = touch(to, .76, .37, .55); packShade.position.x = PACKET.x; packShade.position.z = PACKET.z;
  {
  // the packet: soft foil sides, a printed front, open at the top
  const W = 2048, cv = document.createElement('canvas'); cv.width = W; cv.height = W; const c = cv.getContext('2d'), ui = 'ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif';
  const grad = c.createLinearGradient(0, 0, 0, W); grad.addColorStop(0, '#f7b23b'); grad.addColorStop(.55, '#f39a2d'); grad.addColorStop(1, '#e97f22'); c.fillStyle = grad; c.fillRect(0, 0, W, W);
  c.fillStyle = '#7a3413'; c.fillRect(0, 0, W, 120); c.fillStyle = '#fff3dc'; c.fillRect(0, 120, W, 14);
  { const X = 512; c.save(); c.translate(X, 0); c.scale(.92, 1);
    c.textAlign = 'center'; c.fillStyle = '#7a3413'; c.font = `900 250px ${ui}`; c.fillText('PUPPY', 0, 450); c.fillStyle = '#fffaf0'; c.font = `900 270px ${ui}`; c.lineWidth = 26; c.strokeStyle = '#7a3413'; c.lineJoin = 'round'; c.strokeText('Bites', 0, 690); c.fillText('Bites', 0, 690);
    c.fillStyle = '#fff3dc'; c.beginPath(); c.arc(0, 1150, 372, 0, 7); c.fill(); c.lineWidth = 16; c.strokeStyle = '#7a3413'; c.stroke();
    c.save(); c.beginPath(); c.arc(0, 1150, 364, 0, 7); c.clip(); c.translate(0, 1170);              // its own face on the front
    const blob = (col, x, y, a, b, t = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, t, 0, 7); c.fill(); };
    blob('#fffaf1', 0, 330, 190, 130); for (const s of [-1, 1]) blob('#4a2a1a', s*245, 20, 92, 210, s*-.22); blob('#b9743f', 0, -10, 245, 235); blob('#fffaf1', 0, -110, 70, 170); blob('#fffaf1', 0, 110, 165, 125);
    for (const s of [-1, 1]) { blob('#1b0f0a', s*118, 0, 56, 60); blob('#ffffff', s*118 - 18, -22, 18, 20); } blob('#1c1412', 0, 60, 44, 32); c.strokeStyle = '#4a2a1a'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(-62, 128); c.quadraticCurveTo(-28, 160, 0, 122); c.quadraticCurveTo(28, 160, 62, 128); c.stroke(); blob('#e27d86', 0, 176, 32, 40); c.restore();
    c.fillStyle = '#7a3413'; c.beginPath(); c.roundRect(-330, 1590, 660, 150, 75); c.fill(); c.fillStyle = '#fff3dc'; c.font = `800 92px ${ui}`; c.fillText('chicken & rice', 0, 1697);
    c.restore();
    c.save(); c.translate(1536, 0); c.fillStyle = '#fff3dc'; c.textAlign = 'center'; c.beginPath(); c.roundRect(-340, 420, 680, 1000, 60); c.fill(); c.fillStyle = '#7a3413'; c.font = `900 120px ${ui}`; c.fillText('Woof!', 0, 620); for (let i = 0; i < 7; i++) c.fillRect(-250, 740 + i*82, 500 - (i % 3)*90, 22); c.restore(); }
  const print = new THREE.CanvasTexture(cv); print.colorSpace = THREE.SRGBColorSpace; print.anisotropy = 8;
  const foil = new THREE.MeshPhysicalMaterial({ map: print, roughness: .38, clearcoat: .5, clearcoatRoughness: .3 }), lining = new THREE.MeshPhysicalMaterial({ color: '#b9a48a', roughness: .5, side: THREE.BackSide });
  const H = PACK.h, rows = 44, cols = 40, wide = y => lerp(.50, PACK.w, ss(0, .09, y)) - .012*Math.sin(y*7), deep = y => lerp(lerp(.24, .34, ss(0, .14, y)), .20, ss(.35, H, y));
  for (const s of [1, -1]) {
    const g = new THREE.PlaneGeometry(1, 1, cols, rows), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i), v = uv.getY(i), a = (1 - u)*Math.PI, y = v*H, co = Math.cos(a), si = Math.sin(a), n = lerp(.62, .85, v), top = ss(.86, 1, v);
      const x = wide(y)/2*Math.sign(co)*Math.abs(co)**n*(1 - .004*si), crease = .010*Math.sin(y*23 + x*9 + s)*Math.sin(x*17 + y*5)*si + .006*Math.sin(x*60 + y*8)*top*si;
      p.setXYZ(i, s*x, y + top*.012*Math.sin(x*19 + s) + (v === 0 ? .003 : 0), s*(deep(y)/2*si**n + crease)); uv.setX(i, s > 0 ? clamp(x/wide(y) + .5, .002, .998)*.5 : .5 + clamp(x/wide(y) + .5, .002, .998)*.5);
    }
    g.computeVertexNormals(); pack.add(shade(new THREE.Mesh(g, foil)), new THREE.Mesh(g, lining));
  }
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: '#7a4a26', roughness: .95 })); fill.rotation.x = -Math.PI/2; fill.scale.set(PACK.w*.47, .10, 1); fill.position.y = H*.80; pack.add(fill);
  const base = new THREE.Mesh(new THREE.CircleGeometry(1, 32), foil); base.rotation.x = Math.PI/2; base.scale.set(.25, .12, 1); base.position.y = .004; pack.add(base);
  }
  // a full bowl: little round biscuits and bones in a heap
  {
    const P = (x, y) => new THREE.Vector2(x, y), a = KR, pill = new THREE.LatheGeometry([P(0, -.40), P(.55, -.52), P(.86, -.40), P(1, 0), P(.86, .40), P(.55, .52), P(.25, .36), P(0, .32)].map(v => v.multiplyScalar(a*1.08)), 14);
    const s = new THREE.Shape(), L = a*.78, k = a*.50; s.moveTo(-L, -k*.6); s.lineTo(L, -k*.6); s.absarc(L + k*.2, -k*.75, k, Math.PI*1.1, Math.PI*2.3, false); s.absarc(L + k*.2, k*.75, k, -Math.PI*.3, Math.PI*.9, false); s.lineTo(-L, k*.6); s.absarc(-L - k*.2, k*.75, k, Math.PI*.1, Math.PI*1.3, false); s.absarc(-L - k*.2, -k*.75, k, Math.PI*.7, Math.PI*1.9, false);
    const bone = new THREE.ExtrudeGeometry(s, { depth: a*.45, bevelEnabled: true, bevelSize: a*.12, bevelThickness: a*.16, bevelSegments: 2, curveSegments: 6 }); bone.translate(0, 0, -a*.22);
    const col = new THREE.Color(), tones = ['#9a5f2f', '#a86a34', '#8a5128', '#b4763c', '#94502c'];
    const spots = [], q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4();
    let seed = 11; const rn = () => (seed = seed*16807 % 2147483647)/2147483647;
    for (let l = 0; l < 6; l++) { const y = low + .045 + l*.036, R = Math.min(.33, lerp(r0, r1, (y - low)/(rim - low)) - .045)*(l < 4 ? 1 : l < 5 ? .80 : .46), n = Math.round(R*R*230); for (let i = 0; i < n; i++) { const r = R*Math.sqrt((i + .5)/n), a = i*2.39996 + l; spots.push(V(Math.cos(a)*r + (rn() - .5)*.02, y + (rn() - .5)*.018, Math.sin(a)*r + (rn() - .5)*.02)); } }
    // the lowest pieces fall first. each knows where it ends up, so the heap is always the same good heap
    const bits = [], many = [pill, bone].map((g, j) => {
      const mine = spots.map((p, i) => [p, i]).filter(([, i]) => i % 3 === 2 ? j : !j), m = shade(new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .82, color: '#ffffff' }), mine.length)); m.frustumCulled = false; m.userData.many = true;
      mine.forEach(([p, i], n) => { bits.push({ m, n, p, rank: i/spots.length, q: q.setFromEuler(e.set(rn()*1.4 - .7 + (j ? Math.PI/2 : 0), rn()*6.3, rn()*1.4 - .7)).clone(), at: START + POUR*(i + rn()*6)/spots.length, dx: rn() - .5, dz: rn() - .5, axis: V(rn() - .5, rn() - .5, rn() - .5).normalize() }); m.setColorAt(n, col.set(tones[(n*7 + j) % 5])); }); foodBowl.add(m); return m;
    });
    let was0 = 1; const FALL = .40, one = V(), at = V(), turn = new THREE.Quaternion(), MOUTH = V(.02, .74, 0);
    /* t: seconds since the packet was picked up, 99 when the bowl is full. left: how much is still there of what was in it before */
    const lay = (t, left) => { for (const b of bits) {
      const u = (t - b.at)/FALL, k = clamp(u), hop = u > 1 && u < 1.7 ? Math.sin((u - 1)/.7*Math.PI)*.022 : 0, old = u < 0; let size = u < 0 ? left : 1; at.copy(b.p); turn.copy(b.q);
      if (b.rank > (u < 0 && t < 90 ? was0 : food.level)) size = 0; else if (old) at.y -= (1 - left)*.10; else if (u < 1.7) { at.set(lerp(MOUTH.x + b.dx*.13, b.p.x, k), lerp(MOUTH.y + b.dz*.05, b.p.y, k*k) + hop, lerp(b.dz*.20, b.p.z, k)); turn.premultiply(q.setFromAxisAngle(b.axis, (1 - k)*7)); }
      b.m.setMatrixAt(b.n, m4.compose(at, turn, one.setScalar(Math.max(1e-4, size))));
    } for (const m of many) m.instanceMatrix.needsUpdate = true; };
    const smooth = (a, b, x) => ss(a, b, x), pose = t => {           // up, over the bowl, tipped, shaken, and back to its place
      const up = smooth(0, .75, t)*(1 - smooth(END, END + .9, t)), tip = smooth(.45, START, t)*(1 - smooth(END - .15, END + .55, t)), busy = smooth(START - .1, START + .15, t)*(1 - smooth(END - .4, END - .1, t));
      pack.position.set(lerp(PACKET.x, FOOD.x - 1.19, up), 1.33*up + Math.sin(t*21)*.022*busy, lerp(PACKET.z, FOOD.z, up)); pack.rotation.set(0, .30*(1 - up), -2.05*tip + Math.sin(t*17)*.05*busy); packShade.material.opacity = .55*(1 - up*.85);
    };
    /* level: how full the bowl is, from 0 to 1 */
    const food = { t: 99, level: 1, face(k) { pack.scale.x = 1.22*k; },          // the other way round the print still reads from left to right
      get busy() { return this.t < END + .95; },
      empty() { this.t = 98; this.level = 0; lay(99, 1); }, eat(k) { this.level = Math.max(0, this.level - k); if (this.level < .02) this.level = 0; lay(99, 1); },
      pour() { if (this.busy) return false; this.t = 0; was0 = this.level || -1; this.level = 1; return true; },
      tick(dt) { if (!this.busy) return false; this.t += dt; pose(this.busy ? this.t : 0); lay(this.busy ? this.t : 99, was0 > 0 ? 1 - smooth(.1, .7, this.t) : 0); return true; } };
    pose(0); lay(99, 1); return food;
  }
}

/* ------------------------------------------------------------------ the balls */
/* light from the upper left, falling off round the ball: the far side and the underside go into shade, whichever way it has rolled */
const round = (m, mat) => { mat.onBeforeCompile = s => { s.uniforms.uL = { value: LIGHT }; s.fragmentShader = 'uniform vec3 uL;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix); float lit = smoothstep(-.70, .85, dot(wn, uL)); outgoingLight *= mix(vec3(.24, .26, .34), vec3(1.05), lit); outgoingLight += diffuseColor.rgb*vec3(.10, .085, .065)*smoothstep(-.1, -1., wn.y);
    #include <opaque_fragment>`); }; return m; };
export const BALL_R = .17, FOOT_R = .54;
export function tennisBall() {
  const W = 512, H = 256, cv = document.createElement('canvas'), bp = document.createElement('canvas'); cv.width = bp.width = W; cv.height = bp.height = H;
  const g = cv.getContext('2d'), gb = bp.getContext('2d'), im = g.createImageData(W, H), ib = gb.createImageData(W, H), seam = [];
  for (let k = 0; k < 220; k++) { const t = k/220*Math.PI*2; seam.push([.75*Math.cos(t) + .25*Math.cos(3*t), .75*Math.sin(t) - .25*Math.sin(3*t), 2*Math.sqrt(.75*.25)*Math.sin(2*t)]); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = x/W*Math.PI*2, b = y/H*Math.PI, X = -Math.cos(a)*Math.sin(b), Y = Math.cos(b), Z = Math.sin(a)*Math.sin(b);
    let m = -1; for (const q of seam) { const d = q[0]*X + q[1]*Y + q[2]*Z; if (d > m) m = d; }
    const d = Math.acos(Math.min(1, m)), line = ss(.085, .055, d), n = Math.random(), worn = cloud(X*3 + 9, Y*3 + Z*2 + 9), fuzz = (.70 + .30*n)*(.80 + .36*worn), k = (y*W + x)*4;
    im.data[k] = lerp(194*fuzz, 214*(.8 + .3*worn), line); im.data[k+1] = lerp(206*fuzz, 212*(.8 + .3*worn), line); im.data[k+2] = lerp(62*fuzz, 196*(.8 + .3*worn), line); im.data[k+3] = 255;
    ib.data[k] = ib.data[k+1] = ib.data[k+2] = lerp(150 + 105*n, 70, line); ib.data[k+3] = 255;
  }
  g.putImageData(im, 0, 0); gb.putImageData(ib, 0, 0);
  const map = new THREE.CanvasTexture(cv), bump = new THREE.CanvasTexture(bp); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const felt = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: 1 }), m = new THREE.Mesh(new THREE.SphereGeometry(BALL_R*.955, 48, 28), felt); m.castShadow = m.receiveShadow = true;
  // a coat of short fuzz: thin layers with fewer hairs the further out they are
  const S = 256, f = document.createElement('canvas'); f.width = f.height = S; const cf = f.getContext('2d'), id = cf.createImageData(S, S); for (let i = 0; i < S*S; i++) { const v = Math.random()*255; id.data.set([v, v, v, 255], i*4); } cf.putImageData(id, 0, 0);
  const hair = new THREE.CanvasTexture(f); hair.wrapS = hair.wrapT = THREE.RepeatWrapping; hair.repeat.set(1.6, .8);
  for (let i = 1; i <= 12; i++) { const h = new THREE.Mesh(m.geometry, new THREE.MeshPhysicalMaterial({ map, alphaMap: hair, alphaTest: .30 + i*.050, roughness: 1, color: new THREE.Color().setScalar(.82 + i*.03) })); h.scale.setScalar(1 + i*.0072); h.receiveShadow = true; m.add(h); }
  return round(m, felt);
}
export function football() {
  // a classic ball: every point belongs to the nearest of 12 black and 20 white panels
  const g = (1 + Math.sqrt(5))/2, ico = [], faces = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) ico.push([0, a, b], [a, b, 0], [b, 0, a]);
  const len = Math.hypot(1, g), P = ico.map(q => q.map(c => c/len)), dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (dot(P[i], P[j]) > .4 && dot(P[j], P[k]) > .4 && dot(P[i], P[k]) > .4) {
    const c = [0, 1, 2].map(n => P[i][n] + P[j][n] + P[k][n]), l = Math.hypot(...c); faces.push(c.map(n => n/l)); }
  // how far a direction is from the nearest seam, and whether its panel is black
  const panel = n => { let one = -9, two = -9, black = 0;
    for (const c of P) { const v = dot(n, c)/.9393; if (v > one) { two = one; one = v; black = 1; } else if (v > two) two = v; }
    for (const c of faces) { const v = dot(n, c)/.9150; if (v > one) { two = one; one = v; black = 0; } else if (v > two) two = v; }
    return [one - two, black]; };
  const W = 1536, H = 768, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), im = cx.createImageData(W, H), all = [...P.map(c => [c, .9393, 1]), ...faces.map(c => [c, .9150, 0])];
  // everything about one point: how far the seam is, which panel it is, and where along the seam
  const spotOn = n => { let one = -9, two = -9, a = 0, b = 0; for (let i = 0; i < 32; i++) { const v = dot(n, all[i][0])/all[i][1]; if (v > one) { two = one; b = a; one = v; a = i; } else if (v > two) { two = v; b = i; } } const A = all[a][0], B = all[b][0], c = [A[1]*B[2] - A[2]*B[1], A[2]*B[0] - A[0]*B[2], A[0]*B[1] - A[1]*B[0]], l = Math.hypot(...c) || 1; return [one - two, a, dot(n, c)/l]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = x/W*Math.PI*2, b = y/H*Math.PI, n = [-Math.cos(a)*Math.sin(b), Math.cos(b), Math.sin(a)*Math.sin(b)], [d, id, along] = spotOn(n), black = all[id][2], k = (y*W + x)*4;
    const X = n[0]*3 + 9, Y = n[1]*3 + n[2]*2.3 + 19, Z = n[2]*3 - n[0]*1.7 + 29, soft = cloud(X + Z*.5, Y), dirt = ss(.52, .80, cloud(X*1.6 + 7, Y*1.6 + Z*.8))*.55, rub = ss(.80, .90, noise(X*2.2 + Z, Y*13))*ss(.45, .62, cloud(Z*1.4, X*1.4 + 3)), grain = (Math.random() - .5)*7;
    const deep = ss(.030, .004, d), near = ss(.12, .02, d), stitch = ss(.018, .026, d)*ss(.052, .042, d)*ss(.05, .45, Math.sin(along*150)), own = 1 + (hash(id, 3) - .5)*.07; let c = black ? [33, 33, 36] : [232, 229, 220];
    c = c.map((q, i) => { let o = q*own*(.93 + .14*soft); o = black ? lerp(o, 92, rub*.55) : lerp(o, [118, 104, 78][i], dirt*.75); o = lerp(o, black ? o : [120, 116, 108][i], black ? 0 : rub*.45); o *= 1 - .22*near; o = lerp(o, black ? 74 : [176, 170, 156][i], stitch*.7); return lerp(o, black ? 7 : [58, 52, 44][i], deep) + grain; });          // used leather: mud rubbed in, scuffs, thread along the seams
    im.data[k] = clamp(c[0], 0, 255); im.data[k+1] = clamp(c[1], 0, 255); im.data[k+2] = clamp(c[2], 0, 255); im.data[k+3] = 255;
  }
  cx.putImageData(im, 0, 0); const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // the panels really bulge out and the seams lie deeper, in the shape itself
  const geo = new THREE.SphereGeometry(1, 176, 112), p = geo.attributes.position, nor = geo.attributes.normal, high = n => { const d = panel(n)[0]; return FOOT_R*(.962 + .038*(1 - (1 - Math.min(1, d/.12))**2.6)); };
  const v = V(), e1 = V(), e2 = V(), A = V(), B = V(), C = V(), at = (o, d) => { o.copy(d).normalize(); return o.multiplyScalar(high([o.x, o.y, o.z])); }, E = .012;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); e1.set(Math.abs(v.y) > .9 ? 1 : 0, Math.abs(v.y) > .9 ? 0 : 1, 0).cross(v).normalize(); e2.crossVectors(v, e1);
    at(A, C.copy(v).addScaledVector(e1, E)).sub(at(B, C.copy(v).addScaledVector(e1, -E))); const du = A.clone(); at(A, C.copy(v).addScaledVector(e2, E)).sub(at(B, C.copy(v).addScaledVector(e2, -E)));
    du.cross(A).normalize(); nor.setXYZ(i, du.x, du.y, du.z); at(A, v); p.setXYZ(i, A.x, A.y, A.z);
  }
  const leather = grow(256, 256, (u, v) => { let d = 9; const X = u*52, Y = v*52; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = Math.floor(X) + i, b = Math.floor(Y) + j, A = (a + 52) % 52, B = (b + 52) % 52; d = Math.min(d, Math.hypot(a + hash(A, B) - X, b + hash(B, A + 7) - Y)); } return [[0, 0, 0], clamp(1 - d)]; }).bumpMap; leather.repeat.set(6, 3);
  const mat = new THREE.MeshPhysicalMaterial({ map, roughness: .58, clearcoat: .16, clearcoatRoughness: .42, envMapIntensity: .8, bumpMap: leather, bumpScale: 1.5 });
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return round(m, mat);
}
export const under = r => { const g = new THREE.Group(); touch(g, r*1.5, r*1.5, .5, true); return g; };

/* ------------------------------------------------------------------ the goal: a white frame with a real, soft net. its own axes: x along the bar, y up, z into the net */
export const GOAL = { w: 3.0, h: 2.05, top: .72, deep: 1.55 };
export function goalWithNet(goal) {
  const { w, h, top, deep } = GOAL, marks = `float low = smoothstep(.42, .0, vG.y + (fb(vG*vec3(7., 3., 7.)) - .5)*.45); c = mix(c, vec3(.235, .215, .125)*(.7 + .6*n3(vG*40.)), low*.50); c *= .86 + .22*fb(vG*3.); float hit = smoothstep(.70, .76, .75*fb(vG*vec3(9., 5., 9.) + 11.) + .25*n3(vG*70.)); c = mix(c, vec3(.27, .25, .235), hit*.62);`,          // mud and grass at the bottom, knocks and scratches from many games
    paint = grow(256, 256, (u, v) => { const k = .92 + .08*cloud(u*4, v*4, 4, 4), peel = noise(u*40, v*40, 40, 40); return [[238*k, 238*k, 232*k], .5 + .12*cloud(u*30, v*30, 30, 30) + .05*peel, .34 + .22*cloud(u*7, v*7, 7, 7)]; }, { bumpScale: .7, clearcoat: .35, clearcoatRoughness: .35 }), steel = grow(128, 128, (u, v) => { const k = .72 + .28*cloud(u*6, v*6, 6, 6), t = noise(u*5, v*60, 5, 60); return [[178*k, 182*k, 184*k], .5 + .1*t, .38 + .3*cloud(u*9, v*9, 9, 9)]; }, { metalness: .75, bumpScale: .5 });
  const rods = new Map(), bar = (a, b, r, mat) => { const A = V(...a), B = V(...b), L = A.distanceTo(B), g = new THREE.CapsuleGeometry(r, L, 8, 28), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i)*1.4 + A.x); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize())).translate((A.x + B.x)/2, (A.y + B.y)/2, (A.z + B.z)/2); if (!rods.has(mat)) rods.set(mat, aged(mat, marks.replaceAll('vG', 'vO'))); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; goal.add(m); };
  const X = w/2, R = .068, r = .030;
  for (const s of [-1, 1]) { bar([s*X, R, 0], [s*X, h, 0], R, paint); bar([s*X, h, 0], [s*X, h - .02, top], r, steel); bar([s*X, h - .02, top], [s*X, r, deep], r, steel); bar([s*X, r, 0], [s*X, r, deep], r, steel); }
  bar([-X, h, 0], [X, h, 0], R, paint); bar([-X, r, deep], [X, r, deep], r, steel); bar([-X, h - .02, top], [X, h - .02, top], r*.8, steel);
  // sleeves where the tubes meet, bolts through them, and the little hooks that hold the net
  for (const s of [-1, 1]) { const ring = (y, len, ry) => { const m = add(new THREE.CylinderGeometry(R*1.10, R*1.10, len, 28), paint, goal, s*X, y, 0); if (ry) { m.rotation.z = Math.PI/2; m.position.x = s*(X - .16); } }; ring(h - .16, .14); ring(h, .14, true); ring(.05, .06); const foot = add(new RoundedBoxGeometry(.24, .022, .26, 2, .008), steel, goal, s*X, .012, .02); foot.receiveShadow = true;
    for (const [y, dx] of [[h - .16, 0], [h, .16]]) { const b = add(new THREE.CylinderGeometry(.018, .018, .02, 6), steel, goal, s*(X - dx), y, -R*1.10); b.rotation.x = Math.PI/2; } }
  { const at = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1); for (let x = -X + .1; x < X; x += .205) at.push([x, h - .035, .062, 0]); for (let y = .15; y < h - .1; y += .205) for (const s of [-1, 1]) at.push([s*X, y, .068, 1]); const m = new THREE.InstancedMesh(new THREE.TorusGeometry(.019, .006, 6, 14), new THREE.MeshStandardMaterial({ color: '#d8d6cf', roughness: .5 }), at.length); at.forEach(([x, y, z, k], i) => m.setMatrixAt(i, m4.compose(V(x, y, z), q.setFromAxisAngle(V(k ? 1 : 0, k ? 0 : 1, 0), Math.PI/2), one))); m.userData.many = true; m.castShadow = true; goal.add(m); }
  // the net: real cords, knotted where they cross, hanging a little loose
  const cord = aged(new THREE.MeshPhysicalMaterial({ color: '#ece8dc', roughness: .95, sheen: .4, sheenRoughness: .6 }), `float lay = sin((vO.x + vO.y*1.3 + vO.z*.9)*250.); c *= .84 + .16*lay; c *= .74 + .42*fb(vO*5.); c = mix(c, vec3(.34, .32, .20), smoothstep(.55, .0, vO.y + (fb(vO*6.) - .5)*.4)*.42);`), CELL = .205, thick = .0115, SIDES = 6, P = V(), Q = V(), T = V(), N = V(), B = V();
  const sheet = (f, su, sv) => {
    const pos = [], nor = [], pin = [], idx = [];
    for (const way of [-1, 1]) for (let c = way < 0 ? 0 : -sv; c < (way < 0 ? su + sv : su); c += CELL) {          // slanted lines a = c + way*b across the sheet
      const line = []; for (let k = 0; k*CELL/6 <= sv + 1e-6; k++) { const b = Math.min(sv, k*CELL/6), a = c + way*b; if (a >= -1e-6 && a <= su + 1e-6) line.push([a/su, b/sv, k]); } if (line.length < 2) continue;
      const base = pos.length/3; line.forEach(([u, v, k], i) => {
        f(u, v, P); const o = line[i ? i - 1 : 1]; f(o[0], o[1], Q); T.copy(P).sub(Q).multiplyScalar(i ? 1 : -1).normalize(); N.set(.31, .52, .80).cross(T).normalize(); B.crossVectors(T, N);
        const near = k % 3 === 0 ? 2.05 : 1, q = thick*near*(1 + .10*Math.sin(k*2.1 + c*9));
        for (let n = 0; n < SIDES; n++) { const g = n/SIDES*Math.PI*2, cx = Math.cos(g), sy = Math.sin(g), a = N.x*cx + B.x*sy, b = N.y*cx + B.y*sy, d = N.z*cx + B.z*sy; pos.push(P.x + a*q, P.y + b*q, P.z + d*q); nor.push(a, b, d); pin.push(Math.min(1, 16*u*(1 - u)*v*(1 - v)*1.4)); }
        if (i) for (let n = 0; n < SIDES; n++) { const a = base + (i - 1)*SIDES + n, b = base + (i - 1)*SIDES + (n + 1) % SIDES; idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
      });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, cord); m.castShadow = m.receiveShadow = true; m.userData.many = true; m.userData.rest = g.attributes.position.array.slice(); m.userData.pin = Float32Array.from(pin); goal.add(m); return m;
  };
  const sag = (u, v) => (.17*Math.sin(u*Math.PI) + .035*Math.sin(u*9 + 1)*Math.sin(u*Math.PI))*Math.sin(Math.pow(v, .72)*Math.PI);          // it hangs by its own weight, never quite even
  const nets = [
    sheet((u, v, q) => q.set((u - .5)*w, v*(h - .02) + .02, lerp(deep, top, v) + sag(u, v)), w, Math.hypot(h, deep - top)),
    sheet((u, v, q) => q.set((u - .5)*w, h - .01 - sag(u, v)*.8, v*top), w, top),
    ...[-1, 1].map(s => sheet((u, v, q) => q.set(s*(w/2 + sag(u, v)*.5), v*(h - .02) + .02, u*lerp(deep, top, v)), (deep + top)/2, h)),
  ];
{ // soft shade on the floor below the frame
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), size = GOAL.w + 1, S = 256/size, L = .5*S, T = (size - GOAL.deep)/2*S;
  c.lineJoin = 'round'; for (let k = 1; k <= 14; k++) { c.strokeStyle = 'rgba(24,38,64,.034)'; c.lineWidth = k*2.6; c.strokeRect(L, T, GOAL.w*S, GOAL.deep*S); } c.fillStyle = 'rgba(24,38,64,.10)'; c.fillRect(L, T, GOAL.w*S, GOAL.deep*S);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); m.rotation.x = Math.PI/2; m.material.side = THREE.DoubleSide; m.position.set(0, .004, GOAL.deep/2); m.renderOrder = 0; goal.add(m);
}
  return nets;
}
/* the net gives where the ball lands in it, then swings back and settles */
export function sway(nets, hit, force, t) {
  const done = t > 2.2, k = force*Math.exp(-t*2.4)*Math.cos(t*11), wave = force*.12*Math.exp(-t*2)*Math.sin(t*17);
  nets.forEach((m, n) => {
    const a = m.geometry.attributes.position, r = m.userData.rest, pin = m.userData.pin; a.needsUpdate = true;
    if (done) { a.array.set(r); return; }
    for (let i = 0; i < a.count; i++) {
      const x = r[i*3], y = r[i*3+1], z = r[i*3+2], d2 = (x - hit.x)**2 + (y - hit.y)**2 + (z - hit.z)**2, b = (k*Math.exp(-d2/.24) + wave*Math.sin(x*6 + y*5))*pin[i];
      if (n === 0) a.setXYZ(i, x, y + b*.25, z + b); else if (n === 1) a.setXYZ(i, x, y + b, z); else a.setXYZ(i, x + (n === 2 ? -b : b), y, z);
    }
  });
  return !done;
}
