import { defineConfig } from 'vite';

// Config mínima. base:'./' para que el build (npm run build) también
// pueda abrirse desde una carpeta sin depender de la raíz del dominio.
export default defineConfig({
  base: './',
  server: {
    open: true,
  },
});
