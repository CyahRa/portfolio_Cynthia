// Visite à 360° : regard libre (glisser / Shift + flèches) et plan de l'appartement.
// Ce module est indépendant de app.js : s'il échoue, la visite guidée continue de fonctionner.
import { RoomTour } from './RoomTour.js';

const LOOK_MOUSE = 0.0035;   // radians par pixel
const LOOK_TOUCH = 0.0045;
const KEY_STEP = 0.32;
const HINT_KEY = 'atelier-look-hint';

const zones = {
  salon:   { label: 'Salon',   x: 0.2,   z: 1.45 },
  chambre: { label: 'Chambre', x: 2.03,  z: -2.2 },
  bureau:  { label: 'Bureau',  x: -2.1,  z: -2.35 }
};

const world = document.getElementById('world');
if (world) init();

function init() {
  const plan = document.createElement('nav');
  plan.className = 'look-plan';
  plan.hidden = true;
  plan.setAttribute('aria-label', 'Plan de l’appartement');
  plan.innerHTML = `
    <svg viewBox="-4.3 -5.8 8.6 11.6" aria-hidden="true" focusable="false">
      <rect class="p-floor" x="-4" y="-5.55" width="8" height="11.08" rx=".18"/>
      <rect class="p-rug" x="-2.98" y="-.48" width="4.65" height="3.85" rx=".1"/>
      <rect class="p-item" x=".46" y="-3.94" width="3.15" height="2.1" rx=".1"/>
      <rect class="p-item" x=".9" y="0" width=".95" height="2.9" rx=".14"/>
      <rect class="p-item" x="-1.2" y=".55" width=".7" height="1.8" rx=".08"/>
      <rect class="p-item" x="-3.92" y=".37" width=".16" height="2.15"/>
      <rect class="p-item" x="-3.32" y="-3.87" width="2.43" height="1.1" rx=".08"/>
      <circle class="p-item" cx="-3.4" cy="-2.28" r=".3"/>
      ${Object.entries(zones).map(([id, z]) => `
        <g class="p-zone" data-zone="${id}" transform="translate(${z.x} ${z.z})">
          <circle class="p-hit" r=".95"/><circle class="p-ring" r=".6"/><circle class="p-core" r=".2"/>
        </g>`).join('')}
      <g class="p-view"><polygon class="p-cone" points="0,0 2.4,-1.5 2.4,1.5"/><circle class="p-me" r=".24"/></g>
    </svg>
    <div class="look-rooms">
      ${Object.entries(zones).map(([id, z]) => `<button type="button" data-zone="${id}">${z.label}</button>`).join('')}
    </div>`;

  const hint = document.createElement('p');
  hint.className = 'look-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.textContent = 'Glissez pour regarder autour de vous';
  document.body.append(plan, hint);

  const cone = plan.querySelector('.p-cone');
  const viewer = plan.querySelector('.p-view');
  const zoneEls = [...plan.querySelectorAll('[data-zone]')];
  const roomButtons = [...plan.querySelectorAll('.look-rooms button')];

  plan.addEventListener('click', (event) => {
    const el = event.target.closest('[data-zone]');
    const tour = RoomTour.instance;
    if (el && tour) tour.focus(el.dataset.zone);
  });

  // ---------- Regard libre à la souris ou au doigt ----------
  let drag = null;
  let suppressClickUntil = 0;

  world.addEventListener('pointerdown', (event) => {
    if (drag || !(event.target instanceof HTMLCanvasElement)) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!lookAllowed()) return;
    drag = { id: event.pointerId, type: event.pointerType, x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, mode: null };
  });

  window.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.mode) {
      const dx = event.clientX - drag.x0, dy = event.clientY - drag.y0;
      if (Math.hypot(dx, dy) < (drag.type === 'touch' ? 10 : 5)) return;
      // Au doigt : un geste vertical continue d'avancer dans la visite, un geste horizontal tourne la tête.
      drag.mode = drag.type === 'touch' && Math.abs(dy) > Math.abs(dx) * 1.2 ? 'travel' : 'look';
      if (drag.mode === 'look') world.classList.add('is-looking');
    }
    if (drag.mode !== 'look') return;
    const speed = drag.type === 'touch' ? LOOK_TOUCH : LOOK_MOUSE;
    RoomTour.instance?.look((event.clientX - drag.x) * speed, (event.clientY - drag.y) * speed);
    drag.x = event.clientX;
    drag.y = event.clientY;
    event.stopImmediatePropagation();
  }, true);

  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.mode === 'look') {
      suppressClickUntil = performance.now() + 400;
      world.classList.remove('is-looking');
      markHintDone();
    }
    drag = null;
  };
  window.addEventListener('pointerup', endDrag, true);
  window.addEventListener('pointercancel', endDrag, true);

  // Un glissé ne doit pas être pris pour un clic sur un objet de la pièce.
  window.addEventListener('click', (event) => {
    if (performance.now() < suppressClickUntil) {
      event.stopPropagation();
      event.preventDefault();
    }
  }, true);

  // ---------- Regard libre au clavier : Shift + flèches ----------
  window.addEventListener('keydown', (event) => {
    if (!event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = {
      ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0],
      ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP]
    }[event.key];
    if (!step || !lookAllowed()) return;
    if (event.target instanceof Element && event.target.closest('input,textarea,select')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    RoomTour.instance.look(step[0], step[1]);
    markHintDone();
  }, true);

  // ---------- Plan et indice, mis à jour à chaque image ----------
  let shown = false;
  let currentZone = '';
  let hintDone = false;
  let hintSince = 0;
  try { hintDone = sessionStorage.getItem(HINT_KEY) === '1'; } catch { /* stockage indisponible */ }

  function markHintDone() {
    hintDone = true;
    hint.classList.remove('is-on');
    try { sessionStorage.setItem(HINT_KEY, '1'); } catch { /* stockage indisponible */ }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const tour = RoomTour.instance;
    const visible = !!tour && planVisible();
    if (visible !== shown) { plan.hidden = !visible; shown = visible; }
    if (!visible) { hint.classList.remove('is-on'); hintSince = 0; return; }

    const zone = tour.zone;
    if (zone !== currentZone) {
      currentZone = zone;
      zoneEls.forEach((el) => el.classList.toggle('is-current', el.dataset.zone === zone));
      roomButtons.forEach((el) => el.setAttribute('aria-current', String(el.dataset.zone === zone)));
    }

    const p = tour.position, t = tour.target;
    const inside = Math.abs(p.x) < 4.3 && p.z > -5.8 && p.z < 5.8;
    viewer.style.display = inside ? '' : 'none';
    if (inside) {
      const angle = Math.atan2(t.z - p.z, t.x - p.x) * 180 / Math.PI;
      const vertical = (tour.fov || 46) * Math.PI / 180;
      const half = Math.min(1.2, Math.atan(Math.tan(vertical / 2) * (tour.aspect || 1.6)));
      const reach = 2.4, spread = reach * Math.tan(half);
      cone.setAttribute('points', `0,0 ${reach},${(-spread).toFixed(2)} ${reach},${spread.toFixed(2)}`);
      viewer.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.z.toFixed(2)}) rotate(${angle.toFixed(1)})`);
    }

    if (!hintDone && tour.canLook) {
      if (!hintSince) hintSince = now;
      const on = now - hintSince < 7000;
      hint.classList.toggle('is-on', on);
      if (!on) markHintDone();
    } else {
      hint.classList.remove('is-on');
    }
  }
  requestAnimationFrame(frame);
}

// Le regard libre n'a de sens que dans la pièce, sans panneau, menu ni visite guidée ouverts.
function interfaceFree() {
  const ui = document.getElementById('interface');
  if (!ui) return false;
  if ((ui.dataset.view || 'room') !== 'room') return false;
  if (document.body.dataset.panel) return false;
  const menu = ui.querySelector('#explore-menu');
  return !(menu && !menu.hidden);
}

function lookAllowed() {
  const tour = RoomTour.instance;
  return !!tour && tour.canLook && interfaceFree();
}

function planVisible() {
  if (document.body.dataset.ready !== 'true' || document.body.dataset.entered !== 'true') return false;
  if (!interfaceFree()) return false;
  const guide = document.querySelector('#interface .guide');
  return !(guide && !guide.hidden);
}
