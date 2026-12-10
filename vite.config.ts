import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // 프로덕션 소스맵 생성 금지 (소스 노출 방지)
    sourcemap: false,
  },
  plugins: [
    react(),
    cloudflare({
      configPath: './wrangler.jsonc',
    }),
  ],
});
