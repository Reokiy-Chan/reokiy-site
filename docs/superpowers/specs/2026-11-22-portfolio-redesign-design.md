# Rediseño: de linktree a portfolio guiado por mascota 3D

Estado: **diseño aprobado (mockup v11, 2026-11-22)** y revisado (§11). Plan de implementación en `docs/superpowers/plans/2026-11-22-portfolio-frontend.md`.
Referencia viva y **fuente de verdad visual**: `docs/mockups/v11.html` (servir con la config `mockups` de `.claude/launch.json`, puerto 3481).

---

## 1. Intención

Reokiy es creador de contenido de VRChat (fotos, vídeos, colaboraciones, directos ocasionales, contenido 18+). La web actual es un linktree; se quiere un **portfolio** que pueda crecer con secciones nuevas de forma orgánica.

Al terminar de bajar, el visitante debe:
- saber **quién es**, **cómo de grande es**, **a qué se dedica** y **con quién colabora**;
- quedarse **boquiabierto** con las animaciones y lo bonita que es la página.

El hilo conductor es una **mascota 3D** (el avatar de VRChat de Reokiy) que aparece en cada sección e interactúa con ella, con animación exagerada y cartoon.

## 2. Objetivos, no-objetivos, anti-objetivos

**Objetivos**
- Nivel de acabado de referencia: Igloo Inc (Awwwards SOTY 2024, Abeto), Messenger (Abeto), Bruno Simon, Lusion, Active Theory.
- Web dividida en secciones con ancla (`/#links` lleva directo a los enlaces).
- Cada sección ocupa **como mínimo toda la pantalla**.
- Interacciones que **rompen el ritmo** y dejan en shock (ver §7).

**No-objetivos (por ahora)**
- Sección 18+ propia: en su lugar, **toda la web es 18+** con un único aviso de edad al entrar.
- Rehacer el panel de admin ni el backend.

**Anti-objetivos** (heredados de `PRODUCT.md` y de la conversación)
- SaaS genérico: tarjetas idénticas, pills con glow, degradados morado-azul, iconos en cajita.
- Gaming neón / casino.
- Pastel "simple y blandito": la paleta es pastel, el **diseño es atrevido, minimalista y tierno**.
- Iconos gigantes decorativos detrás de los números (descartado en estadísticas).

## 3. Restricciones

- **Todo el contenido de la web en inglés** (anclas incluidas).
- **Dos versiones**: PC y móvil. No se recorta la de PC para que quepa en móvil; el móvil tendrá su propia versión.
- **Sin coste**: nada de herramientas de pago (descartado Cascadeur Indie).
- Mantener lo que ya funciona del backend: canje (`/redeem`), estado en directo de Fansly (los enlaces de Fansly redirigen al directo cuando está en vivo), presencia de Discord, enlace de Lovense con confirmación de partner, panel de admin.
- El trabajo va en una **rama aparte**: `portfolio-redesign`.
- Los **sorteos se reescriben desde cero** (§7b); el sistema actual de `/raffles` sigue funcionando hasta que el nuevo lo sustituya.
- Subagentes: solo modelos Sonnet, máximo 2 simultáneos.

## 4. Enfoques considerados

### 4.1 Pipeline de la mascota 3D (decidido)
| Opción | Veredicto |
|---|---|
| Animar todo a mano | Descartado: el usuario no sabe animar. |
| Mixamo como base | Descartado: el usuario no sabe retocarlas. Solo plan B. |
| Cascadeur | Descartado: la versión gratis no exporta FBX ni permite uso comercial. |
| **Captura propia + capa procedural + herramienta de dirección** | **Elegido.** |

**Pipeline elegido**
1. **Conversión**: avatar de Unity/VRChat → VRM (p. ej. SoulFlame VRM Exporter; PhysBones → spring bones) → `three.js` + `@pixiv/three-vrm`. Shader lilToon/Poiyomi rehecho a mano (MToon o shader propio). Optimizar: reducir polígonos, atlas de texturas, KTX2, Draco/meshopt, LODs.
2. **Captura de cuerpo (gratis)** con el equipo del usuario (Meta Quest + 8 HaritoraX Pro):
   - Principal: grabar en VRChat con **ShaderMotion** (graba sobre su propio avatar).
   - Alternativa: **SlimeTora → SlimeVR Server → `.bvh`**.
   - Tomas cortas (5–15 s) recalibrando entre tomas (deriva de los IMU).
   - El andar también se graba (Mixamo solo como plan B).
3. **Limpieza en Blender (gratis) con scripts propios** de un clic: quitar deriva de cadera, fijar pies, suavizar, recortar/hacer bucle, sustituir piernas por una base limpia si una toma sale mal.
4. **Dedos: nunca se capturan** (la Quest es imprecisa). Biblioteca de 8–10 poses de mano hechas una vez, con fundido entre ellas.
5. **Capa procedural en tiempo real** (la escribe el desarrollador): mirada y cabeza al cursor o al texto, parpadeo, respiración, cambios de peso, expresiones con blendshapes, físicas de pelo y ropa, transiciones entre clips.
6. **Herramienta de dirección en el navegador**: por sección se elige animación, objetivo de mirada, expresión, poses de mano y punto del scroll. Los retoques se hacen con **sliders** (contoneo de cadera, balanceo de brazos, postura, inclinación de cabeza, velocidad, rebote) en lugar de editar fotogramas.
7. La **familia de 6 avatares** son **modelos distintos**: misma conversión ×6, pero las animaciones se comparten gracias al humanoide normalizado de VRM (con ajuste IK de manos y pies por proporciones). Se cargan solo al acercarse a `#avatars`.

### 4.2 Dirección visual (exploración v1 → v10)
- v1 (Saturday Morning / Night Diorama / Photo Dump): descartadas.
- v2 pastel goth por secciones: "se acerca".
- v3 puntos de vista (habitación / manga / colección de juguetes): descartados.
- v4 atrevido-minimalista (Poster / Soft shapes / Big objects): "se va acercando".
- v5 → v10: evolución de **A · Poster** con cristal translúcido, muro de fotos, transiciones. **Elegida.**

## 5. Sistema visual decidido

**Tipografía**: Gabarito 900 (titulares, números, nombres; tracking muy negativo) + Onest (texto y etiquetas).

**Paleta**: extraída de `app/globals.css` (web actual). **Dos temas** con interruptor en la barra de navegación, transición de **círculo que se expande desde el botón** (View Transitions API). Se recuerda la elección; por defecto sigue `prefers-color-scheme`, si no, oscuro.

| Token | Oscuro (por defecto) | Claro | Origen |
|---|---|---|---|
| `--milk` (superficie) | `#12030c` | `#fef0f4` | site `--bg` / `--text` |
| `--ink` (texto) | `#fde8ef` | `#2b0613` | site `--text` / burdeos |
| `--pink` (acento) | `#f0a0b8` | `#f0a0b8` | site `--pink` |
| `--cherry` (acento puntual: bajadas, directo) | `#c41428` | `#c41428` | site `--primary` |
| `--straw` | `#3a0a1e` | `#f0a0b8` | secciones |
| `--lilac` | `#2a0d2e` | `#ead2e6` | secciones |
| `--dusk` | `#1c0616` | `#f8cdd9` | secciones |
| `--amber` | `#4a0f22` | `#f5b8c8` | secciones |
| `--rose` | `#5c1028` | `#e48aa0` | secciones |
| `--night` | `#0c0010` | `#0c0010` | música (siempre oscura) |

**Materiales y recursos**
- **Cristal translúcido** (blur + borde fino) usado con intención: panel de portada, navegación, chips, etiquetas, fichas, enlaces.
- **Muro de fotos en movimiento**: filas de miniaturas que se desplazan solas, cada fila en dirección contraria, inclinado; vive en **estadísticas**.
- **Carrusel de fondo** de fotos grandes con zoom lento en la portada.
- Rendimiento: no poner `backdrop-filter` sobre muchos elementos encima de fondos animados; animar solo la foto visible; miniaturas pequeñas para el muro (en el mockup bajó de 2 fps a ~170 al aplicarlo).

**Movimiento**
- Curvas: expo-out para entradas, back/overshoot para lo cartoon, in-out para barridos.
- **Física y animaciones exageradas y cartoon** (squash & stretch, anticipación, rebotes, polvo, estrellitas, "pof").
- Títulos que suben letra a letra; secciones que entran recortadas con esquinas redondeadas y se abren al hacer scroll; navegación por anclas con **deslizamiento suave** (scroll con aceleración y frenado, 0,6–1,5 s según distancia) y **rebote del título** al llegar; el menú marca la sección activa. *(El barrido circular se descartó en v11.)*

## 6. Secciones (orden actual)

| Ancla | Contenido y comportamiento decidido |
|---|---|
| **Aviso +18** | Antes del loader, a pantalla completa sobre fondo oscuro con un "18+" gigante perfilado. La mascota sostiene un cartel: *"hold up ✋ This place is 18+ only."* con **"yes, I'm 18+ ♡"** y **"no, get me out"**. Sí → lanza el cartel, salta, el aviso se recoge hacia arriba y arranca el loader. No → "bye bye ♡" y redirige fuera. **Se recuerda 30 días** en `localStorage` (`rk-age`) **y en cookie** (`rk_age=1`, para que el servidor también pueda saltarlo). En móvil sin mascota. |
| **Loader** | Letras caen con squash, contador 00→100 (en real: progreso de carga del 3D) con barra; al llegar a 100 el fondo se encoge hasta convertirse en el panel de cristal de la portada y la palabra viaja a su sitio. Pendiente de refinar más. |
| `#home` | Fotos grandes con zoom lento detrás de un **panel de cristal** con `reokiy` gigante, frase, chip de estado. **Interactivo**: letras de gelatina al pasar el ratón, reflejo que sigue el cursor, parallax, **pegatinas lanzables con física** (corazón, patita, estrella, cuernos). ****Foto de perfil de Discord** (la misma del linktree, vía Lanyard; respaldo `logo.png`) **detrás del nombre**, asomando entre las letras con anillo de color según el estado de Discord y el logo en miniatura; al pasar el ratón **sube y crece un poco**. **Headpats**: sobre la foto el cursor es una mano; frotar de lado a lado o hacer clic = una caricia (la foto se aplasta, salen corazones, contador "♡ N headpats", a partir de 10 "she's melting"). **Mascota**: cae del cielo estirada → se aplasta sobre el cristal → se sienta → juega dando patadas a las letras → intenta bajar con cuidado → resbala, voltereta, se estampa → se levanta y disimula. |
| `#avatars` | **6 franjas verticales a pantalla completa, sin huecos**. Nombre en vertical, número gigante translúcido. Cada personaje **asoma por el borde derecho de su franja y nunca se sale de ella**; al pasar el ratón la franja se ensancha y el personaje entra, crece y levanta el brazo. Al hacer clic la franja ocupa la pantalla y muestra la **ficha**: nombre enorme, panel de cristal con datos (altura, edad, gustos, historia), mosaico de fotos y una **mini mascota chibi de ese avatar con personalidad propia**: cada una vive en un sitio distinto de la ficha y tiene su manía (sentada en la caja balanceando las piernas · durmiendo tumbada sobre las fotos con "z" · cae del cielo al abrir y se tropieza de vez en cuando · tímida asomando por detrás de las fotos · corriendo de lado a lado con prisas · colgada del borde). Al hacer clic reacciona a su manera. Etiqueta con su manía bajo las fotos. |
| `#journey` | **Pantalla "Load Game" de Unity**, fija con scroll (7 pasos). Izquierda: lista de **partidas guardadas** (SAVE 01… AUTOSAVE) con miniatura, año y nivel; el scroll las va cargando o se pulsan. Cada carga: barra de carga con un consejo gracioso → captura grande, título, datos (horas, seguidores, avatares) y **logros** que entran uno a uno → la mascota **reaparece con un rayo de luz** con la ropa/avatar de esa época. **SAVE 02 está corrupta**: glitch RGB, errores de Unity en pantalla ("Missing Prefab: Reokiy_FINAL_final2 (1)"), la mascota glitcheada le da un golpe a la pantalla y se arregla. Fondo siempre oscuro con líneas de escaneo. |
| `#collabs` | Sección fija con scroll en 5 pasos sincronizados con la mascota: entra caminando → se para a pensar → le salen burbujitas → **solo entonces se infla la nube** → aparecen las personas una a una (~24). Al pasar el ratón por una burbuja: tarjeta de cristal con nombre, tipo de colaboración y redes. |
| `#stats` | Sección fija con scroll, **4 pasos**, **varios números a la vez por paso**, contadores mecánicos que ruedan, muro de fotos inclinado teñido del color del paso, **cambio respecto al mes pasado** en cada número. Pasos: *followers* (X, Fansly, Discord) · *watching* (YouTube, Twitch, views) · *time in VRChat* (horas) · *work* (comisiones, colabs, huecos libres). **Si un dato baja respecto al mes anterior**: la mascota se congela, hace un puchero furioso y pisotea, el número tiembla y ella **lo lanza fuera de la pantalla**; queda "we don't talk about that one". Animación del personaje en el resto: camina, se gira de espaldas hacia el número, mira atrás y sonríe orgullosa. |
| `#commissions` | **Mostrador de tienda**. Cartel **OPEN/CLOSED** colgado que gira, con huecos libres (puntos). **Etiquetas de precio** colgando de una barra que se balancean; al pulsar una se abre el **detalle en línea** (qué incluye + 3 ejemplos). **Caja registradora** con contadores (trabajando / en cola / huecos) y un **ticket** que sale de la ranura con el proceso, normas y botón *request a slot*. Mascota tendera detrás del mostrador. **Gag del timbre**: 1–4 toques cada vez más molesta; al 5º lo lanza al techo y a los segundos le cae en la cabeza. |
| `#raffles` | **Máquina de cápsulas** con física (las cápsulas rebotan en la cúpula). Panel con premio actual, **cuenta atrás**, nº de participantes, botón de participar y campo para **canjear código**; fila de **ganadores anteriores** (cápsulas abiertas con nombre al pasar el ratón). Girar la manivela (o participar) → sale una cápsula, rueda, se abre con "You're in! ♡" y confeti. **Gag**: al 3er giro la mascota agita la máquina, la cúpula se abre y las cápsulas se esparcen por el suelo; ella se aleja silbando. |
| `#music` | Fondo siempre oscuro. **Tocadiscos** en el centro con **panel de información** (título, artista, ondas en vivo: barras de frecuencia y forma de onda, progreso y tiempos, rpm, play/pausa). **Vinilos en el borde izquierdo**, visibles en parte; al pasar el ratón la funda sale un poco y asoma el disco. Al elegir uno: la funda sale entera, **el disco sale de la funda**, vuela en arco y cae en el plato con rebote; la funda vuelve. Etiqueta central con la portada del disco. **Aguja**: pivote a la derecha del plato, en reposo apartada, al reproducir baja a los surcos exteriores y avanza hacia dentro con el progreso. **Mascota**: intenta subirse (dos saltos fallidos), lo consigue, gira con el disco, la música y el plato se aceleran (tono de ardilla), **sale disparada contra la pared**, se queda aplastada, resbala y se levanta mareada. |
| `#links` | El linktree actual mejorado. **Tarjeta de perfil** de cristal: foto con anillo de presencia de Discord, nombre, @, bio actual, estado de Discord con actividad rotativa, fila de redes (Discord, X, Bluesky, Fansly), banner **LIVE en Fansly** cuando hay directo. **Lista de enlaces** (fansly destacado con 18+, discord, twitter/x, bluesky, ko-fi, throne, lovense): al pasar el ratón el color de la marca barre la fila, el icono gira y la flecha salta. **Lovense** abre una **confirmación en línea** (no modal) con el mensaje de partner. En directo, la fila de Fansly pasa a "LIVE NOW". Ticket de **redeem** (el de raffles se quitó: ya tiene su sección). **Mascota** sentada en la lista que reacciona a cada enlace (se tapa los ojos en Fansly, finge tomar café en Ko-fi, ojitos en Throne, se sonroja en Lovense, lanza un beso al salir). |

## 7. Interacciones que rompen el ritmo (decididas)
1. **Golpecitos en la pantalla**: si el visitante está quieto ~9 s, la mascota aparece enorme desde abajo, la pantalla tiembla con dos toques y pregunta "hellooo? still there??".
2. **Colgada del menú**: al entrar en `#collabs` se cuelga de la barra de navegación, esta se dobla con su peso, se columpia, la barra rebota y ella cae.
3. **BONK**: al final de `#collabs` un amigo se cae de la nube y le da en la cabeza (estrellitas, puchero mirando a la nube).
4. **Puchero y lanzamiento** de una estadística que baja (§6).
5. **Disparada contra la pared** en el tocadiscos (§6).
6. **Caída de la portada** (§6).

Principio general: cada vez que algo aparece o desaparece se busca una **excusa cómica** (pof de humo, se esconden, se caen, se los lleva el viento) en vez de un fundido.

## 7b. Funcionalidad decidida (v11)
- **Sorteos**: se **reescriben desde cero** (no se reutiliza el sistema actual de `/raffles`). Participar y canjear abren **popups** funcionales.
  - Se participa con **login de Discord**; por defecto: hay que estar en el servidor, una participación por cuenta y sorteo, puede haber varios sorteos activos, los ganadores aparecen en "past winners".
  - **Ganador elegido a mano** desde el admin por ahora; la gestión fina (repetir sorteo, anuncios) se decide al trabajar el panel de administración.
  - El **redeem** se mantiene como está (sistema aparte de recompensas con caja regalo / rasca y gana), en el ticket de links y en el campo "got a code?" de la sección.
- **Comisiones**: **formulario** de solicitud (popup) que se guarda en el **panel de admin**, con estados *en cola → trabajando → entregado*. El cartel OPEN/CLOSED, los huecos y los contadores de la caja registradora salen de esos datos.
- **Popups** (diseñados en v11): `<dialog>` nativo que **sale a presión desde el botón pulsado** (escala con rebote), fondo desenfocado, se cierra con ✕, Esc o clic fuera; la mini mascota asoma por el borde superior. Cada uno avanza por pasos dentro del mismo popup:
  - **Participar en sorteo**: login con Discord → comprobando servidor → (si no está: unirse + "check again") → confirmar con tu usuario, premio, fin y "ganador a mano" → cápsula que se abre con confeti y nº de participación. Si ya participaste: "You're already in".
  - **Canjear código** (desde el campo de sorteos y el ticket de links): código → **caja regalo** que se menea, al pulsarla sale volando la tapa → recompensa (en real usa la caja regalo / rasca y gana configurados en admin).
  - **Pedir comisión** (desde el ticket de la caja registradora): tipo (preseleccionado según la etiqueta elegida), idea, referencias, Discord, fecha opcional, casilla 18+ y normas → **comprobante grapado** "REQUEST #0043 · IN QUEUE" y el contador de la cola sube. Si el cartel está en CLOSED: lista de espera.
- **Móvil**: decisión técnica libre. Se puede **quitar la mascota en móvil** si hace falta por rendimiento o espacio; las secciones fijas con scroll pueden pasar a versiones verticales más simples.

## 8. Pendiente (no decidido)
- Detalles del sorteo en el panel de admin (repetir ganador, anuncios en Discord).
- Secciones del mapa inicial aún sin mockup: `#about` y `#gallery`.
- **Versión móvil** completa.
- Refinar más el **loader**.
- **Licencia del avatar**: si la base es de Booth, comprobar que permite publicarlo en web (el `.glb` sería descargable).
- Contenido real: nombres e historias de la familia, fuentes de las estadísticas (manual desde admin o APIs) y comparación mensual, lista de colaboradores con redes, canciones y portadas.
- Plan técnico (stack de producción, `three.js`/R3F, presupuesto de rendimiento) → `writing-plans` cuando las secciones pendientes estén cerradas.

## 9. Archivos de referencia
- Mockups: `docs/mockups/` (**`v11.html` es la referencia aprobada** (`?gate` fuerza el aviso +18); `directions-v1`, `pastel-v2`, `pastel-v3`, `bold-v4`, `v5`–`v10` son el histórico).
- Ojo: `docs/mockups/` contiene copias de capturas y de las canciones de `public/audio/songs` para la demo; no subir a git sin revisarlo.

## 10. Especificación de implementación

### 10.1 Fuente de verdad y fidelidad visual
- `docs/mockups/v11.html` es la referencia visual. La versión final debe verse y moverse **igual** en escritorio (1440×900 y 1280×720), en los dos temas. Cualquier cambio visual respecto al mockup necesita aprobación explícita del usuario.
- Excepciones permitidas sin aprobación:
  - Los **textos de acción de la mascota** (las etiquetas oscuras que describen lo que hace) son anotaciones del mockup. En producción solo se ven con `?mockup` en la URL.
  - Las **cápsulas punteadas** son el hueco de la mascota y los chibis. Se quedan hasta que llegue el 3D (plan aparte) y deben mantener tamaño y posición.
  - El contenido de relleno (nombres, precios, cifras, partidas guardadas) vive en archivos de contenido tipados y se sustituye por el real sin tocar el diseño.

### 10.2 Arquitectura
- Next.js 16 App Router, React 19, TypeScript; sin librerías nuevas de animación: Web Animations API, `requestAnimationFrame`, CSS. Única dependencia nueva: `playwright` (dev) para la revisión visual.
- **Dos grupos de rutas** con su propio layout raíz:
  - `app/(site)/`: el portfolio en `/`.
  - `app/(legacy)/`: todo lo actual (admin, raffles, redeem, aboutme, etc.) con su layout de siempre, sin cambios de comportamiento.
- Una sección = un componente cliente + un CSS global **con todos sus selectores colgando del id de la sección** (`#journey …`). Un script comprueba esa regla: así no se repiten los choques de clases que aparecieron en la revisión (§11).
- Contenido de relleno en `app/(site)/content/*.ts`; datos reales a través de `app/(site)/lib/backend.ts` (interfaz tipada). Hasta que exista el backend nuevo (plan 2), una implementación simulada responde igual que el mockup.
- Reutiliza lo existente: Lanyard (`useDiscord`, ID `1152931582567526431`), fotos de `public/images/bg` (`getBackgroundImages`), canciones (`/api/songs`), canje (`/api/redeem`), estado de Fansly (`readLive`).

### 10.3 Móvil (decisión técnica libre, §7b)
- Por debajo de 768 px: **sin mascota** (ni cápsulas ni gags que dependan de ella).
- Las secciones fijas con scroll (trayectoria, collabs, estadísticas) pasan a **listas verticales** sin fijar: una partida guardada, un paso o un bloque de números detrás de otro.
- Franjas de la familia → tarjetas apiladas que abren la ficha a pantalla completa.
- La máquina de cápsulas, el tocadiscos y el mostrador mantienen su interacción, escalados a una columna. Los popups ocupan el ancho con 16 px de margen.

### 10.4 Accesibilidad y rendimiento
- `prefers-reduced-motion`: sin física, sin carrusel con zoom, sin gags. Las transiciones pasan a fundidos cortos y las secciones fijas muestran su estado final.
- Todo lo interactivo funciona con teclado; los popups son `<dialog>` nativos (foco atrapado, Esc cierra).
- Objetivo: 60 fps en escritorio medio. Nada de `backdrop-filter` sobre elementos que se mueven sobre imágenes animadas (causó 2 fps en v6). Las animaciones se pausan fuera de pantalla.

### 10.5 Fuera de este plan
- **Plan 2 (backend)**: sorteos nuevos con login de Discord (OAuth), comprobación del servidor, una participación por cuenta, ganador a mano desde el admin; comisiones con formulario, estados (en cola → trabajando → entregado), cartel OPEN/CLOSED y lista de espera en el admin.
- **Plan 3 (mascota 3D)**: conversión VRM, captura, limpieza en Blender, biblioteca de poses, capa procedural, sustitución de las cápsulas.

## 11. Revisión de calidad del mockup (2026-11-22)
Revisado con un escáner de solapes y desbordes en 1440×900 y 1280×720, en los dos temas, con las 6 fichas abiertas, el detalle de comisión y los popups. Corregido:
1. La caja de datos de las fichas medía 106 px: le afectaba la clase `.info` del reproductor de música (ya pasaba en v10).
2. La etiqueta "the family" era un círculo gigante: le afectaba la clase `.label` del vinilo.
3. Los números de estadísticas salían vacíos ("●k"): choque con una clase nueva de trayectoria.
4. Las letras del loader y las fundas de vinilo recibían estilos de clases nuevas (`.drop`, `.tag`).
5. La mascota del aviso por inactividad asomaba siempre por abajo.
6. La mascota del hero acababa fuera de pantalla o encima del chip de estado: ahora aterriza en el centro del panel.
7. La mascota de música tapaba los controles del reproductor.
8. Comisiones: el detalle se solapaba con las etiquetas en pantallas bajas; ahora **el ticket se reimprime** con lo que incluye la opción elegida. También se recolocaron el cartel, el timbre y la mascota.
9. Los nombres de las franjas quedaban tapados por la etiqueta "the family".

Solapes aceptados por diseño: la mascota pasa por delante de los números al caminar en estadísticas, se sienta sobre la lista de enlaces y los gags temporales (golpecitos, BONK) tapan contenido durante un momento.
