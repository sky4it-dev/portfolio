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
    const u = { uMap: { value: map }, uSize: { value: new T.Vector2(1, 1) }, uOff: { value: 0 }, uShade: { value: 1 }, uBend: { value: .12 }, uA: { value: 1 } };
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
  const spin = { a: 0, v: 0, b: 0 };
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

  /* ---------- Technology bubbles ----------
     Flat discs shaded as glass balls. Positions are in px from the middle of the hero stage. */
  const rgb = hex => new T.Vector3(...[1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255));
  const disc = new T.PlaneGeometry(2.3, 2.3), balls = (W < 800 ? bubbles.slice(0, 12) : bubbles).map((b, i, all) => {
    const pic = document.createElement('canvas'), map = new T.CanvasTexture(pic);
    pic.width = pic.height = 256; map.anisotropy = 4;
    const u = { uMap: { value: map }, uC: { value: rgb(b.color) }, uTime: clock, uA: { value: 0 }, uPop: { value: 0 }, uSeed: { value: i * 1.3 } };
    const m = new T.Mesh(disc, new T.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 v; void main() { v = position.xy; ${pass} }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uC; uniform float uTime, uA, uPop, uSeed; varying vec2 v;
        void main() {
          float d = length(v), px = fwidth(d);
          if (uPop > 0.) {
            // Burst: a thin ring and a spray of droplets
            float a = atan(v.y, v.x), k = floor(a * 14. / 6.28318), off = fract(sin(k * 12.9 + uSeed) * 43758.5);
            vec2 c = vec2(cos((k + .5) * 6.28318 / 14.), sin((k + .5) * 6.28318 / 14.)) * (.55 + uPop * (.3 + off * .22));
            float drop = 1. - smoothstep(.05, .07, length(v - c) + uPop * .05), ring = 1. - smoothstep(.0, .05, abs(d - .8 - uPop * .25));
            float al = max(drop, ring * .5) * (1. - uPop) * uA;
            gl_FragColor = vec4(mix(uC, vec3(1.), .35), al); return;
          }
          float w = 1. + .018 * sin(atan(v.y, v.x) * 3. + uTime * 1.6 + uSeed);
          float r = d / w, z = sqrt(max(0., 1. - r * r)), f = pow(1. - z, 2.2);
          vec3 n = vec3(v / w, z);
          vec3 c = mix(uC * .78, uC * 1.06, smoothstep(-.9, .4, n.y * .8 - n.x * .3));
          c += uC * .3 * smoothstep(.2, 1., -n.y * .8 + n.x * .45) * (1. - z);
          // A light rim with only a hint of soap colour, so the brand colour stays true
          vec3 film = .5 + .5 * cos(6.28318 * (vec3(0., .33, .67) + r * 1.4 + n.y * .5 + uTime * .06 + uSeed));
          c = mix(c, mix(film, mix(uC, vec3(1.), .6), .72), f * .7);
          vec4 pic = texture2D(uMap, .5 + n.xy * (.5 - .06 * z));
          c = mix(c, pic.rgb / max(pic.a, .001), pic.a);
          float shine = smoothstep(.93, .985, dot(n, normalize(vec3(-.5, .68, .54)))) * .85 + smoothstep(.975, .99, dot(n, normalize(vec3(.52, -.62, .58)))) * .4;
          c += shine;
          gl_FragColor = vec4(c, (1. - smoothstep(1. - px * 1.5, 1., r)) * uA * mix(.93, 1., f));
        }` }));
    m.frustumCulled = false; m.renderOrder = 3 + i; scene.add(m);
    const a = i / all.length * Math.PI * 2;
    return { b, m, u, pic, map, x: Math.cos(a) * 30, y: Math.sin(a) * 30, vx: 0, vy: 0, r: 40, grow: 0, pop: 0, seed: i * 1.7 };
  });
  function label({ b, pic, map }) {
    const g = pic.getContext('2d'), ink = b.ink ? '#17124f' : '#fff';
    g.clearRect(0, 0, 256, 256); g.fillStyle = ink;
    const k = b.wide ? 5.4 : 3.75;
    g.save(); g.translate(128 - 12 * k, 93 - 12 * k); g.scale(k, k);
    if (b.name === 'Figma') {
      for (const [c, x, y, r] of [['#f24e1e', 4, 0, [4, 0, 0, 4]], ['#ff7262', 12, 0, [0, 4, 4, 0]], ['#a259ff', 4, 8, [4, 0, 0, 4]], ['#1abcfe', 12, 8, 4], ['#0acf83', 4, 16, [4, 0, 4, 4]]]) {
        g.fillStyle = c; g.beginPath(); g.roundRect(x, y, 8, 8, r); g.fill();
      }
    } else g.fill(new Path2D(b.icon));
    g.restore(); g.fillStyle = ink;
    let size = 35; g.textAlign = 'center';
    do g.font = `800 ${size--}px 'Red Hat Display', sans-serif`; while (g.measureText(b.name).width > 188);
    g.fillText(b.name, 128, 178); map.needsUpdate = true;
  }
  balls.forEach(label);
  document.fonts?.load("800 30px 'Red Hat Display'").then(() => balls.forEach(label));
  const finger = { on: false, x: 0, y: 0, vx: 0, vy: 0, ball: null };
  const local = e => ({ x: e.clientX - W / 2 - by.hero.x, y: H / 2 - e.clientY - by.hero.y });
  const under = p => balls.filter(b => !b.pop && Math.hypot(b.x - p.x, b.y - p.y) < b.r).pop();
  const saying = $('bubblesay');
  by.hero.el.addEventListener('pointerdown', e => { finger.ball = under(local(e)) || null; });
  for (const k of ['pointermove', 'pointerdown']) by.hero.el.addEventListener(k, e => { const p = local(e); finger.on = true; finger.x = p.x; finger.y = p.y; by.hero.el.classList.toggle('over', !!under(p)); });
  by.hero.el.addEventListener('pointerleave', () => { finger.on = false; });
  grab(by.hero.el, {
    move(dx, dy) {
      const b = finger.ball;
      if (b) { b.x += dx; b.y -= dy; b.vx = mix(b.vx, dx * 40, .5); b.vy = mix(b.vy, -dy * 40, .5); b.held = true; }
      else for (const q of balls) { q.vx += dx * 3; q.vy -= dy * 3; }
    },
    up() { if (finger.ball) finger.ball.held = false; finger.on = false; },
    tap() {
      const b = finger.ball;
      if (!b) return;
      b.pop = .001; saying.textContent = `${b.b.name}: ${b.b.say}`;
      // The burst pushes its neighbours away
      for (const q of balls) if (q !== b) { const x = q.x - b.x, y = q.y - b.y, l = Math.hypot(x, y) || 1, k = 42000 / (l + 40); q.vx += x / l * k; q.vy += y / l * k; }
    }
  });
  function moveBubbles(dt, still, ox, oy, R) {
    const s = by.hero, out = ease(clamp(s.near * 1.7)), unit = Math.sqrt(s.w * s.h) * (W < 800 ? .094 : .077);
    if (out < .01) { balls.forEach(b => b.m.visible = false); return; }
    const hw = s.w / 2 - 4, hh = s.h / 2 - 26, px = ox - s.x, py = oy - s.y, steps = 2, h = dt / steps;
    for (let n = 0; n < steps; n++) {
      balls.forEach((b, i) => {
        if (b.pop) return;
        b.r = unit * b.b.size * (.25 + .75 * b.grow);
        const l = Math.hypot(b.x, b.y) || 1;
        if (!b.held) {
          // A slow swirl, a gentle pull inwards and a little drift
          const drift = still ? 0 : 1;
          b.vx += (-b.x * .55 - b.y / l * 13 * drift + Math.sin(time * .7 + b.seed) * 16 * drift) * h;
          b.vy += (-b.y * .55 + b.x / l * 13 * drift + Math.cos(time * .6 + b.seed * 2) * 16 * drift) * h;
          const damp = Math.exp(-h * 1.1); b.vx *= damp; b.vy *= damp;
          b.x += b.vx * h; b.y += b.vy * h;
          if (finger.on && !finger.ball) { const x = b.x - finger.x, y = b.y - finger.y, q = Math.hypot(x, y) || 1, reach = b.r * 1.35; if (q < reach && q > b.r * .8) { b.vx += x / q * 260 * h; b.vy += y / q * 260 * h; } }
        }
        // Keep off the planet, allowing some overlap, and inside the stage
        const x = b.x - px, y = b.y - py, q = Math.hypot(x, y) || 1, min = R + b.r * .55;
        if (q < min && !b.held) { const k = Math.min(min - q, 400 * h); b.x += x / q * k; b.y += y / q * k; }
        if (Math.abs(b.x) > hw - b.r) { b.x = Math.sign(b.x) * (hw - b.r); b.vx *= -.6; }
        if (Math.abs(b.y) > hh - b.r) { b.y = Math.sign(b.y) * (hh - b.r); b.vy *= -.6; }
        for (let k = 0; k < i; k++) {
          const c = balls[k];
          if (c.pop) continue;
          const x = b.x - c.x, y = b.y - c.y, q = Math.hypot(x, y) || 1, gap = b.r + c.r + 3 - q;
          if (gap <= 0) continue;
          const nx = x / q, ny = y / q, share = b.held ? 0 : c.held ? 1 : .5;
          b.x += nx * gap * share; b.y += ny * gap * share; c.x -= nx * gap * (1 - share); c.y -= ny * gap * (1 - share);
          const hit = (b.vx - c.vx) * nx + (b.vy - c.vy) * ny;
          if (hit < 0) { const j = hit * .85; if (!b.held) { b.vx -= j * nx; b.vy -= j * ny; } if (!c.held) { c.vx += j * nx; c.vy += j * ny; } }
        }
      });
    }
    balls.forEach((b, i) => {
      if (b.pop) { b.pop += dt * 2; if (b.pop > 2.2) { b.pop = 0; b.grow = 0; b.x = px + Math.cos(b.seed) * R; b.y = py + Math.sin(b.seed) * R; b.vx = b.vy = 0; } }
      else b.grow = still ? 1 : clamp(b.grow + dt * (time > .2 + i * .07 ? 1.3 : 0));
      // Bubbles float off at their own pace as the page scrolls away
      const lift = (1 - out) * (60 + (i % 4) * 70), k = b.pop ? 1 : ease(b.grow);
      b.m.visible = b.pop < 1;
      b.m.position.set(s.x + b.x, s.y + b.y + lift, 0); b.m.scale.setScalar(Math.max(.01, unit * b.b.size * k));
      b.u.uPop.value = b.pop; b.u.uA.value = out;
    });
  }
  grab(by.tools.el, turner(spin));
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
    hero: { s: .2, x: .12, z: -.25, v: .25, o: 1.75 }, services: { s: .36, x: .22, z: .1, v: .5, o: 1.5 },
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

    // The case studies fan out of the planet
    const s = by.work, out = ease(clamp(s.near * 1.6)), at = place(), c = plates.length;
    plateW = Math.min(s.h * .62, s.w * .6);
    plates.forEach((p, i) => {
      p.m.visible = out > .02;
      if (!p.m.visible) return;
      // Wraps round, so there is always a site on both sides
      const d = ((i - at + c * 1.5) % c) - c / 2, n = Math.min(Math.abs(d), 3), w = plateW, h = Math.min(w * 1.32, s.h * .94);
      const x = Math.sign(d) * (Math.min(n, 1) * w * .86 + Math.max(0, n - 1) * w * .5);
      // The page in front slowly scrolls itself
      p.dwell = n < .5 && !still ? p.dwell + dt : 0;
      p.off += (.5 - .5 * Math.cos(Math.max(0, p.dwell - 2) * .4) - p.off) * lag * .5;
      p.m.position.set(s.x + x * out, s.y, (60 - n * w * .5) * out); p.m.scale.setScalar(.2 + .8 * out);
      p.m.rotation.set(mouse.y * .06, -clamp(d, -1, 1) * .62 + (n < 1 ? mouse.x * .12 : 0) + (1 - out) * 2.4, 0);
      p.u.uSize.value.set(w, h); p.u.uOff.value = p.off; p.u.uShade.value = mix(1, .34, n / 3);
      p.u.uA.value = out * clamp(3.5 - Math.abs(d));
      p.m.updateMatrixWorld();
    });

    moveBubbles(dt, still, ox, oy, R);

    // Tool names circle their own planet
    const tl = by.tools, ts = spin;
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
