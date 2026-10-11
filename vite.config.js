import { defineConfig } from 'vite';

const serverPort = process.env.PORT || 3457;

export default defineConfig({
  root: 'client',
  server: {
    proxy: {
      // 127.0.0.1, not localhost: the server binds IPv4 loopback only, and
      // Node resolves localhost to ::1 first.
      '/api': `http://127.0.0.1:${serverPort}`,
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
});
