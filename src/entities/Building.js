/* ======================================================================
   src/entities/Building.js
   ----------------------------------------------------------------------
   En v0.2 el Centro de Mando era un objeto literal hardcodeado dentro
   de units.js. En v0.3 es una clase genérica dirigida por BuildingData:
   sirve tanto para el Centro de Mando (existe desde el inicio) como
   para el Cuartel (se construye) y cualquier edificio que se añada más
   adelante. La cola de producción y el avance de la construcción los
   conduce managers/BuildingManager.js — esta clase solo guarda el
   estado y sabe dibujarse a sí misma.
   ====================================================================== */
import * as THREE from 'three';
import { scene } from '../core/SceneSetup.js';
import { getTerrainHeight } from '../world/TerrainSystem.js';
import { Entity } from './Entity.js';
import { BUILDING_MESH_BUILDERS } from './meshes/buildingMeshes.js';
import { TEAM_COLORS } from '../data/teamColors.js';
import { getBuildingData } from '../data/buildingTypes.js';

function buildHealthBarGroup(width) {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x111417, transparent: true, opacity: 0.85, depthTest: false })
  );
  bg.renderOrder = 10;
  g.add(bg);
  const fgGeo = new THREE.PlaneGeometry(width, 0.12);
  fgGeo.translate(width / 2, 0, 0.001);
  const fg = new THREE.Mesh(fgGeo, new THREE.MeshBasicMaterial({ color: 0x59e07a, transparent: true, opacity: 0.95, depthTest: false }));
  fg.position.x = -width / 2; fg.renderOrder = 11;
  g.add(fg);
  g.visible = false;
  g.userData.fill = fg;
  return g;
}

export class Building extends Entity {
  constructor(team, typeId, pos) {
    const data = getBuildingData(typeId);
    super(team, data.hp);
    this.typeId = typeId;
    this.data = data;
    this.isDropOff = !!data.isDropOff;
    this.footprint = data.footprint || 6;
    this.populationProvided = data.populationProvided || 0;
    this.underConstruction = !!data.buildable;   // el Centro de Mando (buildable:false) empieza ya terminado
    this.constructionProgress = data.buildable ? 0 : 1;
    this.productionQueue = []; // {unitTypeId, timeRequired, progress}
    this.name = data.name;
    this.state = 'idle';

    const build = BUILDING_MESH_BUILDERS[typeId];
    const parts = build(TEAM_COLORS[team]);
    this.parts = parts;
    this.mesh = parts.group;
    this.mesh.position.copy(pos);
    this.mesh.position.y = getTerrainHeight(pos.x, pos.z);
    this.hbHeight = this.footprint * 0.5 + 2.2;

    this.parts.hbGroup = buildHealthBarGroup(Math.max(1.6, this.footprint * 0.24));
    this.parts.hbFill = this.parts.hbGroup.userData.fill;
    scene.add(this.mesh);
    scene.add(this.parts.hbGroup);

    parts.collider.userData.isBuilding = true;
    parts.collider.userData.building = this;

    if (this.underConstruction) this._applyConstructionVisual();
  }

  _applyConstructionVisual() {
    const t = this.constructionProgress;
    this.mesh.scale.y = 0.1 + t * 0.9;
    this.parts.bodyMeshes.forEach((m) => {
      m.material.transparent = true;
      m.material.opacity = 0.38 + t * 0.62;
    });
  }

  // Devuelve true justo en el frame en que la construcción termina.
  addConstructionProgress(delta) {
    if (!this.underConstruction) return false;
    this.constructionProgress = Math.min(1, this.constructionProgress + delta);
    this._applyConstructionVisual();
    if (this.constructionProgress >= 1) {
      this.underConstruction = false;
      this.mesh.scale.y = 1;
      this.parts.bodyMeshes.forEach((m) => { m.material.opacity = 1; m.material.transparent = false; });
      return true;
    }
    return false;
  }

  canProduce(unitTypeId) {
    return !this.underConstruction && (this.data.produces || []).includes(unitTypeId);
  }

  update(dt, elapsed) {
    this.updateHealthBar(elapsed);
  }
}
