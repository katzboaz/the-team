/* מודל תלת-ממד של המפולת. צירים: X+ = דרום, Z+ = מערב (הים), Y+ = למעלה. יחידות: מטר. */
const Rockfall = (() => {
  const T = THREE, L = h => new THREE.Color(h).convertSRGBToLinear(), V = (x, y, z) => new T.Vector3(x, y, z);
  const LEDGE = 8.25, CAP = 2.75, TOP = LEDGE + CAP;      // גובה בסיס הכורכר, עובי השכבה, פסגה
  const N0 = -2.6, S0 = 4.3;    // גבולות השקע. כל קווי התוכנית נמדדו בשחזור מהתמונות
  const BACK = [[-2.6, -.6], [-1.3, -3], [0, -2.7], [1, -2.45], [2, -2.25], [3, -1.85], [4.3, -1.35]], NE = BACK[1];
  const TIP = 1, TIP2 = 2.6;                         // מכאן דרומה: הקצה הדק, שנשבר לשניים. הגוש הראשי נשאר באורך של כ-3.6 מ'
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const mix = (a, b, t) => a + (b - a) * t;

  /* ---------- רעש ---------- */
  const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
  const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1 + 9, y * 2.1) * .28 + vn(x * 4.3, y * 4.3 + 5) * .17;
  const C = { kur: [.84, .63, .42], kurDark: [.58, .39, .24], fresh: [.90, .72, .53], sand: [.86, .60, .43], orange: [.80, .47, .30], hamra: [.47, .25, .18], low: [.66, .47, .29], shell: [.74, .67, .58], wet: [.42, .36, .29] };
  const cm = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const FACE = { west: 0xf2b632, north: 0x2f7fd0, south: 0x35a07a, east: 0x8d5bb5, top: 0xe8574a, base: 0x6b4a3a };

  const grainTex = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) { const v = 205 + 50 * (Math.random() * .7 + .3 * h2(i >> 2 & 63, i >> 10)); d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(.5, .5); t.anisotropy = 4; return t; };
  let MAT;

  /* ---------- התכסית: טקסטורות שנאפו מהתמונות מהשטח ---------- */
  const i8 = s => { const r = atob(s), a = new Int8Array(r.length); for (let i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }, SK = window.GADOR_SKIN || {};
  const field = (s, n, m) => { const a = s ? i8(s) : new Int8Array(n * m); return (x, y) => { x = clamp(x, 0, n - 1.001); y = clamp(y, 0, m - 1.001); const i = Math.floor(x), j = Math.floor(y), k = j * n + i; return mix(mix(a[k], a[k + 1], x - i), mix(a[k + n], a[k + n + 1], x - i), y - j) / 100; }; };
  const fCap = field(SK.cap, 311, 27), fHam = field(SK.ham, 301, 91), fComb = field(SK.comb, 64, 26), WY = LEDGE - .6;   // תבליט, במטרים
  const ux = x => x < -5 ? (x + 17) / 12 * .22 : x < 6 ? .22 + (x + 5) / 11 * .56 : .78 + (x - 6) / 11 * .22;   // ליד השקע הטקסטורה צפופה יותר
  const skins = {}, skin = (name, tint, put) => { const k = name + tint; (skins[k] = skins[k] || new Promise(ok => new T.TextureLoader().load(`img/${name}.jpg`, t => { t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; api.warm && api.warm(t); ok(new T.MeshStandardMaterial({ map: t, roughness: 1, side: T.DoubleSide, color: new T.Color(...tint) })); }))).then(put); };
  const wear = (o, name, tint = [.66, .64, .62]) => { skin(name, tint, m => { const was = o.userData.base || o.material; if (o.userData.base) o.userData.base = m; if (o.material === was) o.material = m; }); return o; };

  /* משטח מרשת: f(i/n, j/m) מחזירה {p, c, uv} */
  function grid(n, m, f, flip) {
    const P = [], K = [], U = [], I = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const r = f(i / n, j / m); P.push(...r.p); K.push(...r.c.map(v => v ** 2.2)); U.push(...r.uv); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; flip ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  const mesh = (g, m = MAT) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

  /* קיר אנכי לאורך קו בתוכנית. kind: comb (חלת דבש), fresh (שבר טרי), root (סדק ישן עם שורשים) */
  function wall(a, b, kind, y0 = LEDGE, y1 = TOP, flip = false) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, n = Math.max(3, Math.ceil(L / .11)), m = 26, s = flip ? -1 : 1;
    return grid(n, m, (u, v) => {
      const x = mix(a[0], b[0], u), z = mix(a[1], b[1], u), y = mix(y0, y1, v), q = Math.abs(nz) > .5 ? x : z + 40;
      if (kind === 'cliff') return { p: [x, y, z + fCap((x + 17) / 34 * 310, (y - WY) / (TOP - WY) * 26) * ss(0, .06, 1 - v)], c: C.kur, uv: [ux(x), (y - WY) / (TOP - WY)] };
      const edge = ss(0, .06, u) * ss(0, .06, 1 - u) * ss(0, .07, v) * ss(0, .07, 1 - v); let d, c;
      if (kind === 'comb') { d = fComb((q / 6.827 % 1 + 1) % 1 * 63, v * 25) + .12 * (fbm(q, y) - .5); c = C.kur; }
      else if (kind === 'root') { d = .55 * (fbm(q * 1.1, y * 1.3) - .5); c = cm(C.orange, C.kurDark, .25 + .6 * fbm(q * .9 + 3, y * .8)); }
      else { d = (kind === 'flat' ? .14 : .5) * (fbm(q * .8, y * .8) - .5); c = cm(C.fresh, C.kur, fbm(q * 1.5, y * 1.5)); }
      return { p: [x + nx * d * edge * s, y, z + nz * d * edge * s], c, uv: kind === 'comb' ? [q / 6.827, v] : kind === 'root' ? [q / 5.12, v] : [q / 3.94, y / 3.94] };
    }, flip);
  }
  const back = x => { for (let i = 1; i < BACK.length; i++) if (x <= BACK[i][0]) { const [p, q] = [BACK[i - 1], BACK[i]]; return mix(p[1], q[1], (x - p[0]) / (q[0] - p[0])); } return BACK[BACK.length - 1][1]; };
  const front = x => mix(BACK[0][1], BACK[BACK.length - 1][1], (x - N0) / (S0 - N0));   // קו שפת המצוק לפני הניתוק
  const CLIFF_N = [[-17, 0], [-3.6, .05], [N0, front(N0)]], CLIFF_S = [[S0, front(S0)], [6.5, -1.2], [10, -.5], [17, -.5]];
  const chain = pts => { const g = new THREE.Group(); for (let i = 1; i < pts.length; i++) g.add(wear(mesh(wall(pts[i - 1], pts[i], 'cliff', WY)), 'cap')); return g; };

  /* התבליט של הבסיס, בס"מ מהמישור, כפי שנמדד מתמונות החוף. שורות מהפאה הימית לגב, עמודות מצפון לדרום */
  const REL_N = 56, REL_M = 36, RELIEF = [0,0,0,0,0,0,-2,-5,-8,-10,-9,-7,-4,-3,-5,-7,-8,-8,-8,-9,-8,-8,-8,-9,-8,-8,-10,-12,-12,-11,-6,-3,-2,-2,-1,2,3,11,11,11,13,18,21,19,17,13,8,8,7,11,11,11,8,4,1,0,0,0,0,0,0,0,-1,-3,-7,-10,-12,-12,-10,-7,-6,-8,-10,-11,-11,-10,-10,-10,-9,-10,-10,-10,-13,-13,-12,-12,-12,-10,-6,-5,-2,-1,2,3,5,5,7,12,14,19,18,17,6,5,5,8,9,10,8,7,0,0,0,0,0,0,0,0,0,-1,-4,-9,-14,-16,-16,-13,-11,-11,-13,-15,-15,-15,-14,-12,-13,-12,-13,-13,-14,-13,-12,-12,-12,-12,-11,-10,-8,-2,-4,1,4,3,2,2,7,-9,-11,-4,-4,-3,-1,4,8,8,8,6,0,0,0,0,-1,0,0,0,0,0,-2,-6,-12,-17,-20,-20,-17,-14,-15,-18,-19,-19,-19,-15,-17,-17,-15,-13,-13,-12,-12,-12,-12,-11,-12,-12,-11,-9,-7,-5,0,0,-1,-3,-5,-12,-14,-14,-10,-6,-6,-4,-2,-1,0,0,-1,-1,0,-1,-2,-1,0,0,0,0,-1,-3,-8,-14,-20,-23,-23,-20,-18,-19,-22,-23,-23,-21,-21,-19,-17,-15,-13,-12,-12,-12,-11,-10,-11,-12,-11,-10,-9,-6,-6,-7,-5,-5,-9,-11,-14,-17,-15,-12,-11,-9,-6,-5,-2,-1,-1,-2,-1,-1,-1,-2,-2,0,0,0,0,-1,-4,-10,-17,-23,-26,-25,-23,-21,-22,-25,-25,-24,-23,-20,-18,-16,-14,-13,-11,-11,-11,-11,-12,-12,-12,-12,-11,-8,-7,-8,-11,-11,-8,-9,-13,-17,-18,-15,-12,-12,-11,-7,-7,-4,-1,-2,-6,-1,-1,-3,-3,-2,0,0,0,0,-1,-5,-11,-19,-25,-27,-27,-25,-24,-24,-26,-26,-23,-21,-19,-17,-15,-14,-12,-11,-11,-11,-11,-11,-11,-10,-11,-11,-8,-8,-9,-11,-12,-9,-10,-12,-16,-18,-15,-13,-13,-12,-9,-7,-6,-6,-7,-6,-2,-2,-4,-4,-2,0,0,0,0,-2,-6,-13,-21,-26,-28,-29,-26,-27,-26,-27,-26,-21,-20,-19,-18,-16,-14,-13,-12,-11,-11,-11,-10,-9,-10,-12,-10,-9,-9,-10,-12,-12,-12,-11,-12,-16,-17,-16,-15,-13,-12,-11,-9,-9,-8,-7,-6,-3,-5,-5,-5,-2,0,0,0,0,-2,-8,-16,-22,-27,-29,-29,-30,-29,-28,-27,-25,-22,-22,-20,-19,-17,-14,-13,-12,-11,-10,-7,-9,-10,-12,-10,-9,-8,-8,-9,-11,-12,-12,-13,-15,-16,-17,-16,-15,-14,-12,-11,-11,-10,-10,-9,-6,-5,-5,-5,-5,-2,0,0,0,-1,-3,-9,-17,-24,-28,-31,-31,-31,-30,-29,-27,-25,-25,-23,-20,-19,-17,-14,-13,-13,-11,-8,-6,-5,-7,-10,-9,-8,-7,-8,-9,-10,-12,-13,-14,-16,-17,-17,-16,-15,-15,-12,-12,-11,-11,-11,-10,-8,-6,-6,-6,-6,-3,0,0,0,-1,-4,-11,-20,-26,-29,-30,-31,-31,-30,-29,-27,-25,-25,-23,-18,-18,-18,-16,-14,-12,-10,-8,-4,-3,-4,-7,-8,-7,-7,-7,-9,-9,-12,-14,-16,-17,-18,-17,-16,-15,-14,-14,-13,-13,-13,-12,-11,-8,-6,-6,-6,-6,-3,0,0,0,-1,-5,-13,-22,-27,-30,-30,-31,-31,-29,-28,-26,-25,-24,-19,-14,-19,-17,-16,-14,-12,-10,-7,-5,-3,-3,-6,-7,-7,-7,-7,-8,-10,-12,-14,-15,-16,-14,-16,-14,-13,-13,-13,-13,-13,-12,-12,-12,-9,-7,-5,-6,-5,-3,0,0,0,-1,-6,-15,-24,-29,-30,-31,-31,-31,-29,-28,-26,-25,-22,-10,-15,-19,-18,-15,-14,-13,-8,-5,-5,-4,-4,-6,-7,-7,-6,-6,-8,-9,-11,-13,-13,-12,-11,-14,-13,-10,-10,-12,-12,-12,-12,-11,-11,-10,-8,-5,-5,-6,-4,0,0,0,-2,-7,-17,-26,-31,-31,-31,-31,-30,-29,-28,-26,-25,-18,-8,-19,-19,-18,-16,-15,-14,-6,-4,-7,-7,-7,-7,-8,-8,-6,-7,-8,-9,-10,-11,-11,-9,-9,-11,-10,-8,-8,-10,-11,-11,-10,-10,-11,-11,-10,-10,-8,-8,-6,0,0,0,-2,-8,-18,-28,-33,-32,-31,-32,-29,-29,-28,-26,-23,-10,-14,-19,-19,-18,-17,-16,-14,-8,-9,-10,-9,-10,-10,-8,-7,-7,-8,-10,-11,-10,-10,-10,-9,-8,-8,-8,-7,-6,-7,-10,-10,-7,-8,-11,-11,-11,-11,-10,-8,-7,0,0,0,-3,-10,-20,-29,-34,-32,-32,-31,-30,-29,-28,-26,-17,-10,-15,-19,-19,-17,-17,-16,-13,-11,-11,-11,-11,-12,-11,-8,-7,-8,-8,-11,-13,-12,-10,-9,-7,-5,-6,-7,-7,-6,-7,-9,-7,-2,-1,-10,-11,-11,-11,-11,-9,-9,0,0,-1,-3,-11,-21,-30,-35,-33,-32,-31,-29,-28,-27,-25,-14,-11,-17,-20,-18,-16,-16,-15,-12,-12,-12,-12,-12,-11,-12,-10,-9,-9,-9,-12,-12,-11,-11,-7,-5,-5,-5,-6,-7,-6,-6,-8,-7,-1,1,-8,-10,-11,-12,-10,-9,-8,0,0,-1,-4,-12,-22,-30,-35,-33,-32,-32,-29,-28,-26,-25,-11,-13,-20,-19,-17,-13,-13,-13,-13,-14,-13,-13,-12,-12,-12,-11,-10,-10,-11,-12,-12,-12,-11,-8,-7,-5,-5,-5,-6,-6,-6,-8,-7,0,0,-5,-9,-11,-12,-10,-8,-8,0,0,-1,-4,-13,-24,-30,-35,-34,-32,-31,-28,-27,-26,-21,-11,-18,-18,-15,-13,-11,-11,-11,-12,-12,-12,-13,-13,-13,-12,-12,-11,-11,-12,-12,-12,-12,-11,-11,-10,-7,-6,-5,-6,-6,-6,-8,-8,-5,-3,-6,-10,-12,-13,-11,-7,-7,0,0,-1,-5,-14,-25,-32,-34,-34,-33,-29,-27,-26,-23,-19,-11,-10,-9,-10,-7,-3,-7,-10,-10,-10,-10,-10,-11,-11,-12,-12,-11,-11,-12,-12,-12,-12,-11,-11,-11,-9,-7,-6,-7,-8,-8,-8,-8,-6,-5,-6,-10,-13,-13,-12,-7,-7,0,0,-1,-5,-15,-26,-33,-34,-33,-33,-29,-27,-26,-22,-16,-4,-3,-3,-2,-1,1,1,0,2,5,3,-10,-10,-10,-11,-11,-11,-12,-12,-12,-12,-12,-11,-11,-11,-10,-8,-8,-8,-9,-9,-9,-9,-7,-7,-7,-11,-13,-14,-14,-12,-8,0,0,-1,-6,-16,-27,-33,-34,-33,-33,-28,-26,-25,-20,-3,-2,0,1,2,3,7,9,10,9,0,4,4,5,-7,-10,-10,-11,-5,-5,-8,-8,-11,-11,-10,-10,-10,-9,-8,-9,-10,-11,-10,-10,-9,-10,-11,-12,-14,-16,-15,-16,-14,0,0,-1,-6,-17,-27,-34,-34,-33,-31,-27,-25,-24,-3,-2,0,2,3,4,5,11,13,13,13,12,12,5,1,-4,-4,-4,-4,-4,-4,-4,-4,-3,-4,-11,-11,-11,-11,-10,-10,-11,-12,-11,-11,-11,-11,-13,-13,-15,-16,-16,-17,-17,0,0,-2,-7,-18,-28,-34,-33,-32,-29,-25,-24,-3,-2,0,1,3,4,8,10,15,15,15,15,15,14,14,13,5,-2,-3,-3,-3,-3,-3,-3,-3,-3,-11,-11,-11,-12,-12,-11,-12,-12,-13,-13,-11,-12,-13,-14,-15,-16,-16,-17,-17,0,0,-2,-8,-18,-29,-33,-32,-30,-25,-23,-9,-1,1,2,3,4,7,10,15,20,19,20,20,20,19,17,16,13,5,0,-1,-1,-2,-1,-1,-1,-2,-3,-12,-12,-12,-12,-12,-12,-12,-12,-13,-12,-13,-13,-14,-15,-15,-16,-16,-16,0,0,-2,-9,-19,-28,-31,-30,-28,-23,-21,3,-1,2,5,5,6,10,16,21,27,27,25,26,27,27,24,22,18,14,10,5,2,1,1,1,1,0,0,-11,-11,-11,-12,-12,-12,-12,-13,-13,-13,-13,-13,-14,-14,-14,-14,-14,-13,0,0,-2,-9,-19,-28,-29,-27,-25,-21,7,2,1,5,7,6,9,16,24,28,32,33,32,32,32,32,31,27,23,20,20,13,5,1,1,1,1,2,2,-4,-10,-10,-11,-10,-11,-12,-13,-13,-13,-13,-12,-13,-13,-13,-13,-13,-13,0,0,-3,-9,-19,-27,-27,-25,-23,-7,7,2,4,8,10,9,15,22,25,29,25,32,33,33,31,31,30,28,23,22,20,18,6,2,2,1,2,2,2,-3,-4,-9,-9,-10,-10,-12,-13,-12,-11,-12,-12,-11,-11,-11,-11,-12,-11,0,0,-3,-10,-19,-26,-26,-23,-21,7,5,2,7,11,13,15,21,24,29,28,9,9,28,28,27,27,26,25,20,20,18,16,10,2,1,1,1,2,2,-1,-4,-7,-7,-8,-10,-12,-12,-11,-10,-11,-10,-9,-10,-10,-11,-11,-10,0,-1,-3,-10,-19,-25,-24,-23,6,7,5,4,9,14,15,20,24,26,30,10,9,7,20,19,20,19,19,18,15,15,14,12,10,1,1,1,1,1,1,-3,-4,-6,-6,-7,-8,-11,-11,-10,-9,-10,-10,-9,-9,-9,-10,-10,-9,0,-1,-3,-10,-18,-23,-23,6,7,8,6,7,12,16,18,22,25,28,29,9,7,5,4,11,11,10,10,10,8,9,8,7,5,1,0,0,1,1,0,-2,-3,-5,-5,-4,-4,-4,-5,-4,-4,-4,-10,-9,-6,-5,-10,-10,-9,0,-1,-4,-10,-19,-22,-23,6,7,8,7,10,14,17,20,24,27,30,11,8,6,3,2,4,4,4,4,4,3,4,4,3,2,0,0,0,0,0,0,-1,-3,-4,-5,-3,-4,-4,-4,-4,-3,-4,-4,-6,-4,-5,-4,-9,-8,0,-1,-4,-11,-18,-22,-9,7,8,9,9,12,15,17,21,25,29,30,11,7,4,2,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,-1,-2,-3,-3,-3,-3,-4,-4,-4,-3,-4,-4,-4,-4,-4,-4,-8,-7,0,-1,-4,-11,-18,-21,6,7,8,9,11,14,16,19,22,26,32,15,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,-2,-2,-2,-2,-3,-3,-3,-2,-3,-3,-3,-3,-4,-4,-3,-6,0,-1,-4,-11,-18,-21,6,8,7,10,12,15,17,21,24,28,33,14,8,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,-1,-1,-2,-2,-2,-2,-2,-2,-3,-3,-3,-3,-3,-3,-2,0,-1,-4,-11,-17,-21,6,8,3,11,13,16,18,22,26,31,31,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,-1,-1,-1,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,0,-1,-4,-11,-17,3,7,8,4,11,14,17,19,23,28,34,19,11,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,-1,-1,-1,-1,-2,-2,-1,-1,-2,-2,-1];

  /* ---------- פני החמרה ---------- */
  const inNotch = x => ss(N0 - .25, N0 + .25, x) * ss(S0 + .25, S0 - .25, x);
  const PROF = [[-5, LEDGE], [-1, LEDGE - .1], [.1, LEDGE - .45], [1, LEDGE - 1.5], [1.9, LEDGE - 2.5], [2.8, LEDGE - 3.5], [3.6, LEDGE - 4.6], [4.2, LEDGE - 5.6], [4.8, 1.5], [5.6, .2], [6.4, -1.4]];   // החתך נמדד בשחזור מהתמונות: שיפוע של כ-45 מעלות
  const profAt = t => { const k = clamp(t) * (PROF.length - 1), i = Math.min(PROF.length - 2, Math.floor(k)), f = k - i; return [mix(PROF[i][0], PROF[i + 1][0], f), mix(PROF[i][1], PROF[i + 1][1], f)]; };
  const rampY = z => { for (let i = 0; i < PROF.length - 1; i++) if (z <= PROF[i + 1][0]) return mix(PROF[i][1], PROF[i + 1][1], clamp((z - PROF[i][0]) / (PROF[i + 1][0] - PROF[i][0]))); return -9; };
  const groundY = (x, z) => -.5 + .1 * Math.sin(x * .7) - .075 * Math.max(0, z - 10);

  function build(scene) {
    MAT = new T.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0, map: grainTex(), bumpScale: .035, side: T.DoubleSide });
    MAT.bumpMap = MAT.map;
    const W = 17, B = -15, G = new T.Group(); scene.add(G);
    // חמרה
    G.add(wear(mesh(grid(300, 90, (u, v) => { const x = mix(-W, W, u), [z, y] = profAt(v), t = y / LEDGE; return { p: [x, y, z + fHam(u * 300, v * 90)], c: t > .8 ? C.orange : t > .3 ? C.hamra : C.low, uv: [ux(x), 1 - v] }; }, true)), 'hamra', [.58, .53, .5]));
    // כורכר: קירות + גג
    [CLIFF_N, BACK, CLIFF_S].forEach(s => G.add(chain(s)));
    const shape = new T.Shape(); [...CLIFF_N, ...BACK.slice(1), ...CLIFF_S.slice(1), [W, B], [-W, B]].forEach((p, i) => shape[i ? 'lineTo' : 'moveTo'](p[0], -p[1]));
    const tg = new T.ShapeGeometry(shape); tg.rotateX(-Math.PI / 2); tg.translate(0, TOP, 0); { const a = tg.attributes.uv.array; for (let i = 0; i < a.length; i++) a[i] /= 4.65; }
    const sand = new T.MeshStandardMaterial({ color: L(0xd89b70), roughness: 1, map: MAT.map }); const top = wear(mesh(tg, sand), 't-sand'); G.add(top);
    // שיחים
    const bush = new T.MeshStandardMaterial({ color: L(0x4a5230), roughness: 1, flatShading: true });
    for (let i = 0; i < 34; i++) { const s = .2 + .5 * h2(i, 3), o = mesh(new T.IcosahedronGeometry(s, 1), bush); o.scale.y = .55; const far = i > 6; o.position.set(mix(-W, W, h2(i, 7)), far ? TOP + .08 : rampY(.55) + .1, far ? mix(-14, -6, h2(i, 11)) : .55); if (!far && Math.abs(o.position.x - .8) < 4.4) o.position.x += 9; G.add(o); }
    // חוף
    G.add(wear(mesh(grid(150, 90, (u, v) => { const x = mix(-W, W, u), z = mix(4.4, 19, v), f = fbm(x * 1.2, z * 1.2), tal = .9 * ss(8, 5.2, z) * (.4 + inNotch(x) * .9); return { p: [x, groundY(x, z) + .16 * (f - .5) + tal, z], c: cm(cm(C.orange, C.shell, ss(6.2, 8.6, z + f)), C.wet, ss(13, 14.6, z)), uv: [u, 1 - v] }; }, true)), 'ground'));
    // גושים ישנים
    const rock = (s, x, z, c, seed, sy = .7) => { const g = new T.IcosahedronGeometry(s, s > .5 ? 12 : 3), p = g.attributes.position, K = [], U = [], n = {}, key = []; const e = V(), f = V(), v = V(), A = V(), B = V(), D = V();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).divideScalar(s); key.push(v.toArray().map(k => Math.round(k * 500)).join()); const q = 1 + .6 * (fbm(v.x * 1.3 + seed + 20, v.y * 1.3 + v.z + 20) - .5) + .22 * (fbm(v.x * 4 + seed + 30, v.y * 4 - v.z * 3 + 30) - .5); v.multiplyScalar(q * s); p.setXYZ(i, v.x, v.y * sy, v.z); K.push(...c.map(v => v ** 2.2)); }
      for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); D.fromBufferAttribute(p, i + 2); e.subVectors(B, A).cross(f.subVectors(D, A)); const a = Math.abs(e.x), b = Math.abs(e.y), d = Math.abs(e.z);
        for (let k = i; k < i + 3; k++) { (n[key[k]] = n[key[k]] || V()).add(e); v.fromBufferAttribute(p, k); U.push(...(b > a && b > d ? [v.x, v.z] : a > d ? [v.z, v.y] : [v.x, v.y]).map(t => t / 3.4 + seed * .37)); } }
      const nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { const t = n[key[i]].normalize(); nn.setXYZ(i, t.x, t.y, t.z); }
      g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); const o = wear(mesh(g), 't-rock', c === C.wet ? [.25, .23, .21] : c === C.hamra ? [.42, .26, .2] : [.62, .6, .58]); o.position.set(x, groundY(x, z) + s * sy * .4, z); o.rotation.y = seed; return o; };
    [[1.5, 6.8, 11.2], [1.2, -6.4, 11.6], [1.7, -8.8, 10.8], [1.1, 4.8, 14], [1.3, -1.6, 14.6], [1, 1.4, 15.2], [1.4, -12, 11.8], [1.5, 11.5, 11.6], [1, 8.8, 14.4], [1.2, -5, 14.8], [0.9, 14, 13.6], [0.7, 9, 9.2], [0.8, -10.8, 14.5]].forEach((r, i) => G.add(rock(r[0], r[1], r[2], r[2] > 13 ? C.wet : C.kur, i * 2.3 + 1)));
    // ים
    const sea = new T.Mesh(new T.PlaneGeometry(160, 110, 60, 40), new T.MeshStandardMaterial({ color: L(0x1f86a6), roughness: .25, metalness: .1, transparent: true, opacity: .9 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -.87, 69); G.add(sea); new T.TextureLoader().load('img/t-sea.jpg', t => { t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(13, 9); t.anisotropy = 8; api.warm && api.warm(t); sea.material.map = t; sea.material.color.setRGB(.8, .85, .9); sea.material.needsUpdate = true; });
    const sp = sea.geometry.attributes.position, sz = sp.array.slice();
    // אדם לקנה מידה, 1.75 מ'
    const man = new T.Group(), sk = (c) => new T.MeshStandardMaterial({ color: L(c), roughness: .9 }); const bod = (g, c, y, x = 0) => { const o = mesh(g, sk(c)); o.position.set(x, y, 0); man.add(o); };
    bod(new T.SphereGeometry(.12, 12, 10), 0xc98d63, 1.62); bod(new T.CylinderGeometry(.2, .16, .62, 10), 0xf4f4f0, 1.16); bod(new T.CylinderGeometry(.08, .07, .85, 8), 0x1f2d3d, .43, -.1); bod(new T.CylinderGeometry(.08, .07, .85, 8), 0x1f2d3d, .43, .1); bod(new T.CylinderGeometry(.045, .04, .6, 6), 0xc98d63, 1.14, -.25); bod(new T.CylinderGeometry(.045, .04, .6, 6), 0xc98d63, 1.14, .25);
    man.position.set(-4.3, groundY(-4.3, 10.2), 10.2); G.add(man);

    /* ---------- הגוש ---------- */
    const cen = V(-.7, LEDGE + CAP / 2, -1.85);          // בקירוב מרכז המסה של החלק הראשי
    const piece = (x0, x1) => { const g = new T.Group(), faces = {};
      const edge = BACK.filter(p => p[0] > x0 && p[0] < x1), nw = x0 === N0, pts = [[x0, back(x0)], ...edge, [x1, back(x1)]];
      const add = (k, geos) => { for (const geo of [].concat(geos)) { geo.translate(-cen.x, -cen.y, -cen.z); const o = mesh(geo, MAT.clone()); o.userData.base = o.material; wear(o, { west: 't-comb', north: 't-fresh', south: 't-fresh', east: 't-back', top: 't-roof', base: 'block' }[k]); o.userData.flat = new T.MeshStandardMaterial({ color: L(FACE[k]), roughness: .9, map: MAT.map, side: T.DoubleSide }); (faces[k] = faces[k] || []).push(o); g.add(o); } };
      const run = (p, kind) => p.slice(1).map((q, i) => wall(p[i], q, kind, LEDGE, TOP, true));
      add('west', wall([x0, front(x0)], [x1, front(x1)], 'comb')); add('north', nw ? wall(pts[0], pts[1], 'flat', LEDGE, TOP, true) : wall([x0, front(x0)], pts[0], 'fresh', LEDGE, TOP, true)); add('east', run(nw ? pts.slice(1) : pts, 'root')); add('south', wall(pts[pts.length - 1], [x1, front(x1)], 'fresh', LEDGE, TOP, true));
      const lid = (y, c) => grid(40, 16, (u, v) => { const x = mix(x0, x1, u), z = mix(front(x), back(x), v), e = ss(0, .08, u) * ss(0, .08, 1 - u) * ss(0, .08, v) * ss(0, .08, 1 - v); return { p: [x, y + e * .12 * (fbm(x * 2, z * 2) - .3) * (y > 9 ? 1 : -1), z], c: cm(c, C.kurDark, .35 * fbm(x * 2, z * 3)), uv: y > 9 ? [x / 3.94, z / 3.94] : [u * .5 + .4, 1 - v] }; });
      add('top', lid(TOP, C.sand));
      if (!nw) add('base', lid(LEDGE, C.orange));
      else { add('base', grid(REL_N, REL_M, (u, v) => { const x = mix(x0, x1, u), e = ss(0, .12, u) * ss(0, .05, 1 - u) * ss(0, .05, v) * ss(0, .16, 1 - v); return { p: [x, LEDGE + e * RELIEF[Math.round(v * REL_M) * (REL_N + 1) + Math.round(u * REL_N)] / 100, mix(front(x), back(x), v)], c: C.orange, uv: [u, 1 - v] }; })); }
      g.userData.faces = faces; return g; };
    const block = new T.Group(), main = piece(N0, TIP), tips = [[TIP, TIP2, V(2.7, 0, 9.3), .5, -.35], [TIP2, S0, V(5.3, 0, 8.9), -.7, .5]].map(([a, b, to, yaw, roll]) => ({ g: piece(a, b), vs: null, a, b, to, yaw, roll })); scene.add(block, ...tips.map(t => t.g)); block.add(main);
    const verts = (x0, x1) => { const r = []; for (const x of [x0, ...BACK.map(p => p[0]).filter(x => x > x0 && x < x1), x1]) for (const y of [LEDGE, TOP]) for (const z of [front(x), (front(x) + back(x)) / 2, back(x)]) r.push(V(x, y, z).sub(cen)); return r; };
    const vm = verts(N0, TIP), vt = verts(TIP, S0); tips.forEach(t => { t.vs = verts(t.a, t.b); const x = mix(t.a, t.b, .4); t.c = V(x, LEDGE + CAP / 2, (front(x) + back(x)) / 2).sub(cen); });
    // סימון הפינה העליונה הצפון-מערבית המקורית
    const corner = V(N0, TOP, front(N0)).sub(cen), dot = new T.Mesh(new T.SphereGeometry(.2, 20, 14), new T.MeshBasicMaterial({ color: L(0xffffff), toneMapped: false, depthTest: false, transparent: true })); dot.position.copy(corner); dot.renderOrder = 9; block.add(dot);
    // שברים ואבק
    const debris = []; for (let i = 0; i < 46; i++) { const o = rock(.1 + .32 * h2(i, 5) ** 2, 0, 0, h2(i, 8) > .6 ? C.hamra : C.fresh, i); o.userData = { a: h2(i, 1) * 6.28, r: 1.9 + 2.3 * h2(i, 2), h: .8 + 2 * h2(i, 4) }; scene.add(o); debris.push(o); }
    const dustT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(226,180,140,.55)'); r.addColorStop(1, 'rgba(226,180,140,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
    const dust = []; for (let i = 0; i < 26; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: dustT, transparent: true, depthWrite: false })); s.userData = { a: h2(i, 21) * 6.28, r: h2(i, 22) }; scene.add(s); dust.push(s); }

    /* ---------- תנועה ---------- */
    const Y = V(0, 1, 0), qy = new T.Quaternion(), qr = new T.Quaternion(), ax = V(), tmp = V();
    const minY = (q, c, vs, f) => { let y = -99; for (const v of vs) { tmp.copy(v).applyQuaternion(q); y = Math.max(y, f(c.x + tmp.x, c.z + tmp.z) - tmp.y); } return y; };
    const surf = (x, z) => Math.max(rampY(z), groundY(x, z));
    const REL = .64, HIT = .8, RAD = Math.PI / 180;     // היציאה מהמדרגה, פגיעה
    // שלב ראשון: נמדד מהתמונות. שלב שני: משוער
    const STUCK = { z: 1.5, yaw: 6, tilt: 20 }, SLIP = { z: 1.0, yaw: 24, tilt: 18 };
    function quat(yaw, roll) { qy.setFromAxisAngle(Y, yaw); ax.set(Math.sin(yaw), 0, Math.cos(yaw)).cross(Y).normalize(); qr.setFromAxisAngle(ax, roll); return qr.clone().multiply(qy); }
    function pose(u, sc) {
      const a = ss(.12, .36, u), b = clamp((u - .56) / (REL - .56)) ** 1.5, c = V(); let q, th = STUCK.tilt * a + SLIP.tilt * b;
      if (u < REL) {
        q = quat((STUCK.yaw * a + SLIP.yaw * b) * RAD, 0); q.premultiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), (STUCK.tilt * a + SLIP.tilt * b) * RAD));
        c.set(cen.x + .15 * b, 0, cen.z + STUCK.z * a + SLIP.z * b);
        c.y = mix(cen.y, minY(q, c, vm.concat(vt), (x, z) => z < 1.7 ? rampY(z) : -9) - .12, ss(.12, .2, u));
      } else {
        /* התנוחה הסופית: roll = הגלגול קדימה סביב ציר האורך, yaw = הסטייה מקו המצוק. שניהם נמדדו מהפאות שפונות היום לים */
        const p = pose(REL - 1e-4, sc), f = (u - REL) / (HIT - REL), k = clamp(f), r0 = STUCK.tilt + SLIP.tilt, y0 = STUCK.yaw + SLIP.yaw;
        th = mix(r0, sc.roll, k ** .95); const turn = (y, r) => quat(y * RAD, 0).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), r * RAD)), qe = turn(sc.yaw, sc.roll);
        q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), r0 * RAD).multiply(quat(y0 * RAD, 0)).slerp(turn(sc.yaw, r0), ss(0, .5, k)); q = turn(sc.yaw, th).multiply(turn(sc.yaw, r0).invert()).multiply(q);
        const ex = V(-.15, 0, 8.72), sink = .42; ex.y = minY(qe, ex, vm, groundY) - sink;
        c.set(mix(p.c.x, ex.x, k), 0, mix(p.c.z, ex.z, k)); c.y = f < 1 ? minY(q, c, vm, surf) - mix(.12, sink, k) : ex.y + ((u - HIT) / .07 < 1 ? .12 * Math.sin(Math.PI * (u - HIT) / .07) : 0);
      }
      return { q, c, tilt: th };
    }

    // סימני המריחה ומסלול הפינה
    const sm = new T.MeshStandardMaterial({ color: L(0x74391f), roughness: 1 }), cm2 = new T.MeshBasicMaterial({ color: L(0xffffff), toneMapped: false, transparent: true, depthTest: false });
    let trails = [], run = [0], path = null, key = '';
    function retrace(sc) { const k = sc.yaw + '/' + sc.roll; if (k === key) return; key = k; trails.concat(path || []).forEach(o => { scene.remove(o); o.geometry.dispose(); }); trails = [];
      for (let i = 0; i < 13; i++) { const x = mix(N0 + .5, S0 - .6, i / 12), pts = [], us = []; for (const fz of [.12]) { const l = V(x, LEDGE, mix(front(x), back(x), fz)).sub(cen); for (let u = 0; u <= REL; u += .02) { const p = pose(u, sc), w = l.clone().applyQuaternion(p.q).add(p.c); if (w.z > 1.35 || w.x < N0 - .1) break; if (!pts.length || w.distanceTo(pts[pts.length - 1]) > .1) { pts.push(V(w.x, rampY(w.z) + .05, w.z)); us.push(u); } } }
        if (pts.length < 3) continue; const o = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 50, .035 + .03 * h2(i, 77), 4), sm); o.userData.end = us[us.length - 1]; o.receiveShadow = true; scene.add(o); trails.push(o); }
      // רק נקודות שזזו: נקודות זהות מפילות את העקומה ל-NaN. run שומר את אורך המסלול עד כל u
      const pp = []; let len = 0, was = null; run = []; for (let i = 0; i <= 100; i++) { const p = pose(HIT * i / 100, sc), w = corner.clone().applyQuaternion(p.q).add(p.c); len += was ? w.distanceTo(was) : 0; was = w; run.push(len); if (!pp.length || w.distanceTo(pp[pp.length - 1]) > .03) pp.push(w); } path = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pp), 160, .045, 6), cm2); path.renderOrder = 8; scene.add(path); }

    // מי נגר שמתנקזים לפינה הצפון-מזרחית, והסדק שנפתח לאורך גב הגוש
    const wm = new T.MeshStandardMaterial({ color: L(0x2f8fd6), roughness: .2, emissive: L(0x1a5f9a), emissiveIntensity: .5 }), water = [];
    [[-7, -7.5], [-4.6, -9], [-2, -9.5], [1, -8.5], [-8, -4.4]].forEach((s, i) => { const e = NE, pp = []; for (let k = 0; k <= 8; k++) { const t = k / 8, w = (1 - t) * .5 * Math.sin(k * 1.9 + i * 2); pp.push(V(mix(s[0], e[0], t) + w, TOP + .03, mix(s[1], e[1], t) + w * .6)); } pp.push(V(e[0], TOP - .5, e[1] + .02)); const o = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pp), 70, .07, 5), wm); scene.add(o); water.push(o); });
    const gapP = []; for (let i = 0; i <= 14; i++) { const x = mix(NE[0], S0, i / 14); gapP.push(V(x, TOP + .03, back(x) + .05 * Math.sin(i * 2.3))); } gapP.unshift(V(N0, TOP + .03, front(N0)), V((N0 + NE[0]) / 2, TOP + .03, (front(N0) + NE[1]) / 2));
    const gap = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(gapP), 110, .05, 5), new T.MeshBasicMaterial({ color: L(0x3a2015) })); scene.add(gap);

    const rim = V(.3, TOP, back(.3));                  // אמצע השפה האחורית של הגג, הנקודה שנמדדה בתמונות
    const yStart = cen.y;
    function set(u, sc, o = {}) {
      retrace(sc); const p = pose(u, sc); block.position.copy(p.c); block.quaternion.copy(p.q);
      // הקצה הדק: צמוד עד הפגיעה, ואז נשבר דרומה
      const br = ss(HIT - .05, HIT + .1, u); tips.forEach(t => { const g = t.g; g.quaternion.copy(p.q); g.position.copy(p.c); if (!br) return;
        const q = p.q.clone().slerp(quat(t.yaw, t.roll), br), o2 = t.c.clone().applyQuaternion(q), base = V(t.to.x - o2.x, 0, t.to.z - o2.z); base.y = minY(q, base, t.vs, groundY) - .2; g.position.lerpVectors(p.c, base, br); g.quaternion.copy(q); });
      debris.forEach((d, i) => { const k = clamp((u - HIT + .02) / .16), a = d.userData; d.visible = k > 0; const x = .6 + Math.cos(a.a) * a.r * (.4 + .6 * k) * 1.15, z = 8.2 + Math.sin(a.a) * a.r * (.4 + .6 * k) * .75; d.position.set(x, groundY(x, z) + .12 + a.h * 4 * k * (1 - k), z); d.rotation.set(k * 5 + i, i, 0); });
      dust.forEach(d => { const k = clamp((u - HIT + .01) / .2), a = d.userData; d.visible = k > 0 && k < 1; d.material.opacity = .9 * (1 - k); d.scale.setScalar(1.5 + 4.5 * k); d.position.set(Math.cos(a.a) * (1 + 4 * a.r * k), .6 + 2.4 * k * a.r, 8.8 + Math.sin(a.a) * (1 + 3 * a.r * k)); });
      trails.forEach(t => { const n = t.geometry.index.count, f = clamp(u / t.userData.end); t.geometry.setDrawRange(0, Math.floor(n * f / 24) * 24); t.visible = f > .05; });
      if (path) { path.visible = !!o.path; path.geometry.setDrawRange(0, Math.floor(path.geometry.index.count * run[Math.floor(clamp(u / HIT) * 100)] / run[100] / 36) * 36); } dot.visible = !!o.path; dot.material.opacity = cm2.opacity = +o.path || 0;
      [main, ...tips.map(t => t.g)].forEach(g => Object.values(g.userData.faces).flat().forEach(f => f.material = o.faces ? f.userData.flat : f.userData.base)); man.visible = o.man !== false;
      const real = !!(o.scan && scan && scan.children.length); if (scan) scan.visible = real; /* במצב הנמדד המודל הסכמטי נשאר מאחור, וממלא את מה שלא נראה בתמונות */ G.position.set(0, real ? -.3 : 0, real ? -.7 : 0); if (real) block.position.z -= .4; if (real) { trails.forEach(d => d.visible = false); if (path) path.visible = false; dot.visible = false; }
      const wf = clamp(u / .08), wd = clamp((u - .14) / .14); water.forEach(w => { const n = w.geometry.index.count, s = Math.floor(n * wd / 30) * 30; w.visible = u > .004 && wd < 1; w.geometry.setDrawRange(s, Math.floor(n * wf / 30) * 30 - s); });
      const gf = clamp((u - .05) / .07); gap.visible = gf > 0 && u < .16; gap.geometry.setDrawRange(0, Math.floor(gap.geometry.index.count * gf / 30) * 30);
      return { tilt: p.tilt, out: rim.clone().sub(cen).applyQuaternion(p.q).add(p.c).z - rim.z, drop: Math.max(0, yStart - p.c.y), pos: p.c };
    }
    /* המשטח שנמדד: רשת עומקים מצמד תמונות, עם צבעי התמונה */
    let scan = null;
    function loadScan(ready, fail) { const S = window.GADOR_SCAN; if (scan) scene.remove(scan);
      const u16 = s => { const r = atob(s), a = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return new Uint16Array(a.buffer); };
      const q = u16(S.p), P = new Float32Array(q.length); for (let i = 0; i < q.length; i++) P[i] = S.lo[i % 3] + q[i] / 65535 * (S.hi[i % 3] - S.lo[i % 3]);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(u16(S.t), 2, true)); g.setIndex(new T.BufferAttribute(u16(S.i), 1));
      scan = new T.Group(); scene.add(scan); scan.visible = false; new T.TextureLoader().load('img/scan.jpg', t => { t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.flipY = false; scan.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: t, side: T.DoubleSide, toneMapped: false, color: new T.Color(1.12, 1.12, 1.12) }))); ready && ready(); }, undefined, fail); }
    const anchor = (name) => { const L = { west: V(-.7, LEDGE + 1.4, front(-.7) + .1), north: V(-2.05, LEDGE + 1.4, -1.8), south: V(TIP, LEDGE + 1.4, -1.75), east: V(-.5, LEDGE + 1.4, back(-.5) - .1), top: V(-.7, TOP + .1, -1.8), base: V(-.7, LEDGE - .1, -1.8), corner: V(N0, TOP + .2, front(N0)) }[name]; return L.clone().sub(cen).applyQuaternion(block.quaternion).add(block.position); };
    const NORM = { west: V(0, 0, 1), north: V(-.88, 0, -.48), south: V(1, 0, 0), east: V(.2, 0, -.98), top: V(0, 1, 0), base: V(0, -1, 0) };
    const facing = (k, from) => !NORM[k] ? 1 : clamp((NORM[k].clone().applyQuaternion(block.quaternion).dot(from.clone().sub(anchor(k)).normalize()) - .06) / .16);   // 0 עד 1, כדי שתווית תדעך ולא תיעלם
    const tick = t => { for (let i = 0; i < sp.count; i++) sp.array[i * 3 + 2] = .1 * Math.sin(sz[i * 3] * .5 + t) + .08 * Math.sin(sz[i * 3 + 1] * .9 + t * 1.3); sp.needsUpdate = true; };
    return { loadScan, set, tick, anchor, facing, fullDrop: sc => yStart - pose(1, sc).c.y };
  }
  const api = { build, FACE, LEDGE, TOP, CAP }; return api;   // warm: העלאה מוקדמת של טקסטורה לכרטיס המסך, כדי שהגלילה לא תיתקע
})();
