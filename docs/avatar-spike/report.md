# Spike avatar web (bloque A): Unity WebGL contra port three.js

Fecha: 2026-11-22.
Avatar: Airi Crimson, con lilToon y PCSS4lilToon.
Unity 2022.3.22f1, espacio de color Linear. Es un spike desechable.
Los PNG, el GLB y la build están en `docs/avatar-spike/`, fuera de git. Abre los PNG en local.

## Resultados

Máquina de prueba: RTX 4070 SUPER con Chromium.
- **"Móvil"** es el perfil de un Pixel 7 con la CPU 4 veces más lenta. La GPU es la de escritorio sin limitar, así que en un móvil real los números serán peores.
- **"Caliente"** es la segunda carga en el mismo navegador.

| | Unity WebGL | three.js |
|---|---|---|
| Tamaño en disco | 28,9 MB (Brotli) | GLB de 5,5 MB + 44 PNG de unos 15 MB (sin WebP ni KTX2) |
| Bytes transferidos en frío | 28,85 MB | 16,4 MB (incluye three desde el CDN) |
| Primer frame en escritorio (frío / caliente) | 9,0 s / 3,9 s | 4,2 s / 0,34 s |
| Primer frame en móvil 4x (frío / caliente) | 8,3 s / 7,9 s | 1,5 s / 1,3 s |
| FPS en escritorio (media / 1 % más bajo) | 60 / 59,5 | 60 / 59,5 |
| FPS en móvil 4x (media / 1 % más bajo) | 21,8–24,4 / 15–20 | 60 / 59,5 |

Unity sigue tardando en caliente porque tiene que descomprimir 26 MB y arrancar el wasm.

## Fidelidad

Las tres capturas usan el mismo encuadre: la cámara de `camera.json`, FOV 20, 720×1040, fondo `#16131a` y pose de reposo.

- **`ref-unity.png`** es el Editor de Unity con los shaders adaptados a WebGL, y coincide con la build WebGL.
  - El jersey sale blanco y plano.
  - No hay outline.
  - Por eso **esta captura no es una referencia fiable del aspecto en VRChat.**
- **`ref-unity-multi.png`** es el Editor con los shaders originales. Sale casi negra, solo con luz ambiente.
- **`webgl-desktop.png`** es igual que `ref-unity.png`, con los mismos fallos.
- **`three-desktop.png`**:
  - Se parecen la forma, el pelo, los ojos, los tatuajes y los bordes de las sombras.
  - El jersey sale gris oscuro y liso, y los cuernos negros con brillos blancos.
  - Hay un borde rosado en la piel, que viene del rim.
  - No hay PCSS real.
- **Portado a three.js:**
  - textura y color principal;
  - sombras de 1.ª y 2.ª capa con AO;
  - rim y matcap;
  - outline con casco invertido;
  - cutout y transparencia;
  - capas de textura 2.ª y 3.ª;
  - emisión;
  - sombras PCFSoft de three.
- **No portado:** normal maps, reflejos, glitter, backlight, PCSS real, blendshapes, física y pose.
- **Luz:** PCSS4lilToon pone a 0 cualquier luz direccional normal y multiplica ×100 la luz de intensidad ≤ 0,01, que trata como luz principal del avatar. Con una direccional añadida el Editor sale oscuro; sin ella sale a plena luz. **Cuál de los dos es el aspecto de VRChat hay que decidirlo mirando a Airi en VRChat.**

### Referencia real (capturas de VRChat del usuario, 2026-11-22)
- **three.js se parece más que Unity.** Los cuernos son negros y la ropa negra u oscura. El jersey blanco y los cuernos lavanda de Unity son fallos del render en Unity.
- **Lo que define el look, por orden de importancia:**
  1. Sombras PCSS suaves que el pelo proyecta sobre la cara y el cuello. Es lo más característico y no está portado.
  2. Pelo carmesí con brillo especular en bandas.
  3. Piel pálida, algo desaturada, con pecas y rubor rojo bajo los ojos.
  4. Outline fino y oscuro en pelo y dedos.
  5. Ojos rojos con mucho detalle, brillos y una cruz.
  6. Ropa negra con hebillas metálicas, que necesita normal maps y matcap metálico.
- **El outfit de VRChat no es el de la escena exportada.** En VRChat lleva body negro, cinturones, medias altas con liga y guantes; en la escena, jersey y shorts. Al exportar hay que activar el outfit correcto.
- **La luz de VRChat depende del mundo**, aquí uno oscuro con bombillas cálidas. En la web definimos nuestra propia luz: tenue, con una principal suave y PCSS.

## Problemas

1. **El SDK de VRChat no compila para WebGL.** Da el error CS0433 por la clase `Logger` duplicada. La solución fue:
   - procesar y limpiar el avatar en la copia `D:/Reo1-spike`;
   - con `avatar.py extract`, copiar solo lo que usa la escena a un proyecto limpio, `D:/Reo1-webgl`;
   - compilar la build desde ese proyecto limpio.

   La primera importación del proyecto grande tardó unos 70 minutos.
2. **Procesado del avatar:** funcionó `nadena.dev.ndmf.AvatarProcessor.ProcessAvatar`. De paso ejecutó el compresor de texturas del proyecto, que bajó de 1251 MB a 106 MB. VRCFury y SPS no se procesan sin abrir el editor, así que se quitaron.
3. **Componentes quitados:**
   - PhysBone, DynamicBone, contactos y constraints de VRC;
   - VRCFury, HapticSocket, HeadChop, Raycast y Station;
   - el Animator y el descriptor del avatar;
   - 77 objetos inactivos;
   - 28 renderers que no forman parte del aspecto;
   - 4 luces de RealKiss.

   Se conservaron las luces SelfLight y OptionalLight.
4. **Shaders:**
   - Las variantes con teselación se cambiaron a la plana, sin problema.
   - lilToonMulti salía rosa en WebGL y se cambió a lilToon normal. El cambio de `_lil/lilToonMulti` no encontró destino; hay que asignarlo a `lilToon`.
   - Después del cambio, el jersey supera el límite de 16 texturas por shader de WebGL2 (`MAX_TEXTURE_IMAGE_UNITS(16)`). Se arreglaría recortando funciones por material; no se intentó.
   - El outline desaparece en WebGL ("Hidden/lilToonOutline: all subshaders removed").
5. **Herramientas:**
   - `copy` excluía cualquier carpeta llamada `Library` a cualquier profundidad, lo que rompía Gesture Manager. Corregido: ahora solo excluye la de primer nivel.
   - Nuevas opciones: `copy --update`, `serve --cache` y `extract`.
6. **Exportador GLB propio**, porque el proyecto no tenía UniGLTF ni FBX Exporter. Exporta una malla estática en reposo: 15 mallas, 112k vértices, 169k triángulos, 14 materiales y texturas PNG de 1024.

## Recomendación

**(c) Híbrido: three.js como ruta principal, y Unity WebGL solo como "vista de cerca" opcional, o descartado.**

- three.js carga en 1,3–4 s, mantiene 60 FPS con la CPU 4 veces más lenta y pesa 16 MB (comprimible a unos 5 MB).
- Unity tarda 8–9 s, baja a unos 20 FPS en móvil, pesa 29 MB y además no da la fidelidad prometida: el jersey y el outline salen rotos.
- Al port de three.js le faltan los normal maps y PCSS real, un trabajo acotado.

## Siguientes pasos

- **Fijar la referencia del aspecto** con capturas de Airi en VRChat: color del jersey y de los cuernos, y cómo se ve la luz.
- **Port de three.js:**
  - normal maps;
  - matcap de los cuernos;
  - PCSS real, con búsqueda de bloqueadores;
  - corregir el rim de la piel;
  - texturas en WebP o KTX2 y malla con Draco o meshopt.
- **Expresiones y animación:** el GLB es una malla procesada sin blendshapes. Hay que exportar blendshapes y huesos, o usar VRM.
- **Resto de avatares**, cada uno necesita:
  - el procesado con NDMF;
  - quitar los componentes de VRC;
  - cambiar las variantes con teselación y Multi;
  - pasarlo por el mismo exportador.

  Los que usen Poiyomi o Standard necesitan su propio port de material (ver `inventory.md`).
- **Si se elige Unity WebGL:** arreglar el límite de 16 texturas y el outline, y medir en un móvil real.

## Outfits

La primera exportacion borro 77 objetos inactivos, y con ellos todos los outfits apagados. Ahora `WebSpikePrepare.PrepareAll` activa y etiqueta cada prenda antes del bake NDMF, y `ExportAll` escribe un GLB con un nodo por prenda (`<grupo>|<nombre>` en `extras`). El inventario completo del avatar (`lilToon_Airi`, el unico root del escenario) esta en `docs/avatar-spike/outfits-inventory.json`, y la agrupacion en `outfits.json`.

- **GLB:** `three/airi-all.glb`, 23 MB, 76 mallas, 62 materiales (`three/mats-all.json`). Cabe en un solo archivo, no hizo falta dividirlo.
- **Visor:** `three/outfits.html`, con desplegable de outfit y casillas por prenda. Acepta `?outfit=<slug>` y `&nopanel`. Capturas con `docs/avatar-spike/shoot-outfits.mjs`.
- **Base** (siempre visible, 10 nodos): cuerpo, pelo, cuernos, orejas y pendientes. El cuerpo base va desnudo.
- **Los outfits se muestran de uno en uno**, sin mezclar.

| Outfit | Prendas | Tienda / carpeta | En VRChat | Captura | Notas |
|---|---:|---|---|---|---|
| Neko (Nya Tech Black) | 12 | Eliya Workshop / Nya_Tech_Airi | candidato principal | `outfit-neko.png` | Arnes, cinturones de pierna, bolsa, medias y chaqueta. Es el preset `Neko_Preset`. |
| Serene (Black Red) | 8 | !Macro_shop_Marine_Serene | candidato parcial | `outfit-serene.png` | Body negro, guantes largos, medias y ligas con volante. Las ligas con volante coinciden con la descripcion; los cinturones y la bolsa no. |
| Comfy (jersey y shorts) | 4 | Hansori / 13 | no | `outfit-comfy.png` | Es el outfit de la primera exportacion. |
| Succubus (Devicute) | 25 | _Velvet Sky / Devicute | no | `outfit-succubus.png` | Faltan `Sailor_Skirt_A` y `tail_A` (el bake los elimino). Solo sale una media. |
| Santa (Starlight Velvet) | 8 | @Mint rollrin / Starlight Velvet Santa | no | `outfit-santa.png` | El pelaje (`lilToonFur`) se pinta como lilToon normal. |
| Peinado Lazy Hair | 7 | #LookVook / Lazy_Hair | no | `outfit-peinado-lazy-hair.png` | Sustituye al pelo base. |
| Halo | 1 | ミヴョル様ヘイロー | no | `outfit-halo.png` | Accesorio. |
| Wholesome Lollipop | 1 | !Wholesome / Lollipop | no | `outfit-wholesome-lollipop.png` | Accesorio explicito (18+), apagado por defecto. |

Captura del cuerpo base: `outfit-base.png`.

- **El outfit de VRChat no se pudo identificar con seguridad.** Neko tiene los cinturones y la bolsa; Serene tiene las ligas con volante y los guantes largos. Hay que mirar las dos capturas y confirmar cual es.
- **Camara y luz** iguales que en la primera pasada. Se ven los mismos fallos del port: blancos quemados en las medias y sin PCSS.
- **Metodo:** los objetos de los outfits se activan antes del bake, y las variantes `lilToonMulti` se cambian a `lilToon`. El viewer lee `origShader` para conservar el cutout.
