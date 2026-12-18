import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync } from 'fs'

// Copie les fichiers PWA à la racine du build (projet à plat)
const copyStatic = () => ({
  name: 'copy-static',
  closeBundle() {
    for (const f of ['manifest.json', 'sw.js', 'icon-192.png', 'icon-512.png']) {
      copyFileSync(f, 'dist/' + f)
    }
  },
})

export default defineConfig({ plugins: [react(), copyStatic()] })
