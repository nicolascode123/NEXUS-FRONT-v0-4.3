# NEXUS FRONT — v0.3 (arquitectura modular + economía real)

RTS 3D para navegador (Three.js/WebGL). Esta versión reconstruye la base
técnica de la v0.2 sobre módulos ES + Vite y añade el primer bucle
económico real del juego: recolección de recursos, trabajadores,
construcción y producción de unidades con coste y población de verdad.

## Qué cambia respecto a v0.2

**Arquitectura (Fase 0 — sección 81/91 del documento maestro)**
- De `<script>` clásicos en scope global → módulos ES (`import`/`export`)
  organizados en `core/`, `data/`, `world/`, `entities/`, `managers/`, `ai/`.
- De constantes y clases hardcodeadas → **datos** (`UnitData`,
  `BuildingData`, sitios del mapa) separados de la lógica, tal como pide
  la sección 82-84: añadir una unidad o un edificio nuevo es agregar una
  entrada en `src/data/`, no tocar las clases.
- De un único archivo `units.js` con todo mezclado → managers separados
  con una responsabilidad cada uno (`ResourceManager`, `PopulationManager`,
  `UnitManager`, `BuildingManager`, `GatherManager`, `SelectionManager`,
  `MovementManager`, `CombatManager`, `CameraManager`, `MinimapManager`,
  `UIManager`, `EffectsManager`, `AIManager`).
- Se verificó que el grafo de imports **no tiene dependencias
  circulares** (ver nota al final sobre cómo se probó todo esto).

**Economía real (Fases 2 y 3 del documento maestro)**
- Nodos de recurso en el mapa (minerales/energía) que se agotan de verdad.
- Trabajador nuevo: recolecta, deposita, y busca un nodo alternativo si
  el suyo se agota (sección 9).
- Centro de Mando de **ambos** bandos (antes solo existía el del
  jugador), con cola de producción real (coste + tiempo + población).
- Cuartel: primer edificio construible. Un trabajador lo levanta con
  velocidad proporcional a cuántos trabajadores ayudan a la vez
  (hasta 3), tal como pide la sección 10.
- Población real: cada unidad cuesta población, cada edificio terminado
  añade tope. La población de una producción en cola se reserva **al
  encolar**, no al terminar — así no se puede encolar de más.
- HUD conectado a datos reales (antes minerales/energía eran texto fijo).

**Más unidades y contrarresto real (secciones 14-15, 37)**
- Tres unidades nuevas, además del Soldado: **Lancero** (melé, fuerte
  contra caballería), **Arquero** (alcance largo, fuerte contra
  infantería, frágil) y **Caballería** (muy rápida, fuerte contra
  arqueros y trabajadores, cuesta 2 de población).
- Dos edificios nuevos: **Rango** (produce arqueros) y **Establo**
  (produce caballería), con su propia malla — no son una copia
  repintada del Cuartel.
- El daño en combate ahora pasa por `armadura` (resta plana) y
  `counters` (multiplicador si el atacante contrarresta al objetivo),
  en vez de ser siempre el mismo número — ver `CombatManager.computeDamage`.
- El modelo de infantería (Soldado/Lancero/Arquero) se generalizó a un
  solo generador de malla (`entities/meshes/infantryMesh.js`) que
  cambia el arma/accesorio según la unidad, en vez de triplicar el
  archivo — así una infantería nueva no necesita rehacer el esqueleto.
- El panel de unidad ahora muestra armadura y "fuerte contra" cuando
  aplica (sección 62: inspeccionar bonificaciones/counters).
- El menú de construcción del trabajador ya no es un botón fijo — sale
  un botón por cada `BuildingData` con `buildable:true`, así que un
  edificio nuevo no requiere tocar la UI.

**Se mantiene igual (portado 1:1, sin cambios de comportamiento):**
cámara RTS, terreno/río/vegetación procedural, selección y formaciones,
combate cuerpo a distancia con proyectiles, minimapa.

**Pathfinding real (sección 58)**
- El movimiento por orden del jugador ya no es en línea recta: hay una
  grilla de navegación (`PathfindingManager`) con A* + suavizado de
  ruta por línea de vista, así que las unidades rodean los edificios en
  vez de intentar atravesarlos.
- El río **no** bloquea el paso a propósito — todavía no hay unidades
  navales/transporte (eso es una mecánica futura, sección 36), y
  bloquearlo partiría el mapa en dos mitades inalcanzables entre sí.
- La persecución en combate (perseguir a un objetivo que se mueve)
  sigue siendo movimiento directo, sin pathfinding — es corto alcance y
  recalcular una ruta A* cada cuadro sería carísimo para nada.
- Un edificio bloquea la grilla desde que se coloca (incluso a medio
  construir), no recién cuando termina.

**IA económica y militar del enemigo (Fases 8-9)**
- El enemigo ya no es un ejército estático: arranca con la misma
  economía chica que el jugador (4 trabajadores + 4 soldados) y la hace
  crecer solo — recolecta, construye Cuartel/Rango/Establo en orden, y
  va produciendo trabajadores y ejército mientras tenga recursos y
  población disponibles.
- `AIBrain` no piensa cada cuadro — cada 3 segundos evalúa economía y
  ejército, tal como pide la sección 67 ("no ejecutar toda la lógica
  pesada en cada frame").
- Decisión militar simple pero real (sección 22): si hay unidades del
  jugador cerca de su base, el ejército libre vuelve a defender; si no
  hay amenaza y ya juntó suficientes soldados libres, ataca-mueve hacia
  la base del jugador.
- Deliberadamente NO es todavía el sistema completo de personalidades
  de la sección 20 (agresiva/económica/rusher/etc.) — es una única
  personalidad "equilibrada" razonable. Eso es la Fase 11, y recién
  tiene sentido con esta base ya funcionando.

**Niebla de guerra (secciones 17 y 35)**
- Nueva grilla de visión (`FogOfWarManager`) con tres estados por
  celda: sin descubrir (negro), explorada (atenuada) y visible ahora
  mismo. Se recalcula varias veces por segundo, no cada cuadro.
- Las **unidades** enemigas solo se muestran con visión directa ahora
  mismo (se mueven, no tiene sentido seguir "viéndolas" a ciegas); los
  **edificios** enemigos y los nodos de recurso, una vez explorados,
  se quedan mostrándose (son estáticos — "ya sé que está ahí"), tal
  como hacen la mayoría de los RTS clásicos.
- El minimapa respeta lo mismo: nada del enemigo aparece hasta
  descubrirlo.
- Deliberadamente **asimétrico** todavía: esto oculta al enemigo *del
  jugador*, pero la IA enemiga (`AIEconomy`/`AIMilitary`) sigue viendo
  todo el mapa como antes. Que la IA también pierda omnisciencia y
  tenga que recordar/rastrear lo que vio (sección 18, "memoria de IA")
  es la evolución natural de esto — ver Roadmap.

**Lo que sigue sin existir todavía** (deliberado — ver Roadmap):
memoria de IA / scouting, personalidades múltiples, unidades de asedio,
eras/tecnología, héroes/poderes, campaña.

## Cómo ejecutarla

Ya no abre con doble-click — ahora usa Vite, así que hace falta Node.js
instalado (18+) y una primera vez con conexión a internet para bajar
las dependencias:

```bash
cd NEXUS-FRONT-v0.3
npm install
npm run dev
```

Abre la URL que imprime Vite (normalmente `http://localhost:5173`).

Para generar una build estática (por si la quieres subir a un hosting):

```bash
npm run build   # genera dist/
npm run preview # la sirve localmente para probarla
```

## Controles

Los mismos que v0.2, más los nuevos relacionados con trabajadores:

| Acción                         | Control                                     |
|---------------------------------|----------------------------------------------|
| Mover cámara                    | `W A S D` o flechas                          |
| Zoom                             | Rueda del mouse                              |
| Rotar cámara                    | Arrastrar con el botón central del mouse     |
| Seleccionar                     | Click izquierdo / arrastrar / `Shift`+click  |
| Mover                            | Click derecho sobre el terreno               |
| Atacar (soldados)               | Click derecho sobre una unidad enemiga       |
| Recolectar (trabajadores)       | Click derecho sobre un nodo de recurso       |
| Ayudar a construir (trabajadores)| Click derecho sobre una obra en curso        |
| Construir (Cuartel/Rango/Establo) | Botón en el panel → click en el terreno |
| Producir unidad                  | Selecciona el Centro de Mando/Cuartel → botón|

## Cómo se probó (importante, léelo)

Este entorno no tiene acceso a red, así que **no pude ejecutar
`npm install` ni abrir un navegador real aquí** — ninguna de las dos
cosas es posible sin descargar paquetes de npm. Lo que sí hice:

1. Cada archivo pasa `node --check` (sintaxis válida).
2. Un verificador propio confirma que **todos** los `import`/`export`
   entre los ~30 módulos resuelven correctamente (sin nombres que no
   existen, sin rutas rotas) y que el grafo **no tiene ciclos**.
3. Construí un arnés de pruebas con un `three` y un DOM de mentira
   (matemática de vectores real, todo lo demás simulado) para poder
   **ejecutar el juego real dentro de Node** sin navegador, y simulé
   cientos de frames del bucle principal cubriendo: recolección
   completa (nodo → depositar), construcción del Cuartel de principio
   a fin, producción en cola con reserva de población, muerte de una
   unidad y liberación de su población, combate con daño real,
   detección de la IA enemiga, agotamiento de un nodo a mitad de
   recolección, y las seis variantes del panel de la interfaz.

Esa batería de pruebas encontró y corrigió **nueve** bugs reales antes
de entregarte esto (no solo errores de sintaxis) — el noveno lo
encontraste vos jugándolo, no yo: ver el bug de la niebla más abajo,
es el más importante de toda la lista.- Un **interbloqueo** en el trabajador: `GatherManager` medía la
  distancia de llegada en 3D (incluyendo la altura del terreno) mientras
  que el movimiento la medía en plano — en terreno con desnivel, el
  trabajador podía quedarse congelado a mitad de camino para siempre.
  Ahora los dos usan el mismo criterio.
- La **población se sumaba al terminar de producirse**, no al encolar
  — eso permitía encolar más unidades de las que realmente había sitio
  y pasarse del tope. Ahora se reserva al encolar, igual que los
  recursos.
- `BuildingManager` producía siempre un "Soldado" genérico sin importar
  qué se hubiera encolado — nunca pasaba el tipo real de unidad al
  crearla. Lanceros, arqueros y caballería se "producían" pero salían
  como Soldados. Corregido pasando el `typeId` de punta a punta.
- Los `counters` de las unidades mezclaban claves por id ("cavalry") y
  por categoría ("infantry") sin que el cálculo de daño supiera
  distinguirlas — la Caballería nunca aplicaba su bono real contra
  Arqueros. `computeDamage` ahora prueba primero el id exacto y cae a
  la categoría si no hay nada más específico.
- Al calibrar el pathfinding, la orilla del río resultó tener pendiente
  suficiente como para que la grilla la marcara "intransitable" —
  partiendo el mapa en dos mitades que ninguna unidad podía cruzar
  caminando (afectaba cualquier ruta entre ambas bases). Se ajustó el
  umbral de pendiente para que solo bloquee cerros genuinamente
  empinados, no la orilla del río.
- Una unidad que dejaba de atacar (su objetivo moría o se ordenaba
  moverse a otro lado) podía quedar congelada para siempre con
  `state:'attacking'` pegado: la lógica de movimiento dependía del
  estado del cuadro anterior en vez de solo mirar si tenía un objetivo
  activo ahora mismo, así que nada volvía a tocarla. Es el tipo de bug
  que un chequeo de sintaxis jamás iba a encontrar — solo apareció al
  simular una secuencia real de "atacar, después mover a otro lado".
- El temporizador inicial de `AIBrain` era un número aleatorio entre 0
  y 3s — con una probabilidad chica pero real (~0.5%), la IA podía
  "pensar" por primera vez en el primerísimo cuadro de la partida. Más
  que un bug de lógica, era una inconsistencia rara de perseguir si
  aparecía; se acotó el rango para que la primera decisión tarde al
  menos 1.5s, algo también más natural que "decide algo a los 16ms".
- **El grande de esta pasada, reportado jugándolo de verdad:** la
  niebla tapaba también al jugador, no solo al enemigo. La causa era
  de renderizado, no de lógica — el "agujero" transparente de la
  niebla se dibujaba con la orientación de mundo invertida sobre un
  plano rotado en 3D (un error de mapeo de textura/UV que no hay forma
  confiable de detectar sin ver el resultado renderizado). Se
  reescribió con una técnica distinta que reutiliza la misma fórmula
  de posición ya probada de los nodos de recurso/vegetación/pathfinding
  (celdas instanciadas en vez de una textura sobre un plano rotado),
  para no depender de esa cuenta de rotación/UV en absoluto. Se agregó
  además una prueba dedicada a esto exacto: que lo del jugador nunca
  se oculte, pase lo que pase con la niebla.

Dicho todo esto: lo que **no** pude comprobar es cómo se ve y se siente
jugando de verdad (cámara, proporciones, si el Cuartel queda bien
plantado en el terreno, si el ritmo de recolección es divertido, etc.).
Cuando lo pruebes, decime qué ajustar.

## Estructura del proyecto

```
NEXUS-FRONT-v0.3/
├── index.html              Shell HTML + <script type="module" src="/src/main.js">
├── package.json / vite.config.js
├── src/
│   ├── main.js              Punto de entrada: arma el estado inicial y corre el bucle.
│   ├── core/                 constants.js, mathUtils.js, SceneSetup.js (renderer/escena/cámara/luces).
│   ├── data/                  UnitData, BuildingData, colores de equipo, sitios del mapa — TODO configurable.
│   ├── world/                 TerrainSystem, SkySystem, VegetationSystem, ResourceNodeSystem, GlbPreview.
│   ├── entities/               Entity (base), Unit, Worker, Building + entities/meshes/.
│   ├── managers/               Un archivo por sistema, incluye PathfindingManager (grilla + A*)
│   │                            y FogOfWarManager (grilla de visión + niebla renderizada).
│   └── ai/                    AIManager (combate reactivo, cada cuadro) + AIBrain/AIEconomy/AIMilitary
│                                (decisiones cada 3s — economía, construcción, ejército).
└── public/assets/              Igual que v0.2 (el .glb de prueba, README de texturas/audio).
```

## Roadmap sugerido (siguiendo el orden de fases del documento maestro)

1. **Personalidades de IA** (sección 20-21): hoy hay una sola
   personalidad "equilibrada". Falta que distintas partidas puedan
   tener una IA agresiva/económica/rusher/defensiva con prioridades y
   umbrales distintos — la arquitectura (`AIBrain` recibe el equipo,
   `AIEconomy`/`AIMilitary` son funciones puras) ya está pensada para
   que esto sea agregar un `PersonalityData` que las parametrice, no
   reescribirlas.
2. **Memoria de IA y niebla simétrica** (sección 18): que la IA enemiga
   también pierda la omnisciencia que tiene hoy, y tenga que recordar
   ("vi trabajadores acá", "esta expansión estaba débil") en vez de
   saber todo el mapa en tiempo real.
3. **Unidades de asedio y edificios defensivos** (secciones 37-38, 73):
   torres, muros, catapultas — la arquitectura de datos ya está lista
   para esto (es agregar entradas en `unitTypes.js`/`buildingTypes.js`).
4. Sustituir los soldados/trabajadores de primitivas por los `.glb`
   reales con animación esquelética (la carga ya funciona, ver
   `src/world/GlbPreview.js` — solo falta conectarla a `entities/`).

No se aborda todo junto a propósito (sección 93 del documento maestro:
"no implementar todo simultáneamente").
