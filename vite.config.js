import { defineConfig } from 'vite'

export default defineConfig({
  root: 'src/',            // 你的前端源码目录
  publicDir: './assets',
  server:
  {
    host: true,
    open: !('SANDBOX_URL' in process.env || 'CODESANDBOX_HOST' in process.env) // Open if it's not a CodeSandbox
  },
  build: {
    outDir: '../dist',    // 打包到根目录的 dist
    emptyOutDir: true,
    sourcemap: true
  },
  base: './'              // 相对路径，方便本地 file:// 测试
})