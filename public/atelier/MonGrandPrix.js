// Mon Grand Prix — jeu de course vu de dessus dans la télé de l'atelier.
// Cahier des charges de Cynthia (21/12/2026) : le joueur dessine son circuit
// au doigt ou à la souris, le tracé est lissé et fermé, course de 3 tours,
// bouton AVANCER à maintenir (relâcher = ralentir jusqu'à l'arrêt),
// boutons gauche / droite / frein, sortie de piste
// qui ralentit, fantôme du meilleur tour, circuits et records sauvegardés
// sur l'appareil (localStorage). Interface en français.
// Canvas télé logique 720×400 (texture 1080×600, redraw ~30 fps).
const W = 720, H = 400;
const TRACK_W = 56;                 // largeur de piste
const SAMPLES = 240;                // points du tracé lissé
const LAPS = 3;
const MAX_SPEED = 162;              // px/s sur piste, maîtrisée
const OFF_SPEED = 72;               // px/s hors piste, ralenti doux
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

// Circuit Barcelone-Catalunya de Cynthia (modèle GLB fourni le 21/12/2026) :
// ligne centrale extraite des bords de piste du modèle (squelettisation),
// tournée pour remplir l'écran télé sans déformation, 240 points.
const BARCELONA_RAW = [[450.4,92.4],[440.5,94.3],[430.7,96.4],[420.9,98.9],[411.1,101.1],[401.3,103.5],[391.4,105.5],[381.6,107.6],[371.8,110],[363.6,115.1],[353.7,115.6],[343.8,117],[333.9,117.1],[324.1,119],[314.3,121.2],[304.4,123],[294.6,124.9],[284.8,126.8],[274.9,128.9],[265.1,130.7],[255.3,132.9],[245.4,134.7],[235.6,136.7],[225.8,138.9],[216,141.1],[208.4,146.1],[202.4,144.5],[193,146.8],[184.7,150.8],[178.3,153.9],[179.5,163.7],[181.8,173.5],[173.6,176.8],[170.8,172.2],[166.8,162.9],[161.5,154.3],[152.6,156.7],[142.7,157.7],[132.9,159.9],[123,162.1],[113.2,164.7],[105.7,171.1],[103.3,181.1],[103.8,191],[106.3,200.8],[106.1,210.7],[97.3,211.5],[97.5,220.7],[91.7,228.8],[84.2,235.4],[75.8,241.1],[67.8,247.1],[59.8,252.5],[52.3,259],[45.9,266.5],[41,275.5],[37.7,285.5],[36.2,295.5],[36.7,305.4],[38.7,315.2],[42.9,324.8],[48.4,333.4],[55.1,340.7],[62.7,347.2],[71.1,352.6],[80.6,356.9],[90.7,360.2],[100.7,362.2],[110.7,363.7],[120.6,364.5],[130.5,364],[140.4,363],[150.2,361.2],[160,358.7],[169.8,356.8],[179.7,354.7],[189.5,352.2],[199.3,349.9],[209.1,347.9],[218.9,345.6],[228.8,343.5],[238.6,341.2],[248.4,338.9],[258.2,336.8],[265.4,330.7],[272.2,323.6],[276.2,314.2],[276.8,304.3],[273.7,294.5],[268.3,285.7],[260.8,279.2],[252.1,274.1],[242.3,270.5],[232.3,269],[222.4,269],[212.6,270.8],[202.7,273],[192.9,275.5],[183.3,278.1],[174.4,280.8],[164.5,281.8],[154.7,284],[144.9,286.1],[135.1,288.6],[125.2,289.2],[116,285],[111,276.3],[111.8,266.4],[117.3,258],[124.2,250.8],[131,243.7],[137.7,236.4],[144.4,229],[151.7,222.3],[158.4,215.1],[165.5,208],[172.1,201],[180.2,196.7],[188.9,191.2],[197.7,188.6],[204.9,183.5],[214.4,182.2],[224.2,180],[234,177.6],[243.8,175.4],[253.7,173.2],[263.6,172.9],[272.7,177.2],[278.3,185.4],[280.8,195.2],[283,205],[287.6,214.6],[293.8,222.5],[301,229.4],[308.3,236],[315.6,242.7],[323,249.3],[330.5,255.8],[337.6,262.7],[344.8,269.6],[352.3,276],[359.5,282.8],[367.9,288.3],[377.7,291.8],[387.7,293.3],[397.5,292.1],[407,288.4],[415.1,283.8],[423.8,278.5],[430.4,271.2],[438.1,268.6],[447.7,266.5],[457.2,261.7],[466.7,257],[475.3,251.5],[481.8,244],[485.6,234],[487.3,224],[490.4,218.2],[495.7,209.6],[502.4,202.3],[509.5,195.4],[516.6,188.5],[523.6,182.2],[530.7,175.3],[536.9,167.6],[545.3,162.4],[552.5,155.5],[559.7,148.8],[566.9,141.9],[574.3,135.2],[577.2,126.5],[584.3,119.5],[591.5,112.7],[598.7,105.9],[608.1,104.5],[617.3,108.7],[624.2,115.8],[628.5,124.5],[629.3,134.4],[627.7,144.4],[624.4,154.4],[620.5,164.2],[615,172.6],[607.6,179.3],[599.4,185.2],[590.1,189.7],[581.2,193.1],[575,200.9],[572.6,210.9],[572.7,220.9],[576.8,230.4],[583.9,237.3],[593.5,241.6],[603.4,242.4],[613,239.2],[622,234.1],[630.8,228.6],[639.7,223.4],[648.4,217.9],[657.2,212.5],[666.1,207.3],[674.9,201.9],[681.2,194.2],[681.2,185.9],[676,177.1],[674.4,167.3],[672.3,158.7],[669.9,150.1],[663.2,142.6],[664.5,132.7],[660.9,124],[662.6,114.4],[671,108.9],[677,101.7],[677.3,91.8],[673.6,82.7],[668.8,73.2],[662.9,65],[655.2,58.7],[646,54.1],[635.9,51.7],[626,51.8],[616.2,53.7],[606.4,55.8],[596.6,58.3],[586.7,60.5],[576.9,62.6],[567.1,64.8],[557.3,67],[547.5,69.4],[537.6,71.5],[527.8,73.8],[518,76.5],[509.4,80.9],[499.4,81],[489.6,83.2],[479.8,85.3],[470,87.6],[460.2,89.9]];
function barcelonaPoints() {
  return BARCELONA_RAW.map(([x, y]) => ({ x, y }));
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
  const example = { id: 'barcelone-catalunya', name: 'Barcelone-Catalunya', points: barcelonaPoints(), example: true, width: 48 };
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

  // Décor Barcelone pré-rendu depuis le modèle de Cynthia (vue de dessus,
  // WebP 44 Ko base64), aligné sur la ligne centrale ci-dessus.
  let barcelonaBg = null;
  try {
    fetch('./assets/barcelona-bg.webp.b64.txt').then(r => r.text()).then(t => {
      const bin = atob(t.replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const img = new Image();
      img.onload = () => { barcelonaBg = img; };
      img.src = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
    }).catch(() => {});
  } catch { /* fond vert de repli */ }

  let mode = 'idle'; // idle|home|draw|name|list|countdown|race|pause|result|contact
  let time = 0, attract = 0;
  let homeIndex = 0, listIndex = 0, pauseIndex = 0, resultIndex = 0;
  let stroke = [], drawing = false, pendingPoints = null, pendingName = '';
  let circuit = null;              // circuit courant {id,name,points}
  let car = null, race = null;     // état course
  const input = { left: false, right: false, brake: false, gas: false };

  // ---------- Course ----------
  function startRace(c) {
    circuit = c;
    const p0 = c.points[0], p1 = c.points[1];
    car = { x: p0.x, y: p0.y, angle: Math.atan2(p1.y - p0.y, p1.x - p0.x), vx: 0, vy: 0, speed: 0, steer: 0 };
    race = {
      t: 0, lap: 1, lapStart: 0, lapTimes: [], bestLap: null,
      lastIndex: 0, progress: 0, quarters: 0, offTrack: false,
      ghostRec: [], ghostTimer: 0,
      ghost: data.records[c.id]?.ghost || null,
      countdown: reduced ? 0.6 : 3.2,
    };
    mode = 'countdown';
    onPlay();
    announce(`Course sur ${c.name}. 3 tours. Maintiens AVANCER pour rouler, relâche pour ralentir. Gauche, droite et frein.`);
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
    race.offTrack = near.dist > (circuit.width || TRACK_W) / 2 + 3;
    // Progression dépliée : un tour ne compte que si tout le circuit est parcouru.
    let delta = near.index - race.lastIndex;
    if (delta > SAMPLES / 2) delta -= SAMPLES;
    if (delta < -SAMPLES / 2) delta += SAMPLES;
    if (Math.abs(delta) <= 60) race.progress += delta;
    race.lastIndex = near.index;
    race.quarters = Math.max(race.quarters, Math.floor(((race.progress % SAMPLES) + SAMPLES) % SAMPLES / (SAMPLES / 4)));
    // Conduite réaliste vue de dessus (modèle bicyclette) :
    // - braquage progressif : l'appui monte en douceur, le relâche revient
    //   au neutre, aucun à-coup de rotation ;
    // - rotation proportionnelle à la vitesse : à l'arrêt la voiture ne
    //   pivote pas sur place, en roulant elle suit un arc dont le rayon
    //   dépend du braquage (plus de braquage à basse vitesse, moins à
    //   haute vitesse, comme une vraie direction) ;
    // - inertie : la vitesse est un vecteur, l'adhérence ramène la
    //   trajectoire dans l'axe de la voiture avec une légère dérive.
    const steerTarget = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const steerRate = steerTarget !== 0 ? 3.4 : 5.2;
    car.steer += clamp(steerTarget - car.steer, -steerRate * dt, steerRate * dt);
    const fwd = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
    const maxSteerAngle = 1.0 - 0.58 * clamp(fwd / MAX_SPEED, 0, 1);
    let yawRate = fwd * Math.tan(car.steer * maxSteerAngle) / 30;
    if (input.brake && Math.abs(car.steer) > 0.3) yawRate *= 1.18; // frein en courbe : tourne plus court
    car.angle += clamp(yawRate, -2.7, 2.7) * dt;
    // Aide légère de récupération hors piste : léger rappel vers le sens
    // de la piste, sans piloter à la place du joueur.
    if (race.offTrack && fwd > 20) {
      const ahead = circuit.points[(race.lastIndex + 10) % SAMPLES];
      const want = Math.atan2(ahead.y - car.y, ahead.x - car.x);
      car.angle += clamp(angDiff(want, car.angle), -0.38 * dt, 0.38 * dt);
    }
    // AVANCER à maintenir : appui = accélération progressive, relâche =
    // décélération naturelle jusqu'à l'arrêt complet, pas de croisière
    // automatique. Frein = ralentissement fort, puis marche arrière douce
    // si on continue d'appuyer à l'arrêt. Hors piste : drag supplémentaire.
    let accel;
    if (input.brake) {
      accel = fwd > 4 ? -175 : (fwd > -38 ? -62 : 0);
    } else if (input.gas) {
      const cap = race.offTrack ? OFF_SPEED : MAX_SPEED;
      accel = fwd < cap ? 92 * (1 - Math.max(fwd, 0) / 310) : -70;
    } else {
      accel = fwd > 0 ? -(36 + fwd * 0.5) : (fwd < 0 ? 60 : 0);
      if (Math.abs(fwd) < 3) accel = -fwd * 8;
    }
    if (race.offTrack && fwd > OFF_SPEED && !input.brake) accel -= 55;
    car.vx += Math.cos(car.angle) * accel * dt;
    car.vy += Math.sin(car.angle) * accel * dt;
    // Adhérence : la composante latérale de la vitesse se résorbe.
    const grip = race.offTrack ? 3.4 : (input.brake ? 5.6 : 8.6);
    const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
    const f2 = car.vx * fx + car.vy * fy;
    let lx = car.vx - fx * f2, ly = car.vy - fy * f2;
    const keep = Math.exp(-grip * dt);
    lx *= keep; ly *= keep;
    car.vx = fx * f2 + lx; car.vy = fy * f2 + ly;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    if (car.x < 8 || car.x > W - 8) { car.x = clamp(car.x, 8, W - 8); car.vx = 0; }
    if (car.y < 8 || car.y > H - 8) { car.y = clamp(car.y, 8, H - 8); car.vy = 0; }
    car.speed = Math.hypot(car.vx, car.vy);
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
    if (name === 'left' || name === 'right' || name === 'brake' || name === 'gas') input[name] = down;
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
  function drawTrack(ctx, points, { dim = false, width = TRACK_W } = {}) {
    const path = () => {
      ctx.beginPath();
      points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath();
    };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    path(); ctx.strokeStyle = '#e8e4da'; ctx.lineWidth = width + 10; ctx.stroke();
    path(); ctx.strokeStyle = '#c8102e'; ctx.lineWidth = width + 10;
    ctx.setLineDash([26, 26]); ctx.stroke(); ctx.setLineDash([]);
    path(); ctx.strokeStyle = dim ? '#3a3f45' : '#43484f'; ctx.lineWidth = width; ctx.stroke();
    path(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    ctx.setLineDash([14, 18]); ctx.stroke(); ctx.setLineDash([]);
    // Ligne de départ en damier.
    const p0 = points[0], p1 = points[1];
    const a = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    ctx.save(); ctx.translate(p0.x, p0.y); ctx.rotate(a);
    const sq = width / 6;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
      ctx.fillRect(-sq / 2 + r * sq / 1.4, -width / 2 + c * sq, sq / 1.4, sq);
    }
    ctx.restore();
  }
  function drawCar(ctx, x, y, angle, alpha = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle + Math.PI / 2); ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(2, 4, 12, 27, 0, 0, Math.PI * 2); ctx.fill();
    if (carSprite) {
      ctx.drawImage(carSprite, -13, -37, 26, 74);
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
      if (barcelonaBg) ctx.drawImage(barcelonaBg, 0, 0, W, H);
      drawTrack(ctx, example.points, { dim: true, width: example.width });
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
      ctx.fillText('◀ ▶ direction · AVANCER à maintenir · FREIN', W / 2, 372);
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
    if (circuit?.example && barcelonaBg) ctx.drawImage(barcelonaBg, 0, 0, W, H);
    if (circuit) drawTrack(ctx, circuit.points, { width: circuit.width || TRACK_W });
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
      ctx.font = '400 22px Arial'; ctx.fillStyle = '#ffd9a0';
      ctx.fillText('Maintiens AVANCER pour rouler !', W / 2, 318);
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
    stop() { if (mode !== 'idle') mode = 'idle'; input.left = input.right = input.brake = input.gas = false; },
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
