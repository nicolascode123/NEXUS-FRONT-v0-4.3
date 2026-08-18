/* ======================================================================
   src/managers/UIManager.js
   ----------------------------------------------------------------------
   HUD: barra de recursos, panel de unidad/edificio, pista contextual y
   alertas. Ported y ampliado de js/ui.js (v0.2). Lo nuevo en v0.3:
     - recursos/población reales (antes eran texto fijo).
     - panel de Trabajador (recolectar / construir / mantener posición).
     - panel de Edificio con cola de producción real y progreso de
       construcción (antes: un botón "Producir unidad" deshabilitado).
     - sistema de alertas (sección 51).
   Sí importa selectionManager/buildingManager/gatherManager/
   resourceManager/populationManager directamente: ninguno de ellos
   importa UIManager, así que no hay dependencia circular.
   ====================================================================== */
import { clamp } from '../core/mathUtils.js';
import { RESOURCE_ORDER } from '../data/resourceTypes.js';
import { BUILDING_TYPES, BUILDABLE_BUILDING_IDS } from '../data/buildingTypes.js';
import { UNIT_TYPES } from '../data/unitTypes.js';
import { resourceManager } from './ResourceManager.js';
import { populationManager } from './PopulationManager.js';
import { selectionManager } from './SelectionManager.js';
import { buildingManager } from './BuildingManager.js';
import { playSound } from './EffectsManager.js';

const unitPanelEl = document.getElementById('unit-panel');
const resMinerals = document.getElementById('res-minerals');
const resEnergy = document.getElementById('res-energy');
const resPop = document.getElementById('res-pop');
const popChip = resPop.closest('.chip');
const hintEl = document.getElementById('hint');
const alertsEl = document.getElementById('alerts');

const RESOURCE_ICON = { minerals: '&#9670;', energy: '&#9889;' };
const CATEGORY_LABEL = { infantry: 'Infantería', ranged: 'Arqueros', cavalry: 'Caballería', economy: 'Trabajadores' };

function costLabel(cost) {
  if (!cost) return '';
  return RESOURCE_ORDER.filter((t) => cost[t]).map((t) => `${RESOURCE_ICON[t]} ${cost[t]}`).join(' &nbsp; ');
}

// Un botón por cada BuildingData con buildable:true — un edificio nuevo
// aparece acá solo con darlo de alta en data/buildingTypes.js, sin
// tocar este archivo (sección 91).
function buildMenuButtonsHTML() {
  return BUILDABLE_BUILDING_IDS.map((id) => {
    const bd = BUILDING_TYPES[id];
    return `<div class="order-btn build" data-action="build" data-building="${id}">Construir ${bd.name}<br><small>${costLabel(bd.cost)}</small></div>`;
  }).join('');
}

// Texto corto de contrarresto para el panel de una unidad (sección 62:
// "el jugador debe poder inspeccionar ... counters"). Las claves de
// "counters" pueden ser un id de unidad ("cavalry") o una categoría
// ("infantry") — se intenta resolver como unidad primero y, si no
// existe, como categoría (ver CombatManager.computeDamage, que sigue
// exactamente el mismo orden de búsqueda).
function counterKeyLabel(key) {
  return UNIT_TYPES[key]?.name || CATEGORY_LABEL[key] || key;
}
function countersLabel(u) {
  const counters = u.data && u.data.counters;
  if (!counters || Object.keys(counters).length === 0) return '';
  const parts = Object.entries(counters).map(([key, mult]) => `${counterKeyLabel(key)} x${mult}`);
  return `<div class="stat-row"><span>Fuerte contra <b>${parts.join(', ')}</b></span></div>`;
}

class UIManager {
  init() {
    selectionManager.onSelectionChange = () => this.refreshUnitPanel();
    selectionManager.onPlacementModeChange = (mode) => this._onPlacementModeChange(mode);
    unitPanelEl.addEventListener('click', (e) => this._onPanelClick(e));
    this.refreshUnitPanel();
    this.refreshResourceUI();
  }

  // -------------------------------------------------------------
  // barra de recursos
  // -------------------------------------------------------------
  refreshResourceUI() {
    resMinerals.textContent = Math.floor(resourceManager.getAmount('player', 'minerals'));
    resEnergy.textContent = Math.floor(resourceManager.getAmount('player', 'energy'));
    const used = populationManager.used.player, cap = populationManager.cap.player;
    resPop.textContent = `${used} / ${cap}`;
    popChip.classList.toggle('capped', used >= cap);
  }

  // -------------------------------------------------------------
  // panel inferior
  // -------------------------------------------------------------
  refreshUnitPanel() {
    const sel = selectionManager;
    if (sel.selectedBuilding) { unitPanelEl.innerHTML = this._buildingPanelHTML(sel.selectedBuilding); return; }
    if (sel.currentSelection.length === 0) { unitPanelEl.innerHTML = '<div class="empty">Selecciona una unidad</div>'; return; }
    if (sel.currentSelection.length === 1) { unitPanelEl.innerHTML = this._singleUnitHTML(sel.currentSelection[0]); return; }
    unitPanelEl.innerHTML = this._multiUnitHTML(sel.currentSelection);
  }

  _buildingPanelHTML(b) {
    const frac = clamp(b.hp / b.maxHp, 0, 1);
    let body = `<div class="unit-name${b.team === 'enemy' ? ' enemy' : ''}">${b.name}</div>` +
      `<div class="hp-track"><div class="hp-fill${frac < 0.3 ? ' low' : ''}" style="width:${frac * 100}%"></div></div>` +
      `<div class="stat-row"><span>Vida <b>${Math.ceil(b.hp)} / ${b.maxHp}</b></span>` +
      `<span>Población <b>+${b.populationProvided}</b></span></div>`;

    if (b.team !== 'player') {
      body += `<div class="order-btns"><div class="order-btn disabled">Edificio enemigo</div></div>`;
    } else if (b.underConstruction) {
      body += `<div class="construction-track"><div class="construction-label">Construyendo &mdash; ${Math.floor(b.constructionProgress * 100)}%</div>` +
        `<div class="hp-track"><div class="hp-fill" style="width:${b.constructionProgress * 100}%;background:linear-gradient(90deg,#ffb454,#ffe0a0)"></div></div></div>`;
    } else {
      const produces = b.data.produces || [];
      const btns = produces.map((tid) => {
        const ud = UNIT_TYPES[tid];
        const afford = resourceManager.canAfford('player', ud.cost) && populationManager.hasRoomFor('player', ud.populationCost);
        return `<div class="order-btn${afford ? '' : ' disabled'}" data-action="produce" data-unit="${tid}">Producir ${ud.name}<br><small>${costLabel(ud.cost)}</small></div>`;
      }).join('');
      body += `<div class="order-btns">${btns}</div>`;
      if (b.productionQueue.length > 0) {
        const items = b.productionQueue.slice(0, 6).map((item, i) => {
          const ud = UNIT_TYPES[item.unitTypeId];
          const pct = Math.floor((item.progress / item.timeRequired) * 100);
          return `<div class="queue-item${i === 0 ? ' first' : ''}" title="${ud.name} ${pct}%"><div class="qfill" style="height:${pct}%"></div><span style="position:relative;z-index:1;">${ud.name[0]}</span></div>`;
        }).join('');
        body += `<div class="queue-row">${items}</div>`;
      } else {
        body += `<div class="queue-empty">Cola de producción vacía</div>`;
      }
    }
    return `<div class="unit-row"><div class="portrait">&#9733;</div><div class="unit-info">${body}</div></div>`;
  }

  _singleUnitHTML(u) {
    const frac = clamp(u.hp / u.maxHp, 0, 1);
    const isWorker = u.typeId === 'worker';
    const glyph = isWorker ? '&#9881;' : (u.team === 'player' ? '&#9679;' : '&#9670;');
    let stats;
    if (isWorker) {
      const carryTxt = u.carrying > 0 ? `${Math.floor(u.carrying)}/${u.data.carryCapacity} ${u.carryType === 'minerals' ? 'min.' : 'energ.'}` : 'vacío';
      stats = `<span>Vida <b>${Math.ceil(u.hp)}/${u.maxHp}</b></span><span>Vel. <b>${u.moveSpeed}</b></span><span>Carga <b>${carryTxt}</b></span>`;
    } else {
      stats = `<span>Vida <b>${Math.ceil(u.hp)}/${u.maxHp}</b></span><span>Armadura <b>${u.data.armor}</b></span><span>Daño <b>${u.damage}</b></span><span>Alcance <b>${u.range}</b></span><span>Vel. <b>${u.moveSpeed}</b></span>`;
    }
    let btns = `<div class="order-btn" data-action="move">Mover</div>`;
    if (isWorker) {
      btns += buildMenuButtonsHTML();
    } else {
      btns += `<div class="order-btn" data-action="attack">Atacar</div>`;
    }
    btns += `<div class="order-btn" data-action="hold">Mantener posición</div>`;
    return `<div class="unit-row"><div class="portrait">${glyph}</div><div class="unit-info">` +
      `<div class="unit-name${u.team === 'enemy' ? ' enemy' : ''}${isWorker ? ' worker' : ''}">${u.name}${isWorker ? '' : ` &middot; ${CATEGORY_LABEL[u.data.category] || u.data.category}`}</div>` +
      `<div class="hp-track"><div class="hp-fill${frac < 0.3 ? ' low' : ''}" style="width:${frac * 100}%"></div></div>` +
      `<div class="stat-row">${stats}</div>${isWorker ? '' : countersLabel(u)}<div class="order-btns">${btns}</div></div></div>`;
  }

  _multiUnitHTML(list) {
    const workers = list.filter((u) => u.typeId === 'worker');
    const soldiers = list.filter((u) => u.typeId !== 'worker');
    const chips = list.slice(0, 14).map((u) => `<div class="multi-chip${u.typeId === 'worker' ? ' worker' : ''}">${Math.ceil(u.hp)}hp</div>`).join('');
    let btns = `<div class="order-btn" data-action="move">Mover</div>`;
    if (soldiers.length > 0) btns += `<div class="order-btn" data-action="attack">Atacar</div>`;
    if (workers.length > 0) btns += buildMenuButtonsHTML();
    btns += `<div class="order-btn" data-action="hold">Mantener posición</div>`;
    return `<div class="unit-row"><div class="portrait">${list.length}</div><div class="unit-info">` +
      `<div class="unit-name">${list.length} unidades (${soldiers.length} soldados, ${workers.length} trab.)</div>` +
      `<div class="multi-list">${chips}</div><div class="order-btns">${btns}</div></div></div>`;
  }

  // -------------------------------------------------------------
  // interacción
  // -------------------------------------------------------------
  _onPanelClick(e) {
    const btn = e.target.closest('.order-btn');
    if (!btn || btn.classList.contains('disabled')) return;
    const action = btn.dataset.action;
    const sel = selectionManager;

    if (action === 'produce') {
      const b = sel.selectedBuilding;
      if (!b) return;
      const ok = buildingManager.enqueueProduction(b, btn.dataset.unit);
      if (!ok) this.showAlert('Recursos o población insuficientes', 'warn');
      this.refreshUnitPanel();
      return;
    }

    const units = sel.currentSelection;
    if (action === 'hold') {
      units.forEach((u) => {
        u.target = null; u.destination = null; u.path = null;
        if (u.typeId === 'worker') u.task = null;
      });
      this.flashHint('Manteniendo posición');
      playSound('confirm');
    } else if (action === 'move') {
      this.flashHint('Click derecho en el terreno para mover');
    } else if (action === 'attack') {
      this.flashHint('Click derecho sobre un enemigo para atacar');
    } else if (action === 'build') {
      const buildingId = btn.dataset.building;
      const bd = BUILDING_TYPES[buildingId];
      if (!resourceManager.canAfford('player', bd.cost)) {
        this.showAlert('Minerales o energía insuficientes', 'warn');
        return;
      }
      sel.startPlacement(buildingId);
    }
  }

  _onPlacementModeChange(mode) {
    if (mode) {
      const data = BUILDING_TYPES[mode.buildingTypeId];
      hintEl.textContent = `Click en el terreno para construir: ${data.name} (click derecho cancela)`;
      hintEl.style.opacity = '1';
    } else {
      hintEl.style.opacity = '0';
    }
  }

  // -------------------------------------------------------------
  // pistas / alertas
  // -------------------------------------------------------------
  flashHint(text) {
    hintEl.textContent = text;
    hintEl.style.opacity = '1';
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { hintEl.style.opacity = '0'; }, 2600);
  }

  showAlert(text, type = 'warn') {
    const now = performance.now();
    if (this._lastAlertText === text && now - (this._lastAlertAt || 0) < 4000) return;
    this._lastAlertText = text; this._lastAlertAt = now;
    const el = document.createElement('div');
    el.className = 'alert-msg' + (type === 'info' ? ' info' : '');
    el.textContent = text;
    alertsEl.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, 3400);
    playSound(type === 'info' ? 'confirm' : 'error');
  }
}

export const uiManager = new UIManager();
