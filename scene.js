// The 3D layer: one fixed canvas between the section colours and the text.
// Units are CSS pixels, so every scene sits exactly on its .stage element.
import * as T from './vendor/three.module.min.js';

const BLUE = '#2c479d', DEEP = '#1d3178', PINK = '#ffc2d4', WHITE = '#ffffff';
const canvas = $('scene');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const FOV = 34;

let gl;
try { gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); }
catch { document.documentElement.classList.add('flat'); showList(true); }
if (gl) start();

function start() {
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(FOV, 1, 10, 9000);
  scene.add(new T.HemisphereLight(WHITE, '#8fa2e6', 2.1));
  const sun = new T.DirectionalLight(WHITE, 2.2);
  sun.position.set(-.5, 1, .9);
  scene.add(sun);

  let W, H, D, dpr = Math.min(devicePixelRatio, innerWidth < 800 ? 1.75 : 2);
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    D = H / 2 / Math.tan(T.MathUtils.degToRad(FOV / 2));
    gl.setPixelRatio(dpr); gl.setSize(W, H, false);
    cam.aspect = W / H; cam.position.z = D; cam.far = D + 6000; cam.updateProjectionMatrix();
  }
  size();
  addEventListener('resize', size);

  const stage = {};
  for (const k of ['ring', 'work', 'speed', 'steps', 'skills', 'end']) stage[k] = { el: $('s-' + k) };
  function measure() {
    for (const k in stage) {
      const s = stage[k], r = s.el.getBoundingClientRect();
      s.x = r.left + r.width / 2 - W / 2; s.y = H / 2 - r.top - r.height / 2;
      s.w = r.width; s.h = r.height; s.top = r.top;
      s.on = r.bottom > -H * .3 && r.top < H * 1.3;
    }
  }

  /* ---------- Project pages: hanging sheets ---------- */
  const sheet = new T.PlaneGeometry(1, 1, 10, 36).translate(0, -.5, 0);
  const loader = new T.TextureLoader();
  const load = url => {
    const t = loader.load(url);
    t.anisotropy = 4;
    return t;
  };
  const shader = {
    side: T.DoubleSide,
    vertexShader: `
      uniform float uTime, uRip, uVel, uSeed; varying vec2 vUv; varying float vShade;
      void main() {
        vUv = uv; vec3 p = position; float d = -p.y;
        float a = d * 6. - uTime * 1.7 + uSeed + p.x * 1.4;
        p.z += sin(a) * d * uRip - p.x * p.x * .25 * uRip * 4.;
        p.x += uVel * d * d;
        vShade = 1. + cos(a) * d * uRip * 1.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uSpan, uOff, uShade; uniform vec3 uBack; varying vec2 vUv; varying float vShade;
      void main() {
        vec3 c = gl_FrontFacing ? texture2D(uMap, vec2(vUv.x, 1. - uOff - (1. - vUv.y) * uSpan)).rgb : uBack;
        gl_FragColor = vec4(c * min(vShade, 1.06) * uShade, 1.);
      }`
  };
  const back = new T.Vector3(1, .76, .83);
  const pages = projects.map((p, i) => {
    const small = load(`images/rail/${p.id}.webp`);
    const u = { uMap: { value: small }, uTime: { value: 0 }, uRip: { value: .1 }, uVel: { value: 0 }, uSeed: { value: i * 1.7 },
      uSpan: { value: 1 }, uOff: { value: 0 }, uShade: { value: 1 }, uBack: { value: back } };
    const m = new T.Mesh(sheet, new T.ShaderMaterial({ ...shader, uniforms: u }));
    m.frustumCulled = false; m.userData.i = i;
    scene.add(m);
    return { m, u, small, big: null, ratio: p.ratio, lift: 0 };
  });
  // Sharp screenshots are fetched only for the project in front and its neighbours.
  function sharpen(c) {
    pages.forEach((p, i) => {
      const near = Math.abs(i - c) < 1.6;
      if (near && !p.big) {
        p.big = loader.load(`images/card/${projects[i].id}.webp`, t => { if (p.big === t) p.u.uMap.value = t; });
        p.big.anisotropy = 4;
      } else if (!near && p.big && Math.abs(i - c) > 3) { p.u.uMap.value = p.small; p.big.dispose(); p.big = null; }
    });
  }

  const Y = new T.Vector3(0, 1, 0), q = new T.Quaternion(), tilt = new T.Quaternion(), e = new T.Euler();
  const slot = () => ({ p: new T.Vector3(), q: new T.Quaternion(), w: 0, span: 1, off: 0, rip: 0, shade: 1 });
  const A = slot(), B = slot();
  const spin = { a: 0, v: 0, drag: false };
  let time = 0, travel = 0, rush = 0, first = 0;

  // The rings hold the current sites, with earlier ones between them. The first project starts at the front
  const now = projects.flatMap((p, i) => p.now ? [i] : []), past = projects.flatMap((p, i) => p.now ? [] : [i]);
  const ringed = now.flatMap((n, k) => k < now.length - 1 ? [n, past[k]] : [n]);
  const seat = projects.map((_, i) => ringed.indexOf(i));

  const layouts = {
    ring(i, o, s = stage.ring) {
      const n = seat[i], w = n < 0 ? 0 : Math.min(s.w * .172, s.h / 7.7), r = Math.min(s.w * .172, s.h / 7.7) * ringed.length * .195;
      const a = Math.max(n, 0) / ringed.length * Math.PI * 2 + spin.a;
      tilt.setFromEuler(e.set(.13 + mouse.y * .06, 0, mouse.x * -.03));
      o.p.set(Math.sin(a) * r, 0, Math.cos(a) * r);
      const f = Math.max(0, Math.cos(a));
      o.p.y = s.h * .45 + pages[i].lift * w * .35;
      o.p.x *= 1 + pages[i].lift * .12; o.p.z *= 1 + pages[i].lift * .12;
      const drop = calm.matches ? 1 : clamp(first * .9 - Math.max(n, 0) * .06);
      o.p.y += Math.pow(1 - drop, 3) * H * 1.3;
      o.p.applyQuaternion(tilt); o.p.x += s.x; o.p.y += s.y;
      o.q.copy(tilt).multiply(q.setFromAxisAngle(Y, a));
      o.w = w; o.span = Math.min(1, 5.3 / pages[i].ratio); o.off = 0; o.rip = .16; o.shade = mix(.72, 1, f);
    },
    work(i, o) {
      const s = stage.work, w = Math.min(s.w * (W < 820 ? .62 : .47), s.h * .66), high = 1.34;
      const d = i - place($('r-work')), n = Math.abs(d), sg = Math.sign(d), one = Math.min(n, 1), more = Math.max(n - 1, 0);
      o.p.set(s.x + sg * (w * .74 * one + w * .05 * more), s.y + w * high / 2, -w * (.55 * one + .3 * more));
      o.q.setFromEuler(e.set(mouse.y * .1 * (1 - one), -sg * one * .95 + mouse.x * .22 * (1 - one), 0));
      o.w = w * clamp(3.5 - n);
      o.span = high / pages[i].ratio;
      o.off = calm.matches ? 0 : (1 - o.span) * (1 - one) * (.5 - .5 * Math.cos(time * 1.1 / pages[i].ratio));
      o.rip = .03 + .06 * one; o.shade = mix(1, .62, one) - .06 * Math.min(more, 3);
    },
    speed(i, o) {
      const s = stage.speed, m = Math.min(s.w, s.h), f = (i / pages.length + travel) % 1, z = mix(-m * 6, D * .22, f);
      const a = i * 2.4, k = (D - z) / D, w = m * .3 * ease(clamp(f * 6)) * ease(clamp((1 - f) * 9));
      o.p.set(s.x * k + Math.cos(a) * m * .34, s.y * k + Math.sin(a) * m * .34 + w * .65, z);
      o.q.setFromEuler(e.set(Math.sin(a) * .35, -Math.cos(a) * .6, 0));
      o.w = w; o.span = 1.3 / pages[i].ratio; o.off = 0; o.rip = .05 + rush * .05; o.shade = mix(.8, 1, f);
    },
    end(i, o) { layouts.ring(i, o, stage.end); }
  };
  const order = ['ring', 'work', 'speed', 'end'];

  function movePages() {
    // How far each next scene has come into view
    let at = 0;
    for (let k = 1; k < order.length; k++) at += clamp((H - stage[order[k]].top) / (H * .7));
    const k = Math.min(Math.floor(at), order.length - 2), t = clamp(at - k);
    pages.forEach((p, i) => {
      // Sheets leave one after another instead of all together
      const own = ease(clamp(t * 1.5 - i / pages.length * .5));
      layouts[order[k]](i, A);
      if (own > 0) {
        layouts[order[k + 1]](i, B);
        A.p.lerp(B.p, own); A.p.z += Math.sin(own * Math.PI) * D * .12; A.q.slerp(B.q, own);
        const small = 1 - Math.sin(own * Math.PI) * (W < 820 ? .98 : .2);
        for (const f of ['w', 'span', 'off', 'rip', 'shade']) A[f] = mix(A[f], B[f], own);
        A.w *= small;
      }
      const { m, u } = p, w = Math.max(A.w, .001);
      m.visible = A.w > 1;
      m.position.copy(A.p); m.quaternion.copy(A.q);
      m.scale.set(w, w * p.ratio * A.span, w);
      u.uTime.value = time; u.uRip.value = A.rip * (calm.matches ? .3 : 1); u.uSpan.value = A.span; u.uOff.value = A.off; u.uShade.value = A.shade;
      u.uVel.value = clamp(-spin.v * 5, -.6, .6) * (1 - t);
    });
    return at;
  }

  /* ---------- Career: a staircase, one step per job ---------- */
  const label = (bg, ink, w, h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    return { c, x };
  };
  const tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const jobs = [['2026', 9], ['2023', 38], ['2020', 36], ['2017', 32], ['2015', 20], ['2014', 15]]; // start year, months; newest first
  const stairs = new T.Group(), steps = [];
  const ball = new T.Mesh(new T.SphereGeometry(.17, 32, 24), new T.MeshStandardMaterial({ color: '#ff8fb0', roughness: .35 }));
  const spot = new T.Mesh(new T.CircleGeometry(.17, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0d1a4d', transparent: true, opacity: .3 }));
  function buildStairs() {
    const wide = jobs.map(j => .5 + j[1] / 45), sum = wide.reduce((a, b) => a + b);
    let x = sum / 2;
    jobs.forEach(([year], i) => {
      const w = wide[i], h = .45 + (jobs.length - 1 - i) * .42;
      const side = new T.MeshStandardMaterial({ color: BLUE, roughness: .7 });
      const box = new T.Mesh(new T.BoxGeometry(w - .03, h, 1.15), side);
      box.position.set(x - w / 2, h / 2, 0);
      const sign = new T.Mesh(new T.PlaneGeometry(.44, .22), new T.MeshBasicMaterial({ map: tex(yearSign(year)), transparent: true }));
      sign.position.set(0, h / 2 - .2, .58);
      box.add(sign); box.userData.job = i;
      stairs.add(box);
      steps.push({ box, side, x: x - w / 2, y: h, glow: 0 });
      x -= w;
    });
    stairs.add(ball, spot); stairs.userData.w = sum;
    scene.add(stairs);
  }
  function yearSign(text) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const x = c.getContext('2d');
    x.font = '600 92px "Familjen Grotesk", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = WHITE;
    x.fillText(text, 128, 68);
    return c;
  }
  const cBlue = new T.Color(BLUE), cHot = new T.Color('#5b7cf0');
  function moveStairs(dt) {
    const s = stage.steps;
    stairs.visible = s.on && steps.length > 0;
    if (!stairs.visible) return;
    const k = Math.min(s.w / (stairs.userData.w * 1.02), s.h / 4.3);
    const seen = calm.matches ? 1 : clamp((H - s.top) / (H * .7));
    stairs.scale.setScalar(k);
    stairs.position.set(s.x, s.y - k * 1.35, 0);
    stairs.rotation.set(.3 + mouse.y * .06, -.42 + mouse.x * .18, 0);
    const at = clamp(place($('r-jobs')), 0, steps.length - 1), i = Math.min(Math.floor(at), steps.length - 2), f = at - i;
    steps.forEach((p, n) => {
      const up = ease(clamp(seen * 2.2 - (steps.length - 1 - n) * .2));
      p.box.scale.y = Math.max(up, .001); p.box.position.y = p.y * up / 2;
      p.glow += ((Math.round(at) === n ? 1 : 0) - p.glow) * Math.min(1, dt * 9);
      p.side.color.copy(cBlue).lerp(cHot, p.glow);
      p.box.position.z = p.glow * .14;
    });
    const a = steps[i], b = steps[i + 1], rest = Math.abs(Math.sin(time * 3)) * (calm.matches ? 0 : .12) * (1 - Math.sin(f * Math.PI));
    const floor = mix(a.y, b.y, f < .5 ? 0 : 1) * ease(clamp(seen * 2.2 - 1));
    ball.position.set(mix(a.x, b.x, ease(f)), mix(a.y, b.y, f) + .17 + Math.sin(f * Math.PI) * .6 + rest + (1 - seen) * 3, .1);
    ball.rotation.z = at * 3;
    spot.position.set(ball.position.x, floor + .012, .1);
    spot.scale.setScalar(clamp(1.2 - (ball.position.y - floor) * .6, .3, 1));
  }

  /* ---------- Skills: balls you can push around ---------- */
  const skills = [['WordPress', 1.35], ['Woo\nCommerce', 1.1], ['Elementor', 1.1], ['Core Web\nVitals', 1.05], ['Gutenberg', 1], ['ACF', .8], ['PHP', .8],
    ['JavaScript', .95], ['CSS', .72], ['Figma', .85], ['Technical\nSEO', .95], ['Security', .9], ['MCP', .74], ['Claude', .8], ['Kadence', .85], ['Bricks', .75]];
  const paint = [[PINK, DEEP], [WHITE, BLUE], [DEEP, WHITE]], balls = [];
  function buildBalls() {
    const g = new T.SphereGeometry(1, 40, 28);
    skills.forEach(([name, r], i) => {
      const [bg, ink] = paint[i % 3], lines = name.split('\n');
      const { c, x } = label(bg, ink, 1024, 512);
      let px = 150;
      do { px -= 4; x.font = `600 ${px}px "Familjen Grotesk", sans-serif`; } while (Math.max(...lines.map(l => x.measureText(l).width)) > 262);
      for (const u of [256, 768]) lines.forEach((l, n) => x.fillText(l, u, 262 + (n - (lines.length - 1) / 2) * px));
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex(c), roughness: .42 }));
      m.userData.skill = i; scene.add(m);
      const a = i * 2.4;
      balls.push({ m, r, x: Math.cos(a) * (2 + i * .3), y: Math.sin(a) * (2 + i * .3), z: 0, vx: 0, vy: 0, vz: 0 });
    });
  }
  function burst() {
    for (const b of balls) {
      const n = Math.hypot(b.x, b.y) || 1, f = 9 + Math.random() * 8;
      b.vx += b.x / n * f; b.vy += b.y / n * f; b.vz += (Math.random() - .5) * 14;
    }
  }
  function moveBalls(dt) {
    const s = stage.skills;
    for (const b of balls) b.m.visible = s.on;
    if (!s.on || !balls.length) return;
    const unit = Math.min(s.w, s.h) / 8.6, lx = s.w / unit / 2, ly = s.h / unit / 2;
    const px = (mouse.px - W / 2 - s.x) / unit, py = (H / 2 - mouse.py - s.y) / unit, push = mouse.in === 'skills';
    const n = 2, h = Math.min(dt, .033) / n;
    for (let k = 0; k < n; k++) {
      for (const b of balls) {
        b.vx -= b.x * 7 * h; b.vy -= b.y * 7 * h; b.vz -= b.z * 12 * h;
        if (push) {
          const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy) || 1, reach = b.r + 1.1;
          if (d < reach) { const f = (reach - d) * 130 * h; b.vx += dx / d * f; b.vy += dy / d * f; }
        }
        const drag = Math.exp(-1.9 * h);
        b.vx *= drag; b.vy *= drag; b.vz *= drag;
        b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
        if (Math.abs(b.x) > lx - b.r) { b.x = Math.sign(b.x) * (lx - b.r); b.vx *= -.6; }
        if (Math.abs(b.y) > ly - b.r) { b.y = Math.sign(b.y) * (ly - b.r); b.vy *= -.6; }
      }
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || .01, gap = a.r + b.r + .04 - d;
        if (gap <= 0) continue;
        const nx = dx / d, ny = dy / d, nz = dz / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
        a.x -= nx * gap / 2; a.y -= ny * gap / 2; a.z -= nz * gap / 2; b.x += nx * gap / 2; b.y += ny * gap / 2; b.z += nz * gap / 2;
        if (v < 0) { const f = v * .75; a.vx += nx * f; a.vy += ny * f; a.vz += nz * f; b.vx -= nx * f; b.vy -= ny * f; b.vz -= nz * f; }
      }
    }
    for (const b of balls) {
      b.m.position.set(s.x + b.x * unit, s.y + b.y * unit, b.z * unit);
      b.m.scale.setScalar(b.r * unit);
      // Turn with movement, then settle so the label faces the camera
      b.m.rotation.set(Math.atan(b.m.position.y / D) + clamp(-b.vy * .09, -1, 1), clamp(b.vx * .09, -1, 1) - Math.atan(b.m.position.x / D), clamp(-b.vx * .03, -.4, .4));
    }
  }
  document.fonts.load('600 90px "Familjen Grotesk"').catch(() => {}).finally(() => { buildStairs(); buildBalls(); });

  /* ---------- Pointer and touch ---------- */
  const mouse = { x: 0, y: 0, px: -999, py: -999, in: '' };
  const ray = new T.Raycaster(), ndc = new T.Vector2(), face = new T.Vector3();
  const hit = (x, y, list) => {
    ndc.set(x / W * 2 - 1, 1 - y / H * 2);
    ray.setFromCamera(ndc, cam);
    const o = ray.intersectObjects(list, false)[0]?.object;
    // The back of a sheet at the far side of the ring is not a target
    return o && (o.userData.i === undefined || o.getWorldDirection(face).z > 0) ? o.userData : undefined;
  };
  const sheets = pages.map(p => p.m);
  let hover = -1;
  addEventListener('pointermove', ev => {
    mouse.px = ev.clientX; mouse.py = ev.clientY;
    if (ev.pointerType === 'mouse') { mouse.tx = ev.clientX / W * 2 - 1; mouse.ty = ev.clientY / H * 2 - 1; }
  }, { passive: true });

  for (const k in stage) {
    const el = stage[k].el, row = { work: 'r-work', steps: 'r-jobs' }[k];
    let down = null;
    el.addEventListener('pointerenter', () => { mouse.in = k; });
    el.addEventListener('pointerleave', () => { if (!down) mouse.in = ''; hover = -1; });
    el.addEventListener('pointerdown', ev => {
      if (ev.button) return;
      mouse.in = k; mouse.px = ev.clientX; mouse.py = ev.clientY;
      down = { x: ev.clientX, y: ev.clientY, last: ev.clientX, moved: false, from: row && place($(row)), t: performance.now(), v: 0 };
      el.setPointerCapture(ev.pointerId);
      if (k === 'speed') rush = Math.max(rush, .01), stage.speed.hold = true;
    });
    el.addEventListener('pointermove', ev => {
      if (!down) {
        hover = (k === 'ring' || k === 'end' || k === 'work') && ev.pointerType === 'mouse' ? hit(ev.clientX, ev.clientY, sheets)?.i ?? -1 : -1;
        const step = k === 'steps' && hit(ev.clientX, ev.clientY, steps.map(s => s.box));
        el.style.cursor = hover >= 0 || step ? 'pointer' : k === 'speed' ? 'pointer' : 'grab';
        return;
      }
      const dx = ev.clientX - down.last; down.last = ev.clientX;
      if (Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 7) down.moved = true;
      if (!down.moved) return;
      hover = -1;
      if (k === 'ring' || k === 'end') { spin.drag = true; spin.a += dx / (stage[k].w * .42); spin.v = mix(spin.v, dx / (stage[k].w * .42), .5); }
      if (row) {
        const r = $(row); r.style.scrollSnapType = 'none';
        r.scrollLeft = (down.from - (ev.clientX - down.x) / (stage[k].w * .5)) * r.clientWidth;
      }
    });
    const up = ev => {
      if (!down) return;
      const d = down; down = null; spin.drag = false; stage.speed.hold = false;
      if (ev.pointerType !== 'mouse') mouse.in = '';
      if (row && d.moved) {
        const r = $(row), dx = ev.clientX - d.x;
        let to = Math.round(place(r));
        if (to === Math.round(d.from) && Math.abs(dx) > 30) to -= Math.sign(dx);
        goTo(r, to);
        setTimeout(() => { r.style.scrollSnapType = ''; }, 650);
      }
      if (d.moved || ev.type !== 'pointerup') return;
      if (k === 'ring' || k === 'end') { const p = hit(ev.clientX, ev.clientY, sheets); if (p) openProject(p.i); }
      if (k === 'work') {
        const p = hit(ev.clientX, ev.clientY, sheets), now = Math.round(place($(row)));
        if (p) p.i === now ? openProject(p.i) : goTo($(row), p.i);
      }
      if (k === 'steps') { const p = hit(ev.clientX, ev.clientY, steps.map(s => s.box)); if (p) goTo($(row), p.job); }
      if (k === 'skills') burst();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  /* ---------- Loop ---------- */
  measure();
  spin.a = -Math.atan(stage.ring.x / D); // turn the first page towards the viewer
  let last = performance.now(), scrolled = scrollY, slow = 0, frames = 0;
  gl.setAnimationLoop(now => {
    const dt = Math.min((now - last) / 1000, .1); last = now;
    if (viewer.open || document.hidden) return;
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) size();
    if (!calm.matches) { time += dt; }
    first += dt;
    mouse.x += ((mouse.tx || 0) - mouse.x) * Math.min(1, dt * 5);
    mouse.y += ((mouse.ty || 0) - mouse.y) * Math.min(1, dt * 5);
    const moved = scrollY - scrolled; scrolled = scrollY;
    if (!spin.drag) {
      const idle = calm.matches || hover >= 0 || first < 6 ? 0 : -.0026;
      spin.v += (idle - spin.v) * Math.min(1, dt * 1.8);
      spin.a += spin.v * dt * 60;
      if (!calm.matches) spin.a -= moved * .0012;
    } else spin.v *= .9;
    rush += ((stage.speed.hold ? 1 : 0) - rush) * Math.min(1, dt * (stage.speed.hold ? 2 : 3));
    if (!calm.matches || stage.speed.hold) travel = (travel + dt * (.05 + rush * .75)) % 1;
    pages.forEach((p, i) => { p.lift += ((hover === i ? 1 : 0) - p.lift) * Math.min(1, dt * 10); });

    measure();
    movePages(); moveStairs(dt); moveBalls(dt);
    if (stage.work.on) sharpen(place($('r-work')));
    const tip = $('tip');
    tip.textContent = hover >= 0 ? projects[hover].name : tip.textContent;
    tip.style.opacity = hover >= 0 && mouse.in !== 'work' ? 1 : 0;
    tip.style.transform = `translate(${mouse.px + 16}px, ${mouse.py + 18}px)`;
    gl.render(scene, cam);

    // Drop resolution on devices that can't keep up
    frames++; if (dt > .024) slow++;
    if (frames === 90) { if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr - .4); size(); } frames = slow = 0; }
  });
}
