
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, (process as any).cwd(), '')

  return {
    plugins: [react()],
    optimizeDeps: {
      include: ['exceljs', 'recharts', 'lucide-react', 'react-router-dom', '@tanstack/react-query']
    },
    server: {
      host: true, // 监听所有 IP，必须用于 Docker
      port: 5173, // 明确指定端口
      strictPort: true,
      watch: {
        usePolling: true, // 关键：在 Docker 中必须开启轮询才能检测到文件变化
      },
      proxy: {
        '/api': {
          target: 'http://backend:3001', // 使用 docker service name
          changeOrigin: true,
          secure: false,
        },
        '/uploads': {
          target: 'http://backend:3001',
          changeOrigin: true,
          secure: false,
        }
      }
    },
    define: {
      'process.env': JSON.stringify({
        API_KEY: env.API_KEY,
        NODE_ENV: mode,
      }),
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            charts: ['recharts'],
            utils: ['exceljs', 'jspdf', 'html2canvas']
          }
        }
      }
    }
  }
})
