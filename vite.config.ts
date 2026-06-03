import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, existsSync, mkdirSync } from 'fs';
import { resolve } from 'path';

function copyWasm() {
  return {
    name: 'copy-sql-wasm',
    buildStart() {
      const src = resolve('node_modules/sql.js/dist/sql-wasm.wasm');
      const destDir = resolve('public');
      const dest = resolve('public/sql-wasm.wasm');
      if (!existsSync(destDir)) mkdirSync(destDir, { recursive: true });
      if (existsSync(src)) copyFileSync(src, dest);
    },
  };
}

export default defineConfig({
  plugins: [react(), copyWasm()],
});
