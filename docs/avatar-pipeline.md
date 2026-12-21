# Cómo añadir un modelo nuevo a la web

Receta para llevar un avatar de VRChat (proyecto Unity) a `public/mascot/<slug>/` y que el escenario 3D lo use. Reúne lo que está disperso en `docs/avatar-spike/report.md`, `docs/superpowers/specs/2026-11-22-mascot-integration-design.md` y `tools/avatar.py`.

**Regla del dueño:** ningún modelo entra en la web sin pasar el control de calidad del paso 6 y sin su visto bueno. Un modelo que cargue no es un modelo que valga.

## Resumen

1. Compilar y mirar el original en Unity, a la máxima calidad rentable para la web.
2. Revisar texturas y decidir qué outfits se exportan.
3. Exportación final con esqueleto, piel y blendshapes.
4. Darle el acabado lilToon del original (materiales y luz).
5. Publicar en una carpeta de revisión.
6. Control de calidad (shading y calidad).
7. Publicar de verdad y enchufarlo al sitio.

> **Sobre «compilar para WebGL».** Se probó (spike): Unity WebGL pesa 29 MB, tarda 8–9 s, baja a ~20 fps en móvil y rompe los shaders (jersey blanco, sin outline). Se descartó. La compilación a WebGL (`build-webgl`) queda solo como **referencia visual** del original; lo que se publica es un GLB con esqueleto renderizado con three.js y un port propio de lilToon.

## 0. Preparar el proyecto

- Los proyectos vienen comprimidos (p. ej. `D:\airi white.rar`, `D:\Airi Crimson.rar`). Descomprimir en una carpeta nueva con espacio de sobra (cada uno pesa 5–8 GB).
- **Nunca se toca el original.** Se trabaja en una copia: `python tools/avatar.py copy "D:/Reo1/Airi Crimson" "D:/Reo1-spike"` (omite `Library`, `Temp`, `Logs`, `.git`).
- Unity: `D:/2022.3.22f1/Editor/Unity.exe` (2022.3.22f1). El exportador usa **UniGLTF** (`com.vrmc.gltf`), que solo se instala en la copia de trabajo.
- Copiar `tools/unity/*.cs` a `Assets/Editor/WebSpike/` de la copia (`WebSpikePrepare.cs`, `WebSpikeBuild.cs`, `PhysBoneExport.cs`).

## 1. Compilar / mirar el original (referencia)

- Inventario: `python tools/avatar.py inventory "D:/Reo1/Airi Crimson"` → shaders, materiales, avatares (objetos con VRC Avatar Descriptor), carpetas de tiendas. Dice qué shaders hay que portar (lilToon, PCSS4lilToon, Poiyomi, otros).
- Referencia WebGL opcional: `python tools/avatar.py build-webgl "D:/Reo1-spike" --unity "D:/2022.3.22f1/Editor/Unity.exe" --scene Assets/WebSpike/Spike.unity --out public/lab/webgl`.
- Captura de referencia en Unity: `WebSpikeBuild.Capture` (720×1040, FOV 20, cámara de `docs/avatar-spike/camera.json`). **Ojo:** el render del Editor no es la referencia fiable del aspecto en VRChat (PCSS4lilToon apaga las luces direccionales). La referencia buena son **capturas de VRChat del dueño**.

## 2. Revisar texturas y outfits

- Decidir qué outfits se exportan. Cada outfit se hornea **por separado** (NDMF/Modular Avatar) y se borran los demás antes del bake; si no, los componentes de ocultar cuerpo de unos outfits rompen el cuerpo compartido.
- Añadir el outfit a `SlugRoot` en `tools/unity/WebSpikePrepare.cs` (slug → objeto raíz del outfit que se conserva). Los slugs actuales: `base`, `neko`, `comfy`, `serene`, `succubus`, `santa`. Un proyecto nuevo con otros nombres de objeto necesita su propia tabla (`OutfitRoots`, `BaseNames`, `SlugRoot`).
- Revisar: texturas que falten o estén comprimidas (`dev.limitex.avatar-compressor`), materiales que comparten nombre (el exportador les da nombres únicos), blendshapes activos que deforman (p. ej. `High heels_ON/OFF`), prendas alternativas (`tail_A/B`, `Sailor_Skirt_A/B`: se exporta una sola).
- Licencias: la base de Airi permite la web; **la licencia de cada outfit se revisa por separado** antes de publicar (los archivos se sirven estáticos y cualquiera puede descargarlos).
- Candidatos según el informe: Neko es el principal; Serene parcial; Comfy, Succubus y Santa no están en VRChat.

## 3. Exportación final (con huesos)

> **Sin `-nographics`.** El exportador lee las texturas por GPU: con `-nographics` salen en blanco (PNG de ~20 KB en vez de cientos de KB) y el modelo se ve lavado, sin ojos ni ropa. Se descubrió con Neko y Succubus. Comprobación rápida: el PNG de `tex/` del cuerpo (`Body_compressed_*.png`) debe pesar unos 500 KB; si pesa ~20 KB, la exportación está mal.

```powershell
& "D:/2022.3.22f1/Editor/Unity.exe" -batchmode -projectPath "D:/Reo1-spike" `
  -executeMethod WebSpikePrepare.ExportSkinned -outfit <slug> `
  -out "E:/linktree/docs/avatar-spike/export-<slug>" -logFile "E:/linktree/docs/avatar-spike/export-<slug>.log"
```

- Hornea el outfit, mantiene el esqueleto, la piel y los blendshapes (UniGLTF). Escribe `airi.glb` (sin texturas), `mats.json` (propiedades lilToon por material) y `tex/*.png`.
- Tarda unos minutos y Unity no abre el mismo proyecto dos veces a la vez. Mirar el log: los `Error` de licencias (`Licensing::…`) son normales en batchmode.
- **Física del pelo** (spring bones desde los PhysBones): `Unity -batchmode -nographics -projectPath <p> -executeMethod Reokiy.PhysBoneExport.ExportCli -outfit <slug> -out <ruta>/physbones.json -quit`. Sin `physbones.json` el sitio usa reglas por nombre de hueso (`physmap.ts`).
- Comprobar en el GLB: pies (`y` mínimo cerca de 0), manos (`x` hasta ±0,55), cabeza y que no sobren mallas.

## 4. Acabado lilToon

El material del sitio (`app/(site)/mascot/material.ts`) reimplementa lilToon + PCSS a partir de `mats.json`. Para un modelo nuevo:

- Mirar qué shaders usa (`mats.json` → `shader`/`origShader`): lilToon y PCSS4lilToon ya están portados; **Poiyomi/Standard necesitan su propio port**.
- Portado: textura y color principal, sombras de 1.ª y 2.ª capa con AO, rim, matcap, outline con casco invertido, cutout/transparencia, capas 2.ª y 3.ª, emisión, normal maps, PCSS propio, brillo del pelo.
- Lo que define el look (por importancia): 1) sombras suaves del pelo sobre cara y cuello, 2) pelo con brillo especular en bandas, 3) piel pálida con pecas y rubor, 4) outline fino y oscuro, 5) ojos detallados, 6) ropa negra con hebillas (normal maps + matcap metálico).
- **Trampas conocidas**
  - Las mallas con piel pero sin `WEIGHTS_0` (p. ej. `Body all`) hacen que `GLTFLoader` falle al leer todo el modelo. `avatar.py publish` las desengancha solas.
  - Las texturas de un modelo cargado «de invitado» deben decodificarse igual que las de la mascota (`colorSpaceConversion: 'none'`, `premultiplyAlpha: 'none'`); con los valores por defecto del navegador salen lavadas y pierden el alfa (ojos, ropa).
  - Los materiales de los outfits comparten nombre en Unity; deben ir con nombre único en el GLB y en `mats.json`.

## 5. Publicar en revisión (sin tocar la web)

```powershell
python -P tools/avatar.py publish --outfit <slug> --qc
```

Optimiza el GLB (meshopt), pasa las texturas a WebP (máx. 1024) y deja el resultado en `public/lab/qc/<slug>/` (ignorado por git y por Vercel; nada del sitio apunta ahí). Presupuesto: ≤ 8 MB por modelo.

## 6. Control de calidad (obligatorio)

Ver el modelo **en el escenario real**, en tema claro y oscuro, y compararlo con las capturas de VRChat del dueño. Para pedirlo en un slot: `document.querySelector('#hm').dataset.model = '../lab/qc/<slug>'`. Script de captura: `.superpowers/gate-frames/qc.mjs` (no se commitea).

Lista de comprobación; el modelo pasa solo si **todo** está bien:

- [ ] Se parece al original: piel, pelo, ojos, ropa, tatuajes; sin partes blancas, translúcidas ni sin textura.
- [ ] Cuerpo completo: pies, manos, cola, cuernos y accesorios presentes y en su sitio; sin piezas flotando.
- [ ] Sombras del pelo sobre cara y cuello, outline fino y oscuro, brillo del pelo (sin aspecto plástico).
- [ ] Las animaciones compartidas se ven bien (mapa humanoide): sin piernas ni brazos torcidos; pose de reposo natural.
- [ ] Tema claro y oscuro.
- [ ] Peso ≤ 8 MB, carga sin errores en consola, ≥ 60 fps de escritorio.
- [ ] Licencia del outfit revisada.
- [ ] **Visto bueno del dueño.**

## 7. Publicar y enchufar

```powershell
python -P tools/avatar.py publish --outfit <slug>          # -> public/mascot/<slug>/
python tools/mascot/make-lite-glb.py public/mascot/<slug>  # airi.lite.glb sin morph targets que nadie usa
node tools/mascot/share-tex.mjs   # texturas repetidas entre outfits -> una sola descarga (repetir tras publicar o reexportar cualquiera)
```

Copiar `physbones.json` a `public/mascot/<slug>/`. Después, un slot pide el modelo con `data-model="<slug>"` en su elemento `.m`; sin el atributo se usa el de la mascota (`MASCOT_OUTFIT`). En Journey cada etapa lo elige con `model` en `app/(site)/content/journey.ts`. El escenario construye cada modelo la primera vez que se pide, lo guarda en caché y lo cambia en el sitio; si falla, avisa por consola y mantiene el actual.

## 8. Segundo avatar: Airi White (`white`)

Cada avatar se compila con **su propia base** y sus propios outfits; no se mezclan. White es otro proyecto (`airi white.rar`, escena `Assets/white Reo.unity`), no una variante de Crimson.

**Preparar el proyecto (copia de trabajo, el rar no se toca).** El rar viene sin `Library` y le faltan 6 DLL del SDK de VRChat (`com.vrchat.base/Runtime/VRCSDK/Plugins/`: `DOTween/DOTween.dll`, `DOTween/Editor/DOTweenEditor.dll`, `Harmony/0Harmony.dll`, `VRC.Core.Isolated.dll`, `VRC.Primitives.UniTask.dll`, `VRC.Primitives.dll`). Se copiaron del SDK de Crimson. Además: borrar `Assets/Av3Creator/Dependencies/Harmony.dll` (Harmony duplicado), usar el `ConfiguratorBase.cs` de Crimson (el original referencia `Thry`), añadir `Packages/com.vrmc.gltf` desde la caché de Crimson y copiar `tools/unity/*.cs` a `Assets/Editor/WebSpike/`.

**Opciones nuevas de `WebSpikePrepare.ExportSkinned` / `PhysBoneExport.ExportCli`** (compatibles con los slugs de Crimson):

| Opción | Qué hace |
|---|---|
| `-scene <ruta>` | Escena a abrir (por defecto `Assets/scene.unity`) |
| `-root <nombre>` | Objeto de outfit que se conserva para el slug (`-` = ninguno) |
| `-prefab <guid o ruta>` | Instancia ese prefab como outfit (un guid de 32 caracteres evita rutas con caracteres raros) |
| `-deleteRoots a\|b\|c` | Raíces de outfit a borrar antes del bake |
| `-baseRoots a\|b` | Raíces que son de la base (pelo, orejas): se etiquetan `base\|...` |
| `-sceneState 1` | Respeta qué está activo en la escena en vez de activar todas las variantes |
| `-heels on\|off` | Fija `High heels_ON/OFF` en todas las mallas que los tengan antes del bake (`off` = pie plano para zapato plano; antes solo se hacía para `santa`/`serene`) |

Ejemplo (outfit MilkyCat "All Black" sobre la base de White; `a145fc7a...` es el guid de `FOXYPLAY/MilkyCat/Airi/Prefab/All Black.prefab`):

```powershell
Unity.exe -batchmode -projectPath "D:/airi-white-src/airi white" -executeMethod WebSpikePrepare.ExportSkinned -outfit wmilky -root Milky_Outfit -prefab a145fc7a2a9522444b472a714ae63661 -deleteRoots "5.Black|All Black|Hat2|Glove1|Wholesome Lollipop|Spike_B_Airi" -baseRoots "White Blue|Custom Freyar_Airi" -sceneState 1 -scene "Assets/white Reo.unity" -out docs/avatar-spike/white/export-wmilky
```

**Constraints de VRChat (2026-12-19).** El GLB pierde los `VRCRotation/Parent/PositionConstraint` (mangas del sailor, cuello, raíces de falda...) y esos huesos se quedaban quietos: la ropa parecía despegada del cuerpo. `PhysBoneExport.ExportCli` ahora escribe también `constraints` dentro de `physbones.json` (misma orden, mismo `-outfit/-root/-prefab/-deleteRoots`) y `app/(site)/mascot/constraints.ts` los aplica cada frame antes de los spring bones. Para arreglar un outfit ya publicado basta **re-sacar el `physbones.json`** (no hace falta re-exportar el GLB) y volver a quitar las cadenas cuya raíz no está en el GLB. No se emulan los ejes por separado ni los offsets.

Los physbones se sacan con el mismo juego de opciones (`PhysBoneExport.ExportCli`, con `-nographics`). Hay que quitar del `physbones.json` las cadenas cuya raíz no existe en el GLB final (gafas, luces, restos de otros outfits).

**Opciones nuevas de `avatar.py publish`:**

- `--bind`: el pelo y el outfit salen del export con su **propia copia del esqueleto** (`Armature.1`) y por eso no siguen el cuerpo ni sus animaciones. `--bind` reasigna cada hueso al del cuerpo por nombre y cuelga los huesos extra (mechones, cola) del hueso del cuerpo que corresponda; recalcula las matrices inversas para que la pose de reposo no cambie. Obligatorio si el export trae más de un esqueleto.
- `--drop "nodo;nodo;mat:<material>"`: quita mallas por nombre exacto (separadas por `;`) o todas las primitivas de un material (`mat:`), y deja de copiar las texturas que ya nadie usa.
- `--slim`: normales a 512 px (ya existía).

**Qué se quita en `white`:** la corona (`base|Plane`, estática), el material `lilToon_Effect` de `Body` (se pintaba encima del cuerpo y daba un segundo cuerpo con brillo granulado), las orejas élficas y pendientes (`base|ELF EARS`, `base|earrings`; atravesaban la capucha) y el biberón de MilkyCat. `Body` (cabeza y cara) y `Body all` (cuello abajo) son **dos mallas complementarias**: se conservan las dos.

```powershell
python -P tools/avatar.py publish --outfit white --src docs/avatar-spike/white/export-wmilky --slim --bind --drop "base|Plane;mat:lilToon_Effect;base|ELF EARS;base|earrings;Milky_Outfit|MilkBottle"
python tools/mascot/make-lite-glb.py public/mascot/white
```

Resultado: 7,26 MB (el `airi.lite.glb` baja de 4,4 a 2,1 MB). Se pide con `data-model="white"`.

**Material del pelo de White (`app/(site)/mascot/material.ts`).** `_UseOutline` está a 0 en el proyecto, pero el pelo y las pinzas usan la variante `Outline` del shader y el casco de contorno se pintaba como una losa gris (pelo) o negra (adornos) sobre las texturas. Las regex `WHITE_HAIR_RE` (`White Blue`, `Blue`, `Metal 1#2`) los dibujan sin contorno. Además: `SILVER` (pelo y flores) lleva el color a un neutro frío, porque el brillo rosa de la página lo teñía de lavanda; `METAL` (`Metal 1#2`, matcap activo en Unity pero sin textura en el export) usa un reflejo de estudio propio. Solo afecta a materiales con esos nombres; Crimson no cambia.

**Pelos (no son outfits).** Los packs `Hanacho`, `Kitsune Miko` y `Lucid` de `#MOMORI` son peinados, no ropa. `Lucid` (`White Blue`) es el pelo de la base. Los exports de prueba `whanacho`, `wkitsune`, `wyuwaku`, `wfreyar` y `wbase` están solo en `public/lab/qc/` y no se publican: `whanacho` se pasa de presupuesto (8,86 MB), `wyuwaku` y `whanacho` están listos para revisión (ver abajo) pero sin publicar y `wfreyar` solo trae orejas, no ropa.

**Pendiente en White:** la boina beige y la pinza "Reokiy" de las fotos de referencia no están (la capucha de vaca ya lleva su gorro; las pinzas `hairpin1-7` sí). Las flores salen más grises que negras.

**Yuwaku Summer y Hanacho (revisados, sin publicar).** Se publican en qc con `--bind` y `--drop`: Hanacho quita todo el pelo Lucid de la base (`base|BackHair`, `BangHair`, `hairpin*`, etc.) para que no se superponga; Yuwaku quita `09__Other_Sunglasses` y `14__Other_Sticker`. La blusa y los shorts de Yuwaku "no se pintaban" por el mismo problema del pelo: el casco de contorno (variante `TransparentOutline`, ancho 0,053) los tapaba de gris oscuro. `WHITE_HAIR_RE` incluye ahora `White`, `White#2` (Hanacho) y `C00`..`C13` (los colores de Yuwaku), y `Metal 1` con shader Outline (pinzas de Yuwaku). La blusa es translúcida a propósito (`__opacity` ~0,4); el shader web no implementa `_AlphaMask`, así que la transparencia sale de otro lado y se ve bien igualmente.

**Más outfits en el proyecto White** (todos con prefab para Airi): Hush_Rush (15 prefabs, `#LookVook`), Devicute (10 colores, `_Velvet Sky`), Hatuyume succubus (5, `xIIIangels__`), Liberation (`DualFace`), MilkyCat (Cat/Cow en varios colores; `All Black` es el publicado), Nya_Tech (`Eliya Workshop`), Milk Spike A–E (`__Luca_Shop`), InterCat SleepWear.

**Guantes Nya Tech siempre puestos (parte de la base de White).** `Glove1` (`Eliya Workshop/Nya_Tech_Airi/Prefab/Black.prefab`) está desactivado en la escena y es solo un accesorio, así que no se exporta como outfit sino como base: se pasa en `-baseRoots "White Blue|Custom Freyar_Airi|Glove1"` y no se incluye en `-deleteRoots`. Con `-sceneState 1`, `WebSpikePrepare` activa las raíces base y la raíz del outfit que estén apagadas en la escena. Los outfits de White se exportan todos así y llevan guantes.

**Outfits de la escena de Unity** (revisados): `Milk Spike` (`Spike_B_Airi`, chaqueta y pantalón, 7,9 MB con `--maxtex 768`) y `Devicute succubus` (`5.Black`, exportado sin `-sceneState`, con todas las variantes activas; se limpia con `--drop "5.Black|FaceAcc;5.Black|Sailor_Skirt_B;5.Black|tail_B;5.Black|WingAcc_Chain"`, 7,84 MB con `--maxtex 768`). `Wholesome Lollipop` es solo una piruleta y se descartó. Los physbones salen del mismo `-prefab`/`-root`, filtrados a las raíces que existen en el GLB (`.superpowers/pubw.py <slug> <export> "<drop>" qc|pub [maxtex]` lo hace todo; no se commitea).

**`--maxtex N`** en `avatar.py publish`: lado máximo de las texturas (por defecto 1024; con 768 un outfit de 8,1 MB baja a 7,9 MB).

## 9. Proyectos "Airi yes" y "Give away 2" (qc, sin publicar)

Dos proyectos nuevos (`Airi yes.rar`, `Give away 2.rar`), también sobre la base `Kyubi closet/Airi`; cada uno se compila con su propia base. Se prepararon igual que White (extraer sin `Library`, 6 DLL del SDK, `Harmony.dll` duplicado fuera, `ConfiguratorBase.cs`, paquete `com.vrmc.gltf`, scripts de `tools/unity/` en `Assets/Editor/WebSpike/`) más dos arreglos propios:

- **Airi yes**: venía con VRCFury (1.1352) con carpetas duplicadas de versiones distintas (`Runtime/Model` y `Runtime/VF/Model`) y NDMF/Modular Avatar desparejados. Se sustituyeron `com.vrcfury.vrcfury`, `nadena.dev.ndmf` y `nadena.dev.modular-avatar` por los de White (1.1427 / 1.14.8 / 1.18.7), que compilan.
- **Give away 2**: `Packages/manifest.json` apuntaba a un paquete local de otro PC (`com.besty.unity-skills`); se quitó de `manifest.json` y `packages-lock.json`.
- Los argumentos de Unity admiten `@archivo`: el valor se lee de un archivo UTF-8 (para nombres no ASCII como el pelo `Airi_ボサボサロングヘア` o `ぽたぽたザーメン`).

**Airi yes** (personaje "Sakura"): la base viene calva. El pelo real es el Mariyuri V2 (largo, ondulado, rosa), no el `LayeredWolfHair` (que se descartó). En la escena `MariYuri_Hair` es solo un contenedor de huesos y las mallas están en otro sitio, así que el pelo se instancia desde su prefab con la opción nueva `-basePrefab guid:Nombre[:guidMaterial]` (y se declara en `-baseRoots`); `guidMaterial` cambia el material de todas sus mallas (aquí `Pink Purple 1`, el que usa la escena). Las orejas (`Custom Freyar_Airi`) y la corona (`Crown01`) también van como base. Los nombres de instancia de la escena pueden ser overrides de objetos anidados (`Stocking0` no es la raíz del prefab `5.Black`); la raíz real se ve en el YAML del prefab. Los prefabs con muchos `m_IsActive=0` por defecto (Latex, Delivery, Black_Pink, 5.Black) se exportan **sin** `-sceneState` (todas las piezas activas) y se limpian con `--drop`. Slugs: `ymarine` (MarineKiss), `ylatex` (Street Latex WhiteD), `ydelivery` (Delivery 5), `yblackpink`, `ysucc` (Devicute `5.Black`, igual que el de White: soportes bajo los pies por las botas de tacón), `ywolf` (solo pelo).

**Give away 2**: el pelo `Airi_ボサボサロングヘア` (rubio, Mariyuri) es la base; `gskirt` (CØDE MOON `Airi_White`) y `gfoxy` (Poy_Clothes: jersey, orejas, cola; se quita `Fx_Top_Fake`). Descartados: SPS, Nya Tech (guantes), piruleta.

- **`gskirt` con ropa (re-publicado).** En la escena, `Skurt0` no es la raíz del outfit sino la malla de la falda (renombrada) dentro de la instancia `Airi_White`; sus hermanas `Top0`, `Shirts0`, `Jumper0`, `Jumper.0010`, `Knee socks0`, `Panty0` y `Shose0` están apagadas, así que con `-root Skurt0 -sceneState 1` salía solo la falda (desnuda de cintura para arriba). Ahora se exporta con `-root Airi_White` **sin** `-sceneState` (todas las piezas) y se quita `Airi_White|Jumper.0010` (duplicado casi idéntico de `Jumper0`, se solapaba). Lleva chaqueta, top con lazo, camisa, falda, braga, calcetines y zapatillas; el Shape Changer del outfit pone `High heels_OFF=100` (pie plano). 6,56 MB.
- **Tobillos de `gfoxy`.** Los calcetines asimétricos (uno arrugado y corto, otro largo) **son así en el FBX original** (`Poy_Clothes/Foxy_Airi/FBX/Foxy_Airi.fbx`, malla `Cube.010`), igual que los de CØDE MOON (uno por encima de la rodilla y otro a media pierna); no es un fallo de `--bind` (las mallas ya salen con el esqueleto del cuerpo y el GLB coincide con el FBX). El fallo era el pie: Foxy no trae Shape Changer y el pie por defecto de Airi apunta los dedos 3,3 cm hacia abajo, así que atravesaban la suela de los zapatos planos (cuerpo a `y=0,021`, suela a `0,033`). Se exporta con `-heels off` (cuerpo a `0,055`, dentro del zapato). 4,56 MB. **Ojo con la caché:** `next.config.ts` sirve `/mascot/:outfit/:file` (GLB, `mats.json`, `physbones.json`) con `max-age=604800, stale-while-revalidate=2592000`; tras republicar un modelo, un navegador que ya lo tenía sigue enseñando el viejo (el «pie que asoma bajo la suela» se vio así de nuevo con el GLB bueno ya publicado). Recarga forzada (Ctrl+F5) o borrar la caché del sitio para comprobar.
- **`-heels on` probado y descartado (gfoxy y gskirt).** Se re-exportaron con `-heels on` (`export-gfoxy-heelson`, `export-gskirt-heelson`) y se miraron en corte lateral y en la página (`/c#models`, `data-model="../lab/qc/<slug>"`): con `High heels_ON` el pie apunta hacia abajo y los dedos **atraviesan la suela** de las plataformas de Foxy y de las zapatillas (dedos visibles bajo el zapato). Interpolar solo un 30 % ya los saca por debajo. Ni la plataforma de Foxy ni las zapatillas de CØDE MOON están modeladas para el pie de tacón: el valor correcto es **`-heels off`** (`High heels_OFF=100`, `ON=0`, `Toe=0`), que deja el pie plano dentro del zapato. Comando final sin cambios: el de `export-gfoxy-flat` de abajo (gfoxy) y el de `export-gskirt-full` (gskirt, el Shape Changer ya fija OFF).

```bash
# .superpowers/g2-chain.sh (no se commitea)
Unity.exe -batchmode -projectPath "D:/giveaway2-src/Give away 2" -executeMethod WebSpikePrepare.ExportSkinned -outfit gskirt -root Airi_White -deleteRoots "Foxy_Airi|Black|SPS|Wholesome Lollipop" -baseRoots "@g.base" -scene "Assets/hjk;l.unity" -out docs/avatar-spike/giveaway2-src/export-gskirt-full
Unity.exe ... -outfit gfoxy -root Foxy_Airi -deleteRoots "Skurt0|Black|SPS|Wholesome Lollipop" -baseRoots "@g.base" -sceneState 1 -heels off -scene "Assets/hjk;l.unity" -out docs/avatar-spike/giveaway2-src/export-gfoxy-flat
python -P .superpowers/pubx.py gskirt giveaway2-src/export-gskirt-full "mat:lilToon_Effect;base|Plane;Airi_White|Jumper.0010" pub 1024
python -P .superpowers/pubx.py gfoxy giveaway2-src/export-gfoxy-flat "mat:lilToon_Effect;base|Plane;Foxy_Airi|Fx_Top_Fake" pub 1024
```

**Corrección de `--bind` (cadenas de huesos) y `--bend` (cordones).** La primera versión de `--bind` aplanaba las cadenas de huesos extra: cada hueso del pelo, cola o cordón pasaba a colgar directamente del hueso del cuerpo, y las cadenas de física dejaban de ser cadenas. Ahora solo se recoloca la **cabeza** de cada cadena (bajo el hueso del cuerpo al que mapea su padre) y todo lo de debajo conserva su jerarquía. Todos los modelos de White, Airi yes y Give away 2 se volvieron a publicar con esto.

`--bend "huesoA,huesoB:grados"` gira esos huesos sobre el eje X del mundo (pivotando en su posición; el subárbol los sigue y la malla se deforma). Se usa en los dos succubus para que los cordones de las zapatillas (`Dc_Shoelace_L/R`, que en reposo cuelgan rectos hasta el suelo) queden sobre el empeine: `--bend "Dc_Shoelace_L,Dc_Shoelace.004_L,Dc_Shoelace_R,Dc_Shoelace.004_R:-55"`, y sus cadenas de física pasan a gravedad 0,1 / inmovilidad 0,7 / rigidez 0,5 para que no vuelvan a caer. Los cordones ya no llegan por debajo de la suela, pero siguen colgando algo por los lados.

**Publicados en `public/mascot/` (aprobados por el dueño):** `serene` (Crimson); White: `white` (vaca MilkyCat), `wyuwaku`, `wspike`, `wsuccubus`; Airi yes (Sakura): `ymarine`, `ylatex`, `ydelivery`, `yblackpink`, `ysucc`; Give away 2: `gskirt`, `gfoxy`. Todos con `airi.lite.glb` y `physbones.json`, ≤ 8 MB. Siguen en `public/lab/qc/` sin publicar: `whanacho`, `wkitsune` (peinados de White) y los de Crimson. Ninguno está enchufado a una sección del sitio: falta pedirlos con `data-model="<slug>"`.

## 10. Dónde se ven los modelos publicados

- **Registro:** `app/(site)/mascot/models.ts` (`FAMILY_OUTFITS`, `GIVEAWAY_MODELS`, `ALL_MODELS`). Para añadir un modelo: publicarlo en `public/mascot/<slug>/` y listarlo ahí.
- **Hoja de cada mascota** (sección `#avatars`, `Family.tsx`): bajo el nombre (el hero de la hoja) hay una fila `outfits` con un botón por outfit, y el modelo se ve a la izquierda (`MascotSlot` con `model=<slug>`). Solo la hoja abierta tiene slot, porque el escenario dibuja una figura cada vez. Mapa: **Scarlet** `serene`; **Shiro** (proyecto White) `white`, `wyuwaku`, `wspike`, `wsuccubus`; **Sakura** (proyecto Airi yes) `ysucc`, `ymarine`, `ylatex`, `ydelivery`, `yblackpink`. Rin, Hana y Ruby no tienen modelo todavía y siguen con la cápsula.
- **Commissions** (`/c`, sección `#models`): los dos avatares de Give away 2 sustituyen a las cápsulas: `gskirt` en `[COLLAB ONE]` y `gfoxy` en `[COLLAB TWO]` (`Avatar.model` en `Landing.tsx`).
- **Precarga completa** (`stage.ts`, bloque "Full preload under the loader"): el loader no termina hasta que cada modelo que la página puede enseñar está **construido**: `/c` = `GIVEAWAY_MODELS`, portfolio = `ALL_MODELS` menos los de giveaway (la consola `lite` no precarga). Pasos: (1) `prefetchModels` baja todos los bytes en paralelo al caché HTTP; (2) se construyen **de uno en uno** (cola `buildModel`, el `THREE.Cache` es global): GLB, `mats.json`, `physbones.json`, decodificación de texturas con `createImageBitmap` (fuera del hilo principal), materiales, compilación por malla (`compileChunked`), subida de texturas a la GPU (`initTexture`, troceada) y un *warm draw* por malla dentro de sus propios frames (`warmStep`: esquina de 8 px que se borra en el mismo frame) que crea los programas de la pasada de sombras, las texturas de huesos/morph y los buffers de vértices. Ponerse un outfit después es solo cambiar el puntero.
  - **Barra honesta:** modelo principal 35 + 35 %, el resto 30 % = 35 % descargas + 65 % modelos construidos. Orden: primero el primer outfit de cada miembro (lo que abre su hoja), luego el resto. Tope de 90 s (conexión lenta): lo que falte se construye bajo demanda como antes.
  - **Por qué falló el intento anterior** (construir los 12 a la vez tras el reveal hundía los fps y `/c` iba "extremadamente lento"): los modelos ocultos seguían en la escena con `visible=false`, y three.js recalcula las matrices de **todo** el grafo en cada `render()` (principal, mini y twin), visible o no; además se construían en paralelo después del reveal (enlaces de shaders y subidas compitiendo con sus frames) y cada outfit subía su propia copia de texturas idénticas. Encima había un bug de bucle: cualquier `wake()` dentro de un frame (un `setPose` durante un vuelo, un cambio de calidad) añadía **otro** bucle de render para siempre; hoja tras hoja se dibujaba 2-4 veces por vsync. Arreglado con `schedule()` (un solo rAF pendiente).
  - **Coste por frame de un modelo residente ≈ 0:** los modelos construidos esperan **fuera** del grafo de escena; `swapTo` hace `scene.remove`/`scene.add`. El mini y el twin solo entran en la escena durante su propio render. Sin actualización de vida, pelo ni esqueleto de nada que no se dibuja.
  - **Memoria de texturas:** las texturas se comparten **por contenido** entre modelos (SHA-1 de cada archivo, `shared`/`texKey` en `applyLilMaterials`): los outfits de una misma base reutilizan la mayoría. Portfolio: 1543 MB ingenuo → **751 MB** en GPU (RGBA8 + mipmaps). Tras subirlas se cierran los `ImageBitmap` (la copia decodificada en RAM ya no hace falta; las del modelo principal se quedan porque el twin las sube a su propio contexto). Presupuesto según `navigator.deviceMemory` (8 GB → 1.8 GB, 4 GB → 800 MB, menos → 400 MB, desconocido → 1.2 GB): un modelo que no cabe se queda solo descargado y se construye al pedirlo.
  - **Pixelado:** causas encontradas: (a) el Governor bajaba el *pixel ratio* por debajo del de la pantalla en niveles 2/1 (en pantallas Windows al 125-150 % el buffer se estiraba); ahora los niveles 1-4 nunca bajan del ratio nativo (tope 1.5), solo emergencia (0) lo hace; (b) el tope de 2.2 MP del buffer en `fit()` tenía suelo 1x, ahora el suelo es el ratio nativo (tope 1.5; el techo duro de 8 MP sigue); (c) nivel 2 usaba mapa de sombras 1024 con sombras duras → bordes en escalera; ahora 2048. Las texturas ya llevaban mipmaps + anisotropía 8 y se suben antes de enseñarse.
  - **Mini chibi (hoja de cada mascota):** visible en escritorio en los niveles 1-4 (antes solo 3-4), se dibuja cada `miniEvery` frames (2 en 4/3/1, 3 en 2); nunca en móvil, *reduced motion* o sin WebGL (se queda la cápsula). Uno vivo como máximo; cambiar de outfit lo reconstruye con el modelo nuevo. Su mapa de sombras se reutiliza entre hojas. Clones (mini/twin) comparten esqueleto entre malla y contorno (`shareSkeletons`).
  - **Medir:** en dev, `window.__mascot.stats()` da `gpu` (MB, modelos construidos, texturas, programas), `objs` (nodos en escena), `warm`, `preloading`, nivel y ms de render.

**Crimson real y Punk_Reaper (2026-12-14, scripts `.superpowers/cr-chain.sh` y `.superpowers/gp-chain.sh`, no se commitean).** Outfits desde prefab con `-prefab <guid> -root <nombre>`, `-heels off` y las raíces de la escena borradas (`Gradation 2|Black|Airi_Black|Black_Red|5.Black|Red|Wholesome Lollipop|AnchorGlasses_Black|Glove1|Airi's SPS` en Crimson real; `Foxy_Airi|Airi_White|Skurt0|Black|SPS|Wholesome Lollipop` en Give away 2). En Crimson real el material de efecto se llama `lilToon_Effect_pcss`: el drop es `mat:lilToon_Effect_pcss`. Slugs en `public/lab/qc/`: `chush` (Hush_Rush, 6,8 MB), `cflush` (Straight_Flush Stocking Pattern, 7,3 MB con `maxtex 640`), `chatu` (Hatuyume black, 4,6 MB), `cfoxy` (FOXYPLAY BOO_Black, 4,9 MB), `gpunk` (TiramisU Punk_Reaper Pink, 6,4 MB). `neko` y `santa` (Crimson antiguo) publicados en `public/mascot/` con physbones generados con `PhysBoneExport.ExportCli` sobre `D:/Reo1-spike`.

## 11. Suprise (`sdive`, primero en /c)

Proyecto `D:\Suprise.rar` (extraído en `D:\suprise-src\Suprise`, escena `Assets/suuu.unity`, misma base Airi con pelo Meloa). Tres outfits (Void Type, Dazzling, Dive Vibe); se publicó **Dive Vibe** (socorrista, `#LookVook`). Preparación como en el §9 más: `ConfiguratorBase.cs` de White (el original pide `Thry`), y los DLL/paquetes de Airi yes. En la escena todas las piezas de `DT_Dive_Vibe` están apagadas, así que se exporta **sin** `-sceneState` y se limpia con `--drop`. El pelo de la escena no salía en el export: se instancia con `-basePrefab "<guid>:Meloa_Hair:Back=<mat>,Ear=<mat>,Front=<mat>,Side_Down=<mat>,Side_Up=<mat>"` (nuevo: `nombre=guidMaterial` cambia solo esas mallas; `@6` es el negro de la escena). Script: `.crew/sdive-export.ps1`. Publicación: `.superpowers/pubx.py sdive suprise-src/export-sdive "mat:lilToon_Effect;base|~Halo;DT_Dive_Vibe|Dive_Vive_Badge_Cap.001;...Badge_Jacket.001;...Badge_Flip_Flop.001;...Badge_First_Aid_Kit.001" pub 1024` (5,99 MB). Los otros dos outfits no se exportaron.
