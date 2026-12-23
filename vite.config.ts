import { defineConfig, loadEnv } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { compile, paraglideVitePlugin } from '@inlang/paraglide-js'
import { paraglideOptions } from './paraglide-options.ts'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

const config = defineConfig(async ({ command, mode, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (
    mode === 'production' &&
    !env.VITE_SITE_URL &&
    !env.VITE_VERCEL_PROJECT_PRODUCTION_URL
  ) {
    throw new Error(
      'VITE_SITE_URL is required for production builds outside Vercel',
    )
  }

  // The dev server can resolve `src/server.ts` before the Paraglide plugin has written
  // its output, and then answers every request with an error until it is restarted.
  if (command === 'serve' && !isPreview) await compile(paraglideOptions)

  return {
    resolve: { tsconfigPaths: true },
    plugins: [
      devtools(),
      paraglideVitePlugin(paraglideOptions),
      nitro({
        compressPublicAssets: {
          brotli: true,
          gzip: true,
        },
      }),
      tailwindcss(),
      tanstackStart(),
      viteReact(),
    ],
  }
})

export default config
