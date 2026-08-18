/* ======================================================================
   src/managers/SelectionManager.js
   ----------------------------------------------------------------------
   Ported y ampliado de js/selection.js (v0.2). Diferencias principales:
     - Ahora hay tres tipos de cosa seleccionable (soldados, trabajadores,
       edificios) en vez de una sola clase Unit + un Centro de Mando fijo.
     - El click derecho decide entre CUATRO órdenes posibles, no dos:
       atacar / recolectar / ayudar a construir / mover.
     - "modo colocación": tras pulsar "Construir Cuartel" en la UI, el
       siguiente click izquierdo sobre el terreno coloca el edificio en
       vez de seleccionar.
   No importa UIManager directamente (evita un ciclo): expone
   onSelectionChange, que main.js conecta a uiManager.refreshUnitPanel.
   ====================================================================== */
import * as THREE from 'three';
import { canvas, camera } from '../core/SceneSetup.js';
import { terrainMesh } from '../world/TerrainSystem.js';
import { resourceNodes } from '../world/ResourceNodeSystem.js';
import { unitManager } from './UnitManager.js';
import { buildingManager } from './BuildingManager.js';
import { gatherManager } from './GatherManager.js';
import { issueAttackOrder } from './CombatManager.js';
import { issueMoveOrder } from './MovementManager.js';
import { playSound } from './EffectsManager.js';

class SelectionManager {
  constructor() {
    this.currentSelection = [];
    this.selectedBuilding = null;
    this.placementMode = null; // {buildingTypeId} | null
    this.onSelectionChange = null;
    this.onPlacementModeChange = null;

    this.raycaster = new THREE.Raycaster();
    this.mouseNDC = new THREE.Vector2();
    this.selBoxEl = document.getElementById('selection-box');
    this.hintEl = document.getElementById('hint');

    this.dragging = false; this.dragStartX = 0; this.dragStartY = 0;
    this.mouseDownPos = null;

    this._bindEvents();
  }

  // -------------------------------------------------------------
  // selección
  // -------------------------------------------------------------
  clearSelection() {
    this.currentSelection.forEach((u) => u.setSelected(false));
    this.currentSelection = [];
    this.selectedBuilding = null;
    this._notify();
  }

  setSelection(units) {
    this.currentSelection.forEach((u) => u.setSelected(false));
    this.currentSelection = units.slice();
    this.currentSelection.forEach((u) => u.setSelected(true));
    this.selectedBuilding = null;
    this._notify();
    this.hintEl.style.opacity = 0;
  }

  toggleUnitInSelection(unit) {
    const idx = this.currentSelection.indexOf(unit);
    if (idx >= 0) { unit.setSelected(false); this.currentSelection.splice(idx, 1); }
    else { unit.setSelected(true); this.currentSelection.push(unit); }
    this.selectedBuilding = null;
    this._notify();
  }

  selectBuilding(building) {
    this.currentSelection.forEach((u) => u.setSelected(false));
    this.currentSelection = [];
    this.selectedBuilding = building;
    this._notify();
  }

  startPlacement(buildingTypeId) {
    this.placementMode = { buildingTypeId };
    if (this.onPlacementModeChange) this.onPlacementModeChange(this.placementMode);
  }

  cancelPlacement() {
    this.placementMode = null;
    if (this.onPlacementModeChange) this.onPlacementModeChange(null);
  }

  get selectedWorkers() { return this.currentSelection.filter((u) => u.typeId === 'worker'); }
  get selectedSoldiers() { return this.currentSelection.filter((u) => u.typeId !== 'worker'); }

  _notify() { if (this.onSelectionChange) this.onSelectionChange(); }

  // -------------------------------------------------------------
  // input
  // -------------------------------------------------------------
  _setMouseNDC(e) {
    const r = canvas.getBoundingClientRect();
    this.mouseNDC.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.mouseNDC.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  }

  _pickAt(e, list) {
    this._setMouseNDC(e);
    this.raycaster.setFromCamera(this.mouseNDC, camera);
    return this.raycaster.intersectObjects(list, false);
  }

  _bindEvents() {
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this._onLeftDown(e);
      else if (e.button === 2) this._onRightDown(e);
    });
    window.addEventListener('mousemove', (e) => this._onMouseMove(e));
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this._onLeftUp(e); });
  }

  _onLeftDown(e) {
    if (this.placementMode) return; // se resuelve en _onLeftUp para permitir feedback de arrastre nulo
    this.mouseDownPos = { x: e.clientX, y: e.clientY };
    this.dragging = false;
  }

  _onMouseMove(e) {
    if (!this.mouseDownPos || this.placementMode) return;
    const dx = e.clientX - this.mouseDownPos.x, dy = e.clientY - this.mouseDownPos.y;
    if (!this.dragging && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
      this.dragging = true;
      this.dragStartX = this.mouseDownPos.x; this.dragStartY = this.mouseDownPos.y;
      this.selBoxEl.style.display = 'block';
    }
    if (this.dragging) {
      const x1 = Math.min(this.dragStartX, e.clientX), x2 = Math.max(this.dragStartX, e.clientX);
      const y1 = Math.min(this.dragStartY, e.clientY), y2 = Math.max(this.dragStartY, e.clientY);
      this.selBoxEl.style.left = x1 + 'px'; this.selBoxEl.style.top = y1 + 'px';
      this.selBoxEl.style.width = (x2 - x1) + 'px'; this.selBoxEl.style.height = (y2 - y1) + 'px';
    }
  }

  _onLeftUp(e) {
    if (this.placementMode) {
      this._resolvePlacement(e);
      return;
    }
    if (!this.mouseDownPos) return;

    if (this.dragging) {
      const x1 = Math.min(this.dragStartX, e.clientX), x2 = Math.max(this.dragStartX, e.clientX);
      const y1 = Math.min(this.dragStartY, e.clientY), y2 = Math.max(this.dragStartY, e.clientY);
      const r = canvas.getBoundingClientRect();
      const found = [];
      const v = new THREE.Vector3();
      const candidates = unitManager.soldiers.player.concat(unitManager.workers.player);
      for (let i = 0; i < candidates.length; i++) {
        const u = candidates[i];
        if (u.state === 'dead') continue;
        v.copy(u.mesh.position); v.y += 1;
        v.project(camera);
        const sx = r.left + (v.x * 0.5 + 0.5) * r.width;
        const sy = r.top + (-v.y * 0.5 + 0.5) * r.height;
        if (sx >= x1 && sx <= x2 && sy >= y1 && sy <= y2) found.push(u);
      }
      if (e.shiftKey) {
        found.forEach((u) => { if (!this.currentSelection.includes(u)) this.currentSelection.push(u); u.setSelected(true); });
        this.selectedBuilding = null; this._notify();
      } else {
        this.setSelection(found);
      }
      if (found.length) playSound('select');
      this.selBoxEl.style.display = 'none';
    } else {
      const hits = this._pickAt(e, unitManager.unitColliders.map((u) => u.collider).concat(buildingManager.buildingColliders.map((b) => b.collider)));
      if (hits.length > 0) {
        const obj = hits[0].object;
        if (obj.userData.unit) {
          const u = obj.userData.unit;
          if (u.team === 'player' && u.state !== 'dead') {
            if (e.shiftKey) this.toggleUnitInSelection(u); else this.setSelection([u]);
            playSound('select');
          }
        } else if (obj.userData.isBuilding) {
          this.selectBuilding(obj.userData.building);
          playSound('select');
        }
      } else if (!e.shiftKey) {
        this.clearSelection();
      }
    }
    this.mouseDownPos = null; this.dragging = false;
  }

  _resolvePlacement(e) {
    const hits = this._pickAt(e, [terrainMesh]);
    if (hits.length > 0) {
      const workers = this.selectedWorkers;
      if (workers.length === 0) { playSound('error'); }
      else {
        const built = gatherManager.issueBuildOrder(workers, 'player', this.placementMode.buildingTypeId, hits[0].point);
        if (!built) playSound('error');
      }
    }
    this.cancelPlacement();
  }

  _onRightDown(e) {
    if (this.placementMode) { this.cancelPlacement(); return; }
    if (this.currentSelection.length === 0) return;

    // 1) ¿enemigo? -> orden de ataque (solo a los soldados de la selección)
    const enemyColliders = unitManager.unitColliders
      .filter((u) => u.unit.team === 'enemy' && u.unit.state !== 'dead')
      .map((u) => u.collider);
    const enemyHits = this._pickAt(e, enemyColliders);
    if (enemyHits.length > 0) {
      const soldiers = this.selectedSoldiers;
      if (soldiers.length > 0) issueAttackOrder(soldiers, enemyHits[0].object.userData.unit);
      else playSound('error');
      return;
    }

    // 2) ¿nodo de recurso? -> orden de recolección (solo trabajadores)
    const nodeHits = this._pickAt(e, resourceNodes.map((n) => n.collider));
    if (nodeHits.length > 0) {
      const workers = this.selectedWorkers;
      if (workers.length > 0) gatherManager.issueGatherOrder(workers, nodeHits[0].object.userData.resourceNode);
      else playSound('error');
      return;
    }

    // 3) ¿edificio propio en obra? -> ayudar a construir (solo trabajadores)
    const buildingHits = this._pickAt(e, buildingManager.buildingColliders.map((b) => b.collider));
    if (buildingHits.length > 0) {
      const building = buildingHits[0].object.userData.building;
      if (building.team === 'player' && building.underConstruction) {
        const workers = this.selectedWorkers;
        if (workers.length > 0) gatherManager.issueHelpBuildOrder(workers, building);
        else playSound('error');
        return;
      }
    }

    // 4) terreno -> mover (cancela cualquier tarea de recolección/construcción)
    const groundHits = this._pickAt(e, [terrainMesh]);
    if (groundHits.length > 0) {
      this.currentSelection.forEach((u) => { if (u.typeId === 'worker') gatherManager.cancelTask(u); });
      issueMoveOrder(this.currentSelection, groundHits[0].point);
    }
  }
}

export const selectionManager = new SelectionManager();
