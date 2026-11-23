# Panel de control de Reokiy · diseño

> Estado: **borrador de diseño**. Recoge todo lo hablado en la ronda de preguntas y los mockups hasta el 23-11-2026. Los mockups todavía están en revisión: cuando el usuario los apruebe, este documento pasa a spec definitiva (con la revisión de constructor) y se escribe el plan del proyecto 1.
>
> - Mockup vivo (pizarra de diseño, 11 pantallas interactivas): https://claude.ai/artifact/4hTsfPtJHLihTLc5gv74Hf
> - Copia local de esa pizarra: `docs/mockups/admin-canvas/` (no va a git, como el resto de `docs/mockups/`)
> - Rondas anteriores: `docs/mockups/admin-v1.html` (A, B, C), `admin-v2.html` (D, E, F), `admin-v3.html` (E completo)
> - Sistema visual: skill `reokiy-design`

---

## 1. Intención

El panel actual (`app/(legacy)/admin/`) es básico y aburrido. Se **reescribe desde cero** con una idea: que entrar sea como entrar en la **sala de control** de la web. Debe sentirse parte de la web pública (mismo vino, rosa, Gabarito, juguetes con relieve), pero se nota que estás "detrás del escenario".

Cómo se usa: lo abre **cuando se aburre o tiene curiosidad**, tanto en el **móvil** como en el **ordenador**. Por eso:
- lo primero que ve tiene que contar algo al instante (sorteos, códigos canjeados, estadísticas, el mapa);
- al mirarlo quiere sentir **orgullo** por la gente que entra y **asombro** por de dónde son;
- y tiene que **alarmarle** si hay un ataque en marcha.

### No-objetivos y anti-objetivos
- Nada de panel SaaS genérico (tarjetas idénticas, iconos en cajitas, gráficos de plantilla).
- Nada de estética casino en sorteos ni en recompensas.
- **Sin sorteos amañados.** Se descartó elegir el ganador a escondidas o inflar contadores: los sorteos son limpios. Sí se puede **echar** y **vetar** gente, y la persona se entera.
- El calendario es **totalmente privado**: no envía invitaciones a nadie.

---

## 2. Dirección visual elegida: E · "the broadcast console"

Después de las direcciones A (mission control), B (the backroom) y C (the briefing), el usuario pidió un híbrido de A y B y tres opciones nuevas (D the control desk, E the broadcast console, F the war table). **Eligió E** y pidió completarla con todo el panel.

Anatomía de cada pantalla:
- **Barra superior**: logo "reokiy · broadcast", botón **ON AIR** (directo en Fansly), estado ("all quiet" / "under attack") y foto del usuario.
- **Pantalla de pared** (`wallscr`, 440 px de alto en escritorio): la vista principal de la sección. En home y seguridad es el **mapa del mundo**.
- **Consola inclinada** (`deck`, perspectiva 22°): fila de LEDs, **teclas físicas** para cambiar de sección y una fila de **módulos** (los "paneles funcionales") propios de cada sección.
- **Airi** asoma por encima del borde de la consola (la cápsula discontinua es su hueco 3D) con un bocadillo que comenta lo que pasa en la sección.
- Avisos tipo **toast** que suben desde abajo, confeti y relieve duro de juguete.

Móvil: la pantalla de pared arriba, las teclas en una fila con scroll horizontal y los módulos apilados. Sin perspectiva.

### Movimiento ("animaciones jugosas")
- Botones, teclas, tarjetas y chips: suben y giran un poco al pasar el ratón; se hunden al pulsar (curva `--back`).
- Chips seleccionados hacen "pop"; los toggles saltan con rebote.
- LEDs en cadena; Airi flota; el bocadillo entra con rebote cada vez que cambia.
- Barrido de luz suave sobre la pantalla de pared; en alarma, la pantalla tiembla y brilla en rojo.
- Mapa: anillos que laten en cada punto; las llegadas nuevas "caen" sobre el mapa.
- Ticket de códigos que se imprime línea a línea; cúpula de cápsulas que se agita al tocarla; gacha que gira y revela; tarjetas del kanban que caen al moverse; gráficos que se dibujan al entrar.
- `prefers-reduced-motion`: todo quieto.

---

## 3. Las secciones (teclas de la consola)

| Tecla | Qué hay | Qué se puede hacer |
|---|---|---|
| **home** | Mapa en vivo, contador de gente ahora, feed de eventos, módulos: sorteos, códigos de hoy (ticket), "your people" (seguidores), siguiente quedada, to-do | Cambiar vista del mapa (live, today, 30d, codes, new faces, threats), ON AIR, marcar to-dos, ir a cada sección desde su módulo |
| **rewards** | Creador de recompensas en 2 pasos | Pegar un enlace y que se reconozca solo; elegir si sale como código, sorteo o ambos; usos, caducidad, minijuegos; "make it" |
| **raffles** | Muro de participantes, detalle de la persona, reglas de entrada, máquina con los sorteos activos, gacha, ganadores pasados | Echar, vetar 7 días o para siempre, readmitir, filtrar sospechosos, cambiar preset de reglas, **cerrar y elegir ganador** |
| **accounts** | Todas las cuentas que entraron con Discord, con su foto | Buscar, filtrar (nuevas, clientes, marcadas, vetadas), ficha con estadísticas, nota privada, enviar notificación (web, DM de Discord, push), vetar, levantar vetos |
| **commissions** | Kanban en cola → trabajando → entregado, con etiquetas de Booth | Avanzar el "siguiente paso", mover tarjetas, marcar pagado, cartel OPEN/CLOSED con huecos, enviar actualización de progreso al cliente |
| **calendar** | Mes con las fotos de la gente con la que quedas | Elegir día, añadir y cancelar planes (cuenta de la web o contacto manual), enlace webcal para el móvil |
| **stats** | Web (visitas, personas, códigos; 7/30/90 días) y redes (crecimiento por plataforma) | Valores al pasar el ratón, ocultar plataformas, meter a mano X y Fansly |
| **security** | Mapa de amenazas, registro de lo que pasó, sesiones del panel | Filtrar por tipo, ver cada amenaza en el mapa, palanca de modo ataque, alarma de prueba, desbloquear, cerrar la sesión de alguien |
| **crew & alerts** | Equipo y permisos, enrutado de avisos, plataformas del directo, mantenimiento, registro de actividad | Dar o quitar permisos, invitar, quitar; decidir qué evento va a Discord, push o web; modo mantenimiento |

Mapeo de las secciones viejas: Overview, Live, Traffic, Sessions y Geography se funden en **home + mapa + stats**; Codes y Giveaways pasan a **rewards** (y raffles); Users pasa a **crew**; Audit sigue (registro de actividad); Settings, Maintenance y Attack mode pasan a **crew & alerts** y **security**.

---

## 4. Requisitos por área

### 4.1 Mapa del mundo
- Rehacer el mapa del primer intento "bien hecho": **más profesional, más preciso, con varias vistas**.
- **Precisión de las sesiones**: mejorar cómo se capturan (país y ciudad fiables, una sesión por visitante real, sin contar bots).
- Mockup: mapa de puntos en **proyección Natural Earth** a partir de los contornos de países a 50 m (world-atlas), rejilla hexagonal de puntos, líneas de costa finas y graticule. Los **países con visitas se iluminan**. Los puntos de ciudad se colocan con la misma proyección (exactos), con tamaño según la cantidad y etiqueta al pasar el ratón. Script: `.superpowers/bakemap.mjs`.
- Vistas: live, today, 30d, codes, new faces, threats.
- En ataque: punto rojo en el origen, pantalla en rojo, contador de peticiones y botones para bloquear la red, activar el modo ataque o marcarlo como falsa alarma.

### 4.2 Seguridad y alarmas (primera versión; hay un tema de seguridad aparte pendiente)
- Preocupa: hackeos, robo, tumbar la web, robo de credenciales, acceso a contenido restringido.
- Las alarmas se ven **en el panel y fuera de él**: **Discord y push**.
- Las alertas de seguridad van siempre a ambos sitios (no se pueden apagar del todo); el resto de avisos se configuran por evento y canal.
- Modo ataque: hoy es un interruptor manual de límite de peticiones (`app/lib/settings.ts`, usado en redeem, tracking y raffle enter). Las inundaciones grandes las para el firewall de Vercel; el panel las ve y avisa.
- **El usuario quiere hablar de seguridad más adelante** ("ahora me preocupa bastante"): será el proyecto 7.

### 4.3 Estadísticas
- De la **web** y de las **redes**.
- Automáticas donde se pueda (YouTube, Twitch, Discord) y **a mano** para X y Fansly, **con historial**.

### 4.4 Recompensas (códigos + sorteos unificados)
- Que quede **registro de cada canje** (hoy solo se guarda `useCount` y `usedAt`).
- Crear códigos es hoy complicado: el creador nuevo es "pega cualquier cosa" en dos pasos.
- Canjear tiene que ser **emocionante**: un **minijuego aleatorio** cada vez (garra, rasca, caja regalo, cápsula, memory; se activan o desactivan).
- **Reconocer el enlace** y adaptar el aspecto de la recompensa: Google Drive, Mega, códigos de Fansly, ítems de Booth; preparado para **VRC+** en el futuro.
- **Lo que pasa al canjear un código o al ganar un sorteo es lo mismo** (misma revelación).
- Un código puede **dar entrada a un sorteo privado**.

### 4.5 Sorteos
- **Login con Discord** que deja la sesión iniciada en toda la web.
- **Centro de notificaciones** por usuario.
- El admin ve **todas las cuentas** con su foto de Discord.
- Animaciones y aspecto más emocionantes; feed de sorteo pulido.
- **Varios sorteos a la vez**.
- Se cierran **siempre a mano**.
- Revelación tipo **gacha** al volver a la web, con una versión distinta (dorada) para el ganador.
- Lista de **ganadores pasados**.
- **Moderación**: echar del sorteo (la persona **se entera**), vetar de sorteos por un tiempo o para siempre.
- **Anti multicuenta y anti spam**: edad de la cuenta de Discord y antigüedad en el servidor con tres presets, **configurables por sorteo** (soft 7d/1d, medium 30d/3d por defecto, hard 90d/7d); mismo dispositivo o IP va a revisión manual; captcha (Turnstile) y límites de peticiones; vetos manuales.

### 4.6 Notificaciones
- El **bot de Discord escribe por DM** a los usuarios; el centro de notificaciones de la web es el respaldo.

### 4.7 Comisiones (nuevo)
- Hoy van por DM de Discord y se pagan después por PayPal. Lo que pesa es **organizarse y saber qué hacer para quién**.
- Tablero en cola → trabajando → entregado, marca de pagado manual, siguiente paso, fecha límite. Para pedir hay que entrar con Discord.
- **Portal del cliente**: estado, capturas de progreso, preguntas.
- **Booth**: buscador de assets (lo que se pueda) y enlaces de Booth pegados en la descripción o en la sección de assets que se muestran como **etiqueta especial con foto, ID y precio** en vez de enlace. Comparte el reconocedor de enlaces con las recompensas (JSON público `booth.pm/ja/items/<id>.json`).

### 4.8 Calendario de quedadas (nuevo)
- Ver con facilidad, en móvil y ordenador, con quién has quedado.
- Cada evento muestra la **foto de perfil** de la persona y la hora; al pasar el ratón, la persona.
- La persona puede ser una **cuenta de la web** o un **contacto manual**.
- **Completamente privado**, sin invitaciones.
- Suscripción **iCal/webcal** al calendario del móvil.

### 4.9 Directo en Fansly
- Avisos cuando entra en directo (se mantiene el push actual de `app/api/fansly/push` y se amplía a más plataformas).

---

## 5. Orden de proyectos propuesto

Es demasiado para un solo plan. Orden propuesto (sin objeciones del usuario):
1. **Panel**: la consola nueva con home, mapa, stats y la base de secciones.
2. **Cuentas de Discord, notificaciones y bot.**
3. **Recompensas** (códigos unificados, reconocedor de enlaces, minijuegos, registro de canjes).
4. **Sorteos** (varios, moderación, anti multicuenta, gacha).
5. **Comisiones** (tablero, portal del cliente, Booth).
6. **Calendario.**
7. **Seguridad** (ronda propia de preguntas).

Cada proyecto tendrá su spec y su plan.

---

## 6. Lo que ya existe y se reutiliza
- Autenticación multiusuario: root más usuarios, contraseña de un solo uso, llaves de seguridad, WebAuthn y permisos por sección.
- Almacenamiento: Upstash Redis en producción y `data/` en local.
- Push de Fansly (`app/api/fansly/push`), códigos (`app/lib/codes.ts`: tipos link, text, image, fansly; estilos caja regalo y rasca), modo ataque (`app/lib/settings.ts`).

---

## 7. Mockups: cómo están hechos
- Pizarra de diseño con 11 tableros, **todos interactivos** (botón Play): home, home en ataque, home en móvil, rewards, raffles, accounts, commissions, calendar, stats, security, crew & alerts. Las teclas de la consola enlazan los tableros.
- CSS compartido en `console.css` (tokens de `reokiy-design`, juguetes, capa "juice" de animación); cada tablero lleva su lógica de estado (datos inventados).
- Recursos subidos a la pizarra: fotos de prueba `s_bg1-7.jpg`, logo, mapas `map-desk.svg` (1396×440) y `map-phone.svg` (366×200).
- Vista previa local: `.superpowers/canvasshot.mjs` sirve los tableros con un sustituto mínimo del runtime y saca capturas (también con clics).

---

## 8. Preguntas abiertas
- **Aprobación de los mockups** y correcciones del usuario.
- Precisión de sesiones: ¿qué fuente de geolocalización (cabeceras de Vercel, servicio externo) y cómo filtrar bots?
- Redes automáticas: qué APIs dan seguidores sin claves de pago (Twitch y YouTube sí con claves gratuitas; Discord por bot).
- Sorteos: ¿qué pasa si el ganador no responde? ¿Se repite?
- La manivela de la web pública: ¿debería abrir el popup de participar con el backend real?
- Seguridad completa: ronda de preguntas pendiente (proyecto 7).
