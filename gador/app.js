{
const $ = id => document.getElementById(id), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const SC = {
  hinge: { n: 'ציר בלבד', yaw: 90, roll: 0, t: 'ההשערה המקורית: סיבוב של 90 מעלות סביב הקצה הדרומי, בלי גלגול. מסבירה את הקשתות בחמרה, אבל לא את החללים בראש הגוש.' },
  both: { n: 'ציר וגלגול', yaw: 90, roll: 75, t: 'אותה התחלה, ובנפילה הגוש גם מתגלגל צפונה. החללים מגיעים למעלה, אבל צריך להסביר מה גרם לגלגול באוויר.' },
  back: { n: 'גלגול לאחור', yaw: 15, roll: 60, t: 'כמעט בלי סיבוב: הבסיס בורח לכיוון הים והגוש נשכב לאחור, כך שהפאה הימית הישנה פונה גם למעלה וגם לים. מתאים לפאות, אבל קשה להסביר כך תנועה על מדרגה קמורה ועם קשתות.' } };

/* ---------- תמונות עם סימון, בקואורדינטות 1506×2000 ---------- */
const arrow = (d, x, y, a) => `<path d="${d}"/><path d="M-26 -22L0 0L-26 22" transform="translate(${x} ${y}) rotate(${a})"/>`;
const PH = {
  face: ['face', `<path d="M395 560L400 705L900 745L905 540" /><text x="650" y="480">השקע</text><text x="225" y="330">דופן טרייה</text>${arrow('M260 360L350 560', 350, 560, 66)}<path d="M185 1130L330 945L1000 935L1455 1220L1420 1500L560 1530L240 1640L120 1420Z"/><text x="800" y="1330">הגוש היום</text><text x="120" y="110">צפון</text><text x="1390" y="110">דרום</text>`],
  scar: ['scar', `<path d="M1480 1275L1110 1205L735 1185L645 1085L640 915L760 860L850 760L960 690"/><path d="M650 655L955 655" stroke-dasharray="4 22"/><path d="M985 1055Q1010 1160 1120 1165Q1150 1070 1040 960Z"/><text x="400" y="1010">עומק כ-2.3 מ'</text><text x="560" y="800">אורך 3–4 מ'</text><text x="620" y="610">קו סדק אפשרי</text><text x="1200" y="1010">חלל בחמרה</text><text x="130" y="110">מזרח</text><text x="1390" y="110">מערב</text>`],
  smear: ['smear', `<path d="M255 1150Q350 1120 410 1050"/><path d="M330 1060Q400 960 560 905"/><path d="M490 1145Q540 1110 568 1045"/><path d="M775 1080Q790 1045 820 1030"/><path d="M880 1130Q900 1085 925 1060"/><path d="M945 1150Q960 1110 985 1085"/><text x="560" y="1290">פסי מריחה</text><text x="1130" y="480">הגוש</text><text x="130" y="110">דרום</text><text x="1390" y="110">צפון</text>`],
  west: ['west', `<path d="M185 1165L440 1235L640 1300L850 1365L1010 1440L1090 1530"/><text x="850" y="1235">עור ישן ומחורר</text><text x="400" y="1440">שבר טרי</text><text x="1090" y="890">שקערוריות</text><text x="640" y="470">השקע</text><text x="120" y="110">צפון</text><text x="1390" y="110">דרום</text>`],
  cells: ['cells', `<path d="M330 1185Q520 1120 700 1215"/><text x="620" y="1110">שקערוריות בראש הגוש</text><path d="M270 560L640 560L620 720L260 700Z"/><text x="440" y="455">חלת דבש במצוק</text>`] };
$('photos').innerHTML = Object.entries(PH).map(([k, [f, a]]) => `<div class="ph" id="ph-${k}"><svg role="img" aria-label="תמונה מהשטח עם סימון"><image href="img/${f}.jpg" width="1506" height="2000"/>${a}</svg></div>`).join('');

/* ---------- שלבי הסיפור ---------- */
const sea = [[-3, 6, 21], [0, 5.5, 0]], H = SC.hinge, B = SC.both;
const ST = {
  face: { ph: 1, u: 0, sc: B, cam: [[1, 7, 23], [0, 5.6, 0]] },
  scar: { ph: 1, u: 0, sc: B, cam: [[2, 7, 23], [0, 5.6, 0]] },
  layers: { u: 0, sc: B, cam: [[2, 7, 23], [0, 5.6, 0]], lab: { cap: 'כורכר', ham: 'חמרה', ledge: 'מעבר רך' } },
  before: { u: 0, sc: B, path: 1, cam: [[-7.5, 15.5, 12], [-.2, 8.6, -.4]], lab: { corner: 'הפינה המסומנת', hinge: 'הקצה הדק' } },
  crack: { u: .2, sc: B, path: 1, cam: [[-8, 15, 10.5], [-.4, 8.6, .2]], lab: { nfree: 'השתחרר', hinge: 'עדיין מחובר' } },
  smear: { ph: 1, u: .22, sc: B, path: 1, cam: [[.5, 20, -5], [.3, 7, 2]] },
  swing: { u: .5, sc: B, path: 1, hud: 1, cam: [[1, 21, 1], [.5, 8, 1.6]], lab: { hinge: 'ציר', corner: 'הפינה' } },
  release: { u: .575, sc: B, path: 1, hud: 1, cam: [[-10.5, 11.6, 12.6], [.5, 8, 1.6]], lab: { hinge: 'נקרע' } },
  fall: { u: .74, sc: B, path: 1, hud: 1, cam: [[-10, 6.5, 15], [0, 4.6, 2.6]] },
  land: { u: 1, sc: B, path: 1, hud: 1, cam: [[-7, 7, 19], [0, 3.8, 2.5]] },
  cells: { ph: 1, u: 1, sc: H, faces: 1, cam: [[6, 8, 17], [0, 2.4, 4.4]] },
  west: { ph: 1, u: 1, sc: H, faces: 1, cam: [[6, 8, 17], [0, 2.4, 4.4]] },
  yawonly: { u: 1, sc: H, faces: 1, cam: [[8, 7.5, 14.5], [0, 2, 4.6]], lab: { west: 'הפאה הימית', top: 'הגג המקורי' } },
  roll: { u: 1, sc: B, faces: 1, cam: [[8, 7.5, 14.5], [0, 2, 4.6]], lab: { west: 'הפאה הימית', top: 'הגג המקורי' } } };
const steps = [...document.querySelectorAll('.step')], keys = steps.map(s => s.dataset.s);

/* ---------- טבלת הראיות ---------- */
const Y = ['y', 'תומך'], N = ['n', 'סותר'], Q = ['q', 'לא מכריע'];
$('ev').innerHTML = `<div class="hd"><span>מה רואים</span>${Object.values(SC).map(s => `<span>${s.n}</span>`).join('')}</div>` + [
  ['הפסים בחמרה מתעקלים', 'מתאים לסיבוב. העיקול לא נמדד.', Y, Y, N],
  ['השקע עבה בצפון ודק בדרום', 'הקצה הדק הוא מקום טבעי לציר.', Y, Y, Q],
  ['השקערוריות נמצאות בראש הגוש', 'הפאה הימית פנתה כנראה למעלה.', N, Y, Y],
  ['הפאה הדרומית בהירה ובלי חלת דבש', 'בסיבוב בלבד זו אמורה להיות הפאה הימית.', N, Y, Y],
  ['הפאה הפונה היום לים ישנה ומחוררת', 'אחרי סיבוב של 90 מעלות זו אמורה להיות הפאה הצפונית, אבל הדופן שממנה ניתקה בהירה וטרייה. סדק ישן ופתוח בצפון היה מיישב את זה.', N, N, Y],
  ['הצד הארוך נראה היום צפון–דרום', 'ההבדל בין הצדדים קטן, ולכן זו ראיה חלשה.', Q, Q, Y],
  ['גושים שכנים נחים על צידם', 'גלגול כזה כבר קרה כאן, כנראה יותר מפעם אחת.', Q, Y, Y],
  ['המדרגה קמורה ויורדת לים', 'גוש שמחליק עליה נוטה קדימה, לא לאחור.', Y, Q, N]
].map(r => `<div><span><b>${r[0]}</b><small>${r[1]}</small></span>${r.slice(2).map(v => `<i class="${v[0]}">${v[1]}</i>`).join('')}</div>`).join('');

/* ---------- סצנה ---------- */
let R, model, scene, cam, cv = $('cv'), mode = 'story', dropOf = () => 7;
try {
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(new THREE.Color(0x7db6e4).convertSRGBToLinear(), 45, 120);
  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x8a5a40, .8));
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.9); sun.position.set(14, 22, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 16, bottom: -16, near: 1, far: 70 }); scene.add(sun);
  cam = new THREE.PerspectiveCamera(40, 1, .1, 300); model = Rockfall.build(scene); dropOf = s => model.fullDrop(s);
} catch (e) { console.error(e); model = null; for (const p of ['stage', 'view']) $(p).insertAdjacentHTML('beforeend', '<p class="err">ההדמיה התלת-ממדית לא נטענה בדפדפן הזה. התמונות, הנתונים וההסברים זמינים גם בלעדיה.</p>'); }

/* תוויות צמודות לנקודות במודל */
const P3 = (x, y, z) => () => new THREE.Vector3(x, y, z);
const PT = { cap: P3(-7.5, 9.6, .3), ham: P3(6, 4.6, 3), ledge: P3(1, 7.1, 1.4), hinge: P3(1.8, 11.2, -.35), nfree: P3(-1.9, 11.4, -.8) };
const labs = {}; const label = k => labs[k] || (labs[k] = Object.assign(document.createElement('div'), { className: 'lab' }));
function drawLabels(L, op, w, h, host) {
  for (const k in labs) if (!L || !L[k]) labs[k].style.opacity = 0;
  for (const k in L || {}) { const el = label(k); if (el.parentNode !== host) host.insertBefore(el, $('photos').parentNode === host ? $('photos') : null);
    if (el.textContent !== L[k]) el.textContent = L[k]; const p = (PT[k] || (() => model.anchor(k)))().project(cam); const x = clamp((p.x + 1) / 2 * w, 62, w - 62), y = (1 - p.y) / 2 * h;
    el.style.transform = `translate(${x}px,${y}px) translate(-50%,-130%)`; el.style.opacity = p.z < 1 && (PT[k] || model.facing(k, cam.position)) ? op : 0; } }

const hud = (el, s) => { const t = `<span>סיבוב <b>${Math.round(s.yaw)}°</b></span><span>גלגול <b>${Math.round(s.roll)}°</b></span><span>ירידה <b>${s.drop.toFixed(1)}</b> מ'</span>`; if (el.innerHTML !== t) el.innerHTML = t; };
let cw = 0, ch = 0;
function size(host) { const w = host.clientWidth, h = host.clientHeight; if (w !== cw || h !== ch) { cw = w; ch = h; R.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 2 : 1.75)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } return [w, h]; }

/* ---------- גלילה ---------- */
let vh = innerHeight, vw = 0;
function layout() { if (innerWidth === vw && Math.abs(innerHeight - vh) < 130) return; vw = innerWidth; vh = innerHeight; const wide = vw >= 860;
  steps.forEach(s => { const c = s.firstElementChild; c.style.top = Math.max(8, wide ? (vh - c.offsetHeight) / 2 : vh - c.offsetHeight - 14) + 'px'; });
  document.querySelectorAll('.ph svg').forEach(s => { s.setAttribute('viewBox', '0 0 1506 2000'); s.setAttribute('preserveAspectRatio', wide ? 'xMidYMid meet' : 'xMidYMin slice'); s.style.width = wide ? '66%' : '100%'; s.style.height = wide ? '100%' : Math.min(vh, vw * 2000 / 1506) + 'px'; s.parentNode.style.direction = 'ltr'; }); }
addEventListener('resize', layout); layout(); document.fonts && document.fonts.ready.then(() => { vw = 0; layout(); });

const v3 = a => new THREE.Vector3(...a);
function story() {
  const f = steps.map(s => { const r = s.getBoundingClientRect(); return clamp((vh - r.top) / r.height); });
  let i = 0; f.forEach((x, k) => { if (x > 0) i = k; });
  const t = ease(clamp(f[i] / .62)), a = ST[keys[Math.max(0, i - 1)]], b = ST[keys[i]], on = clamp((f[i] - .05) / .2);
  keys.forEach((k, j) => { if (!ST[k].ph) return; const o = (j === 0 ? 1 : clamp((f[j] - .05) / .2)) * (j < keys.length - 1 ? 1 - clamp((f[j + 1] - .05) / .2) : 1), e = $('ph-' + k); e.style.opacity = o; e.style.visibility = o > 0 ? 'visible' : 'hidden'; });
  if (!model) return;
  const [w, h] = size($('stage')), wide = w >= 860;
  // בין סיבוב בלבד לגלגול: מעבר רציף בזווית הגלגול
  const late = b.u === 1 && a.u === 1 && b.faces; const sc = late && a.faces ? { yaw: 90, roll: Math.round(mix(a.sc.roll, b.sc.roll, t)) } : late ? (on > .9 ? b.sc : a.sc) : b.sc;
  const u = mix(a.u, b.u, b.ph ? 1 : t), s = model.set(u, sc, { path: b.path, faces: b.faces && (on > .9 || a.faces), man: true });
  const pos = v3(a.cam[0]).lerp(v3(b.cam[0]), t), tar = v3(a.cam[1]).lerp(v3(b.cam[1]), t);
  const k = clamp(1.02 / cam.aspect, .95, 1.75); pos.sub(tar).multiplyScalar(k).add(tar); cam.position.copy(pos); cam.lookAt(tar);
  wide ? cam.setViewOffset(w, h, w * .15, 0, w, h) : cam.setViewOffset(w, h, 0, h * .17, w, h);
  cam.updateMatrixWorld(); drawLabels(b.lab, on, w, h, $('stage')); hud($('hud'), s); $('hud').style.opacity = b.hud ? 1 : 0;
}

/* ---------- המעבדה ---------- */
const X = { u: 1, yaw: 90, roll: 75, faces: false, path: true, man: true, play: false, th: -.45, ph: 1.15, r: 21, tx: 0, ty: 4.6, tz: 2 };
const VIEWS = { 'מהים': [0, 1.35, 21, 5, 1], 'מלמעלה': [0, .12, 23, 6, 2], 'מצפון': [-1.35, 1.3, 17, 4.5, 3], 'מדרום': [1.3, 1.3, 17, 4.5, 3], 'הגוש': [.5, 1.1, 11, 2, 4.6] };
$('scen').innerHTML = Object.entries(SC).map(([k, s]) => `<button data-k="${k}">${s.n}</button>`).join('');
$('cams').innerHTML = Object.keys(VIEWS).map(k => `<button data-k="${k}">${k}</button>`).join('');
const TG = { faces: 'צבע לפי פאה מקורית', path: 'מסלול הפינה', man: 'אדם לקנה מידה' };
$('tog').innerHTML = Object.entries(TG).map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('');
const phase = u => u < .02 ? 'לפני' : u < .12 ? 'סדק נפתח' : u < .56 ? 'החלקה וסיבוב' : u < .8 ? 'נפילה' : u < .97 ? 'פגיעה והתפזרות' : 'היום';
function sync() {
  $('yaw').value = X.yaw; $('roll').value = X.roll; $('yawO').textContent = X.yaw + '°'; $('rollO').textContent = X.roll + '°'; $('time').value = X.u * 1000; $('phase').textContent = phase(X.u); $('time').setAttribute('aria-valuetext', phase(X.u)); $('play').textContent = X.play ? 'עצירה' : 'הפעלה';
  const m = Object.keys(SC).find(k => SC[k].yaw === X.yaw && SC[k].roll === X.roll); document.querySelectorAll('#scen button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === m)); $('sn').textContent = m ? SC[m].t : 'תרחיש משלכם. בדקו לאן פונה הפאה הימית, ואם היא מגיעה לראש הגוש.';
  document.querySelectorAll('#tog button').forEach(b => b.setAttribute('aria-pressed', X[b.dataset.k]));
}
const pick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { fn(b.dataset.k); sync(); } });
pick('scen', k => { X.yaw = SC[k].yaw; X.roll = SC[k].roll; }); pick('tog', k => X[k] = !X[k]);
let goal = null; pick('cams', k => { const [th, ph, r, ty, tz] = VIEWS[k]; goal = { th, ph, r, ty, tz, tx: 0 }; });
$('play').onclick = () => { if (!X.play && X.u >= .999) X.u = 0; X.play = !X.play; sync(); };
$('time').oninput = e => { X.play = false; X.u = e.target.value / 1000; sync(); }; for (const k of ['yaw', 'roll']) $(k).oninput = e => { X[k] = +e.target.value; sync(); };
const pts = new Map(); let pd = 0; const V = $('view');
V.addEventListener('pointerdown', e => { if (e.target !== cv) return; pts.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); goal = null; pd = 0; });
V.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; if (pts.size === 1) { X.th -= (e.clientX - p[0]) * .008; X.ph = clamp(X.ph - (e.clientY - p[1]) * .006, .08, 1.5); } p[0] = e.clientX; p[1] = e.clientY; if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) X.r = clamp(X.r * pd / d, 6, 34); pd = d; } });
for (const n of ['pointerup', 'pointercancel']) V.addEventListener(n, e => { pts.delete(e.pointerId); pd = 0; });
V.addEventListener('wheel', e => { if (e.target === cv && (e.ctrlKey || e.metaKey)) { e.preventDefault(); X.r = clamp(X.r * (1 + e.deltaY * .002), 6, 34); } }, { passive: false });
$('zin').onclick = () => goal = { r: clamp(X.r * .75, 6, 34) }; $('zout').onclick = () => goal = { r: clamp(X.r * 1.33, 6, 34) };
function lab(dt) {
  const [w, h] = size(V); if (X.play) { X.u += dt / (X.u > .56 && X.u < .8 ? 7 : 9); if (X.u >= 1) { X.u = 1; X.play = false; } sync(); }
  if (goal) { const k = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 1 - Math.exp(-dt * 6); let d = 0; for (const g in goal) { X[g] = mix(X[g], goal[g], k); d += Math.abs(X[g] - goal[g]); } if (d < .02) goal = null; }
  const r = X.r * clamp(1 / cam.aspect, .9, 1.45); cam.clearViewOffset(); cam.position.set(X.tx + r * Math.sin(X.ph) * Math.sin(X.th), Math.max(.9, X.ty + r * Math.cos(X.ph)), X.tz + r * Math.sin(X.ph) * Math.cos(X.th)); cam.lookAt(X.tx, X.ty, X.tz); cam.updateMatrixWorld();
  const s = model.set(X.u, X, X); hud($('hud2'), s); drawLabels(X.faces ? { west: 'פאה ימית', top: 'גג', base: 'בסיס', north: 'צפון מקורי', south: 'דרום מקורי', east: 'גב' } : null, 1, w, h, V);
}

/* ---------- משקל ---------- */
const fmt = (n, d = 0) => n.toLocaleString('he-IL', { maximumFractionDigits: d, minimumFractionDigits: d });
function weight() { const v = +$('vol').value, d = +$('den').value, m = v * d, drop = dropOf(SC.both), E = m * 9.81 * drop / 1000, sp = Math.sqrt(2 * 9.81 * drop) * 3.6;
  $('volO').textContent = v + ' מ"ק'; $('denO').textContent = d.toFixed(2) + ' טון/מ"ק'; document.querySelectorAll('[data-v=drop]').forEach(e => e.textContent = Math.round(drop));
  $('big').innerHTML = [[fmt(m), 'טון משקל הגוש'], [fmt(m / 1.5), 'מכוניות משפחתיות של 1.5 טון'], [fmt(sp), `קמ"ש לכל היותר, אחרי ירידה של ${fmt(drop, 1)} מ'`], [fmt(E, 1), `מגה-ג'אול, כמו ${fmt(E / .1157)} מכוניות כאלה שנוסעות 45 קמ"ש`]].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join(''); }
$('vol').oninput = $('den').oninput = weight; weight(); sync();

/* ---------- לולאה: קנבס אחד שעובר בין הסיפור למעבדה ---------- */
let last = 0; const calm = matchMedia('(prefers-reduced-motion:reduce)'); const seen = el => { const r = el.getBoundingClientRect(); return Math.min(innerHeight, r.bottom) - Math.max(0, r.top); };
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000); last = t; const a = seen($('story')), b = seen(V); if (a <= 0 && b <= 0) return;
  const m = b > 0 && b > a ? 'lab' : 'story'; if (m !== mode && model) { mode = m; const host = m === 'lab' ? V : $('stage'); host.insertBefore(cv, host.firstChild); cw = 0; pts.clear(); for (const k in labs) labs[k].style.opacity = 0; }
  m === 'lab' ? model && lab(dt) : story(); if (model) { calm.matches || model.tick(t / 1400); R.render(scene, cam); } }
requestAnimationFrame(frame);
}
