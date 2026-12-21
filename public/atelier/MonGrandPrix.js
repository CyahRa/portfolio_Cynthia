// Mon Grand Prix — jeu de course vu de dessus dans la télé de l'atelier.
// Cahier des charges de Cynthia (21/12/2026) : le joueur dessine son circuit
// au doigt ou à la souris, le tracé est lissé et fermé, course de 3 tours,
// accélération automatique, boutons gauche / droite / frein, sortie de piste
// qui ralentit, fantôme du meilleur tour, circuits et records sauvegardés
// sur l'appareil (localStorage). Interface en français.
// Canvas télé logique 720×400 (texture 1080×600, redraw ~30 fps).
const W = 720, H = 400;
const TRACK_W = 56;                 // largeur de piste
const SAMPLES = 240;                // points du tracé lissé
const LAPS = 3;
const MAX_SPEED = 195;              // px/s sur piste
const OFF_SPEED = 62;               // px/s hors piste
const STORE_KEY = 'mon-grand-prix-v1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const fmt = s => {
  if (s == null || !isFinite(s)) return '--:--.-';
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
};
const angDiff = (a, b) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

// Circuit d'exemple inspiré de Barcelone-Catalunya (touche Cynthia, dans
// « Mes circuits »), dessiné comme une boucle fermée vue de dessus.
function barcelonaPoints() {
  const raw = [
    [120, 300], [300, 312], [470, 306], [585, 282], [625, 238], [600, 196],
    [528, 182], [470, 196], [420, 168], [398, 116], [438, 78], [520, 70],
    [596, 92], [620, 140], [566, 128], [500, 122], [440, 140], [372, 128],
    [322, 88], [246, 76], [176, 96], [140, 150], [168, 202], [128, 248],
  ].map(([x, y]) => ({ x, y }));
  return smoothLoop(raw);
}

function resample(points, step) {
  const out = [points[0]];
  let acc = 0;
  for (let i = 1; i <= points.length; i++) {
    const a = points[i - 1], b = points[i % points.length];
    let d = dist(a, b), from = a;
    while (acc + d >= step && d > 0) {
      const t = (step - acc) / d;
      const p = { x: from.x + (b.x - from.x) * t, y: from.y + (b.y - from.y) * t };
      out.push(p);
      d = dist(p, b); from = p; acc = 0;
    }
    acc += d;
  }
  return out;
}

function chaikin(points) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    out.push({ x: a.x * .75 + b.x * .25, y: a.y * .75 + b.y * .25 });
    out.push({ x: a.x * .25 + b.x * .75, y: a.y * .25 + b.y * .75 });
  }
  return out;
}

// Lisse et ferme un tracé dessiné : ré-échantillonnage, Chaikin ×3, puis
// SAMPLES points équidistants sur la boucle.
export function smoothLoop(raw) {
  let pts = resample(raw, 16);
  if (pts.length < 8) pts = raw.slice();
  for (let i = 0; i < 3; i++) pts = chaikin(pts);
  const total = pts.reduce((s, p, i) => s + dist(p, pts[(i + 1) % pts.length]), 0);
  pts = resample(pts, total / SAMPLES);
  while (pts.length > SAMPLES) pts.pop();
  while (pts.length < SAMPLES) pts.push({ ...pts[pts.length - 1] });
  return pts.map(p => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
}

export function createGrandPrix({ reduced = false, announce = () => {}, onFinal = () => {}, onPlay = () => {}, storage = null, nameProvider = null } = {}) {
  const store = storage || (() => { try { return window.localStorage; } catch { return null; } })();
  let data = { circuits: [], records: {} };
  try { data = { ...data, ...JSON.parse(store?.getItem(STORE_KEY) || '{}') }; } catch { /* ignore */ }
  if (!Array.isArray(data.circuits)) data.circuits = [];
  if (!data.records || typeof data.records !== 'object') data.records = {};
  const save = () => { try { store?.setItem(STORE_KEY, JSON.stringify(data)); } catch { /* plein : on ignore */ } };
  const example = { id: 'barcelone', name: 'Barcelone (exemple)', points: barcelonaPoints(), example: true };
  const allCircuits = () => [example, ...data.circuits];

  // Monoplace de Cynthia : Scuderia Ferrari SF23 (USDZ fourni) pré-rendue vue
  // de dessus, WebP 12,7 Ko encodée base64. Repli : monoplace dessinée.
  let carSprite = null;
  try {
    fetch('./assets/sf23-top.webp.b64.txt').then(r => r.text()).then(t => {
      const bin = atob(t.replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const img = new Image();
      img.onload = () => { carSprite = img; };
      img.src = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
    }).catch(() => {});
  } catch { /* repli dessin */ }

  let mode = 'idle'; // idle|home|draw|name|list|countdown|race|pause|result|contact
  let time = 0, attract = 0;
  let homeIndex = 0, listIndex = 0, pauseIndex = 0, resultIndex = 0;
  let stroke = [], drawing = false, pendingPoints = null, pendingName = '';
  let circuit = null;              // circuit courant {id,name,points}
  let car = null, race = null;     // état course
  const input = { left: false, right: false, brake: false };

  // ---------- Course ----------
  function startRace(c) {
    circuit = c;
    const p0 = c.points[0], p1 = c.points[1];
    car = { x: p0.x, y: p0.y, angle: Math.atan2(p1.y - p0.y, p1.x - p0.x), speed: 0 };
    race = {
      t: 0, lap: 1, lapStart: 0, lapTimes: [], bestLap: null,
      lastIndex: 0, progress: 0, quarters: 0, offTrack: false,
      ghostRec: [], ghostTimer: 0,
      ghost: data.records[c.id]?.ghost || null,
      countdown: reduced ? 0.6 : 3.2,
    };
    mode = 'countdown';
    onPlay();
    announce(`Course sur ${c.name}. 3 tours. Accélération automatique, boutons gauche, droite et frein.`);
  }
  function nearestIndex(x, y, around) {
    let best = around, bestD = Infinity;
    for (let k = -40; k <= 60; k++) {
      const i = (around + k + SAMPLES * 2) % SAMPLES;
      const p = circuit.points[i], d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }
  function finishRace() {
    const total = race.t;
    const rec = data.records[circuit.id] || {};
    const isRecord = rec.bestTotal == null || total < rec.bestTotal;
    if (isRecord) rec.bestTotal = total;
    if (rec.bestLap == null || race.bestLap < rec.bestLap) rec.bestLap = race.bestLap;
    data.records[circuit.id] = rec;
    save();
    race.result = { total, bestLap: race.bestLap, lapTimes: race.lapTimes, isRecord };
    mode = 'result'; resultIndex = 0;
    onFinal();
    announce(`Arrivée ! Temps total ${fmt(total)}, meilleur tour ${fmt(race.bestLap)}.${isRecord ? ' Nouveau record !' : ''}`);
  }
  function updateRace(dt) {
    if (mode === 'countdown') {
      race.countdown -= dt;
      if (race.countdown <= 0) { mode = 'race'; race.t = 0; race.lapStart = 0; }
      return;
    }
    if (mode !== 'race') return;
    race.t += dt;
    const near = nearestIndex(car.x, car.y, race.lastIndex);
    race.offTrack = near.dist > TRACK_W / 2;
    // Progression dépliée : un tour ne compte que si tout le circuit est parcouru.
    let delta = near.index - race.lastIndex;
    if (delta > SAMPLES / 2) delta -= SAMPLES;
    if (delta < -SAMPLES / 2) delta += SAMPLES;
    if (Math.abs(delta) <= 60) race.progress += delta;
    race.lastIndex = near.index;
    race.quarters = Math.max(race.quarters, Math.floor(((race.progress % SAMPLES) + SAMPLES) % SAMPLES / (SAMPLES / 4)));
    // Conduite : accélération automatique, frein, hors piste = ralenti.
    const target = input.brake ? 46 : (race.offTrack ? OFF_SPEED : MAX_SPEED);
    const rate = input.brake ? 260 : (car.speed < target ? 105 : 190);
    car.speed += clamp(target - car.speed, -rate * dt, rate * dt);
    const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const steerRate = 2.35 * clamp(car.speed / 110, 0.25, 1);
    car.angle += steer * steerRate * dt;
    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;
    car.x = clamp(car.x, 8, W - 8); car.y = clamp(car.y, 8, H - 8);
    // Fantôme : enregistrement du tour en cours.
    race.ghostTimer += dt;
    if (race.ghostTimer >= 0.1) {
      race.ghostTimer = 0;
      race.ghostRec.push([Math.round((race.t - race.lapStart) * 10) / 10, Math.round(car.x), Math.round(car.y), Math.round(car.angle * 100) / 100]);
    }
    // Franchissement de la ligne après un tour complet.
    if (race.progress >= SAMPLES * race.lap && race.quarters >= 3) {
      const lapTime = race.t - race.lapStart;
      race.lapTimes.push(lapTime);
      if (race.bestLap == null || lapTime < race.bestLap) {
        race.bestLap = lapTime;
        race.ghost = race.ghostRec; // fantôme du meilleur tour, dès le tour suivant
        const rec = data.records[circuit.id] || {};
        if (rec.bestLap == null || lapTime < rec.bestLap) { rec.bestLap = lapTime; rec.ghost = race.ghostRec; data.records[circuit.id] = rec; save(); }
      }
      race.ghostRec = []; race.lapStart = race.t; race.quarters = 0;
      if (race.lap >= LAPS) { finishRace(); return; }
      race.lap++;
      announce(`Tour ${race.lap} sur ${LAPS}.`);
    }
  }
  function ghostAt(lapTime) {
    const g = race?.ghost;
    if (!g || g.length < 2 || lapTime > g[g.length - 1][0]) return null;
    let lo = 0, hi = g.length - 1;
    while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (g[mid][0] <= lapTime) lo = mid; else hi = mid; }
    const a = g[lo], b = g[hi], t = b[0] > a[0] ? (lapTime - a[0]) / (b[0] - a[0]) : 0;
    return { x: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, angle: a[3] + angDiff(b[3], a[3]) * t };
  }

  // ---------- Dessin du circuit ----------
  const drawValid = () => {
    if (stroke.length < 12) return false;
    let len = 0, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    stroke.forEach((p, i) => {
      if (i) len += dist(p, stroke[i - 1]);
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    });
    return len > 650 && maxX - minX > 210 && maxY - minY > 120;
  };
  function validateStroke() {
    if (!drawValid()) { announce('Dessine une boucle plus grande, puis valide.'); return; }
    pendingPoints = smoothLoop(stroke);
    pendingName = `Mon circuit ${data.circuits.length + 1}`;
    mode = 'name';
    announce('Beau circuit ! Donne-lui un nom, puis lance la course de 3 tours.');
  }
  function confirmName(withPrompt) {
    let name = pendingName;
    if (withPrompt) {
      try {
        const ask = nameProvider || (typeof window !== 'undefined' ? window.prompt?.bind(window) : null);
        const answer = ask ? ask('Nom de ton circuit ?', pendingName) : null;
        if (answer && answer.trim()) name = answer.trim().slice(0, 28);
      } catch { /* nom auto */ }
    }
    const c = { id: `c${Date.now().toString(36)}`, name, points: pendingPoints };
    data.circuits.push(c);
    save();
    pendingPoints = null; stroke = [];
    startRace(c);
  }

  // ---------- Boutons dessinés dans la télé ----------
  const buttons = () => {
    if (mode === 'home') return [
      { id: 'new', label: '＋ Nouveau circuit', x: 160, y: 196, w: 400, h: 62 },
      { id: 'list', label: '🏁 Mes circuits', x: 160, y: 276, w: 400, h: 62 },
    ];
    if (mode === 'draw') return [
      { id: 'cancel', label: 'Annuler', x: 36, y: 344, w: 150, h: 44 },
      { id: 'clear', label: 'Effacer', x: 206, y: 344, w: 150, h: 44 },
      { id: 'validate', label: 'Valider ✓', x: 534, y: 344, w: 150, h: 44, disabled: !drawValid() },
    ];
    if (mode === 'name') return [
      { id: 'rename', label: '✏️ Nommer', x: 120, y: 288, w: 220, h: 56 },
      { id: 'go', label: 'Course ! 🏎️', x: 380, y: 288, w: 220, h: 56 },
    ];
    if (mode === 'list') {
      const rows = allCircuits().slice(0, 5).map((c, i) => ({ id: `race:${c.id}`, label: c.name, x: 70, y: 84 + i * 52, w: 500, h: 46, circuit: c }));
      const dels = allCircuits().slice(0, 5).map((c, i) => c.example ? null : { id: `del:${c.id}`, label: '✕', x: 586, y: 84 + i * 52, w: 52, h: 46 }).filter(Boolean);
      return [...rows, ...dels, { id: 'back', label: '‹ Retour', x: 70, y: 344, w: 150, h: 44 }];
    }
    if (mode === 'pause') return [
      { id: 'resume', label: 'Reprendre', x: 210, y: 150, w: 300, h: 54 },
      { id: 'restart', label: 'Recommencer', x: 210, y: 218, w: 300, h: 54 },
      { id: 'quit', label: 'Accueil du jeu', x: 210, y: 286, w: 300, h: 54 },
    ];
    if (mode === 'result') return [
      { id: 'replay', label: '↺ Rejouer', x: 90, y: 318, w: 170, h: 52 },
      { id: 'list', label: 'Mes circuits', x: 278, y: 318, w: 180, h: 52 },
      { id: 'home', label: 'Accueil', x: 476, y: 318, w: 160, h: 52 },
    ];
    return [];
  };
  function activate(id) {
    if (id === 'new') { mode = 'draw'; stroke = []; announce('Dessine une boucle avec le doigt ou la souris, puis Valider.'); }
    else if (id === 'list') { mode = 'list'; listIndex = 0; onPlay(); }
    else if (id === 'home' || id === 'back' || id === 'quit') { mode = 'home'; onPlay(); }
    else if (id === 'cancel') { mode = 'home'; stroke = []; }
    else if (id === 'clear') { stroke = []; }
    else if (id === 'validate') validateStroke();
    else if (id === 'rename') confirmName(true);
    else if (id === 'go') confirmName(false);
    else if (id === 'resume') mode = 'race';
    else if (id === 'restart' || id === 'replay') startRace(circuit);
    else if (id.startsWith('race:')) { const c = allCircuits().find(x => x.id === id.slice(5)); if (c) startRace(c); }
    else if (id.startsWith('del:')) {
      const cid = id.slice(4);
      data.circuits = data.circuits.filter(c => c.id !== cid);
      delete data.records[cid];
      save();
      announce('Circuit supprimé.');
    }
  }

  // ---------- Entrées ----------
  function setInput(name, down) {
    if (name === 'left' || name === 'right' || name === 'brake') input[name] = down;
    if (!down) return;
    const nav = (delta, count, get, set) => { if (count) set((get() + delta + count) % count); };
    if (mode === 'home') {
      if (name === 'up' || name === 'left') nav(-1, 2, () => homeIndex, v => homeIndex = v);
      if (name === 'down' || name === 'right') nav(1, 2, () => homeIndex, v => homeIndex = v);
      if (name === 'ok' || name === 'gas') activate(homeIndex === 0 ? 'new' : 'list');
    } else if (mode === 'list') {
      const list = allCircuits().slice(0, 5);
      if (name === 'up') nav(-1, list.length, () => listIndex, v => listIndex = v);
      if (name === 'down') nav(1, list.length, () => listIndex, v => listIndex = v);
      if (name === 'ok' || name === 'gas') { const c = list[listIndex]; if (c) startRace(c); }
    } else if (mode === 'draw') {
      if (name === 'ok' || name === 'gas') validateStroke();
    } else if (mode === 'name') {
      if (name === 'ok' || name === 'gas') confirmName(false);
    } else if (mode === 'pause') {
      if (name === 'up') nav(-1, 3, () => pauseIndex, v => pauseIndex = v);
      if (name === 'down') nav(1, 3, () => pauseIndex, v => pauseIndex = v);
      if (name === 'ok' || name === 'gas') activate(['resume', 'restart', 'quit'][pauseIndex]);
    } else if (mode === 'result') {
      if (name === 'left') nav(-1, 3, () => resultIndex, v => resultIndex = v);
      if (name === 'right') nav(1, 3, () => resultIndex, v => resultIndex = v);
      if (name === 'ok' || name === 'gas') activate(['replay', 'list', 'home'][resultIndex]);
    }
  }
  // Pointeur sur l'écran télé, coordonnées canvas 720×400.
  function pointer(x, y, phase) {
    if (mode === 'idle' || mode === 'contact') return false;
    if (phase === 'down') {
      const b = buttons().find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (b) { if (!b.disabled) activate(b.id); return true; }
      if (mode === 'draw' && y < 338) {
        drawing = true;
        stroke = [{ x: clamp(x, 16, W - 16), y: clamp(y, 52, 336) }];
        return true;
      }
      return mode === 'draw';
    }
    if (phase === 'move' && drawing && mode === 'draw') {
      const p = { x: clamp(x, 16, W - 16), y: clamp(y, 52, 336) };
      if (!stroke.length || dist(p, stroke[stroke.length - 1]) > 5) stroke.push(p);
      return true;
    }
    if (phase === 'up') { const was = drawing; drawing = false; return was; }
    return false;
  }
  function escape() {
    if (mode === 'race' || mode === 'countdown') { mode = 'pause'; pauseIndex = 0; return true; }
    if (mode === 'pause') { mode = 'race'; return true; }
    if (mode === 'draw' || mode === 'list' || mode === 'name' || mode === 'result' || mode === 'contact') { mode = 'home'; onPlay(); return true; }
    return false; // accueil : Échap se relève
  }

  // ---------- Rendu ----------
  function drawTrack(ctx, points, { dim = false } = {}) {
    const path = () => {
      ctx.beginPath();
      points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath();
    };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    path(); ctx.strokeStyle = '#e8e4da'; ctx.lineWidth = TRACK_W + 12; ctx.stroke();
    path(); ctx.strokeStyle = '#c8102e'; ctx.lineWidth = TRACK_W + 12;
    ctx.setLineDash([26, 26]); ctx.stroke(); ctx.setLineDash([]);
    path(); ctx.strokeStyle = dim ? '#3a3f45' : '#43484f'; ctx.lineWidth = TRACK_W; ctx.stroke();
    path(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    ctx.setLineDash([14, 18]); ctx.stroke(); ctx.setLineDash([]);
    // Ligne de départ en damier.
    const p0 = points[0], p1 = points[1];
    const a = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    ctx.save(); ctx.translate(p0.x, p0.y); ctx.rotate(a);
    const sq = TRACK_W / 6;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
      ctx.fillRect(-sq / 2 + r * sq / 1.4, -TRACK_W / 2 + c * sq, sq / 1.4, sq);
    }
    ctx.restore();
  }
  function drawCar(ctx, x, y, angle, alpha = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle + Math.PI / 2); ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(2, 4, 15, 34, 0, 0, Math.PI * 2); ctx.fill();
    if (carSprite) {
      ctx.drawImage(carSprite, -17, -48, 34, 97);
    } else {
      ctx.fillStyle = '#151515';
      [[-15, -30], [9, -30], [-15, 18], [9, 18]].forEach(([wx, wy]) => ctx.fillRect(wx, wy, 7, 15));
      ctx.fillStyle = '#c8102e';
      ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(5, -18); ctx.lineTo(11, 6); ctx.lineTo(13, 34); ctx.lineTo(-13, 34); ctx.lineTo(-11, 6); ctx.lineTo(-5, -18); ctx.closePath(); ctx.fill();
      ctx.fillRect(-16, -46, 32, 7); ctx.fillRect(-15, 32, 30, 8);
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(0, -2, 6, 11, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function panel(ctx, x, y, w, h, r = 16) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  }
  function drawButtons(ctx, selectedId = null) {
    for (const b of buttons()) {
      panel(ctx, b.x, b.y, b.w, b.h, 14);
      ctx.fillStyle = b.disabled ? 'rgba(90,95,100,.75)' : (b.id === selectedId ? '#c8102e' : 'rgba(12,26,38,.88)');
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${b.h > 54 ? 30 : 24}px Arial`;
      const label = b.circuit ? b.label : b.label;
      ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 16);
      if (b.circuit) {
        const rec = data.records[b.circuit.id];
        ctx.font = '400 19px Arial'; ctx.fillStyle = '#ffd9a0'; ctx.textAlign = 'right';
        ctx.fillText(rec?.bestTotal ? `Record ${fmt(rec.bestTotal)}` : '3 tours', b.x + b.w - 14, b.y + b.h / 2 + 1);
        ctx.textAlign = 'center';
      }
    }
  }
  function background(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1d4d2b'); g.addColorStop(1, '#12351d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.045)';
    for (let x = 0; x < W; x += 90) ctx.fillRect(x, 0, 45, H);
  }
  function title(ctx, sub) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 italic 58px Arial';
    const g = ctx.createLinearGradient(180, 0, 540, 0);
    g.addColorStop(0, '#ffd23f'); g.addColorStop(.55, '#ff7b1c'); g.addColorStop(1, '#c8102e');
    ctx.fillStyle = g;
    ctx.fillText('MON GRAND PRIX', W / 2, 72);
    if (sub) { ctx.font = '400 24px Arial'; ctx.fillStyle = '#eef3e6'; ctx.fillText(sub, W / 2, 122); }
  }
  function draw(ctx) {
    background(ctx);
    if (mode === 'idle') {
      drawTrack(ctx, example.points, { dim: true });
      const i = Math.floor(attract * 26) % SAMPLES, p = example.points[i], q = example.points[(i + 2) % SAMPLES];
      drawCar(ctx, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x));
      panel(ctx, 150, 128, 420, 144, 20); ctx.fillStyle = 'rgba(8,20,30,.82)'; ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = '900 italic 46px Arial'; ctx.fillStyle = '#ffd23f';
      ctx.fillText('MON GRAND PRIX', W / 2, 178);
      ctx.font = '400 25px Arial'; ctx.fillStyle = '#fff';
      ctx.fillText('Dessine ton circuit, bats ton temps !', W / 2, 222);
      if (Math.floor(time * 1.6) % 2 === 0) { ctx.font = '700 24px Arial'; ctx.fillText('▶ Clique la télé pour jouer', W / 2, 254); }
      return;
    }
    if (mode === 'home') {
      title(ctx, 'Dessine ton circuit, puis bats ton meilleur temps');
      drawButtons(ctx, homeIndex === 0 ? 'new' : 'list');
      ctx.font = '400 20px Arial'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.textAlign = 'center';
      ctx.fillText('Tactile ou clavier · sans compte · records sur cet appareil', W / 2, 372);
      return;
    }
    if (mode === 'draw') {
      ctx.textAlign = 'center'; ctx.font = '800 30px Arial'; ctx.fillStyle = '#fff';
      ctx.fillText('✏️ Dessine une boucle !', W / 2, 30);
      if (stroke.length > 1) {
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath();
        stroke.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = TRACK_W + 10; ctx.stroke();
        ctx.strokeStyle = '#43484f'; ctx.lineWidth = TRACK_W; ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(stroke[stroke.length - 1].x, stroke[stroke.length - 1].y);
        ctx.lineTo(stroke[0].x, stroke[0].y);
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath(); ctx.arc(stroke[0].x, stroke[0].y, 9, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.font = '400 24px Arial'; ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fillText('Un grand tracé fermé, avec des virages…', W / 2, 200);
      }
      drawButtons(ctx, drawValid() ? 'validate' : null);
      return;
    }
    if (mode === 'name') {
      if (pendingPoints) drawTrack(ctx, pendingPoints);
      panel(ctx, 110, 96, 500, 168, 18); ctx.fillStyle = 'rgba(8,20,30,.88)'; ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.font = '800 32px Arial'; ctx.fillText('Ton circuit est prêt !', W / 2, 140);
      ctx.font = '700 30px Arial'; ctx.fillStyle = '#ffd23f';
      ctx.fillText(pendingName, W / 2, 190);
      ctx.font = '400 22px Arial'; ctx.fillStyle = '#eef3e6';
      ctx.fillText('Course de 3 tours · fantôme du meilleur tour', W / 2, 232);
      drawButtons(ctx, 'go');
      return;
    }
    if (mode === 'list') {
      ctx.textAlign = 'center'; ctx.font = '800 36px Arial'; ctx.fillStyle = '#fff';
      ctx.fillText('🏁 Mes circuits', W / 2, 42);
      const list = allCircuits().slice(0, 5);
      drawButtons(ctx, list[listIndex] ? `race:${list[listIndex].id}` : null);
      if (allCircuits().length > 5) {
        ctx.font = '400 19px Arial'; ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.fillText('…et les plus récents sont dans la liste', W / 2, 372);
      }
      return;
    }
    if (mode === 'contact') {
      title(ctx, 'Cynthia Rakotoarison · Designer UX/UI');
      panel(ctx, 130, 170, 460, 150, 18); ctx.fillStyle = 'rgba(8,20,30,.88)'; ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.font = '700 30px Arial'; ctx.fillText('Stage UX/UI · 6 mois', W / 2, 216);
      ctx.font = '400 26px Arial'; ctx.fillText('février 2027 · Paris', W / 2, 258);
      ctx.font = '400 21px Arial'; ctx.fillStyle = '#ffd9a0';
      ctx.fillText('Boutons Projets · CV · Contact en haut', W / 2, 296);
      return;
    }
    // countdown / race / pause / result : le circuit
    if (circuit) drawTrack(ctx, circuit.points);
    if ((mode === 'race' || mode === 'pause') && race) {
      const ghost = ghostAt(race.t - race.lapStart);
      if (ghost) drawCar(ctx, ghost.x, ghost.y, ghost.angle, 0.42);
    }
    if (car) drawCar(ctx, car.x, car.y, car.angle);
    if (mode === 'countdown' || mode === 'race' || mode === 'pause') {
      panel(ctx, 14, 10, 692, 46, 12); ctx.fillStyle = 'rgba(8,20,30,.82)'; ctx.fill();
      ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.textAlign = 'left'; ctx.font = '800 27px Arial';
      ctx.fillText(`Tour ${race.lap}/${LAPS}`, 28, 34);
      ctx.textAlign = 'center'; ctx.font = '800 30px Arial';
      ctx.fillText(fmt(race.t), W / 2, 34);
      ctx.textAlign = 'right'; ctx.font = '400 22px Arial';
      ctx.fillText(`Meilleur ${fmt(race.bestLap)} · ${Math.round(car.speed * 1.6)} km/h`, W - 28, 34);
      if (race.offTrack && mode === 'race') {
        ctx.textAlign = 'center'; ctx.font = '700 22px Arial'; ctx.fillStyle = '#ffd23f';
        ctx.fillText('Hors piste !', W / 2, 76);
      }
    }
    if (mode === 'countdown') {
      const n = Math.ceil(race.countdown);
      ctx.textAlign = 'center'; ctx.font = '900 110px Arial'; ctx.fillStyle = '#ffd23f';
      ctx.fillText(race.countdown > 0.35 ? String(Math.min(3, n)) : 'GO !', W / 2, 210);
      ctx.font = '700 26px Arial'; ctx.fillStyle = '#fff';
      ctx.fillText(circuit.name, W / 2, 282);
    }
    if (mode === 'pause') {
      ctx.fillStyle = 'rgba(5,12,18,.62)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.font = '800 40px Arial'; ctx.fillStyle = '#fff';
      ctx.fillText('⏸ Pause', W / 2, 104);
      drawButtons(ctx, ['resume', 'restart', 'quit'][pauseIndex]);
    }
    if (mode === 'result' && race?.result) {
      ctx.fillStyle = 'rgba(5,12,18,.55)'; ctx.fillRect(0, 0, W, H);
      panel(ctx, 120, 54, 480, 246, 20); ctx.fillStyle = 'rgba(8,20,30,.92)'; ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.font = '900 42px Arial'; ctx.fillText('🏁 Arrivée !', W / 2, 104);
      ctx.font = '400 24px Arial'; ctx.fillStyle = '#eef3e6';
      ctx.fillText(circuit.name, W / 2, 142);
      ctx.font = '800 34px Arial'; ctx.fillStyle = '#ffd23f';
      ctx.fillText(`Temps total ${fmt(race.result.total)}`, W / 2, 190);
      ctx.font = '400 26px Arial'; ctx.fillStyle = '#fff';
      ctx.fillText(`Meilleur tour ${fmt(race.result.bestLap)}`, W / 2, 232);
      ctx.font = '400 21px Arial'; ctx.fillStyle = '#ffd9a0';
      ctx.fillText(race.result.lapTimes.map((t, i) => `T${i + 1} ${fmt(t)}`).join('   '), W / 2, 268);
      if (race.result.isRecord) { ctx.font = '800 24px Arial'; ctx.fillStyle = '#7be495'; ctx.fillText('★ Nouveau record !', W / 2, 296); }
      drawButtons(ctx, ['replay', 'list', 'home'][resultIndex]);
    }
  }

  return {
    start() { if (mode === 'idle' || mode === 'contact') mode = 'home'; onPlay(); announce('Mon Grand Prix. Nouveau circuit ou Mes circuits.'); },
    stop() { if (mode !== 'idle') mode = 'idle'; input.left = input.right = input.brake = false; },
    update(dt) {
      time += dt;
      if (mode === 'idle') attract += dt;
      updateRace(Math.min(dt, 0.05));
    },
    draw, setInput, pointer, escape,
    skip() { mode = 'contact'; onFinal(); announce('Cynthia Rakotoarison, designer UX/UI, stage de 6 mois dès février 2027 à Paris.'); },
    replay() { if (circuit) startRace(circuit); else { mode = 'home'; onPlay(); } },
    _state: () => ({ mode, car, race, circuit, stroke, data, input }),
    _activate: activate,
  };
}
