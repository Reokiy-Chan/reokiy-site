# Guía de mocap · Valve Index + Vive Tracker 3.0 → animaciones de la mascota

Cómo grabar tú misma las animaciones de la mascota de la web con tu equipo de VRChat y llevarlas al modelo 3D (`public/mascot/serene/airi.glb`). Todo es gratuito.

Iré ampliando esta guía con cada animación nueva. Las fichas de la segunda parte dicen qué grabar, cuánto debe durar y en qué postura debe empezar y acabar cada una.

---

## Parte 1 · El proceso (se hace una vez y se repite para cada toma)

### Qué necesitas

| Cosa | Para qué | Dónde |
|---|---|---|
| Valve Index + Vive Tracker 3.0 (cadera y pies como mínimo) | La captura, con el mismo FBT de VRChat | Ya lo tienes |
| VRChat en PC | Grabar dentro del mundo **AnimRecStudio** | [Mundo AnimRecStudio](https://vrchat.com/home/world/wrld_210c3cfe-3fc9-48e4-9a9f-f5ff31cb4ea5/info) |
| **Json2Anim** v1.1 (Windows) | Lee el log de VRChat y saca la toma como JSON | [Descarga](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/Json2Anim_release_v1.1.zip) · [README](https://github.com/taa829/AnimRec_Utilities) |
| **JsonAnimImporter** v1.1 (Unity) | Convierte el JSON en un clip humanoide `.anim` | [Descarga](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/JsonAnimImporter_v1.1.unitypackage) |
| Tu proyecto de Unity del avatar (VRChat SDK) | Ver el clip sobre el avatar y exportarlo | Ya lo tienes |
| **FBX Exporter** (paquete oficial y gratuito de Unity) | Sacar avatar + clip como `.fbx` | Unity → Window → Package Manager → Unity Registry → "FBX Exporter" |

> AnimRecStudio graba cuerpo y **dedos**, pero no la cara. Las expresiones las pone la web por código.

### Antes de grabar (una sola vez)

1. **Activa el log de depuración en VRChat.** Json2Anim lee el registro de VRChat; su README pide tener activada la salida de log de depuración en los ajustes de VRChat. El log está en `C:\Users\<tú>\AppData\LocalLow\VRChat\VRChat\output_log_*.txt`.
2. Descomprime Json2Anim en una carpeta propia, por ejemplo `Documentos\mocap\Json2Anim`.
3. En tu proyecto de Unity del avatar, importa `JsonAnimImporter_v1.1.unitypackage`. Aparecerá el menú **TaaDev**. **No muevas** la carpeta `JsonAnimImporter` después.
4. En ese mismo proyecto, instala **FBX Exporter** desde el Package Manager.

### Calibración para que salga limpio

- Calibra el FBT en VRChat como siempre, **de pie, recta y en T-pose o en la pose de calibración**, con los pies a la anchura de la cadera.
- Graba con **el mismo avatar base** que usa la web (Airi / Serene). Si los huesos son parecidos, los pies y las manos caen donde tocan.
- Deja la sala despejada unos 2×2 m. Las caídas y los golpes se hacen sobre una colchoneta o la cama (ver fichas).
- Si un tracker tiembla, vuelve a emparejarlo antes de la toma, no después.
- **Graba en el sitio.** La web mueve a la mascota por la pantalla; tú solo actúas. Si una ficha pide un desplazamiento, que sea corto y vuelve al punto de partida.

### Cada toma, paso a paso

1. Abre `Json2Anim.exe` y espera a ver **"Monitoring client log file..."**.
2. En VRChat entra en **AnimRecStudio** con tu avatar y el FBT ya calibrado.
3. Colócate en la **postura inicial** de la ficha, empieza a grabar en el mundo, actúa y termina en la **postura final** de la ficha. Para la grabación.
4. Exporta la grabación desde el propio mundo (el mundo la escribe en el log).
5. En Json2Anim aparece la vista previa con un botón de play. Revísala; si no te gusta, repite la toma.
6. Pulsa **Export**, espera a que termine "Processing" y guarda el JSON con el nombre de la ficha, por ejemplo `tapGlass.json`.
7. En Unity: **TaaDev → Anim Importer → Select file & Import clip**, elige el JSON y guarda `tapGlass.anim`. **Deja desactivada la reducción de keyframes**: ahorra tamaño pero vuelve el movimiento poco natural.
8. Ponle el clip al avatar (un Animator con ese estado, o arrástralo a la escena con el avatar) y dale a Play para comprobarlo.

> Los controles exactos de grabar, parar y exportar dentro del mundo vienen explicados en paneles del propio AnimRecStudio; el README de las herramientas no los detalla.

### Entregármelo

Lo más cómodo es que me pases los **`.anim`** (o los `.json` de Json2Anim) en una carpeta `mocap/` fuera del repo. Yo me encargo de convertirlos a clips del `.glb` de la web y de enchufarlos a cada momento.

Si prefieres exportarlo tú: selecciona el avatar en la escena con el clip puesto → **GameObject → Export To FBX…** → marca "Include animation". Con ese `.fbx` basta.

---

## Parte 2 · Fichas de animación

Cada ficha dice **cuándo sale**, la **duración**, si es **bucle**, la **postura inicial y final** y **cómo actuarla**. Las posturas de entrada y salida importan: la web enlaza unas animaciones con otras, y si no coinciden se nota el salto.

Leyenda: 🔁 bucle (el primer y el último fotograma deben coincidir) · ▶ una vez · 🟥 prioridad alta.

### Intro (aviso +18 y carga) 🟥

#### `idle` · reposo 🔁 · 4–6 s
- **Cuándo:** siempre que no esté haciendo otra cosa.
- **Inicial = final:** de pie, relajada, peso repartido, brazos sueltos.
- **Actúa:** respira, balancea un poco el peso de un pie al otro, mira un segundo a un lado y vuelve al frente. Nada de gestos grandes; la web añade parpadeo y que siga al cursor con la mirada.

#### `holdSign` · sujeta el cartel +18 ▶ y luego 🔁 · 2 s de entrada + 3 s en bucle
- **Cuándo:** junto al cartel "hold up ✋" del aviso +18.
- **Inicial:** `idle`. **Final:** la misma pose que el inicio del bucle.
- **Actúa:** el brazo derecho estirado hacia tu derecha a la altura del pecho, como presentando el cartel ("ta-da"). En bucle, un pequeño balanceo de cadera y un golpecito de la mano.

#### `leanIn` · se acerca al cristal ▶ · 1.5 s
- **Cuándo:** al pulsar "yes, I'm 18+": se acerca a la pantalla hasta salir enorme.
- **Inicial:** `idle`. **Final:** inclinada hacia delante, la cara a unos 30 cm del "cristal" y las manos a la altura de los hombros.
- **Actúa:** pon una mesa o una pared imaginaria delante y acércate a ella con curiosidad: primero la cabeza y luego el cuerpo. No des pasos; inclínate.

#### `tapGlass` · toca la pantalla 🔁 · 2–3 s
- **Cuándo:** con ella en primer plano (aviso y carga).
- **Inicial = final:** la pose final de `leanIn`.
- **Actúa:** toca el cristal con la punta del índice dos o tres veces (toc-toc), como si quisieras salir. Ladea un poco la cabeza entre toques. **Graba los dedos**: se ven mucho.

#### `stareTry` · mira a cámara e intenta tocar la pantalla 🔁 · 4–6 s 🆕
- **Cuándo:** mientras carga la web (sustituye a las piernas en el techo).
- **Inicial = final:** de frente y cerca, mirando al objetivo.
- **Actúa:** mira fijamente a cámara, la mano se acerca despacio, duda, la retira, y vuelve a intentarlo con la palma abierta. Que se lea "¿esto es una pantalla?".

#### `boopFallBack` · le tocan la frente y cae de espaldas ▶ · 1.5–2 s 🆕
- **Cuándo:** al terminar la carga, cuando el visitante le toca la frente.
- **Inicial:** pose de `stareTry`. **Final:** cuerpo tumbado o fuera de cuadro.
- **Actúa:** la cabeza se va hacia atrás como si le dieran un golpecito (anticipación: un parpadeo y los ojos cerrados), los brazos suben de golpe y te dejas caer de espaldas **sobre la cama o la colchoneta**. Exagéralo: cartoon, no realista.
- **Seguridad:** déjate caer sentándote primero; no caigas de pie en plano.

#### `flail` · aletea en el aire 🔁 · 1–1.5 s
- **Cuándo:** al salir lanzada del aviso +18 y al caer en el hero.
- **Inicial = final:** brazos arriba y piernas separadas.
- **Actúa:** tumbada boca arriba sobre la cama, agita brazos y piernas como si cayeras. La web la mueve por el aire; tú solo pones el pataleo.

#### `heroFall` · cae del techo al hero ▶ · 3–4 s
- **Cuándo:** gag 6 al cargar el hero: cae, juega con las letras, resbala, voltereta y se estampa.
- **Graba por partes** (la web las encadena):
  1. `landSquash`: aterriza agachada (rodillas flexionadas) y se levanta con un rebote. 1 s.
  2. `pokeLetters`: de pie, empuja con la mano algo a la altura de la cintura, una y otra vez, curiosa. 1.5 s.
  3. `slipSplat`: resbala hacia atrás con los brazos girando y acaba tumbada boca abajo (sobre la colchoneta). 1.5 s.

### Gags de las secciones

| Ficha | Gag | Qué grabar (en el sitio) | Duración |
|---|---|---|---|
| `knockKnock` | 1 · Golpecitos (9 s sin tocar nada) | Muy cerca de cámara: golpea el cristal con los nudillos, mira alrededor, "hellooo?" con la mano en la boca | ▶ 3 s |
| `hangSwing` | 2 · Colgada del menú | Brazos arriba como agarrada a una barra, piernas balanceándose; al final se suelta y cae sentada | 🔁 2 s + ▶ 1 s |
| `bonked` | 3 · BONK | De pie, algo le cae en la cabeza: se encoge, se tambalea con los ojos en espiral y se sujeta la cabeza | ▶ 2 s |
| `stompThrow` | 4 · Puchero y lanzamiento | Brazos cruzados con puchero, dos pisotones, agarra algo pesado con las dos manos y lo tira por encima del hombro | ▶ 3 s |
| `spinSplat` | 5 · Disparada contra la pared | Gira sobre sí misma (dos vueltas lentas, la web las acelera) y acaba pegada a una pared imaginaria con los brazos abiertos | ▶ 3 s |
| `bellAnnoyed` | 7 · Timbre (5 niveles) | Cinco tomas cortas de enfado creciente: mira, suspira, brazos en jarras, pisotón, y al 5º "lanza" algo hacia arriba | ▶ 5 × 1.5 s |
| `shakeMachine` | 8 · Agitar la máquina | Agarra algo grande con las dos manos y lo sacude; al final se aleja silbando con las manos a la espalda | ▶ 4 s |
| `punchScreen` | 9 · Save corrupta | Un golpe seco con el lateral del puño a una pantalla, y pulgar arriba | ▶ 2 s |
| `headpatMelt` | 10 · Headpats | Ladea la cabeza hacia una mano invisible, hombros encogidos de gusto; versión "melting": se va escurriendo hacia abajo | 🔁 2 s + ▶ 2 s |
| `sitList` | Links · sentada en la lista | Sentada en el borde de una silla, balancea los pies y señala hacia abajo de vez en cuando | 🔁 4 s |

---

## Checklist rápida antes de mandarme una toma

- [ ] Empieza y acaba en la postura que pide la ficha.
- [ ] Los bucles cierran (el último fotograma = el primero).
- [ ] Grabada en el sitio, sin desplazarse.
- [ ] Los dedos se ven bien en `tapGlass`, `stareTry` y `knockKnock`.
- [ ] Nombre del archivo = nombre de la ficha (`tapGlass.anim`).
