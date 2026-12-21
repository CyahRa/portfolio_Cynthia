// Cynthia F1 — jeu de course rétro caché dans la télé de l'atelier,
// dans l'esprit de vibe2vibe.it (« VT2 — Vibe Turismo 2 ») : menu titre
// START RACE / RECORDS / SOUND, choix de la monoplace, course 3e personne
// vue derrière la voiture, circuit de nuit néon sur le vrai tracé
// Barcelone-Catalunya du modèle de Cynthia, 5 adversaires, HUD chrono / position / LAP / vitesse, 3 tours,
// pause RESUME / RESTART / QUIT, records. Pixel-art, scanlines CRT, très
// peu de texte. Tout est dessiné en code sur le canvas 720×400 de la télé
// (texture 1080×600), monoplace = modèle Ferrari de Cynthia pré-rendu en
// sprite WebP base64, repli dessin code si le sprite ne charge pas.
//
// Contrôles (retours de Cynthia) : AVANCER/GAZ à maintenir, relâcher =
// ralentir jusqu'à l'arrêt, ◀ ▶ direction douce proportionnelle à la
// vitesse, FREIN fort, multi-touch mobile + clavier flèches/WASD.
const W = 720, H = 400;
const SEG = 150;                 // longueur d'un segment (unités monde)
const ROAD_W = 2350;             // demi-largeur de piste
const CAM_H = 1050;
const CAM_D = 0.84;              // profondeur caméra (FOV ~100°)
const PLAYER_Z = CAM_H * CAM_D;
const DRAW = 112;                 // segments dessinés devant
const BEND = 1.15;                // force visuelle des virages (0,44 écrasait le tracé réel)
const MAX_SPEED = 9200; // sensation F1 : pointe élevée, freinage avant les virages serrés
const LAPS = 3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const overlap = (x1, w1, x2, w2, pct = 1) => {
  const h1 = w1 * pct / 2, h2 = w2 * pct / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};

// Découverte discrète de Cynthia : badges en bord de piste, premier tour.
const CHECKPOINTS = [
  { at: 0.20, title: 'MADAGASCAR', line: 'Informatique · Hackathon 1er prix 2022' },
  { at: 0.45, title: 'FREELANCE', line: 'La Réunion · Retailspot · UX/UI' },
  { at: 0.70, title: 'PARIS 8', line: 'Master 2 Humanités numériques' },
  { at: 0.92, title: 'STAGE UX/UI', line: '6 mois · fév. 2027 · Paris' },
];

// Livrées sélectionnables (rotation de teinte du sprite Ferrari de Cynthia).
const CARS = [
  { name: 'ROSSA', hue: 0, color: '#d7263d' },
  { name: 'AZZURRA', hue: 205, color: '#2470d7' },
  { name: 'VERDE', hue: 115, color: '#1d9e57' },
  { name: 'VIOLA', hue: 275, color: '#8b3fd9' },
];
const RIVAL_HUES = [205, 115, 275, 45, 160];

// Tracé RÉEL de Barcelone-Catalunya, ligne centrale extraite du modèle GLB
// fourni par Cynthia (Barcelona-Catalunya_Grand_Prix_2023_layout, 240 points,
// déjà extraite pour Mon Grand Prix). Les segments pseudo-3D sont générés
// depuis ces points : courbure de chaque segment = changement de cap réel
// du tracé, longueurs relatives conservées (rééchantillonnage à pas constant).
// Départ sur la ligne droite des stands (point 230). L'extraction GLB
// donnait un tracé en miroir (sens anti-horaire, virages à gauche dominants) :
// x est retourné pour retrouver le vrai sens de course de Barcelone-Catalunya
// (horaire, T1-T3-T4 à droite, épingle T5 à gauche, T10 à gauche, final à droite),
// mini-carte et circuit conduit synchronisés sur ce même tracé.
const BARCELONA_RAW = [[450.4,92.4],[440.5,94.3],[430.7,96.4],[420.9,98.9],[411.1,101.1],[401.3,103.5],[391.4,105.5],[381.6,107.6],[371.8,110],[363.6,115.1],[353.7,115.6],[343.8,117],[333.9,117.1],[324.1,119],[314.3,121.2],[304.4,123],[294.6,124.9],[284.8,126.8],[274.9,128.9],[265.1,130.7],[255.3,132.9],[245.4,134.7],[235.6,136.7],[225.8,138.9],[216,141.1],[208.4,146.1],[202.4,144.5],[193,146.8],[184.7,150.8],[178.3,153.9],[179.5,163.7],[181.8,173.5],[173.6,176.8],[170.8,172.2],[166.8,162.9],[161.5,154.3],[152.6,156.7],[142.7,157.7],[132.9,159.9],[123,162.1],[113.2,164.7],[105.7,171.1],[103.3,181.1],[103.8,191],[106.3,200.8],[106.1,210.7],[97.3,211.5],[97.5,220.7],[91.7,228.8],[84.2,235.4],[75.8,241.1],[67.8,247.1],[59.8,252.5],[52.3,259],[45.9,266.5],[41,275.5],[37.7,285.5],[36.2,295.5],[36.7,305.4],[38.7,315.2],[42.9,324.8],[48.4,333.4],[55.1,340.7],[62.7,347.2],[71.1,352.6],[80.6,356.9],[90.7,360.2],[100.7,362.2],[110.7,363.7],[120.6,364.5],[130.5,364],[140.4,363],[150.2,361.2],[160,358.7],[169.8,356.8],[179.7,354.7],[189.5,352.2],[199.3,349.9],[209.1,347.9],[218.9,345.6],[228.8,343.5],[238.6,341.2],[248.4,338.9],[258.2,336.8],[265.4,330.7],[272.2,323.6],[276.2,314.2],[276.8,304.3],[273.7,294.5],[268.3,285.7],[260.8,279.2],[252.1,274.1],[242.3,270.5],[232.3,269],[222.4,269],[212.6,270.8],[202.7,273],[192.9,275.5],[183.3,278.1],[174.4,280.8],[164.5,281.8],[154.7,284],[144.9,286.1],[135.1,288.6],[125.2,289.2],[116,285],[111,276.3],[111.8,266.4],[117.3,258],[124.2,250.8],[131,243.7],[137.7,236.4],[144.4,229],[151.7,222.3],[158.4,215.1],[165.5,208],[172.1,201],[180.2,196.7],[188.9,191.2],[197.7,188.6],[204.9,183.5],[214.4,182.2],[224.2,180],[234,177.6],[243.8,175.4],[253.7,173.2],[263.6,172.9],[272.7,177.2],[278.3,185.4],[280.8,195.2],[283,205],[287.6,214.6],[293.8,222.5],[301,229.4],[308.3,236],[315.6,242.7],[323,249.3],[330.5,255.8],[337.6,262.7],[344.8,269.6],[352.3,276],[359.5,282.8],[367.9,288.3],[377.7,291.8],[387.7,293.3],[397.5,292.1],[407,288.4],[415.1,283.8],[423.8,278.5],[430.4,271.2],[438.1,268.6],[447.7,266.5],[457.2,261.7],[466.7,257],[475.3,251.5],[481.8,244],[485.6,234],[487.3,224],[490.4,218.2],[495.7,209.6],[502.4,202.3],[509.5,195.4],[516.6,188.5],[523.6,182.2],[530.7,175.3],[536.9,167.6],[545.3,162.4],[552.5,155.5],[559.7,148.8],[566.9,141.9],[574.3,135.2],[577.2,126.5],[584.3,119.5],[591.5,112.7],[598.7,105.9],[608.1,104.5],[617.3,108.7],[624.2,115.8],[628.5,124.5],[629.3,134.4],[627.7,144.4],[624.4,154.4],[620.5,164.2],[615,172.6],[607.6,179.3],[599.4,185.2],[590.1,189.7],[581.2,193.1],[575,200.9],[572.6,210.9],[572.7,220.9],[576.8,230.4],[583.9,237.3],[593.5,241.6],[603.4,242.4],[613,239.2],[622,234.1],[630.8,228.6],[639.7,223.4],[648.4,217.9],[657.2,212.5],[666.1,207.3],[674.9,201.9],[681.2,194.2],[681.2,185.9],[676,177.1],[674.4,167.3],[672.3,158.7],[669.9,150.1],[663.2,142.6],[664.5,132.7],[660.9,124],[662.6,114.4],[671,108.9],[677,101.7],[677.3,91.8],[673.6,82.7],[668.8,73.2],[662.9,65],[655.2,58.7],[646,54.1],[635.9,51.7],[626,51.8],[616.2,53.7],[606.4,55.8],[596.6,58.3],[586.7,60.5],[576.9,62.6],[567.1,64.8],[557.3,67],[547.5,69.4],[537.6,71.5],[527.8,73.8],[518,76.5],[509.4,80.9],[499.4,81],[489.6,83.2],[479.8,85.3],[470,87.6],[460.2,89.9]];
const TRACK_POINTS = BARCELONA_RAW.slice(230).concat(BARCELONA_RAW.slice(0, 230)).map(([x, y]) => [720 - x, y]);

function buildTrack() {
  // Lissage doux de la ligne centrale (bruit du squelette du modèle).
  let pts = TRACK_POINTS.map(([x, y]) => ({ x, y }));
  for (let pass = 0; pass < 2; pass++) {
    pts = pts.map((p, i) => {
      const b = pts[(i + pts.length - 1) % pts.length], c = pts[(i + 1) % pts.length];
      return { x: (b.x + 2 * p.x + c.x) / 4, y: (b.y + 2 * p.y + c.y) / 4 };
    });
  }
  // Rééchantillonnage à pas constant : 960 segments, longueurs relatives réelles.
  const N = 960;
  const cum = [0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    cum.push(cum[i] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const totalLen = cum[cum.length - 1];
  const samples = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const target = i / N * totalLen;
    while (j < pts.length - 1 && cum[j + 1] < target) j++;
    const a = pts[j % pts.length], b = pts[(j + 1) % pts.length];
    const segLen = Math.max(0.0001, cum[j + 1] - cum[j]);
    const t = clamp((target - cum[j]) / segLen, 0, 1);
    samples.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
  }
  // Cap lissé puis courbure = changement de cap par segment (degrés),
  // échelle calibrée pour la pseudo-3D : épingle ~3, virage moyen ~1, droite ~0.
  // Profil relatif et enchaînement des virages = ceux du tracé source.
  const headings = samples.map((p, i) => {
    const a = samples[(i + N - 6) % N], b = samples[(i + 6) % N];
    return Math.atan2(b.y - a.y, b.x - a.x);
  });
  // Pas de clamp ici : il tronquait les épingles et faussait le total de
  // cap (-385° au lieu de -360°), la reconstruction du tracé divergeait.
  // Le plafond de courbure n'est appliqué que dans la physique.
  let curves = headings.map((h, i) => {
    let d = headings[(i + 1) % N] - h;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d * 180 / Math.PI * 0.62;
  });
  curves = curves.map((c, i) => {
    let sum = 0;
    for (let k = -5; k <= 5; k++) sum += curves[(i + k + N) % N] * (6 - Math.abs(k));
    return sum / 36;
  });
  // Total de cap exactement un tour complet, comme le tracé source.
  const curveSum = curves.reduce((a, c) => a + c, 0);
  curves = curves.map(c => c * 360 * 0.62 / curveSum);
  const segments = curves.map((curve, n) => ({
    index: n, curve, sprites: [], star: null, checkpoint: -1,
    map: samples[n],
    p1: { world: { y: 0, z: n * SEG }, camera: {}, screen: {} },
    p2: { world: { y: 0, z: (n + 1) * SEG }, camera: {}, screen: {} },
  }));
  const total = segments.length;
  const lanes = [-0.55, 0, 0.55, -0.3, 0.3];
  for (let i = 0; i < 18; i++) {
    segments[Math.floor((i + 0.5) / 18 * total)].star = { lane: lanes[i % lanes.length], got: false };
  }
  CHECKPOINTS.forEach((cp, i) => {
    segments[Math.floor(cp.at * total)].checkpoint = i;
  });
  const signs = ['BARCELONA', 'CYNTHIA', 'F1', 'UX/UI', 'PARIS 8', 'FIGMA', 'REACT', 'STAGE'];
  for (let i = 16; i < total; i += 34) {
    segments[i].sprites.push({ type: 'lamp', side: i % 68 < 34 ? -1 : 1 });
  }
  for (let i = 40; i < total; i += 110) {
    segments[i].sprites.push({ type: 'sign', side: (i / 110) % 2 ? -1 : 1, text: signs[Math.floor(i / 110) % signs.length] });
  }
  for (let i = 70; i < total; i += 190) {
    segments[i].sprites.push({ type: 'stand', side: (i / 190) % 2 ? 1 : -1 });
  }
  for (let i = 30; i < total; i += 80) {
    segments[i].sprites.push({ type: 'palm', side: (i / 80) % 2 ? 1 : -1 });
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
    try { return JSON.parse(store?.getItem('cynthia-f1-records-v2') || 'null') || {}; } catch { return {}; }
  };
  let records = loadRecords();
  let soundOn = false, carIndex = 0;
  try {
    soundOn = store?.getItem('cynthia-f1-sound') === 'on';
    carIndex = clamp(parseInt(store?.getItem('cynthia-f1-car') || '0', 10) || 0, 0, CARS.length - 1);
  } catch { /* ignore */ }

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

  let mode = 'idle'; // idle | menu | car | records | countdown | racing | paused | final
  let menuIndex = 0, pauseIndex = 0;
  let position = 0, playerX = 0, speed = 0, steer = 0;
  let raceTime = 0, lapStart = 0, lapTimes = [], countdown = 0;
  let starsGot = 0, cpGot = 0, banner = null, time = 0, attract = 0;
  let finished = null, skipped = false, rivals = [];
  const input = { left: false, right: false, gas: false, brake: false };
  const playerDist = () => position + PLAYER_Z;
  const lap = () => clamp(Math.floor(playerDist() / trackLength) + 1, 1, LAPS);
  const racePosition = () => 1 + rivals.filter(r => r.dist > playerDist()).length;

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
    raceTime = 0; lapStart = 0; lapTimes = []; starsGot = 0; cpGot = 0;
    banner = null; skipped = false; finished = null;
    for (const s of segments) if (s.star) s.star.got = false;
    // 5 adversaires devant sur la grille, vitesses variées mais dépassables.
    rivals = RIVAL_HUES.map((hue, i) => ({
      hue,
      dist: PLAYER_Z + 900 + i * 950,
      lane: [-0.45, 0.4, -0.15, 0.55, -0.55][i],
      baseSpeed: 5900 + i * 220,
      speed: 0,
      wobble: i * 1.7,
    }));
  }
  resetRace();
  function start() {
    mode = 'menu'; menuIndex = 0; resetRace();
    announce('Cynthia F1. Menu : Start Race, Records, Sound. Flèches ou boutons ◀ ▶ pour choisir, AVANCER ou Entrée pour valider.');
  }
  function startRace() {
    resetRace(); mode = 'countdown'; countdown = 2.4; onPlay();
    ensureAudio(); beep(440, 0.12);
    announce('Grand Prix de Barcelone, 3 tours, 5 adversaires. Maintiens AVANCER pour rouler, relâche pour ralentir, ◀ ▶ pour diriger, FREIN dans les virages.');
  }
  function replay() { startRace(); }
  function finish(wasSkipped = false) {
    mode = 'final'; skipped = wasSkipped;
    const pos = racePosition();
    finished = { time: raceTime, stars: starsGot, position: pos, bestLap: lapTimes.length ? Math.min(...lapTimes) : null };
    if (!wasSkipped && raceTime > 0) {
      records = {
        bestTime: records.bestTime == null || raceTime < records.bestTime ? raceTime : records.bestTime,
        bestPosition: records.bestPosition == null || pos < records.bestPosition ? pos : records.bestPosition,
        bestLap: finished.bestLap != null && (records.bestLap == null || finished.bestLap < records.bestLap) ? finished.bestLap : (records.bestLap ?? null),
        races: (records.races || 0) + 1,
      };
      try { store?.setItem('cynthia-f1-records-v2', JSON.stringify(records)); } catch { /* ignore */ }
      beep(880, 0.14); beep(1174, 0.14, 0.14); beep(1568, 0.22, 0.28);
    }
    input.left = input.right = input.gas = input.brake = false;
    engineSound();
    announce(`Arrivée ! Position ${pos} sur 6, temps ${fmtTime(raceTime)}. Cynthia cherche un stage UX/UI de 6 mois à Paris, début février 2027. cynthiarakotoarison98@gmail.com`);
    onFinal();
  }
  function skip() { if (mode !== 'final' && mode !== 'idle') finish(true); }
  function stop() { mode = 'idle'; input.left = input.right = input.gas = input.brake = false; engineSound(); }

  const MENU = ['START RACE', 'RECORDS', 'SOUND'];
  const PAUSE = ['RESUME', 'RESTART', 'QUIT'];
  function chooseMenu() {
    if (menuIndex === 0) {
      mode = 'car';
      announce(`Choisis ta monoplace : ${CARS[carIndex].name}, ${carIndex + 1} sur ${CARS.length}. ◀ ▶ pour changer, AVANCER pour partir.`);
    } else if (menuIndex === 1) {
      mode = 'records';
      announce(`Records. Meilleur temps ${fmtTime(records.bestTime)}, meilleure position ${records.bestPosition ?? '—'} sur 6.`);
    } else {
      soundOn = !soundOn;
      try { store?.setItem('cynthia-f1-sound', soundOn ? 'on' : 'off'); } catch { /* ignore */ }
      if (soundOn) { ensureAudio(); beep(880, 0.1); } else engineSound();
      announce(soundOn ? 'Son activé.' : 'Son coupé.');
    }
  }
  function choosePause() {
    if (pauseIndex === 0) mode = 'racing';
    else if (pauseIndex === 1) startRace();
    else { mode = 'menu'; menuIndex = 0; resetRace(); engineSound(); }
  }
  function escape() {
    if (mode === 'racing' || mode === 'countdown') {
      mode = 'paused'; pauseIndex = 0;
      input.left = input.right = input.gas = input.brake = false;
      engineSound(); return true;
    }
    if (mode === 'paused') { mode = 'racing'; return true; }
    if (mode === 'records' || mode === 'car') { mode = 'menu'; return true; }
    return false; // menu / final / idle : Échap = se relever
  }
  function press(name) {
    if (mode === 'menu') {
      if (name === 'up' || name === 'left') menuIndex = (menuIndex + MENU.length - 1) % MENU.length;
      else if (name === 'down' || name === 'right') menuIndex = (menuIndex + 1) % MENU.length;
      else if (name === 'gas' || name === 'ok') chooseMenu();
    } else if (mode === 'car') {
      if (name === 'left') carIndex = (carIndex + CARS.length - 1) % CARS.length;
      else if (name === 'right') carIndex = (carIndex + 1) % CARS.length;
      else if (name === 'gas' || name === 'ok') {
        try { store?.setItem('cynthia-f1-car', String(carIndex)); } catch { /* ignore */ }
        startRace();
      } else if (name === 'brake') mode = 'menu';
      if (name === 'left' || name === 'right') announce(`Monoplace ${CARS[carIndex].name}, ${carIndex + 1} sur ${CARS.length}.`);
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
    if (name in input) {
      if (down && !input[name]) press(name);
      input[name] = down;
    } else if (down && (name === 'ok' || name === 'up' || name === 'down')) {
      press(name);
    }
  }
  // Tap direct sur l'écran télé (menus), coordonnées canvas 720×400.
  function pointer(x, y, phase) {
    if (phase !== 'down') return false;
    if (mode === 'menu') {
      for (let i = 0; i < MENU.length; i++) {
        if (Math.abs(x - (W / 2 + 46)) < 190 && Math.abs(y - (198 + i * 43 - 14)) < 24) {
          if (menuIndex === i) chooseMenu(); else menuIndex = i;
          return true;
        }
      }
      return false;
    }
    if (mode === 'car') {
      if (x < 150) { press('left'); return true; }
      if (x > W - 150) { press('right'); return true; }
      press('gas'); return true;
    }
    if (mode === 'records') { mode = 'menu'; return true; }
    if (mode === 'paused') {
      for (let i = 0; i < PAUSE.length; i++) {
        if (Math.abs(x - W / 2) < 190 && Math.abs(y - (190 + i * 50 - 15)) < 26) {
          if (pauseIndex === i) choosePause(); else pauseIndex = i;
          return true;
        }
      }
      return false;
    }
    return false;
  }

  const findSegment = z => segments[Math.floor(z / SEG) % segments.length];
  function updateRivals(dt) {
    for (const r of rivals) {
      const seg = findSegment(r.dist);
      // Ralentit dans les virages, léger rattrapage élastique pour rester en vue.
      const gap = r.dist - playerDist();
      const rubber = clamp(-gap * 0.012, -750, 520); // devant : il lève un peu ; derrière : il pousse
      const target = Math.min(r.baseSpeed, MAX_SPEED * Math.sqrt(0.85 / Math.max(0.3, Math.min(3.4, Math.abs(seg.curve))))) + rubber;
      r.speed += clamp(target - r.speed, -5200 * dt, 2600 * dt);
      r.dist += r.speed * dt;
      r.lane = clamp(r.lane + Math.sin(time * 0.45 + r.wobble) * dt * 0.07, -0.58, 0.58);
    }
  }
  function update(dtRaw) {
    const dt = clamp(dtRaw, 0, 0.05);
    time += dt;
    if (mode === 'idle' || mode === 'menu' || mode === 'records' || mode === 'car') {
      attract = (attract + dt * (reduced ? 900 : 2600)) % trackLength;
      return;
    }
    if (mode === 'countdown') {
      const before = Math.ceil(countdown);
      countdown -= dt;
      if (Math.ceil(countdown) !== before && countdown > 0) beep(440, 0.1);
      if (countdown <= 0) { mode = 'racing'; lapStart = 0; beep(880, 0.25); }
      engineSound();
      return;
    }
    if (mode !== 'racing') { engineSound(); return; }
    raceTime += dt;
    const playerSegment = findSegment(playerDist());
    const speedPct = speed / MAX_SPEED;
    const startDist = playerDist();
    const startLap = lap();

    // Direction douce et prévisible, proportionnelle à la vitesse :
    // pas de pivot à l'arrêt, pas d'éjection, trajectoire en arc.
    steer = lerp(steer, (input.right ? 1 : 0) - (input.left ? 1 : 0), Math.min(1, dt * 8));
    const effCurve = clamp(playerSegment.curve, -3.4, 3.4);
    const loadNow = speedPct * speedPct * Math.abs(effCurve);
    const understeer = 1 / (1 + Math.max(0, loadNow - 0.75) * 2.2);
    const dx = dt * 1.65 * Math.pow(speedPct, 0.6);
    playerX += dx * steer * understeer;
    playerX -= dx * speedPct * effCurve * 0.09; // poussée du virage, douce
    if (!input.left && !input.right && Math.abs(playerX) > 1) playerX -= playerX * dt * 0.5; // aide retour piste

    // AVANCER à maintenir, accélération franche ; relâcher = décélération
    // naturelle jusqu'à l'arrêt complet. Frein fort et efficace.
    if (input.brake) speed -= 6800 * dt;
    else if (input.gas) speed += 3400 * dt * (1 - speedPct * 0.42);
    else speed -= (1450 + speed * 0.16) * dt;
    // Adhérence : trop vite dans un virage serré = la voiture pousse vers
    // l'extérieur et perd de la vitesse. Freiner avant = virage propre.
    const load = speedPct * speedPct * Math.abs(effCurve);
    if (load > 0.75) {
      const excess = load - 0.75;
      speed -= excess * 5200 * dt;
      playerX -= Math.sign(effCurve) * excess * dt * 3.1;
    }
    if (Math.abs(playerX) > 1.05 && speed > 3000) speed -= (speed - 3000) * 2.8 * dt; // hors piste : ralenti net mais récupérable
    playerX = clamp(playerX, -1.4, 1.4);
    speed = clamp(speed, 0, MAX_SPEED);
    position += speed * dt;

    updateRivals(dt);
    // Contact doux avec un adversaire : on ralentit, on est repoussé, pas de crash.
    for (const r of rivals) {
      const gap = r.dist - playerDist();
      if (gap > -160 && gap < 300 && Math.abs(playerX - r.lane) < 0.44 && speed > r.speed) {
        speed = Math.max(r.speed * 0.97, speed - 1800 * dt);
        playerX += (playerX >= r.lane ? 1 : -1) * dt * 0.4; r.lane = clamp(r.lane - (playerX >= r.lane ? 1 : -1) * dt * 0.25, -0.62, 0.62);
        if (!r.bumped || time - r.bumped > 0.8) { r.bumped = time; beep(196, 0.1); }
      }
    }

    // Étoiles + badges traversés (badges : premier tour seulement)
    const from = Math.floor(startDist / SEG), to = Math.floor(playerDist() / SEG);
    for (let i = from + 1; i <= to; i++) {
      const seg = segments[i % segments.length];
      if (seg.star && !seg.star.got && overlap(playerX, 0.55, seg.star.lane, 0.55, 1)) {
        seg.star.got = true; starsGot++; beep(1320, 0.08);
      }
      if (startLap === 1 && seg.checkpoint >= 0 && seg.checkpoint === cpGot) {
        cpGot++;
        const cp = CHECKPOINTS[seg.checkpoint];
        banner = { title: cp.title, line: cp.line, until: time + 3.2 };
        announce(`${cp.title}. ${cp.line}`);
        beep(880, 0.12); beep(1174, 0.16, 0.12);
      }
    }
    // Tours
    if (lap() > startLap || playerDist() >= LAPS * trackLength) {
      lapTimes.push(raceTime - lapStart);
      lapStart = raceTime;
      for (const s of segments) if (s.star) s.star.got = false;
      if (playerDist() >= LAPS * trackLength) { finish(false); engineSound(); return; }
      banner = {
        title: lap() === LAPS ? 'FINAL LAP' : `LAP ${lap()}/${LAPS}`,
        line: `Tour précédent : ${fmtTime(lapTimes[lapTimes.length - 1])}`,
        until: time + 2.6,
      };
      announce(banner.title);
      beep(880, 0.12);
    }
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
    const s = scale * W / 2;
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
  function drawRoad(ctx, pos, pX, showRivals = false) {
    sky(ctx, pos);
    const baseSegment = findSegment(pos);
    const basePercent = (pos % SEG) / SEG;
    const playerSegment = findSegment(pos + PLAYER_Z);
    const playerPercent = ((pos + PLAYER_Z) % SEG) / SEG;
    const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
    let maxy = H, x = 0, dx = -(baseSegment.curve * BEND * basePercent);
    const rendered = [];
    for (let n = 0; n < DRAW; n++) {
      const seg = segments[(baseSegment.index + n) % segments.length];
      const looped = seg.index < baseSegment.index;
      const fog = Math.pow(n / DRAW, 2) * 0.72;
      const clip = maxy;
      project(seg.p1, pX * ROAD_W - x, CAM_H + playerY, pos - (looped ? trackLength : 0));
      project(seg.p2, pX * ROAD_W - x - dx, CAM_H + playerY, pos - (looped ? trackLength : 0));
      x += dx; dx += seg.curve * BEND;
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
      const e1 = Math.max(1, w1 * 0.018), e2 = Math.max(1, w2 * 0.018);
      poly(ctx, x1 - w1, y1, x1 - w1 + e1, y1, x2 - w2 + e2, y2, x2 - w2, y2, '#19c2d8');
      poly(ctx, x1 + w1 - e1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 - e2, y2, '#ff5d8f');
      if (alt) {
        for (const lane of [-1 / 3, 1 / 3]) {
          const lx1 = x1 + lane * w1, lx2 = x2 + lane * w2, lw1 = Math.max(1, w1 * 0.012), lw2 = Math.max(1, w2 * 0.012);
          poly(ctx, lx1 - lw1, y1, lx1 + lw1, y1, lx2 + lw2, y2, lx2 - lw2, y2, 'rgba(255,255,255,.75)');
        }
      }
      // Ligne de départ en damier
      if (seg.index === 0) {
        const cell = w1 / 6;
        for (let i = 0; i < 12; i++) {
          ctx.fillStyle = i % 2 ? '#f2f2f2' : '#141824';
          ctx.fillRect(x1 - w1 + i * cell, y2, cell, Math.max(2, y1 - y2));
        }
      }
      if (fog > 0.03) { ctx.fillStyle = `rgba(10,28,82,${fog})`; ctx.fillRect(0, y2, W, y1 - y2); }
      rendered.push(seg);
      maxy = y1;
    }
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
      if (showRivals) {
        for (const r of rivals) {
          if (Math.floor(r.dist / SEG) % segments.length !== seg.index) continue;
          const gap = r.dist - playerDist();
          if (gap < -200 || gap > DRAW * SEG) continue;
          const w = seg.p1.screen.w;
          if (w < 26) continue;
          const cx = seg.p1.screen.x + r.lane * w;
          const carW = clamp(w * 0.36, 16, 250);
          drawCar(ctx, cx, seg.p1.screen.y + 2, carW / 238, 0, false, r.hue);
        }
      }
    }
  }
  function drawCar(ctx, cx, cy, scale = 1, tilt = 0, gas = false, hue = 0) {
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
      try { ctx.filter = hue ? `hue-rotate(${hue}deg)` : 'none'; } catch { /* filtre non supporté */ }
      ctx.drawImage(carSprite, frame * 640, 0, 640, 320, -w / 2, -h, w, h);
      try { ctx.filter = 'none'; } catch { /* ignore */ }
      ctx.restore();
      return;
    }
    const body = (CARS.find(c => c.hue === hue) || {}).color || '#d7263d';
    const w = 252 * scale, h = 118 * scale;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt * 0.035);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.ellipse(0, 4 * scale, w * 0.52, 13 * scale, 0, 0, 7); ctx.fill();
    if (gas) {
      const glow = ctx.createRadialGradient(0, -h * 0.18, 0, 0, -h * 0.18, w * 0.3);
      glow.addColorStop(0, 'rgba(255,150,60,.8)'); glow.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -h * 0.18, w * 0.3, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#101216';
    rr(ctx, -w * 0.5, -h * 0.52, w * 0.19, h * 0.52, 9 * scale); ctx.fill();
    rr(ctx, w * 0.31, -h * 0.52, w * 0.19, h * 0.52, 9 * scale); ctx.fill();
    ctx.fillStyle = '#23262e';
    rr(ctx, -w * 0.47, -h * 0.48, w * 0.13, h * 0.44, 7 * scale); ctx.fill();
    rr(ctx, w * 0.34, -h * 0.48, w * 0.13, h * 0.44, 7 * scale); ctx.fill();
    ctx.fillStyle = '#1a1d24'; ctx.fillRect(-w * 0.3, -h * 0.2, w * 0.6, h * 0.2);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, 0); ctx.lineTo(-w * 0.2, -h * 0.46); ctx.lineTo(-w * 0.09, -h * 0.62);
    ctx.lineTo(w * 0.09, -h * 0.62); ctx.lineTo(w * 0.2, -h * 0.46); ctx.lineTo(w * 0.3, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(-w * 0.045, -h * 0.62, w * 0.09, h * 0.5);
    ctx.fillStyle = '#141824'; ctx.fillRect(-w * 0.05, -h * 0.86, w * 0.1, h * 0.26);
    rr(ctx, -w * 0.42, -h * 1.0, w * 0.84, h * 0.17, 5 * scale); ctx.fillStyle = body; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(19 * scale)}px Arial`;
    ctx.fillText('CYNTHIA', 0, -h * 0.865);
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#141824'; ctx.lineWidth = 7 * scale; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -h * 0.66, w * 0.11, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, -h * 0.68, w * 0.075, 0, 7); ctx.fill();
    ctx.fillStyle = '#19c2d8'; ctx.fillRect(-w * 0.075, -h * 0.72, w * 0.15, h * 0.07);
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

  // Mini-carte du vrai tracé de son modèle, pour le reconnaître.
  function minimap(ctx, x, y, w, h, showCars = false) {
    ctx.save();
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = 'rgba(8,14,40,.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(25,194,216,.8)'; ctx.lineWidth = 1.6; ctx.stroke();
    const sx = v => x + 8 + (v - 30) / 660 * (w - 16);
    const sy = v => y + 8 + (v - 42) / 330 * (h - 16);
    ctx.beginPath();
    TRACK_POINTS.forEach(([px, py], i) => i ? ctx.lineTo(sx(px), sy(py)) : ctx.moveTo(sx(px), sy(py)));
    ctx.closePath();
    ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = Math.max(2.4, w * 0.02); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = '#3a4152'; ctx.lineWidth = Math.max(1.4, w * 0.011); ctx.stroke();
    // ligne de départ
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(sx(TRACK_POINTS[0][0]), sy(TRACK_POINTS[0][1]), 3.2, 0, 7); ctx.fill();
    if (showCars) {
      for (const r of rivals) {
        const seg = findSegment(r.dist);
        ctx.fillStyle = '#aef3ff';
        ctx.beginPath(); ctx.arc(sx(seg.map.x), sy(seg.map.y), 2.6, 0, 7); ctx.fill();
      }
      const seg = findSegment(playerDist());
      ctx.fillStyle = '#ff2b2b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(sx(seg.map.x), sy(seg.map.y), 4, 0, 7); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  function hud(ctx) {
    ctx.save();
    ctx.font = '900 24px Arial'; ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 6;
    ctx.fillText(fmtTime(raceTime), 18, 36);
    ctx.textAlign = 'center';
    ctx.fillText(`LAP ${lap()}/${LAPS}`, W / 2, 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`${racePosition()}/6`, W - 18, 36);
    ctx.font = '900 30px Arial'; ctx.fillStyle = '#aef3ff';
    ctx.fillText(`${Math.round(speed / MAX_SPEED * 340)}`, W - 74, H - 22);
    ctx.font = '900 19px Arial'; ctx.fillStyle = '#fff';
    ctx.fillText('km/h', W - 18, H - 22);
    ctx.textAlign = 'left'; ctx.shadowBlur = 0;
    // progression du tour + étoiles
    rr(ctx, 18, 48, 210, 10, 5); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fill();
    const lapProgress = (playerDist() % trackLength) / trackLength;
    rr(ctx, 18, 48, Math.max(10, 210 * lapProgress), 10, 5);
    ctx.fillStyle = '#ffb703'; ctx.fill();
    minimap(ctx, 16, 66, 148, 82, true);
    star(ctx, 32, H - 30, 12);
    ctx.font = '900 22px Arial'; ctx.fillStyle = '#fff';
    ctx.fillText(`× ${starsGot}`, 50, H - 22);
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
  function footer(ctx, text) {
    ctx.save(); ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.font = '700 19px Arial';
    ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 7;
    ctx.fillText(text, W / 2, 378);
    ctx.restore(); ctx.textAlign = 'left';
  }
  function draw(ctx) {
    if (mode === 'idle' || mode === 'menu' || mode === 'records' || mode === 'car') {
      drawRoad(ctx, attract, Math.sin(attract * 0.00035) * 0.35);
      drawCar(ctx, W / 2, H - 4, 0.78, Math.sin(attract * 0.00035), true, CARS[carIndex].hue);
      const shade = ctx.createLinearGradient(0, 0, 0, H);
      shade.addColorStop(0, 'rgba(4,6,26,.62)'); shade.addColorStop(0.55, 'rgba(4,6,26,.18)'); shade.addColorStop(1, 'rgba(4,6,26,.45)');
      ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
      logo(ctx, W / 2, 88, 70);
      ctx.textAlign = 'center'; ctx.fillStyle = '#aef3ff'; ctx.font = '900 20px Arial';
      ctx.fillText('BARCELONA · GRAND PRIX', W / 2, 136);
      if (mode === 'records') {
        rr(ctx, W / 2 - 225, 158, 450, 168, 16);
        ctx.fillStyle = 'rgba(8,14,40,.94)'; ctx.fill();
        ctx.strokeStyle = '#19c2d8'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#ffd23f'; ctx.font = '900 30px Arial';
        ctx.fillText('RECORDS', W / 2, 198);
        ctx.fillStyle = '#fff'; ctx.font = '700 23px Arial';
        ctx.fillText(`Meilleur temps : ${fmtTime(records.bestTime)}`, W / 2, 238);
        ctx.fillText(`Meilleur tour : ${fmtTime(records.bestLap)}`, W / 2, 272);
        ctx.fillText(`Meilleure position : ${records.bestPosition ?? '—'} / 6`, W / 2, 306);
        footer(ctx, 'ENTER: OK · ESC: BACK');
      } else if (mode === 'car') {
        ctx.fillStyle = '#ffd23f'; ctx.font = '900 30px Arial';
        ctx.fillText(CARS[carIndex].name, W / 2, 196);
        ctx.fillStyle = '#fff'; ctx.font = '700 21px Arial';
        ctx.fillText(`CAR ${carIndex + 1}/${CARS.length}`, W / 2, 228);
        ctx.font = '900 44px Arial'; ctx.fillStyle = '#aef3ff';
        ctx.fillText('◀', 86, 322); ctx.fillText('▶', W - 86, 322);
        drawCar(ctx, W / 2, 356, 1.05, 0, false, CARS[carIndex].hue);
        footer(ctx, '◀ ▶ PICK · AVANCER: START · ESC: BACK');
      } else if (mode === 'idle') {
        if (reduced || Math.floor(time * 1.6) % 2 === 0) {
          ctx.fillStyle = '#fff'; ctx.font = '900 34px Arial';
          ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 8;
          ctx.fillText('PRESS START', W / 2, 240);
          ctx.shadowBlur = 0;
        }
        footer(ctx, 'Assieds-toi devant la télé pour jouer');
      } else {
        minimap(ctx, 22, 196, 168, 94, false);
        ctx.fillStyle = '#aef3ff'; ctx.font = '900 15px Arial'; ctx.textAlign = 'center';
        ctx.fillText('BARCELONA-CATALUNYA', 106, 310);
        ctx.textAlign = 'left';
        menuList(ctx, ['START RACE', 'RECORDS', `SOUND ${soundOn ? 'ON' : 'OFF'}`], menuIndex, W / 2 + 46, 198, 43, 28);
        footer(ctx, 'ARROWS: PICK · ENTER: OK · ESC: BACK');
      }
      ctx.textAlign = 'left';
    } else if (mode === 'final') {
      drawRoad(ctx, Math.max(0, trackLength - SEG * 60), 0);
      ctx.fillStyle = 'rgba(4,6,26,.58)'; ctx.fillRect(0, 0, W, H);
      const cw = 26;
      for (let i = 0; i < W / cw; i++) for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#f2f2f2' : '#141824';
        ctx.fillRect(i * cw, j * cw * 0.7, cw, cw * 0.7);
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23f'; ctx.font = '900 44px Arial';
      ctx.fillText(finished && finished.position === 1 && !skipped ? '🏆 VICTOIRE !' : 'ARRIVÉE !', W / 2, 92);
      rr(ctx, W / 2 - 260, 110, 520, 176, 16);
      ctx.fillStyle = 'rgba(8,14,40,.94)'; ctx.fill();
      ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 28px Arial';
      ctx.fillText(`Position ${finished?.position ?? '—'}/6 · Temps ${fmtTime(finished?.time)}`, W / 2, 152);
      ctx.font = '700 22px Arial'; ctx.fillStyle = '#aef3ff';
      ctx.fillText(`Meilleur tour : ${fmtTime(finished?.bestLap)} · ★ ${finished?.stars ?? starsGot}`, W / 2, 188);
      ctx.fillStyle = '#ffd23f'; ctx.font = '900 27px Arial';
      ctx.fillText('STAGE UX/UI — 6 MOIS', W / 2, 230);
      ctx.fillStyle = '#fff'; ctx.font = '700 22px Arial';
      ctx.fillText('Février 2027 · Paris', W / 2, 262);
      drawCar(ctx, W / 2, H - 4, 0.82, 0, false, CARS[carIndex].hue);
      footer(ctx, 'Rejouer ou Contact, juste en dessous ↓');
      ctx.textAlign = 'left';
    } else {
      drawRoad(ctx, position, playerX, true);
      const bounce = reduced ? 0 : Math.sin(time * 31) * (speed / MAX_SPEED) * 2.2;
      const shake = !reduced && Math.abs(playerX) > 1 && speed > 2500 ? Math.sin(time * 47) * 3 : 0;
      drawCar(ctx, W / 2 + shake, H - 6 + bounce, 0.88, steer, input.gas && mode === 'racing', CARS[carIndex].hue);
      hud(ctx);
      bannerDraw(ctx);
      if (mode === 'countdown') {
        const n = Math.ceil(countdown);
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(4,6,26,.35)'; ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < 4 - n ? '#ff2b2b' : '#2a2f3d';
          ctx.beginPath(); ctx.arc(W / 2 - 62 + i * 62, 118, 24, 0, 7); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
        }
        ctx.fillStyle = '#fff'; ctx.font = '900 64px Arial';
        ctx.fillText(String(Math.max(1, n)), W / 2, 232);
        ctx.font = '900 24px Arial'; ctx.fillStyle = '#aef3ff';
        ctx.fillText('BARCELONA · 3 LAPS · 6 CARS', W / 2, 272);
        ctx.font = '700 21px Arial'; ctx.fillStyle = '#fff';
        ctx.fillText('Maintiens AVANCER pour partir !', W / 2, 306);
        minimap(ctx, 22, 262, 150, 84, true);
        ctx.textAlign = 'left';
      }
      if (mode === 'paused') {
        ctx.fillStyle = 'rgba(4,6,26,.72)'; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = '900 44px Arial';
        ctx.fillText('PAUSE', W / 2, 118); ctx.textAlign = 'left';
        menuList(ctx, PAUSE, pauseIndex, W / 2, 190, 50, 29);
        footer(ctx, 'ARROWS: PICK · ENTER: OK · ESC: RESUME');
      }
    }
    scanlines(ctx);
  }
  return {
    start, replay, skip, stop, setInput, update, draw, escape, pointer,
    snapshot: () => ({
      mode, menuIndex, pauseIndex, carIndex,
      position: Math.round(playerDist()), speed: Math.round(speed),
      playerX: Math.round(playerX * 100) / 100,
      raceTime: Math.round(raceTime * 100) / 100,
      lap: lap(), racePosition: racePosition(),
      starsGot, cpGot, segments: segments.length, trackLength, soundOn,
      bestTime: records.bestTime ?? null,
      rivals: rivals.map(r => Math.round(r.dist)),
      curve: Math.round(findSegment(playerDist()).curve * 100) / 100,
      curveAhead: Math.round(findSegment(playerDist() + speed * 0.38).curve * 100) / 100,
    }),
  };
}
