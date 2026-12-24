// The puppy: its body, its coat of single hairs, how it moves, and what it feels like doing.
// The body, the stretch, the jump and the way it eats and plays are the ones from its own page (shihtzu-puppy/index.html).
import * as THREE from 'three';
import { LIGHT, BOWL } from './things.js';
/* one point where several corners meet */
const mergeVertices = g => { const p = g.attributes.position, seen = new Map(), at = [], idx = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v*1e5)).join(); if (!seen.has(k)) { seen.set(k, at.length/3); at.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(seen.get(k)); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); o.setIndex(idx); return o; };

/* env: the light it mirrors. yard: where everything stands. fine: how closely it is modelled, dense: how thick its coat is */
export function makePuppy(env, yard, { fine = .5, dense = .5 } = {}) {
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, root = new THREE.Group(), THIN = { value: 0, at: 0 };
const over = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };          // the desktop shows through between the hairs
/* ------------------------------------------------------------- math helpers */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
const sph = (p, x, y, z, r) => Math.hypot(p.x - x, p.y - y, p.z - z) - r;
const ell = (p, x, y, z, a, b, c) => {
  const X = p.x - x, Y = p.y - y, Z = p.z - z;
  const k0 = Math.hypot(X / a, Y / b, Z / c), k1 = Math.hypot(X / a / a, Y / b / b, Z / c / c);
  return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
};
const cap = (p, a, b, r1, r2) => {
  const bx = b[0]-a[0], by = b[1]-a[1], bz = b[2]-a[2], px = p.x-a[0], py = p.y-a[1], pz = p.z-a[2];
  const t = clamp((px*bx + py*by + pz*bz) / (bx*bx + by*by + bz*bz));
  return Math.hypot(px - bx*t, py - by*t, pz - bz*t) - lerp(r1, r2, t);
};
const wob = (x, y, z) => Math.sin(x * 5.1 + 1.3) * Math.sin(y * 4.3 + .7) * Math.sin(z * 4.7 + 2.1)
  + .5 * Math.sin(x * 9.7 + y * 3) * Math.sin(z * 8.3 - y * 7);

/* ------------------------------------------- tileable 3D strand texture (rg) */
function strandTexture(N = 96, C = 16) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pts = new Float32Array(C * C * C * 4).map(rnd);
  const out = new Uint8Array(N * N * N * 2), q = C / N;
  let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x*q, fy = y*q, fz = z*q, ix = fx|0, iy = fy|0, iz = fz|0;
    let best = 9, id = 0;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const a = ((iz+k+C)%C*C*C + (iy+j+C)%C*C + (ix+i+C)%C) * 4;
      const dx = ix+i+pts[a]-fx, dy = iy+j+pts[a+1]-fy, dz = iz+k+pts[a+2]-fz, d = dx*dx+dy*dy+dz*dz;
      if (d < best) { best = d; id = pts[a+3]; }
    }
    out[o++] = Math.min(255, Math.sqrt(best) * 255); out[o++] = id * 255;
  }
  const t = new THREE.Data3DTexture(out, N, N, N);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
const strands = strandTexture();
/* tileable 3D field: xyz = vector to the nearest lock centre, a = random id */
function lockTexture(N = 64, C = 8) {
  let s = 91; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pts = new Float32Array(C * C * C * 4).map(rnd), out = new Uint8Array(N * N * N * 4), q = C / N;
  let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x*q, fy = y*q, fz = z*q, ix = fx|0, iy = fy|0, iz = fz|0;
    let best = 9, bx = 0, by = 0, bz = 0, id = 0;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const a = ((iz+k+C)%C*C*C + (iy+j+C)%C*C + (ix+i+C)%C) * 4;
      const dx = ix+i+pts[a]-fx, dy = iy+j+pts[a+1]-fy, dz = iz+k+pts[a+2]-fz, d = dx*dx+dy*dy+dz*dz;
      if (d < best) { best = d; bx = dx; by = dy; bz = dz; id = pts[a+3]; }
    }
    for (const v of [bx, by, bz]) out[o++] = clamp(v*.5 + .5)*255;
    out[o++] = id*255;
  }
  const t = new THREE.Data3DTexture(out, N, N, N);
  t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
const locks = lockTexture();

/* ------------------------------------------------- soft occlusion, shared GLSL */
const OCC = /* glsl */`
  uniform vec4 uOcc[9]; uniform vec3 uL;
  vec2 occlude(vec3 p, vec3 n){           // x: ambient, y: key light
    float ao = 1., sh = 1.;
    for(int i=0;i<9;i++){
      vec4 s = uOcc[i]; if(s.w <= 0.) continue;
      vec3 v = s.xyz - p; float d = max(length(v), 1e-3);
      float up = clamp(dot(n, v/d)*.6+.4, 0., 1.);
      ao *= 1. - .8*up*min(1., s.w*s.w/(d*d));
      float t = dot(v, uL);
      float m = sqrt(max(d*d - t*t, 0.));
      sh *= 1. - (1.-smoothstep(s.w*.45, s.w*1.35, m))*smoothstep(0., s.w*.9, t);
    }
    return vec2(ao, sh);
  }`;

/* ------------------------------------------------------------- fur material */
// hair cannot go through a bowl: it lies over the rim or slides down the side
const bowlU = { value: [new THREE.Vector4(), new THREE.Vector4()] };
const BOWLS = /* glsl */`uniform vec4 uBowl[2];
  vec3 offBowl(vec3 w){ for(int i=0;i<2;i++){ if(uBowl[i].w < .5 || w.y > .232) continue; vec2 d = w.xz - uBowl[i].xy; float r = length(d), y = max(w.y, 0.), a = mix(.468, .400, y/.22), b = mix(.27, .356, y/.22); if(r > a || r < b) continue;
    float up = .230 - w.y, o = a - r, n = r - b; if(up < o && up < n) w.y = .230 + .006*fract(r*91.); else w.xz = uBowl[i].xy + d/r*(o < n ? a : b); } return w; }`;
const shared = { uBowl: bowlU, uTex: { value: strands }, uLock: { value: locks }, uL: { value: LIGHT }, uTime: { value: 0 } };
const col = h => ({ value: new THREE.Color(h) });
const coat = {
  uWhite: col('#fffaf1'), uWhiteRoot: col('#d2bda6'),
  uBrown: col('#c5824c'), uBrownRoot: col('#703c20'),
  uBlack: col('#4a2c1e'), uBlackRoot: col('#160c08'), uPink: col('#c98a74'),
};
/* light on a single hair: soft body light, a pale highlight off its surface, a tinted one from inside it, and a glow from behind */
const HAIR = /* glsl */`
  vec3 hairLight(vec3 al, vec3 T, vec3 N, vec3 E, vec3 L, float t, vec2 occ, float seed, float bounce){
    T = normalize(T); N = normalize(N);
    float tl = dot(T,L), sl = sqrt(max(0.,1.-tl*tl)), nl = dot(N,L);
    float wrap = clamp((nl+.38)/1.38,0.,1.); wrap *= wrap*.35+.65;
    float shade = mix(.34,1.,occ.y), root = mix(.5,1.,smoothstep(0.,.65,t));
    vec3 amb = mix(vec3(.56,.47,.41), vec3(.58,.62,.70), N.y*.5+.5)*occ.x;
    vec3 c = al*(amb*(.78+bounce*.5)*root + vec3(1.,.93,.84)*1.0*wrap*mix(.7,1.,sl)*shade*mix(.62,1.,root));
    vec3 H = normalize(L+E);
    vec3 T1 = normalize(T + N*(-.10+(seed-.5)*.22)), T2 = normalize(T + N*(.16+(seed-.5)*.25));
    float h1 = dot(T1,H), h2 = dot(T2,H), lit = smoothstep(-.15,.5,nl)*shade*root;
    c += vec3(1.,.96,.9)*pow(max(0.,1.-h1*h1),60.)*.06*lit;
    c += al*vec3(1.,.9,.78)*pow(max(0.,1.-h2*h2),11.)*.30*lit;
    vec3 B = normalize(vec3(.78,.5,-.62));                     // rim light from behind
    float tb = dot(T,B), rim = pow(1.-clamp(dot(N,E),0.,1.),2.4)*clamp(dot(N,B)*.6+.45,0.,1.);
    c += (al*.95+.03)*rim*sqrt(max(0.,1.-tb*tb))*vec3(1.,.96,.9)*.95*mix(.4,1.,occ.x)*smoothstep(.1,.8,t);
    return c;
  }`;
/* every furry part can carry a second, standing shape; legs also bend at two joints, and the rump swings round in a turn */
const POSE = /* glsl */`
  uniform float uMorph, uCurl, uDrape; uniform vec4 uArm; uniform vec3 uReach; uniform mat4 uNeck; uniform vec4 uNeckAt; uniform vec3 uNeckUp; uniform vec4 uBendA, uBendB; uniform vec2 uSpine;             // bend: height of the joint, its z, angle, softness
  vec2 turnX(vec2 yz, float a){ float c = cos(a), s = sin(a); return vec2(c*yz.x - s*yz.y, s*yz.x + c*yz.y); }
  void joint(vec4 J, float ry, inout vec3 q, inout vec3 n){
    if(J.z == 0.) return; float a = J.z*smoothstep(J.x+J.w, J.x-J.w, ry);
    q.yz = turnX(q.yz - J.xy, a) + J.xy; n.yz = turnX(n.yz, a);
  }
  void spine(inout vec3 q, inout vec3 n){                  // x: how far the back is hollowed, y: how far the shoulders are rolled against the hips
    if(uSpine.x == 0. && uSpine.y == 0.) return;
    float u = clamp((q.z + .50)/.62, 0., 1.), b = abs(uSpine.x) < .001 ? .001 : uSpine.x, a = uSpine.y*u*u*(3. - 2.*u), f = b*u, k = b/.62, c = cos(a), d = sin(a);
    q.y -= .66; q.xy = vec2(c*q.x - d*q.y, d*q.x + c*q.y); n.xy = vec2(c*n.x - d*n.y, d*n.x + c*n.y);
    float h = q.y, l = q.z + .50 - .62*u; c = cos(f); d = sin(f);
    q.y = .66 + (1. - c)/k + h*c + l*d; q.z = -.50 + d/k - h*d + l*c; n.yz = vec2(c*n.y + d*n.z, c*n.z - d*n.y);
  }
  void pose(vec3 rest, inout vec3 q, inout vec3 n){
    joint(uBendB, rest.y, q, n); joint(uBendA, rest.y, q, n);
    float z = min(q.z + .05, 0.); q.x += uCurl*z*z;
    if(uArm.w > 0.){                                       // a raised arm draws the skin and fur of the chest out into a shoulder
      vec3 d = rest - uArm.xyz; float g = exp(-dot(d, d)/.032)*uArm.w*smoothstep(-.02, -.17, rest.x)*smoothstep(.97, .84, rest.y); vec3 dir = normalize(uReach), h = q - rest, dg = -d*g/.016;
      n = normalize(n - dg*dot(uReach, n)/max(.45, 1. + dot(uReach, dg)));
      q = rest + uReach*g + mix(h, (dir*.9 + n*.42)*length(h), min(1., g*1.1));
    }
    if(uNeckAt.w > 0.){                                    // the neck bends with the head: not at all at the shoulders, fully where it meets the skull
      float o = dot(rest.yz - uNeckAt.yz, uNeckUp.xy), w = smoothstep(-.17, .17, o);
      float f = smoothstep(-.16, .08, o)*smoothstep(-.10, .22, rest.z - uNeckAt.z), g = uNeckUp.z*f, lay = max(uNeckUp.z, uMorph)*f;     // nose to the sky: the throat stretches up into the chin
      q = mix(q, rest, .85*lay*smoothstep(-.01, .10, o)); n = normalize(mix(n, normalize(vec3(n.x, -.35, .75)), .85*lay*smoothstep(-.06, .12, o)));   // lying flat under the hair of the chin, and facing the way it does
      q += vec3(0., .34*smoothstep(-.04, .26, o), .05 - .10*smoothstep(.04, .24, o))*g; q.x *= 1. - .20*uNeckUp.z*smoothstep(-.34, .02, o); q = mix(q, (uNeck*vec4(q, 1.)).xyz, w); n = normalize(mix(n, mat3(uNeck)*n, w));
    }
    spine(q, n);
  }`;
const poseUniforms = () => ({ uSpine: { value: new THREE.Vector2() }, uMorph: { value: 0 }, uDrape: { value: 1 }, uCurl: { value: 0 }, uArm: { value: new THREE.Vector4(0, 0, 0, 0) }, uReach: { value: V(0, 1, 0) }, uNeck: { value: new THREE.Matrix4() }, uNeckAt: { value: new THREE.Vector4(0, 0, 0, 0) }, uNeckUp: { value: V(1, 0, 0) }, uBendA: { value: new THREE.Vector4(0, 0, 0, .06) }, uBendB: { value: new THREE.Vector4(0, 0, 0, .05) } });
// the open mouth, as an egg-shaped hollow in the face: whatever fur grows inside it is left out
const HOLE = /* glsl */`uniform vec4 uHole; uniform vec3 uHoleR; bool hollow(vec3 p){ vec3 d = (p - uHole.xyz)/uHoleR; return uHole.w > .02 && dot(d, d) < 1.; }`;
const noHole = () => ({ uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, uHoleR: { value: V(1, 1, 1) } }), hole = noHole();
const PX = { value: .001 };                                    // size of one screen pixel at distance 1
const furred = [];

function furMaterial(density) {
  return new THREE.ShaderMaterial({
    ...over,
    uniforms: { ...shared, ...coat,
      uDen: { value: density }, uSoft: { value: 0 }, ...poseUniforms(), ...noHole(), uSwing: { value: V(0, 0, 0) }, uWag: { value: new THREE.Vector2() },
      uOcc: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) } },
    vertexShader: /* glsl */`
      attribute float aShell, aLen, aAlong, aLen2; uniform vec2 uWag; attribute vec3 aComb, aMask, position2, normal2, aComb2;
      uniform vec3 uSwing; uniform float uTime;
      varying float vH; varying vec3 vP, vN, vV, vMask; varying vec2 vO;
      ${OCC} ${POSE} ${BOWLS}
      void main(){
        vec3 P0 = mix(position, position2, uMorph), N0 = normalize(mix(normal, normal2, uMorph)), C0 = mix(aComb, aComb2, uMorph); float L0 = mix(aLen, aLen2, uMorph); if(uDrape < 1.) L0 *= mix(1., uDrape, smoothstep(-.30, -.38, position.y)*smoothstep(-.12, .08, position.z)*smoothstep(.42, .24, abs(position.x)));
        float h = aShell; vH = h; vP = position; vMask = aMask; if(uNeckAt.w > 0.) vMask.x *= 1. - uNeckUp.z*smoothstep(-.02, .08, position.z)*smoothstep(.93, 1.03, position.y);      // the brown of the nape draws back from the throat while the nose is up
        vec3 wind = vec3(sin(uTime*1.3+position.y*4.), 0., cos(uTime*1.1+position.x*4.))*.035;
        vec3 lean = C0*(h*.45+h*h*.5) + (wind + uSwing)*h*h;
        vec3 dir = (N0*h*(1.-.38*h) + lean)*.5;          // only the undercoat; the visible hair is grown separately
        vec3 p = P0 + dir*L0;
        vec3 bent = normalize(N0 + C0*.3*h);
        pose(P0, p, bent);
        if(uWag.x > 0.){                      // the base leads, the tip whips along behind it
          float t = aAlong, a = uWag.x*(.55+.65*t)*sin(uWag.y - .85*t);
          float b = uWag.x*.16*t*cos(2.*uWag.y - 1.5*t);
          mat2 Z = mat2(cos(a),sin(a),-sin(a),cos(a)), X = mat2(cos(b),sin(b),-sin(b),cos(b));
          p.yz = X*p.yz; bent.yz = X*bent.yz; p.xy = Z*p.xy; bent.xy = Z*bent.xy;
        }
        vec4 w = modelMatrix*vec4(p,1.); w.xyz = offBowl(w.xyz);
        vN = normalize(mat3(modelMatrix)*bent);
        vV = cameraPosition - w.xyz;
        vO = occlude(w.xyz, vN);
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      uniform sampler3D uTex, uLock; uniform mat4 modelMatrix; uniform float uDen, uSoft; uniform vec3 uL;
      uniform vec3 uWhite,uWhiteRoot,uBrown,uBrownRoot,uBlack,uBlackRoot,uPink;
      varying float vH; varying vec3 vP, vN, vV, vMask; varying vec2 vO; ${HOLE}
      void main(){
        if(hollow(vP)) discard;
        // hairs gather toward the middle of their lock as they rise
        vec4 L = texture(uLock, vP*.72);
        vec3 toC = (L.xyz*2.-1.)*(1./(8.*.72));
        float gather = .62*vH*vH;
        vec3 root = vP - toC*gather/(1.-gather);
        vec2 s = texture(uTex, root*uDen).rg;
        float lock = smoothstep(.25,1.,length(L.xyz*2.-1.)/(1.-gather));
        vec2 c = vec2(lock, L.a);
        float len = (.7+.3*s.g)*mix(1.,.5,lock)*mix(.72,1.,L.a);
        float a = 1.;
        if(vH > .01){
          float q = vH/len; if(q >= 1.) discard;
          float r = .9*(1.-pow(q,2.2));
          a = clamp((r-s.r)/max(fwidth(s.r)*.45,.03)+.5, 0., 1.);
          float graze = abs(dot(normalize(vN),normalize(vV)));
          a *= 1.-smoothstep(.4,.0,graze)*smoothstep(.55,1.,vH)*.6;
          if(a < .12) discard;
        }
        float j = (s.g-.5)*.22 + (c.g-.5)*.2;
        float br = smoothstep(.4,.6,vMask.x+j*.9), bk = smoothstep(.3,.7,vMask.y+j*.8*smoothstep(.2,.4,vMask.y));
        float tip = mix(.72,1.,smoothstep(.0,.75,vH/len*.85+.08));
        vec3 al = mix(mix(uWhiteRoot,uWhite,tip), mix(uBrownRoot,uBrown,tip), br);
        al = mix(al, mix(uBlackRoot,uBlack,tip), bk);
        al *= 1.-.55*smoothstep(.02,.2,vMask.y)*(1.-bk);
        al = mix(al, uPink, max(vMask.z,0.)*.18);
        al *= mix(vec3(.80,.74,.68), vec3(.62), br);
        al *= mix(.93,1.05,s.g)*mix(1.02,.92,lock*smoothstep(.05,.5,vH))*mix(.94,1.05,c.g);

        // shade every lock like a little rounded ribbon
        vec3 side = mat3(modelMatrix)*(L.xyz*2.-1.);
        vec3 N = normalize(normalize(vN) - side*.75*smoothstep(0.,.5,vH)), Vw = normalize(vV);
        float nl = dot(N,uL);
        float wrap = clamp((nl+.55)/1.55,0.,1.); wrap *= wrap*.4+.6;
        float soft = uSoft*(1.-br)*(1.-bk);                    // white body fur scatters light: its shadows stay pale and warm
        float shade = mix(mix(.35,1.,vO.y), 1., soft*.42);
        float occ = mix(mix(.35,1.,vO.x), 1., soft*.42)*mix(.86,1.,tip);
        vec3 amb = mix(vec3(.74,.61,.56), vec3(.64,.72,.88), N.y*.5+.5);
        vec3 lit = al*(amb*occ*.62 + vec3(1.,.91,.78)*wrap*shade*.97);
        float rim = pow(1.-clamp(dot(N,Vw),0.,1.),2.6);
        float back = clamp(dot(N,normalize(vec3(.75,.5,-.6)))*.6+.4,0.,1.);
        lit += (al*.8+.06)*rim*back*vec3(1.,.95,.88)*tip*.75*mix(.5,1.,vO.x);
        lit += al*max(-vMask.z,0.)*.34*(1.-.7*wrap*shade)*mix(.55,1.,tip);          // light bounced up onto the pale muzzle
        lit += al*vec3(1.,.93,.84)*soft*.42*max(0., .50 - dot(lit, vec3(.333)));
        gl_FragColor = vec4(lit, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float share = sqrt(gl_FragColor.a); gl_FragColor = vec4(gl_FragColor.rgb*share, share);          // it counts twice: once in how many samples it covers, once in how it is laid over them
      }`,
  });
}

/* ---- wrap a surface (positions, normals) in fur shells, styled per point ---- */
function secondShape(m, pos, nor, style) {
  const n = pos.length/3, comb = new Float32Array(n*3), len = new Float32Array(n), p = V(), N = V(), cm = V();
  for (let i = 0; i < n; i++) {
    p.fromArray(pos, i*3); N.fromArray(nor, i*3); const s = style(p, N);
    cm.set(...(s.comb || [0,-1,0])); cm.addScaledVector(N, -cm.dot(N)); if (cm.length() > 1) cm.normalize();
    cm.toArray(comb, i*3); len[i] = s.len;
  }
  const A = (k, a, z) => m.geometry.setAttribute(k, new THREE.BufferAttribute(a, z));
  A('position2', pos, 3); A('normal2', nor, 3); A('aComb2', comb, 3); A('aLen2', len, 1);
}
function furMesh(pos, nor, index, style, shells, density = 4.6) {
  const n = pos.length / 3, comb = new Float32Array(n*3), mask = new Float32Array(n*3), len = new Float32Array(n);
  const p = V(), N = V(), cm = V();
  for (let i = 0; i < n; i++) {
    p.fromArray(pos, i*3); N.fromArray(nor, i*3);
    const s = style(p, N);
    cm.set(...(s.comb || [0,-1,0]));
    cm.addScaledVector(N, -cm.dot(N));
    if (cm.length() > 1) cm.normalize();
    cm.toArray(comb, i*3);
    mask[i*3] = s.brown || 0; mask[i*3+1] = s.black || 0; mask[i*3+2] = s.pink || 0;
    len[i] = s.len;
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(index);
  const A = (k, a, z) => g.setAttribute(k, new THREE.BufferAttribute(a, z));
  A('position', pos, 3); A('normal', nor, 3); A('aComb', comb, 3); A('aMask', mask, 3); A('aLen', len, 1);
  shells = Math.max(7, Math.round(shells*.14)); density *= 1.7;
  // outermost shell first so hidden inner fragments get skipped
  const sh = new Float32Array(shells).map((_, i) => 1 - i / (shells - 1));
  g.setAttribute('aShell', new THREE.InstancedBufferAttribute(sh, 1));
  g.instanceCount = shells;
  const m = new THREE.Mesh(g, furMaterial(density));
  m.frustumCulled = false;
  furred.push(m);
  return m;
}

/* ---- sculpt: shrink-wrap a sphere onto a signed distance field ------------- */
const balls = {};
function orb(d) {
  if (!balls[d]) {
    const g = new THREE.IcosahedronGeometry(1, d);
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    balls[d] = mergeVertices(g, 1e-5);
  }
  return balls[d];
}
function onSurface(sdf, c, dir, far = 1.8) {
  const p = V(); let t = far;
  for (let i = 0; i < 90; i++) {
    p.copy(dir).multiplyScalar(t).add(c);
    const d = sdf(p); if (d < 5e-4) break;
    t -= d * .75; if (t <= .01) break;
  }
  return p;
}
function gradient(sdf, p, e = .004) {
  const q = p.clone(), f = (x, y, z) => sdf(q.set(p.x+x, p.y+y, p.z+z));
  return V(f(e,0,0)-f(-e,0,0), f(0,e,0)-f(0,-e,0), f(0,0,e)-f(0,0,-e)).normalize();
}
function sculpt({ own = [], sdf, center = V(0,0,0), stretch = [1,1,1], detail = 20, shells = 24, style, density, stand }) {
  const b = orb(Math.max(8, Math.round(detail*fine))), src = b.attributes.position;
  const pos = new Float32Array(src.count*3), nor = new Float32Array(src.count*3), d = V();
  for (let i = 0; i < src.count; i++) {
    d.fromBufferAttribute(src, i); d.x *= stretch[0]; d.y *= stretch[1]; d.z *= stretch[2]; d.normalize();
    const p = onSurface(sdf, center, d);
    p.toArray(pos, i*3); gradient(sdf, p).toArray(nor, i*3);
  }
  const m = furMesh(pos, nor, b.index.clone(), style, shells, density);
  if (stand) {                                                  // the same skin, wrapped round the standing shape
    const pos2 = new Float32Array(src.count*3), nor2 = new Float32Array(src.count*3), st = stand.stretch || [1,1,1], X = V(1, 0, 0);
    for (let i = 0; i < src.count; i++) {
      d.fromBufferAttribute(src, i); d.x *= stretch[0]; d.y *= stretch[1]; d.z *= stretch[2]; d.normalize();
      d.applyAxisAngle(X, stand.turn || 0); d.x *= st[0]; d.y *= st[1]; d.z *= st[2]; d.normalize();
      const p = onSurface(stand.sdf, stand.center, d); p.toArray(pos2, i*3); gradient(stand.sdf, p).toArray(nor2, i*3);
    }
    secondShape(m, pos2, nor2, stand.style);
  }
  m.userData.own = own;
  return m;
}

/* ================================================================== PUPPY */
const pup = new THREE.Group(); root.add(pup);
const bodyG = new THREE.Group(); pup.add(bodyG);
const chest = new THREE.Group(), chestM = new THREE.Matrix4(); chest.matrixAutoUpdate = false; bodyG.add(chest);                     // where the spine carries the shoulders, neck and collar
const legsG = new THREE.Group(); pup.add(legsG); const neckTwist = new THREE.Quaternion();
const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: 1, clearcoatRoughness: .15, ...o });

/* ---- coat pattern of the body: one saddle patch over the back, running up the nape into the brown of the head ---- */
const saddle = p => {
  const w = wob(p.x*1.5, p.y*1.5, p.z*1.5)*.07;
  const back = .43 - Math.hypot(p.x*.55, (p.y - .74)*.95, p.z + .46), nape = .10 + .19*ss(.94, 1.12, p.y) - p.z - .8*Math.max(0, 1 - p.y);      // wider above the collar, for when the head turns
  return clamp(.5 + (w*1.4 - smin(-back, -nape, .1)) / .07);
};

/* ---- body: upright chest at the front, back sloping down to the rump ---- */
const slimP = V(), slim = (p, off, z) => { const k = 1 + .30*ss(.035, .25, off); return slimP.set(p.x*k, p.y, z + (p.z - z)*k); };      // above the collar the neck narrows on its way into the head
const bodySDF = p => {
  let d = ell(p, 0, .72, .1, .325, .4, .3);
  d = smin(d, ell(p, 0, .42, -.36, .37, .4, .4), .28);
  return smin(d, ell(slim(p, (p.y - 1.0)*.94 + (p.z - .12)*.34, .12), 0, 1.1, .12, .35, .32, .335), .14);
};
const NECK = [V(0, 1.08, .1), V(0, .99, .27)], COLLAR = [V(0, 1.0, .12), V(0, .91, .29)];      // sitting, standing
const bodyStand = p => {
  let d = ell(p, 0, .66, .04, .315, .325, .33);
  d = smin(d, ell(p, 0, .66, -.40, .295, .30, .36), .26);
  return smin(d, ell(slim(p, (p.y - .91)*.86 + (p.z - .29)*.5, .28), 0, 1.0, .28, .345, .32, .33), .16);
};
bodyG.add(sculpt({
  own: [1, 2], sdf: bodySDF, center: V(0, .58, -.08), detail: 28, shells: 46,
  stand: { sdf: bodyStand, center: V(0, .70, -.10), turn: .62, style: p => {
    const off = (p.y - COLLAR[1].y)*.86 + (p.z - COLLAR[1].z)*.5, band = Math.abs(off), front = ss(-.1, .2, p.z), above = ss(0, .06, off)*front, belly = ss(.55, .4, p.y);
    return { len: lerp(lerp(.03, lerp(.18, lerp(.11, .045, ss(.10, .22, off)), above), ss(.032, .12, band)), lerp(.17, .20, belly), 1 - front), comb: [p.x*.9, lerp(-.75, -.9, above), lerp(-.75, .1, front)] }; } },
  style: p => {
    const bib = ss(.45, .85, p.y)*ss(.05, .35, p.z), off = p.y - 1.0 + (p.z - .12)*.36, band = Math.abs(off), above = ss(0, .06, off), nape = above*ss(.12, -.08, p.z);      // at the nape the hair lies flat, up into the head
    return { len: lerp(.03, lerp(.17 + .07*bib, lerp(.13, .075, nape), above), ss(.032, .12, band)),
      comb: [p.x*.7*(1 - nape), lerp(-.9, lerp(.15, .95, nape), above), lerp(p.z > 0 ? .1 : -.55, .1, nape)], brown: saddle(p) };
  },
}));

/* ---- legs: each hangs from a pivot, with two joints; the sitting shape melts into a straight standing one ---- */
const legs = [];
function makeLeg({ s, hind, pivot, knee, ankle, parts, sit, up }) {
  const root = new THREE.Group(), skin = new THREE.Group(), kneeN = new THREE.Group(), foot = new THREE.Group();
  root.position.copy(pivot); root.rotation.order = 'ZXY'; skin.position.copy(pivot).negate(); legsG.add(root); root.add(skin, kneeN);
  kneeN.position.copy(knee).sub(pivot); foot.position.copy(ankle).sub(knee); kneeN.add(foot);
  const furs = parts.map(sculpt); skin.add(...furs);
  const L = { s, hind, pivot, knee, ankle, root, kneeN, foot, furs, sit, up, extras: [], morph: 0, rx: 0, rz: 0, bendA: 0, bendB: 0, dy: 0, px: 0, py: 0, pz: 0 };
  legs.push(L); return L;
}

/* ---- front legs: straight down, paws together, little toes ---- */
for (const s of [-1, 1]) {
  const X = s*.175;
  const sdf = p => {
    let d = cap(p, [s*.165, .6, .16], [X, .17, .34], .11, .108);
    d = smin(d, ell(p, X, .095, .40, .125, .092, .15), .07);
    for (const t of [-1, 0, 1]) d = smin(d, sph(p, X + t*.068, .07, .515 - Math.abs(t)*.025, .052), .022);
    return d;
  };
  const sdf2 = p => {
    let d = cap(p, [s*.165, .62, .14], [X, .17, .15], .12, .100);
    d = smin(d, ell(p, X, .095, .20, .118, .09, .14), .07);
    for (const t of [-1, 0, 1]) d = smin(d, sph(p, X + t*.066, .07, .31 - Math.abs(t)*.025, .052), .022);
    return d;
  };
  makeLeg({ s, hind: false, pivot: V(s*.165, .62, .14), knee: V(X, .37, .15), ankle: V(X, .17, .15), sit: V(X, .16, .38), up: V(X, .16, .19), parts: [{
    own: [1, s < 0 ? 3 : 4], sdf, center: V(X, .34, .32), stretch: [1, 2, 1.2], detail: 20, shells: 24,
    style: p => ({ len: lerp(.04, .12, ss(.08, .4, p.y)), comb: [s*.15, -1, -.15] }),
    stand: { sdf: sdf2, center: V(X, .34, .16), style: p => ({ len: lerp(.004, lerp(.045, .12, ss(.08, .4, p.y)), ss(.012, .045, p.y)), comb: [s*.15, -1, -.25] }) },
  }] });
}

/* ---- haunches folded at the sides, back feet flat and pointing forward ---- */
for (const s of [-1, 1]) {
  const id = s < 0 ? 5 : 6, X = s*.385, Y = s*.205;
  const sdf = p => {
    let d = ell(p, X, .085, .06, .105, .085, .21);
    for (const t of [-1, 0, 1]) d = smin(d, sph(p, X + t*.062, .065, .235 - Math.abs(t)*.025, .05), .022);
    return d;
  };
  const sdf2 = p => {
    let d = cap(p, [Y, .40, -.44], [Y, .17, -.54], .105, .085);
    d = smin(d, ell(p, Y, .088, -.47, .105, .083, .14), .07);
    for (const t of [-1, 0, 1]) d = smin(d, sph(p, Y + t*.060, .065, -.365 - Math.abs(t)*.025, .05), .022);
    return d;
  };
  makeLeg({ s, hind: true, pivot: V(s*.19, .60, -.45), knee: V(Y, .36, -.44), ankle: V(Y, .17, -.53), sit: V(s*.32, .26, -.2), up: V(Y, .22, -.48), parts: [{
    own: [2, id], sdf: p => smin(ell(p, s*.3, .32, -.26, .19, .3, .32), ell(p, s*.33, .2, -.02, .13, .17, .17), .12),
    center: V(s*.3, .28, -.2), detail: 22, shells: 28,
    style: p => ({ len: lerp(.09, .16, ss(.05, .3, p.y)), comb: [s*.35, -.8, -.45], brown: saddle(p) }),
    stand: { sdf: p => smin(ell(p, s*.185, .56, -.44, .155, .25, .225), ell(p, Y, .37, -.44, .115, .15, .13), .1), center: V(s*.19, .50, -.44),
      style: p => ({ len: lerp(.08, .15, ss(.25, .5, p.y)), comb: [s*.2, -.9, -.4] }) },
  }, {
    own: [2, id], sdf, center: V(X, .085, .08), stretch: [1, 1, 1.8], detail: 18, shells: 20,
    style: p => ({ len: lerp(.09, .038, ss(.05, .2, p.z)), comb: [s*.2, -.3, -1] }),
    stand: { sdf: sdf2, center: V(Y, .21, -.49), stretch: [1, 1.6, .7], style: p => ({ len: lerp(.004, lerp(.04, .10, ss(.08, .35, p.y)), ss(.012, .045, p.y)), comb: [s*.1, -1, -.35] }) },
  }] });
}

/* ---- tail: a curled plume ---- */
const tail = new THREE.Group(); tail.position.set(0, .4, -.68); tail.scale.setScalar(1.15); bodyG.add(tail);
{
  const curve = new THREE.CatmullRomCurve3(
    // one open arc: its radius must stay larger than the hair is long, or the inside folds over itself
    Array.from({ length: 7 }, (_, k) => { const a = k/6*1.38; return V(0, Math.sin(a)*.58, (1 - Math.cos(a))*.58); }));
  const R = 30, S = 22, pos = [], idx = [], fr = curve.computeFrenetFrames(R)  // rings bunch up at the tip;
  for (let i = 0; i <= R; i++) {
    const t = Math.sin(i/R*Math.PI/2), c = curve.getPointAt(t), r = .015 + .115 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t*2-1), t > .5 ? 2.4 : 6))) * lerp(.75, 1.35, t);
    for (let j = 0; j < S; j++) {
      const a = j/S*Math.PI*2;
      c.clone().addScaledVector(fr.normals[i], Math.cos(a)*r).addScaledVector(fr.binormals[i], Math.sin(a)*r).toArray(pos, pos.length);
      if (i < R) { const k = i*S+j, l = i*S+(j+1)%S; idx.push(k, l, k+S, l, l+S, k+S); }
    }
  }
  curve.getPointAt(1).addScaledVector(curve.getTangentAt(1), .012).toArray(pos, pos.length);
  for (let j = 0; j < S; j++) idx.push(R*S + j, R*S + (j+1)%S, (R+1)*S);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const tipAt = curve.getPointAt(1);
  // hair runs along the tail toward its tip
  const line = Array.from({ length: 41 }, (_, k) => ({ c: curve.getPointAt(k/40), t: curve.getTangentAt(k/40) }));
  const flow = p => line.reduce((a, b) => b.c.distanceToSquared(p) < a.c.distanceToSquared(p) ? b : a).t.clone().multiplyScalar(.7*ss(.08, .4, p.distanceTo(tipAt))).toArray();
  tail.add(furMesh(new Float32Array(pos), g.attributes.normal.array, g.index, p => ({
    len: lerp(.15, .2, ss(.1, .35, p.distanceTo(tipAt))), comb: flow(p),
    brown: clamp(.5 + (.3 - p.y + .05*wob(p.x*3, p.y*2, p.z*2)) / .1),
  }), 46));
  const tm = tail.children[0], along = new Float32Array(pos.length/3).map((_, k) => Math.sin(Math.min(1, Math.floor(k/S)/R)*Math.PI/2));
  tm.geometry.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
  tm.userData.own = [2]; tail.userData.fur = tm;
  tail.rotation.x = -1.4;                                       // carried up and back, clear of the body
}

/* ---- head ---- */
const neck = new THREE.Group(); neck.position.set(0, 1.08, .1); pup.add(neck);
const head = new THREE.Group(); head.position.set(0, .43, .1); neck.add(head);
const headSDF = p => {
  let d = ell(p, 0, .045, -.02, .58, .49, .54);
  d = smin(d, sph(p, -.22, -.13, .17, .31), .2);
  d = smin(d, sph(p, .22, -.13, .17, .31), .2);
  let m = smin(ell(p, -.054, -.163, .5, .078, .064, .115), ell(p, .054, -.163, .5, .078, .064, .115), .014);
  m = smin(m, smin(ell(p, -.17, -.252, .425, .125, .098, .13), ell(p, .17, -.252, .425, .125, .098, .13), .01), .035);
  m = smin(m, ell(p, 0, -.105, .5, .085, .06, .1), .04);
  return smin(d, m, .08);
};
const O = V(0, 0, 0), MUZ = V(0, -.19, .56);
const eyeAt = [-1, 1].map(s => onSurface(headSDF, O, V(s*.265, -.035, .52).normalize()));
const noseAt = onSurface(headSDF, V(0, -.115, 0), V(0, 0, 1));
// the jaw is a scoop cut by a plane that falls away toward the front: seen head-on, its rim is a round U-shaped smile
const JAW = { y: -.255, z: .475, a: .108, b: .085, c: .128, slope: .55, y0: -.21, z0: .475 };
const jawTop = z => JAW.y0 - (z - JAW.z0)*JAW.slope;
const jawBall = p => ell(p, 0, JAW.y, JAW.z, JAW.a, JAW.b, JAW.c);
const rimAt = (() => {
  const o = V(0, jawTop(JAW.z0), JAW.z0), fwd = V(0, -JAW.slope, 1).normalize(), p = V();
  return (ang, k = 1) => {                                      // ang 0 = front, +-PI/2 = sides; k scales toward the middle
    const dx = Math.sin(ang), dz = Math.cos(ang); let t = .3;
    for (let n = 0; n < 40; n++) { p.copy(o).addScaledVector(fwd, dz*t); p.x += dx*t; const d = jawBall(p); if (Math.abs(d) < 2e-4) break; t -= d*.8; }
    const q = o.clone().addScaledVector(fwd, dz*t*k); q.x += dx*t*k; return q;
  };
})();
// corners: where that rim slips under the muzzle, then a small curl up into the cheek
const smile = [-1, 1].map(s => {
  let a = .4; while (a < 2.4 && headSDF(rimAt(s*a)) > .012) a += .02;
  const k = rimAt(s*a), hub = V(0, -.13, .2);
  return { a, k, pts: Array.from({ length: 9 }, (_, n) => { const t = n/8;
    return onSurface(headSDF, hub, V(k.x + s*.03*t, k.y + .03*t**1.4, k.z).sub(hub).normalize()); }) };
});
// upper lip: a soft little "w" under the nose, two round lobes with the ends turned up
const land = q => { for (let n = 0; n < 4; n++) q.addScaledVector(gradient(headSDF, q), -headSDF(q)); return q; };
const LIPW = .118, lipHub = V(0, -.11, .25);
let lipLine = Array.from({ length: 41 }, (_, n) => {
  const u = n/20 - 1, a = Math.abs(u), y = -.198 - .03*Math.sin(Math.PI*Math.min(1, a*1.02)**.85) + .016*a*a;
  return onSurface(headSDF, lipHub, V(u*LIPW, y, .6).sub(lipHub).normalize());
});
for (let n = 0; n < 3; n++) lipLine = lipLine.map((q, i, a) => i && i < a.length - 1 ? land(q.clone().multiplyScalar(2).add(a[i-1]).add(a[i+1]).multiplyScalar(.25)) : q);
// lower lip: a deep U hanging from the two corners of the upper one
const outward = (q, h) => q.clone().addScaledVector(gradient(headSDF, q), h);
const lowerLip = (() => {
  const mid = Array.from({ length: 13 }, (_, n) => { const q = rimAt(lerp(-.85, .85, n/12)); q.y += .005; return q; });
  const rough = new THREE.CatmullRomCurve3([outward(lipLine[3], .01), ...mid, outward(lipLine[37], .01)]);
  // wherever it would dip into the cheek, lift it back onto the surface, then relax the bends out
  const lift = q => { for (let n = 0; n < 3; n++) { const d = headSDF(q); if (d < .016) q.addScaledVector(gradient(headSDF, q), .016 - d); } return q; };
  let pts = rough.getSpacedPoints(36).map(lift);
  for (let k = 0; k < 10; k++) pts = pts.map((q, i, a) => i && i < a.length - 1 ? lift(q.clone().multiplyScalar(2).add(a[i-1]).add(a[i+1]).multiplyScalar(.25)) : q);
  return new THREE.CatmullRomCurve3(pts);
})();
const sides = [.02, .05, .08, .11, .14, .17, .2].flatMap(t => [lowerLip.getPointAt(t), lowerLip.getPointAt(1 - t)]);
// roof of the mouth: runs from the lip back under the muzzle
const inner = lipLine.filter(q => Math.abs(q.x) < LIPW*.86);
const palate = inner.map(q => Array.from({ length: 9 }, (_, n) => { const t = n/8;
  return land(V(q.x*(1 - .25*t), q.y - .012*Math.sin(t*Math.PI), lerp(q.z, Math.min(q.z, .46), t))); }));
const EYE_R = .136;
// the round shape everything drapes over
const muzzle = p => {
  const cheeks = smin(ell(p, -.145, -.238, .44, .172, .135, .14), ell(p, .145, -.238, .44, .172, .135, .14), .02);
  return smin(smin(cheeks, ell(p, 0, -.34, .415, .215, .128, .15), .08), headSDF(p), .11);
};
// the way hair grows on the lower face: out from the nose in every direction, then down and round under the chin
const grow = q => {
  const s = q.x < 0 ? -1 : 1, ax = Math.abs(q.x), ny = q.y + .1, r = Math.hypot(ax, ny) + 1e-4;
  const lip = ss(.15, .08, ax)*ss(-.235, -.2, q.y), tuck = ss(-.27, -.45, q.y)*ss(.04, .24, ax);
  return V(s*(lerp(ax/r, 1, lip) - .7*tuck), lerp(ny/r - .42, -.16, lip), -.1 - .5*tuck);
};
// keep hair out of the mouth and the eyes
const lipY = x => { const a = Math.min(1, Math.abs(x)/LIPW); return -.196 - .028*Math.sin(Math.PI*Math.min(1, a*1.02)**.85) + .016*a*a; };
const inMouth = q => Math.abs(q.x) < .124 && q.z > .45 && q.y < lipY(q.x) + .017 && q.y > -.305 + .1*(q.x/.108)**2;
const offLimits = q => inMouth(q) || eyeAt.some(e => q.distanceTo(e) < EYE_R*1.05);

// a short snout: once the face is built, nose, lips, chin and beard are all eased forward together; the eyes stay put
const SNOUT = .065;
const reach = p => {
  const dy = p.y + .24, d = Math.hypot(p.x/.36, dy/(dy > 0 ? .27 : .38)), eye = Math.min(...eyeAt.map(e => e.distanceTo(p)));
  return SNOUT*ss(1.05, .4, d)*ss(.12, .56, p.z)*ss(EYE_R*1.02, EYE_R*1.9, eye);
};
const forward = p => { p.z += reach(p); return p; };
function bendForward(mesh) {
  if (mesh.geometry.type === 'SphereGeometry') { forward(mesh.position); return; }      // nose, teeth, throat: move whole
  const g = mesh.geometry, p = V(), n = V(), q = V(), e = .004;
  const run = (pa, na) => {
    for (let i = 0; i < pa.count; i++) {
      p.fromBufferAttribute(pa, i); const w = reach(p); pa.setZ(i, p.z + w);
      if (!na || !w) continue;
      n.fromBufferAttribute(na, i);
      const slope = k => { q.copy(p); q[k] += e; return (reach(q) - w)/e; }, nz = n.z/(1 + slope('z'));
      n.set(n.x - slope('x')*nz, n.y - slope('y')*nz, nz).normalize(); na.setXYZ(i, n.x, n.y, n.z);
    }
  };
  run(g.attributes.position, g.attributes.normal);
  (g.morphAttributes.position || []).forEach((a, k) => run(a, g.morphAttributes.normal[k]));
}

let skull; head.add(skull = sculpt({
  own: [0], sdf: headSDF, detail: 36, shells: 64,
  style: p => {
    const ax = Math.abs(p.x), eye = p.distanceTo(eyeAt[p.x < 0 ? 0 : 1]), nose = p.distanceTo(noseAt);
    const mouth = Math.hypot(p.x, p.y + .235, (p.z - .57)*.8), puff = ss(.07, .17, ax)*ss(.4, .26, ax)*ss(-.14, -.23, p.y)*ss(.2, .4, p.z);
    const crown = ss(.2, .55, p.y), side = ss(.3, .55, ax), beard = ss(-.05, -.3, p.y)*ss(.12, .3, ax);
    let len = .17 + .045*crown*ss(.62, .12, ax) + .04*beard;
    len = lerp(len, .1, ss(.3, .16, p.distanceTo(MUZ)));
    len = eye < EYE_R*1.25 ? lerp(.002, .042, ss(EYE_R*.92, EYE_R*1.2, eye)) : lerp(.042, len, ss(EYE_R*1.25, EYE_R*2.3, eye));
    len = lerp(.012, len, ss(.055, .19, nose));
    len = lerp(.02, len, ss(.04, .13, mouth));
    len = lerp(len, .05, puff);
    const deep = -muzzle(p), low = ss(.0, .03, deep)*ss(.15, .3, p.z);
    len = lerp(len, clamp(deep + .025, .03, .13), low);
    const jowl = ss(-.18, -.32, p.y)*ss(-.3, .0, p.z); len = lerp(len, .032, jowl*(1 - low));
    len = Math.min(len, lerp(.03, .3, ss(EYE_R*1.05, EYE_R*2.6, eye)));
    const byEar = ss(.3, .47, ax)*(1 - .8*ss(.3, .42, p.y))*ss(-.45, -.2, p.z)*ss(-.4, -.2, p.y);
    len = lerp(len, .075, byEar);
    len = lerp(len, .1, ss(-.26, -.42, p.y)); const drape = ss(-.30, -.38, p.y)*ss(-.12, .08, p.z)*ss(.42, .24, ax);
    len = lerp(len, .035, jowl*(1 - low));     // short under the combed jaw hair
    len = lerp(len, .19, drape);               // but long where the chin turns into the throat: it falls over the join
    len = lerp(.004, len, ss(.01, .05, Math.min(...smile[p.x < 0 ? 0 : 1].pts.slice(0, 3).map(q => q.distanceTo(p)))));
    len = lerp(.005, len, ss(.014, .06, Math.min(...lipLine.map(q => q.distanceTo(p)), ...palate.flat().map(q => q.distanceTo(p)), ...sides.map(q => q.distanceTo(p)))));
    // face hair fans out from the nose like a chrysanthemum, then falls at the sides
    const c = p.clone().sub(noseAt).normalize();
    c.x += Math.sign(p.x)*(.06*crown + .25*beard);
    c.y += .1*crown*(1 - side) - .75*side - .35*beard - .5*puff;
    if (p.z < 0) c.y -= .8*(1 - crown*.6);
    c.lerp(eyeAt[p.x < 0 ? 0 : 1].clone().sub(p).normalize(), .30*ss(EYE_R*1.7, EYE_R*1.1, eye)); // lash-like edge
    c.lerp(V(0, -.9, -.45), byEar*.85);
    c.lerp(grow(p).normalize(), Math.max(low, jowl)*.9);
    const w = wob(p.x*1.6, p.y*1.6, p.z*1.6)*.02;
    // white stripe: slim and even on the bridge, opening smoothly up the forehead and down into the muzzle
    const calm = ss(.12, .42, nose), up = clamp((p.y + .07)/.55);
    const blaze = ax - (.066 + .175*(up*up*(3 - 2*up))**.62*ss(-.6, .3, p.z)) + .24*ss(.30, -.10, p.y)*ss(-.1, -.35, p.z) + w*1.6*calm;     // and to a soft point at the nape
    const muz = Math.hypot(p.x/.31, (p.y + .27)/.19, (p.z - .5)/.36) - 1 + w*3*calm;
    const white = smin(blaze, muz*.2, .06)/lerp(.03, .07, calm);
    const lowW = p.y + .235 + .1*ax + w*2.5 + .4*ss(-.04, -.46, p.z);     // cream all along the bottom of the face, its edge sweeping down into the neck
    return { len, comb: c.toArray(),
      brown: clamp(.5 + Math.min(white, lowW/.13)),
      black: .2*ss(EYE_R*2.1, EYE_R*1.05, eye),
      pink: .7*ss(.15, .02, Math.hypot(ax - .38, p.y + .19, (p.z - .4)*.6)) - Math.max(ss(.42, .2, Math.hypot(p.x*.8, p.y + .27, p.z - .52)), ss(-.2, -.33, p.y)*ss(-.1, .2, p.z)) };
  },
}));

/* ---- moustache and beard: combed locks of hair that part at the nose and wrap a round muzzle ---- */
const lockMat = new THREE.ShaderMaterial({
  ...over, side: THREE.DoubleSide,
  uniforms: { uBowl: bowlU, uL: shared.uL, uSwing: { value: V() }, uPx: PX, uWhite: coat.uWhite, uWhiteRoot: coat.uWhiteRoot, uBrown: coat.uBrown, uTong: { value: new THREE.Vector4(0, 0, 0, 0) }, uShow: { value: 1 }, ...noHole() },
  vertexShader: `${BOWLS} attribute vec4 aLock; attribute vec3 aTan; uniform vec3 uSwing; uniform float uPx, uShow; varying vec4 vK; varying vec3 vN, vT, vV; varying float vZ, vA; varying vec3 vQ;
    void main(){ vZ = position.z; vQ = position; vK = aLock; float t = aLock.y;
      vN = normalize(mat3(modelMatrix)*normal); vT = normalize(mat3(modelMatrix)*aTan);
      vec4 w = modelMatrix*vec4(position + uSwing*t*t*.05, 1.); w.xyz = offBowl(w.xyz); vV = cameraPosition - w.xyz;
      float wide = .00155*mix(.75,1.2,fract(aLock.z*7.3))*(1.-pow(t,2.6)*.9);
      float px = uPx*length(vV)*.55; vA = pow(min(1., wide/px), mix(1., ${fine < .9 ? '.12' : '.38'}, smoothstep(6.6, 8.6, length(vV))))*smoothstep(-.02,.16,t)*uShow; wide = max(wide, px);
      w.xyz += normalize(cross(vT, vV))*aLock.x*wide;
      gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform vec3 uL, uWhite, uWhiteRoot, uBrown; varying vec4 vK; varying vec3 vN, vT, vV; varying float vZ, vA; uniform vec4 uTong; varying vec3 vQ; ${HAIR} ${HOLE}
    void main(){
      if(hollow(vQ)) discard;
      float t = vK.y, seed = fract(vK.z*13.7);
      vec3 al = mix(uWhiteRoot, uWhite, smoothstep(-.15,.55,t));
      al = mix(al, uBrown, vK.w*.8*smoothstep(-.1,.6,t));
      al *= mix(.74,1.08,seed)*mix(vec3(1.), vec3(1.,.93,.82), fract(seed*5.1));
      float back = smoothstep(-.05,.3,vZ);
      vec3 lit = hairLight(al, vT, vN, normalize(vV), uL, .3+.7*t, vec2(mix(.6,1.,back), mix(.55,.95,back)), seed, .55*back);
      vec3 td = (cameraPosition - vV - uTong.xyz)*vec3(1.,.85,.5); lit *= mix(vec3(1.), vec3(.50,.40,.36), uTong.w*smoothstep(.105,.045,length(td)));
      gl_FragColor = vec4(lit, vA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
        float share = sqrt(gl_FragColor.a); gl_FragColor = vec4(gl_FragColor.rgb*share, share);          // it counts twice: once in how many samples it covers, once in how it is laid over them
    }`,
});
let rs = 7; const rnd = () => (rs = (rs*16807) % 2147483647)/2147483647, rr = (a, b) => lerp(a, b, rnd());
// walk each lock along the surface, following flow(p)
function comb(roots, sdf, flow, stop) {
  const pos = [], nor = [], tn = [], lk = [], idx = [], SEG = 12, HS = fine < .9 ? 5 : 8, HAIRS = fine < .9 ? 2 : 8, T = V(), N = V(), B = V(), Q = V(), G = V();
  for (const { p: root, len, w, lift = .012, tan = 0, flick = rr(.002, .02) } of roots) {
    const seed = rnd(), wob1 = rr(-.22, .22);
    const walk = L => {
      const path = [], q = root.clone();
      for (let i = 0; i <= SEG; i++) {
        const t = i/SEG, n = gradient(sdf, q); q.addScaledVector(n, -sdf(q));
        if (stop && stop(q)) return { path, got: L*Math.max(0, i - 1)/SEG };
        path.push({ p: q.clone().addScaledVector(n, lerp(-.02, lift, ss(0, .45, t)) + flick*t*t*t), n });
        const d = flow(q, t); d.x += wob1*(1 - t); d.addScaledVector(n, -d.dot(n)).normalize(); q.addScaledVector(d, L/SEG);
      }
      return { path, got: L };
    };
    let L = len, w0 = walk(L);
    for (let k = 0; k < 4 && w0.path.length <= SEG; k++) w0 = walk(L = w0.got*.97);    // trim to where it has to end
    if (w0.path.length <= SEG || L < .022) continue;
    const path = w0.path;
    for (let h = 0; h < HAIRS; h++) {
      const across = (h + rnd())/HAIRS*2 - 1, up = rr(-.25, .9), reachT = rr(.42, 1), hs = rnd(), bend = rr(-1, 1), base = pos.length/3;
      for (let i = 0; i <= HS; i++) {
        const t = i/HS, u = t*reachT*SEG, a = Math.min(SEG - 1, Math.floor(u)), f = u - a, A0 = path[a], A1 = path[a+1];
        T.subVectors(A1.p, A0.p).normalize(); N.lerpVectors(A0.n, A1.n, f).normalize(); B.crossVectors(T, N).normalize();
        const wide = w*1.45*lerp(1, .5, t*t);
        Q.lerpVectors(A0.p, A1.p, f).addScaledVector(B, across*wide + bend*.013*t*t).addScaledVector(N, up*w*.7*ss(0, .4, t) + Math.abs(bend)*.010*t*t);
        G.copy(N).addScaledVector(B, across*.45).normalize(); T.addScaledVector(B, bend*.12*t).normalize();
        for (const e of [-1, 1]) { pos.push(Q.x, Q.y, Q.z); nor.push(G.x, G.y, G.z); tn.push(T.x, T.y, T.z); lk.push(e, t, hs, tan); }
        if (i < HS) { const m = base + i*2; idx.push(m, m+1, m+2, m+1, m+3, m+2); }
      }
    }
  }
  const g = new THREE.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  A('position', pos, 3); A('normal', nor, 3); A('aTan', tn, 3); A('aLock', lk, 4); g.setIndex(idx);
  const m = new THREE.Mesh(g, lockMat); m.frustumCulled = false; return m;
}
{
  const roots = [], hub = V(0, -.16, .2), at = (x, y) => onSurface(muzzle, hub, V(x, y, .6).sub(hub).normalize());
  for (const s of [-1, 1]) {
    // rings spreading out from the nose, denser and finer close to it
    for (let ring = 0; ring < 27; ring++) {
      const v = ring/26, R = lerp(.075, .7, v), count = Math.round(lerp(13, 60, v)), far = ss(.4, .65, v);
      for (let n = 0; n < count; n++) {
        const a = lerp(-.12, 1.58, (n + rnd())/count), x = Math.cos(a)*R*rr(.94, 1.06), y = -.1 - Math.sin(a)*R*.88;
        if (x > .56) continue;
        // only the upper edge fades into the brown cheek; downward the hair runs on to the bottom of the head
        const rim = Math.max(ss(.2, .32, x)*ss(-.33, -.24, y), ss(.17, .26, x)*ss(-.2, -.13, y));
        if (rnd() < rim*.95 || (x > .25 && y > -.24)) continue;
        const p = at(s*x, y); if (offLimits(p)) continue;
        roots.push({ p, len: rr(.09, .17) + far*rr(0, .05), w: lerp(.008, .0125, ss(0, .25, v))*rr(.7, 1.3)*lerp(1, .7, rim),
          lift: lerp(.011, .016, far)*rr(.5, 1.3) + .024*ss(.2, .34, x), flick: rr(.004, .02) + far*rr(.012, .04), tan: ss(.2, 1, rim)*ss(.1, .26, x)*rr(.1, .5) });
      }
    }
    // the same hair carried back along the jaw until it disappears under the ear
    const back = V(0, -.16, .1);
    for (let n = 0; n < 1100; n++) {
      const az = lerp(1.05, -.55, rnd()), el = -lerp(.1, 1.15, rnd()**.8), end = ss(0, -.5, az);
      if (rnd() < end*.8) continue;
      const p = onSurface(muzzle, back, V(s*Math.cos(az)*Math.cos(el), Math.sin(el), Math.sin(az)*Math.cos(el)));
      const top = ss(-.31, -.23, p.y);
      if (p.y > -.215 || p.z < .02 || rnd() < top*.75 || offLimits(p)) continue;
      const hid = ss(.22, .02, p.z);                                // lie flatter and shorter toward the ear
      roots.push({ p, len: rr(.1, .19)*lerp(1, .8, top)*lerp(1, .6, hid), w: .0125*rr(.7, 1.3)*lerp(1, .7, top),
        lift: lerp(.036, .014, hid)*rr(.6, 1.25), flick: rr(.004, .03)*(1 - hid), tan: top*rr(0, .45) });
    }
    // short fine hair on the upper lip, right under the nose
    for (let row = 0; row < 6; row++) for (let n = 0; n < 13; n++) {
      const x = lerp(.004, .12, (n + rnd())/13), y = lerp(-.14, lipY(x) + .012, row/5) + rr(-.003, .003);
      const p = at(s*x, y); if (offLimits(p)) continue;
      roots.push({ p, len: rr(.035, .075) + x*.5, w: rr(.0045, .0085), lift: rr(.001, .006), flick: rr(0, .006) });
    }
  }
  const m = comb(roots, muzzle, grow, offLimits); m.material = new THREE.ShaderMaterial({ ...over, side: THREE.DoubleSide, vertexShader: lockMat.vertexShader, fragmentShader: lockMat.fragmentShader, uniforms: { ...lockMat.uniforms, ...hole } }); head.add(m);
}

/* ---- ears ---- */
const ears = [-1, 1].map(s => {
  const pivot = new THREE.Group(); pivot.position.set(s*.49, .32, .08);
  const inner = new THREE.Group(); inner.rotation.y = -s*.8; pivot.add(inner);
  const sdf = p => smin(ell(p, s*.01, -.07, 0, .1, .15, .185), ell(p, s*.05, -.35, 0, .1, .3, .215), .14);
  inner.add(sculpt({
    own: [0, s < 0 ? 7 : 8], sdf, center: V(s*.03, -.26, 0), stretch: [1, 2, 1.5], detail: 20, shells: 84,
    style: p => ({
      len: lerp(.12, .24, ss(-.1, -.5, p.y)), comb: [s*.25, -1, p.z*1.2],
      brown: 1, black: 1,
    }),
  }));
  head.add(pivot);
  return { s, pivot, a: .3, v: 0 };
});

/* ---- eyes: big, glossy, stylised ---- */
const eyeU = { uLook: { value: new THREE.Vector2() }, uLid: { value: 1 }, uGlad: { value: 0 }, uL: shared.uL, uE: { value: EYE_R } };
const eyeMat = s => new THREE.ShaderMaterial({
  uniforms: { ...eyeU, uSide: { value: s } },
  vertexShader: `varying vec3 vP,vN,vV; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.);
    vN=normalize(mat3(modelMatrix)*normal); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec3 vP,vN,vV; uniform vec2 uLook; uniform vec3 uL; uniform float uE, uSide, uLid, uGlad;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float glow(vec3 R, vec3 C, float a, float b){ return smoothstep(b, a, acos(clamp(dot(R,C),-1.,1.))); }
    float panel(vec3 R, vec3 C, vec2 size, float soft){          // a glowing studio window, as the cornea mirrors it
      vec3 X = normalize(cross(vec3(0,1,0),C)), Y = cross(C,X); float d = dot(R,C); if(d < .05) return 0.;
      vec2 u = abs(vec2(dot(R,X),dot(R,Y))/d)/size; float k = pow(pow(u.x,2.7)+pow(u.y,2.7), 1./2.7); return 1.-smoothstep(1.-soft,1.+soft,k); }
    void main(){
      vec2 q = vP.xy/uE; vec3 N = normalize(vN), E = normalize(vV);
      // the opening between the lids: rounded, a little longer toward the inner corner
      float x = q.x*uSide, ax = abs(x + .03)/(x < 0. ? 1.03 : .97), hx = max(0., 1.-pow(ax, 2.15));
      float mid = mix(-.52, .20, uGlad)*hx - .10*uGlad;
      float top = mix(mid, 1.0*pow(hx,.47), uLid), bot = mix(mid, -.96*pow(hx,.49), uLid);
      float d = min(top - q.y, q.y - bot), w = fwidth(d) + .004;
      vec2 k = q - uLook*.11; float r = length(k), an = atan(k.y,k.x);

      // eyeball: deep brown iris round a wide pupil
      float fib = n2(vec2(an*14., r*3.))*.55 + n2(vec2(an*34., r*5.+7.))*.45;
      float caust = smoothstep(-.35,.95, dot(normalize(k+1e-4), normalize(vec2(-uL.x,-.95))))*smoothstep(.15,.62,r);
      vec3 iris = mix(vec3(.018,.0060,.0025), vec3(.070,.025,.0085), fib*.75)*(1.15 + 1.35*caust);
      iris *= 1.-.9*smoothstep(.66,.90,r);
      vec3 c = mix(vec3(.0025,.002,.002), iris, smoothstep(.50,.66,r));
      vec3 white = vec3(.045,.024,.014)*(.75+.25*n2(q*9.));
      c = mix(c, white, smoothstep(.90,1.0,r));
      c *= mix(mix(.30,.90,uLid),1.,smoothstep(0.,mix(.42,.08,uLid),top - q.y))*mix(.55,1.,smoothstep(0.,.2,q.y - bot));      // shadow of the lids

      // cornea
      vec3 Rf = reflect(-E, N); float fr = .03 + .32*pow(1.-clamp(dot(N,E),0.,1.),4.);
      vec3 C1 = normalize(vec3(-.50,.72,.80)), C2 = normalize(vec3(.62,-.30,.78));
      float win = panel(Rf, C1, vec2(.33,.37), .13);
      c += vec3(1.,.98,.95)*win*1.3*smoothstep(.10,.35,uLid);
      c += vec3(.75,.86,1.)*glow(Rf, C2, .05, .17)*.75;
      c += mix(vec3(.10,.075,.055), vec3(.34,.43,.52), smoothstep(-.25,.7,Rf.y))*fr*.6;
      float tear = smoothstep(.10,.03,abs(q.y - bot - .035))*step(0.,d); c += vec3(.5,.52,.55)*tear*.06*smoothstep(.1,.6,hx);

      // lids: a dark wet rim, then skin with short hair
      float lit = clamp(dot(N,uL)*.6+.45,0.,1.);
      vec3 rim = vec3(.020,.011,.008)*(.7+lit) + vec3(.6)*pow(clamp(dot(N,normalize(uL+E)),0.,1.),40.)*.05;
      vec2 f = vec2(q.x*(1.+.28*q.y) + .05*n2(q*5.), q.y + .25*q.x*q.x);
      float hair = n2(vec2(f.x*44., f.y*5.))*.5 + n2(vec2(f.x*95.+3., f.y*8.))*.5; hair = smoothstep(.15,.9,hair);
      vec3 skin = mix(vec3(.085,.030,.010), vec3(.25,.098,.030), hair)*(.45+.75*lit);
      skin *= mix(1.,.62,smoothstep(.55,1.05,length(q)))*mix(.7,1.,smoothstep(0.,.35,-d));
      vec3 lid = mix(rim, skin, smoothstep(.07,.17,-d));
      c = mix(lid, c, smoothstep(-w, w, d));
      gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const eyes = eyeAt.map((at, i) => {
  const s = i ? 1 : -1, g = new THREE.Group(), out = gradient(headSDF, at, .07);        // follow the face's own curve
  g.position.copy(at).addScaledVector(out, -.004);
  g.rotation.set(-Math.asin(out.y), Math.atan2(out.x, out.z), 0, 'YXZ');
  const R = EYE_R*1.3, geo = new THREE.SphereGeometry(R, 72, 48); geo.translate(0, 0, EYE_R*.33 - R);
  g.add(new THREE.Mesh(geo, eyeMat(s))); head.add(g); return g;
});

/* ---- nose ---- */
const pebble = (n, size, seed, soft) => {                       // little rounded cells, used as skin relief
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = '#404040'; g.fillRect(0, 0, 512, 512);
  let q = seed; const rn = () => (q = (q*16807)%2147483647)/2147483647;
  for (let i = 0; i < n; i++) {
    const x = rn()*512, y = rn()*512, z = size*(.6 + rn()*.7), v = 130 + rn()*110 | 0;
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { if (x+dx < -40 || x+dx > 552 || y+dy < -40 || y+dy > 552) continue;
      const k = g.createRadialGradient(x+dx, y+dy, z*soft, x+dx, y+dy, z); k.addColorStop(0, `rgba(${v},${v},${v},.9)`); k.addColorStop(1, `rgba(40,40,40,0)`);
      g.fillStyle = k; g.beginPath(); g.arc(x+dx, y+dy, z, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
};
{
  const g = new THREE.SphereGeometry(1, fine < .9 ? 56 : 160, fine < .9 ? 42 : 120), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    let x = a.getX(i), y = a.getY(i), z = a.getZ(i);
    const front = ss(.0, .5, z);
    x *= 1 + .2*y + .06*Math.exp(-((y + .15)**2)*9);           // wider on top, full wings
    for (const s of [-1, 1]) {                                 // a round nostril that trails off into a slit at the side
      const u = x*s, d = Math.hypot((u - .40)*1.15, (y + .20)*1.25), slit = Math.hypot(Math.max(0, .42 - u, u - .86)*2.2, (y + .30 - (u - .42)*.42)*4.2);
      z -= front*(.52*Math.exp(-d*d*34) + .26*Math.exp(-slit*slit*7));
      z += front*.07*Math.exp(-(((u - .62)*2.6)**2 + ((y + .02)*3.2)**2));
    }
    z -= front*.10*Math.exp(-x*x*260)*ss(.45, -.2, y);          // groove down the middle
    a.setXYZ(i, x*.080, y*.060, z*.056);
  }
  g.computeVertexNormals();
  const skin = pebble(5200, 11, 5, .1); skin.repeat.set(5, 2.6);
  const nose = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#15100f', roughness: .46, bumpMap: skin, bumpScale: 1.6,
    clearcoat: .75, clearcoatRoughness: .3, clearcoatNormalScale: new THREE.Vector2(.4, .4), envMapIntensity: 1.25 }));
  nose.position.copy(noseAt).add(V(0, .012, .022)); head.add(nose);
}

/* ---- open smile: scooped jaw, clean lip, bottom teeth, tongue over them ---- */
const HINGE = forward(V(0, smile[1].k.y, smile[1].k.z));              // hinged at the mouth corners, so they stay joined as it shuts
const jaw = new THREE.Group(); jaw.position.copy(HINGE); head.add(jaw);
const mouth = new THREE.Group(); mouth.position.copy(jaw.position).negate(); jaw.add(mouth);   // build in head space
let seal, tongue, throat, roofMesh, rimLip, lining; const beard = new THREE.Group(); const teeth = new THREE.Group(); mouth.add(teeth);
{
  // furry outside of the jaw
  const scoop = p => { const hollow = .035*Math.max(0, 1 - Math.hypot(p.x/(JAW.a*.92), (p.z - JAW.z0)/(JAW.c*.88))**4), cut = (p.y - jawTop(p.z) + hollow)/Math.hypot(1, JAW.slope); return -smin(-jawBall(p), -cut, .012); };
  mouth.add(sculpt({ own: [0], sdf: scoop, center: V(0, -.3, .47), stretch: [1.1, .8, 1.2], detail: 24, shells: 28,
    style: p => ({ len: lerp(.003, .05, ss(.004, .06, jawTop(p.z) - p.y)), comb: [p.x*4, -.9, -.2], pink: -1 }) }));

  {
    // from the lip itself, moving with the jaw
    const roots = [], hub = V(0, -.29, .42), chin = p => smin(jawBall(p), ell(p, 0, -.33, .45, .13, .09, .125), .04);
    for (let row = 0; row < 5; row++) for (let n = 0; n < 17; n++) {
      const a = lerp(-1.25, 1.25, (n + rnd())/17), q = rimAt(a); q.y -= .001 + row*.014 + .022*a*a + rr(0, .016)*ss(.4, 1, Math.abs(a));
      roots.push({ p: onSurface(chin, hub, q.sub(hub).normalize()), len: rr(.07, .13), w: rr(.007, .014), lift: lerp(rr(.003, .011), .001, ss(.5, 1.1, Math.abs(a))), flick: rr(0, .010) });
    }
    mouth.add(comb(roots, chin, q => V(q.x*3, -1, 0)));
    // and the chin below it, which just hangs
    const more = [], shape = p => smin(ell(p, 0, -.335, .45, .18, .115, .14), jawBall(p), .03);
    for (let row = 0; row < 9; row++) for (let n = 0; n < 24; n++) {
      const v = row/8, x = lerp(-.17, .17, (n + rnd()*.9)/24), y = lerp(-.268, -.4, v) + .9*x*x;
      more.push({ p: onSurface(shape, hub, V(x, y, .62).sub(hub).normalize()), len: rr(.06, .15), w: rr(.009, .016), lift: rr(.003, .014) });
    }
    const hair = comb(more, shape, grow);
    hair.position.copy(HINGE).negate(); beard.position.copy(HINGE); beard.add(hair); head.add(beard);
  }

  // lining: a shallow bowl, rosy at the lip and deep wine toward the throat
  const A = 64, K = 14, pos = [], tint = [], idx = [], c = new THREE.Color();
  for (let k = 0; k <= K; k++) for (let n = 0; n < A; n++) {
    const u = k/K, q = rimAt(n/A*Math.PI*2, u); pos.push(q.x, q.y + .004 - .014*(1 - u*u), q.z);
    c.set('#4a0f18').lerp(new THREE.Color('#c25562'), ss(.45, 1, u)*ss(.47, .58, q.z)*.9); tint.push(c.r, c.g, c.b);
    if (k < K) { const m = k*A + n, l = k*A + (n+1)%A; idx.push(m, m+A, l, l, m+A, l+A); }
  }
  const bowl = new THREE.BufferGeometry(); bowl.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bowl.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); bowl.setIndex(idx);
  const flat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const bowlMesh = new THREE.Mesh(bowl, flat); mouth.add(bowlMesh); lining = bowlMesh;
  throat = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshBasicMaterial({ color: '#33080f' }));
  throat.scale.set(.075, .045, .075); throat.position.set(0, -.228, .475); head.add(throat);

  // one smooth lip line round the U
  const lipMat = new THREE.MeshPhysicalMaterial({ color: '#24120f', roughness: .6, clearcoat: .22, clearcoatRoughness: .45 });
  const rim = lowerLip;
  const lipGeo = new THREE.TubeGeometry(rim, 96, .0058, 12), la = lipGeo.attributes.position, lm = V(), lq = V();
  for (let i = 0; i <= 96; i++) {
    rim.getPointAt(i/96, lm); const w = lerp(.55, 1, ss(0, .12, Math.min(i, 96 - i)/96));
    for (let k = 0; k <= 12; k++) { const n = i*13 + k; lq.fromBufferAttribute(la, n).sub(lm).multiplyScalar(w).add(lm); la.setXYZ(n, lq.x, lq.y, lq.z); }
  }
  rimLip = new THREE.Mesh(lipGeo, lipMat); mouth.add(rimLip);
  // the upper lip stays with the head: it is the whole mouth line once the jaw is shut
  {
    const curve = new THREE.CatmullRomCurve3(lipLine.map(q => q.clone().addScaledVector(gradient(headSDF, q), .01)));
    const N = 160, tube = new THREE.TubeGeometry(curve, N, .0050, 10), at = tube.attributes.position, m = V(), q = V();
    for (let i = 0; i <= N; i++) {
      curve.getPointAt(i/N, m); const w = lerp(.05, 1, ss(.02, .34, Math.min(i, N - i)/N));
      for (let k = 0; k <= 10; k++) { const n = i*11 + k; q.fromBufferAttribute(at, n).sub(m).multiplyScalar(w).add(m); at.setXYZ(n, q.x, q.y, q.z); }
    }
    head.add(new THREE.Mesh(tube, lipMat));
    const pp = [], pc = [], pi = [], W = 9;
    palate.forEach((row, i) => row.forEach((p, n) => {
      q.copy(p).addScaledVector(gradient(headSDF, p), .009); pp.push(q.x, q.y, q.z);
      c.set('#7d2733').lerp(new THREE.Color('#33080f'), ss(0, .7, n/8)); pc.push(c.r, c.g, c.b);
      if (i < palate.length - 1 && n < W - 1) { const a = i*W + n; pi.push(a, a+1, a+W, a+1, a+W+1, a+W); }
    }));
    const roof = new THREE.BufferGeometry(); roof.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
    roof.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3)); roof.setIndex(pi);
    roofMesh = new THREE.Mesh(roof, flat); head.add(roofMesh);
  }

  // moustache hair falls over the lip: just a fringe in the middle, long enough at the sides to hide the corners
  {
    const roots = [], line = new THREE.CatmullRomCurve3(lipLine), q = V();
    for (const s of [-1, 1]) for (let row = 0; row < 5; row++) for (let n = 0; n < 30; n++) {
      const u = (n + rnd())/30, v = .5 + s*.5*lerp(.03, .97, u); line.getPoint(clamp(v), q);
      const up = .029 + row*.006 + rr(-.002, .002), side = ss(.62, .95, u); q.y += up;
      roots.push({ p: onSurface(muzzle, lipHub, q.sub(lipHub).normalize()), len: Math.max(.0225, up + lerp(rr(-.020, -.004), rr(.012, .046), side)), w: lerp(.004, .0075, side)*rr(.7, 1.3), lift: rr(.007, .013), flick: rr(0, .007) });
    }
    head.add(comb(roots, muzzle, (q, t) => V(Math.sign(q.x)*(.22 + 3.2*Math.abs(q.x)*(1 - .6*t)), -1, 0)));
  }

  // soft hair right under the closed lips; it fades away as they part
  {
    const roots = [], line = new THREE.CatmullRomCurve3(lipLine), q = V();
    for (let row = 0; row < 7; row++) for (let n = 0; n < 46; n++) {
      const v = lerp(.0, 1, (n + rnd())/46), a = Math.abs(v*2 - 1); line.getPoint(v, q); q.y -= .013 + row*.010 + rr(0, .005);
      roots.push({ p: onSurface(muzzle, lipHub, q.sub(lipHub).normalize()), len: rr(.045, .10), w: rr(.006, .011), lift: rr(.006, .014), flick: rr(0, .008) });
    }
    seal = comb(roots, muzzle, q => V(q.x*3.2, -1, 0));
    seal.material = new THREE.ShaderMaterial({ ...over, side: THREE.DoubleSide, vertexShader: lockMat.vertexShader, fragmentShader: lockMat.fragmentShader, uniforms: { ...lockMat.uniforms, uShow: { value: 1 } } });
    head.add(seal);
  }

  // the little crease from nose to lip
  {
    const mid = lipLine[lipLine.length >> 1], top = V(0, noseAt.y - .035, noseAt.z);
    const pts = Array.from({ length: 6 }, (_, n) => { const q = land(top.clone().lerp(mid, n/5)); return q.addScaledVector(gradient(headSDF, q), .007); });
    head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .0024, 8), lipMat));
  }

  // bottom milk teeth just inside the lip; the tongue lies over them
  const enamel = new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: .35 });
  for (let n = -2.5; n <= 2.5; n++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(.005, 14, 10), enamel), q = rimAt(n*.13, .86);
    m.scale.set(1, 1.25, .8); m.position.set(q.x, q.y + .004, q.z); teeth.add(m);
  }

  // tongue in three poses, blended as the mouth opens: tucked inside, resting on the lip, hanging out
  const L = rimAt(0), R = 72, S = 32;
  const shape = (pts, wide) => {
    const path = new THREE.CatmullRomCurve3(pts.map(([y, z]) => V(0, y, z))), pos = [], P = V(), T = V(), U = V();
    for (let i = 0; i <= R; i++) {
      const t = 1 - (1 - i/R)**1.7; path.getPointAt(t, P); path.getTangentAt(t, T); U.set(0, T.z, -T.y);
      const e = clamp((t - .74)/.26), tip = Math.sqrt(Math.max(0, 1 - e**2.2));
      const w = lerp(.045, wide, ss(.08, .5, t))*(1 + .05*ss(.55, .8, t))*tip + .0006, h = lerp(.013, .0075, ss(.4, 1, t))*tip**.5 + .0003;
      for (let k = 0; k < S; k++) {
        const a = k/S*Math.PI*2, x = Math.cos(a), y = Math.sin(a), ax = Math.abs(x);
        const groove = .0085*Math.exp(-x*x*30)*ss(.15, .4, t)*ss(.97, .78, t);
        const cup = .016*ax**2.2*ss(.2, .45, t)*ss(.80, .58, t) + .0035*ax**3*ss(.6, .85, t);     // rises with the lip at the sides, nearly flat where it hangs
        const lift = h*Math.sign(y)*Math.abs(y)**.8 + cup + (y > 0 ? -groove : -groove*.5) + .0009*Math.sin(t*31 + x*4)*ss(.4, .7, t)*tip;
        const xx = x*w*(1 + .018*Math.sin(t*17 + (x > 0 ? 1.3 : 0)));
        pos.push(xx, P.y + U.y*lift, P.z + U.z*lift);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ti); g.computeVertexNormals();
    return g;
  };
  const ti = [], tc = [], deep = new THREE.Color('#2a070c'), lit = new THREE.Color('#ffffff');
  for (let i = 0; i <= R; i++) for (let k = 0; k < S; k++) {
    const t = 1 - (1 - i/R)**1.7, x = Math.cos(k/S*Math.PI*2), ax = Math.abs(x), top = Math.sin(k/S*Math.PI*2) > -.05;
    c.set('#d9727a').lerp(new THREE.Color('#e58d8f'), ss(.6, .95, t)*.8);                            // rosy, paler toward the tip
    c.lerp(new THREE.Color('#c4525f'), .55*ss(.72, 1, ax) + .75*Math.exp(-x*x*60)*ss(.98, .75, t));   // deeper along the rim and in the groove
    c.multiplyScalar(1 + .05*wob(x*3, t*9, 1)); if (!top) c.multiplyScalar(.72);
    c.lerp(deep, 1 - ss(.30, .60, t)); tc.push(c.r, c.g, c.b);                                      // sinks into shadow toward the throat
    if (i < R) { const m = i*S + k, n = i*S + (k+1)%S; ti.push(m, n, m+S, n, n+S, m+S); }
  }
  const back = [[jawTop(.44) - .01, .44], [jawTop(.51) + .006, .51]];
  const out  = shape([...back, [L.y + .022, L.z - .024], [L.y + .01, L.z + .014], [L.y - .022, L.z + .028], [L.y - .052, L.z + .030], [L.y - .078, L.z + .034]], .062);
  const lip  = shape([...back, [L.y + .02, L.z - .036], [L.y + .017, L.z - .014], [L.y + .012, L.z + .004], [L.y + .008, L.z + .012], [L.y + .003, L.z + .020]], .058);
  const tuck = shape([...back.map(([y, z]) => [y - .008, z]), [jawTop(.525) - .006, .525], [jawTop(.54) - .008, .54], [jawTop(.55) - .009, .55], [jawTop(.555) - .0095, .555], [jawTop(.56) - .01, .56]], .05);
  const lap  = shape([...back, [L.y + .020, L.z - .020], [L.y + .002, L.z + .040], [L.y - .034, L.z + .092], [L.y - .080, L.z + .128], [L.y - .112, L.z + .104]], .062);
  const lick = shape([...back, [L.y + .024, L.z - .020], [L.y + .030, L.z + .022], [L.y + .052, L.z + .050], [L.y + .086, L.z + .058], [L.y + .112, L.z + .046]], .056);
  out.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
  out.morphAttributes.position = [lip, tuck, lap, lick].map(g => g.attributes.position);
  out.morphAttributes.normal = [lip, tuck, lap, lick].map(g => g.attributes.normal);
  const tuv = []; for (let i = 0; i <= R; i++) for (let k = 0; k < S; k++) tuv.push(Math.cos(k/S*Math.PI*2)*.5, 1 - (1 - i/R)**1.7);
  out.setAttribute('uv', new THREE.Float32BufferAttribute(tuv, 2));
  const buds = pebble(16000, 4, 11, 0); buds.repeat.set(2.4, 5);
  tongue = new THREE.Mesh(out, new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .55, bumpMap: buds, bumpScale: 2.2, clearcoat: .6, clearcoatRoughness: .27,
    sheen: .35, sheenColor: '#ff9a94', sheenRoughness: .5, side: THREE.DoubleSide, vertexColors: true }));
  tongue.frustumCulled = false; mouth.add(tongue);
}

for (const c of head.children) if (c.isMesh) bendForward(c);
for (const g of [jaw, beard]) g.traverse(c => c.isMesh && bendForward(c));

const TIP = forward(rimAt(0)); TIP.y -= .05;                       // where the tongue hangs, for its shadow
/* ---- soft lower lip: joined to the upper one at the corners, it is reshaped every frame so the two meet along one line ---- */
const BITE = V();                                                  // where a ball sits between the jaws
const lips = (() => {
  const N = 72, RAD = 8, ROWS = 8, FULL = N + 1;
  const upper = new THREE.CatmullRomCurve3(lipLine.map(q => forward(outward(q, .01))));
  const U = [], L = [], P = Array.from({ length: FULL }, () => V());
  for (let i = 0; i <= N; i++) { U.push(upper.getPoint(lerp(3, 37, i/N)/40)); L.push(forward(lowerLip.getPointAt(i/N))); }
  const strip = (rows, wrap) => {                                  // grid of (N+1) x rows
    const idx = [], g = new THREE.BufferGeometry();
    for (let i = 0; i < N; i++) for (let k = 0; k < (wrap ? rows : rows - 1); k++) { const a = i*rows + k, b = i*rows + (k+1)%rows; idx.push(a, b, a+rows, b, b+rows, a+rows); }
    g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(FULL*rows*3), 3)); return g;
  };
  const rimG = strip(RAD, true), inG = strip(ROWS + 1, false), col = [], c = new THREE.Color();
  rimG.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(FULL*RAD*3), 3));
  for (let i = 0; i <= N; i++) for (let k = 0; k <= ROWS; k++) { c.set('#0c0304').lerp(new THREE.Color('#5a2026'), ss(.55, 1, k/ROWS)**1.5); col.push(c.r, c.g, c.b); }
  inG.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const rim = new THREE.Mesh(rimG, new THREE.MeshPhysicalMaterial({ color: '#2c1614', roughness: .5, clearcoat: .35, clearcoatRoughness: .35 }));
  const inside = new THREE.Mesh(inG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  rim.frustumCulled = inside.frustumCulled = false; head.add(rim, inside);
  const T = V(), A = V(), B = V(), Q = V(), M = new THREE.Matrix4();
  // milk teeth: little rounded cutters in front, a pointed fang either side, one more behind it
  const tooth = sharp => new THREE.LatheGeometry(Array.from({ length: 13 }, (_, n) => { const t = n/12; return new THREE.Vector2(n === 12 ? 0 : (sharp ? (1 - t)**.72 : (1 - t**3.2)**.5)*(1 + .12*Math.sin(t*3.1)), -t); }), 16);
  const blunt = tooth(false), fang = tooth(true), enamel = new THREE.MeshPhysicalMaterial({ color: '#fffaf0', roughness: .28, clearcoat: .6, clearcoatRoughness: .2, side: THREE.DoubleSide });
  const gum = new THREE.MeshPhysicalMaterial({ color: '#b4545e', roughness: .4, clearcoat: .6, clearcoatRoughness: .3 });
  const bites = [];
  for (const low of [0, 1]) for (const s of [-1, 1]) for (const [u, w, h, sharp] of low ? [[.038, .0070, .012], [.110, .0072, .013], [.195, .0095, .028, 1]] : [[.045, .0085, .014], [.130, .0085, .015], [.230, .0115, .035, 1], [.33, .0085, .014]]) {
    const m = new THREE.Mesh(sharp ? fang : blunt, enamel), g = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), gum); g.scale.set(1.25, .24, 1.25); m.add(g);
    m.visible = false; head.add(m); bites.push({ m, low, s, i: Math.round((.5 + s*u)*N), w, h });
  }
  return (open, chomp = 0, held = 0) => {
    rim.visible = inside.visible = open > .004; if (!rim.visible) return;
    jaw.updateMatrix(); mouth.updateMatrix(); M.multiplyMatrices(jaw.matrix, mouth.matrix);
    const meet = 1 - ss(0, .75, open);
    for (let i = 0; i <= N; i++) {
      const e = Math.min(i, N - i)/N;
      P[i].copy(L[i]).applyMatrix4(M).lerp(U[i], Math.max(meet, 1 - ss(0, .16, e)));
      P[i].y -= .010*ss(.6, 1, open)*ss(.085, .05, Math.abs(P[i].x)); P[i].x *= 1 + .16*chomp*ss(0, .3, e);
      if (P[i].y > U[i].y) P[i].copy(U[i]);                        // never past the upper lip
    }
    const rp = rimG.attributes.position, rn = rimG.attributes.normal, ip = inG.attributes.position;
    for (let i = 0; i <= N; i++) {
      T.subVectors(P[Math.min(N, i+1)], P[Math.max(0, i-1)]).normalize(); A.set(0, 0, 1).addScaledVector(T, -T.z).normalize(); B.crossVectors(T, A);
      const rad = .0040*lerp(.3, 1, ss(0, .14, Math.min(i, N - i)/N))*lerp(.6, 1, ss(0, .4, open));
      for (let k = 0; k < RAD; k++) {
        const a = k/RAD*Math.PI*2; Q.set(0,0,0).addScaledVector(A, Math.cos(a)).addScaledVector(B, Math.sin(a));
        rn.setXYZ(i*RAD + k, Q.x, Q.y, Q.z); rp.setXYZ(i*RAD + k, P[i].x + Q.x*rad, P[i].y + Q.y*rad, P[i].z + Q.z*rad);
      }
      const e = Math.min(i, N - i)/N, deep = Math.min(lerp(.02, .07, ss(.2, .36, Math.min(i, N - i)/N)*ss(.75, .95, open)), U[i].distanceTo(P[i])*.8);   // shallow at the corners
      for (let k = 0; k <= ROWS; k++) { const v = k/ROWS; Q.lerpVectors(U[i], P[i], v); ip.setXYZ(i*(ROWS+1) + k, Q.x, Q.y, Q.z - (deep + .10*chomp*ss(.02, .3, e))*Math.sin(v*Math.PI)**lerp(1.3, .6, chomp)); }
    }
    rp.needsUpdate = rn.needsUpdate = ip.needsUpdate = true;
    const a = U[N/2], b = P[N/2], show = ss(.15, .5, chomp);
    BITE.set(0, (a.y + b.y)/2, a.z - .048);
    for (const { m, low, s, i, w, h } of bites) {
      m.visible = show > 0; if (!show) continue; const q = low ? P[i] : U[i];
      m.position.set(q.x*(low ? .93 : .95), q.y + (low ? .001 : .004), q.z - (low ? .006 : .004)); m.scale.set(w, h*show, w*.85);
      m.rotation.set(low ? Math.PI - .30*chomp : .10, 0, (low ? -1 : 1)*s*.10);
      if (!held) continue;                                      // round a ball: every tooth lies against it, base outside, tip on the felt
      Q.copy(m.position).sub(BITE); const flat = Math.sqrt(Math.max(1e-4, (held + .002)**2 - Q.x*Q.x - Q.y*Q.y)); if (Math.hypot(Q.x, Q.y) < held && Q.z < flat) m.position.z = BITE.z + flat;
      for (let k = 0; k < 14; k++) { T.set(0, -h, 0).applyEuler(m.rotation).add(m.position); if (T.distanceTo(BITE) >= held + .001) break; m.rotation.x += low ? .1 : -.1; }
    }
    hole.uHole.value.set(0, (a.y + b.y)/2, a.z - .06, ss(.1, .3, chomp)); hole.uHoleR.value.set(.108, Math.max(.01, (a.y - b.y)/2*1.02), .22);
  };
})();

/* ---- whiskers and claws ---- */
{
  const wm = new THREE.MeshStandardMaterial({ color: '#f1e8dc', roughness: .45 }), hub = V(0, -.13, .25);
  const strand = (pts, r) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, r, 5), a = g.attributes.position, c = V(), q = V(), path = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i <= 18; i++) { path.getPointAt(i/18, c); for (let k = 0; k <= 5; k++) { const n = i*6 + k; q.fromBufferAttribute(a, n).sub(c).multiplyScalar(1 - .85*(i/18)).add(c); a.setXYZ(n, q.x, q.y, q.z); } }
    return new THREE.Mesh(g, wm); };
  for (const s of [-1, 1]) for (let n = 0; n < 9; n++) {
    const row = n % 3, x = rr(.075, .15), y = -.155 - row*.022, p = forward(onSurface(headSDF, hub, V(s*x, y, .6).sub(hub).normalize())), L = rr(.16, .27), up = .03 - row*.035 + rr(-.015, .015);
    head.add(strand([p, p.clone().add(V(s*L*.45, up, .05)), p.clone().add(V(s*L, up - .05 - L*.12, .03))], .0013));
  }
  const nail = new THREE.MeshPhysicalMaterial({ color: '#9a8172', roughness: .4, clearcoat: .4 });
  const claw = (L, from, to) => { const g = new THREE.SphereGeometry(1, 20, 14), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const Z = a.getZ(i), t = (Z + 1)/2, w = lerp(1, .25, t*t); a.setXYZ(i, a.getX(i)*.0125*w, a.getY(i)*.0145*w - .016*t*t, Z*.028); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, nail); L.foot.add(m); L.extras.push({ m, a: from.sub(L.ankle), b: to.sub(L.ankle) }); };
  for (const L of legs) for (const t of [-1, 0, 1]) {
    const s = L.s, k = Math.abs(t)*.028;
    if (L.hind) claw(L, V(s*.385 + t*.06, .043, .302 - k), V(s*.205 + t*.058, .043, -.300 - k));
    else claw(L, V(s*.175 + t*.066, .048, .582 - k), V(s*.175 + t*.064, .048, .376 - k));
  }
  // soft pads under the front paws: they show when it waves
  const pad = new THREE.MeshPhysicalMaterial({ color: '#7d4d47', roughness: .7, sheen: .4, sheenColor: '#c98a80' });
  for (const L of legs) if (!L.hind) {
    const X = L.s*.175, put = (x, z, a, b) => { const g = new THREE.SphereGeometry(1, 24, 16), m = new THREE.Mesh(g, pad); m.scale.set(a, .012, b); L.foot.add(m);
      L.extras.push({ m, a: V(x, .012, z + .2).sub(L.ankle), b: V(x, .008, z).sub(L.ankle) }); };
    put(X, .195, .050, .040); for (const t of [-1, 0, 1]) put(X + t*.060, .292 - Math.abs(t)*.026, .021, .027);
  }
}

/* ---- leather collar and bell ---- */
const collar = new THREE.Group(); collar.position.copy(COLLAR[0]); collar.rotation.x = .35; chest.add(collar);
const heartShape = new THREE.Shape();
heartShape.moveTo(0, -.9); heartShape.bezierCurveTo(-1.5, .15, -.85, 1.15, 0, .45); heartShape.bezierCurveTo(.85, 1.15, 1.5, .15, 0, -.9);
const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: .3, bevelEnabled: true, bevelSize: .16, bevelThickness: .2, bevelSegments: 6, curveSegments: 20 });
heartGeo.center();
const tag = new THREE.Group();
{
  // leather grain, painted once and used as both colour and relief
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64;
  const g = cv.getContext('2d'); g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, 1024, 64);
  for (let i = 0; i < 5200; i++) {
    const v = 150 + Math.random()*105 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`;
    g.beginPath(); g.ellipse(Math.random()*1024, Math.random()*64, 1 + Math.random()*3, 1 + Math.random()*2, Math.random()*3, 0, 7); g.fill();
  }
  const grain = new THREE.CanvasTexture(cv); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(4, 1); grain.anisotropy = 8;
  const leather = new THREE.MeshPhysicalMaterial({ color: '#c4242f', map: grain, bumpMap: grain, bumpScale: 1.2,
    roughness: .52, sheen: .3, sheenColor: '#ff9a8a', side: THREE.DoubleSide });
  const metal = (color, roughness) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, envMap: env, envMapIntensity: 1.5 });
  const gold = metal('#f2b63c', .2), brass = metal('#d9a441', .32), dark = new THREE.MeshStandardMaterial({ color: '#2a1606', roughness: .9 });
  const put = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // a flat strap with softly rolled edges
  const R = .37, H = .036, T = .009, prof = [];
  for (let k = 0; k <= 32; k++) {
    const a = k/32*Math.PI*2, c = Math.cos(a), n = Math.sin(a), e = .35;
    prof.push(new THREE.Vector2(R + T*Math.sign(c)*Math.abs(c)**e, H*Math.sign(n)*Math.abs(n)**e));
  }
  put(new THREE.LatheGeometry(prof, 120), leather, collar);

  // cream stitching along both edges
  const N = 84, thread = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.0026, .0125, fine < .9 ? 1 : 4, fine < .9 ? 4 : 8), new THREE.MeshStandardMaterial({ color: '#f6dcc0', roughness: .8 }), N*2);
  const d = new THREE.Object3D(); d.rotation.order = 'YXZ';
  for (let k = 0; k < N*2; k++) {
    const a = (k % N)/N*Math.PI*2;
    d.position.set(Math.sin(a)*(R + T), k < N ? H*.7 : -H*.7, Math.cos(a)*(R + T)); d.rotation.set(0, a, Math.PI/2);
    d.updateMatrix(); thread.setMatrixAt(k, d.matrix);
  }
  thread.frustumCulled = false; collar.add(thread);

  // front loop that carries the bell
  const F = R + T;
  const keeper = put(new THREE.CapsuleGeometry(.0085, H*1.75, 6, 14), brass, collar, 0, 0, F + .002); keeper.scale.z = .7;
  put(new THREE.TorusGeometry(.021, .0052, 12, 32), brass, tag);
  const bell = new THREE.Group(); bell.position.y = -.086; tag.add(bell);
  const B = .06;
  put(new THREE.SphereGeometry(B, 48, 32), gold, bell);
  put(new THREE.TorusGeometry(.012, .0045, 10, 24), gold, bell, 0, B + .004, 0).rotation.y = Math.PI/2;
  for (const y of [.0045, -.0045]) put(new THREE.TorusGeometry(B*.995, .0032, 10, 64), brass, bell, 0, y, 0).rotation.x = Math.PI/2;
  // sound slot: a slit under the belly ending in two round holes
  const slit = put(new THREE.TorusGeometry(B*.985, .0042, 8, 40, Math.PI*.62), dark, bell); slit.rotation.z = -Math.PI*.81;
  for (const a of [-.81, -.19]) { const h = put(new THREE.SphereGeometry(.0098, 16, 12), dark, bell, Math.cos(a*Math.PI)*B*.94, Math.sin(a*Math.PI)*B*.94, 0); }
  bell.rotation.y = .5;
  tag.position.set(0, -.045, F + .012); tag.rotation.x = -.6; collar.add(tag);
}

/* ------------------------------------------------------ occluders and ground */
const occ = [
  [head, V(0, 0, 0), .6], [bodyG, V(0, .72, .1), .36], [bodyG, V(0, .42, -.36), .4],
  [legs[0].root, V(), .13], [legs[1].root, V(), .13], [legs[2].root, V(), .27], [legs[3].root, V(), .27],
  [ears[0].pivot, V(-.04, -.32, 0), .22], [ears[1].pivot, V(.04, -.32, 0), .22],
].map(([o, p, r]) => ({ o, p, r, w: new THREE.Vector4() }));

const ground = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uL: shared.uL, uOcc: { value: occ.map(o => o.w) }, uAt: { value: new THREE.Vector2() }, uBall: { value: new THREE.Vector4(0, 0, 0, 0) } },
  vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
  fragmentShader: `varying vec3 w; uniform vec2 uAt; uniform vec4 uBall; ${OCC} void main(){ vec2 o=occlude(w,vec3(0.,1.,0.));
    if(uBall.w > 0.){ vec3 v = uBall.xyz - w; float d = length(v), t = dot(v,uL), m = sqrt(max(d*d-t*t,0.));
      o.x *= 1.-.85*min(1., uBall.w*uBall.w/(d*d)); o.y *= 1.-(1.-smoothstep(uBall.w*.5,uBall.w*(1.2+d*.6),m))*smoothstep(0.,uBall.w*.9,t)/(1.+d*.8); }
    float a = (1.-mix(.28,1.,o.x)*mix(.62,1.,o.y))*(1.-smoothstep(1.3,2.6,length(w.xz-uAt)));
    gl_FragColor=vec4(.028,.050,.080,a*.92);
    #include <colorspace_fragment>
  }`,
}));
ground.rotation.x = -Math.PI/2; ground.renderOrder = -1; root.add(ground);

/* ------------------------------------------------------------------ what the puppy is doing */
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), tmp = V(), tmp2 = V(), look = new THREE.Vector2();
const act = { name: 'nap', t: 0, step: 0 };
const me = { y: 0, lie: 0, wantLie: 0, asleep: 0, wantSleep: 0, x: 0, z: 0, h: 0, v: 0, turn: 0, up: 0, gait: 0, dip: 0, curl: 0, wantUp: 0, wantV: 0, wantTurn: 0, wantDip: 0, wantCurl: 0, rear: 0, rise: 0, wantRear: 0, sky: 0, wantSky: 0, wave: 0, wantWave: 0, wavePhase: 0, face: 0, wantFace: 0, gazeX: 0, gazeY: 0, gaze: 0,
  glee: 0, pant: 0, wantSmile: 0, grin: 0, bow: 0, tilt: 0, wantTilt: 0, lean: 0 };
/* what makes it lively: front paws that bounce off the floor, a wiggle that runs through the whole body, dancing feet, the give of the legs */
const P = { lift: 0, v: 0, jig: 0, wantJig: 0, wig: 0, wantWig: 0, paddle: 0, wantPaddle: 0, ph: 0, sq: 0, sv: 0 };
const C = { stage: 'sleep', self: false, auto: 1e9, len: 60, doze: false, sum: 0, stops: [], t: 0, air: null, home: V(), door: V(), out: 0 };
const E = { on: false, pop: 1, stage: '', t: 0, n: 0, food: V(), water: V(), trim: 0, shown: 0, sad: 0, nose: 0, fore: 0, side: 0, push: 0, y: 0, from: 0, low: .2, lap: 0, lick: 0, gape: 0, want: 0 };
const F = { dig: 0, tug: 0, pull: 0, met: 0, nod: 0, base: 1.2, stage: '', out: false, to: null, D: 0, D2: 1, dist: 1, laps: 0, then: '', side: 1, wild: false, final: false, sum: 0, end: 0, t: 0, leg: 1, kick: 9, air: false }, G = 8.5, SKY = -.78;
let joy = 0, patAge = 9, now = 0, wantChomp = 0, chomp = 0, excite = 0, quiet = 0, asked = 0;
const smooth5 = t => { t = clamp(t); return t*t*t*(t*(t*6 - 15) + 10); }, REACH = 1.0, clearOf = () => Math.min(Math.hypot(E.food.x - me.x, E.food.z - me.z), Math.hypot(E.water.x - me.x, E.water.z - me.z)), UP = { y: 1.16, z: .90 }, LOW = { y: .13, z: 1.0 };
const STRETCH = .36, S0 = { bow: 0, back: 0, fwd: 0, nod: 0, shake: 0, brace: 0, roll: 0, twF: 0, twB: 0, twT: 0, yawn: 0, shut: 0, tremor: 0 }, S = { ...S0, paw: [0, 0], hind: [0, 0], lift: [0, 0, 0, 0], on: 0, ph: 0 };
/* where it sits when nothing is going on: its usual place, or one it picked for itself */
let perch = null, bored = 3, lastWhim = ''; const rand = (a, b) => a + Math.random()*(b - a), some = list => list[Math.floor(Math.random()*list.length)];
const seat = () => { if (perch && !(yard.clear?.(perch.x) > .3)) perch = null; return perch || yard.spot; };
const place = () => { for (let i = 0; i < 40; i++) { const x = rand(-yard.half + 1.2, yard.half - 1.2); if (yard.clear(x) > .75 && Math.abs(x - me.x) > 1.5) return { x, z: .05, face: (x > 0 ? -1 : 1)*rand(.12, .42) }; } return null; };
/* it stays wherever its game ended, instead of going home each time */
const stay = () => { if (pet.free) perch = yard.clear(me.x) > .5 && Math.abs(me.z) < 1.2 ? { x: me.x, z: .05, face: (me.x > 0 ? -1 : 1)*rand(.08, .40) } : place(); };
const say = (text, time = 4) => { pet.says = text; pet.saysFor = text ? time : 0; };
const later = []; const after = (t, f) => later.push([t, f]), love = (n, wait = 0, gap = .13) => { for (let i = 0; i < n; i++) after(wait + i*gap, heart); };
function begin(name, stage = '') { if (name === 'still' && act.name !== 'still') stay(); act.name = name; act.t = 0; act.step = 0; C.stage = stage || C.stage; C.t = 0; E.on = name === 'dine'; if (E.on) { E.via = E.near = false; E.wait = 0; E.stage = stage; E.t = 0; E.n = 0; E.trim = 0; } if (name === 'foot') { F.stage = 'chase'; F.t = 0; F.air = true; F.out = false; F.to = null; F.laps = 0; F.then = ''; F.wild = F.final = false; } ball.wind = ball.tries = 0; if (name === 'pet') Q.length = 0; if (name !== 'dine' && name !== 'hi') say(''); }


const under = new THREE.Vector4(0, 0, 0, 1);                   // soft shade that travels along beneath it
// each furry part ignores the occluders that stand for itself
for (const m of furred) {
  const own = m.userData.own || [0];
  m.userData.head = own[0] === 0; m.material.uniforms.uSoft.value = m.userData.head ? 0 : 1;
  m.material.uniforms.uOcc.value = occ.map((k, i) => own.includes(i) ? under : k.w);
}

/* ------------------------------------------------ the coat: individually grown hairs */
const HAIR_SEG = fine < .9 ? 3 : 6, hairGeo = (() => {
  const v = [], idx = [];
  for (let i = 0; i <= HAIR_SEG; i++) { const t = i/HAIR_SEG; v.push(-1, t, 0, 1, t, 0); if (i < HAIR_SEG) { const m = i*2; idx.push(m, m+1, m+2, m+1, m+3, m+2); } }
  return { v: new THREE.Float32BufferAttribute(v, 3), idx };
})();
// nearest point of a jittered grid: hairs that share one lean together into a lock
const cell = (p, size, salt, out) => {
  const h = (x, y, z, k) => { const n = Math.sin(x*127.1 + y*311.7 + z*74.7 + k*53.3 + salt)*43758.5453; return n - Math.floor(n); };
  const X = Math.floor(p.x/size), Y = Math.floor(p.y/size), Z = Math.floor(p.z/size); let best = 1e9, id = 0;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
    const a = X+i, b = Y+j, c = Z+k, dx = (a + h(a,b,c,1))*size - p.x, dy = (b + h(a,b,c,2))*size - p.y, dz = (c + h(a,b,c,3))*size - p.z, d = dx*dx + dy*dy + dz*dz;
    if (d < best) { best = d; out.set(dx, dy, dz); id = h(a,b,c,4); }
  }
  return id;
};
const coatHair = [];
function growHair(m, perArea, fall = .22) {
  const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.aComb, M = g.attributes.aMask, Le = g.attributes.aLen, Al = g.attributes.aAlong, I = g.index;
  const a = V(), b = V(), c = V(), n = V(), cum = []; let total = 0;
  for (let f = 0; f < I.count; f += 3) {
    const i = I.getX(f), j = I.getX(f+1), k = I.getX(f+2), len = (Le.getX(i) + Le.getX(j) + Le.getX(k))/3;
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, j).sub(a); c.fromBufferAttribute(P, k).sub(a);
    total += b.cross(c).length()*.5*(len < .006 ? 0 : clamp(.13/len, .75, 3.4)); cum.push(total);     // short hair has to stand closer together
  }
  const count = Math.round(total*perArea*dense), root = new Float32Array(count*4), nor = new Float32Array(count*4), cmb = new Float32Array(count*4), msk = new Float32Array(count*4), cl = new Float32Array(count*4), cs = new Float32Array(count*4);
  const P2 = g.attributes.position2, N2 = g.attributes.normal2, C2 = g.attributes.aComb2, L2 = g.attributes.aLen2, root2 = P2 && new Float32Array(count*4), nor2 = P2 && new Float32Array(count*3), cmb2 = P2 && new Float32Array(count*3);
  const big = V(), little = V();
  for (let q = 0; q < count; q++) {
    const pick = Math.random()*total; let lo = 0, hi = cum.length - 1; while (lo < hi) { const mid = lo + hi >> 1; if (cum[mid] < pick) lo = mid + 1; else hi = mid; }
    let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v;
    const i = I.getX(lo*3), j = I.getX(lo*3+1), k = I.getX(lo*3+2), mix = (A, z) => A.getComponent(i, z)*w + A.getComponent(j, z)*u + A.getComponent(k, z)*v;
    a.set(mix(P,0), mix(P,1), mix(P,2)); n.set(mix(N,0), mix(N,1), mix(N,2)).normalize();
    const id = cell(a, .085, 3, big), id2 = cell(a, .03, 9, little);
    root.set([a.x, a.y, a.z, mix(Le, 0)], q*4); nor.set([n.x, n.y, n.z, Math.random()], q*4);
    cmb.set([mix(C,0), mix(C,1), mix(C,2), Al ? mix(Al,0) : 0], q*4); msk.set([mix(M,0), mix(M,1), mix(M,2), Math.random()], q*4);
    if (P2) { root2.set([mix(P2,0), mix(P2,1), mix(P2,2), mix(L2,0)], q*4); nor2.set([mix(N2,0), mix(N2,1), mix(N2,2)], q*3); cmb2.set([mix(C2,0), mix(C2,1), mix(C2,2)], q*3); }
    cl.set([big.x, big.y, big.z, id], q*4); cs.set([little.x, little.y, little.z, id2], q*4);
  }
  const h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', hairGeo.v); h.setIndex(hairGeo.idx);
  const A = (k, d) => h.setAttribute(k, new THREE.InstancedBufferAttribute(d, 4));
  A('iRoot', root); A('iNor', nor); A('iComb', cmb); A('iMask', msk); A('iBig', cl); A('iSmall', cs); h.instanceCount = count;
  if (P2) { A('iRoot2', root2); for (const [k, d] of [['iNor2', nor2], ['iComb2', cmb2]]) h.setAttribute(k, new THREE.InstancedBufferAttribute(d, 3)); }
  const mesh = new THREE.Mesh(h, new THREE.ShaderMaterial({ ...over, side: THREE.DoubleSide, uniforms: { ...m.material.uniforms, uFall: { value: fall }, uPx: PX, uThin: THIN, uLid: eyeU.uLid, uGlad: eyeU.uGlad, uEye: { value: m.userData.lid || 0 } },
    vertexShader: `uniform float uFall, uPx, uThin, uLid, uGlad, uEye; attribute vec4 iRoot, iNor, iComb, iMask, iBig, iSmall, iRoot2; attribute vec3 iNor2, iComb2; uniform vec2 uWag; uniform vec3 uSwing; uniform float uTime;
      varying float vT, vA; varying vec3 vN, vTan, vV; varying vec4 vM; varying vec2 vO; varying vec3 vS; ${OCC} ${POSE} ${HOLE} ${BOWLS}
      vec4 R0; vec3 N0, C0, NB;
      vec3 J, K, cb; float len;
      vec3 hairAt(float h){
        vec3 lean = cb*(h*.62+h*h*.55) + (J*.17 + vec3(sin(uTime*1.3+iRoot.y*4.), 0., cos(uTime*1.1+iRoot.x*4.))*.03 + uSwing)*h*h;
        vec3 q = R0.xyz - N0*.004 + (N0*h*(.80-.46*h) + lean)*len;
        q += (iBig.xyz*.42*h*h + iSmall.xyz*.62*h)*smoothstep(.02,.12,len);       // locks within locks
        q += K*sin(h*(5.+3.*iMask.w)+iNor.w*6.28)*len*.03*h;                    // a slight natural wave
        q.y -= h*h*len*uFall;
        if(uWag.x > 0.){
          float t = iComb.w, a = uWag.x*(.55+.65*t)*sin(uWag.y - .85*t), b = uWag.x*.16*t*cos(2.*uWag.y - 1.5*t);
          mat2 Z = mat2(cos(a),sin(a),-sin(a),cos(a)), X = mat2(cos(b),sin(b),-sin(b),cos(b)); q.yz = X*q.yz; q.xy = Z*q.xy;
        }
        NB = normalize(N0 + iComb.xyz*.25*h - iBig.xyz*5.*h + J*.12); pose(R0.xyz, q, NB);
        return q;
      }
      void main(){
        R0 = mix(iRoot, iRoot2, uMorph); N0 = normalize(mix(iNor.xyz, iNor2, uMorph)); C0 = mix(iComb.xyz, iComb2, uMorph);
        float t = position.y, s = iNor.w, s2 = iMask.w; vT = t; vM = iMask; if(uNeckAt.w > 0.) vM.x *= 1. - uNeckUp.z*smoothstep(-.02, .08, iRoot.z)*smoothstep(.93, 1.03, iRoot.y); vS = vec3(s, iBig.w, length(iBig.xyz)/.06);
        J = fract(vec3(s*17.3, s2*23.1, s*s2*91.7))*2.-1.; K = normalize(cross(N0, J)+1e-4);
        if(s2 > .975) J *= 2.2;                                                  // a few flyaways
        len = R0.w*mix(.66,1.18,s)*mix(.88,1.1,iBig.w); if(uDrape < 1.) len *= mix(1., uDrape, smoothstep(-.30, -.38, iRoot.y)*smoothstep(-.12, .08, iRoot.z)*smoothstep(.42, .24, abs(iRoot.x)));
        cb = C0;
        if(uEye > 0.){                                                            // lid hair: follows the lids, gone where the eye is open
          vec2 q = iRoot.xy/uEye; float hx = max(0., 1.-pow(abs(q.x), 2.15)), mid = mix(-.52,.20,uGlad)*hx - .10*uGlad;
          float top = mix(mid, 1.0*pow(hx,.47), uLid), bot = mix(mid, -.96*pow(hx,.49), uLid), up = q.y > (top+bot)*.5 ? 1. : -1.;
          float off = up > 0. ? q.y - top : bot - q.y;
          len *= smoothstep(.09,.22,off); cb = vec3(q.x*.7, up*.75, 0.);
        }
        vec3 d = hairAt(t+.06), p = hairAt(t); d -= p;
        vec4 w = modelMatrix*vec4(p,1.); w.xyz = offBowl(w.xyz); vTan = normalize(mat3(modelMatrix)*d);
        vN = normalize(mat3(modelMatrix)*NB);
        vV = cameraPosition - w.xyz; vO = occlude(w.xyz, vN);
        float wide = .00125*clamp(iRoot.w/.09,.55,1.)*mix(.75,1.25,s2)*(1.-pow(t,2.2)*.92);
        float px = uPx*length(vV)*.55; vA = min(1., max(wide/px, uThin*(1.-pow(t,2.2)*.85)));          // thinner than a pixel: far fewer of them are drawn, and each one is solid
        wide = max(wide, px);
        w.xyz += normalize(cross(vTan, vV))*position.x*wide;
        gl_Position = hollow(iRoot.xyz) ? vec4(2., 2., 2., 1.) : projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `uniform vec3 uL, uWhite,uWhiteRoot,uBrown,uBrownRoot,uBlack,uBlackRoot,uPink; uniform float uSoft, uPx;
      varying float vT, vA; varying vec3 vN, vTan, vV; varying vec4 vM; varying vec2 vO; varying vec3 vS; ${HAIR}
      void main(){
        float r1 = fract(vS.x*37.7), r2 = fract(vS.x*71.3), tip = smoothstep(-.05,.62,vT);
        float br = step(.5, vM.x + (r1-.5)*.34 + (vS.y-.5)*.12), bk = smoothstep(.35,.7,vM.y + (r2-.5)*.3);
        vec3 al = mix(mix(uWhiteRoot,uWhite,tip), mix(uBrownRoot,uBrown,tip), br);
        al = mix(al, al*vec3(.62,.5,.42), br*step(.8,r2)*.8);                     // darker hairs through the gold
        al = mix(al, mix(uBlackRoot,uBlack,tip), bk);
        al *= 1.-.45*smoothstep(.02,.2,vM.y)*(1.-bk);
        al = mix(al, uPink, max(vM.z,0.)*.12);
        al *= mix(.84,1.08,r1)*mix(.92,1.05,vS.y)*mix(vec3(1.), vec3(1.,.95,.86), r2);
        al *= mix(1.,.80,smoothstep(.5,1.15,vS.z)*smoothstep(.1,.6,vT));           // darker partings between locks
        // white body fur scatters light: its shadows stay pale and warm, and from far off the hairs melt together
        float soft = uSoft*(1.-br)*(1.-bk), far = smoothstep(1.1, .5, .00125/(uPx*length(vV)*.55));
        al = mix(al, uWhite*vec3(.96,.93,.90), soft*mix(.25,.6,far));
        vec3 c = hairLight(al, vTan, vN, normalize(vV), uL, mix(vT, .65, soft*mix(.2,.5,far)), mix(vO, vec2(1.), soft*mix(.36,.5,far)), vS.x, max(-vM.z,0.)*.55);
        c += al*vec3(1.,.93,.84)*soft*.42*max(0., .58 - dot(c, vec3(.333)));
        gl_FragColor = vec4(c, vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float share = sqrt(gl_FragColor.a); gl_FragColor = vec4(gl_FragColor.rgb*share, share);          // it counts twice: once in how many samples it covers, once in how it is laid over them
      }` }));
  mesh.frustumCulled = false; mesh.userData.full = count; for (const n in h.attributes) if (n[0] === 'i') h.attributes[n].onUpload(function () { this.array = null; }); m.parent.add(mesh); coatHair.push(mesh);
}
Object.assign(furred.find(m => m.parent === head).material.uniforms, hole);
for (const m of furred) if (m.parent !== mouth) { const ear = ears.some(e => e.pivot === m.parent.parent); growHair(m, ear ? 60000 : 38000, ear ? .5 : .22); coatHair.at(-1).userData.ear = ear; }

// the lids carry the same short hair as the face round them
const faceFur = furred.find(m => m.parent === head);
for (const g of eyes) {
  const R = EYE_R*1.3, cap = new THREE.SphereGeometry(R, 40, 16, 0, Math.PI*2, 0, .93); cap.rotateX(Math.PI/2);
  const n = cap.attributes.position.count, A = (k, v) => cap.setAttribute(k, new THREE.Float32BufferAttribute(Array.from({ length: n }, () => v).flat(), v.length));
  cap.translate(0, 0, EYE_R*.33 - R); A('aComb', [0, 0, 0]); A('aMask', [1, .17, 0]); A('aLen', [.040]);
  const lids = new THREE.Mesh(cap, faceFur.material); lids.userData.lid = EYE_R; g.add(lids); growHair(lids, 60000, .05); g.remove(lids);
}

const heartMat = gloss('#ff5d7c', { roughness: .3 });
const hearts = Array.from({ length: 14 }, () => {
  const m = new THREE.Mesh(heartGeo, heartMat); m.visible = false; root.add(m); return { m, t: 9 };
});
let nextHeart = 0;
function heart() {
  const h = hearts[nextHeart++ % hearts.length];
  h.t = 0; h.seed = Math.random()*6; h.size = .06 + Math.random()*.05;
  h.from = V((nextHeart%2 ? 1 : -1)*(.62 + Math.random()*.3), 1.6 + Math.random()*.25, .45 + Math.random()*.2);
  h.from.x += me.x; h.from.z += me.z; h.from.y += me.y - me.lie*.5;
}

/* --------------------------------------------------------------- animation */
let facing = -.5, nod = 0, blink = 2.2, tailPhase = 0, swingX = 0, swingY = 0, vx = 0, vy = 0, py = 0, pr = 0, happy = 0, shutter = 1;
const amp = calm ? .25 : 1, SHUT = -.5, LIFT = .034;   // closed jaw pose
let tired = 0, puffing = false, heave = 0, gape = 0, pantPhase = 0, clench = 0;
const ease = (a, b, rate, dt) => a + (b - a)*(1 - Math.exp(-dt*rate));
/* turn and run toward a spot; returns how far it still is */
function head4(x, z, top, stop = .1) {
  const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), e = wrap(Math.atan2(dx, dz) - me.h);
  if (d < .6 && d > Math.max(stop, .02) && Math.abs(e) > 1.1) { me.wantUp = 1; me.wantV = me.wantTurn = 0; shift(x, z, dt0, 1.2); me.back = true; return d; }          // just behind it: a small step back, not a whole turn
  me.wantUp = 1; me.wantTurn = d > .05 ? clamp(e*7, -6.5, 6.5) : 0;
  me.wantV = d <= stop ? 0 : top*clamp(Math.cos(e)*1.4 - .25, .12, 1)*clamp((d - stop)*2.2/Math.max(1, top/2.6) + .12);
  return d;
}
/* the same, round whatever stands on its path, and at a gallop when it is far */
function walk(x, z, top = 2.6, stop = .06) {
  const lim = yard.half - .55, g = yard.goal; x = clamp(x, -lim, lim); if ((x - g.x)*g.F > -.7 && (me.x - g.x)*g.F < .3) x = g.x - g.F*.7; let last = true;
  for (const o of yard.blocks) {
    const a = o.l - .42, b = o.r + .42; if (!o.open && x > a && x < b) x = x - a < b - x ? a : b;                       // there is no standing inside it
    const within = me.x > a + .05 && me.x < b - .05, cross = me.x <= a + .05 && x >= b || me.x >= b - .05 && x <= a, on = within && Math.abs(me.z - o.z) < .55; if (!cross && !on) continue;
    last = false; if (on) { x = x > (a + b)/2 ? b + .15 : a - .15; z = o.z; }
    else { const e = me.x <= a + .05 ? a - .05 : b + .05, off = Math.abs(me.x - e); if (off > .35) { x = e; } else if (Math.abs(me.z - o.z) > .28) { x = e; z = o.z; } else { x = x > e ? b + .2 : a - .2; z = o.z; } }
    break;
  }
  const d = Math.hypot(x - me.x, z - me.z); return head4(x, z, last && d < 3 ? top : Math.max(top, Math.min(5.6, 1.6 + d*1.1)), last ? stop : -.3) + (last ? 0 : 9);
}
/* small steps to any side, without turning */
const shift = (x, z, dt, v = .9) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), go = Math.min(d, v*clamp(d*4 + .15)*ss(.4, .9, me.up)*dt); if (d > 1e-4) { me.x += dx/d*go; me.z += dz/d*go; } me.side = go/dt; return d; };
const settle = (s, top) => { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d > (me.far ? .14 : .85) || me.z < -.7) { me.far = true; walk(s.x, s.z, top, .05); return 9; } me.far = false; return 0; };          // a little beside its place is fine too: it does not shuffle about for that
const turnTo = (h, k = 6) => { const e = wrap(h - me.h); me.wantTurn = clamp(e*k, -5, 5); return Math.abs(e); };
const gazeAt = (yaw, pitch) => { me.gaze = 1; me.gazeX = clamp(wrap(yaw - me.h), -.95, .95); me.gazeY = pitch; };
/* up in the air the way a dog does it, over a spot straight ahead */
const jump = (high, far = 0, gather = .16) => { if (C.air) return false; leapTo(V(clamp(me.x + Math.sin(me.h)*far, -yard.half + .5, yard.half - .5), 0, Math.min(me.z + Math.cos(me.h)*far, .44 - .40*Math.max(0, Math.cos(me.h)))), high, gather); return true; };
const pounce = h => { if (P.lift < .02) { P.v = Math.sqrt(2*24*h); P.lift = .001; } };          // only the front leaves the floor

function think(dt) {
  if (act.name !== 'ball' && act.name !== 'dine') wantChomp = 0;
  act.t += dt; C.t += dt; me.wantUp = me.wantV = me.wantTurn = me.wantDip = me.wantCurl = me.gaze = me.wantRear = me.wantWave = me.wantSky = me.wantLie = me.wantSleep = me.wantFace = me.glee = me.pant = me.wantSmile = me.grin = P.wantPaddle = me.bow = me.wantTilt = P.wantJig = P.wantWig = 0;
  E.sad = E.gape = E.lap = E.lick = 0;
  if (act.name === 'still') still(dt); else if (act.name === 'pet') petted(dt); else if (act.name === 'hi') hello(); else if (act.name === 'nap') nap(dt); else if (act.name === 'wake') waking(dt);
  else if (act.name === 'ball') play(dt); else if (act.name === 'foot') foot(dt); else if (act.name === 'dine') dine(dt); else if (act.name === 'loaf') loaf(dt); else if (act.name === 'want') want(dt); else if (act.name === 'roam') roam(dt);
}
/* sits where it belongs and does nothing in particular: looks about, now and then at you */
function still(dt) {
  const s = seat(), away = settle(s, 2.0); quiet = !away && me.up < .02 ? quiet + dt : 0; if (away) { act.step = 0; return; }
  if (!act.step) { me.wantUp = 1; if (turnTo(s.face) < .08) act.step = 1; return; }
  const u = now % 23; if (u > 17) gazeAt(u < 20 ? me.h + .75 : me.h - .7, .04 + .1*Math.sin(now*.7)); else if (u < 7) gazeAt(0, .06);
  if (u > 9 && u < 11) me.wantTilt = .17;
  me.pant = 1; if (pet.free && quiet > 1 && (bored -= dt) < 0) { bored = Math.random() < .15 ? rand(8, 15) : rand(1.5, 5.5); whim(); return; }
  if (quiet > 25 && yard.food.level > 0) { quiet = 0; begin('dine', 'come'); }                    // there is still something in the bowl
}
/* what it does when nobody asks for anything: a little of everything, never the same twice in a row */
function whim() {
  const [tennis, soccer] = yard.balls || [], open = b => b && !b.hold && !b.carry && b.y < b.r + .2 && !yard.blocks.some(o => !o.open && b.x > o.l - .3 && b.x < o.r + .3), g = yard.goal, before = b => (g.x + g.F*.4 - b.x)*g.F > -.2;
  const list = [['frolic', 2.4], ['roam', 1.8], ['want', 1], ['loaf', .9], ['water', .8], ['stretch', .4], ['bed', .15]]; if (open(tennis)) list.push(['ball', 4]); if (open(soccer) && before(soccer)) list.push(['foot', 3.4]);
  const can = list.filter(l => l[0] !== lastWhim); let n = Math.random()*can.reduce((a, l) => a + l[1], 0); const pick = lastWhim = can.find(l => (n -= l[1]) <= 0)?.[0] || 'roam'; pet.whim(pick);
}
/* finds a nice spot anywhere, turns round once, lies down, and dozes off or just watches */
function loaf(dt) {
  const t = C.t, s = seat(), go = n => { C.stage = n; C.t = 0; }; me.wantUp = 1;
  if (C.stage === 'find') { if (walk(s.x, s.z, 1.7, .05) < .12) { go('round'); C.sum = 0; } }
  else if (C.stage === 'round') { C.sum += Math.abs(me.turn)*dt; if (C.sum < 5) { me.wantTurn = 3.4*ss(0, .3, t); me.wantV = 1.8*ss(0, .3, t); me.wantDip = .22; } else if (turnTo(s.face, 4) < .08) go('down'); }
  else { me.wantLie = 1; me.pant = t < 14 ? 1 : 0; turnTo(s.face); const nap = C.doze && t > 9 && t < C.len - 3; me.wantSleep = nap ? 1 : 0; if (!nap) { const u = t % 13; if (u < 4) gazeAt(0, .10); else if (u < 7) gazeAt(me.h + .5, .02); else if (u < 10) gazeAt(me.h - .5, .02); else gazeAt(me.h, -.10); } if (t > C.len) { begin('wake', 'spot'); C.self = true; } }
}
/* comes and asks for a hand: looks up at you, tilts its head, lifts a paw */
function want(dt) {
  const s = seat(); if (!act.step) { me.glee = .5; if (settle(s, 2.2) < .14) act.step = 1; C.t = 0; return; }
  const t = C.t; turnTo(0, 4); gazeAt(0, .20); me.wantSmile = .6; me.glee = .55; if (t > .7 && t - dt <= .7) say('Pet me!', 2.4); const paw = u => u > 0 && u < 1.7;
  if (paw(t - 1.2) || paw(t - 6)) { const u = t < 5 ? t - 1.2 : t - 6; me.wantRear = .85; me.wantWave = u > .3 && u < 1.4 ? 1 : 0; } else me.wantTilt = t > 3.2 && t < 5.4 ? .24 : t > 8 ? -.22 : 0; if (t > 11) begin('still');
}
/* strolls about with its nose to the ground, stops here and there for a good sniff */
function roam(dt) {
  const t = C.t, q = C.stops[0]; me.glee = .15; if (!q) { begin('still'); return; }
  if (!act.step) { if (walk(q.x, q.z, q.v, .08) < .2 || t > 12) { act.step = 1; C.t = 0; } else if (q.v < 1.7) me.wantDip = .16; return; }
  me.wantUp = 1; if (t < q.len) { me.wantDip = (.46 + .05*Math.sin(t*7.5))*ss(0, .3, t)*ss(q.len, q.len - .3, t); me.wantTurn = Math.sin(t*2.1)*.7; } else if (t < q.len + 1.3) gazeAt(me.h + (q.side*.6)*Math.sin((t - q.len)*2.4), .10); else { perch = q; C.stops.shift(); act.step = 0; C.t = 0; }
}
/* turns to you, sits up on its back legs, one short wave, and the paw is down again */
function hello() {
  const t = act.t, up = t < 1.75; me.wantTurn = clamp(wrap((t < 2.3 ? 0 : seat().face) - me.h)*5, -3.4, 3.4); me.wantFace = 1; me.glee = up ? 1 : .2; me.wantSmile = t < 2.4 ? .75 : 0;
  me.wantRear = up && t > .05 ? 1 : 0; me.wantWave = t > .30 && t < 1.45 ? 1 : 0; if (t > .35 && t - dt0 <= .35) { say(pet.met ? 'Hi!' : `Hi! I'm ${pet.name}`, 1.7); pet.met = true; }
  if (t > 2.9) begin('still');
}

/* ------------------------------------------------------------------ being petted: first it melts into your hand, then it cannot hold still */
const Q = []; let side = 1;
const fun = ['wiggle', 'bow', 'up', 'spin', 'zoom', 'melt'];
function enjoy() {
  joy = Math.min(6, joy + 3); patAge = 0; love(4); bored = Math.max(bored, 4);
  if (act.name === 'pet') { if (Q.length < 4) Q.splice(Math.max(1, Q.length - 1), 0, { m: some(['nuzzle', 'wiggle', 'melt', 'up']) }); return; }
  if (['ball', 'foot'].includes(act.name) && ball.own) { drop(); ball.b = null; } else if (!['still', 'hi', 'loaf', 'want', 'roam'].includes(act.name)) return;                 // busy with a ball or its dinner: a few hearts, and on it goes
  begin('pet'); joy = 4; const a = some(fun), b = some(fun.filter(m => m !== a && !(a === 'spin' && m === 'zoom') && !(a === 'zoom' && m === 'spin'))); Q.push(...['nuzzle', a, b, 'calm'].map(m => ({ m })));
}
function petted(dt) {
  const q = Q[0]; if (!q) { begin('still'); return; } const t = q.t = (q.t ?? -dt) + dt, was = t - dt, at = x => t >= x && was < x, done = () => { Q.shift(); side = Math.random() < .5 ? -1 : 1; };
  me.glee = 1; if (!Q.at(-1).m || Q.at(-1).m !== 'calm') joy = 0; me.wantSmile = .7;          // a happy open mouth; it only pants once it has run itself out of breath and stands still
  if (q.m === 'nuzzle') {                                                // leans in, eyes shut, pushes its head up against your hand
    if (t < .02) patAge = 0; me.wantUp = me.up > .5 ? 1 : 0; me.grin = t > .1 && t < 1.7 ? 1 : 0; gazeAt(0, .16 + .09*Math.sin(t*4)); me.wantTilt = .30*side*Math.sin(Math.min(1, t*2)*1.57); me.lean = .11*side*ss(0, .4, t)*ss(1.8, 1.3, t); turnTo(.25*side, 3); me.wantSmile = 0; me.glee = .55; if (t > 1.9) done();
  } else if (q.m === 'wiggle') {                                         // the tail wags the dog: the hips swing from side to side over still paws, the eyes stay on you
    me.wantUp = 1; P.wantWig = ss(.15, .6, t)*ss(2.6, 2.0, t)*(.75 + .25*Math.sin(t*3.3)); me.bow = .10*ss(.2, .6, t)*ss(2.5, 1.9, t); turnTo(.55*side, 4); gazeAt(0, .14); if (at(.8)) heart(); if (t > 2.6) done();
  } else if (q.m === 'bow') {                                            // chest on the floor, rump in the air, tail going: play with me! then a quick step forward
    me.wantUp = 1; const e = turnTo(.80*side, 6); if (!q.go && e > .15 && t < .8) { q.t = Math.min(t, .3); return; } q.go = 1;
    gazeAt(0, .12); me.bow = t > .3 && t < 1.7 ? .80 : 0; P.wantWig = t > .7 && t < 1.6 ? .35 : 0; if (t > .95 && t < 1.5) me.wantTilt = .2*side; if (t > 1.75 && t < 2.1) me.wantV = 1.5; if (t > 2.5) done();
  } else if (q.m === 'up') {                                             // up on its back legs, front paws paddling for your hand, and softly down again
    me.wantUp = t < .2 || t > 1.9 ? 1 : 0; turnTo(.12*side, 5); gazeAt(0, .30); me.wantRear = t > .15 && t < 1.75 ? 1 : 0; P.wantPaddle = t > .5 && t < 1.7 ? 1 : 0; if (at(1.0)) heart(); if (t > 2.4) done();
  } else if (q.m === 'melt') {                                           // flops down and enjoys it with its eyes shut
    me.wantUp = 1; me.wantLie = t < 2.7 ? 1 : 0; turnTo(.30*side, 3); gazeAt(0, .14); me.wantTilt = .20*side*ss(.6, 1.2, t); me.grin = t > .8 && t < 2.6 ? 1 : 0; me.glee = .6; me.wantSmile = .5; if (at(1.4)) heart(); if (t > 3.5) done();
  } else if (q.m === 'spin') {                                           // a happy little run round in a circle, like after a goal, and it stops with its eyes on you
    me.wantUp = 1; q.sum = (q.sum || 0) + Math.abs(me.turn)*dt; const left = 6.3 - q.sum; if (left > .2 && t < 3) { const k = ss(0, .35, t); me.wantTurn = side*4.8*k*clamp(left*.7 + .3)*(1 + 1.4*clamp(me.z + .45)*Math.max(0, Math.cos(me.h))); me.wantV = 2.5*k*clamp(left*.7 + .3); } else { q.end ??= t; turnTo(0, 5); gazeAt(0, .14); if (t - q.end > .3) P.wantWig = .5; if (t - q.end > 1.2) done(); }
  } else if (q.m === 'zoom') {                                           // a mad little dash out and back, in long leaps
    const s = seat(), d = q.d ??= yard.open; if (!q.leg) { walk(s.x + d*2.6, s.z, 4.8, 0); if (Math.abs(me.x - s.x) > 1.0 && !q.j) { q.j = 1; jump(.16, 1.45, .06); } if (!C.air && (Math.abs(me.x - s.x) > 2.1 || t > 1.8)) q.leg = 1; }
    else { const g = walk(s.x, s.z, 4.8, .1); if (!C.air && (g < .35 || t > 4.5)) done(); }
  } else {                                                               // back to its place, sits down, content; out of breath if it has been running
    if (act.step < 2) { const s = seat(); if (!act.step) { if (settle(s, 2.2) < .14) act.step = 1; q.t = 0; return; } me.wantUp = 1; q.t = 0; if (turnTo(s.face) < .1) act.step = 2; return; }
    gazeAt(0, .08); me.pant = 1; me.wantSmile = t < 1.6 ? .6 : 0; me.glee = ss(3, .5, t); joy = Math.min(joy, 1); if (t > 3) { joy = 0; Q.shift(); begin('still'); }
  }
}

/* ------------------------------------------------------------------ the home: in to sleep, out to stretch */
function nap(dt) {
  const t = C.t, go = s => { C.stage = s; C.t = 0; act.step = 0; }, inDoor = Math.hypot(me.x - C.home.x, me.z - C.home.z); me.wantUp = 1;
  if (C.stage === 'bed') {
    if (act.step === 0) { if (walk(C.door.x, C.door.z, 2.8, .05) < .22) act.step = 1; }
    else if (act.step === 1) { me.wantDip = ss(2.2, 1.7, inDoor)*.34; if (head4(C.home.x, C.home.z, 2.0, .03) < .10) act.step = 2; }
    else { me.wantDip = .2; me.wantCurl = .5; if (turnTo(C.out, 5) < .05) { me.wantCurl = 0; go('settle'); } }
  } else if (C.stage === 'settle') { turnTo(C.out); me.wantLie = 1; me.wantSleep = ss(.8, 1.8, t); gazeAt(C.out + .2, -.1); if (t > 1.9) go('sleep'); }
  else { if (t > C.auto) { begin('wake', 'wake'); C.self = true; return; } me.wantLie = me.wantSleep = 1; gazeAt(C.out + .2, -.1); if (Math.hypot(me.x - C.home.x, me.z - C.home.z) > .02) { me.x = C.home.x; me.z = C.home.z; } me.h = ease(me.h, C.out, 3, dt); }
}
function waking(dt) {
  const t = C.t, go = s => { C.stage = s; C.t = 0; act.step = 0; }, inDoor = Math.hypot(me.x - C.home.x, me.z - C.home.z), s = seat(); me.wantUp = 1;
  if (C.stage === 'wake') { me.wantLie = t < 1.0 ? 1 : 0; me.wantSleep = 0; gazeAt(0, .25); me.glee = t > .8 ? .5 : 0; if (t > .55 && t - dt <= .55) heart(); if (t > 1.7) go('out'); }
  else if (C.stage === 'out') { me.wantDip = ss(2.0, 1.5, inDoor)*.34; me.glee = .3; if (head4(C.door.x, C.door.z, 2.2, .04) < .25) go('spot'); }
  else if (C.stage === 'spot') { if (act.step === 0) { if (walk(s.x, s.z, 1.9, .04) < .10) act.step = 1; } else if (turnTo(1.15*yard.open) < .05) go('stretch'); }
  else { me.gaze = 1; me.gazeX = me.gazeY = 0; me.glee = .16; stretching(t, dt); if (t > STRETCHED) { const own = C.self; C.self = false; begin(own ? 'still' : 'hi'); } }
}

/* ------------------------------------------------------------------ balls */
const ball = { b: null, r: .17, state: 'free', wait: false, p: V(), v: V(), near: 0, slip: V(), turn: new THREE.Quaternion(), guide: '', from: 0, own: false, juggle: 0, solo: 0, cool: 0, side: 0, wind: 0, tries: 0, pop: -9 }, bite = V();
const strike = (x, y) => { const b = ball.b; if (!b || b.carry || b.hold) return; b.vx = x; b.vy = y; b.idle = b.home = false; b.still = 0; b.on = null; ball.v.set(x, y, 0); };
const drop = () => { const b = ball.b; if (b && b.carry) { b.carry = null; b.idle = b.home = false; b.still = 0; } ball.guide = ''; air.mouth = false; air.hold = 0; if (ball.state === 'mouth') ball.state = 'free'; };
function flight() {
  const p = ball.p, v = ball.v; let best = null;
  for (let t = .02; t < 1.3; t += .03) {
    const y = p.y + v.y*t - G*t*t/2; if (y < ball.r) break; if (y < UP.y - .10 || y > UP.y + .55) continue; const x = p.x + v.x*t; if (Math.abs(x) > yard.half - .3 || yard.blocks.some(o => x > o.l && x < o.r)) break;
    const dx = x - me.x, dz = -me.z, run = Math.abs(Math.hypot(dx, dz) - UP.z), turn = Math.abs(wrap(Math.atan2(dx, dz) - me.h)), high = y > UP.y + .10, need = Math.max(0, run - .06)/3.6 + Math.max(0, turn - .12)/6 + (1 - me.up)*.12;
    if (need > t || high && t < .2 && C.air) continue; if (!best || Math.abs(y - UP.y - .06) < Math.abs(best.y - UP.y - .06)) best = { t, x, y };          // the easiest height wins
  }
  return best;
}
function caught() { ball.state = 'mouth'; ball.near = 0; act.step = 0; act.t = 0; ball.side = 0; ball.b.home = false; ball.b.carry = 'mouth'; ball.b.free = null; ball.slip.copy(ball.p).sub(bite); wantChomp = .97; ball.turn.copy(head.getWorldQuaternion(tq)).invert().multiply(ball.b.mesh.quaternion); love(3, .25); }
const stuckOn = () => ball.p.y > ball.r + .25 && Math.abs(ball.v.y) < .3 && Math.abs(ball.v.x) < .3;
/* in the goal, behind it or on top of it: it never climbs in. from the open side it smacks at the net until the ball comes out; if nothing helps, the ball hops round the front */
const trapped = (from = .25) => { const g = yard.goal; return !ball.b.carry && !ball.b.hold && !ball.b.free && (ball.p.x - g.x)*g.F > from && (now - ball.pop < 1.4 || Math.abs(ball.v.x) < .8 && Math.abs(ball.v.y) < .8); };
/* it lies in the net: in goes the head, it takes hold of the ball and walks backwards with it until both are well outside */
function fetchOut() {
  const g = yard.goal, D = g.F, b = ball.b, big = b.r > .3, deep = (ball.p.x - g.x)*D, off = wrap(D*1.5 - me.h), far = Math.abs(ball.p.x - me.x); me.wantUp = 1;
  if (b.carry === 'pull') {                                              // a tug, a step, a tug, a step
    me.reach = .3; me.gaze = 1; me.gazeX = Math.sin(now*6.5)*.10; me.gazeY = PULL[2]; wantChomp = .55; me.wantTurn = clamp(wrap(D*(deep < -.5 ? 1.12 : 1.42) - me.h)*4, -1.2, 1.2); me.wantDip = PULL[0]; F.tug = .5 - .5*Math.cos(F.pull*7.5); F.pull += dt0; me.wantV = F.pull < .25 ? 0 : -(.45 + 1.25*F.tug);
    if (deep < -1.9 || F.pull > 7) { drop(); b.vx = b.vy = 0; F.air = false; } return;
  }
  if (deep > (big ? 1.15 : 1.65) || ball.p.y > ball.r + .3) { popOut(); return; }
  if (!(me.reach > 0)) { const n = walk(g.x - D*1.75, 0, 3.6, .15); gazeAt(Math.atan2(ball.p.x - me.x, ball.p.z - me.z), -.3); if (n < .35 && turnTo(D*1.5) < .2) { me.reach = .3; F.dig = 0; } return; }
  me.reach = .3; F.dig += dt0; if (F.dig > 5) { me.wantV = -1.5; if (F.dig > 6) { F.dig = 0; me.reach = 0; b.free = { from: [b.x, b.y], to: [g.x - D*(2.2 + b.r), b.r + .01], t: 0, time: .8 }; b.idle = b.home = false; b.still = 0; b.on = null; } return; }          // cannot get at it: the ball hops out by itself
  const at = clamp(wrap(Math.atan2(ball.p.x - me.x, ball.p.z - me.z) - D*1.5), -.35, .35); me.wantTurn = clamp((big ? off : wrap(D*1.5 + at - me.h))*4, -2, 2); me.gaze = 1; me.gazeX = 0; me.gazeY = -.2;
  if (big) { const gap = far - Math.max(grip(), ahead(ball.p.y) - .06); me.wantDip = PULL[0]; wantChomp = 1; me.wantV = clamp(gap*3, -.6, .75); if (gap < .05 && me.dip > PULL[0] - .06 && Math.abs(off) < .2) { b.carry = 'pull'; b.idle = b.home = false; F.dist = far; F.pull = F.tug = 0; } }
  else { const over = far - LOW.z; me.wantDip = ss(.6, .1, over); wantChomp = 1; me.wantV = clamp(over*4, -.6, .9); if (chomp > .7 && bite.distanceTo(ball.p) < .24 + .10*ss(.8, 2, F.dig)) { caught(); ball.back = true; } }
}
function popOut() {
  const g = yard.goal, D = g.F, d = walk(g.x - D*1.1, .05, 3.6, .1); gazeAt(Math.atan2(ball.p.x - me.x, -me.z), -.15); if (d > .4) return; if (turnTo(D*1.35) > .3 || now - ball.pop < 1.5) return;
  ball.pop = now; pounce(.65); after(.2, () => { const b = ball.b; if (!b || !trapped()) return; ball.tries++;
    if (ball.tries === 1) strike(-D*3.4, 1); else if (ball.tries === 2) strike(-D*3.2, 7.8); else { ball.tries = 0; b.free = { from: [b.x, b.y], to: [g.x - D*(2.2 + b.r), b.r + .01], t: 0, time: .8 }; b.idle = b.home = false; b.still = 0; b.on = null; } });
}
/* it lies on something: stands up at it, and with a bounce of the paws it comes down */
function fetchDown() {
  const d = walk(ball.p.x, 0, 3.4, .5), away = me.x < ball.p.x ? -1 : 1; gazeAt(Math.atan2(ball.p.x - me.x, -me.z), .3); if (me.v < .3 && act.t - (F.beg || -9) > 1.4 && d < 9) { F.beg = act.t; pounce(.95); after(.22, () => { if (ball.b && stuckOn()) strike(away*(1.6 + Math.random()), 2.0); }); }
}
function play(dt) {
  const bx = ball.p.x - me.x, bz = ball.p.z - me.z, d = Math.hypot(bx, bz), e = wrap(Math.atan2(bx, bz) - me.h); me.glee = .8; me.pant = ball.wait; ball.cool -= dt;
  me.gaze = 1; me.gazeX = clamp(e, -.95, .95); me.gazeY = Math.atan2(ball.p.y - 1.35, Math.max(d - .4, .4));
  if (ball.state === 'mouth') {
    me.gaze = 0; ball.near += dt; wantChomp = .97; const s = seat(), h = 1.2*yard.open;
    if (ball.back) { const g = yard.goal; if ((me.x - g.x)*g.F > -1.6 && ball.near < 4) { me.wantUp = 1; me.reach = .3; me.wantTurn = clamp(wrap(g.F*1.5 - me.h)*4, -2, 2); me.wantV = ball.near < .25 ? 0 : -1.5; return; } ball.back = false; }          // out of the net backwards, the way it went in
    if (ball.near < .6) { me.wantUp = 1; return; }                                       // proud of itself
    if (ball.juggle > 0) {                                                               // tosses it up from its mouth, keeps it up with its nose, and snaps it out of the air again
      me.wantUp = 1; const k = ball.side ||= me.x > 0 ? -1 : 1; if (turnTo(.75*k) < .14) { me.wantDip = ball.wind < .22 ? .30 : 0; if ((ball.wind += dt) > .34) { ball.wind = 0; ball.state = 'free'; keepUp(ball.juggle, .80); ball.juggle = 0; } } return;
    }
    if (ball.solo > 0) {                                                                 // all by itself: flings it away and runs after it
      me.wantUp = 1; const k = ball.side ||= me.x > yard.half*.4 ? -1 : me.x < -yard.half*.4 ? 1 : some([-1, 1]); if (turnTo(1.2*k) < .12) { me.wantDip = ball.wind < .24 ? .42 : 0; if ((ball.wind += dt) > .36) { ball.wind = 0; ball.solo--; drop(); ball.cool = .5; ball.near = 0; ball.juggle = Math.random() < .6 ? some([2, 3]) : 0; act.t = 0; strike(k*rand(2.2, 4.6), rand(3.4, 5.6)); } } return;
    }
    if (!act.step) { me.wantUp = 1; if (walk(s.x, 0, 3.0, .06) < .30) act.step = 1; return; }
    if (act.step === 1) { me.wantUp = 1; if (turnTo(h) < .07) { act.step = 2; ball.near = 1; } return; }
    me.wantUp = 1; me.wantDip = ss(1.1, 1.6, ball.near)*.55; if (ball.near > 1.9) wantChomp = 1.12; if (ball.near > 2.05) { drop(); ball.wait = true; ball.near = 0; strike(Math.sin(me.h)*.7, .1); act.step = 0; act.t = 0; }          // the jaws part and it simply falls out
    return;
  }
  wantChomp = 0;
  if (ball.b.carry === 'nose') {                                                         // nose play, and at the end up it goes for the catch
    me.wantUp = 1; me.wantSky = air.mouth ? .35 + .4*ss(.25, .6, air.left) : 1; me.gazeX = Math.sin(now*1.9)*.18; me.gazeY = .5; me.glee = 1; me.wantTurn = clamp(wrap(Math.sign(me.h || 1)*.8 - me.h)*1.6, -.9, .9);
    if (air.mouth) { if (air.left < .42) wantChomp = 1; if (air.left < .24 && !air.hop) { air.hop = true; pounce(.42); } } return;
  }
  if (ball.state === 'held' || ball.wait) {
    act.t = ball.wait ? act.t : 0;
    if (ball.wait) { if ((ball.near += dt) < .3) wantChomp = 1; me.glee = .4; if (Math.abs(wrap(me.h)) > .7) turnTo(.6*yard.open, 3); if (act.t > (ball.own ? 1.6 : 9)) begin('still'); return; }   // sits and stares at it
    walk(ball.p.x, 0, 3, 1.15); me.glee = .9; if (bite.distanceTo(ball.p) < .6) wantChomp = .5 + .5*Math.sin(now*9);                // snaps at it while you hold it
    if (ball.p.y > .95 && d < 1.7 && P.lift < .02 && !C.air && now - (F.up || 0) > .75) { F.up = now; if (ball.p.y > 1.7 && Math.random() < .6) jump(.42, 0, .14); else pounce(.8); }                 // jumps up for it
    return;
  }
  ball.near += dt; if (act.t > 24) { begin('still'); return; } if (trapped()) { fetchOut(); return; } if (ball.p.y < 2 && (ball.p.x - yard.goal.x)*yard.goal.F < 0) ball.tries = 0; if (stuckOn()) { fetchDown(); return; }
  if (ball.juggle > 0 && !C.air && underIt(e, ball.juggle, 0)) { if (ball.b.carry) ball.juggle = 0; return; }
  const gap = bite.distanceTo(ball.p), c = C.air ? null : flight();
  if (c) {                                                                               // within reach: get under it, jaws open, and meet it in the air
    head4(c.x, 0, 4.6, UP.z); const over = Math.hypot(c.x - me.x, me.z) - UP.z; if (over < -.05) me.wantV = Math.max(-1.6, over*6); if (c.t < .34) wantChomp = 1;
    if (c.y > UP.y + .10 && c.t < .26) jump(clamp(c.y - UP.y, .1, .5), .12, .06);
  } else if (!C.air) {                                                                   // out of reach: let it fall and bounce, run after it, then nose down and pick it up
    const low = ball.p.y < .42 && Math.abs(ball.v.y) < (me.dip > .2 ? 2.4 : 1.5), lead = clamp(d*.16, 0, .35), x = clamp(ball.p.x + ball.v.x*lead, -yard.half + .3, yard.half - .3), far = walk(x, 0, 4.4, LOW.z + (low ? 0 : .12)), over = Math.hypot(x - me.x, me.z) - LOW.z;
    if (far < 9 && Math.abs(over) < .30 && Math.abs(e) < .7) me.wantV = clamp(over*6, -1.5, 1.5) + ball.v.x*Math.sin(me.h)*.8;   // small steps to line up, keeping pace with it
    else if (far < 9 && over < 0) me.wantV = -1.3;                                       // it is under its chest: back off to see it
    if (d < .7 && Math.abs(e) > .9) me.wantTurn *= .2;          // under its belly: it lets the ball come out first
    if (low) me.wantDip = ss(1.8, 1.15, d)*ss(.8, .35, Math.abs(e))*ss(-.20, -.07, over); if (low && me.dip > .35 && d < 1.5) wantChomp = 1;
  } else wantChomp = 1;
  const near = me.dip > .5 ? .20 + .15*ss(5, 8, ball.near) : .25; if (act.t > .12 && ball.cool <= 0 && chomp > .7 && gap < near) caught();
}
/* nose play. keepUp: from where the ball is now, up onto the nose, and n touches */
const NOSE_Z = .62, noseW = V(), air = { n: 0, dur: 1, left: 0, mouth: false, hop: false, hold: 0 }, tip = V(), go2 = stage => { F.stage = stage; F.t = 0; };
const keepUp = (n, time) => { air.n = n; air.dur = .95; air.left = time; air.mouth = air.hop = false; air.hold = 0; ball.guide = 'air'; ball.b.carry = 'nose'; ball.b.idle = ball.b.home = false; };
const poke = () => {                                                     // the head sinks a little to meet the ball, then pushes it up
  if (ball.b?.carry !== 'nose' || air.mouth || air.left <= 0) return 0; const t = air.dur - air.left; return t < .26 && air.dur !== .95 ? Math.sin(t/.26*Math.PI) : air.left < .2 ? -.6*Math.sin((.2 - air.left)/.2*Math.PI) : 0;
};
function juggled(dt) {
  head.updateWorldMatrix(true, false); head.localToWorld(noseW.copy(noseAt).setZ(noseAt.z + .06)); noseW.y -= poke()*.11; const b = ball.b;
  tip.set(noseW.x + Math.sin(me.h)*.15, noseW.y + ball.r - .03, noseW.z + Math.cos(me.h)*.15); air.left -= dt; const aim = air.mouth ? bite : tip, put = () => { b.x = ball.p.x; b.y = ball.p.y; b.z = ball.p.z; b.vx = b.vy = 0; };
  if (air.left > 0) { const t = Math.max(air.left, dt); ball.v.copy(aim).sub(ball.p).divideScalar(t); ball.v.y += G*t/2; ball.p.addScaledVector(ball.v, dt); ball.p.y -= G*dt*dt/2; }
  else if (air.mouth) { air.mouth = false; ball.p.copy(bite); put(); caught(); return; }                              // out of the air, right into its mouth
  else if (air.hold > 0) { air.hold -= dt; ball.p.copy(tip); ball.p.x += Math.sin(now*5.3)*.022; put(); if (air.hold <= 0) { drop(); strike(Math.sin(me.h)*1.1, 1.5); go2('smile'); love(4, .5); return; } b.spin = Math.sin(now*5.3)*.8; b.roll(dt); return; }
  else {
    ball.p.copy(tip); if (--air.n > 0) { const high = air.n % 3 === 1; air.dur = air.left = high ? .88 : .60 + Math.random()*.10; }
    else if (act.name === 'ball') { air.mouth = true; air.hop = false; air.dur = air.left = .90; }
    else if (F.final) air.hold = 1.2;                                    // and there it stays, balanced on the tip of its nose
    else { drop(); put(); strike(Math.sin(me.h)*1.3, 2.3); go2('drop'); return; }
  }
  put(); b.spin = -2; b.roll(dt);
}
/* still up in the air: can it get its nose under the ball in time? then it runs there, and nose play begins */
function underIt(e, n, margin) {
  const vy = ball.v.y, high = ball.p.y - 1.86 - ball.r, disc = vy*vy + 2*G*high, t = disc > 0 ? (vy + Math.sqrt(disc))/G : -1, g = yard.goal; if (t < .10 || ball.p.y < ball.r + .05 && vy <= 0) return false;
  const lx = ball.p.x + ball.v.x*t, gx = lx - me.x, gd = Math.hypot(gx, me.z), to = wrap(Math.atan2(gx, -me.z) - me.h), need = Math.abs(gd - NOSE_Z)/4 + (gd > .35 ? Math.abs(to)/9 : 0) + .04;
  if (need > t || (lx - g.x)*g.F > -margin || Math.abs(lx) > yard.half - 1 || yard.blocks.some(o => (!o.open || !margin) && lx > o.l - .6 && lx < o.r + .6)) return false;
  me.wantUp = 1; me.wantSky = ss(.75, .35, t); me.gaze = 1; me.gazeX = clamp(e, -.8, .8); me.gazeY = .5; me.glee = 1; if (gd > .35) me.wantTurn = clamp(to*9, -7, 7); me.wantV = clamp((gd*Math.cos(to) - NOSE_Z)*6, -2.2, 4.4);
  if (t < .34) { if (Math.abs(lx - me.x - Math.sin(me.h)*(NOSE_Z + me.v*t*.5)) > .5) return false; keepUp(n, t); love(2, .3); } return true;
}
/* the ball at its feet: it never rolls over the front of the floor, there the dog walks round it instead. it rolls along in front, a touch ahead and back again, and comes round with the dog when it turns */
function dribbled(dt) {
  const b = ball.b; const run = ss(.8, 2.4, me.v), touch = ahead(Math.max(ball.r, ball.r + ball.slip.y)); F.nod = F.stage === 'dribble' ? F.nod + dt/.78*lerp(.6, 1, run) : 0; if (F.nod >= 1) { F.nod %= 1; F.base = touch; }
  F.dist = Math.max(touch, ease(F.dist, F.base + .32*4*F.nod*(1 - F.nod)*run, 22, dt));          // every nudge sends it a little ahead; it slows down, and the nose is there again
  ball.slip.multiplyScalar(Math.exp(-dt*9)); const lim = yard.half - ball.r;
  const x0 = me.x + Math.sin(me.h)*F.dist + ball.slip.x, x = clamp(x0, -lim, lim), z0 = me.z + Math.cos(me.h)*F.dist + ball.slip.z, z = Math.min(z0, .22); me.z -= z0 - z; me.x -= x0 - x; b.y = Math.max(ball.r, ball.r + ball.slip.y); b.vx = clamp((x - b.x)/dt, -7, 7); b.vy = 0; b.x = x; b.z = z; ball.p.set(x, b.y, z); ball.v.set(b.vx, 0, 0);          // the world makes it roll along
}
/* PULL: how low the head goes for the football, how far the lips close over it, and how far up it looks */
const PULL = [.25, .11, .20], grip = () => { const sx = Math.sin(me.h), cz = Math.cos(me.h), h = (bite.x - me.x)*sx + (bite.z - me.z)*cz, y = clamp(bite.y - ball.r, -.4, .4); return h + Math.sqrt(ball.r*ball.r - y*y) - PULL[1]; };          // the ball sits in the open mouth itself
/* held by the mouth: it comes along close to the lips, and rocks with every tug */
function pulled(dt) {
  const b = ball.b, x = me.x + Math.sin(me.h)*(F.dist = ease(F.dist, grip(), 12, dt)), z = me.z + Math.cos(me.h)*F.dist; b.vx = clamp((x - b.x)/dt, -4, 4); b.vy = 0; b.x = x; b.z = z; b.y = ball.r + .05*F.tug; ball.p.set(x, b.y, z); ball.v.set(b.vx, 0, 0); b.spin = Math.sin(F.pull*7.5)*.7; b.roll(dt);
}
/* the head is solid for the football: how far ahead of the dog the ball has to be so that nose, mouth and cheeks only touch it */
function ahead(y, side = 0) {
  const sx = Math.sin(me.h), cz = Math.cos(me.h), R = ball.r + .035; let far = 0; head.updateWorldMatrix(true, false); jaw.updateMatrix(); mouth.updateMatrix();
  const test = (list, m) => { for (const v of list) { cp.copy(v).applyMatrix4(m); const dx = cp.x - me.x, dz = cp.z - me.z, l = dx*cz - dz*sx - side, q = R*R - l*l - (cp.y - y)**2; if (q > 0) far = Math.max(far, dx*sx + dz*cz + Math.sqrt(q)); } };
  test(chins.skull, head.matrixWorld); test(chins.jaw, jm.copy(head.matrixWorld).multiply(jaw.matrix).multiply(mouth.matrix)); return far;
}
/* goes to the ball from whichever side it is on; true once the ball lies in front of its paws */
function gather(d, e) {
  me.wantUp = 1; if (d < Math.max(1.28, ahead(ball.p.y) + .14) && Math.abs(e) < .45 && ball.p.y < ball.r + .25 && Math.abs(ball.v.x) < 3.4) { const b = ball.b; F.dist = F.base = clamp(d, .8, 1.9); F.nod = .62; b.carry = 'feet'; b.idle = b.home = false; ball.slip.set(ball.p.x - me.x - Math.sin(me.h)*F.dist, ball.p.y - ball.r, ball.p.z - me.z - Math.cos(me.h)*F.dist); return true; }
  const x = ball.p.x + clamp(ball.v.x*.35, -1.4, 1.4), from = Math.sign(me.x - x) || 1; if (d > 1.7) walk(x + from*.95, 0, 4.4, 0); else head4(ball.p.x, ball.p.z, 3.2, .85); return false;
}
function foot(dt) {
  F.t += dt; me.wantUp = 1; ball.near += dt; wantChomp = 0; me.glee = .85;
  const bx = ball.p.x - me.x, bz = ball.p.z - me.z, d = Math.hypot(bx, bz), e = wrap(Math.atan2(bx, bz) - me.h), g = yard.goal, dir = g.F, far = (g.x + g.F*.4 - ball.p.x)*dir;
  const look2 = () => { me.gaze = 1; me.gazeX = clamp(e, -.95, .95); me.gazeY = Math.atan2(ball.p.y - 1.35, Math.max(d - .4, .4)); }, within = (ball.p.x - g.x)*dir > .35 && ball.p.y < 2 && (ball.p.x - g.x)*dir < g.deep;
  const back = () => clamp(g.x - dir*rand(4.5, 7), -yard.half + 1.8, yard.half - 1.8), any = () => { const lo = dir > 0 ? -yard.half + 1.8 : g.x + 2, hi = dir > 0 ? g.x - 2 : yard.half - 1.8; let x = rand(lo, hi); for (let i = 0; i < 12 && Math.abs(x - me.x) < 2.5; i++) x = rand(lo, hi); return x; }; if (!within) F.out = true;
  if (ball.state === 'held') { go2('held'); act.t = 0; look2(); me.wantTurn = clamp(e*5, -5, 5); if (d < 1.35) me.wantV = -1.1; else if (d > 3) walk(ball.p.x, 0, 3, 2.4); if (ball.p.y > 1.5 && d < 2.4 && P.lift < .02 && now - (F.up || 0) > 1.0) { F.up = now; pounce(.6); } return; }
  if (F.stage === 'held') { go2('chase'); F.air = true; F.to = null; F.final = false; }
  if (within && F.out && !ball.b.carry && !['goal', 'claim', 'scoop', 'juggle', 'smile'].includes(F.stage)) { go2('goal'); love(8, .15); F.sum = 0; F.end = 0; }
  if (F.stage === 'goal') {                                              // it went in! a look, a lap of honour, a proud wiggle, and then it gets the ball out of the net
    me.glee = 1; me.wantSmile = .75; const u = F.t; F.sum += Math.abs(me.turn)*dt;
    if (u < .45) { look2(); me.wantV = 0; } else if (F.sum < 8.6 && u < 3.4) { me.wantTurn = 4.8*dir*ss(.45, .75, u); me.wantV = 2.5; } else { F.end ||= u; turnTo(-dir*.45, 5); gazeAt(0, .14); P.wantWig = u - F.end > .25 && u - F.end < 1.1 ? .8 : 0; if (u - F.end > 1.3) go2('claim'); } return;
  }
  if (F.stage === 'claim') { look2(); if (ball.b.carry === 'pull' || F.t > .2 && trapped(-.9)) { fetchOut(); if (F.t > 16 && !ball.b.carry) go2('smile'); return; } if (gather(d, e)) go2('scoop'); else if (F.t > 10) go2('smile'); return; }
  if (F.stage === 'scoop') {                                             // nose down to the ball, and with a flick it is up in the air; beside the goal it turns away from the net
    look2(); if (F.t - dt <= 0) F.side = Math.abs(me.x - g.x) < 3.2 ? -dir : Math.sign(me.h) || 1; turnTo(.80*F.side, 4); me.z = ease(me.z, -.25, 4, dt); me.wantDip = F.t > .35 && F.t < .85 ? .42 : 0; if (F.t > .95) { F.final = true; keepUp(5 + Math.floor(Math.random()*3), .85); go2('juggle'); } return;
  }
  if (F.stage === 'juggle') { me.wantSky = 1; me.gaze = 1; me.gazeX = air.hold > 0 ? 0 : Math.sin(now*1.9)*.22; me.gazeY = .5; me.glee = 1; me.wantTurn = clamp(wrap((F.final ? F.side : Math.sign(me.h) || dir)*.85 - me.h)*1.6, -.9, .9); return; }
  if (F.stage === 'smile') {                                             // done: sits down, looks at you, and smiles
    me.wantUp = 0; turnTo(0, 4); gazeAt(0, .10); me.wantSmile = F.t > .3 ? .85 : 0; me.grin = F.t > 1.0 && F.t < 2.9 ? 1 : 0; me.wantTilt = F.t > .9 && F.t < 3 ? .14 : 0; me.glee = .8; if (F.t > 3.8) begin('still'); return;
  }
  if (F.stage === 'drop') { look2(); if (F.t > 1.0) { go2('chase'); F.air = false; act.t = Math.min(act.t, 12); } return; }
  if (act.t > 60) { drop(); begin('still'); return; } if (stuckOn() && !within && !ball.b.carry) { fetchDown(); return; }
  if (F.stage === 'chase') {                                             // straight to the ball, from any side
    if (F.air) { if (underIt(e, 5 + Math.floor(Math.random()*3), .8)) { if (ball.b.carry) { F.air = false; go2('juggle'); } return; } if (ball.p.y < ball.r + .3) F.air = false; }
    look2(); if (ball.b.carry === 'pull' || trapped()) { fetchOut(); return; }
    if (gather(d, e)) { if (F.laps > 0) F.to = any(); else if (far < 1.6) F.to = back(); F.D = 0; go2('dribble'); } else if (F.t > 14) begin('still');
  } else if (F.stage === 'dribble') {                                    // comes round with the ball at its feet, and off it goes with it
    if (ball.b.carry !== 'feet') { go2('chase'); return; } const D = F.D ||= F.to == null ? dir : Math.sign(F.to - ball.p.x) || dir, off = wrap(D*Math.PI/2 - me.h), round = Math.abs(off) > .5; look2(); me.z = ease(me.z, -.32*ss(.1, .8, Math.cos(me.h)), 1.6, dt);
    me.wantTurn = Math.abs(off) > 2 ? -(Math.sign(me.h) || 1)*4.2 : clamp(off*5, -4.2, 4.2); me.wantV = round ? .5 : 3.7; me.wantDip = round ? .12 : F.nod > .58 && F.nod < .94 ? .74 : 0; if (F.nod < .3 && !round) me.gazeY += .10;          // always round by the front, where you see its face
    if (F.to == null) { if (far < 6 && Math.abs(off) < .16) { shoot(D); F.wild = false; } }
    else if ((F.to - ball.p.x)*D < .5) {
      F.D = 0; F.t = 0; if (F.laps > 0 && --F.laps > 0) { if (Math.random() < .5 && Math.abs(off) < .2 && yard.half - me.x*D > 5) { shoot(D); F.wild = true; } else F.to = any(); }
      else if (F.then === 'nose') go2('scoop'); else F.to = null;
    } else if (F.t > 14) { drop(); begin('still'); }
  } else if (F.stage === 'kick') {                                       // the paw meets the ball: low, hard and straight for the net
    const D = F.D2; look2(); me.wantTurn = clamp(wrap(D*Math.PI/2 - me.h)*4 + e*2, -3, 3); me.wantSky = .5; me.wantRear = .30;
    if (F.kick > 1) { const gap = d - KICK; me.wantV = clamp(ball.v.x*D + gap*5, -.6, 3.6); if (gap < .06 && me.rear > .16) { F.leg = lateral() > 0 ? 1 : 0; F.kick = 0; } else if (F.t > 1.6) { go2('chase'); F.to = null; } }          // runs up to it with its chest and head raised
    else {
      const L = legs[F.leg]; L.foot.getWorldPosition(tmp); const near = Math.hypot(ball.p.x - tmp.x, ball.p.y - tmp.y) - ball.r; me.wantV = F.kick > .2 ? 3 : 1.5;
      if (F.kick > .15 && near < .23 || F.kick > .36) { F.met = near; if (F.wild) strike(D*rand(2.4, 4.4), rand(.8, 3.2)); else { const t = Math.max(.14, far/7), y = .85 + .2*Math.sin(now*5); strike(dir*far/t, (y - ball.p.y)/t + G*t/2); } go2('watch'); }
    }
  } else if (F.stage === 'watch') { look2(); if (F.kick < .45) { me.wantRear = .30; me.wantSky = .3; me.wantV = .5; } if (F.t > (F.wild ? .5 : 1.8)) { go2('chase'); F.to = null; } }
  else go2('chase');
}
const KICK = 1.30;          // how far ahead the ball lies when the paw swings
const shoot = D => { const v = ball.b.vx; drop(); ball.b.vx = clamp(v, -2.2, 2.2); F.kick = 9; F.D2 = D; go2('kick'); };
const lateral = () => (ball.p.x - me.x)*Math.cos(me.h) - (ball.p.z - me.z)*Math.sin(me.h);

/* ------------------------------------------------------------------ dinner */
const BACK = .17;          // it drinks this far behind the middle of the bowl, so that you see the water in front of its mouth; and .095 to the side, as bowl and dog are seen through two lenses
const MOUTHFULS = 5, SIDE = 1.08;          // SIDE: how it stands at a bowl; 0 would be facing you, 1.57 exactly from the side
function dine(dt) {
  E.t += dt; const t = E.t, go = s => { E.stage = s; E.t = 0; act.step = 0; E.trim = E.wait = 0; E.n = 0; E.near = false; if (s !== 'ask') say(''); }, food = yard.food, f = yard.side, stand = p => { const a = p === E.food ? SIDE : .35; return [p.x + Math.sin(a)*f, p.z - Math.cos(a)]; },          // on the open side of the bowls and a touch behind them: you see its side and a bit of its face
    goTo = (p, top, stop) => { me.wantUp = 1; if (!E.via) { if ((me.x - E.water.x)*f > 1.1 || walk(E.water.x + 1.5*f, .05, top, .1) < .4) E.via = true; return 9; } const [x, z] = stand(p), d = Math.hypot(x - me.x, z - me.z); if (d > .3) return walk(x, z, top, stop); return turnTo(Math.atan2(p.x - me.x, p.z - me.z), 5) < .3 ? 0 : 9; };          // round the bowls, never through them
  
  const toward = (p, y) => gazeAt(Math.atan2(p.x - me.x, p.z - me.z), Math.atan2(y - 1.35, Math.hypot(p.x - me.x, p.z - me.z) - .25)); wantChomp = 0; const tongueOut = u => { E.lick = ss(0, .3, u)*ss(1, .62, u); E.gape = u > 0 && u < 1 ? .62 : 0; };
  if (E.stage === 'come' || E.stage === 'beg') {
    const ask = E.stage === 'beg'; me.glee = ask ? .1 : .8; if (act.step ? ask ? turnTo(-.42*f) < .08 : true : ((ask ? walk(E.water.x + 1.5*f, .05, 1.8, .05) : goTo(E.food, 3.4, .05)) < .12 && (act.step = 1, false))) go(food.level || food.busy ? 'watch' : 'ask');
  } else if (E.stage === 'ask') {                                        // droopy eyes: up at you, down at the empty bowl, a lick of the lips, and now and then a paw: please?
    turnTo(-.42*f); E.sad = 1; const u = t % 5.2, beg = t % 15.6 > 11 && t % 15.6 < 14.4; if (u < 2.1 || beg) gazeAt(0, .16); else if (u < 3.7) toward(E.food, .15); else gazeAt(0, .20); if (beg) { me.wantRear = .9; me.wantWave = t % 15.6 > 11.6 && t % 15.6 < 13.9 ? 1 : 0; }
    if (!beg && u > 2.6 && u < 3.3) tongueOut((u - 2.6)/.7); if (!beg && u > 4.3 && u < 4.9) tongueOut((u - 4.3)/.6); me.wantDip = beg || u < 2.1 ? 0 : u < 3.7 ? .10 : 0; if (t > .5) { pet.says = "I'm hungry!"; pet.saysFor = .3; } if (food.busy || food.level) go('watch'); if (t > 240) begin('still');
  } else if (E.stage === 'watch') {                                      // on its feet, following the food with its eyes
    me.wantUp = 1; turnTo(Math.atan2(E.food.x - me.x, E.food.z - me.z), 4); me.glee = .9; toward(E.food, food.busy && food.t < 2.8 ? .8 : .3); P.wantJig = food.busy ? .35 : 0; const u = (t % 1.5) - .7; if (u > 0) tongueOut(u/.8); if (!food.busy) go('eat');
  } else if (E.stage === 'eat') eat(dt, t, go, goTo);
  else if (E.stage === 'drink') {                                        // from one bowl to the other: it steps back, turns to it and walks up, facing you
    me.wantUp = 1; me.glee = .4; if (!act.step) { E.wait += dt; if (Math.hypot(E.water.x - me.x, E.water.z - me.z) < 1.5 && Math.cos(me.h + .7*f) > 0) E.near = true; if (E.near ? stepUp(E.water, dt) || E.wait > 9 : goTo(E.water, 1.6, .05) < .16) { if (E.near) act.step = 1; else E.near = true; } E.t = 0; return; } const over = t > 6.2;
    if (over) { me.wantDip = .22; if (t > 6.8) { love(4, .3); go('full'); } } else { const near = reachFor(tmp2.set(E.water.x - .095*f, 0, E.water.z - BACK), BOWL.water + .105, dt); { const sx = Math.sin(me.h), cz = Math.cos(me.h), side = clamp(((tmp2.x - bite.x)*cz - (tmp2.z - bite.z)*sx)*3, -.3, .3)*dt; me.x += cz*side; me.z -= sx*side; } if (near < .13 || act.step === 2) { act.step = 2; E.gape = .66; const k = (E.want += dt*3.3) % 1; E.lap = ss(0, .32, k)*ss(.72, .40, k); } }
  } else { me.wantUp = 1; me.glee = .5; const u = t - .2; if (u < .8) tongueOut(u/.8); if (t < .7) me.wantV = -.7; if (t > 1.2 && (walk(E.water.x + 1.5*f, .05, 1.8, .1) < .4 || t > 6)) begin('still'); }          // backs off, licks its lips clean, very content
}
/* one mouthful: straight down into the bowl, two quick bites, up, a good chew, a swallow. the height of the mouth is one smooth curve */
function eat(dt, t, go, goTo) {
  me.glee = .5; const t1 = .40 + (E.n ? 0 : .15), t2 = t1 + .6, t3 = t2 + .75, end = t3 + 1.5, food = yard.food;
  if (!act.step) { if (goTo(E.food, 1.6, .05) < .14) act.step = .5; E.t = 0; return; } if (act.step === .5) { if (stepUp(E.food, dt) || t > 5) { act.step = 1; E.t = 0; E.from = bite.y; } return; }
  E.low = ease(E.low, Math.max(.165, lerp(BOWL.low + .05, BOWL.rim + .05, food.level)), 6, dt); const high = E.n % 2 ? .50 : .57, hover = E.low + .055; let y;
  if (t < t1) { y = lerp(E.from, hover, smooth5(t/t1)); if (t > t1 - .25) wantChomp = .70; }
  else if (t < t2) { const q = (t - t1)/.3, k = Math.floor(q), u = q - k, was = (t - dt - t1)/.3 - k; y = hover - .065*Math.sin(Math.PI*u)**2; wantChomp = u < .5 ? .70 : u > .82 && k < 1 ? .5 : .04; if (u >= .46 && was < .46) food.eat(1/(MOUTHFULS*2)); }
  else if (t < t3) y = lerp(hover, high, smooth5((t - t2)/.75)); else { const c = t - t3; y = high + Math.sin(c*6.5)*.006*ss(0, .3, c)*ss(1.2, 1, c) + ss(1.15, 1.25, c)*ss(1.45, 1.3, c)*.025; }
  if (t > t2 + .2 && t < t3 + 1.05) wantChomp = .17 + .17*Math.sin((t - t2 - .2)*13.5 - 1.57);          // chews with its mouth nearly shut
  E.side = ease(E.side, 0, 3, dt); lower(E.food, y, dt, t > t1 && t < t2); if (t >= end) { E.n++; E.t = 0; E.from = y; if (food.level <= .001) go('drink'); }
}

/* the parts that stretch and dance let go smoothly when nothing holds them */
function relax(dt) {
  if (act.name !== 'wake' || C.stage !== 'stretch') { const f = (v, to = 0, k = 9) => Math.abs(v - to) < .002 ? to : ease(v, to, k, dt), k = C.air ? 20 : 11; for (const n in S0) if (n !== 'bow') S[n] = f(S[n]); S.bow = f(S.bow, me.bow, k); S.paw[0] = f(S.paw[0], me.bow*.85, k); S.paw[1] = f(S.paw[1], me.bow, k); for (const a of [S.hind, S.lift]) a.forEach((v, i) => { a[i] = f(v); }); }
  S.on = ss(0, .10, Math.max(S.bow, S.back, S.fwd, S.brace, ...S.paw, ...S.hind));
  P.wig = ease(P.wig, P.wantWig, 7, dt); P.jig = ease(P.jig, P.wantJig, 8, dt); P.paddle = ease(P.paddle, P.wantPaddle, 8, dt); P.ph += dt*12.5; if (act.name !== 'pet') me.lean = 0; me.tilt = ease(me.tilt, me.wantTilt, 7, dt); me.sway = ease(me.sway || 0, me.lean, 6, dt);
  if (P.lift > 0) { P.v -= 24*dt; P.lift += P.v*dt; if (P.lift <= 0) { P.lift = 0; P.sv -= Math.min(2.2, -P.v*.32); P.v = 0; } }          // the shoulders take the landing
  P.sv += (-P.sq*420 - P.sv*22)*dt; P.sq = clamp(P.sq + P.sv*dt, -.12, .08);
}
const zeds = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.font = '800 104px ui-rounded, "SF Pro Rounded", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('z', 64, 58);
  const map = new THREE.CanvasTexture(cv); return Array.from({ length: 3 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false })); m.visible = false; m.renderOrder = 5; root.add(m); return m; });
})();
function snore() {
  zeds.forEach((m, i) => { const k = (now*.30 + i/3) % 1; m.visible = me.asleep > .5; if (!m.visible) return; const o = me.h;
    m.position.set(me.x + Math.sin(o)*(1.42 + k*.35) + Math.cos(o)*(.42 + Math.sin(k*7 + i)*.07), .95 + k*1.05, me.z + Math.cos(o)*(1.42 + k*.35) - Math.sin(o)*(.42 + Math.sin(k*7 + i)*.07));
    m.scale.setScalar(.20 + .24*k); m.material.opacity = ss(0, .18, k)*ss(1, .65, k)*me.asleep*.9; m.material.rotation = Math.sin(k*5 + i)*.22; });
}
/* the ball it is playing with: what the yard knows about it, before and after it has moved */
function readBall() { const b = ball.b; if (!b) return; ball.r = b.r; if (ball.state === 'mouth' && b.carry !== 'mouth') ball.state = 'free'; if (!b.carry) { ball.p.set(b.x, b.y, b.z || 0); ball.v.set(b.vx, b.vy, 0); }
  if (b.hold && ball.state !== 'held') { if (b.carry) drop(); ball.state = 'held'; ball.wait = false; ball.near = 0; } else if (!b.hold && ball.state === 'held') { ball.state = 'free'; ball.near = 0; act.t = 0; act.step = 0; ball.wind = 0;
    const t = (b.vy + Math.sqrt(Math.max(0, b.vy*b.vy + 2*G*b.y)))/G, D = Math.abs(b.x + b.vx*t - me.x); ball.juggle = D < 1.2 ? 0 : D < 3.5 ? 2 : D < 7 ? 3 : 4; } }          // the further it is thrown, the longer the nose play before the catch
/* a football that just lies in its way: down goes the head, a nudge with the nose, and it rolls off ahead */
function bump(b) {
  if (b.r < .3 || b.hold || b.free || b.carry) return; const dx = b.x - me.x, dz = (b.z || 0) - me.z, sx = Math.sin(me.h), cz = Math.cos(me.h), on = dx*sx + dz*cz, side = dx*cz - dz*sx; if (on < .3 || on > 2 || Math.abs(side) > 1 || b.y > 2.4) return;
  const gap = on - ahead2(b, side), s = Math.sign(sx), floor = b.y < b.r + .3; if (me.reach > 0) return; const kicking = act.name === 'foot' && F.stage === 'kick'; if (floor && !kicking && me.v > .8 && Math.abs(sx) > .5 && gap < .5 && b.vx*s < me.v) me.nudge = .16; if (gap >= 0) return;
  const deep = Math.min(.12, -gap), z = (b.z || 0) + deep*cz; b.idle = b.home = false; b.still = 0;
  if (Math.abs(sx) > .35 || z > .22 || z < -.6) { const to = Math.abs(sx) > .35 ? s : Math.sign(side) || 1; b.x = clamp(b.x + to*deep, -yard.half + b.r, yard.half - b.r); if (floor && !kicking && me.v > .3) b.vx = to*Math.max(b.vx*to, me.v*Math.abs(sx) + 1.5); else if (b.vx*to < 0) b.vx *= -.3; } else b.z = z;
}
const ahead2 = (b, side) => { const r = ball.r; ball.r = b.r; const a = ahead(b.y, side); ball.r = r; return a; };
function carryBall(dt) { const b = ball.b; for (const o of yard.balls || []) bump(o); if (!b) return; if (b.carry === 'nose') juggled(dt); else if (b.carry === 'feet') dribbled(dt); else if (b.carry === 'pull') pulled(dt); else if (b.carry === 'mouth') { ball.slip.multiplyScalar(Math.exp(-dt*20)); head.getWorldQuaternion(tq); tmp.set(0, -.01, .055).applyQuaternion(tq); ball.p.copy(bite).add(ball.slip).add(tmp); b.x = ball.p.x; b.y = ball.p.y; b.z = ball.p.z; b.vx = b.vy = 0; b.mesh.quaternion.copy(tq).multiply(ball.turn); } }

const pet = {
  root, me, act, name: '', says: '', saysFor: 0, met: false, F, E, C, S, P, ball, Q,
  free: false, get asleep() { return act.name === 'nap'; }, get dozing() { return me.asleep > .9; }, get busy() { return !['still', 'nap'].includes(act.name); },
  /* how often it needs to be drawn: 1 all the time, 0 only breathing */
  get lively() { return !(act.name === 'still' && quiet > 1 && Math.abs(me.v) < .02 || act.name === 'nap' && C.stage === 'sleep' && C.t > 1.5 || act.name === 'loaf' && C.stage === 'down' && C.t > 2.5) || later.length > 0 || hearts.some(h => h.t < 1.7); },
  /* something it does of its own accord */
  whim(what) {
    const spot = () => { perch = Math.random() < .3 ? null : place(); }; lastWhim = what;
    if (what === 'ball' || what === 'foot') { const b = yard.balls[what === 'foot' ? 1 : 0]; spot(); drop(); Object.assign(ball, { b, state: 'free', wait: false, own: true, near: 0, juggle: Math.random() < .5 ? 2 : 0, solo: some([2, 3, 4]) }); begin(what); F.laps = some([2, 3, 4]); F.then = some(['goal', 'nose', 'nose']); F.air = false; }
    else if (what === 'loaf') { spot(); begin('loaf', 'find'); C.len = rand(25, 55); C.doze = Math.random() < .5; }
    else if (what === 'frolic') { spot(); begin('pet'); const a = some(['zoom', 'spin', 'bow', 'wiggle']); Q.push({ m: a }, ...(Math.random() < .6 ? [{ m: some(['zoom', 'bow', 'spin'].filter(m => m !== a)) }] : [])); }          // a sudden burst of joy, all by itself
    else if (what === 'water') begin('dine', 'drink'); else if (what === 'want') { perch = null; begin('want'); }
    else if (what === 'stretch') { begin('wake', 'spot'); C.self = true; } else if (what === 'bed') { perch = null; begin('nap', 'bed'); C.auto = rand(80, 200); }
    else { begin('roam'); C.stops = Array.from({ length: some([2, 3, 4]) }, () => ({ z: .05, x: me.x, face: .2, ...place(), v: rand(1.3, 2.4), len: rand(1.1, 2.4), side: some([-1, 1]) })); }
  },
  home() { bored = 3; perch = null; C.self = false; C.auto = 900; if (act.name === 'nap') { if (C.stage === 'bed' && me.lie < .3 && act.step === 0) begin('still'); else { begin('wake', me.lie > .3 ? 'wake' : 'out'); } } else { drop(); ball.b = null; joy = 0; begin('nap', 'bed'); } },
  tap() { if (act.name === 'nap') this.home(); else enjoy(); },
  /* a ball was picked up or thrown */
  toy(b, i) { if (act.name === 'nap' || act.name === 'dine' || act.name === 'wake') return; ball.own = false; ball.solo = 0; bored = 4; stay(); if (ball.b !== b) { drop(); ball.b = b; ball.state = 'free'; } ball.wait = false; if (act.name !== (i ? 'foot' : 'ball')) begin(i ? 'foot' : 'ball'); act.t = 0; },
  fed() { if (['still', 'hi', 'pet', 'loaf', 'want', 'roam'].includes(act.name)) begin('dine', 'come'); },
  hungry() { if (!['still', 'want', 'roam'].includes(act.name)) return false; perch = null; begin('dine', yard.food.level ? 'come' : 'beg'); return true; },
  rest() { perch = null; C.auto = 1e9; C.self = false; drop(); ball.b = null; joy = 0; Q.length = 0; begin('nap', 'sleep'); Object.assign(me, { x: C.home.x, z: C.home.z, y: 0, h: C.out, up: 1, lie: 1, asleep: 1, v: 0, turn: 0 }); C.air = null; P.lift = 0; C.t = 9; },
  hi() { begin('hi'); }, do(name, stage) { begin(name, stage); }, play(m) { begin('pet'); joy = 5; Q.push({ m }, { m: 'calm' }); },
  /* the top of its head */
  get crown() { head.getWorldPosition(tmp); return [tmp.x, tmp.y + .50, tmp.z]; },
  /* what a ball bumps into: nothing it is playing with itself */
  get body() { if (Math.abs(me.z) > .8 || me.lie > .5) return null; const s = Math.sin(me.h), u = lerp(-.12, -.12, me.up); return [[me.x + s*u, .55, .46], [me.x + s*lerp(.12, .38, me.up), 1.45, .52]]; },
  at(b) { return b === ball.b && (act.name === 'foot' || act.name === 'ball' && !ball.wait); },
  tick(dt) { if (!(dt > 0)) return; dt0 = dt = Math.max(dt, .002); pet.saysFor -= dt; if (pet.saysFor <= 0) pet.says = ''; for (const l of [...later]) if ((l[0] -= dt) <= 0) { later.splice(later.indexOf(l), 1); l[1](); } readBall(); tick(dt); },
  /* size of a point of the screen in the puppy's world, for hair thinner than that */
  fineness(unit) { PX.value = 1/unit/13; const t = clamp(.00125*unit*1.8, .10, 1); if (Math.abs(t - THIN.at) > .01) { THIN.at = t; THIN.value = t < .9 ? .9 : 0; for (const h of coatHair) h.geometry.instanceCount = Math.round(h.userData.full*Math.min(1, t*(h.userData.ear ? 2.6 : 1.25)*.46/dense)); } },
};
let dt0 = .016;

/* a jump the way a dog does it: it gathers, the front lifts while the back paws are still pushing, the body stretches out,
   the front paws touch down first with the rump still in the air, and then the back paws come down under it.
   the front end and the back end each fly their own arc, the back a moment behind; the trunk lies between them */
const LAG = .15, GATHER = .22, SETTLE = .26, PUSH = .07, SOLE = { f: .20, h: -.46 };
//  back leg: thigh, knee, foot | front leg: shoulder, elbow, paw | how long the trunk is. thigh and shoulder are angles to the ground
const moves = (T, g) => [
  [-g,           0, 0, 0,             0, 0, 0,             1],
  [-g*.22,       -.92, 1.62, -.70,    -.40, .78, -.38,     .93],     // gathers itself
  [LAG*.5,       -.22, .95, -.35,     -.45, 1.15, .45,     1.03],    // front paws off the ground, back legs push
  [LAG + .03,    .62, .10, .25,       -.60, 1.25, .60,     1.17],    // back legs straight out behind: stretched
  [T*.55,        .70, .45, .35,       -.85, .75, .35,      1.12],
  [T*.84,        .30, .85, .30,       -.74, .10, -.02,     1.09],    // front legs reach for the landing
  [T,            .10, 1.00, .25,      -.50, .04, .12,      1.04],    // front paws touch
  [T + LAG*.55,  -.25, .80, .00,      -.34, .70, -.34,     .95],     // the shoulders take the weight, the back legs swing under
  [T + LAG,      -.42, .62, -.20,     -.44, .92, -.46,     .92],     // back paws touch
  [T + LAG + .07, -.74, 1.36, -.60,   -.34, .68, -.33,     .94],
  [T + LAG + SETTLE, 0, 0, 0,         0, 0, 0,             1],
];
const pose = new Float32Array(7);
function poseAt(K, t) {                                          // a smooth curve through the key poses, with no overshoot
  let n = 0; while (n < K.length - 2 && t > K[n + 1][0]) n++;
  const a = K[n], b = K[n + 1], p = K[n - 1], q = K[n + 2], h = b[0] - a[0], u = clamp((t - a[0])/h), u2 = u*u, u3 = u2*u;
  for (let i = 1; i < 8; i++) {
    const d = (b[i] - a[i])/h, d0 = p ? (a[i] - p[i])/(a[0] - p[0]) : 0, d1 = q ? (q[i] - b[i])/(q[0] - b[0]) : 0;
    const m0 = p && d0*d > 0 ? 2*d0*d/(d0 + d) : 0, m1 = q && d1*d > 0 ? 2*d1*d/(d1 + d) : 0;
    pose[i - 1] = (2*u3 - 3*u2 + 1)*a[i] + (u3 - 2*u2 + u)*h*m0 + (3*u2 - 2*u3)*b[i] + (u3 - u2)*h*m1;
  }
}
function leapTo(p, over, gather = GATHER) {
  const g = 20, top = Math.max(me.y, p.y) + over, vy = Math.sqrt(2*g*(top - me.y)), dur = vy/g + Math.sqrt(2*(top - p.y)/g), dx = p.x - me.x, dz = p.z - me.z, D = Math.hypot(dx, dz) || 1e-3;
  C.air = { t: -gather, gather, dur, T: dur + PUSH/2, g, vy, x: me.x, y: me.y, z: me.z, dx: dx/D, dz: dz/D, D, to: p.clone(), keys: moves(dur + PUSH/2, gather), th: 0, s: 0, h: 0, off: null };
  route(C.air);
}
const endF = [0, 0], endH = [0, 0];                              // the push builds up over a moment
const endAt = (a, t, out) => { t = t <= 0 ? 0 : t < PUSH ? t*t/(2*PUSH) : t - PUSH/2; const T = a.dur, k = Math.min(1, t/T); t = k*T; out[0] = a.D*k; out[1] = k >= 1 ? a.to.y : a.y + a.vy*t - a.g*t*t/2; return out; };
/* the way the trunk will go, worked out before it leaves and rounded into one flowing curve: how far along, how high, how tilted.
   the legs then bend to suit the trunk, never the other way round, so nothing shakes */
const RATE = 240, dipTo = (t, a, b, c) => ss(a, b, t)*ss(c, b, t);
function route(a) {
  const { T, gather: g } = a, N = Math.ceil((g + T + LAG + SETTLE)*RATE) + 1, raw = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  for (let n = 0; n < N; n++) {
    const t = n/RATE - g, f = endAt(a, t, endF), h = endAt(a, t - LAG, endH);
    const front = f[1] - .045*dipTo(t, -g, -g*.25, .05) - .10*dipTo(t, T - .01, T + .09, T + LAG + .13), back = h[1] - .15*dipTo(t, -g, -g*.15, LAG) - .09*dipTo(t, T + LAG - .02, T + LAG + .06, T + LAG + .18);
    raw[0][n] = (f[0] + h[0])/2; raw[1][n] = (front + back)/2; raw[2][n] = clamp(Math.atan2(front - back, f[0] - h[0] + SOLE.f - SOLE.h), -.62, .72);
  }
  const W = Math.round(.12*RATE), k = Array.from({ length: 2*W + 1 }, (_, i) => Math.exp(-(((i - W)/RATE/.042)**2)/2)), sum = k.reduce((x, y) => x + y);
  a.way = raw.map(v => v.map((_, n) => { let q = 0; for (let i = -W; i <= W; i++) q += k[i + W]*v[clamp(n + i, 0, N - 1)]; return q/sum; }));
}
const onWay = (v, a) => { const n = clamp((a.t + a.gather)*RATE, 0, v.length - 1), i = Math.min(n | 0, v.length - 2); return lerp(v[i], v[i + 1], n - i); };
function flying(dt) {
  const a = C.air; if (!a) return; a.t += dt; me.v = 0;
  endAt(a, a.t, endF); endAt(a, a.t - LAG, endH); poseAt(a.keys, a.t);
  a.s = onWay(a.way[0], a); a.h = onWay(a.way[1], a); a.th = onWay(a.way[2], a);
  me.x = a.x + a.dx*a.s; me.z = a.z + a.dz*a.s; me.y = a.h;
  if (a.t >= a.T + LAG + SETTLE) { me.x = a.to.x; me.z = a.to.z; me.y = a.to.y; C.air = null; }
}
/* the trunk rides its curve; a paw that is on the ground stays exactly there, and its knee and hip bend by whatever that takes */
function plant() {
  const a = C.air; if (!a) return;
  const c = Math.cos(a.th), q = Math.sin(a.th), mid = -.13, tall = .60, S = legsG.scale;
  const s = a.s + mid - (-tall*q + mid*c), y = a.h + tall - (tall*c + mid*q);              // it tilts about its own middle
  for (const L of legs) {
    const t = a.t, on = L.hind ? Math.max(ss(LAG + .09, LAG + .01, t), ss(a.T + LAG - .07, a.T + LAG + .01, t)) : Math.max(ss(.09, .01, t), ss(a.T - .07, a.T + .01, t));
    if (on) {
      const end = L.hind ? endH : endF, rest = L.hind ? SOLE.h : SOLE.f, along = end[0] + rest + (L.ankle.z - rest) - s, up = end[1] + L.ankle.y - y;      // the ankle over its paw, then as the trunk sees it
      const py = (up*c - along*q)/S.y - L.root.position.y, pz = (up*q + along*c)/S.z - L.root.position.z, ay = L.knee.y - L.pivot.y, az = L.knee.z - L.pivot.z, by = L.ankle.y - L.knee.y, bz = L.ankle.z - L.knee.z;
      const l1 = Math.hypot(ay, az), l2 = Math.hypot(by, bz), d = clamp(Math.hypot(py, pz), .12, (l1 + l2)*.9995), aim = Math.atan2(-pz, -py);
      const hip = aim - Math.acos(clamp((l1*l1 + d*d - l2*l2)/(2*l1*d), -1, 1)) - Math.atan2(-az, -ay), low = aim + Math.acos(clamp((l2*l2 + d*d - l1*l1)/(2*l2*d), -1, 1)) - Math.atan2(-bz, -by);
      L.rx = lerp(L.rx, hip, on); L.bendA = lerp(L.bendA, low - hip, on); L.bendB = lerp(L.bendB, a.th - low, on);
      L.root.rotation.x = L.rx; L.kneeN.rotation.x = L.bendA; L.foot.rotation.x = L.bendB;
      for (const m of L.furs) { const u = m.material.uniforms; u.uBendA.value.z = L.bendA; u.uBendB.value.z = L.bendB; }
    }
  }
  tmp.set(a.x + a.dx*s, y, a.z + a.dz*s);
  if (!a.off) { a.off = a.jolt ? a.jolt.clone().sub(tmp) : V(); a.offT = a.t; }
  pup.position.copy(tmp).addScaledVector(a.off, ss(.22, 0, a.t - a.offT)); pup.rotation.x = -a.th - (a.tilt || 0)*ss(.22, 0, a.t - a.offT);
}
const swell = (t, a, b, c, d) => smooth5((t - a)/(b - a))*(1 - smooth5((t - c)/(d - c))), upTo = (t, a, b) => smooth5((t - a)/(b - a)), arc = (t, a, b) => t <= a || t >= b ? 0 : Math.sin((t - a)/(b - a)*Math.PI)**2;
const SHAKE = 6.75, STRETCHED = 9.0;
function stretching(t, dt) {
  // down into the bow: one paw goes out, then the other, and the chest sinks after them
  S.paw[0] = upTo(t, .50, .95); S.paw[1] = upTo(t, .85, 1.30);
  S.bow = swell(t, .25, 1.60, 3.05, 4.05);
  S.yawn = swell(t, 1.55, 2.15, 2.65, 3.05); S.shut = Math.max(swell(t, 1.45, 1.70, 2.90, 3.15), swell(t, 4.05, 4.30, 4.95, 5.2), swell(t, SHAKE - .16, SHAKE, SHAKE + 1.35, SHAKE + 1.55));
  // and on through it, without a stop: forward and up
  S.fwd = upTo(t, 3.10, 4.30); S.back = swell(t, 3.35, 4.40, 5.15, 6.0);
  S.hind[0] = upTo(t, 5.10, 5.52); S.hind[1] = upTo(t, 5.46, 5.90);
  S.lift[0] = arc(t, .50, .95)*.06; S.lift[1] = arc(t, .85, 1.30)*.06; S.lift[2] = arc(t, 5.10, 5.52)*.05; S.lift[3] = arc(t, 5.46, 5.90)*.05;
  S.tremor = Math.sin(t*43)*(swell(t, 1.7, 2.0, 2.5, 2.8) + swell(t, 4.2, 4.5, 4.9, 5.2));
  S.nod = .20*swell(t, .1, .8, 1.3, 1.9) - .42*swell(t, 1.45, 2.15, 2.6, 3.2) + .10*swell(t, 2.9, 3.3, 3.5, 4.0) - .34*swell(t, 3.6, 4.4, 5.1, 5.8) + .16*swell(t, SHAKE - .35, SHAKE, SHAKE + 1.2, SHAKE + 1.8);
  // it has moved up by the length of its reach: from here on that is where it stands
  if (t > 6.05 && !act.step) { act.step = 1; me.x += Math.sin(me.h)*STRETCH; me.z += Math.cos(me.h)*STRETCH; }
  if (act.step) { S.fwd = S.paw[0] = S.paw[1] = S.hind[0] = S.hind[1] = 0; }
  // the shake: each part starts and stops a little after the one before it
  const u = t - SHAKE, run = d => upTo(u - d, 0, .22)*(1 - ss(.75, 1.45, u - d))**1.3;
  S.brace = swell(u, -.35, .05, 1.35, 1.9); S.shake = run(0); S.ph += dt*lerp(24, 37, S.shake);
  S.roll = Math.sin(S.ph)*.44*run(0); S.twF = Math.sin(S.ph - 1.0)*.40*run(.10); S.twB = Math.sin(S.ph - 1.9)*.20*run(.22); S.twT = Math.sin(S.ph - 2.8)*.75*run(.34);
  wantChomp = .80*S.yawn;
}
/* the paws keep their place on the floor while the trunk stretches over them; hip and knee bend by whatever that takes */
function limber() {
  if (!S.on) return;
  legs.forEach((L, i) => {
    const step = L.hind ? S.hind[i - 2] : S.paw[i], drag = L.hind ? S.fwd*(1 - step)*(act.step ? 0 : 1) : 0;                         // a trailing hind foot rolls over onto its toes
    const ang = drag*1.10, y = L.ankle.y + S.lift[i] + drag*.075, z = L.ankle.z + step*STRETCH + drag*.03, side = L.ankle.x + L.s*.045*S.brace - L.root.position.x - (L.ankle.x - L.pivot.x), drop = y - L.root.position.y, py = -Math.hypot(drop, side), pz = z - L.root.position.z;
    const ay = L.knee.y - L.pivot.y, az = L.knee.z - L.pivot.z, by = L.ankle.y - L.knee.y, bz = L.ankle.z - L.knee.z, l1 = Math.hypot(ay, az), l2 = Math.hypot(by, bz), far = Math.hypot(py, pz), d = clamp(far, .12, (l1 + l2)*.9995), aim = Math.atan2(-pz, -py);
    S.miss = Math.max(S.miss || 0, far - d);
    const hip = aim - Math.acos(clamp((l1*l1 + d*d - l2*l2)/(2*l1*d), -1, 1)) - Math.atan2(-az, -ay), low = aim + Math.acos(clamp((l2*l2 + d*d - l1*l1)/(2*l2*d), -1, 1)) - Math.atan2(-bz, -by);
    L.rx = lerp(L.rx, hip, S.on); L.bendA = lerp(L.bendA, low - hip, S.on); L.bendB = lerp(L.bendB, ang - low, S.on);
    L.root.rotation.x = L.rx; L.root.rotation.z = lerp(L.root.rotation.z, Math.atan2(side, -drop), S.on); L.kneeN.rotation.x = L.bendA; L.foot.rotation.x = L.bendB;
    for (const m of L.furs) { const u = m.material.uniforms; u.uBendA.value.z = L.bendA; u.uBendB.value.z = L.bendB; }
  });
}
/* the same bend as in the shader, for what hangs on the shoulders */
function arch() {
  const b = S.bow*.74 + S.back*.40 + S.tremor*.006, a = S.twF, u = torso.material.uniforms.uSpine.value.set(b, a); chest.matrix.identity();
  if (u.x || u.y) { const f = Math.abs(b) < .001 ? .001 : b, k = f/.62; chest.matrix.makeTranslation(0, .66 + (1 - Math.cos(f))/k, -.50 + Math.sin(f)/k).multiply(tm.makeRotationX(-f)).multiply(tm.makeRotationZ(a)).multiply(tm.makeTranslation(0, -.66, -.12)); }
  chestM.multiplyMatrices(bodyG.matrix, chest.matrix);
}
/* the bowls are solid for its head: every spot on the chin, cheeks and jaw is kept on top of rim, wall and floor */
const chins = (() => {
  const grab = (m, cell, keep) => { m.updateMatrix(); const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, seen = new Set(), out = []; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), k = v.toArray().map(q => Math.round(q/cell)).join(); if (seen.has(k) || !keep(v)) continue; seen.add(k); out.push(v.addScaledVector(tmp.fromBufferAttribute(n, i), .012).applyMatrix4(m.matrix)); } return out; };
  return { skull: [...grab(furred.find(m => m.parent === head), .09, v => v.z > .05), noseAt.clone().add(V(0, .012, .06))], face: grab(furred.find(m => m.parent === head), .06, v => v.y < .16 && v.z > -.35), jaw: grab(furred.find(m => m.parent === mouth), .04, () => true) };
})();
const hill = r => r < BOWL.r0 - .03 ? BOWL.low : r < BOWL.in ? lerp(BOWL.low, BOWL.rim, clamp((r - BOWL.r0 + .03)/(BOWL.in - BOWL.r0 + .03))) : r < BOWL.out ? BOWL.rim : r < BOWL.foot ? lerp(BOWL.rim, 0, (r - BOWL.out)/(BOWL.foot - BOWL.out)) : 0, cp = V(), jm = new THREE.Matrix4();
function sunk() {                                                 // how deep the head would be inside a bowl
  let deep = 0; const test = (list, m) => { for (const v of list) { cp.copy(v).applyMatrix4(m); if (cp.y > BOWL.rim + .01) continue; for (const p of [E.food, E.water]) { const r = Math.hypot(cp.x - p.x, cp.z - p.z); if (r < BOWL.foot) deep = Math.max(deep, hill(r) + .008 - cp.y); } } };
  test(chins.face, head.matrixWorld); test(chins.jaw, jm.copy(head.matrixWorld).multiply(jaw.matrix).multiply(mouth.matrix)); return deep;
}
function restOnBowl(dt) {
  if (!E.on || me.dip < .05) { E.push = 0; return; }
  E.push = Math.max(0, E.push - dt*.35); neck.position.y += E.push; head.updateWorldMatrix(true, false); jaw.updateMatrix(); mouth.updateMatrix();
  const d = sunk(); if (d > 0) { E.push += d; neck.position.y += d; }
}
/* brings its mouth to the water: small steps and the neck do the reaching */
function reachFor(p, y, dt) {
  E.fore = ease(E.fore, 0, 6, dt); const e = wrap(Math.atan2(p.x - me.x, p.z - me.z) - me.h); me.wantTurn = clamp(e*5, -3.4, 3.4); if (Math.abs(e) > .30) { me.wantDip = .10; E.trim = 0; return 9; }
  if (!(E.push > .004 && bite.y > y)) E.trim = clamp(E.trim + (bite.y - y)*dt*2.4*ss(.4, .8, me.dip), -.35, .35); me.wantDip = clamp((UP.y - y)/(UP.y - LOW.y) - .20*E.nose + E.trim, 0, 1.2);
  const sx = Math.sin(me.h), cz = Math.cos(me.h), dx = p.x - me.x, dz = p.z - me.z, ahead = dx*sx + dz*cz - ((bite.x - me.x)*sx + (bite.z - me.z)*cz), aside = dx*cz - dz*sx;
  if (me.dip > .35 && Math.abs(ahead) > .045 || ahead > .3) me.wantV = clamp(ahead*4, -.55, .9); me.gaze = 1; me.gazeX = clamp(aside*2.6, -.42, .42); me.gazeY = -.4;
  return Math.hypot(ahead, bite.y - y);
}
/* walks up to a bowl and plants its paws: backs off first when it has to turn */
function stepUp(p, dt) {
  me.wantUp = 1; me.wantDip = .10; const d = Math.hypot(p.x - me.x, p.z - me.z), e = wrap(Math.atan2(p.x - me.x, p.z - me.z) - me.h); me.gaze = 1; me.gazeX = clamp(e, -.7, .7); me.gazeY = -.45; E.side = ease(E.side, 0, 5, dt);
  if (Math.abs(e) > .22 && clearOf() < 1.24) { me.wantV = -.75; return false; }
  me.wantTurn = clamp(e*4.5, -2.4, 2.4); if (Math.abs(e) < .3) me.wantV = clamp((d - REACH)*3, -.6, .8);
  return Math.abs(e) < .03 && Math.abs(d - REACH) < .03;
}
/* paws stay where they are, only the neck brings the mouth to that height */
function lower(p, y, dt, hold) {
  me.wantUp = 1; E.y = y; const err = bite.y - y; if (hold && !(E.push > .004 && err > 0)) E.trim = clamp(E.trim + clamp(err, -.08, .08)*dt*2, -.2, .3);
  me.wantDip = clamp((UP.y - y)/(UP.y - LOW.y) - .20*E.nose + E.trim, 0, 1.25); const sx = Math.sin(me.h), cz = Math.cos(me.h), ahead = (p.x - bite.x)*sx + (p.z - bite.z)*cz; if (me.dip > .5) E.fore = clamp(E.fore + clamp(ahead, -.1, .1)*dt*2.2, -.14, .14);
  me.gaze = 1; me.gazeX = E.side; me.gazeY = -.35;
}
function tick(dt) {
  now += dt; shared.uTime.value = now; patAge += dt;
  joy = Math.max(0, joy - dt);
  think(dt); relax(dt); flying(dt); snore(); F.kick += dt;
  E.nose = ease(E.nose, E.on && (E.stage === 'drink' && act.step === 2 || E.stage === 'eat' && act.step === 1) ? 1 : 0, 3.2, dt); E.shown = ease(E.shown, E.sad, 5, dt); [E.food, E.water].forEach((p, i) => bowlU.value[i].set(p.x, p.z, 0, E.on ? 1 : 0));

  // legs under it first, then off it goes
  me.up = clamp(me.up + clamp((me.wantUp ? 1.02 : -.02) - me.up, -dt*2.6, dt*3.6));
  me.lie = ease(me.lie, me.wantLie, me.wantLie ? 3.2 : 4.5, dt); me.asleep = ease(me.asleep, me.wantSleep, me.wantSleep ? 2.2 : 5, dt);
  const up = ss(0, 1, me.up), go = ss(.55, .95, me.up)*ss(.35, .08, me.lie)*(C.air ? 0 : 1), lie = ss(0, 1, me.lie), jump = C.air;
  me.v = ease(me.v, me.wantV*go, me.wantV > me.v ? 4.5 : 8, dt); me.turn = ease(me.turn, C.air ? 0 : me.wantTurn*Math.max(go, act.name === 'hi' ? 1 : .4*(1 - lie)), 12, dt);
  me.rise = ease(me.rise, me.wantRear, 5, dt); me.rear = Math.max(me.rise, P.lift); me.sky = ease(me.sky, me.wantSky, 7, dt); me.wave = ease(me.wave, me.wantWave, 9, dt); me.face = ease(me.face, me.wantFace, 5, dt); me.wavePhase = me.wave > .02 ? me.wavePhase + dt*11 : 0;
  me.h = wrap(me.h + me.turn*dt); me.x = clamp(me.x + Math.sin(me.h)*me.v*dt, -yard.half + .4, yard.half - .4); me.z += Math.cos(me.h)*me.v*dt;
  me.reach = Math.max(0, (me.reach || 0) - dt); if (!me.reach && (act.name === 'foot' || act.name === 'ball' || act.name === 'pet')) { const g = yard.goal, deep = (me.x - g.x)*g.F; if (deep > 0 && deep < 1.6 && Math.abs(me.z) < 1.1) me.x -= g.F*Math.min(deep, dt*4.5); }          // the net gives, and gently pushes it back out
  { const c = Math.cos(me.h), lim = .66 - .22 - .40*Math.max(0, c) - .10*Math.abs(Math.sin(me.h)) - .30*me.bow*Math.max(0, c); if (me.z > lim) me.z -= Math.min(me.z - lim, dt*6); }          // the front of the floor: its paws stay on the base line
  if (me.nudge > 0) { me.nudge -= dt; me.wantDip = Math.max(me.wantDip, .66); }
  me.dip = ease(me.dip, me.wantDip, 11, dt); me.curl = ease(me.curl, me.wantCurl || clamp(me.turn*.05, -.3, .3)*up, 7, dt);
  me.pace = ease(me.pace || 0, me.side || 0, 10, dt); me.side = 0; const speed = Math.max(Math.abs(me.v), me.pace), stride = Math.max(ss(0, 1.5, speed), up*clamp(Math.abs(me.turn)*.09, 0, .4)), gallop = ss(1.9, 3, speed);
  me.gait += dt*(6.5 + speed*3.1)*(me.v < -.05 || me.back ? -1 : 1)*ss(0, .1, stride); me.back = false;
  happy = ease(happy, joy > 0 ? Math.max(ss(2, 1.5, patAge), ss(.55, .85, Math.sin(now*1.25))*ss(.4, 1, joy)) : 0, 9, dt); if (me.grin) happy = Math.max(happy, ease(happy, 1, 12, dt));

  // follow the pointer, otherwise glance around
  const tx = Math.sin(now*.5)*.3*amp, ty = Math.sin(now*.37)*.12*amp;
  const k = 1 - Math.exp(-dt*5); look.x += (tx - look.x)*k; look.y += (ty - look.y)*k;

  // hop with squash and stretch
  let y = 0, sq = 0;
  const jig = P.jig, wag = Math.sin(P.ph)*P.wig*amp;
  const bounce = Math.abs(Math.sin(now*7.5))*.045*jig*up;
  const g1 = me.gait, leap = Math.max(0, Math.sin(g1 + 2.4))*.10*gallop*stride + Math.abs(Math.sin(g1))*.022*(1 - gallop)*stride;
  y = bounce*amp + leap + me.y; sq = P.sq*amp;
  const breath = lerp(Math.sin(now*3.2)*.008, Math.sin(now*1.9)*.020, me.asleep);
  pup.position.set(me.x, y, me.z); pup.rotation.set(0, me.h, 0, 'YXZ');

  excite += (Math.max(me.glee, joy > 0 && !lie ? .8 : 0) - excite)*(1 - Math.exp(-dt*(me.glee > excite ? 10 : .9)));       // the joy takes its time to fade

  // trunk: pitches with the gallop, bows to reach the floor, sits up on its haunches to wave; the tail wags on its own
  const pitch = (Math.sin(g1 + 1.1)*.12*gallop*stride + me.dip*.36 + clamp(me.wantV - me.v, -2, 2)*-.03*up);
  bodyG.scale.set(1 - sq*.6 + breath, 1 + sq + breath*.6, 1 - sq*.6 + breath); legsG.scale.copy(bodyG.scale); if (jump) bodyG.scale.z *= pose[6];
  const kick = F.kick < .62 ? ss(0, .1, F.kick)*ss(.62, .36, F.kick) : 0;
  bodyG.rotation.set(pitch - me.rear*.50 - me.sky*.13 - kick*.12 + S.bow*.96 - S.back*.10 + S.tremor*.004, Math.sin(now*6)*.035*jig*amp + Math.sin(g1)*.045*(1 - gallop)*stride - wag*.035, -me.turn*speed*.028*up + S.twB + Math.cos(g1)*.040*(1 - gallop)*stride + Math.sin(P.ph + .5)*.050*P.wig + me.sway);          // it leans into a bend, its hips roll with every step
  bodyG.position.set(0, 0, 0); tmp.set(0, lerp(.55, .30, me.rear), -.42); tmp2.copy(tmp).applyEuler(bodyG.rotation).sub(tmp); bodyG.position.copy(tmp2).negate(); bodyG.position.y -= lie*LOWER; bodyG.position.y += S.bow*.02 - S.back*.195 - S.brace*.080; bodyG.position.z += S.fwd*STRETCH - S.bow*.03; bodyG.updateMatrix(); arch();
  for (const m of [torso, ...legs.flatMap(L => L.furs)]) { const u = m.material.uniforms; u.uMorph.value = m === torso ? up : m.userData.leg.morph; }
  const curl0 = me.curl; me.curl += wag*.46; torso.material.uniforms.uCurl.value = me.curl;
  collar.position.lerpVectors(COLLAR[0], COLLAR[1], up); collar.rotation.x = lerp(.35, .52, up) + me.rear*.10;
  tail.position.set(me.curl*.42, lerp(.4, .74, up), lerp(-.68, -.70, up)); tail.rotation.set(lerp(-1.4, -.72, up) + excite*.12*up + me.rear*.62, -me.curl*1.1, 0); tail.position.y += me.rear*.16; tail.rotation.x -= lie*1.05; tail.rotation.y += lie*.55; tail.position.y -= lie*.08; tail.rotation.x -= S.back*.45; tail.rotation.y += S.twT;

  // legs
  const wave = ss(0, 1, me.wave), sway = Math.sin(me.wavePhase);
  legs.forEach((L, i) => {
    const front = !L.hind, p = L.pivot;
    let ph = g1 + (front ? (i ? lerp(Math.PI, .75, gallop) : 0) : (i === 2 ? lerp(Math.PI, Math.PI - .2, gallop) : lerp(0, Math.PI + .5, gallop)));
    const sweep = lerp(.42, front ? .78 : .72, gallop)*stride, flex = Math.max(0, -Math.sin(ph))*stride;
    L.morph = up; L.rx = -Math.cos(ph)*sweep*up + (front ? -.05 : .05)*gallop; L.rz = 0; L.dy = 0; L.ry = 0;
    L.bendA = flex*(front ? .75 : .85)*up; L.bendB = flex*(front ? .55 : .35)*up;
    // happy feet
    const tap = Math.max(0, Math.sin(now*15 + (i % 2)*Math.PI + (front ? 0 : 1.6)))*jig*amp;
    if (front || up > .5) { L.rx -= tap*(front ? .30 : .16); L.dy += tap*.055; L.bendA += tap*.5*up; }
    // reaching forward in a bow
    if (front) { L.rx -= me.dip*(E.on ? .06 : .55); L.bendA += me.dip*.25; }
    if (front && me.rear > .002) {                               // paws off the floor, folded in front of the chest
      L.morph = Math.max(up, ss(0, .7, me.rear)); L.rx = lerp(L.rx, -.95, me.rear); L.rz = -L.s*.10*me.rear;
      L.bendA = lerp(L.bendA, .10, me.rear); L.bendB = lerp(L.bendB, .85, me.rear); L.rx += Math.sin(now*10 + i*Math.PI)*.30*P.paddle; L.bendA += (Math.sin(now*10 + i*Math.PI + 1)*.5 + .5)*.45*P.paddle;
    }
    if (kick && front && i === F.leg) {                          // draws the paw back, then swings it through the ball
      const back = ss(0, .13, F.kick)*ss(.24, .15, F.kick), through = ss(.14, .22, F.kick)*ss(.62, .34, F.kick);
      L.rx = lerp(L.rx, .85*back - 1.25*through, Math.max(back, through)); L.bendA = lerp(L.bendA, .9*back, Math.max(back, through)); L.bendB = lerp(L.bendB, -.25*through, Math.max(back, through)); L.rz = -L.s*.16*through; L.dy += .05*Math.max(back, through);
    }
    if (jump) {                                                  // the pose for this moment of the jump; the legs keep their angle to the ground as the trunk tilts
      const o = front ? 3 : 0, side = L.s*.03*ss(.1, .5, pose[o + 1]);
      L.rx = clamp(pose[o] + jump.th*.9, -1.4, 1.15); L.bendA = pose[o + 1]; L.bendB = pose[o + 2]; L.rz = front ? 0 : side; L.dy = 0;
    }
    if (lie > .002) {                                            // front paws out in front, back legs folded under
      if (front) { L.rx = lerp(L.rx, -1.42, lie); L.rz = lerp(L.rz, -L.s*.04, lie); L.bendA = lerp(L.bendA, 0, lie); L.bendB = lerp(L.bendB, .10, lie); L.dy -= .50*lie; L.dz = .02*lie; }
      else { L.morph = lerp(L.morph, 0, lie); L.dy -= .05*lie; }
    }
    if (front && i === 0 && wave) {                              // the raised paw
      L.rx = lerp(L.rx, -2.45, wave); L.rz = lerp(L.rz, .62 + sway*.17, wave);
      L.bendA = lerp(L.bendA, -.06, wave); L.bendB = lerp(L.bendB, .10, wave); L.dy += .09*wave; L.dx = -.055*wave; L.dz = .035*wave;
    } else { L.dx = 0; if (!lie || !front) L.dz = 0; }
    // the hip or shoulder rides on the trunk, the paw stays on the floor
    tmp.copy(p).applyMatrix4(front ? chestM : bodyG.matrix); const zc = Math.min(p.z + .05, 0), side = me.curl*zc*zc; if (L.hind && P.wig > .01) L.rz -= Math.asin(clamp(wag*.46*zc*zc/.60, -.4, .4));          // the hips swing, the paws stay
    L.root.position.set(lerp(p.x, tmp.x, up) + side + L.dx, lerp(p.y, tmp.y, Math.max(S.on, front ? me.rear : 0)) + L.dy, lerp(p.z, tmp.z, Math.max(up, front ? me.rear : 0)) + L.dz); L.root.rotation.set(L.rx, L.hind ? -Math.atan(2*me.curl*-zc) : 0, L.rz);
    if (i === 0) {                                               // where the shoulder is, and which way it reaches, as the trunk sees it
      const u = torso.material.uniforms, dir = u.uReach.value.set(0, -1, 0).applyEuler(L.root.rotation).applyQuaternion(tq.setFromEuler(bodyG.rotation).invert());
      tmp2.copy(L.root.position).applyMatrix4(tm.copy(bodyG.matrix).invert()).addScaledVector(dir, .10); tmp2.y -= .03;
      u.uArm.value.set(tmp2.x, tmp2.y, tmp2.z, wave); dir.multiplyScalar(.17);
    }
    L.kneeN.rotation.x = L.bendA; L.foot.rotation.x = L.bendB;
    for (const m of L.furs) { const u = m.material.uniforms; u.uMorph.value = L.morph; u.uBendA.value.set(L.knee.y, L.knee.z, L.bendA, .09); u.uBendB.value.set(L.ankle.y, L.ankle.z, L.bendB, .05); }
    for (const q of L.extras) q.m.position.lerpVectors(q.a, q.b, L.morph);
    occ[3 + i].p.lerpVectors(L.sit, L.up, L.morph).sub(p); occ[3 + i].r = L.hind ? lerp(.27, .15, L.morph) : .13;
  });
  plant(); limber();
  occ[1].p.set(0, lerp(.72, .66, up), lerp(.1, .06, up)); occ[2].p.set(0, lerp(.42, .66, up), lerp(-.36, -.40, up)); occ[1].r = lerp(.36, .32, up); occ[2].r = lerp(.4, .30, up);

  // head: turned to you, to the ball, or where it is going
  neck.position.lerpVectors(NECK[0], NECK[1], up).applyMatrix4(chestM); neck.position.y += me.rear*.10 - me.dip*.27 + poke()*.11; neck.position.z += me.dip*(.05 + E.nose*(.04 + E.fore)) + lie*.06; neck.position.y -= lie*HEADLOW;
  const az = wrap(-me.h), toYou = Math.abs(az) > 2.1 ? 0 : clamp(az*.92, -.95, .95), busy = ss(.3, 1.2, speed);
  let want = lerp(toYou, clamp(me.turn*.16, -.6, .6), busy), nodTo = -look.y*.2*(1 - busy) + .01 - happy*.1;
  if (me.wantCurl) { want = Math.sign(me.wantCurl)*.95; nodTo = .12; }          // the head goes first
  if (me.gaze) { want = me.gazeX; nodTo = clamp(-me.gazeY*.8, -.5, .45); }
  nodTo = lerp(nodTo, -.17, me.face);   // eye to eye
  facing = ease(facing, want, busy || me.gaze ? 9 : 4, dt); nod = ease(nod, nodTo, 9, dt);
  const tilt = (.09 + Math.sin(now*.8)*.035*amp)*(1 - busy)*(1 - me.gaze*.4) + jig*.6*Math.sin(now*7)*.05*amp + wave*.06 + me.tilt - me.sway*1.2;
  neck.rotation.order = 'YXZ'; const doze = me.asleep;
  neck.rotation.set(lerp(lerp(lerp(nod, SKY, me.sky), lerp(.78, 1.12, E.nose), me.dip), .30 + Math.sin(now*1.9)*.012, doze) - Math.sin(g1 + .6)*.05*stride - pitch*.4*(1 - me.dip) + (jump ? jump.th*.62 : 0), (facing + look.x*.3*(1 - busy)*(1 - me.gaze)*(1 - me.face))*(1 - me.dip*.6)*(1 - doze*.3) + wag*.05, (tilt - look.x*.06*(1 - me.gaze)*(1 - me.face))*(1 - me.dip) + doze*.10);
  neck.rotation.x += S.nod; if (S.shake) { neck.rotation.z += S.roll; neck.rotation.y += Math.cos(S.ph)*.10*S.shake; neck.position.x += Math.sin(S.roll)*.26; }      // it rolls about its own middle, not about the throat
  restOnBowl(dt);
  // the neck and the collar follow the head's nod and tilt; its turn to the side slides over them
  const tuck = ss(lerp(.04, -.34, up), lerp(.46, .26, up), -neck.rotation.x);                         // how far the chin is lifted off the throat, whatever lifted it
  tq.setFromEuler(neck.rotation); neckTwist.set(0, tq.y, 0, tq.w).normalize(); tq.multiply(neckTwist.invert());
  tmp.lerpVectors(NECK[0], NECK[1], up); tmp2.lerpVectors(COLLAR[0], COLLAR[1], up); const nu = torso.material.uniforms, nm = nu.uNeck.value;
  nm.makeRotationFromQuaternion(tq).setPosition(neck.position).multiply(tm.makeTranslation(-tmp.x, -tmp.y, -tmp.z)).premultiply(tm.copy(chestM).invert());
  nu.uNeckAt.value.set(tmp2.x, tmp2.y, tmp2.z, 1); nu.uNeckUp.value.set(lerp(1, .86, up), lerp(.36, .5, up), 0).normalize().setZ(tuck);
  tmp.copy(tmp2).applyMatrix4(nm); collar.position.copy(tmp2).lerp(tmp, .5); collar.position.z -= tuck*.045; skull.material.uniforms.uDrape.value = lerp(.36, 1, ss(.1, .7, tuck)); collar.scale.set(1 - tuck*.17, 1, 1 - tuck*.07);
  collar.rotation.set(lerp(.35, .52, up), 0, 0); tq.setFromRotationMatrix(tm.extractRotation(nm)); collar.quaternion.premultiply(neckTwist.identity().slerp(tq, .5));

  // spring-driven ears and trailing fur
  const spin = wrap(neck.rotation.y + me.h - py), vyaw = clamp(spin/dt + S.shake*Math.cos(S.ph - .5)*14, -14, 14), vup = clamp((y - pr)/dt, -4, 4); py = neck.rotation.y + me.h; pr = y;
  for (const e of ears) {
    const rest = .26 - E.shown*.13 + happy*.12 + S.shake*.62 + clamp(-vup*.22, -.3, .55) + busy*.12;
    e.v += ((rest - e.a)*130 - e.v*11)*dt - e.s*vyaw*dt*2; e.a += e.v*dt;
    e.pivot.rotation.z = e.s*e.a; e.pivot.rotation.x = busy*(.32 + Math.sin(g1 + 1)*.10) - me.dip*(E.on ? .80 : .75) + me.sky*.7;
  }
  vx += ((-vyaw*.22 - swingX)*90 - vx*9)*dt; swingX += vx*dt;
  vy += ((-vup*.3 - swingY)*90 - vy*9)*dt; swingY += vy*dt;
  const wind = -clamp(me.v*.13, -.2, .5);
  for (const m of furred) m.material.uniforms.uSwing.value.set(m.userData.head ? clamp(swingX, -.5, .5) : m === torso ? -Math.cos(S.ph - 1.4)*.42*S.shake : 0, clamp(swingY, -.5, .5), wind);
  lockMat.uniforms.uSwing.value.set(clamp(swingX, -.5, .5), clamp(swingY, -.5, .5), wind);

  // tail: lazy little swishes at rest, a fast, wide, whole-bottom wag when it is thrilled
  const mood = clamp(.45 + .4*Math.sin(now*.55) + .3*Math.sin(now*1.27 + 1));
  tailPhase += dt*lerp(lerp(2.6 + 1.6*mood, calm ? 6 : 23, Math.min(1, excite*1.15)), 12.5 + 5*Math.sin(P.ph - .7 - tailPhase), P.wig);          // when the hips swing, tail and hips go together
  const size = lerp(.07 + .17*mood, .64 + .07*Math.sin(now*2.3), excite)*(calm ? .4 : 1);
  const tu = tail.userData.fur.material.uniforms;
  tu.uWag.value.set(size*(1 - me.asleep*.92), tailPhase % (Math.PI*2));

  // mouth: closed at rest. fun opens it into a pant, which carries on, slows down and settles shut
  const carry = ['mouth', 'pull'].includes(ball.b?.carry), dining = act.name === 'dine';
  // panting comes from running, and only shows once it stands or sits: never in the middle of a spin, a cuddle or nose play
  tired = clamp(tired + dt*(speed > 2.4 ? .24 : C.air || P.lift > .05 ? .15 : speed > 1 ? .02 : -.11)); if (dining || !me.pant || tired < .06 || speed > .6 || me.asleep > .3) puffing = false; else if (tired > .42) puffing = true;
  const effort = puffing ? .30 + .6*tired : .2, wide = carry ? .74 : S.yawn > .01 ? S.yawn : dining ? E.gape : puffing ? 1 : me.wantSmile; heave = ease(heave, puffing ? 1 : 0, 4, dt);
  gape += (wide - gape)*(1 - Math.exp(-dt*(dining || S.yawn > .01 ? 16 : wide > gape ? 8 : 5)));
  pantPhase += dt*lerp(4, 12, effort);
  chomp = ease(chomp, wantChomp, wantChomp > chomp ? 16 : 24, dt); clench = ease(clench, carry ? 1 : 0, 22, dt); if (clench < .02) clench = 0; /*bite*/ gape = Math.max(gape, ss(0, .5, chomp));
  const pant = carry ? 0 : (Math.sin(pantPhase)*.5 + .5)*gape*amp*heave*(1 - chomp);
  mouth.children.forEach(c => { if (c.userData.own) c.visible = false; });
  // the tongue goes in over the first half of the closing; the lips come together over the rest
  const open = ss(0, .8, gape)**.8;
  jaw.rotation.x = lerp(SHUT, .13 + happy*.05*amp, open) + pant*lerp(.05, .09, effort);
  jaw.position.set(0, HINGE.y + LIFT*(1 - open), HINGE.z - .025*(1 - open));
  jaw.rotation.x += chomp*.72; jaw.position.y -= chomp*.036;
  jaw.scale.set(lerp(.9, 1, open), lerp(.9, 1, open), 1);           // the chin tucks in behind the muzzle
  tongue.visible = gape > .4; tongue.position.z = -.07*(1 - ss(.4, .62, gape)); teeth.visible = false;            // teeth only ever sit under the tongue
  roofMesh.visible = rimLip.visible = throat.visible = lining.visible = false; lips(open, chomp, clench*.10);
  seal.material.uniforms.uShow.value = ss(.44, .14, open); seal.visible = open < .44;
  beard.rotation.x = Math.max(jaw.rotation.x, 0) + Math.min(jaw.rotation.x, 0)*.28;   // the beard hangs: it only lifts a little as the mouth shuts
  const o1 = ss(.25, .6, gape), o2 = ss(.55, 1, gape)*(1 - pant*.12)*(1 - chomp);   // slides to the lip first, then rolls over it
  const lk = E.lick, lp = E.lap*(1 - lk), T = tongue.morphTargetInfluences; T[2] = lp; T[3] = lk;
  T[1] = (1 - o1)*(1 - lp - lk); T[0] = o1*(1 - (dining ? 0 : o2))*(1 - lp - lk);
  tag.rotation.z = Math.sin(now*2.1)*.05*amp + clamp(vyaw*.1, -.3, .3);


  if (carry) tongue.visible = false;

  // eyes
  blink -= dt; if (blink < -.16) blink = Math.random() < .2 ? .12 : 1.8 + Math.random()*3;
  const lid = blink < 0 ? Math.abs(blink + .08)/.08 : 1;
  // the lids are either right up or right down: they never hang half way over the eye
  shutter = clamp(shutter + (Math.max(happy, me.asleep, S.shut) > .5 ? dt : -dt)/.13);
  eyeU.uLid.value = Math.max(.02, lid*(1 - smooth5(shutter)*.98)); eyeU.uGlad.value = happy;
  eyeU.uLook.value.set(me.gaze ? 0 : look.x*.8*(1 - busy)*(1 - me.face), me.gaze ? clamp(me.gazeY*.5, -.6, .6) : look.y*.7*(1 - busy)*(1 - me.face));

  tu.uSwing.value.set(-Math.cos(tailPhase)*lerp(.05, .4, excite)*amp, 0, 0); // hair drags behind the swing
  for (const h of hearts) {
    h.t += dt; h.m.visible = h.t < 1.7; if (!h.m.visible) continue;
    const u = h.t/1.7;
    h.m.position.copy(h.from).add(tmp.set(Math.sin(h.t*3 + h.seed)*.09, u*.75, 0));
    h.m.scale.setScalar(h.size*Math.min(1, u*7)*(1 - ss(.65, 1, u)));
    h.m.rotation.set(-.3, 0, 0); h.m.rotateZ(Math.sin(h.t*4 + h.seed)*.25);
  }


  me.curl = curl0; root.updateMatrixWorld(); head.localToWorld(bite.copy(BITE));
  carryBall(dt); ground.position.set(me.x, 0, me.z); ground.material.uniforms.uAt.value.set(me.x, me.z);
  tongue.localToWorld(tmp2.copy(TIP)); lockMat.uniforms.uTong.value.set(tmp2.x, tmp2.y, tmp2.z, ss(.6, 1, gape));
  under.set(me.x, me.y, me.z, 1);
  for (const o of occ) { tmp2.copy(o.p).applyMatrix4(o.o.matrixWorld); o.w.set(tmp2.x, tmp2.y, tmp2.z, o.r); }
}
const LOWER = .36, HEADLOW = .16;                              // how far the trunk and the head sink when it lies down
const torso = bodyG.children[1], tq = new THREE.Quaternion(), tm = new THREE.Matrix4(); for (const L of legs) for (const m of L.furs) m.userData.leg = L;
for (const L of legs) for (const m of L.furs) m.userData.leg = L;
root.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o !== ground && !o.renderOrder) o.renderOrder = 1; } });          // after the home and the bowls, so its hair lies over them
for (const h of coatHair) h.renderOrder = 2;
pet.kit = { sculpt, growHair, furred, eyeU, eyeAt, ell, sph, smin, cap, ss, lerp, clamp, wob, gloss, EYE_R, eyes, coatHair, coat, headSDF, shared, eyeMat, gradient, onSurface, bodySDF, PX, THIN, occ, under };
return pet;
}
