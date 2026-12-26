import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const publicRoot = 'public'
const protectedModels = /\.(?:glb|gltf|fbx|blend|unitypackage|vrm)$/i

function publicModels(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return publicModels(path)
    return protectedModels.test(entry.name) ? [path] : []
  })
}

if (process.env.VERCEL) {
  if (existsSync(join(publicRoot, 'mascot'))) {
    throw new Error('Private mascot assets reached the Vercel build. Check .vercelignore before deploying.')
  }
  const models = publicModels(publicRoot)
  if (models.length) {
    throw new Error('3D model files cannot ship in public: ' + models.join(', '))
  }
  console.log('Private mascot assets are excluded from this deployment.')
}
