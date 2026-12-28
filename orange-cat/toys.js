// The cat's things: a carpet, a scratching post with a ball on a spring, a football with its goal, and a tennis ball.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a)*t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a)/(b - a)); return t*t*(3 - 2*t); }, ease = (a, b, r, dt) => a + (b - a)*(1 - Math.exp(-dt*r));
const plain = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .6, ...o });
const paint = (w, h, f, bump) => {                                       // a picture, or a height map, worked out dot by dot
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), im = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = f(x, y), k = (y*w + x)*4; im.data[k] = q[0]; im.data[k + 1] = q[1]; im.data[k + 2] = q[2]; im.data[k + 3] = q[3] ?? 255; }
  c.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); if (!bump) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));

export const FOOT_R = .20, BALL_R = .072;
export const RUG = { x: 0, z: -.06, w: 1.90, d: 1.24 };
export const POST = { x: .44, z: .06, r: .185, top: 2.06, half: .46, base: .066, ball: .066, up: 1.62, ph: 1.12 };          // as tall as in the photo: half as high again as the cat on its hind legs
export const GOAL = { w: 1.34, h: .84, top: .26, deep: .56, d: 1.16, gx: .966, gz: -.258 };

export function makeToys(scene, furry, moves) {
  const pops = [], prop = g => { g.visible = false; scene.add(g); const P = { g, on: false, pop: 0 }; pops.push(P); return P; };
  const shade = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; draw(cv.getContext('2d'), 256); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI/2; m.position.y = .003; return m; };
  const blob = (r, a) => shade(r*2, r*2, (c, n) => { const g = c.createRadialGradient(n/2, n/2, 0, n/2, n/2, n/2); g.addColorStop(0, `rgba(52,32,24,${a})`); g.addColorStop(.45, `rgba(52,32,24,${a*.55})`); g.addColorStop(1, 'rgba(52,32,24,0)'); c.fillStyle = g; c.fillRect(0, 0, n, n); });

  /* ---- carpet: thick wool with a border and a fringe at both ends ---- */
  const rugG = new THREE.Group(), rug = prop(rugG); {
    const teal = hex('#86b0ae'), dark = hex('#5b8c90'), cream = hex('#efe2cc'), W = 1024, H = 668, noise = new Float32Array(W*H).map(() => Math.random());
    const map = paint(W, H, (x, y) => {
      const e = Math.min(x, y, W - 1 - x, H - 1 - y), n = noise[y*W + x]*.6 + noise[((y >> 1)*W + (x >> 1))]*.4, u = Math.abs((x - W/2)/W*2), v = Math.abs((y - H/2)/H*2);
      let c = e < 26 ? dark : e < 40 ? cream : e < 92 ? teal : e < 98 ? cream : dark; if (e >= 98) { const d = u*1.3 + v, k = Math.abs(d*6 % 1 - .5); c = d < .34 ? cream : k < .13 && d < 1.7 ? cream : d % .667 < .333 ? teal : dark; }
      return c.map(a => a*(.86 + .26*n));
    }), bump = paint(512, 334, () => { const n = 90 + Math.random()*165; return [n, n, n]; }, true);
    const s = new THREE.Shape(), X = RUG.w/2, Z = RUG.d/2, r = .05; s.moveTo(-X + r, -Z); s.lineTo(X - r, -Z); s.quadraticCurveTo(X, -Z, X, -Z + r); s.lineTo(X, Z - r); s.quadraticCurveTo(X, Z, X - r, Z); s.lineTo(-X + r, Z); s.quadraticCurveTo(-X, Z, -X, Z - r); s.lineTo(-X, -Z + r); s.quadraticCurveTo(-X, -Z, -X + r, -Z);
    const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i)/RUG.w + .5, p.getY(i)/RUG.d + .5);
    const m = new THREE.Mesh(g, plain('#ffffff', { map, bumpMap: bump, bumpScale: 2.5, roughness: 1, sheen: .6, sheenRoughness: .8, sheenColor: '#cfe3e0' })); m.rotation.x = -Math.PI/2; m.position.y = .012; rugG.add(m);
    const n = 46, fr = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.0085, .075, 3, 6), plain('#efe2cc', { roughness: 1 }), n*2), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    for (let i = 0; i < n*2; i++) { const s = i < n ? -1 : 1, z = ((i % n + .5)/n - .5)*(RUG.d - .05); E.set((Math.random() - .5)*.5, 0, Math.PI/2, 'YXZ'); E.y = (Math.random() - .5)*.45; M.compose(V(s*(RUG.w/2 + .036), .009, z), Q.setFromEuler(E), V(1, 1, 1)); fr.setMatrixAt(i, M); } fr.frustumCulled = false; rugG.add(fr);
    rugG.position.set(RUG.x, 0, RUG.z);
  }

  /* ---- scratching post: tall and thick, wound with sisal, a plush ring at its middle and its top, on a square plush foot. A woolly ball hangs on a string from the rim, on the cat's side ---- */
  const postG = new THREE.Group(), post = prop(postG), hx = -Math.sin(POST.ph + .85), hz = -Math.cos(POST.ph + .85), hang = V(hx*(POST.r + .052), POST.top - .035, hz*(POST.r + .052)), string = POST.top - .035 - POST.up, bob = { p: V(), v: V(), at: V(POST.x + hang.x, POST.up, POST.z + hang.z) }, shaft = new THREE.Group(); let cord, pom; {
    postG.position.set(POST.x, 0, POST.z); { const k = blob(.98, .50); k.position.y = .002; postG.add(k); } postG.add(shaft);
    const plush = (sdf, lo, hi, h, a, b, len, dense) => { const u = moves(), g = new THREE.Group(), A = new THREE.Color(a), B = new THREE.Color(b); u.uFace.value = -1; furry(g, { sdf, lo, hi, h }, (p, n, o) => { o.col.copy(A).lerp(B, Math.random()*.7); o.len = n.y < -.5 && p.y < .02 && hi[0] > .1 ? 0 : len*(.8 + .4*Math.random()); o.comb.set(n.x*.4 + (Math.random() - .5)*.9, .2, n.z*.4 + (Math.random() - .5)*.9); o.fall = .1; o.skin = A.clone().multiplyScalar(.86); }, { dense, lock: .03, u }); return g; };
    const box = (H, y0, y1, k) => (x, y, z) => { const a = Math.abs(x) - H + k, b = Math.abs(y - (y0 + y1)/2) - (y1 - y0)/2 + k, c = Math.abs(z) - H + k; return Math.min(Math.max(a, b, c), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) - k; }, ring = y => (x, q, z) => { const a = Math.hypot(x, z) - POST.r - .004, b = q - y; return Math.hypot(a/.9, b) - .024; };
    postG.add(plush(box(POST.half, .003, POST.base, .026), [-.50, -.03, -.50], [.50, .10, .50], .018, '#e6d8bd', '#f3e9d5', .024, 26000));
    const weave = paint(512, 512, (x, y) => { const c = Math.floor(x/16), u = x % 16, z = (c % 2 ? u : 16 - u), s = Math.sin((y + z*.9)/8*Math.PI*2)*.5 + .5, e = Math.abs(u - 8)/8, n = Math.random(), k = .86 + .10*s*(1 - e*.4) + .10*n; return [255*k, 243*k, 212*k]; }); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(3, 5);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(POST.r, POST.r, POST.top - .05, 64, 1, true), plain('#ffffff', { map: weave, bumpMap: weave, bumpScale: 1.2, roughness: 1, emissive: '#8a7a58', emissiveIntensity: .35 })); m.position.y = (POST.top + .05)/2; shaft.add(m);
    const R = POST.r + .06; shaft.add(plush(ring(POST.top*.43), [-R, POST.top*.43 - .06, -R], [R, POST.top*.43 + .06, R], .012, '#e9dcc3', '#f7efdf', .022, 60000));
    shaft.add(plush((x, y, z) => { const a = Math.hypot(x, z) - POST.r - .022 + .026, b = Math.abs(y - POST.top + .012) - .040 + .026; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - .026; }, [-R, POST.top - .09, -R], [R, POST.top + .07, R], .014, '#e9dcc3', '#f7efdf', .022, 42000));
    cord = new THREE.Mesh(new THREE.CylinderGeometry(.0042, .0042, 1, 6), plain('#cdbd9c', { roughness: 1 })); shaft.add(cord);
    pom = plush((x, y, z) => Math.hypot(x, y, z) - POST.ball*.78, [-.075, -.075, -.075], [.075, .075, .075], .008, '#e2cfa8', '#fff6e4', .032, 170000); shaft.add(pom);
  }
  const tap = (x, z) => { bob.v.x += x; bob.v.z += z; }, UPV = V(0, 1, 0), dirV = V();
  function sway(dt) {                                                    // a ball on a string: swings, knocks against the post, comes to rest
    const n = Math.max(1, Math.ceil(dt*240)), e = dt/n, L = string, near = POST.r + POST.ball + .008; for (let i = 0; i < n; i++) { bob.v.addScaledVector(bob.p, -26*e).multiplyScalar(Math.exp(-.75*e)); bob.p.addScaledVector(bob.v, e); const x = hang.x + bob.p.x, z = hang.z + bob.p.z, d = Math.hypot(x, z); if (d < near) { const nx = x/(d || 1), nz = z/(d || 1), k = bob.v.x*nx + bob.v.z*nz; bob.p.x += nx*(near - d); bob.p.z += nz*(near - d); if (k < 0) { bob.v.x -= nx*k*1.5; bob.v.z -= nz*k*1.5; } } } bob.p.y = bob.v.y = 0; bob.p.clampLength(0, L*.86);
    const d = bob.p.length(); pom.position.set(hang.x + bob.p.x, hang.y - Math.sqrt(L*L - d*d), hang.z + bob.p.z); pom.rotation.set(bob.p.z*3, 0, -bob.p.x*3); dirV.copy(hang).sub(pom.position); cord.scale.y = dirV.length(); cord.position.copy(pom.position).addScaledVector(dirV, .5); cord.quaternion.setFromUnitVectors(UPV, dirV.normalize()); bob.at.copy(pom.position).applyMatrix4(shaft.matrixWorld);
  }
  const ground = (x, z) => post.pop < .5 ? 0 : POST.base*.92*ss(POST.half + .05, POST.half - .03, Math.max(Math.abs(x - POST.x), Math.abs(z - POST.z)));          // paws stand on the plush foot, not in it

  /* ---- paper confetti for a goal ---- */
  const bits = (() => { const n = 130, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.030, .020), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n), C = ['#e4574c', '#f2b63d', '#5f9ea0', '#f7efe0', '#ef8f9c', '#7fb069'].map(c => new THREE.Color(c)); for (let i = 0; i < n; i++) m.setColorAt(i, C[i % C.length]); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, n, t: 99, p: Array.from({ length: n }, () => ({ p: V(), v: V(), r: V(), w: V() })) }; })(), bM = new THREE.Matrix4(), bQ = new THREE.Quaternion(), bE = new THREE.Euler(), one = V();
  function burst() { bits.t = 0; bits.m.visible = true; const gx = GOAL.gx, gz = GOAL.gz; bits.p.forEach((b, i) => { const s = i % 2 ? 1 : -1, w = GOAL.w/2*s; b.p.set(gx*GOAL.d + gz*w, .05, gz*GOAL.d - gx*w); const a = Math.random()*6.28, k = Math.random()*.75; b.v.set(Math.cos(a)*k - gx*.75, 2.5 + Math.random()*1.5, Math.sin(a)*k - gz*.4); b.r.set(a, a*2, a*3); b.w.set(Math.random()*12 - 6, Math.random()*12 - 6, Math.random()*8 - 4); }); }
  function flutter(dt) { if (!bits.m.visible) return; bits.t += dt; if (bits.t > 5) { bits.m.visible = false; return; } bits.p.forEach((b, i) => { b.v.y -= 5*dt; const f = Math.exp(-dt*1.5); b.v.x *= f; b.v.z *= f; if (b.v.y < -.55) b.v.y = -.55; b.p.addScaledVector(b.v, dt); if (b.p.y < .008) { b.p.y = .008; b.v.set(0, 0, 0); b.r.x = Math.PI/2; b.r.y = 0; } else { b.r.addScaledVector(b.w, dt); b.p.x += Math.sin(bits.t*5 + i)*.12*dt; } one.setScalar(ss(5, 4.2, bits.t)); bE.set(b.r.x, b.r.y, b.r.z); bM.compose(b.p, bQ.setFromEuler(bE), one); bits.m.setMatrixAt(i, bM); }); bits.m.instanceMatrix.needsUpdate = true; }

  /* ---- tennis ball ---- */
  const tennis = (() => {
    const W = 512, H = 256, seam = []; for (let k = 0; k < 220; k++) { const t = k/220*Math.PI*2; seam.push([.75*Math.cos(t) + .25*Math.cos(3*t), .75*Math.sin(t) - .25*Math.sin(3*t), 2*Math.sqrt(.75*.25)*Math.sin(2*t)]); }
    const line = (x, y) => { const a = x/W*Math.PI*2, b = y/H*Math.PI, X = -Math.cos(a)*Math.sin(b), Y = Math.cos(b), Z = Math.sin(a)*Math.sin(b); let m = -1; for (const q of seam) { const d = q[0]*X + q[1]*Y + q[2]*Z; if (d > m) m = d; } return ss(.085, .055, Math.acos(Math.min(1, m))); };
    const map = paint(W, H, (x, y) => { const l = line(x, y), f = .82 + .22*Math.random(); return [lerp(205*f, 238, l), lerp(220*f, 236, l), lerp(62*f, 222, l)]; }), bump = paint(W, H, () => { const n = 110 + 145*Math.random(); return [n, n, n]; }, true);
    const m = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), plain('#ffffff', { map, bumpMap: bump, bumpScale: 1.6, roughness: .95, sheen: 1, sheenRoughness: .6, sheenColor: '#e9f58a' })); m.visible = false; scene.add(m); return m;
  })();

  /* ---- football: every point belongs to the nearest of 12 black and 20 white panels ---- */
  const foot = (() => {
    const g = (1 + Math.sqrt(5))/2, ico = [], faces = []; for (const a of [-1, 1]) for (const b of [-g, g]) ico.push([0, a, b], [a, b, 0], [b, 0, a]);
    const l0 = Math.hypot(1, g), P = ico.map(q => q.map(c => c/l0)), dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (dot(P[i], P[j]) > .4 && dot(P[j], P[k]) > .4 && dot(P[i], P[k]) > .4) { const c = [0, 1, 2].map(n => P[i][n] + P[j][n] + P[k][n]), l = Math.hypot(...c); faces.push(c.map(n => n/l)); }
    const W = 768, H = 384, cells = Array.from({ length: W*H }), at = (x, y) => cells[y*W + x] ??= (() => { const a = x/W*Math.PI*2, b = y/H*Math.PI, n = [-Math.cos(a)*Math.sin(b), Math.cos(b), Math.sin(a)*Math.sin(b)]; let one = -9, two = -9, black = 0; for (const [L, s, k] of [[P, .9393, 1], [faces, .9150, 0]]) for (const c of L) { const v = dot(n, c)/s; if (v > one) { two = one; one = v; black = k; } else if (v > two) two = v; } return [one - two, black]; })();
    const map = paint(W, H, (x, y) => { const [d, k] = at(x, y), s = ss(.016, .005, d)*(1 - k), b = k ? 26 : 246; return [lerp(b, 70, s), lerp(b, 74, s), lerp(b + k*6 - 3, 80, s)]; }), bump = paint(W, H, (x, y) => { const n = 60 + 180*ss(0, .07, at(x, y)[0]); return [n, n, n]; }, true);
    const m = new THREE.Mesh(new THREE.SphereGeometry(FOOT_R, 56, 36), plain('#ffffff', { map, bumpMap: bump, bumpScale: 2.2, roughness: .42, clearcoat: .45, clearcoatRoughness: .3 })); m.visible = false; scene.add(m); return m;
  })();

  /* ---- goal: a white frame with a soft net. Its own axes: x along the bar, y up, z into the net ---- */
  const goalG = new THREE.Group(), goal = prop(goalG), net = { hit: V(), force: 0, t: 9 }; goalG.position.set(GOAL.gx*GOAL.d, 0, GOAL.gz*GOAL.d); goalG.rotation.y = Math.atan2(GOAL.gx, GOAL.gz);
  const nets = (() => {
    const { w, h, top, deep } = GOAL, white = plain('#fbfcfd', { roughness: .3 }), steel = plain('#d5dde4', { roughness: .4 }), X = w/2, R = .026, r = .009;
    const bar = (a, b, r, m0) => { const A = V(...a), B = V(...b), m = new THREE.Mesh(new THREE.CapsuleGeometry(r, A.distanceTo(B), 6, 16), m0); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize()); goalG.add(m); };
    for (const s of [-1, 1]) { bar([s*X, R, 0], [s*X, h, 0], R, white); bar([s*X, h, 0], [s*X, h - .01, top], r, steel); bar([s*X, h - .01, top], [s*X, r, deep], r, steel); bar([s*X, r, 0], [s*X, r, deep], r, steel); }
    bar([-X, h, 0], [X, h, 0], R, white); bar([-X, r, deep], [X, r, deep], r, steel); bar([-X, h - .01, top], [X, h - .01, top], r*.8, steel);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.lineCap = 'round'; for (const [col, wide] of [['rgba(150,160,170,.9)', 12], ['#ffffff', 8]]) { c.strokeStyle = col; c.lineWidth = wide; for (const o of [-128, 0, 128]) { c.beginPath(); c.moveTo(o - 8, -8); c.lineTo(o + 136, 136); c.moveTo(o + 136, -8); c.lineTo(o - 8, 136); c.stroke(); } }
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: .92 }), CELL = .092;
    const sheet = (f, su, sv, nu, nv) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv, q = V(); for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i); f(u, v, q); p.setXYZ(i, q.x, q.y, q.z); uv.setXY(i, u*su/CELL, v*sv/CELL); }
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.userData.rest = p.array.slice(); m.userData.pin = Float32Array.from({ length: p.count }, (_, i) => { const u = i % (nu + 1)/nu, v = Math.floor(i/(nu + 1))/nv; return Math.min(1, 16*u*(1 - u)*v*(1 - v)*1.4); }); goalG.add(m); return m; };
    const sag = (u, v) => .035*Math.sin(u*Math.PI)*Math.sin(v*Math.PI);
    const k = shade(w + .6, deep + .6, (c, n) => { const S = n/(w + .6), T = n/(deep + .6); c.lineJoin = 'round'; for (let k = 1; k <= 12; k++) { c.strokeStyle = 'rgba(52,32,24,.030)'; c.lineWidth = k*2.6; c.strokeRect(.3*S, .3*T, w*S, deep*T); } c.fillStyle = 'rgba(52,32,24,.10)'; c.fillRect(.3*S, .3*T, w*S, deep*T); }); k.position.z = deep/2; goalG.add(k);
    return [sheet((u, v, q) => q.set((u - .5)*w, v*(h - .01), lerp(deep, top, v) + sag(u, v)), w, Math.hypot(h, deep - top), 30, 20), sheet((u, v, q) => q.set((u - .5)*w, h - .006 - sag(u, v), v*top), w, top, 24, 6), ...[-1, 1].map(s => sheet((u, v, q) => q.set(s*(w/2 + sag(u, v)*.5), v*(h - .01), u*lerp(deep, top, v)), (deep + top)/2, h, 12, 16))];
  })();
  function billow(dt) {                                                  // the net gives where the ball lands in it, then settles
    net.t += dt; if (!net.force) return; const over = net.t > 2.2; if (over) net.force = 0;
    const k = net.force*Math.exp(-net.t*2.4)*Math.cos(net.t*11), w = net.force*.12*Math.exp(-net.t*2)*Math.sin(net.t*17);
    nets.forEach((m, n) => { const a = m.geometry.attributes.position, r = m.userData.rest, pin = m.userData.pin; for (let i = 0; i < a.count; i++) { const x = r[i*3], y = r[i*3 + 1], z = r[i*3 + 2], d2 = (x - net.hit.x)**2 + (y - net.hit.y)**2 + (z - net.hit.z)**2, b = (k*Math.exp(-d2/.07) + w*Math.sin(x*11 + y*9))*pin[i]; if (n === 0) a.setXYZ(i, x, y + b*.25, z + b); else if (n === 1) a.setXYZ(i, x, y + b, z); else a.setXYZ(i, x + (n === 2 ? -b : b), y, z); } a.needsUpdate = true; });
  }

  /* ---- little z's over a sleeping cat ---- */
  const zeds = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d'); c.font = '700 84px ui-rounded, "SF Pro Rounded", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#4a2f20'; c.fillText('z', 48, 44); const t = new THREE.CanvasTexture(cv); return [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.visible = false; s.renderOrder = 5; scene.add(s); return s; }); })();
  function doze(at, amount, now) { zeds.forEach((s, i) => { s.visible = amount > .02; if (!s.visible) return; const k = (now*.28 + i/3) % 1; s.position.set(at.x + .10 + k*.20 + Math.sin(k*6 + i)*.025, at.y + .22 + k*.50, at.z); s.scale.setScalar(.06 + .10*k); s.material.opacity = ss(0, .18, k)*ss(1, .6, k)*amount*.8; }); }

  function update(dt, name) {
    rug.on = name === 'awake'; post.on = name === 'post'; goal.on = name === 'foot';
    for (const P of pops) { P.pop = P.on ? Math.min(1, P.pop + dt*2.6) : Math.max(0, P.pop - dt*4.5); P.g.visible = P.pop > 0; if (P.g.visible) { const k = P.pop - 1, s = P.on ? 1 + 2.2*k*k*k + 1.2*k*k : P.pop; P.g.scale.setScalar(Math.max(s, .001)); } }
    if (postG.visible) sway(dt); if (goalG.visible) billow(dt); if (name !== 'foot') bits.m.visible = false; flutter(dt);
  }
  return { rest: hang, update, ground, burst, doze, rug, post, goal, net, bob, tap, shaft, foot, tennis };
}
