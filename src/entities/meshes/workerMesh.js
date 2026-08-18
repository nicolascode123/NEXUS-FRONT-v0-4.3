/* ======================================================================
   src/entities/meshes/workerMesh.js
   ----------------------------------------------------------------------
   NUEVO en v0.3. Modelo de trabajador: mismo enfoque de "primitivas +
   pivotes animables" que el soldado (soldierMesh.js), pero más pequeño,
   sin arma (lleva una herramienta), y con un pequeño indicador flotante
   que se enciende cuando el trabajador va cargado de recurso (sección
   48: "todo debería tener feedback").
   ====================================================================== */
import * as THREE from 'three';

export function buildWorkerMesh(colors) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colors.dark, roughness: 0.7, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.6, metalness: 0.2 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b48a, roughness: 0.8 });

  const hipY = 0.6;

  function makeLeg(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.11, hipY, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.6, 6), bodyMat);
    leg.position.y = -0.3; leg.castShadow = true;
    pivot.add(leg);
    return pivot;
  }
  const legL = makeLeg(-1), legR = makeLeg(1);
  g.add(legL, legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.28), trimMat);
  torso.position.y = hipY + 0.3; torso.castShadow = true;
  g.add(torso);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.2), bodyMat);
  backpack.position.set(0, hipY + 0.34, -0.22); backpack.castShadow = true;
  g.add(backpack);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), skinMat);
  head.position.y = hipY + 0.68; head.castShadow = true;
  g.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 8), bodyMat);
  hat.position.y = hipY + 0.8; g.add(hat);

  function makeArm(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.28, hipY + 0.5, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.46, 6), trimMat);
    arm.position.y = -0.23; arm.castShadow = true;
    pivot.add(arm);
    return pivot;
  }
  const armL = makeArm(-1), armR = makeArm(1);
  g.add(armL, armR);

  // Herramienta (pico) en vez de arma.
  const toolGroup = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5), new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.9 }));
  handle.rotation.z = Math.PI / 2.4;
  toolGroup.add(handle);
  const head2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 4), new THREE.MeshStandardMaterial({ color: 0x8b8f96, metalness: 0.6, roughness: 0.4 }));
  head2.position.set(0.22, 0.2, 0); head2.rotation.z = Math.PI / 2;
  toolGroup.add(head2);
  toolGroup.position.set(0, -0.4, 0.12);
  armR.add(toolGroup);

  // Indicador de carga: pequeño cristal flotante sobre la mochila,
  // oculto por defecto — Worker.js lo enciende/apaga y lo tiñe según
  // el tipo de recurso que lleva encima.
  const carryIndicator = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.12, 0),
    new THREE.MeshStandardMaterial({ color: 0x8fd8ff, emissive: 0x8fd8ff, emissiveIntensity: 0.8 })
  );
  carryIndicator.position.set(0, hipY + 0.62, -0.22);
  carryIndicator.visible = false;
  g.add(carryIndicator);

  const ringGeo = new THREE.RingGeometry(0.5, 0.62, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.visible = false;
  g.add(ring);

  const hbGroup = new THREE.Group();
  hbGroup.position.y = 1.5;
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.11), new THREE.MeshBasicMaterial({ color: 0x111417, transparent: true, opacity: 0.85, depthTest: false }));
  bg.renderOrder = 10;
  hbGroup.add(bg);
  const fgGeo = new THREE.PlaneGeometry(0.85, 0.08);
  fgGeo.translate(0.425, 0, 0.001);
  const fg = new THREE.Mesh(fgGeo, new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.95, depthTest: false }));
  fg.position.x = -0.425; fg.renderOrder = 11;
  hbGroup.add(fg);
  hbGroup.visible = false;

  const collider = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.55, 0.75), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
  collider.position.y = 0.78;
  g.add(collider);

  return { group: g, legL, legR, armL, armR, ring, hbGroup, hbFill: fg, carryIndicator, collider };
}
