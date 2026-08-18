# assets/textures/

Actualmente vacío: el terreno usa **colores por vértice** (generados por
ruido procedural en `src/world/TerrainSystem.js`) en lugar de texturas de imagen, y el
agua usa un material físico simple con transparencia.

Para añadir texturas reales:

1. Coloca las imágenes aquí, por ejemplo `assets/textures/grass_diffuse.jpg`.
2. En `src/world/TerrainSystem.js`, carga con `new THREE.TextureLoader().load(...)` y
   asígnala como `map` del material del terreno (`MeshStandardMaterial`),
   ajustando `repeat`/`wrapS`/`wrapT` para que se repita sobre los
   300×300 metros del mapa.
3. Puedes combinar el color por vértice existente con una textura usando
   un `onBeforeCompile` o simplemente sustituir `vertexColors:true` por
   un `map` + una textura de mezcla (splatmap) si quieres zonas más
   definidas.
