/* ======================================================================
   src/entities/meshes/cavalryMesh.js
   ----------------------------------------------------------------------
   NUEVO. Caballo + jinete. A diferencia de infantryMesh.js (que
   reutiliza el mismo esqueleto para tres unidades), este es un rig
   distinto porque un caballo no es una persona a pie — pero expone
   exactamente el mismo "contrato" de partes (legL, legR, armL, armR,
   ring, hbGroup, hbFill, weaponTip, collider) que infantryMesh.js, así
   que Unit.js puede animar y combatir con caballería sin saber que por
   dentro es un rig distinto: legL/legR mueven el tren de patas
   izquierdo/derecho (un galope simplificado de 2 tiempos en vez de 4),
   y armR es el brazo del jinete que sostiene el arma.
   ====================================================================== */
import * as THREE from 'three';

export function buildCavalryMesh(colors) {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x5b4534, roughness: 0.8 });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0x2c211a, roughness: 0.9 });
  const tackMat = new THREE.MeshStandardMaterial({ color: colors.dark, roughness: 0.6, metalness: 0.2 });

  const bodyY = 0.95;

  // --- cuerpo del caballo ---
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.05, 4, 8), coatMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, bodyY, 0);
  body.castShadow = true;
  g.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.62, 6), coatMat);
  neck.position.set(0, bodyY + 0.42, 0.62);
  neck.rotation.x = -0.75;
  neck.castShadow = true;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.42), coatMat);
  head.position.set(0, bodyY + 0.72, 0.98);
  head.rotation.x = -0.55;
  head.castShadow = true;
  g.add(head);
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.55), maneMat);
  mane.position.set(0, bodyY + 0.58, 0.55);
  mane.rotation.x = -0.7;
  g.add(mane);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 6), maneMat);
  tail.position.set(0, bodyY - 0.05, -0.68);
  tail.rotation.x = Math.PI / 2 + 0.3;
  g.add(tail);

  // --- patas: dos pivotes (izquierda/derecha), cada uno con la pata
  // delantera y trasera de ese lado — un galope de 2 tiempos alcanza
  // para leerse bien a la escala/zoom de un RTS.
  function makeLegPair(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.24, bodyY - 0.35, 0);
    const front = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.85, 6), coatMat);
    front.position.set(0, -0.42, 0.42); front.castShadow = true;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 6), coatMat);
    back.position.set(0, -0.42, -0.42); back.castShadow = true;
    pivot.add(front, back);
    return pivot;
  }
  const legL = makeLegPair(-1), legR = makeLegPair(1);
  g.add(legL, legR);

  // --- silla y jinete ---
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.5), tackMat);
  saddle.position.set(0, bodyY + 0.42, -0.05);
  g.add(saddle);

  const riderMat = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.55, metalness: 0.25 });
  const riderDarkMat = new THREE.MeshStandardMaterial({ color: colors.dark, roughness: 0.6, metalness: 0.3 });
  const riderY = bodyY + 0.5;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.28), riderMat);
  torso.position.set(0, riderY + 0.32, -0.05);
  torso.castShadow = true;
  g.add(torso);
  const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), riderDarkMat);
  riderHead.position.set(0, riderY + 0.68, -0.05);
  riderHead.castShadow = true;
  g.add(riderHead);

  function makeRiderArm(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.28, riderY + 0.5, -0.05);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.42, 6), riderMat);
    arm.position.y = -0.21; arm.castShadow = true;
    pivot.add(arm);
    return pivot;
  }
  const armL = makeRiderArm(-1), armR = makeRiderArm(1);
  g.add(armL, armR);

  // arma (lanza corta) en el brazo derecho — mismo contrato "weaponTip"
  // que la infantería, para que el impacto/proyectil salga del sitio
  // correcto.
  const lanceGroup = new THREE.Group();
  const lanceShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.85 }));
  lanceShaft.rotation.x = Math.PI / 2.4;
  lanceShaft.position.set(0, -0.3, 0.42);
  lanceGroup.add(lanceShaft);
  const lanceTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 5), new THREE.MeshStandardMaterial({ color: 0x1c1f22, metalness: 0.7, roughness: 0.35 }));
  lanceTip.position.set(0, -0.05, 0.92); lanceTip.rotation.x = Math.PI / 2.4;
  lanceGroup.add(lanceTip);
  const weaponTip = new THREE.Object3D();
  weaponTip.position.set(0, -0.05, 1.0);
  lanceGroup.add(weaponTip);
  armR.add(lanceGroup);

  const ringGeo = new THREE.RingGeometry(0.75, 0.92, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x3fe6d8, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.visible = false;
  g.add(ring);

  const hbGroup = new THREE.Group();
  hbGroup.position.y = 2.35;
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: 0x111417, transparent: true, opacity: 0.85, depthTest: false }));
  bg.renderOrder = 10;
  hbGroup.add(bg);
  const fgGeo = new THREE.PlaneGeometry(1.1, 0.11);
  fgGeo.translate(0.55, 0, 0.001);
  const fg = new THREE.Mesh(fgGeo, new THREE.MeshBasicMaterial({ color: 0x59e07a, transparent: true, opacity: 0.95, depthTest: false }));
  fg.position.x = -0.55; fg.renderOrder = 11;
  hbGroup.add(fg);
  hbGroup.visible = false;

  const collider = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.9), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
  collider.position.y = 1.3;
  g.add(collider);

  return { group: g, legL, legR, armL, armR, ring, hbGroup, hbFill: fg, weaponTip, collider };
}
