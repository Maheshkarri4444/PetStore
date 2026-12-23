// The home, the same one the puppy sleeps in. Draws itself on a transparent canvas, only when asked to.
import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class House {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.light();
    this.den = new THREE.Group(); this.scene.add(this.den); this.build(this.den); this.floor();
    this.camera = new THREE.PerspectiveCamera(26, 1, .5, 60);
    this.camera.position.set(0, 3.0, 13); this.camera.lookAt(0, 1.62, 0); this.camera.updateMatrixWorld();
    this.turn = -.40; this.den.rotation.y = this.turn; this.measure();
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.light(); this.side = 0; this.draw(this.height); });
  }

  light() {
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .55; pm.dispose();
    if (this.sun) { this.renderer.shadowMap.needsUpdate = true; return; }
    const sun = this.sun = new THREE.DirectionalLight(0xfff1de, 2.2); sun.position.set(-4.0, 9, 5.4); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 6; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .5, far: 20 }); this.scene.add(sun);
  }

  floor() {
    const cast = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.ShadowMaterial({ color: '#0b1626', opacity: .24, depthWrite: false }));
    cast.rotation.x = -Math.PI/2; cast.position.y = .002; cast.receiveShadow = true; this.scene.add(cast);
    // the dark where it touches the ground
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    c.shadowColor = '#0b1626'; c.shadowBlur = 34; c.shadowOffsetX = 1000; c.fillStyle = '#000'; c.fillRect(50 - 1000, 57, 156, 142);
    const touch = new THREE.Mesh(new THREE.PlaneGeometry(2.7*256/156, 2.4*256/142), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: .62, toneMapped: false }));
    touch.rotation.x = -Math.PI/2; touch.position.y = .001; this.den.add(touch);
  }

  /* where the home sits inside its square canvas, so it can be placed by its width, its height and the ground under it */
  measure() {
    this.scene.updateMatrixWorld(true); const p = V(); let l = 9, r = -9, b = 9, t = -9;
    this.den.traverse(m => {
      if (!m.isMesh || !m.castShadow) return; const a = m.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).project(this.camera); l = Math.min(l, p.x); r = Math.max(r, p.x); b = Math.min(b, p.y); t = Math.max(t, p.y); }
    });
    // as parts of the canvas side: height and width of the home, its middle from the left, its foot from the bottom
    this.box = { h: (t - b)/2, w: (r - l)/2, mid: ((l + r)/2 + 1)/2, foot: (b + 1)/2 }; this.ratio = this.box.w/this.box.h;
  }

  /* height: how tall the home is on screen, in points */
  draw(height, turn = this.turn) {
    this.height = height; const side = Math.round(height/this.box.h), dpr = Math.min(devicePixelRatio || 1, 2);
    if (side !== this.side || dpr !== this.dpr) { this.side = side; this.dpr = dpr; this.renderer.setPixelRatio(dpr); this.renderer.setSize(side, side); }
    if (turn !== this.den.rotation.y || !this.drawn) { this.den.rotation.y = turn; this.renderer.shadowMap.needsUpdate = true; this.drawn = true; }
    this.renderer.render(this.scene, this.camera);
  }

  /* puts the middle of its foot at x, y (from the top left of the page) */
  place(x, y, squash = 0) {
    const { mid, foot } = this.box, s = this.side;
    this.canvas.style.transformOrigin = `${mid*100}% ${(1 - foot)*100}%`;
    this.canvas.style.transform = `translate3d(${x - mid*s}px, ${y - (1 - foot)*s}px, 0) scale(${1 + squash*.6}, ${1 - squash})`;
  }

  build(den) {
    const DEN = { w: 2.7, d: 2.4, eave: 1.8, peak: 3.0, r: .9, y: 1.05 };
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
    const walls = wood('#e9cda0', 'rgba(110,66,30,.55)', 8, 9);
    const trim = gloss('#fdf8ee', { roughness: .5, clearcoat: .4 }), inside = new THREE.MeshBasicMaterial({ color: '#4a2f20', side: THREE.BackSide });
    const add = (geo, mat, to, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    const spread = (g, k) => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); uv.setXY(i, (ax > .6 ? p.getZ(i) : p.getX(i))*k, (ay > .6 ? p.getZ(i) : p.getY(i))*k); } return g; };   // boards keep their real size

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
  }
}
