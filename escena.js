// Escenas 3D: el globo nocturno con el trineo y el aterrizaje en Vigo.
// Uso: const e = crearEscena(canvas, paradas, casa); e.frame(estado, dt)
function crearEscena(canvas, STOPS, HOME) {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.25;
  const cam = new T.PerspectiveCamera(50, 1, .05, 3000);
  let W = 0, H = 0;
  const sizer = new ResizeObserver(() => { W = canvas.parentElement.clientWidth; H = canvas.parentElement.clientHeight; if (W && H) { gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix() } });
  sizer.observe(canvas.parentElement);

  // ---------- Utilidades
  const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t };
  const dot = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffffffcc'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64) });
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .6, ...o });
  const mesh = (g, m, x = 0, y = 0, z = 0, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p?.add(o); return o };
  const glow = (c, s, o = 1) => { const p = new T.Sprite(new T.SpriteMaterial({ map: dot, color: c, toneMapped: false, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: o })); p.scale.setScalar(s); return p };
  const label = (txt, col = '#fff') => {
    const make = () => canvasTex(512, 96, x => { x.font = '800 52px Grandstander,"Trebuchet MS",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = '#04141d'; x.strokeText(txt, 256, 50); x.fillStyle = col; x.fillText(txt, 256, 50) });
    const s = new T.Sprite(new T.SpriteMaterial({ map: make(), toneMapped: false, depthTest: false, transparent: true, sizeAttenuation: false })); s.renderOrder = 9; document.fonts?.load('800 52px Grandstander').then(() => { s.material.map = make() }).catch(() => { }); return s;
  };
  const points = (arr, size, col, atten = true) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); return new T.Points(g, new T.PointsMaterial({ map: dot, size, color: col, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending, sizeAttenuation: atten })) };
  const starField = (r, up) => { const a = []; for (let i = 0; i < 1300; i++) { const v = V(rnd(-1, 1), up ? Math.random() : rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(r); a.push(...v) } return points(a, 3, '#dff3ff', false) };

  class Sparks {
    constructor(n, size, parent) {
      this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(1e5); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.b = new Float32Array(n * 3); this.l = new Float32Array(n); this.m = new Float32Array(n).fill(1);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('color', new T.BufferAttribute(this.c, 3));
      this.o = new T.Points(g, new T.PointsMaterial({ map: dot, size, toneMapped: false, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.o.frustumCulled = false; parent.add(this.o);
    }
    add(p, v, col, life) { const i = this.i++ % this.n, k = i * 3; p.toArray(this.p, k); v.toArray(this.v, k); this.b[k] = col.r; this.b[k + 1] = col.g; this.b[k + 2] = col.b; this.l[i] = this.m[i] = life }
    step(dt, g = 0) {
      for (let i = 0; i < this.n; i++) { if (this.l[i] <= 0) continue; const k = i * 3, a = Math.max(0, (this.l[i] -= dt) / this.m[i]); this.v[k + 1] -= g * dt; for (let j = 0; j < 3; j++) { this.p[k + j] += this.v[k + j] * dt; this.c[k + j] = this.b[k + j] * a } if (!a) this.p[k] = 1e5 }
      this.o.geometry.attributes.position.needsUpdate = this.o.geometry.attributes.color.needsUpdate = true;
    }
  }
  const GOLD = new T.Color('#ffc95e'), WHITE = new T.Color('#fff'), PARTY = ['#ff4b4b', '#ffd257', '#5fe3a1', '#6fd0ff', '#ff8be0', '#fff'].map(c => new T.Color(c));

  // ---------- Trineo y renos. Mira hacia +Z, arriba es +Y
  function makeSleigh() {
    const g = new T.Group(), red = mat('#d3222b', { roughness: .3, metalness: .15 }), dark = mat('#8d101c'), gold = mat('#ffc64a', { metalness: .7, roughness: .25, emissive: '#7a4a00', emissiveIntensity: .5 }), white = mat('#fff', { emissive: '#8899a0', emissiveIntensity: .25 }), skin = mat('#f2bd98'), brown = mat('#8a5730'), fur = mat('#9c6236', { emissive: '#2a1408', emissiveIntensity: .5 }), cream = mat('#ecd9b4'), black = mat('#1a1412');
    const ball = new T.SphereGeometry(1, 18, 14), B = (m, r, x, y, z, p, sx = 1, sy = 1, sz = 1) => { const o = mesh(ball, m, x, y, z, p); o.scale.set(r * sx, r * sy, r * sz); return o };
    const tube = (pts, r, m, p) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a => V(...a))), 28, r, 6), m, 0, 0, 0, p);
    const car = new T.Group(); g.add(car);
    const s = new T.Shape(); s.moveTo(-2, 2.5); s.quadraticCurveTo(-2.5, .7, -1.5, .5); s.lineTo(1.2, .5); s.quadraticCurveTo(2.4, .6, 2.5, 2); s.quadraticCurveTo(2, 1.500, 1.2, 1.45); s.lineTo(-.6, 1.45); s.quadraticCurveTo(-1.3, 1.6, -2, 2.5);
    const body = new T.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 3, curveSegments: 14 }); body.translate(0, 0, -.9); body.rotateY(-Math.PI / 2); mesh(body, red, 0, 0, 0, car);
    for (const x of [-1.04, 1.04]) {
      tube([[x, 2.55, -2.05], [x, 1.65, -1.2], [x, 1.5, -.4], [x, 1.5, 1.1], [x, 1.75, 2], [x, 2.1, 2.55]], .08, gold, car);
      tube([[x, .75, -1.7], [x, .7, 0], [x, .8, 1.6]], .05, gold, car);
      tube([[x, 0, -2.4], [x, -.05, 0], [x, 0, 2], [x, .45, 3], [x, 1.05, 3], [x, 1.1, 2.6]], .09, gold, car);
      for (const z of [-1.2, 1.1]) mesh(new T.CylinderGeometry(.05, .05, .7), gold, x, .3, z, car);
    }
    B(brown, 1, 0, 2.25, -1, car, .95, 1.05, .85); mesh(new T.TorusGeometry(.35, .09, 8, 16), gold, 0, 3.15, -1, car).rotation.x = Math.PI / 2; B(brown, .42, 0, 3.4, -1, car);
    [['#2ba6b5', .6, 2.9, -.45, .55], ['#49a84f', -.65, 2.75, -.5, .5], ['#e8e2ff', -.35, 3, -1.75, .6], ['#e05a9b', .55, 2.65, -1.8, .55]].forEach(([c, x, y, z, w]) => { const b = mesh(new T.BoxGeometry(w, w, w), mat(c, { emissive: c, emissiveIntensity: .25 }), x, y, z, car); b.rotation.set(.2, rnd(0, 1.5), .15); mesh(new T.BoxGeometry(w * 1.03, w * 1.03, w * .2), gold, 0, 0, 0, b); mesh(new T.BoxGeometry(w * .2, w * 1.03, w * 1.03), gold, 0, 0, 0, b) });
    // Papá Noel
    const santa = new T.Group(); santa.position.set(0, 1.35, .75); car.add(santa);
    B(red, .72, 0, .65, 0, santa, 1, 1.05, .9); mesh(new T.TorusGeometry(.67, .09, 8, 24), black, 0, .55, 0, santa).rotation.x = Math.PI / 2; B(gold, .13, 0, .55, .68, santa);
    B(white, .5, 0, 1.22, 0, santa, 1, .35, .95); B(skin, .43, 0, 1.65, .03, santa); B(white, .4, 0, 1.42, .24, santa, 1, 1.05, .7); B(skin, .1, 0, 1.68, .47, santa); for (const x of [-.16, .16]) { B(black, .05, x, 1.8, .41, santa); B(white, .17, x * .8, 1.58, .42, santa, 1.2, .5, .6) }
    mesh(new T.TorusGeometry(.4, .11, 10, 24), white, 0, 1.92, 0, santa).rotation.x = Math.PI / 2; const hat = mesh(new T.ConeGeometry(.4, .95, 18), red, 0, 2.35, -.12, santa); hat.rotation.x = -.35; B(white, .15, 0, 2.8, -.3, santa);
    const arms = [-1, 1].map(k => { const a = new T.Group(); a.position.set(k * .6, 1, .1); santa.add(a); const c = mesh(new T.CapsuleGeometry(.17, .6, 4, 10), red, 0, 0, .35, a); c.rotation.x = Math.PI / 2; B(white, .2, 0, 0, .72, a); B(black, .17, 0, 0, .9, a); return a });
    // Renos
    const legs = [], deer = [], cap = new T.CapsuleGeometry(1, 1, 4, 10);
    const C = (m, r, l, p) => { const o = mesh(cap, m, 0, 0, 0, p); o.scale.set(r, l / 3, r); return o };
    function makeDeer(x, z, leader) {
      const d = new T.Group(); d.position.set(x, .35, z); g.add(d); deer.push(d);
      const b = C(fur, .36, 1.75, d); b.rotation.x = Math.PI / 2; b.position.y = 1.15; B(cream, .3, 0, 1, .1, d, .8, .7, 1.8);
      const n = C(fur, .2, 1.1, d); n.position.set(0, 1.65, .85); n.rotation.x = .55; B(fur, .27, 0, 2.1, 1.15, d, .85, .85, 1.1); B(cream, .17, 0, 2.02, 1.45, d, .9, .8, 1.2);
      B(leader ? mat('#ff2a2a', { emissive: '#ff1010', emissiveIntensity: 3 }) : black, leader ? .13 : .07, 0, 2.07, 1.66, d); if (leader) { const q = glow('#ff3a2a', 1.7, .9); q.position.set(0, 2.07, 1.7); d.add(q) }
      for (const k of [-1, 1]) { B(black, .045, k * .2, 2.2, 1.3, d); const e = B(fur, .16, k * .3, 2.3, .98, d, 1.2, .5, .4); e.rotation.z = k * .5; tube([[k * .1, 2.3, 1.05], [k * .3, 2.7, .9], [k * .55, 3, .95], [k * .5, 3.35, 1.1]], .045, cream, d); tube([[k * .28, 2.65, .92], [k * .3, 2.85, 1.2], [k * .25, 3.05, 1.3]], .035, cream, d); tube([[k * .5, 2.95, .95], [k * .75, 3.15, .9], [k * .8, 3.35, .95]], .035, cream, d) }
      const col = mesh(new T.TorusGeometry(.27, .07, 8, 18), red, 0, 1.55, .78, d); col.rotation.x = -1; B(gold, .09, 0, 1.3, 1.02, d); mesh(new T.TorusGeometry(.38, .05, 8, 18), red, 0, 1.15, .1, d);
      B(white, .14, 0, 1.45, -.88, d);
      for (const [lx, lz, ph] of [[-.2, .6, 0], [.2, .6, .5], [-.2, -.6, 3], [.2, -.6, 3.5]]) { const l = new T.Group(); l.position.set(lx, 1, lz); d.add(l); const u = C(fur, .1, .95, l); u.position.y = -.4; B(black, .1, 0, -.88, 0, l); legs.push([l, ph + z]) }
    }
    for (const z of [4.6, 7.2, 9.8]) for (const x of [-.75, .75]) makeDeer(x, z); makeDeer(0, 12.2, true);
    for (const x of [-.75, .75]) tube([[x * .4, 2.35, 1.6], [x, 1.7, 4], [x * 1.45, 1.6, 7.2], [x * 1.3, 1.6, 10], [x * .45, 1.6, 12.2]], .035, gold, g);
    const lamp = new T.PointLight('#ffb35c', 14, 12, 1.6); lamp.position.set(0, 4, 2.6); g.add(lamp);
    const fwd = new T.DirectionalLight; fwd.visible = false;
    const root = new T.Group(); g.position.z = -4.5; root.add(g);
    return { root, animate(t, fly) { legs.forEach(([l, p]) => l.rotation.x = Math.sin(t * 9 + p) * .75 * fly); deer.forEach((d, i) => d.position.y = .35 * fly + (fly ? Math.sin(t * 4.5 + i * .8) * .16 * fly : -.1)); car.rotation.x = Math.sin(t * 2.1) * .04 * fly; car.position.y = Math.sin(t * 2.1) * .1 * fly; arms[1].rotation.x = -1.6 + Math.sin(t * 6) * .35; arms[1].rotation.z = .3 } };
  }

  // ---------- Globo
  const R = 100, world = new T.Scene(); world.background = new T.Color('#030d16');
  const at = ([lon, lat], r = 1) => { const p = (90 - lat) * Math.PI / 180, t = (lon + 180) * Math.PI / 180; return V(-Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)).multiplyScalar(r) };
  world.add(starField(1400)); world.add(new T.HemisphereLight('#cfeaff', '#456', 1.7)); const moon = new T.DirectionalLight('#e5f2ff', 1.9); world.add(moon, moon.target);
  const earth = mesh(new T.SphereGeometry(R, 96, 64), new T.MeshBasicMaterial({ color: '#0b3044' }), 0, 0, 0, world);
  const air = (r, side, pow, k) => mesh(new T.SphereGeometry(r, 64, 48), new T.ShaderMaterial({ side, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec3 n,e;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: `varying vec3 n,e;void main(){float d=${side === T.BackSide ? 'max(0.,dot(-n,e))' : '1.-max(0.,dot(n,e))'};gl_FragColor=vec4(.25,.72,.85,1.)*pow(d,${pow})*${k};}` }), 0, 0, 0, world);
  air(R * 1.16, T.BackSide, '3.2', '1.6'); air(R * 1.002, T.FrontSide, '3.', '.8');
  const aurora = new T.Group(); world.add(aurora); const auroraMat = new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u;uniform float t;void main(){u=uv;vec3 p=position;float a=uv.x*6.2832;p.xz*=1.+.09*sin(a*5.+t*.5)+.05*sin(a*11.-t*.8);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec2 u;uniform float t;void main(){float a=u.x*6.2832;float s=.55+.45*sin(a*37.+t*1.3+sin(a*9.+t))*sin(a*7.-t*.6);float f=smoothstep(0.,.12,u.y)*pow(1.-u.y,1.7);gl_FragColor=vec4(mix(vec3(.15,1.,.55),vec3(.75,.25,.9),u.y),1.)*f*s*.75;}' });
  for (const [r, y, h] of [[34, 101, 13], [27, 103, 10]]) mesh(new T.CylinderGeometry(r * 1.08, r, h, 200, 8, true), auroraMat, 0, y, 0, aurora);
  let nightImg = null, near = null, patch = null;
  new T.TextureLoader().load('noche.jpg', t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; earth.material = new T.MeshBasicMaterial({ map: t, color: '#ffffff' }); earth.material.color.setRGB(3.1, 2.9, 2.5); nightImg = t.image; addPatch(); paintLand() });
  const lines = (mp, r, col, op) => { const a = []; for (const poly of mp) for (const ring of poly) for (let i = 1; i < ring.length; i++) { if (ring[i][0] === ring[i - 1][0] && (Math.abs(ring[i][0]) === 25 || ring[i][0] === 16)) continue; a.push(...at(ring[i - 1], r), ...at(ring[i], r)) } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); return new T.LineSegments(g, new T.LineBasicMaterial({ color: col, transparent: true, opacity: op })) };
  let coast, coastNear, lands = null;
  // Aclara la tierra firme sobre la foto nocturna para distinguir bien los continentes
  function paintLand() {
    if (!nightImg || !lands) return; const w = 4096, h = 2048;
    earth.material.map = canvasTex(w, h, x => { x.drawImage(nightImg, 0, 0, w, h); x.globalCompositeOperation = 'lighter'; x.fillStyle = '#0d2826'; x.beginPath();
      for (const poly of lands) for (const ring of poly) {
        // Los continentes que cruzan el meridiano 180 se dibujan seguidos y repetidos a ambos lados
        const q = [ring[0].slice()]; for (let i = 1; i < ring.length; i++) { let a = ring[i][0]; const b = q[i - 1][0]; while (a - b > 180) a -= 360; while (a - b < -180) a += 360; q.push([a, ring[i][1]]) }
        const a0 = q[0][0], a1 = q[q.length - 1][0]; if (Math.abs(a1 - a0) > 180) q.push([a1, -90], [a0, -90]);
        const lo = Math.min(...q.map(c => c[0])), hi = Math.max(...q.map(c => c[0]));
        for (const o of [-360, 0, 360]) { if (hi + o < -180 || lo + o > 180) continue; q.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a + o + 180) / 360 * w, (90 - b) / 180 * h)); x.closePath() }
      }
      x.fill('evenodd') });
    earth.material.map.anisotropy = 8; earth.material.needsUpdate = true;
  }
  fetch('tierra.json').then(r => r.json()).then(j => { near = j.near.coordinates; coast = lines(j.world.coordinates, R * 1.0012, '#66c6d8', .5); coastNear = lines(near, R * 1.0008, '#9beaf5', .9); coastNear.visible = false; world.add(coast, coastNear); lands = j.world.coordinates; addPatch(); paintLand() }).catch(() => { });
  function addPatch() {
    if (!nightImg || !near || patch) return; const [x0, x1, y0, y1] = [-19, 9, 33, 50], w = 2048, h = 1243;
    const t = canvasTex(w, h, x => {
      x.fillStyle = '#07293b'; x.fillRect(0, 0, w, h); const px = (l) => (l - x0) / (x1 - x0) * w, py = l => (y1 - l) / (y1 - y0) * h;
      x.beginPath(); for (const poly of near) for (const ring of poly) { ring.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](px(a), py(b))); x.closePath() }
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3f6f74'); g.addColorStop(1, '#2b5259'); x.save(); x.shadowColor = '#57c7d8'; x.shadowBlur = 40; x.fillStyle = g; x.fill('evenodd'); x.restore(); x.save(); x.clip('evenodd');
      x.globalCompositeOperation = 'lighter'; const iw = nightImg.width, ih = nightImg.height; x.filter = 'blur(3px)'; x.drawImage(nightImg, (x0 + 180) / 360 * iw, (90 - y1) / 180 * ih, (x1 - x0) / 360 * iw, (y1 - y0) / 180 * ih, 0, 0, w, h); x.filter = 'none';
      const towns = [[-8.72, 42.23, 9], [-8.64, 42.43, 5], [-8.54, 42.88, 7], [-8.4, 43.36, 9], [-7.86, 42.34, 6], [-7.56, 43.01, 5], [-8.23, 43.49, 5], [-8.77, 42.6, 4], [-8.61, 41.15, 12], [-8.42, 41.55, 6], [-2.93, 43.26, 9], [-3.7, 40.42, 16], [2.17, 41.39, 14], [-5.85, 43.36, 7], [-9.14, 38.72, 13], [-3.8, 43.46, 5], [-4.72, 41.65, 6], [-.38, 39.47, 10], [-5.98, 37.39, 10]];
      for (const [a, b, s] of towns) for (let i = 0; i < s * 34; i++) { const q = Math.random() ** 1.8 * s * 2.1, k = Math.random() * 6.283; x.fillStyle = ['#ffd889', '#ffb84d', '#fff1cf'][i % 3]; x.globalAlpha = rnd(.35, 1); x.fillRect(px(a) + Math.cos(k) * q, py(b) + Math.sin(k) * q * .8, 1.6, 1.6) }
      x.restore(); x.globalCompositeOperation = 'destination-out';
      for (const [a, b, c, d] of [[0, 0, w * .2, 0], [w, 0, w * .8, 0], [0, 0, 0, h * .2], [0, h, 0, h * .8]]) { const q = x.createLinearGradient(a, b, c, d); q.addColorStop(0, '#000'); q.addColorStop(1, '#0000'); x.fillStyle = q; x.fillRect(0, 0, w, h) }
    });
    const rad = Math.PI / 180; patch = mesh(new T.SphereGeometry(R * 1.0004, 48, 40, (x0 + 180) * rad, (x1 - x0) * rad, (90 - y1) * rad, (y1 - y0) * rad), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: 0 }), 0, 0, 0, world);
  }
  const marks = STOPS.map((s, i) => {
    const g = new T.Group(), n = at(s.at), home = i === STOPS.length - 1; g.position.copy(n).multiplyScalar(R); g.quaternion.setFromUnitVectors(V(0, 1, 0), n); world.add(g);
    const beam = mesh(new T.CylinderGeometry(.18, .5, 1, 12, 1, true).translate(0, .5, 0), new T.MeshBasicMaterial({ color: home ? '#ff5147' : '#ffd257', toneMapped: false, transparent: true, opacity: .6, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0, 0, 0, g); beam.scale.y = home ? 16 : 6;
    const q = glow(home ? '#ff5147' : '#ffc95e', 5); q.position.y = .4; g.add(q);
    const ring = mesh(new T.RingGeometry(.9, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff8b80', transparent: true, side: T.DoubleSide, depthWrite: false }), 0, .2, 0, g); ring.visible = false;
    const l = label(home ? 'Vuestra casa' : s.name.replace(/^(el|las) /, ''), home ? '#ffd9d4' : '#fff'); l.position.y = home ? 18 : 7; g.add(l); return { g, n, beam, q, ring, l, home };
  });
  const trailGeo = new T.BufferGeometry(); trailGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(400 * 3), 3)); const trail = new T.Points(trailGeo, new T.PointsMaterial({ map: dot, size: 2, toneMapped: false, color: '#ffb52e', transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false })); trail.frustumCulled = false; world.add(trail); let trailKey = '';
  const sl = makeSleigh(); world.add(sl.root); const dust = new Sparks(500, .8, world);
  const boxes = Array.from({ length: 7 }, (_, i) => { const b = mesh(new T.BoxGeometry(1, 1, 1), mat(['#e0303a', '#2ba6b5', '#49a84f', '#e05a9b'][i % 4], { emissive: '#fff', emissiveIntensity: .12 }), 0, 0, 0, world); mesh(new T.BoxGeometry(1.04, 1.04, .25), mat('#ffd257', { emissive: '#aa7a10' }), 0, 0, 0, b); mesh(new T.BoxGeometry(.25, 1.04, 1.04), mat('#ffd257', { emissive: '#aa7a10' }), 0, 0, 0, b); b.userData.f = i / 7; return b });

  const lonlat = v => [((Math.atan2(v.z, -v.x) * 180 / Math.PI - 180 + 540) % 360) - 180, Math.asin(T.MathUtils.clamp(v.y, -1, 1)) * 180 / Math.PI];
  const homeD = () => 215 / Math.min(1, cam.aspect * 1.05), map = { lon: 0, lat: 0, d: 0, follow: true }; let near1 = 1, lastP = null;
  let chase = true, cv = 1, z = 1, fwd = null, off = [0, 0], held = false, offT = 0, clock = 0, first = true;
  function drawWorld(s, dt) {
    const A = at(s.a.at), B = at(s.b.at), ang = Math.max(1e-5, A.angleTo(B)), sl1 = Math.sin((1 - s.e) * ang) / Math.sin(ang), sl2 = Math.sin(s.e * ang) / Math.sin(ang);
    const n = A.clone().multiplyScalar(sl1).addScaledVector(B, sl2).normalize(); let f = B.clone().addScaledVector(n, -B.dot(n)); if (f.lengthSq() < 1e-9) f = fwd?.clone() || V(0, 0, 1); f.normalize();
    const k = first ? 1 : 1 - Math.exp(-dt * 1.5); fwd = fwd ? fwd.lerp(f, k) : f; fwd.addScaledVector(n, -fwd.dot(n)).normalize();
    const zt = s.h > 1.2 ? 1 : s.h > .33 ? .3 + .7 * (s.h - .33) / .87 : .09 + .21 * s.h / .33; z += (zt - z) * k; cv += ((chase ? 1 : 0) - cv) * k; first = false;
    if (!held && Date.now() - offT > 20000) { off[0] *= 1 - k; off[1] *= 1 - k }
    const alt = 4.5 * z, P = n.clone().multiplyScalar(R + alt), right = n.clone().cross(fwd), chaseD = 30 * z;
    // Cámara 1: detrás del trineo
    const ref = fwd.clone().applyAxisAngle(n, .55 + off[0]), pt = T.MathUtils.clamp(.42 + off[1], .1, 1.5), d1 = chaseD * near1;
    const c1 = P.clone().addScaledVector(n, Math.sin(pt) * d1).addScaledVector(ref, -Math.cos(pt) * d1), l1 = P.clone().addScaledVector(n, .6 * z);
    // Cámara 2: mapa libre, con el norte arriba
    if (map.follow) { const g = lonlat(n); map.lon = g[0]; map.lat = g[1] } if (!map.d) map.d = homeD();
    const n2 = at([map.lon, map.lat]), c2 = n2.clone().multiplyScalar(R + map.d), up2 = V(0, 1, 0).addScaledVector(n2, -n2.y).normalize();
    const w = cv * cv * (3 - 2 * cv);
    cam.position.copy(c2).lerp(c1, w); cam.up.copy(up2).lerp(n, w).normalize(); const look = n2.multiplyScalar(R).lerp(l1, w), d = T.MathUtils.lerp(map.d, d1, w);
    cam.fov = 50; cam.near = Math.min(1, .02 * d); cam.far = 3000; cam.updateProjectionMatrix(); cam.lookAt(look); cam.updateMatrixWorld();
    moon.position.copy(P).addScaledVector(n, 60).addScaledVector(right, 50).addScaledVector(fwd, -30); moon.target.position.copy(P);
    const size = T.MathUtils.lerp(Math.min(map.d, 230) * .0125, chaseD * .026, w); lastP = P; sl.root.position.copy(P); sl.root.scale.setScalar(size); sl.root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, n, fwd)); sl.root.rotateZ(Math.sin(clock * .7) * .1); sl.animate(clock, 1);
    dust.o.material.size = size * .9; if (!calm.matches) for (let i = 0; i < 4; i++) dust.add(P.clone().addScaledVector(fwd, -7 * size).addScaledVector(right, rnd(-1.4, 1.4) * size).addScaledVector(n, rnd(0, 1.5) * size), fwd.clone().multiplyScalar(-rnd(5, 11) * size).addScaledVector(n, -rnd(0, 1.5) * size), Math.random() < .3 ? WHITE : GOLD, rnd(.8, 2.4)); dust.step(dt);
    boxes.forEach(b => { const u = (b.userData.f + clock * .16) % 1; b.visible = !s.flying && s.h > 0 && s.p > 0; b.position.copy(P).addScaledVector(n, -u * alt).addScaledVector(right, Math.sin(b.userData.f * 40) * 3.5 * size).addScaledVector(fwd, (-4 + Math.cos(b.userData.f * 23) * 3) * size); b.scale.setScalar(size * (1.3 - u * .5)); b.rotation.set(clock + b.userData.f * 9, clock * 1.3, 0) });
    aurora.children.forEach((o, i) => o.rotation.y = clock * .02 * (i ? -1 : 1)); auroraMat.uniforms.t.value = clock;
    const close = T.MathUtils.lerp(T.MathUtils.clamp((130 - map.d) / 60, 0, 1), 1 - T.MathUtils.clamp((z - .35) / .35, 0, 1), w); if (patch) { patch.material.opacity = close; patch.visible = close > .01 } if (coast) { const fine = cv > .5 ? close > .5 : map.d < 45; coast.visible = !fine; coastNear.visible = fine }
    const camN = cam.position.clone().normalize(), hz = R / cam.position.length();
    const taken = [], order = marks.map((_, i) => i).sort((a, b) => rank(a) - rank(b)); function rank(i) { return marks[i].home ? -2 : i === s.i ? -1 : Math.abs(i - s.i) }
    for (const i of order) {
      const m = marks[i], done = i < s.i, next = i === s.i, m0 = T.MathUtils.lerp(T.MathUtils.clamp(map.d / 150, .07, 1.4), z, w), facing = m.n.dot(camN) > hz * .97; m.g.scale.setScalar(m0); m.l.scale.set(.3 / m0, .05625 / m0, 1);
      m.beam.visible = cv > .5 ? done || next || m.home : true; m.beam.material.opacity = done || m.home || next ? .6 : .22; m.q.material.opacity = done ? .9 : .5;
      let show = facing && (cv > .5 ? (next || m.home || i === s.i - 1) && m.g.position.distanceTo(P) > 9 * z : map.d < 170 || next || m.home);
      if (show && cv <= .5) { const q = m.g.position.clone().project(cam), x = q.x * W / 2, y = q.y * H / 2; show = !taken.some(t => Math.abs(t[0] - x) < 105 && Math.abs(t[1] - y) < 24); if (show) taken.push([x, y]) } m.l.visible = show;
      if (m.home || next) { const u = (clock * .5) % 1; m.ring.visible = true; m.ring.scale.setScalar(1 + u * 7); m.ring.material.opacity = 1 - u } else m.ring.visible = false;
    }
    const key = s.i + ':' + Math.floor(s.e * 60); if (key !== trailKey) { trailKey = key; const a = trailGeo.attributes.position; let c = 0; for (let i = Math.max(1, s.i - 6); i <= s.i; i++) { const x = at(STOPS[i - 1].at), y = at(STOPS[i].at), g = x.angleTo(y) || 1e-5, m = i === s.i ? s.e : 1; for (let j = 0; j < 55 * m; j++) { const u = j / 55, q = x.clone().multiplyScalar(Math.sin((1 - u) * g) / Math.sin(g)).addScaledVector(y, Math.sin(u * g) / Math.sin(g)).normalize().multiplyScalar(R + .4); a.setXYZ(c++, q.x, q.y, q.z) } } trailGeo.setDrawRange(0, c); a.needsUpdate = true } trail.material.size = (cv > .5 ? .75 * z : 2 * Math.min(1, map.d / 215));
    gl.render(world, cam);
  }

  // ---------- Vigo de noche
  let vigo = null;
  function makeVigo() {
    const sc = new T.Scene(), up = []; sc.fog = new T.Fog('#123a52', 160, 1100);
    sc.background = canvasTex(8, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#03101d'); g.addColorStop(.55, '#0c3049'); g.addColorStop(.8, '#2a6076'); g.addColorStop(1, '#4b7f86'); x.fillStyle = g; x.fillRect(0, 0, w, h) });
    const st = starField(1300, true); st.material.fog = false; sc.add(st); sc.add(new T.HemisphereLight('#bfe2ff', '#3a2a20', 1.5)); const ml = new T.DirectionalLight('#dcecff', 1.7); ml.position.set(-60, 120, 80); sc.add(ml);
    const sea = mesh(new T.PlaneGeometry(2600, 1200).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float t;void main(){float w=sin(p.z*.35+t*1.4+sin(p.x*.06+t)*2.)*sin(p.x*.11-t*.7+p.z*.05);float m=exp(-pow((p.x+58.)/42.,2.));vec3 c=mix(vec3(.015,.07,.11),vec3(.05,.17,.23),smoothstep(500.,-600.,p.z));gl_FragColor=vec4(c+vec3(.8,.85,.75)*smoothstep(.35,1.,w)*(m*.6+.05),1.);\n#include <colorspace_fragment>\n}' }), 0, 0, -600, sc);
    const hill = (x, z, w, h, d, c) => { const o = mesh(new T.SphereGeometry(1, 28, 14, 0, 7, 0, Math.PI / 2), mat(c, { roughness: 1 }), x, -1, z, sc); o.scale.set(w, h, d) };
    // Islas Cíes, península do Morrazo
    hill(-120, -640, 70, 46, 30, '#1d4a4e'); hill(-60, -650, 44, 30, 28, '#1a4448'); hill(30, -640, 60, 40, 30, '#1d4a4e'); hill(230, -480, 190, 60, 90, '#163c40'); hill(330, -400, 160, 80, 90, '#123438'); hill(-320, -420, 170, 60, 100, '#143a3e');
    const lh = glow('#fff2b0', 14); lh.position.set(-120, 48, -630); sc.add(lh); up.push(t => lh.material.opacity = Math.max(0, Math.sin(t * 1.5)) ** 6);
    { const a = []; for (let i = 0; i < 260; i++) a.push(rnd(70, 420), rnd(2, 16), -rnd(345, 395)); for (let i = 0; i < 90; i++) a.push(rnd(-420, -210), rnd(2, 14), -rnd(300, 330)); sc.add(points(a, 4, '#ffca7a')) }
    // Puente de Rande
    { const g = new T.Group(); g.position.set(120, 0, -330); g.rotation.y = -.5; sc.add(g); const m = mat('#cfd8d8', { emissive: '#48606a' }), a = []; mesh(new T.BoxGeometry(170, 1.500, 4), m, 0, 16, 0, g); for (const x of [-42, 42]) { mesh(new T.BoxGeometry(3, 56, 4), m, x, 28, 0, g); for (let i = 1; i < 7; i++) for (const k of [-1, 1]) { const q = []; q.push(V(x, 54 - i, 0), V(x + k * i * 6, 17, 0)); g.add(new T.Line(new T.BufferGeometry().setFromPoints(q), new T.LineBasicMaterial({ color: '#a9d5e2' }))) } a.push(x, 57, 0) } for (let x = -84; x < 85; x += 7) a.push(x, 18.5, 0); g.add(points(a, 5, '#ffe1a0')) }
    // Edificios
    const win = [0, 1, 2].map(() => canvasTex(64, 128, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) if (Math.random() < .55) { x.fillStyle = ['#ffd98c', '#ffbf5e', '#fff0c8', '#ff9d5c'][Math.random() * 4 | 0]; x.fillRect(5 + i * 15, 6 + j * 13.5, 9, 8) } }));
    const list = []; for (let z = -26; z > -150; z -= 13) for (let x = -130; x <= 130; x += 11.5) { const px = x + rnd(-1.5, 1.5), top = 22 + (z + 26) * .125 + rnd(-4, 4.5); if (Math.hypot(px - 25, z + 92) < 17 || Math.hypot(px + 22, z + 88) < 15 || (Math.abs(px) < 5 && z > -90)) continue; list.push([px, z + rnd(-1.5, 1.5), top, rnd(8, 10.5), rnd(8.5, 11)]) }
    for (const x of [-48, -34, 33, 47, 60, -62]) for (const z of [-10, 6]) list.push([x, z, rnd(21, 28), 12, 14]);
    const box = new T.BoxGeometry(1, 1, 1), D = new T.Object3D, snowM = mat('#eaf4f6', { emissive: '#5b7f8c', emissiveIntensity: .35 }), caps = new T.InstancedMesh(box, snowM, list.length); sc.add(caps);
    win.forEach((w, q) => { const L = list.filter((_, i) => i % 3 === q), im = new T.InstancedMesh(box, new T.MeshStandardMaterial({ color: '#fff', roughness: .9, emissiveMap: w, emissive: '#fff', emissiveIntensity: 1 }), L.length); L.forEach(([x, z, h, a, b], i) => { D.position.set(x, h / 2, z); D.scale.set(a, h, b); D.updateMatrix(); im.setMatrixAt(i, D.matrix); im.setColorAt(i, new T.Color(['#8b7c70', '#6c7c85', '#94836c', '#5d6e78', '#7d6660'][Math.random() * 5 | 0])) }); sc.add(im) });
    list.forEach(([x, z, h, a, b], i) => { D.position.set(x, h + .3, z); D.scale.set(a + .3, .7, b + .3); D.updateMatrix(); caps.setMatrixAt(i, D.matrix) });
    mesh(new T.BoxGeometry(320, 3, 170), mat('#33464d'), 0, .2, -70, sc);
    { const a = []; for (let i = 0; i < 9; i++) for (let k = 0; k <= 24; k++) { const u = k / 24; a.push(-5 + 10 * u, 20 - Math.sin(u * Math.PI) * 2.5, -30 - i * 8) } sc.add(points(a, 1.5, '#fff0b8')) }
    // Gran árbol de luces y noria
    const tree = new T.Group(); tree.position.set(25, 2, -92); sc.add(tree); mesh(new T.ConeGeometry(12, 46, 32, 1, true), new T.MeshBasicMaterial({ color: '#0d5a3c', transparent: true, opacity: .55 }), 0, 24, 0, tree);
    const lay = PARTY.slice(0, 5).map((c, q) => { const a = []; for (let i = 0; i < 190; i++) { const u = i / 190, r = 12.3 * (1 - u), k = u * 38 + q * 1.257; a.push(Math.cos(k) * r, 1 + u * 46, Math.sin(k) * r) } const p = points(a, 2.3, c); tree.add(p); return p }); const top = glow('#fff3b0', 17); top.position.y = 49; tree.add(top); { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.5 : 3.6, k = i * Math.PI / 5; s[i ? 'lineTo' : 'moveTo'](Math.sin(k) * r, Math.cos(k) * r) } const o = mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: '#fff0a0', side: T.DoubleSide }), 0, 49.500, 0, tree); up.push(t => { o.rotation.y = t; tree.rotation.y = t * .25; lay.forEach((p, i) => p.material.opacity = .55 + .45 * Math.sin(t * 3 + i * 1.257)) }) }
    const wheel = new T.Group(); wheel.position.set(-22, 27, -88); sc.add(wheel); { const m = new T.MeshBasicMaterial({ color: '#bfeaff' }), a = [], b = []; for (const r of [15, 13]) mesh(new T.TorusGeometry(r, .22, 6, 64), m, 0, 0, 0, wheel); for (let i = 0; i < 16; i++) { const k = i * Math.PI / 8; const s = mesh(new T.BoxGeometry(.2, 30, .2), m, 0, 0, 0, wheel); s.rotation.z = k; for (let j = 2; j < 15; j += 1.6) (i % 2 ? a : b).push(Math.cos(k) * j, Math.sin(k) * j, .5); mesh(new T.SphereGeometry(1.2, 10, 8), mat(PARTY[i % 5], { emissive: PARTY[i % 5], emissiveIntensity: .7 }), Math.cos(k) * 16, Math.sin(k) * 16, 0, wheel) } wheel.add(points(a, 2, '#ff6b8b'), points(b, 2, '#7fe9ff')); for (const k of [-1, 1]) { const l = mesh(new T.BoxGeometry(.8, 30, .8), m, -22 + k * 5, 12, -88, sc); l.rotation.z = k * .33 } up.push(t => wheel.rotation.z = t * .22) }
    // La terraza donde aterriza
    const te = new T.Group(); te.position.set(0, 30, 0); sc.add(te); const wall = mat('#c9b8a0'), wood = mat('#8c6240');
    mesh(new T.BoxGeometry(26, 34, 17), new T.MeshStandardMaterial({ color: '#a5644f', emissiveMap: win[0], emissive: '#ffb45a', emissiveIntensity: 1.3 }), 0, -17.500, 0, te); mesh(new T.BoxGeometry(27, 1, 18), wall, 0, -.500, 0, te); mesh(new T.BoxGeometry(25.6, .3, 16.6), snowM, 0, 0, 0, te);
    for (const [x, z, a, b] of [[0, -8.7, 27, .5], [-13.3, 0, .5, 18], [13.3, 0, .5, 18], [0, 8.7, 27, .5]]) { mesh(new T.BoxGeometry(a, 1.2, b), wall, x, .6, z, te); mesh(new T.BoxGeometry(a + .3, .25, b + .3), snowM, x, 1.3, z, te) }
    const hut = new T.Group(); hut.position.set(9.3, 0, -5.4); te.add(hut); mesh(new T.BoxGeometry(6.500, 5, 5), wall, 0, 2.5, 0, hut); mesh(new T.BoxGeometry(7.2, .7, 5.7), snowM, 0, 5.3, 0, hut); mesh(new T.PlaneGeometry(1.7, 3.4), wood, -1.4, 1.8, 2.52, hut); mesh(new T.PlaneGeometry(2, 1.8), new T.MeshBasicMaterial({ color: '#ffd583' }), 1.500, 2.5, 2.52, hut); mesh(new T.TorusGeometry(.55, .16, 8, 18), mat('#2f8f4e', { emissive: '#0d3a1c' }), -1.4, 2.7, 2.6, hut); mesh(new T.BoxGeometry(1.4, 2.6, 1.4), mat('#9a4f3c'), 2, 6.5, -1, hut); mesh(new T.BoxGeometry(1.8, .4, 1.8), snowM, 2, 7.9, -1, hut);
    for (const [x, z] of [[-11.5, -6.8], [-8.4, -7], [3, -7]]) { mesh(new T.CylinderGeometry(.6, .45, .9, 12), mat('#a4553a'), x, .6, z, te); for (let i = 0; i < 3; i++) mesh(new T.ConeGeometry(1.25 - i * .3, 1.5, 12), mat('#2c7d4c', { emissive: '#0c3018' }), x, 1.7 + i * .85, z, te); const a = []; for (let i = 0; i < 26; i++) { const u = i / 26, k = i * 2.4; a.push(x + Math.cos(k) * 1.2 * (1 - u), 1.2 + u * 3, z + Math.sin(k) * 1.2 * (1 - u)) } te.add(points(a, .75, '#ffe08a')); const s = glow('#fff2b0', 1.8); s.position.set(x, 4.3, z); te.add(s) }
    { const poles = [[-13, -8.4], [13, -8.4], [13, 8.4], [-13, 8.4]], cols = PARTY.slice(0, 5).map(() => []); poles.forEach(([x, z], i) => { mesh(new T.CylinderGeometry(.12, .12, 7), wood, x, 3.5, z, te); if (i === 2) return; const [x2, z2] = poles[(i + 1) % 4]; for (let k = 0; k <= 26; k++) { const u = k / 26; cols[k % 5].push(x + (x2 - x) * u, 7 - Math.sin(u * Math.PI) * 1.8, z + (z2 - z) * u) } }); cols.forEach((a, i) => { const p = points(a, 1.7, PARTY[i]); te.add(p); up.push(t => p.material.opacity = .65 + .35 * Math.sin(t * 2.500 + i * 1.3)) }) }
    const pl = new T.PointLight('#ffb765', 260, 32, 1.7); pl.position.set(0, 7, 2); te.add(pl);
    const smoke = new Sparks(60, 2.4, sc), burst = new Sparks(1800, 4.5, sc), gold = new Sparks(500, 1, sc); smoke.o.material.opacity = .25;
    const snow = []; for (let i = 0; i < 900; i++) snow.push(rnd(-60, 60), rnd(0, 80), rnd(-90, 40)); const sp = points(snow, .55, '#fff'); sc.add(sp); up.push((t, dt) => { if (calm.matches) return; const a = sp.geometry.attributes.position; for (let i = 0; i < 900; i++) { let y = a.getY(i) - dt * (3 + i % 4); if (y < 0) y += 80; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * dt * .8) } a.needsUpdate = true });
    const s2 = makeSleigh(); s2.root.scale.setScalar(.95); sc.add(s2.root); const curve = new T.CatmullRomCurve3([[70, 95, -520], [55, 72, -300], [38, 62, -150], [-14, 56, -95], [-34, 48, -52], [-32, 41, -16], [-15, 34.5, 1.500], [0, 30.6, 2.5]].map(a => V(...a)), false, 'centripetal');
    return { sc, up, sea, s2, curve, smoke, burst, gold, boom: 0 };
  }
  let look = null, touched = false;
  function drawVigo(left, dt, since) {
    vigo ??= makeVigo(); const v = vigo, landed = left <= 0, u = landed ? 1 : 1 - left / 25, e = 1 - (1 - u) ** 1.5; v.up.forEach(f => f(clock, dt)); v.sea.material.uniforms.t.value = clock;
    const p = v.curve.getPointAt(Math.min(1, e)), tg = v.curve.getTangentAt(Math.min(1, e)); if (e > .9) tg.lerp(V(1, 0, .12), (e - .9) * 10).normalize(); if (landed) tg.set(1, 0, .12).normalize();
    const o = v.s2.root; o.position.copy(p); o.lookAt(p.clone().add(tg)); v.s2.animate(clock, landed ? 0 : 1);
    if (!landed && !calm.matches) for (let i = 0; i < 5; i++) v.gold.add(p.clone().addScaledVector(tg, -6).add(V(rnd(-1, 1), rnd(0, 2), rnd(-1, 1))), tg.clone().multiplyScalar(-rnd(2, 9)).add(V(0, -rnd(0, 2), 0)), Math.random() < .3 ? WHITE : GOLD, rnd(1, 2.8));
    if (landed && !touched) { touched = true; if (since < 3) for (let i = 0; i < 260; i++) { const k = rnd(0, 6.283), r = rnd(3, 13); v.gold.add(V(0, 31, 2), V(Math.cos(k) * r, rnd(1, 8), Math.sin(k) * r), i % 2 ? WHITE : GOLD, rnd(1, 2.6)) } } if (!landed) touched = false;
    if (Math.random() < dt * 4) v.smoke.add(V(11.3, 38.3, -6.4), V(rnd(.3, 1), rnd(1.5, 2.5), 0), new T.Color('#9db4bd'), 5); v.smoke.step(dt);
    if (landed && !calm.matches && (v.boom -= dt) < 0) { v.boom = since < 40 ? rnd(.35, 1) : rnd(2, 5); const c = V(rnd(-45, 45), rnd(62, 100), rnd(-150, -80)), col = PARTY[Math.random() * 6 | 0], col2 = PARTY[Math.random() * 6 | 0], s = rnd(13, 22); for (let i = 0; i < 170; i++) v.burst.add(c, V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(s * rnd(.75, 1)), i % 3 ? col : col2, rnd(1.6, 2.8)) }
    v.burst.step(dt, 5); v.gold.step(dt, 2.5);
    const a = Math.sin(clock * .13) * .38 + off[0], far = cam.aspect < 1 ? 1 + (1 - cam.aspect) * .75 : 1, r = T.MathUtils.lerp(34, 31, u) * far * T.MathUtils.clamp(near1, .6, 1.8); cam.near = .5; cam.far = 3000; cam.fov = 52; cam.up.set(0, 1, 0); cam.updateProjectionMatrix(); cam.position.set(Math.sin(a) * r, 45 + off[1] * 18, Math.cos(a) * r);
    const q = landed ? V(0, 41, -8) : p.clone().lerp(V(0, 41, -8), .25 + .7 * u ** 2.5); look = look && !first ? look.lerp(q, 1 - Math.exp(-dt * 3)) : q; first = false; cam.lookAt(look); gl.render(v.sc, cam);
  }

  // Un dedo mueve, dos dedos (o la rueda) acercan y alejan, un toque saluda o abre una parada
  const fingers = new Map(); let gap = 0, moved = 0, onTap = null; canvas.style.touchAction = 'none';
  const zoomBy = f => { offT = Date.now(); if (chase || mode === 'vigo') near1 = T.MathUtils.clamp(near1 * f, .4, 5); else map.d = T.MathUtils.clamp((map.d || homeD()) * f, 9, 420) };
  const pan = (dx, dy) => {
    offT = Date.now(); if (chase || mode === 'vigo') { off = [off[0] - dx * .007, T.MathUtils.clamp(off[1] + dy * .006, -1.3, 1.3)]; return }
    map.follow = false; const a = Math.min(.45, 2 * map.d * .4663 / H / R * 57.3); map.lat = T.MathUtils.clamp(map.lat + dy * a, -84, 84); map.lon = ((map.lon - dx * a / Math.max(.25, Math.cos(map.lat / 57.3)) + 540) % 360) - 180;
  };
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) };
  canvas.onpointerdown = e => { if (!fingers.size) moved = 0; fingers.set(e.pointerId, [e.clientX, e.clientY]); held = true; try { canvas.setPointerCapture(e.pointerId) } catch { } if (fingers.size === 2) { gap = spread(); moved = 99 } };
  canvas.onpointermove = e => {
    const p = fingers.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY;
    if (moved > 8) pan(dx / fingers.size, dy / fingers.size); if (fingers.size === 2) { const g = spread(); if (gap > 0 && g > 0) zoomBy(gap / g); gap = g }
  };
  canvas.onpointerup = canvas.onpointercancel = e => {
    const had = fingers.delete(e.pointerId); held = fingers.size > 0; offT = Date.now(); if (!had || held || moved > 8 || e.type === 'pointercancel' || !onTap) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, dist = v => { const q = v.clone().project(cam); return Math.hypot((q.x + 1) / 2 * W - x, (1 - q.y) / 2 * H - y) };
    if (mode === 'world' && !chase) { const camN = cam.position.clone().normalize(), hz = R / cam.position.length(); let best = -1, bd = 42; marks.forEach((m, i) => { if (m.n.dot(camN) < hz) return; const q = dist(m.g.position); if (q < bd) { bd = q; best = i } }); if (lastP && dist(lastP) < Math.min(bd, 40)) best = -1; else if (best < 0) return; onTap(best) } else onTap(-1);
  };
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * .0015)) }, { passive: false });
  let mode = '', slow = 0, count = 0, ratio = Math.min(2, devicePixelRatio || 1);
  return {
    toggle() { chase = !chase; off = [0, 0]; near1 = 1; map.follow = true; map.d = homeD(); return chase },
    zoom: zoomBy, set onTap(f) { onTap = f },
    // s: posición en la ruta; left: segundos que faltan (negativo si ya llegó)
    frame(s, left, dt) {
      if (!W || !H) return; clock += dt;
      slow += dt; if (++count === 60) { if (slow / 60 > .05 && ratio > .8) { ratio = Math.max(.8, ratio * .75); gl.setPixelRatio(ratio); gl.setSize(W, H, false) } slow = count = 0 } const m = left <= 25 ? 'vigo' : 'world'; if (m !== mode) { mode = m; first = true; fwd = null; off = [0, 0]; near1 = 1 }
      if (m === 'vigo') { if (!held && Date.now() - offT > 4000) { off[0] *= 1 - dt * 1.5; off[1] *= 1 - dt * 1.5 } drawVigo(left, dt, -left) } else { if (left < 90 && !vigo) vigo = makeVigo(); drawWorld(s, dt) }
    }
  };
}
