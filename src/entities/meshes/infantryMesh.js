/* ======================================================================
   src/entities/meshes/infantryMesh.js
   ----------------------------------------------------------------------
   Antes (v0.3 inicial) esto era soldierMesh.js: un único modelo para un
   único tipo de unidad. Ahora que hay tres unidades de infantería/rango
   (Soldado, Lancero, Arquero — sección 14), en vez de triplicar el
   archivo se generalizó: el "esqueleto" (torso/piernas/brazos/cabeza)
   es el mismo para las tres, y solo cambia el arma/accesorio que se
   cuelga del brazo derecho según "loadout". Esto es justamente lo que
   pide la sección 94 del documento maestro: componentes reutilizables
   en vez de duplicar código por cada unidad nueva.

   loadout: 'rifle' (Soldado) | 'spear' (Lancero) | 'bow' (Arquero)
   ====================================================================== */
import * as THREE from 'three';

function attachWeapon(armR, armL, loadout) {
  const weaponMat = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.4, metalness: 0.7 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.85 });
  const weaponGroup = new THREE.Group();
  const weaponTip = new THREE.Object3D();

  if (loadout === 'spear') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), woodMat);
    shaft.rotation.x = Math.PI / 2.3;
    shaft.position.set(0, -0.35, 0.55);
    weaponGroup.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 5), weaponMat);
    tip.position.set(0, -0.1, 1.25); tip.rotation.x = Math.PI / 2.3;
    weaponGroup.add(tip);
    weaponTip.position.set(0, -0.1, 1.35);
    weaponGroup.add(weaponTip);
    // escudo redondo en el brazo izquierdo — el lancero es la infantería "pesada"
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0x3a4149, roughness: 0.6, metalness: 0.35 })
    );
    shield.rotation.z = Math.PI / 2;
    shield.position.set(0, -0.3, 0.1);
    armL.add(shield);
  } else if (loadout === 'bow') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.028, 6, 12, Math.PI * 1.15), woodMat);
    bow.rotation.y = Math.PI / 2; bow.rotation.z = Math.PI / 2;
    bow.position.set(0, -0.35, 0.25);
    weaponGroup.add(bow);
    weaponTip.position.set(0, -0.35, 0.6);
    weaponGroup.add(weaponTip);
  } else {
    const rifle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6), weaponMat);
    rifle.rotation.x = Math.PI / 2;
    rifle.position.set(0, -0.5, 0.45);
    weaponGroup.add(rifle);
    weaponTip.position.set(0, -0.5, 0.92);
    weaponGroup.add(weaponTip);
  }
  armR.add(weaponGroup);
  return { weaponGroup, weaponTip };
}

export function buildInfantryMesh(colors, isEnemy, loadout = 'rifle') {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.55, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: colors.dark, roughness: 0.6, metalness: 0.3 });
  const visorMat = new THREE.MeshStandardMaterial({ color: colors.visor, emissive: colors.visor, emissiveIntensity: 0.9, roughness: 0.3 });

  const hipY = 0.72;

  function makeLeg(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.13, hipY, 0);
    const legGeo = isEnemy ? new THREE.CylinderGeometry(0.11, 0.13, 0.72, 6) : new THREE.CylinderGeometry(0.09, 0.11, 0.72, 6);
    const leg = new THREE.Mesh(legGeo, darkMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    pivot.add(leg);
    return pivot;
  }
  const legL = makeLeg(-1), legR = makeLeg(1);
  g.add(legL, legR);

  const torsoGeo = loadout === 'spear'
    ? new THREE.BoxGeometry(0.56, 0.7, 0.34)
    : (isEnemy ? new THREE.BoxGeometry(0.62, 0.66, 0.36) : new THREE.BoxGeometry(0.5, 0.68, 0.3));
  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.position.y = hipY + 0.36;
  torso.castShadow = true;
  g.add(torso);

  const padGeo = new THREE.BoxGeometry(0.2, 0.2, 0.24);
  const padL = new THREE.Mesh(padGeo, darkMat); padL.position.set(-0.34, hipY + 0.62, 0); padL.castShadow = true;
  const padR = new THREE.Mesh(padGeo, darkMat); padR.position.set(0.34, hipY + 0.62, 0); padR.castShadow = true;
  g.add(padL, padR);

  const headGeo = new THREE.SphereGeometry(0.21, 8, 8);
  const head = new THREE.Mesh(headGeo, darkMat);
  head.position.y = hipY + 0.85;
  head.castShadow = true;
  g.add(head);
  const visorGeo = new THREE.BoxGeometry(0.22, 0.08, 0.06);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, hipY + 0.86, 0.19);
  g.add(visor);

  function makeArm(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.36, hipY + 0.62, 0);
    const armGeo = new THREE.CylinderGeometry(0.075, 0.09, 0.55, 6);
    const arm = new THREE.Mesh(armGeo, bodyMat);
    arm.position.y = -0.27;
    arm.castShadow = true;
    pivot.add(arm);
    return pivot;
  }
  const armL = makeArm(-1), armR = makeArm(1);
  g.add(armL, armR);

  const { weaponTip } = attachWeapon(armR, armL, loadout);
  if (loadout === 'bow') {
    const quiver = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 0.42, 6),
      new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.85 })
    );
    quiver.position.set(0, hipY + 0.55, -0.2); quiver.rotation.x = 0.3;
    g.add(quiver);
  }

  const ringGeo = new THREE.RingGeometry(0.55, 0.7, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: isEnemy ? 0xff4f5e : 0x3fe6d8, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  ring.visible = false;
  g.add(ring);

  // Barra de vida: se añade directamente a la escena (no como hija de
  // "g") para poder orientarla hacia la cámara sin heredar su yaw. Ver
  // Entity.updateHealthBar().
  const hbGroup = new THREE.Group();
  hbGroup.position.y = 1.85;
  const bgGeo = new THREE.PlaneGeometry(1.0, 0.13);
  const bgMat = new THREE.MeshBasicMaterial({ color: 0x111417, transparent: true, opacity: 0.85, depthTest: false });
  const bg = new THREE.Mesh(bgGeo, bgMat); bg.renderOrder = 10;
  hbGroup.add(bg);
  const fgGeo = new THREE.PlaneGeometry(1.0, 0.1);
  fgGeo.translate(0.5, 0, 0.001);
  const fgMat = new THREE.MeshBasicMaterial({ color: 0x59e07a, transparent: true, opacity: 0.95, depthTest: false });
  const fg = new THREE.Mesh(fgGeo, fgMat); fg.position.x = -0.5; fg.renderOrder = 11;
  hbGroup.add(fg);
  hbGroup.visible = false;

  const colliderGeo = new THREE.BoxGeometry(0.9, 1.9, 0.9);
  const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });
  const collider = new THREE.Mesh(colliderGeo, colliderMat);
  collider.position.y = 0.95;
  g.add(collider);

  return { group: g, legL, legR, armL, armR, ring, hbGroup, hbFill: fg, weaponTip, collider };
}
