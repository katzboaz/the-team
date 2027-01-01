{
const $ = id => document.getElementById(id), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
let EN = location.hash === '#en'; const T = s => EN && window.GADOR_EN[s] || s;   // תרגום: המפתח הוא הטקסט בעברית
const SC = { yaw: 90, roll: 82 };   // התנוחה הסופית, לפי התאמת הפאות

/* ---------- תמונות עם סימון, בקואורדינטות 1506×2000 ---------- */
const arrow = (d, x, y, a) => `<path d="${d}"/><path d="M-26 -22L0 0L-26 22" transform="translate(${x} ${y}) rotate(${a})"/>`;
const PH = {
  face: ['face', `<path d="M395 560L400 705L900 745L905 540" /><text x="650" y="480">השקע</text><text x="225" y="330">דופן טרייה</text>${arrow('M260 360L350 560', 350, 560, 66)}<path d="M185 1130L330 945L1000 935L1455 1220L1420 1500L560 1530L240 1640L120 1420Z"/><text x="800" y="1330">הגוש היום</text><text x="120" y="110">צפון</text><text x="1390" y="110">דרום</text>`],
  stuckS: ['stuck-south', `<path d="M783 602L1017 683L1506 917"/><path d="M368 609L330 740L221 884L288 1051L442 1131"/>${arrow('M300 800L640 690', 640, 690, -18)}<text x="470" y="560">1.5–1.8 מ'</text><text x="1060" y="930">גב הגוש</text><text x="250" y="1260">הפינה הצפון-מזרחית</text><text x="110" y="700">כתם לח</text><text x="130" y="110">מזרח</text><text x="1390" y="110">מערב</text>`],
  stuckN: ['stuck-north', `<path d="M1035 530L880 745L710 975L600 1190"/><path d="M730 880Q770 790 860 780"/><path d="M560 1115Q550 1040 625 1035"/><text x="640" y="720">הגג</text><text x="330" y="1000">כתמים כהים</text><text x="880" y="1330">גב הגוש</text><text x="300" y="1400">קצה דרומי</text><text x="130" y="200">מערב</text><text x="1370" y="200">מזרח</text>`],
  roof: ['roof', `<path d="M960 1215Q1120 1170 1280 1215L1270 1330Q1110 1370 960 1310Z"/><path d="M1140 1010Q1210 970 1270 1020L1265 1165Q1190 1180 1140 1150Z"/><text x="1000" y="1460">כתמים כהים</text><text x="1060" y="740">שקערוריות</text><text x="130" y="110">מזרח</text><text x="1390" y="110">מערב</text>`],
  smear: ['smear', `<path d="M255 1150Q350 1120 410 1050"/><path d="M330 1060Q400 960 560 905"/><path d="M490 1145Q540 1110 568 1045"/><path d="M775 1080Q790 1045 820 1030"/><path d="M880 1130Q900 1085 925 1060"/><path d="M945 1150Q960 1110 985 1085"/><text x="560" y="1290">פסי מריחה</text><text x="1130" y="480">הגוש</text><text x="130" y="110">דרום</text><text x="1390" y="110">צפון</text>`],
  cells: ['cells', `<path d="M330 1185Q520 1120 700 1215"/><text x="620" y="1110">שקערוריות בראש הגוש</text><path d="M270 560L640 560L620 720L260 700Z"/><text x="440" y="455">חלת דבש במצוק</text>`] };
$('photos').innerHTML = Object.entries(PH).map(([k, [f, a]]) => `<div class="ph" id="ph-${k}"><svg role="img" aria-label="תמונה מהשטח עם סימון"><image href="img/${f}.jpg" width="1506" height="2000"/>${a}</svg></div>`).join('');

/* ---------- שלבי הסיפור ---------- */
const OB = [[-9, 16, 11], [-.3, 8.6, .2]], TODAY = [[-7, 7.5, 16.5], [0, 2.2, 4.4]];
const ST = {
  face: { ph: 1, u: 0, cam: [[1, 7, 23], [0, 5.6, 0]] },
  layers: { u: 0, cam: [[2, 7, 23], [0, 5.6, 0]], lab: { cap: 'כורכר', ham: 'חמרה', ledge: 'מעבר רך' } },
  rain: { u: .118, cam: [[-7, 20, 8], [-1.2, 9.5, -2.2]], lab: { ne: 'הפינה הצפון-מזרחית', block: 'הגוש' } },
  slide: { u: .36, path: 1, hud: 1, cam: OB, lab: { gapl: 'הרווח', top: 'הגג נוטה לים' } },
  stuckS: { ph: 1, u: .4, cam: OB },
  stuckN: { ph: 1, u: .45, cam: OB },
  hold: { u: .5, path: 1, hud: 1, cam: [[-15.5, 10.6, 3.6], [0, 8.2, .2]], lab: { ham2: 'חמרה רטובה', top: 'הגג' } },
  smear: { ph: 1, u: .56, cam: [[-15.5, 10.6, 3.6], [0, 8.2, .2]] },
  slip: { u: .635, path: 1, hud: 1, cam: [[-10.5, 12.5, 12.6], [.3, 7.8, 1.6]], lab: { corner: 'הצפון מוביל' } },
  fall: { u: .74, path: 1, hud: 1, cam: [[-10, 6.5, 15], [0, 4.6, 2.6]] },
  land: { u: 1, path: 1, hud: 1, cam: [[-7, 7, 19], [0, 3.8, 2.5]] },
  cells: { ph: 1, u: 1, faces: 1, cam: TODAY },
  roof: { ph: 1, u: 1, faces: 1, cam: TODAY },
  today: { u: 1, faces: 1, cam: TODAY, lab: { west: 'הפאה הימית', top: 'הגג המקורי', north: 'הפאה הצפונית' } } };
const steps = [...document.querySelectorAll('.step')], keys = steps.map(s => s.dataset.s);

/* ---------- התאמת הפאות ---------- */
const Y = ['y', 'סביר'], Q = ['q', 'אפשרי'], N = ['n', 'לא נראה'];
$('ev').innerHTML = [
  ['הגג פונה היום צפונה', 'לפני: משטח חול ישר עם כתמים כהים. היום: הפאה הצפונית ישרה, ועליה כתמים דומים.', Y],
  ['הפאה הימית פונה למעלה', 'לפני: חלת דבש, כמו במצוק משני צידי השקע. היום: שקערוריות גדולות עם רכסים חדים בראש הגוש.', Y],
  ['הקצה הדרומי פונה למצוק', 'לפני: קצה מחורר עם שיחים ושורשים. היום: הפאה המזרחית כהה, מלאת חללים ועם שורשים.', Y],
  ['הפאה הצפונית פונה לים', 'נובע משלוש ההתאמות הקודמות. הפאה הזאת ישנה ומחוררת ברובה, ולכן הסדק בצפון היה כנראה פתוח הרבה לפני הגשם.', Q],
  ['הבסיס פונה דרומה', 'חלקה התחתון של הפאה הדרומית אדמדם, כמו סלע שישב על חמרה.', Q],
  ['הגב למטה', 'הגוש שוכב עליו, ולכן אי אפשר לבדוק.', N]
].map(r => `<div><span><b>${r[0]}</b><small>${r[1]}</small></span><i class="${r[2][0]}">${r[2][1]}</i></div>`).join('');

let rainText;
/* ---------- גשם יומי, 1–30 בדצמבר 2026 (Open-Meteo) ---------- */
{ const D = [.7, 20.7, 11.2, 65.2, 5.9, 46.2, 10.8, 4.5, 8.7, 4.8, 0, .1, 2.7, 6.7, .9, 16.7, 21, 0, 0, 0, 0, 0, 0, 0, 0, .2, .1, 30.2, 2.6, 19.8], M = 70, EV = { 17: 'ניתוק 17.12', 30: 'קריסה 30.12' }, el = $('rain');
  el.innerHTML = [0, 20, 40, 60].map(v => `<div class="g" style="bottom:${v / M * 100}%"><span>${v}</span></div>`).join('') + `<div class="bars">${D.map((v, i) => `<div class="d"><i style="height:${v / M * 100}%"></i>${EV[i + 1] ? `<div class="e"><b>${EV[i + 1]}</b></div>` : ''}${[1, 10, 17, 24, 30].includes(i + 1) ? `<small>${i + 1}</small>` : ''}</div>`).join('')}</div>`;
  $('tb').innerHTML = D.map((v, i) => `<div>${i + 1}.12: ${v.toFixed(1)}</div>`).join('');
  const ds = [...el.querySelectorAll('.d')]; let at = 16; const show = i => { at = Math.min(29, Math.max(0, i)); ds.forEach((d, j) => d.classList.toggle('on', j === at)); const ev = { 17: 'יום הניתוק', 30: 'יום הקריסה' }[at + 1]; $('read').textContent = `${EN ? 'December ' + (at + 1) : at + 1 + ' בדצמבר'}: ${D[at].toFixed(1)} ${T('מ"מ')}${ev ? ', ' + T(ev) : ''}`; }; rainText = () => show(at);
  const pt = e => { const r = el.getBoundingClientRect(); show(Math.floor((e.clientX - r.left) / r.width * 30)); }; el.addEventListener('pointermove', pt); el.addEventListener('pointerdown', pt);
  el.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); show(at + k); } }); show(16); }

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
const PT = { cap: P3(-7.5, 9.6, .3), ham: P3(6, 4.6, 3), ledge: P3(1, 7.1, 1.4), ne: P3(-2.3, 11.1, -2.5), block: P3(-.4, 11.05, -.7), gapl: P3(-.6, 11, -1.1), ham2: P3(-1, 7.3, 1.9) };
const labs = {}; const label = k => labs[k] || (labs[k] = Object.assign(document.createElement('div'), { className: 'lab' }));
function drawLabels(L, op, w, h, host) {
  for (const k in labs) if (!L || !L[k]) labs[k].style.opacity = 0;
  for (const k in L || {}) { const el = label(k); if (el.parentNode !== host) host.insertBefore(el, $('photos').parentNode === host ? $('photos') : null);
    const tx = T(L[k]); if (el.textContent !== tx) el.textContent = tx; const p = (PT[k] || (() => model.anchor(k)))().project(cam); const x = clamp((p.x + 1) / 2 * w, 62, w - 62), y = (1 - p.y) / 2 * h;
    el.style.transform = `translate(${x}px,${y}px) translate(-50%,-130%)`; el.style.opacity = p.z < 1 && (PT[k] || model.facing(k, cam.position)) ? op : 0; } }

const hud = (el, s) => { const t = `<span>${T('לכיוון הים')} <b>${s.out.toFixed(1)}</b> ${T("מ'")}</span><span>${T('נטייה')} <b>${Math.round(s.tilt)}°</b></span><span>${T('ירידה')} <b>${s.drop.toFixed(1)}</b> ${T("מ'")}</span>`; if (el.innerHTML !== t) el.innerHTML = t; };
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
  const u = mix(a.u, b.u, b.ph ? 1 : t), s = model.set(u, SC, { path: b.path, faces: b.faces && (on > .9 || a.faces), man: true });
  const pos = v3(a.cam[0]).lerp(v3(b.cam[0]), t), tar = v3(a.cam[1]).lerp(v3(b.cam[1]), t);
  const k = clamp(1.02 / cam.aspect, .95, 1.75); pos.sub(tar).multiplyScalar(k).add(tar); cam.position.copy(pos); cam.lookAt(tar);
  wide ? cam.setViewOffset(w, h, w * .15, 0, w, h) : cam.setViewOffset(w, h, 0, h * .17, w, h);
  cam.updateMatrixWorld(); drawLabels(b.lab, on, w, h, $('stage')); hud($('hud'), s); $('hud').style.opacity = b.hud ? 1 : 0;
}

/* ---------- המעבדה ---------- */
const X = { u: 1, faces: false, path: true, man: true, play: false, th: -.45, ph: 1.15, r: 21, tx: 0, ty: 4.6, tz: 2 };
const VIEWS = { 'מהים': [0, 1.35, 21, 5, 1], 'מלמעלה': [0, .12, 23, 6, 2], 'מצפון': [-1.35, 1.3, 17, 4.5, 3], 'מדרום': [1.3, 1.3, 17, 4.5, 3], 'הגוש': [.5, 1.1, 11, 2, 4.6] };
$('cams').innerHTML = Object.keys(VIEWS).map(k => `<button data-k="${k}">${k}</button>`).join('');
const TG = { faces: 'צבע לפי פאה מקורית', path: 'מסלול הפינה', man: 'אדם לקנה מידה' };
$('tog').innerHTML = Object.entries(TG).map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('');
const phase = u => T(u < .004 ? 'לפני' : u < .12 ? 'גשם וסדק' : u < .36 ? '17.12, החלקה ראשונה' : u < .56 ? 'תקוע 13 ימים' : u < .64 ? '30.12, מחליק שוב' : u < .8 ? '30.12, נפילה' : u < .97 ? 'פגיעה והתפזרות' : 'היום');
function sync() {
  $('time').value = X.u * 1000; $('phase').textContent = phase(X.u); $('time').setAttribute('aria-valuetext', phase(X.u)); $('play').textContent = T(X.play ? 'עצירה' : 'הפעלה');
  document.querySelectorAll('#tog button').forEach(b => b.setAttribute('aria-pressed', X[b.dataset.k]));
}
const pick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { fn(b.dataset.k); sync(); } });
pick('tog', k => X[k] = !X[k]);
let goal = null; pick('cams', k => { const [th, ph, r, ty, tz] = VIEWS[k]; goal = { th, ph, r, ty, tz, tx: 0 }; });
$('play').onclick = () => { if (!X.play && X.u >= .999) X.u = 0; X.play = !X.play; sync(); };
$('time').oninput = e => { X.play = false; X.u = e.target.value / 1000; sync(); };
const pts = new Map(); let pd = 0; const V = $('view');
V.addEventListener('pointerdown', e => { if (e.target !== cv) return; pts.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); goal = null; pd = 0; });
V.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; if (pts.size === 1) { X.th -= (e.clientX - p[0]) * .008; X.ph = clamp(X.ph - (e.clientY - p[1]) * .006, .08, 1.5); } p[0] = e.clientX; p[1] = e.clientY; if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) X.r = clamp(X.r * pd / d, 6, 34); pd = d; } });
for (const n of ['pointerup', 'pointercancel']) V.addEventListener(n, e => { pts.delete(e.pointerId); pd = 0; });
V.addEventListener('wheel', e => { if (e.target === cv && (e.ctrlKey || e.metaKey)) { e.preventDefault(); X.r = clamp(X.r * (1 + e.deltaY * .002), 6, 34); } }, { passive: false });
$('zin').onclick = () => goal = { r: clamp(X.r * .75, 6, 34) }; $('zout').onclick = () => goal = { r: clamp(X.r * 1.33, 6, 34) };
function lab(dt) {
  const [w, h] = size(V); if (X.play) { X.u += dt / (X.u > .56 && X.u < .8 ? 8 : 11); if (X.u >= 1) { X.u = 1; X.play = false; } sync(); }
  if (goal) { const k = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 1 - Math.exp(-dt * 6); let d = 0; for (const g in goal) { X[g] = mix(X[g], goal[g], k); d += Math.abs(X[g] - goal[g]); } if (d < .02) goal = null; }
  const r = X.r * clamp(1 / cam.aspect, .9, 1.45); cam.clearViewOffset(); cam.position.set(X.tx + r * Math.sin(X.ph) * Math.sin(X.th), Math.max(.9, X.ty + r * Math.cos(X.ph)), X.tz + r * Math.sin(X.ph) * Math.cos(X.th)); cam.lookAt(X.tx, X.ty, X.tz); cam.updateMatrixWorld();
  const s = model.set(X.u, SC, X); hud($('hud2'), s); drawLabels(X.faces ? { west: 'פאה ימית', top: 'גג', base: 'בסיס', north: 'צפון מקורי', south: 'דרום מקורי', east: 'גב' } : null, 1, w, h, V);
}

/* ---------- משקל ---------- */
const fmt = (n, d = 0) => n.toLocaleString('he-IL', { maximumFractionDigits: d, minimumFractionDigits: d });
function weight() { const v = +$('vol').value, d = +$('den').value, m = v * d, drop = dropOf(SC), E = m * 9.81 * drop / 1000, sp = Math.sqrt(2 * 9.81 * drop) * 3.6;
  $('volO').textContent = v + T(' מ"ק'); $('denO').textContent = d.toFixed(2) + T(' טון/מ"ק'); document.querySelectorAll('[data-v=drop]').forEach(e => e.textContent = Math.round(drop));
  $('big').innerHTML = [[fmt(m), T('טון משקל הגוש')], [fmt(m / 1.5), T('מכוניות משפחתיות של 1.5 טון')], [fmt(sp), EN ? `km/h at most, after a drop of ${fmt(drop, 1)} m` : `קמ"ש לכל היותר, אחרי ירידה של ${fmt(drop, 1)} מ'`], [fmt(E, 1), EN ? `megajoules, like ${fmt(E / .1157)} such cars driving at 45 km/h` : `מגה-ג'אול, כמו ${fmt(E / .1157)} מכוניות כאלה שנוסעות 45 קמ"ש`]].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join(''); }
$('vol').oninput = $('den').oninput = weight; weight(); sync();

/* ---------- שפה ---------- */
const DYN = '#big,#volO,#denO,#phase,#play,#read,#hud,#hud2,.lab,.lang,script,style', HEB = /[\u0590-\u05ff]/, NODES = [], ATTR = [];
{ const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, k = n.data.trim(); if (HEB.test(k) && !n.parentElement.closest(DYN)) NODES.push([n, n.data, k]); }
  document.querySelectorAll('[alt],[aria-label]').forEach(e => { for (const a of ['alt', 'aria-label']) { const v = e.getAttribute(a); if (v && HEB.test(v)) ATTR.push([e, a, v]); } }); }
const TITLE = document.title;
function setLang(en) { const y = scrollY / (document.documentElement.scrollHeight - innerHeight || 1); EN = en; const d = document.documentElement; d.lang = en ? 'en' : 'he'; d.dir = en ? 'ltr' : 'rtl'; document.title = T(TITLE);
  NODES.forEach(([n, raw, k]) => n.data = en ? raw.replace(k, () => T(k)) : raw); ATTR.forEach(([e, a, v]) => e.setAttribute(a, T(v)));
  document.querySelectorAll('.lang').forEach(b => { b.textContent = en ? 'עברית' : 'English'; b.lang = en ? 'he' : 'en'; });
  weight(); sync(); rainText(); vw = 0; layout(); scrollTo(0, y * (d.scrollHeight - innerHeight)); }
document.querySelectorAll('.lang').forEach(b => b.onclick = () => setLang(!EN)); if (EN) setLang(true);

/* ---------- לולאה: קנבס אחד שעובר בין הסיפור למעבדה ---------- */
let last = 0; const calm = matchMedia('(prefers-reduced-motion:reduce)'); const seen = el => { const r = el.getBoundingClientRect(); return Math.min(innerHeight, r.bottom) - Math.max(0, r.top); };
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000); last = t; const a = seen($('story')), b = seen(V); if (a <= 0 && b <= 0) return;
  const m = b > 0 && b > a ? 'lab' : 'story'; if (m !== mode && model) { mode = m; const host = m === 'lab' ? V : $('stage'); host.insertBefore(cv, host.firstChild); cw = 0; pts.clear(); for (const k in labs) labs[k].style.opacity = 0; }
  m === 'lab' ? model && lab(dt) : story(); if (model) { calm.matches || model.tick(t / 1400); R.render(scene, cam); } }
requestAnimationFrame(frame);
}
