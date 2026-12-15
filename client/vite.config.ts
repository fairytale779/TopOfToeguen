import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    // 로컬 Workers(wrangler dev, 기본 8787)로 API 프록시
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
  // vite preview(외부 테스트 터널)에서도 같은 프록시 사용
  preview: {
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
  },
});
