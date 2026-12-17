import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://hotavocado.github.io/schedule-modal-proto/ by GitHub Pages.
export default defineConfig({
  base: process.env.BASE ?? '/schedule-modal-proto/',
  plugins: [react()],
});
