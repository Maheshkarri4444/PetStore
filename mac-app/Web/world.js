// The play area on the base line, from left to right: food and water, the home, the steps to climb, and the balls with the goal.
// One unit here is one unit on the puppy's page. x runs along the base line with 0 in the middle of the screen, y is up, z comes toward you.
import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { V, LIGHT, home, steps, bowls, tennisBall, football, under, goalWithNet, sway, STEP, GAP, TABLE, BOWL, APART, BALL_R, FOOT_R, GOAL } from './things.js';

export const NAMES = ['bowls', 'home', 'climb', 'goal'];
const TILT = .175, SIN = Math.sin(TILT), COS = Math.cos(TILT), FRONT = .74;       // the view looks down a little; the base line is the floor this far in front of the middle
const FACE = .42, G = 8.5, ROOM = [.34, .94, .34], EDGE = .24;       // the football can roll through between the home and the first step
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class World {
  constructor(canvas) {
    this.canvas = canvas; this.view = { w: 1, h: 1, base: 0, scale: 50 }; this.pop = 1; this.last = 0;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 80);
    const sun = this.sun = new THREE.DirectionalLight(0xfff1de, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 4096); sun.shadow.radius = 4; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.camera.up.set(1, 0, 0); scene.add(sun, sun.target);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 9), new THREE.ShadowMaterial({ color: '#0b1626', opacity: .24, depthWrite: false })); floor.rotation.x = -Math.PI/2; floor.position.set(0, .002, -.5); floor.receiveShadow = true; scene.add(floor);
    this.air(); this.furnish();
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.air(); this.size = ''; this.render(); });
  }
  air() { const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .55; pm.dispose(); }

  furnish() {
    const made = NAMES.map(name => { const g = new THREE.Group(), body = new THREE.Group(); g.add(body); this.scene.add(g); return { name, g, body, x: 0, lift: 0, segs: [], dots: [] }; });
    [this.bowls, this.home, this.climb, this.goal] = made; this.things = made;
    bowls(this.bowls.body); this.bowls.body.position.z = .10;
    // everything is turned the same way, toward the play area on the right: the door looks at the steps and the balls
    home(this.home.body); this.home.body.rotation.y = FACE; this.home.body.position.z = -.92;
    steps(this.climb.body, .24);
    // the mouth of the goal is on the left, open to a ball that comes from the steps
    this.nets = goalWithNet(this.goal.body); const a = .40, cz = -.46; this.goal.body.rotation.y = Math.PI/2 + a; this.goal.body.position.z = cz; this.swing = { hit: V(), force: 0, t: 9 };
    this.scene.updateMatrixWorld(true);
    for (const t of made) { const h = this.outline(t.body); t.l = -h.l; t.r = h.r; t.top = h.t; t.hull = h.hull; }

    // what is solid, in the plane the balls move in
    const line = (t, pts, o = {}) => { for (let i = 1; i < pts.length; i++) t.segs.push({ a: pts[i - 1], b: pts[i], bounce: 1, ...o }); }, box = (l, r, b, t) => [[l, b], [l, t], [r, t], [r, b], [l, b]];
    for (const s of [-APART, APART]) line(this.bowls, [[s - BOWL.foot, 0], [s - BOWL.out, BOWL.rim], [s, BOWL.rim + .07], [s + BOWL.out, BOWL.rim], [s + BOWL.foot, 0]], { bounce: .7 });
    line(this.home, [...this.home.hull, this.home.hull[0]], { bounce: .8 });
    for (let i = 0; i < 3; i++) {
      const x = (i - 1)*GAP, top = STEP*(i + 1), half = TABLE.d/2/Math.cos(.24), leg = half - .13; line(this.climb, box(x - half, x + half, top - TABLE.th - .02, top));
      if (i) for (const s of [-1, 1]) this.climb.dots.push({ x: x + s*leg, y: (top - TABLE.th)*.45, r: .03, bounce: .7 });
    }
    const x0 = -cz*Math.tan(a), k = 1/Math.cos(a); this.mouth = x0;
    line(this.goal, [[x0, GOAL.h], [x0 + GOAL.top*k, GOAL.h - .02], [x0 + GOAL.deep*k, 0]], { bounce: .16, net: true }); this.goal.dots.push({ x: x0, y: GOAL.h, r: .045, bounce: .8 });
    this.netAt = (x, y) => { const lz = (x - x0)/k; return V((cz - lz*Math.sin(a))*k, y, lz); };
    this.goal.solidL = this.goal.l; this.goal.l = -x0 + 2.35;          // the balls wait in front of it, and that room belongs to it

    this.balls = [[tennisBall(), BALL_R, .74, .30, x0 - 2.02], [football(), FOOT_R, .62, .22, x0 - 1.14]].map(([mesh, r, bounce, drag, spot], n) => {
      const shade = under(r); mesh.rotation.set(.5, .4 + n, .2); this.scene.add(mesh, shade); return { mesh, shade, r, bounce, drag, spot, m: n ? 6 : 1, x: 0, y: r, vx: 0, vy: 0, spin: 0, on: null, idle: true, still: 0, sx: 0, sy: 0, home: true, hold: null };
    });
  }

  /* the outline of a thing as it is seen, laid into the plane of the balls */
  outline(o) {
    const pts = [], p = V(), m4 = new THREE.Matrix4();
    o.traverse(m => { if (!m.isMesh || !m.castShadow || m.userData.many) return; const a = m.geometry.attributes.position; m4.copy(m.matrixWorld); for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m4); pts.push([p.x, Math.max(0, p.y - p.z*SIN/COS)]); } });
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const turn = (o, a, b) => (a[0] - o[0])*(b[1] - o[1]) - (a[1] - o[1])*(b[0] - o[0]);
    const half = list => { const h = []; for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-4) h.pop(); h.push(q); } h.pop(); return h; };
    const hull = [...half(pts), ...half([...pts].reverse())]; return { hull, l: Math.min(...hull.map(q => q[0])), r: Math.max(...hull.map(q => q[0])), t: Math.max(...hull.map(q => q[1])) };
  }

  /* ---------------------------------------------------------------- the order along the line */
  get tall() { return this.home.top*COS; }                                         // the height of the home as it is seen
  get wide() { return this.things.reduce((s, t) => s + t.l + t.r, 0) + ROOM.reduce((a, b) => a + b) + EDGE*2; }          // the least room all of it needs
  half() { return this.view.w/2/this.view.scale; }
  spread() { const free = Math.max(0, Math.min(this.half()*2 - this.wide, 1.6)), xs = []; let x = -(this.wide - EDGE*2 + free*.75)/2; this.things.forEach((t, i) => { xs.push(x + t.l); x += t.l + t.r + ROOM[i] + free/4; }); return xs; }
  /* keeps the order, some room between all of them, and all of them on the screen; the one being dragged pushes the others along */
  settle(want, first = -1) {
    const T = this.things, x = [...want], n = T.length, need = (i, j) => T[i].r + ROOM[i] + T[j].l, lo = -this.half() + EDGE, hi = -lo;
    const right = from => { for (let i = Math.max(1, from); i < n; i++) x[i] = Math.max(x[i], x[i - 1] + need(i - 1, i)); }, left = from => { for (let i = Math.min(n - 2, from); i >= 0; i--) x[i] = Math.min(x[i], x[i + 1] - need(i, i + 1)); };
    if (first >= 0) { let a = lo + T[0].l, b = hi - T[n - 1].r; for (let i = 0; i < first; i++) a += need(i, i + 1); for (let i = n - 1; i > first; i--) b -= need(i - 1, i); x[first] = Math.max(a, Math.min(b, x[first])); right(first + 1); left(first - 1); }
    x[0] = Math.max(x[0], lo + T[0].l); right(1); x[n - 1] = Math.min(x[n - 1], hi - T[n - 1].r); left(n - 2); return x;
  }
  put(xs) {
    this.things.forEach((t, i) => {
      const dx = xs[i] - t.x; if (!dx) return; t.x = xs[i];
      for (const b of this.balls) if (b.on === t || t === this.goal && b.home) { b.x += dx; if (!b.home) { b.idle = false; b.still = 0; } }          // what lies on it, or waits beside it, comes along
    });
    for (const b of this.balls) if (!b.home) b.idle = false;
  }
  serve() { for (const b of this.balls) Object.assign(b, { x: this.goal.x + b.spot, y: b.r, vx: 0, vy: 0, spin: 0, on: null, idle: true, home: true, hold: null }); }

  /* ---------------------------------------------------------------- the balls */
  hit(b, nx, ny, deep, bounce) {                                                    // pushed out along the normal, thrown back, and set rolling by the rub
    b.x += nx*deep; b.y += ny*deep; const vn = b.vx*nx + b.vy*ny; if (vn >= 0) return 0;
    const e = -vn < .35 ? 0 : bounce*b.bounce, jn = -(1 + e)*vn; b.vx += nx*jn; b.vy += ny*jn;
    const tx = ny, ty = -nx, slip = b.vx*tx + b.vy*ty - b.spin*b.r, j = clamp(-slip/2.5, -jn*.6 - .002, jn*.6 + .002); b.vx += tx*j; b.vy += ty*j; b.spin -= j*1.5/b.r; return -vn;
  }
  step(dt) {
    const wall = this.half();
    for (const b of this.balls) {
      if (b.idle) continue;
      if (b.hold) { const k = Math.min(1, dt*38), dx = (b.hold[0] - b.x)*16, dy = (b.hold[1] - b.y)*16, f = Math.min(1, 15/(Math.hypot(dx, dy) || 1)); b.vx += (dx*f - b.vx)*k; b.vy += (dy*f - b.vy)*k; b.spin *= 1 - dt*4; } else b.vy -= G*dt;
      b.x += b.vx*dt; b.y += b.vy*dt; let on = null, floor = false;
      const near = (px, py, r, o, t) => {
        const ux = b.x - px, uy = b.y - py, d = Math.hypot(ux, uy); if (d >= b.r + r || d < 1e-6) return; const nx = ux/d, ny = uy/d, f = this.hit(b, nx, ny, b.r + r - d, o.bounce);
        if (ny > .3) on = t; if (ny > .9) floor = true; if (o.net && f > .5) { this.swing.hit.copy(this.netAt(px - t.x, py)); this.swing.force = Math.min(.42, f*.075)*(b.r/FOOT_R); this.swing.t = 0; }
      };
      for (const t of this.things) {
        if (b.x + b.r < t.x - t.l - .1 || b.x - b.r > t.x + t.r + .1) continue;
        for (const s of t.segs) { const ax = t.x + s.a[0], ay = s.a[1], ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1], u = clamp(((b.x - ax)*ex + (b.y - ay)*ey)/(ex*ex + ey*ey), 0, 1); near(ax + ex*u, ay + ey*u, 0, s, t); }
        for (const c of t.dots) near(t.x + c.x, c.y, c.r, c, t);
      }
      if (b.y < b.r) { this.hit(b, 0, 1, b.r - b.y, 1); floor = true; }
      if (b.x < b.r - wall) this.hit(b, 1, 0, b.r - wall - b.x, .8); else if (b.x > wall - b.r) this.hit(b, -1, 0, b.x - wall + b.r, .8);
      b.on = on; if (floor && !b.hold) { const k = Math.exp(-dt*b.drag*2.2), v = Math.hypot(b.vx, b.vy), stop = v < .25 ? Math.exp(-dt*3) : 1; b.vx *= k*stop; b.spin *= k*stop; }
      b.mesh.quaternion.premultiply(roll.setFromAxisAngle(out, -b.spin*dt));
      if (b.hold || !(floor || on) || Math.hypot(b.x - b.sx, b.y - b.sy) > .012) { b.still = 0; b.sx = b.x; b.sy = b.y; } else b.still += dt;          // at rest: has not gone anywhere for a while
      if (b.still > .6) { b.idle = true; b.vx = b.vy = b.spin = 0; }
    }
    const [p, q] = this.balls, dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), R = p.r + q.r;
    if (d < R && d > 1e-6 && !(p.idle && q.idle)) {
      const nx = dx/d, ny = dy/d, M = p.m + q.m, v = (q.vx - p.vx)*nx + (q.vy - p.vy)*ny, a = (R - d)*q.m/M, c = (R - d)*p.m/M; p.x -= nx*a; p.y -= ny*a; q.x += nx*c; q.y += ny*c;
      if (v < 0) { const j = -1.6*v/M; p.vx -= nx*j*q.m; p.vy -= ny*j*q.m; q.vx += nx*j*p.m; q.vy += ny*j*p.m; } for (const b of [p, q]) if (b.idle && Math.hypot(b.vx, b.vy) > .02) { b.idle = false; b.still = 0; b.home = false; }
    }
  }
  /* moves everything on by dt seconds; false once all of it has come to rest */
  tick(dt) {
    this.last = Math.min(this.last + dt, .06); while (this.last >= 1/300) { this.step(1/300); this.last -= 1/300; }
    const s = this.swing; if (s.t < 2.3) { s.t += dt; sway(this.nets, s.hit, s.force, s.t); }
    return s.t < 2.3 || this.balls.some(b => !b.idle);
  }

  /* ---------------------------------------------------------------- drawing */
  /* w, h: the page. base: the height of the line. scale: points for one unit. whole: the canvas covers the page; otherwise only a strip along the line */
  look(v) { Object.assign(this.view, v); }
  at(px, py) { const { w, h, base, scale } = this.view; return [(px - w/2)/scale, ((h - py - base)/scale - FRONT*SIN)/COS]; }             // from the page into the plane of the balls
  spot(x, y) { const { w, h, base, scale } = this.view; return [w/2 + x*scale, h - base - (y*COS + FRONT*SIN)*scale]; }                    // and back
  render() {
    const { w, h, base, scale, whole } = this.view, dpr = Math.min(devicePixelRatio || 1, 2), low = whole ? base : .45*scale, tall = whole ? h : Math.ceil(4.9*scale), size = [w, tall, dpr].join();
    if (size !== this.size) { this.size = size; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, tall); }
    this.canvas.style.transform = whole ? 'none' : `translate3d(0, ${h - base - tall + low}px, 0)`;
    this.things.forEach(t => { const k = t === this.home ? 1 : Math.max(.001, this.pop); t.g.position.set(t.x, t.lift, 0); t.g.scale.setScalar(k); });
    for (const b of this.balls) { const up = b.on ? b.on.lift : b.home ? this.goal.lift : 0, k = Math.max(.001, this.pop); b.mesh.position.set(b.x, b.y + up, 0); b.mesh.scale.setScalar(k); const f = clamp(1 - (b.y - b.r)/(b.r*3), 0, 1); b.shade.position.set(b.x, .002, 0); b.shade.scale.setScalar(k); b.shade.visible = f > .01; b.shade.children[0].material.opacity = .5*f; }
    const c = this.camera, up = -FRONT*SIN; c.left = -w/2/scale; c.right = w/2/scale; c.bottom = up - low/scale; c.top = up + (tall - low)/scale; c.position.set(0, SIN*40, COS*40); c.rotation.set(-TILT, 0, 0); c.updateProjectionMatrix();
    const s = this.sun.shadow.camera, xs = this.things.flatMap(t => [t.x - t.l, t.x + t.r]).concat(this.balls.map(b => b.x)), l = Math.min(...xs) - .6, r = Math.max(...xs) + .6, mid = (l + r)/2, reach = (r - l)/2*Math.sqrt(1 - LIGHT.x*LIGHT.x) + 1.5;
    this.sun.position.copy(LIGHT).multiplyScalar(30); this.sun.position.x += mid; this.sun.target.position.set(mid, 0, 0); if (s.top !== reach) { s.top = reach; s.bottom = -reach; s.left = -3.6; s.right = 3.6; s.near = 5; s.far = 60; s.updateProjectionMatrix(); }
    this.renderer.render(this.scene, c);
  }
}
const roll = new THREE.Quaternion(), out = V(0, 0, 1);
