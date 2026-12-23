// The 3D layer: one fixed canvas behind the text.
// A single object follows the reader down the page and becomes what each section is about.
// Units are CSS pixels, so everything lines up with the .stage elements.
import * as T from './vendor/three.module.min.js';

const canvas = $('scene');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const FOV = 34, MAXP = 20;

/* ---------- Shapes ----------
   mode 0 is a sphere, 1 a solid cut from flat planes (normal, distance), 2 a ring. */
function solid(list) {
  const p = list.map(([x, y, z, d]) => { const l = Math.hypot(x, y, z); return new T.Vector4(x / l, y / l, z / l, d); });
  while (p.length < MAXP) p.push(new T.Vector4(0, 1, 0, 9));
  return { mode: 1, planes: p, r: 0 };
}
function shapes() {
  const around = (n, y, d, o = 0) => Array.from({ length: n }, (_, i) => { const a = (i + o) / n * Math.PI * 2; return [Math.cos(a), y, Math.sin(a), d]; });
  const blank = solid([]).planes, g = 1.618;
  return {
    planet: { mode: 0, planes: blank, r: 0 },
    ring: { mode: 2, planes: blank, r: .3 },
    halo: { mode: 2, planes: blank, r: .13 },
    gem: solid([...around(6, .42, .74), ...around(6, 1.5, .98, .5), ...around(6, -.75, .72, .5)]),
    shield: solid([[0, 1, g], [0, -1, g], [0, 1, -g], [0, -1, -g], [1, g, 0], [-1, g, 0], [1, -g, 0], [-1, -g, 0], [g, 0, 1], [g, 0, -1], [-g, 0, 1], [-g, 0, -1]].map(v => [...v, .86])),
    box: solid([...[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(v => [...v, .66]),
      ...[[1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0], [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1], [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1]].map(v => [...v, .87])]),
    house: solid([[1, 0, 0, .7], [-1, 0, 0, .7], [0, -1, 0, .62], [0, 0, 1, .6], [0, 0, -1, .6], [.8, 1, 0, .62], [-.8, 1, 0, .62]])
  };
}

const SHAPE = `
  uniform int uModeA, uModeB; uniform vec4 uPA[${MAXP}], uPB[${MAXP}]; uniform float uRA, uRB, uT;
  const float PI = 3.14159265;
  vec3 dirOf(vec2 g) { float a = g.x * 2. * PI, b = g.y * PI; return vec3(sin(b) * cos(a), cos(b), sin(b) * sin(a)); }
  vec3 ringN(vec2 g) { float a = g.x * 2. * PI, b = PI - g.y * 2. * PI; return vec3(cos(b) * cos(a), sin(b), cos(b) * sin(a)); }`;
const VERT = SHAPE + `
  varying vec2 vG; varying vec3 vV; varying mat3 vM;
  float cut(vec3 d, vec4 p[${MAXP}]) { float m = .001; for (int i = 0; i < ${MAXP}; i++) m = max(m, dot(p[i].xyz, d) / p[i].w); return 1. / m; }
  vec3 at(int mode, vec4 p[${MAXP}], float r, vec2 g) {
    if (mode == 0) return dirOf(g);
    if (mode == 1) { vec3 d = dirOf(g); return d * cut(d, p); }
    float a = g.x * 2. * PI; return vec3(cos(a), 0., sin(a)) * (1. - r) + ringN(g) * r;
  }
  void main() {
    vG = uv;
    vec3 p = mix(at(uModeA, uPA, uRA, uv), at(uModeB, uPB, uRB, uv), uT);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vV = mv.xyz; vM = normalMatrix;
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = SHAPE + `
  uniform float uTime, uDim, uDull, uHue; varying vec2 vG; varying vec3 vV; varying mat3 vM;
  vec3 face(vec3 d, vec4 p[${MAXP}]) { float m = -1.; vec3 n = d; for (int i = 0; i < ${MAXP}; i++) { float k = dot(p[i].xyz, d) / p[i].w; if (k > m) { m = k; n = p[i].xyz; } } return n; }
  vec3 norm(int mode, vec4 p[${MAXP}]) { if (mode == 0) return dirOf(vG); if (mode == 1) return face(dirOf(vG), p); return ringN(vG); }
  // A painted sky: indigo shadow, orchid above, blue and cyan below, one white light
  vec3 sky(vec3 d) {
    float s = sin(uTime * .5 + d.x * 2.) * .12;
    vec3 c = mix(vec3(.16, .1, .55), vec3(.27, .45, 1.), smoothstep(-.8, .5, d.x * .6 - d.y * .5));
    c = mix(c, vec3(.9, .42, .93), smoothstep(-.15, .85, d.y * .7 - d.x * .45 + s));
    c = mix(c, vec3(.4, .92, 1.), smoothstep(.3, 1.05, d.x * .55 - d.y * .7 + d.z * .25 - s));
    c = mix(c, vec3(1., .82, .95), smoothstep(.35, 1., dot(d, normalize(vec3(-.55, .5, .7)))));
    return c + smoothstep(.86, 1., dot(d, normalize(vec3(-.5, .62, .6)))) * .5;
  }
  void main() {
    vec3 n = normalize(vM * normalize(mix(norm(uModeA, uPA), norm(uModeB, uPB), uT)));
    vec3 v = normalize(vV);
    if (dot(n, v) > 0.) n = -n;
    float cutness = mix(uModeA == 1 ? 1. : 0., uModeB == 1 ? 1. : 0., uT), f = pow(1. + dot(n, v), 2.6);
    vec3 r = reflect(v, n), t = refract(v, n, .7);
    vec3 c = mix(sky(n) * .82 + sky(r) * .26, sky(r) * .62 + sky(vec3(t.x * 2.4, -t.y * 2.4, t.z)) * .5, cutness);
    c += vec3(.55, .8, 1.) * f * .75;
    c = mix(c, c.brg, uHue);
    c = mix(c, vec3(dot(c, vec3(.3, .5, .2))) * vec3(.46, .44, .7), uDull);
    gl_FragColor = vec4(c, uDim);
  }`;

function start(gl) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 10, 9000), S = shapes();
  let W, H, D, dpr = Math.min(devicePixelRatio, innerWidth < 800 ? 1.75 : 2);
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    D = H / 2 / Math.tan(T.MathUtils.degToRad(FOV / 2));
    gl.setPixelRatio(dpr); gl.setSize(W, H, false);
    cam.aspect = W / H; cam.position.z = D; cam.far = D + 6000; cam.updateProjectionMatrix();
  }
  size();
  addEventListener('resize', size);

  const names = ['hero', 'services', 'work', 'results', 'path', 'about', 'tools', 'contact'];
  const st = names.map(k => ({ k, el: $('s-' + k) })), by = Object.fromEntries(st.map(s => [s.k, s]));
  function measure() {
    for (const s of st) {
      const r = s.el.getBoundingClientRect();
      s.x = r.left + r.width / 2 - W / 2; s.y = H / 2 - r.top - r.height / 2;
      s.w = r.width; s.h = r.height; s.m = Math.min(r.width, r.height);
      s.near = clamp(1.25 - Math.abs(s.y) / (H * .5 + s.h * .3) * 1.05);
    }
  }

  /* ---------- Iridescent objects ---------- */
  const fine = new T.PlaneGeometry(1, 1, 160, 96), rough = new T.PlaneGeometry(1, 1, 40, 28);
  const clock = { value: 0 };
  function pearl(shape, geo = rough) {
    const u = { uModeA: { value: shape.mode }, uModeB: { value: shape.mode }, uPA: { value: shape.planes }, uPB: { value: shape.planes },
      uRA: { value: shape.r }, uRB: { value: shape.r }, uT: { value: 1 }, uTime: clock, uDim: { value: 1 }, uDull: { value: 0 }, uHue: { value: 0 } };
    const m = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, side: T.DoubleSide }));
    m.frustumCulled = false; scene.add(m);
    return { m, u, want: 0 };
  }
  const orb = pearl(S.planet, fine);
  let shape = S.planet, morph = 1;
  function become(next) {
    const u = orb.u;
    if (shape === next || morph < 1) return;
    u.uModeA.value = u.uModeB.value; u.uPA.value = u.uPB.value; u.uRA.value = u.uRB.value;
    u.uModeB.value = next.mode; u.uPB.value = next.planes; u.uRB.value = next.r;
    morph = 0; shape = next;
  }
  const moons = [0, 1, 2].map(i => { const p = pearl(S.planet); p.u.uHue.value = i === 1 ? .5 : 0; return p; });
  const shards = Array.from({ length: 7 }, () => pearl(S.gem));

  /* ---------- Glow and orbit lines ---------- */
  const pass = 'gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);';
  const glow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uA: { value: 1 } }, vertexShader: `varying vec2 v; void main() { v = uv - .5; ${pass} }`,
    fragmentShader: 'uniform float uA; varying vec2 v; void main() { float d = clamp(1. - length(v) * 2., 0., 1.); gl_FragColor = vec4(mix(vec3(.2, .4, 1.), vec3(.8, .35, 1.), clamp(.5 + v.y - v.x, 0., 1.)), d * d * d * uA); }' }));
  glow.renderOrder = -2; scene.add(glow);
  const loop3 = new T.TorusGeometry(1, .0035, 5, 160);
  const lines = [0, 1, 2, 3].map(i => {
    const m = new T.Mesh(loop3, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: clock, uO: { value: i * 1.7 }, uA: { value: 1 } },
      vertexShader: `varying float a; void main() { a = uv.x * 6.28318; ${pass} }`,
      fragmentShader: 'uniform float uTime, uO, uA; varying float a; void main() { float k = .5 + .5 * cos(a - uTime * .5 - uO); gl_FragColor = vec4(mix(vec3(.45, .4, 1.), vec3(.6, .95, 1.), k), (.1 + k * k * k * .9) * uA); }' }));
    m.renderOrder = -1; scene.add(m);
    return m;
  });

  /* ---------- Stars ---------- */
  const N = W < 800 ? 420 : 900, sp = new Float32Array(N * 3), ss = new Float32Array(N);
  for (let i = 0; i < N; i++) { sp[i * 3] = Math.random() * 2 - 1; sp[i * 3 + 1] = Math.random() * 2 - 1; sp[i * 3 + 2] = Math.random(); ss[i] = Math.random(); }
  const sg = new T.BufferGeometry();
  sg.setAttribute('position', new T.BufferAttribute(sp, 3)); sg.setAttribute('s', new T.BufferAttribute(ss, 1));
  const starU = { uTime: clock, uShift: { value: 0 }, uMouse: { value: new T.Vector2() }, uPx: { value: dpr } };
  const stars = new T.Points(sg, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: starU,
    vertexShader: `attribute float s; uniform float uTime, uShift, uPx; uniform vec2 uMouse; varying float vA; varying float vS;
      void main() { float near = .15 + position.z * .85; vec2 p = position.xy;
        p.y = mod(p.y + uShift * near + 1., 2.) - 1.; p += uMouse * near * .05;
        gl_Position = vec4(p, 0., 1.); gl_PointSize = (1.2 + near * s * 3.4) * uPx;
        vA = (.25 + .75 * near) * (.6 + .4 * sin(uTime * (1. + s * 2.) + s * 40.)); vS = s; }`,
    fragmentShader: 'varying float vA; varying float vS; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(mix(vec3(.7, .75, 1.), vS > .8 ? vec3(.5, 1., 1.) : vec3(1.), vS), (1. - smoothstep(.15, .5, d)) * vA * .8); }' }));
  stars.frustumCulled = false; stars.renderOrder = -3; scene.add(stars);

  /* ---------- Website plates ---------- */
  const loader = new T.TextureLoader(), sheet = new T.PlaneGeometry(1, 1, 24, 1);
  const plates = featured.map((p, i) => {
    const map = loader.load(`images/plate/${p.id}.webp`); map.anisotropy = 8;
    const u = { uMap: { value: map }, uSize: { value: new T.Vector2(1, 1) }, uOff: { value: 0 }, uShade: { value: 1 }, uBend: { value: 0 }, uA: { value: 1 } };
    const m = new T.Mesh(sheet, new T.ShaderMaterial({ uniforms: u, transparent: true, side: T.DoubleSide,
      vertexShader: `uniform float uBend; uniform vec2 uSize; varying vec2 v; void main() { v = uv; vec3 p = vec3(position.xy * uSize, -position.x * position.x * uBend * uSize.x); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec2 uSize; uniform float uOff, uShade, uA; varying vec2 v;
        void main() {
          float R = uSize.x * .06; vec2 q = abs(v - .5) * uSize - uSize * .5 + R;
          float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - R, px = fwidth(d);
          float span = uSize.y / uSize.x / 2.45, a = (1. - smoothstep(-px, px, d)) * uA;
          vec3 c = gl_FrontFacing ? texture2D(uMap, vec2(v.x, 1. - uOff * (1. - span) - (1. - v.y) * span)).rgb : mix(vec3(.3, .25, .75), vec3(.75, .45, .95), v.y);
          float edge = uSize.x * .012;
          c = mix(c * uShade, vec3(.85, .88, 1.), smoothstep(-edge - px, -edge + px, d) * .8);
          if (a < .02) discard;
          gl_FragColor = vec4(c, a);
        }` }));
    m.frustumCulled = false; m.userData.i = i; m.renderOrder = 1; scene.add(m);
    return { m, u, off: 0, dwell: 0 };
  });

  /* ---------- Pointer ---------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { if (calm.matches) return; mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const spin = { hero: { a: 0, v: 0, b: 0 }, tools: { a: 0, v: 0, b: 0 } };
  const ray = new T.Raycaster(), pt = new T.Vector2();
  // The shader sizes the plates, so test against a matching flat rectangle
  function hit(e) {
    pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2);
    ray.setFromCamera(pt, cam);
    let best = null;
    for (const p of plates) {
      if (!p.m.visible) continue;
      const inv = p.m.matrixWorld.clone().invert(), o = ray.ray.origin.clone().applyMatrix4(inv), d = ray.ray.direction.clone().transformDirection(inv), t = -o.z / d.z;
      const x = o.x + d.x * t, y = o.y + d.y * t, s = p.u.uSize.value;
      if (o.z > 0 && t > 0 && Math.abs(x) < s.x / 2 && Math.abs(y) < s.y / 2 && (!best || p.m.position.z > best.m.position.z)) best = p;
    }
    return best ? best.m.userData.i : -1;
  }
  const open = i => openProject(projects.indexOf(featured[i]));
  function grab(el, fn) {
    let id = null, x, y, x0, y0, moved;
    el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; x = x0 = e.clientX; y = y0 = e.clientY; moved = false; fn.down?.(); });
    addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      if (!moved && Math.hypot(e.clientX - x0, e.clientY - y0) > 7) moved = true;
      if (moved) fn.move(e.clientX - x, e.clientY - y);
      x = e.clientX; y = e.clientY;
    });
    const end = e => { if (e.pointerId !== id) return; id = null; fn.up?.(moved); if (!moved && e.type === 'pointerup') fn.tap?.(e); };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  const turner = s => ({ down() { s.held = true; s.v = 0; }, move(dx, dy) { s.a += dx * .006; s.v = dx * .006; s.b = clamp(s.b + dy * .003, -.5, .5); }, up() { s.held = false; } });
  grab(by.hero.el, { ...turner(spin.hero), tap(e) { const i = hit(e); if (i >= 0) open(i); } });
  grab(by.tools.el, turner(spin.tools));
  let from = 0, plateW = 300, poke = 0;
  grab(by.work.el, {
    down() { from = Math.round(place()); },
    move(dx) { cases.classList.add('drag'); cases.scrollLeft -= dx * cases.clientWidth / (plateW * .8); },
    up(moved) {
      if (!moved) return;
      const d = place() - from;
      goTo(Math.abs(d) > 1 ? Math.round(place()) : Math.abs(d) > .15 ? from + Math.sign(d) : from);
      setTimeout(() => cases.classList.remove('drag'), 600);
    },
    tap(e) { const i = hit(e); if (i < 0) return; i === Math.round(place()) ? open(i) : goTo(i); }
  });
  by.services.el.addEventListener('click', () => { poke = 1; });

  /* ---------- Per frame ---------- */
  const ball = tags.map((_, i) => { const y = 1 - (i + .5) / tags.length * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y); return new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  const e = new T.Euler(), v = new T.Vector3();
  let time = 0, turn = 0, power = 0, rush = 0, leanX = 0, leanZ = 0, before = performance.now(), slow = 0, frames = 0;
  // s: size against its stage, x and z: lean, v: turning speed, o: how wide the orbit lines sit
  const pose = {
    hero: { s: .25, x: .12, z: -.25, v: .25, o: 1.75 }, services: { s: .36, x: .22, z: .1, v: .5, o: 1.5 },
    work: { s: .34, x: .1, z: 0, v: .2, o: 2 }, results: { s: .39, x: 1.1, z: .35, v: 1, o: 1.2 },
    path: { s: .3, x: .2, z: 0, v: 1.2, o: 1.5 }, about: { s: .4, x: 1.32, z: .15, v: .4, o: 1.12 },
    tools: { s: .22, x: .1, z: 0, v: .3, o: 1.9 }, contact: { s: .36, x: .95, z: -.5, v: .5, o: 1.35 }
  };
  const shapeFor = k => k === 'services' ? S[services[state.service].shape] : k === 'results' || k === 'contact' ? S.ring : k === 'about' ? S.halo : S.planet;

  function frame(now) {
    const dt = clamp((now - before) / 1000, 0, .05), still = calm.matches; before = now;
    if (!still) time += dt;
    clock.value = time;
    const lag = 1 - Math.exp(-dt * 6);
    mouse.x += (mouse.tx - mouse.x) * lag; mouse.y += (mouse.ty - mouse.y) * lag;
    power += (state.boost - power) * lag;
    measure();

    // The two stages either side of the middle of the screen
    let a = st[0];
    for (const s of st) if (s.y >= 0) a = s;
    const b = st[0].y < 0 ? a : st[Math.min(st.indexOf(a) + 1, st.length - 1)];
    const t = a === b ? 0 : ease(ease(clamp(a.y / Math.max(1, a.y - b.y)))), here = (t < .5 ? a : b).k, A = pose[a.k], B = pose[b.k];
    const travel = Math.sin(Math.PI * t), engine = here === 'results';
    become(shapeFor(here));
    morph = still ? 1 : Math.min(1, morph + dt * 1.5);
    const m = orb.u.uT.value = ease(morph);
    poke *= Math.exp(-dt * 3);
    const R = mix(a.m * A.s, b.m * B.s, t) * (1 - travel * .45) * (1 - Math.sin(Math.PI * m) * .12) * (1 + Math.sin(poke * 9) * poke * .12);
    const ox = mix(a.x, b.x, t), oy = mix(a.y, b.y, t) + (still ? 0 : Math.sin(time * .9) * 6);
    turn += dt * (still ? 0 : mix(A.v, B.v, t) + poke * 9 + (engine ? power * 4 : 0));
    leanX += (mix(A.x, B.x, t) - leanX) * lag; leanZ += (mix(A.z, B.z, t) - leanZ) * lag;
    // Behind the case studies the planet sits further back, like a sun
    const deep = (a.k === 'work' ? 1 - t : 0) + (b.k === 'work' && b !== a ? t : 0), oz = -deep * 700;
    orb.m.position.set(ox, oy + deep * R * .9, oz); orb.m.scale.setScalar(R);
    orb.m.rotation.set(leanX + mouse.y * .18, (shape.mode === 2 ? 0 : turn) + mouse.x * .25, leanZ + (engine ? Math.sin(turn * .4) * .1 : 0));
    orb.u.uDim.value = 1 - travel * .78;
    orb.u.uDull.value += ((engine ? 1 - power : 0) * .85 - orb.u.uDull.value) * lag;
    glow.position.set(ox, oy + deep * R * .9, oz - 10); glow.scale.setScalar(R * (engine ? 4 + power * 2.2 : 5));
    glow.material.uniforms.uA.value = (1 - travel * .7) * (engine ? .15 + power * .6 : .5);

    lines.forEach((l, i) => {
      const face = here === 'about';
      l.position.set(ox, oy, oz * .5); l.scale.setScalar(R * (mix(A.o, B.o, t) + i * (here === 'work' ? .5 : .16)));
      l.rotation.set(face ? .1 + i * .06 : 1.22 + i * .07 + mouse.y * .08, (face ? .25 : -.22) + i * .1 + mouse.x * .06, 0);
      l.material.uniforms.uA.value = (1 - travel) * (here === 'path' ? .5 : 1);
    });

    const moony = here === 'hero' || here === 'tools' || here === 'contact' || (here === 'services' && shape === S.planet);
    moons.forEach((p, i) => {
      const w = time * (.5 - i * .12) + i * 2.3, r = R * (1.55 + i * .34);
      p.want = mix(p.want, moony ? 1 : 0, lag);
      p.m.visible = p.want > .02;
      p.m.position.set(ox + Math.cos(w) * r, oy + Math.sin(w) * r * .3 + (i - 1) * R * .55, -Math.sin(w) * r);
      p.m.scale.setScalar(R * [.15, .1, .2][i] * p.want); p.u.uDim.value = 1 - travel * .78;
    });

    // Crystals fly round the engine and the last ring
    shards.forEach((p, i) => {
      const w = turn * .35 + i * .9, r = R * (1.12 + (i % 3) * .24);
      p.want = mix(p.want, here === 'contact' ? 1 : engine ? power : 0, lag);
      p.m.visible = p.want > .02;
      p.m.position.set(ox + Math.cos(w) * r, oy + Math.sin(w) * r * .8, Math.sin(w * 1.7 + i) * R * .6);
      p.m.scale.setScalar(R * (.05 + (i % 3) * .025) * p.want); p.m.rotation.set(time + i, time * .7 + i * 2, i);
    });

    // Website plates circle the first planet, then fan out as case studies
    const sh = spin.hero, inHero = Math.abs(by.hero.y) < Math.abs(by.work.y), s = inHero ? by.hero : by.work;
    // The first project holds the front for a few seconds before the circle starts turning
    if (!sh.held) { sh.v *= Math.exp(-dt * 2.5); sh.a += sh.v + (still || time < 5 ? 0 : dt * .16); sh.b *= Math.exp(-dt * 1.2); }
    const out = ease(clamp(s.near * 1.6)) * (inHero && !still ? ease(clamp((time - .3) / 1.6)) : 1), at = place();
    plateW = Math.min(by.work.h * .62, by.work.w * .6);
    plates.forEach((p, i) => {
      p.m.visible = out > .02;
      if (!p.m.visible) return;
      let x, y, z, w, h, rx, ry, off = 0;
      if (inHero) {
        const g = i / plates.length * Math.PI * 2 + sh.a, r = Math.min(s.w * .43, s.h * .52), k = Math.cos(g);
        w = Math.min(s.w * .3, s.h * .32); h = w * .78;
        x = Math.sin(g) * r; z = k * r * .95; y = -k * s.h * (.17 + sh.b * .5) + x * .24; ry = Math.sin(g) * .75; rx = -.06;
        p.u.uShade.value = mix(.42, 1, ease(clamp(k * .5 + .55))); p.u.uBend.value = .35; p.dwell = 0;
      } else {
        // Wraps round, so there is always a site on both sides
        const c = plates.length, d = ((i - at + c * 1.5) % c) - c / 2, n = Math.min(Math.abs(d), 3);
        w = plateW; h = Math.min(w * 1.32, s.h * .94);
        x = Math.sign(d) * (Math.min(n, 1) * w * .86 + Math.max(0, n - 1) * w * .5); y = 0; z = -n * w * .5 + 60;
        ry = -clamp(d, -1, 1) * .62 + (n < 1 ? mouse.x * .12 : 0); rx = mouse.y * .06;
        // The page in front slowly scrolls itself
        p.dwell = n < .5 && !still ? p.dwell + dt : 0; off = .5 - .5 * Math.cos(Math.max(0, p.dwell - 2) * .4);
        p.u.uShade.value = mix(1, .34, n / 3); p.u.uBend.value = .12;
      }
      p.off += (off - p.off) * lag * .5;
      p.m.position.set(s.x + x * out, s.y + y * out, z * out); p.m.scale.setScalar(.2 + .8 * out);
      p.u.uSize.value.set(w, h); p.u.uOff.value = p.off; p.u.uA.value = out * (inHero ? 1 : clamp(3.5 - Math.abs(((i - at + 12) % 8) - 4)));
      p.m.rotation.set(rx, ry + (1 - out) * 2.4, 0);
      p.m.updateMatrixWorld();
    });

    // Tool names circle their own planet
    const tl = by.tools, ts = spin.tools;
    if (tl.near > 0) {
      if (!ts.held) { ts.v *= Math.exp(-dt * 2); ts.a += ts.v + (still ? 0 : dt * .18); ts.b *= Math.exp(-dt * .8); }
      e.set(.25 + ts.b, ts.a, 0);
      const rx = Math.min(tl.w * .36, tl.h * .47), ry = tl.h * .44;
      tags.forEach((g, i) => {
        v.copy(ball[i]).applyEuler(e);
        const f = (v.z + 1) / 2, on = g.g === state.group, hidden = v.z < 0 && Math.hypot(v.x * rx, v.y * ry) < R * 1.1;
        g.el.style.transform = `translate(-50%, -50%) translate(${(v.x * rx).toFixed(1)}px, ${(-v.y * ry).toFixed(1)}px) scale(${(.68 + f * .42).toFixed(3)})`;
        g.el.style.opacity = hidden ? 0 : (on ? .55 + f * .45 : .16 + f * .62).toFixed(2);
        g.el.style.zIndex = Math.round(f * 20) + (on ? 20 : 0);
      });
    }

    if (engine) rush += power * dt * .5;
    starU.uShift.value = scrollY / H * .35 + time * .004 + rush;
    starU.uMouse.value.set(-mouse.x, mouse.y);
    gl.render(scene, cam);
  }

  // Drops resolution on devices that can't keep up
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || viewer.open) return;
    if (now - before > 30) slow++;
    if (++frames === 90) { if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr * .75); starU.uPx.value = dpr; size(); } frames = slow = 0; }
    frame(now);
  }
  requestAnimationFrame(loop);
}

try {
  start(new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }));
} catch (err) {
  console.warn('3D is off:', err.message);
  document.documentElement.classList.add('flat');
}
