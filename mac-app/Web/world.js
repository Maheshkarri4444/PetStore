// The play area on the base line, usually from left to right: the home, food and water, the steps to climb if they are wanted, and the balls with the goal.
// One unit here is one unit on the puppy's page. x runs along the base line with 0 in the middle of the screen, y is up, z comes toward you.
import * as THREE from 'three';
import { makePuppy } from './puppy.js';
import { V, LIGHT, daylight, home, steps, bowls, tennisBall, football, under, goalWithNet, sway, STEP, GAP, TABLE, FOOD, WATER, PACKET, BALL_R, FOOT_R, GOAL } from './things.js';

export const NAMES = ['bowls', 'home', 'climb', 'goal'];
// Everything is seen a little from above, and each thing through its own lens, straight in front of it. So it has real depth and looks the same wherever it stands.
const TILT = .30, SIN = Math.sin(TILT), COS = Math.cos(TILT), FRONT = .74, FAR = 13, EYE = .6;       // the base line is the floor this far in front of the middle; FAR: from the lens to the things
const lens = (y, z) => { const near = FAR/(FAR - (y - EYE)*SIN - z*COS); return [((y - EYE)*COS - z*SIN)*near, near]; }, LINE = lens(0, FRONT)[0];          // how high a point is seen, and how much larger
const rise = y => lens(y, 0)[0] - LINE, fall = v => { v += LINE; return EYE + v*FAR/(COS*FAR + v*SIN); };                    // from the plane of the balls to the picture, and back
const LANE = 1.53;          // how far the home and the bowls stand back: the pet and the balls pass in front of them
const FACE = .42, G = 8.5, ROOM = .42, WIDE = 1.16, EDGE = .24;       // WIDE: the football can roll through between the home and the steps
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a)/(b - a))); return t*t*(3 - 2*t); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class World {
  constructor(canvas) {
    this.canvas = canvas; this.view = { w: 1, h: 1, base: 0, scale: 50 }; this.pop = 1; this.last = 0; this.pet = null; this.seen = '';
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    const scene = this.scene = new THREE.Scene(); this.camera = new THREE.ArrayCamera(); this.camera.layers.enableAll();
    const sun = this.sun = new THREE.DirectionalLight(0xfff0dc, 2.9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 4096); sun.shadow.radius = 5; sun.layers.enableAll(); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.camera.up.set(1, 0, 0); scene.add(sun, sun.target);
    const floor = new THREE.ShadowMaterial({ color: '#0b1220', opacity: .38, depthWrite: false });
    this.floors = NAMES.map((_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 9), floor); m.rotation.x = -Math.PI/2; m.position.set(0, .002, -.5); m.receiveShadow = true; m.layers.set(i); scene.add(m); return m; });
    this.air(); this.furnish();
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.air(); this.size = this.seen = ''; this.render(); });
  }
  air() { const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(daylight(), .02).texture; this.scene.environmentIntensity = .62; pm.dispose(); }

  furnish() {
    const made = NAMES.map(name => { const g = new THREE.Group(), body = new THREE.Group(); g.add(body); this.scene.add(g); return { name, g, body, x: 0, lift: 0, flip: 1, turn: 1, off: false, size: 1, shapes: [], segs: [], dots: [] }; });
    [this.bowls, this.home, this.climb, this.goal] = made; this.things = made;
    this.food = bowls(this.bowls.body); this.bowls.body.position.z = .10;
    // everything is turned the same way, toward the play area on the right: the door looks at the steps and the balls
    home(this.home.body); this.home.body.rotation.y = FACE; this.home.body.position.z = -.92;
    steps(this.climb.body, .24);
    // the mouth of the goal is on the left, open to a ball that comes from the steps
    this.nets = goalWithNet(this.goal.body); const a = .58, cz = FRONT - GOAL.w/2*Math.cos(a) - .05; this.goal.body.rotation.y = Math.PI/2 + a; this.goal.body.position.z = cz; this.swing = { hit: V(), force: 0, t: 9 };
    this.scene.updateMatrixWorld(true);
    for (const t of made) { const h = this.outline(t.body); t.l = -h.l; t.r = h.r; t.top = h.t; t.hull = h.hull; }
    this.tallness = rise(this.home.top); for (const t of [this.home, this.bowls]) { t.body.position.z -= LANE; this.scene.updateMatrixWorld(true); const h = this.outline(t.body); t.l = -h.l; t.r = h.r; t.top = h.t; t.hull = h.hull; }
    this.bowls.l = this.bowls.r = Math.max(this.bowls.l, this.bowls.r);          // takes the same room whichever way it is turned
    this.bowls.g.traverse(o => { o.castShadow = false; });          // only now: the outline is measured from what throws a shadow

    // what is solid, in the plane the balls move in
    const line = (t, pts, o = {}) => { for (let i = 1; i < pts.length; i++) t.segs.push({ a: pts[i - 1], b: pts[i], bounce: 1, ...o }); }, box = (l, r, b, t) => [[l, b], [l, t], [r, t], [r, b]], solid = (t, pts, bounce) => t.shapes.push({ pts, bounce });
    for (let i = 0; i < 3; i++) {
      const x = (i - 1)*GAP, top = STEP*(i + 1), half = TABLE.d/2/Math.cos(.24), leg = half - .13; solid(this.climb, box(x - half, x + half, top - TABLE.th - .02, top), 1);
      if (i) for (const s of [-1, 1]) this.climb.dots.push({ x: x + s*leg, y: (top - TABLE.th)*.45, r: .03, bounce: .7 });
    }
    const x0 = -cz*Math.tan(a), k = 1/Math.cos(a); this.mouth = x0;
    line(this.goal, [[x0, GOAL.h], [x0 + GOAL.top*k, GOAL.h - .02], [x0 + GOAL.deep*k, 0]], { bounce: .16, net: true, k }); this.goal.dots.push({ x: x0, y: GOAL.h, r: .068, bounce: .8, k });          // k: the net stands at an angle to the way the balls move, so the round side of a ball meets it earlier
    this.netAt = (x, y) => { const lz = (x - x0)/k; return V((cz - lz*Math.sin(a))*k, y, lz); };
    this.goal.solidL = this.goal.l; this.goal.l = -x0 + 2.42;          // the balls wait in front of it, and that room belongs to it

    this.balls = [[tennisBall(), BALL_R, .74, .30, x0 - 2.12], [football(), FOOT_R, .62, .22, x0 - 1.22]].map(([mesh, r, bounce, drag, spot], n) => {
      const shade = under(r); mesh.rotation.set(.5, .4 + n, .2); this.scene.add(mesh, shade); return { mesh, shade, r, bounce, drag, spot, m: n ? 6 : 1, x: 0, y: r, vx: 0, vy: 0, spin: 0, on: null, idle: true, still: 0, sx: 0, sy: 0, home: true, hold: null, free: null, out: 0, stuck: 0, z: 0, carry: null, roll(dt) { mesh.quaternion.premultiply(roll.setFromAxisAngle(out, -this.spin*dt)); } };
    });
    this.things.forEach((t, i) => t.g.traverse(o => o.layers.set(i))); this.balls.forEach((b, i) => { for (const o of [b.mesh, b.shade]) o.traverse(q => q.layers.set(4 + i)); }); this.scene.traverse(o => { o.frustumCulled = false; });
    this.camera.cameras = [...this.things, ...this.balls].map((o, i) => { const c = new THREE.PerspectiveCamera(); c.layers.set(i); c.rotation.x = -TILT; c.viewport = new THREE.Vector4(); return c; }); this.xs = this.things.map(() => 0);
  }

  /* the outline of a thing as it is seen, laid into the plane of the balls */
  outline(o) {
    const pts = [], p = V(), m4 = new THREE.Matrix4();
    o.traverse(m => { if (!m.isMesh || !m.castShadow || m.userData.many) return; const a = m.geometry.attributes.position; m4.copy(m.matrixWorld); for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m4); const [up, near] = lens(p.y, p.z); pts.push([p.x*near, Math.max(0, fall(up - LINE))]); } });
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const turn = (o, a, b) => (a[0] - o[0])*(b[1] - o[1]) - (a[1] - o[1])*(b[0] - o[0]);
    const half = list => { const h = []; for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-4) h.pop(); h.push(q); } h.pop(); return h; };
    const hull = [...half(pts), ...half([...pts].reverse())]; return { hull, l: Math.min(...hull.map(q => q[0])), r: Math.max(...hull.map(q => q[0])), t: Math.max(...hull.map(q => q[1])) };
  }

  /* ---------------------------------------------------------------- the order along the line */
  get tall() { return this.tallness; }                                         // the height of the home as it is seen
  get row() { return this.things.filter(t => !t.off); }
  /* the steps are only there for those who want them */
  climbers(on, now) {
    const t = this.climb; if (now) t.size = on ? 1 : 0; if (t.off === !on) return; t.off = !on;
    for (const b of this.balls) if (!b.home) { b.idle = false; b.still = 0; if (b.on === t) b.on = null; }          // a ball that lay on them falls down
  }
  get wide() { const row = this.row; return row.reduce((s, t) => s + t.l + t.r, 0) + ROOM*(row.length - 1) + (this.climb.off ? 0 : WIDE - ROOM) + EDGE*2; }          // the least room all of it needs
  half() { return this.view.w/2/this.view.scale; }
  L(t) { return t.flip > 0 ? t.l : t.r; } R(t) { return t.flip > 0 ? t.r : t.l; }
  gap(a, b) { return a !== b && [a, b].every(t => t === this.home || t === this.climb) ? WIDE : ROOM; }
  /* the home and the goal always look toward the rest of the row */
  turns(order) { order.forEach((t, i) => { if (t === this.home) t.flip = i < 2 ? 1 : -1; if (t === this.goal) t.flip = i < 2 ? -1 : 1; }); }
  /* close together in the middle: for the welcome window */
  spread() {
    const row = [this.home, this.bowls, this.climb, this.goal].filter(t => !t.off), free = Math.max(0, Math.min(this.half()*2 - this.wide, 1.6)), xs = this.things.map(() => 0); this.turns(row); let x = -(this.wide - EDGE*2 + free/4*(row.length - 1))/2;
    row.forEach((t, i) => { xs[this.things.indexOf(t)] = x + this.L(t); x += this.L(t) + this.R(t) + (row[i + 1] ? this.gap(t, row[i + 1]) : 0) + free/4; }); return xs;
  }
  /* how everything stands at first: the home at the left edge, food next to it, room for the steps, and the goal at the right edge */
  usual() { const h = this.half(); return this.settle([5.64 - h, this.home.l + EDGE - h, 10.02 - h, h - EDGE - this.goal.r]); }
  /* any order is fine: whoever is further left stands further left. keeps some room between all of them and all of them on the screen; the one being dragged makes the others step aside */
  settle(want, first = -1) {
    const T = this.things, mid = i => want[i] + (this.R(T[i]) - this.L(T[i]))/2, o = T.map((_, i) => i).filter(i => !T[i].off).sort((a, b) => mid(a) - mid(b)), n = o.length; this.turns(o.map(i => T[i]));
    const x = o.map(i => want[i]), t = o.map(i => T[i]), f = o.indexOf(first), need = (i, j) => this.R(t[i]) + this.gap(t[i], t[j]) + this.L(t[j]), lo = -this.half() + EDGE, hi = -lo;
    const right = from => { for (let i = Math.max(1, from); i < n; i++) x[i] = Math.max(x[i], x[i - 1] + need(i - 1, i)); }, left = from => { for (let i = Math.min(n - 2, from); i >= 0; i--) x[i] = Math.min(x[i], x[i + 1] - need(i, i + 1)); };
    if (f >= 0) { let a = lo + this.L(t[0]), b = hi - this.R(t[n - 1]); for (let i = 0; i < f; i++) a += need(i, i + 1); for (let i = n - 1; i > f; i--) b -= need(i - 1, i); x[f] = Math.max(a, Math.min(b, x[f])); right(f + 1); left(f - 1); }
    x[0] = Math.max(x[0], lo + this.L(t[0])); right(1); x[n - 1] = Math.min(x[n - 1], hi - this.R(t[n - 1])); left(n - 2); const back = [...want]; o.forEach((i, k) => back[i] = x[k]); return back;
  }
  put(xs) {
    this.things.forEach((t, i) => {
      const dx = xs[i] - t.x; if (!dx) return; t.x = xs[i];
      for (const b of this.balls) if (b.on === t && !b.home && !b.hold) { b.x += dx; b.idle = false; b.still = 0; }          // what lies on it comes along
    });
    for (const b of this.balls) if (!b.home) b.idle = false; else b.x = this.goal.x + b.spot*this.goal.turn;
    this.bowls.flip = this.openSide();
  }
  /* the bowls are turned to where there is room for the pet to stand and eat: away from the home, unless the screen ends there */
  openSide() {
    const f = this.bowls, h = this.home, away = Math.sign(f.x - h.x) || 1, room = s => Math.min(s > 0 ? this.half() - f.x : this.half() + f.x, (h.x - f.x)*s > 0 ? (h.x - f.x)*s - (s > 0 ? this.L(h) : this.R(h)) : 99);
    return room(away) < 2.9 && room(-away) > room(away) ? -away : away;
  }
  /* where the packet shows on the page: middle, top, width and height */
  packet() { const f = this.bowls, { w, h, base, scale } = this.view, z = f.body.position.z + PACKET.z, [up, near] = lens(PACKET.h, z), low = lens(0, z)[0]; return [w/2 + (f.x + f.turn*PACKET.x*near)*scale, h - base - (up - LINE + f.lift)*scale, PACKET.w*near*scale, (up - low)*scale]; }
  serve() { for (const b of this.balls) Object.assign(b, { x: this.goal.x + b.spot*this.goal.flip, y: b.r, vx: 0, vy: 0, spin: 0, on: null, idle: true, home: true, hold: null, free: null, out: 0, stuck: 0, z: 0, carry: null }); }

  /* ---------------------------------------------------------------- the balls */
  hit(b, nx, ny, deep, bounce) {                                                    // pushed out along the normal, thrown back, and set rolling by the rub
    b.x += nx*deep; b.y += ny*deep; const vn = b.vx*nx + b.vy*ny; if (vn >= 0) return 0;
    const e = -vn < .35 ? 0 : bounce*b.bounce, jn = -(1 + e)*vn; b.vx += nx*jn; b.vy += ny*jn;
    const tx = ny, ty = -nx, slip = b.vx*tx + b.vy*ty - b.spin*b.r, j = clamp(-slip/2.5, -jn*.6 - .002, jn*.6 + .002); b.vx += tx*j; b.vy += ty*j; b.spin -= j*1.5/b.r; return -vn;
  }
  step(dt) {
    const wall = this.half();
    for (const b of this.balls) {
      if (b.idle || b.carry && !b.hold) continue; b.z = Math.abs(b.z) < .002 ? 0 : b.z*Math.exp(-dt*6);
      if (b.hold) { const k = Math.min(1, dt*90), dx = (b.hold[0] - b.x)*30, dy = (b.hold[1] - b.y)*30, f = Math.min(1, 38/(Math.hypot(dx, dy) || 1)); b.vx += (dx*f - b.vx)*k; b.vy += (dy*f - b.vy)*k; b.spin *= 1 - dt*4; } else if (!b.free) b.vy -= G*dt;
      if (!b.free) { b.x += b.vx*dt; b.y += b.vy*dt; } let on = null, floor = false;
      if (b.free) { this.fly(b, dt); continue; }
      const touch = (nx, ny, deep, o, t, px, py) => {
        const f = this.hit(b, nx, ny, deep, o.bounce);
        if (ny > .3) on = t; if (ny > .9) floor = true; if (o.net && f > .5) { this.swing.hit.copy(this.netAt((px - t.x)*t.flip, py)); this.swing.force = Math.min(.42, f*.075)*(b.r/FOOT_R); this.swing.t = 0; }
      };
      for (const t of this.row) { if (b.x + b.r < t.x - this.L(t) - .3 || b.x - b.r > t.x + this.R(t) + .3) continue; this.meet(t, b.x, b.y, b.r, touch); }
      for (const [x, y, r] of !b.hold && Math.abs(b.z) < .5 && !this.pet?.at(b) && this.pet?.body || []) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy), R = r + b.r*.9; if (d < R && d > 1e-6) { this.hit(b, dx/d, Math.max(dy/d, b.y < b.r + .05 ? 0 : -1), Math.min(R - d, dt*6), .45); if (dy > 0) b.vx += Math.sign(dx || 1)*dt*4; } }          // the pet is soft, and nothing stays lying on it
      if (b.y < b.r) { this.hit(b, 0, 1, b.r - b.y, 1); floor = true; }
      if (b.x < b.r - wall) this.hit(b, 1, 0, b.r - wall - b.x, .8); else if (b.x > wall - b.r) this.hit(b, -1, 0, b.x - wall + b.r, .8); const roof = this.roof(b.r); if (b.y > roof) this.hit(b, 0, -1, b.y - roof, .8);
      if (!b.hold && this.deep(b) > b.r*.05) { b.stuck += dt; if (b.stuck > .05) this.leave(b); } else b.stuck = 0;
      b.on = on; if (floor && !b.hold) { const k = Math.exp(-dt*b.drag*2.2), v = Math.hypot(b.vx, b.vy), stop = v < .25 ? Math.exp(-dt*3) : 1; b.vx *= k*stop; b.spin *= k*stop; }
      if (b.hold || !low(b)) b.mesh.quaternion.premultiply(roll.setFromAxisAngle(out, -b.spin*dt));
      if (b.hold || !(floor || on) || Math.hypot(b.x - b.sx, b.y - b.sy) > .012) { b.still = 0; b.sx = b.x; b.sy = b.y; } else b.still += dt;          // at rest: has not gone anywhere for a while
      if (b.still > .6) { b.idle = true; b.vx = b.vy = b.spin = 0; }
    }
    const [p, q] = this.balls, dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), R = p.r + q.r;
    if (d < R && d > 1e-6 && !(p.idle && q.idle) && !p.carry && !q.carry) {
      const nx = dx/d, ny = dy/d, M = p.m + q.m, v = (q.vx - p.vx)*nx + (q.vy - p.vy)*ny, a = (R - d)*q.m/M, c = (R - d)*p.m/M; p.x -= nx*a; p.y -= ny*a; q.x += nx*c; q.y += ny*c;
      if (v < 0) { const j = -1.6*v/M; p.vx -= nx*j*q.m; p.vy -= ny*j*q.m; q.vx += nx*j*p.m; q.vy += ny*j*p.m; } for (const b of [p, q]) if (b.idle && Math.hypot(b.vx, b.vy) > .02) { b.idle = false; b.still = 0; b.home = false; }
    }
  }
  /* on the floor a ball turns by exactly the way it has gone, whoever or whatever moved it: it can never slide */
  turnBalls() {
    for (const b of this.balls) {
      const dx = b.x - (b.px ?? b.x), dz = b.z - (b.pz ?? b.z), d = Math.hypot(dx, dz); b.px = b.x; b.pz = b.z; if (d < 1e-6 || d > .6 || b.hold || b.free || b.home && b.idle || b.carry && b.carry !== 'feet' || !low(b)) continue;
      b.mesh.quaternion.premultiply(roll.setFromAxisAngle(along.set(dz/d, 0, -dx/d), d/b.r)); if (b.carry || Math.abs(b.vx) > .05) b.spin = b.vx/b.r;
    }
  }
  /* everything solid of one thing that a ball at x, y touches: tell(nx, ny, how deep, what, thing, where) */
  meet(t, x, y, r, tell) {
    const F = t.flip, X = (x - t.x)*F;
    for (const o of t.shapes) {
      const P = o.pts; let best = 1e9, qx = 0, qy = 0, inside = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const ax = P[j][0], ay = P[j][1], bx = P[i][0], by = P[i][1]; if ((ay > y) !== (by > y) && X < (bx - ax)*(y - ay)/(by - ay) + ax) inside = !inside;
        if (ay < .01 && by < .01) continue; const ex = bx - ax, ey = by - ay, u = clamp(((X - ax)*ex + (y - ay)*ey)/(ex*ex + ey*ey || 1), 0, 1), cx = ax + ex*u, cy = ay + ey*u, d = Math.hypot(X - cx, y - cy); if (d < best) { best = d; qx = cx; qy = cy; }          // never out through the floor
      }
      if (!inside && best >= r || best < 1e-6) continue; const s = inside ? -1 : 1; tell((X - qx)/best*s*F, (y - qy)/best*s, r - best*s, o, t, t.x + qx*F, qy);
    }
    const thin = (px, py, R, o) => { const k = o.k || 1, ux = (X - px)/k, uy = y - py, d = Math.hypot(ux, uy); if (d >= r + R || d < 1e-6) return; const nx = ux/d/k, ny = uy/d, g = Math.hypot(nx, ny); tell(nx/g*F, ny/g, (r + R - d)/g, o, t, t.x + px*F, py); };
    for (const s of t.segs) { const k = s.k || 1, ax = s.a[0], ay = s.a[1], ex = (s.b[0] - ax)/k, ey = s.b[1] - ay, u = clamp(((X - ax)/k*ex + (y - ay)*ey)/(ex*ex + ey*ey), 0, 1); thin(ax + ex*k*u, ay + ey*u, 0, s); }
    for (const c of t.dots) thin(c.x, c.y, c.r, c);
  }
  roof(r) { const { h, base, scale, top = 0 } = this.view; return Math.max(r*2, fall((h - base - top)/scale - r*1.12)); }          // the top of the screen, for a ball of this size
  deep(b, x = b.x, y = b.y) { let most = 0; for (const t of this.row) this.meet(t, x, y, b.r, (nx, ny, d) => { most = Math.max(most, d); }); return most; }
  /* squeezed in, because something was put where the ball lay: it hops out in front to the nearest free place */
  leave(b) {
    const wall = this.half() - b.r - .02, other = this.balls.find(o => o !== b); b.stuck = 0; let to = null;
    for (let d = 0; d < wall*2 && !to; d += .08) for (const s of [1, -1]) { const x = b.x + d*s; if (Math.abs(x) <= wall && this.deep(b, x, b.r + .01) < .02 && Math.hypot(x - other.x, b.r - other.y) > b.r + other.r) { to = [x, b.r + .01]; break; } }
    if (!to) to = [clamp(b.x, -wall, wall), this.roof(b.r)]; b.free = { from: [b.x, b.y], to, t: 0, time: .32 + Math.min(.5, Math.abs(to[0] - b.x)*.09) }; b.vx = b.vy = 0; b.on = null; b.still = 0;
  }
  fly(b, dt) {
    const f = b.free; f.t = Math.min(1, f.t + dt/f.time); const k = f.t*f.t*(3 - 2*f.t), x = f.from[0] + (f.to[0] - f.from[0])*k; b.spin = (x - b.x)/dt/b.r; b.x = x; b.y = f.from[1] + (f.to[1] - f.from[1])*k + Math.sin(f.t*Math.PI)*.45; b.out = Math.min(1, f.t*5, (1 - f.t)*5);
    b.mesh.quaternion.premultiply(roll.setFromAxisAngle(out, -b.spin*dt)); if (f.t === 1) { b.free = null; b.out = 0; b.spin = 0; b.sx = b.x; b.sy = b.y; }
  }
  /* pours food into the bowl */
  pour() { const ok = this.food.pour(); if (ok) this.pet?.fed(); return ok; }
  /* ---------------------------------------------------------------- the pet */
  call(name) { this.name = name; this.home.body.userData.name(name); if (this.pet) this.pet.name = name; }
  adopt(name) {
    if (!this.pet) { this.yard = { food: this.food, half: 9, open: 1, blocks: [], goal: {}, spot: {}, tight: x => [this.home, this.bowls].some(t => x > t.x - this.L(t) - .6 && x < t.x + this.R(t) + .6) }; this.pet = makePuppy(this.scene.environment, this.yard); this.pet.root.traverse(o => o.layers.set(6)); this.scene.add(this.pet.root);
      const c = new THREE.PerspectiveCamera(); c.layers.set(6); c.rotation.x = -TILT; c.viewport = new THREE.Vector4(); this.camera.cameras.push(c); }
    this.call(name); this.lay(); this.pet.rest(); this.pet.tick(1/60);
  }
  /* tells the pet where everything stands */
  lay() {
    const y = this.yard, p = this.pet, h = this.home, g = this.goal, f = this.bowls; if (!p) return; y.half = this.half(); y.balls = this.balls; const zh = h.body.position.z, zf = f.body.position.z;
    p.C.home.set(h.x + h.flip*Math.sin(FACE)*.05, 0, zh + .05); p.C.out = h.flip*FACE; p.C.door.set(h.x + Math.sin(p.C.out)*2.35, 0, zh + Math.cos(p.C.out)*2.35); p.E.food.set(f.x + f.flip*FOOD.x, 0, zf + FOOD.z); p.E.water.set(f.x + f.flip*WATER.x, 0, zf + WATER.z); y.side = f.flip;
    y.goal = { x: g.x + this.mouth*g.flip, F: g.flip, deep: GOAL.deep*1.2 + .3 }; y.blocks = [{ l: g.x - (g.flip > 0 ? g.solidL : g.r), r: g.x + (g.flip > 0 ? g.r : g.solidL), z: 1.12, open: true }]; if (!this.climb.off) y.blocks.push({ l: this.climb.x - this.L(this.climb), r: this.climb.x + this.R(this.climb), z: -1.25 });
    // its own place: open floor near the bowls or the home, where it hides nothing
    const taken = [...this.row.map(t => t === g ? [g.x - (g.flip > 0 ? g.l : g.r), g.x + (g.flip > 0 ? g.r : g.l)] : [t.x - this.L(t), t.x + this.R(t)])], free = x => Math.min(y.half - .8 - Math.abs(x), ...taken.map(([l, r]) => x < l ? l - x : x > r ? x - r : -Math.min(x - l, r - x) - .5)); let best = -99, at = 0;
    for (let x = -y.half + .8; x <= y.half - .8; x += .1) { const s = Math.min(free(x), 1.25)*3 - Math.abs(x - f.x)*.12 - Math.abs(x - h.x)*.05; if (s > best) { best = s; at = x; } }
    y.clear = free; y.open = g.x > at ? 1 : -1; y.spot = { x: at, z: .05, face: .38*y.open };
  }
  /* moves everything on by dt seconds; false once all of it has come to rest */
  tick(dt) {
    this.last = Math.min(this.last + dt, .06); while (this.last >= 1/300) { this.step(1/300); this.last -= 1/300; }
    const s = this.swing; if (s.t < 2.3) { s.t += dt; sway(this.nets, s.hit, s.force, s.t); }
    const pet = this.pet; if (pet && this.pop === 1 && !this.away) { this.lay(); pet.tick(dt); } this.turnBalls();
    const pouring = this.food.tick(dt); let turning = false; { const c = this.climb, to = c.off ? 0 : 1; if (c.size !== to) { turning = true; c.size += Math.sign(to - c.size)*Math.min(Math.abs(to - c.size), dt*5); } } for (const t of this.things) if (t.turn !== t.flip) { turning = true; t.turn += Math.sign(t.flip - t.turn)*Math.min(Math.abs(t.flip - t.turn), dt*8); if (t === this.goal) for (const b of this.balls) if (b.home) b.x = t.x + b.spot*t.turn; }
    this.moving = pouring || turning || this.balls.some(b => !b.idle && !b.carry); return pet && !this.away || pouring || turning || s.t < 2.3 || this.balls.some(b => !b.idle);
  }

  /* ---------------------------------------------------------------- drawing */
  /* w, h: the page. base: the height of the line. scale: points for one unit. whole: the canvas covers the page; otherwise only a strip along the line */
  look(v) { Object.assign(this.view, v); }
  at(px, py) { const { w, h, base, scale } = this.view; return [(px - w/2)/scale, fall((h - py - base)/scale)]; }             // from the page into the plane of the balls
  spot(x, y) { const { w, h, base, scale } = this.view; return [w/2 + x*scale, h - base - rise(y)*scale]; }                    // and back
  /* where a point of the pet's world shows on the page */
  over(x, y, z = 0) { const { w, h, base, scale, whole } = this.view, tall = whole ? h : Math.ceil(5.6*scale), low = whole ? base : .6*scale; spotAt.set(x, y, z).project(this.camera.cameras[6]); return [(spotAt.x + 1)/2*w, h - base + low - (spotAt.y + 1)/2*tall]; }
  render() {
    const key = [this.food.t, this.pop, ...this.things.flatMap(t => [t.x, t.lift, t.turn, t.size, t.body.rotation.y]), ...this.balls.flatMap(b => [b.x, b.y, b.z])].join(); if (key !== this.seen) { this.seen = key; this.renderer.shadowMap.needsUpdate = true; }          // shadows are only drawn anew when something that throws one has moved
    this.home.body.userData.words.scale.x = Math.sign(this.home.turn) || 1; this.food.face(Math.sign(this.bowls.turn) || 1);
    const { w, h, base, scale, whole } = this.view, dpr = Math.min(devicePixelRatio || 1, 2), low = whole ? base : .6*scale, tall = whole ? h : Math.ceil(5.6*scale), size = [w, tall, dpr].join();
    if (size !== this.size) { this.size = size; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, tall); }
    this.canvas.style.transform = whole ? 'none' : `translate3d(0, ${h - base - tall + low}px, 0)`;
    this.things.forEach(t => { const k = t === this.home ? 1 : Math.max(.001, this.pop*ease(0, 1, t.size)); t.g.visible = t.size > 0; t.g.position.set(t.x, t.lift, 0); t.g.scale.set(k*(Math.abs(t.turn) < .06 ? .06 : t.turn), k, k); });
    for (const b of this.balls) { const up = b.on ? b.on.lift : b.home ? this.goal.lift : 0, k = Math.max(.001, this.pop); b.mesh.position.set(b.x, b.y + up, b.out*1.5 + b.z); b.mesh.scale.setScalar(k); const f = clamp(1 - (b.y - b.r)/(b.r*3), 0, 1); b.shade.position.set(b.x, .002, b.z); b.shade.scale.setScalar(k); b.shade.visible = f > .01; b.shade.children[0].material.opacity = .5*f; }
    const pet = this.pet, eye = pet && (() => { const { x, z } = pet.me, pull = (t, a) => ease(a, a - .5, z)*ease(t.r + 1.6, t.r + .6, Math.abs(x - t.x)), k = pull(this.home, -.35); return x + (this.home.x - x)*k; })();          // inside the home it is seen through the home's own lens
    if (pet) { pet.root.visible = !this.away; pet.fineness(scale*dpr); }
    const n = 1, near = n/FAR, list = [...this.things, ...this.balls, { x: eye }]; this.camera.cameras.forEach((c, i) => {
      // a ball is always seen straight on, also high up, so it stays round; at the goal it shares the goal's view, so it sits exactly behind the posts and in the net
      let x = list[i].x, up = 0, to = 0; if (i === 6) up = 0; else if (list[i].carry) x = eye; else if (i >= this.things.length) { const b = list[i], g = this.goal, d = (b.x - g.x)*g.flip - this.mouth, w = ease(-1.1, -.3, d)*(1 - ease(g.r + .3, g.r + 1.3, d))*(1 - ease(GOAL.h + .7, GOAL.h + 2, b.y)); x = b.x + (g.x - b.x)*w; up = (b.y - EYE)*COS*(1 - w); to = up*lens(b.y, 0)[1]; }
      c.position.set(x, EYE + SIN*FAR + COS*up, COS*FAR - SIN*up); c.projectionMatrix.makePerspective((-w/2/scale - x)*near, (w/2/scale - x)*near, (LINE - to + (tall - low)/scale)*near, (LINE - to - low/scale)*near, n, 60); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld(); c.viewport.set(0, 0, Math.floor(w*dpr), Math.floor(tall*dpr));
    });
    { // each thing has its own piece of the floor, for the shadows
      this.floors.forEach((f, i) => { f.visible = !this.things[i].off && this.things[i] !== this.bowls; });          // the bowls and the packet have soft shadows of their own
      const o = this.things.map((t, i) => i).filter(i => this.floors[i].visible).sort((a, b) => this.things[a].x - this.things[b].x), edge = k => { const a = this.things[o[k - 1]], b = this.things[o[k]]; return !a ? -60 : !b ? 60 : a === this.home ? a.x + this.R(a) + 1.25 : b.x - this.L(b) + (b === this.goal && b.flip > 0 ? .1 : 0); };          // shadows fall to the right, so they stay on one piece
      o.forEach((i, k) => { const l = edge(k), r = edge(k + 1); this.floors[i].position.x = (l + r)/2; this.floors[i].scale.x = r - l; });
    }
    const s = this.sun.shadow.camera, xs = this.row.flatMap(t => [t.x - this.L(t), t.x + this.R(t)]).concat(this.balls.map(b => b.x)), l = Math.min(...xs) - .6, r = Math.max(...xs) + .6, mid = (l + r)/2, reach = (r - l)/2*Math.sqrt(1 - LIGHT.x*LIGHT.x) + 1.5;
    this.sun.position.copy(LIGHT).multiplyScalar(30); this.sun.position.x += mid; this.sun.target.position.set(mid, 0, 0); if (s.top !== reach) { s.top = reach; s.bottom = -reach; s.left = -4; s.right = 4; s.near = 5; s.far = 60; s.updateProjectionMatrix(); }
    this.renderer.render(this.scene, this.camera);
  }
}
const spotAt = V(), roll = new THREE.Quaternion(), out = V(0, 0, 1), along = V(), low = b => b.y < b.r + .03;
