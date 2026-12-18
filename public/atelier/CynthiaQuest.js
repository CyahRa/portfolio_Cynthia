// Cynthia Quest — mini jeu de plateforme jouable dans la télé de l'atelier.
// Logique pure (testable hors navigateur) + dessin sur le canvas de la télé.
const W = 720, H = 400, GROUND = 342;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const LEVELS = [
  {
    title: 'NIVEAU 1 · MADAGASCAR', bg: ['#0a2540', '#0d3a4a'], accent: '#19c2d8',
    intro: '2018–2024 · Informatique, génie logiciel & IA',
    platforms: [[240, 272, 150], [520, 218, 150], [820, 272, 160], [1120, 214, 160], [1400, 268, 150]],
    stars: [[180, 300], [300, 238], [430, 300], [590, 184], [730, 300], [895, 238], [1040, 300], [1190, 180], [1330, 300], [1470, 234]],
    cards: [
      { x: 430, img: 'hackathon', label: '2022 · Hackathon', title: '2022 · 1er prix 🏆', line: 'Hackathon interuniversitaire — TechZara' },
      { x: 1020, img: 'awards', label: '2023 · Frontend Awards', title: '2023 · Frontend Awards', line: 'Récompensée pour le front-end — TechZara' },
    ],
    flag: 1620,
  },
  {
    title: 'NIVEAU 2 · FREELANCE', bg: ['#1d1040', '#2c1450'], accent: '#ff5d8f',
    intro: 'Designer UX/UI en freelance — missions débloquées',
    platforms: [[230, 268, 150], [500, 212, 150], [790, 268, 160], [1080, 210, 160], [1360, 264, 160]],
    stars: [[170, 300], [295, 234], [420, 300], [570, 178], [705, 300], [865, 234], [1000, 300], [1150, 176], [1285, 300], [1430, 230]],
    cards: [
      { x: 360, img: 'iinb', label: 'IINB · La Réunion', title: '2025 · La Réunion', line: 'Freelance UX/UI — plateforme immobilière' },
      { x: 760, img: 'retailspot', label: 'Retailspot', title: '2025–2026 · Retailspot', line: 'Freelance UX/UI — app & design system' },
      { x: 1180, img: 'f1nity', label: 'F1nity', title: 'Projets débloqués 🎮', line: 'F1nity · Conectim · IINB · SDR' },
    ],
    flag: 1620,
  },
  {
    title: 'NIVEAU FINAL · PARIS 8', bg: ['#06283d', '#0a3d3a'], accent: '#ffd23f',
    intro: 'Master 2 · Humanités numériques',
    platforms: [[240, 270, 150], [520, 216, 150], [820, 270, 160], [1120, 212, 160], [1390, 266, 150]],
    stars: [[180, 300], [305, 236], [435, 300], [590, 182], [735, 300], [895, 236], [1045, 300], [1190, 178], [1320, 300], [1460, 232]],
    cards: [
      { x: 430, img: 'portrait', label: 'Cynthia · Paris 8', title: 'Compétences débloquées ⚡', line: 'UX · UI · Figma · React' },
      { x: 1020, img: 'portrait2', label: 'Master 2 · 2026', title: '2026 · Université Paris 8', line: 'Master 2 Humanités numériques' },
    ],
    flag: 1620,
  },
];

export function createQuestGame({ images = {}, reduced = false, announce = () => {}, onFinal = () => {} } = {}) {
  let mode = 'idle'; // idle | playing | final
  let level = 0, starsGot = 0, xp = 0, time = 0, banner = null, introUntil = 0, levelUpUntil = 0;
  let player, camX = 0, stars = [], cards = [];
  const input = { left: false, right: false };
  let jumpQueued = false;

  function loadLevel(i, keepScore = true) {
    level = i;
    const L = LEVELS[i];
    player = { x: 60, y: GROUND - 58, vx: 0, vy: 0, face: 1, grounded: true, run: 0 };
    camX = 0;
    stars = L.stars.map(([x, y]) => ({ x, y, got: false }));
    cards = L.cards.map(c => ({ ...c, seen: false }));
    if (!keepScore) { starsGot = 0; xp = 0; }
    introUntil = time + 2.2;
    banner = { title: L.title, line: L.intro, until: time + 2.6 };
    announce(`${L.title}. ${L.intro}. Avance avec les flèches ou les boutons, saute pour ramasser les étoiles.`);
  }
  function start() { mode = 'playing'; loadLevel(0, false); }
  function replay() { start(); }
  function skip() { if (mode !== 'final') { xp = 100; finish(); } }
  function finish() {
    mode = 'final'; input.left = input.right = false;
    announce('Parcours terminé ! Cynthia cherche un stage UX/UI de 6 mois à Paris, début février 2027. cynthiarakotoarison98@gmail.com');
    onFinal();
  }
  function setInput(name, down) {
    if (name === 'left') input.left = down;
    if (name === 'right') input.right = down;
    if (name === 'jump' && down) jumpQueued = true;
  }
  function update(dt) {
    time += dt;
    if (mode !== 'playing') return;
    const L = LEVELS[level];
    const speed = 205;
    player.vx = (input.right ? speed : 0) - (input.left ? speed : 0);
    if (player.vx) { player.face = Math.sign(player.vx); player.run += dt * 10; }
    if (jumpQueued && player.grounded) { player.vy = -560; player.grounded = false; }
    jumpQueued = false;
    const prevBottom = player.y + 58;
    player.vy = Math.min(900, player.vy + 1500 * dt);
    player.x = clamp(player.x + player.vx * dt, 16, L.flag + 90);
    player.y += player.vy * dt;
    player.grounded = false;
    const surfaces = [[0, GROUND, L.flag + 220], ...L.platforms];
    if (player.vy >= 0) {
      for (const [px, py, pw] of surfaces) {
        if (player.x + 26 > px && player.x + 8 < px + pw && prevBottom <= py + 6 && player.y + 58 >= py) {
          player.y = py - 58; player.vy = 0; player.grounded = true;
        }
      }
    }
    if (player.y > H) { player.y = GROUND - 58; player.vy = 0; player.grounded = true; }
    camX = clamp(player.x - W * 0.38, 0, L.flag + 220 - W);
    const cx = player.x + 17, cy = player.y + 29;
    for (const s of stars) {
      if (!s.got && Math.abs(s.x - cx) < 34 && Math.abs(s.y - cy) < 44) {
        s.got = true; starsGot++; xp = Math.min(100, xp + 3);
      }
    }
    for (const c of cards) {
      if (!c.seen && cx > c.x) {
        c.seen = true; xp = Math.min(100, xp + 10);
        banner = { title: c.title, line: c.line, until: time + 3.4 };
        announce(`${c.title}. ${c.line}`);
      }
    }
    if (cx >= L.flag) {
      xp = Math.min(100, xp + 12);
      if (level < LEVELS.length - 1) { loadLevel(level + 1); levelUpUntil = time + 1.6; }
      else finish();
    }
  }

  // ---------- Dessin ----------
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function star(ctx, x, y, r, color = '#ffd23f') {
    ctx.save(); ctx.fillStyle = color; ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function heart(ctx, x, y, s) {
    ctx.save(); ctx.fillStyle = '#ff5d8f'; ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.1, y, x - s * 0.55, y - s, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.55, y - s, x + s * 1.1, y, x, y + s * 0.9);
    ctx.fill(); ctx.restore();
  }
  function bg(ctx, colors) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, colors[0]); g.addColorStop(1, colors[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 46; i++) {
      const x = (i * 167 + 40) % W, y = (i * 89 + 24) % 300;
      ctx.globalAlpha = 0.25 + (i % 4) * 0.16; ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 2.2 : 1.3, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function hud(ctx, lvl) {
    for (let i = 0; i < 3; i++) heart(ctx, 28 + i * 30, 30, 11);
    star(ctx, 132, 29, 11);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px Arial'; ctx.textAlign = 'left';
    ctx.fillText(`× ${starsGot}`, 148, 36);
    rr(ctx, 215, 17, 250, 22, 11); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
    rr(ctx, 215, 17, Math.max(22, 250 * xp / 100), 22, 11); ctx.fillStyle = '#ffd23f'; ctx.fill();
    ctx.fillStyle = '#12263a'; ctx.font = 'bold 14px Arial'; ctx.textAlign = 'center'; ctx.fillText('XP', 340, 33);
    rr(ctx, W - 108, 13, 92, 32, 16); ctx.fillStyle = '#ff5d8f'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Arial'; ctx.fillText(lvl, W - 62, 35);
    ctx.textAlign = 'left';
  }
  function avatar(ctx, x, y, face = 1, run = 0, air = false, cheer = false) {
    const bob = reduced || air ? 0 : Math.abs(Math.sin(run)) * 3;
    const leg = air ? 10 : Math.sin(run) * 11;
    ctx.save(); ctx.translate(x, y - bob); ctx.scale(face, 1); ctx.lineCap = 'round';
    // jambes turquoise + chaussures jaunes
    ctx.strokeStyle = '#19c2d8'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(leg, -2); ctx.moveTo(0, -24); ctx.lineTo(-leg, -2); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.ellipse(leg + 3, -1, 8, 4.5, 0, 0, 7); ctx.ellipse(-leg + 3, -1, 8, 4.5, 0, 0, 7); ctx.fill();
    // bras
    ctx.strokeStyle = '#b06a45'; ctx.lineWidth = 7;
    const armY = cheer || air ? -58 : -34 + Math.sin(run) * 5;
    ctx.beginPath(); ctx.moveTo(-6, -46); ctx.lineTo(-18, armY); ctx.moveTo(6, -46); ctx.lineTo(18, cheer || air ? -58 : -34 - Math.sin(run) * 5); ctx.stroke();
    // haut rose
    rr(ctx, -12, -52, 24, 32, 7); ctx.fillStyle = '#ff5d8f'; ctx.fill();
    // cheveux + visage
    rr(ctx, -15, -88, 30, 52, 14); ctx.fillStyle = '#3a2318'; ctx.fill();
    ctx.fillStyle = '#c47a52'; ctx.beginPath(); ctx.arc(0, -72, 12.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#2b1a12';
    ctx.beginPath(); ctx.arc(-4.5, -73, 1.8, 0, 7); ctx.arc(4.5, -73, 1.8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a3b2e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -68, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    star(ctx, 13, -86, 6);
    ctx.restore();
  }
  function photoCard(ctx, img, x, y, w, h, label, active) {
    ctx.save();
    rr(ctx, x - 4, y - 4, w + 8, h + 34, 12);
    ctx.fillStyle = active ? 'rgba(255,210,63,.95)' : 'rgba(10,30,50,.82)'; ctx.fill();
    if (img && img.complete && img.naturalWidth) {
      ctx.save(); rr(ctx, x, y, w, h, 8); ctx.clip();
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      ctx.drawImage(img, x + (w - img.naturalWidth * s) / 2, y + (h - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
      ctx.restore();
    } else { rr(ctx, x, y, w, h, 8); ctx.fillStyle = '#16405e'; ctx.fill(); }
    ctx.fillStyle = active ? '#12263a' : '#fff'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h + 22, w + 4);
    ctx.restore(); ctx.textAlign = 'left';
  }
  function drawIdle(ctx) {
    bg(ctx, ['#0a2540', '#0d3a4a']);
    hud(ctx, 'LVL 1');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 54px Arial';
    ctx.fillText('CYNTHIA QUEST', W / 2, 104);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 23px Arial';
    ctx.fillText('Designer UX/UI', W / 2, 136);
    // médaillon portrait
    const img = images.portrait;
    ctx.save(); ctx.beginPath(); ctx.arc(128, 208, 56, 0, 7); ctx.clip();
    if (img && img.complete && img.naturalWidth) {
      const s = Math.max(112 / img.naturalWidth, 112 / img.naturalHeight);
      ctx.drawImage(img, 128 - img.naturalWidth * s / 2, 208 - img.naturalHeight * s / 2 - 14, img.naturalWidth * s, img.naturalHeight * s);
    } else { ctx.fillStyle = '#16405e'; ctx.fillRect(72, 152, 112, 112); }
    ctx.restore();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(128, 208, 56, 0, 7); ctx.stroke();
    avatar(ctx, 372, 292, 1, 0, false, true);
    rr(ctx, 292, 300, 160, 16, 8); ctx.fillStyle = '#19c2d8'; ctx.fill();
    star(ctx, 540, 205, 17); star(ctx, 590, 262, 13); star(ctx, 205, 300, 13);
    const blink = reduced || Math.floor(time * 1.6) % 2 === 0;
    if (blink) {
      rr(ctx, W / 2 - 118, 332, 236, 44, 22); ctx.fillStyle = '#ff5d8f'; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 25px Arial'; ctx.fillText('▶ PRESS START', W / 2, 362);
    }
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '16px Arial';
    ctx.fillText('Assieds-toi devant la télé pour jouer', W / 2, 392);
    ctx.textAlign = 'left';
  }
  function drawFinal(ctx) {
    bg(ctx, ['#06283d', '#0a3d3a']);
    hud(ctx, 'LVL 3');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 40px Arial';
    ctx.fillText('★ PARCOURS TERMINÉ ! ★', W / 2, 96);
    const img = images.portrait;
    ctx.save(); ctx.beginPath(); ctx.arc(150, 205, 62, 0, 7); ctx.clip();
    if (img && img.complete && img.naturalWidth) {
      const s = Math.max(124 / img.naturalWidth, 124 / img.naturalHeight);
      ctx.drawImage(img, 150 - img.naturalWidth * s / 2, 205 - img.naturalHeight * s / 2 - 16, img.naturalWidth * s, img.naturalHeight * s);
    } else { ctx.fillStyle = '#16405e'; ctx.fillRect(88, 143, 124, 124); }
    ctx.restore();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(150, 205, 62, 0, 7); ctx.stroke();
    rr(ctx, 248, 138, 360, 128, 16); ctx.fillStyle = 'rgba(6,24,40,.88)'; ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 27px Arial';
    ctx.fillText('STAGE UX/UI — 6 MOIS', 428, 178);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Arial';
    ctx.fillText('Février 2027 · Paris', 428, 210);
    ctx.font = '17px Arial'; ctx.fillStyle = '#bfe9f2';
    ctx.fillText('cynthiarakotoarison98@gmail.com', 428, 240);
    avatar(ctx, 428, 340, 1, 0, false, true);
    rr(ctx, 348, 342, 160, 15, 8); ctx.fillStyle = '#19c2d8'; ctx.fill();
    star(ctx, 250, 300, 14); star(ctx, 610, 300, 14); star(ctx, 640, 160, 16);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '16px Arial';
    ctx.fillText('Rejouer ou Contact, juste en dessous ↓', W / 2, 388);
    ctx.textAlign = 'left';
  }
  function drawPlay(ctx) {
    const L = LEVELS[level];
    bg(ctx, L.bg);
    // collines lointaines (parallaxe douce)
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    for (let i = -1; i < 5; i++) {
      const x = i * 230 - (camX * 0.35 % 230);
      ctx.beginPath(); ctx.arc(x + 110, GROUND + 26, 150, Math.PI, 0); ctx.fill();
    }
    // cartes photos du niveau
    for (const c of cards) {
      const x = c.x - camX;
      if (x > -190 && x < W + 40) photoCard(ctx, images[c.img], x - 75, 118, 150, 92, c.label, c.seen);
    }
    // plateformes + sol
    const plat = (x, y, w, color) => {
      rr(ctx, x, y, w, 15, 8); ctx.fillStyle = color; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (let dx = 14; dx < w - 8; dx += 30) { ctx.beginPath(); ctx.arc(x + dx, y + 8, 2.6, 0, 7); ctx.fill(); }
    };
    plat(-camX, GROUND, L.flag + 220, L.accent);
    for (const [px, py, pw] of L.platforms) plat(px - camX, py, pw, px % 3 ? '#19c2d8' : '#ff5d8f');
    // étoiles
    for (const s of stars) {
      if (s.got) continue;
      const x = s.x - camX, bob = reduced ? 0 : Math.sin(time * 3 + s.x) * 4;
      if (x > -30 && x < W + 30) star(ctx, x, s.y + bob, 13);
    }
    // drapeau d'arrivée
    const fx = L.flag - camX;
    ctx.fillStyle = '#fff'; ctx.fillRect(fx, GROUND - 118, 5, 118);
    ctx.fillStyle = '#ff5d8f'; ctx.beginPath();
    ctx.moveTo(fx + 5, GROUND - 118); ctx.lineTo(fx + 66, GROUND - 98); ctx.lineTo(fx + 5, GROUND - 78); ctx.closePath(); ctx.fill();
    star(ctx, fx + 26, GROUND - 98, 9, '#ffd23f');
    // personnage
    avatar(ctx, player.x + 17 - camX, player.y + 58, player.face, player.run, !player.grounded);
    hud(ctx, `LVL ${level + 1}`);
    // titre du niveau
    ctx.fillStyle = '#fff'; ctx.font = '900 25px Arial'; ctx.textAlign = 'left';
    ctx.fillText(L.title, 20, 82);
    // progression du niveau
    rr(ctx, 20, 92, 210, 9, 5); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fill();
    rr(ctx, 20, 92, Math.max(9, 210 * clamp(player.x / L.flag, 0, 1)), 9, 5); ctx.fillStyle = L.accent; ctx.fill();
    if (time < levelUpUntil) {
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = '900 44px Arial';
      ctx.fillText('LEVEL UP !', W / 2, 150); ctx.textAlign = 'left';
    } else if (banner && time < banner.until) {
      const w = 470, x = (W - w) / 2, y = H - 92;
      rr(ctx, x, y, w, 66, 14); ctx.fillStyle = 'rgba(6,24,40,.9)'; ctx.fill();
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23f'; ctx.font = '900 22px Arial'; ctx.fillText(banner.title, W / 2, y + 28, w - 24);
      ctx.fillStyle = '#fff'; ctx.font = '17px Arial'; ctx.fillText(banner.line, W / 2, y + 52, w - 24);
      ctx.textAlign = 'left';
    }
    void introUntil;
  }
  function draw(ctx) {
    if (mode === 'idle') drawIdle(ctx);
    else if (mode === 'final') drawFinal(ctx);
    else drawPlay(ctx);
  }
  return {
    start, replay, skip, setInput, update, draw,
    stop() { mode = 'idle'; input.left = input.right = false; },
    snapshot: () => ({ mode, level, starsGot, xp, x: player ? Math.round(player.x) : 0, y: player ? Math.round(player.y) : 0, grounded: player?.grounded }),
  };
}
