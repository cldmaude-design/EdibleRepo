import { defineConfig } from 'vite';

// Relative asset paths so the build works under GitHub Pages' /EdibleRepo/ subpath.
export default defineConfig({
  base: './',
});
