// Cynthia F1 — mini course rétro jouable dans la télé de l'atelier.
// Tracé inspiré de Barcelone-Catalunya, simplifié : ligne droite des stands,
// T1-T3 rapides, secteur technique, dernier secteur. Tout est dessiné en code
// sur le canvas 720×400 de la télé (texture 1080×600, aucun asset externe).
const W = 720, H = 400;
const SEG = 150;                 // longueur d'un segment (unités monde)
const ROAD_W = 2000;             // demi-largeur de piste
const CAM_H = 1050;
const CAM_D = 0.84;              // profondeur caméra (FOV ~100°)
const PLAYER_Z = CAM_H * CAM_D;
const DRAW = 96;                 // segments dessinés devant
const MAX_SPEED = 7200;          // turbo ; croisière auto ~6100
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const overlap = (x1, w1, x2, w2, pct = 1) => {
  const h1 = w1 * pct / 2, h2 = w2 * pct / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};

const CHECKPOINTS = [
  { at: 0.18, title: '1/4 · MADAGASCAR', line: 'Informatique · Hackathon 1er prix 2022' },
  { at: 0.42, title: '2/4 · FREELANCE', line: 'La Réunion · Retailspot · UX/UI' },
  { at: 0.66, title: '3/4 · PARIS 8', line: 'Master 2 Humanités numériques' },
  { at: 0.88, title: '4/4 · STAGE UX/UI', line: '6 mois · fév. 2027 · Paris' },
];

// Sections du tracé : [entrée, tenue, sortie, courbure] en segments.
// Positif = virage à droite. Inspiré de Barcelone, pas une copie GPS.
const SECTIONS = [
  [90, 90, 40, 0],        // ligne droite des stands
  [55, 55, 55, 2.1],      // T1 droite rapide
  [42, 42, 42, -1.7],     // T2 gauche
  [80, 105, 65, 1.55],    // T3 long droite
  [75, 75, 35, 0],        // ligne droite arrière
  [48, 48, 48, 2.3],      // T4 droite
  [52, 68, 52, -3.3],     // T5 épingle gauche
  [38, 38, 38, 1.7],      // T6 droite
  [38, 48, 38, -1.9],     // T7 gauche
  [34, 34, 34, 1.15],     // T8 droite
  [55, 78, 55, 2.7],      // T9 droite très rapide
  [80, 80, 35, 0],        // ligne droite arrière 2
  [52, 62, 52, -2.9],     // T10 gauche
  [38, 44, 38, 1.55],     // T11 droite
  [44, 54, 44, 2.15],     // T12 droite
  [38, 44, 38, -1.65],    // T13 gauche
  [44, 54, 44, 2.5],      // T14 droite
  [44, 54, 44, -2.3],     // T15 gauche
  [48, 58, 70, 1.95],     // dernier virage
  [70, 70, 30, 0],        // retour vers les stands / arrivée
];

function buildTrack() {
  const segments = [];
  const addSegment = curve => {
    const n = segments.length;
    segments.push({
      index: n, curve, sprites: [], star: null, checkpoint: -1,
      p1: { world: { y: 0, z: n * SEG }, camera: {}, screen: {} },
      p2: { world: { y: 0, z: (n + 1) * SEG }, camera: {}, screen: {} },
    });
  };
  const addRoad = (enter, hold, leave, curve) => {
    const startY = 0;
    for (let n = 0; n < enter; n++) addSegment(easeInOut(0, curve, n / enter));
    for (let n = 0; n < hold; n++) addSegment(curve);
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave));
    void startY;
  };
  for (const [e, h, l, c] of SECTIONS) addRoad(Math.round(e * 0.82), Math.round(h * 0.82), Math.round(l * 0.82), c); // tour ~65-75 s
  const total = segments.length;
  // Étoiles à ramasser, réparties sur les voies.
  const lanes = [-0.55, 0, 0.55, -0.3, 0.3];
  for (let i = 0; i < 24; i++) {
    const idx = Math.floor((i + 0.5) / 24 * total);
    segments[idx].star = { lane: lanes[i % lanes.length], got: false };
  }
  CHECKPOINTS.forEach((cp, i) => {
    segments[Math.floor(cp.at * total)].checkpoint = i;
  });
  // Décor : enseignes, tribunes, lampadaires, palmiers stylisés.
  const signs = ['BARCELONA', 'CYNTHIA', 'F1', 'UX/UI', 'PARIS 8', 'FIGMA', 'REACT', 'STAGE'];
  for (let i = 30; i < total; i += 46) {
    segments[i].sprites.push({ type: 'lamp', side: i % 92 < 46 ? -1 : 1 });
  }
  for (let i = 70; i < total; i += 150) {
    segments[i].sprites.push({ type: 'sign', side: (i / 150) % 2 ? -1 : 1, text: signs[Math.floor(i / 150) % signs.length] });
  }
  for (let i = 120; i < total; i += 260) {
    segments[i].sprites.push({ type: 'stand', side: (i / 260) % 2 ? 1 : -1 });
  }
  for (let i = 55; i < total; i += 110) {
    segments[i].sprites.push({ type: 'palm', side: (i / 110) % 2 ? 1 : -1 });
  }
  return segments;
}

const fmtTime = s => {
  if (!isFinite(s) || s == null) return '--:--.--';
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${String(m).padStart(2, '0')}:${sec.toFixed(2).padStart(5, '0')}`;
};

export function createF1Game({ reduced = false, announce = () => {}, onFinal = () => {}, onPlay = () => {}, storage = null } = {}) {
  const segments = buildTrack();
  const trackLength = segments.length * SEG;
  const store = storage || (() => { try { return window.localStorage; } catch { return null; } })();
  const loadRecords = () => {
    try { return JSON.parse(store?.getItem('cynthia-f1-records-v1') || 'null') || {}; } catch { return {}; }
  };
  let records = loadRecords();
  let soundOn = false;
  try { soundOn = store?.getItem('cynthia-f1-sound') === 'on'; } catch { /* ignore */ }

  // Monoplace de Cynthia : modèle Ferrari F1 2019 (USDZ fourni) pré-rendu en
  // 3 sprites (gauche/centre/droite), WebP 78 Ko encodé base64. Repli : dessin code.
  let carSprite = null;
  try {
    fetch('./assets/f1-sprite.webp.b64.txt').then(r => r.text()).then(t => {
      const bin = atob(t.replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const img = new Image();
      img.onload = () => { carSprite = img; };
      img.src = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
    }).catch(() => {});
  } catch { /* repli dessin */ }
  let mode = 'idle'; // idle | menu | records | countdown | racing | paused | final
  let menuIndex = 0, pauseIndex = 0;
  let position = 0, playerX = 0, speed = 0, steer = 0;
  let raceTime = 0, countdown = 0, starsGot = 0, cpGot = 0;
  let banner = null, time = 0, attract = 0, finished = null, skipped = false;
  const input = { left: false, right: false, gas: false, brake: false };

  // ---------- Son opt-in (WebAudio, aucun son par défaut) ----------
  let audio = null;
  function ensureAudio() {
    if (!soundOn || audio) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 60; gain.gain.value = 0;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
      osc.connect(filter).connect(gain).connect(ctx.destination); osc.start();
      audio = { ctx, osc, gain };
    } catch { audio = null; }
  }
  function beep(freq = 880, dur = 0.12, delay = 0) {
    if (!soundOn) return;
    ensureAudio(); if (!audio) return;
    try {
      const t = audio.ctx.currentTime + delay;
      const o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
      o.type = 'square'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audio.ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch { /* ignore */ }
  }
  function engineSound() {
    if (!audio) return;
    const on = soundOn && (mode === 'racing' || mode === 'countdown');
    const target = on ? 0.018 + (speed / MAX_SPEED) * 0.03 : 0;
    try {
      audio.gain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
      audio.osc.frequency.setTargetAtTime(55 + (speed / MAX_SPEED) * 220, audio.ctx.currentTime, 0.08);
    } catch { /* ignore */ }
  }

  // ---------- État ----------
  function resetRace() {
    position = 0; playerX = 0; speed = 0; steer = 0;
    raceTime = 0; starsGot = 0; cpGot = 0; banner = null; skipped = false; finished = null;
    for (const s of segments) if (s.star) s.star.got = false;
  }
  function start() { mode = 'menu'; menuIndex = 0; resetRace(); announce('Cynthia F1. Menu : Start Race, Records, Sound. Flèches ou boutons pour choisir, Entrée ou GAS pour valider.'); }
  function startRace() {
    resetRace(); mode = 'countdown'; countdown = 2.4; onPlay();
    ensureAudio(); beep(440, 0.12);
    announce('Course de Barcelone. La voiture avance toute seule : dirige avec gauche et droite, GAS pour le turbo. Quatre checkpoints : Madagascar, Freelance, Paris 8, Stage UX/UI.');
  }
  function replay() { startRace(); }
  function finish(wasSkipped = false) {
    mode = 'final'; skipped = wasSkipped;
    finished = { time: raceTime, stars: starsGot, cp: cpGot };
    if (!wasSkipped && raceTime > 0) {
      const best = records.bestTime;
      records = {
        bestTime: best == null || raceTime < best ? raceTime : best,
        bestStars: Math.max(records.bestStars || 0, starsGot),
        races: (records.races || 0) + 1,
      };
      try { store?.setItem('cynthia-f1-records-v1', JSON.stringify(records)); } catch { /* ignore */ }
      beep(880, 0.14); beep(1174, 0.14, 0.14); beep(1568, 0.22, 0.28);
    }
    input.left = input.right = input.gas = input.brake = false;
    announce(`Arrivée ! Temps ${fmtTime(raceTime)}, ${starsGot} étoiles. Cynthia cherche un stage UX/UI de 6 mois à Paris, début février 2027. cynthiarakotoarison98@gmail.com`);
    onFinal();
  }
  function skip() { if (mode !== 'final') { cpGot = 4; finish(true); } }
  function stop() { mode = 'idle'; input.left = input.right = input.gas = input.brake = false; engineSound(); }

  const MENU = ['START RACE', 'RECORDS', 'SOUND'];
  const PAUSE = ['RESUME', 'RESTART', 'QUIT'];
  function chooseMenu() {
    if (menuIndex === 0) startRace();
    else if (menuIndex === 1) { mode = 'records'; announce(`Records. Meilleur temps ${fmtTime(records.bestTime)}, ${records.bestStars || 0} étoiles max.`); }
    else {
      soundOn = !soundOn;
      try { store?.setItem('cynthia-f1-sound', soundOn ? 'on' : 'off'); } catch { /* ignore */ }
      if (soundOn) { ensureAudio(); beep(880, 0.1); } else engineSound();
      announce(soundOn ? 'Son activé.' : 'Son coupé.');
    }
  }
  function choosePause() {
    if (pauseIndex === 0) { mode = 'racing'; }
    else if (pauseIndex === 1) startRace();
    else { mode = 'menu'; menuIndex = 0; resetRace(); }
  }
  function escape() {
    if (mode === 'racing' || mode === 'countdown') { mode = 'paused'; pauseIndex = 0; input.left = input.right = input.gas = input.brake = false; engineSound(); return true; }
    if (mode === 'paused') { mode = 'racing'; return true; }
    if (mode === 'records') { mode = 'menu'; return true; }
    return false; // menu / final / idle : Échap = se relever
  }
  function press(name) {
    if (mode === 'menu') {
      if (name === 'up' || name === 'left') menuIndex = (menuIndex + MENU.length - 1) % MENU.length;
      else if (name === 'down' || name === 'right') menuIndex = (menuIndex + 1) % MENU.length;
      else if (name === 'gas' || name === 'ok') chooseMenu();
    } else if (mode === 'records') {
      if (name === 'gas' || name === 'ok' || name === 'brake') mode = 'menu';
    } else if (mode === 'paused') {
      if (name === 'up' || name === 'left') pauseIndex = (pauseIndex + PAUSE.length - 1) % PAUSE.length;
      else if (name === 'down' || name === 'right') pauseIndex = (pauseIndex + 1) % PAUSE.length;
      else if (name === 'gas' || name === 'ok') choosePause();
    } else if (mode === 'final') {
      if (name === 'gas' || name === 'ok') startRace();
    }
  }
  function setInput(name, down) {
    if (name === 'jump') name = 'gas';
    if (down && !input[name]) press(name);
    if (name in input) input[name] = down;
    if (name === 'ok' && down) press('ok');
    if (name === 'up' && down) press('up');
    if (name === 'down' && down) press('down');
  }

  const findSegment = z => segments[Math.floor(z / SEG) % segments.length];
  function update(dtRaw) {
    const dt = clamp(dtRaw, 0, 0.05);
    time += dt;
    if (mode === 'idle' || mode === 'menu' || mode === 'records') {
      attract = (attract + dt * (reduced ? 900 : 2600)) % trackLength;
      return;
    }
    if (mode === 'countdown') {
      const before = Math.ceil(countdown);
      countdown -= dt;
      if (Math.ceil(countdown) !== before && countdown > 0) beep(440, 0.1);
      if (countdown <= 0) { mode = 'racing'; beep(880, 0.25); }
      engineSound();
      return;
    }
    if (mode !== 'racing') { engineSound(); return; }
    raceTime += dt;
    const playerSegment = findSegment(position + PLAYER_Z);
    const speedPct = speed / MAX_SPEED;
    const dx = dt * 1.5 * speedPct;
    const startPosition = position;
    steer = lerp(steer, (input.right ? 1 : 0) - (input.left ? 1 : 0), Math.min(1, dt * 7));
    playerX += dx * steer;
    playerX -= dx * speedPct * playerSegment.curve * 0.07; // centrifuge très douce, aide au virage
    if (!input.left && !input.right) playerX -= playerX * dt * 0.5; // aide : retour doux vers le centre
    // Avance automatique : pas besoin de tenir GAS sur mobile, GAS = turbo.
    const target = input.brake ? 2600 : input.gas ? MAX_SPEED : 6100;
    speed += clamp(target - speed, -5200 * dt, 1900 * dt);
    if (Math.abs(playerX) > 0.98 && speed > 4200) speed -= 2600 * dt; // vibreurs : léger ralentissement
    playerX = clamp(playerX, -1.3, 1.3);
    speed = clamp(speed, 0, MAX_SPEED);
    position += speed * dt;
    // Étoiles + checkpoints traversés
    const from = Math.floor((startPosition + PLAYER_Z) / SEG);
    const to = Math.floor((position + PLAYER_Z) / SEG);
    for (let i = from + 1; i <= to && i < segments.length; i++) {
      const seg = segments[i];
      if (seg.star && !seg.star.got && overlap(playerX, 0.55, seg.star.lane, 0.55, 1)) {
        seg.star.got = true; starsGot++; beep(1320, 0.08);
      }
      if (seg.checkpoint >= 0 && seg.checkpoint === cpGot) {
        cpGot++;
        const cp = CHECKPOINTS[seg.checkpoint];
        banner = { title: cp.title, line: cp.line, until: time + 3.2 };
        announce(`${cp.title}. ${cp.line}`);
        beep(880, 0.12); beep(1174, 0.16, 0.12);
      }
    }
    if (position + PLAYER_Z >= trackLength - SEG * 4) { position = trackLength - PLAYER_Z - SEG * 4; finish(false); }
    engineSound();
  }

  // ---------- Dessin ----------
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath(); ctx.fill();
  }
  function star(ctx, x, y, r, color = '#ffd23f') {
    ctx.save(); ctx.fillStyle = color; ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function project(p, cameraX, cameraY, cameraZ) {
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = (p.world.y || 0) - cameraY;
    p.camera.z = (p.world.z || 0) - cameraZ;
    p.screen.scale = CAM_D / Math.max(1, p.camera.z);
    p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
    p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
    p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
  }
  function sky(ctx, pos) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#050b2e'); g.addColorStop(0.45, '#0a1c52'); g.addColorStop(0.62, '#123a6e'); g.addColorStop(1, '#07182b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) {
      const x = (i * 173 + 31) % W, y = (i * 67 + 13) % 150;
      ctx.globalAlpha = 0.3 + (i % 4) * 0.18;
      ctx.fillRect(x, y, i % 6 === 0 ? 2.4 : 1.4, i % 6 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
    // Lune + skyline + colline, parallaxe lente selon la position
    ctx.fillStyle = '#f6ead2'; ctx.beginPath(); ctx.arc(628, 52, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#0a1c52'; ctx.beginPath(); ctx.arc(640, 46, 19, 0, 7); ctx.fill();
    const off = -(pos * 0.004 % 120);
    ctx.fillStyle = '#0d2450';
    ctx.beginPath(); ctx.moveTo(0, 196);
    for (let x = -120; x <= W + 120; x += 60) ctx.lineTo(x + off, 168 - ((x * 37) % 44 + 44) % 44);
    ctx.lineTo(W, 196); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#081737';
    for (let i = 0; i < 16; i++) {
      const bw = 34 + (i * 29) % 40, bh = 34 + (i * 53) % 78;
      const x = ((i * 83 - pos * 0.01) % (W + 120) + W + 120) % (W + 120) - 60;
      ctx.fillRect(x, 198 - bh, bw, bh);
      ctx.fillStyle = 'rgba(255,210,120,.75)';
      for (let wy = 0; wy < bh - 12; wy += 13) for (let wx = 5; wx < bw - 6; wx += 11)
        if ((i + wx + wy) % 3 === 0) ctx.fillRect(x + wx, 198 - bh + 7 + wy, 4, 5);
      ctx.fillStyle = '#081737';
    }
  }
  function drawSprite(ctx, seg, sprite) {
    const scale = seg.p1.screen.scale;
    const roadX = seg.p1.screen.x, roadY = seg.p1.screen.y, roadW = seg.p1.screen.w;
    if (roadY < 120 || scale <= 0) return;
    const destX = roadX + sprite.side * (roadW * 1.55);
    const s = scale * W / 2; // facteur d'échelle écran
    if (sprite.type === 'lamp') {
      const h = clamp(5200 * s, 0, 150); if (h < 4) return;
      ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = Math.max(1, h * 0.03);
      ctx.beginPath(); ctx.moveTo(destX, roadY); ctx.lineTo(destX, roadY - h);
      ctx.lineTo(destX - sprite.side * h * 0.28, roadY - h); ctx.stroke();
      const gx = destX - sprite.side * h * 0.28;
      const glow = ctx.createRadialGradient(gx, roadY - h, 0, gx, roadY - h, h * 0.34);
      glow.addColorStop(0, 'rgba(190,230,255,.85)'); glow.addColorStop(1, 'rgba(190,230,255,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(gx, roadY - h, h * 0.34, 0, 7); ctx.fill();
    } else if (sprite.type === 'sign') {
      const w = clamp(5600 * s, 0, 230), h = w * 0.42; if (w < 14) return;
      const x = destX - w / 2, y = roadY - h - clamp(900 * s, 0, 26);
      ctx.fillStyle = '#101a3d'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#19c2d8'; ctx.lineWidth = Math.max(1, w * 0.02); ctx.strokeRect(x, y, w, h);
      if (w > 62) {
        ctx.fillStyle = '#aef3ff'; ctx.textAlign = 'center';
        ctx.font = `900 ${Math.round(w * 0.17)}px Arial`;
        ctx.fillText(sprite.text, destX, y + h * 0.66, w - 8);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = '#26304f'; ctx.fillRect(destX - w * 0.03, y + h, w * 0.06, roadY - y - h);
    } else if (sprite.type === 'stand') {
      const w = clamp(9800 * s, 0, 340), h = w * 0.46; if (w < 24) return;
      const x = destX - w / 2, y = roadY - h;
      ctx.fillStyle = '#16244d'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#1d3170'; ctx.fillRect(x, y, w, h * 0.18);
      for (let row = 0; row < 4; row++) for (let col = 0; col < 14; col++) {
        ctx.fillStyle = ['#ffd9a0', '#aef3ff', '#ffb3c8', '#fff'][(row * 7 + col * 3) % 4];
        ctx.globalAlpha = 0.55;
        ctx.fillRect(x + 6 + col * (w - 12) / 14, y + h * 0.28 + row * h * 0.17, Math.max(1.5, w * 0.018), Math.max(1.5, h * 0.05));
      }
      ctx.globalAlpha = 1;
    } else if (sprite.type === 'palm') {
      const h = clamp(4600 * s, 0, 132); if (h < 6) return;
      ctx.strokeStyle = '#2e7d5b'; ctx.lineWidth = Math.max(1.4, h * 0.045); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(destX, roadY);
      ctx.quadraticCurveTo(destX + sprite.side * h * 0.08, roadY - h * 0.6, destX + sprite.side * h * 0.16, roadY - h);
      ctx.stroke();
      const tx = destX + sprite.side * h * 0.16, ty = roadY - h;
      ctx.lineWidth = Math.max(1.2, h * 0.035);
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (0.08 + i * 0.17);
        ctx.beginPath(); ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + Math.cos(a) * h * 0.34, ty - Math.sin(a) * h * 0.3, tx + Math.cos(a) * h * 0.5, ty - Math.sin(a) * h * 0.12 + h * 0.1);
        ctx.stroke();
      }
    }
  }
  function drawArch(ctx, seg, cpIndex) {
    const { x, y, w } = seg.p1.screen;
    if (w < 46 || y < 130) return;
    const postW = Math.max(3, w * 0.045), archH = w * 0.62;
    ctx.fillStyle = '#e8ecf5';
    ctx.fillRect(x - w - postW / 2, y - archH, postW, archH);
    ctx.fillRect(x + w - postW / 2, y - archH, postW, archH);
    // damier sur les poteaux
    ctx.fillStyle = '#141824';
    const cell = Math.max(3, postW);
    for (let yy = y - archH; yy < y - cell; yy += cell * 2) {
      ctx.fillRect(x - w - postW / 2, yy, postW, cell);
      ctx.fillRect(x + w - postW / 2, yy + cell, postW, cell);
    }
    const bw = w * 2 + postW, bh = clamp(w * 0.2, 12, 54);
    rr(ctx, x - bw / 2, y - archH - bh, bw, bh, 6);
    ctx.fillStyle = '#101a3d'; ctx.fill();
    ctx.strokeStyle = '#19c2d8'; ctx.lineWidth = Math.max(1.5, w * 0.012); ctx.stroke();
    if (bw > 170) {
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(clamp(bh * 0.52, 13, 27))}px Arial`;
      ctx.fillText(CHECKPOINTS[cpIndex].title, x, y - archH - bh * 0.32, bw - 14);
      ctx.textAlign = 'left';
    }
    star(ctx, x, y - archH - bh - clamp(w * 0.07, 6, 20), clamp(w * 0.055, 5, 16));
  }
  function drawRoad(ctx, pos, pX) {
    sky(ctx, pos);
    const baseSegment = findSegment(pos);
    const basePercent = (pos % SEG) / SEG;
    const playerSegment = findSegment(pos + PLAYER_Z);
    const playerPercent = ((pos + PLAYER_Z) % SEG) / SEG;
    const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
    let maxy = H, x = 0, dx = -(baseSegment.curve * 0.58 * basePercent);
    const rendered = [];
    for (let n = 0; n < DRAW; n++) {
      const seg = segments[(baseSegment.index + n) % segments.length];
      const looped = seg.index < baseSegment.index;
      const fog = Math.pow(n / DRAW, 2) * 0.72;
      const clip = maxy;
      project(seg.p1, pX * ROAD_W - x, CAM_H + playerY, pos - (looped ? trackLength : 0));
      project(seg.p2, pX * ROAD_W - x - dx, CAM_H + playerY, pos - (looped ? trackLength : 0));
      x += dx; dx += seg.curve * 0.58;
      seg.clip = clip; seg.fog = fog;
      if (seg.p1.camera.z <= CAM_D || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      const alt = Math.floor(seg.index / 3) % 2;
      const x1 = seg.p1.screen.x, y1 = seg.p1.screen.y, w1 = seg.p1.screen.w;
      const x2 = seg.p2.screen.x, y2 = seg.p2.screen.y, w2 = seg.p2.screen.w;
      ctx.fillStyle = alt ? '#07182b' : '#081d33'; ctx.fillRect(0, y2, W, y1 - y2);
      const r1 = w1 * 1.14, r2 = w2 * 1.14;
      poly(ctx, x1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - r2, y2, alt ? '#d7263d' : '#f2f2f2');
      poly(ctx, x1 + w1, y1, x1 + r1, y1, x2 + r2, y2, x2 + w2, y2, alt ? '#f2f2f2' : '#d7263d');
      poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, alt ? '#2b2f3a' : '#313745');
      // néon de bord de piste
      const e1 = Math.max(1, w1 * 0.018), e2 = Math.max(1, w2 * 0.018);
      poly(ctx, x1 - w1, y1, x1 - w1 + e1, y1, x2 - w2 + e2, y2, x2 - w2, y2, '#19c2d8');
      poly(ctx, x1 + w1 - e1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 - e2, y2, '#ff5d8f');
      if (alt) {
        for (const lane of [-1 / 3, 1 / 3]) {
          const lx1 = x1 + lane * w1, lx2 = x2 + lane * w2, lw1 = Math.max(1, w1 * 0.012), lw2 = Math.max(1, w2 * 0.012);
          poly(ctx, lx1 - lw1, y1, lx1 + lw1, y1, lx2 + lw2, y2, lx2 - lw2, y2, 'rgba(255,255,255,.75)');
        }
      }
      if (fog > 0.03) { ctx.fillStyle = `rgba(10,28,82,${fog})`; ctx.fillRect(0, y2, W, y1 - y2); }
      rendered.push(seg);
      maxy = y1;
    }
    // Décor, étoiles et arches, du fond vers l'avant
    for (let n = rendered.length - 1; n >= 0; n--) {
      const seg = rendered[n];
      for (const sprite of seg.sprites) drawSprite(ctx, seg, sprite);
      if (seg.star && !seg.star.got) {
        const sx = seg.p1.screen.x + seg.star.lane * seg.p1.screen.w;
        const sy = seg.p1.screen.y - clamp(seg.p1.screen.w * 0.16, 4, 44);
        const r = clamp(seg.p1.screen.w * 0.075, 2, 19);
        if (r > 3) star(ctx, sx, sy + (reduced ? 0 : Math.sin(time * 4 + seg.index) * r * 0.18), r);
      }
      if (seg.checkpoint >= 0) drawArch(ctx, seg, seg.checkpoint);
    }
  }
  function drawCar(ctx, cx, cy, scale = 1, tilt = 0, gas = false) {
    if (carSprite) {
      const w = 238 * scale, h = w * 320 / 640;
      const frame = tilt < -0.32 ? 0 : tilt > 0.32 ? 2 : 1;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt * 0.02);
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath(); ctx.ellipse(0, 3 * scale, w * 0.5, 11 * scale, 0, 0, 7); ctx.fill();
      if (gas) {
        const glow = ctx.createRadialGradient(0, -h * 0.22, 0, 0, -h * 0.22, w * 0.26);
        glow.addColorStop(0, 'rgba(255,150,60,.75)'); glow.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -h * 0.22, w * 0.26, 0, 7); ctx.fill();
      }
      ctx.drawImage(carSprite, frame * 640, 0, 640, 320, -w / 2, -h, w, h);
      ctx.restore();
      return;
    }
    const w = 252 * scale, h = 118 * scale;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt * 0.035);
    // ombre + lueur d'échappement
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.ellipse(0, 4 * scale, w * 0.52, 13 * scale, 0, 0, 7); ctx.fill();
    if (gas) {
      const glow = ctx.createRadialGradient(0, -h * 0.18, 0, 0, -h * 0.18, w * 0.3);
      glow.addColorStop(0, 'rgba(255,150,60,.8)'); glow.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -h * 0.18, w * 0.3, 0, 7); ctx.fill();
    }
    // pneus arrière
    ctx.fillStyle = '#101216';
    rr(ctx, -w * 0.5, -h * 0.52, w * 0.19, h * 0.52, 9 * scale); ctx.fill();
    rr(ctx, w * 0.31, -h * 0.52, w * 0.19, h * 0.52, 9 * scale); ctx.fill();
    ctx.fillStyle = '#23262e';
    rr(ctx, -w * 0.47, -h * 0.48, w * 0.13, h * 0.44, 7 * scale); ctx.fill();
    rr(ctx, w * 0.34, -h * 0.48, w * 0.13, h * 0.44, 7 * scale); ctx.fill();
    // diffuseur + carrosserie
    ctx.fillStyle = '#1a1d24'; ctx.fillRect(-w * 0.3, -h * 0.2, w * 0.6, h * 0.2);
    ctx.fillStyle = '#d7263d';
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, 0); ctx.lineTo(-w * 0.2, -h * 0.46); ctx.lineTo(-w * 0.09, -h * 0.62);
    ctx.lineTo(w * 0.09, -h * 0.62); ctx.lineTo(w * 0.2, -h * 0.46); ctx.lineTo(w * 0.3, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(-w * 0.045, -h * 0.62, w * 0.09, h * 0.5);
    // aileron arrière
    ctx.fillStyle = '#141824'; ctx.fillRect(-w * 0.05, -h * 0.86, w * 0.1, h * 0.26);
    rr(ctx, -w * 0.42, -h * 1.0, w * 0.84, h * 0.17, 5 * scale); ctx.fillStyle = '#d7263d'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(19 * scale)}px Arial`;
    ctx.fillText('CYNTHIA', 0, -h * 0.865);
    ctx.textAlign = 'left';
    // halo + casque
    ctx.strokeStyle = '#141824'; ctx.lineWidth = 7 * scale; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -h * 0.66, w * 0.11, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, -h * 0.68, w * 0.075, 0, 7); ctx.fill();
    ctx.fillStyle = '#19c2d8'; ctx.fillRect(-w * 0.075, -h * 0.72, w * 0.15, h * 0.07);
    // feu pluie clignotant
    if (reduced || Math.floor(time * 3) % 2 === 0) {
      ctx.fillStyle = '#ff2b2b'; ctx.beginPath(); ctx.arc(0, -h * 0.3, 6.5 * scale, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  function scanlines(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,.13)';
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.4);
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.42)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }
  function logo(ctx, cx, cy, size = 74) {
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = `italic 900 ${size}px Arial`;
    const g = ctx.createLinearGradient(0, cy - size, 0, cy + 8);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.45, '#ffb703'); g.addColorStop(0.78, '#fb8500'); g.addColorStop(1, '#d7263d');
    ctx.lineWidth = size * 0.14; ctx.strokeStyle = '#1a0b2e'; ctx.lineJoin = 'round';
    ctx.strokeText('CYNTHIA F1', cx, cy);
    ctx.fillStyle = g; ctx.fillText('CYNTHIA F1', cx, cy);
    // damier sous le logo
    const cw = size * 0.24, x0 = cx - cw * 6, y0 = cy + 12;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#f2f2f2' : '#141824';
      ctx.fillRect(x0 + i * cw, y0 + j * cw * 0.62, cw, cw * 0.62);
    }
    ctx.restore(); ctx.textAlign = 'left';
  }
  function menuList(ctx, items, selected, cx, y, gap = 44, size = 27) {
    ctx.save(); ctx.textAlign = 'center'; ctx.font = `900 ${size}px Arial`;
    items.forEach((label, i) => {
      const yy = y + i * gap;
      if (i === selected) {
        rr(ctx, cx - 168, yy - size * 1.02, 336, size * 1.5, 10);
        ctx.fillStyle = 'rgba(215,38,61,.88)'; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.fillStyle = i === selected ? '#fff' : 'rgba(255,255,255,.82)';
      ctx.fillText((i === selected ? '▶ ' : '') + label, cx, yy);
    });
    ctx.restore(); ctx.textAlign = 'left';
  }
  function hud(ctx) {
    ctx.save();
    ctx.font = '900 24px Arial'; ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 6;
    ctx.fillText(`⏱ ${fmtTime(raceTime)}`, 18, 36);
    ctx.textAlign = 'center';
    star(ctx, W / 2 - 44, 28, 13);
    ctx.fillText(`× ${starsGot}`, W / 2 + 2, 37);
    ctx.textAlign = 'right';
    ctx.fillText(`🏁 ${Math.min(cpGot + 1, 4)}/4`, W - 18, 36);
    ctx.font = '900 30px Arial'; ctx.fillStyle = '#aef3ff';
    ctx.fillText(`${Math.round(speed / MAX_SPEED * 320)}`, W - 74, H - 22);
    ctx.font = '900 19px Arial'; ctx.fillStyle = '#fff';
    ctx.fillText('km/h', W - 18, H - 22);
    ctx.textAlign = 'left'; ctx.shadowBlur = 0;
    // progression du tour
    rr(ctx, 18, 48, 210, 10, 5); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fill();
    rr(ctx, 18, 48, Math.max(10, 210 * clamp(position / trackLength, 0, 1)), 10, 5);
    ctx.fillStyle = '#ffb703'; ctx.fill();
    ctx.restore();
  }
  function bannerDraw(ctx) {
    if (!banner || time >= banner.until) return;
    const w = 500, x = (W - w) / 2, y = 62;
    rr(ctx, x, y, w, 72, 14); ctx.fillStyle = 'rgba(8,14,40,.92)'; ctx.fill();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
    star(ctx, x + 42, y + 36, 17);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 27px Arial';
    ctx.fillText(banner.title, W / 2 + 18, y + 32, w - 90);
    ctx.fillStyle = '#fff'; ctx.font = '700 21px Arial';
    ctx.fillText(banner.line, W / 2 + 18, y + 60, w - 90);
    ctx.textAlign = 'left';
  }
  function draw(ctx) {
    if (mode === 'idle' || mode === 'menu' || mode === 'records') {
      drawRoad(ctx, attract, Math.sin(attract * 0.00035) * 0.35);
      drawCar(ctx, W / 2, H - 4, 0.78, Math.sin(attract * 0.00035), true);
      const shade = ctx.createLinearGradient(0, 0, 0, H);
      shade.addColorStop(0, 'rgba(4,6,26,.62)'); shade.addColorStop(0.55, 'rgba(4,6,26,.18)'); shade.addColorStop(1, 'rgba(4,6,26,.45)');
      ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
      logo(ctx, W / 2, 92, 72);
      ctx.textAlign = 'center'; ctx.fillStyle = '#aef3ff'; ctx.font = '900 21px Arial';
      ctx.fillText('BARCELONA · GRAND PRIX', W / 2, 140);
      if (mode === 'records') {
        rr(ctx, W / 2 - 215, 168, 430, 150, 16);
        ctx.fillStyle = 'rgba(8,14,40,.94)'; ctx.fill();
        ctx.strokeStyle = '#19c2d8'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#ffd23f'; ctx.font = '900 30px Arial';
        ctx.fillText('RECORDS', W / 2, 208);
        ctx.fillStyle = '#fff'; ctx.font = '700 24px Arial';
        ctx.fillText(`Meilleur temps : ${fmtTime(records.bestTime)}`, W / 2, 248);
        ctx.fillText(`Étoiles max : ${records.bestStars || 0} / 24`, W / 2, 284);
        ctx.font = '700 20px Arial'; ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fillText('GAS / Entrée : retour', W / 2, 344);
      } else {
        const items = ['START RACE', 'RECORDS', `SOUND ${soundOn ? 'ON' : 'OFF'}`];
        menuList(ctx, items, mode === 'menu' ? menuIndex : 0, W / 2, 198, 43, 28);
        ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.font = '700 20px Arial'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 7;
        ctx.fillText(mode === 'idle' ? 'Assieds-toi devant la télé pour jouer' : '◀ ▶ choisir · GAS valider · en course : avance auto', W / 2, 362);
      }
      ctx.textAlign = 'left';
    } else if (mode === 'final') {
      drawRoad(ctx, Math.max(0, trackLength - SEG * 60), 0);
      ctx.fillStyle = 'rgba(4,6,26,.58)'; ctx.fillRect(0, 0, W, H);
      // damier d'arrivée
      const cw = 26;
      for (let i = 0; i < W / cw; i++) for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#f2f2f2' : '#141824';
        ctx.fillRect(i * cw, j * cw * 0.7, cw, cw * 0.7);
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23f'; ctx.font = '900 44px Arial';
      ctx.fillText(skipped ? 'ARRIVÉE !' : '🏆 ARRIVÉE !', W / 2, 96);
      rr(ctx, W / 2 - 250, 118, 500, 158, 16);
      ctx.fillStyle = 'rgba(8,14,40,.94)'; ctx.fill();
      ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 27px Arial';
      ctx.fillText(`Temps ${fmtTime(finished?.time)} · ★ ${finished?.stars ?? starsGot}/24`, W / 2, 160);
      ctx.font = '700 22px Arial'; ctx.fillStyle = '#aef3ff';
      ctx.fillText(`Meilleur temps : ${fmtTime(records.bestTime)}`, W / 2, 194);
      ctx.fillStyle = '#ffd23f'; ctx.font = '900 27px Arial';
      ctx.fillText('STAGE UX/UI — 6 MOIS', W / 2, 234);
      ctx.fillStyle = '#fff'; ctx.font = '700 22px Arial';
      ctx.fillText('Février 2027 · Paris', W / 2, 264);
      drawCar(ctx, W / 2, H - 4, 0.82, 0, false);
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.font = '700 20px Arial'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 7;
      ctx.fillText('Rejouer ou Contact, juste en dessous ↓', W / 2, 388);
      ctx.textAlign = 'left';
    } else {
      drawRoad(ctx, position, playerX);
      const bounce = reduced ? 0 : Math.sin(time * 31) * (speed / MAX_SPEED) * 2.2;
      const shake = !reduced && Math.abs(playerX) > 1 && speed > 2500 ? Math.sin(time * 47) * 3 : 0;
      drawCar(ctx, W / 2 + shake, H - 6 + bounce, 1, steer, input.gas && mode === 'racing');
      hud(ctx);
      bannerDraw(ctx);
      if (mode === 'countdown') {
        const n = Math.ceil(countdown);
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(4,6,26,.35)'; ctx.fillRect(0, 0, W, H);
        // feux de départ
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < 4 - n ? '#ff2b2b' : '#2a2f3d';
          ctx.beginPath(); ctx.arc(W / 2 - 62 + i * 62, 118, 24, 0, 7); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
        }
        ctx.fillStyle = '#fff'; ctx.font = '900 64px Arial';
        ctx.fillText(String(Math.max(1, n)), W / 2, 232);
        ctx.font = '900 24px Arial'; ctx.fillStyle = '#aef3ff';
        ctx.fillText('BARCELONA · 4 CHECKPOINTS', W / 2, 272);
        ctx.textAlign = 'left';
      }
      if (mode === 'paused') {
        ctx.fillStyle = 'rgba(4,6,26,.72)'; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = '900 44px Arial';
        ctx.fillText('PAUSE', W / 2, 118); ctx.textAlign = 'left';
        menuList(ctx, PAUSE, pauseIndex, W / 2, 190, 50, 29);
      }
    }
    scanlines(ctx);
  }
  return {
    start, replay, skip, stop, setInput, update, draw, escape,
    snapshot: () => ({
      mode, menuIndex, pauseIndex, position: Math.round(position),
      speed: Math.round(speed), playerX: Math.round(playerX * 100) / 100,
      raceTime: Math.round(raceTime * 100) / 100, starsGot, cpGot,
      segments: segments.length, trackLength, soundOn,
      bestTime: records.bestTime ?? null,
    }),
  };
}
