// Everything that stands on the base line: the same models the puppy plays with on its page, in the same sizes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const LIGHT = V(-.42, 1, .62).normalize();
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a)*t, ss = (a, b, x) => { const t = clamp((x - a)/(b - a)); return t*t*(3 - 2*t); };
const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: 1, clearcoatRoughness: .15, ...o });

// painted wood: boards with a groove between them and a little grain
const wood = (base, groove, boards, grain) => {
  const N = 512, cv = document.createElement('canvas'), bp = document.createElement('canvas'); cv.width = cv.height = bp.width = bp.height = N; const c = cv.getContext('2d'), b = bp.getContext('2d'), h = N/boards;
  c.fillStyle = base; c.fillRect(0, 0, N, N); b.fillStyle = '#aaa'; b.fillRect(0, 0, N, N);
  let s = 5; const rn = () => (s = s*16807 % 2147483647)/2147483647;
  for (let i = 0; i < boards; i++) {
    c.fillStyle = `rgba(${rn() < .5 ? '60,30,10' : '255,240,215'},${.02 + rn()*.06})`; c.fillRect(0, i*h, N, h);
    for (let k = 0; k < grain; k++) { const y = (i + .08 + rn()*.84)*h, a = rn()*N, l = 90 + rn()*300; for (const o of [0, -N]) { c.strokeStyle = `rgba(80,42,16,${.03 + rn()*.07})`; c.lineWidth = .6 + rn()*1.6; c.beginPath(); c.moveTo(a + o, y); c.bezierCurveTo(a + o + l*.3, y + rn()*5 - 2.5, a + o + l*.7, y + rn()*5 - 2.5, a + o + l, y); c.stroke(); } }
    c.fillStyle = groove; c.fillRect(0, i*h - 1.5, N, 3); b.fillStyle = '#222'; b.fillRect(0, i*h - 2.5, N, 5);
  }
  const map = new THREE.CanvasTexture(cv), bump = new THREE.CanvasTexture(bp); map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.5, roughness: .62, clearcoat: .25, clearcoatRoughness: .5 });
};
const walls = wood('#e9cda0', 'rgba(110,66,30,.55)', 8, 9), plank = wood('#d9a566', 'rgba(110,62,24,.35)', 3, 16);
const trim = gloss('#fdf8ee', { roughness: .5, clearcoat: .4 }), inside = new THREE.MeshBasicMaterial({ color: '#4a2f20', side: THREE.BackSide });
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
  for (const s of [-1, 1]) for (const e of [-1, 1]) add(new RoundedBoxGeometry(.13, eave, .13, 3, .03), trim, den, s*(X - .035), eave/2, e*(d/2 - .035));
  // a dim, warm inside
  const room = new THREE.Mesh(new THREE.ExtrudeGeometry(gable(), { depth: d - T*2 - .04, bevelEnabled: false }), inside); room.scale.set(.90, .92, 1); room.position.set(0, .008, -d/2 + T + .03); den.add(room);
  { // the shade gets deeper toward the top of the doorway
    const g = new THREE.ShapeGeometry(new THREE.Shape(arch(r).getPoints(40)), 1);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float h; void main(){ h = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying float h; void main(){ gl_FragColor = vec4(.045,.022,.012, mix(.05,.72,smoothstep(.25,1.95,h))); }` }));
    m.position.z = d/2 - T - .01; m.renderOrder = 3; den.add(m);
  }
  // frame round the door
  const rim = new THREE.Shape(arch(r + .10).getPoints(48)); rim.holes.push(new THREE.Path(arch(r - .015).getPoints(48)));
  add(new THREE.ExtrudeGeometry(rim, { depth: .05, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 4 }), trim, den, 0, 0, d/2 - .01);
  // roof: rows of overlapping boards
  const slope = Math.atan2(peak - eave, X), long = Math.hypot(X, peak - eave) + .34, rows = 6, deep = d + .5;
  const reds = ['#b8433b', '#c04b41', '#b23f39', '#bd4840', '#b5423a', '#c14d43'].map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .55, clearcoat: .35, clearcoatRoughness: .45 }));
  for (const s of [-1, 1]) {
    const side = new THREE.Group(); side.position.set(0, peak + .05, 0); side.rotation.z = -s*slope; den.add(side);
    add(new THREE.BoxGeometry(long - .04, .05, deep - .08), reds[2], side, s*(long/2 - .02), 0, 0);
    for (let i = 0; i < rows; i++) { const q = long/rows, m = add(new RoundedBoxGeometry(q + .09, .075, deep, 4, .032), reds[i], side, s*((i + .5)*q + .015), .055, 0); m.rotation.z = s*.10; }
  }
  const ridge = add(new THREE.CapsuleGeometry(.075, deep + .02, 8, 20), reds[4], den, 0, peak + .12, 0); ridge.rotation.x = Math.PI/2;
  // a bone above the door
  const bone = new THREE.Shape(), L = .17, k = .062; bone.moveTo(-L, -k*.55); bone.lineTo(L, -k*.55); bone.absarc(L + .03, -k*.85, k, Math.PI*1.1, Math.PI*2.35, false); bone.absarc(L + .03, k*.85, k, -Math.PI*.35, Math.PI*.9, false); bone.lineTo(-L, k*.55); bone.absarc(-L - .03, k*.85, k, Math.PI*.1, Math.PI*1.35, false); bone.absarc(-L - .03, -k*.85, k, Math.PI*.65, Math.PI*1.9, false);
  add(new THREE.ExtrudeGeometry(bone, { depth: .03, bevelEnabled: true, bevelSize: .014, bevelThickness: .014, bevelSegments: 4, curveSegments: 16 }), trim, den, 0, 2.31, d/2 + .01);
  // its bed
  const bed = add(new THREE.CylinderGeometry(1, 1.02, .045, 64), new THREE.MeshPhysicalMaterial({ color: '#7f93ad', roughness: .95, sheen: 1, sheenRoughness: .5, sheenColor: '#cfdcec' }), den, 0, .024, .1); bed.scale.set(1.12, .6, 1.0); bed.position.y = .013;
  touch(den, w, d, .62);
}

/* ------------------------------------------------------------------ three steps, each one higher by the same amount */
export const STEP = .60, GAP = 1.62, TABLE = { w: 1.42, d: 1.2, th: .13 };
export function steps(to, turn) {
  const paw = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#f6ead6'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#d98d5f';
    for (const [x, y, a, b, t] of [[128, 160, 42, 34, 0], [72, 118, 16, 22, -.45], [106, 86, 17, 24, -.12], [150, 86, 17, 24, .12], [184, 118, 16, 22, .45]]) { c.beginPath(); c.ellipse(x, y, a, b, t, 0, 7); c.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const leg = new THREE.MeshPhysicalMaterial({ color: '#cf9a5c', roughness: .6, clearcoat: .25, clearcoatRoughness: .5 });
  const felt = new THREE.MeshPhysicalMaterial({ color: '#f6ead6', roughness: .95, sheen: .6, sheenRoughness: .6 }), print = new THREE.MeshPhysicalMaterial({ map: paw, roughness: .95 });
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), top = STEP*(i + 1), W = 1.42, D = 1.2, th = .13; g.position.x = (i - 1)*GAP; g.rotation.y = Math.PI/2 + turn; to.add(g);      // x across, z the way up
    add(spread(new RoundedBoxGeometry(W, th, D, 5, .045), .7), plank, g, 0, top - th/2 - .02, 0);
    add(new RoundedBoxGeometry(W - .16, .04, D - .16, 4, .018), felt, g, 0, top - .02, 0);
    const mark = add(new THREE.PlaneGeometry(.46, .46), print, g, 0, top + .0015, 0); mark.rotation.set(-Math.PI/2, 0, Math.PI); mark.castShadow = false;
    const tall = top - th;
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const m = add(new THREE.CylinderGeometry(.05, .042, tall, 20), leg, g, x*(W/2 - .13), tall/2, z*(D/2 - .13)); }
    if (i) for (const z of [-1, 1]) { const m = add(new THREE.CylinderGeometry(.026, .026, W - .26, 14), leg, g, 0, tall*.45, z*(D/2 - .13)); m.rotation.z = Math.PI/2; }
    if (i) for (const x of [-1, 1]) { const m = add(new THREE.CylinderGeometry(.026, .026, D - .26, 14), leg, g, x*(W/2 - .13), tall*.55, 0); m.rotation.x = Math.PI/2; }
  }
}

/* ------------------------------------------------------------------ food and water */
export const BOWL = { rim: .22, low: .065, r0: .285, r1: .352, water: .168, in: .366, out: .392, foot: .458 }, APART = .62, KR = .040;
export function bowls(to) {
  const foodBowl = new THREE.Group(), waterBowl = new THREE.Group(), shade = m => { m.castShadow = m.receiveShadow = true; return m; };
  foodBowl.position.x = -APART; waterBowl.position.x = APART; to.add(foodBowl, waterBowl); for (const g of [foodBowl, waterBowl]) touch(g, .92, .92, .5, true);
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
    g.add(shade(new THREE.Mesh(side, new THREE.MeshPhysicalMaterial({ map: icons(color, draw), roughness: .24, side: THREE.DoubleSide }))));
    g.add(shade(new THREE.Mesh(top, gloss(inner, { roughness: .22, clearcoat: 0 })))); g.children[g.children.length - 1].castShadow = false; g.add(shade(new THREE.Mesh(foot, gloss('#30343c', { roughness: .8, clearcoat: 0, side: THREE.DoubleSide }))));
  };
  bowl(foodBowl, '#e0574b', '#f6efe2', boneIcon); bowl(waterBowl, '#3d8fd1', '#dbeefa', dropIcon);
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
  // a full bowl: little round biscuits and bones in a heap
  {
    const P = (x, y) => new THREE.Vector2(x, y), a = KR, pill = new THREE.LatheGeometry([P(0, -.40), P(.55, -.52), P(.86, -.40), P(1, 0), P(.86, .40), P(.55, .52), P(.25, .36), P(0, .32)].map(v => v.multiplyScalar(a*1.08)), 14);
    const s = new THREE.Shape(), L = a*.78, k = a*.50; s.moveTo(-L, -k*.6); s.lineTo(L, -k*.6); s.absarc(L + k*.2, -k*.75, k, Math.PI*1.1, Math.PI*2.3, false); s.absarc(L + k*.2, k*.75, k, -Math.PI*.3, Math.PI*.9, false); s.lineTo(-L, k*.6); s.absarc(-L - k*.2, k*.75, k, Math.PI*.1, Math.PI*1.3, false); s.absarc(-L - k*.2, -k*.75, k, Math.PI*.7, Math.PI*1.9, false);
    const bone = new THREE.ExtrudeGeometry(s, { depth: a*.45, bevelEnabled: true, bevelSize: a*.12, bevelThickness: a*.16, bevelSegments: 2, curveSegments: 6 }); bone.translate(0, 0, -a*.22);
    const col = new THREE.Color(), tones = ['#9a5f2f', '#a86a34', '#8a5128', '#b4763c', '#94502c'];
    const spots = [], q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4();
    let seed = 11; const rn = () => (seed = seed*16807 % 2147483647)/2147483647;
    for (let l = 0; l < 6; l++) { const y = low + .045 + l*.036, R = Math.min(.33, lerp(r0, r1, (y - low)/(rim - low)) - .045)*(l < 4 ? 1 : l < 5 ? .80 : .46), n = Math.round(R*R*230); for (let i = 0; i < n; i++) { const r = R*Math.sqrt((i + .5)/n), a = i*2.39996 + l; spots.push(V(Math.cos(a)*r + (rn() - .5)*.02, y + (rn() - .5)*.018, Math.sin(a)*r + (rn() - .5)*.02)); } }
    [pill, bone].forEach((g, j) => {
      const mine = spots.filter((_, i) => i % 3 === 2 ? j : !j), m = shade(new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .82, color: '#ffffff' }), mine.length)); m.frustumCulled = false; m.userData.many = true;
      mine.forEach((p, i) => { m.setMatrixAt(i, m4.compose(p, q.setFromEuler(e.set(rn()*1.4 - .7 + (j ? Math.PI/2 : 0), rn()*6.3, rn()*1.4 - .7)), V(1, 1, 1))); m.setColorAt(i, col.set(tones[(i*7 + j) % 5])); }); foodBowl.add(m);
    });
  }
}

/* ------------------------------------------------------------------ the balls */
export const BALL_R = .097, FOOT_R = .42;
export function tennisBall() {
  const W = 512, H = 256, cv = document.createElement('canvas'), bp = document.createElement('canvas'); cv.width = bp.width = W; cv.height = bp.height = H;
  const g = cv.getContext('2d'), gb = bp.getContext('2d'), im = g.createImageData(W, H), ib = gb.createImageData(W, H), seam = [];
  for (let k = 0; k < 220; k++) { const t = k/220*Math.PI*2; seam.push([.75*Math.cos(t) + .25*Math.cos(3*t), .75*Math.sin(t) - .25*Math.sin(3*t), 2*Math.sqrt(.75*.25)*Math.sin(2*t)]); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = x/W*Math.PI*2, b = y/H*Math.PI, X = -Math.cos(a)*Math.sin(b), Y = Math.cos(b), Z = Math.sin(a)*Math.sin(b);
    let m = -1; for (const q of seam) { const d = q[0]*X + q[1]*Y + q[2]*Z; if (d > m) m = d; }
    const d = Math.acos(Math.min(1, m)), line = ss(.085, .055, d), n = Math.random(), fuzz = .82 + .22*n, k = (y*W + x)*4;
    im.data[k] = lerp(205*fuzz, 238, line); im.data[k+1] = lerp(220*fuzz, 236, line); im.data[k+2] = lerp(62*fuzz, 222, line); im.data[k+3] = 255;
    ib.data[k] = ib.data[k+1] = ib.data[k+2] = lerp(150 + 105*n, 70, line); ib.data[k+3] = 255;
  }
  g.putImageData(im, 0, 0); gb.putImageData(ib, 0, 0);
  const map = new THREE.CanvasTexture(cv), bump = new THREE.CanvasTexture(bp); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 64, 40), new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: .95, sheen: 1, sheenRoughness: .6, sheenColor: '#e9f58a' }));
  m.castShadow = m.receiveShadow = true; return m;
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
  const geo = new THREE.SphereGeometry(1, 224, 144), p = geo.attributes.position, nor = geo.attributes.normal, high = n => { const d = panel(n)[0]; return FOOT_R*(.945 + .055*(1 - (1 - Math.min(1, d/.15))**2.6)); };
  const v = V(), e1 = V(), e2 = V(), A = V(), B = V(), C = V(), at = (o, d) => { o.copy(d).normalize(); return o.multiplyScalar(high([o.x, o.y, o.z])); }, E = .012;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); e1.set(Math.abs(v.y) > .9 ? 1 : 0, Math.abs(v.y) > .9 ? 0 : 1, 0).cross(v).normalize(); e2.crossVectors(v, e1);
    at(A, C.copy(v).addScaledVector(e1, E)).sub(at(B, C.copy(v).addScaledVector(e1, -E))); const du = A.clone(); at(A, C.copy(v).addScaledVector(e2, E)).sub(at(B, C.copy(v).addScaledVector(e2, -E)));
    du.cross(A).normalize(); nor.setXYZ(i, du.x, du.y, du.z); at(A, v); p.setXYZ(i, A.x, A.y, A.z);
  }
  const mat = new THREE.MeshPhysicalMaterial({ map, roughness: .40, clearcoat: .5, clearcoatRoughness: .22, envMapIntensity: .7 });
  // light from the upper left, falling off round the ball: the side turned away and the underside go into shade, whichever way it has rolled
  mat.onBeforeCompile = s => { s.uniforms.uL = { value: LIGHT }; s.fragmentShader = 'uniform vec3 uL;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 wn = inverseTransformDirection(normal, viewMatrix); float lit = smoothstep(-.62, .92, dot(wn, uL)), rim = pow(1. - clamp(dot(normal, vec3(0., 0., 1.)), 0., 1.), 3.);
    outgoingLight *= mix(vec3(.20, .23, .32), vec3(1.06), lit)*(1. - .38*rim*(1. - lit)); outgoingLight += vec3(.10, .085, .06)*smoothstep(-.2, -1., wn.y)*rim;
    outgoingLight += vec3(.34, .33, .30)*pow(clamp(dot(wn, normalize(uL + inverseTransformDirection(vec3(0., 0., 1.), viewMatrix))), 0., 1.), 26.);
    #include <opaque_fragment>`); };
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}
export const under = r => { const g = new THREE.Group(); touch(g, r*1.5, r*1.5, .5, true); return g; };

/* ------------------------------------------------------------------ the goal: a white frame with a real, soft net. its own axes: x along the bar, y up, z into the net */
export const GOAL = { w: 2.6, h: 1.55, top: .52, deep: 1.15 };
export function goalWithNet(goal) {
  const { w, h, top, deep } = GOAL, white = gloss('#fbfcfd', { roughness: .3 }), steel = gloss('#d5dde4', { roughness: .4 });
  const bar = (a, b, r, mat) => { const A = V(...a), B = V(...b), m = new THREE.Mesh(new THREE.CapsuleGeometry(r, A.distanceTo(B), 6, 18), mat); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = m.receiveShadow = true; goal.add(m); };
  const X = w/2, R = .045;
  for (const s of [-1, 1]) { bar([s*X, R, 0], [s*X, h, 0], R, white); bar([s*X, h, 0], [s*X, h - .02, top], .016, steel); bar([s*X, h - .02, top], [s*X, .018, deep], .016, steel); bar([s*X, .018, 0], [s*X, .018, deep], .016, steel); }
  bar([-X, h, 0], [X, h, 0], R, white); bar([-X, .018, deep], [X, .018, deep], .016, steel); bar([-X, h - .02, top], [X, h - .02, top], .012, steel);
  // the cords: a repeating diamond, drawn once
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.lineCap = 'round';
  for (const [col, wide] of [['rgba(150,170,188,.9)', 12], ['#ffffff', 8]]) { c.strokeStyle = col; c.lineWidth = wide; for (const o of [-128, 0, 128]) { c.beginPath(); c.moveTo(o - 8, -8); c.lineTo(o + 136, 136); c.moveTo(o + 136, -8); c.lineTo(o - 8, 136); c.stroke(); } }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: .92 }), CELL = .17;
  const sheet = (f, su, sv, nu, nv) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv, q = V();
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i); f(u, v, q); p.setXYZ(i, q.x, q.y, q.z); uv.setXY(i, u*su/CELL, v*sv/CELL); }
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2; m.userData.rest = p.array.slice(); m.userData.pin = Float32Array.from({ length: p.count }, (_, i) => { const u = i % (nu + 1)/nu, v = Math.floor(i/(nu + 1))/nv; return Math.min(1, 16*u*(1 - u)*v*(1 - v)*1.4); }); goal.add(m); return m;
  };
  const sag = (u, v) => .07*Math.sin(u*Math.PI)*Math.sin(v*Math.PI);
  const nets = [
    sheet((u, v, q) => q.set((u - .5)*w, v*(h - .02), lerp(deep, top, v) + sag(u, v)), w, Math.hypot(h, deep - top), 34, 22),
    sheet((u, v, q) => q.set((u - .5)*w, h - .01 - sag(u, v), v*top), w, top, 24, 6),
    ...[-1, 1].map(s => sheet((u, v, q) => q.set(s*(w/2 + sag(u, v)*.5), v*(h - .02), u*lerp(deep, top, v)), (deep + top)/2, h, 14, 18)),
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
