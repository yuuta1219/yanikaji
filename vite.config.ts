import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { devRoomApi } from './server/devPlugin';

export default defineConfig({
  plugins: [react(), devRoomApi()],
  base: './',
  server: { port: 5174, host: true },
});
