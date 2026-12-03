import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'

// A real index.html takes priority over Vercel rewrites. Make the 3D
// experience the built entry while retaining the React entry for old routes.
function atelierEntry(): Plugin {
  let outputDirectory = ''
  return {
    name: 'atelier-production-entry',
    apply: 'build',
    configResolved(config) {
      outputDirectory = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const entry = resolve(outputDirectory, 'index.html')
      copyFileSync(entry, resolve(outputDirectory, 'classic.html'))
      copyFileSync(resolve(outputDirectory, 'atelier/index.html'), entry)
    },
  }
}

export default defineConfig({
  plugins: [react(), atelierEntry(), {
    name: 'atelier-development-entry',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (request.url === '/' || request.url?.startsWith('/?')) {
          request.url = '/atelier/index.html'
        }
        next()
      })
    },
  }],
})
