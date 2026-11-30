'use strict';
/* ==========================================================
   STARLIGHT AGENCY — game manajemen agensi idol
   ========================================================== */

// ---------- Utilitas ----------
const $ = s => document.querySelector(s);
const rnd = (a, b) => Math.random() * (b - a) + a;
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function money(jt) {
  const neg = jt < 0; jt = Math.abs(jt);
  const s = jt >= 1000 ? (jt / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M'
    : jt.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt';
  return (neg ? '-' : '') + 'Rp ' + s;
}
function num(n) {
  n = Math.round(n);
  if (Math.abs(n) >= 1e6) return (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' jt';
  if (Math.abs(n) >= 1e3) return (n / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' rb';
  return String(n);
}
const signed = (n, f = num) => (n >= 0 ? '+' : '') + f(n);

// ---------- Data ----------
const SAVE_KEY = 'starlight_agency_save_v1';
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const STATS = [['vocal', 'Vokal'], ['dance', 'Dance'], ['visual', 'Visual'], ['charm', 'Pesona']];
const NAMES_F = ['Ayla', 'Hana', 'Mirae', 'Sora', 'Yuna', 'Kirana', 'Nara', 'Rina', 'Aiko', 'Mei', 'Lia', 'Dara', 'Nayla', 'Jiwoo', 'Haruka', 'Chaeri', 'Bella', 'Keira', 'Tasya', 'Luna', 'Sakura', 'Yerin', 'Saera', 'Alya', 'Citra', 'Nami', 'Rui', 'Hikari', 'Ines', 'Selin', 'Dahye', 'Yumi', 'Gaby', 'Aruna', 'Kaela', 'Mayu', 'Seola', 'Vania', 'Rena', 'Hyejin', 'Amara', 'Kanon', 'Sekar', 'Yoona', 'Mika'];
const NAMES_M = ['Arka', 'Jun', 'Haneul', 'Rian', 'Daichi', 'Seojin', 'Bima', 'Kai', 'Yuto', 'Dimas', 'Rendra', 'Haru', 'Jaeyun', 'Leo', 'Sean', 'Ren', 'Taka', 'Yoshi', 'Gilang', 'Dohyun', 'Minjae', 'Raka', 'Evan', 'Hiro', 'Kenzo', 'Sungha', 'Ilham', 'Noah', 'Riku', 'Wooseok', 'Aldi', 'Jiho', 'Elio', 'Kaito', 'Bayu', 'Hyun', 'Zayn', 'Rafa', 'Satya', 'Joon'];
const TRAITS = {
  rajin: { n: 'Pekerja Keras', d: 'Hasil latihan +20%' },
  ceria: { n: 'Ceria', d: 'Stres naik lebih lambat' },
  variety: { n: 'Bakat Variety', d: 'Pesona & acara variety lebih efektif' },
  kuat: { n: 'Fisik Kuat', d: 'Stamina terkuras 25% lebih sedikit' },
  perfeksionis: { n: 'Perfeksionis', d: 'Latihan +30%, tapi stres +40%' },
  pemalu: { n: 'Pemalu', d: 'Vokal berkembang cepat, Pesona lambat' },
  fotogenik: { n: 'Fotogenik', d: 'Visual & konten SNS lebih efektif' },
  penari: { n: 'Penari Alami', d: 'Dance berkembang cepat' },
};
const GENRES = {
  'Pop': { vocal: .3, dance: .3, visual: .2, charm: .2 },
  'Dance': { vocal: .15, dance: .5, visual: .2, charm: .15 },
  'Ballad': { vocal: .65, dance: .05, visual: .1, charm: .2 },
  'Hip-hop': { vocal: .2, dance: .4, visual: .15, charm: .25 },
  'R&B': { vocal: .5, dance: .25, visual: .15, charm: .1 },
  'Rock': { vocal: .45, dance: .2, visual: .15, charm: .2 },
  'EDM': { vocal: .2, dance: .45, visual: .2, charm: .15 },
};
const CONCEPTS = { 'Imut': 'charm', 'Karismatik': 'dance', 'Segar': 'visual', 'Elegan': 'vocal', 'Gelap': 'dance', 'Retro': 'vocal', 'Fantasi': 'visual', 'Musim Panas': 'charm' };
const COMPOSERS = [
  { n: 'Komposer Indie', cost: 5, bonus: 0 },
  { n: 'Komposer Profesional', cost: 30, bonus: 9 },
  { n: 'Hitmaker', cost: 120, bonus: 19 },
  { n: 'Produser Legendaris', cost: 400, bonus: 30 },
];
const MVS = [
  { n: 'Tanpa MV', cost: 0, hype: 0 },
  { n: 'MV Sederhana', cost: 10, hype: 6 },
  { n: 'MV Profesional', cost: 60, hype: 16 },
  { n: 'MV Blockbuster', cost: 250, hype: 32 },
];
const TYPES = {
  single: { n: 'Single', weeks: 3, mult: 1, album: 1, tracks: 2 },
  mini: { n: 'Mini Album', weeks: 5, mult: 1.7, album: 1.8, tracks: 5 },
  full: { n: 'Album Penuh', weeks: 8, mult: 2.6, album: 3, tracks: 10 },
};
const ACTS = {
  vocal: { n: 'Latihan Vokal', i: '🎤', stam: -14, stress: 6, train: 'vocal' },
  dance: { n: 'Latihan Dance', i: '💃', stam: -18, stress: 7, train: 'dance' },
  visual: { n: 'Perawatan & Gaya (2jt)', i: '✨', stam: -6, stress: 2, cost: 2, train: 'visual' },
  charm: { n: 'Kelas Akting & Variety', i: '🎭', stam: -10, stress: 5, train: 'charm' },
  rest: { n: 'Istirahat', i: '😴', stam: 30, stress: -18 },
  job: { n: 'Kerja Sampingan', i: '💼', stam: -14, stress: 6 },
  solo: { n: 'Aktivitas Solo (debut)', i: '🌟', stam: -18, stress: 8, debut: true },
};
const GACTS = {
  none: { n: 'Tidak ada aktivitas grup', d: 'Member hanya menjalankan jadwal pribadi.' },
  busking: { n: 'Busking / Pertunjukan Jalanan', d: 'Gratis. Fans sedikit, cocok sebelum debut. Stamina -10.', stam: -10, stress: 3 },
  sns: { n: 'Konten Media Sosial (3jt)', d: 'Fans dari Visual & Pesona. Ada peluang viral! Stamina -5.', stam: -5, stress: 2, cost: 3 },
  musicshow: { n: 'Promosi di Acara Musik', d: 'Butuh lagu yang baru rilis (≤6 minggu). Dorong posisi chart & peluang menang trofi. Stamina -15.', stam: -15, stress: 6, req: 'promo' },
  variety: { n: 'Tampil di Acara Variety', d: 'Butuh debut. Fans & uang dari Pesona. Stamina -12.', stam: -12, stress: 5, req: 'debut' },
  fansign: { n: 'Fansign', d: 'Butuh lagu rilis. Jual album & mempererat fans. Stres member turun. Stamina -10.', stam: -10, stress: -4, req: 'song' },
};
const FACILITIES = {
  vocal: { n: 'Studio Vokal', i: '🎤', d: 'Latihan Vokal lebih efektif' },
  dance: { n: 'Ruang Dance', i: '💃', d: 'Latihan Dance lebih efektif' },
  visual: { n: 'Salon & Wardrobe', i: '✨', d: 'Perawatan Visual lebih efektif' },
  charm: { n: 'Kelas Akting', i: '🎭', d: 'Latihan Pesona lebih efektif' },
  dorm: { n: 'Asrama', i: '🏠', d: 'Istirahat memulihkan lebih banyak stamina & stres' },
};
const FAC_COST = [40, 100, 250, 600, 1500];
const VENUES = [
  { n: 'Live House Kafe', cap: 200, cost: 12, ticket: 0.15, fans: 0, tracks: 2 },
  { n: 'Hall Kecil', cap: 1500, cost: 220, ticket: 0.3, fans: 4000, tracks: 4 },
  { n: 'Teater', cap: 5000, cost: 1100, ticket: 0.45, fans: 20000, tracks: 6 },
  { n: 'Arena', cap: 15000, cost: 4800, ticket: 0.65, fans: 80000, tracks: 9 },
  { n: 'Stadion', cap: 50000, cost: 21000, ticket: 0.85, fans: 300000, tracks: 12 },
  { n: 'Tur Dome', cap: 200000, cost: 95000, ticket: 1.0, fans: 1000000, tracks: 15 },
];
const AUDITIONS = [
  { n: 'Audisi Lokal', cost: 10, sign: 5, count: 3, tier: 0 },
  { n: 'Audisi Nasional', cost: 50, sign: 20, count: 4, tier: 1 },
  { n: 'Audisi Global', cost: 180, sign: 60, count: 5, tier: 2 },
];
const RIVALS = [['NOVA9', 470], ['Lumirae', 410], ['Starfall', 360], ['Moonveil', 320], ['Auralis', 280], ['HEXA-ON', 245], ['Polarine', 215], ['Neon Petal', 185], ['Crescendo', 160], ['KITE', 140], ['Vantablue', 120], ['Glimmer', 105], ['Melodi Senja', 95], ['Kenji Hara', 85], ['Paper Planes', 75], ['Riva', 65], ['Coral Bay', 55], ['Twinkle Ave', 45]];
const ROOKIES = ['ORBIT-X', 'Fleurine', 'Daybreak', 'Sugarline', 'NEXUS7', 'Pixelle', 'Wildrose', 'ZEPHYR', 'Lunaria', 'Comet Club'];
const W1 = ['Midnight', 'Sugar', 'Electric', 'Golden', 'Dream', 'Starlight', 'Crush', 'Butterfly', 'Wild', 'Neon', 'Paradise', 'Firework', 'Moonlight', 'Candy', 'Heartbeat', 'Runaway', 'Bloom', 'Thunder', 'Velvet', 'Paper', 'Crystal', 'Summer', 'Silent', 'Cherry', 'Galaxy', 'Lucky', 'Fever', 'Ocean'];
const W2 = ['Love', 'Rush', 'Kiss', 'Party', 'Road', 'Night', 'Wave', 'Signal', 'Rain', 'Hero', 'Diary', 'Flame', 'Sky', 'Bubble', 'Story', 'Dance', 'Promise', 'Garden', 'Spell', 'Melody', 'Rocket', 'Secret', 'Echo', 'Flower'];
const songTitle = () => Math.random() < .25 ? pick(W1) : `${pick(W1)} ${pick(W2)}`;
const HAIR = ['#2b1d16', '#4a2f23', '#6b4226', '#1c1c2e', '#c9a26b', '#e8c07a', '#d36b8a', '#8a6bd3', '#5a8fd8', '#c0c0c8', '#b33939', '#f3e3c8', '#3c6e57'];
const SKIN = ['#ffe3cf', '#f6d0b1', '#eab48d', '#d29a6d', '#a8714a', '#7d4f31'];
const EYES = ['#3b2416', '#1f3a5f', '#2e5d3a', '#5b2e5d', '#6b3a1d', '#222', '#8a3b5c'];
const BG = ['#fde2ef', '#e7e0ff', '#dff3ff', '#e2f8ea', '#fff2d9', '#ffe1e1', '#f0e6ff'];
const OUTFIT = ['#e0569b', '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#1f2937', '#f472b6', '#14b8a6'];

const GOALS = [
  ['debut', 'Debut grup pertama'],
  ['top10', 'Masuk Top 10 chart'],
  ['fans10k', 'Mencapai 10 rb fans'],
  ['mswin', 'Menang trofi acara musik'],
  ['no1', 'Peringkat #1 di chart'],
  ['fans100k', 'Mencapai 100 rb fans'],
  ['rookie', 'Pendatang Baru Terbaik'],
  ['arena', 'Konser di Arena'],
  ['fans1m', 'Mencapai 1 jt fans'],
  ['daesang', 'Artis Terbaik Tahun Ini (tujuan akhir)'],
  ['dome', 'Tur Dome'],
];

// ---------- State ----------
let S = null;
let view = 'dashboard';
let audTab = 0;

const uid = () => S.uid++;
const absWeek = () => (S.year - 1) * 48 + (S.month - 1) * 4 + S.week;
const dateStr = () => `Th ${S.year}, ${MONTHS[S.month - 1]} Mg ${S.week}`;
const idolById = id => S.idols.find(i => i.id === id);
const members = () => S.group ? S.group.members.map(idolById).filter(Boolean) : [];
const activeMembers = () => members().filter(m => !m.sick);
const debuted = () => !!(S.group && S.group.debuted);
const groupName = () => S.group ? S.group.name : '—';

function genApp(g) {
  const female = g === 'f';
  return {
    skin: pick(SKIN), hair: pick(HAIR), eye: pick(EYES), bg: pick(BG), outfit: pick(OUTFIT),
    style: female ? ri(0, 2) : ri(2, 4),
    long: female ? Math.random() < .7 : false,
    pony: female ? Math.random() < .2 : false,
    acc: Math.random() < .25 ? ri(0, 1) : -1,
  };
}

function genIdol(tier, gender) {
  const base = [[10, 32], [18, 42], [28, 52]][tier];
  const pot = [[48, 82], [58, 92], [68, 100]][tier];
  const usedNames = new Set(S.idols.map(i => i.name).concat(S.candidates.map(i => i.name)));
  let pool = (gender === 'f' ? NAMES_F : NAMES_M).filter(n => !usedNames.has(n));
  if (!pool.length) pool = gender === 'f' ? NAMES_F : NAMES_M;
  const idol = {
    id: uid(), name: pick(pool), gender, age: ri(15, 21),
    trait: pick(Object.keys(TRAITS)), talent: +(rnd(.85, 1.2) + tier * .08).toFixed(2),
    stamina: 100, stress: ri(0, 15), pop: 0, sick: 0, act: 'vocal', app: genApp(gender), cap: {},
  };
  STATS.forEach(([k]) => { idol[k] = ri(...base); idol.cap[k] = Math.max(idol[k] + 15, ri(...pot)); });
  // satu keahlian menonjol
  const fav = pick(STATS)[0]; idol[fav] = Math.min(idol[fav] + ri(5, 12), idol.cap[fav]); idol.cap[fav] = Math.min(100, idol.cap[fav] + 8);
  return idol;
}
const genderFor = () => S.gtype === 'girl' ? 'f' : S.gtype === 'boy' ? 'm' : pick(['f', 'm']);
const overall = i => Math.round((i.vocal + i.dance + i.visual + i.charm) / 4);

function genTrend() { return { genre: pick(Object.keys(GENRES)), concept: pick(Object.keys(CONCEPTS)) }; }

function newGame(agency, gtype) {
  S = {
    v: 1, agency, gtype, money: 300, year: 1, month: 1, week: 1, fans: 0, fame: 0, uid: 1,
    idols: [], candidates: [], group: null, songs: [], production: null, concert: null,
    facilities: { vocal: 0, dance: 0, visual: 0, charm: 0, dorm: 0 },
    rivals: RIVALS.map(([n, p], i) => ({ id: 'r' + i, name: n, power: p, next: ri(0, 18), ypts: 0 })),
    chart: [], trend: genTrend(), log: [], goals: {}, gact: 'none', awards: [],
    yearPts: 0, yearWins: 0, wins: 0, negMonths: 0, demoBonus: 0, concerts: [], lastRelease: -99,
    bestP: null, bestR: null, over: false, totalEarned: 0,
  };
  for (let i = 0; i < 4; i++) S.idols.push(genIdol(0, genderFor()));
  // isi chart awal
  for (let i = 0; i < 25; i++) tickRivals(true);
  addLog(`🎉 ${agency} resmi berdiri! 4 trainee pertama bergabung.`);
  save();
}

function addLog(t) { S.log.unshift(`[${dateStr()}] ${t}`); if (S.log.length > 120) S.log.length = 120; }
function goal(k) {
  if (S.goals[k]) return;
  S.goals[k] = dateStr();
  const g = GOALS.find(x => x[0] === k);
  if (g) { toast(`🏅 Pencapaian: ${g[1]}`); addLog(`🏅 Pencapaian: ${g[1]}`); }
}
function checkGoals() {
  if (S.fans >= 1e4) goal('fans10k');
  if (S.fans >= 1e5) goal('fans100k');
  if (S.fans >= 1e6) goal('fans1m');
}
function save() {
  if (!S) return;
  S.savedAt = Date.now();
  if (S.log.length > 80) S.log.length = 80;
  const json = JSON.stringify(S);
  try { localStorage.setItem(SAVE_KEY, json); } catch (e) { }
  cloudQueue(json);
}
function localSave() { try { const d = localStorage.getItem(SAVE_KEY); return d ? JSON.parse(d) : null; } catch (e) { return null; } }
function load() { const l = localSave(), c = cloud.data; const best = (c && (!l || (c.savedAt || 0) > (l.savedAt || 0))) ? c : l; if (best) { S = best; return true; } return false; }
const hasSave = () => !!(localSave() || cloud.data);

// ---------- Simpan ke akun Claude (cloud) ----------
const cloud = { ref: null, status: 'connecting', data: null, busy: false, pending: null, timer: 0 };
function cloudLabel() {
  return { connecting: '☁️ Menghubungkan…', ok: '☁️ Tersimpan di akun', saving: '☁️ Menyimpan…', off: '💾 Simpan lokal', error: '⚠️ Gagal simpan cloud' }[cloud.status];
}
function cloudPaint() { const el = document.getElementById('cloud-pill'); if (el) el.textContent = cloudLabel(); }
function withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]); }
async function cloudInit() {
  try {
    if (!window.claude || !window.claude.use) throw 0;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) throw 0;
    const id = await user.id();
    if (!id) throw 0;
    cloud.ref = db.collection('data/users/' + id).doc('save');
    const snap = await withTimeout(cloud.ref.get(), 10000);
    if (snap.exists) { const b = snap.data(); try { cloud.data = JSON.parse(b.json); } catch (e) { cloud.data = null; } }
    cloud.status = 'ok';
  } catch (e) { cloud.status = cloud.ref ? 'error' : 'off'; }
  if (!S) { const n = $('#n-agency') && $('#n-agency').value; render(); if (n && $('#n-agency')) $('#n-agency').value = n; return; }
  cloudPaint();
  // game sudah berjalan dari save lokal, tapi save cloud lebih baru (dari perangkat lain)
  if (cloud.data && (cloud.data.savedAt || 0) > (S.savedAt || 0) + 1000) {
    const c = cloud.data;
    modal(`<h2>☁️ Save lebih baru ditemukan</h2><p>Akunmu punya progres <b>${esc(c.agency)}</b> (Th ${c.year}, ${MONTHS[c.month - 1]} Mg ${c.week}) yang lebih baru dari perangkat ini.</p>`,
      [{ l: 'Tetap pakai yang ini', fn: () => save() }, { l: 'Muat save akun', fn: () => { S = c; view = 'dashboard'; save(); } }]);
  } else if (!cloud.data) save();
}
function cloudQueue(json) {
  if (!cloud.ref) return;
  cloud.pending = json;
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(cloudFlush, 1200);
}
async function cloudFlush() {
  if (cloud.busy || !cloud.pending || !cloud.ref) return;
  const json = cloud.pending; cloud.pending = null; cloud.busy = true;
  cloud.status = 'saving'; cloudPaint();
  try {
    if (json.length > 250000) throw { code: 'too_large' };
    await cloud.ref.set({ json, savedAt: JSON.parse(json).savedAt || Date.now(), v: 1 });
    cloud.data = JSON.parse(json);
    cloud.status = 'ok';
  } catch (e) {
    if (e && e.code === 'unavailable') { cloud.pending = cloud.pending || json; setTimeout(cloudFlush, 2000 + Math.random() * 2000); }
    cloud.status = 'error';
  }
  cloud.busy = false; cloudPaint();
  if (cloud.pending) cloudFlush();
}
function wipeSaves() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
  cloud.data = null; cloud.pending = null;
  if (cloud.ref) cloud.ref.delete().catch(() => { });
}

// ---------- Avatar SVG ----------
function avatar(i, size = 56) {
  const a = i.app, h = a.hair;
  let back = '';
  if (a.long) back += `<path d="M21 48 Q19 14 50 14 Q81 14 79 48 L83 96 Q50 104 17 96 Z" fill="${h}"/>`;
  if (a.pony) back += `<ellipse cx="80" cy="36" rx="9" ry="17" fill="${h}" transform="rotate(20 80 36)"/>`;
  const bangs = [
    `M27 50 Q25 21 50 21 Q75 21 73 50 Q71 35 62 33 Q50 39 38 33 Q30 36 27 50Z`,
    `M27 52 Q23 19 52 20 Q77 21 74 47 Q66 30 44 36 Q33 39 27 52Z`,
    `M27 52 Q26 21 50 21 Q74 21 73 52 Q68 30 50 30 Q32 30 27 52Z`,
    `M26 48 L29 27 L37 30 L43 19 L51 28 L59 18 L63 28 L72 25 L74 48 Q66 33 50 33 Q34 33 26 48Z`,
    `M26 50 Q24 22 48 20 Q76 18 75 46 Q74 36 64 32 Q60 40 48 38 Q42 31 36 36 Q30 40 26 50Z`,
  ][a.style];
  const acc = a.acc === 0 ? `<circle cx="68" cy="30" r="4" fill="#ff7ab6"/><circle cx="74" cy="34" r="3" fill="#ff7ab6"/>`
    : a.acc === 1 ? `<circle cx="36" cy="55" r="6" fill="none" stroke="#333" stroke-width="1.4"/><circle cx="64" cy="55" r="6" fill="none" stroke="#333" stroke-width="1.4"/><path d="M42 55 L58 55" stroke="#333" stroke-width="1.2"/>` : '';
  return `<svg class="ava${i.sick ? ' sick' : ''}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
<rect width="100" height="100" fill="${a.bg}"/>${back}
<rect x="43" y="68" width="14" height="14" fill="${a.skin}"/>
<path d="M18 104 Q22 80 50 80 Q78 80 82 104Z" fill="${a.outfit}"/>
<circle cx="28" cy="54" r="4" fill="${a.skin}"/><circle cx="72" cy="54" r="4" fill="${a.skin}"/>
<ellipse cx="50" cy="52" rx="22" ry="25" fill="${a.skin}"/>
<path d="${bangs}" fill="${h}"/>
<path d="M37 47 Q41 45 45 47 M55 47 Q59 45 63 47" stroke="${h}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<ellipse cx="41" cy="55" rx="3.3" ry="4.2" fill="${a.eye}"/><ellipse cx="59" cy="55" rx="3.3" ry="4.2" fill="${a.eye}"/>
<circle cx="42.2" cy="53.4" r="1.2" fill="#fff"/><circle cx="60.2" cy="53.4" r="1.2" fill="#fff"/>
<ellipse cx="35" cy="62" rx="4" ry="2.2" fill="#ff8fab" opacity=".35"/><ellipse cx="65" cy="62" rx="4" ry="2.2" fill="#ff8fab" opacity=".35"/>
<path d="M46 65 Q50 68.5 54 65" stroke="#a0525c" stroke-width="1.6" fill="none" stroke-linecap="round"/>${acc}</svg>`;
}

// ---------- Kualitas lagu ----------
function songQuality(p, withRandom = true) {
  const ms = members();
  const w = GENRES[p.genre];
  const skill = avg(ms.map(m => m.vocal * w.vocal + m.dance * w.dance + m.visual * w.visual + m.charm * w.charm));
  const cfit = avg(ms.map(m => m[CONCEPTS[p.concept]])) / 10;
  const trend = (p.genre === S.trend.genre ? 8 : 0) + (p.concept === S.trend.concept ? 5 : 0);
  const last = S.songs[S.songs.length - 1];
  const repeat = last && last.genre === p.genre && last.concept === p.concept ? -6 : 0;
  const q = skill * .65 + COMPOSERS[p.composer].bonus + cfit + trend + repeat + (p.demo || 0) + (withRandom ? rnd(-6, 6) : 0);
  return clamp(Math.round(q), 5, 100);
}
const grade = q => q >= 90 ? 'S' : q >= 75 ? 'A' : q >= 60 ? 'B' : q >= 40 ? 'C' : 'D';
const fanMult = () => 1 + Math.log10(1 + S.fans) / 2;

// ---------- Chart ----------
function tickRivals(init) {
  S.rivals.forEach(r => {
    r.next--;
    if (r.next <= 0) {
      S.chart.push({ id: 'c' + uid(), title: songTitle(), artist: r.name, rid: r.id, power: r.power * rnd(.75, 1.25), weeks: init ? ri(0, 10) : 0, player: false, ypts: 0 });
      r.next = ri(12, 22);
    }
  });
  if (init) S.chart.forEach(e => { e.score = e.power * Math.pow(.9, e.weeks); });
}

function updateChart(report) {
  tickRivals(false);
  S.chart.forEach(e => {
    const boost = (e.weeks === 0 ? 1.15 : 1) * (e.promo ? 1.3 : 1);
    e.score = e.power * Math.pow(.9, e.weeks) * boost * rnd(.92, 1.08);
  });
  S.chart.sort((a, b) => b.score - a.score);
  S.chart.forEach((e, i) => {
    e.last = e.rank || null; e.rank = i + 1; e.weeks++;
    if (e.rank <= 20) {
      const pts = 21 - e.rank; e.ypts += pts;
      if (e.player) S.yearPts += pts; else { const r = S.rivals.find(x => x.id === e.rid); if (r) r.ypts += pts; }
    }
    if (e.player) {
      const song = S.songs.find(s => s.id === e.songId);
      if (song) {
        song.peak = Math.min(song.peak, e.rank);
        const rev = e.score * .15;
        const fans = e.rank <= 30 ? e.score * e.score / 25 * (e.rank <= 3 ? 1.6 : e.rank <= 10 ? 1.3 : 1) * rnd(.8, 1.2) : 0;
        song.revenue += rev; S.money += rev; S.totalEarned += rev; S.fans += fans;
        report.money += rev; report.fans += fans;
        report.lines.push(`🎵 "${esc(song.title)}" di peringkat <b>#${e.rank}</b> (${e.last ? (e.last > e.rank ? '▲' + (e.last - e.rank) : e.last < e.rank ? '▼' + (e.rank - e.last) : '–') : 'BARU'}) · ${money(rev)}`);
        if (e.rank <= 10) goal('top10');
        if (e.rank === 1) goal('no1');
      }
    }
    e.promo = false;
  });
  const keep = [];
  S.chart.forEach(e => {
    if (e.rank <= 40 && e.weeks <= 30) keep.push(e);
    else considerBest(e);
  });
  S.chart = keep;
}
function considerBest(e) {
  const k = e.player ? 'bestP' : 'bestR';
  if (e.ypts > 0 && (!S[k] || e.ypts > S[k].pts)) S[k] = { title: e.title, artist: e.artist, pts: e.ypts };
}

// ---------- Aksi ----------
function setAct(id, a) { const i = idolById(id); if (i) { i.act = a; save(); render(); } }
function setAll(a) { S.idols.forEach(i => { if (!ACTS[a].debut || isMember(i)) i.act = a; }); save(); render(); }
function setGact(a) { S.gact = a; save(); render(); }
const isMember = i => !!(S.group && S.group.members.includes(i.id) && S.group.debuted);

function promoEntry() {
  return S.chart.find(e => e.player && e.weeks <= 6 && S.songs.some(s => s.id === e.songId) && e.songId === S.songs[S.songs.length - 1].id);
}
function gactAllowed(k) {
  const g = GACTS[k];
  if (k === 'none') return true;
  if (!S.group || S.group.members.length < 2) return false;
  if (g.req === 'debut') return debuted();
  if (g.req === 'song') return S.songs.length > 0;
  if (g.req === 'promo') return !!(S.songs.length && promoEntry());
  return true;
}

function trainGain(i, stat) {
  let g = 3.2 * (1 + S.facilities[stat] * .25) * i.talent;
  g *= Math.max(.12, (i.cap[stat] - i[stat]) / i.cap[stat] * 1.4);
  if (i.trait === 'rajin') g *= 1.2;
  if (i.trait === 'perfeksionis') g *= 1.3;
  if (i.trait === 'pemalu') g *= stat === 'vocal' ? 1.3 : stat === 'charm' ? .7 : 1;
  if (i.trait === 'penari' && stat === 'dance') g *= 1.35;
  if (i.trait === 'fotogenik' && stat === 'visual') g *= 1.35;
  if (i.trait === 'variety' && stat === 'charm') g *= 1.35;
  if (i.stamina < 25) g *= .5;
  if (i.stress > 70) g *= .7;
  g *= rnd(.75, 1.25);
  return Math.min(g, i.cap[stat] - i[stat]);
}
function applyStamStress(i, stam, stress) {
  if (stam < 0 && i.trait === 'kuat') stam *= .75;
  if (stress > 0 && i.trait === 'ceria') stress *= .6;
  if (stress > 0 && i.trait === 'perfeksionis') stress *= 1.4;
  i.stamina = clamp(i.stamina + stam, 0, 100);
  i.stress = clamp(i.stress + stress, 0, 100);
}

function nextWeek() {
  if (S.over) return;
  if (!gactAllowed(S.gact)) S.gact = 'none';
  const rep = { money: 0, fans: 0, lines: [], stat: [] };
  const startMoney = S.money, startFans = S.fans;

  // 1) Jadwal pribadi
  S.idols.forEach(i => {
    if (i.sick > 0) { i.sick--; applyStamStress(i, 25, -10); rep.stat.push(`🤒 ${esc(i.name)} sedang pemulihan${i.sick ? ` (${i.sick} mg lagi)` : ' — sudah pulih!'}`); return; }
    let a = ACTS[i.act] ? i.act : 'rest';
    if (ACTS[a].debut && !isMember(i)) a = 'rest';
    const A = ACTS[a];
    if (a === 'rest') {
      applyStamStress(i, A.stam + S.facilities.dorm * 5, A.stress - S.facilities.dorm * 3);
    } else applyStamStress(i, A.stam, A.stress);
    if (A.cost) S.money -= A.cost;
    if (A.train) {
      const g = trainGain(i, A.train); i[A.train] = Math.round((i[A.train] + g) * 10) / 10;
      if (g >= .1) rep.stat.push(`${A.i} ${esc(i.name)}: ${STATS.find(s => s[0] === A.train)[1]} +${g.toFixed(1)}`);
    }
    if (a === 'job') { const m = ri(1, 3) + (debuted() ? 2 : 0); S.money += m; i.pop += ri(2, 8); rep.stat.push(`💼 ${esc(i.name)} kerja sampingan: +${money(m)}`); }
    if (a === 'solo') {
      const m = Math.min(250, 2 + i.pop / 3000 + S.fame / 5) * rnd(.8, 1.2);
      const p = (i.charm + i.visual) * rnd(1, 2) * (1 + Math.sqrt(i.pop) / 80) * (i.trait === 'variety' ? 1.3 : 1);
      S.money += m; i.pop += p; S.fans += p * .3;
      rep.stat.push(`🌟 ${esc(i.name)} aktivitas solo: +${money(m)}, +${num(p)} pengikut`);
    }
  });

  // 2) Aktivitas grup
  const ms = activeMembers();
  if (S.gact !== 'none' && ms.length) {
    const G = GACTS[S.gact];
    ms.forEach(m => applyStamStress(m, G.stam || 0, G.stress || 0));
    if (G.cost) S.money -= G.cost;
    const st = k => avg(ms.map(m => m[k]));
    let fans = 0, mon = 0, txt = '';
    switch (S.gact) {
      case 'busking':
        fans = (15 + (st('vocal') + st('dance')) / 2 * 2) * rnd(.7, 1.3); mon = ri(1, 3);
        txt = `🎸 Busking menarik perhatian penonton jalanan.`; break;
      case 'sns': {
        const fot = ms.some(m => m.trait === 'fotogenik') ? 1.3 : 1;
        fans = (20 + (st('visual') + st('charm'))) * fanMult() * fot * rnd(.7, 1.3);
        if (Math.random() < .06) { fans *= 6; txt = `🔥 Konten SNS VIRAL!`; } else txt = `📱 Konten SNS diunggah.`; break;
      }
      case 'musicshow': {
        const e = promoEntry();
        const perf = st('vocal') * .45 + st('dance') * .45 + st('visual') * .1;
        fans = perf * 3 * fanMult() * rnd(.8, 1.2); mon = ms.length * 1;
        if (e) e.promo = true;
        rep.musicshow = true;
        txt = `📺 Tampil di acara musik (performa ${Math.round(perf)}).`; break;
      }
      case 'variety': {
        const vb = ms.some(m => m.trait === 'variety') ? 1.3 : 1;
        fans = st('charm') * 4 * fanMult() * vb * rnd(.7, 1.3); mon = 3 * ms.length * (1 + S.fame / 50);
        txt = `🎬 Acara variety tayang, penonton suka kelucuan member.`; break;
      }
      case 'fansign': {
        const units = Math.round(S.fans * .006 * rnd(.7, 1.3) + ri(5, 20));
        fans = 25 + S.fans * .004; mon = units * .03;
        txt = `✍️ Fansign: ${num(units)} album terjual.`; break;
      }
    }
    S.fans += fans; S.money += mon;
    // bagi popularitas ke member
    const tot = ms.reduce((s, m) => s + m.visual + m.charm, 0) || 1;
    ms.forEach(m => m.pop += fans * (m.visual + m.charm) / tot);
    rep.lines.push(`${txt} +${num(fans)} fans${mon ? `, +${money(mon)}` : ''}`);
  }

  // 3) Produksi
  if (S.production) {
    S.production.weeksLeft--;
    if (S.production.weeksLeft <= 0) { const song = releaseSong(S.production); S.production = null; rep.release = song; }
    else rep.lines.push(`🎧 Produksi "${esc(S.production.title)}": ${S.production.weeksLeft} minggu lagi.`);
  }

  // 4) Persiapan konser
  let concertRes = null;
  if (S.concert) {
    activeMembers().forEach(m => applyStamStress(m, -8, 4));
    S.concert.weeksLeft--;
    if (S.concert.weeksLeft <= 0) { concertRes = doConcert(); S.concert = null; }
    else rep.lines.push(`🎤 Latihan konser di ${VENUES[S.concert.v].n}: ${S.concert.weeksLeft} minggu lagi.`);
  }

  // 5) Chart
  updateChart(rep);
  if (rep.musicshow) {
    const e = S.chart.find(x => x.player && x.songId === S.songs[S.songs.length - 1].id);
    if (e && (e.rank === 1 || (e.rank <= 3 && Math.random() < .35) || (e.rank <= 8 && Math.random() < .08))) {
      S.wins++; S.yearWins++; S.fame = clamp(S.fame + 2, 0, 100); const f = 500 + S.fans * .02; S.fans += f;
      rep.lines.push(`🏆 <b>${esc(groupName())} MENANG trofi acara musik dengan "${esc(e.title)}"!</b> +${num(f)} fans`);
      addLog(`🏆 Menang trofi acara musik dengan "${e.title}" (trofi ke-${S.wins}).`); goal('mswin');
    }
  }

  // 6) Penyusutan fans jika pasif
  const charting = S.chart.some(e => e.player);
  if (!charting && S.gact === 'none' && S.fans > 0) { const l = S.fans * .006; S.fans -= l; }

  // 7) Kesehatan
  const events = [];
  S.idols.forEach(i => {
    if (i.sick) return;
    if (i.stamina <= 0) { i.sick = 2; i.stamina = 10; rep.lines.push(`🚑 <b>${esc(i.name)} jatuh sakit</b> karena kelelahan! Istirahat 2 minggu.`); addLog(`🚑 ${i.name} jatuh sakit karena kelelahan.`); }
    else if (i.stress >= 100) events.push(burnoutEvent(i));
  });

  // 8) Waktu
  S.week++;
  let monthEnd = null, yearEnd = null;
  if (S.week > 4) {
    S.week = 1;
    monthEnd = endMonth();
    if (S.month === 12) yearEnd = awards();
    S.month++;
    if (S.month > 12) { S.month = 1; S.year++; newYear(); }
  }
  S.fans = Math.max(0, S.fans); S.fame = clamp(S.fame, 0, 100);
  checkGoals();

  // 9) Event acak
  if (!events.length && Math.random() < .22) { const ev = randomEvent(); if (ev) events.push(ev); }

  rep.money = S.money - startMoney; rep.fans = S.fans - startFans;
  save();
  // Antrian modal
  showReport(rep);
  if (rep.release) showRelease(rep.release);
  if (concertRes) showConcert(concertRes);
  if (monthEnd) showMonth(monthEnd);
  if (yearEnd) showAwards(yearEnd);
  events.forEach(showEvent);
  if (S.over) gameOver();
  render();
}

function endMonth() {
  const sal = S.idols.reduce((s, i) => s + salary(i), 0);
  const upkeep = Object.values(S.facilities).reduce((s, l) => s + l * 3, 0);
  const rent = 10;
  const total = sal + upkeep + rent;
  S.money -= total;
  if (S.money < 0) { S.negMonths++; if (S.negMonths >= 3) S.over = true; }
  else S.negMonths = 0;
  addLog(`📅 Akhir ${MONTHS[S.month - 1]}: gaji ${money(sal)}, perawatan fasilitas ${money(upkeep)}, sewa ${money(rent)}.`);
  return { sal, upkeep, rent, total, month: MONTHS[S.month - 1] };
}
const salary = i => isMember(i) ? Math.round(4 + Math.min(120, i.pop / 4000)) : 2;

function newYear() {
  S.trend = genTrend();
  S.idols.forEach(i => i.age++);
  S.rivals.forEach(r => r.power *= rnd(.97, 1.1));
  // satu grup lemah bubar, diganti rookie
  S.rivals.sort((a, b) => b.power - a.power);
  const gone = S.rivals[S.rivals.length - 1];
  const used = new Set(S.rivals.map(r => r.name));
  const nn = ROOKIES.filter(n => !used.has(n));
  if (nn.length) { addLog(`📰 ${gone.name} bubar. Grup rookie ${gone.name = pick(nn)} debut.`); gone.power = ri(60, 160); gone.id = 'r' + uid(); gone.next = ri(1, 8); }
  addLog(`🎆 Selamat Tahun Baru ${S.year}! Tren: genre ${S.trend.genre}, konsep ${S.trend.concept}.`);
  toast(`🎆 Tahun ${S.year}: tren baru ${S.trend.genre} × ${S.trend.concept}`);
}

// ---------- Rilis lagu ----------
function releaseSong(p) {
  const q = songQuality(p);
  const since = absWeek() - S.lastRelease;
  const fatigue = clamp(.5 + since / 16, .5, 1);
  const power = Math.max(20, q * 1.6 + MVS[p.mv].hype + 60 * (Math.log10(1 + S.fans) - 2.5) + S.fame) * fatigue;
  const song = { id: uid(), title: p.title, genre: p.genre, concept: p.concept, type: p.type, quality: q, power: Math.round(power), rel: dateStr(), peak: 99, revenue: 0, sales: 0 };
  const units = Math.round((S.fans * rnd(.04, .08) + ri(20, 80)) * TYPES[p.type].album * (.6 + q / 100));
  const rev = units * .03;
  song.sales = units; song.revenue = rev; S.money += rev; S.totalEarned += rev;
  S.songs.push(song); S.lastRelease = absWeek();
  S.chart.push({ id: 'c' + uid(), title: p.title, artist: S.group.name, songId: song.id, power, weeks: 0, player: true, ypts: 0 });
  let debutFans = 0;
  if (!S.group.debuted) {
    S.group.debuted = true; S.group.debutYear = S.year; S.group.debutDate = dateStr();
    debutFans = 150 + q * 6; S.fans += debutFans;
    addLog(`🌟 ${S.group.name} resmi DEBUT dengan "${p.title}"!`); goal('debut');
  }
  const mvFans = MVS[p.mv].hype * 12 * fanMult();
  S.fans += mvFans;
  addLog(`💿 Rilis ${TYPES[p.type].n} "${p.title}" (kualitas ${q}, grade ${grade(q)}). Album terjual ${num(units)}.`);
  return { song, units, rev, debutFans, mvFans, fatigue };
}

function startProduction() {
  const f = id => $('#' + id).value;
  const p = { title: f('p-title').trim() || songTitle(), genre: f('p-genre'), concept: f('p-concept'), type: f('p-type'), composer: +f('p-comp'), mv: +f('p-mv') };
  const cost = prodCost(p);
  if (!S.group || S.group.members.length < 3) return toast('Bentuk grup dengan minimal 3 member dulu.');
  if (S.money < cost) return toast('Uang tidak cukup!');
  S.money -= cost; p.demo = S.demoBonus; S.demoBonus = 0;
  p.weeksLeft = TYPES[p.type].weeks; p.total = p.weeksLeft;
  S.production = p;
  addLog(`🎧 Mulai produksi ${TYPES[p.type].n} "${p.title}" (${p.genre}, ${p.concept}). Biaya ${money(cost)}.`);
  toast(`Produksi "${p.title}" dimulai!`);
  save(); render();
}
const prodCost = p => Math.round(COMPOSERS[p.composer].cost * TYPES[p.type].mult + MVS[p.mv].cost);

// ---------- Konser ----------
const concertCooldown = () => Math.max(0, (S.lastConcert || -99) + 10 - absWeek());
function tracksOwned() { return S.songs.reduce((s, x) => s + TYPES[x.type].tracks, 0); }
function startConcert(v) {
  const V = VENUES[v];
  if (!debuted()) return toast('Grup harus debut dulu.');
  if (S.concert) return toast('Sudah ada konser yang sedang dipersiapkan.');
  if (concertCooldown() > 0) return toast(`Grup butuh jeda ${concertCooldown()} minggu lagi sebelum konser berikutnya.`);
  if (S.fans < V.fans) return toast('Fans belum cukup.');
  if (tracksOwned() < V.tracks) return toast('Lagu belum cukup untuk setlist.');
  if (S.money < V.cost) return toast('Uang tidak cukup!');
  S.money -= V.cost; S.concert = { v, weeksLeft: 2 }; S.lastConcert = absWeek() + 2;
  addLog(`🎤 Konser di ${V.n} diumumkan! Biaya ${money(V.cost)}.`);
  toast(`Konser di ${V.n} akan digelar dalam 2 minggu!`);
  save(); render();
}
function doConcert() {
  const V = VENUES[S.concert.v];
  const ms = members();
  const perf = clamp(avg(ms.map(m => (m.vocal * .4 + m.dance * .4 + m.charm * .2) * (.6 + .4 * m.stamina / 100) * (m.sick ? .3 : 1))) + rnd(-5, 8), 1, 100);
  const demand = S.fans * rnd(.2, .35) * (1 + S.fame / 200);
  const att = Math.round(Math.min(V.cap, demand));
  const sold = att >= V.cap;
  const tix = att * V.ticket, merch = att * .06 * (perf / 70);
  const fans = att * (perf / 100) * rnd(.25, .45) + (sold ? att * .06 : 0);
  S.money += tix + merch; S.totalEarned += tix + merch; S.fans += fans; S.fame = clamp(S.fame + (sold ? 3 : 1) * (S.concert.v + 1) / 2, 0, 100);
  ms.forEach(m => { m.pop += fans / ms.length; applyStamStress(m, -10, -10); });
  if (S.concert.v >= 3) goal('arena');
  if (S.concert.v >= 5) goal('dome');
  // setlist
  const titles = [];
  S.songs.slice().reverse().forEach(s => { titles.push(s.title); for (let k = 1; k < TYPES[s.type].tracks; k++) titles.push(songTitle()); });
  const set = titles.slice(0, Math.min(V.tracks + 2, titles.length));
  const lines = set.map(t => ({ t, r: clamp(Math.round((perf + rnd(-12, 12)) / 20), 1, 5) }));
  const res = { venue: V.n, perf: Math.round(perf), att, cap: V.cap, sold, tix, merch, fans, lines };
  S.concerts.push({ venue: V.n, date: dateStr(), att, perf: res.perf, rev: tix + merch });
  addLog(`🎤 Konser ${V.n}: ${num(att)} penonton${sold ? ' (SOLD OUT)' : ''}, performa ${res.perf}, pendapatan ${money(tix + merch)}.`);
  return res;
}

// ---------- Penghargaan ----------
function awards() {
  S.chart.forEach(considerBest);
  const res = { year: S.year, list: [] };
  const dg = debuted();
  const table = S.rivals.map(r => ({ name: r.name, pts: r.ypts })).concat(dg ? [{ name: S.group.name, pts: S.yearPts, you: true }] : []).sort((a, b) => b.pts - a.pts);
  const youRank = table.findIndex(x => x.you) + 1;
  const reward = (cat, fans, fame) => { S.fans += fans; S.fame = clamp(S.fame + fame, 0, 100); S.awards.push(`${cat} (Th ${S.year})`); addLog(`🏆 Menang ${cat}!`); };
  if (dg && S.group.debutYear === S.year) {
    const rv = { name: pick(ROOKIES), pts: ri(60, 260) };
    const win = S.yearPts >= rv.pts;
    res.list.push({ cat: 'Pendatang Baru Terbaik', win, winner: win ? S.group.name : rv.name });
    if (win) { reward('Pendatang Baru Terbaik', 2000 + S.fans * .1, 6); goal('rookie'); }
  }
  if (dg) {
    const win = youRank > 0 && youRank <= 8 && S.yearPts > 0;
    res.list.push({ cat: 'Penghargaan Utama (Bonsang)', win, winner: win ? S.group.name : table[0].name + ', dll.' });
    if (win) reward('Penghargaan Utama', 3000 + S.fans * .08, 5);
    const perf = avg(members().map(m => (m.vocal + m.dance) / 2));
    const pw = perf >= 70 && S.yearWins >= 1;
    res.list.push({ cat: 'Penampilan Terbaik', win: pw, winner: pw ? S.group.name : pick(S.rivals).name });
    if (pw) reward('Penampilan Terbaik', 2000 + S.fans * .05, 4);
  }
  const bp = S.bestP, br = S.bestR;
  const sw = !!(bp && (!br || bp.pts > br.pts));
  res.list.push({ cat: 'Lagu Terbaik Tahun Ini', win: sw, winner: sw ? `${bp.artist} – "${bp.title}"` : br ? `${br.artist} – "${br.title}"` : '—', daesang: true });
  if (sw) reward('Lagu Terbaik Tahun Ini', 10000 + S.fans * .15, 10);
  const aw = youRank === 1 && S.fans >= 200000;
  res.list.push({ cat: 'Artis Terbaik Tahun Ini', win: aw, winner: aw ? S.group.name : (table[0].you ? table[1].name : table[0].name), daesang: true });
  if (aw) { reward('Artis Terbaik Tahun Ini', 20000 + S.fans * .2, 15); res.victory = !S.goals.daesang; goal('daesang'); }
  res.youRank = youRank; res.yearPts = S.yearPts; res.top = table.slice(0, 5);
  // reset tahunan
  S.rivals.forEach(r => r.ypts = 0); S.chart.forEach(e => e.ypts = 0);
  S.yearPts = 0; S.yearWins = 0; S.bestP = null; S.bestR = null;
  return res;
}

// ---------- Event ----------
function burnoutEvent(i) {
  return {
    icon: '😵', title: `${i.name} mengalami burnout`, idol: i,
    text: `Stres ${esc(i.name)} sudah mencapai batas. Ia menangis di ruang latihan dan ingin berhenti sejenak.`,
    choices: [
      { l: 'Beri cuti 2 minggu', fn: () => { i.sick = 2; i.stress = 30; return `${i.name} beristirahat dan merasa lebih baik.`; } },
      { l: 'Paksa tetap bekerja', fn: () => { if (Math.random() < .55) { i.stress = 85; return `${i.name} bertahan... untuk sekarang.`; } removeIdol(i.id); addLog(`💔 ${i.name} keluar dari agensi karena burnout.`); return `💔 ${i.name} memutuskan keluar dari agensi.`; } },
    ],
  };
}
function randomEvent() {
  const ms = members(); const all = S.idols;
  const m = ms.length ? pick(ms) : (all.length ? pick(all) : null);
  if (!m) return null;
  const list = [];
  if (debuted()) {
    list.push(() => { const g = Math.round(300 + S.fans * .05); S.fans += g; m.pop += g / 2; return { icon: '📈', title: 'Fancam Viral!', idol: m, text: `Fancam ${esc(m.name)} ditonton jutaan kali di internet! <b>+${num(g)} fans</b>.` }; });
    list.push(() => ({
      icon: '📰', title: 'Rumor Kencan', idol: m, text: `Media memberitakan foto ${esc(m.name)} sedang makan malam dengan seseorang. Fans heboh!`,
      choices: [
        { l: 'Bantah keras', fn: () => { if (Math.random() < .6) { S.fame -= 1; return 'Rumor mereda. Fans percaya pada agensi.'; } const l = S.fans * .05; S.fans -= l; S.fame -= 6; return `Bukti baru muncul! Kepercayaan publik turun. -${num(l)} fans.`; } },
        { l: 'Akui dengan jujur', fn: () => { const l = S.fans * .03; S.fans -= l; S.fame += 2; m.stress = clamp(m.stress - 15, 0, 100); return `Sebagian fans kecewa (-${num(l)}), tapi publik menghargai kejujuran.`; } },
        { l: 'Diam saja', fn: () => { const l = S.fans * .02; S.fans -= l; m.stress = clamp(m.stress + 15, 0, 100); return `Rumor terus beredar. -${num(l)} fans, ${m.name} jadi stres.`; } },
      ],
    }));
    if (S.fans >= 5000 || S.fame >= 10) list.push(() => {
      const fee = Math.round(15 + m.pop / 800 + S.fame);
      return {
        icon: '💄', title: 'Tawaran Iklan (CF)', idol: m, text: `Sebuah merek kosmetik ingin ${esc(m.name)} menjadi model iklan dengan bayaran <b>${money(fee)}</b>.`,
        choices: [
          { l: 'Terima', fn: () => { S.money += fee; m.pop += 2000 + m.pop * .1; applyStamStress(m, -20, 8); return `Iklan tayang! +${money(fee)}.`; } },
          { l: 'Tolak', fn: () => 'Tawaran ditolak dengan sopan.' },
        ],
      };
    });
    if (S.songs.length) list.push(() => ({
      icon: '⚖️', title: 'Tuduhan Plagiat', text: `Netizen menuduh lagu "${esc(S.songs[S.songs.length - 1].title)}" mirip lagu lain.`,
      choices: [
        { l: 'Klarifikasi & minta maaf', fn: () => { S.fame -= 2; return 'Masalah selesai dengan cepat.'; } },
        { l: 'Tuntut balik (20jt)', cost: 20, fn: () => { S.money -= 20; if (Math.random() < .5) { S.fame += 3; return 'Terbukti tidak plagiat! Reputasi naik.'; } S.fame -= 6; const l = S.fans * .04; S.fans -= l; return `Kalah di opini publik. -${num(l)} fans.`; } },
      ],
    }));
    list.push(() => ({
      icon: '📺', title: 'Undangan Reality Show', text: `Stasiun TV mengundang ${esc(groupName())} untuk reality show selama seminggu. Melelahkan, tapi terkenal!`,
      choices: [
        { l: 'Ikut', fn: () => { const g = 500 + S.fans * .06; S.fans += g; activeMembers().forEach(x => applyStamStress(x, -25, 8)); return `Rating tinggi! +${num(g)} fans, member kelelahan.`; } },
        { l: 'Tolak', fn: () => 'Grup fokus pada jadwal biasa.' },
      ],
    }));
  }
  list.push(() => ({
    icon: '💬', title: 'Komentar Jahat', idol: m, text: `${esc(m.name)} membaca komentar jahat di internet dan menjadi murung. (Stres +20)`,
    pre: () => { m.stress = clamp(m.stress + 20, 0, 100); },
    choices: [
      { l: 'Konseling (5jt)', fn: () => { S.money -= 5; m.stress = clamp(m.stress - 25, 0, 100); return `${m.name} merasa lebih baik.`; } },
      { l: 'Ambil jalur hukum (15jt)', fn: () => { S.money -= 15; m.stress = clamp(m.stress - 15, 0, 100); S.fame += 1; return 'Fans mendukung langkah tegas agensi.'; } },
      { l: 'Abaikan', fn: () => 'Semoga cepat berlalu...' },
    ],
  }));
  list.push(() => ({
    icon: '🎂', title: `Ulang Tahun ${m.name}`, idol: m, text: `Hari ini ${esc(m.name)} berulang tahun!`,
    choices: [
      { l: 'Siaran langsung bersama fans', fn: () => { const g = 30 + S.fans * .01; S.fans += g; m.pop += g; return `Fans senang! +${num(g)} fans.`; } },
      { l: 'Pesta kejutan (5jt)', fn: () => { S.money -= 5; members().concat([m]).forEach(x => x.stress = clamp(x.stress - 15, 0, 100)); return 'Semua member bahagia. Stres turun!'; } },
    ],
  }));
  list.push(() => ({
    icon: '🎼', title: 'Demo dari Komposer', text: `Seorang komposer muda menawarkan demo lagu yang menarik seharga 15jt. (Kualitas lagu berikutnya +8)`,
    choices: [
      { l: 'Beli (15jt)', fn: () => { S.money -= 15; S.demoBonus = 8; return 'Demo dibeli! Dipakai di produksi berikutnya.'; } },
      { l: 'Lewati', fn: () => 'Mungkin lain kali.' },
    ],
  }));
  if (ms.length >= 2) list.push(() => {
    const o = pick(ms.filter(x => x !== m)) || m;
    return {
      icon: '😤', title: 'Konflik Member', text: `${esc(m.name)} dan ${esc(o.name)} bertengkar soal pembagian part lagu.`,
      choices: [
        { l: 'Team outing (10jt)', fn: () => { S.money -= 10; ms.forEach(x => x.stress = clamp(x.stress - 12, 0, 100)); return 'Kompak lagi! Stres semua member turun.'; } },
        { l: 'Biarkan mereka selesaikan', fn: () => { m.stress = clamp(m.stress + 12, 0, 100); o.stress = clamp(o.stress + 12, 0, 100); return 'Suasana dorm jadi canggung...'; } },
      ],
    };
  });
  list.push(() => { const t = pick(all); applyStamStress(t, 0, -10); t.stamina = clamp(t.stamina + 10, 0, 100); return { icon: '🍱', title: 'Kiriman Makanan', idol: t, text: `Seseorang mengirim makanan enak untuk ${esc(t.name)}. Stamina +10, stres -10.` }; });
  if (S.money < 60) list.push(() => { S.money += 30; return { icon: '🤝', title: 'Sponsor Lokal', text: 'Sebuah toko lokal memberi dana sponsor <b>Rp 30 jt</b>. Lumayan!' }; });
  const ev = pick(list)();
  if (ev.pre) ev.pre();
  return ev;
}

// ---------- Rekrut & grup ----------
function holdAudition(t) {
  const A = AUDITIONS[t];
  if (S.money < A.cost) return toast('Uang tidak cukup!');
  S.money -= A.cost;
  S.candidates = [];
  for (let k = 0; k < A.count; k++) { const c = genIdol(A.tier, genderFor()); c.fee = A.sign + ri(0, A.sign); S.candidates.push(c); }
  addLog(`📋 ${A.n} digelar. ${A.count} kandidat lolos final.`);
  save(); render();
}
function signCand(id) {
  const c = S.candidates.find(x => x.id === id);
  if (!c) return;
  if (S.idols.length >= 12) return toast('Agensi penuh (maks 12 idol).');
  if (S.money < c.fee) return toast('Uang tidak cukup!');
  S.money -= c.fee; delete c.fee; c.act = 'vocal';
  S.idols.push(c); S.candidates = S.candidates.filter(x => x.id !== id);
  addLog(`✍️ ${c.name} menandatangani kontrak trainee.`); toast(`${c.name} bergabung!`);
  save(); render();
}
function removeIdol(id) {
  S.idols = S.idols.filter(i => i.id !== id);
  if (S.group) S.group.members = S.group.members.filter(x => x !== id);
}
function releaseIdol(id) {
  const i = idolById(id);
  confirmModal(`Putus kontrak dengan ${esc(i.name)}?`, () => {
    if (isMember(i)) { const l = S.fans * .08; S.fans -= l; addLog(`💔 ${i.name} keluar dari grup. -${num(l)} fans.`); }
    else addLog(`👋 Kontrak ${i.name} diakhiri.`);
    removeIdol(id); save(); render();
  });
}
function saveGroup() {
  const name = $('#g-name').value.trim();
  const ids = [...document.querySelectorAll('.g-mem:checked')].map(x => +x.value);
  if (!name) return toast('Isi nama grup.');
  if (ids.length < 3) return toast('Pilih minimal 3 member.');
  if (ids.length > 9) return toast('Maksimal 9 member.');
  if (!S.group) {
    S.group = { name, members: ids, debuted: false };
    addLog(`👯 Grup "${name}" dibentuk dengan ${ids.length} member. Saatnya produksi lagu debut!`);
    toast('Grup dibentuk! Produksi lagu debut di menu Studio.');
  } else {
    const old = S.group.members;
    const removed = old.filter(x => !ids.includes(x)).length;
    if (S.group.debuted && removed) { const l = S.fans * .06 * removed; S.fans -= l; addLog(`👋 ${removed} member keluar dari ${name}. -${num(l)} fans.`); }
    if (S.group.name !== name) addLog(`✏️ Grup berganti nama menjadi "${name}".`);
    S.group.name = name; S.group.members = ids;
    S.chart.forEach(e => { if (e.player) e.artist = name; });
    toast('Grup diperbarui.');
  }
  save(); render();
}
function upgradeFac(k) {
  const l = S.facilities[k];
  if (l >= 5) return;
  const c = FAC_COST[l];
  if (S.money < c) return toast('Uang tidak cukup!');
  S.money -= c; S.facilities[k]++;
  addLog(`🏗️ ${FACILITIES[k].n} ditingkatkan ke level ${l + 1}.`); toast(`${FACILITIES[k].n} Lv ${l + 1}!`);
  save(); render();
}
function roles() {
  const ms = members(); if (!ms.length) return {};
  const top = k => ms.slice().sort((a, b) => b[k] - a[k])[0].id;
  return {
    leader: ms.slice().sort((a, b) => (b.charm - b.stress / 4 + b.age) - (a.charm - a.stress / 4 + a.age))[0].id,
    vocal: top('vocal'), dance: top('dance'), visual: top('visual'),
    center: ms.slice().sort((a, b) => (b.pop + b.visual * 50 + b.charm * 50) - (a.pop + a.visual * 50 + a.charm * 50))[0].id,
  };
}
const agencyRank = () => S.fans >= 2e6 ? 'Agensi Legendaris' : S.fans >= 5e5 ? 'Agensi Besar' : S.fans >= 1e5 ? 'Agensi Ternama' : S.fans >= 1e4 ? 'Agensi Berkembang' : 'Agensi Kecil';

// ---------- Modal & toast ----------
let mq = [], cur = null;
function modal(html, buttons = [{ l: 'OK' }]) { mq.push({ html, buttons }); if (!cur) nextModal(); }
function nextModal() {
  cur = mq.shift() || null;
  const el = $('#modal');
  if (!cur) { el.classList.add('hidden'); render(); return; }
  el.classList.remove('hidden');
  $('#modal-box').innerHTML = cur.html + `<div class="modal-btns">${cur.buttons.map((b, i) => `<button class="${b.cls || (i === cur.buttons.length - 1 ? 'pri' : '')}" onclick="modalBtn(${i})">${esc(b.l)}</button>`).join('')}</div>`;
  $('#modal-box').scrollTop = 0;
}
function modalBtn(i) {
  const b = cur.buttons[i];
  if (b.fn) { const r = b.fn(); if (typeof r === 'string') toast(r); }
  if (S) { S.fans = Math.max(0, S.fans); S.fame = clamp(S.fame, 0, 100); save(); }
  nextModal();
}
function confirmModal(text, fn) { modal(`<h3>${text}</h3>`, [{ l: 'Batal' }, { l: 'Ya', cls: 'bad', fn }]); }
function toast(t) {
  const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = t;
  const box = $('#toasts'); box.appendChild(d); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => d.remove(), 3500);
}

function showReport(r) {
  modal(`<h2>📋 Laporan Minggu Ini</h2><div class="row" style="margin-bottom:8px">
  <span class="pill">Uang <b class="${r.money >= 0 ? 'good' : 'badc'}">${signed(r.money, money)}</b></span>
  <span class="pill">Fans <b class="${r.fans >= 0 ? 'good' : 'badc'}">${signed(r.fans)}</b></span></div>
  ${r.lines.length ? `<ul class="rep">${r.lines.map(l => `<li>${l}</li>`).join('')}</ul>` : ''}
  ${r.stat.length ? `<details ${r.stat.length < 7 ? 'open' : ''}><summary class="muted">Jadwal pribadi (${r.stat.length})</summary><ul class="rep small">${r.stat.map(l => `<li>${l}</li>`).join('')}</ul></details>` : ''}`, [{ l: 'Lanjut' }]);
}
function showRelease(r) {
  const s = r.song;
  modal(`<div class="bigicon">💿</div><h2 style="text-align:center">${esc(s.title)}</h2>
  <p style="text-align:center">${TYPES[s.type].n} · ${s.genre} · ${s.concept}</p>
  <p style="text-align:center;font-size:28px;font-weight:800">Grade ${grade(s.quality)} <span class="muted small">(${s.quality}/100)</span></p>
  <ul class="rep"><li>Penjualan album minggu pertama: <b>${num(r.units)}</b> (${money(r.rev)})</li>
  ${r.debutFans ? `<li>🌟 <b>DEBUT!</b> +${num(r.debutFans)} fans</li>` : ''}
  ${r.mvFans ? `<li>🎬 MV menarik +${num(r.mvFans)} fans</li>` : ''}
  ${r.fatigue < 1 ? `<li class="warnc">Rilis terlalu cepat dari lagu sebelumnya — daya tarik berkurang ${Math.round((1 - r.fatigue) * 100)}%.</li>` : ''}
  <li>Pakai aktivitas grup <b>Promosi di Acara Musik</b> selama 6 minggu ke depan untuk mendorong chart!</li></ul>`);
}
function showConcert(c) {
  modal(`<div class="bigicon">🎤</div><h2 style="text-align:center">Konser di ${c.venue}</h2>
  <div class="small muted" style="text-align:center;margin-bottom:8px">Setlist</div>
  ${c.lines.map((l, i) => `<div class="cl row between" style="animation-delay:${i * .25}s"><span>${i + 1}. ${esc(l.t)}</span><span>${'★'.repeat(l.r)}${'☆'.repeat(5 - l.r)}</span></div>`).join('')}
  <div class="cl" style="animation-delay:${c.lines.length * .25 + .2}s"><div class="hr"></div>
  <ul class="rep"><li>Penonton: <b>${num(c.att)} / ${num(c.cap)}</b> ${c.sold ? '<span class="tag ok">SOLD OUT</span>' : ''}</li>
  <li>Skor performa: <b>${c.perf}</b></li><li>Tiket: ${money(c.tix)} · Merchandise: ${money(c.merch)}</li><li>Fans baru: <b class="good">+${num(c.fans)}</b></li></ul></div>`, [{ l: 'Luar biasa!' }]);
}
function showMonth(m) {
  modal(`<h2>📅 Tutup Buku ${m.month}</h2><ul class="rep"><li>Gaji idol: ${money(m.sal)}</li><li>Perawatan fasilitas: ${money(m.upkeep)}</li><li>Sewa kantor & asrama: ${money(m.rent)}</li><li><b>Total: -${money(m.total)}</b></li></ul>
  <p>Kas sekarang: <b class="${S.money < 0 ? 'badc' : ''}">${money(S.money)}</b></p>
  ${S.money < 0 ? `<p class="badc">⚠️ Kas negatif! Jika negatif 3 bulan berturut-turut, agensi bangkrut. (${S.negMonths}/3)</p>` : ''}`);
}
function showAwards(a) {
  modal(`<div class="bigicon">🏆</div><h2 style="text-align:center">Malam Penghargaan Musik Tahun ${a.year}</h2>
  <p class="small muted" style="text-align:center">Peringkat poin chart tahunan ${S.group && S.group.debuted ? `kamu: <b>#${a.youRank || '-'}</b> (${a.yearPts} poin)` : ''}</p>
  ${a.list.map((x, i) => `<div class="cl card" style="animation-delay:${i * .5}s;margin:8px 0;padding:10px 14px;${x.win ? 'outline:2px solid var(--pri)' : ''}">
  <div class="small muted">${x.daesang ? '👑 DAESANG · ' : ''}${x.cat}</div><div><b>${esc(x.winner)}</b> ${x.win ? '<span class="tag pri">MENANG!</span>' : ''}</div></div>`).join('')}
  <div class="cl small" style="animation-delay:${a.list.length * .5}s"><div class="hr"></div>Top 5 tahun ini: ${a.top.map((t, i) => `${i + 1}. ${t.you ? '<b>' + esc(t.name) + '</b>' : esc(t.name)} (${t.pts})`).join(' · ')}</div>`, [{ l: 'Tutup' }]);
  if (a.victory) modal(`<div class="bigicon">👑✨</div><h2 style="text-align:center">LEGENDA TERCIPTA!</h2><p style="text-align:center">${esc(S.group.name)} memenangkan <b>Artis Terbaik Tahun Ini</b>! ${esc(S.agency)} kini tercatat dalam sejarah musik.</p><p class="muted" style="text-align:center">Kamu bisa terus bermain untuk mengejar Tur Dome dan rekor lainnya.</p>`, [{ l: 'Terus bermain' }]);
}
function showEvent(ev) {
  modal(`<div class="row">${ev.idol ? avatar(ev.idol, 64) : `<div class="bigicon">${ev.icon}</div>`}<div><h2>${ev.idol ? ev.icon + ' ' : ''}${esc(ev.title)}</h2></div></div><p>${ev.text}</p>`,
    ev.choices ? ev.choices.map(c => ({ l: c.l, fn: c.fn, cls: 'pri' })) : [{ l: 'OK' }]);
}
function gameOver() {
  modal(`<div class="bigicon">📉</div><h2 style="text-align:center">Agensi Bangkrut</h2><p style="text-align:center">Kas ${esc(S.agency)} negatif 3 bulan berturut-turut. Para idol pindah ke agensi lain...</p>
  <p class="muted" style="text-align:center">Total fans: ${num(S.fans)} · Lagu dirilis: ${S.songs.length} · Penghargaan: ${S.awards.length}</p>`, [{ l: 'Mulai Baru', fn: () => { wipeSaves(); S = null; render(); } }]);
}

function idolDetail(id) {
  const i = idolById(id) || S.candidates.find(c => c.id === id); if (!i) return;
  const cand = !S.idols.includes(i);
  const rl = roles(); const r = Object.entries(rl).filter(([, v]) => v === i.id).map(([k]) => ROLE_N[k]);
  modal(`<div class="row">${avatar(i, 96)}<div><h2 style="margin-bottom:4px">${esc(i.name)}</h2>
  <div class="small muted">${i.age} th · ${i.gender === 'f' ? 'Perempuan' : 'Laki-laki'} · ${isMember(i) ? 'Member ' + esc(groupName()) : cand ? 'Kandidat' : 'Trainee'}</div>
  <div style="margin-top:6px"><span class="tag v">${TRAITS[i.trait].n}</span> ${r.map(x => `<span class="tag pri">${x}</span>`).join(' ')}</div>
  <div class="small muted" style="margin-top:4px">${TRAITS[i.trait].d}</div></div></div>
  <div class="hr"></div>${statBars(i, true)}
  <div class="small muted" style="margin-top:6px">Garis putus-putus = batas potensi · Bakat: ${i.talent}×</div>
  ${cand ? '' : `<div class="hr"></div><div class="minibars">Stamina ${bar(i.stamina, '#22a06b')} Stres ${bar(i.stress, '#e04848')}</div>
  <p class="small">Pengikut pribadi: <b>${num(i.pop)}</b> · Gaji: ${money(salary(i))}/bulan</p>`}`,
    cand ? [{ l: 'Tutup' }] : [{ l: 'Putus Kontrak', cls: 'bad', fn: () => setTimeout(() => releaseIdol(i.id), 0) }, { l: 'Tutup' }]);
}
const ROLE_N = { leader: 'Leader', vocal: 'Main Vocal', dance: 'Main Dancer', visual: 'Visual', center: 'Center' };
const SCOL = { vocal: 'var(--vocal)', dance: 'var(--dance)', visual: 'var(--visual)', charm: 'var(--charm)' };
function bar(v, c) { return `<div class="bar"><i style="width:${clamp(v, 0, 100)}%;background:${c}"></i></div>`; }
function statBars(i, cap) {
  return STATS.map(([k, n]) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${i[k]}%;background:${SCOL[k]}"></i>${cap ? `<u style="width:${i.cap[k]}%"></u>` : ''}</div><b>${Math.floor(i[k])}</b></div>`).join('');
}

// ---------- Render ----------
const NAV = [['dashboard', '🏠', 'Beranda'], ['schedule', '🗓️', 'Jadwal'], ['idols', '👥', 'Idol & Audisi'], ['group', '⭐', 'Grup'], ['studio', '🎧', 'Studio'], ['chart', '📊', 'Chart'], ['concert', '🎤', 'Konser'], ['facility', '🏗️', 'Fasilitas'], ['log', '📜', 'Catatan']];
function go(v) { view = v; render(); window.scrollTo(0, 0); }

function render() {
  const app = $('#app');
  if (!S) { app.innerHTML = startScreen(); return; }
  const V = { dashboard: vDash, schedule: vSchedule, idols: vIdols, group: vGroup, studio: vStudio, chart: vChart, concert: vConcert, facility: vFacility, log: vLog }[view] || vDash;
  app.innerHTML = `<div class="top"><div class="brand">✨ ${esc(S.agency)}</div>
  <div class="pills"><span class="pill">📅 <b>${dateStr()}</b></span><span class="pill">💰 <b class="${S.money < 0 ? 'badc' : ''}">${money(S.money)}</b></span>
  <span class="pill">💖 <b>${num(S.fans)}</b> fans</span><span class="pill hide-m">⭐ Reputasi <b>${Math.round(S.fame)}</b></span><span class="pill" id="cloud-pill">${cloudLabel()}</span></div>
  <button class="pri next" onclick="${view === 'schedule' ? 'nextWeek()' : "go('schedule')"}" ${S.over ? 'disabled' : ''}>${view === 'schedule' ? 'Jalankan Minggu ▶' : 'Atur Jadwal ▶'}</button></div>
  <div class="wrap"><nav class="side">${NAV.map(([k, i, n]) => `<button class="${view === k ? 'on' : ''}" onclick="go('${k}')"><span>${i}</span><span class="lbl">${n}</span></button>`).join('')}</nav>
  <main>${V()}</main></div>`;
}

function startScreen() {
  const has = hasSave();
  const sv = has ? (() => { const l = localSave(), c = cloud.data; return (c && (!l || (c.savedAt || 0) > (l.savedAt || 0))) ? c : l; })() : null;
  return `<div class="start"><div class="card"><div class="logo">✨ Starlight Agency</div>
  <p class="muted" style="text-align:center">Bangun agensi idolmu dari nol. Rekrut trainee, bentuk grup, rilis lagu, kuasai chart, gelar konser, dan raih <b>Artis Terbaik Tahun Ini</b>!</p>
  ${has ? `<button class="pri" style="width:100%;margin-bottom:6px" onclick="contGame()">▶ Lanjutkan ${esc(sv.agency)}</button><p class="small muted" style="text-align:center;margin:0 0 14px">Th ${sv.year}, ${MONTHS[sv.month - 1]} Mg ${sv.week} · ${num(sv.fans)} fans</p><div class="hr"></div>` : ''}
  <p class="small muted" style="text-align:center;margin-top:0">${cloud.status === 'connecting' ? '☁️ Memeriksa save di akunmu…' : cloud.ref ? '☁️ Progres tersimpan otomatis di akun Claude-mu — bisa dilanjutkan dari perangkat mana pun.' : '💾 Progres tersimpan di browser ini.'}</p>
  <h3>Agensi Baru</h3>
  <label class="small muted">Nama agensi</label><input id="n-agency" style="width:100%;margin:4px 0 12px" value="Starlight Entertainment" maxlength="30">
  <label class="small muted">Jenis grup</label>
  <div class="choice" style="margin:4px 0 16px"><label><input type="radio" name="gt" value="girl" checked>👧 Girl Group</label><label><input type="radio" name="gt" value="boy">👦 Boy Group</label><label><input type="radio" name="gt" value="mixed">🌈 Campuran</label></div>
  <button class="${has ? '' : 'pri'}" style="width:100%" onclick="startNew()">Mulai Agensi Baru</button>
  <details style="margin-top:16px"><summary class="muted">Cara bermain</summary><ol class="small">
  <li>Atur <b>Jadwal</b> mingguan tiap idol: latihan, istirahat, atau kerja. Jaga stamina & stres!</li>
  <li>Rekrut trainee lewat <b>Audisi</b>, lalu bentuk <b>Grup</b> (min. 3 member).</li>
  <li>Produksi lagu di <b>Studio</b>. Lagu pertama = debut! Ikuti tren tahunan untuk bonus kualitas.</li>
  <li>Promosikan lagu di acara musik untuk naik <b>Chart</b> dan menang trofi.</li>
  <li>Gelar <b>Konser</b> makin besar, tingkatkan <b>Fasilitas</b>, dan menangkan penghargaan akhir tahun.</li>
  <li>Hati-hati: kas negatif 3 bulan berturut-turut = bangkrut.</li></ol></details></div></div>`;
}
function startNew() {
  const go2 = () => { const n = $('#n-agency').value.trim() || 'Starlight Entertainment'; const g = document.querySelector('input[name=gt]:checked').value; newGame(n, g); view = 'dashboard'; render(); modal(`<h2>Selamat datang, CEO! 🎉</h2><p><b>${esc(S.agency)}</b> baru saja berdiri dengan modal ${money(S.money)} dan 4 trainee.</p><p>Langkah pertama: atur <b>Jadwal</b> latihan, lalu bentuk <b>Grup</b> dan produksi lagu debut di <b>Studio</b>.</p><p class="small muted">Tren tahun ini: <b>${S.trend.genre}</b> × <b>${S.trend.concept}</b>. Game tersimpan otomatis setiap minggu.</p>`, [{ l: 'Ayo mulai!' }]); };
  if (hasSave()) confirmModal('Data permainan lama akan terhapus. Lanjutkan?', () => setTimeout(go2, 0)); else go2();
}
function contGame() { if (load()) { view = 'dashboard'; render(); } }

function vDash() {
  const ms = members(); const rl = roles();
  const latest = S.songs[S.songs.length - 1];
  const le = latest && S.chart.find(e => e.player && e.songId === latest.id);
  const next = nextStep();
  return `<div class="grid g2">
  <div class="card"><h3>🏢 ${esc(S.agency)}</h3><div class="row" style="margin-bottom:8px"><span class="tag pri">${agencyRank()}</span><span class="tag">${S.idols.length} idol</span><span class="tag">🏆 ${S.wins} trofi</span><span class="tag">🎖️ ${S.awards.length} penghargaan</span></div>
  <div class="small muted">Reputasi</div>${bar(S.fame, 'var(--pri2)')}
  <div class="hr"></div><div class="small muted">📈 Tren musik tahun ${S.year}</div><div><b>${S.trend.genre}</b> × <b>${S.trend.concept}</b> <span class="small muted">(bonus kualitas lagu)</span></div>
  ${next ? `<div class="hr"></div><div class="small muted">💡 Saran langkah</div><div>${next}</div>` : ''}</div>
  <div class="card"><h3>⭐ ${S.group ? esc(S.group.name) : 'Belum ada grup'}</h3>
  ${S.group ? `<div class="row small" style="margin-bottom:8px">${S.group.debuted ? `<span class="tag ok">Debut ${S.group.debutDate}</span>` : '<span class="tag">Pra-debut</span>'}<span class="tag">${ms.length} member</span></div>
  <div class="avarow">${ms.map(m => `<div onclick="idolDetail(${m.id})" style="cursor:pointer;text-align:center;width:64px"><div style="display:flex;justify-content:center">${avatar(m, 52)}</div><div class="small">${esc(m.name)}</div><div class="small muted" style="font-size:10.5px">${Object.entries(rl).filter(([, v]) => v === m.id).map(([k]) => ROLE_N[k]).slice(0, 1).join('')}</div></div>`).join('')}</div>`
      : `<p class="muted">Bentuk grup dari trainee terbaikmu.</p><button class="pri" onclick="go('group')">Bentuk Grup</button>`}
  </div>
  <div class="card"><h3>🎧 Status</h3><ul class="rep">
  <li>Produksi: ${S.production ? `"${esc(S.production.title)}" — ${S.production.weeksLeft} minggu lagi` : '<span class="muted">tidak ada</span>'}</li>
  <li>Konser: ${S.concert ? `${VENUES[S.concert.v].n} — ${S.concert.weeksLeft} minggu lagi` : '<span class="muted">tidak ada</span>'}</li>
  <li>Lagu terbaru: ${latest ? `"${esc(latest.title)}" (${grade(latest.quality)}) ${le ? `— chart <b>#${le.rank}</b>` : '— keluar chart'}` : '<span class="muted">belum ada</span>'}</li>
  <li>Aktivitas grup minggu ini: <b>${GACTS[S.gact].n}</b></li>
  <li>Poin chart tahun ini: <b>${S.yearPts}</b> · Trofi tahun ini: <b>${S.yearWins}</b></li></ul></div>
  <div class="card"><h3>🎯 Tujuan</h3>${GOALS.map(([k, n]) => `<div class="goal ${S.goals[k] ? 'done' : ''}">${S.goals[k] ? '✅' : '⬜'} ${n}${S.goals[k] ? ` <span class="small muted">(${S.goals[k]})</span>` : ''}</div>`).join('')}</div>
  <div class="card" style="grid-column:1/-1"><h3>📜 Berita Terbaru</h3><div class="small">${S.log.slice(0, 8).map(l => `<div style="margin:3px 0">${esc(l)}</div>`).join('')}</div></div></div>`;
}
function nextStep() {
  if (!S.group) return S.idols.length < 3 ? 'Rekrut trainee lewat <a href="#" onclick="go(\'idols\');return false">Audisi</a>.' : 'Latih trainee beberapa minggu, lalu <a href="#" onclick="go(\'group\');return false">bentuk grup</a>.';
  if (!S.group.debuted && !S.production) return 'Produksi lagu debut di <a href="#" onclick="go(\'studio\');return false">Studio</a>. Sambil menunggu, coba Busking!';
  if (S.idols.some(i => i.stamina < 25 && !i.sick)) return '⚠️ Ada idol dengan stamina rendah — jadwalkan istirahat!';
  if (S.idols.some(i => i.stress > 75)) return '⚠️ Ada idol yang sangat stres — istirahat atau beri hiburan.';
  if (promoEntry() && S.gact !== 'musicshow') return 'Lagu barumu sedang hangat — pilih aktivitas grup <b>Promosi di Acara Musik</b>.';
  if (!S.production && S.songs.length && absWeek() - S.lastRelease > 8) return 'Sudah lama tidak comeback. Siapkan lagu baru di Studio!';
  const v = VENUES.findIndex(V => S.fans >= V.fans && tracksOwned() >= V.tracks && S.money >= V.cost);
  if (debuted() && !S.concert && !concertCooldown() && v >= 0 && S.concerts.length < 1) return 'Kamu bisa menggelar konser pertama!';
  return '';
}

function vSchedule() {
  const opts = (i) => Object.entries(ACTS).filter(([k, a]) => !a.debut || isMember(i)).map(([k, a]) => `<option value="${k}" ${i.act === k ? 'selected' : ''}>${a.i} ${a.n}</option>`).join('');
  return `<div class="card" style="margin-bottom:14px"><div class="row between"><h2 style="margin:0">🗓️ Jadwal ${dateStr()}</h2><button class="pri" onclick="nextWeek()">Jalankan Minggu Ini ▶</button></div></div>
  <div class="card" style="margin-bottom:14px"><h3>👯 Aktivitas Grup</h3>
  ${S.group ? `<select onchange="setGact(this.value)" style="width:100%">${Object.entries(GACTS).map(([k, g]) => `<option value="${k}" ${S.gact === k ? 'selected' : ''} ${gactAllowed(k) ? '' : 'disabled'}>${g.n}${gactAllowed(k) ? '' : ' (belum tersedia)'}</option>`).join('')}</select>
  <p class="small muted" style="margin:6px 0 0">${GACTS[S.gact].d}</p>${S.concert ? `<p class="small warnc">🎤 Latihan konser berjalan: semua member stamina -8 tambahan.</p>` : ''}` : '<p class="muted">Bentuk grup terlebih dahulu.</p>'}</div>
  <div class="card"><div class="row between" style="margin-bottom:10px"><h3 style="margin:0">Jadwal Pribadi</h3><div class="row"><span class="small muted">Atur semua:</span>
  <button class="sm" onclick="setAll('rest')">😴 Istirahat</button><button class="sm" onclick="setAll('vocal')">🎤 Vokal</button><button class="sm" onclick="setAll('dance')">💃 Dance</button><button class="sm" onclick="setAll('charm')">🎭 Pesona</button></div></div>
  <div class="sched">${S.idols.map(i => `<div class="srow"><div onclick="idolDetail(${i.id})" style="cursor:pointer">${avatar(i, 46)}</div>
  <div><div><b>${esc(i.name)}</b> ${isMember(i) ? '<span class="tag pri">member</span>' : S.group && S.group.members.includes(i.id) ? '<span class="tag">pra-debut</span>' : '<span class="tag">trainee</span>'} ${i.sick ? '<span class="tag bad">sakit</span>' : ''}</div>
  <div class="minibars" style="margin-top:4px"><span>Stamina ${Math.round(i.stamina)}</span>${bar(i.stamina, i.stamina < 25 ? 'var(--bad)' : 'var(--ok)')}<span>Stres ${Math.round(i.stress)}</span>${bar(i.stress, i.stress > 70 ? 'var(--bad)' : 'var(--warn)')}</div>
  <div class="small muted">V ${Math.floor(i.vocal)} · D ${Math.floor(i.dance)} · Vis ${Math.floor(i.visual)} · P ${Math.floor(i.charm)}</div></div>
  <select onchange="setAct(${i.id},this.value)" ${i.sick ? 'disabled' : ''}>${opts(i)}</select></div>`).join('') || '<p class="muted">Belum ada idol. Adakan audisi!</p>'}</div></div>`;
}

function vIdols() {
  return `<div class="card" style="margin-bottom:14px"><h2>📋 Audisi</h2><div class="row">${AUDITIONS.map((a, t) => `<button onclick="holdAudition(${t})" ${S.money < a.cost ? 'disabled' : ''}>${a.n}<br><span class="small muted">${money(a.cost)} · ${a.count} kandidat</span></button>`).join('')}</div>
  ${S.candidates.length ? `<div class="hr"></div><h3>Kandidat Final</h3><div class="grid g3">${S.candidates.map(c => `<div class="card" style="background:var(--bg2)"><div class="idol idolcard" onclick="idolDetail(${c.id})">${avatar(c, 52)}<div><b>${esc(c.name)}</b><div class="small muted">${c.age} th · ${TRAITS[c.trait].n}</div><div class="small">Rata-rata ${overall(c)} · Bakat ${c.talent}×</div></div></div>${statBars(c, true)}
  <button class="pri sm" style="width:100%;margin-top:6px" onclick="signCand(${c.id})" ${S.money < c.fee ? 'disabled' : ''}>Kontrak (${money(c.fee)})</button></div>`).join('')}</div>` : '<p class="small muted">Adakan audisi untuk menemukan trainee baru. Audisi yang lebih mahal menghasilkan kandidat berpotensi tinggi.</p>'}</div>
  <h2>👥 Idol (${S.idols.length}/12)</h2><div class="grid g3">${S.idols.map(i => `<div class="card idolcard" onclick="idolDetail(${i.id})"><div class="idol">${avatar(i, 56)}<div><b>${esc(i.name)}</b> ${i.sick ? '<span class="tag bad">sakit</span>' : ''}<div class="small muted">${i.age} th · ${TRAITS[i.trait].n}</div><div class="small">${isMember(i) ? '⭐ ' + esc(groupName()) : S.group && S.group.members.includes(i.id) ? 'Pra-debut' : 'Trainee'} · ${num(i.pop)} pengikut</div></div></div>${statBars(i, true)}</div>`).join('')}</div>`;
}

function vGroup() {
  const g = S.group; const rl = roles();
  return `<div class="grid g2"><div class="card"><h2>${g ? '⭐ Kelola Grup' : '⭐ Bentuk Grup'}</h2>
  <label class="small muted">Nama grup</label><input id="g-name" style="width:100%;margin:4px 0 12px" maxlength="24" value="${g ? esc(g.name) : ''}" placeholder="mis. Lumina, SOLARIS, Prism8">
  <div class="small muted" style="margin-bottom:6px">Pilih member (3–9)${g && g.debuted ? ' — mengeluarkan member membuat sebagian fans kecewa' : ''}</div>
  ${S.idols.map(i => `<label class="row" style="padding:6px;border-radius:10px;background:var(--bg2);margin-bottom:6px;cursor:pointer"><input type="checkbox" class="g-mem" value="${i.id}" ${g && g.members.includes(i.id) ? 'checked' : ''}>${avatar(i, 36)}<span><b>${esc(i.name)}</b> <span class="small muted">rata-rata ${overall(i)}</span></span></label>`).join('')}
  <button class="pri" style="margin-top:8px" onclick="saveGroup()">${g ? 'Simpan Perubahan' : 'Bentuk Grup'}</button></div>
  ${g ? `<div class="card"><h3>Posisi Member</h3>${Object.entries(rl).map(([k, v]) => { const m = idolById(v); return `<div class="row" style="margin:6px 0">${avatar(m, 36)}<span><b>${ROLE_N[k]}</b>: ${esc(m.name)}</span></div>`; }).join('')}
  <div class="hr"></div><h3>Kemampuan Grup</h3>${statBars(Object.fromEntries(STATS.map(([k]) => [k, avg(members().map(m => m[k]))])), false)}
  <div class="hr"></div><p class="small">Status: ${g.debuted ? `Debut sejak ${g.debutDate}` : 'Pra-debut — produksi lagu pertama di Studio untuk debut!'}</p>
  <p class="small">Penghargaan: ${S.awards.length ? S.awards.map(esc).join(', ') : '<span class="muted">belum ada</span>'}</p></div>` : ''}</div>`;
}

function vStudio() {
  const p = S.production;
  const can = S.group && S.group.members.length >= 3;
  const sel = (id, obj, f) => `<select id="${id}" onchange="studioPreview()" style="width:100%">${obj.map(f).join('')}</select>`;
  return `<div class="grid g2"><div class="card"><h2>🎧 Produksi Lagu</h2>
  ${p ? `<p>Sedang memproduksi <b>"${esc(p.title)}"</b> (${TYPES[p.type].n}, ${p.genre}, ${p.concept}).</p>${bar((p.total - p.weeksLeft) / p.total * 100, 'var(--pri)')}<p class="small muted">${p.weeksLeft} minggu lagi. Kualitas akhir dihitung dari kemampuan member saat rilis — terus berlatih!</p>`
      : !can ? `<p class="muted">Bentuk grup (min. 3 member) terlebih dahulu.</p><button class="pri" onclick="go('group')">Ke Grup</button>` : `
  <div class="grid" style="gap:10px">
  <div><label class="small muted">Judul</label><div class="row"><input id="p-title" style="flex:1" maxlength="30" value="${esc(songTitle())}"><button class="sm" onclick="$('#p-title').value=songTitle()">🎲</button></div></div>
  <div><label class="small muted">Jenis rilisan</label>${sel('p-type', Object.entries(TYPES), ([k, t]) => `<option value="${k}">${t.n} — ${t.weeks} minggu, ${t.tracks} lagu</option>`)}</div>
  <div><label class="small muted">Genre</label>${sel('p-genre', Object.keys(GENRES), g => `<option ${g === S.trend.genre ? 'selected' : ''}>${g}</option>`)}</div>
  <div><label class="small muted">Konsep</label>${sel('p-concept', Object.keys(CONCEPTS), c => `<option ${c === S.trend.concept ? 'selected' : ''}>${c}</option>`)}</div>
  <div><label class="small muted">Komposer</label>${sel('p-comp', COMPOSERS, (c, i) => `<option value="${i}">${c.n} (${money(c.cost)})</option>`)}</div>
  <div><label class="small muted">Music Video</label>${sel('p-mv', MVS, (c, i) => `<option value="${i}" ${i === 1 ? 'selected' : ''}>${c.n} (${money(c.cost)})</option>`)}</div>
  </div><div id="p-prev" class="card" style="background:var(--bg2);margin-top:12px"></div>
  <button class="pri" style="width:100%;margin-top:10px" onclick="startProduction()">${S.group.debuted ? 'Mulai Produksi' : '🌟 Produksi Lagu Debut'}</button>`}</div>
  <div class="card"><h3>💿 Diskografi</h3>${S.songs.length ? `<div class="tablewrap"><table><tr><th>Judul</th><th>Grade</th><th>Puncak</th><th>Album</th><th>Pendapatan</th></tr>
  ${S.songs.slice().reverse().map(s => `<tr><td><b>${esc(s.title)}</b><div class="small muted">${TYPES[s.type].n} · ${s.genre} · ${s.rel}</div></td><td><span class="tag ${s.quality >= 75 ? 'pri' : ''}">${grade(s.quality)}</span></td><td>${s.peak < 99 ? '#' + s.peak : '-'}</td><td>${num(s.sales)}</td><td>${money(s.revenue)}</td></tr>`).join('')}</table></div>` : '<p class="muted">Belum ada lagu.</p>'}
  ${S.demoBonus ? `<p class="small good">🎼 Demo komposer siap dipakai (+${S.demoBonus} kualitas).</p>` : ''}</div></div>`;
}
function studioPreview() {
  const el = $('#p-prev'); if (!el) return;
  const f = id => $('#' + id).value;
  const p = { genre: f('p-genre'), concept: f('p-concept'), type: f('p-type'), composer: +f('p-comp'), mv: +f('p-mv'), demo: S.demoBonus };
  const q = songQuality(p, false);
  const cost = prodCost(p);
  const tips = [];
  if (p.genre === S.trend.genre) tips.push('✅ Genre sesuai tren'); else tips.push(`💡 Tren genre: ${S.trend.genre}`);
  if (p.concept === S.trend.concept) tips.push('✅ Konsep sesuai tren'); else tips.push(`💡 Tren konsep: ${S.trend.concept}`);
  const last = S.songs[S.songs.length - 1];
  if (last && last.genre === p.genre && last.concept === p.concept) tips.push('⚠️ Sama dengan lagu sebelumnya (-6)');
  const since = absWeek() + TYPES[p.type].weeks - S.lastRelease;
  if (S.songs.length && since < 8) tips.push('⚠️ Terlalu dekat dengan rilisan sebelumnya — daya tarik turun');
  el.innerHTML = `<div class="row between"><span>Perkiraan kualitas</span><b>${Math.max(5, q - 6)}–${Math.min(100, q + 6)} (≈${grade(q)})</b></div>
  <div class="row between"><span>Biaya</span><b class="${S.money < cost ? 'badc' : ''}">${money(cost)}</b></div>
  <div class="small muted" style="margin-top:6px">${tips.join('<br>')}</div>`;
}

function vChart() {
  return `<div class="card"><h2>📊 Chart Musik Mingguan — Top 20</h2><p class="small muted">Poin tahunan: #1 = 20 poin, #20 = 1 poin. Poin menentukan penghargaan akhir tahun.</p>
  <div class="tablewrap"><table><tr><th>#</th><th>Lagu</th><th>Artis</th><th class="hide-m">Minggu</th><th>Tren</th></tr>
  ${S.chart.filter(e => e.rank).slice(0, 20).map(e => `<tr class="${e.player ? 'me' : ''}"><td class="rank">${e.rank}</td><td><b>${esc(e.title)}</b></td><td>${e.player ? '⭐ ' : ''}${esc(e.artist)}</td><td class="hide-m">${e.weeks}</td>
  <td>${!e.last ? '<span class="tag v">BARU</span>' : e.last > e.rank ? `<span class="good">▲${e.last - e.rank}</span>` : e.last < e.rank ? `<span class="badc">▼${e.rank - e.last}</span>` : '–'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Chart akan muncul setelah minggu pertama.</td></tr>'}</table></div></div>
  <div class="card" style="margin-top:14px"><h3>🏁 Klasemen Poin Tahun ${S.year}</h3>${(() => {
      const t = S.rivals.map(r => ({ n: r.name, p: r.ypts })).concat(debuted() ? [{ n: S.group.name, p: S.yearPts, you: 1 }] : []).sort((a, b) => b.p - a.p).slice(0, 10);
      return t.map((x, i) => `<div class="row between" style="padding:4px 0;${x.you ? 'font-weight:700;color:var(--pri)' : ''}"><span>${i + 1}. ${esc(x.n)}</span><span>${x.p}</span></div>`).join('');
    })()}</div>`;
}

function vConcert() {
  const t = tracksOwned();
  return `<div class="card" style="margin-bottom:14px"><h2>🎤 Konser</h2><p class="small muted">Konser butuh 2 minggu persiapan (member stamina -8/minggu) dan jeda 10 minggu antar konser. Jumlah lagu yang kamu miliki: <b>${t}</b>. Penonton tergantung jumlah fans & reputasi.</p>
  ${concertCooldown() && !S.concert ? `<p class="warnc">Jeda antar konser: ${concertCooldown()} minggu lagi.</p>` : ''}${S.concert ? `<p class="good">Sedang mempersiapkan konser di <b>${VENUES[S.concert.v].n}</b> — ${S.concert.weeksLeft} minggu lagi.</p>` : ''}
  ${VENUES.map((V, i) => { const ok = debuted() && !S.concert && !concertCooldown() && S.fans >= V.fans && t >= V.tracks && S.money >= V.cost; return `<div class="venue" style="padding:10px;border-radius:12px;background:var(--bg2);margin-bottom:8px"><div><b>${V.n}</b> <span class="small muted">kapasitas ${num(V.cap)}</span>
  <div class="small"><span class="${S.fans >= V.fans ? 'good' : 'badc'}">💖 ${num(V.fans)} fans</span> · <span class="${t >= V.tracks ? 'good' : 'badc'}">🎵 ${V.tracks} lagu</span> · <span class="${S.money >= V.cost ? 'good' : 'badc'}">💰 ${money(V.cost)}</span> · 🎫 ${money(V.ticket)}/tiket</div></div>
  <button class="${ok ? 'pri' : ''} sm" ${ok ? '' : 'disabled'} onclick="startConcert(${i})">Gelar</button></div>`; }).join('')}</div>
  <div class="card"><h3>Riwayat Konser</h3>${S.concerts.length ? `<div class="tablewrap"><table><tr><th>Venue</th><th>Tanggal</th><th>Penonton</th><th>Performa</th><th>Pendapatan</th></tr>${S.concerts.slice().reverse().map(c => `<tr><td>${c.venue}</td><td class="small">${c.date}</td><td>${num(c.att)}</td><td>${c.perf}</td><td>${money(c.rev)}</td></tr>`).join('')}</table></div>` : '<p class="muted">Belum ada konser.</p>'}</div>`;
}

function vFacility() {
  const upk = Object.values(S.facilities).reduce((s, l) => s + l * 3, 0);
  return `<div class="card" style="margin-bottom:14px"><h2>🏗️ Fasilitas</h2><p class="small muted">Setiap level menambah efektivitas 25%. Biaya perawatan ${money(3)}/level/bulan (sekarang ${money(upk)}/bulan).</p></div>
  <div class="grid g3">${Object.entries(FACILITIES).map(([k, f]) => { const l = S.facilities[k]; return `<div class="card"><div class="bigicon">${f.i}</div><h3 style="text-align:center">${f.n}</h3><p class="small muted" style="text-align:center">${f.d}</p>
  <div class="row" style="justify-content:center;margin-bottom:8px">${[1, 2, 3, 4, 5].map(x => `<span style="font-size:18px">${x <= l ? '★' : '☆'}</span>`).join('')}</div>
  ${l >= 5 ? '<p style="text-align:center" class="good">Level maksimal</p>' : `<button class="pri" style="width:100%" onclick="upgradeFac('${k}')" ${S.money < FAC_COST[l] ? 'disabled' : ''}>Tingkatkan (${money(FAC_COST[l])})</button>`}</div>`; }).join('')}</div>`;
}

function vLog() {
  return `<div class="card"><div class="row between"><h2 style="margin:0">📜 Catatan Agensi</h2><div class="row">${window.claude ? '' : '<button class="sm" onclick="exportSave()">💾 Ekspor Save</button>'}<button class="sm" onclick="importSave()">📂 Impor Save</button><button class="sm bad" onclick="confirmModal('Keluar ke menu utama? (Progres sudah tersimpan)',()=>{S=null;setTimeout(render,0)})">⏏ Menu Utama</button></div></div>
  <div class="small" style="margin-top:12px">${S.log.map(l => `<div style="padding:4px 0;border-bottom:1px solid var(--line)">${esc(l)}</div>`).join('')}</div></div>`;
}
function exportSave() {
  const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `starlight-save-th${S.year}-${S.month}.json`; a.click();
}
function importSave() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => { const f = inp.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (!d.agency || !d.idols) throw 0; S = d; save(); view = 'dashboard'; render(); toast('Save berhasil dimuat!'); } catch (e) { toast('File save tidak valid.'); } }); };
  inp.click();
}

// re-render studio preview setelah render
const _render = render;
render = function () { _render(); if (S && view === 'studio') studioPreview(); };

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && cur && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) { e.preventDefault(); if (!cur.buttons.some(b => b.fn) || cur.buttons.length === 1) modalBtn(cur.buttons.length - 1); }
});

render();
cloudInit();
