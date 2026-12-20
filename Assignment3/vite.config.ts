
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { resolve } from 'path'

// https://vite.dev/config/
export default defineConfig({
    plugins: [vue()],
    define: {
        __VUE_OPTIONS_API__: true,
        __VUE_PROD_DEVTOOLS__: false,
        __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false
    },
    server: {
        proxy: {
            '/api': {
                target: 'http://localhost:3000',
                changeOrigin: true
            }
        }
    },
    build: {
        rollupOptions: {
            input: {
                main: resolve(process.cwd(), 'index.html'),
                games: resolve(process.cwd(), 'components/html/gamesPage.html'),
                cart: resolve(process.cwd(), 'components/html/cart.html'),
                sources: resolve(process.cwd(), 'components/html/sourcesPage.html'),
                windowsKeys: resolve(process.cwd(), 'components/html/windowsKeys.html')
            }
        }
    }
})