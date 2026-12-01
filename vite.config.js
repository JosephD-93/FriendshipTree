import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The Android package version is the single source of truth.
const gradle = readFileSync(new URL('./android/app/build.gradle', import.meta.url), 'utf8')
const version = gradle.match(/^\s*versionName\s+"(\d+\.\d+\.\d+)"\s*$/m)?.[1]
if (!version) throw new Error('Cannot determine FriendshipTree Android version')

export default defineConfig({
  define: { __FRIENDSHIPTREE_VERSION__: JSON.stringify(version) },
  // DailyActivityGrid now owns its touch controller directly.
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
  }
})