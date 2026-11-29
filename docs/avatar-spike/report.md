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

Cada outfit se hornea y exporta por separado: `three/airi-<slug>.glb` + `three/mats-<slug>.json`, con `WebSpikePrepare.Outfit -outfit <slug>`. El inventario completo de `lilToon_Airi` (el unico root del escenario) esta en `outfits-inventory.json` y la agrupacion en `outfits.json`. Visor: `three/outfits.html` (desplegable de outfit, casillas por prenda, `?outfit=<slug>&nopanel`).

- **Base** (en todos los outfits): cuerpo, pelo, cuernos, orejas, pendientes y halo. El cuerpo base va desnudo.
- **Causa raiz de la exportacion rota (hornear todos a la vez):** al activar todos los outfits antes del bake, los componentes de ocultar cuerpo de los outfits con medias y guantes se aplicaban al cuerpo compartido. Ahora se **borran** los demas outfits antes del bake NDMF, y se activan todas las prendas del outfit elegido. No hubo que aplicar blendshapes: los clips `<prenda> Toggled` del FX solo tocan `m_IsActive`.
- **Trampa encontrada:** `AnimationClip.SampleAnimation` sobre la raiz del avatar movio el cuerpo base unos 0,9 m hacia abajo. Se quito: solo se muestrean clips con curvas distintas de `m_IsActive` (ninguno).
- **Succubus sin falda ni cola:** tras el bake, NDMF/MA deja `Sailor_Skirt_A` y `tail_A` inactivos y el paso de limpieza borraba los inactivos. Ahora se reactivan las prendas etiquetadas antes de limpiar (log `FATE reactivate`).
- Comprobado en cada GLB: pies (`y` minimo cerca de 0) y manos (`x` hasta ±0,55) presentes.

| Outfit | Prendas | Tienda / carpeta | En VRChat | Captura | Notas |
|---|---:|---|---|---|---|
| Base | 11 | Airi | no | `outfit-base.png` | Cuerpo completo con piernas y manos. |
| Neko (Nya Tech Black) | 12 | Eliya Workshop / Nya_Tech_Airi | candidato principal | `outfit-neko.png` | Arnes, cinturones de pierna, bolsa, medias y chaqueta. Preset `Neko_Preset`. |
| Serene (Black Red) | 8 | !Macro_shop_Marine_Serene | candidato parcial | `outfit-serene.png` | Body negro, guantes largos, medias y ligas con volante. Sin cinturones ni bolsa. |
| Comfy (jersey y shorts) | 4 | Hansori / 13 | no | `outfit-comfy.png` | El outfit de la primera exportacion. |
| Succubus (Devicute) | 25 | _Velvet Sky / Devicute | no | `outfit-succubus.png` | Falda y cola (`tail_A`, cuelga por detras). Solo hay una media en el prefab (una sola malla `Stocking`, un muslo): es el diseno. |
| Santa (Starlight Velvet) | 8 | @Mint rollrin / Starlight Velvet Santa | no | `outfit-santa.png` | El cuello de piel (`Cape1`) ya rodea el cuello y los hombros. Medias blancas de origen. |

Quitados por peticion: Lazy Hair y Wholesome Lollipop. El halo pasa a la base.

**Cuello de Santa y cola de Succubus (causa raiz)**
- **No eran constraints ni PhysBones.** Se listaron los componentes de todos los huesos de `Cape1`, `Bikini1`, `tail_A` y `Stocking` (log `COMP`): hay PhysBones y constraints, pero no mueven estos huesos en reposo.
- **Santa:** `Cape1` pesa casi todo en huesos humanoides (Chest, Neck, hombros). En Airi esos huesos estan unos 5 cm mas arriba y 3 cm mas adelante que en la pose para la que se hizo el cuello (log `WEIGHT`), asi que el skinning lo sube hasta la boca. Se exporta `Cape1` en su pose original (sin skinning). Poner los huesos del outfit en su bindpose rompe Santa (queda enorme), asi que ese intento esta apagado (`-bindfix`).
- **Succubus:** `tail_B` es la variante alternativa de cola enroscada hacia delante de la cara (sus limites suben a y=1,09); `tail_A` es la que cuelga por detras (z hasta -0,74). Ya no se exporta `tail_B`.

**Lo que sigue mal**
- **Santa:** el cuello queda algo bajo, sobre las claviculas, porque se usa la pose original y no la del cuerpo de Airi. Las medias son blancas de origen y se ven blanco-gris planas.
- **Halo:** sale como una fila de brillos desplazada a la derecha de los cuernos, no como aro.
- `Sailor_Skirt_A` y `Sailor_Skirt_B` son alternativas (B apaga A con un MA ObjectToggle; las dos estan apagadas por defecto): se exporta solo A.

**Render (visor `outfits.html`)** respecto a la seccion "Referencia real":
- Hecho: sombras suaves PCSS propias (busqueda de bloqueadores, penumbra segun distancia, PCF de 32 muestras), luz principal arriba-delante; el pelo proyecta sobre cuello y brazos; normal maps (`_BumpMap`) en tela; brillos anisotropos (Kajiya-Kay) en el pelo; carmesi que baja a rojo casi negro en sombra; outline del pelo mas oscuro; rim reducido en tela oscura y piel; piel algo desaturada; matcap en metal; reflejo especular por material; corte suave (soft knee) contra el quemado.
- Sigue distinto: la sombra del pelo sobre la cara es muy tenue con esta luz y la cara se ve plana y blanca (en VRChat es lo mas caracteristico); los brillos del pelo son menos nitidos y bandeados que en VRChat; las hebillas metalicas no tienen reflejo de entorno, solo matcap, y la tela negra brilla menos que en VRChat; el rubor y las pecas salen, pero la piel queda mas blanca que en la referencia; los cuernos tienen un borde azulado del outline; no hay PCSS de varias luces, ni blendshapes, ni fisica.

**Pelo (ultima pasada, `hair-closeup.png`)**: se quito el brillo anisotropo (Kajiya-Kay), que se veia como plastico. El material del pelo solo tiene `_UseReflection`=1 (smoothness 0,5), `_UseRim`=1 con alfa 0,05, sombra gris 0,38 con fuerza 0,5, y no tiene anisotropia ni matcap; `_OutlineWidth`=0. Ahora: base mate carmesi con un realce ancho y suave, escalon toon a un rojo oscuro marron, las sombras proyectadas pasan por el escalon (bandas oscuras entre mechones y bajo los cuernos), luz PCSS desde arriba y de lado/atras (`?light=back`) con rango de profundidad mas corto y bias menor, y un outline fino rojo-marron oscuro (0,08, aplicado a mano). Cuernos: sin especular y outline gris purpura mas fino. Todavia: las bandas de sombra son menos nitidas que en la referencia.

**Pelo, sombras (tercera pasada)**: marco de sombra de 1,2 m para el primer plano (0,6 m de semiancho alrededor de la cabeza) y de cuerpo entero para los outfits, mapa 4096; `shadowSide` doble en todos los materiales y `customDepthMaterial` con alphaTest para los cutout; bias -0,0005 y normalBias 0,006; PCSS con busqueda corta (0,008) y penumbra pequena para el pelo; el factor de sombra entra en el escalon toon con `min(lns, smoothstep(...))`, y el color de sombra del pelo es mas oscuro (0,26/0,15/0,17) con la parte iluminada x1,35. Lo que mas cambio el resultado: la luz casi rasante desde detras y el lado (`?light=back`, direccion -0,8/-0,32/0,5), que lanza la sombra del cuerno sobre el pelo, y pasar la sombra por el escalon toon. Sigue habiendo menos bandas y menos contraste que en la referencia, porque desde atras casi todo el pelo visible esta de cara a la luz.

- **Bandas en el pelo de la referencia del jardín:** son sombras del mundo (árboles), confirmado por el usuario. No forman parte del look de Airi; no hay que replicarlas.

**Pies de Serene y Santa (causa)**: tres cosas. (1) Los materiales de los outfits comparten nombre (`Red_clone` x4 con shaders distintos): el visor los indexaba por nombre y la suela roja de Serene cogia las propiedades de otro material (translucida y ondulada); ahora el GLB y `mats-<slug>.json` usan nombres unicos (`Red_clone#3`). (2) Serene lleva sandalias de plataforma con la plantilla plana a y=0,059 y el pie mas bajo en 0,019, asi que el pie quedaba enterrado en la suela: se sube todo el avatar salvo los zapatos 4 cm (con `High heels_ON` el pie atravesaba la suela por debajo, asi que no se usa en Serene). El Shape Changer de las medias solo borra el cuerpo bajo la rodilla, correcto con las medias puestas. (3) El pie de la media de Santa es plano y mas ancho que la bota y asoma por la caña: se recortan los triangulos de `Stocking1` por debajo de y=0,21, y se aplica `High heels_ON` al cuerpo. Sigue: en Serene el talon del pie queda unos centimetros por encima de la plantilla (pie algo en punta), y con el avatar subido 4 cm los cuernos tocan el borde superior del encuadre.

**Pies, segunda pasada**: el pie de Serene iba de puntillas por la forma `High heels_OFF` (sube la punta 3,3 cm; `ON` la baja 2,2 cm) y por la subida de 4 cm. Ahora se fijan en Body y en Serene_tights `High heels_ON`=0, `High heels_OFF`=100, `High heels_Toe`=0 (pie plano, log `OUTFIT heels_*`), y la subida se calcula sola: plantilla 0,059 menos el punto mas bajo de las medias (0,0526) = 6,4 mm. En Santa el recorte de la media sube a y=0,275 (por encima del borde de piel de la bota) y el material `UV3_Red` (lilToon Transparent con ZWrite y alfa 0/255) se pinta como cutout en el visor, no como mezcla sin ordenar, que daba los parches facetados. `outfit-serene.png` se reencuadra con `?ty=0.03` (camara, no avatar).

**Puntera de las sandalias de Serene**: el empeine de las medias era hasta 8 mm mas alto que la tira delantera y asomaba como manchas brillantes. En el exportador se aplana el pie de las medias por encima de la plantilla (y=0,059) delante del tobillo, factor 0,4 con rampa entre z=0,03 y 0,07. Los dedos siguen viendose por el hueco.

**Santa (regresion)**: el recorte `UV3_Red` (alfa 0/255) ahora se aplica solo a `Boots1` (por malla, no por nombre de material), asi las medias vuelven a mezclarse. Las formas blancas "como manos" en el pecho eran `Cape1` en su pose original (se abria hacia fuera); ahora se exporta `Cape1` con el skinning y bajado 7,5 cm en y y 3 cm en z, y queda como capa con cuello de piel sobre los hombros, sin cruzar la boca. Las medias siguen con parches claros en las piernas: son el alfa 0 propio de su textura (diseno de malla tipo media transparente), no un fallo de exportacion. Comfy: los toggles son `Bra`, `pants`, `Panty` y `TOP` por separado; el shorts (`pants`) esta exportado (y 0,64-0,80) pero queda tapado por el jersey largo.

**Medias de Santa (parches claros)**: no era el alfa. Todos los materiales de Santa/Neko tienen `_TransparentMode`=0 aunque sean Transparent (cola 2460-3000), asi que esa regla no distingue opacos de transparentes. Forzar alfa=1 en `Stocking1` (hecho en el visor) no cambio los parches: eran restos de triangulos de `Body all` (el Shape Changer borra por blendshape y deja piezas sueltas) asomando por la media. Se recortan en el exportador los triangulos de `Body all` por debajo de y=0,50. Queda un borde irregular en la parte alta de la media izquierda, donde la malla de la media es mas corta que la derecha.

**Medias de Santa (diseno y causa final)**: el stocking es asimetrico por diseno: una pierna lleva media larga con ribete de piel y la otra una media corta con liga y lazo verde (`Stocking1` tiene el ribete, 590 triangulos, solo en una pierna). Los parches claros son triangulos sueltos de `Body all` (ocultando `Body all` en el visor desaparecen; la media sola esta limpia). Arreglo en el visor: la media se pinta con `polygonOffset` -6 para ganar al cuerpo. Propuesta para el exportador (no aplicada): borrar de `Body all` los triangulos con centroide y<0,60 en x del lado de la media larga y y<0,45 en el de la corta.
