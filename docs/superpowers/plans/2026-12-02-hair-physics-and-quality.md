# Física de pelo (PhysBones → spring bones) y calidad adaptativa de la mascota

> **Para el agente que implementa:** ejecuta las tareas EN ORDEN, una a una, con checkbox (`- [ ]`). Cada tarea dice qué archivos tocar, qué escribir y cómo comprobarla. No hay decisiones de diseño pendientes: si algo no encaja con el código real, para y pregunta antes de inventar. No hagas commits salvo que el dueño lo pida. Lee `node_modules/next/dist/docs/` solo si tocas configuración de Next (este plan no lo necesita).

**Objetivo:** (1) el pelo, las orejas y las cintas de la mascota se mueven como PhysBones de VRChat usando `@pixiv/three-vrm-springbone`, con parámetros exportados de Unity (`physbones.json`) o, mientras no exista, con un fallback inferido por nombres; (2) un gestor de calidad mide el coste real y apaga cosas por niveles con histéresis; (3) una pestaña «Física» en el estudio (`/lab/anim`) controla la física y muestra calidad y métricas.

**Archivos nuevos:** `app/(site)/mascot/physmap.ts`, `physmap.test.ts`, `quality.ts`, `quality.test.ts`, `hair.ts` (todos en `app/(site)/mascot/`), `app/(lab)/lab/anim/Fisica.tsx`.
**Archivos editados:** `app/(site)/mascot/config.ts`, `material.ts`, `stage.ts`, `app/(lab)/lab/anim/AnimLab.tsx`, `package.json` (solo el script `test`).

## Restricciones globales

- `stage.ts`, `clips.ts`, `material.ts`, `director.ts`, `AnimLab.tsx` tienen cambios del dueño SIN commitear: edita encima, nunca hagas `git checkout`/`git stash`/`git restore` sobre ellos.
- No instales nada: `@pixiv/three-vrm-springbone@3.5.5` ya está en `package.json` y `node_modules` (dedupe con `three@0.170.0`, comprobado con `npm ls three`). No toques `next.config.*`.
- Servidor de desarrollo: `npm run dev:safe` en el puerto 3475 (normalmente ya está arrancado; nunca `npm run dev`). `npm run build` puede correr a la vez (Next 16 usa `.next/dev` para dev).
- El panel del navegador va a ~1 fps: verifica por estado (`javascript_tool` evaluando `window.__mascot.stats()`, `read_page`), no por capturas ni por animación visible. Pocas pruebas, rápidas, y para en el primer fallo.
- La mascota solo se dibuja con viewport ≥768 px y puntero fino: antes de verificar en el panel, `resize_window` preset `desktop` (y vuelve a `desktop` al terminar si cambiaste otra cosa).
- Sin emojis nuevos en el código de la web. Comentarios en inglés (como el resto de `mascot/`); textos del estudio en español (como `Lugares.tsx`).
- Baseline: `npx tsc --noEmit -p .` sale limpio (exit 0) a 2026-12-02. Debe seguir así tras cada tarea.

---

## A. Decisiones de diseño (cerradas)

### A1. Librería, no solución propia

Revisado el código real de `@pixiv/three-vrm-springbone@3.5.5` (`node_modules/@pixiv/three-vrm-springbone/lib/three-vrm-springbone.module.js`):

- `VRMSpringBoneJoint(bone, child, settings, colliderGroups)` se construye a mano sin cargar un VRM. `settings = { hitRadius, stiffness, gravityPower, gravityDir: Vector3, dragForce }` es un objeto mutable que `update()` lee en cada paso, así que podemos reescribirlo cada frame.
- `VRMSpringBoneManager`: `addJoint`, `setInitState()`, `reset()`, `update(delta)`; ordena las juntas por dependencias y actualiza él mismo las matrices de los ancestros (el ancestro común se actualiza con sus padres) → funciona justo después de `life.update()`, sin `updateMatrixWorld` extra.
- Colliders: `new VRMSpringBoneCollider(shape)` (es un `Object3D`; se cuelga del hueso) con `VRMSpringBoneColliderShapeSphere({offset, radius, inside})`, `...Capsule({offset, tail, radius, inside})`, `...Plane({offset, normal})`. Los grupos son objetos planos `{ colliders: VRMSpringBoneCollider[] }`. Los radios de shape NO se escalan con la matriz (unidades de mundo).
- Integración: Verlet por llamada: `next = cur + (cur - prev) * (1 - dragForce) + boneAxis * stiffness * delta + gravityDir * gravityPower * delta`, luego normaliza a la longitud del hueso y resuelve colisiones. La inercia NO depende de `delta` → compensamos el drag por paso (A3).
- `child === null` usa `bone.position.normalize()*0.07` como cola: inservible para nosotros → nunca pasamos `null`; para hojas creamos una punta virtual (A2).
- El constructor pone `bone.matrixAutoUpdate = false`. Lo devolvemos a `true` justo después de crear cada junta (la librería llama a `bone.updateMatrix()` ella misma antes y después de cada paso, así que da igual para la simulación, y con `true` el hueso queda coherente cuando la física se apaga o un límite angular reescribe el quaternion).
- Peer `three >=0.137`, ESM puro que importa `three` (misma instancia: `npm ls three` → deduped). Turbopack lo empaqueta sin `transpilePackages`. Se carga por `import()` dinámico junto a `three` (A9), así que no pesa en el bundle inicial (~30 KB min).

Por qué no propia: la librería ya resuelve orden de dependencias, colisiones esfera/cápsula/plano, reset y estado inicial; lo que le falta (límites angulares, curvas, multi-child, viento/inercia, independencia del framerate) se añade por fuera sin tocarla.

### A2. Jerarquía real del GLB y cómo se construyen las cadenas

Inspección de `public/mascot/serene/airi.lite.glb` (532 nodos, altura 1.326 m, metros, escalas ~1):

- Humanoide (`scene.userData.humanoid`): Head (0, 1.088, 0.016), Neck 1.046, Chest 0.884, Hips 0.788, `Left arm` (UpperArm) (0.072, 1.019). Frente = +Z (flequillo en z +0.078), espalda = −Z.
- Nombres duplicados: `Armature, Hips, Spine, Chest, Neck, Head, breast_L, breast_R` (hay `Head/Head` y `.../Custom Freyar_Airi/Armature/Head`). Los huesos de pelo tienen nombre único.
- GLTFLoader sanea `node.name` (espacios→`_`, quita `[ ] . : /`, añade `_1` a duplicados) pero guarda el original en `node.userData.name`. **Siempre buscamos por `userData.name`.**
- Raíces (todas bajo `.../Head/Head$3bbda46f-…` salvo indicación):
  - `backroot$91400b1c-…` → `backPB` (28 hijos) → 28 mechones de 4–7 huesos (129 nodos; largo 0.23–0.51 m).
  - `side root L$…` / `side root R$…` (11 hijos cada una, 34 nodos), `side root low L$…` / `R` (5 nodos).
  - `flont root$…` (flequillo, 8 hijos, 30 nodos), `ring root$…` → `ring root.001` (5 hijos, 26 nodos).
  - `Head_ribbon_root$…` (bajo Head, 11 nodos), `Ribbon_root$…` (bajo `Chest$8d42…`, 6 nodos en cadena).
  - Orejas `ear.001.L/R` → `.002` → `.003` (bajo la Head anidada de Freyar).
  - Los cuernos (`base|Dragon_horns`) son malla rígida sin huesos: no se simulan.
  - Muchas cadenas terminan en hojas `…_end` (colas de Blender).
- Fuera de alcance (no se simulan, ni en fallback): alas `Wing_*`, `breast_*`, `*Pudding*`, `Shoes ribbon*`, y `shadow.ts` (siluetas de la cuenta atrás) y los visores propios del estudio (`AnimLab` modo animación, `MascotLab`).

Reglas de construcción (iguales para JSON y fallback salvo donde se indica):

1. La **raíz** de la cadena no se simula (como PhysBone/DynamicBone: el root queda fijo al padre).
2. Conjunto S = huesos de la cadena (JSON: `bones` ya sin ignorados; fallback: todo el subárbol). Hijos elegibles de un hueso = sus hijos que están en S.
3. Hueso con 1 hijo elegible → junta con `child` = ese hijo.
4. Hueso con >1 hijos elegibles según `multiChild`: `Ignore` (y fallback) → no es junta; `First` → junta con el primer hijo; `Average` → junta con una punta virtual en la media de las posiciones locales de los hijos.
5. Hoja (0 hijos elegibles): JSON → junta solo si `endpoint` no es null, con punta virtual en `endpoint` convertido (A5). Fallback → si su nombre acaba en `_end` no es junta (es la cola de su padre); si no, junta con punta virtual en `leaf.position` (dirección padre→hoja) expresada en local de la hoja ×0.7: `tip = leaf.position.clone().applyQuaternion(leaf.quaternion.clone().invert()).multiplyScalar(0.7)`.
6. Puntas virtuales y colliders se nombran con prefijo `__hair:` y se cuelgan del hueso.
7. `t` de cada junta (para curvas) = profundidad desde la raíz / profundidad máxima de la cadena (raíz 0, hoja más profunda 1).

Resolución de nombres (`findBone`): (a) si hay `path`/`bonePath`, recorrer desde `root` (gltf.scene) segmento a segmento comparando `userData.name`; (b) si no, primer nodo en preorden con `userData.name === nombre` (el preorden da la Head humanoide antes que `Head/Head`); (c) si no, `node.name === PropertyBinding.sanitizeNodeName(nombre)`; (d) si no, el único nodo cuyo `userData.name.split('$')[0] === nombre.split('$')[0]` (si hay varios, falla). Cadena cuya raíz no se resuelve → se salta y cuenta en `missing`. Si se pierden más de la mitad de las cadenas del JSON → se descarta el JSON entero y se usa el fallback (con `console.warn('[mascot] physbones.json does not match the model, using fallback')`).

### A3. Traducción PhysBone → spring bone (fórmulas y rangos)

Para cada junta, valores PhysBone en su `t`: `X_t = X * curveAt(XCurve, t)` (las curvas de VRChat son multiplicadores; curva ausente = 1). `curveAt` interpola linealmente entre los 9 puntos `[t, v]` y satura fuera de [0,1].

| spring bone | fórmula | rango |
|---|---|---|
| `stiffness` (base) | `0.3 + 2.5*pull_t + 1.5*stiffness_t` | clamp [0.1, 4] |
| `drag` (base, a 60 Hz) | `0.75 - 0.9*spring_t` | clamp [0.05, 0.9] |
| `gravityPower` (base) | `abs(gravity_t) * 1.2 * (1 - 0.6*gravityFalloff)` ; signo = `sign(gravity_t)` (negativo = hacia arriba) | [0, 1.2] |
| `hitRadius` (base) | `radius * curveAt(radiusCurve, t) * rootWorldScale` (máx. componente de `root.getWorldScale`) | ≥0 |
| `immobile` | `immobile_t` (solo escala viento/inercia, A6) | [0,1] |
| límite | `None` → sin límite; `Angle`/`Hinge` → cono de `maxAngleX`; `Polar` → cono de `max(maxAngleX, maxAngleZ)` (grados) | 0–180 |
| colisión | `allowCollision === false` → sin colliders | |

Ignorados a propósito (documentado en `physmap.ts`): `stretch`, `maxStretch`, `maxStretchCurve`, `immobileType`, `integration`/`version`, `limitRotation`, `bonesAsSpheres`. Referencia: pelo largo VRChat (pull 0.2, spring 0.2, stiffness 0.2, gravity 0.1, falloff 0) → stiffness 1.1, drag 0.57, gravity 0.12 (≈ pelo VRM típico 1.0/0.4/0.1).

Ajustes globales del estudio (`HairTune`, multiplicadores, por defecto `{ on: true, stiffness: 1, gravity: 1, drag: 1, wind: 0, radius: 1 }`), aplicados cada frame:
- `settings.stiffness = base.stiffness * tune.stiffness`
- `drag60 = clamp(base.drag * tune.drag, 0, 0.95)`; por paso de `h` segundos: `settings.dragForce = 1 - (1 - drag60) ** (h * 60)` (así la inercia es igual a 30, 60 o 144 Hz).
- `G = (0, -sign*base.gravityPower*tune.gravity, 0) + (wind + ext) * (1 - base.immobile)`; `settings.gravityPower = |G|`, `settings.gravityDir = G/|G|` (si `|G| < 1e-6`: power 0, dir (0,-1,0)).
- `settings.hitRadius = base.hitRadius * tune.radius`.
- Rangos de los sliders: rigidez 0.25–3, gravedad 0–3, amortiguación 0.25–2, viento 0–1, radio 0–2 (paso 0.05).

### A4. Fallback (sin `physbones.json`)

Reglas por `userData.name` de la raíz:

| regex de raíz | preset |
|---|---|
| `/^backroot(\$\|$)/`, `/^side root (L\|R)(\$\|$)/`, `/^side root low (L\|R)(\$\|$)/`, `/^ring root(\$\|$)/` | `long` |
| `/^flont root(\$\|$)/` | `bangs` |
| `/^Head_ribbon_root(\$\|$)/`, `/^Ribbon_root(\$\|$)/` | `ribbon` |
| `/^ear\.001\.(L\|R)$/` | `ear` |

Presets (campos PhysBone, mismo mapeo A3, `multiChild: 'Ignore'`, sin curvas, `endpoint: null` → regla 5 de fallback):

| preset | pull | spring | stiffness | gravity | falloff | immobile | radius | límite | colliders |
|---|---|---|---|---|---|---|---|---|---|
| long | 0.2 | 0.2 | 0.2 | 0.1 | 0.5 | 0.3 | 0.012 | Angle 60° | head, neck, chest, hips, shoulderL, shoulderR |
| bangs | 0.35 | 0.15 | 0.35 | 0.05 | 0.5 | 0.5 | 0.008 | Angle 35° | head |
| ribbon | 0.15 | 0.35 | 0.1 | 0.15 | 0 | 0.2 | 0.01 | Angle 70° | head, neck, chest |
| ear | 0.5 | 0.3 | 0.6 | 0 | 0 | 0.6 | 0 | Angle 20° | (ninguno) |

Colliders de fallback, definidos en coordenadas de MUNDO en pose de reposo (tras `createLife`, que baja los brazos) relativos a la posición de mundo del hueso humanoide, y convertidos a local con `bone.worldToLocal()` al crear:

| id | hueso (humanoide) | forma | definición (metros, ejes de mundo) |
|---|---|---|---|
| head | Head | esfera | centro = Head + (0, 0.075, -0.005), r 0.085 |
| neck | Neck | cápsula | Neck → Head, r 0.035 |
| chest | UpperChest si existe, si no Chest | cápsula | Chest + (0,-0.06,-0.01) → Chest + (0,0.10,-0.01), r 0.085 |
| hips | Hips | esfera | centro = Hips + (0,0,-0.01), r 0.1 |
| shoulderL / shoulderR | LeftUpperArm / RightUpperArm | esfera | centro = posición del hueso, r 0.045 |

### A5. Conversión Unity → glTF (colliders y endpoints del JSON)

El GLB sale de UniGLTF con `InverseAxis = UniGLTF.Axes.X` (`tools/unity/WebSpikePrepare.cs:1048`), que conserva los ejes locales de cada hueso y espeja X. El exportador (`tools/unity/PhysBoneExport.cs`) escribe valores locales de Unity SIN convertir. Conversión:
- punto/vector local: `(x, y, z) → (-x, y, z)`
- quaternion: `(x, y, z, w) → (x, -y, -z, w)` (solo si hiciera falta; ver abajo, no la usamos)
- esfera: `offset = conv(position)`, `radius = radius * boneWorldScale`, `inside = insideBounds`.
- cápsula (eje Y local del collider, `height` total con tapas): en espacio Unity `half = max(0, height/2 - radius)`, `a = position + rot*(0,-half,0)`, `b = position + rot*(0,+half,0)`; después `offset = conv(a)`, `tail = conv(b)`. (Rotar en Unity y convertir los puntos evita errores de conversión de quaternions.)
- plano: `normal = conv(rot*(0,1,0))`, `offset = conv(position)`.
- `endpoint`: `conv(endpoint)` como posición local de la punta virtual de cada hoja.
El collider (`VRMSpringBoneCollider`) se añade como hijo del hueso con transform identidad; offset/tail van en el shape (unidades locales del hueso).

### A6. Espacio de simulación, orden en el bucle, viento e inercia de viaje

- Espacio: **mundo** (`joint.center = null`). En `stage.ts` el `root` nunca se mueve: los viajes mueven el canvas por CSS y el encuadre mueve la cámara (`frameShot`). Mundo = espacio del modelo.
- Orden por frame (en cada rama que dibuja de `frame()` y en `drawTwin()`): `life.update(dt)` → `hair.update(dt)` → `draw()` / `t.r.render()`. `dt` es el mismo que recibe `life` (`(now - last)/1000`).
- Pasos: modo `full` → `n = clamp(ceil(dt / (1/30)), 1, 3)`, `h = dt/n`, `manager.update(h)` n veces. Modo `lite` (calidad 2) → acumulador fijo a 30 Hz: `acc += dt; n = min(2, floor(acc*30)); acc -= n/30; h = 1/30`.
- Viento (slider `wind`, 0 por defecto): con `t` = tiempo acumulado, `wind = tune.wind * (0.55*sin(0.9t) + 0.25*sin(2.3t+1.7), 0.08*sin(1.7t), 0.35 + 0.25*sin(1.3t+0.4))` (m/s aprox., mundo).
- Inercia de viaje (`ext`): durante un viaje, `stage.ts` calcula la velocidad en pantalla del centro de la caja de viaje (`tbScreen()`), la pasa a mundo con `wpp = vhBlend / tb.height` (vhBlend = `vh` del plano interpolado entre `tshot.from` y `tshot.to` con `tshot.t`, de `SHOTS`), `v = (vx*wpp, -vy*wpp, 0)`, y llama `hair.setExternal(-0.35*v)` con longitud limitada a 1.2. Fuera de viaje llama `hair.setExternal(null)`. Dentro de `hair` el valor se suaviza con constante de tiempo 0.12 s (`ext += (target - ext) * (1 - exp(-dt/0.12))`). El scroll de la página no genera inercia (ella viaja con la página).

### A7. Teleports, poses bruscas y reset

- `dt > 0.25 s` (vuelta de pestaña oculta, mascota aparcada, iframe dormido) → `reset()` y no se simula ese frame.
- Salto de cabeza: se guarda el quaternion de mundo de la Head humanoide; si entre dos `update` gira más de 40° → `reset()`. Cubre cortes duros de clip, `holdPose`, scrubbing.
- `reset()` = `manager.reset()` + límites/externos a 0: el pelo queda en reposo relativo a la pose actual (sin latigazo).
- Al apagar (`setEnabled(false)`, calidad ≤1, studio «off», reduced motion) → `reset()` y deja de simular; los huesos quedan en su quaternion de reposo con `matrixAutoUpdate = true`.
- Al encender → `reset()` y empieza a simular.
- Gemela: `reset()` cuando llega a su hueco (`arrived` en `drawTwin`).
- Límite angular (post-paso, tras los `n` pasos): para cada junta con `maxAngle > 0`: `ang = 2*acos(min(1, |q·rest|))`; si `ang > max` → `q = rest.clone().slerp(q, max/ang)`, `bone.updateMatrix()`. Los hijos ya simulados este frame usaron la matriz sin limitar: aceptable (se corrige en el siguiente; el render recalcula `matrixWorld` desde los quaternions).

### A8. Reposo, gemela y casco de contorno

- Reposo: al crear `hair` sobre el modelo principal se guarda `root.userData.hairRest = { [userData.name]: [x,y,z,w] }` de todos los huesos de S ANTES de crear juntas. Si `root.userData.hairRest` ya existe (clon), se aplican esos quaternions a los huesos antes de `setInitState()`. Mismo patrón que `root.userData.tposeW` en `life.ts`; `Object3D.clone` copia `userData` por JSON.
- Gemela (`buildTwin`): antes de `clone(root)` se llama `const reattach = hair?.detachHelpers()` (quita del árbol las puntas y colliders `__hair:`) y justo después del clon `reattach?.()`; así el clon no copia `VRMSpringBoneCollider` (su constructor sin shape rompería). Luego se crea un segundo `hair` sobre `troot` (mismo JSON/fallback; su `hairRest` copiado le quita el desplazamiento que tuviera el pelo en el momento del clon). La gemela solo simula con calidad ≥3; si no, su pelo está apagado (en reposo).
- Casco de contorno (`material.ts`): es un `SkinnedMesh` que comparte `skeleton` con la malla original → sigue a los huesos simulados sin hacer nada. Las mallas tienen `frustumCulled = false`, así que no hay problemas de bounds. Las sombras se recalculan con el pelo movido (cada frame o cada N según calidad).
- Materiales: no cambian por la física. La calidad añade un uniform compartido `envQ` (A10).

### A9. Carga del JSON

- `config.ts` añade `export const MASCOT_PHYS: string | null = null` (nombre del archivo dentro de `mascotBase(outfit)`). Con `null` no se pide nada (cero 404 en producción) y se usa el fallback. Cuando el dueño copie `public/mascot/serene/physbones.json`, se cambia a `'physbones.json'`.
- `stage.ts` empieza el `fetch` a la vez que `mats.json` (`physP`), lo espera justo antes de crear `hair` y, si falla o el JSON no valida (`version === 1` y `Array.isArray(chains)`), usa el fallback con `console.warn`.
- `prefers-reduced-motion` → no se crea `hair` en absoluto (pelo estático como hoy): `stats().hair === null` y `stats().reduced === true` (el panel lo muestra como fuente «reduced»).

### A10. Calidad adaptativa

Medición (en `frame()` de `stage.ts`): por cada frame que dibuja se mide `work` = ms de `life.update` + `hair.update` + `draw()` (CPU, `performance.now()`), e `iv` = ms desde el inicio del frame dibujado anterior. Si hay límite de fps activo (lite sin foco, lite con `cost > 5`, o calidad 0), se pasa `iv = null` (el intervalo lo marca el límite, no la carga).

`Governor` (puro, en `quality.ts`), constantes exportadas:

| constante | valor | uso |
|---|---|---|
| `ALPHA` | 0.06 | EMA de `iv` y `work` |
| `WARMUP_MS` | 1000 | se ignoran muestras el primer segundo |
| `RESUME_GAP_MS` / `RESUME_IGNORE_MS` | 250 / 500 | `iv > 250` = reanudación (pestaña oculta, aparcada): se ignora esa muestra y las de los 500 ms siguientes |
| `SPIKE_MS` | 100 | `100 < iv ≤ 250` = pico (GC, compilación): se ignora |
| `AFTER_CHANGE_MS` | 1000 | se ignoran muestras 1 s tras cambiar de nivel |
| `DOWN_IV` / `DOWN_WORK` | 22 / 9 | «sufre»: `avgIv > 22` o `avgWork > 9` (con `iv=null`: solo `avgWork > 9`) |
| `UP_IV` / `UP_WORK` / `UP_WORK_CAPPED` | 18.5 / 5 / 4 | «sobrado»: `avgIv < 18.5` y `avgWork < 5` (con `iv=null`: `avgWork < 4`) |
| `DOWN_HOLD_MS` | 2000 | sufre 2 s seguidos → baja 1 nivel |
| `UP_HOLD_MS` | 12000 | sobrado 12 s seguidos → sube 1 nivel |
| `COOLDOWN_MS` | 3000 | mínimo entre dos cambios |
| `UP_AFTER_DOWN_MS` | 20000 | no sube hasta 20 s después de la última bajada |
| `FLIP_MS` | 15000 | si baja dentro de 15 s tras subir a L → `cap = L-1` (no vuelve a intentarlo: sin parpadeo) |
| `GAIN_MIN` | 0.08 | 3 s después de una bajada (solo modo `iv`): si `avgIv` no mejoró ≥8 % → `noGain++`, si no `noGain = 0`. Con `noGain >= 2` → sube 1 nivel (sin pasar `cap`), `frozen = true` (no más cambios automáticos esta sesión; motivo «sin mejora: límite del navegador o de la pantalla») |

Nivel inicial: guardado (si existe y tiene <7 días) limitado por su `cap`; si no, 4, o 3 si `navigator.hardwareConcurrency <= 4` o `navigator.deviceMemory <= 4`. `lite` (consola de admin) → `cap = 3` siempre. Persistencia: `localStorage['rk-mascot-q'] = {"v":1,"level":L,"cap":C,"t":Date.now()}` en cada cambio automático, todo con try/catch. Forzado: `?q=0..4` en la URL (cualquier build) o `window.__mascotQuality = 0..4` (cualquier build; `null`/`undefined` → vuelve a auto); forzado = governor sin cambios automáticos y sin persistir. `prefers-reduced-motion`: el governor funciona igual (solo afecta a la física, que ya está apagada).

Niveles (tabla `QUALITY` en `quality.ts`; `stage.ts` la aplica en `applyQuality(level)`):

| nivel | pixel ratio | sombra (`rig.shadow.shadow.mapSize`) | refresco de sombra | PCSS (`envQ`) | contornos | física | gemela | límite fps |
|---|---|---|---|---|---|---|---|---|
| 4 Alta | `min(dpr, 2)` | 2048 | cada frame | 2 (16 + 32 muestras, actual) | sí | full | sí (con física) | no |
| 3 Media | `min(dpr, 1.5)` | 2048 | cada frame | 1 (8 + 16) | sí | full | sí (con física) | no |
| 2 Baja | `min(dpr, 1.25)` | 1024 | cada 2 frames | 0 (4 + 8) | sí | lite (30 Hz, solo colliders head+neck) | sí (sin física) | no |
| 1 Mínima | `min(dpr, 1)` | 1024 | cada 3 | 0 | no | off | no | no |
| 0 Emergencia | `min(dpr, 1) * 0.85` | 1024 | cada 6 | 0 | no | off | no | 30 fps (28 ms) |

Cómo se aplica cada cosa (sin recompilar shaders, por eso no se toca `antialias`, `shadowMap.enabled` ni defines):
- Pixel ratio: `renderer.setPixelRatio(pr)` (three reasigna el buffer con su tamaño guardado) y lo mismo en `twin.r` + `twin.key = ''`.
- Tamaño de sombra: si cambia, `rig.shadow.shadow.mapSize.set(s, s); rig.shadow.shadow.map?.dispose(); rig.shadow.shadow.map = null` (three la recrea en el siguiente render de sombras).
- Refresco: variable `shadowEvery` en `draw()` (generaliza el `fc++ % 3` de lite): si `shadowEvery > 1` → `renderer.shadowMap.autoUpdate = false` y `needsUpdate = true` cada `shadowEvery` frames; si 1 → `autoUpdate = true`. `lite` fuerza `shadowEvery >= 3`.
- PCSS: uniform compartido `envQ` en `rig.env` (como `envRim`): un solo `rig.env.envQ.value = q` cambia todos los materiales.
- Contornos: lista de mallas cuyo `name` acaba en `:outline` (las crea `applyLilMaterials`), en `root` y en `twin.root`; `visible = QUALITY[l].outline`.
- Física: `hair.setEnabled(mode !== 'off' && tune.on)` y `hair.setDetail(mode === 'lite' ? 'lite' : 'full')`.
- Gemela: `twinAllowed = QUALITY[l].twin`; `buildTwin` no empieza si `!twinAllowed` (reintenta con `scheduleTwin` cuando vuelva a estar permitida) y `drawTwin` devuelve `false` (el gag se salta, camino ya existente) si `!twinAllowed`.
- Límite de fps: `qcap = QUALITY[l].capMs` en la línea del límite de `frame()`.

---

## B. Tareas

### Tarea 1 — `physmap.ts`: tipos, mapeo y datos de fallback (puro, sin three)

**Crear** `app/(site)/mascot/physmap.ts`. Sin imports (ni `three`), para que `node --experimental-strip-types --test` lo cargue.

```ts
export type V3 = [number, number, number]
export type Curve = [number, number][] | null
export type PbChain = {
  name: string; root: string; path?: string; ignore?: string[]; endpoint: V3 | null
  multiChild?: 'Ignore' | 'First' | 'Average' | string
  pull: number; spring: number; stiffness: number; gravity: number; gravityFalloff?: number
  immobile?: number; immobileType?: string; allowCollision?: boolean
  radius?: number; radiusCurve?: Curve; limitType?: 'None' | 'Angle' | 'Hinge' | 'Polar' | string
  maxAngleX?: number; maxAngleZ?: number; stretch?: number; maxStretch?: number
  pullCurve?: Curve; springCurve?: Curve; stiffnessCurve?: Curve; gravityCurve?: Curve; immobileCurve?: Curve
  maxAngleXCurve?: Curve; maxAngleZCurve?: Curve
  colliders: string[]; bones: string[]
}
export type PbCollider = { id: string; bone: string; bonePath?: string; shape: 'sphere' | 'capsule' | 'plane' | string; radius: number; height: number; position: V3; rotation: [number, number, number, number]; insideBounds?: boolean; bonesAsSpheres?: boolean }
export type PbJson = { version: 1; units?: string; outfit?: string; chains: PbChain[]; colliders: PbCollider[] }
export type HairTune = { on: boolean; stiffness: number; gravity: number; drag: number; wind: number; radius: number }
export const HAIR_TUNE_DEFAULT: HairTune = { on: true, stiffness: 1, gravity: 1, drag: 1, wind: 0, radius: 1 }
export const TUNE_RANGE = { stiffness: [0.25, 3], gravity: [0, 3], drag: [0.25, 2], wind: [0, 1], radius: [0, 2] } as const
/** Spring-bone base values of one joint (before HairTune). */
export type JointBase = { stiffness: number; drag: number; gravityPower: number; gravitySign: 1 | -1; hitRadius: number; immobile: number; maxAngle: number /* radians, 0 = none */ }
```

Funciones exportadas (implementar exactamente A3/A5):
- `isPbJson(x: unknown): x is PbJson` — `version === 1`, `chains` y `colliders` arrays.
- `curveAt(c: Curve | undefined, t: number): number` — null/vacía → 1; lineal entre puntos ordenados por t; satura en los extremos.
- `jointBase(ch: PbChain, t: number, rootScale: number): JointBase` — fórmulas de A3 (curvas incluidas; `maxAngle` en radianes; `allowCollision` no entra aquí).
- `dragForStep(drag60: number, h: number): number` — `1 - (1 - clamp(drag60, 0, 0.95)) ** (h * 60)`.
- `u2g(v: V3): V3` — `[-v[0], v[1], v[2]]`.
- `rotU(q, v: V3): V3` — rota v por el quaternion de Unity q (fórmula estándar `v + 2w(q×v) + 2q×(q×v)`).
- `capsuleEnds(c: PbCollider): { a: V3; b: V3 }` — A5 (en espacio glTF, ya convertidos).
- `planeNormal(c: PbCollider): V3` — `u2g(rotU(rotation, [0,1,0]))`.
- Datos (exactamente las tablas de A4):
  - `export type Preset = 'long' | 'bangs' | 'ribbon' | 'ear'`
  - `FALLBACK_RULES: { re: RegExp; preset: Preset }[]`
  - `FALLBACK_PRESETS: Record<Preset, Omit<PbChain, 'name' | 'root' | 'path' | 'bones' | 'endpoint'>>` (su `colliders` son ids de `FALLBACK_COLLIDERS`; `multiChild: 'Ignore'`, `allowCollision: colliders.length > 0`, curvas null)
  - `FALLBACK_COLLIDERS: FbCollider[]` con `type FbCollider = { id: string; bone: string /* clave humanoide: 'Head', 'Neck', 'UpperChest', 'Hips', 'LeftUpperArm'… */; alt?: string /* clave si `bone` no existe: 'Chest' para chest */; shape: 'sphere' | 'capsule'; a: V3 /* offset en ejes de mundo desde la posición de mundo del hueso: centro (esfera) o primer extremo (cápsula) */; b?: V3 /* cápsula: segundo extremo, offset desde el mismo hueso */; toBone?: string /* cápsula: el segundo extremo es la posición de mundo de este hueso humanoide (neck → 'Head'); excluye b */; r: number }`
  - `export const LITE_COLLIDERS = ['head', 'neck']` (colliders que se mantienen a calidad 2).

Encabezado del archivo: comentario que explica la traducción, los campos ignorados (A3) y que las posiciones de Unity vienen sin convertir (A5).

**Hecho:** `npx tsc --noEmit -p .` limpio.

### Tarea 2 — tests de `physmap.ts`

**Crear** `app/(site)/mascot/physmap.test.ts` (estilo de `app/(site)/lib/age.test.ts`: `node:test`, `node:assert/strict`, `import ... from './physmap.ts'`). Casos (tolerancia 1e-6 salvo indicación):
1. `curveAt(null, 0.3) === 1`; `curveAt([[0,1],[1,0]], 0.25) === 0.75`; satura: `curveAt([[0,2],[1,4]], -1) === 2`, `(…, 2) === 4`.
2. `jointBase` de pelo largo `{pull .2, spring .2, stiffness .2, gravity .1, gravityFalloff 0, radius .03, radiusCurve null, limitType 'Angle', maxAngleX 60}` con t=0, rootScale 1 → stiffness 1.1, drag 0.57, gravityPower 0.12, gravitySign 1, hitRadius 0.03, maxAngle = π/3.
3. Gravedad negativa → `gravitySign === -1`, power positiva. `limitType 'Polar', maxAngleX 20, maxAngleZ 50` → maxAngle 50°. `'None'` → 0. Clamps: pull 1, stiffness 1 → stiffness 4 (clamp); spring 1 → drag 0.05.
4. `dragForStep(0.4, 1/60) ≈ 0.4`; `dragForStep(0.4, 1/30) ≈ 0.64`; `dragForStep(0.99, 1/60) ≈ 0.95`.
5. `u2g([1,2,3])` → `[-1,2,3]`. `capsuleEnds({ position:[0.1,0,0], rotation:[0,0,0,1], height:0.3, radius:0.05, … })` → a `[-0.1,-0.1,0]`, b `[-0.1,0.1,0]`. Con `rotation` 90° en Z (`[0,0,0.7071068,0.7071068]`), height 0.3, r 0.05, position `[0,0,0]`: en Unity `rot*(0,-0.1,0) = (0.1,0,0)` → a ≈ `[-0.1,0,0]`, b ≈ `[0.1,0,0]` (tolerancia 1e-5). Con height < 2r → a = b = position convertida.
6. `isPbJson(docs/mascot-physbones-example.json)` → true (léelo con `fs.readFileSync` relativo a `process.cwd()`); `isPbJson({version:2,chains:[],colliders:[]})` → false.
7. Todo `FALLBACK_RULES` casa con los nombres reales: `'backroot$91400b1c-8cac-45be-9c41-24687617197a'`, `'side root L$fdf2470c-e923-4e1e-8144-1cd6b285d9b1'`, `'side root low R$29c8a689-7316-4636-a541-e62441c45eed'`, `'flont root$6d6630e3-d078-4a84-8014-cdc65cdd7393'`, `'ring root$a277a63a-65cc-46b0-b62d-1d8ca70f50b7'`, `'Head_ribbon_root$694068fc-9842-438f-8c1b-2b336c344261'`, `'Ribbon_root$8f1be475-ac39-4ff9-8b0c-539891082d2e'`, `'ear.001.L'`; y NO casan `'ring root.001'`, `'Ribbon_root.001'`, `'ear.002.L'`, `'Shoes ribbon.L'`, `'Wing_L.000'`.

**Editar** `package.json` → script `test`: añadir `\"app/(site)/mascot/physmap.test.ts\"` a la lista (mismo formato que los existentes).

**Hecho:** `npm test` pasa (todos, incluidos los existentes).

### Tarea 3 — `quality.ts`: tabla de niveles, governor y persistencia (puro)

**Crear** `app/(site)/mascot/quality.ts` sin imports.

```ts
export type Level = 0 | 1 | 2 | 3 | 4
export type QSpec = { prMax: number; prScale: number; shadowSize: 1024 | 2048; shadowEvery: number; pcss: 0 | 1 | 2; outline: boolean; hair: 'full' | 'lite' | 'off'; twin: boolean; twinHair: boolean; capMs: number }
export const QUALITY: Record<Level, QSpec> // exactamente la tabla de A10 (prScale = 0.85 solo en 0; twinHair true solo en 3 y 4)
export const LEVEL_NAME: Record<Level, string> = { 4: 'Alta', 3: 'Media', 2: 'Baja', 1: 'Mínima', 0: 'Emergencia' }
export const pixelRatioFor = (l: Level, dpr: number) => Math.min(dpr || 1, QUALITY[l].prMax) * QUALITY[l].prScale
export const clampLevel = (n: unknown): Level | null // entero 0..4 o null (acepta strings numéricos)
export function readForced(search: string): Level | null // parámetro ?q=
export const Q_KEY = 'rk-mascot-q'; export const Q_TTL = 7 * 24 * 3600 * 1000
export function loadSaved(now: number, store?: Pick<Storage, 'getItem'>): { level: Level; cap: Level } | null // try/catch, v===1, TTL
export function saveLevel(level: Level, cap: Level, now: number, store?: Pick<Storage, 'setItem'>): void // try/catch
export function clearSaved(store?: Pick<Storage, 'removeItem'>): void
export function startLevel(o: { saved: { level: Level; cap: Level } | null; cores?: number; memory?: number; lite: boolean }): { level: Level; cap: Level }
// constantes de A10 exportadas con esos nombres
export type GovEvent = { from: Level; to: Level; reason: string; at: number }
export type GovSnapshot = { level: Level; cap: Level; forced: boolean; frozen: boolean; avgIv: number; avgWork: number; fps: number; last: GovEvent | null; samples: number; ignored: number }
export class Governor {
  constructor(o: { level: Level; cap: Level; now: number; onChange: (e: GovEvent) => void })
  sample(s: { now: number; iv: number | null; work: number }): void
  force(l: Level | null, now: number): void   // null = vuelve a auto (desde el nivel actual), dispara onChange si cambia
  get level(): Level
  snapshot(): GovSnapshot                      // fps = avgIv > 0 ? 1000/avgIv : 0
}
```

Lógica de `sample` (en este orden):
1. Si `forced` o `frozen`: solo actualiza EMAs (para el panel) y sale.
2. Ignorar (y `ignored++`): `now - start < WARMUP_MS`; `iv !== null && iv > RESUME_GAP_MS` (además `resumeUntil = now + RESUME_IGNORE_MS`); `now < resumeUntil`; `iv !== null && iv > SPIKE_MS`; `now - lastChangeAt < AFTER_CHANGE_MS`.
3. EMAs: `avgWork += (work - avgWork) * ALPHA`; si `iv !== null`, `avgIv` igual (primera muestra: asignación directa).
4. Evaluación de «sin mejora» pendiente (si hay bajada en modo iv hace ≥ `COOLDOWN_MS` y no evaluada) según A10.
5. `struggle`/`comfy` según A10 (modo `iv` si esta muestra trae `iv`, si no modo capped). Mantener `struggleSince` / `comfySince` (se ponen a `null` cuando la condición deja de cumplirse).
6. Bajar si `struggle` sostenido `DOWN_HOLD_MS`, `level > 0`, `now - lastChangeAt >= COOLDOWN_MS`. Si `now - lastUpAt < FLIP_MS` → `cap = level - 1` (el nivel al que había subido). Motivo: `` `${fps} fps / ${work} ms` `` redondeados.
7. Subir si `comfy` sostenido `UP_HOLD_MS`, `level < cap`, `now - lastDownAt >= UP_AFTER_DOWN_MS`, `now - lastChangeAt >= COOLDOWN_MS`.
8. Todo cambio: `lastChangeAt = now`, resetea `struggleSince/comfySince`, llama `onChange`.

**Hecho:** `tsc` limpio.

### Tarea 4 — tests de `quality.ts`

**Crear** `app/(site)/mascot/quality.test.ts` y añadirlo al script `test` de `package.json`. Usa un reloj simulado: helper `feed(gov, fromMs, toMs, ivMs, workMs)` que llama `sample` cada `ivMs`. Casos:
1. Warmup: 900 ms de `iv=40` desde t=0 → nivel sigue 4.
2. Bajada: arranca 4; `iv=16.7, work=3` hasta 3 s; luego `iv=30` → baja a 3 entre 2.0 y 2.6 s después del cambio de régimen (permitiendo el retardo de la EMA); sigue a `iv=30` → la segunda bajada no llega antes de 3 s (cooldown) tras la primera.
3. Picos: régimen `iv=16.7` con una muestra de 150 ms cada 500 ms durante 10 s → no cambia (y `ignored > 0`).
4. Reanudación: muestra con `iv=2000` seguida de 400 ms a `iv=40` → no cuenta (ignorada) y no baja.
5. Subida e histéresis: forzar escenario en 2 (constructor `level:2, cap:4`), `iv=8, work=2` → sube a 3 a los ~12 s (no antes de 11.5 s); no sube si la última bajada fue hace < 20 s (construye una bajada primero).
6. Flip-flop: sube a 4 y en < 15 s sufre → baja a 3 y `snapshot().cap === 3`; luego 60 s sobrado → sigue en 3.
7. Sin mejora: régimen `iv=33.3, work=1` constante (navegador limitado a 30 fps) desde 4 → baja a 3, a 2, y luego vuelve a 3 con `frozen === true`; después nada cambia en 60 s.
8. Capped (`iv=null`): `work=12` sostenido → baja; `work=2` sostenido 12 s → sube.
9. `force(1)` → nivel 1, `forced`, ningún cambio automático con carga alta o baja; `force(null)` → auto desde 1.
10. `readForced('?q=2') === 2`, `readForced('?q=9') === null`, `readForced('') === null`; `loadSaved` con TTL vencido → null; con JSON roto → null (store simulado con objetos `{getItem}`); `startLevel` con `cores: 4` → 3; con `lite` → cap 3.

**Hecho:** `npm test` pasa.

### Tarea 5 — `material.ts`: uniform `envQ` (PCSS por calidad)

**Editar** `app/(site)/mascot/material.ts`:
- `EnvUniforms` añade `envQ: { value: number }`; `createLightRig` lo inicializa a `{ value: 2 }`.
- En `FRAG`: `uniform float envQ;` junto a `uniform vec4 envRim; uniform vec3 envShade;`.
- `pcss()`: `int nb = envQ > 1.5 ? 16 : envQ > 0.5 ? 8 : 4;` En el bucle de búsqueda: `for (int i = 0; i < 16; i++) { if (i >= nb) break; … }`. En el bucle PCF igual (`if (i >= nb) break;`, cada iteración sigue sumando 2 muestras) y `return lit / float(nb * 2);`. Con `nb = 16` el resultado es idéntico al actual (bit a bit en orden de muestras).
- No toques nada más (no cambies defines: cambiar `envQ` no recompila).

**Hecho:** `tsc` limpio. En el panel (`http://localhost:3475/`, desktop): la mascota se ve igual que antes (evalúa `document.querySelector('#mascot3d, canvas')` presente y sin errores en `read_console_messages` con `onlyErrors`). Los labs (`/lab/anim`, `/lab/mascot`, `/lab/sticker`) cargan sin errores de shader en consola.

### Tarea 6 — `hair.ts`: construcción de cadenas y colliders

**Crear** `app/(site)/mascot/hair.ts`:

```ts
import * as THREE from 'three'
import { VRMSpringBoneManager, VRMSpringBoneJoint, VRMSpringBoneCollider, VRMSpringBoneColliderShapeSphere, VRMSpringBoneColliderShapeCapsule, VRMSpringBoneColliderShapePlane, type VRMSpringBoneColliderGroup } from '@pixiv/three-vrm-springbone'
import { … } from './physmap'

export type HairStats = { enabled: boolean; detail: 'full' | 'lite'; source: 'physbones.json' | 'fallback'; chains: number; joints: number; colliders: number; missing: string[]; resets: number; steps: number }
export type Hair = {
  update(dt: number): void
  reset(): void
  setEnabled(on: boolean): void
  setDetail(d: 'full' | 'lite'): void
  setTune(t: Partial<HairTune>): void
  getTune(): HairTune
  setExternal(v: THREE.Vector3 | null): void
  detachHelpers(): () => void
  setDebug(on: boolean): void   // dev only (ver tarea 8)
  stats(): HairStats
  dispose(): void
}
export function createHair(root: THREE.Object3D, json: PbJson | null): Hair
```

Construcción (orden exacto):
1. `root.updateMatrixWorld(true)`. Índice de nodos por `userData.name` (preorden) + resolvedor `findBone(name, path?)` de A2.
2. Cadenas: si `json` → `json.chains` (resolver raíz por `path` y luego por `root`); si no → recorrer el árbol y por cada nodo cuyo `userData.name` case con `FALLBACK_RULES` crear una cadena con el preset (S = subárbol completo). Aplicar el umbral «>50 % perdidas → fallback» de A2.
3. Reposo (A8): si `root.userData.hairRest` existe, aplicar a cada hueso de S; si no, crearlo con los quaternions actuales. `root.updateMatrixWorld(true)`.
4. Colliders: JSON → por cada id usado por alguna cadena con `allowCollision !== false`, crear el `VRMSpringBoneCollider` (A5) hijo del hueso (`findBone(c.bone, c.bonePath)`), nombre `__hair:col:${id}`; `bonesAsSpheres` ignorado; shape desconocida → saltar con `console.warn`. Fallback → `FALLBACK_COLLIDERS` (A4): punto de mundo = posición de mundo del hueso humanoide (`root.userData.humanoid[key]` → `findBone`) + offset; `bone.worldToLocal()`; cápsula `neck` hasta la posición de mundo de Head.
5. Grupos: por cadena un grupo `{ colliders: [...] }` (full) y otro con solo los de `LITE_COLLIDERS` (lite; para JSON = los colliders de la cadena cuyo hueso es Head o Neck humanoide; si ninguno, vacío).
6. Juntas (reglas A2.1–A2.7): por cada junta `new VRMSpringBoneJoint(bone, tail, {}, groupsFull)`; inmediatamente `bone.matrixAutoUpdate = true`; guardar en arrays paralelos: `joints[]`, `base: JointBase[]` (`jointBase(ch, t, rootScale)`), `rest: THREE.Quaternion[]` (copia del quaternion de reposo), `groups: {full, lite}`. Puntas virtuales: `new THREE.Object3D()`, nombre `__hair:tip`, `bone.add(tip)`.
7. `manager.addJoint(j)` para todas; `manager.setInitState()`.
8. Guardar la Head humanoide (`findBone(root.userData.humanoid.Head)`) para la detección de saltos.

`detachHelpers()`: quita de su padre todos los objetos `__hair:*` (recordando padre) y devuelve la función que los vuelve a añadir. `dispose()`: `reset()`, `detachHelpers()` sin reattach, `matrixAutoUpdate = true` en todos los huesos.

En esta tarea `update/reset/setX` pueden ser stubs vacíos salvo `stats()` y `detachHelpers()`.

**Hecho:** `tsc` limpio. (La verificación en navegador de la construcción se hace en la Tarea 9 con `__mascot.stats()`, cuando `stage.ts` ya llama a `createHair`.)

### Tarea 7 — `hair.ts`: simulación

Implementar en `hair.ts`:
- `update(dt)`: según A6/A7 en este orden: salir si `!enabled || dt <= 0`; `dt > 0.25` → `reset()` y salir; salto de cabeza > 40° → `reset()` y salir; actualizar tiempo, viento, suavizado de `ext`; calcular `n`/`h` (full o lite, A6; en lite si `n === 0` salir); escribir `settings` de cada junta (A3) y `colliderGroups = detail === 'lite' ? groups.lite : groups.full` (asignar solo cuando cambie el detalle); `for (k < n) manager.update(h)`; aplicar límites angulares (A7); `steps += n`.
- `reset()`: `manager.reset()`, `ext.set(0,0,0)`, olvidar la Head previa (la siguiente muestra solo inicializa), `acc = 0`, `resets++`.
- `setEnabled(on)`: si cambia → `reset()`; guardar.
- `setDetail(d)`, `setTune(partial)` (merge + clamp a `TUNE_RANGE`; `on:false` equivale a `setEnabled(false)` pero se recuerda aparte: `enabled efectivo = quality && tune.on`). Implementa: `setEnabled` lo usa la calidad, `tune.on` el estudio; `update` simula solo si ambos.
- `setExternal(v)`: guarda objetivo (`null` → 0).
- Reutiliza vectores/quaternions temporales (sin `new` por frame).

**Hecho:** `tsc` limpio (la verificación funcional va en la Tarea 9).

### Tarea 8 — `hair.ts`: depuración de colliders (solo dev)

`setDebug(on)`: solo si `process.env.NODE_ENV !== 'production'` (si no, no hace nada). Crea/elimina `new VRMSpringBoneColliderHelper(collider)` (uno por collider) y `new VRMSpringBoneJointHelper(joint)` (uno por junta), del mismo paquete, añadidos a la `scene` que llega en el tercer parámetro de opciones `createHair(root, json, { scene?: THREE.Scene })` (sin `scene`, `setDebug` no hace nada). Se actualizan solos en `updateMatrixWorld` (API en `types/helpers/*.d.ts`); al quitarlos, `scene.remove(h)` y `h.dispose()`. `dispose()` de `hair` también los quita.

**Hecho:** `tsc` limpio.

### Tarea 9 — `stage.ts`: carga e integración de la física

**Editar** `app/(site)/mascot/config.ts`: añadir `MASCOT_PHYS` (A9) con comentario.

**Editar** `app/(site)/mascot/stage.ts`:
1. Import de `MASCOT_PHYS`. Junto a `matsP`: `const physP: Promise<unknown | null> = MASCOT_PHYS && !reduced ? fetch(`${base}/${MASCOT_PHYS}`).then((r) => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null)`.
2. Añadir `import('./hair')` al `Promise.all` de imports dinámicos (desestructurar `{ createHair }`), y `import('./physmap')` para `isPbJson` (o re-exportarlo desde `hair.ts`; elige re-exportar `isPbJson` desde `hair.ts` para un solo import).
3. Justo después de `life.play(getClip())`: 
   ```ts
   let hair: ReturnType<typeof createHair> | null = null
   if (!reduced) {
     const pj = await physP
     if (pj && !isPbJson(pj)) console.warn('[mascot] physbones.json: unknown format, using fallback')
     hair = createHair(root, pj && isPbJson(pj) ? pj : null, { scene })
     cleanups.push(() => hair?.dispose())
   }
   ```
   (Va antes del bloque dev de `__mascot` y antes de `root.updateMatrixWorld(true)` / `Box3`, que no se ven afectados.)
4. En `frame()`: en las DOS ramas que llaman `life.update(...)` (viaje y `shown`), justo después: `hair?.update(dtSec)` con el mismo dt (refactoriza a `const dtSec = (now - last) / 1000` antes de `life.update`).
5. En la rama de viaje, antes de `life.update`: calcular la inercia (A6) usando `tbScreen()` del frame anterior guardado en una variable `prevTc: { x: number; y: number; at: number } | null`; `hair?.setExternal(...)`. Fuera de viaje (`shown` o aparcada): `hair?.setExternal(null)` una vez (cuando `prevTc` deja de ser null).
6. Gemela (`buildTwin`): `const reattach = hair?.detachHelpers()` antes de `clone(root)`, `reattach?.()` justo después; tras crear `t.life`: `t.hair = reduced ? null : createHair(troot, mismoJsonUsado, {})` (añade `hair: Hair | null` al tipo `Twin`; guarda el JSON validado en una variable `physJson`). En `drawTwin`: tras `t.life.update(...)`: `if (arrived) t.hair?.reset(); t.hair?.update(dtTwin)` (refactoriza el dt igual que en 4). Cleanup de la gemela: `t.hair?.dispose()`.
7. Bloque dev de `__mascot`: añadir `hair` (getter: `() => hair`) y `stats` (se completa en la Tarea 11; aquí: `stats: () => ({ hair: hair?.stats() ?? null })`).

**Hecho:** `tsc` limpio; `npm run build` termina sin errores (comprueba también que no aparece ningún aviso de módulo no encontrado para `@pixiv/three-vrm-springbone`). En el panel (desktop, `http://localhost:3475/`, espera a que `window.__mascotLoad?.().state === 'ready'`): `window.__mascot.stats().hair` → `source: 'fallback'`, `chains: 11` (back, side L, side R, side low L, side low R, flont, ring, Head_ribbon, Ribbon, ear L, ear R), `joints` entre 150 y 300, `missing: []`, `enabled: true`, y `steps` crece entre dos lecturas separadas 2 s. Consola sin errores.

### Tarea 10 — `stage.ts`: aplicar niveles de calidad

**Editar** `stage.ts`:
1. Import `{ QUALITY, Governor, pixelRatioFor, readForced, loadSaved, saveLevel, clearSaved, startLevel, clampLevel, type Level }` desde `./quality` (estático: es pequeño y puro; puede ser import normal arriba del archivo).
2. Tras crear el renderer, NO cambies el `setPixelRatio` inicial (se reescribe en `applyQuality`).
3. Variables: `let shadowEvery = 1`, `let qcap = 0`, `let twinAllowed = true`, `let level: Level`, `const outlines: THREE.Object3D[]` (rellenar con `root.traverse` las mallas cuyo `name` acabe en `:outline`, después de `applyLilMaterials`; en `buildTwin` añadir las de `troot`).
4. `const applyQuality = (l: Level) => { … }` exactamente A10 (pixel ratio en `renderer` y `twin?.r` con `twin.key = ''`; mapa de sombras; `shadowEvery = lite ? Math.max(3, Q.shadowEvery) : Q.shadowEvery`; `rig.env.envQ.value = Q.pcss`; contornos; `hair?.setEnabled(Q.hair !== 'off')`, `hair?.setDetail(Q.hair === 'lite' ? 'lite' : 'full')`; `twin?.hair?.setEnabled(Q.twinHair)`; `twinAllowed = Q.twin`; `qcap = Q.capMs`; `wake()`).
5. `draw()`: sustituye la línea de lite por: `if (shadowEvery > 1) { renderer.shadowMap.autoUpdate = false; if (fc++ % shadowEvery === 0) renderer.shadowMap.needsUpdate = true } else renderer.shadowMap.autoUpdate = true`. Elimina `if (lite) renderer.shadowMap.autoUpdate = false` (lo cubre `shadowEvery >= 3`), pero mantenlo DESPUÉS de los warm draws: `applyQuality` se llama por primera vez después de `warmPrograms` (punto 7).
6. Límite de fps en `frame()`: `const capMs = lite && !document.hasFocus() ? 98 : (lite && cost > 5) || qcap ? 28 : 0` y `if (capMs && performance.now() - lastDraw < capMs) { raf = requestAnimationFrame(frame); return }`.
7. Inicio del governor tras `setLoad({ state: 'ready', pct: 100 })`:
   ```ts
   const forced = readForced(location.search)
   const st = startLevel({ saved: loadSaved(Date.now()), cores: navigator.hardwareConcurrency, memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory, lite })
   const gov = new Governor({ level: forced ?? st.level, cap: st.cap, now: performance.now(), onChange: (e) => { applyQuality(e.to); if (!gov.snapshot().forced) saveLevel(e.to, gov.snapshot().cap, Date.now()) } })
   if (forced !== null) gov.force(forced, performance.now())
   applyQuality(gov.level)
   ```
   Y el setter global (cualquier build): `Object.defineProperty(window, '__mascotQuality', { configurable: true, get: () => gov.level, set: (v) => gov.force(clampLevel(v), performance.now()) })`; cleanup: `delete (window as …).__mascotQuality`.
8. `buildTwin`: al principio `if (!twinAllowed) { twinTimer = window.setTimeout(scheduleTwin, 5000); return }`. `drawTwin`: incluir `!twinAllowed` en la condición que devuelve `false` (la misma que ya limpia `t.at`).

**Hecho:** `tsc` limpio. En el panel: `http://localhost:3475/?q=1` → `window.__mascotQuality === 1`, `renderer` con pixel ratio ≤1 (expón en stats, Tarea 11, o comprueba `document.querySelector('canvas#mascot3d')?.width` / su `clientWidth` ≤ 1), contornos ocultos, `stats().hair.enabled === false`. `window.__mascotQuality = 4` → contornos visibles, `hair.enabled === true`. Consola sin errores ni avisos de shader.

### Tarea 11 — `stage.ts`: medición, alimentación del governor y `stats()`

1. En `frame()`, medir por separado `msLife`, `msHair`, `msRender` (el `draw()` ya mide `cost`; añade `lastRenderMs`). Con `drew = true` cuando se llamó a `draw()` en este frame.
2. Al final de un frame que dibujó: `gov.sample({ now: fStart, iv: capMs ? null : (prevDrawAt ? fStart - prevDrawAt : null), work: msLife + msHair + msRender })`; `prevDrawAt = fStart`. Si el frame no dibujó, no se muestrea (la siguiente muestra traerá un `iv` grande y el governor lo tratará como reanudación).
3. EMAs para el panel: `emaHair`, `emaRender` (α 0.06).
4. `stats()` (dev, en `__mascot`): `{ quality: gov.snapshot(), levelName, pixelRatio: renderer.getPixelRatio(), shadowEvery, shadowSize, pcss: rig.env.envQ.value, outlines: outlines[0]?.visible ?? null, twin: { allowed: twinAllowed, built: !!twin?.ready }, hair: hair?.stats() ?? null, hairMs: emaHair, renderMs: emaRender, workMs, reduced, lite }`.

**Hecho:** `tsc` limpio; `npm test` pasa. En el panel (`/` sin `?q`): tras 3 s, `stats().quality.samples > 0`, `fps > 0`, `forced === false`. `localStorage['rk-mascot-q']` solo existe si hubo un cambio automático (no lo fuerces). `?q=2` → `stats().hair.detail === 'lite'`, `shadowEvery === 2`, `pcss === 0`.

### Tarea 12 — `stage.ts`: canal del estudio (solo dev)

En `stage.ts`, dentro de `if (process.env.NODE_ENV !== 'production' && typeof BroadcastChannel !== 'undefined')`, un `BroadcastChannel('animlab')` propio (cerrado en cleanups) que atiende SOLO estos mensajes (los demás los ignora; `clips.ts` ignora estos porque no tienen `q`, `pose`, `framing`, etc.):
- `{ hair: Partial<HairTune> }` → `hair?.setTune(d.hair)`; `twin?.hair?.setTune(d.hair)`; `wake()`.
- `{ hairReset: true }` → `hair?.reset()`; `twin?.hair?.reset()`.
- `{ hairDebug: boolean }` → `hair?.setDebug(d.hairDebug)`; `wake()`.
- `{ quality: number | null }` → `gov.force(clampLevel(d.quality), performance.now())`.
- `{ qualityForget: true }` → `clearSaved()`; `gov.force(null, now)` y además reinicia al nivel de `startLevel({ saved: null, … })` mediante `gov.force(thatLevel, now); gov.force(null, now)`.

**Hecho:** `tsc` limpio. En el panel con `/lab/anim` abierto y la vista «Web real»: desde la consola del panel (ventana superior) `new BroadcastChannel('animlab').postMessage({ quality: 2 })` → en el iframe `frames[0].__mascot.stats().quality.level === 2`; `postMessage({ hair: { on: false } })` → `stats().hair.enabled === false` y vuelve con `{ hair: { on: true } }`.

### Tarea 13 — Estudio: pestaña «Física»

**Crear** `app/(lab)/lab/anim/Fisica.tsx` (`'use client'` no hace falta si `Lugares.tsx` no lo lleva; copia su cabecera). Props: `{ post: (m: unknown) => void; frame: () => (Window & { __mascot?: { stats?: () => unknown } }) | null }`.
- Estado persistido en `localStorage['rk-lab-hair']` = `{ tune: HairTune, quality: Level | null, debug: boolean }` (try/catch). Exporta `loadLabHair()` que devuelve ese objeto con valores por defecto (`HAIR_TUNE_DEFAULT`, `quality: null`, `debug: false`).
- Sección «Pelo»: checkbox «Física del pelo» (`tune.on`); 5 sliders con etiqueta y valor numérico (Rigidez, Gravedad, Amortiguación, Viento, Escala de radio) con `TUNE_RANGE`, paso 0.05; cada cambio → `post({ hair: { [k]: v } })` y persiste. Botones: «Reiniciar pelo» (`post({ hairReset: true })`), «Valores por defecto» (envía y guarda `HAIR_TUNE_DEFAULT`), «Ver colliders» toggle (`post({ hairDebug })`), «Copiar ajustes» (copia `JSON.stringify(tune)` al portapapeles; texto de ayuda: «pásaselo al agente para fijarlos como valores por defecto en physmap.ts»).
- Sección «Calidad»: `<select>` «Automática» / «4 · Alta» / «3 · Media» / «2 · Baja» / «1 · Mínima» / «0 · Emergencia» → `post({ quality })`; botón «Olvidar calidad guardada» → `post({ qualityForget: true })`.
- Sección «Métricas» (sondeo cada 500 ms con `setInterval` mientras el componente está montado, leyendo `frame()?.__mascot?.stats?.()` en try/catch): nivel + nombre + «auto/forzada/congelada», fps, ms de trabajo, ms de pelo, ms de render, pixel ratio, sombra (tamaño y cada N), PCSS, contornos, gemela, fuente de la física (`physbones.json` / `fallback` / `reduced`), cadenas, juntas, colliders, huesos no encontrados (lista si hay), último cambio (de→a, motivo, hace N s). Si no hay `__mascot`: «Abre la vista Web real para ver métricas».
- Estilos: reutiliza las clases de `.al` ya definidas (`sec`, `sech`, `row`, `hint`, `chip`, `btn sm`, `input[type=range]`); nada de CSS nuevo salvo que falte algo imprescindible.

**Editar** `AnimLab.tsx`:
- `tab` admite `'phys'`; añade `['phys', 'Física']` al final de `tabs`.
- Render: `{tab === 'phys' && <Fisica post={postBc} frame={() => (document.querySelector('iframe') as HTMLIFrameElement | null)?.contentWindow ?? null} />}` junto al de Lugares.
- En `onLoad` del iframe, dentro del bucle de timers `[0, 3000, 8000, 15000]`, además de `sleep`/`floor`: `const lh = loadLabHair(); postBc({ hair: lh.tune }); postBc({ quality: lh.quality }); if (lh.debug) postBc({ hairDebug: true })`.

**Hecho:** `tsc` limpio. En el panel: `http://localhost:3475/lab/anim` → pulsar la pestaña «Física» (`find` «Física»), luego «🌐 Web real»; en ≤3 s el bloque de métricas muestra un nivel y `fps` > 0 (`get_page_text` contiene «Nivel»). Mover el select a «1 · Mínima» (`form_input`) → la métrica de nivel pasa a 1 en ≤2 s. Recargar la página del estudio → el select conserva «1 · Mínima» y el iframe vuelve a recibirlo (nivel 1 tras cargar).

### Tarea 14 — Verificación final

1. `npx tsc --noEmit -p .` limpio; `npm test` pasa; `npm run build` sin errores.
2. Panel, `http://localhost:3475/` desktop, sin `?q`: `ready`, `stats().hair.source === 'fallback'`, `missing.length === 0`, sin errores de consola.
3. `?q=0`: `qcap` activo (fps ≈ 30 en `stats().quality.fps` con tolerancia: ≤ 40), `hair.enabled === false`.
4. `/lab/anim` → «Física» → «Ver colliders»: el helper de la esfera `head` debe rodear la cabeza (haz UNA captura a escala 0.5 para confirmarlo; es la única verificación visual del plan). Desactívalo.
5. Reduced motion: el panel no lo emula; se revisa por código que con `reduced` no se crea `hair` (rama `if (!reduced)` en la Tarea 9 y en `buildTwin`) y que `stats().hair` es `null` en ese caso.
6. Devuelve el panel a `resize_window` preset `desktop`.

---

## C. Riesgos y cómo detectarlos

| riesgo | síntoma | detección / mitigación |
|---|---|---|
| Nombres del JSON ≠ nodos del GLB (bake NDMF distinto, `$guid` cambiado) | cadenas en `missing`, o fallback inesperado | `stats().hair.missing` y `source`; comando de `docs/mascot-physbones.md §5`; resolvedor con `path` → nombre → saneado → prefijo antes de `$`; umbral 50 % |
| Ejes de colliders mal convertidos (Unity X espejado) | pelo atravesando el cuerpo o «empujado» hacia fuera | «Ver colliders» en el estudio (Tarea 14.4); toda la conversión está en `u2g`/`capsuleEnds` con tests |
| Raíz PhysBone en VRChat sí rota en algún caso | mechones algo más rígidos en la base que en VRChat | aceptado; si el dueño lo nota, cambiar la regla A2.1 (una línea) |
| `matrixAutoUpdate=false` puesto por la librería | pelo congelado en una pose rara al apagar la física | se restaura a `true` tras cada `new VRMSpringBoneJoint` (Tarea 6); prueba `?q=1` (Tarea 10) |
| Clon de la gemela copiando colliders/puntas | excepción en `buildTwin` o pelo de la gemela desplazado | `detachHelpers()` alrededor de `clone()`; `hairRest` en `userData` |
| Latigazos por cortes de pose o pestaña oculta | pelo que vuela tras volver a la pestaña | reset por `dt > 0.25 s` y por giro de cabeza > 40°; contador `resets` en stats |
| Inercia/estabilidad dependiente del framerate (144 Hz vs 60 Hz) | pelo más «muerto» o más «vivo» según pantalla | `dragForStep` + subpasos ≤1/30 s |
| Cambios de pixel ratio visibles («parpadeo» de nitidez) | la mascota se desenfoca/enfoca a menudo | histéresis (2 s / 12 s / 20 s), cooldown 3 s, `cap` anti flip-flop, `frozen` sin mejora, persistencia |
| Navegador limitado a 30 fps (ahorro de batería) | el governor baja sin motivo | regla «sin mejora» (2 bajadas sin ganar ≥8 % → sube 1 y se congela) |
| Medición CPU no ve la carga de GPU | GPU saturada con `work` bajo | el criterio principal es el intervalo real entre frames (`avgIv`), no `work` |
| Mapa de sombras compartido por dos renderers al cambiar de tamaño | sombra negra un frame o error | `dispose()` + `map = null`; three la recrea; revisar consola tras `?q=4` → `__mascotQuality = 2` |
| `envQ` rompe los labs (otro uniform) | error de shader en `/lab/*` | `createLightRig` lo crea siempre; `Object.assign(u, rig.env)` lo copia; comprobar consola en los 3 labs (Tarea 5) |
| Coste del manager (traversal de todos los descendientes del ancestro común por paso) | `hairMs` > 1.5 ms | métrica `hairMs`; si pasa, nivel 3 puede pasar a lite (cambio de una línea en `QUALITY`) |
| Turbopack/ESM del paquete | fallo de build | `npm run build` en Tarea 9 |

## D. Qué necesita el dueño

1. **Exportar `physbones.json`** con `tools/unity/PhysBoneExport.cs` (`-outfit serene -bake 1`), copiarlo a `public/mascot/serene/physbones.json`, pasar el comando de comprobación de nombres de `docs/mascot-physbones.md §5` y, si no faltan huesos, pedir el cambio `MASCOT_PHYS = 'physbones.json'` en `config.ts`. Hasta entonces la web usa el fallback (A4).
2. **Validar a ojo** en el estudio (pestaña «Física»): el aspecto del fallback y de los colliders; si quiere otros valores por defecto, usar «Copiar ajustes» y pedir que se fijen en `HAIR_TUNE_DEFAULT` o en `FALLBACK_PRESETS`.
3. **Confirmar o vetar** dos decisiones con efecto visible: (a) a calidad 1 y 0 los contornos desaparecen y el pelo queda quieto; (b) la inercia de los viajes (el pelo se queda atrás cuando vuela de sección a sección). Ambas se desactivan con un cambio de una línea (`QUALITY[l].outline`, el factor `-0.35` de A6).
4. Otros outfits: el plan funciona con cualquier `<outfit>` que tenga su propio `physbones.json`; el fallback solo conoce los nombres del avatar actual.
