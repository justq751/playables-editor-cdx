import { defineConfig } from 'vite';
export default defineConfig({
  build: {
    lib: { entry: 'src/runtime/entry.ts', formats: ['iife'], name: 'PA', fileName: () => 'runtime.js' },
    outDir: 'runtime-dist', minify: true,
  },
});

