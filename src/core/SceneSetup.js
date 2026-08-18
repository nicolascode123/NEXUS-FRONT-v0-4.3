/* ======================================================================
   src/core/SceneSetup.js
   ----------------------------------------------------------------------
   Renderer, escena, cámara e iluminación base. En v0.2 esto vivía al
   principio de js/camera.js junto con los controles de cámara RTS; en
   v0.3 se separa: aquí solo el "hardware" de la escena 3D, los
   controles RTS pasan a managers/CameraManager.js.
   ====================================================================== */
import * as THREE from 'three';

export const canvas = document.getElementById('gl-canvas');

export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

export const scene = new THREE.Scene();
export const SKY_COLOR = 0x8fc6dd;
scene.background = new THREE.Color(SKY_COLOR);
scene.fog = new THREE.Fog(SKY_COLOR, 90, 260);

export const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 500);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Iluminación
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x33402a, 0.75);
scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xfff2d8, 1.25);
sun.position.set(-70, 110, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -160; sun.shadow.camera.right = 160;
sun.shadow.camera.top = 160; sun.shadow.camera.bottom = -160;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 320;
sun.shadow.bias = -0.0012;
scene.add(sun);
scene.add(sun.target);
const fillLight = new THREE.DirectionalLight(0xaecdff, 0.25);
fillLight.position.set(60, 50, -60);
scene.add(fillLight);
