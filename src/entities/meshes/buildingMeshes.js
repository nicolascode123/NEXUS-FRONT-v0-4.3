/* ======================================================================
   src/entities/meshes/buildingMeshes.js
   ----------------------------------------------------------------------
   Generadores de malla para edificios. buildCommandCenterMesh() es un
   port directo de buildCommandCenter() en js/units.js (v0.2), con dos
   cambios: ya no fija su propia posición en el mundo (eso lo hace
   Building.js, igual que con las unidades) y el color de cúpula/orbes
   ahora depende del equipo (en v0.2 solo existía el Centro de Mando del
   jugador). buildBarracksMesh() es NUEVO — el primer edificio
   construible del juego (sección 37: "CUARTEL → infantería").
   ====================================================================== */
import * as THREE from 'three';
import { TAU } from '../../core/constants.js';

export function buildCommandCenterMesh(colors) {
  const g = new THREE.Group();
  const platGeo = new THREE.CylinderGeometry(8.5, 9, 1.1, 8);
  const platMat = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.7, metalness: 0.3 });
  const plat = new THREE.Mesh(platGeo, platMat); plat.position.y = 0.55; plat.castShadow = true; plat.receiveShadow = true;
  g.add(plat);

  const coreGeo = new THREE.CylinderGeometry(3.4, 4.4, 5.5, 8);
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x3b4a52, roughness: 0.5, metalness: 0.5 });
  const core = new THREE.Mesh(coreGeo, coreMat); core.position.y = 1.1 + 2.75; core.castShadow = true; core.receiveShadow = true;
  g.add(core);

  const domeGeo = new THREE.SphereGeometry(3.0, 10, 8, 0, TAU, 0, Math.PI / 2);
  const domeMat = new THREE.MeshStandardMaterial({ color: colors.accent, roughness: 0.25, metalness: 0.2, emissive: colors.accent, emissiveIntensity: 0.35 });
  const dome = new THREE.Mesh(domeGeo, domeMat); dome.position.y = 1.1 + 5.5; dome.castShadow = true;
  g.add(dome);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.2, 0.6), new THREE.MeshStandardMaterial({ color: 0x232b31, roughness: 0.6, metalness: 0.4 }));
    pylon.position.set(Math.cos(a) * 6.6, 1.1 + 2.1, Math.sin(a) * 6.6);
    pylon.castShadow = true;
    g.add(pylon);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshStandardMaterial({ color: colors.accent, emissive: colors.accent, emissiveIntensity: 2 }));
    orb.position.set(Math.cos(a) * 6.6, 1.1 + 4.3, Math.sin(a) * 6.6);
    g.add(orb);
  }
  const pl = new THREE.PointLight(colors.accent, 1.1, 22);
  pl.position.set(0, 6, 0);
  g.add(pl);

  const colliderGeo = new THREE.CylinderGeometry(9, 9, 7, 8);
  const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });
  const collider = new THREE.Mesh(colliderGeo, colliderMat);
  collider.position.set(0, 3.5, 0);
  g.add(collider);

  return { group: g, collider, bodyMeshes: [plat, core, dome] };
}

export function buildBarracksMesh(colors) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.6, 5.4), new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.75 }));
  base.position.y = 0.3; base.castShadow = true; base.receiveShadow = true;
  g.add(base);

  const hall = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.6, 4.4), new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.7, metalness: 0.15 }));
  hall.position.y = 0.6 + 1.3; hall.castShadow = true; hall.receiveShadow = true;
  g.add(hall);

  const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 5.6, 3), new THREE.MeshStandardMaterial({ color: colors.dark, roughness: 0.6, metalness: 0.2 }));
  roof.rotation.z = Math.PI / 2;
  roof.position.y = 0.6 + 2.6 + 1.05;
  roof.castShadow = true;
  g.add(roof);

  const gate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.7, 0.3), new THREE.MeshStandardMaterial({ color: 0x0d1114, roughness: 0.9 }));
  gate.position.set(0, 0.6 + 0.95, 2.2);
  g.add(gate);

  for (const sign of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x232b31, roughness: 0.6, metalness: 0.4 }));
    pylon.position.set(sign * 2.9, 0.6 + 1.1, 2.4);
    pylon.castShadow = true;
    g.add(pylon);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshStandardMaterial({ color: colors.accent, emissive: colors.accent, emissiveIntensity: 2 }));
    orb.position.set(sign * 2.9, 0.6 + 2.25, 2.4);
    g.add(orb);
  }
  const pl = new THREE.PointLight(colors.accent, 0.7, 14);
  pl.position.set(0, 3.4, 2);
  g.add(pl);

  const colliderGeo = new THREE.BoxGeometry(6.6, 4, 5.6);
  const collider = new THREE.Mesh(colliderGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
  collider.position.set(0, 2, 0);
  g.add(collider);

  return { group: g, collider, bodyMeshes: [base, hall, roof, gate] };
}

export function buildRangeMesh(colors) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.5, 4.8), new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.75 }));
  base.position.y = 0.25; base.castShadow = true; base.receiveShadow = true;
  g.add(base);

  // cobertizo abierto (sin paredes) con techo a cuatro pilares
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.3, 4), new THREE.MeshStandardMaterial({ color: colors.dark, roughness: 0.6, metalness: 0.2 }));
  roof.rotation.y = Math.PI / 4;
  roof.position.set(-1.1, 0.5 + 1.7, -0.6);
  roof.castShadow = true;
  g.add(roof);
  for (const [sx, sz] of [[-1.9, 0.4], [-0.3, 0.4], [-1.9, -1.6], [-0.3, -1.6]]) {
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.1, 6), new THREE.MeshStandardMaterial({ color: 0x232b31, roughness: 0.6, metalness: 0.4 }));
    pylon.position.set(sx, 0.5 + 1.05, sz);
    pylon.castShadow = true;
    g.add(pylon);
  }

  // postes de práctica con diana
  for (const sx of [1.4, 2.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.85 }));
    post.position.set(sx, 0.5 + 0.75, 1.3);
    post.castShadow = true;
    g.add(post);
    const target = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 16), new THREE.MeshStandardMaterial({ color: 0xd8c9a0, roughness: 0.9 }));
    target.rotation.x = Math.PI / 2;
    target.position.set(sx, 0.5 + 1.35, 1.3);
    g.add(target);
    const ring1 = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 16), new THREE.MeshBasicMaterial({ color: colors.accent, side: THREE.DoubleSide }));
    ring1.position.set(sx, 0.5 + 1.36, 1.3);
    g.add(ring1);
  }

  const pl = new THREE.PointLight(colors.accent, 0.6, 12);
  pl.position.set(-1.1, 3, -0.6);
  g.add(pl);

  const collider = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3, 5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
  collider.position.set(0, 1.5, 0);
  g.add(collider);

  return { group: g, collider, bodyMeshes: [base, roof] };
}

export function buildStableMesh(colors) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(7, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.75 }));
  base.position.y = 0.3; base.castShadow = true; base.receiveShadow = true;
  g.add(base);

  const hall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.1, 5.2), new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.7, metalness: 0.15 }));
  hall.position.set(-0.7, 0.6 + 1.05, 0); hall.castShadow = true; hall.receiveShadow = true;
  g.add(hall);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 5.4, 3), new THREE.MeshStandardMaterial({ color: colors.dark, roughness: 0.6, metalness: 0.2 }));
  roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2;
  roof.position.set(-0.7, 0.6 + 2.1 + 0.9, 0);
  roof.castShadow = true;
  g.add(roof);
  const gate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.5, 0.3), new THREE.MeshStandardMaterial({ color: 0x0d1114, roughness: 0.9 }));
  gate.position.set(-0.7, 0.6 + 0.85, 2.65);
  g.add(gate);

  // corral de madera junto al establo
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.9 });
  const corralCorners = [[1.6, -1.8], [3.4, -1.8], [3.4, 1.8], [1.6, 1.8]];
  for (let i = 0; i < 4; i++) {
    const [x1, z1] = corralCorners[i];
    const [x2, z2] = corralCorners[(i + 1) % 4];
    const midX = (x1 + x2) / 2, midZ = (z1 + z2) / 2;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 5), fenceMat);
    rail.rotation.z = Math.PI / 2;
    rail.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    rail.position.set(midX, 0.6 + 0.55, midZ);
    g.add(rail);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 5), fenceMat);
    post.position.set(x1, 0.6 + 0.35, z1);
    g.add(post);
  }
  const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xc9a94a, roughness: 1 }));
  hay.rotation.z = Math.PI / 2;
  hay.position.set(2.5, 0.6 + 0.35, 0);
  g.add(hay);

  for (const sign of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 2, 6), new THREE.MeshStandardMaterial({ color: 0x232b31, roughness: 0.6, metalness: 0.4 }));
    pylon.position.set(-0.7 + sign * 2.7, 0.6 + 1, 2.8);
    pylon.castShadow = true;
    g.add(pylon);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshStandardMaterial({ color: colors.accent, emissive: colors.accent, emissiveIntensity: 2 }));
    orb.position.set(-0.7 + sign * 2.7, 0.6 + 2.05, 2.8);
    g.add(orb);
  }
  const pl = new THREE.PointLight(colors.accent, 0.7, 14);
  pl.position.set(-0.7, 3.3, 2.4);
  g.add(pl);

  const collider = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4, 6.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
  collider.position.set(0.3, 2, 0);
  g.add(collider);

  return { group: g, collider, bodyMeshes: [base, hall, roof, gate] };
}

export const BUILDING_MESH_BUILDERS = {
  commandCenter: buildCommandCenterMesh,
  barracks: buildBarracksMesh,
  range: buildRangeMesh,
  stable: buildStableMesh,
};
