// What the cat does with its things: running, a nap on its cushion with a good stretch after it, the scratching post, football and the tennis ball.
import * as THREE from 'three';
import { FOOT_R, BALL_R, RUG, POST, GOAL } from './toys.js';
import { makeFood } from './food.js';
import { makeBalloons } from './balloon.js';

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

  /* ------------------------------------------------------------------ awake: onto the cushion, curls up and sleeps; then it wakes and stretches from end to end */
  const BED = -1.32, asleep = () => act.name === 'awake' && act.stage >= 2 && act.stage <= 4;
  function rouse() { if (act.name !== 'awake' || act.stage < 2 || act.stage > 3) return false; go(4); return true; }
  function awake(dt) {
    act.u += dt; const u = act.u; want.sit = 0; want.zoom = Math.min(1, me.wide*1.12); want.tilt = 0;
    if (act.stage === 0) { if (toward(RUG.x + .12, RUG.z - .02, WALK*1.2, 5) < .08 || act.b) { act.b = 1; want.v = 0; face(BED, 7, 4.5); if (Math.abs(wrap(BED - me.h)) < .15 && me.sit < .02) go(2); } }          // straight to bed
    else if (act.stage === 2) { want.gaze = 0; if (me.lie < .03) { face(BED, 7); } if (u > .15) { want.lie = 1; want.curl = ss(.5, 1.0, u); want.close = ss(1.4, 2.6, u); } if (u > 2.8) { go(3); hint('Tap the cat to wake it'); } }
    else if (act.stage === 3) { want.gaze = 0; want.lie = want.curl = want.close = 1; want.doze = 1; want.smile = .5; if (u > 7) { go(4); } }
    else if (act.stage === 4) {                                           // the whole of it gets up, still half asleep: heavy lids, the head hanging; and without a stop it goes on into the stretch
      if (u < .05) hint(''); want.lie = u < .12 ? 1 : 0; want.curl = 1 - ss(.02, .40, u); want.close = lerp(1, .56, ss(.15, .60, u)) + .30*swell(u, .70, .82, .84, 1.0); want.drowsy = 1; want.nod = .07*ss(.2, .6, u); want.tilt = .10*ss(.3, .7, u); want.gaze = 0; want.smile = .4; if (u > 1.12) go(6); }
    else if (act.stage === 6) {                                           // first the front: the chest goes forward and up over the arms, each hind leg drawn out behind in turn; then it sinks back, chest down, arms out long and the bottom high in the air, with a big yawn; a round back; a quick shake
      want.gaze = 0; const on = swell(u, -.10, .32, 1.42, 1.80), bow = swell(u, 1.55, 2.10, 3.10, 3.60), y = swell(u, 2.15, 2.50, 2.85, 3.10), hump = swell(u, 3.45, 3.80, 4.15, 4.50), quiver = Math.sin(u*46)*.010*(swell(u, .40, .6, 1.15, 1.35) + swell(u, 2.30, 2.50, 2.90, 3.10));
      want.bow = 1.32*bow; want.long = .26*bow + .30*on - .10*hump + quiver; want.jaw = .95*y; want.close = Math.max(.56*ss(2.2, 1.7, u), swell(u, .25, .5, 1.25, 1.5), swell(u, 2.05, 2.25, 3.05, 3.3), swell(u, 3.55, 3.75, 4.15, 4.35), swell(u, 4.53, 4.60, 5.10, 5.25)); want.drowsy = ss(2.2, 1.7, u); want.nod = .07*ss(.35, 0, u) - .42*bow - .24*on + .42*hump; want.neck = bow > .01 || on > .01 ? [.05*on, .06*bow + .10*on] : null;
      want.hind = [swell(u, .02, .34, .68, .96), swell(u, .62, .92, 1.32, 1.58)]; want.hump = hump; want.shake = swell(u, 4.50, 4.65, 4.90, 5.25); want.smile = .7; if (u > 5.35) go(7); }
    else { want.gaze = 1; face(HOME + .1, 5); if (Math.abs(wrap(HOME + .1 - me.h)) < .12) act.b = 1; want.sit = act.b; want.smile = 1; want.happy = want.close = u > 1.5 && u < 2.6 ? 1 : 0; want.blush = ss(1.2, 1.7, u)*ss(3.0, 2.5, u); if (u > 3.4) begin('idle'); }
  }

  /* ------------------------------------------------------------------ the scratching post */
  const PH = POST.ph, REACH = .565, spot = V(POST.x - Math.sin(PH)*REACH, 0, POST.z - Math.cos(PH)*REACH);
  const AWAY = .97, stand = d => ({ x: POST.x - Math.sin(PH)*d, z: POST.z - Math.cos(PH)*d }), WAIT = stand(AWAY), eyeAt = V(), watchAt = V();
  /* nothing goes through the post: head, chest and hips are kept outside its shaft. Up against it, the reach itself keeps the distance */
  function solid(dt) {
    const k = toys.post.pop*ss(.60, .12, me.rear); if (k < .02 || toys.post.pop < .3) return; const c = Math.cos(me.h), s = Math.sin(me.h);
    for (const [z, y, r] of [[.50, .80, .26], [.18, .50, .23], [-.10, .50, .24], [-.40, .50, .26], [-.80, .80, .05]]) { const x0 = me.x + s*z - POST.x, z0 = me.z + c*z - POST.z, d = Math.hypot(x0, z0) || 1, m = (POST.R(y - .1) + r) - d; if (m > 0) { const w = Math.min(m*Math.min(1, k*1.5), dt*1.5); me.x += x0/d*w; me.z += z0/d*w; } }
  }
  const beside = () => { const d = lerp(AWAY, REACH, ss(.15, .95, me.rear)), p = stand(d), k = 1 - Math.exp(-(act.stage === 1 ? lerp(7, 18, ss(0, .3, act.u)) : lerp(4, 14, act.stage === 3 ? ss(.2, 1, act.u) : 1))*act.dt); return { x: lerp(me.x, p.x, k), z: lerp(me.z, p.z, k), h: me.h + wrap(PH - me.h)*(1 - Math.exp(-act.dt*8)), v: 0 }; };          // the nearer to upright, the closer it stands
  function onPost(side, y, off = 0) { const x = side*.062, z = REACH - Math.sqrt(POST.R(y)**2 - x*x) - .010 - off, c = Math.cos(PH), s = Math.sin(PH); return { x: spot.x + x*c + z*s, y, z: spot.z - x*s + z*c }; }
  function scratch(dt) {
    act.u += dt; const u = act.u; want.sit = 0; want.focus = [.54, 0]; want.zoom = me.high*.96; act.dt = dt; eyeAt.set(POST.x + toys.rest.x, POST.up, POST.z + toys.rest.z).lerp(toys.bob.at, .07); watchAt.set(POST.x + toys.rest.x, POST.up, POST.z + toys.rest.z).lerp(toys.bob.at, .20); want.share = .72; want.tall = me.tallY; want.tilt = 0; want.tail = .3;
    if (act.stage === 0) {
      const wx = WAIT.x - me.x, wz = WAIT.z - me.z, l = Math.hypot(wx, wz) || 1, t = clamp(((POST.x - me.x)*wx + (POST.z - me.z)*wz)/l/l), qx = me.x + wx*t - POST.x, qz = me.z + wz*t - POST.z, q = Math.hypot(qx, qz) || 1;
      if (q < .70 && t > .05 && !act.b) toward(POST.x + qx/q*.95, POST.z + qz/q*.95, WALK*1.3, 5);          // the post is in the way: round it
      else if (toward(WAIT.x, WAIT.z, WALK*1.3, 5) < .15 || act.b) { act.b = 1; want.v = 0; face(PH, 7, 4); if (Math.abs(wrap(PH - me.h)) < .05 && me.sit < .02 && toys.post.pop >= 1) go(1); }
      if (toys.post.on) { want.eye = eyeAt; want.watch = watchAt; } return; }
    if (act.stage < 3) { want.at = beside(); want.rear = 1; }
    const HI = 1.38, LO = 1.02;
    if (act.stage === 1) {                                               // up it goes, as long as it can make itself; then claws in and down: one paw, then the other
      const T = Math.max(0, u - .46), rate = 2.2, k = ss(0, .22, T), hit = ss(.16, .46, u); if (u > .10) want.paws = [-1, 1].map((s, i) => { const p = (T*rate + i*.5) % 1, d = p/.55, down = p < .55, up = down ? 0 : (p - .55)/.45, y = down ? lerp(HI, LO, d*d*(3 - 2*d)) : lerp(LO, HI, ss(0, 1, up)), y0 = i ? lerp(HI, LO, .97) : HI, q = onPost(s, lerp(y0, y, k), up ? .055*Math.sin(up*Math.PI)*k : 0), c = world(s*.075, .80, .34); return { x: lerp(c.x, q.x, hit), y: lerp(c.y, q.y, hit), z: lerp(c.z, q.z, hit) }; });          // the paws come up in front of the chest and land on the rope as the body arrives; the first pull follows at once
      const f = Math.sin(T*rate*Math.PI*4); want.long = lerp(.15*ss(.10, .46, u), .13 - .05*f, k); want.pull = (.5 + .5*f)*k; toys.shaft.rotation.z = -.0035*f*k; want.eye = eyeAt; want.watch = watchAt; want.side = -.06; want.happy = want.close = swell(u, 1.5, 1.7, 2.5, 2.7); want.smile = .9; if (u > 4.9) { toys.shaft.rotation.z = 0; go(2); act.hitT = -1; }
    } else if (act.stage === 2) {                                        // reaches up for the ball on its string and pats it, left and right
      const B = toys.bob.at, T = .58, wait = .35, q = (u - wait)/T, n = Math.floor(q), p = q - n, i = n & 1; want.eye = eyeAt; want.watch = watchAt; want.side = -.04; want.smile = 1; want.long = .11 + .04*Math.sin(p*Math.PI); want.neck = [.02, -.03]; want.paws = [onPost(-1, 1.14), onPost(1, 1.14)];
      if (n >= 0 && n < 7) {
        const s = i ? 1 : -1, big = n === 6, c = Math.cos(PH), a = Math.sin(PH), hx = POST.x + toys.rest.x - me.x, hz = POST.z + toys.rest.z - me.z, bx = hx*c - hz*a, bz = hx*a + hz*c, side = big ? .20 : .16, x = bx + (p < .40 ? s*side*ss(0, .28, p) : lerp(s*side, -s*.04, ss(.40, .60, p))), y = lerp(1.14, POST.up - .02, ss(0, .30, p) - ss(.74, 1, p)); want.paws[i] = { ...world(x, y, bz - .035) };
        const P = me.pawAt[i]; if (act.hitT !== n && p > .40 && (B.distanceTo(P) < POST.ball + .07 || p > .58)) { act.hitT = n; const f = big ? 1.75 : 1.05; toys.tap(-s*c*f - a*f*.35, s*a*f - c*f*.35); }
      }
      if (q > 7.4) go(3);
    } else { want.eye = u < 1.1 ? eyeAt : null; want.watch = u < 1.1 ? watchAt : null; if (me.rear > .03) want.at = beside(); else { if (act.b < 1) act.b = Math.max(1, u); const k = u - act.b; if (k > .15) face(.2, 6); if (k > .7) want.sit = 1; } want.smile = 1; want.happy = want.close = u > 3.2 && u < 4.2 ? 1 : 0; want.blush = ss(2.8, 3.2, u)*ss(4.8, 4.2, u); if (u > 5.0) begin('idle'); }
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
      noseAt(tmp); tmp.y += ball.r*.96; tmp.x += Math.sin(me.h)*.10; tmp.z += Math.cos(me.h)*.10; air.left -= dt;
      if (air.left > 0) { const t = Math.max(air.left, dt); v.copy(tmp).sub(p).divideScalar(t); v.y += G*t/2; p.addScaledVector(v, dt); p.y -= G*dt*dt/2; const s = shared.uOcc.value[0]; tmp2.set(p.x - s.x, p.y - s.y, p.z - s.z); const m = s.w + ball.r - .01 - tmp2.length(); if (m > 0) p.addScaledVector(tmp2.normalize(), Math.min(m, dt*2)); }
      else { p.copy(tmp); air.hit = 0; if (--air.n > 0) { air.dur = air.left = air.n % 3 === 1 ? .66 : .50; } else { ball.mode = 'free'; ball.age = 0; v.set(GOAL.gx*.34, 1.5, GOAL.gz*.34 + .10); } } }
    else if (ball.mode === 'guide') {                                    // rolls to where it is wanted
      const gx = ball.goal.x - p.x, gz = ball.goal.z - p.z, d = Math.hypot(gx, gz), s = Math.min(1.9, d*3.2 + .10), k = 1 - Math.exp(-dt*7); v.x += (gx/(d || 1)*s - v.x)*k; v.z += (gz/(d || 1)*s - v.z)*k; v.y = 0; p.y += (ball.r - p.y)*(1 - Math.exp(-dt*12)); p.x += v.x*dt; p.z += v.z*dt; ball.in = false; if (d < .03) { v.set(0, 0, 0); ball.mode = 'rest'; } }
    else if (ball.mode === 'carry') { tmp2.copy(p); p.lerp(ball.goal, 1 - Math.exp(-dt*(ball.firm ?? 26))); v.copy(p).sub(tmp2).divideScalar(Math.max(dt, 1e-3)); v.y = 0; }
    else if (ball.mode === 'mouth') { ball.slip.multiplyScalar(Math.exp(-dt*18)); mouthAt(p).add(ball.slip); }
    else if (ball.mode === 'free') {
      v.y -= G*dt; const n = Math.max(1, Math.ceil(v.length()*dt/.03)); for (let i = 0; i < n; i++) { p.addScaledVector(v, dt/n); bump(); }
      if (p.y < ball.r) { p.y = ball.r; const b = v.y < -.45; v.y = b ? -v.y*.60 : 0; if (b) { v.x *= .88; v.z *= .88; } } if (p.y < ball.r + .01) { const f = Math.exp(-dt*(ball.kind === 'foot' ? 1.3 : .9)); v.x *= f; v.z *= f; }
      if (ball.kind === 'foot') pitch(); else { const X = me.span*.92, d = Math.hypot(p.x/X, (p.z + .25)/.85); if (d > 1) { const nx = p.x/X/X, nz = (p.z + .25)/.7225, l = Math.hypot(nx, nz), k = (v.x*nx + v.z*nz)/l; p.x /= d; p.z = (p.z + .25)/d - .25; if (k > 0) { v.x -= nx/l*k*1.6; v.z -= nz/l*k*1.6; } } } }
    if (ball.mode !== 'mouth' && !(ball.mode === 'carry' && ball.firm > 60)) { tmp.set(v.z, 0, -v.x); const w = tmp.length(); if (w > .01) ball.mesh.rotateOnWorldAxis(tmp.divideScalar(w), w*dt/ball.r); }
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
  const SEAT = V(-.50, 0, -.17), FACE = .92, FRONT = V(SEAT.x + Math.sin(FACE)*.96, 0, SEAT.z + Math.cos(FACE)*.96), GC = V(GOAL.gx*(GOAL.d + .1), 0, GOAL.gz*(GOAL.d + .1));
  function foot(dt) {
    act.u += dt; act.t += dt; const u = act.u; want.sit = 0; want.focus = [.24, -.12]; want.zoom = me.field; want.tail = .5; want.tilt = 0; want.smile = .8; want.eye = ball.p;
    if (!ball.on) { bring('foot'); ball.p.set(-me.span*1.2 - .5, FOOT_R, .62); ball.mode = 'rest'; act.stage = 'home'; }
    const S = act.stage, d = near(), e = off(); aim.copy(GC).sub(ball.p).setY(0); const far = aim.length(); aim.divideScalar(far || 1); const hg = Math.atan2(aim.x, aim.z), eg = wrap(hg - me.h);
    if (ball.mode === 'held') { act.stage = 'chase'; act.u = 0; F.n = 0; face(me.h + e, 5, 5); if (d < .75) want.v = -.4; return; }
    if (ball.in && !['goal', 'home', 'perch', 'scoop', 'juggle'].includes(S)) { go('goal'); F.shot = false; return; }
    if (S === 'home') {                                                  // to its place; the ball rolls round in front of it
      if (!act.b) { if (toward(SEAT.x, SEAT.z, WALK*1.4, 5) < .06) act.b = 1; } else { face(FACE, 7, 5); if (Math.abs(wrap(FACE - me.h)) < .06) act.b = 2; if (act.b === 2) { want.turn = 0; want.v = 0; if (ball.mode !== 'guide' && ball.p.distanceTo(tmp.copy(FRONT).setY(FOOT_R)) > .06) { ball.mode = 'guide'; ball.goal.copy(FRONT); } else if (ball.mode === 'rest' && me.sit < .02) go('perch'); } }
    } else if (S === 'perch') { want.low = act.t < 9 ? .5 : 0; want.wig = act.t < 9 ? .6 : 0; want.eye = u < 1.0 || act.t < 9 ? ball.p : null; if (u > (act.t < 9 ? .5 : 4)) { go('scoop'); hint(''); } else if (act.t >= 9 && u > .3) hint('Grab the football and throw it'); }
    else if (S === 'scoop') {                                            // it goes up to the ball and bends its head down over it, paws still on the floor; then the hands open and catch hold of it; the mouth comes over the top and pulls it back; and while the body is still on its way up to sitting, the ball goes from the mouth to the nose
      const down = ss(0, .50, u), lift = ss(1.74, 2.26, u), wind = swell(u, 1.78, 1.88, 1.90, 2.00), toss = ss(1.92, 2.06, u), pull = swell(u, 1.12, 1.24, 1.62, 1.80), c = Math.cos(me.h), s = Math.sin(me.h); want.sit = u > 1.74 ? 1 : 0; want.keep = 1; want.eye = null; want.watch = ball.p; want.gaze = 0; want.smile = 1; if (act.b === 0) { act.b = 1; act.from = ball.p.clone(); act.dip = 0; }
      const over = 1 - ss(1.74, 1.96, u); skull.localToWorld(tmp.set(0, lerp(-.470, -.655, over), lerp(.560, .490, over))); if (u > .15 && u < 1.05) act.dip = clamp(act.dip + clamp(FOOT_R + .012 - tmp.y, -.1, .1)*7*dt, -.26, .16);          // just as low as it takes for the mouth to sit on the ball
      want.bow = 1.10*down*(1 - lift); want.neck = [lerp(act.dip, .03, lift), lerp(.12*down, .04, lift)]; want.nod = lerp(.40*down - .10*pull, -.10, lift) + .14*wind - .42*toss; want.jaw = lerp(.85*ss(.62, .92, u), .50, ss(1.0, 1.12, u))*(1 - toss);
      const dx = act.from.x - tmp.x, dz = act.from.z - tmp.z, gap = dx*s + dz*c, k = ss(.92, 1.10, u), open = ss(.54, .74, u), shut = swell(u, .78, .94, 1.66, 1.78); want.v = u < 1.04 ? clamp(gap*6, -.5, .8) : -1.35*pull;
      ball.mode = 'carry'; ball.goal.copy(act.from).setY(FOOT_R).lerp(tmp, k); if (ball.goal.y < FOOT_R) ball.goal.y = FOOT_R; ball.firm = lerp(26, 90, ss(1.0, 1.12, u));
      const bx = (ball.p.x - me.x)*c - (ball.p.z - me.z)*s, bz = (ball.p.x - me.x)*s + (ball.p.z - me.z)*c, W = lerp(.31, .180, shut); if (u > .54 && u < 1.72) want.paws = [-1, 1].map(q => world(bx + q*W, lerp(.05, ball.p.y + .01, open), bz - .03));
      if (u > 2.00) { air.n = 7; air.dur = air.left = .60; air.hit = 9; ball.mode = 'air'; go('juggle'); } }
    else if (S === 'juggle') {                                           // nose to the sky; the head gives a little under the ball and pushes it up again
      want.sit = 1; want.eye = null; want.watch = ball.p; want.gaze = 0; air.hit += dt; const t = air.hit; want.neck = [.03, .03]; want.nod = -.60 + (t < .24 ? .13*Math.sin(t/.24*Math.PI) : 0) - (air.left < .14 ? .09*Math.sin((.14 - air.left)/.14*Math.PI) : 0); want.smile = 1; if (ball.mode !== 'air') { go('chase'); F.n = 0; } }
    else if (S === 'chase') {                                            // round to the far side, so that ball and goal are both straight ahead
      const slow = Math.hypot(ball.v.x, ball.v.z) < .30 && ball.p.y < FOOT_R + .03, ax = me.x - ball.p.x, az = me.z - ball.p.z, along = ax*aim.x + az*aim.z, lat = ax*aim.z - az*aim.x, s = lat < 0 ? -1 : 1; if (u < .5) { want.sit = 0; return; }
      if (slow && along < -.60 && along > -1.7 && Math.abs(lat) < .16) { face(hg, 7, 6); if (Math.abs(eg) < .10) go(F.n < 1 && far > .75 ? 'nose' : 'run'); return; }          // already behind it
      if (along > -.45 && Math.abs(lat) < .62) { const b = along > .15 ? 0 : 1; toward(ball.p.x + aim.z*s*.74 - aim.x*b*.7, ball.p.z - aim.x*s*.74 - aim.z*b*.7, RUN*.75, 6); return; }
      if (toward(ball.p.x - aim.x*1.08, ball.p.z - aim.z*1.08, RUN*.8, 6) < .20) { face(hg, 7, 6); want.v *= .4; if (slow && Math.abs(eg) < .14) { go(F.n < 1 && far > .75 ? 'nose' : 'run'); } } if (u > 7) go('nose');
    } else if (S === 'nose') { face(me.h + e, 6, 4); want.v = me.bow > .3 ? .75 : .3; want.bow = .55*ss(1.15, .95, d); want.eye = null; want.gaze = 0; want.nod = .34*ss(1.15, .95, d); noseAt(nose); if (nose.distanceTo(ball.p) < FOOT_R + .035 || d < .68) { const roll = clamp(far - .95, .15, .6); ball.v.set(aim.x*roll*1.3, .25, aim.z*roll*1.3); ball.age = 0; F.n++; go('pass'); } if (u > 3) go('chase'); }
    else if (S === 'pass') { want.nod = -.25*ss(.2, 0, u); if (u > .7) go(far > .55 && Math.abs(eg) < .5 ? 'run' : 'chase'); }
    else if (S === 'run') { face(me.h + e, 7, 5); want.v = RUN*clamp(Math.cos(e)*1.4 - .3, .1, 1); if (d < .62 && Math.abs(e) < .5) { act.leg = Math.sin(e) > 0 ? 1 : 0; go('kick'); act.leg0 = 0; } if (u > 3) go('chase'); }
    else if (S === 'kick') {                                             // the paw comes through and meets it: low, hard, straight for the net
      want.v = u < .16 ? 1.2 : 0; const i = act.leg ?? 0, s = i ? 1 : -1; if (u < .34) { const w = world(s*.07, .10 + .16*ss(.10, .30, u), lerp(.18, .62, ss(.04, .20, u))); want.paws[i] = w; }
      if (u > .15 && !act.b) { act.b = 1; F.shot = true; ball.age = 0; const t = Math.max(.14, far/3.9), side = Math.sin(act.t*7)*.22; ball.v.set(aim.x*far/t + aim.z*side/t, (.36 + .10*Math.sin(act.t*5) - ball.p.y)/t + G*t/2, aim.z*far/t - aim.x*side/t); } if (u > 1.6) { F.shot = false; go('chase'); } }
    else if (S === 'goal') {                                             // beside itself with joy, on four legs: a leap, a mad dash round and round that begins right where it stands, a play bow with the bottom wagging in the air, a few bounces, and it sits down beaming
      want.eye = null; want.gaze = 0; want.smile = 1; want.tail = 1; want.jaw = .40 + .12*Math.sin(u*17); if (act.b === 0) { act.b = 1; act.k = 0; act.s = 0; act.n = -1; toys.burst(); }
      const next = () => { act.k++; act.u = 0; act.n = -1; }, turnTo = (h, r) => ({ x: me.x, z: me.z, h: me.h + clamp(wrap(h - me.h)*(1 - Math.exp(-dt*r)), -7*dt, 7*dt), v: 0 });
      if (act.k === 0) { if (u < .16) want.low = .9; else if (act.n < 0) { act.n = 0; hop(2.1); } if (u > .30 && me.y <= 0) { next(); act.s = 0; act.a0 = null; } }
      else if (act.k === 1) {                                            // round and round: it always steers toward the next bit of the circle, so it turns and speeds up like anything that runs
        const cx = -.12, cz = -.36, a = Math.atan2((me.x - cx)/.58, (me.z - cz)/.44); if (act.a0 !== null) act.s += wrap(a - act.a0); act.a0 = a; const b = a + .80, tx = cx + .58*Math.sin(b), tz = cz + .44*Math.cos(b), E = wrap(Math.atan2(tx - me.x, tz - me.z) - me.h);
        want.turn = clamp(E*7, -6, 6); want.v = 2.0*clamp(Math.cos(E)*1.5 - .4, .10, 1); if (act.s > 8.2 && a < -.2 && a > -1.6 || u > 7) next(); }
      else if (act.k === 2 && act.b === 1) { if (toward(-.14, .06, 1.5, 6) < .14 || u > 2) { act.b = 2; act.u = 0; } }
      else if (act.k === 2) { face(.45, 7, 5); want.gaze = 1; const b = swell(u, .10, .35, 1.40, 1.60); want.bow = 1.15*b; want.wig = 1.5*b; want.nod = -.20*b; if (u > 1.55) next(); }
      else if (act.k === 3) { want.gaze = 1; if (me.y <= 0 && u > (act.n + 1)*.44) { if (act.n >= 3) { next(); return; } act.n++; hop(1.15); } want.at = turnTo(act.n % 2 ? .30 : -.22, 7); }
      else { face(HOME, 5); want.gaze = 1; want.sit = 1; want.jaw = .45*ss(1.0, .5, u); want.blush = ss(.1, .5, u)*ss(2.3, 1.9, u); want.happy = want.close = u > .5 && u < 2.1 ? 1 : 0; if (u > 2.5) go('home'); } }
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
      else { const q = u - act.hit0, L = act.leg ?? 0, a = L ? 1 : -1, w = world(a*lerp(.13, -.02, ss(.22, .34, q)), lerp(.16, .05, ss(.2, .32, q)), .36); want.paws[L] = w; if (q > .30 && act.b === 1) { act.b = 2; const h = me.h - a*.65; ball.v.set(Math.sin(h)*1.9, 1.0, Math.cos(h)*1.9); ball.age = 0; } if (q > .5) go('chase'); } }
  }

  /* everything a move brought along goes when another begins */
  const meal = makeFood({ scene: skull.parent.parent.parent.parent, act, me, want, begin, face, toward, skull, hint, shared, camera, canvas, V, clamp, lerp, ss, wrap });
  const fly = makeBalloons({ scene: skull.parent.parent.parent.parent, act, me, want, begin, face, toward, skull, hint, shared, V, clamp, lerp, ss, wrap, HOME });
  function leave(name) { fly.leave(); if (name === 'food') meal.bring(); else meal.leave(); if (ball.on && (name === 'foot' ? 'foot' : name === 'ball' ? 'ball' : '') !== ball.kind) putAway(); toys.shaft.rotation.z = 0; hint(''); }
  const moves = { run, awake, post: scratch, foot, ball: tennis, food: meal.food, balloon: fly.play };
  return { solid, moves, ball, moveBall, asleep, rouse, leave, LAPS, meal, fly };
}
