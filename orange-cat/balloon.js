// Three balloons tied to the floor, just as high as the cat's face. It taps one with its nose, eyes closed, lost in the game; then it puts up a paw, and bang: it is off before the pieces have come down.
import * as THREE from 'three';

const R = .165, RY = .200, UPTO = .885, KNOT = RY + .022, SEG = 12, H = 1.12, SPOT = { x: -.40, z: -.26 }, GAP = .755;          // the size of a balloon, how high it floats; where the cat stands and which way it looks

export function makeBalloons({ scene, act, me, want, begin, face, toward, skull, hint, shared, V, clamp, lerp, ss, wrap, HOME }) {
  const tmp = V(), tmp2 = V(), UP = V(0, 1, 0), q = new THREE.Quaternion(), swell = (t, a, b, c, d) => ss(a, b, t)*ss(d, c, t), all = new THREE.Group(), E = { on: false, pop: 0, bang: 9 }; all.visible = false; scene.add(all);
  const A = { x: SPOT.x + Math.sin(H)*GAP, z: SPOT.z + Math.cos(H)*GAP };
  /* the skin of a balloon: thin bright rubber. Light comes through on the far side, the edge is deeper, and a window shines in it */
  const skinOf = color => new THREE.ShaderMaterial({ transparent: true, side: THREE.FrontSide, uniforms: { uC: { value: new THREE.Color(color) }, uL: shared.uL },
    vertexShader: 'varying vec3 n, v, o; void main(){ o = position; vec4 w = modelMatrix*vec4(position, 1.); n = normalize(mat3(modelMatrix)*normal); v = cameraPosition - w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 n, v, o; uniform vec3 uC, uL; void main(){ vec3 N = normalize(n), V = normalize(v), L = normalize(uL), Rr = reflect(-V, N); float d = dot(N, L), f = 1. - max(dot(N, V), 0.);
      vec3 c = uC*mix(.66, 1.06, smoothstep(-.75, .85, d)); c += uC*.34*pow(max(dot(-N, L), 0.), 1.6); c = mix(c, uC*uC*.80, smoothstep(.45, 1., f)*.50); c = mix(c, uC*uC*.55, smoothstep(-.150, -.215, o.y)*.65);
      vec3 S = normalize(cross(L, vec3(0., 1., 0.))), T = cross(S, L); vec2 p = vec2(dot(Rr, S), dot(Rr, T)); float win = smoothstep(.0, .25, dot(Rr, L))*smoothstep(.30, .22, abs(p.x))*smoothstep(.36, .28, abs(p.y)); c = mix(c, vec3(1.), win*.72); c += vec3(1., .97, .92)*.20*smoothstep(.1, -1., Rr.y)*(1. - f)*.6 + .10*pow(f, 3.);
      gl_FragColor = vec4(c, mix(.90, .98, f));
      #include <colorspace_fragment>
    }` });
  const shape = (() => { const p = []; for (let i = 0; i <= 40; i++) { const a = i/40*Math.PI, y = -Math.cos(a), low = clamp(-y); p.push(new THREE.Vector2(Math.max(0, Math.sin(a)*R*(1 - .26*low*low)) + (i === 0 ? .006 : 0), y*RY*(1 + .06*low))); } return new THREE.LatheGeometry(p, 48); })();
  const blobMap = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(52,32,24,.42)'); g.addColorStop(.5, 'rgba(52,32,24,.20)'); g.addColorStop(1, 'rgba(52,32,24,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); })();
  const flat = (r, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r*2, r*2), new THREE.MeshBasicMaterial({ map: blobMap, transparent: true, depthWrite: false, opacity: o })); m.rotation.x = -Math.PI/2; m.position.y = .004; all.add(m); return m; };
  const B = [['#f0574f', A.x, A.z, 0], ['#ffc533', A.x + .40, A.z - .24, .03], ['#35b3ad', A.x + .74, A.z + .04, -.02]].map(([color, x, z, up], i) => {
    const g = new THREE.Group(), rubber = new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: .5 }); g.add(new THREE.Mesh(shape, skinOf(color))); const lip = new THREE.Mesh(new THREE.ConeGeometry(.020, .030, 16, 1), rubber); lip.position.y = -RY*1.06 - .008; g.add(lip); const ring = new THREE.Mesh(new THREE.TorusGeometry(.014, .0045, 8, 20), rubber); ring.rotation.x = Math.PI/2; ring.position.y = -RY*1.06 - .023; g.add(ring); all.add(g);
    const foot = new THREE.Mesh(new THREE.LatheGeometry([[0, .062], [.016, .061], [.020, .052], [.040, .046], [.056, .030], [.062, .010], [.060, .001], [0, .001]].reverse().map(([a, b]) => new THREE.Vector2(a, b)), 40), rubber); foot.position.set(x, 0, z); all.add(foot); const sh = flat(.13, 1); sh.position.x = x; sh.position.z = z;
    const cord = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0042, .0042, 1, 6), new THREE.MeshStandardMaterial({ color: '#b98f6c', roughness: .9 }), SEG); cord.frustumCulled = false; all.add(cord); const L = UPTO + up;
    return { i, color, g, foot, sh, cord, shade: flat(.26, .55), x, z, L, on: true, p: V(x, L, z), v: V(), rope: Array.from({ length: SEG + 1 }, (_, k) => ({ p: V(x, .06 + k*.05, z), o: V(x, .06 + k*.05, z) })) }; });

  /* the pieces, and a little star of light where it went */
  const bits = (() => { const n = 30, g = new THREE.PlaneGeometry(.075, .055, 5, 4), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), e = Math.max(Math.abs(x)/.0375, Math.abs(y)/.0275) > .95 ? .72 + .28*Math.sin(i*7.3) : 1; a.setXYZ(i, x*e, y*e, -(x*x + y*y)*6); } g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, new THREE.MeshPhysicalMaterial({ color: B[0].color, roughness: .3, clearcoat: .6, side: THREE.DoubleSide }), n); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, list: Array.from({ length: n }, () => ({ p: V(), v: V(), e: new THREE.Euler(), w: V(), s: 1 })) }; })();
  const star = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'); c.translate(256, 256); c.lineCap = 'round'; for (let i = 0; i < 14; i++) { c.rotate(Math.PI/7); c.strokeStyle = i % 2 ? '#ffffff' : '#ffd873'; c.lineWidth = i % 2 ? 11 : 15; c.beginPath(); c.moveTo(0, -130); c.lineTo(0, i % 2 ? -205 : -238); c.stroke(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.visible = false; s.renderOrder = 7; scene.add(s); return s; })();
  function bang() {
    const b = B[0]; if (!b.on) return; b.on = false; b.g.visible = false; E.bang = 0; bits.m.visible = star.visible = true; star.position.copy(b.p).add(tmp.set(s*.07, .02, c*.07));
    for (const [i, s] of bits.list.entries()) { const y = 1 - 2*(i + .5)/bits.list.length, a = i*2.4, r = Math.sqrt(1 - y*y); tmp.set(Math.cos(a)*r, y, Math.sin(a)*r); s.p.copy(b.p).addScaledVector(tmp, R*.9); s.v.copy(tmp).multiplyScalar(2.6 + Math.random()*1.8); s.v.y += .7; s.e.set(a, a*2, y*3); s.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(26); s.s = .6 + Math.random()*.75; }
    for (const o of B) if (o.on) { tmp.copy(o.p).sub(b.p).setY(0); const d = tmp.length(); o.v.addScaledVector(tmp.divideScalar(d), .85/d); } b.rope[SEG].o.copy(b.rope[SEG].p).add(tmp.set(.010, -.006, .004));
  }
  const m4 = new THREE.Matrix4(), one = V(), noseAt = out => skull.localToWorld(out.set(0, -.222, .352));
  function update(dt, now) {
    const was = E.pop; E.pop = clamp(E.pop + (E.on ? dt*1.5 : -dt*3)); all.visible = E.pop > 0; E.bang += dt; if (!E.on && E.pop <= 0) { bits.m.visible = star.visible = false; return; }
    const n = Math.max(1, Math.ceil(dt*140)), h = dt/n, nose = noseAt(tmp2).clone(), head = shared.uOcc.value[0];
    for (const b of B) { b.touched = false;
      const t = clamp(E.pop*1.5 - b.i*.22), s = E.on ? t <= 0 ? .001 : Math.max(.001, 1 + 2.0*(t - 1)**3 + 1.0*(t - 1)**2) : Math.max(.001, E.pop); b.s = s; const L = b.L*lerp(.35, 1, s);
      for (let k = 0; k < n && b.on; k++) {                              // it wants to go up, the string holds it: so it swings, slowly, like a clock standing on its head
        b.v.y += 13*h; b.v.x += (Math.sin(now*.9 + b.i*2)*.05 + Math.sin(now*1.7 + b.i)*.03)*h*2; b.v.z += Math.cos(now*.8 + b.i*1.7)*.09*h; b.v.multiplyScalar(Math.exp(-.75*h)); b.p.addScaledVector(b.v, h);
        const push = (x, y, z, r, k) => { tmp.set(b.p.x - x, (b.p.y - y)*.6, b.p.z - z); const d = tmp.length(), m = r + R*s - d; if (m <= 0 || d < 1e-4) return false; tmp.divideScalar(d); b.p.addScaledVector(tmp, m); const w = b.v.dot(tmp); if (w < 0) b.v.addScaledVector(tmp, -w*k); return true; };
        if (push(nose.x, nose.y, nose.z, .012, 1.25)) b.touched = true; push(head.x, head.y, head.z, head.w*.95, 1.2);
        for (const o of B) if (o !== b && o.on) { tmp.copy(b.p).sub(o.p); const d = tmp.length(), m = R*(s + (o.s ?? s)) - d; if (m > 0 && d > 1e-4) { tmp.divideScalar(d); b.p.addScaledVector(tmp, m*.5); o.p.addScaledVector(tmp, -m*.5); const w = b.v.dot(tmp) - o.v.dot(tmp); if (w < 0) { b.v.addScaledVector(tmp, -w*.85); o.v.addScaledVector(tmp, w*.85); } } }
        tmp.set(b.p.x - b.x, b.p.y, b.p.z - b.z); const d = tmp.length(); if (d > L) { tmp.divideScalar(d); b.p.set(b.x + tmp.x*L, tmp.y*L, b.z + tmp.z*L); const w = b.v.dot(tmp); if (w > 0) b.v.addScaledVector(tmp, -w); } if (b.p.y < R) b.p.y = R; }
      if (b.on) { tmp.set(b.p.x - b.x, b.p.y, b.p.z - b.z).normalize(); b.g.quaternion.setFromUnitVectors(UP, tmp); b.g.position.copy(b.p); b.g.scale.setScalar(s); b.g.visible = true; } b.foot.scale.setScalar(s); b.sh.material.opacity = s; b.shade.position.x = b.p.x - .10; b.shade.position.z = b.p.z - .06; b.shade.material.opacity = b.on ? .55*s : 0;
      // the string
      const N = b.rope, end = N[SEG], len = (L - KNOT*s - .058*s)/SEG*1.004, st = Math.max(1, Math.round(dt*120)); b.end = b.on ? tmp2.copy(b.p).addScaledVector(tmp, -KNOT*s) : null;
      for (let k = 0; k < st; k++) { for (let i = 1; i <= SEG; i++) { const a = N[i]; tmp.copy(a.p).sub(a.o).multiplyScalar(b.on ? .97 : .985); a.o.copy(a.p); a.p.add(tmp); a.p.y -= (b.on ? 1 : 5)/14400; if (i > 1 && a.p.y < .07*s) { const dx = a.p.x - b.x, dz = a.p.z - b.z, d = Math.hypot(dx, dz) || 1e-3, m = .068*s; if (d < m) { a.p.x = b.x + (d > .002 ? dx/d : 1)*m; a.p.z = b.z + (d > .002 ? dz/d : 0)*m; } } if (a.p.y < .007) { a.p.y = .007; a.o.x = lerp(a.o.x, a.p.x, .3); a.o.z = lerp(a.o.z, a.p.z, .3); } }
        for (let j = 0; j < 14; j++) { N[0].p.set(b.x, .058*s, b.z); if (b.on) end.p.copy(tmp2); for (let i = 0; i < SEG; i++) { const a = N[i].p, c = N[i + 1].p; tmp.copy(c).sub(a); const d = tmp.length() || 1e-4, f = (d - len)/d; if (i === 0) c.addScaledVector(tmp, -f); else { a.addScaledVector(tmp, f*.5); c.addScaledVector(tmp, -f*.5); } } } if (b.on) end.p.copy(tmp2); }
      for (let i = 0; i < SEG; i++) { const a = N[i].p, c = N[i + 1].p; tmp.copy(c).sub(a); const d = tmp.length() || 1e-4; b.cord.setMatrixAt(i, m4.compose(one.copy(a).add(c).multiplyScalar(.5), q.setFromUnitVectors(UP, tmp.divideScalar(d)), noseV.set(1, d*1.02, 1))); } b.cord.instanceMatrix.needsUpdate = true;
    }
    if (bits.m.visible) { const k = E.on ? 1 : E.pop; bits.list.forEach((s, i) => { const f = Math.exp(-dt*2.6); s.v.multiplyScalar(f); s.v.y -= 5.2*dt; s.p.addScaledVector(s.v, dt); if (s.p.y < .010) { s.p.y = .010; s.v.set(0, 0, 0); s.e.x = -Math.PI/2; s.e.y = 0; } else { s.e.x += s.w.x*dt; s.e.y += s.w.y*dt; s.e.z += s.w.z*dt; s.w.multiplyScalar(Math.exp(-dt*1.2)); } bits.m.setMatrixAt(i, m4.compose(s.p, q.setFromEuler(s.e), one.setScalar(s.s*k))); }); bits.m.instanceMatrix.needsUpdate = true; }
    if (star.visible) { const t = E.bang/.20; star.visible = t < 1; star.scale.setScalar(lerp(.42, .80, 1 - (1 - t)**3)); star.material.opacity = ss(1, .45, t); }
  }
  const noseV = V();

  /* ---- what the cat does ---- */
  const go = k => { act.stage = k; act.u = 0; act.b = 0; }, c = Math.cos(H), s = Math.sin(H), world = (x, y, z) => ({ x: me.x + x*c + z*s, y, z: me.z - x*s + z*c }), TAPS = 6;
  function play(dt) {
    act.u += dt; act.t += dt; const u = act.u, b = B[0]; want.sit = 0; want.focus = [.10, 0]; want.zoom = me.dine; want.tilt = 0; want.smile = .7;
    if (act.stage === 0) {                                               // to its place; the balloons come up in front of it
      if (!act.b) { if (toward(SPOT.x, SPOT.z, 1.2, 5) < .05) act.b = 1; } else { want.v = 0; face(H, 7, 5); }
      if (!E.on && act.b && Math.abs(wrap(H - me.h)) < .30 && me.v < .15) bring(); want.eye = E.on ? b.p : null; if (act.b && Math.abs(wrap(H - me.h)) < .05 && E.pop >= 1 && me.sit < .02) go('look'); }
    else if (act.stage === 'look') { face(H, 7, 5); want.eye = b.p; want.tail = .3; want.neck = [0, .02]; want.tilt = -.12*swell(u, .1, .35, .55, .8); if (u > .75) { go('nose'); act.n = -1; } }
    else if (act.stage === 'nose') {                                     // stretches its neck, a soft push with the nose, and it swings away and comes back for the next; the eyes fall shut, it is so nice
      if (!act.b) { act.b = 1; act.q = 0; act.j = 0; act.n = -1; } act.q += dt; const off = (b.p.x - b.x)*s + (b.p.z - b.z)*c, vel = b.v.x*s + b.v.z*c; if (act.q > .68 && (off < .055 && vel < 0 || act.q > 1.7)) { act.q = 0; act.j++; }      // it waits for the balloon to come back to its nose
      const n = act.j, f = act.q, p = swell(f, .02, .20, .24, .56), k = [1, .85, 1.1, .9, 1.1, 1][n] ?? 0; want.gaze = 0; want.watch = b.p; face(H, 7, 5); want.neck = [.004*p, .02 + .050*p*k]; want.nod = -.03 - .09*p*k + .03*swell(f, .5, .75, .9, 1.1); want.tilt = .07*Math.sin(u*2.66); want.side = .05*Math.sin(u*1.7);
      want.happy = want.close = n || f > .8 ? 1 : 0; want.blush = ss(1.2, 2.4, u); want.smile = 1; want.tail = .45; if (act.n !== n && f > .04 && f < .6 && b.touched) { act.n = n; tmp.set(s, 0, c); b.v.addScaledVector(tmp, Math.max(0, .92*k - b.v.dot(tmp))); }
      if (n >= TAPS) go('paw'); }
    else if (act.stage === 'paw') {                                      // opens its eyes, all soft and eager; the body comes up a little and one paw goes out to the balloon
      const up = ss(.10, .75, u), out = ss(.14, .92, u), i = 1; face(H, 7, 5); want.eye = b.p; want.smile = 1; want.tail = .6; want.close = want.happy = u < .12 ? 1 : 0; want.blush = 1; want.rear = .24*up; want.neck = [-.02*up, .02]; want.nod = .10*up; want.jaw = .22*ss(.4, .9, u);
      if (!act.b) { act.b = 1; const p = me.pawAt[i]; act.p0 = [(p.x - me.x)*c - (p.z - me.z)*s, p.y, (p.x - me.x)*s + (p.z - me.z)*c]; }
      const bx = (b.p.x - me.x)*c - (b.p.z - me.z)*s, bz = (b.p.x - me.x)*s + (b.p.z - me.z)*c, a = act.p0, o = 1 - out, mix = (p, q, r) => o*o*p + 2*o*out*q + out*out*r;      // from where it stands on the floor, forward and up in one sweep, the way an arm swings from its shoulder
      want.paws[i] = world(mix(a[0], a[0], bx + .03), mix(a[1], .20, b.p.y - .01), mix(a[2], bz - R - .03, bz - R + .015)); if (out > .7 && me.pawAt[i].distanceTo(b.p) < R + .050 || u > 1.5) { bang(); go('fright'); } }
    else if (act.stage === 'fright') {                                   // no thinking: on the very next frame the eyes are wide, the ears flat and the feet off the floor, and it has turned round before the pieces are down
      const k = Math.exp(-dt*70), a = ss(0, .20, u), t = Math.max(0, u - .05); want.fear = 1; me.close *= k; me.happy *= k; me.blush *= k; me.smile *= k; want.smile = 0; want.jaw = .6*ss(.30, .16, u); want.gaze = 0; want.tail = 0; want.paws = [null, null];
      if (!act.b) { act.b = 1; if (me.y <= 0) me.vy = 1.05; act.h0 = me.h; act.x0 = me.x; act.z0 = me.z; me.fear = Math.max(me.fear, .6); }
      want.at = { x: act.x0 - 1.0*t - 6*t*t, z: act.z0 - .10*t, h: act.h0 + a*(-Math.PI/2 - .10 - act.h0), v: 1 + 12*t }; if (u > .21) go('flee'); }
    else if (act.stage === 'flee') {                                     // and gone
      want.fear = 1; want.gaze = 0; want.smile = 0; want.jaw = .25; want.low = .30*ss(.35, 0, u); want.turn = clamp(wrap(-Math.PI/2 - .06 - me.h)*7, -4, 4); want.v = 5.6; me.v = Math.max(me.v, lerp(2.9, 5.2, ss(0, .20, u))); if (me.x < -edge()) go('away'); }
    else if (act.stage === 'away') { want.fear = 1; want.v = 0; want.gaze = 0; me.v *= Math.exp(-dt*12); if (u > 1.5) { face(Math.PI/2 - .1, 9, 7); if (Math.abs(wrap(Math.PI/2 - .1 - me.h)) < .1) go('peek'); } }
    else if (act.stage === 'peek') {                                     // much later a nose comes round the corner, low, step by step: is it safe?
      want.fear = lerp(.55, 0, ss(1.2, 2.6, u)); want.smile = 0; want.eye = E.on ? B[1].p : null; const near = edge() - 1.05; if (me.x < -near && !act.b) { want.low = .55; want.turn = clamp(wrap(Math.PI/2 - .1 - me.h)*5, -3, 3); want.v = .62; } else { if (!act.b) act.b = u; want.v = 0; want.low = .45*ss(1.4, .6, u - act.b); want.tilt = .14*swell(u - act.b, .3, .5, 1.0, 1.3); if (u - act.b > .9) E.on = false; if (u - act.b > 1.5) go('home'); } }
    else { want.smile = .4; if (!act.b) { if (toward(0, 0, 1.15, 5) < .08) act.b = 1; } else begin('idle'); }
  }
  const edge = () => me.half/me.dine + 1.05;
  function bring() { E.on = true; const X = me.x + Math.sin(H)*GAP, Z = me.z + Math.cos(H)*GAP; [[0, 0], [.40, -.24], [.74, .04]].forEach(([x, z], i) => { const b = B[i]; b.x = b.foot.position.x = b.sh.position.x = X + x; b.z = b.foot.position.z = b.sh.position.z = Z + z; }); E.pop = 0; E.bang = 9; bits.m.visible = star.visible = false; for (const b of B) { b.on = true; b.p.set(b.x, b.L*.35, b.z); b.v.set(0, 0, 0); b.touched = false; b.rope.forEach((r, k) => { r.p.set(b.x, .02 + k*.012, b.z); r.o.copy(r.p); }); } }
  const leave = () => { E.on = false; };
  return { play, update, leave, bang, B, E, noseAt };
}
