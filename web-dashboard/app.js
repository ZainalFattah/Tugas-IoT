import { createAirScene } from './scene3d.js';

const STORAGE_KEY = 'udarakita_3d_firebase_cfg_v1';
const SESSION_KEY = 'udarakita_admin_session_v1';
const PASS_HASH_KEY = 'udarakita_admin_pass_hash_v1';
const THEME_KEY = 'udarakita_theme_v1';
const REAL_FACTOR = 10;
const WARMUP_SECONDS = 600;
const BASELINE_SECONDS = 60;
const HOLD_SECONDS = 10;
const ON_RATIO = 1.30;
const OFF_RATIO = 1.15;

export function hashAdminSecret(secret) {
  const input = `udarakita-k7-admin::${String(secret)}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

const DEFAULT_ADMIN_USERS = ['admin', 'admin@udarakita.id', 'kelompok7'];
const DEFAULT_ADMIN_PASS_HASH = hashAdminSecret('udarakita7');

export function verifyAdminCredentials(username, password, expectedHash = DEFAULT_ADMIN_PASS_HASH) {
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!DEFAULT_ADMIN_USERS.includes(cleanUser)) return false;
  return hashAdminSecret(String(password || '')) === expectedHash;
}

const $ = (id) => document.getElementById(id);

const FOCUS_NOTES = {
  mcu: 'NodeMCU V3 ESP8266 + LCD TFT 1,44" SPI (ST7735, 3,3 V). Menampilkan status lokal dan mengirim data ke Firebase RTDB.',
  mq: 'Sensor MQ-135 (5 V) via pembagi 47 kΩ / 10 kΩ ke pin A0. Membaca respons gas relatif terhadap baseline.',
  dht: 'Sensor DHT11 (3,3 V) pada pin D2 (GPIO4), dipasang terpisah ≥10 cm dari pemanas MQ-135.',
  led: 'Dua LED indikator: LED Hijau pada D1 (GPIO5) dan LED Merah pada D8 (GPIO15), masing-masing seri resistor 1 kΩ.',
  window: 'Ventilasi ruangan: saat rasio gas melebihi 1,30× baseline selama 10 detik, buka jendela untuk mempercepat sirkulasi.',
};

const COMPONENT_META = {
  mcu: { title: 'NodeMCU V3 & LCD TFT 1,44"', sub: 'ESP8266 Wi-Fi · Layar ST7735 SPI (D5/D7/D3/D4/D0) · 3,3 V' },
  mq: { title: 'Sensor Gas MQ-135', sub: 'Pin Analog A0 · Pembagi Tegangan 47 kΩ / 10 kΩ · Suplai 5 V' },
  dht: { title: 'Sensor Suhu & Kelembapan DHT11', sub: 'Pin Digital D2 (GPIO4) · Suplai 3,3 V · Jarak ≥10 cm dari MQ-135' },
  led: { title: 'LED Indikator Hijau & Merah', sub: 'LED Hijau D1 (GPIO5) · LED Merah D8 (GPIO15) · Resistor 1 kΩ' },
  window: { title: 'Ventilasi & Kualitas Ruangan', sub: 'Rekomendasi Sirkulasi Udara Otomatis (Ambang Rasio > 1,30×)' },
};

const STATE_META = {
  conditioning: { label: 'Conditioning', tft: 'CONDITIONING', pill: 'pill-warn', shape: 'shape-warn', sub: 'Klik komponen 3D untuk inspeksi detail' },
  warming: { label: 'Pemanasan', tft: 'PEMANASAN', pill: 'pill-warn', shape: 'shape-warn', sub: 'Stabilisasi pemanas sensor' },
  sensor_error: { label: 'Sensor Error', tft: 'SENSOR ERROR', pill: 'pill-alert', shape: 'shape-alert', sub: 'Periksa sambungan sensor' },
  calibrating: { label: 'Kalibrasi', tft: 'KALIBRASI', pill: 'pill-info', shape: 'shape-info', sub: 'Merekam udara referensi' },
  baseline_required: { label: 'Perlu Baseline', tft: 'PERLU BASE', pill: 'pill-warn', shape: 'shape-warn', sub: 'Siap mengambil baseline' },
  elevated: { label: 'Gas Meningkat', tft: 'GAS NAIK!', pill: 'pill-alert', shape: 'shape-alert', sub: 'Disarankan buka ventilasi' },
  normal: { label: 'Normal', tft: 'NORMAL', pill: 'pill-ok', shape: 'shape-ok', sub: 'Udara dekat baseline' },
};

const state = {
  session: loadSession(),
  activeView: 'studio',
  mode: 'sim',
  theme: loadSavedTheme(),
  autoRotate: true,
  prevAutoRotate: true,
  lastCameraPreset: 'room',
  activeComponent: null,
  showLabels: false,
  simSeconds: 0,
  conditioned: false,
  gas: 310,
  temperature: 27.0,
  humidity: 60,
  baseline: null,
  collecting: false,
  baselineStarted: 0,
  samples: [],
  sampleAt: 0,
  elevated: false,
  pendingSince: null,
  message: 'Konfirmasi masa conditioning awal (>48 jam pada sensor baru) untuk memulai pemantauan.',
  cloudCfg: loadCloudConfig(),
  cloudConnected: false,
  livePayload: null,
  lastSyncAt: null,
  sseSource: null,
  history: [],
  activityLog: [],
  hoverIdx: { trend: -1, gasArea: -1, climate: -1 },
};

let airScene = null;
let sceneBooting = false;

function getStoredPassHash() {
  try { return localStorage.getItem(PASS_HASH_KEY) || DEFAULT_ADMIN_PASS_HASH; }
  catch { return DEFAULT_ADMIN_PASS_HASH; }
}

function setStoredPassHash(nextHash) {
  try { localStorage.setItem(PASS_HASH_KEY, nextHash); } catch {}
}

function loadSavedTheme() {
  try { return localStorage.getItem(THEME_KEY) === 'calm-dark' ? 'calm-dark' : 'calm-light'; }
  catch { return 'calm-light'; }
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.username ? parsed : null;
  } catch { return null; }
}

function saveSession(sessionObj, remember) {
  state.session = sessionObj;
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(sessionObj));
  } catch {}
}

function clearSession() {
  state.session = null;
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

function logActivity(text) {
  const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  state.activityLog.unshift({ text, time });
  if (state.activityLog.length > 24) state.activityLog.pop();
  renderAdminActivityList();
}

function renderAdminActivityList() {
  const list = $('adminActivityList');
  if (!list) return;
  if (!state.activityLog.length) {
    list.innerHTML = '<li><span>Belum ada aktivitas sesi.</span><time>—</time></li>';
    return;
  }
  list.innerHTML = state.activityLog.map((i) => `<li><span>${i.text}</span><time>${i.time}</time></li>`).join('');
}

function loadCloudConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { dbUrl: '', devicePath: 'udarakita/device07', authToken: '' };
    const parsed = JSON.parse(raw);
    return {
      dbUrl: (parsed.dbUrl || '').replace(/\/+$/, ''),
      devicePath: (parsed.devicePath || 'udarakita/device07').replace(/^\/+|\/+$/g, ''),
      authToken: parsed.authToken || '',
    };
  } catch {
    return { dbUrl: '', devicePath: 'udarakita/device07', authToken: '' };
  }
}

function saveCloudConfig(cfg) {
  state.cloudCfg = {
    dbUrl: cfg.dbUrl.trim().replace(/\/+$/, ''),
    devicePath: cfg.devicePath.trim().replace(/^\/+|\/+$/g, '') || 'udarakita/device07',
    authToken: cfg.authToken.trim(),
  };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cloudCfg)); } catch {}
}

function buildFirebaseUrl(subPath) {
  const { dbUrl, devicePath, authToken } = state.cloudCfg;
  const cleanSub = subPath ? `/${subPath.replace(/^\/+/, '')}` : '';
  const base = `${dbUrl}/${devicePath}${cleanSub}.json`;
  return authToken ? `${base}?auth=${encodeURIComponent(authToken)}` : base;
}

function simValidDht() {
  return Number.isFinite(state.temperature) && Number.isFinite(state.humidity) &&
    state.temperature >= 0 && state.temperature <= 50 && state.humidity >= 0 && state.humidity <= 100;
}

function simValidMq() {
  return Number.isFinite(state.gas) && state.gas >= 3 && state.gas < 1000;
}

function simStatus() {
  if (!state.conditioned) return 'conditioning';
  if (state.simSeconds < WARMUP_SECONDS) return 'warming';
  if (!simValidDht() || !simValidMq()) return 'sensor_error';
  if (state.collecting) return 'calibrating';
  if (state.baseline === null) return 'baseline_required';
  return state.elevated ? 'elevated' : 'normal';
}

export function computeComfortMetrics(snap) {
  let gasScore = 55;
  if (!snap.mqValid) gasScore = 0;
  else if (snap.ratio !== null) {
    gasScore = Math.max(10, Math.min(100, Math.round(115 - Math.max(0, snap.ratio - 0.85) * 95)));
  }

  let tempScore = 0;
  if (snap.dhtValid) {
    const diff = Math.abs(snap.temperature - 25.5);
    tempScore = Math.max(15, Math.min(100, Math.round(100 - diff * 7.5)));
  }

  let humScore = 0;
  if (snap.dhtValid) {
    const diff = Math.abs(snap.humidity - 55);
    humScore = Math.max(15, Math.min(100, Math.round(100 - diff * 2.2)));
  }

  let readyScore = 25;
  if (snap.state === 'normal' || snap.state === 'elevated') readyScore = 100;
  else if (snap.state === 'baseline_required' || snap.state === 'calibrating') readyScore = 75;
  else if (snap.state === 'warming') readyScore = 50;
  else if (snap.state === 'sensor_error') readyScore = 10;

  const overall = Math.round(gasScore * 0.35 + tempScore * 0.25 + humScore * 0.20 + readyScore * 0.20);
  const stability = !snap.mqValid ? 0 : snap.ratio === null ? 62 : Math.max(12, Math.min(100, Math.round(108 - Math.max(0, snap.ratio - 0.9) * 110)));
  return { gasScore, tempScore, humScore, readyScore, overall, stability };
}

function getActiveSnapshot() {
  if (state.mode === 'live') {
    const p = state.livePayload;
    if (!p) {
      return {
        cloudLive: true,
        state: 'conditioning',
        tftStateText: 'MENUNGGU',
        message: state.cloudCfg.dbUrl
          ? 'Menunggu data terbaru dari NodeMCU ESP8266 melalui Firebase Realtime Database.'
          : 'URL Firebase belum diatur. Klik "Cloud" untuk menghubungkan perangkat.',
        temperature: NaN, humidity: NaN, adc: NaN, baseline: null, ratio: null,
        dhtValid: false, mqValid: false, uptime: 0,
      };
    }
    const st = STATE_META[p.state] ? p.state : 'conditioning';
    const dhtValid = Boolean(p.dht_valid) && Number.isFinite(Number(p.temperature)) && Number.isFinite(Number(p.humidity));
    const mqValid = Boolean(p.mq_valid) && Number.isFinite(Number(p.adc));
    const baseline = Number(p.baseline) >= 3 ? Number(p.baseline) : null;
    const ratio = mqValid && baseline ? Number(p.adc) / baseline : null;
    return {
      cloudLive: true, state: st, tftStateText: STATE_META[st].tft,
      message: p.notice || `Data langsung dari perangkat ${p.device || state.cloudCfg.devicePath}.`,
      temperature: Number(p.temperature), humidity: Number(p.humidity), adc: Number(p.adc),
      baseline, ratio, dhtValid, mqValid, uptime: Number(p.uptime || 0),
    };
  }

  const st = simStatus();
  const dhtValid = simValidDht();
  const mqValid = simValidMq();
  const ratio = mqValid && state.baseline !== null ? state.gas / state.baseline : null;
  let detailMsg = state.message;
  let tftStateText = STATE_META[st].tft;
  if (st === 'warming') {
    const rem = Math.max(0, Math.ceil((WARMUP_SECONDS - state.simSeconds) / REAL_FACTOR));
    detailMsg = `Pemanasan sensor berjalan (sisa ${rem} detik demo · setara 10 menit alat asli).`;
    tftStateText = `WARMUP ${rem}s`;
  } else if (st === 'calibrating') {
    const rem = Math.max(0, Math.ceil((BASELINE_SECONDS - (state.simSeconds - state.baselineStarted)) / REAL_FACTOR));
    detailMsg = `Mengambil referensi udara normal (sisa ${rem} detik demo). Jaga nilai MQ-135 stabil.`;
    tftStateText = `KALIB ${rem}s`;
  } else if (st === 'sensor_error') {
    detailMsg = 'Salah satu sensor di luar rentang valid atau terlepas. Periksa kabel DHT11 / MQ-135.';
  }

  return {
    cloudLive: false, state: st, tftStateText, message: detailMsg,
    temperature: state.temperature, humidity: state.humidity, adc: state.gas,
    baseline: state.baseline, ratio, dhtValid, mqValid, uptime: Math.floor(state.simSeconds),
  };
}

function pushHistoryPoint(snap) {
  if (!snap.mqValid && !snap.dhtValid) return;
  const metrics = computeComfortMetrics(snap);
  const label = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  state.history.push({
    ts: new Date().toISOString(),
    label,
    adc: snap.mqValid ? Math.round(snap.adc) : null,
    temp: snap.dhtValid ? Number(snap.temperature.toFixed(1)) : null,
    hum: snap.dhtValid ? Math.round(snap.humidity) : null,
    baseline: snap.baseline ? Math.round(snap.baseline) : null,
    ratio: snap.ratio !== null ? Number(snap.ratio.toFixed(2)) : null,
    score: metrics.overall,
    state: snap.state,
  });
  if (state.history.length > 36) state.history.shift();
}

// ================= HiDPI RETINA CHART ENGINE =================
function getChartColors() {
  const isDark = state.theme === 'calm-dark';
  return {
    isDark,
    grid: isDark ? 'rgba(242,242,244,0.07)' : 'rgba(24,24,27,0.07)',
    axis: isDark ? '#767682' : '#84817a',
    accent: isDark ? '#3fb68b' : '#18795d',
    accentFillTop: isDark ? 'rgba(63,182,139,0.28)' : 'rgba(24,121,93,0.20)',
    accentFillBot: isDark ? 'rgba(63,182,139,0.01)' : 'rgba(24,121,93,0.01)',
    alert: isDark ? '#e06d64' : '#c5483d',
    alertFillTop: isDark ? 'rgba(224,109,100,0.26)' : 'rgba(197,72,61,0.18)',
    warn: isDark ? '#e0a74d' : '#b47818',
    info: isDark ? '#62a4cf' : '#2d6d96',
    temp: isDark ? '#a1a1aa' : '#6e6a63',
    crosshair: isDark ? 'rgba(242,242,244,0.24)' : 'rgba(24,24,27,0.20)',
  };
}

function setupHiDPI(canvas, fallbackW, fallbackH) {
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(40, Math.round(rect.width || fallbackW));
  const h = Math.max(20, Math.round(rect.height || fallbackH));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

function traceSmooth(ctx, pts) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 1) return;
  for (let i = 0; i < pts.length - 1; i++) {
    const xc = (pts[i].x + pts[i + 1].x) / 2;
    const yc = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

function renderMiniSpark(canvasId, rawValues, strokeColor, fillColor, fallbackW = 66, fallbackH = 24) {
  const canvas = $(canvasId);
  const pack = setupHiDPI(canvas, fallbackW, fallbackH);
  if (!pack) return;
  const { ctx, w, h } = pack;
  const vals = rawValues.filter((v) => Number.isFinite(v));
  if (vals.length < 2) return;

  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(max - min, 1);
  const padY = 3;
  const pts = vals.map((v, i) => ({
    x: (i / (vals.length - 1)) * (w - 4) + 2,
    y: h - padY - ((v - min) / span) * (h - padY * 2),
  }));

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, fillColor);
  grad.addColorStop(1, 'transparent');

  traceSmooth(ctx, pts);
  ctx.lineTo(pts[pts.length - 1].x, h);
  ctx.lineTo(pts[0].x, h);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  traceSmooth(ctx, pts);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.65;
  ctx.stroke();
}

function renderStudioTrendChart() {
  const canvas = $('trendChart');
  const pack = setupHiDPI(canvas, 340, 122);
  if (!pack) return;
  const { ctx, w, h } = pack;
  const c = getChartColors();
  const pts = state.history;

  const padL = 28;
  const padR = 8;
  const padT = 10;
  const padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.strokeStyle = c.grid;
  ctx.fillStyle = c.axis;
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.lineWidth = 1;

  [0, 500, 1000].forEach((val) => {
    const y = padT + plotH - (val / 1000) * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillText(String(val), 2, y + 3);
  });

  if (!pts.length) return;

  const snap = getActiveSnapshot();
  if (snap.baseline) {
    const by = padT + plotH - (Math.min(snap.baseline, 1000) / 1000) * plotH;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = c.axis;
    ctx.beginPath();
    ctx.moveTo(padL, by);
    ctx.lineTo(w - padR, by);
    ctx.stroke();
    ctx.restore();
  }

  const gasCoords = pts.map((p, i) => ({
    x: padL + (pts.length === 1 ? plotW / 2 : (i / (pts.length - 1)) * plotW),
    y: padT + plotH - (Math.min(p.adc ?? 0, 1000) / 1000) * plotH,
  }));

  const isAlert = snap.state === 'elevated';
  const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
  grad.addColorStop(0, isAlert ? c.alertFillTop : c.accentFillTop);
  grad.addColorStop(1, c.accentFillBot);

  traceSmooth(ctx, gasCoords);
  ctx.lineTo(gasCoords[gasCoords.length - 1].x, padT + plotH);
  ctx.lineTo(gasCoords[0].x, padT + plotH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  traceSmooth(ctx, gasCoords);
  ctx.strokeStyle = isAlert ? c.alert : c.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  const tempCoords = pts.map((p, i) => ({
    x: padL + (pts.length === 1 ? plotW / 2 : (i / (pts.length - 1)) * plotW),
    y: padT + plotH - (Math.max(0, Math.min(1, ((p.temp ?? 25) - 15) / 30))) * plotH,
  }));
  traceSmooth(ctx, tempCoords);
  ctx.strokeStyle = c.temp;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Hover crosshair
  const hi = state.hoverIdx.trend;
  const tipEl = $('trendTooltip');
  if (hi >= 0 && hi < pts.length) {
    const p = pts[hi];
    const gc = gasCoords[hi];
    ctx.strokeStyle = c.crosshair;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gc.x, padT);
    ctx.lineTo(gc.x, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = isAlert ? c.alert : c.accent;
    ctx.beginPath();
    ctx.arc(gc.x, gc.y, 3.8, 0, Math.PI * 2);
    ctx.fill();
    if (tipEl) {
      tipEl.hidden = false;
      tipEl.innerHTML = `<strong>${p.label}</strong><br>Gas: ${p.adc ?? '—'} ADC · Suhu: ${p.temp ?? '—'}°C`;
    }
  } else if (tipEl) {
    tipEl.hidden = true;
  }

  ctx.fillStyle = c.axis;
  ctx.fillText(pts[0].label, padL, h - 4);
  const lastL = pts[pts.length - 1].label;
  ctx.fillText(lastL, w - padR - ctx.measureText(lastL).width, h - 4);
}

function renderGasAreaChart() {
  const canvas = $('gasAreaChart');
  if (!canvas || $('view-analytics').hidden) return;
  const pack = setupHiDPI(canvas, 700, 236);
  if (!pack) return;
  const { ctx, w, h } = pack;
  const c = getChartColors();
  const pts = state.history;

  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.strokeStyle = c.grid;
  ctx.fillStyle = c.axis;
  ctx.font = '10.5px "JetBrains Mono", monospace';
  ctx.lineWidth = 1;

  [0, 250, 500, 750, 1000].forEach((val) => {
    const y = padT + plotH - (val / 1000) * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillText(String(val), 4, y + 3.5);
  });

  if (!pts.length) return;
  const snap = getActiveSnapshot();

  // Baseline & Alarm 1.30x Reference Bands
  if (snap.baseline) {
    const baseY = padT + plotH - (Math.min(snap.baseline, 1000) / 1000) * plotH;
    const alarmVal = Math.min(snap.baseline * ON_RATIO, 1000);
    const alarmY = padT + plotH - (alarmVal / 1000) * plotH;

    ctx.fillStyle = c.isDark ? 'rgba(224,109,100,0.06)' : 'rgba(197,72,61,0.05)';
    ctx.fillRect(padL, padT, plotW, Math.max(0, alarmY - padT));

    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = c.axis;
    ctx.beginPath();
    ctx.moveTo(padL, baseY);
    ctx.lineTo(w - padR, baseY);
    ctx.stroke();

    ctx.strokeStyle = c.alert;
    ctx.beginPath();
    ctx.moveTo(padL, alarmY);
    ctx.lineTo(w - padR, alarmY);
    ctx.stroke();
    ctx.restore();

    ctx.font = '600 10px Inter, sans-serif';
    const lbl = `Ambang 1,30× (${Math.round(alarmVal)} ADC)`;
    const lw = ctx.measureText(lbl).width + 12;
    const lx = w - padR - lw - 4;
    const ly = Math.max(padT + 2, alarmY - 18);
    ctx.fillStyle = c.isDark ? 'rgba(23,23,26,0.92)' : 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(lx, ly, lw, 16, 4);
    ctx.fill();
    ctx.fillStyle = c.alert;
    ctx.fillText(lbl, lx + 6, ly + 11.5);
  }

  const coords = pts.map((p, i) => ({
    x: padL + (pts.length === 1 ? plotW / 2 : (i / (pts.length - 1)) * plotW),
    y: padT + plotH - (Math.min(p.adc ?? 0, 1000) / 1000) * plotH,
  }));

  const isAlert = snap.state === 'elevated';
  const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
  grad.addColorStop(0, isAlert ? c.alertFillTop : c.accentFillTop);
  grad.addColorStop(1, c.accentFillBot);

  traceSmooth(ctx, coords);
  ctx.lineTo(coords[coords.length - 1].x, padT + plotH);
  ctx.lineTo(coords[0].x, padT + plotH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  traceSmooth(ctx, coords);
  ctx.strokeStyle = isAlert ? c.alert : c.accent;
  ctx.lineWidth = 2.25;
  ctx.stroke();

  // Last point marker
  const lastC = coords[coords.length - 1];
  ctx.fillStyle = isAlert ? c.alert : c.accent;
  ctx.beginPath();
  ctx.arc(lastC.x, lastC.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Hover inspection
  const hi = state.hoverIdx.gasArea;
  const tipEl = $('gasAreaTooltip');
  if (hi >= 0 && hi < pts.length) {
    const p = pts[hi];
    const hc = coords[hi];
    ctx.strokeStyle = c.crosshair;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hc.x, padT);
    ctx.lineTo(hc.x, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = p.state === 'elevated' ? c.alert : c.accent;
    ctx.beginPath();
    ctx.arc(hc.x, hc.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (tipEl) {
      tipEl.hidden = false;
      tipEl.innerHTML = `<strong>${p.label}</strong><br>Gas: ${p.adc ?? '—'} ADC${p.ratio ? ` (${p.ratio.toFixed(2).replace('.', ',')}×)` : ''}<br>Status: ${STATE_META[p.state]?.label || p.state}`;
    }
  } else if (tipEl) {
    tipEl.hidden = true;
  }

  // X-axis timestamps (start, mid, end)
  ctx.fillStyle = c.axis;
  ctx.font = '10px "JetBrains Mono", monospace';
  const idxs = pts.length > 2 ? [0, Math.floor(pts.length / 2), pts.length - 1] : [0, pts.length - 1];
  idxs.forEach((idx, pos) => {
    const txt = pts[idx].label;
    const tw = ctx.measureText(txt).width;
    const x = pos === 0 ? padL : pos === idxs.length - 1 ? w - padR - tw : coords[idx].x - tw / 2;
    ctx.fillText(txt, x, h - 6);
  });
}

function renderClimateChart() {
  const canvas = $('climateChart');
  if (!canvas || $('view-analytics').hidden) return;
  const pack = setupHiDPI(canvas, 540, 196);
  if (!pack) return;
  const { ctx, w, h } = pack;
  const c = getChartColors();
  const pts = state.history;

  const padL = 36;
  const padR = 38;
  const padT = 14;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.strokeStyle = c.grid;
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.lineWidth = 1;

  [0, 0.5, 1].forEach((f) => {
    const y = padT + plotH - f * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillStyle = c.info;
    ctx.fillText(`${Math.round(15 + f * 30)}°`, 4, y + 3.5);
    ctx.fillStyle = c.axis;
    const rhLbl = `${Math.round(20 + f * 80)}%`;
    ctx.fillText(rhLbl, w - padR + 6, y + 3.5);
  });

  if (!pts.length) return;

  const tempCoords = pts.map((p, i) => ({
    x: padL + (pts.length === 1 ? plotW / 2 : (i / (pts.length - 1)) * plotW),
    y: padT + plotH - Math.max(0, Math.min(1, ((p.temp ?? 25) - 15) / 30)) * plotH,
  }));

  const humCoords = pts.map((p, i) => ({
    x: padL + (pts.length === 1 ? plotW / 2 : (i / (pts.length - 1)) * plotW),
    y: padT + plotH - Math.max(0, Math.min(1, ((p.hum ?? 55) - 20) / 80)) * plotH,
  }));

  traceSmooth(ctx, humCoords);
  ctx.strokeStyle = c.temp;
  ctx.lineWidth = 1.75;
  ctx.stroke();

  traceSmooth(ctx, tempCoords);
  ctx.strokeStyle = c.info;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const hi = state.hoverIdx.climate;
  const tipEl = $('climateTooltip');
  if (hi >= 0 && hi < pts.length) {
    const p = pts[hi];
    const tc = tempCoords[hi];
    const hc = humCoords[hi];
    ctx.strokeStyle = c.crosshair;
    ctx.beginPath();
    ctx.moveTo(tc.x, padT);
    ctx.lineTo(tc.x, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = c.info;
    ctx.beginPath();
    ctx.arc(tc.x, tc.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.temp;
    ctx.beginPath();
    ctx.arc(hc.x, hc.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (tipEl) {
      tipEl.hidden = false;
      tipEl.innerHTML = `<strong>${p.label}</strong><br>Suhu: ${p.temp ?? '—'} °C · Lembap: ${p.hum ?? '—'} %RH`;
    }
  } else if (tipEl) {
    tipEl.hidden = true;
  }

  ctx.fillStyle = c.axis;
  ctx.fillText(pts[0].label, padL, h - 5);
  const lastL = pts[pts.length - 1].label;
  ctx.fillText(lastL, w - padR - ctx.measureText(lastL).width, h - 5);
}

function renderGasBarChart() {
  const canvas = $('gasBarChart');
  if (!canvas || $('view-analytics').hidden) return;
  const pack = setupHiDPI(canvas, 540, 196);
  if (!pack) return;
  const { ctx, w, h } = pack;
  const c = getChartColors();
  const pts = state.history.slice(-18);

  const padL = 38;
  const padR = 12;
  const padT = 14;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.strokeStyle = c.grid;
  ctx.fillStyle = c.axis;
  ctx.font = '10px "JetBrains Mono", monospace';
  [0, 500, 1000].forEach((val) => {
    const y = padT + plotH - (val / 1000) * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillText(String(val), 4, y + 3.5);
  });

  if (!pts.length) return;

  const validAdcs = pts.map((p) => p.adc).filter((v) => Number.isFinite(v));
  const avg = validAdcs.length ? validAdcs.reduce((a, b) => a + b, 0) / validAdcs.length : 0;
  if ($('histAvgTag')) $('histAvgTag').textContent = `Rata-rata ${Math.round(avg)} ADC`;

  const step = plotW / Math.max(pts.length, 10);
  const barW = Math.max(6, Math.min(18, step * 0.58));

  pts.forEach((p, idx) => {
    if (p.adc === null) return;
    const x = padL + idx * step + (step - barW) / 2;
    const bh = Math.max(4, (Math.min(p.adc, 1000) / 1000) * plotH);
    ctx.fillStyle = p.state === 'elevated' ? c.alert : p.state === 'normal' ? c.accent : c.warn;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.roundRect(x, padT + plotH - bh, barW, bh, [4, 4, 0, 0]);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // Dashed mean line
  if (avg > 0) {
    const ay = padT + plotH - (Math.min(avg, 1000) / 1000) * plotH;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = c.axis;
    ctx.beginPath();
    ctx.moveTo(padL, ay);
    ctx.lineTo(w - padR, ay);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = c.axis;
  ctx.fillText(pts[0].label, padL, h - 5);
  const lastL = pts[pts.length - 1].label;
  ctx.fillText(lastL, w - padR - ctx.measureText(lastL).width, h - 5);
}

function renderAnalyticsPage(snap, metrics) {
  if ($('view-analytics').hidden) return;
  const c = getChartColors();
  const pts = state.history;
  const gasVals = pts.map((p) => p.adc).filter(Number.isFinite);
  const tempVals = pts.map((p) => p.temp).filter(Number.isFinite);
  const humVals = pts.map((p) => p.hum).filter(Number.isFinite);
  const scoreVals = pts.map((p) => p.score).filter(Number.isFinite);

  // KPI cards
  $('anGasVal').innerHTML = snap.mqValid ? `${Math.round(snap.adc)} <small>ADC</small>` : '—';
  $('anTempVal').innerHTML = snap.dhtValid ? `${snap.temperature.toFixed(1).replace('.', ',')} <small>°C</small>` : '—';
  $('anHumVal').innerHTML = snap.dhtValid ? `${Math.round(snap.humidity)} <small>%RH</small>` : '—';
  $('anIndexVal').innerHTML = `${metrics.overall} <small>/ 100</small>`;

  if (gasVals.length) {
    const minG = Math.min(...gasVals);
    const maxG = Math.max(...gasVals);
    const avgG = Math.round(gasVals.reduce((a, b) => a + b, 0) / gasVals.length);
    $('anGasSub').textContent = `Min ${minG} · Rata-rata ${avgG} · Maks ${maxG} ADC`;
  }

  const gasDelta = $('anGasDelta');
  gasDelta.className = `delta-chip ${snap.state === 'elevated' || !snap.mqValid ? 'alert' : snap.state === 'normal' ? 'ok' : 'warn'}`;
  gasDelta.textContent = snap.ratio !== null ? `${snap.ratio.toFixed(2).replace('.', ',')}× base` : STATE_META[snap.state]?.label || 'Stabil';

  const tempDelta = $('anTempDelta');
  const tempOk = snap.dhtValid && snap.temperature >= 23 && snap.temperature <= 29;
  tempDelta.className = `delta-chip ${!snap.dhtValid ? 'alert' : tempOk ? 'ok' : 'warn'}`;
  tempDelta.textContent = !snap.dhtValid ? 'Error' : tempOk ? 'Nyaman' : snap.temperature < 23 ? 'Sejuk' : 'Hangat';

  const humDelta = $('anHumDelta');
  const humOk = snap.dhtValid && snap.humidity >= 40 && snap.humidity <= 70;
  humDelta.className = `delta-chip ${!snap.dhtValid ? 'alert' : humOk ? 'ok' : 'warn'}`;
  humDelta.textContent = !snap.dhtValid ? 'Error' : humOk ? 'Ideal' : snap.humidity < 40 ? 'Kering' : 'Lembap';

  const idxState = $('anIndexState');
  idxState.className = `delta-chip ${snap.state === 'normal' ? 'ok' : snap.state === 'elevated' || snap.state === 'sensor_error' ? 'alert' : 'warn'}`;
  idxState.textContent = STATE_META[snap.state]?.label || 'Aktif';

  renderMiniSpark('anSparkGas', gasVals, snap.state === 'elevated' ? c.alert : c.accent, snap.state === 'elevated' ? c.alertFillTop : c.accentFillTop, 96, 32);
  renderMiniSpark('anSparkTemp', tempVals, c.info, 'rgba(45,109,150,0.22)', 96, 32);
  renderMiniSpark('anSparkHum', humVals, c.temp, 'rgba(130,127,120,0.18)', 96, 32);
  renderMiniSpark('anSparkScore', scoreVals, c.accent, c.accentFillTop, 96, 32);

  // Donut composition
  const total = Math.max(1, pts.length);
  const nNorm = pts.filter((p) => p.state === 'normal').length;
  const nAlert = pts.filter((p) => p.state === 'elevated' || p.state === 'sensor_error').length;
  const nWarn = Math.max(0, pts.length - nNorm - nAlert);
  const circ = 2 * Math.PI * 52;
  const lenNorm = (nNorm / total) * circ;
  const lenWarn = (nWarn / total) * circ;
  const lenAlert = (nAlert / total) * circ;

  $('donutNormal').setAttribute('stroke-dasharray', `${lenNorm.toFixed(1)} ${circ.toFixed(1)}`);
  $('donutNormal').setAttribute('stroke-dashoffset', '0');
  $('donutWarn').setAttribute('stroke-dasharray', `${lenWarn.toFixed(1)} ${circ.toFixed(1)}`);
  $('donutWarn').setAttribute('stroke-dashoffset', `${(-lenNorm).toFixed(1)}`);
  $('donutAlert').setAttribute('stroke-dasharray', `${lenAlert.toFixed(1)} ${circ.toFixed(1)}`);
  $('donutAlert').setAttribute('stroke-dashoffset', `${(-(lenNorm + lenWarn)).toFixed(1)}`);

  $('donutScore').textContent = String(metrics.overall);
  $('distNormalPct').textContent = `${Math.round((nNorm / total) * 100)}%`;
  $('distWarnPct').textContent = `${Math.round((nWarn / total) * 100)}%`;
  $('distAlertPct').textContent = `${Math.round((nAlert / total) * 100)}%`;
  $('distTotalSamples').textContent = String(pts.length);

  renderGasAreaChart();
  renderClimateChart();
  renderGasBarChart();

  // Telemetry Table
  const recent = pts.slice(-12).reverse();
  $('tableCountTag').textContent = `${recent.length} baris terbaru`;
  $('telemetryTableBody').innerHTML = recent.map((r) => {
    const m = STATE_META[r.state] || STATE_META.conditioning;
    return `<tr>
      <td class="td-mono">${r.label}</td>
      <td><span class="state-pill ${m.pill}">${m.label}</span></td>
      <td class="td-mono">${r.adc !== null ? `${r.adc} ADC` : '—'}</td>
      <td class="td-mono">${r.baseline !== null ? `${r.baseline} ADC` : '—'}</td>
      <td class="td-mono">${r.ratio !== null ? `${r.ratio.toFixed(2).replace('.', ',')}×` : '—'}</td>
      <td class="td-mono">${r.temp !== null ? `${r.temp.toFixed(1).replace('.', ',')} °C` : '—'}</td>
      <td class="td-mono">${r.hum !== null ? `${r.hum} %RH` : '—'}</td>
    </tr>`;
  }).join('');
}

function drawTftMirrorCanvas(canvas, snap) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#141518';
  ctx.fillRect(0, 0, 160, 160);
  const barCol = snap.state === 'normal' ? '#258a68' : snap.state === 'elevated' || snap.state === 'sensor_error' ? '#c5483d' : snap.state === 'calibrating' ? '#3b7ea3' : '#b8832a';
  ctx.fillStyle = barCol;
  ctx.fillRect(0, 0, 160, 28);
  ctx.fillStyle = '#f4f4f5';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('UDARAKITA', 8, 19);
  ctx.font = 'bold 11px monospace';
  ctx.fillText(snap.cloudLive ? 'CLOUD' : 'DEMO', 112, 19);

  ctx.fillStyle = '#202126';
  ctx.fillRect(8, 36, 144, 24);
  ctx.fillStyle = '#f4f4f5';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(snap.tftStateText, 14, 52);

  ctx.fillStyle = '#202126';
  ctx.fillRect(8, 68, 68, 44);
  ctx.fillRect(84, 68, 68, 44);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '10px sans-serif';
  ctx.fillText('SUHU', 15, 82);
  ctx.fillText('LEMBAP', 91, 82);
  ctx.fillStyle = '#f4f4f5';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(snap.dhtValid ? `${snap.temperature.toFixed(1)}C` : '--.-', 13, 104);
  ctx.fillText(snap.dhtValid ? `${Math.round(snap.humidity)}%` : '--%', 91, 104);

  ctx.fillStyle = '#202126';
  ctx.fillRect(8, 118, 144, 34);
  ctx.fillStyle = '#e4e4e7';
  ctx.font = '11px monospace';
  ctx.fillText(snap.mqValid ? `ADC: ${Math.round(snap.adc)}` : 'ADC: ---', 14, 132);
  ctx.fillText(snap.ratio !== null ? `RASIO: ${snap.ratio.toFixed(2)}x` : 'RASIO: --', 14, 147);
}

function drawCompSparkline(canvas, field) {
  const pack = setupHiDPI(canvas, 560, 96);
  if (!pack) return;
  const { ctx, w, h } = pack;
  const c = getChartColors();

  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  [16, 48, 80].forEach((gy) => {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  });

  const pts = state.history.filter((p) => p[field] !== null);
  if (!pts.length) return;
  const maxV = field === 'adc' ? 1000 : 45;
  const minV = field === 'adc' ? 0 : 15;
  const coords = pts.map((p, i) => ({
    x: 8 + (pts.length === 1 ? (w - 16) / 2 : (i / (pts.length - 1)) * (w - 16)),
    y: 80 - Math.max(0, Math.min(1, (p[field] - minV) / (maxV - minV))) * 64,
  }));

  const col = field === 'adc' && pts[pts.length - 1].state === 'elevated' ? c.alert : (field === 'temp' ? c.info : c.accent);
  const grad = ctx.createLinearGradient(0, 14, 0, 82);
  grad.addColorStop(0, field === 'adc' && pts[pts.length - 1].state === 'elevated' ? c.alertFillTop : c.accentFillTop);
  grad.addColorStop(1, 'transparent');

  traceSmooth(ctx, coords);
  ctx.lineTo(coords[coords.length - 1].x, 82);
  ctx.lineTo(coords[0].x, 82);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  traceSmooth(ctx, coords);
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  const last = coords[coords.length - 1];
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(last.x, last.y, 3.8, 0, Math.PI * 2);
  ctx.fill();
}

// ================= 3D COMPONENT DETAIL DASHBOARD =================
function openComponentDashboard(key) {
  if (!COMPONENT_META[key]) return;
  if (!state.activeComponent) {
    state.prevAutoRotate = state.autoRotate;
    if (airScene) {
      state.autoRotate = false;
      $('autoRotateBtn').classList.remove('active');
      $('autoRotateBtn').setAttribute('aria-pressed', 'false');
      airScene.setAutoRotate(false);
    }
  }
  state.activeComponent = key;
  $('sceneHoverTip').hidden = true;
  if (airScene) airScene.selectComponent(key);

  document.querySelectorAll('.hw-item').forEach((b) => b.classList.toggle('active', b.dataset.focus === key));
  if ($('focusNote')) $('focusNote').textContent = FOCUS_NOTES[key] || '';

  $('componentModal').hidden = false;
  logActivity(`Inspeksi komponen 3D: ${COMPONENT_META[key].title}`);
  renderComponentDashboard();
}

function closeComponentDashboard() {
  if (!state.activeComponent && $('componentModal').hidden) return;
  $('componentModal').hidden = true;
  state.activeComponent = null;
  if (airScene) {
    airScene.clearSelection();
    airScene.setCameraPreset(state.lastCameraPreset || 'room');
    state.autoRotate = state.prevAutoRotate;
    $('autoRotateBtn').classList.toggle('active', state.autoRotate);
    $('autoRotateBtn').setAttribute('aria-pressed', String(state.autoRotate));
    airScene.setAutoRotate(state.autoRotate);
  }
  document.querySelectorAll('.dock-btn[data-cam]:not(#autoRotateBtn)').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === (state.lastCameraPreset || 'room'));
  });
}

function renderComponentDashboard() {
  const key = state.activeComponent;
  if (!key || $('componentModal').hidden) return;
  const snap = getActiveSnapshot();
  const meta = STATE_META[snap.state] || STATE_META.conditioning;
  const metrics = computeComfortMetrics(snap);
  const compInfo = COMPONENT_META[key];

  $('compTitle').textContent = compInfo.title;
  $('compSub').textContent = compInfo.sub;

  let pillCls = meta.pill;
  let pillTxt = meta.label;
  if (key === 'mcu') { pillCls = 'pill-ok'; pillTxt = 'ST7735 Aktif'; }
  else if (key === 'mq') { pillCls = !snap.mqValid || snap.state === 'elevated' ? 'pill-alert' : snap.state === 'normal' ? 'pill-ok' : 'pill-warn'; pillTxt = !snap.mqValid ? 'Invalid' : snap.state === 'elevated' ? 'Gas Meningkat' : snap.state === 'normal' ? 'Normal' : meta.label; }
  else if (key === 'dht') { pillCls = snap.dhtValid ? 'pill-ok' : 'pill-alert'; pillTxt = snap.dhtValid ? 'Valid' : 'Sensor Error'; }
  else if (key === 'led') { pillCls = snap.state === 'normal' ? 'pill-ok' : snap.state === 'elevated' ? 'pill-alert' : 'pill-warn'; pillTxt = snap.state === 'normal' ? 'Hijau Nyala (D1)' : snap.state === 'elevated' ? 'Merah Nyala (D8)' : 'Kedua LED Mati'; }
  else if (key === 'window') { pillCls = snap.state === 'elevated' ? 'pill-alert' : 'pill-ok'; pillTxt = snap.state === 'elevated' ? 'Buka Jendela' : 'Sirkulasi Tenang'; }

  $('compStatusPill').className = `state-pill ${pillCls}`;
  $('compStatusPill').textContent = pillTxt;
  document.querySelectorAll('#compSwitchBar .comp-chip').forEach((btn) => btn.classList.toggle('active', btn.dataset.comp === key));

  const body = $('compDashboardBody');
  const uptimeStr = snap.uptime >= 60 ? `${Math.floor(snap.uptime / 60)} mnt ${snap.uptime % 60} dtk` : `${snap.uptime} dtk`;

  if (key === 'mcu') {
    body.innerHTML = `
      <div class="comp-split">
        <div class="tft-mirror-box">
          <div class="tft-pcb"><canvas id="compTftCanvas" width="160" height="160"></canvas></div>
          <span class="tft-mirror-cap">Mirror Live · 128×128 ST7735</span>
        </div>
        <div class="comp-kpi-grid">
          <article class="kpi-card"><span class="kpi-label">Status Firmware</span><strong class="kpi-value" style="font-size:15px">${meta.label}</strong><span class="kpi-foot">${snap.tftStateText}</span></article>
          <article class="kpi-card"><span class="kpi-label">Waktu Aktif</span><strong class="kpi-value" style="font-size:15px">${uptimeStr}</strong><span class="kpi-foot">${state.mode === 'live' ? 'NodeMCU Live' : 'Simulasi ×10'}</span></article>
          <article class="kpi-card"><span class="kpi-label">Koneksi Cloud</span><strong class="kpi-value" style="font-size:15px">${state.mode === 'live' ? (state.cloudConnected ? 'Terhubung' : 'Menunggu') : 'Mode Demo'}</strong><span class="kpi-foot">Firebase RTDB Spark</span></article>
          <article class="kpi-card"><span class="kpi-label">Daya Layar TFT</span><strong class="kpi-value" style="font-size:15px">3,3 V</strong><span class="kpi-foot">MCUDEV_TFT1.44 V3.0</span></article>
        </div>
      </div>
      <div class="section-block">
        <span class="eyebrow">PEMETAAN PIN SPI LAYAR TFT 1,44"</span>
        <div class="pin-grid">
          <div class="pin-item"><span>SCK (SC)</span><strong>D5 · GPIO14</strong></div>
          <div class="pin-item"><span>MOSI (DI)</span><strong>D7 · GPIO13</strong></div>
          <div class="pin-item"><span>DC (RS)</span><strong>D3 · GPIO0</strong></div>
          <div class="pin-item"><span>CS</span><strong>D4 · GPIO2</strong></div>
          <div class="pin-item"><span>RST</span><strong>D0 · GPIO16</strong></div>
          <div class="pin-item"><span>VCC &amp; BLK</span><strong>3V3 (Wajib)</strong></div>
        </div>
      </div>
      <div class="comp-actions-row">
        <button class="icon-pill" data-comp-action="openCloud" type="button">Atur Koneksi Cloud</button>
        <button class="icon-pill" data-comp-action="goAnalytics" type="button">Buka Analitik Lengkap</button>
        <button class="icon-pill" data-comp-action="goControl" type="button">Buka Kendali Kalibrasi</button>
      </div>`;
    drawTftMirrorCanvas($('compTftCanvas'), snap);
  } else if (key === 'mq') {
    const ratioPct = snap.ratio !== null ? Math.min(100, Math.round((snap.ratio / 2.0) * 100)) : Math.min(100, Math.round(((snap.adc || 0) / 1000) * 100));
    const fillCls = !snap.mqValid || snap.state === 'elevated' ? 'fill-alert' : snap.state === 'normal' ? 'fill-accent' : 'fill-warn';
    body.innerHTML = `
      <div class="comp-kpi-grid cols-4">
        <article class="kpi-card"><span class="kpi-label">Nilai ADC</span><strong class="kpi-value">${snap.mqValid ? Math.round(snap.adc) : '—'}</strong><span class="kpi-foot">0–1023</span></article>
        <article class="kpi-card"><span class="kpi-label">Baseline</span><strong class="kpi-value">${snap.baseline ? Math.round(snap.baseline) : '—'}</strong><span class="kpi-foot">Referensi 60 dtk</span></article>
        <article class="kpi-card"><span class="kpi-label">Rasio</span><strong class="kpi-value">${snap.ratio !== null ? `${snap.ratio.toFixed(2).replace('.', ',')}×` : '—'}</strong><span class="kpi-foot">Alarm ≥ 1,30×</span></article>
        <article class="kpi-card"><span class="kpi-label">Stabilitas</span><strong class="kpi-value">${metrics.stability}%</strong><span class="kpi-foot">Skor relatif</span></article>
      </div>
      <div class="bar-list">
        <div class="bar-row">
          <div class="bar-meta"><span>Level Respons Gas (Ambang 1,30×)</span><strong>${ratioPct}%</strong></div>
          <div class="bar-track"><div class="bar-fill ${fillCls}" style="width:${ratioPct}%"></div></div>
        </div>
      </div>
      <div class="comp-spark-card">
        <div class="card-head"><span class="eyebrow">GRAFIK RESPONS MQ-135 (ADC)</span><span class="meta-mono">A0 · 47 kΩ / 10 kΩ</span></div>
        <canvas id="compSparkCanvas" height="96"></canvas>
      </div>
      <div class="comp-actions-row">
        ${state.mode === 'sim' ? '<button class="icon-pill" data-comp-action="presetFresh" type="button">Uji Udara Segar</button><button class="icon-pill" data-comp-action="presetSmoke" type="button">Uji Uap / Asap</button>' : ''}
        <button class="icon-pill" data-comp-action="goControl" type="button">Kelola Kalibrasi</button>
      </div>`;
    drawCompSparkline($('compSparkCanvas'), 'adc');
  } else if (key === 'dht') {
    body.innerHTML = `
      <div class="comp-kpi-grid">
        <article class="kpi-card"><span class="kpi-label">Suhu Ruangan</span><strong class="kpi-value">${snap.dhtValid ? `${snap.temperature.toFixed(1).replace('.', ',')}<small>°C</small>` : '—'}</strong><span class="kpi-foot">Target ideal 23–29 °C</span></article>
        <article class="kpi-card"><span class="kpi-label">Kelembapan Relatif</span><strong class="kpi-value">${snap.dhtValid ? `${Math.round(snap.humidity)}<small>%RH</small>` : '—'}</strong><span class="kpi-foot">Target ideal 40–70 %RH</span></article>
      </div>
      <div class="bar-list">
        <div class="bar-row"><div class="bar-meta"><span>Skor Kenyamanan Suhu</span><strong>${metrics.tempScore}%</strong></div><div class="bar-track"><div class="bar-fill fill-accent" style="width:${metrics.tempScore}%"></div></div></div>
        <div class="bar-row"><div class="bar-meta"><span>Skor Kelembapan Ideal</span><strong>${metrics.humScore}%</strong></div><div class="bar-track"><div class="bar-fill fill-neutral" style="width:${metrics.humScore}%"></div></div></div>
      </div>
      <div class="comp-spark-card">
        <div class="card-head"><span class="eyebrow">RIWAYAT SUHU DHT11 (°C)</span><span class="meta-mono">D2 (GPIO4) · 3,3 V</span></div>
        <canvas id="compSparkCanvas" height="96"></canvas>
      </div>`;
    drawCompSparkline($('compSparkCanvas'), 'temp');
  } else if (key === 'led') {
    const greenOn = snap.state === 'normal';
    const redOn = snap.state === 'elevated';
    body.innerHTML = `
      <div class="led-visual-grid">
        <div class="led-card"><span class="led-lamp ${greenOn ? 'on-green' : ''}" aria-hidden="true"></span><div><strong>LED Hijau — ${greenOn ? 'MENYALA' : 'MATI'}</strong><span>Pin D1 (GPIO5) · R 1 kΩ</span><span>Aktif saat kondisi normal (&lt; 1,15×)</span></div></div>
        <div class="led-card"><span class="led-lamp ${redOn ? 'on-red' : ''}" aria-hidden="true"></span><div><strong>LED Merah — ${redOn ? 'MENYALA' : 'MATI'}</strong><span>Pin D8 (GPIO15) · R 1 kΩ</span><span>Aktif saat gas meningkat (&gt; 1,30× · 10 dtk)</span></div></div>
      </div>
      <div class="meta-list">
        <div><span>Histeresis Nyala Alarm</span><strong>Rasio &gt; 1,30× tahan 10 detik</strong></div>
        <div><span>Histeresis Pulih Normal</span><strong>Rasio &lt; 1,15× tahan 10 detik</strong></div>
        <div><span>Status Saat Persiapan</span><strong>Kedua LED Mati (Aman)</strong></div>
        <div><span>Status Sistem Saat Ini</span><strong>${meta.label}</strong></div>
      </div>`;
  } else if (key === 'window') {
    const advice = snap.state === 'elevated'
      ? 'Respons gas meningkat melewati ambang 1,30× baseline. Disarankan segera membuka jendela atau mengaktifkan sirkulasi udara.'
      : 'Sirkulasi udara ruangan terpantau tenang dan stabil terhadap baseline referensi.';
    body.innerHTML = `
      <div class="rail-status">
        <div class="rail-status-top"><span class="state-pill ${snap.state === 'elevated' ? 'pill-alert' : 'pill-ok'}">${snap.state === 'elevated' ? 'Perlu Ventilasi' : 'Sirkulasi Tenang'}</span><strong class="meta-mono">Indeks ${metrics.overall}/100</strong></div>
        <p>${advice}</p>
      </div>
      <div class="bar-list">
        <div class="bar-row"><div class="bar-meta"><span>Stabilitas Gas</span><strong>${metrics.gasScore}%</strong></div><div class="bar-track"><div class="bar-fill ${snap.state === 'elevated' ? 'fill-alert' : 'fill-accent'}" style="width:${metrics.gasScore}%"></div></div></div>
        <div class="bar-row"><div class="bar-meta"><span>Kenyamanan Suhu</span><strong>${metrics.tempScore}%</strong></div><div class="bar-track"><div class="bar-fill fill-neutral" style="width:${metrics.tempScore}%"></div></div></div>
        <div class="bar-row"><div class="bar-meta"><span>Kelembapan Ideal</span><strong>${metrics.humScore}%</strong></div><div class="bar-track"><div class="bar-fill fill-neutral" style="width:${metrics.humScore}%"></div></div></div>
        <div class="bar-row"><div class="bar-meta"><span>Kesiapan Sensor</span><strong>${metrics.readyScore}%</strong></div><div class="bar-track"><div class="bar-fill fill-neutral" style="width:${metrics.readyScore}%"></div></div></div>
      </div>`;
  }
}

function setBar(id, pct, colorClass) {
  const el = $(id);
  if (!el) return;
  el.style.width = `${pct}%`;
  el.className = `bar-fill ${colorClass}`;
}

function setBadge(id, cls, text) {
  const el = $(id);
  if (!el) return;
  el.className = `hw-badge ${cls}`;
  el.textContent = text;
}

function renderAll() {
  if (!state.session) return;
  const snap = getActiveSnapshot();
  const meta = STATE_META[snap.state] || STATE_META.conditioning;
  const metrics = computeComfortMetrics(snap);
  const c = getChartColors();

  const badgeBtn = $('modeBadgeBtn');
  badgeBtn.className = 'icon-pill ' + (state.mode === 'live' ? (state.cloudConnected ? 'pill-live' : 'pill-err') : 'pill-sim');
  $('modeBadgeText').textContent = state.mode === 'live' ? (state.cloudConnected ? 'Firebase Live' : 'Menunggu Cloud') : 'Simulasi';

  // Studio 3D Stage & Rail
  $('stageStateDot').className = `state-shape ${meta.shape}`;
  $('stageStateTitle').textContent = snap.ratio !== null ? `${meta.label} · ${snap.ratio.toFixed(2).replace('.', ',')}×` : meta.label;
  $('stageStateSub').textContent = meta.sub;

  $('statePill').className = `state-pill ${meta.pill}`;
  $('statePill').textContent = meta.label;
  $('statusMessage').textContent = snap.message;
  const uptimeStr = snap.uptime >= 60 ? `${Math.floor(snap.uptime / 60)} mnt ${snap.uptime % 60} dtk` : `${snap.uptime} dtk`;
  $('uptimeBadge').textContent = uptimeStr;
  $('hwUptime').textContent = uptimeStr;

  $('kpiAdc').innerHTML = snap.mqValid ? `${Math.round(snap.adc)}<small>ADC</small>` : '—';
  $('kpiBaselineSub').textContent = snap.baseline ? `Base ${Math.round(snap.baseline)}` : 'Tanpa base';
  $('kpiRatio').textContent = snap.ratio !== null ? `${snap.ratio.toFixed(2).replace('.', ',')}×` : '—';
  $('kpiLedSub').textContent = snap.state === 'normal' ? 'LED Hijau' : snap.state === 'elevated' ? 'LED Merah' : 'LED Mati';
  $('kpiTemp').innerHTML = snap.dhtValid ? `${snap.temperature.toFixed(1).replace('.', ',')}<small>°C</small>` : '—';
  $('kpiTempSub').textContent = !snap.dhtValid ? 'Invalid' : snap.temperature < 23 ? 'Sejuk' : snap.temperature <= 29 ? 'Nyaman' : 'Hangat';
  $('kpiHum').innerHTML = snap.dhtValid ? `${Math.round(snap.humidity)}<small>%RH</small>` : '—';
  $('kpiHumSub').textContent = !snap.dhtValid ? 'Invalid' : snap.humidity < 40 ? 'Kering' : snap.humidity <= 70 ? 'Ideal' : 'Lembap';

  // Studio Inline Mini Sparklines
  const pts = state.history;
  renderMiniSpark('miniSparkGas', pts.map((p) => p.adc), snap.state === 'elevated' ? c.alert : c.accent, snap.state === 'elevated' ? c.alertFillTop : c.accentFillTop);
  renderMiniSpark('miniSparkRatio', pts.map((p) => p.ratio ?? (p.adc ? p.adc / 310 : null)), snap.state === 'elevated' ? c.alert : c.warn, 'rgba(180,120,24,0.16)');
  renderMiniSpark('miniSparkTemp', pts.map((p) => p.temp), c.info, 'rgba(45,109,150,0.20)');
  renderMiniSpark('miniSparkHum', pts.map((p) => p.hum), c.temp, 'rgba(130,127,120,0.18)');

  // Studio Arc Gauge & Bars
  $('comfortScoreTag').textContent = String(metrics.overall);
  const arcLen = 144.5;
  const arcOffset = arcLen - (metrics.overall / 100) * arcLen;
  const arcEl = $('studioGaugeArc');
  if (arcEl) {
    arcEl.setAttribute('stroke-dashoffset', arcOffset.toFixed(1));
    arcEl.style.stroke = snap.state === 'elevated' || snap.state === 'sensor_error' ? 'var(--alert)' : snap.state === 'normal' ? 'var(--accent)' : 'var(--warn)';
  }
  $('legGas').textContent = `${metrics.gasScore}%`;
  $('legTemp').textContent = `${metrics.tempScore}%`;
  $('legHum').textContent = `${metrics.humScore}%`;
  $('legReady').textContent = `${metrics.readyScore}%`;
  const gasBarClass = snap.state === 'elevated' || snap.state === 'sensor_error' ? 'fill-alert' : snap.state === 'normal' ? 'fill-accent' : 'fill-warn';
  setBar('barGas', metrics.gasScore, gasBarClass);
  setBar('barTemp', metrics.tempScore, 'fill-neutral');
  setBar('barHum', metrics.humScore, 'fill-neutral');
  setBar('barReady', metrics.readyScore, snap.state === 'normal' ? 'fill-accent' : 'fill-neutral');

  // Hardware & Controls View
  setBadge('hwDht', snap.dhtValid ? 'ok' : 'alert', snap.dhtValid ? 'Valid' : 'Invalid');
  setBadge('hwMq', snap.mqValid ? 'ok' : 'alert', snap.mqValid ? 'Valid' : 'Invalid');
  setBadge('hwTft', 'ok', 'ST7735 Aktif');
  setBadge('hwLed', snap.state === 'normal' ? 'ok' : snap.state === 'elevated' ? 'alert' : 'muted',
    snap.state === 'normal' ? 'Hijau Nyala' : snap.state === 'elevated' ? 'Merah Nyala' : 'Mati');
  setBadge('hwVent', snap.state === 'elevated' ? 'alert' : 'ok', snap.state === 'elevated' ? 'Buka Jendela' : 'Tenang');
  $('hwCloud').textContent = state.mode === 'live' ? (state.cloudConnected ? 'Firebase Live (SSE)' : 'Menyambung…') : 'Mode Simulasi';

  $('gasSliderVal').textContent = `${state.gas} ADC`;
  $('tempSliderVal').textContent = `${state.temperature.toFixed(1).replace('.', ',')} °C`;
  $('humSliderVal').textContent = `${state.humidity} %`;
  $('btnCondition').disabled = state.conditioned;
  $('condStateTag').textContent = state.conditioned ? 'Terkonfirmasi ✓' : 'Belum';
  $('btnWarmup').disabled = !state.conditioned || state.simSeconds >= WARMUP_SECONDS;
  $('warmStateTag').textContent = state.simSeconds >= WARMUP_SECONDS ? 'Selesai ✓' : state.conditioned ? 'Percepat' : 'Tunggu';
  $('btnBaseline').disabled = !state.conditioned || state.simSeconds < WARMUP_SECONDS || state.collecting || !simValidDht() || !simValidMq();
  $('baseStateTag').textContent = state.collecting ? 'Mengambil…' : state.baseline !== null ? `${Math.round(state.baseline)} ADC` : 'Mulai';

  $('btnLiveCondition').disabled = !state.cloudCfg.dbUrl;
  $('btnLiveBaseline').disabled = !state.cloudCfg.dbUrl;
  $('liveConnTag').textContent = state.cloudConnected ? 'Terhubung' : state.cloudCfg.dbUrl ? 'Menyambung' : 'Belum Diatur';
  $('liveEndpointText').textContent = state.cloudCfg.dbUrl
    ? `Target: ${state.cloudCfg.dbUrl}/${state.cloudCfg.devicePath}`
    : 'Belum terhubung. Klik "Cloud" untuk memasukkan URL Firebase RTDB Spark Plan Anda.';
  $('lastSyncText').textContent = state.lastSyncAt ? `Sinkron ${state.lastSyncAt}` : 'Belum ada data';

  if (state.activeView === 'studio') renderStudioTrendChart();
  if (state.activeView === 'analytics') renderAnalyticsPage(snap, metrics);
  if (airScene) airScene.updateTelemetry(snap);
  if (state.activeComponent) renderComponentDashboard();
}

// ================= VIEW SWITCHING & THEME =================
function switchView(viewName) {
  state.activeView = viewName;
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.view-pane').forEach((pane) => {
    pane.hidden = pane.id !== `view-${viewName}`;
  });
  requestAnimationFrame(() => {
    if (viewName === 'studio' && airScene) airScene.resize();
    renderAll();
  });
}

function applyTheme(themeName) {
  state.theme = themeName === 'calm-dark' ? 'calm-dark' : 'calm-light';
  document.documentElement.setAttribute('data-theme', state.theme);
  if ($('loginThemeLabel')) $('loginThemeLabel').textContent = state.theme === 'calm-light' ? 'Mode Gelap' : 'Mode Terang';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', state.theme === 'calm-dark' ? '#111113' : '#faf9f7');
  try { localStorage.setItem(THEME_KEY, state.theme); } catch {}
  if (airScene) airScene.setTheme(state.theme);
  if (state.session) renderAll();
}

async function enterWorkspace() {
  $('loginScreen').hidden = true;
  $('adminWorkspace').hidden = false;
  $('adminNameLabel').textContent = state.session.displayName || 'Admin';
  $('adminMetaUser').textContent = `${state.session.username} (${state.session.role})`;
  $('adminMetaTime').textContent = state.session.loginAt || '—';
  $('adminMetaSession').textContent = state.session.remember ? 'Tersimpan di perangkat ini' : 'Sesi sementara';

  if (!airScene && !sceneBooting) {
    sceneBooting = true;
    airScene = await createAirScene($('sceneStage'), $('sceneOverlayLabels'), $('fallbackCanvas'), {
      onSelectComponent: (key) => openComponentDashboard(key),
      onHoverComponent: (info) => {
        const tip = $('sceneHoverTip');
        if (!info || state.activeComponent) { tip.hidden = true; return; }
        $('sceneHoverText').textContent = `${info.label} · Klik untuk buka detail`;
        tip.hidden = false;
      },
    });
    airScene.setTheme(state.theme);
    sceneBooting = false;
  }

  requestAnimationFrame(() => {
    if (airScene) airScene.resize();
    renderAll();
  });
}

function exitToLogin(reasonText = '') {
  closeComponentDashboard();
  closeModal();
  closeAdminModal();
  disconnectFirebase();
  clearSession();
  $('adminWorkspace').hidden = true;
  $('loginScreen').hidden = false;
  $('loginPass').value = '';
  $('loginPass').type = 'password';
  $('togglePassBtn').classList.remove('active');
  $('loginError').hidden = !reasonText;
  if (reasonText) $('loginError').textContent = reasonText;
  $('loginUser').focus();
}

// ================= SIMULATION LOOP =================
function seedInitialHistory() {
  const now = Date.now();
  for (let i = 15; i >= 0; i--) {
    const dt = new Date(now - i * 3000);
    const adc = Math.round(306 + Math.sin(i * 0.6) * 14 + Math.cos(i * 0.3) * 6);
    const temp = Number((26.8 + Math.cos(i * 0.45) * 0.45).toFixed(1));
    const hum = Math.round(59 + Math.sin(i * 0.4) * 2.5);
    state.history.push({
      ts: dt.toISOString(),
      label: dt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      adc, temp, hum, baseline: null, ratio: null, score: 76, state: 'conditioning',
    });
  }
}

function resetSim() {
  Object.assign(state, {
    simSeconds: 0, conditioned: false, gas: 310, temperature: 27.0, humidity: 60,
    baseline: null, collecting: false, baselineStarted: 0, samples: [], sampleAt: 0,
    elevated: false, pendingSince: null,
    message: 'Konfirmasi masa conditioning awal (>48 jam pada sensor baru) untuk memulai pemantauan.',
  });
  $('gasSlider').value = state.gas;
  $('tempSlider').value = state.temperature;
  $('humSlider').value = state.humidity;
  state.history = [];
  seedInitialHistory();
  logActivity('Simulasi direset ke kondisi awal');
  renderAll();
}

function applyPreset(p) {
  if (p === 'fresh') { state.gas = 305; state.temperature = 25.5; state.humidity = 56; }
  else if (p === 'smoke') { state.gas = 540; state.temperature = 30.5; state.humidity = 68; }
  else if (p === 'error') { state.gas = 0; }
  $('gasSlider').value = state.gas;
  $('tempSlider').value = state.temperature;
  $('humSlider').value = state.humidity;
  pushHistoryPoint(getActiveSnapshot());
  logActivity(`Skenario simulasi diubah: ${p}`);
  renderAll();
}

function finishBaseline() {
  state.collecting = false;
  const n = state.samples.length;
  const mean = state.samples.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const variance = state.samples.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n);
  if (n < 20 || mean < 3 || mean >= 1000 || Math.sqrt(variance) / mean > 0.10) {
    state.baseline = null;
    state.message = 'Baseline gagal: bacaan MQ-135 berubah terlalu besar. Stabilkan slider lalu ulangi.';
    logActivity('Kalibrasi baseline gagal (fluktuasi tinggi)');
  } else {
    state.baseline = mean;
    state.message = `Baseline ${Math.round(mean)} ADC tersimpan. Kondisi udara dekat dengan referensi.`;
    logActivity(`Baseline tersimpan: ${Math.round(mean)} ADC`);
  }
  state.samples = [];
}

let simHistAcc = 0;
function tickSim(simDt) {
  if (!state.session || state.mode !== 'sim') return;
  state.simSeconds += simDt;
  simHistAcc += simDt;
  if (state.collecting) {
    while (state.sampleAt + 1 <= state.simSeconds) {
      state.sampleAt += 1;
      state.samples.push(state.gas);
    }
    if (state.simSeconds - state.baselineStarted >= BASELINE_SECONDS) finishBaseline();
  }
  if (state.conditioned && state.simSeconds >= WARMUP_SECONDS && simValidDht() && simValidMq() && state.baseline !== null && !state.collecting) {
    const ratio = state.gas / state.baseline;
    const candidate = state.elevated ? ratio < OFF_RATIO : ratio > ON_RATIO;
    if (!candidate) state.pendingSince = null;
    else if (state.pendingSince === null) state.pendingSince = state.simSeconds;
    else if (state.simSeconds - state.pendingSince >= HOLD_SECONDS) {
      state.elevated = !state.elevated;
      state.pendingSince = null;
      state.message = state.elevated
        ? 'Respons gas melewati 1,30× baseline selama 10 detik. Disarankan membuka ventilasi.'
        : 'Respons gas kembali stabil di bawah 1,15× baseline selama 10 detik.';
      logActivity(state.elevated ? 'Peringatan: Respons gas meningkat (>1,30×)' : 'Status udara kembali normal (<1,15×)');
    }
  } else {
    state.pendingSince = null;
    state.elevated = false;
  }
  if (simHistAcc >= 15) {
    simHistAcc = 0;
    pushHistoryPoint(getActiveSnapshot());
  }
  renderAll();
}

// ================= FIREBASE RTDB SYNC =================
function disconnectFirebase() {
  if (state.sseSource) { state.sseSource.close(); state.sseSource = null; }
  state.cloudConnected = false;
}

async function loadFirebaseHistory() {
  if (!state.cloudCfg.dbUrl) return;
  try {
    const sep = state.cloudCfg.authToken ? '&' : '?';
    const res = await fetch(`${buildFirebaseUrl('history')}${sep}orderBy=%22$key%22&limitToLast=36`);
    if (!res.ok) return;
    const data = await res.json();
    if (!data || typeof data !== 'object') return;
    state.history = Object.values(data).slice(-36).map((item) => ({
      ts: item.ts || new Date().toISOString(),
      label: item.label || new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      adc: Number.isFinite(Number(item.adc)) ? Math.round(Number(item.adc)) : null,
      temp: Number.isFinite(Number(item.temperature)) ? Number(Number(item.temperature).toFixed(1)) : null,
      hum: Number.isFinite(Number(item.humidity)) ? Math.round(Number(item.humidity)) : null,
      baseline: Number(item.baseline) >= 3 ? Math.round(Number(item.baseline)) : null,
      ratio: Number(item.ratio) > 0 ? Number(Number(item.ratio).toFixed(2)) : null,
      score: 80,
      state: item.state || 'normal',
    }));
  } catch {}
}

function connectFirebase() {
  disconnectFirebase();
  if (!state.cloudCfg.dbUrl) { renderAll(); return; }
  loadFirebaseHistory();
  const es = new EventSource(buildFirebaseUrl('latest'));
  state.sseSource = es;

  const handlePayload = (event) => {
    try {
      const parsed = JSON.parse(event.data);
      const data = parsed && typeof parsed === 'object' && 'data' in parsed ? parsed.data : parsed;
      state.cloudConnected = true;
      state.lastSyncAt = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      if (data && typeof data === 'object') {
        state.livePayload = { ...(state.livePayload || {}), ...data };
        pushHistoryPoint(getActiveSnapshot());
      }
      renderAll();
    } catch {}
  };

  es.addEventListener('put', handlePayload);
  es.addEventListener('patch', handlePayload);
  es.onerror = () => { state.cloudConnected = false; renderAll(); };
}

async function sendFirebaseCommand(fieldName) {
  if (!state.cloudCfg.dbUrl) return;
  try {
    const res = await fetch(buildFirebaseUrl('commands'), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [fieldName]: true, requestedAt: Date.now() }),
    });
    if (res.ok) {
      state.lastSyncAt = `Terkirim (${new Date().toLocaleTimeString('id-ID')})`;
      logActivity(`Perintah Firebase: ${fieldName}`);
      renderAll();
    }
  } catch {
    state.lastSyncAt = 'Gagal mengirim perintah';
    renderAll();
  }
}

function setMode(nextMode) {
  state.mode = nextMode;
  const isLive = nextMode === 'live';
  $('tabSimBtn').classList.toggle('active', !isLive);
  $('tabLiveBtn').classList.toggle('active', isLive);
  $('simControlPanel').hidden = isLive;
  $('liveControlPanel').hidden = !isLive;
  if (isLive) { state.history = []; connectFirebase(); logActivity('Beralih ke Firebase Live'); }
  else { disconnectFirebase(); if (!state.history.length) seedInitialHistory(); logActivity('Beralih ke Simulasi Demo'); }
  renderAll();
}

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportCsv() {
  const header = 'waktu_iso,mode,status,suhu_c,kelembapan_rh,mq_adc,baseline_adc,rasio,indeks';
  const rows = state.history.map((r) => [
    r.ts, state.mode, r.state, r.temp ?? '', r.hum ?? '', r.adc ?? '', r.baseline ?? '', r.ratio ?? '', r.score ?? '',
  ].join(','));
  downloadBlob(new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }), `udarakita-telemetri-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`);
  logActivity('Ekspor telemetri CSV');
}

function exportJson() {
  const payload = { device: state.cloudCfg.devicePath, mode: state.mode, exportedAt: new Date().toISOString(), samples: state.history };
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `udarakita-telemetri-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`);
  logActivity('Ekspor telemetri JSON');
}

function updateClock() {
  const now = new Date();
  if ($('clockTime')) $('clockTime').textContent = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  if ($('clockDate')) $('clockDate').textContent = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
}

function openModal() {
  $('inputDbUrl').value = state.cloudCfg.dbUrl || '';
  $('inputDevicePath').value = state.cloudCfg.devicePath || 'udarakita/device07';
  $('inputAuthToken').value = state.cloudCfg.authToken || '';
  $('cloudTestResult').hidden = true;
  $('cloudModal').hidden = false;
}

function closeModal() { $('cloudModal').hidden = true; }

function openAdminModal() {
  $('adminPassResult').hidden = true;
  $('oldPassInput').value = '';
  $('newPassInput').value = '';
  renderAdminActivityList();
  $('adminModal').hidden = false;
}

function closeAdminModal() { $('adminModal').hidden = true; }

function attachChartHover(canvasId, hoverKey, padL, padR) {
  const canvas = $(canvasId);
  if (!canvas) return;
  canvas.addEventListener('pointermove', (e) => {
    const pts = state.history;
    if (!pts.length) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, (x - padL) / Math.max(1, rect.width - padL - padR)));
    state.hoverIdx[hoverKey] = Math.round(ratio * (pts.length - 1));
    renderAll();
  });
  canvas.addEventListener('pointerleave', () => {
    state.hoverIdx[hoverKey] = -1;
    renderAll();
  });
}

function bindEvents() {
  // Auth screen
  $('loginThemeBtn').addEventListener('click', () => applyTheme(state.theme === 'calm-light' ? 'calm-dark' : 'calm-light'));
  $('togglePassBtn').addEventListener('click', () => {
    const inp = $('loginPass');
    const showing = inp.type === 'text';
    inp.type = showing ? 'password' : 'text';
    $('togglePassBtn').classList.toggle('active', !showing);
  });
  $('fillDemoBtn').addEventListener('click', () => {
    $('loginUser').value = 'admin';
    $('loginPass').value = 'udarakita7';
    $('loginError').hidden = true;
    $('loginPass').focus();
  });
  $('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = $('loginUser').value.trim();
    const pass = $('loginPass').value;
    const remember = $('loginRemember').checked;
    if (!verifyAdminCredentials(user, pass, getStoredPassHash())) {
      $('loginError').textContent = 'Username atau kata sandi tidak cocok. Klik "Akses default" untuk mengisi akun bawaan.';
      $('loginError').hidden = false;
      return;
    }
    $('loginError').hidden = true;
    saveSession({
      username: user.toLowerCase(),
      displayName: user.includes('@') ? 'Admin' : user.charAt(0).toUpperCase() + user.slice(1),
      role: 'Administrator',
      remember,
      loginAt: new Date().toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
    }, remember);
    logActivity(`Admin "${user.toLowerCase()}" masuk`);
    enterWorkspace();
  });

  // Main Views
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  $('openAnalyticsShortcut').addEventListener('click', () => switchView('analytics'));

  // Studio quick hardware pills
  document.querySelectorAll('.hw-pill[data-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => openComponentDashboard(btn.dataset.inspect));
  });

  // Chart hover listeners
  attachChartHover('trendChart', 'trend', 28, 8);
  attachChartHover('gasAreaChart', 'gasArea', 42, 16);
  attachChartHover('climateChart', 'climate', 36, 38);

  // Admin & Logout
  $('adminAccountBtn').addEventListener('click', openAdminModal);
  $('closeAdminModalBtn').addEventListener('click', closeAdminModal);
  $('adminModal').addEventListener('click', (e) => { if (e.target === $('adminModal')) closeAdminModal(); });
  $('logoutBtn').addEventListener('click', () => exitToLogin());
  $('adminModalLogoutBtn').addEventListener('click', () => exitToLogin());

  $('adminPassForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const oldP = $('oldPassInput').value;
    const newP = $('newPassInput').value;
    const resEl = $('adminPassResult');
    resEl.hidden = false;
    if (hashAdminSecret(oldP) !== getStoredPassHash()) {
      resEl.className = 'test-result err';
      resEl.textContent = 'Kata sandi saat ini tidak cocok.';
      return;
    }
    if (newP.length < 6) {
      resEl.className = 'test-result err';
      resEl.textContent = 'Kata sandi baru minimal 6 karakter.';
      return;
    }
    setStoredPassHash(hashAdminSecret(newP));
    resEl.className = 'test-result';
    resEl.textContent = 'Kata sandi admin lokal berhasil diperbarui.';
    $('oldPassInput').value = '';
    $('newPassInput').value = '';
    logActivity('Kata sandi admin diperbarui');
  });

  // Component Modal
  $('closeCompBtn').addEventListener('click', closeComponentDashboard);
  $('closeCompFootBtn').addEventListener('click', closeComponentDashboard);
  $('componentModal').addEventListener('click', (e) => { if (e.target === $('componentModal')) closeComponentDashboard(); });
  document.querySelectorAll('#compSwitchBar .comp-chip').forEach((btn) => {
    btn.addEventListener('click', () => openComponentDashboard(btn.dataset.comp));
  });
  $('compDashboardBody').addEventListener('click', (e) => {
    const actionBtn = e.target.closest('[data-comp-action]');
    if (!actionBtn) return;
    const a = actionBtn.dataset.compAction;
    if (a === 'openCloud') { closeComponentDashboard(); openModal(); }
    else if (a === 'goAnalytics') { closeComponentDashboard(); switchView('analytics'); }
    else if (a === 'goControl') { closeComponentDashboard(); switchView('control'); }
    else if (a === 'presetFresh') applyPreset('fresh');
    else if (a === 'presetSmoke') applyPreset('smoke');
  });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('componentModal').hidden) closeComponentDashboard();
    else if (!$('cloudModal').hidden) closeModal();
    else if (!$('adminModal').hidden) closeAdminModal();
  });

  window.addEventListener('resize', () => { if (state.session) renderAll(); });

  // Cloud & Theme & Controls
  $('tabSimBtn').addEventListener('click', () => setMode('sim'));
  $('tabLiveBtn').addEventListener('click', () => setMode('live'));
  $('modeBadgeBtn').addEventListener('click', openModal);
  $('cloudConfigBtn').addEventListener('click', openModal);
  $('btnOpenCloudFromPanel').addEventListener('click', openModal);
  $('closeModalBtn').addEventListener('click', closeModal);
  $('cloudModal').addEventListener('click', (e) => { if (e.target === $('cloudModal')) closeModal(); });
  $('themeToggleBtn').addEventListener('click', () => applyTheme(state.theme === 'calm-light' ? 'calm-dark' : 'calm-light'));

  document.querySelectorAll('.dock-btn[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cam = btn.dataset.cam;
      if (cam === 'rotate') {
        state.autoRotate = !state.autoRotate;
        btn.classList.toggle('active', state.autoRotate);
        btn.setAttribute('aria-pressed', String(state.autoRotate));
        if (airScene) airScene.setAutoRotate(state.autoRotate);
        return;
      }
      state.lastCameraPreset = cam;
      document.querySelectorAll('.dock-btn[data-cam]:not(#autoRotateBtn)').forEach((b) => b.classList.toggle('active', b === btn));
      if (airScene) airScene.setCameraPreset(cam);
    });
  });

  $('toggleLabelsBtn').addEventListener('click', () => {
    state.showLabels = !state.showLabels;
    $('toggleLabelsBtn').classList.toggle('active', state.showLabels);
    $('toggleLabelsBtn').setAttribute('aria-pressed', String(state.showLabels));
    if (airScene) airScene.setShowLabels(state.showLabels);
  });

  document.querySelectorAll('.hw-item[data-focus]').forEach((btn) => {
    btn.addEventListener('click', () => openComponentDashboard(btn.dataset.focus));
  });

  $('gasSlider').addEventListener('input', (e) => { state.gas = Number(e.target.value); renderAll(); });
  $('tempSlider').addEventListener('input', (e) => { state.temperature = Number(e.target.value); renderAll(); });
  $('humSlider').addEventListener('input', (e) => { state.humidity = Number(e.target.value); renderAll(); });
  document.querySelectorAll('.preset-btn').forEach((btn) => btn.addEventListener('click', () => applyPreset(btn.dataset.preset)));

  $('btnCondition').addEventListener('click', () => {
    state.conditioned = true;
    state.message = 'Conditioning dikonfirmasi. Lanjut ke tahap pemanasan sensor.';
    logActivity('Konfirmasi conditioning sensor');
    renderAll();
  });
  $('btnWarmup').addEventListener('click', () => {
    state.simSeconds = Math.max(state.simSeconds, WARMUP_SECONDS);
    state.message = 'Pemanasan selesai. Tekan "Ambil Baseline 60 dtk" pada kondisi udara normal.';
    logActivity('Pemanasan sensor selesai (simulasi)');
    renderAll();
  });
  $('btnBaseline').addEventListener('click', () => {
    state.collecting = true;
    state.baseline = null;
    state.elevated = false;
    state.baselineStarted = state.simSeconds;
    state.sampleAt = state.simSeconds;
    state.samples = [];
    state.message = 'Mengambil sampel baseline 60 detik…';
    logActivity('Memulai kalibrasi baseline 60 dtk');
    renderAll();
  });
  $('btnResetSim').addEventListener('click', resetSim);
  $('btnExportCsv').addEventListener('click', exportCsv);
  $('btnExportJson').addEventListener('click', exportJson);

  $('btnLiveCondition').addEventListener('click', () => sendFirebaseCommand('confirmConditioning'));
  $('btnLiveBaseline').addEventListener('click', () => sendFirebaseCommand('startBaseline'));

  $('btnTestConn').addEventListener('click', async () => {
    const resEl = $('cloudTestResult');
    const url = $('inputDbUrl').value.trim().replace(/\/+$/, '');
    const path = ($('inputDevicePath').value.trim() || 'udarakita/device07').replace(/^\/+|\/+$/g, '');
    const auth = $('inputAuthToken').value.trim();
    if (!url) return;
    resEl.hidden = false;
    resEl.className = 'test-result';
    resEl.textContent = 'Menguji koneksi Firebase RTDB…';
    try {
      const r = await fetch(`${url}/${path}/latest.json${auth ? `?auth=${encodeURIComponent(auth)}` : ''}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const json = await r.json();
      resEl.textContent = json ? `Terhubung (status node: ${json.state || 'ok'}).` : 'Terhubung! Node perangkat siap menerima data NodeMCU.';
    } catch (err) {
      resEl.className = 'test-result err';
      resEl.textContent = `Gagal terhubung (${err.message}). Periksa URL dan Rules Firebase.`;
    }
  });

  $('btnClearConn').addEventListener('click', () => {
    saveCloudConfig({ dbUrl: '', devicePath: 'udarakita/device07', authToken: '' });
    $('cloudTestResult').hidden = true;
    closeModal();
    setMode('sim');
  });

  $('cloudForm').addEventListener('submit', (e) => {
    e.preventDefault();
    saveCloudConfig({ dbUrl: $('inputDbUrl').value, devicePath: $('inputDevicePath').value, authToken: $('inputAuthToken').value });
    logActivity(`Konfigurasi Firebase disimpan (${state.cloudCfg.devicePath})`);
    closeModal();
    setMode('live');
  });
}

async function init() {
  applyTheme(state.theme);
  bindEvents();
  updateClock();
  setInterval(updateClock, 1000);
  seedInitialHistory();

  if (state.session) {
    logActivity(`Sesi admin "${state.session.username}" aktif`);
    await enterWorkspace();
  } else {
    $('loginScreen').hidden = false;
    $('adminWorkspace').hidden = true;
  }

  let prev = performance.now();
  setInterval(() => {
    const now = performance.now();
    const dt = Math.min((now - prev) / 1000, 1);
    prev = now;
    tickSim(dt * REAL_FACTOR);
  }, 150);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  init();
}
