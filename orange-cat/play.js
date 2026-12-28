// What the cat does with its things: running, a nap on the carpet with a good stretch after it, the scratching post, football and the tennis ball.
import * as THREE from 'three';
import { FOOT_R, BALL_R, RUG, POST, GOAL } from './toys.js';

export function makePlay({ act, me, want, begin, face, toward, settle, route, toys, skull, limbs, shared, camera, canvas, controls, hint, V, clamp, lerp, ss, wrap, HOME, WALK, RUN }) {
  const G = 7.4, swell = (t, a, b, c, d) => ss(a, b, t)*ss(d, c, t), at = V(), tmp = V(), tmp2 = V();
  const go = k => { act.stage = k; act.u = 0; act.b = 0; }, hop = v => { if (me.y <= 0) me.vy = v; };
  const world = (x, y, z) => { const c = Math.cos(me.h), s = Math.sin(me.h); return { x: me.x + x*c + z*s, y, z: me.z - x*s + z*c }; };          // from the cat's own axes to the room

  /* ------------------------------------------------------------------ run: two big laps, a turn through the middle, a lap the other way, and home */
  const LAPS = (() => { const p = [[0, 0], [.02, .10]]; for (let a = .18; a < Math.PI*5.5; a += Math.PI/7) p.push([1.08*Math.sin(a), -.46 + .62*Math.cos(a)]); return route([...p, [-.95, -.02], [-.62, .10], [-.18, -.20], [.28, -.66], [.70, -1.02], [1.06, -.72], [1.04, -.16], [.66, .14], [.10, .17], [-.50, .14], [-.98, -.12], [-1.04, -.62], [-.66, -1.0], [-.16, -1.02], [.06, -.74], [.02, -.40], [0, -.16], [0, 0]]); })();
  function run(dt) {
    act.u += dt; const u = act.u; want.sit = 0; want.zoom = me.wide; want.smile = .8; want.tail = .4;
    if (act.stage === 0) {                                                // crouches, wiggles, and is off
      if (Math.hypot(me.x, me.z) > .30 && me.sit < .5) { toward(0, 0, RUN, 6); act.u = 0; return; }
      face(HOME, 9, 7); if (me.sit > .1) { act.u = 0; return; } want.low = 1; want.wig = ss(.1, .3, u); if (u > .75) { go(1); act.s = 0; act.o = [me.x, me.z, wrap(me.h)]; }
    } else if (act.stage === 1) {
      const o = act.o, p = LAPS.at(act.s = Math.min(LAPS.len, act.s + LAPS.at(act.s).v*ss(-.12, .22, u)*dt)), k = 1 - ss(0, 1.6, act.s), left = LAPS.len - act.s; want.at = { x: p.x + o[0]*k, z: p.z + o[1]*k, h: p.h + o[2]*k, v: p.v }; want.gaze = left < .5 ? 1 : 0; want.jaw = .22; want.zoom = me.wide; if (left < .01) go(2);
    } else { face(HOME, 6); want.sit = 1; want.jaw = .25*ss(1.6, .9, u); want.smile = 1; want.blush = ss(.2, .6, u)*ss(2.4, 1.8, u); want.happy = want.close = u > .7 && u < 1.9 ? 1 : 0; if (u > 2.4) begin('idle'); }
  }

  /* ------------------------------------------------------------------ awake: onto the carpet, once round, curls up and sleeps; then it wakes and stretches from end to end */
  const BED = -1.32, asleep = () => act.name === 'awake' && act.stage >= 2 && act.stage <= 4;
  function rouse() { if (act.name !== 'awake' || act.stage < 2 || act.stage > 3) return false; go(4); return true; }
  function awake(dt) {
    act.u += dt; const u = act.u; want.sit = 0; want.zoom = Math.min(1, me.wide*1.12); want.tilt = 0;
    if (act.stage === 0) { if (toward(RUG.x + .12, RUG.z - .02, WALK*1.2, 5) < .08 || act.b) { act.b = 1; want.v = 0; face(BED, 7, 4.5); if (Math.abs(wrap(BED - me.h)) < .15 && me.sit < .02) go(2); } }          // straight to bed
    else if (act.stage === 2) { want.gaze = 0; if (me.lie < .03) { face(BED, 7); } if (u > .15) { want.lie = 1; want.curl = ss(.5, 1.0, u); want.close = ss(1.4, 2.6, u); } if (u > 2.8) { go(3); hint('Tap the cat to wake it'); } }
    else if (act.stage === 3) { want.gaze = 0; want.lie = want.curl = want.close = 1; want.doze = 1; want.smile = .5; if (u > 7) { go(4); } }
    else if (act.stage === 4) {                                           // one eye, a lift of the head, a big yawn
      if (u < .05) hint(''); const y = swell(u, .75, 1.15, 1.45, 1.75); want.lie = 1; want.curl = 1 - ss(.35, .8, u); want.close = Math.max(1 - ss(.10, .45, u), y); want.jaw = 1.05*y; want.nod = -.30*y; want.gaze = u > .5 ? 1 : 0; if (u > 1.8) go(5); }
    else if (act.stage === 5) { face(BED, 6); if (me.lie < .02 && me.sit < .02 && u > .3) go(6); }
    else if (act.stage === 6) {                                           // down in front with the paws far out and the whole back drawn long; then up and forward onto them, each hind leg pulled out behind in turn; a round back; a quick shake
      want.gaze = 0; const bow = swell(u, 0, .45, 1.30, 1.75), y = swell(u, .45, .75, 1.10, 1.35), on = swell(u, 1.60, 1.95, 2.95, 3.25), hump = swell(u, 3.10, 3.45, 3.80, 4.15), quiver = Math.sin(u*46)*.012*(swell(u, .55, .75, 1.10, 1.30) + swell(u, 2.0, 2.2, 2.7, 2.95));
      want.bow = 1.55*bow; want.long = .32*bow + .25*on - .10*hump + quiver; want.jaw = .95*y; want.close = Math.max(swell(u, .25, .45, 1.35, 1.60), swell(u, 1.85, 2.0, 2.9, 3.1), swell(u, 3.2, 3.4, 3.8, 4.0), swell(u, 4.18, 4.25, 4.75, 4.9)); want.nod = -.42*bow - .24*on + .42*hump; want.neck = bow > .01 || on > .01 ? [.03*on, .06*bow + .07*on] : null;
      want.hind = [swell(u, 1.65, 1.95, 2.20, 2.42), swell(u, 2.35, 2.65, 2.90, 3.12)]; want.hump = hump; want.shake = swell(u, 4.15, 4.30, 4.55, 4.90); want.smile = .7; if (u > 5.0) go(7); }
    else { want.gaze = 1; face(HOME + .1, 5); if (Math.abs(wrap(HOME + .1 - me.h)) < .12) act.b = 1; want.sit = act.b; want.smile = 1; want.happy = want.close = u > 1.5 && u < 2.6 ? 1 : 0; want.blush = ss(1.2, 1.7, u)*ss(3.0, 2.5, u); if (u > 3.4) begin('idle'); }
  }

  /* ------------------------------------------------------------------ the scratching post */
  const PH = POST.ph, REACH = .61, spot = V(POST.x - Math.sin(PH)*REACH, 0, POST.z - Math.cos(PH)*REACH);
  function onPost(side, y, off = 0) { const x = side*.062, z = REACH - Math.sqrt(POST.r*POST.r - x*x) - .010 - off, c = Math.cos(PH), s = Math.sin(PH); return { x: spot.x + x*c + z*s, y, z: spot.z - x*s + z*c, t: -1.42 }; }
  function scratch(dt) {
    act.u += dt; const u = act.u; want.sit = 0; want.focus = [.10, 0]; want.zoom = me.high; want.tall = me.tallY; want.tilt = 0; want.tail = .3;
    if (act.stage === 0) { if (toward(spot.x, spot.z, WALK*1.3, 5) < .05 || act.b) { act.b = 1; want.v = 0; face(PH, 7, 4); if (Math.abs(wrap(PH - me.h)) < .04 && me.sit < .02) go(1); } want.eye = toys.bob.at; return; }
    if (act.stage < 3) { want.at = { x: lerp(me.x, spot.x, 1 - Math.exp(-dt*8)), z: lerp(me.z, spot.z, 1 - Math.exp(-dt*8)), h: me.h + wrap(PH - me.h)*(1 - Math.exp(-dt*8)), v: 0 }; want.rear = 1; }
    const HI = 1.50, LO = 1.10;
    if (act.stage === 1) {                                               // up it goes, as long as it can make itself; then claws in and down: one paw, then the other
      const T = Math.max(0, u - 1.25), rate = 2.2, k = ss(0, .3, T); want.paws = [-1, 1].map((s, i) => { const p = (T*rate + i*.5) % 1, d = p/.55, down = p < .55, up = down ? 0 : (p - .55)/.45, y = down ? lerp(HI, LO, d*d*(3 - 2*d)) : lerp(LO, HI, ss(0, 1, up)); return onPost(s, lerp(lerp(1.05, HI, ss(.1, .75, u)), y, k), up ? .055*Math.sin(up*Math.PI)*k : 0); });
      const f = Math.sin(T*rate*Math.PI*4); want.long = lerp(.42*ss(.25, .8, u), .36 - .09*f, k); want.pull = (.5 + .5*f)*k; toys.shaft.rotation.z = -.0035*f*k; want.eye = tmp2.set(POST.x, 1.72, POST.z); want.side = -.42; want.happy = want.close = swell(u, .55, .75, 1.15, 1.35); want.smile = .9; if (u > 5.4) { toys.shaft.rotation.z = 0; go(2); act.hitT = -1; }
    } else if (act.stage === 2) {                                        // reaches up for the ball on its string and pats it, left and right
      const B = toys.bob.at, T = .58, wait = .35, q = (u - wait)/T, n = Math.floor(q), p = q - n, i = n & 1; want.eye = B; want.side = -.22; want.smile = 1; want.long = .27 + .05*Math.sin(p*Math.PI); want.neck = [.02, -.03]; want.paws = [onPost(-1, 1.22), onPost(1, 1.22)];
      if (n >= 0 && n < 7) {
        const s = i ? 1 : -1, big = n === 6, c = Math.cos(PH), a = Math.sin(PH), hx = POST.x + toys.rest.x - me.x, hz = POST.z + toys.rest.z - me.z, bx = hx*c - hz*a, bz = hx*a + hz*c, side = big ? .20 : .16, x = bx + (p < .40 ? s*side*ss(0, .28, p) : lerp(s*side, -s*.04, ss(.40, .60, p))), y = lerp(1.22, POST.up - .02, ss(0, .30, p) - ss(.74, 1, p)); want.paws[i] = { ...world(x, y, bz - .035), t: -1.0 };
        const P = me.pawAt[i]; if (act.hitT !== n && p > .40 && (B.distanceTo(P) < POST.ball + .07 || p > .58)) { act.hitT = n; const f = big ? 1.75 : 1.05; toys.tap(-s*c*f - a*f*.35, s*a*f - c*f*.35); }
      }
      if (q > 7.4) go(3);
    } else { want.eye = u < 1.3 ? toys.bob.at : null; if (me.rear < .12) { if (act.b < 1) act.b = u; const k = u - act.b; if (k < 1.0) { want.v = -.62; face(PH, 5); } else { face(.2, 6); if (k > 1.5) want.sit = 1; } } want.smile = 1; want.happy = want.close = u > 3.2 && u < 4.2 ? 1 : 0; want.blush = ss(2.8, 3.2, u)*ss(4.8, 4.2, u); if (u > 5.0) begin('idle'); }
  }

  /* ------------------------------------------------------------------ balls: one flies, rolls and bounces at a time */
  const ball = { kind: '', r: BALL_R, mesh: null, on: false, mode: 'free', p: V(), v: V(), in: false, goal: V(), slip: V(), age: 0 }, aim = V(), nose = V(), mouth = V(), air = { n: 0, dur: 1, left: 0 };
  const F = { shot: false, n: 0 };
  function bring(kind) { for (const m of [toys.foot, toys.tennis]) m.visible = false; ball.kind = kind; ball.r = kind === 'foot' ? FOOT_R : BALL_R; ball.mesh = kind === 'foot' ? toys.foot : toys.tennis; ball.on = true; ball.mesh.visible = true; ball.in = F.shot = false; ball.v.set(0, 0, 0); ball.age = 0; }
  function putAway() { if (!ball.on) return; ball.on = false; ball.mesh.visible = false; if (held !== null) { held = null; controls.enabled = true; } hint(''); }
  const noseAt = out => skull.localToWorld(out.set(0, -.215, .380)), mouthAt = out => skull.localToWorld(out.set(0, -.385, .350));
  function pitch() {                                                     // the football's field: a soft fence, the frame of the goal, and the net inside it
    const { gx, gz, w, h, d, top, deep } = GOAL, p = ball.p, v = ball.v, R = ball.r; let a = p.x*gx + p.z*gz - d, l = p.x*gz - p.z*gx, va = v.x*gx + v.z*gz, vl = v.x*gz - v.z*gx;
    const put = () => { p.x = gx*(a + d) + gz*l; p.z = gz*(a + d) - gx*l; v.x = gx*va + gz*vl; v.z = gz*va - gx*vl; };
    if (ball.in) {
      const back = lerp(deep, top, clamp(p.y/h)) - R*.8; if (a > back) { if (va > .4) { toys.net.hit.set(l, p.y, back + R*.8); toys.net.force = Math.min(.20, va*.05); toys.net.t = 0; } a = back; if (va > 0) va *= -.16; vl *= .5; v.y *= .5; }
      const s = w/2 - R; if (Math.abs(l) > s) { l = Math.sign(l)*s; if (vl*l > 0) vl *= -.2; } if (p.y > h - R) { p.y = h - R; if (v.y > 0) v.y *= -.2; } if (a < R*.6) { a = R*.6; if (va < 0) va = 0; } va *= .985; vl *= .985; put(); return; }
    const open = Math.abs(l) < w/2 - R*.8 && p.y < h - R*.6; if (a > -R && va > 0) { if (!open) { a = -R; va *= -.5; put(); } else if (a > 0) { ball.in = true; return; } }
    const D = Math.hypot(p.x, p.z), Y = 1.0, on = va > .3 && a < 0 && Math.abs(l + vl*(-a/va)) < w/2 - R*.8; if (D > Y && !on) { const nx = p.x/D, nz = p.z/D, k = v.x*nx + v.z*nz; if (k > 0) { v.x -= nx*k*1.5; v.z -= nz*k*1.5; } v.x -= nx*(D - Y)*.12; v.z -= nz*(D - Y)*.12; }
  }
  function bump() {                                                      // the cat is solid: the same round shapes that throw its shadow
    if (F.shot || ball.age < .35 && ball.kind === 'foot') return; const O = shared.uOcc.value; const catching = ball.kind === 'ball' && act.stage === 'chase' && me.dip > .2; for (let i = 0; i < 12; i++) { const s = O[i]; if (s.w <= 0 || catching && (i === 0 || i > 3)) continue; tmp.set(ball.p.x - s.x, ball.p.y - s.y, ball.p.z - s.z); const d = tmp.length(), m = s.w*(i < 4 ? 1.08 : 1) + ball.r; if (d >= m || d < 1e-4) continue; tmp.divideScalar(d); if (ball.p.y < ball.r + .03 && tmp.y < 0) { tmp.y = 0; tmp.normalize(); } ball.p.addScaledVector(tmp, Math.min(m - d, .02)); const k = ball.v.dot(tmp); if (k < 0) ball.v.addScaledVector(tmp, -k*1.35); }
  }
  function moveBall(dt) {
    if (!ball.on) return; const p = ball.p, v = ball.v; ball.age += dt;
    if (ball.mode === 'held') { tmp2.copy(p); p.lerp(hand, 1 - Math.exp(-dt*30)); v.copy(p).sub(tmp2).divideScalar(dt); }
    else if (ball.mode === 'air') {                                      // in the air over the nose: free flight, always timed to come down on its tip
      noseAt(tmp); tmp.y += ball.r*.96; tmp.z += Math.cos(me.h)*.02; air.left -= dt;
      if (air.left > 0) { const t = Math.max(air.left, dt); v.copy(tmp).sub(p).divideScalar(t); v.y += G*t/2; p.addScaledVector(v, dt); p.y -= G*dt*dt/2; }
      else { p.copy(tmp); air.hit = 0; if (--air.n > 0) { air.dur = air.left = air.n % 3 === 1 ? .66 : .50; } else { ball.mode = 'free'; ball.age = 0; v.set(GOAL.gx*.34, 1.5, GOAL.gz*.34 + .10); } } }
    else if (ball.mode === 'guide') {                                    // rolls to where it is wanted
      const gx = ball.goal.x - p.x, gz = ball.goal.z - p.z, d = Math.hypot(gx, gz), s = Math.min(1.9, d*3.2 + .10), k = 1 - Math.exp(-dt*7); v.x += (gx/(d || 1)*s - v.x)*k; v.z += (gz/(d || 1)*s - v.z)*k; v.y = 0; p.y += (ball.r - p.y)*(1 - Math.exp(-dt*12)); p.x += v.x*dt; p.z += v.z*dt; ball.in = false; if (d < .03) { v.set(0, 0, 0); ball.mode = 'rest'; } }
    else if (ball.mode === 'carry') { tmp2.copy(p); p.lerp(ball.goal, 1 - Math.exp(-dt*26)); v.copy(p).sub(tmp2).divideScalar(Math.max(dt, 1e-3)); v.y = 0; }
    else if (ball.mode === 'mouth') { ball.slip.multiplyScalar(Math.exp(-dt*18)); mouthAt(p).add(ball.slip); }
    else if (ball.mode === 'free') {
      v.y -= G*dt; const n = Math.max(1, Math.ceil(v.length()*dt/.03)); for (let i = 0; i < n; i++) { p.addScaledVector(v, dt/n); bump(); }
      if (p.y < ball.r) { p.y = ball.r; const b = v.y < -.45; v.y = b ? -v.y*.60 : 0; if (b) { v.x *= .88; v.z *= .88; } } if (p.y < ball.r + .01) { const f = Math.exp(-dt*(ball.kind === 'foot' ? 1.3 : .9)); v.x *= f; v.z *= f; }
      if (ball.kind === 'foot') pitch(); else { const X = me.span*.92, d = Math.hypot(p.x/X, (p.z + .25)/.85); if (d > 1) { const nx = p.x/X/X, nz = (p.z + .25)/.7225, l = Math.hypot(nx, nz), k = (v.x*nx + v.z*nz)/l; p.x /= d; p.z = (p.z + .25)/d - .25; if (k > 0) { v.x -= nx/l*k*1.6; v.z -= nz/l*k*1.6; } } } }
    if (ball.mode !== 'mouth') { tmp.set(v.z, 0, -v.x); const w = tmp.length(); if (w > .01) ball.mesh.rotateOnWorldAxis(tmp.divideScalar(w), w*dt/ball.r); }
    ball.mesh.position.copy(p);
  }

  /* you can pick the ball up and throw it */
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(), ndc = new THREE.Vector2(), grip = V(), hand = V(), was = V(), flick = V(), floorP = new THREE.Plane(V(0, 1, 0), 0); let held = null, heldAt = 0;
  const point = e => { ndc.set(e.clientX/innerWidth*2 - 1, 1 - e.clientY/innerHeight*2); ray.setFromCamera(ndc, camera); };
  const onBall = e => { if (!ball.on || ball.mode === 'mouth') return false; point(e); return ray.ray.distanceSqToPoint(ball.p) < (ball.r*(ball.kind === 'foot' ? 1.1 : e.pointerType === 'mouse' ? 1.6 : 2.6))**2; };
  const onCat = e => { point(e); if (ray.ray.distanceSqToPoint(tmp.set(me.x, .28, me.z)) < .30) return true; return !!ray.ray.intersectPlane(floorP, tmp) && Math.abs(tmp.x - RUG.x) < RUG.w/2 && Math.abs(tmp.z - RUG.z) < RUG.d/2; };
  addEventListener('pointerdown', e => {                                 // first in line, so the ball wins over turning the view
    if (e.target !== canvas || held !== null) return; if (act.name === 'awake' && onCat(e) && rouse()) return; if (!onBall(e)) return;
    held = e.pointerId; controls.enabled = false; e.stopPropagation(); canvas.setPointerCapture(e.pointerId); camera.getWorldDirection(tmp); tmp.y = 0; plane.setFromNormalAndCoplanarPoint(tmp.normalize(), ball.p); if (!ray.ray.intersectPlane(plane, hand)) hand.copy(ball.p);
    grip.copy(ball.p).sub(hand); hand.copy(ball.p); was.copy(hand); flick.set(0, 0, 0); heldAt = performance.now(); ball.mode = 'held'; ball.in = F.shot = false; hint('');
  }, true);
  addEventListener('pointermove', e => {
    if (held === null) { if (e.target === canvas) canvas.style.cursor = onBall(e) ? 'grab' : ''; return; } if (e.pointerId !== held) return; e.stopPropagation(); point(e); if (!ray.ray.intersectPlane(plane, tmp)) return;
    hand.copy(tmp.add(grip)); hand.x = clamp(hand.x, -me.span, me.span); hand.y = clamp(hand.y, ball.r, 1.5); hand.z = clamp(hand.z, -1, .8); const t = performance.now(), dt = Math.max(.004, (t - heldAt)/1000); heldAt = t; tmp2.copy(hand).sub(was).divideScalar(dt); was.copy(hand); flick.lerp(tmp2, 1 - Math.exp(-dt*28));
  }, true);
  const letGo = e => { if (e.pointerId !== held) return; held = null; controls.enabled = true; e.stopPropagation(); if (!ball.on) return; if (performance.now() - heldAt > 90) flick.set(0, 0, 0); camera.getWorldDirection(tmp); tmp.y = 0; tmp.normalize(); const lift = flick.y; ball.v.copy(flick).multiplyScalar(.8).addScaledVector(tmp, lift*.25); if (lift < 0) ball.v.y *= .35; ball.v.clampLength(0, 4.6); ball.mode = 'free'; ball.age = 1; };
  addEventListener('pointerup', letGo, true); addEventListener('pointercancel', letGo, true);
  const near = () => Math.hypot(ball.p.x - me.x, ball.p.z - me.z), off = () => wrap(Math.atan2(ball.p.x - me.x, ball.p.z - me.z) - me.h);

  /* ------------------------------------------------------------------ football: keeps it up on its nose, drops it, runs round it, a push with the nose, a kick, goal */
  const SEAT = V(-.50, 0, -.10), FACE = .22, FRONT = V(SEAT.x + Math.sin(FACE)*.62, 0, SEAT.z + Math.cos(FACE)*.62), GC = V(GOAL.gx*(GOAL.d + .1), 0, GOAL.gz*(GOAL.d + .1));
  function foot(dt) {
    act.u += dt; act.t += dt; const u = act.u; want.sit = 0; want.focus = [.24, -.12]; want.zoom = me.field; want.tail = .5; want.tilt = 0; want.smile = .8; want.eye = ball.p;
    if (!ball.on) { bring('foot'); ball.p.set(-me.span*1.2 - .5, FOOT_R, .62); ball.mode = 'rest'; act.stage = 'home'; }
    const S = act.stage, d = near(), e = off(); aim.copy(GC).sub(ball.p).setY(0); const far = aim.length(); aim.divideScalar(far || 1); const hg = Math.atan2(aim.x, aim.z), eg = wrap(hg - me.h);
    if (ball.mode === 'held') { act.stage = 'chase'; act.u = 0; F.n = 0; face(me.h + e, 5, 5); if (d < .75) want.v = -.4; return; }
    if (ball.in && !['goal', 'home', 'perch', 'scoop', 'juggle'].includes(S)) { go('goal'); F.shot = false; return; }
    if (S === 'home') {                                                  // to its place; the ball rolls round in front of it
      if (!act.b) { if (toward(SEAT.x, SEAT.z, WALK*1.4, 5) < .06) act.b = 1; } else { face(FACE, 7, 5); if (Math.abs(wrap(FACE - me.h)) < .06) act.b = 2; if (act.b === 2) { want.sit = 1; want.turn = 0; if (ball.mode !== 'guide' && ball.p.distanceTo(tmp.copy(FRONT).setY(FOOT_R)) > .06) { ball.mode = 'guide'; ball.goal.copy(FRONT); } else if (ball.mode === 'rest' && me.sit > .97) go('perch'); } }
    } else if (S === 'perch') { want.sit = 1; want.eye = u < 1.0 || act.t < 9 ? ball.p : null; if (u > (act.t < 9 ? .5 : 4)) { go('scoop'); hint(''); } else if (act.t >= 9 && u > .3) hint('Grab the football and throw it'); }
    else if (S === 'scoop') {                                            // both paws reach out and take the ball, draw it in, the mouth gets hold of it, up it comes, and a toss puts it on the nose
      want.sit = 1; want.eye = null; want.gaze = 0; const out = ss(0, .32, u), pull = ss(.42, .85, u), up = ss(1.08, 1.62, u), toss = ss(1.62, 1.76, u), c = Math.cos(me.h), s = Math.sin(me.h); if (act.b === 0) { act.b = 1; act.from = ball.p.clone(); }
      const z = lerp(.62, .475, pull); want.neck = [lerp(-.10*ss(.1, .8, u), .05, up), lerp(.11*ss(.1, .7, u), .06, up)]; want.nod = lerp(.34*ss(.2, .95, u), -.46, up) - .30*toss; want.jaw = .62*ss(.70, .98, u)*(1 - toss); want.proud = up; want.smile = 1;
      skull.localToWorld(tmp.set(0, -.455, .605)); const f = tmp2.set(me.x + s*z, FOOT_R, me.z + c*z), k = ss(.95, 1.22, u); ball.mode = 'carry'; ball.goal.copy(f).lerp(tmp, k); if (ball.goal.y < FOOT_R) ball.goal.y = FOOT_R; if (u < .42) ball.goal.copy(act.from).setY(FOOT_R);
      const dx = ball.p.x - me.x, dz = ball.p.z - me.z, bx = dx*c - dz*s, bz = dx*s + dz*c, W = lerp(.225, .165, ss(.28, .42, u)); if (u < 1.70) want.paws = [-1, 1].map(q => ({ ...world(bx + q*W, lerp(lerp(.10, ball.p.y + .02, out), ball.p.y - .05, up), bz + lerp(-.03, -.02, pull)), t: -.75 }));
      if (u > 1.74) { air.n = 7; air.dur = air.left = .62; air.hit = 9; ball.mode = 'air'; go('juggle'); } }
    else if (S === 'juggle') {                                           // nose to the sky; the head gives a little under the ball and pushes it up again
      want.sit = 1; want.eye = null; want.gaze = 0; air.hit += dt; const t = air.hit; want.nod = -1.02 + (t < .24 ? .16*Math.sin(t/.24*Math.PI) : 0) - (air.left < .14 ? .10*Math.sin((.14 - air.left)/.14*Math.PI) : 0); want.smile = 1; if (ball.mode !== 'air') { go('chase'); F.n = 0; } }
    else if (S === 'chase') {                                            // round to the far side, so that ball and goal are both straight ahead
      const slow = Math.hypot(ball.v.x, ball.v.z) < .30 && ball.p.y < FOOT_R + .03, ax = me.x - ball.p.x, az = me.z - ball.p.z, along = ax*aim.x + az*aim.z, lat = ax*aim.z - az*aim.x, s = lat < 0 ? -1 : 1; if (u < .5) { want.sit = 0; return; }
      if (slow && along < -.60 && along > -1.7 && Math.abs(lat) < .16) { face(hg, 7, 6); if (Math.abs(eg) < .10) go(F.n < 1 && far > .75 ? 'nose' : 'run'); return; }          // already behind it
      if (along > -.45 && Math.abs(lat) < .62) { const b = along > .15 ? 0 : 1; toward(ball.p.x + aim.z*s*.74 - aim.x*b*.7, ball.p.z - aim.x*s*.74 - aim.z*b*.7, RUN*.75, 6); return; }
      if (toward(ball.p.x - aim.x*1.08, ball.p.z - aim.z*1.08, RUN*.8, 6) < .20) { face(hg, 7, 6); want.v *= .4; if (slow && Math.abs(eg) < .14) { go(F.n < 1 && far > .75 ? 'nose' : 'run'); } } if (u > 7) go('nose');
    } else if (S === 'nose') { face(me.h + e, 6, 4); want.v = me.bow > .3 ? .75 : .3; want.bow = .55*ss(1.15, .95, d); want.eye = null; want.gaze = 0; want.nod = .34*ss(1.15, .95, d); noseAt(nose); if (nose.distanceTo(ball.p) < FOOT_R + .035 || d < .68) { const roll = clamp(far - .95, .15, .6); ball.v.set(aim.x*roll*1.3, .25, aim.z*roll*1.3); ball.age = 0; F.n++; go('pass'); } if (u > 3) go('chase'); }
    else if (S === 'pass') { want.nod = -.25*ss(.2, 0, u); if (u > .7) go(far > .55 && Math.abs(eg) < .5 ? 'run' : 'chase'); }
    else if (S === 'run') { face(me.h + e, 7, 5); want.v = RUN*clamp(Math.cos(e)*1.4 - .3, .1, 1); if (d < .62 && Math.abs(e) < .5) { act.leg = Math.sin(e) > 0 ? 1 : 0; go('kick'); act.leg0 = 0; } if (u > 3) go('chase'); }
    else if (S === 'kick') {                                             // the paw comes through and meets it: low, hard, straight for the net
      want.v = u < .16 ? 1.2 : 0; const i = act.leg ?? 0, s = i ? 1 : -1; if (u < .34) { const w = world(s*.07, .10 + .16*ss(.10, .30, u), lerp(.18, .62, ss(.04, .20, u))); want.paws[i] = { ...w, t: -.9 }; }
      if (u > .15 && !act.b) { act.b = 1; F.shot = true; ball.age = 0; const t = Math.max(.14, far/3.9), side = Math.sin(act.t*7)*.22; ball.v.set(aim.x*far/t + aim.z*side/t, (.36 + .10*Math.sin(act.t*5) - ball.p.y)/t + G*t/2, aim.z*far/t - aim.x*side/t); } if (u > 1.6) { F.shot = false; go('chase'); } }
    else if (S === 'goal') {                                             // a great leap with a full turn in the air, up on its hind legs with both paws thrown high, a little dance from side to side, and a bow with a beaming face
      want.eye = null; want.gaze = 1; want.smile = 1; want.blush = ss(.2, .6, u); want.tail = 1; if (act.b === 0) { act.b = 1; toys.burst(); act.h0 = me.h; act.o = [me.x, me.z]; }
      const turned = ss(.30, .92, u), out = ss(.25, 1.0, u), D = u - 1.12, X = lerp(act.o[0], Math.min(act.o[0], .12), out), Z = lerp(act.o[1], .22, out); if (u < 1.02) want.at = { x: X, z: Z, h: act.h0 + (wrap(.10 - act.h0) + Math.PI*2)*turned, v: 0 }; else { const h = .10 + .12*Math.sin(D*Math.PI*2/.72)*ss(0, .3, D)*ss(2.9, 2.6, D); want.at = { x: me.x, z: me.z, h: me.h + wrap(h - me.h)*(1 - Math.exp(-dt*10)), v: 0 }; }
      if (u < .26) want.low = .9; if (act.b === 1 && u > .26) { act.b = 2; hop(2.35); } want.jaw = .72*ss(.25, .45, u)*ss(4.1, 3.7, u)*(.80 + .20*Math.sin(u*11)); want.happy = want.close = u > .95 && u < 4.7 ? 1 : 0;
      if (D > 0 && D < 2.75) {                                           // the dance
        const n = Math.floor(D/.36), beat = Math.sin(D*Math.PI*2/.72), w = ss(0, .25, D), up = ss(.12, .50, D)*ss(2.75, 2.45, D); want.rear = 1; want.proud = 1; want.long = .10; want.tilt = .15*beat*w; want.wig = 0; if (D > .30 && act.n !== n && me.y <= 0) { act.n = n; me.vy = .62; }
        want.paws = [-1, 1].map(q => ({ ...world(q*lerp(.17, .40, up), lerp(.62, 1.27, up) + .10*q*beat*w, lerp(.50, .10, up)), t: lerp(-.6, -1.9, up) })); }
      else if (D >= 2.75) { want.sit = D > 3.1 ? 1 : 0; want.nod = .22*swell(D, 3.5, 3.75, 3.95, 4.2); want.happy = want.close = D < 4.5 ? 1 : 0; }
      if (D > 4.7) go('home'); }
  }

  /* ------------------------------------------------------------------ tennis ball: chases it, catches it in its mouth, brings it back and lays it down */
  function tennis(dt) {
    act.u += dt; act.t += dt; const u = act.u; want.sit = 0; want.zoom = me.wide; want.tail = .5; want.tilt = 0; want.smile = .7; want.eye = ball.p; const say = 'Throw the ball';
    if (!ball.on) { bring('ball'); ball.p.set(me.span*.86, 1.0, .10); ball.v.set(-1.55, .7, -.45); ball.mode = 'free'; act.stage = 'chase'; }
    const d = near(), e = off(), S = act.stage;
    if (ball.mode === 'held') { act.stage = 'chase'; act.u = 0; face(me.h + e, 5, 5); if (d > 1.0) want.v = WALK*.8*clamp(Math.cos(e)); if (d < .85 && ball.p.y > .30 && ball.p.y < 1.25 && Math.abs(e) < .6 && me.sit < .05) { const i = Math.floor(act.t*2.2) % 2, k = act.t*2.2 % 1; if (k < .6) want.paws[i] = { x: lerp(me.x, ball.p.x, .62), y: ball.p.y - .06, z: lerp(me.z, ball.p.z, .62), t: -1.1 }; } return; }          // you hold it up: the paws go for it
    if (S === 'chase') {
      mouthAt(mouth); const gap = mouth.distanceTo(ball.p), v = Math.hypot(ball.v.x, ball.v.z), lead = clamp(d*.22, 0, .4), x = ball.p.x + ball.v.x*lead, z = ball.p.z + ball.v.z*lead, r = Math.hypot(x - me.x, z - me.z), E = wrap(Math.atan2(x - me.x, z - me.z) - me.h), low = ball.p.y < .22 && Math.abs(ball.v.y) < 1.4, R = .67;
      want.turn = clamp(E*7, -6.5, 6.5); want.v = r > R + .25 ? RUN*clamp(Math.cos(E)*1.5 - .35, .12, 1) : clamp((r - R)*5, -.9, 1.4) + v*.7*clamp(Math.cos(E)); if (r < .45) want.v = -.8;
      if (low) { const k = ss(1.20, .80, d)*ss(.9, .4, Math.abs(e)); want.bow = 1.15*k; want.dip = k; want.nod = .55*k; if (k > .5) { const over = (ball.p.x - mouth.x)*Math.sin(me.h) + (ball.p.z - mouth.z)*Math.cos(me.h); want.v = clamp(over*6, -.8, 1.1) + v*.7*clamp(Math.cos(E)); } if (k > .3) { want.eye = null; want.gaze = 0; } want.jaw = .75*ss(1.0, .78, d); }
      else if (d < 1.0 && ball.p.y > .55 && ball.p.y < 1.25 && Math.abs(e) < .5) { want.jaw = .8; if (ball.p.y > .85 && ball.v.y < .6 && d < .9) hop(1.5); }
      if (gap < .165 + .10*ss(2, 4, u) && me.jaw > .25) { ball.mode = 'mouth'; ball.slip.copy(ball.p).sub(mouth); go('proud'); }
    } else if (S === 'proud') { want.eye = null; want.jaw = .55; want.smile = 1; want.happy = 1; if (u > .7) go('bring'); }
    else if (S === 'bring') { want.eye = null; want.jaw = .55; want.smile = 1; if (!act.b) { if (toward(0, -.12, RUN*.6, 5) < .10) act.b = 1; } else { face(HOME, 7, 5); if (Math.abs(wrap(HOME - me.h)) < .06) { go('drop'); } } }
    else if (S === 'drop') { want.eye = null; want.gaze = 0; const k = swell(u, 0, .35, .60, .95); want.bow = k; want.dip = k; want.nod = .45*k; want.jaw = u < .42 ? .55 : .9*ss(.9, .6, u); if (u > .46 && ball.mode === 'mouth') { ball.mode = 'free'; ball.age = 0; ball.v.set(.05, 0, .30); } if (u > 1.0) { go('wait'); hint(say); } }
    else if (S === 'wait') { want.sit = 1; want.eye = u % 3.4 < 1.3 ? null : ball.p; want.happy = 0; if (ball.p.length() > .95 && ball.v.length() > .8) { go('chase'); hint(''); } if (u > 5.5) { hint(''); go('bat'); } }
    else if (S === 'bat') {                                              // nobody throws it, so it gives it a smack itself
      if (me.sit > .03) return; const i = ball.p.x > me.x ? 1 : 0, s = i ? 1 : -1; if (act.b === 0) { face(me.h + e, 6, 4); want.v = clamp((d - .44)*4, -.7, .7); if (Math.abs(d - .44) < .05 && Math.abs(e) < .2 || u > 3) { act.b = 1; act.hit0 = u; act.leg = i; } }
      else { const q = u - act.hit0, L = act.leg ?? 0, a = L ? 1 : -1, w = world(a*lerp(.13, -.02, ss(.22, .34, q)), lerp(.16, .05, ss(.2, .32, q)), .36); want.paws[L] = { ...w, t: -.5 }; if (q > .30 && act.b === 1) { act.b = 2; const h = me.h - a*.65; ball.v.set(Math.sin(h)*1.9, 1.0, Math.cos(h)*1.9); ball.age = 0; } if (q > .5) go('chase'); } }
  }

  /* everything a move brought along goes when another begins */
  function leave(name) { if (ball.on && (name === 'foot' ? 'foot' : name === 'ball' ? 'ball' : '') !== ball.kind) putAway(); toys.shaft.rotation.z = 0; hint(''); }
  const moves = { run, awake, post: scratch, foot, ball: tennis };
  return { moves, ball, moveBall, asleep, rouse, leave, LAPS };
}
