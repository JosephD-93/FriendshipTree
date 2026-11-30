import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { dailyPlannerTouchTransform } from './build/dailyPlannerTouchTransform.js'

// The Android package version is the single source of truth.
const gradle = readFileSync(new URL('./android/app/build.gradle', import.meta.url), 'utf8')
const version = gradle.match(/^\s*versionName\s+"(\d+\.\d+\.\d+)"\s*$/m)?.[1]
if (!version) throw new Error('Cannot determine FriendshipTree Android version')

export default defineConfig({
  define: { __FRIENDSHIPTREE_VERSION__: JSON.stringify(version) },
  plugins: [dailyPlannerTouchTransform(), react()],
  base: './',
  build: {
    outDir: 'dist',
  }
})