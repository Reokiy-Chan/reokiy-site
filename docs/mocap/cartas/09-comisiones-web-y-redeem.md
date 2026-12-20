# Cartas · Web de commissions (/c) y minijuegos de canje

Lee antes `../03-como-actuar.md`. **Casi nada es nuevo aquí:** las dos escenas reutilizan cartas que ya están en `01`, `06`, `07` y `08`. Lo único opcional son las 8 tomas nuevas del canje (al final).

## Cómo funciona la escena (para saber qué estás actuando)

1. **/c (web de commissions).** La mascota reacciona a lo que lees y pulsas, dentro de un **marco redondo grande sobre fondo oscuro**. **Encuadre `bust`**: se ven **cabeza, hombros, brazos y manos hasta la cintura**; las piernas no cuentan (en `footFlick` y `sitWave` el gesto de piernas se pierde: lo que se lee es el tronco y la cara). Por eso las tomas deben **leerse bien de cerca**: gestos de mano y cara marcados, **exagerados un 30 %**.
2. **Canje (popup de premios y minijuegos).** La mascota 3D está **al lado del popup** (solo en escritorio, ≥ 1100 px) con **sólo cinco poses**: `magnifier`, `leanIn`, `boopBack`, `waveHero` e `idle`. El diseño pedía más reacciones, de ahí las 8 tomas opcionales. **Todas ▶, en el sitio, 1–2 s.** Solo afecta a la web de pruebas (staging); el premio lo decide el código.
3. **Utilería:** etiquetas, cajón, grapadora, taza… son dibujo del código; tú las mimas (`../03-como-actuar.md` §4).

Símbolos: ⭐ grábala primero · ▶ una vez · 🔁 bucle.

---

## Tabla de reutilización de /c (cada beat → carta existente)

Las poses que **no están descritas en esta carpeta** (`readTag`, `takeTag`, `countCash`, `dozeCounter`, `slamDrawer`, `staple`, `openCapsule`…) se graban a partir de la guía de la pieza de «Comisiones (home)» y siguen el mismo formato. Aquí solo se listan **dónde suenan**.

| Dónde en /c | Beat | Carta | Descrita en |
|---|---|---|---|
| **Landing** | La caja de pedido entra en pantalla | `leanIn` | `01` |
| | Tras enviar una petición | `blush` | `06` |
| | Modelos colab: «¡arriba!» | `boopBack` | (la carta `boopBack` de la puerta/hero; archivo `boopBack.json`) |
| | Modelos colab: «we look sooo good» | `cheekyCover` | `06` |
| | Caricias a un modelo | `rubHead`, `blush`, `boopBack`, `cheekyCover`, `flail` | `06`, `01` |
| **Proceso (6 pasos)** | pedir | `leanIn` | `01` |
| | esperar | `dozeCounter` | — |
| | pagar | `countCash` | — |
| | hacerlo | `magnifier` | `08` |
| | aprobar | `readTag` | — |
| | entregado | `openCapsule` | — |
| **Productos** | set de fotos | `waveHero` | — |
| | edición de avatar | `magnifier` | `08` |
| | vídeo a medida | `sitWave` | `06` |
| **Formulario (7 beats)** | 1 `reachRow` · 2 `holdSign` · 3 `readTag` · 4 `paperPlane` · 5 `boopBack` · 6 `slamDrawer` (¡enviar!) · 7 `blush` | | `06`, `01` |
| **FAQ** | pagar `countCash` · cambios `readTag` · completo `dozeCounter` · discord `plugCord` · «¿puedes decir que no?» `cheekyCover` | | `06` |
| **Reseñas** | entra: `readTag` · cada reseña siguiente: `blush` | | `06` |
| **Páginas cerradas** (cerrado, lleno, lista de espera, pausa, uno a la vez) | `leanSign` · `dozeCounter` · `staple` · `readTag` · `reachRow` | | `01`, `06` |
| **Popup de pedido** | patada `footFlick` · sello pagado `slamDrawer` · correo `paperPlane` · siguiente paso `reachRow` · cortina de vista previa `takeTag` · código `paperPlane` · «ya he pagado» `countCash` · tras un mensaje `readTag` · reposo `sitWave` | | `06` |
| **Términos (`/c/tos`)** | una pose existente por sección: `countCash`, `dozeCounter`, `leanSign`, `readTag`, `staple` | | `01` |

**Consejos para esta toma (`bust`):**
- Mantén **las manos entre el pecho y los hombros** (cintura para abajo se corta).
- **Ladea la cabeza más** y sonríe más: es un marco pequeño.
- Si un gesto es de piernas (`footFlick`), **haz el gesto de la cara**: sorpresa, guiño.

**Deseo opcional:** un **choque de manos de verdad** (`boopBack` es un boop de cabeza). Para «¡arriba!» quedaría mejor: mano derecha a la altura de la cabeza, palma hacia la cámara, golpe seco. Archivo sugerido: `highFive.json` (hoy no existe en el código; avísame si quieres que lo añada).

---

## Minijuegos de canje · tomas nuevas opcionales (todas ▶ en el sitio)

**Encuadre:** `bust` (popup al lado). Mira a la cámara salvo que la carta diga otra cosa. **Todas empiezan y acaban en `idle`** (de pie, relajada).

### `cheer` · «¡premio!» · ▶ 1,5 s
**Qué ve el visitante:** gana el premio («IT'S IN ♡♡», «BULLSEYE»).
**Posición de partida (1 s):** de pie, brazos colgando.
**Paso a paso:** (1) **salta recto hacia arriba** con las dos manos en alto en V (~150°), puños cerrados; (2) aterriza **agachada** (rodillas ~30°); (3) sube sonriendo, brazos ~60° en alto.
**Pose final (1 s):** de pie, un brazo en alto, sonrisa grande.
**Errores típicos:** saltar con los brazos pegados; aterrizaje rígido.
**Archivo:** `cheer.json`. **Hoy:** reutiliza `waveHero`.

### `clap` · aplaude · ▶ 1,5 s
**Qué ve el visitante:** «pof ♡ look look look».
**Posición de partida (1 s):** de pie, **manos delante del pecho**, separadas ~25 cm, codos ~90°.
**Paso a paso:** **cinco aplausos rápidos** (~0,2 s) a la altura del pecho; **rebote en la punta de los pies** (talones ~3 cm arriba) en cada aplauso; cabeza ladeada ~8°.
**Pose final (1 s):** manos juntas, sonrisa.
**Errores típicos:** aplaudir a la cara; sin rebote; manos fuera de cuadro.
**Archivo:** `clap.json`. **Hoy:** reutiliza `waveHero`.

### `hop` · saltito feliz · ▶ 1 s
**Qué ve el visitante:** «¿quieres ver algo bonito?».
**Posición de partida (1 s):** de pie, **manos juntas bajo la barbilla** (~10 cm).
**Paso a paso:** **un saltito de ~10 cm** con los pies juntos, manos aún juntas; la cabeza se ladea ~10° al aterrizar y la sonrisa se amplía.
**Pose final (1 s):** manos bajo la barbilla, cabeza ladeada.
**Errores típicos:** saltar demasiado alto; separar las manos.
**Archivo:** `hop.json`. **Hoy:** reutiliza `waveHero`.

### `slump` · decepción · ▶ 1,5 s
**Qué ve el visitante:** «nooo, vacío», «TIMBERRR».
**Posición de partida (1 s):** de pie, brazos colgando.
**Paso a paso:** **los hombros caen** ~5 cm, la **cabeza baja ~25°**, los brazos cuelgan flojos; **una pequeña negación de cabeza** (±10°, dos veces).
**Pose final (1 s):** hombros caídos, cabeza baja ~25°.
**Errores típicos:** dramatismo excesivo (teatro); mirar a la cámara.
**Archivo:** `slump.json`. **Hoy:** reutiliza `boopBack` (jadeo).

### `biteLip` · nervios · 🔁 2 s
**Qué ve el visitante:** «vamos vamos vamos…».
**Posición de partida (1 s):** de pie, **manos cerca de la boca** (a ~8 cm), una cerrada sobre la otra.
**Paso a paso:** **cambia el peso de pie a pie** cada ~0,8 s (cadera ±4°); la cabeza ladea ±5°; la mirada va a un lado y vuelve; **«muerde» el labio** (mandíbula visible).
**Pose final (1 s):** igual que la de partida (bucle).
**Errores típicos:** manos en la cara (tapan la expresión); moverse mucho.
**Archivo:** `biteLip.json`. **Hoy:** reutiliza `leanIn`.

### `noNo` · «¡aún no!» · ▶ 1,5 s
**Qué ve el visitante:** «espera, espera».
**Posición de partida (1 s):** de pie, relajada.
**Paso a paso:** **el índice derecho sube a la altura del hombro** (a ~25 cm del cuerpo) y se **agita lado a lado** (±20°, 3 veces) mientras **la cabeza niega** (±12°).
**Pose final (1 s):** dedo arriba, cabeza al frente.
**Errores típicos:** señalar a la cámara; mover todo el brazo.
**Archivo:** `noNo.json`. **Hoy:** reutiliza `boopBack`.

### `inhaleBlow` · «PFFFF» (rasca y gana) · ▶ 2 s
**Qué ve el visitante:** soplan el polvo del rasca.
**Posición de partida (1 s):** de pie, relajada.
**Paso a paso:** (1) **0–0,8 s:** inhala **grande** (pecho +3 cm, hombros arriba); (2) **0,8–2 s:** sopla **largo hacia un lado** (cabeza girada ~30°, mejillas hinchadas, labios en «o»), cuerpo bajando.
**Pose final (1 s):** de pie, cabeza girada ~20°.
**Errores típicos:** soplar de frente; inhalación corta.
**Archivo:** `inhaleBlow.json`. **Hoy:** reutiliza `magnifier`.

### `whistle` · silbido inocente · 🔁 1,6 s
**Qué ve el visitante:** «reintento gratis, no se lo digas a nadie».
**Posición de partida (1 s):** de pie, **manos a la espalda** (codos hacia atrás ~30°), mirando **hacia arriba** (~20°).
**Paso a paso:** balanceo suave de lado a lado (cadera ±5°, ~1,6 s por ciclo); labios en «o»; mirada que vuelve a la cámara a mitad del ciclo.
**Pose final (1 s):** igual que la de partida.
**Errores típicos:** manos fuera de la espalda; mirar fijo a la cámara.
**Archivo:** `whistle.json`. **Hoy:** reutiliza `cheekyCover`/`idle`.
