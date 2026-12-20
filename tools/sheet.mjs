// node tools/sheet.mjs <carpeta-de-tour> [columnas=5] [ancho=340]  -> <carpeta>/all.png: hoja de contactos con todos los fotogramas, en orden
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const [dir, colsArg = '5', wArg = '340'] = process.argv.slice(2)
const fr = fs.readdirSync(path.join(dir, 'frames')).filter((f) => f.endsWith('.png')).sort()
const tmp = path.join(dir, '.sheet'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp)
fr.forEach((f, i) => fs.copyFileSync(path.join(dir, 'frames', f), path.join(tmp, String(i + 1).padStart(3, '0') + '.png')))
const cols = +colsArg
execFileSync('ffmpeg', ['-y', '-framerate', '1', '-i', path.join(tmp, '%03d.png'), '-vf', `scale=${wArg}:-1,tile=${cols}x${Math.ceil(fr.length / cols)}`, '-frames:v', '1', path.join(dir, 'all.png')], { stdio: 'ignore' })
fs.rmSync(tmp, { recursive: true, force: true })
console.log(fr.length, 'fotogramas ->', path.join(dir, 'all.png'))
