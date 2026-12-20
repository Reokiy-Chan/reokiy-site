# Estado de los avatares (inventario de outfits)

Fecha: 2026-12-14. Solo inventario y preparación: no se ha publicado nada ni se ha tocado `public/`. Receta de exportación en `docs/avatar-pipeline.md`; registros en `docs/avatar-spike/`.

Leyenda de estado: **publicado `slug`** (en `public/mascot/`), **qc sin publicar** (solo en `public/lab/qc/`), **sin exportar** (hay prefab, nunca se ha horneado), **descartado** (con motivo).

Los proyectos nuevos (Crimson real, Give away 2) se han inventariado leyendo la escena y los prefabs (YAML de Unity); los antiguos (Crimson, White, Airi yes) salen del pipeline y de los registros, sin volver a descomprimirlos (los prefabs de White y Airi yes se leyeron de las copias ya existentes en `D:/airi-white-src` y `D:/airi-yes-src`).

## Resumen de proyectos

| Proyecto | Archivo | Escena | Base | Pelo de la base | Copia de trabajo |
|---|---|---|---|---|---|
| Crimson (antiguo) | `D:\Airi Crimson.rar` (22-nov) | `Assets/scene.unity` | `Kyubi closet/Airi` (lilToon_Airi) | Halo Ring Hair (mochipun) + cuernos | `D:/Reo1-spike` |
| **Crimson real** | `D:\Airi Crimson real.rar` (13-dic) | `Assets/scene.unity` | igual | igual | `D:/crimsonreal-src/Airi Crimson` |
| White | `airi white.rar` | `Assets/white Reo.unity` | `Kyubi closet/Airi` | Lucid `White Blue` | `D:/airi-white-src` |
| Airi yes (Sakura) | `Airi yes.rar` | `Assets/Airiii xes.unity` | `Kyubi closet/Airi` | Mariyuri V2 (rosa) | `D:/airi-yes-src` |
| Give away 2 | `D:\Give away 2.rar` (25-oct) | `Assets/hjk;l.unity` | `Kyubi closet/Airi` | Mariyuri `ボサボサロングヘア` (rubio) | `D:/giveaway2-src` |

Shaders: todos los outfits de los cinco proyectos son lilToon y sus variantes (Outline, Cutout, Transparent, TwoPass, Fur, Gem, Multi) o PCSS4lilToon (`.lilcontainer`), ya portados. Los únicos que **necesitarían port propio** son Poiyomi y shaders de efectos (ver recomendación).

## 1. Crimson real: qué cambia respecto a Crimson (antiguo)

Misma base, mismo pelo y mismos outfits; **no** es otro personaje. Comparación de listados de los dos rar (Assets) y de las dos escenas:

- **Añadido:** gafas `AnchorGlasses` (carpeta nueva `Assets/Minou/`: prefabs `AnchorGlasses_Black` y `_Silver`, materiales Base_Black/Silver y Lens) y su instancia `AnchorGlasses_Black` en la escena, con un toggle de VRCFury (`Assets/Glasses`). También una `OptionalLight` más de PCSS4VRC.
- **Cambiado:** la escena apunta a los materiales `*_pcss` (PCSS4lilToon) de casi todos los outfits (Metal, UV1/UV3_Red, Deep_Red, Belt, Fur, Main_Black, Pearl, Nadenade, `lilToon_Body`/`Body all`/`Effect`, halo, Lollipop...) en lugar de los lilToon planos; algunos `.mat` `_pcss` ajustados (Nya Tech, Lazy Hair Deep_Red, Halo red_crimson_galaxy, `elf_Airi_pcss`, `lilToon_Body_pcss`). `PCSS_IsOn.anim` más largo. Toggles de menú: `NippplePatch` pasa a `Dildo`, `Comfy Toggle/Knitwear` se sustituye por el de las gafas. Varios transforms de ayudantes (luces, constraints) movidos.
- **No cambia:** `lilToon_Airi` (Kyubi closet), los 8 outfits/prefabs de la escena (ver tabla), el pelo, los cuernos (`Dragon_horns`) ni los huesos.
- **Archivo incompleto:** `7z` termina con `Unexpected end of archive` (el localizador interno apunta a 8,4 GB y el archivo mide 6,5 GB). El rar está **cortado dentro de `Library`**, así que faltan `Packages/` y `ProjectSettings/` (y `UserSettings`, `_*Backup`). `Assets/` está completo (19 125 ficheros listados, todos extraídos). Por eso la copia se completó con `Packages/` y `ProjectSettings/` de `D:/Reo1-spike` (mismos SDK 3.10.6, VRCFury, NDMF/MA, lilToon). Conviene pedir al dueño que lo vuelva a subir si quiere un rar íntegro, pero para exportar no hace falta.
- **Escena:** una sola avatar (`lilToon_Airi`, cuerpo `Body`/`Body all`). El descriptor del avatar no es un GameObject suelto sino parte del prefab.

Preparación hecha en `D:/crimsonreal-src/Airi Crimson` (≈5,3 GB, sin `Library`/`Temp`/`Logs`/`.git`): `Packages/` y `ProjectSettings/` copiados de `Reo1-spike` (incluye las 6 DLL del SDK y sin `Harmony.dll` duplicado en `Assets`; `ConfiguratorBase.cs` es el de Crimson, no hace falta arreglo), `Packages/com.vrmc.gltf` copiado de la caché de `Reo1-spike` (`com.vrmc.gltf@efd20f62f1`), `tools/unity/PhysBoneExport.cs`, `Turntable.cs`, `WebSpikeBuild.cs` y `WebSpikePrepare.cs` en `Assets/Editor/WebSpike/` (no se copia `MocapBake.cs`: es de otra tubería sin probar). Unity: `D:/2022.3.22f1/Editor/Unity.exe`, igual que las exportaciones anteriores.

### Tabla Crimson real (igual que Crimson antiguo + gafas)

Slugs de `WebSpikePrepare.SlugRoot` válidos tal cual: `base`, `neko`, `comfy`, `serene`, `succubus`, `santa`. Las gafas no existen como slug: iría como `-baseRoots` o `-prefab` (mismo mecanismo que `Glove1`).

| Outfit (raíz / prefab) | Estado | Notas |
|---|---|---|
| Marine Serene `Black_Red` (`!Macro_shop_Marine_Serene`) | publicado `serene` | Más 13 colores en el mismo prefab pack, sin exportar |
| Base (cuerpo desnudo + cuernos + halo) | qc sin publicar (`base`) | |
| Neko, Nya Tech `Black` (`Eliya Workshop`) | qc sin publicar (`neko`) | candidato principal en el informe |
| Comfy, `Airi_Black` (Hansori 13) | qc sin publicar (`comfy`) | "no" en el informe |
| Succubus Devicute `5.Black` (`_Velvet Sky`) | qc sin publicar (`succubus`) | en White/Airi yes ya hay `wsuccubus`/`ysucc` publicados |
| Santa `Red` (`@Mint rollrin`, Starlight Velvet) | qc sin publicar (`santa`) | cuello de piel, medias asimétricas |
| Gafas `AnchorGlasses_Black`/`_Silver` (Minou, **nuevo en real**) | sin exportar | accesorio; lilToon + `lilToonRefractionBlur` para la lente |
| Halo Ring Hair `airi` (mochipun) | descartado como outfit: es el pelo de la base | |
| Lazy Hair `Gradation 2` (#LookVook) | descartado (quitado a petición, en `report.md`) | peinado, ~57 variantes de color |
| Wholesome Lollipop | descartado: solo una piruleta | |
| Nya Tech `Glove11` (guantes) | no es outfit: accesorio (como en White) | |
| Dildo, SPS (`Airi's SPS`) | descartado: adulto/gimmick | |
| Outfits con prefab para Airi **nunca exportados** | sin exportar | ver lista abajo |

Prefabs para Airi sin exportar en este proyecto (todos lilToon): Marine Serene (13 colores más), Sirua `Golden Scale` (12), Hush_Rush (17), Edge Mode `Straight_Flush` (24), `@ Z9 @ NayMori` (8), Eden Mirage `MR14_Zero_ACTIVE_Sailor` (9), FOXYPLAY `BOO` (12), `MilkyCat` (10; `All Black` es `white`), `SlitOne` (10), MB_CLOTH `017SweatShirt` (4) y `021MircoBikini` (7), Devicute (10), cherry neru `Evergrace_Bunny` (2), maru_maru `Tentacle Swimsuit` (7), Hatuyume succubus (5), Velvet Santa (6 colores). Ninguno se ha mirado en Unity.

## 2. Crimson (antiguo)

Mismo contenido que arriba menos las gafas y con materiales lilToon sin PCSS en la escena. Estado idéntico: `serene` publicado; `base`, `comfy`, `neko`, `santa`, `succubus` en qc sin publicar; Lazy Hair, Lollipop y halo-como-outfit descartados. Salvo las gafas, **Crimson real no aporta ningún outfit nuevo**; su valor es el look PCSS de la escena actual (conviene exportar los outfits nuevos de Crimson desde real, que es la versión actual del dueño).

## 3. White (`airi white.rar`, escena `white Reo.unity`)

| Outfit | Estado | Notas |
|---|---|---|
| MilkyCat `All Black` (vaca) | publicado `white` | |
| Yuwaku Summer (EluQua Lite) | publicado `wyuwaku` | 14 colores; blusa translúcida; sin gafas ni sticker |
| Milk Spike (`Spike_B_Airi`) | publicado `wspike` | quedan Spike A, C, D, E |
| Devicute succubus `5.Black` | publicado `wsuccubus` | |
| Hanacho (peinado) | qc sin publicar (`whanacho`) | 8,86 MB, pasa de presupuesto |
| Kitsune Miko (peinado) | qc sin publicar (`wkitsune`) | |
| Lucid (peinado `White Blue`) | no es outfit: es el pelo de la base | |
| Custom Freyar (orejas) | descartado como outfit (`wfreyar`: solo orejas) | |
| Nya Tech gloves (`Glove1`) | base (siempre puestos) | |
| Hush_Rush (17 prefabs, #LookVook) | sin exportar | lilToon Outline/Transparent; el pack más grande |
| Devicute (otros 9 colores) | sin exportar | |
| Hatuyume succubus (5) | sin exportar | |
| Liberation (DualFace) | sin exportar | |
| Nya_Tech como outfit | sin exportar (`wnya` probado como export) | |
| InterCat SleepWear | sin exportar | |
| Wholesome Lollipop, `Toys - Magic Wand` | descartado: accesorio/adulto | |
| Gafas `AnchorGlasses_Silver` (Minou) | sin exportar | ya existen en el proyecto White |

Pendiente en White: boina beige y pinza "Reokiy" de las fotos de referencia.

## 4. Airi yes (Sakura, `Airi yes.rar`, escena `Airiii xes.unity`)

| Outfit | Estado | Notas |
|---|---|---|
| Devicute `5.Black` (succubus) | publicado `ysucc` | |
| MarineKiss `MarineKiss_Airi` (FOXYPLAY) | publicado `ymarine` | |
| Street Latex WhiteD (MB_CLOTH) | publicado `ylatex` | |
| Delivery `Delivery_Airi 5` (MeiShop) | publicado `ydelivery` | |
| Marine Serene `Black_Pink` | publicado `yblackpink` | |
| LayeredWolfHair (BLACKSMITH) | descartado (`ywolf`: solo pelo, el pelo real es Mariyuri V2) | export hecho, no publicado |
| Mariyuri V2 (pelo base) | es la base, no outfit | |
| Custom Freyar (orejas), Crown01 | base | |
| Wholesome Lollipop Variant | descartado: piruleta | |
| Holy_Spice (#Chocolate_Spice, 24) | sin exportar | trae `CooGee/Effect/Blend_GlowDepth` y materiales built-in (partículas/efectos) |
| PawPrints C14 (! BunnyHugs !, 14) | sin exportar | un material `builtin` (partículas) |
| Edge Mode `Straight_Flush` (24) | sin exportar | lilToon puro, candidato fácil |
| Arcade cat (Mely, 12) | sin exportar | lilToon Outline + Fur TwoPass |
| Lockon (qpandorap, 2) | sin exportar | lilToon + TwoPassTransparent |
| `[FOIV] PIXELITY` | sin exportar | lilToon Cutout |
| REARV `Hibana_Costume` (GunAndGun_CF) | sin exportar | shaders built-in + un material sin resolver |
| `[.EXE SHOP]` Chinese Body Suit | sin exportar | **Poiyomi** (necesita port) |
| Devicute (otros colores), Marine Serene (otros 13) | sin exportar | |

## 5. Give away 2 (`Give away 2.rar`, 25-oct, escena `hjk;l.unity`)

**Comprobación rar frente a copia descomprimida:** el rar (12 749 ficheros sin `Library`, 2,75 GB, íntegro) y `D:/giveaway2-src/Give away 2` tienen el **mismo `Assets`** (mismas carpetas y tamaños, incluida la escena). Las únicas diferencias son mis arreglos de preparación (paquetes `com.vrmc.gltf`, NDMF/av3manager, `manifest.json`, `WebSpike/` y `Editor/`; el `Harmony.dll` duplicado de `Av3Creator` quitado) y que las rutas con `Ø` se ven con otro código en el listado del rar. **No es "nuevo": es el mismo contenido ya exportado** (el rar es del 25-oct; el 13-dic solo se copió).

La escena contiene exactamente estos outfits: `Airi_White` (CØDE MOON, instancia `Skurt0`), `Foxy_Airi` (Poy_Clothes), `Black` (Nya Tech, guantes), `SPS` (RimoShop) y `Wholesome Lollipop`, más el pelo `Airi_ボサボサロングヘア`. Es decir, nada más allá de lo que ya se exportó.

| Outfit | Estado | Notas |
|---|---|---|
| CØDE MOON `Airi_White` | publicado `gskirt` | chaqueta, top, camisa, falda; la carpeta trae otros 3 colores |
| Poy_Clothes `Foxy_Airi` | publicado `gfoxy` | `-heels off`, sin `Fx_Top_Fake` |
| CØDE MOON `Airi_Black`, `Airi_Blue`, `Airi_Brown` | sin exportar | mismos modelos que `gskirt` en otro color (no están en la escena; solo cambian materiales) |
| TiramisU `Punk_Reaper` (9 prefabs, `Airi_Punk_Reaper_*`) | sin exportar | lilToon Outline/Transparent/Gem + 2 materiales sin resolver; **no está en la escena**, hay que instanciarlo con `-prefab` |
| Li-ne `Fox Long Hair` (3 prefabs de Airi, más ~20 modelos de MA) | sin exportar | es un peinado (lilToon TwoPassTransparentOutline), no ropa |
| Nya Tech `Black`/`White` (guantes) | descartado (accesorio) | |
| SPS (RimoShop) | descartado: adulto/gimmick | |
| Wholesome Lollipop | descartado: piruleta | |
| Mariyuri `ボサボサロングヘア` | es la base | |

## Recomendación

1. **No hay nada nuevo en Give away 2 ni en Crimson real que sea prioritario más allá de lo ya publicado.** Crimson real es el mismo avatar con PCSS aplicado y unas gafas. Si el dueño quiere más modelos, los candidatos con mejor relación esfuerzo/resultado son, en este orden: (a) `Punk_Reaper` de Give away 2 (9 colores, lilToon; ya está en el proyecto Give away 2 pero fuera de la escena); (b) Hush_Rush de White o Crimson real (17 prefabs, lilToon; mismo estudio #LookVook que el pelo Lazy Hair); (c) `Straight_Flush` (Edge Mode, 24 prefabs, lilToon puro, material simple); (d) Hatuyume succubus (5) y `MilkyCat`/`BOO`/`SlitOne` de FOXYPLAY (mismo estudio que MarineKiss y MilkyCat ya portados); (e) en Crimson real, publicar `neko` (candidato principal del informe) y `santa` desde qc, ya exportados, pasando el control de calidad.
2. **Exportar desde Crimson real y no desde el Crimson antiguo** cualquier outfit nuevo de Crimson (look PCSS actual y gafas). Para las gafas: `-baseRoots`/`-prefab` con `Minou/AnchorGlasses/Prefab/AnchorGlasses_Silver.prefab` (guid en el `.meta`).
3. **Bloqueos:**
   - Poiyomi: `[.EXE SHOP]` Chinese Body Suit y la base `Poiyomi_Airi` de Kyubi closet (no se usa) necesitarían port propio; no merece la pena.
   - Shaders de efectos (`CooGee/Effect/Blend_GlowDepth` en Holy_Spice, materiales built-in en PawPrints y GunAndGun): efectos de partículas, mejor descartar esos prefabs o exportar sin ellos con `--drop`.
   - Licencias: cada outfit de tienda se revisa por separado antes de publicar (los archivos se sirven estáticos); la doc no tiene registrado el permiso de Punk_Reaper, Hush_Rush ni Straight_Flush.
   - Disco: D: ~86 GB libres, E: ~40 GB. Crimson real descomprimido son ≈5,3 GB más `Library` cuando Unity importe (≈10-12 GB). Cada export de prueba pesa unos cientos de MB; no hay problema en D:, y en E: conviene limpiar `docs/avatar-spike/export-*` ya publicados antes de acumular más.
   - Archivo `Airi Crimson real.rar` truncado (sin `Packages`/`ProjectSettings`); ya compensado con la copia de `Reo1-spike`.


## Referencia: archivo comprimido ↔ proyecto ↔ carpetas (anotado 2026-12-14)

Cada `.rar` es un proyecto Unity completo de VRChat. La copia de trabajo (la que se compila y exporta) está desempaquetada sin `Library`/`Temp`/`Logs`/`.git`. Las carpetas son las de primer nivel de `Assets/` (cada una suele ser una tienda o creador; el outfit sale de su subcarpeta `Airi/`). Se omiten las de herramientas comunes (`Editor`, `Essentials`, `Hierarchy Plus`, `Toggle menu`, `GoGo`, `marshmallow_PB`, `chocopoi`, `Sig_Breath`, `MetaSpace`, `lilToon`, `WebSpike`).

| Archivo | Personaje | Copia de trabajo | Escena | Estado del archivo |
|---|---|---|---|---|
| `D:\Airi Crimson.rar` (22-nov, 8,0 GB) | **Scarlet** (Crimson, el original) | `D:/Reo1-spike` | `Assets/scene.unity` | íntegro |
| `D:\Airi Crimson real.rar` (13-dic, 6,2 GB) | **Scarlet** (versión "real": mismos outfits + gafas Minou + materiales PCSS) | `D:/crimsonreal-src/Airi Crimson` | `Assets/scene.unity` | **truncado** (falta `Packages/` y `ProjectSettings/`, copiados del Crimson antiguo; `Assets/` completo) |
| `D:\airi white.rar` | **Shiro** (White) | `D:/airi-white-src/airi white` | `Assets/white Reo.unity` | íntegro |
| `D:\Airi yes.rar` | **Sakura** (Airi yes) | `D:/airi-yes-src/Airi yes` | `Assets/Airiii xes.unity` | íntegro |
| `D:\Give away 2.rar` (25-oct, 2,6 GB) | **Collab / give away** (gskirt, gfoxy) | `D:/giveaway2-src/Give away 2` | `Assets/hjk;l.unity` | íntegro; su `Assets` es idéntico al ya usado |

**Carpetas de `Assets/` por proyecto** (tiendas/creadores):

- **Crimson (antiguo y real):** `!Dismay Custom`, `!Macro_shop_Marine_Serene` (Marine Serene, publicado `serene`), `!Sirua Stuff` (Golden Scale), `!Wholesome` (piruleta), `#LookVook` (Hush_Rush, Lazy Hair), `'Edge Mode'` (Straight_Flush), `@ Z9 @` (NayMori), `@Mint rollrin` (Santa), `Aqua Shop`, `Av3Creator`, `BeemosPrefabs`, `BekoShop`, `Clit_YamaBUTA`, `Eden Mirage` (MR14 Zero Sailor), `Eliya Workshop` (Nya Tech, neko), `Emission_Glow`, `FOXYPLAY` (BOO, MilkyCat, SlitOne), `Gagak's`, `Hansori` (Comfy), `ISmall_Toon_Dildo_Set`, `Kyubi closet` (**base Airi**), `Lico's Shop`, `MB_CLOTH`, `MangoMeshworks`, `Miu`, `MorphyHandle`, `OrendCreations`, `Oyasumisan`, `PetiDoll`, `RedNightWorks`, `SuperNekoya`, `Triturbo`, `_Velvet Sky` (Devicute succubus), `cherry neru`, `lilToon`, `maru_maru`, `mochipun` (pelo Halo Ring), `nHaruka`, `rescery`, `uminato`, `xIIIangels__` (Hatuyume succubus), `xoxo`, `てんぱすおおもり`, `どこにでもあるヘイロー`, `めるとろしょっぷす`; en **real** además `Minou` (gafas AnchorGlasses).
- **White (Shiro):** `# EluQua Lite`, `#LookVook`, `#MOMORI｡` (Hanacho, Kitsune Miko, Lucid: son peinados), `#Miomio`, `Cautions Assets`, `DualFace` (Liberation), `Eliya Workshop`, `FOXYPLAY` (MilkyCat = `white`), `InterCat` (SleepWear), `Kyubi closet`, `MELTYRi`, `Minou`, `NyanyaMegu`, `__Luca_Shop` (Milk Spike = `wspike`), `_Velvet Sky` (Devicute), `xIIIangels__` (Hatuyume; `wsuccubus`), `『Natural Gaze』`, `なしぽのおみせ`, `柊木物販店`, `楓奏 -Kanade-` y otras de utilidades.
- **Airi yes (Sakura):** `! BunnyHugs !`, `#Chocolate_Spice`, `#MARIYURI` (pelo Mariyuri V2), `'Edge Mode'`, `@ LinAssets`, `Alette`, `Atelier Koarare`, `BLACKSMITH_item`, `BukkakeGimmickFromY`, `FOXYPLAY`, `Kyubi closet`, `MB_CLOTH`, `MatCaps`, `MeiShop`, `Mely`, `Oyasumisan`, `REARV`, `[.EXE SHOP]` (Chinese Body Suit, necesita Poiyomi), `[FOIV's Shop]` (ymarine, ylatex…), `_Velvet Sky`, además de los prefabs `prefab-id-v1_avtr_…` de los avatares subidos.
- **Give away 2:** `!!CØDE MOON` (gskirt), `#MARIYURI` (pelo `ボサボサロングヘア`), `Eliya Workshop` (guantes Nya Tech, descartados), `Kyubi closet`, `Li-ne` (Fox Long Hair), `Poy_Clothes` (Foxy_Airi = gfoxy), `RimoShop`, `TiramisU` (Punk_Reaper, sin exportar), `Emission_Glow`, `Gagak's`.

**Exportados desde Crimson real (2026-12-14, `.superpowers/cr-chain.sh`):** `chush` (Hush_Rush), `cflush` (Straight_Flush), `chatu` (Hatuyume black), `cfoxy` (FOXYPLAY BOO_Black), con `-prefab <guid>`, `-heels off` y las raíces de la escena (outfits, gafas, guantes y SPS) borradas.
