// The cat's dinner, brought over from the Shih Tzu's home: a packet that pours, a bowl for the food, and beside it a bowl of milk.
import * as THREE from 'three';

export const K = .62, REACH = .63, SPOT = { x: -.15, z: -.32 }, SEAT = { x: -.15, z: -.54 }, TO_FOOD = .98, TO_MILK = -.98;          // the puppy's things, cut down to the size of a cat; and where it stands, with a bowl on either hand
const BOWL = { rim: .180, low: .055, r0: .300, r1: .368, in: .381, out: .405, foot: .468, full: .150, less: .105 }, KIB = 104, KR = .040, PACK = { w: .66, h: 1.06 }, POUR = { lift: .75, end: 2.75, back: 4.25 };

export function makeFood({ scene, act, me, want, begin, face, toward, skull, hint, shared, camera, canvas, V, clamp, lerp, ss, wrap }) {
  const put = h => V((SPOT.x + Math.sin(h)*REACH)/K, 0, (SPOT.z + Math.cos(h)*REACH)/K), FOOD = put(TO_FOOD), MILK = put(TO_MILK), PLACE = V(FOOD.x + .96, 0, FOOD.z - .16);
  const meal = new THREE.Group(), foodBowl = new THREE.Group(), milkBowl = new THREE.Group(), pack = new THREE.Group(), E = { on: false, pop: 0, pour: -1, out: 0, left: 0, level: 1, stir: 0, nuzzle: 0, bubble: 0, hop: 0 };
  meal.scale.setScalar(K); meal.visible = false; scene.add(meal); meal.add(foodBowl, milkBowl, pack); foodBowl.position.copy(FOOD); milkBowl.position.copy(MILK); foodBowl.rotation.y = .2; milkBowl.rotation.y = -.1;
  const tmp = V(), tmp2 = V(), tq = new THREE.Quaternion(), UP = V(0, 1, 0), ZED = V(0, 0, 1), ease = (a, b, r, dt) => a + (b - a)*(1 - Math.exp(-dt*r)), shine = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .24, ...o });
  const shadow = (r, a) => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), g = c.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, `rgba(52,32,24,${a})`); g.addColorStop(.62, `rgba(52,32,24,${a*.72})`); g.addColorStop(1, 'rgba(52,32,24,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); const m = new THREE.Mesh(new THREE.PlaneGeometry(r*2, r*2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI/2; m.position.y = .004; meal.add(m); return m; };
  const under = [FOOD, MILK].map(p => { const m = shadow(.67, .42); m.position.x = p.x - .05; m.position.z = p.z; return m; }), packShade = shadow(.5, .42); packShade.scale.y = .62;

  /* ---- the bowls ---- */
  const fish = (c, k = 1) => { c.beginPath(); c.ellipse(-10*k, 0, 50*k, 27*k, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(28*k, 0); c.quadraticCurveTo(52*k, -34*k, 74*k, -30*k); c.quadraticCurveTo(60*k, 0, 74*k, 30*k); c.quadraticCurveTo(52*k, 34*k, 28*k, 0); c.fill(); };
  const drop = c => { c.beginPath(); c.moveTo(0, -56); c.bezierCurveTo(14, -26, 36, -6, 36, 18); c.arc(0, 18, 36, 0, Math.PI); c.bezierCurveTo(-36, -6, -14, -26, 0, -56); c.fill(); };
  const { rim, low, r0, r1 } = BOWL;
  for (const [g, color, inner, draw] of [[foodBowl, '#e0574b', '#f6efe2', c => { fish(c); c.fillStyle = '#e0574b'; c.beginPath(); c.arc(-36, -6, 5, 0, 7); c.fill(); }], [milkBowl, '#3d8fd1', '#e6f3fb', drop]]) {
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 160; const c = cv.getContext('2d'); c.fillStyle = color; c.fillRect(0, 0, 2048, 160); for (let i = 0; i < 9; i++) { c.fillStyle = '#fffaf0'; c.save(); c.translate(114 + i*227.55, 82); c.scale(.86, .86); draw(c); c.restore(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; const P = (x, y) => new THREE.Vector2(x, y), { in: a, out: b, foot: f } = BOWL;
    g.add(new THREE.Mesh(new THREE.LatheGeometry([P(f - .006, .022), P(b + .010, rim - .035)], 96), shine('#ffffff', { map: t, side: THREE.DoubleSide })));
    g.add(new THREE.Mesh(new THREE.LatheGeometry([P(b + .010, rim - .036), P(b + .004, rim - .012), P(b - .008, rim), P(a + .004, rim), P(a - .008, rim - .010), P(r1, rim - .026), P(lerp(r0, r1, .5), lerp(low, rim, .45)), P(r0 + .010, low + .024), P(r0 - .02, low + .005), P(r0 - .07, low), P(0, low)], 96), shine(inner)));
    g.add(new THREE.Mesh(new THREE.LatheGeometry([P(0, .002), P(f - .01, .002), P(f, .010), P(f - .006, .023)], 96), shine('#30343c', { roughness: .8, side: THREE.DoubleSide })));
  }
  /* milk: thick and white, warm in the shade, with rings that run out from the tongue and a soft bright edge where it touches the bowl */
  const surf = { uHit: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 9)) }, uL: shared.uL, uTime: shared.uTime }, milk = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.ShaderMaterial({ uniforms: { ...surf, uR: { value: 1 } },
    vertexShader: 'uniform float uR; varying vec3 w; varying vec2 q; void main(){ q = position.xy*uR; vec4 p = modelMatrix*vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w; varying vec2 q; uniform vec3 uHit[4], uL; uniform float uTime, uR;
      void main(){ vec2 g = vec2(cos(q.x*9. + uTime*.9) + cos(q.y*7. - uTime*.7), sin(q.y*8. + uTime*.8) + cos(q.x*6. + uTime*.6))*.005;
        for(int i = 0; i < 4; i++){ vec2 d = q - uHit[i].xy; float r = length(d) + 1e-4, a = uHit[i].z, f = a*.36, e = exp(-pow((r - f)*15., 2.))*exp(-a*2.8)*step(a, 2.); g += d/r*sin((r - f)*62.)*e*.42; }
        float edge = smoothstep(uR - .035, uR, length(q)); g += normalize(q + 1e-4)*edge*.35; vec3 N = normalize(vec3(-g.x, 1., g.y)), V = normalize(cameraPosition - w), H = normalize(V + uL);
        float l = .5 + .5*dot(N, normalize(uL)), s = pow(max(dot(N, H), 0.), 120.)*.55, F = .03 + .35*pow(1. - max(dot(N, V), 0.), 5.); vec3 c = mix(vec3(.72, .66, .60), vec3(.985, .965, .915), smoothstep(.55, .92, l)); c = mix(c, vec3(1., .995, .98), F + edge*.25) + s;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` })); milk.rotation.x = -Math.PI/2; milkBowl.add(milk);
  const milkY = () => lerp(BOWL.less, BOWL.full, E.level); let nextRing = 0; const ring = p => { tmp2.copy(p).sub(MILK).applyAxisAngle(UP, -milkBowl.rotation.y); surf.uHit.value[nextRing++ % 4].set(tmp2.x, -tmp2.z, 0); };
  const drops = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.013, 12, 8), shine('#fffaf0', { roughness: .15 })); m.visible = false; meal.add(m); return { m, v: V(), on: false }; }); let nextDrop = 0; const drip = (p, x = 0, y = 0, z = 0) => { const d = drops[nextDrop++ % drops.length]; d.on = d.m.visible = true; d.m.position.copy(p); d.v.set(x, y, z); };

  /* ---- the packet: the puppy's own, printed for a cat ---- */
  {
    const W = 2048, cv = document.createElement('canvas'); cv.width = cv.height = W; const c = cv.getContext('2d'), ui = 'ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif', g = c.createLinearGradient(0, 0, 0, W); g.addColorStop(0, '#f7b23b'); g.addColorStop(.55, '#f39a2d'); g.addColorStop(1, '#e97f22'); c.fillStyle = g; c.fillRect(0, 0, W, W);
    c.fillStyle = '#7a3413'; c.fillRect(0, 0, W, 120); c.fillStyle = '#fff3dc'; c.fillRect(0, 120, W, 14); c.save(); c.translate(512, 0); c.scale(.92, 1); c.textAlign = 'center'; c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = '#7a3413'; c.font = `900 262px ${ui}`; c.fillText('KITTY', 0, 450); c.fillStyle = '#fffaf0'; c.font = `900 270px ${ui}`; c.lineWidth = 26; c.strokeStyle = '#7a3413'; c.strokeText('Bites', 0, 690); c.fillText('Bites', 0, 690);
    c.fillStyle = '#fff3dc'; c.beginPath(); c.arc(0, 1150, 372, 0, 7); c.fill(); c.lineWidth = 16; c.stroke(); c.save(); c.beginPath(); c.arc(0, 1150, 364, 0, 7); c.clip(); c.translate(0, 1185);          // its own face on the front
    const blob = (col, x, y, a, b, t = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, t, 0, 7); c.fill(); }, line = (w, col, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[2], p[3], p[4], p[5]); c.stroke(); };
    blob('#fffaf1', 0, 330, 170, 130); for (const s of [-1, 1]) { for (const [col, k] of [['#e8892f', 1], ['#f6c9b4', .55]]) { c.fillStyle = col; c.beginPath(); c.moveTo(s*(165 - 95*k), -165 - 10*(1 - k)); c.quadraticCurveTo(s*190, -330*lerp(.86, 1, k), s*(205 + 6*k), -300*lerp(.86, 1, k)); c.quadraticCurveTo(s*(200 + 60*k), -200, s*(165 + 85*k), -60); c.fill(); } }
    blob('#ee9238', 0, 0, 262, 226); for (const x of [-62, 0, 62]) line(24, '#c96a1e', x, -205, x*.9, -160, x*.75, -118); for (const s of [-1, 1]) for (const y of [38, 86]) line(18, '#c96a1e', s*250, y - 12, s*215, y, s*188, y + 2);
    for (const s of [-1, 1]) blob('#fffaf1', s*52, 112, 86, 68); blob('#fffaf1', 0, 40, 40, 80); for (const s of [-1, 1]) { blob('#d99a35', s*112, -4, 62, 66); blob('#1b0f0a', s*112, -2, 48, 57); blob('#ffffff', s*112 - 16, -26, 17, 19); blob('#f4a79a', s*182, 92, 40, 24); }
    c.fillStyle = '#e07f78'; c.beginPath(); c.moveTo(-26, 58); c.quadraticCurveTo(0, 48, 26, 58); c.quadraticCurveTo(16, 84, 0, 88); c.quadraticCurveTo(-16, 84, -26, 58); c.fill(); for (const s of [-1, 1]) { line(10, '#4a2a1a', 0, 92, s*8, 138, s*52, 122); for (const y of [88, 118]) line(6, '#8a5a3a', s*130, y, s*220, y - 8, s*300, y + (y - 100)*.8); } c.restore();
    c.fillStyle = '#7a3413'; c.beginPath(); c.roundRect(-330, 1590, 660, 150, 75); c.fill(); c.fillStyle = '#fff3dc'; c.font = `800 92px ${ui}`; c.fillText('salmon & rice', 0, 1697); c.fillStyle = '#fff3dc'; for (const x of [-190, 0, 190]) { c.save(); c.translate(x, 1850); fish(c, .85); c.restore(); } c.restore();
    c.save(); c.translate(1536, 0); c.fillStyle = '#fff3dc'; c.textAlign = 'center'; c.beginPath(); c.roundRect(-340, 420, 680, 1000, 60); c.fill(); c.fillStyle = '#7a3413'; c.font = `900 120px ${ui}`; c.fillText('Meow!', 0, 620); for (let i = 0; i < 7; i++) c.fillRect(-250, 740 + i*82, 500 - (i % 3)*90, 22); c.restore();
    const print = new THREE.CanvasTexture(cv); print.colorSpace = THREE.SRGBColorSpace; print.anisotropy = 8; const foil = shine('#ffffff', { map: print, roughness: .38, clearcoat: .5, clearcoatRoughness: .3 }), lining = shine('#b9a48a', { roughness: .5, side: THREE.BackSide }), H = PACK.h, rows = 44, cols = 40, wide = y => lerp(.50, PACK.w, ss(0, .09, y)) - .012*Math.sin(y*7), deep = y => lerp(lerp(.24, .34, ss(0, .14, y)), .20, ss(.35, H, y));
    for (const s of [1, -1]) {
      const g = new THREE.PlaneGeometry(1, 1, cols, rows), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) {
        const u = uv.getX(i), v = uv.getY(i), a = (1 - u)*Math.PI, y = v*H, co = Math.cos(a), si = Math.sin(a), n = lerp(.62, .85, v), top = ss(.86, 1, v), x = wide(y)/2*Math.sign(co)*Math.abs(co)**n*(1 - .004*si), crease = .010*Math.sin(y*23 + x*9 + s)*Math.sin(x*17 + y*5)*si + .006*Math.sin(x*60 + y*8)*top*si;
        p.setXYZ(i, s*x, y + top*.012*Math.sin(x*19 + s) + (v === 0 ? .003 : 0), s*(deep(y)/2*si**n + crease)); uv.setX(i, s > 0 ? clamp(x/wide(y) + .5, .002, .998)*.5 : .5 + clamp(x/wide(y) + .5, .002, .998)*.5); }
      g.computeVertexNormals(); pack.add(new THREE.Mesh(g, foil), new THREE.Mesh(g, lining)); }
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 40), shine('#7a4a26', { roughness: .95 })); fill.rotation.x = -Math.PI/2; fill.scale.set(PACK.w*.47, .10, 1); fill.position.y = H*.80; pack.add(fill); const base = new THREE.Mesh(new THREE.CircleGeometry(1, 32), foil); base.rotation.x = Math.PI/2; base.scale.set(.25, .12, 1); base.position.y = .004; pack.add(base);
  }

  /* ---- the food itself: little loose pieces, round ones and fishes, that fall, roll and pile up ---- */
  const kib = Array.from({ length: KIB }, (_, i) => ({ p: V(0, -9, 0), o: V(), q: new THREE.Quaternion(), w: V(), state: 0, t: 0, size: .92 + (i*37 % 17)/100 }));          // 0 in the packet, 1 loose, 2 on its way into the mouth
  const kibMesh = (() => {
    const P = (x, y) => new THREE.Vector2(x, y), a = KR, pill = new THREE.LatheGeometry([P(0, -.40), P(.55, -.52), P(.86, -.40), P(1, 0), P(.86, .40), P(.55, .52), P(.25, .36), P(0, .32)].map(v => v.multiplyScalar(a*1.08)), 14), s = new THREE.Shape();
    s.moveTo(-a*1.25, 0); s.quadraticCurveTo(-a*.6, a*.80, a*.35, a*.22); s.lineTo(a*1.05, a*.68); s.quadraticCurveTo(a*.80, 0, a*1.05, -a*.68); s.lineTo(a*.35, -a*.22); s.quadraticCurveTo(-a*.6, -a*.80, -a*1.25, 0); const small = new THREE.ExtrudeGeometry(s, { depth: a*.45, bevelEnabled: true, bevelSize: a*.10, bevelThickness: a*.16, bevelSegments: 2, curveSegments: 7 }); small.translate(0, 0, -a*.22);
    const col = new THREE.Color(), tones = ['#9a5f2f', '#a86a34', '#8a5128', '#b4763c', '#94502c']; return [pill, small].map((g, j) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .82 }), KIB); m.frustumCulled = false; for (let i = 0; i < KIB; i++) m.setColorAt(i, col.set(tones[(i*7 + j) % 5])); m.visible = false; meal.add(m); return m; });
  })();
  /* what it is thinking of */
  const bubble = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = '#ffffff'; for (const [x, y, r] of [[256, 190, 130], [150, 200, 88], [362, 200, 88], [205, 120, 84], [310, 120, 84], [200, 270, 80], [316, 270, 80], [118, 392, 30], [74, 452, 18]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.fillStyle = '#9a5f2f'; for (const [x, y] of [[196, 176], [226, 160], [256, 152], [288, 160], [318, 176], [240, 180], [274, 180]]) { c.beginPath(); c.arc(x, y, 21, 0, 7); c.fill(); } c.fillStyle = '#e0574b'; c.beginPath(); c.moveTo(158, 190); c.lineTo(354, 190); c.lineTo(378, 276); c.quadraticCurveTo(380, 288, 366, 288); c.lineTo(146, 288); c.quadraticCurveTo(132, 288, 134, 276); c.closePath(); c.fill(); c.fillStyle = '#fffaf0'; c.translate(252, 240); fish(c, .8);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); m.center.set(.12, .08); m.visible = false; m.renderOrder = 6; scene.add(m); return m;
  })();

  /* ---- the packet is picked up, clear of the bowl and the floor, tipped, shaken a little, and put back ---- */
  const lip = V(), yawQ = new THREE.Quaternion(), tiltQ = new THREE.Quaternion();
  function movePack(dt) {
    const t = E.pour, up = t < 0 ? 0 : ss(0, POUR.lift, t)*ss(POUR.back, POUR.end + .35, t), tip = t < 0 ? 0 : (ss(.30, 1.05, t)*1.70 + ss(1.05, 2.3, t)*.32)*ss(POUR.end + 1.05, POUR.end, t) + Math.sin(t*23)*.028*ss(.95, 1.2, t)*ss(POUR.end, POUR.end - .2, t);
    let nudge = 0; if (t < 0 && act.name === 'food' && act.stage === 'hungry' && act.u > 1.6) { const u = (act.u - 1.6) % 2.6; nudge = u < .6 ? Math.sin(u/.6*Math.PI) : 0; }          // it asks to be tapped
    yawQ.setFromAxisAngle(UP, -.16*(1 - up)); tiltQ.setFromAxisAngle(ZED, tip + nudge*.07*Math.sin(act.u*24)); pack.quaternion.copy(yawQ).multiply(tiltQ); lip.set(-PACK.w/2, PACK.h, 0).applyQuaternion(pack.quaternion);
    tmp.copy(FOOD); tmp.x += .21; tmp.y = .62; tmp.sub(lip); pack.position.lerpVectors(PLACE, tmp, up); pack.position.y = lerp(nudge*.05, tmp.y, up); if (t >= 0) { const c = Math.cos(tip), k = Math.sin(tip); let y = pack.position.y; for (let i = 0; i <= 8; i++) for (const [a, b] of [[lerp(-.34, .34, i/8), 0], [-.34, PACK.h*i/8]]) y = Math.max(y, .215*ss(.605, .47, Math.abs(pack.position.x + a*c - b*k - FOOD.x)) + .02*ss(0, .2, up) - a*k - b*c); pack.position.y = y; } lip.add(pack.position); packShade.position.x = pack.position.x - .04 - Math.sin(tip)*.4; packShade.position.z = pack.position.z; packShade.material.opacity = 1 - .72*up; if (t < 0) return; E.pour += dt;
    if (E.pour > 1.08) { const n = Math.min(KIB, Math.floor(ss(1.05, 2.55, E.pour)*(KIB + .5))); while (E.out < n) { const b = kib[E.out++], a = E.out*2.399; b.state = 1; b.t = 0; tmp.set(-.02 + Math.random()*.03, .02 + Math.random()*.06, (Math.random() - .5)*.13).applyQuaternion(pack.quaternion); b.p.copy(lip).add(tmp); tmp.set(-.30 - Math.random()*.25, -.5 - Math.random()*.4, (Math.random() - .5)*.25); b.o.copy(b.p).addScaledVector(tmp, -1/180); b.q.setFromAxisAngle(tmp2.set(Math.sin(a), Math.cos(a), Math.sin(a*2)).normalize(), a); b.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(16); E.left++; } }
    if (E.pour > POUR.back) E.pour = -1;
  }
  const busy = () => E.pour >= 0 || E.left > 0 || ['eat', 'drink'].includes(act.stage);
  function pour() { if (act.name !== 'food' || !E.on || E.pop < .9 || busy()) return false; E.pour = 0; E.out = 0; for (const k of kib) k.state = 0; hint(''); return true; }

  /* ---- how the food lies: pieces knock and rub against each other, the bowl and the cat's muzzle ---- */
  const snout = V(), bite = V(), rub = (b, k) => { b.o.x += (b.p.x - b.o.x)*k; b.o.z += (b.p.z - b.o.z)*k; b.hit = true; }, inWall = y => lerp(r0, r1, clamp((y - low)/(rim - low)));
  function lieDown(dt) {
    if (E.stir <= 0) return; E.stir -= dt; const h = 1/180, steps = Math.max(1, Math.round(dt/h));
    for (let s = 0; s < steps; s++) {
      for (const b of kib) if (b.state === 1) { const mv = b.p.distanceTo(b.o); if (mv > .017) b.o.lerp(b.p, 1 - .017/mv); if (b.p.y - b.o.y > .003) b.o.y = b.p.y - .003; const { x, y, z } = b.p; b.p.x += (x - b.o.x)*.995; b.p.y += (y - b.o.y)*.997 - 9.8*h*h; b.p.z += (z - b.o.z)*.995; b.o.set(x, y, z); }
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < KIB; i++) { const a = kib[i]; if (a.state !== 1) continue; for (let j = i + 1; j < KIB; j++) { const b = kib[j]; if (b.state !== 1) continue; const dy = b.p.y - a.p.y; if (dy > .073 || dy < -.073) continue; const dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, d2 = dx*dx + dy*dy + dz*dz, R = .0725; if (d2 > R*R || d2 < 1e-9) continue;
          const d = Math.sqrt(d2), f = (R - d)/d*.42, g = f*.8; a.p.x -= dx*f; a.p.y -= dy*f; a.p.z -= dz*f; b.p.x += dx*f; b.p.y += dy*f; b.p.z += dz*f; a.o.x -= dx*g; a.o.y -= dy*g; a.o.z -= dz*g; b.o.x += dx*g; b.o.y += dy*g; b.o.z += dz*g; for (const k of ['x', 'y', 'z']) { const m = ((a.p[k] - a.o[k]) - (b.p[k] - b.o[k]))*.09; a.o[k] += m; b.o[k] -= m; } a.hit = b.hit = true; } }
        for (const b of kib) if (b.state === 1) {
          const x = b.p.x - FOOD.x, z = b.p.z - FOOD.z, r = Math.hypot(x, z), lim = (b.p.y < rim + .16 ? inWall(b.p.y) : .9) - KR*.85; if (r > lim) { const k = (r - lim)/r; b.p.x -= x*k; b.p.z -= z*k; b.o.x -= x*k*.7; b.o.z -= z*k*.7; rub(b, .25); }
          if (b.p.y < low + KR*.62) { b.p.y = low + KR*.62; if (b.p.y - b.o.y < 0) b.o.y = b.p.y + (b.p.y - b.o.y)*.25; rub(b, .3); }
          if (E.nuzzle) { if (r > .09 && b.p.y < rim) { const k = h*.45*E.nuzzle; b.p.x -= x*k; b.p.z -= z*k; b.o.x -= x*k; b.o.z -= z*k; } const a = b.p.x - snout.x, c = b.p.y - snout.y, e = b.p.z - snout.z, q = Math.hypot(a, c, e); if (q < .165 && q > .001) { const k = Math.min(.004, .165 - q)/q; b.p.x += a*k; b.p.z += e*k; if (c > 0 || b.p.y > low + .05) b.p.y += c*k; b.hit = true; } } } } }
    for (const b of kib) if (b.state === 1) { const sp = b.p.distanceTo(b.o)/h; b.w.multiplyScalar(b.hit ? Math.exp(-dt*(sp < .15 ? 30 : 9)) : 1); b.hit = false; const w = b.w.length(); if (w > .02) { tq.setFromAxisAngle(tmp.copy(b.w).divideScalar(w), w*dt); b.q.premultiply(tq); } }
  }
  const m4 = new THREE.Matrix4(), none = new THREE.Matrix4().makeScale(0, 0, 0), size = V(), local = v => v.divideScalar(K), mouthAt = out => skull.localToWorld(out.set(0, -.372, .315));
  function update(dt, now) {
    E.on = act.name === 'food'; E.pop = clamp(E.pop + (E.on ? dt*1.7 : -dt*3.6)); meal.visible = E.pop > 0; bubble.visible = false; if (!meal.visible) return;
    const s = a => { const t = clamp(E.pop*1.5 - a); return t <= 0 ? .001 : E.on ? Math.max(.001, 1 + 2.2*(t - 1)**3 + 1.2*(t - 1)**2) : t; }; milkBowl.scale.setScalar(s(0)); foodBowl.scale.setScalar(s(.15)); pack.scale.setScalar(s(.3)); under[0].scale.setScalar(s(.15)); under[1].scale.setScalar(s(0)); packShade.scale.set(s(.3), .62*s(.3), 1);
    movePack(dt); local(mouthAt(bite)); snout.copy(bite); snout.y += .06; if (E.out && E.pour > 1) E.stir = 1.6; lieDown(dt);
    { const y = milkY(), R = inWall(y) + .006; milk.position.y = y; milk.scale.setScalar(R); milk.material.uniforms.uR.value = R; } for (const h of surf.uHit.value) h.z += dt;
    for (const m of kibMesh) m.visible = E.out > 0 && E.pop > .6; if (kibMesh[0].visible) { kib.forEach((b, i) => { if (b.state === 2) { b.t += dt; if (b.t > 0) b.p.lerp(bite, 1 - Math.exp(-dt*22)); if (b.t > .15) b.state = 0; } const j = i % 3 ? 0 : 1; kibMesh[j].setMatrixAt(i, b.state ? m4.compose(b.p, b.q, size.setScalar(b.size*(b.state === 2 ? 1 - ss(.04, .13, b.t)*.9 : 1))) : none); kibMesh[1 - j].setMatrixAt(i, none); }); for (const m of kibMesh) m.instanceMatrix.needsUpdate = true; }
    for (const d of drops) if (d.on) { d.v.y -= 9.8*dt; d.m.position.addScaledVector(d.v, dt); const p = d.m.position; if (Math.hypot(p.x - MILK.x, p.z - MILK.z) < r0 && p.y < milkY()) { ring(p); d.on = false; } else if (p.y < .01) d.on = false; d.m.visible = d.on; }
    E.bubble = ease(E.bubble, act.stage === 'hungry' && act.u > .5 && E.pour < 0 && E.on ? 1 : 0, 9, dt); bubble.visible = E.bubble > .02; if (bubble.visible) { skull.getWorldPosition(bubble.position); tmp.set(1, 0, 0).applyQuaternion(camera.quaternion); bubble.position.addScaledVector(tmp, .27); bubble.position.y += .13 + Math.sin(now*1.8)*.012; bubble.scale.setScalar(.50*E.bubble); }
  }

  /* ---- what the cat does about it ---- */
  const go = k => { act.stage = k; act.u = 0; act.b = 0; }, foodW = FOOD.clone().multiplyScalar(K).setY(.09), milkW = MILK.clone().multiplyScalar(K).setY(.09), packW = V(), tip = V(), smooth = t => { t = clamp(t); return t*t*t*(t*(t*6 - 15) + 10); };
  const lick = (u, a, long = .75) => { const q = (u - a)/long; if (q > 0 && q < 1) { want.lick = ss(0, .30, q)*ss(1, .66, q); want.sweep = lerp(-1, 1, ss(.25, .75, q)); want.jaw = Math.max(want.jaw, .42*ss(0, .2, q)*ss(1, .8, q)); } };
  /* walks up to a bowl and plants its paws there */
  function stepUp(p, dt) { const d = Math.hypot(p.x - me.x, p.z - me.z), e = wrap(Math.atan2(p.x - me.x, p.z - me.z) - me.h); if (me.sit > .02) return false; want.turn = clamp(e*5.5, -2.8, 2.8); const room = Math.min(Math.hypot(foodW.x - me.x, foodW.z - me.z), Math.hypot(milkW.x - me.x, milkW.z - me.z)); if (Math.abs(e) > .7 && room < REACH + .08) { want.turn *= .25; want.v = -.55; } else want.v = Math.abs(e) < .5 ? clamp((d - REACH)*4, -.6, .8) : 0; return Math.abs(e) < .05 && Math.abs(d - REACH) < .025 && me.bow < .1; }
  /* the paws stay; the shoulders and the neck go down until the mouth is at this height, over the middle of the bowl */
  function lower(p, y, dt, hold) {
    mouthAt(bite); if (hold) act.trim = clamp((act.trim ?? 0) + clamp(bite.y - y, -.05, .05)*dt*9, -.35, .35); const k = clamp((TOP - y)/(TOP - DOWN) + (act.trim ?? 0), 0, 1.25), c = Math.cos(me.h), s = Math.sin(me.h), ahead = (p.x - bite.x)*s + (p.z - bite.z)*c;
    want.keep = 1.4*ss(0, .3, k); want.bow = 1.12*k; want.dip = k; want.nod = .45*k; want.long = .05*k; want.low = .42*k; want.neck = [-.155*k, .17*k]; want.gaze = 0; want.eye = null; want.watch = p; if (me.bow > .55 && Math.abs(ahead) > .02) want.v = clamp(ahead*3, -.22, .22); return bite.y - y;
  }
  const TOP = .76, DOWN = .13, HOLD = .42;
  function food(dt) {
    act.u += dt; act.t += dt; const u = act.u; want.focus = [.10, 0]; want.zoom = me.dine; want.tilt = 0; want.sit = 0; want.tail = 0; E.nuzzle = 0; E.level = ease(E.level, act.stage === 'drink' ? E.level : E.pour > 1 ? 1 : E.level, 1.2, dt);
    if (act.stage === 0) { if (!act.b) { if (toward(SEAT.x, SEAT.z, .85*1.3, 5) < .07) act.b = 1; } else { want.v = 0; face(.16, 6, 4); if (Math.abs(wrap(.16 - me.h)) < .06) go(E.pour >= 0 || E.left ? 'watch' : 'hungry'); } }
    else if (act.stage === 'hungry') {                                   // big round eyes: at you, down at the empty bowl, over to the packet, a lick of the lips, and at you again with a little meow
      want.sit = 1; const q = u % 5.6; if (q > 1.9 && q < 3.0) want.eye = foodW; else if (q >= 3.0 && q < 4.1) want.eye = packW.copy(PLACE).multiplyScalar(K).setY(.42); want.tilt = -.16*ss(0, .4, q)*ss(1.9, 1.5, q); lick(q, 2.9); want.jaw = Math.max(want.jaw, .55*ss(4.6, 4.75, q)*ss(5.2, 4.95, q)); want.smile = .5; if (u > 1.4 && E.pour < 0) hint('Tap the food packet'); if (E.pour >= 0) go('watch');
    } else if (act.stage === 'watch') {                                  // sits up and follows the food with its eyes, tail going
      want.sit = E.pour < 0 || E.pour > POUR.end + .65 ? 0 : 1; want.eye = E.pour >= 0 && E.pour < 1.1 ? packW.copy(pack.position).multiplyScalar(K).setY(Math.min(.62, pack.position.y*K + .35)) : foodW; want.share = .8; want.tail = .5; want.smile = 1; lick(u, 1.5); if (!want.sit && E.left > 0) go('eat'); }
    else if (act.stage === 'eat') eat(dt, u);
    else if (act.stage === 'drink') {                                    // the tip of the tongue goes in and out, four times a second
      if (!act.b) { want.eye = me.bow < .2 ? milkW : null; want.smile = 1; lick(u, .1); if (stepUp(milkW, dt) || u > 6) { act.b = 1; act.u = 0; act.trim = 0; act.lap = 0; act.y0 = mouthAt(bite).y; } return; }
      const y = milkY()*K + .030, rest = swell(u, 3.0, 3.35, 4.0, 4.4), end = ss(7.0, 7.5, u), k = smooth(u/.6), at = lerp(lerp(act.y0, y, k), HOLD, Math.max(rest, end)); lower(milkW, at, dt, k === 1 && rest + end < .01); want.smile = 1; want.close = lerp(.30, 0, rest); want.happy = want.close > .1 ? 1 : 0;
      if (u > .55 && rest < .05 && end < .02) { want.jaw = .40; const was = act.lap; act.lap += dt*3.7; const q = act.lap % 1; want.lap = ss(0, .30, q)*ss(.80, .45, q); if (Math.floor(was + .68) !== Math.floor(act.lap + .68)) { local(tip.copy(bite)); tip.x += Math.sin(me.h)*.05; tip.z += Math.cos(me.h)*.05; ring(tip); E.level = Math.max(0, E.level - .035); if (Math.random() < .4) drip(tip.setY(milkY() + .02), (Math.random() - .5)*.4, .5 + Math.random()*.3, (Math.random() - .5)*.4); } }
      else { want.happy = want.close = 0; if (rest > .5 || end > .5) { lick(u, 3.35, .6); if (Math.random() < dt*5) { local(tip.copy(bite)); tip.y -= .03; drip(tip); } } } if (u > 7.7) go('full');
    } else if (act.stage === 'full') {                                   // sits back, licks its lips clean, very content
      if (!act.b) { const h = clamp((me.x - SEAT.x)*2, -.4, .4), e = wrap(h - me.h), back = me.z - SEAT.z; if (me.bow < .3) face(h, 5); if (back > .03) want.v = -clamp(back*4, .15, .6)*(Math.abs(e) > .6 ? .7 : 1); lick(u, .2); if (back <= .03 && Math.abs(e) < .1 || u > 5) { act.b = 1; act.u = 0; } return; }
      want.sit = 1; want.smile = 1; want.tail = .3; lick(u, .7); lick(u, 1.6); lick(u, 4.4); want.happy = want.close = u > 2.5 && u < 4.1 ? 1 : 0; want.blush = ss(2.2, 2.7, u)*ss(4.9, 4.3, u); if (u > 3 && E.pour < 0) hint('Tap the packet to feed it again'); if (E.pour >= 0) go('watch'); else if (u > 13) { go('hungry'); } }
  }
  const swell = (t, a, b, c, d) => ss(a, b, t)*ss(d, c, t);
  /* the head goes down and stays down: bite after bite without a stop, the muzzle pushing about in the food. Only once, half way through, it looks up and has a good chew, and then it goes on until the bowl is empty. The last mouthful is chewed and swallowed, and the lips licked, before it thinks of the milk */
  const BITE = .40, PER = 4;
  function eat(dt) {
    if (!act.b) { want.eye = me.bow < .2 ? foodW : null; want.smile = 1; if (stepUp(foodW, dt) || act.u > 6) { act.b = 1; act.u = 0; act.n = 0; act.k = 0; act.trim = 0; act.from = mouthAt(bite).y; act.low = .12; } return; }
    const u = act.u, pile = kib.filter(b => b.state === 1), next = () => { act.from = mouthAt(bite).y; act.k++; act.u = 0; act.n = 0; }; let top = low + .02; for (const b of pile) if (Math.hypot(b.p.x - FOOD.x, b.p.z - FOOD.z) < .17) top = Math.max(top, b.p.y); act.low = ease(act.low, top*K - .002, 3, dt); want.smile = .8;
    if (act.k === 1 || act.k === 3) {                                    // looks up, cheeks full; the last time it swallows and licks its lips too
      const end = act.k === 3, T = end ? 3.3 : 2.3, C = end ? 2.15 : T - .2; lower(foodW, lerp(act.from, .46, smooth(u/.6)), dt, false); want.jaw = u > .25 && u < C ? .15 + .15*Math.sin(u*16) : 0; want.happy = 1; want.close = swell(u, .55, .75, 1.65, 1.85); if (end) { want.nod += .10*swell(u, 2.15, 2.28, 2.32, 2.50); lick(u, 2.5, .7); } if (u > T) { if (end) { E.left = 0; go('drink'); } else next(); } return; }
    const down = act.k ? .50 : .62, t = u - down, on = ss(0, .25, t); if (t < 0) { lower(foodW, lerp(act.from, act.low + .008, smooth(u/down)), dt, false); want.jaw = .50*ss(down - .2, down, u); return; }
    const q = t/BITE, n = Math.floor(q), f = q - n, dip = Math.sin(Math.PI*f)**2; lower(foodW, act.low + .008, dt, true); want.nod += (.135*dip - .055)*on; want.side = (.075*Math.sin(t*1.25) + .03*Math.sin(t*2.9))*on; want.jaw = f < .40 ? .52 : f < .62 ? .03 : .20 + .10*Math.sin(f*30); E.nuzzle = 1; E.stir = 1.2;
    if (act.n <= n && f >= .45) { act.n = n + 1; local(mouthAt(tip)); pile.map(b => [b.p.distanceTo(tip), b]).sort((a, b) => a[0] - b[0]).slice(0, pile.length < 7 ? pile.length : PER).forEach(([, b], i) => { b.state = 2; b.t = -i*.014; }); }
    E.left = Math.max(.5, pile.length); if (!pile.length) { if (f > .8) { act.k = 2; next(); } } else { if (!act.k && pile.length <= KIB*.45 && f > .85) next(); }
  }
  function leave() { E.pour = -1; E.left = 0; E.nuzzle = 0; }
  function bring() { E.pour = -1; E.left = E.out = 0; E.level = 1; for (const k of kib) k.state = 0; }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), box = new THREE.Box3(), onPack = e => { if (!E.on || E.pop < .9) return false; ndc.set(e.clientX/innerWidth*2 - 1, 1 - e.clientY/innerHeight*2); ray.setFromCamera(ndc, camera); return ray.ray.intersectsBox(box.setFromObject(pack).expandByScalar(.03)); }; let pressed = null;
  canvas.addEventListener('pointerdown', e => { pressed = onPack(e) ? [e.clientX, e.clientY] : null; }); canvas.addEventListener('pointerup', e => { if (pressed && Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) < 8) pour(); pressed = null; }); canvas.addEventListener('pointermove', e => { if (act.name === 'food') canvas.style.cursor = onPack(e) && !busy() ? 'pointer' : ''; });
  return { food, update, leave, bring, pour, E, kib, FOOD, MILK, BOWL, mouthAt };
}
