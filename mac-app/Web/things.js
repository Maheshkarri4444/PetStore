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
  const cv = document.createElement('canvas'), bp = document.createElement('canvas'); cv.width = bp.width = W; cv.height = bp.height = H; const c = cv.getContext('2d'), b = bp.getContext('2d'), im = c.createImageData(W, H), ib = b.createImageData(W, H);
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k += 4) { const [col, high] = f(x/W, y/H); im.data[k] = col[0]; im.data[k + 1] = col[1]; im.data[k + 2] = col[2]; ib.data[k] = ib.data[k + 1] = ib.data[k + 2] = high*255; im.data[k + 3] = ib.data[k + 3] = 255; }
  c.putImageData(im, 0, 0); b.putImageData(ib, 0, 0); const map = new THREE.CanvasTexture(cv), bump = new THREE.CanvasTexture(bp); map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bump]) { if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; }
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 2, roughness: .75, ...o });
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
const walls = wood('#9a6535', '#e6bd86', 8, { lap: true, bumpScale: 4 }), plank = wood('#8f5c30', '#dcab70', 4, { seed: 40, tint: .10, roughness: .5, clearcoat: .25, clearcoatRoughness: .45 }), beam = wood('#8b5a2f', '#d6a468', 1, { seed: 60, tint: 0, roughness: .55, clearcoat: .2, clearcoatRoughness: .5 });
const trim = (() => { const p = rgb('#efe9dc'); return grow(256, 256, (u, v) => { const g = noise(u*5, v*130, 5, 130), n = cloud(u*4, v*4, 4, 4), k = .94 + .025*g + .06*n; return [p.map(c => c*k), .5 + .08*g]; }, { roughness: .55, bumpScale: .8, clearcoat: .12, clearcoatRoughness: .5 }); })();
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
  const front = gable(); front.holes.push(arch(r, .001));
  add(spread(new THREE.ExtrudeGeometry(front, { depth: T, bevelEnabled: false, curveSegments: 40 }), .5), walls, den, 0, 0, d/2 - T);
  add(spread(new THREE.ExtrudeGeometry(gable(), { depth: T, bevelEnabled: false }), .5), walls, den, 0, 0, -d/2);
  for (const s of [-1, 1]) add(spread(new THREE.BoxGeometry(T, eave, d - .01), .5), walls, den, s*(X - T/2), eave/2, 0);
  for (const s of [-1, 1]) for (const e of [-1, 1]) add(spread(new RoundedBoxGeometry(.14, eave, .14, 2, .012), .7), trim, den, s*(X - .035), eave/2, e*(d/2 - .035));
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
  add(new THREE.ExtrudeGeometry(rim, { depth: .05, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 4 }), trim, den, 0, 0, d/2 - .01);
  // roof: hand split shingles, each with its own colour, width and tilt
  const slope = Math.atan2(peak - eave, X), long = Math.hypot(X, peak - eave) + .34, rows = 9, deep = d + .5, q = long/rows, reds = ['#94402f', '#7f3327', '#a34c38', '#8a3a2c', '#702b22', '#9b4534', '#ad5a42'];
  const shake = wood('#a08b80', '#ffffff', 1, { seed: 90, tint: 0, roughness: .86, bumpScale: 4 }), under = new THREE.MeshPhysicalMaterial({ color: '#3b2018', roughness: .9 }), many = [], o3 = new THREE.Object3D(), col = new THREE.Color();
  let seed = 23; const rn = () => (seed = seed*16807 % 2147483647)/2147483647;
  for (const s of [-1, 1]) {
    const side = new THREE.Group(); side.position.set(0, peak + .05, 0); side.rotation.z = -s*slope; den.add(side); add(new THREE.BoxGeometry(long - .05, .045, deep - .06), under, side, s*(long/2 - .02), 0, 0);
    many.length = 0; for (let i = 0; i < rows; i++) for (let z = -deep/2 - rn()*.12; z < deep/2;) { const w0 = .19 + rn()*.17, a = Math.max(z, -deep/2), b = Math.min(z + w0, deep/2); z += w0; if (b - a > .05) many.push([i, a, b, rn(), rn(), rn()]); }
    const m = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 1, .02), shake, many.length); m.castShadow = m.receiveShadow = true; m.userData.many = true; side.add(m);
    many.forEach(([i, a, b, r1, r2, r3], n) => { o3.position.set(s*((i + .5)*q + .03 + (r1 - .5)*.035), .052 + r2*.010, (a + b)/2); o3.scale.set(q + .13, .042 + r3*.018, b - a - .012); o3.rotation.set((r2 - .5)*.03, (r1 - .5)*.03, s*.105); o3.updateMatrix(); m.setMatrixAt(n, o3.matrix); m.setColorAt(n, col.set(reds[Math.floor(r3*7)]).multiplyScalar(.86 + .3*r1)); });
    // the white boards along the gable
    for (const e of [-1, 1]) add(spread(new RoundedBoxGeometry(long - .02, .13, .05, 2, .010), .7), trim, side, s*(long/2 - .02), -.045, e*(deep/2 - .045));
  }
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { const m = add(new RoundedBoxGeometry(.24, .035, deep/11 + .07, 1, .01), shake.clone(), den, s*.095, peak + .125 + (i % 2)*.006, -deep/2 + (i + .5)*deep/11); m.rotation.set(-.05, 0, -s*slope); m.material.color.set(reds[(i*3 + (s > 0 ? 1 : 0)) % 7]); }
  // the board with its name, above the door
  const board = new THREE.Group(); board.position.set(0, 2.25, d/2 + .045); den.add(board); board.visible = false;
  const back = add(spread(new RoundedBoxGeometry(1.62, .43, .06, 3, .02), .7), trim, board), face = document.createElement('canvas'); face.width = 1024; face.height = 256; const ink = new THREE.CanvasTexture(face); ink.colorSpace = THREE.SRGBColorSpace; ink.anisotropy = 16;
  add(spread(new RoundedBoxGeometry(1.52, .335, .03, 3, .012), .7), plank, board, 0, 0, .028); const words = new THREE.Mesh(new THREE.PlaneGeometry(1.44, .36), new THREE.MeshBasicMaterial({ map: ink, transparent: true, depthWrite: false })); words.position.z = .0465; board.add(words); back.castShadow = true;
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.022, 14, 10), gloss('#d9b36a', { metalness: .8, roughness: .3 }), board, s*.70, .10, .045);
  den.userData.name = text => {
    board.visible = !!text; const c = face.getContext('2d'); c.clearRect(0, 0, 1024, 256); c.textAlign = 'center'; c.textBaseline = 'middle'; let size = 214; const font = () => { c.font = `800 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; }; font(); while (size > 60 && c.measureText(text).width > 890) { size -= 4; font(); }
    c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = '#4a2410'; c.strokeText(text, 512, 140); c.fillStyle = '#ffffff'; c.fillText(text, 512, 135); ink.needsUpdate = true;
  };
  den.userData.words = words;
  // its bed: a soft ring with a cushion
  const fleece = wool('#b9a78f', '#f3e9d8', 40), cover = wool('#6d7f92', '#a9b8c6', 60, { sheenColor: '#dfe9f4' });
  const ring = new THREE.TorusGeometry(.78, .19, 22, 72), rp = ring.attributes.position, ruv = ring.attributes.uv; for (let i = 0; i < rp.count; i++) { const k = 1 + .05*Math.sin(Math.atan2(rp.getY(i), rp.getX(i))*14); rp.setXYZ(i, rp.getX(i), rp.getY(i), rp.getZ(i)*k); ruv.setXY(i, ruv.getX(i)*5, ruv.getY(i)*1.3); } ring.computeVertexNormals();
  const soft = add(ring, fleece, den, 0, .16, .05); soft.rotation.x = -Math.PI/2; soft.scale.set(1.12, 1, .95);
  const pad = add(new THREE.SphereGeometry(.80, 48, 20, 0, Math.PI*2, 0, Math.PI/2), cover, den, 0, .05, .05); pad.scale.set(1.08, .20, .96);
  touch(den, w, d, .62);
}

/* ------------------------------------------------------------------ three steps, each one higher by the same amount */
export const STEP = .60, GAP = 1.62, TABLE = { w: 1.42, d: 1.2, th: .13 };
export function steps(to, turn) {
  const carpet = wool('#8d8577', '#d9cfbd', 46);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), top = STEP*(i + 1), W = 1.42, D = 1.2, th = .13; g.position.x = (i - 1)*GAP; g.rotation.y = Math.PI/2 + turn; to.add(g);      // x across, z the way up
    add(spread(new RoundedBoxGeometry(W, th - .03, D, 3, .018), .5), plank, g, 0, top - (th - .03)/2 - .03, 0);
    add(spread(new RoundedBoxGeometry(W - .14, .05, D - .14, 4, .022), .9), carpet, g, 0, top - .024, 0);
    const tall = top - th, up = (w, h) => { const b = spread(new RoundedBoxGeometry(w, h, w, 2, .010), .6), uv = b.attributes.uv; for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getY(n), uv.getX(n)); return b; };          // the grain runs along the leg
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(up(.105, tall), beam, g, x*(W/2 - .12), tall/2, z*(D/2 - .12));
    for (const z of [-1, 1]) add(spread(new RoundedBoxGeometry(W - .3, .10, .045, 2, .008), .6), beam, g, 0, tall - .05, z*(D/2 - .12)); for (const x of [-1, 1]) add(spread(new RoundedBoxGeometry(.045, .10, D - .3, 2, .008), .6), beam, g, x*(W/2 - .12), tall - .05, 0);
    if (i) { for (const z of [-1, 1]) add(spread(new RoundedBoxGeometry(W - .3, .06, .04, 2, .008), .6), beam, g, 0, tall*.36, z*(D/2 - .12)); for (const x of [-1, 1]) add(spread(new RoundedBoxGeometry(.04, .06, D - .3, 2, .008), .6), beam, g, x*(W/2 - .12), tall*.44, 0); }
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
    const d = Math.acos(Math.min(1, m)), line = ss(.085, .055, d), n = Math.random(), fuzz = .82 + .22*n, k = (y*W + x)*4;
    im.data[k] = lerp(188*fuzz, 226, line); im.data[k+1] = lerp(208*fuzz, 226, line); im.data[k+2] = lerp(44*fuzz, 212, line); im.data[k+3] = 255;
    ib.data[k] = ib.data[k+1] = ib.data[k+2] = lerp(150 + 105*n, 70, line); ib.data[k+3] = 255;
  }
  g.putImageData(im, 0, 0); gb.putImageData(ib, 0, 0);
  const map = new THREE.CanvasTexture(cv), bump = new THREE.CanvasTexture(bp); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const felt = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: 1 }), m = new THREE.Mesh(new THREE.SphereGeometry(BALL_R*.955, 48, 28), felt); m.castShadow = m.receiveShadow = true;
  // a coat of short fuzz: thin layers with fewer hairs the further out they are
  const S = 256, f = document.createElement('canvas'); f.width = f.height = S; const cf = f.getContext('2d'), id = cf.createImageData(S, S); for (let i = 0; i < S*S; i++) { const v = Math.random()*255; id.data.set([v, v, v, 255], i*4); } cf.putImageData(id, 0, 0);
  const hair = new THREE.CanvasTexture(f); hair.wrapS = hair.wrapT = THREE.RepeatWrapping; hair.repeat.set(1.6, .8);
  for (let i = 1; i <= 10; i++) { const h = new THREE.Mesh(m.geometry, new THREE.MeshPhysicalMaterial({ map, alphaMap: hair, alphaTest: .30 + i*.055, roughness: 1, color: new THREE.Color().setScalar(.82 + i*.03) })); h.scale.setScalar(1 + i*.0062); h.receiveShadow = true; m.add(h); }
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
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), im = cx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = x/W*Math.PI*2, b = y/H*Math.PI, [d, black] = panel([-Math.cos(a)*Math.sin(b), Math.cos(b), Math.sin(a)*Math.sin(b)]), k = (y*W + x)*4;
    const deep = ss(.034, .004, d), base = black ? 24 : 236, grain = (Math.random() - .5)*4;          // it gets dark down in the seams
    im.data[k] = lerp(base, black ? 8 : 74, deep) + grain; im.data[k+1] = lerp(base, black ? 8 : 74, deep) + grain; im.data[k+2] = lerp(base + (black ? 5 : -3), black ? 10 : 80, deep) + grain; im.data[k+3] = 255;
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
  const leather = grow(256, 256, (u, v) => { let d = 9; const X = u*52, Y = v*52; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = Math.floor(X) + i, b = Math.floor(Y) + j, A = (a + 52) % 52, B = (b + 52) % 52; d = Math.min(d, Math.hypot(a + hash(A, B) - X, b + hash(B, A + 7) - Y)); } return [[0, 0, 0], clamp(1 - d)]; }).bumpMap; leather.repeat.set(4, 2);
  const mat = new THREE.MeshPhysicalMaterial({ map, roughness: .46, clearcoat: .35, clearcoatRoughness: .28, envMapIntensity: .8, bumpMap: leather, bumpScale: .9 });
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return round(m, mat);
}
export const under = r => { const g = new THREE.Group(); touch(g, r*1.5, r*1.5, .5, true); return g; };

/* ------------------------------------------------------------------ the goal: a white frame with a real, soft net. its own axes: x along the bar, y up, z into the net */
export const GOAL = { w: 3.0, h: 2.05, top: .72, deep: 1.55 };
export function goalWithNet(goal) {
  const { w, h, top, deep } = GOAL, paint = grow(128, 128, (u, v) => { const k = .93 + .07*cloud(u*4, v*4, 4, 4); return [[244*k, 245*k, 243*k], cloud(u*16, v*16, 16, 16)]; }, { roughness: .38, bumpScale: .4, clearcoat: .5, clearcoatRoughness: .25 }), steel = new THREE.MeshPhysicalMaterial({ color: '#c9ced2', metalness: .85, roughness: .38 });
  const bar = (a, b, r, mat) => { const A = V(...a), B = V(...b), m = new THREE.Mesh(new THREE.CapsuleGeometry(r, A.distanceTo(B), 8, 24), mat); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = m.receiveShadow = true; goal.add(m); };
  const X = w/2, R = .068, r = .030;
  for (const s of [-1, 1]) { bar([s*X, R, 0], [s*X, h, 0], R, paint); bar([s*X, h, 0], [s*X, h - .02, top], r, steel); bar([s*X, h - .02, top], [s*X, r, deep], r, steel); bar([s*X, r, 0], [s*X, r, deep], r, steel); }
  bar([-X, h, 0], [X, h, 0], R, paint); bar([-X, r, deep], [X, r, deep], r, steel); bar([-X, h - .02, top], [X, h - .02, top], r*.8, steel);
  // the net: real cords, knotted where they cross, hanging a little loose
  const cord = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: .92 }), CELL = .205, thick = .0135, SIDES = 6, P = V(), Q = V(), T = V(), N = V(), B = V();
  const sheet = (f, su, sv) => {
    const pos = [], nor = [], pin = [], idx = [];
    for (const way of [-1, 1]) for (let c = way < 0 ? 0 : -sv; c < (way < 0 ? su + sv : su); c += CELL) {          // slanted lines a = c + way*b across the sheet
      const line = []; for (let k = 0; k*CELL/6 <= sv + 1e-6; k++) { const b = Math.min(sv, k*CELL/6), a = c + way*b; if (a >= -1e-6 && a <= su + 1e-6) line.push([a/su, b/sv, k]); } if (line.length < 2) continue;
      const base = pos.length/3; line.forEach(([u, v, k], i) => {
        f(u, v, P); const o = line[i ? i - 1 : 1]; f(o[0], o[1], Q); T.copy(P).sub(Q).multiplyScalar(i ? 1 : -1).normalize(); N.set(.31, .52, .80).cross(T).normalize(); B.crossVectors(T, N);
        const near = k % 3 === 0 ? 1.75 : 1, q = thick*near;
        for (let n = 0; n < SIDES; n++) { const g = n/SIDES*Math.PI*2, cx = Math.cos(g), sy = Math.sin(g), a = N.x*cx + B.x*sy, b = N.y*cx + B.y*sy, d = N.z*cx + B.z*sy; pos.push(P.x + a*q, P.y + b*q, P.z + d*q); nor.push(a, b, d); pin.push(Math.min(1, 16*u*(1 - u)*v*(1 - v)*1.4)); }
        if (i) for (let n = 0; n < SIDES; n++) { const a = base + (i - 1)*SIDES + n, b = base + (i - 1)*SIDES + (n + 1) % SIDES; idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
      });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, cord); m.castShadow = m.receiveShadow = true; m.userData.many = true; m.userData.rest = g.attributes.position.array.slice(); m.userData.pin = Float32Array.from(pin); goal.add(m); return m;
  };
  const sag = (u, v) => .13*Math.sin(u*Math.PI)*Math.sin(Math.pow(v, .8)*Math.PI);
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
