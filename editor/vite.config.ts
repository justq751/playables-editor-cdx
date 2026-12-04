import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { renameSync } from 'node:fs';
import pkg from './package.json';
export default defineConfig({ plugins: [react(), viteSingleFile(), {name:'editor-name',closeBundle(){renameSync('dist/index.html','dist/editor.html')}}], define: {__APP_VERSION__: JSON.stringify(pkg.version)}, build: {target:'es2022'} });
