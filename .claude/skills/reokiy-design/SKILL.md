---
name: reokiy-design
description: Sistema de diseño completo de la web de Reokiy (portfolio guiado por mascota, 18+, VRChat). Úsala SIEMPRE que diseñes, maquetes, revises o amplíes cualquier pantalla, sección, popup, componente o texto de la web de reokiy (app/(site)), o cuando haya que decidir colores, tipografía, movimiento, gags de la mascota, copy o tono. Contiene intención, paleta (dark/light), tokens, tipografía, materiales, curvas, catálogo de secciones, patrones de interacción, reglas de código CSS y anti-referencias.
---

# Reokiy · sistema de diseño

> **Una frase:** un linktree que se convirtió en un **portfolio-juguete**. Es atrevido, minimalista y tierno, y a la vez travieso, con un toque íntimo. Una mascota cartoon recorre cada sección y rompe el ritmo a propósito.

La **fuente de verdad visual** es `docs/mockups/v11.html` (sírvela en el puerto 3481). La especificación es `docs/superpowers/specs/2026-11-22-portfolio-redesign-design.md`. Si esta skill y el mockup discrepan, **manda el mockup**. Cualquier cambio visual respecto al mockup necesita el OK del usuario.

---

## 1. Intención

### 1.1 Qué es
- La web de **Reokiy**, creadora de VRChat: fotos, vídeos, colabs, directos en Fansly y contenido 18+.
- Hace de escaparate de la creadora y de punto de partida de su comunidad: enlaces, estado en directo, sorteos, comisiones y canje de códigos.
- **Toda la web es 18+**: hay un único aviso de edad al entrar.

### 1.2 Qué debe sentir el visitante al terminar de bajar
1. **Quién es** ella, **cómo de grande** es, **a qué se dedica** y **con quién colabora**.
2. **Boquiabierto** por las animaciones y lo bonita que es la página.
3. Que es **la web de una persona**, no una plantilla.

### 1.3 Personalidad de marca

| Rasgo | Cómo se traduce |
|---|---|
| **Traviesa** | Gags cartoon, la mascota hace el tonto, el copy tiene guiños ("we don't talk about that one") |
| **Cercana** | Habla en segunda persona, en minúsculas, con ♡; la mascota "te habla" |
| **Vivaz** | Todo reacciona: hover, clic, scroll e inactividad |
| **Elegante de base** | Fondo oscuro vino/violeta, tipografía enorme y apretada, cristal usado con intención |
| **Picardía íntima** | Rosa, cereza y 18+ sin caer en lo vulgar ni en lo casino |

### 1.4 Principios (en orden de prioridad)
1. **Personalidad antes que plantilla.** Cada superficie debe parecer hecha a mano para Reokiy.
2. **La tensión se construye, no se grita.** Mejor ritmo y anticipación que efectos constantes. Un sorteo es **teatro**, no una tragaperras.
3. **Lo vivo se nota.** El directo, los participantes y la presencia de Discord se sienten en tiempo real.
4. **Movimiento con propósito.** Cada animación informa o emociona; si no hace ninguna de las dos cosas, se quita.
5. **Excusa cómica.** Cuando algo aparece o desaparece, se busca un chiste (pof de humo, se cae, se lo lleva el viento) en lugar de un fundido.
6. **Móvil primero en contenido**, escritorio primero en espectáculo. Son dos versiones distintas: no se recorta la de escritorio para que quepa en el móvil.

### 1.5 Nivel de acabado de referencia
Igloo Inc (Awwwards SOTY 2024), Messenger (Abeto), Bruno Simon, Lusion, Active Theory.

---

## 2. Anti-referencias (lo que NUNCA)

| ❌ Prohibido | Por qué / alternativa |
|---|---|
| SaaS genérico: grids de tarjetas idénticas, icono + título + texto repetido | Usa objetos con forma propia: máquina de cápsulas, mostrador, tocadiscos, franjas |
| Botones pill con glow, degradados morado-azul | El acento es el rosa `--pink` macizo y el relieve con sombra dura |
| Iconos dentro de cajitas de color | Iconos sueltos, o el propio objeto ilustrado |
| Gaming neón / RGB / estética esports | La paleta es vino, rosa y crema |
| Casino: luces estridentes, urgencia agresiva, contadores rojos parpadeando | La cuenta atrás es tranquila; la emoción la ponen la mascota y la física |
| Pastel "blandito y simple" | La paleta es pastel, pero **el diseño es atrevido**: tipos gigantes, composición valiente |
| Iconos decorativos gigantes detrás de números | Descartado explícitamente en estadísticas |
| Glassmorphism por defecto | El cristal se usa solo en panel, nav, chips, fichas, tarjetas de perfil y tooltips |
| `backdrop-filter` sobre cosas que se mueven encima de imágenes animadas | Bajó la página a 2 fps en v6 |
| Texto con degradado (`background-clip:text`) | Color sólido; el énfasis va con peso y tamaño |
| Bordes laterales de color como acento (`border-left: 4px`) | Borde completo, tinte de fondo o nada |
| Raya (—) en el copy | Usa comas, dos puntos, punto o paréntesis |
| Cualquier herramienta o asset de pago | Restricción del proyecto |
| Mixamo como animación principal | El usuario no puede retocarlo (solo como plan B) |

---

## 3. Paleta

### 3.1 Origen
Sale de `app/globals.css` (la web antigua): `#f0a0b8` rosa, `#c41428` carmesí, `#6b0010` burdeos, `#fef0f4` blanco rosado, `#0c0010` violeta-negro. De ahí se suavizó en un set de superficies vino.

### 3.2 Tokens (copiados literalmente de `app/(site)/styles/base.css`)

| Token | 🌙 Oscuro (por defecto) | ☀️ Claro | Rol |
|---|---|---|---|
| `--milk` | `#12030c` | `#fef0f4` | **Superficie** de la página |
| `--ink` | `#fde8ef` | `#2b0613` | **Texto** |
| `--pink` | `#f0a0b8` | `#f0a0b8` | **Acento principal**: titulares h2, botones, selección |
| `--cherry` | `#c41428` | `#c41428` | **Acento puntual**: bajadas, LIVE, errores, títulos de popup en claro |
| `--wine` | `#6b0010` | `#6b0010` | Burdeos de marca |
| `--night` | `#0c0010` | `#0c0010` | Siempre oscuro: texto sobre rosa, tooltips, música |
| `--straw` | `#3a0a1e` | `#f0a0b8` | Superficie de sección / tinte de paso |
| `--lilac` | `#2a0d2e` | `#ead2e6` | Superficie de sección / tinte de paso |
| `--dusk` | `#1c0616` | `#f8cdd9` | Superficie de sección / tinte de paso |
| `--amber` | `#4a0f22` | `#f5b8c8` | Superficie de sección / tinte de paso |
| `--rose` | `#5c1028` | `#e48aa0` | Bloques de contraste |
| `--glass` | `rgba(24,4,16,.45)` | `rgba(254,240,244,.5)` | Relleno del cristal |
| `--glass-line` | `rgba(240,160,184,.2)` | `rgba(255,255,255,.6)` | Borde del cristal |
| `--ptitle` | `var(--pink)` | `var(--cherry)` | Títulos de popup |

### 3.3 Estrategia de color
- **Committed**: el vino/rosa cubre gran parte de la superficie. No es "neutros + un acento al 10 %".
- **Oscuro es el tema por defecto.** La escena: alguien que llega desde una red social, de noche, con el móvil en la cama, a la web de una creadora 18+. Si no hay preferencia guardada, se sigue `prefers-color-scheme`.
- **Secciones siempre oscuras**: `#journey` (pantalla de Unity, con scanlines) y `#music` (tocadiscos). En el tema claro siguen oscuras, con overrides puntuales para que el texto conserve contraste.
- `--cherry` **nunca** se usa como fondo grande. Es tinta de alarma o de directo.
- **Texto sobre `--pink` → `--night`**, nunca blanco.
- Los **colores de marca de terceros** solo aparecen en `#links`: barren la fila al pasar el ratón.

| Marca | Color |
|---|---|
| Discord | `#5865F2` |
| X / twitter, fansly (fila) | `#e8195c` |
| Fansly (icono social) | `#ff5fa0` |
| Bluesky | `#0085ff` |
| Ko-fi | `#FF5E5B` |
| Throne | `#9b59b6` |
| Lovense | `#ff2d78` |

### 3.4 Estado de Discord (anillo de la foto de perfil)

| Estado | Color |
|---|---|
| online | `#3ba55d` |
| idle | `#faa61a` |
| dnd | `#ed4245` |
| offline / desconocido | `#747f8d` |

### 3.5 Cambio de tema
- El interruptor del tema está en la nav.
- La transición es un **círculo que se expande desde el botón** (`document.startViewTransition`): 700 ms, `cubic-bezier(.76,0,.24,1)`.
- La elección se guarda en `localStorage` con la clave `rk-theme`. Un script inline evita el parpadeo al cargar.
- Va en `data-theme` sobre `<html>`.

---

## 4. Tipografía

| Familia | Pesos | Uso | Token |
|---|---|---|---|
| **Gabarito** | 500 / 700 / **900** | Titulares, números, nombres, botones, logo | `var(--fd)` |
| **Onest** | 400 / 500 / 600 | Texto, etiquetas, nav, captions | `var(--fb)` |

Se cargan con `next/font/google`. **No escribas los nombres literales**: usa los tokens.

### 4.1 Escala y carácter

| Elemento | Estilo |
|---|---|
| Título de sección `.sh2` | `900 clamp(64px,10vw,170px)/.8`, tracking `-.065em`, color `--pink` (en claro, `--ink`) |
| `h1/h2/h3/.g` | Gabarito 900, tracking `-.055em` |
| Kicker `.kick` | `700 12px` Onest, tracking `.16em`, MAYÚSCULAS, opacidad .65 |
| Logo de la nav | `900 18px` Gabarito, tracking `-.04em` |
| Links de la nav | `600 13px` Onest |
| Botón primario `.btnp` | `900 20px` Gabarito |
| Captions / tooltips | `500–600 12px` Onest |
| Números de estadísticas | Gabarito 900 gigante, en odómetro (columnas de dígitos con `line-height:1` y celdas de `1em`) |

**Reglas:**
- El tracking **muy negativo** en los titulares es la firma visual. Un titular con tracking normal no parece de Reokiy.
- Contraste de tamaño **extremo**: titular gigante, cuerpo pequeño. Nada de escalas planas.
- Los títulos **entran letra a letra** (`.split`): cada letra sube desde `translateY(105%) rotate(6deg)` con expo-out en 1 s.
- Texto de cuerpo con un máximo de 65–75 caracteres por línea.

---

## 5. Materiales y recursos

| Recurso | Dónde | Reglas |
|---|---|---|
| **Cristal** `.glass` | Panel del hero, nav, chips, fichas, tarjeta de perfil, tooltips de collabs, story bar | `blur(18px) saturate(1.5)` + borde fino `--glass-line` + sombra `0 20px 50px`. **Nunca** sobre algo que se mueve encima de un fondo animado |
| **Cápsula de mascota** `.m .body` | Toda sección que tiene mascota | Forma `border-radius:46% 46% 22px 22px`, borde **discontinuo** `2px dashed var(--ink)`, rayado diagonal suave. Es el hueco del futuro 3D: **mismo tamaño y posición siempre**. Desde la fase 1 del 3D la cápsula es el **fallback**: en escritorio con WebGL, la Airi 3D se dibuja encima (`MascotLayer`, un canvas compartido) y la cápsula se oculta (`.has-3d`); en móvil, sin WebGL o con `NEXT_PUBLIC_MASCOT=0` se ve la cápsula |
| **Caption de acción** `.m .act` | Bajo o sobre la cápsula | Bocadillo `--ink` sobre `--milk`, radio 10px. **Solo se ve con `?mockup`** |
| **Carrusel Ken Burns** | Fondo del hero | Zoom lento; solo se anima la foto visible |
| **Muro de fotos inclinado** | `#stats` | Filas de miniaturas pequeñas (JPG de ~10–20 KB) que se desplazan en sentidos alternos, girado -7°, teñido del color del paso |
| **Scanlines** | `#journey` | Siempre oscuro, estética de pantalla de juego |
| **Confeti** | Sorteos | Piezas de 8×12 px, radio 2px, colores de la paleta, animadas con WAAPI |
| **Polvo / pof** `.dust` | Aterrizajes, desapariciones | Círculo de 34px que escala ×1.8 y se desvanece en 0.9 s |
| **Relieve duro** | Botones físicos, timbre, cápsulas | Sombras sólidas sin blur (`0 8px 0 #…`), como un juguete de plástico |

### 5.1 Radios habituales

| Radio | Uso |
|---|---|
| `999px` | Píldoras: nav, chips, links de la nav |
| `50%` | Avatares, cápsulas de ganadores, botones redondos |
| `22px` / `18px` | Paneles y tarjetas grandes |
| `16px` / `14px` | Botones, inputs, popups |
| `10px` / `8px` | Tooltips, captions, tags |
| `2px` / `4px` | Confeti, detalles finos |

---

## 6. Movimiento

### 6.1 Curvas (tokens)

| Token | Curva | Para qué |
|---|---|---|
| `--expo` | `cubic-bezier(.16,1,.3,1)` | Entradas: títulos, secciones, nav |
| `--back` | `cubic-bezier(.34,1.56,.64,1)` | Lo **cartoon**: rebotes, hover de botones, popups que "salen a presión" |
| `--inout` | `cubic-bezier(.76,0,.24,1)` | Barridos: cambio de tema, glide de la nav |

### 6.2 Lenguaje cartoon (Looney Tunes)
- **Squash & stretch**: cae estirada y se aplasta al tocar suelo.
- **Anticipación**: se agacha antes de saltar y frena antes de girarse.
- **Rebotes** con overshoot: nada se detiene en seco.
- **Efectos de impacto**: polvo, estrellitas, "pof", "*BONK*", "*SPLAT*".
- **Física exagerada**: pegatinas lanzables en el hero, cápsulas en la cúpula (gravedad .45, restitución ~.55, colisiones entre pares).
- **Juicy hover**: el botón sube 3px y gira -1°; el sol/luna gira -25° y escala 1.1; las cápsulas de ganadores suben 8px y giran -8°.

### 6.3 Navegación
- Glide con aceleración y frenado (cúbica in-out), de duración `clamp(600 + |Δy|/innerHeight·110, 600, 1500)` ms. La rueda o el touch lo cancelan.
- Al llegar, el **título de la sección rebota**.
- El link activo es el de la sección que contiene el centro del viewport.
- El barrido circular entre secciones **se descartó** en la v11.

### 6.4 Gags que rompen el ritmo (catálogo)

| # | Gag | Disparador |
|---|---|---|
| 1 | **Golpecitos**: la mascota sube enorme desde abajo, la pantalla tiembla y pregunta "hellooo? still there??" | 9 s sin input |
| 2 | **Colgada del menú**: se cuelga de la nav, la nav se dobla, se columpia y cae | Entrar en `#collabs` (una vez) |
| 3 | **BONK**: un amigo se cae de la nube y le da en la cabeza | Final de `#collabs` |
| 4 | **Puchero y lanzamiento**: si una estadística baja, se congela, pisotea y la lanza fuera; queda "we don't talk about that one" | `deltaPct < 0` en `#stats` |
| 5 | **Disparada contra la pared**: sube al vinilo, este se acelera (tono de ardilla) y sale volando hasta quedar aplastada | Tocadiscos |
| 6 | **Caída del hero**: cae del cielo, juega con las letras, resbala, voltereta y se estampa | Al cargar |
| 7 | **Timbre**: de 1 a 4 toques la molestan cada vez más; al 5º lo lanza al techo y le cae en la cabeza | `#commissions` |
| 8 | **Agitar la máquina**: al 3er giro la cúpula se abre, las cápsulas se esparcen y ella se aleja silbando | `#raffles` |
| 9 | **Save corrupta**: glitch RGB y error de Unity; la mascota da un golpe a la pantalla y se arregla | SAVE 02 en `#journey` |
| 10 | **Headpats**: el cursor es una mano; frotar o hacer clic da corazones y "♡ N headpats", y a partir de 10 "she's melting" | Foto de perfil del hero |

**Reglas de los gags:**
- Son temporales: pueden tapar contenido **un momento** (es un solape aceptado), nunca de forma permanente.
- Usan un **token de cancelación**: si el usuario hace scroll o se va, el gag se aborta limpio.
- **Ningún gag** con `prefers-reduced-motion` ni por debajo de 768 px.

---

## 7. Catálogo de secciones (orden y anclas)

`#home #avatars #journey #collabs #stats #commissions #raffles #music #links`. **Todas en inglés** y cada una mide como mínimo `100vh`.

| Ancla | Metáfora | Mecánica clave | Mascota |
|---|---|---|---|
| Aviso 18+ | Cartel "hold up ✋" | Sí: lanza el cartel y arranca el loader. No: "bye bye ♡" y redirige a Google a los 1.6 s. Se recuerda 30 días | Sujeta el cartel |
| Loader | Letras que caen | Contador 00→100; el fondo se encoge hasta ser el panel del hero (FLIP) y la palabra viaja al título | No |
| `#home` | Póster con panel de cristal | Ken Burns, "reokiy" gigante con letras de gelatina, foto de perfil **detrás** del nombre (al hover sube y crece), headpats, pegatinas lanzables, story bar | Cae y hace el numerito |
| `#avatars` | 6 franjas verticales | Hover ensancha la franja; clic abre la ficha con datos, fotos y chibi con personalidad (sit, lie, fall, peek, run, hang) | Chibis por personaje |
| `#journey` | "Load Game" de Unity | Fijada 700vh; 7 saves; barra de carga con tips, logros uno a uno y rayo de respawn | Reaparece en cada save |
| `#collabs` | Nube de pensamiento | Fijada 420vh, 5 fases; ~24 burbujas con tooltip de cristal | Piensa, infla la nube, BONK |
| `#stats` | Marcador mecánico | Fijada 560vh, 4 pasos, odómetros, muro inclinado teñido | Camina sobre los números |
| `#commissions` | Mostrador de tienda | Cartel OPEN/CLOSED que gira, etiquetas colgantes, caja registradora; el ticket se reimprime | Tendera, timbre |
| `#raffles` | Máquina de cápsulas | Física, manivela, cuenta atrás, ganadores, "got a code?" | Agita la máquina |
| `#music` | Tocadiscos | Fundas a la izquierda; el disco vuela en arco al plato; aguja de -8° a 20→28°; visualizador | Sube y sale disparada |
| `#links` | El linktree mejorado | Tarjeta de perfil, presencia rotativa, LIVE, barrido de color de marca, confirmación de Lovense en línea, ticket de **redeem** | Sentada en la lista, reacciona a cada link |

---

## 8. Popups

- `<dialog>` **nativo** que **sale a presión desde el botón pulsado**: escala desde su centro en 520 ms con `--back`. Se cierra en 220 ms con ✕, Esc o clic fuera, y el foco vuelve al botón.
- Fondo desenfocado. La **mini mascota asoma por el borde superior** (oculta por debajo de 600 px).
- Avanzan **por pasos dentro del mismo popup** (`.pst[data-s]`), sin abrir modales nuevos.
- Títulos en `--ptitle`: rosa en oscuro, cereza en claro.

| Popup | Pasos |
|---|---|
| `#pRaffle` | login con Discord → comprobando → (no está: unirse + "check again") → confirmar → cápsula con confeti y nº / "already in" |
| `#pRedeem` | código (mín. 4 caracteres, si no tiembla) → caja regalo que se menea → recompensa |
| `#pComm` | formulario (tipo preseleccionado, idea, referencias, Discord, fecha, casilla 18+) → comprobante grapado "REQUEST #0043 · IN QUEUE" / lista de espera si está cerrado |

> Recuerda la regla de impeccable: el modal **no es lo primero**. Aquí se justifica porque son flujos con pasos; para cosas simples usa algo en línea (como la confirmación de Lovense).

---

## 9. Voz y copy

| ✅ Sí | ❌ No |
|---|---|
| Inglés, minúsculas casi siempre, frases cortas | Español en la web; mayúsculas corporativas |
| Guiños: "she's melting", "we don't talk about that one", "Don't check the console." | Copy de marketing ("Unlock exclusive content!") |
| Corazón ♡ como firma, con moderación | Emojis en cascada |
| Tercera persona para la mascota ("she'll DM you") | Urgencia de casino ("ONLY 2 LEFT!!!") |
| Kicker + titular gigante: "the shop is / commissions" | Titular que repite el kicker |
| Tips graciosos: "Tip: don't open Unity at 3am." | Lorem ipsum o placeholders genéricos |
| Normas claras y sin dramas: "50% up front · 18+ only · no reselling · credit me" | Letra pequeña escondida |

- **Sin rayas (—).** Usa ·, comas, dos puntos o paréntesis.
- Los textos de relleno viven en `app/(site)/content/*.ts` y se sustituyen por los reales sin tocar el diseño.

---

## 10. Móvil (< 768 px)

| Regla | Detalle |
|---|---|
| **Sin mascota** | Ni cápsulas ni gags que dependan de ella |
| Secciones fijadas → **listas verticales** | Una save, un paso o un bloque de números detrás de otro |
| Franjas de la familia → **tarjetas apiladas** | Abren la ficha a pantalla completa |
| Máquina, tocadiscos y mostrador | Mantienen la interacción, escalados a una columna |
| Popups | Ancho completo con 16 px de margen |
| Nav | La píldora hace scroll horizontal, no desborda |
| Siempre | `scrollWidth === innerWidth` (cero scroll horizontal) |

Usa `@media (max-width: 767px)` en CSS y `matchMedia('(max-width: 767px)')` en JS, reevaluando al cambiar de tamaño. **El escritorio no se toca.**

---

## 11. Accesibilidad y rendimiento

- **`prefers-reduced-motion`**: sin física, sin Ken Burns y sin gags. Las transiciones pasan a fundidos cortos y las secciones fijadas muestran su estado final.
- Todo lo interactivo funciona con **teclado**; el anillo de foco solo aparece con `:focus-visible`.
- Contraste **AA** como mínimo, incluido el texto atenuado sobre fondo oscuro.
- **60 fps** en un escritorio medio. Las animaciones (rAF, física) se pausan fuera de pantalla con IntersectionObserver.
- Imágenes: miniaturas pequeñas (JPG). Nunca PNG de varios MB en muros ni en carruseles.
- Si falla el almacenamiento o la red, la web degrada en silencio:
  - el aviso de edad se muestra en cada visita;
  - el tema sigue al sistema;
  - la foto de perfil pasa a `/images/logo.png`;
  - la presencia se oculta.
- Objetivos de Lighthouse en escritorio: rendimiento ≥ 85, accesibilidad ≥ 95.

---

## 12. Reglas de implementación (código)

| Regla | Por qué |
|---|---|
| **Una sección = un componente cliente + un CSS** en `app/(site)/styles/sections/<id>.css` | Orden |
| **Todo selector empieza por `#<id>`** (popups: `#pRaffle`, `#pRedeem`, `#pComm`); keyframes con prefijo `<id>-` | En el mockup hubo choques de clases (`.info`, `.label`, `.drop`, `.tag`…) que rompieron fichas, números y loader. `npm run scope` lo comprueba |
| Tokens y utilidades compartidas **solo** en `base.css` | Una única fuente |
| Se conservan **los ids y clases del mockup** | La herramienta visual usa los mismos selectores en mockup y app |
| Sin librerías de animación: **WAAPI, rAF y CSS** | Sin dependencias nuevas |
| Helpers en `lib/motion.ts`: `wait`, `anim`, `confetti`, `dust`, `glideTo`, `reducedMotion` | Reutilizar |
| Estado de las secciones fijadas **derivado solo del scroll** (`useScrollProgress`) | Saltar con la nav o redimensionar a mitad cae siempre en un estado correcto |
| `<MascotSlot id w h caption/>` para cualquier hueco de mascota | Tamaño y posición consistentes; caption solo con `?mockup` |
| No animar propiedades de layout | Usa `transform` y `opacity` |
| Verificación: `tsc`, `build`, `npm run scope`, `npm run visual -- --section <x> --theme both` | Paridad pixel con el mockup |

---

## 13. Checklist antes de dar algo por bueno

- [ ] ¿Funciona en **los dos temas**? ¿Las secciones siempre oscuras siguen oscuras y legibles en claro?
- [ ] ¿El titular tiene Gabarito 900 con **tracking negativo**?
- [ ] ¿El acento es `--pink`, y `--cherry` solo para alarma o directo?
- [ ] ¿El cristal está donde toca, sin `backdrop-filter` sobre fondos animados?
- [ ] ¿Las entradas usan `--expo`, lo cartoon `--back` y los barridos `--inout`?
- [ ] ¿Lo que aparece o desaparece tiene una **excusa cómica**?
- [ ] ¿Hay hueco de mascota (cápsula discontinua) donde la mascota debería estar?
- [ ] ¿Respeta `prefers-reduced-motion` y < 768 px (sin mascota ni gags)?
- [ ] ¿Copy en inglés, minúsculas, con ♡ y sin rayas?
- [ ] ¿Pasa el test anti-slop? Si alguien puede decir "esto lo hizo una IA" o "es una plantilla", no está terminado.
- [ ] ¿Selectores bajo `#<id>` y `npm run scope` en verde?
- [ ] ¿Coincide con `v11.html` en 1440×900 y 1280×720? Si no, ¿lo ha aprobado el usuario?

---

## 14. Cómo trabajar el diseño con este usuario

- Propón **2–3 direcciones atrevidas** con mockups en el navegador antes de comprometerte. Haz muchas preguntas, una cada vez.
- Le gusta:
  - bold-minimal-cute;
  - paleta pastel u oscura sacada de la web actual;
  - cristal a veces;
  - secciones a pantalla completa;
  - transiciones jugosas;
  - física Looney Tunes;
  - gags que rompen el ritmo.
- No le gusta:
  - pastel blandito;
  - iconos gigantes detrás de cifras;
  - Mixamo;
  - nada de pago.
- Mantén sus decisiones anteriores salvo que las cambie explícitamente. Cualquier desviación del mockup se pregunta.
