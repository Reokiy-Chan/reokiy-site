# Consola del panel · proyecto 1 (home, mapa, stats y la base)

> Estado: **spec, pendiente de aprobación del usuario**. Sale del diseño aprobado `2026-11-23-admin-panel-design.md` (dirección E, "the broadcast console") y de las decisiones del 23-11-2026. Ese documento manda en el aspecto; este dice **qué se construye en el proyecto 1**.
>
> - Referencia visual (aprobada): pizarra https://claude.ai/artifact/4hTsfPtJHLihTLc5gv74Hf, copia local `docs/mockups/admin-canvas/` (no está en git). Tableros que cubre este proyecto: `Main.dc.html` (home), `Home-alarm.dc.html` (home en ataque), `Mobile-home.dc.html` (home en el móvil) y `Stats.dc.html`. Su CSS compartido está en `console.css`.
> - Sistema visual: skill `reokiy-design` (tokens, Gabarito/Onest, curvas, sin rayas en el copy).

---

## 1. Intención

El panel viejo es básico y aburrido. Este proyecto pone la **consola nueva** en `/admin`:
- barra superior;
- pantalla de pared con el mapa del mundo;
- consola inclinada con teclas y módulos;
- Airi asomando.

Con datos **reales**, en el móvil y en el ordenador. La persona lo abre cuando se aburre o tiene curiosidad. Al entrar debe sentir:
- **orgullo** por la gente que entra;
- **asombro** por de dónde son;
- **alarma** si hay un ataque.

En este proyecto se construyen **home** y **stats**. Las demás teclas se ven, pero están bloqueadas ("soon") hasta su propio proyecto.

### Objetivos
1. Consola nueva en `/admin` con home y stats, fiel a los mockups aprobados, de escritorio y de móvil.
2. **Mapa preciso**: proyección Natural Earth, los países con visitas se iluminan, puntos de ciudad exactos y seis vistas.
3. **Sesiones fiables**: una persona es un visitante, una visita es una sesión real y los bots no cuentan.
4. **Estadísticas de la web a 7, 30 y 90 días**, que hoy no caben en la lista de 10 000 visitas.
5. **Seguidores en redes**, automáticos donde sea gratis y a mano para X y Fansly, con historial.
6. Un **feed de eventos** que alimenta el mapa y los módulos: visitante nuevo, código canjeado, entrada a sorteo, amenaza y directo.

### No-objetivos (van en otros proyectos)
- Rehacer rewards, raffles, accounts, commissions, calendar, security y crew (proyectos 2 a 7).
- Login con Discord, fotos de perfil de los usuarios en el feed y el bot o los DM (proyecto 2). En el feed de este proyecto **no hay fotos de usuarios**: los eventos llevan un icono o un emoji según su tipo.
- Avisos de ataque por Discord y push, y el botón "bloquear la red" (proyecto 7).
- Airi en 3D dentro del panel: en este proyecto la cápsula discontinua se queda como hueco, con su bocadillo.
- Rediseñar la pantalla de login: se queda como está, en `/admin/login`.

### Anti-objetivos
- Parecer un dashboard SaaS: tarjetas idénticas, iconos en cajitas o gráficos de plantilla.
- Guardar datos personales nuevos: ninguna IP en claro, y el feed solo lleva ciudad o país.
- Romper el panel viejo: todo lo que hoy funciona sigue accesible.

---

## 2. Decisiones del usuario (23-11-2026)

| Tema | Decisión |
|---|---|
| Teclas de secciones no construidas | Visibles pero **bloqueadas ("soon")**, con un enlace pequeño al panel viejo para lo urgente |
| Módulos de home que dependen de otros proyectos | **To-do** como lista propia y sencilla. **"next plan" se oculta** hasta que exista el calendario y su hueco lo ocupa **"right now"** (en qué parte de la web está la gente ahora) |
| Redes | **Automáticas donde sea gratis** (Discord, Bluesky y YouTube o Twitch con claves gratuitas). **X y Fansly a mano.** Todo con historial diario |
| Ejecución | Plan ejecutado con subagentes **Sonnet** (nunca Opus), **máximo 2 a la vez** |

---

## 3. Rutas y estructura

| URL | Qué es |
|---|---|
| `/admin` | Consola, tecla **home** |
| `/admin/stats` | Consola, tecla **stats** |
| `/admin/login` | Login actual, sin cambios visuales |
| `/admin/classic/*` | **Panel viejo** completo, movido aquí (overview, codes, raffles, users, audit, settings, fansly…) |

- El panel viejo pasa de `app/(legacy)/admin/**` a `/admin/classic/**`. Sus enlaces internos se actualizan: los de `AdminSidebar` y cualquier `href` o `router.push` que empiece por `/admin/`.
- La consola vive en un grupo de rutas propio, por ejemplo `app/(console)/admin/`, con su propio layout. Ese layout **no** envuelve `/admin/login`: el login lleva su pantalla sin el cromo de la consola.
- `proxy.ts` ya protege todo `/admin/**` salvo `/admin/login`. Solo gana las redirecciones de URLs viejas (§10.1).
- Las teclas bloqueadas llevan un candado pequeño y "soon". Al pulsarlas, la tecla se hunde, sale un toast ("rewards gets its own room soon ♡") y un enlace "open the old room" lleva a la página equivalente de `/admin/classic`:

| Tecla | Página vieja equivalente |
|---|---|
| rewards | codes |
| raffles | raffles |
| accounts | users |
| commissions | ninguna: sin enlace |
| calendar | ninguna: sin enlace |
| security | settings |
| crew & alerts | users |

  Además, en la barra superior hay un enlace discreto "old room" a `/admin/classic`.
- Quién puede entrar: lo mismo que hoy (root, `admin` u `owner`). Las acciones mantienen los permisos que ya tienen sus APIs.

---

## 4. Anatomía y comportamiento

Fiel a los tableros. Lo que no está en esta sección se copia del mockup. El orden de verdad es este: mockup > este documento > `reokiy-design`.

### 4.1 Barra superior
- **Logo** "reokiy · broadcast" (en el móvil, "reokiy").
- **ON AIR**: refleja y cambia el directo de Fansly con las acciones existentes `start` y `end` de `/api/admin/fansly`.
  - Al encenderlo, pide confirmación en línea, no en un modal: "go live and tell the fans?" con los botones sí y no.
  - Al confirmar, el bocadillo dice a cuántos fans avisó, con los resultados de canal que devuelve la API.
- **Estado**:
  - "all quiet" con LED verde;
  - "under attack" con LED rojo parpadeante (ver 4.6);
  - "maintenance" con LED ámbar cuando el modo mantenimiento está activo.
- **Foto o inicial** del usuario conectado (de `/api/admin/me`). Al pulsarla, menú con "account" (`/admin/classic/account`), "old room" y "log out".

### 4.2 Pantalla de pared (home)
- Mapa a todo el ancho; abajo a la izquierda, el número grande con su etiqueta; los botones de vista; a la derecha, el feed.
- **Vistas**:

  | Vista | Número grande | Puntos |
  |---|---|---|
  | live | personas aquí ahora | presencia por ciudad |
  | today | visitas hoy | ciudades de hoy |
  | 30d | visitas en 30 días | ciudades en 30 días |
  | codes | códigos canjeados hoy | ciudades de los canjes de hoy |
  | new faces | visitantes nuevos en 7 días | ciudades de los visitantes nuevos |
  | threats | amenazas en 24 h | origen de cada amenaza, en rojo |

  La línea "kick" encima del mapa resume la vista, por ejemplo "today · 41 countries".
- **Países iluminados**: los que tienen al menos un punto en la vista actual. Al cambiar de vista, el cambio es una transición suave de opacidad.
- **Puntos**:
  - tres tamaños según la cantidad (`s1`, `s2`, `s3`, por terciles de la vista);
  - un anillo que late;
  - etiqueta al pasar el ratón o al tocar, por ejemplo "tokyo · 212";
  - en la vista live, cada llegada nueva **cae** sobre el mapa.
- **Feed**: los últimos eventos en orden cronológico; el más nuevo entra desde abajo. Ver los tipos en 6.4.
- **Bocadillo de Airi**: una frase por vista, generada con plantillas a partir de los datos, por ejemplo "41 countries today. mexico is obsessed with you ♡". Se cambia al cambiar de vista, al encender ON AIR o al saltar una alarma. El copy va en inglés y en minúsculas, sin rayas.

### 4.3 Consola (deck) de home
- La fila de LEDs en cadena y las teclas. Las teclas activas son home y stats.
- **Módulos**, de izquierda a derecha:
  1. **raffles**
     - La cúpula con cápsulas se agita al tocarla.
     - Total de entradas en los sorteos activos.
     - Hasta 2 tickets con los sorteos activos: título, entradas y tiempo restante si tiene fecha de fin.
     - Cada ticket enlaza a `/admin/classic/raffles`.
     - Sin sorteos activos: "no raffles running" y un enlace para crear uno en el panel viejo.
  2. **codes**
     - Ticket "redeemed ♡ today" que se imprime línea a línea: código, país y hora.
     - Contador "+N today".
     - Vacío: "nothing redeemed yet today".
  3. **your people**
     - Una ficha por plataforma configurada: número y variación frente a hace 30 días.
     - Las manuales con el dato de hace más de 7 días salen como "update me" y enlazan a stats.
     - Si una cifra sube mientras se mira, rebota.
  4. **right now**: en qué secciones de la web está la gente ahora, por ejemplo "3 on music · 2 on avatars · 1 on links", sacado de la presencia. Si no hay nadie: "nobody's here right now. go post something ♡".
  5. **to do**: la lista propia (6.5).
     - Se marca o desmarca con un clic, con efecto de cinta.
     - Hay un campo para añadir una tarea y otra forma de borrar una.
     - Contador "N left".

### 4.4 Stats (`/admin/stats`)
- **Pantalla de pared, a la izquierda**:
  - gráfico de la web con métrica **visits / people / codes** y rango **7d / 30d / 90d**;
  - total y variación frente al periodo anterior del mismo tamaño;
  - al pasar el ratón, el valor del día.
- **Pantalla de pared, a la derecha**:
  - crecimiento de seguidores este año, una línea por plataforma;
  - cada línea se normaliza a su primer valor del año, o a su primer dato si es posterior;
  - leyenda que oculta o muestra plataformas;
  - total "+N followers" del año.
- **Módulos de la consola**:
  1. **needs your numbers**: una entrada por cada plataforma manual (X y Fansly), con el último valor y su fecha. Al guardar sale un toast y el gráfico se actualiza. El contador indica cuántas llevan más de 7 días sin actualizar.
  2. **where they come from**: barras por fuente (x, discord, fansly, bluesky, google, direct, other) en el rango elegido.
  3. **most looked at**: barras por **sección** de la web pública (home, avatars, journey, collabs, stats, commissions, raffles, music, links) en el rango elegido.

### 4.5 Móvil (< 768 px)
- Se sigue `Mobile-home.dc.html`:
  - pantalla de pared arriba, con el mapa de móvil, el número grande, dos líneas de feed y las vistas en una fila;
  - teclas en una fila con scroll horizontal;
  - módulos apilados;
  - sin perspectiva en la consola.
- Stats en el móvil: los gráficos se apilan, primero el de la web y luego el de redes, y después los módulos.
- Nunca hay scroll horizontal de la página.

### 4.6 Alarma
- **"under attack"** está activo cuando:
  - el modo ataque está encendido (`settings.attackMode`), **o**
  - hay **20 o más eventos `threat` en los últimos 10 minutos**.
- En alarma:
  - la barra superior pasa a rojo y la pantalla de pared tiembla una vez y se tiñe de rojo, como en `Home-alarm.dc.html`;
  - se cambia sola a la vista threats;
  - el bocadillo lo cuenta;
  - aparece un contador de amenazas en los últimos 10 minutos;
  - hay dos botones:
    - **attack mode on/off**, con `PATCH` de settings como hoy;
    - **false alarm**, que silencia la alarma por umbral hasta que pasen 10 minutos sin superarlo (solo en ese navegador; el modo ataque manual no se puede silenciar así).

### 4.7 Movimiento
Capa "juice" del mockup:
- las teclas, chips y botones suben o giran al pasar el ratón y se hunden al pulsar (`--back`);
- los toggles rebotan;
- los LEDs se encienden en cadena;
- Airi flota y el bocadillo entra con rebote;
- hay un barrido de luz sobre la pantalla de pared;
- los gráficos se dibujan al entrar;
- el ticket se imprime línea a línea.

Con `prefers-reduced-motion`, todo queda quieto y los cambios son instantáneos.

### 4.8 Actualización
- Home pide `GET /api/admin/console/home` **cada 5 s** mientras la pestaña está visible, y para cuando está oculta.
- Stats se pide al entrar y al cambiar el rango.
- Lo nuevo se anima comparándolo con la respuesta anterior: un evento nuevo en el feed, una línea nueva en el ticket, un número que sube.

---

## 5. El mapa

- Se **hornea** con `scripts/bake-map.mjs`, que sale del prototipo `.superpowers/bakemap.mjs` y usa d3-geo, topojson-client y world-atlas `countries-50m.json`. Genera dos SVG en `public/admin/`:
  - `map-desk.svg` de 1396 × 440;
  - `map-phone.svg` de 366 × 200.
- Cambio respecto al prototipo: los puntos se agrupan **por país**, con un `<path data-cc="<ISO alfa-2>">` por país. Así, en tiempo de ejecución se ilumina un país poniéndole una clase. La graticule y la costa (esta solo en escritorio) se mantienen.
- El script exporta también los parámetros de la proyección de cada mapa (`scale` y `translate`) a `app/(console)/admin/lib/map-proj.json`. El cliente proyecta lat/lon con `geoNaturalEarth1()` de d3-geo y esos parámetros, así que cada ciudad cae **exacta**.
- Los SVG se insertan en línea (fetch y `innerHTML` una sola vez, o importados como texto) para poder poner clases a los países. **Tamaño máximo: 250 KB gzip el de escritorio.** Si se pasa, se aumenta el espaciado entre puntos.
- Ids de país: world-atlas usa números ISO; el script los traduce a alfa-2 para casar con `x-vercel-ip-country`.

---

## 6. Datos

> ⚠️ `.env.local` apunta a la **Redis de producción**. Todo desarrollo y verificación que escriba datos se hace en **modo fichero**, con `UPSTASH_REDIS_REST_*` y `KV_REST_API_*` vacíos al lanzar `next dev`. Nunca se escribe en producción desde local.

Todo funciona en los dos modos de almacenamiento: Redis (Upstash) en producción y ficheros en `data/` en local, como el resto del proyecto.

### 6.1 Sesiones fiables (tracking)
- **Visitante**: cookie `rk_vid` (httpOnly, 1 año, `sameSite=lax`). Si existe la cookie vieja `visitor_session`, se reutiliza su valor. Solo se pone para no-bots.
- **Sesión**: id generado en el cliente y guardado en `sessionStorage`. Caduca tras **30 minutos sin actividad**, y entonces se genera otro. Cada visita guarda `visitorId` y `sessionId` por separado. Hoy son el mismo valor y por eso "sesiones" significaba "visitantes".
- **Visita**: un `pageview` solo se envía si la página está visible (no cuenta el prerender) y una sola vez por sesión y ruta.
- **Secciones**: el beacon informa de cada sección pública vista (IntersectionObserver sobre los ids de §4.4, una vez por sesión y sección) con `type: 'section'`. El heartbeat incluye la sección actual, para el módulo "right now".
- **Bots**: no cuentan en ningún agregado si `detectBot` da `definite` o `likely`.
- **Fuente**: el `referrer` se clasifica por host en x, discord, fansly, bluesky, google o other; sin referrer es direct.
- Se mantienen la lista de visitas actual (`reokiy:visits`, para el panel viejo) y `pseudonymizeIp`.

### 6.2 Agregados diarios (nuevo)
Las visitas en bruto solo guardan 10 000 entradas, así que las estadísticas de 30 y 90 días salen de **agregados por día (Europe/Madrid)**, sin datos personales:

| Clave (Redis) | Tipo | Contenido |
|---|---|---|
| `reokiy:d:<YYYY-MM-DD>` | hash | `visits`, `sessions`, `codes`, `raffleEntries`, `newVisitors` |
| `reokiy:du:<date>` | HyperLogLog | `visitorId` para contar **people** (personas únicas) |
| `reokiy:dc:<date>` | hash | `cc` → visitas por país |
| `reokiy:dcity:<date>` | hash | `cc\|city\|lat\|lon` → visitas por ciudad |
| `reokiy:dnew:<date>` | hash | `cc\|city\|lat\|lon` → visitantes nuevos por ciudad |
| `reokiy:dsrc:<date>` | hash | fuente → sesiones |
| `reokiy:dsec:<date>` | hash | sección → vistas |

- Caducan a los 400 días.
- En modo fichero van todos en `data/days.json`; la HyperLogLog pasa a ser un array de visitorIds de ese día.
- Se rellenan con un único módulo `app/lib/daily.ts` (`recordVisit`, `recordSection`, `recordCode`, `recordRaffleEntry` y lecturas por rango).
- **Arranque**: la primera vez que se pide un rango y faltan días, se reconstruyen desde las visitas en bruto disponibles. Se marca con `reokiy:d:backfilled` para no repetirlo. Así los gráficos no salen vacíos el primer día.

### 6.3 Seguidores
- Módulo `app/lib/socials.ts`. Historial por plataforma: hash `reokiy:social:<platform>` con fecha → número. Sin caducidad, porque es pequeño. En modo fichero va en `data/socials.json`.

| Plataforma | Fuente | Configuración |
|---|---|---|
| discord | `GET https://discord.com/api/v10/invites/CSxbWqjsaC?with_counts=true` → `approximate_member_count` | Sin clave |
| bluesky | `GET https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=reokiy.bsky.social` → `followersCount` | Sin clave |
| youtube | YouTube Data API v3 `channels?part=statistics` → `subscriberCount` | `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID`; se omite si faltan |
| twitch | Helix, token de aplicación | `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `TWITCH_LOGIN`. **El constructor comprueba primero que el total de seguidores se obtiene con token de aplicación.** Si no, Twitch pasa a manual |
| x | Manual | Entrada en stats |
| fansly | Manual | Entrada en stats |

- Las plataformas sin configurar no aparecen.
- **Captura diaria**:
  - cron de Vercel (`vercel.json`, una vez al día; vale en el plan Hobby) que llama a `GET /api/cron/socials`, protegido con `CRON_SECRET`;
  - además, al abrir stats, si la última captura automática tiene más de 6 horas.
- Un fallo de una plataforma no rompe las demás: se guarda el último valor bueno y la ficha muestra la fecha.

### 6.4 Feed de eventos (nuevo)
- Módulo `app/lib/events.ts`. Lista Redis `reokiy:events` (`LPUSH`, recortada a 2000). Se descartan al leer los de más de 7 días. En modo fichero va en `data/events.json`.
- Forma: `{ id, ts, kind, text, obj?, cc?, city?, lat?, lon? }`. Nunca lleva IP; el país y la ciudad salen de las cabeceras de Vercel.

| kind | Quién lo escribe | Texto de ejemplo |
|---|---|---|
| `visit` | tracking, solo en la **primera visita de un visitante nuevo** | "new visitor · berlin, de · came from **x**" |
| `code` | `/api/redeem` al canjear con éxito | "someone redeemed **SPOOKY25** · tokyo, jp" |
| `raffle` | entrada a sorteo con éxito | "**@lunaa** entered **summer outfit set** · cdmx, mx" |
| `threat` | bloqueo de login (`login.locked`), un 429 del modo ataque (**como mucho uno por IP pseudonimizada cada 10 min**) y una ráfaga de bots (10 o más visitas bot de la misma IP pseudonimizada en 1 min) | "**code guessing** blocked · amsterdam, nl" |
| `live` | ON AIR encendido o apagado | "you went **live** on fansly" |

- Escribir un evento **nunca** hace fallar la petición que lo origina (fire-and-forget con `catch`).
- `kind: 'code'` también suma al agregado diario `codes`; `raffle` suma a `raffleEntries`.

### 6.5 To-do
- Clave `reokiy:todo`, una lista `{ id, label (≤ 80), done, createdAt }`. Máximo 30 elementos; las completadas se purgan a los 7 días. En modo fichero va en `data/todo.json`.
- Es compartida por todo el equipo con acceso al panel.

---

## 7. APIs nuevas

Todas comprueban la sesión con `getSession` (sesión válida y sin `setup`), igual que las de `/api/admin/*`. Las que escriben responden `400` con JSON de error ante una entrada inválida.

| Ruta | Método | Devuelve o hace |
|---|---|---|
| `/api/admin/console/home` | GET | Todo lo de home en una respuesta: datos de cada vista del mapa (puntos ya agregados por ciudad, países con datos, número grande y kick), últimos 30 eventos, módulos (raffles, códigos de hoy, redes, right now, to-do), estado (quiet, attack o maintenance, más el contador de amenazas) y directo |
| `/api/admin/console/stats?range=7d\|30d\|90d` | GET | Series diarias de visits, people y codes del rango y del anterior; fuentes; secciones; series de redes del año; plataformas manuales con su último dato |
| `/api/admin/console/socials` | POST `{ platform, count }` | Guarda un dato manual (solo x y fansly, entero 0–100 000 000) con la fecha de hoy |
| `/api/admin/console/todo` | POST `{ label }` · PATCH `{ id, done }` · DELETE `{ id }` | Gestiona el to-do |
| `/api/cron/socials` | GET | Captura automática; exige `Authorization: Bearer ${CRON_SECRET}` |

---

## 8. Restricciones

- **Stack**: Next.js 16 App Router, React 19 y TypeScript. **Sin librerías nuevas**, salvo `world-atlas` como dependencia de desarrollo para el horneado; d3-geo y topojson-client ya están.
- **CSS**: se porta `console.css` a `app/(console)/admin/console.css`, **con todo bajo una clase raíz `.console`** para no chocar con el panel viejo ni con la web. Tokens de `reokiy-design`; fuentes Gabarito y Onest con `next/font`.
- **Animación**: CSS, WAAPI y rAF. Sin librerías.
- **Copy**: en inglés, en minúsculas y sin rayas (—).
- **Privacidad**: sin IP en claro en ningún almacén nuevo; el feed y los agregados solo guardan país y ciudad. Se respeta `RETENTION_DAYS` para las visitas en bruto.
- **Rendimiento**:
  - home carga y muestra el mapa en menos de 2 s en un escritorio normal;
  - el sondeo de 5 s se detiene con la pestaña oculta;
  - `/api/admin/console/home` responde en menos de 500 ms con Redis.
- **Accesibilidad**:
  - teclas y botones usables con teclado;
  - foco visible con `:focus-visible`;
  - el mapa tiene `aria-label` con el resumen de la vista;
  - los gráficos llevan `role="img"` con una descripción.
- **Pruebas**: el proyecto no usa batería de tests (convención del usuario). Se verifica así:
  - `npx tsc --noEmit`;
  - `npm run build`;
  - comprobaciones en el navegador en **modo fichero**: escritorio 1440 × 900, móvil 390 × 844, temas, alarma (forzando eventos `threat`) y `prefers-reduced-motion`.
- **Commits**: uno por tarea terminada.

---

## 9. Enfoques considerados

| Tema | Opciones | Elegida y por qué |
|---|---|---|
| Datos de 30 y 90 días | (a) Subir el límite de la lista de visitas · (b) **Agregados diarios** · (c) Servicio de analítica externo | **(b)**: barato en Redis, sin datos personales, rápido de leer. (a) crece sin fin y (c) saca datos fuera |
| Tiempo real | (a) Reutilizar el SSE existente · (b) **Sondeo cada 5 s** | **(b)**: más simple, funciona igual en Vercel y en local, y para con la pestaña oculta |
| Países iluminados | (a) Hornear un SVG por vista · (b) **Un path por país y clase en tiempo de ejecución** | **(b)**: un solo recurso y cualquier combinación de países |
| Panel viejo | (a) Borrarlo · (b) **Moverlo a `/admin/classic`** | **(b)**: nada se pierde hasta que cada proyecto lo sustituya |

---

## 10. Aclaraciones tras la revisión de constructor

Son decisiones mías (Claude), y el usuario puede corregirlas:

1. **URLs viejas**
   - `proxy.ts` redirige con 308 cada `/admin/<x>` del panel viejo a `/admin/classic/<x>` (codes, raffles, users, audit, settings, fansly, account, geography, live, sessions, traffic).
   - El overview viejo pasa a `/admin/classic`.
   - Live, geography, sessions y traffic siguen accesibles desde la barra lateral del panel viejo.
   - El destino del login no cambia (`/admin`).
2. **Presencia e ids**
   - La presencia se indexa por **`visitorId`**: varias pestañas de la misma persona cuentan como una.
   - El registro de visita gana el campo `visitorId`; `sessionId` pasa a significar la sesión real.
   - `updateVisitDuration` sigue yendo por `sessionId`.
   - No se migran datos guardados: los registros viejos no tienen `visitorId`, y se usa `sessionId` en su lugar.
   - Las páginas del panel viejo siguen funcionando, porque leen los mismos campos.
3. **Geo en los eventos**
   - Un helper `geoFromHeaders(headers)` en `app/lib/geo.ts`, extraído de tracking, se usa en redeem, en la entrada a sorteos, en auth y en tracking.
   - Los 429 del modo ataque ocurren en los route handlers (`attackRateLimit`), no en el proxy; ahí se escribe el evento.
   - Los contadores de "uno por IP cada 10 min" y de "ráfaga de bots" usan `app/lib/ratelimit.ts`, que ya tiene modo Redis y modo memoria.
4. **Zona horaria**: "hoy" y las claves diarias usan el día de **Europe/Madrid**, no UTC. Los 24 h, 7 d y 10 min son ventanas móviles.
5. **Origen de cada vista del mapa**
   - **today, 30d y new faces** salen de los agregados diarios. La suma de 30 días se cachea en memoria 60 s.
   - **codes y threats** salen de la lista de eventos, ampliada a **2000** entradas.
   - **live** sale de la presencia.
6. **Backfill**
   - Solo rellena `visits`, países y ciudades.
   - `people`, `sessions`, `newVisitors`, fuentes y secciones empiezan a contar desde el lanzamiento.
   - El gráfico marca esos días como "no data yet" en vez de un cero.
7. **ON AIR**: el estado se lee con `GET /api/admin/fansly`, y el botón requiere el mismo permiso que esa API hoy.
8. **Secciones**: los nueve ids de §4.4 existen como `<section id>` en `app/(site)/components/`. El observer se ignora en `/admin`.
9. **"false alarm"**: se guarda en `localStorage`, por navegador. Basta para este proyecto.

## 11. Lo que queda al constructor
- Cómo partir los componentes de cliente y en qué orden se monta cada módulo.
- Las plantillas exactas del bocadillo de Airi y de la línea kick, en el tono del mockup.
- La forma interna de los ficheros de modo local.
- Cómo se calculan los terciles de tamaño de los puntos.
- Si los SVG del mapa se cargan con fetch o se importan como texto.
