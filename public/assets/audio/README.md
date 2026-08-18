# assets/audio/

Actualmente vacío: todos los sonidos (selección, movimiento, disparo,
impacto, muerte) se generan **proceduralmente** con la Web Audio API en
`src/managers/EffectsManager.js` (funciones `beep`, `noiseBurst`, `playSound`), para que
la demo no dependa de ningún archivo externo.

Para usar clips de audio grabados en su lugar:

1. Coloca los archivos aquí, por ejemplo `assets/audio/shoot.mp3`.
2. En `src/managers/EffectsManager.js`, crea un `<audio>`/`AudioBufferSourceNode` cargado
   desde `assets/audio/shoot.mp3` (con `fetch` + `decodeAudioData`, o más
   simple con la etiqueta `<audio>` y `.play()`).
3. Sustituye la llamada correspondiente dentro de `playSound(kind)` para
   que reproduzca el clip en vez de llamar a `beep()`/`noiseBurst()`.
