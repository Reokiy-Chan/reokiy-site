# Catálogo de gags, poses y animaciones de la mascota

Inventario cruzado entre `director.ts` (tipo `Pose`, `PLACES`, `ROUTES`), `life.ts` (`builders`), `stage.ts`, `clips.ts`, los componentes de `app/(site)`, `app/(commissions)`, `app/(door)`, `app/(console)` y el panel `/lab/anim`.

- **Panel (nuevo)**: `/lab/anim` > Lugares es ahora UN árbol por sección de la web (Inicio > Hero, Family, Journey, Collabs, Stats, Commissions, Raffles, Music, Links; y Otras páginas y escenas). Cada sección junta sus poses y sus gags/momentos, con estado (✓ clip · ◐ solo encuadre / a medias · ○ falta · ◌ solo DOM), ▶ para probar, guion de cada gag, buscador, filtro «sin animación», barras de progreso y «Exportar faltantes» (markdown). Código: `app/(lab)/lab/anim/Lugares.tsx` (UI) y `catalog.ts` (datos). Datos de entrada: `PLACES`/`FOREGROUND` (`director.ts`), `GAGS` (`gags.ts`) y los actos de `lib/sections/*.ts`.
- **Si cambias la web**: `ACT_POSE` en `catalog.ts` es una COPIA de `POSES` en `lib/stageKit.ts` (id del acto -> pose). Un acto nuevo en una sección debe añadirse a la lista de su sección en `catalog.ts` (y a `ACT_POSE` si usa una pose distinta de `idle`).
- **Tipos**: *pose procedural* = pose en código (`life.ts`, 52 en total, todas con builder); *clip grabado* = mocap de `public/anim/ready/*.json` asignado a una pose desde Lugares (`slots.json`); *gag DOM/CSS* = animación de la página sin pose 3D (o con la mascota de relleno).
- **Panel**: «Poses» = aparece en Lugares > Poses; «Gags» = aparece en Lugares > Gags (▶ = se dispara desde el panel; manual = indica cómo).
- Las tarjetas de grabación de mocap de cada pose siguen en `docs/mocap/cartas/` (índice en `docs/mocap/README.md`).

## 1. Poses (las 52 de `Pose`): dónde se usan

Todas estaban ya en `PLACES` salvo los huecos de más abajo, que se han añadido. Una pose compartida por dos lugares comparte slot (misma variación en ambos).

| Pose(s) | Lugar (id en `PLACES`) | Disparador | Tipo | Panel |
|---|---|---|---|---|
| `idle` | Reposo | Nada que hacer; vuelta tras cada acto | procedural | Poses |
| `leanIn` `tapGlass` `pressGlass` `waveGlass` | Alerta +18 (`age`) | Tras pulsar «sí»: se apoya en el cristal (3 variantes) | procedural | Poses + Gags |
| `holdSign` `leanSign` | Hero / Alerta +18 | Cartel de la alerta (2 variantes), 404 encontrada | procedural | Poses |
| `boopBack` `stareTry` `sitLogo` | Pantalla de carga (`loader`) | Carga: 4 disposiciones; boop al 100 % | procedural | Poses (**añadidas** `stareTry` y `sitLogo`) |
| `runSkid` `dropSquash` `rideIn` `outOfBreath` `walkOff` `yawnArrive` | Llegadas y viajes (`arrive`) | Entra/sale de Commissions, Raffles, Links | procedural | Poses + Gags |
| `waveHero` `rubHead` `flail` | Hero | Caída inicial, variante rubHead | procedural | Poses + Gags |
| `reachRow` `plugCord` `paperPlane` `footFlick` `cheekyCover` `blush` `holdCup` `backAlready` `sitWave` | Links | Hover de fila, entrega, volver, fin de lista | procedural | Poses + Gags |
| `sleepTurntable` | Música | Se duerme en el plato hasta el primer play | procedural | Poses + Gags |
| `takeTag` `readTag` `ladderDown` `countCash` `slamDrawer` `staple` `dozeCounter` | Commissions (home) | Tienda abierta/cerrada, elegir tarifa, enviar | procedural | Poses + Gags |
| `crank` `kickCrank` `catchCapsule` `openCapsule` `magnifier` `digDome` `rollAway` | Raffles | Máquina, ganar, comprobar | procedural | Poses + Gags |
| `knockScreen` `hangNav` `dropFall` | Gags (`gags`) | Idle knock, columpio del menú, menú de perfil | procedural (twin) | Poses + Gags |
| `fishHold` `fishWind` `fishCast` `fishReel` `throwWind` `throwIt` | Sala de cuenta atrás | Eventos aleatorios de su sombra | procedural | Poses + Gags |
| 18 poses | Web de commissions `/c` | Ver tabla 3 | procedural | Poses (**añadidas** `takeTag` `footFlick` `openCapsule` `plugCord`) |
| `countCash` `dozeCounter` `leanSign` `readTag` `staple` | `/c/tos` | Una por sección | procedural | Poses |
| `magnifier` `digDome` `holdSign` | 404 | Busca, cava, cartel | procedural | Poses + Gags |
| `blush` `crank` `readTag` `slamDrawer` `staple` `waveHero` | Login admin | Estado del formulario | procedural | Poses + Gags |
| `hangNav` `leanIn` `reachRow` | Menú de perfil | Abrir el menú (la gemela cuelga) | procedural (twin) | Poses + Gags |
| `magnifier` `leanIn` `boopBack` `waveHero` `idle` | Popup de canje (`redeem`, **nuevo**) | Reacciones de cada minijuego (su gemela) | procedural (twin) | Poses + Gags |
| `idle` `flail` `dozeCounter` `staple` `openCapsule` `waveHero` | Consola de admin (`console`, **nuevo**) | Modo ataque/mantenimiento y actos cortos | procedural | Poses + Gags |

Cualquier pose puede llevar además un **clip grabado** (Lugares > Poses > «+ variación»): se superpone a la pose procedural y puede reencuadrar la cámara. Nada se sustituye por defecto: sin variación, suena la pose de código.

### Huecos de `PLACES` que se han cerrado

| Antes | Ahora |
|---|---|
| `loader` sólo `boopBack` | + `stareTry`, `sitLogo` (el loader las usa: `Loader.tsx`) |
| `c` sin `takeTag`, `footFlick`, `openCapsule`, `plugCord` | añadidas (cortina del pedido, patada, entrega, FAQ de Discord) |
| sin lugar para el popup de canje | `redeem` (gemela con 4 poses) |
| sin lugar para la consola de admin | `console` (reposo por modo + actos) |
| `countdown` con ruta `/` (mostraba la home) | ruta `/?end=36000` (la sala de cuenta atrás, sólo dev) y entrada nueva en `ROUTES` |

## 2. Gags (no son una simple pose)

Fuente: `app/(site)/mascot/gags.ts`. Tipo: P = pose procedural, D = gag DOM/CSS, P+D = ambos.

| Gag | Dónde / sección | Disparador | Pose / animación | Tipo | Panel |
|---|---|---|---|---|---|
| Idle knock «¿sigues ahí?» | Home (cualquier sección) | 9 s sin actividad (desktop, sin popups ni viaje) | `knockScreen` en la **gemela** + temblor de `main` | P+D | Gags ▶ |
| Columpio del menú | Home, entrar en `#collabs` | Una vez al hacer scroll hasta Collabs | `hangNav` → `dropFall`; el nav se dobla (WAAPI) | P+D | Gags ▶ |
| Menú de perfil cuelga y tira | Home, avatar del nav | Abrir el menú de perfil | `hangNav` (gemela) mientras esté abierto | P+D | Gags (manual: requiere sesión) |
| Llegadas y salidas de sección | Commissions, Raffles, Links | Sección medio visible / al salir | `HOLD` en `useArrival.ts` (3 variantes) | P | Gags (manual: scroll) |
| Viaje entre secciones | Toda la home | Cambio de hueco | Vuelo en arco (`travel.ts`), no es una pose | D | Gags (manual) |
| Loader: boop y salida hacia arriba | Carga de la home | 100 % de la barra | `boopBack` + el contenedor sale disparado | P+D | Gags (manual: ↻) |
| Alerta +18 (cristal, flick, «launch her») | Primera visita / cookie 30 min | Carga; tras «sí» | `leanIn`, `tapGlass`/`pressGlass`/`waveGlass`, `flail` al lanzarla | P+D | Gags (manual: ↻ con «alerta +18») |
| Hero: cae, rebota, juega con las letras | Home tras la carga | Una vez | `rubHead`/`waveHero`/`flail` + muelles de las letras (DOM) | P+D | Gags (manual: ↻) |
| Links: alcanza, entrega, vuelve | Links | Hover, clic, volver a la pestaña, fin de lista | ver tabla 1 | P | Gags (manual) |
| Música: duerme y vuela el disco | Música | 50 % visible sin play previo | `sleepTurntable` + disco volando (DOM) | P+D | Gags (manual) |
| **BONK** de Collabs | Collabs | Scroll > 94 % de la sección | Mascota de relleno + amigo que cae (DOM/CSS) | D | Gags ▶ |
| **Stats: pataleta y lanza el número** | Stats, paso 2 (Twitch −4 %) | Scroll a mitad del paso, una vez | Mascota de relleno, bloquea scroll ≤ 12 s | D | Gags ▶ |
| **Campanilla de Commissions** | Commissions | 5 clics en la campana | Campana vuela, le cae en la cabeza | D | Gags ▶ |
| **Journey: save corrupto** | Journey | Elegir «SAVE CORRUPTED» | Glitch + golpe a la pantalla (DOM) | D | Gags ▶ |
| **Raffles: sacude la máquina** | Popup de Raffles | Cada 3.ª vuelta de la manivela | Máquina tiembla, cápsulas por el suelo (DOM) | D | Gags (manual) |
| Raffles: manivela, atrapa, abre | Raffles | Girar/ganar/comprobar | `crank`/`kickCrank`/`catchCapsule`/`openCapsule`/`magnifier`/`digDome`/`rollAway` | P | Gags (manual) |
| Commissions: mostrador, escalera, caja | Commissions | Tienda/tarifa/enviar | `takeTag`…`dozeCounter` | P | Gags (manual) |
| **404: cava el camino a casa** | `/no-existe-esta-pagina` | Clic en el agujero | `magnifier` → `digDome` → `holdSign`, tierra volando | P+D | Gags ▶ |
| Cuenta atrás: toca el marco | `/?end=…` | 9 s sin actividad | `knockScreen` (su sombra) + temblor | P+D | Gags ▶ |
| Cuenta atrás: se duerme | `/?end=…` | 30 s sin actividad / «sleep» | `dozeCounter`, zzz; al volver `flail` + hop | P+D | Gags ▶ |
| Cuenta atrás: lanza una pelota | `/?end=…` | Evento aleatorio / «catch» | `throwWind` → `throwIt` | P+D | Gags ▶ |
| Cuenta atrás: pesca la pelota | `/?end=…` | Evento aleatorio / «fish» | `fishHold`/`fishWind`/`fishCast`/`fishReel` + caña | P+D | Gags ▶ |
| Cuenta atrás: la banda | `/?end=…` | «crew» o 4 clics del botón de luz | Sombras con `stareTry`/`holdCup`/`waveGlass`/`idle`/`outOfBreath` | P+D | Gags ▶ |
| Cuenta atrás: «boo», «open», «please», «time» | `/?end=…` | Escribir la palabra | `flail`, puerta, asoma la hora | P+D | Gags ▶ (boo, open, please) |
| Cuenta atrás: Konami (fiesta) | `/?end=…` | ↑↑↓↓←→←→BA | `waveHero` en todas + confeti | P+D | Gags ▶ |
| Cuenta atrás: «ball», «reokiy», «love» | `/?end=…` | Escribir la palabra | Pelotas, letras rebotan, caricias | D | Gags ▶ (ball) |
| Cuenta atrás: cero y puerta | `/?end=…` | Llega a 0 | `waveHero` luego `runSkid` en todas | P+D | Gags ▶ |
| Cuenta atrás: luna, póster, reloj, cometa, headpats | `/?end=…` | Clics (luna 5.ª, 6 pinchazos), caricias | `blush` en la sombra; resto DOM/CSS | D | Gags (manual) |
| Popup de canje: su gemela | Home, popup de canje ≥ 1100 px | Cada reacción del minijuego | `magnifier`/`leanIn`/`boopBack`/`waveHero` | P+D | Gags (manual) |
| Web de commissions `/c` | `/c`, `/c/tos` | Scroll, hover, pedido | 22 poses | P | Gags (manual) |
| Login de admin | `/admin/login` | Estados del formulario | `readTag`/`slamDrawer`/`crank`/`waveHero`/`staple`/`blush` | P | Gags (manual) |
| Consola de admin | `/admin` | Modo + actos | `flail`/`dozeCounter`/`staple`/`openCapsule`/`waveHero` | P | Gags (manual: sesión) |

### Cómo se disparan desde el panel (sólo desarrollo)

Todo va por el `BroadcastChannel('animlab')`, que sólo existe si `process.env.NODE_ENV !== 'production'`:

| Mensaje | Quién lo escucha | Efecto |
|---|---|---|
| `{ gag: 'knock' }` | `RhythmBreakers.tsx` | Idle knock |
| `{ gag: 'navswing' }` | `RhythmBreakers.tsx` | Columpio del menú |
| `{ gag: 'cd:<palabra>' }` (`crew`, `boo`, `open`, `ball`, `fish`, `catch`, `sleep`, `love`, `please`, `time`, `reokiy`, `party`, `knock`, `door`) | `Countdown.tsx` | Los gags de la sala de cuenta atrás |
| `{ goto: 'id', at: 0..1 }` | `clips.ts` | Scroll a una sección (`at` = fracción de su largo, para los gags por scroll) |
| `{ click: 'selector', times, gap }` | `clips.ts` | Clic N veces en un elemento (campana, save corrupto, agujero del 404) |

El panel cambia de página si hace falta (p. ej. `/?end=36000` para la cuenta atrás) y espera ~5 s a que cargue antes de enviar.

## 3. Sin cablear desde el panel (y por qué)

- **Menú de perfil, consola de admin**: necesitan sesión (Discord / admin); la vista previa no la tiene.
- **Popup de canje y shake de la máquina de Raffles**: dependen de abrir un popup y de un contador de vueltas con estado interno; sin API expuesta, habría que tocar `RedeemPopup`/`CapsuleMachine`.
- **Loader, alerta +18, hero, llegadas, viaje**: ocurren una vez al cargar o dependen del scroll; se ven con ↻ Recargar o haciendo scroll.
- **Luna, póster, reloj, cometa de la cuenta atrás, «love»/«reokiy»/«time»**: manejadores existen (`cd:love`, etc.) pero no tienen botón propio; luna/póster/reloj son clics sobre DOM.
- **Poses de redeem que sólo existen como DOM** (`hop`, `no`, `slump`, `bite`, `whistle`, `inhale`, `blow`, `gasp` DOM…): no son `Pose`; ver tabla de la guía de mocap («Redeem minigames»).
- **Páginas de `app/(lab)/lab/*`** (guide, studio, work, fourohfour, login, profile): son maquetas de diseño; sólo se documentan las versiones reales.

## 4. Documentación asociada

- Tarjetas de grabación por pose: `docs/mocap/cartas/` (ya recoge las 6 poses de la cuenta atrás, 404, perfil, admin, `/c` y redeem).
- Pasar de toma a animación: `docs/mocap/edicion-tutorial.md`.
- Las tarjetas de «Section gags» de esa guía (`headpatMelt`, `knockKnock`, `punchScreen`, `hangSwing`, `bonked`, `stompThrow`, `bellAnnoyed`, `shakeMachine`, `spinSplat`, `sitList`) son del sistema antiguo y **no existen** como `Pose`: sus equivalentes actuales son los gags DOM de arriba (BONK, Stats, campanilla, Journey, shake, etc.) y `knockScreen`/`hangNav`/`dropFall`.

## 5. Catálogo por sección de la web (generado de `app/(lab)/lab/anim/catalog.ts`)

Total: 52 poses y 180 gags/momentos (3 solo DOM). «▶» = se lanza desde el panel; «a mano» = ver la columna Cómo. Una animación se asigna a la **pose**: todos los gags que usan esa pose la comparten.

### Inicio

#### Toda la página: reposo, llegadas y viajes

Página `/` · Lo que hace en cualquier sección de la home: reposo, llegar a una sección, irse, «¿sigues ahí?» y el columpio del menú.

Poses: `idle` (Reposo), `runSkid` (Llega corriendo y derrapa), `dropSquash` (Cae y se aplasta), `rideIn` (Llega montada), `outOfBreath` (Sin aliento), `walkOff` (Se va andando), `yawnArrive` (Llega bostezando), `knockScreen` (Llama a la pantalla), `hangNav` (Colgada del menú), `dropFall` (Se suelta y cae)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Idle knock («¿sigues ahí?») | Cualquier sección de la home · 9 s sin tocar nada (desktop, sin popups ni viajes) | Se acerca a cámara y llama con los nudillos al cristal, ladeando la cabeza («¿sigues ahí?»). | `knockScreen` | ▶ |
| Columpio del menú | Home, al entrar en #collabs (una vez) · Scroll hasta Collabs; se aborta al hacer scroll/tocar | Colgada con las dos manos de una barra, se balancea y se suelta cayendo de pie. | `hangNav` `dropFall` | ▶ |
| Llegadas y salidas de sección | Commissions, Raffles, Links · Sección medio visible = llega (3 variantes por sección); al salir de pantalla, sale | Tres llegadas (corriendo y derrapa / cae y se aplasta / montada) + bostezo y sin aliento; salida andando. | `runSkid` `dropSquash` `rideIn` `outOfBreath` `walkOff` `yawnArrive` | a mano: Haz scroll por la home en la vista previa (si ya está en ese sitio, sal y vuelve a entrar). |
| Viaje entre secciones (vuelo en arco) | Toda la home · Al cambiar de hueco (slot) de mascota | Truco de DOM/CSS: no necesita animación de la mascota. | — | a mano: Geometría en travel.ts; se ve al hacer scroll. No es una pose. |

#### Hero (portada)

Página `/`

Poses: `waveHero` (Saluda contenta), `rubHead` (Se frota la cabeza), `sitLogo` (Sentada en el logo), `flail` (Aspavientos (susto)), `stareTry` (Mira fijamente), `holdSign` (Sujeta el cartel), `leanSign` (Apoyada en el cartel)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Hero: cae del cielo, rebota en las letras | Home, tras la carga · Una vez al entrar (variante A/B: se frota la cabeza y saluda) | Cae desde arriba con aspavientos, rebota, se frota la cabeza y saluda. | `rubHead` `waveHero` `flail` | a mano: Botón ↻ Recargar. Las letras del título son muelles en código. |
| El iris se cierra sobre ella: saluda | Scroll al salir del Hero (iris > 25 %) | Saludo amplio a cámara mientras se cierra el círculo. | `waveHero` | a mano: Baja despacio desde el Hero. |

#### Family (avatares)

Página `/` · La mascota 3D no actúa en esta sección: el iris del Hero se cierra sobre ella mientras suben las tiras de la familia (ver Hero).

#### Journey (marco de la puerta)

Página `/`

Poses: `flail` (Aspavientos (susto)), `cheekyCover` (Pícara: se tapa / silba), `leanIn` (Se asoma / se acerca), `runSkid` (Llega corriendo y derrapa), `dropSquash` (Cae y se aplasta), `reachRow` (Alarga el brazo / señala), `rubHead` (Se frota la cabeza), `stareTry` (Mira fijamente), `waveHero` (Saluda contenta), `blush` (Se sonroja), `holdCup` (Sujeta la taza), `footFlick` (Patadita), `dozeCounter` (Dormita apoyada)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Journey: 2022, la marca torcida, golpe al marco y foto rota | Home > Journey (tabla de crecimiento) · Scroll por el save de 2022 (o escribir «2022») | Aspavientos de frustración y se tapa pícara (2022). | `flail` `cheekyCover` | ▶ |
| Espera en el pasillo, asomándose | Journey recién llega a pantalla (antes de hacer scroll) | Asomada de lado por el marco, solo cabeza y hombro; mira hacia dentro y vuelve (loop corto). | `leanIn` | ▶ |
| Entra andando y se pega al marco, barbilla arriba | Primer save (2021), al empezar | Entra andando desde la izquierda, se gira de espaldas al marco, se estira y sube la barbilla. | `runSkid` | ▶ |
| Se sube al marco: más alta, se estira | Inicio de cada save desde el segundo | Pequeño paso adelante, se estira de puntillas y aguanta el estirón, orgullosa. | `dropSquash` | ▶ |
| Saca el lápiz de la oreja y marca su altura | Cada save normal, tras subirse | Saca el lápiz de detrás de la oreja y raya horizontal sobre su cabeza con la mano derecha. | `reachRow` | ▶ |
| Pega la foto del año junto a la raya (dos palmadas) | Cada save normal, tras la raya; también en el último | Pega una foto en la pared a la altura del hombro y le da dos palmaditas. | `reachRow` | ▶ |
| Reaparece… mal (glitch) | Save de 2022 (corrupto), al empezar | Aparece rígida en pose T, tiembla y se recoloca a tirones. | `flail` | ▶ |
| Raya torcida y golpe al marco | Save de 2022, a mitad | Dibuja una raya temblorosa, se enfada y golpea el marco con la palma. | `flail` | ▶ |
| Tacha la raya con rabia y rompe la foto | Save de 2022, al final | Tacha con fuerza (brazo grande), luego coge la foto y la rompe por la mitad. | `flail` | ▶ |
| Se estira y se da con el dintel | Último save («now»), al empezar | Se estira muy recta y se da en la cabeza con el dintel: encoge el cuello. | `rubHead` | ▶ |
| Frotándose la cabeza, raya en el propio marco | Último save, tras el golpe | Una mano en la cabeza, con la otra raya sobre el marco, por encima. | `reachRow` | ▶ |
| 2021: mira alrededor, perdida | Reposo del save 2021 | Mira a un lado y otro, brazos caídos, desorientada (loop). | `stareTry` | ▶ |
| 2022: silba disimulando | Reposo del save 2022 | Manos a la espalda, mira al techo silbando (loop). | `cheekyCover` | ▶ |
| 2023: se echa el pelo atrás, orgullosa | Reposo del save 2023 | Mano al pelo, lo lanza hacia atrás con un giro de cabeza (loop). | `waveHero` | ▶ |
| 1.000 seguidores: salta con los brazos arriba | Reposo del save «1,000 of you» | Salto pequeño con los dos brazos arriba, celebrando (loop). | `waveHero` | ▶ |
| La familia crece: señala la estantería | Reposo del save 2024 | Señala detrás de ella con el pulgar, sonríe a cámara (loop). | `reachRow` | ▶ |
| Saluda a alguien fuera de cuadro | Reposo del save 2025 | Saluda con la mano hacia un lado, fuera de cámara (loop). | `waveHero` | ▶ |
| Se gira hacia ti, sonrisa orgullosa | Reposo del último save | Se gira a cámara, manos juntas delante, pequeño balanceo (loop). | `waveHero` | ▶ |
| Vuelve a pegar el sticker de un manotazo | Clic en un logro (sticker) del panel | Palmada firme contra la pared a la altura del pecho. | `reachRow` | ▶ |
| Se encoge: «estate quieto, que estoy midiendo» | Clic en ella (1.º y 2.º toque) | Respingo rápido: hombros arriba, cierra los ojos, vuelve. | `flail` | ▶ |
| Hincha los mofletes y mira mal | Clic en ella (3.º y 4.º toque) | Mofletes hinchados, brazos cruzados, mira de reojo. | `blush` | ▶ |
| De puntillas, se marca +4 cm de trampa | Clic en ella 5 veces seguidas | Se pone de puntillas y raya por encima de su cabeza, mirando a los lados. | `reachRow` | ▶ |
| La pillan: borra con la manga | Tras la trampa (5 toques) o si dibujas en la pared | Frota la pared con el antebrazo, rápido, culpable. | `reachRow` | ▶ |
| Cierra las cortinas y enciende la lámpara | Interruptor de la luz en tema claro | Tira de dos cortinas hacia el centro con ambos brazos, luego pulsa algo a su lado. | `reachRow` | ▶ |
| Abre las cortinas y entrecierra los ojos | Interruptor otra vez, tema claro | Abre los brazos de golpe y se tapa los ojos del sol. | `reachRow` | ▶ |
| Se asusta: «¡estaba leyendo!» | Interruptor de la luz en tema oscuro (apaga) | Respingo con los brazos arriba, mira alrededor en la oscuridad. | `flail` | ▶ |
| «¿Quién ha sido?» (entrecierra los ojos) | Interruptor otra vez, tema oscuro (enciende) | Mano de visera, entrecierra los ojos, busca al culpable. | `stareTry` | ▶ |
| Se agacha bajo la bombilla | Clic en la bombilla | Agacharse rápido con las manos en la cabeza y volver. | `flail` | ▶ |
| «¡Todavía no!» (dedo) | Clic en el calendario | Dedo índice de lado a lado, otra mano en la cadera. | `reachRow` | ▶ |
| Riega la planta | Clic en la planta | Inclina una regadera imaginaria hacia abajo a su lado. | `reachRow` | ▶ |
| Da un sorbo: está fría (es de 2022) | Clic en una taza | Sorbo de taza, mueca de asco, la aparta. | `holdCup` | ▶ |
| Salta del susto | Clic en el globo (explota) | Salto en el sitio con brazos abiertos, aterriza temblando. | `flail` | ▶ |
| Ata un globo nuevo | 3 s después de explotar el globo | Ata un nudo a la altura del pecho y suelta hacia arriba. | `reachRow` | ▶ |
| On air / off air: suspira o se arregla el pelo | Clic en el cartel ON AIR | Dedo en los labios; luego se coloca el pelo y sonríe. | `cheekyCover` | ▶ |
| Saluda a la familia de la estantería | Clic en la estantería | Se gira hacia atrás y saluda con toda la mano. | `waveHero` | ▶ |
| Esconde el papel roto bajo la alfombra de una patada | Clic en el papel roto (2022) | Mira a los lados y da una patadita lateral barriendo algo al suelo. | `footFlick` | ▶ |
| «Aún no puede entrar: la siguiente sala, abajo ↓» | Clic en el felpudo | Señala hacia abajo con energía, dos veces. | `reachRow` | ▶ |
| Sigue la bola de papel con toda la cabeza | Lanzar una bola de papel (arrastrar y soltar) | Sigue con la cabeza un objeto que cruza de izquierda a derecha. | `stareTry` | a mano: Arrastra una bola de papel del suelo y lánzala. |
| Aplaude la canasta a la papelera | La bola entra en la papelera | Aplausos rápidos y saltito. | `waveHero` | a mano: Lanza bolas de papel a la papelera. |
| Le da una bola en la cabeza: se gira despacio y te mira mal | Una bola le golpea la cabeza | Encaja el golpe, se gira lentamente a cámara, mirada asesina. | `rubHead` | a mano: Lanza una bola de papel contra ella. |
| Golpea el lápiz contra el marco, aburrida | Sin tocar nada en Journey 9 s | Apoyada, golpecitos de lápiz en el marco con la muñeca (loop). | `dozeCounter` | a mano: Deja Journey en pantalla 9 s sin tocar. |
| Salta y marca muy arriba: «¿2030?» | Sin tocar nada en Journey 18 s | Salto alto con el brazo estirado haciendo una raya, aterriza y mira arriba soñadora. | `reachRow` | a mano: Deja Journey en pantalla 18 s sin tocar. |
| Se lanza delante del marco: «aquí no hay nada» | Escribir «2022» | Salto lateral con los brazos abiertos tapando algo a su espalda. | `cheekyCover` | ▶ |
| Se estira hasta atravesar el techo y baja avergonzada | Escribir «tall» o «grow» | Estirón exagerado hacia arriba, encoge de golpe, se rasca la nuca. | `flail` | ▶ |

#### Collabs (tablero de cordeles)

Página `/`

Poses: `crank` (Gira la manivela / tira), `rubHead` (Se frota la cabeza), `staple` (Grapa / martillea / atornilla), `runSkid` (Llega corriendo y derrapa), `reachRow` (Alarga el brazo / señala), `flail` (Aspavientos (susto)), `idle` (Reposo), `magnifier` (Con la lupa), `waveHero` (Saluda contenta), `blush` (Se sonroja), `paperPlane` (Lanza (avión de papel)), `catchCapsule` (Atrapa al vuelo), `dozeCounter` (Dormita apoyada)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Collabs: tirón del cordel, saltan las chinchetas y vuelve con el martillo | Home > Collabs (tablero de cordeles) · Botón «tug ♡», tecla T o arrastrar la borla; fuerte = saltan chinchetas y re-clava con el martillo | Tira de una cuerda, se frota la cabeza, vuelve corriendo con un martillo y clava. | `crank` `rubHead` `staple` `runSkid` | ▶ |
| Saca fotos de una caja y las lanza al tablero | Al llegar al tablero (una vez) y tras «empezar de nuevo» | Mete la mano en una caja a la altura de la cadera y lanza cosas hacia arriba, una tras otra. | `reachRow` | ▶ |
| Arranca todo: «empezamos de nuevo» | Botón de repetir (replay) | Agarra con las dos manos algo alto y tira hacia abajo con fuerza. | `flail` | ▶ |
| Sujeta el cordel maestro como una cuerda de campana | Reposo del tablero | Las dos manos sujetando una cuerda vertical sobre la cabeza (loop). | `idle` | ▶ |
| Tirón suave: los cordeles zumban | Tirar poco de la borla | Tirón corto hacia abajo de una cuerda vertical. | `crank` | a mano: Arrastra la borla un poco hacia abajo y suéltala. |
| Tirón fuerte de campana: twaaang | Botón «tug ♡», tecla T o tirón medio de la borla | Tirón largo hacia abajo con todo el cuerpo, rebote. | `crank` | ▶ |
| Ha tirado demasiado: saltan 4 chinchetas. Facepalm | Tirón máximo de la borla | Mano a la cara, cabeza abajo, suspiro. | `rubHead` | a mano: Arrastra la borla hasta abajo del todo. |
| Afianza los pies: lista | Agarrar la borla | Separa los pies, flexiona rodillas, manos arriba agarrando. | `crank` | a mano: Pulsa sobre la borla y mantén. |
| Mira un collab con la lupa | Pasar el ratón por una foto | Lupa al ojo, se inclina hacia un lado, entrecierra el otro ojo. | `magnifier` | a mano: Pasa el ratón por las fotos del tablero. |
| Asiente despacio: reorganiza las pruebas | Mover una foto clavada | Mano en la barbilla, asiente lento dos veces. | `magnifier` | a mano: Arrastra una foto un poco y suéltala. |
| Jadeo: «¿¡estos dos!?» | Mayús + arrastrar un cordel de una foto a otra | Manos a la boca, se echa atrás sorprendida. | `flail` | a mano: Con Mayús pulsado arrastra desde una foto hasta otra. |
| El cordel vuelve: hoy no hay conspiración | Mayús + arrastrar y soltar en vacío | Encogimiento de hombros con las palmas arriba. | `idle` | a mano: Con Mayús arrastra desde una foto y suelta fuera. |
| Hace una mueca: «ni se te ocurra» | Agarrar una chincheta | Encoge un ojo y se tapa a medias, tensa. | `flail` | a mano: Pulsa sobre la cabeza de una chincheta. |
| Pulgar arriba: la has vuelto a clavar tú | Clavar de nuevo una foto caída | Pulgar arriba a cámara con guiño. | `waveHero` | a mano: Haz saltar una chincheta y arrastra la foto arriba. |
| Se ha vuelto a caer: suspira | Soltar una foto caída abajo | Hombros caen, suspiro largo. | `idle` | a mano: Suelta una foto caída en la parte baja. |
| Coge el martillito y va hacia la foto | Una foto se ha caído | Anda decidida con algo pequeño en la mano. | `runSkid` | a mano: Tira fuerte de la borla para que salten chinchetas. |
| Re-clava la foto con el martillito: ¡toc! | Tras ir con el martillo | Martillazos cortos a la altura de la cara (3 golpes). | `staple` | a mano: Igual que el anterior: espera a que llegue. |
| Desata los cordeles y los ata a su etiqueta | Elegir un filtro (VRChat, arte…) o tecla F | Manos ocupadas atando nudos, rápido, a varias alturas. | `reachRow` | ▶ |
| Lo vuelve a atar todo a su foto | Volver al filtro «everyone» | Igual que atar nudos, termina con palmada de satisfacción. | `reachRow` | ▶ |
| Se encoge: «estoy con un caso» | Clic en ella (1.º toque de cada 4) | Respingo rápido. | `flail` | ▶ |
| Se ajusta la lupa, muy oficial | Clic en ella (2.º toque) | Ajusta algo delante del ojo con dos dedos, pose seria. | `magnifier` | ▶ |
| Hincha los mofletes: «uno más y eres sospechoso» | Clic en ella (3.º toque) | Mofletes hinchados, señala con el dedo. | `blush` | ▶ |
| Giro dramático: «¡has sido TÚ!» | Clic en ella (4.º toque) | Giro de 360° y señala a cámara. | `flail` | ▶ |
| Se señala en la foto central | Clic en su foto (centro) | Pulgares hacia sí misma, pecho fuera. | `waveHero` | ▶ |
| Lanza su sombrero a un collab: «este ha sido ♡» | Clic en el sombrero | Coge el sombrero de la cabeza y lo lanza girando. | `paperPlane` | ▶ |
| Recupera el sombrero: caso cerrado | Clic en el sombrero otra vez | Atrapa algo al vuelo y se lo pone. | `catchCapsule` | ▶ |
| Tira la lata de chinchetas y las recoge | Clic en la lata | Golpe con el codo, susto, se agacha a recoger. | `flail` | ▶ |
| Guiño: «acepta solicitudes, trae snacks ♡» | Clic en el hueco «you» | Guiño y saludo con dos dedos. | `blush` | ▶ |
| Abre el cajón del índice de un tirón | Clic en el índice o tecla I | Tira de un cajón hacia sí con las dos manos. | `reachRow` | ▶ |
| Pulsa un cordel y tararea | Sin tocar nada en Collabs 9 s | Pellizca una cuerda a la altura del hombro, escucha, balancea la cabeza (loop). | `reachRow` | a mano: Deja Collabs en pantalla 9 s sin tocar. |
| Dormida apoyada en el tablero (zzz) | Sin tocar nada en Collabs 20 s | Apoyada de lado, cabeza caída, respiración lenta (loop). | `dozeCounter` | a mano: Deja Collabs en pantalla 20 s sin tocar. |
| Se despierta de golpe: «no estaba durmiendo» | Mover el ratón mientras duerme | Despertar sobresaltado, se endereza, disimula. | `flail` | a mano: Espera a que se duerma y mueve el ratón. |

#### Stats (marcador)

Página `/`

Poses: `stareTry` (Mira fijamente), `blush` (Se sonroja), `flail` (Aspavientos (susto)), `reachRow` (Alarga el brazo / señala), `paperPlane` (Lanza (avión de papel)), `cheekyCover` (Pícara: se tapa / silba), `dropSquash` (Cae y se aplasta), `leanSign` (Apoyada en el cartel), `footFlick` (Patadita), `waveHero` (Saluda contenta), `idle` (Reposo), `rubHead` (Se frota la cabeza), `countCash` (Cuenta (dinero / dedos)), `sitWave` (Sentada, saluda), `leanIn` (Se asoma / se acerca), `staple` (Grapa / martillea / atornilla), `yawnArrive` (Llega bostezando)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Stats: pucheros, pataletas y lanza el número que bajó | Home > Stats, paso «watching» (cifra en negativo) · Scroll al paso 2 cuando acaba de rodar; una vez por visita (luego silba) | Mira fija, sonrojada, pataleta, trepa, lanza y se tapa pícara. | `stareTry` `blush` `flail` `reachRow` `paperPlane` `cheekyCover` | ▶ |
| Cae del techo encima del 4 (los dígitos se aplastan) | Primera vez que llegas a Stats | Caída desde arriba, aterriza de pie flexionando mucho. | `dropSquash` | ▶ |
| Apoya el codo en la «k» y asiente con la cuenta | Paso 1 (seguidores) | Codo apoyado a la altura del hombro, asiente al ritmo (loop). | `leanSign` | ▶ |
| «Toca el chip de humanos: ha hecho cuentas» | Paso 1, al acabar de rodar | Señala hacia abajo a su lado, guiño. | `reachRow` | ▶ |
| Patea los números viejos fuera del marcador | Al bajar al paso siguiente | Coge impulso y patada lateral fuerte. | `footFlick` | ▶ |
| Tira de los números viejos hacia abajo | Al volver a un paso anterior | Agarra algo arriba con las dos manos y tira abajo. | `reachRow` | ▶ |
| Aterriza junto a YouTube, rebotito orgulloso | Paso 2 (watching) | Aterrizaje con rebote y manos en la cadera. | `waveHero` | ▶ |
| Ve que una cifra BAJÓ: se congela | Paso 2, cifra en negativo | Se queda helada mirando arriba, hombros caen poco a poco. | `stareTry` | ▶ |
| Hincha los mofletes y mira mal a la cifra | Paso 2, tras congelarse | Mofletes hinchados, puños cerrados abajo. | `blush` | ▶ |
| Pataletas (stomp, STOMP) | Paso 2, tras el puchero | Tres pisotones con rabieta, brazos rígidos. | `flail` | ▶ |
| Trepa al número y agarra la cifra mala | Paso 2, tras las pataletas | Trepa un escalón alto y agarra algo grande con las dos manos. | `reachRow` | ▶ |
| Coge carrerilla para lanzar, lengua fuera | Paso 2, antes de lanzar | Carga el lanzamiento con todo el cuerpo hacia atrás. | `paperPlane` | ▶ |
| YEET: lanza el número | Paso 2, el lanzamiento | Lanzamiento enorme por encima de la cabeza y sigue el vuelo. | `paperPlane` | ▶ |
| Se sacude las manos | Paso 2, tras lanzar | Palmadas de sacudirse el polvo. | `idle` | ▶ |
| Baja de un salto silbando | Paso 2, final | Saltito abajo, manos a la espalda, silba. | `cheekyCover` | ▶ |
| Silba como si el hueco siempre hubiera estado ahí | Paso 2 cuando ya lanzó el número antes (2.ª visita) | Mira al techo silbando, balanceándose. | `cheekyCover` | ▶ |
| El número lanzado se asoma: lo mira mal y se va | Clic en el hueco vacío (tras el YEET) | Se gira hacia un lado y fulmina con la mirada. | `rubHead` | ▶ |
| Salta ENCIMA de las horas (es más ancho que ella) | Paso 3 (horas) | Salto alto y aterriza en equilibrio. | `dropSquash` | ▶ |
| Camina por encima como en una barra de equilibrio | Paso 3, tras subir | Camina con los brazos en cruz, tambaleándose. | `idle` | ▶ ⚠ 'balance_walk' no está en stageKit.ts (POSES): en la web hace «idle». |
| De espaldas lo lee y mira por encima del hombro, orgullosa | Paso 3, final | Gira de espaldas, mira a cámara por encima del hombro y sonríe. | `waveHero` | ▶ |
| Reacciona a la comparación de horas | Clic en el chip bajo las horas | Pequeñas reacciones: asiente / aparta la mirada / parpadea. | `blush` | ▶ |
| Intenta contar cabezas y se pierde en 40 | Clic en el chip de humanos (paso 1) | Señala con el dedo contando rápido, se lía, se rasca la cabeza. | `countCash` | ▶ |
| Se pone junto a la cifra y cuenta con los dedos | Paso 4 (tienda) | Cuenta con los dedos, mirándolos (loop). | `countCash` | ▶ |
| Se queda sin dedos en el 10: mira tu mano | Paso 4, tras contar | Mira sus manos, luego a cámara pidiendo ayuda. | `countCash` | ▶ |
| Se sienta en un hueco libre («no es un hueco») | Paso 4, final | Se sienta en un hueco bajo, piernas colgando, saluda. | `sitWave` | ▶ |
| Sale del hueco sonrojada | Clic en un hueco mientras está sentada | Salta de pie, se tapa la cara sonrojada. | `blush` | ▶ |
| Se gira a mirar la foto: «qué noche» | Clic en el fondo del marcador | Se gira hacia atrás, mano en el pecho, suspiro nostálgico. | `leanIn` | ▶ |
| Jadeo: alguien está sacando un dígito | Arrastrar un dígito | Manos a la boca y señala. | `flail` | a mano: Arrastra un dígito del marcador. |
| Saca un dígito de repuesto del bolsillo | Lanzar un dígito lejos | Mano al bolsillo, saca algo, lo coloca arriba. | `paperPlane` | a mano: Arrastra un dígito y lánzalo con fuerza. |
| Lo recoge y lo vuelve a atornillar, lengua fuera | Pulsar 5 veces rápido un dígito (se cae) | Gira la muñeca atornillando algo a la altura de la cara. | `staple` | a mano: Pulsa 5 veces seguidas un dígito. |
| Echa el aliento y lo pule con la manga | Mantener pulsado un dígito | Echa el aliento y frota en círculos con el antebrazo. | `staple` | a mano: Mantén pulsado un dígito 1 s. |
| Pisotón a petición: todos los dígitos saltan | Espacio con el marcador enfocado | Un pisotón seco con las manos en puño. | `flail` | a mano: Haz clic en el marcador y pulsa Espacio. |
| Dirige los dígitos como una orquesta | Escribir «reokiy» | Batuta imaginaria, brazos amplios de director. | `waveHero` | ▶ |
| Mira los 9, suspira y los devuelve a mano | Código Konami | Mira arriba, suspira y gira algo hacia abajo con la mano. | `reachRow` | ▶ |
| Empuja el último dígito y lo devuelve | Sin tocar 9 s (aburrimiento 1 de 3) | Pincha con un dedo, se sorprende, lo devuelve. | `reachRow` | a mano: Deja Stats quieta 9 s. |
| Bosteza: llevas un rato mirando | Sin tocar (aburrimiento 2 de 3) | Bostezo con estiramiento de brazos. | `yawnArrive` | a mano: Deja Stats quieta 9 s dos veces. |
| Golpea el suelo con el pie: «¿sigues bajando?» | Sin tocar (aburrimiento 3 de 3) | Brazos cruzados, pie golpeando el suelo (loop). | `idle` | a mano: Deja Stats quieta 9 s tres veces. |

#### Commissions (mostrador)

Página `/`

Poses: `takeTag` (Coge la etiqueta), `readTag` (Lee la etiqueta), `ladderDown` (Baja por la escalera), `countCash` (Cuenta (dinero / dedos)), `slamDrawer` (Cierra el cajón de golpe), `staple` (Grapa / martillea / atornilla), `dozeCounter` (Dormita apoyada)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Commissions: la campanilla (5 toques) y lanzamiento al techo | Home > Commissions · 5.º clic en la campana: la lanza, vuelve y le cae en la cabeza | Truco de DOM/CSS: no necesita animación de la mascota. | — | ▶ |
| Commissions: mostrador, escalera y caja | Home > Commissions · Abrir/cerrar tienda, elegir tarifa, enviar (3 variantes) | Ver los momentos de Commissions. | `takeTag` `readTag` `ladderDown` `countCash` `slamDrawer` `staple` `dozeCounter` | a mano: Interactúa con la sección de Commissions. |
| Cuenta el dinero hasta que eliges tarifa | Variante 2 de llegada, hasta el primer clic | Cuenta billetes pasándolos de una mano a otra (loop). | `countCash` | a mano: Baja a Commissions (sale 1 de cada 3 veces). |
| Tienda cerrada: dormita en el mostrador | Girar el cartel a «closed» | Apoyada en los brazos sobre el mostrador, dormida (loop). | `dozeCounter` | a mano: Pulsa el cartel de abierto/cerrado. |
| Elige tarifa: baja la escalera / cierra el cajón, coge y lee la etiqueta | Clic en una etiqueta de tarifa (3 variantes) | Baja una escalera o cierra un cajón; luego coge una etiqueta y la lee de cerca. | `ladderDown` `slamDrawer` `takeTag` `readTag` | a mano: Pulsa una tarifa en Commissions. |
| Grapa el ticket y te lo da | Botón de abrir la tienda (abre /c en pestaña nueva) | Golpe de grapadora seco con la palma. | `staple` | a mano: Pulsa el botón de pedir (abre una pestaña). |

#### Raffles (tarro y warm-up)

Página `/` · Ojo: Raffles está en obras (otro agente). Si un momento deja de salir, revisa lib/sections/raffles.ts.

Poses: `crank` (Gira la manivela / tira), `catchCapsule` (Atrapa al vuelo), `openCapsule` (Abre la cápsula), `magnifier` (Con la lupa), `digDome` (Cava), `kickCrank` (Patea / sacude la máquina), `rollAway` (Se va rodando), `flail` (Aspavientos (susto)), `walkOff` (Se va andando), `reachRow` (Alarga el brazo / señala), `rubHead` (Se frota la cabeza), `readTag` (Lee la etiqueta), `holdCup` (Sujeta la taza), `waveHero` (Saluda contenta), `pressGlass` (Pegada al cristal), `blush` (Se sonroja), `dropSquash` (Cae y se aplasta), `holdSign` (Sujeta el cartel), `leanIn` (Se asoma / se acerca)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Raffles: 3.ª vuelta de la manivela, salta la tapa, barre y le cae en la cabeza | Home > Raffles > máquina del warm-up show · 3.ª vuelta completa de la manivela (12 cuartos de vuelta con teclado) | Aspavientos, se va, vuelve a alcanzar algo y se frota la cabeza. | `flail` `walkOff` `reachRow` `rubHead` | ▶ |
| Raffles: sorteo real (tarro sellado) y warm-up show | Home > Raffles · Unirse (señala tu cápsula), reloj a cero (sorteo solemne), ronda warm-up al llenar la energía, «shake», corazones | Manivela, patada a la máquina, atrapa y abre la cápsula, lee, saluda… | `crank` `kickCrank` `catchCapsule` `openCapsule` `readTag` `holdCup` `waveHero` `reachRow` `pressGlass` `blush` | a mano: Gira la manivela, lanza juguetes o únete al sorteo en la vista previa. |
| Baja del techo al lado del warm-up | Primera vez que llegas a Raffles | Caída desde arriba, aterriza flexionando. | `dropSquash` | ▶ |
| Explica: este lado es el show, el sorteo real es el botón rosa | Tras aterrizar en la intro | Señala a un lado, luego al otro, sonriendo. | `reachRow` | ▶ |
| «Psst: esto es solo el show, el sorteo real es el botón rosa ♡» | Jugar con el warm-up sin estar apuntado (cada 20 s) | Se inclina hacia ti con la mano en la boca y señala. | `reachRow` | ▶ |
| 3.ª vuelta: salta la tapa del juguete. Uh oh | 3.ª vuelta completa de la manivela | Susto con brazos arriba mirando hacia arriba. | `flail` | ▶ |
| Mira el desastre, silba y se va despacio | Tras saltar la tapa | Mira al suelo, silba y se aleja de puntillas. | `walkOff` | ▶ |
| Vuelve con una escoba y lo barre todo dentro | Tras irse silbando | Barre con escoba, movimientos amplios. | `reachRow` | ▶ |
| La tapa vuelve y le da en la cabeza | Final del gag de la tapa | Golpe en la cabeza, se agacha y se frota. | `rubHead` | ▶ |
| Mejilla pegada a la cúpula, mirando las cápsulas | Reposo tras un gag | Mejilla apoyada en un cristal, ojos soñadores (loop). | `pressGlass` | ▶ |
| Gira la manivela contigo, lengua fuera | Girar la manivela estando apuntado | Gira una manivela a la altura del pecho, con esfuerzo. | `crank` | a mano: Únete al sorteo real y gira la manivela. |
| Anima a un juguete contigo | Clic en un juguete estando apuntado | Agita los brazos animando. | `waveHero` | a mano: Únete al sorteo y pulsa un juguete. |
| ¡Barra llena! Se escupe en las manos y coge la manivela | La barra de energía llega al 100 % | Se frota las manos, agarra la manivela y gira fuerte. | `crank` | a mano: Gira la manivela hasta llenar la barra (≈14 vueltas). |
| Abre el juguete sobre la cabeza: atascado… NO atascado | Ronda warm-up | Brazos arriba girando algo redondo, forcejea. | `openCapsule` | a mano: Igual que el anterior. |
| Lee el chiste en voz alta y hace una reverencia | Ronda warm-up, final | Lee un papel, luego reverencia. | `readTag` | a mano: Igual que el anterior. |
| Sacude la máquina como una bola de nieve | Escribir «shake» | Agarra algo grande y lo sacude a los lados. | `kickCrank` | ▶ |
| El reloj real llega a cero: se coloca el lazo y va al tarro, muy seria | Sorteo real | Se arregla el lazo, anda despacio y solemne. | `holdSign` | ▶ |
| Abre el candado con los ojos cerrados (redoble) | Sorteo real | Gira una llave con los ojos cerrados. | `readTag` | ▶ |
| Una cápsula sale flotando y la atrapa con las dos manos | Sorteo real | Atrapa algo que sube con las dos manos. | `catchCapsule` | ▶ |
| La lleva al podio a pasitos | Sorteo real | Pasos cortos llevando algo delante con cuidado. | `holdCup` | ▶ |
| La abre, lee el nombre y se tapa la boca | Sorteo real | Abre algo pequeño, lee, mano a la boca. | `openCapsule` | ▶ |
| Reverencia al ganador, aplaude, saltito | Sorteo real, final | Reverencia, aplausos y saltito. | `waveHero` | ▶ |
| Te da una cápsula de consolación | Sorteo real, si no has ganado | Ofrece algo pequeño con las dos manos, cabeza ladeada. | `blush` | ▶ |
| Corre al tarro y señala tu cápsula | Al apuntarte al sorteo real | Corre y señala hacia abajo con entusiasmo. | `reachRow` | a mano: Requiere unirte al sorteo (sesión de Discord). |
| Mejilla en la cúpula, el aliento la empaña | Reposo largo (10 s sin tocar) | Mejilla pegada a un cristal, empaña con el aliento. | `pressGlass` | a mano: Deja Raffles quieta 10 s. |
| Susurra «suerte» al tarro sellado | Reposo largo (alterna) | Se inclina hacia un lado y susurra con la mano en la boca. | `leanIn` | a mano: Deja Raffles quieta 10 s dos veces. |
| Se derrite de vergüenza y se recompone | Reacciones de corazones | Se derrite hacia el suelo y vuelve a subir. | `blush` | a mano: Ya no se dispara: Raffles quitó las reacciones. ⚠ Raffles ya no lo usa (reacciones quitadas en la versión actual). |
| Atrapa un corazón y se sonroja | Reacciones de corazones | Atrapa algo pequeño contra el pecho, sonrojada. | `catchCapsule` | a mano: Ya no se dispara: Raffles quitó las reacciones. ⚠ Raffles ya no lo usa (reacciones quitadas en la versión actual). |

#### Music (tocadiscos)

Página `/`

Poses: `sleepTurntable` (Dormida en el plato)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Música: se duerme en el plato y el disco vuela | Home > Música · Sección visible al 50 % sin haber dado play nunca; el disco vuela al platter al dar play | Dormida apoyada en el plato del tocadiscos (loop), respiración lenta. | `sleepTurntable` | a mano: Baja hasta Música antes de dar play. El disco es DOM puro. |

#### Links

Página `/`

Poses: `reachRow` (Alarga el brazo / señala), `plugCord` (Enchufa el cable), `paperPlane` (Lanza (avión de papel)), `footFlick` (Patadita), `cheekyCover` (Pícara: se tapa / silba), `blush` (Se sonroja), `holdCup` (Sujeta la taza), `backAlready` («¿Ya has vuelto?»), `sitWave` (Sentada, saluda)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Links: alcanza la fila, entrega al visitante, vuelve | Home > Links · Hover de fila; clic en un link (plugCord / paperPlane / footFlick); volver a la pestaña; fin de lista | Ver los momentos de Links (alcanzar, entregar, volver, sentarse). | `reachRow` `cheekyCover` `blush` `holdCup` `plugCord` `paperPlane` `footFlick` `backAlready` `sitWave` | a mano: Pasa el ratón por las filas de Links o haz clic en una. |
| Alcanza la fila del link (frase según el link) | Ratón sobre una fila: Fansly = pícara, Lovense = sonrojo, Ko-fi = taza, el resto alcanza | Estira el brazo hacia un lado como agarrando algo; variantes con taza, pícara y sonrojada. | `reachRow` `cheekyCover` `blush` `holdCup` | a mano: Pasa el ratón por las filas de Links. |
| Te lo entrega: enchufa, avión de papel o patadita | Clic en un link | Tres variantes: enchufa un cable, lanza un avión, patadita lateral. | `plugCord` `paperPlane` `footFlick` | a mano: Haz clic en un link (abre pestaña nueva). |
| «¿Ya has vuelto?» | Volver a la pestaña tras abrir un link | Se gira sorprendida, manos en la cadera, sonrisa. | `backAlready` | a mano: Abre un link y vuelve a esta pestaña. |
| Se sienta al final de la lista y saluda | Llegar al final de Links | Sentada en un borde, piernas colgando, saluda. | `sitWave` | a mano: Baja hasta el final de Links. |

### Otras páginas y escenas

#### Pantalla de carga

Página `/`

Poses: `stareTry` (Mira fijamente), `sitLogo` (Sentada en el logo), `boopBack` (Boop y retrocede)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Pantalla de carga: boop y lanzamiento arriba | Carga de la home (4 disposiciones) · Al llegar a 100 %: se hace boop sola y sale disparada hacia arriba | Mira fijamente, sentada sobre el logo; al 100 % boop y sale disparada. | `stareTry` `sitLogo` `boopBack` | a mano: Botón ↻ Recargar (la carga se ve antes de que acabe). |

#### Alerta +18 (detrás del cristal)

Página `/?gate` · Sus poses de cristal van en PRIMER PLANO por defecto (encima de todo). ▶ pulsa «sí, +18» por ti.

Poses: `leanIn` (Se asoma / se acerca), `tapGlass` (Golpecitos al cristal), `pressGlass` (Pegada al cristal), `waveGlass` (Saluda tras el cristal), `holdSign` (Sujeta el cartel), `leanSign` (Apoyada en el cartel), `flail` (Aspavientos (susto))

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Alerta +18: cristal, golpecitos y lanzamiento | Primera visita / cookie caducada (30 min) · Carga; tras «sí» se apoya en el cristal (3 variantes) y espera el flick | Detrás de un cristal: sujeta el cartel, se apoya, golpecitos, pegada, saluda; aspavientos al lanzarla. | `holdSign` `leanSign` `leanIn` `tapGlass` `pressGlass` `waveGlass` `flail` | a mano: Elige «Inicio con alerta +18» y pulsa ↻ Recargar. |

#### Sala de cuenta atrás (su sombra)

Página `/?end=36000` · Aquí es una silueta (sombra) detrás de la puerta.

Poses: `fishHold` (Caña: sujeta), `fishWind` (Caña: prepara), `fishCast` (Caña: lanza), `fishReel` (Caña: recoge), `throwWind` (Prepara el lanzamiento), `throwIt` (Lanza la pelota), `knockScreen` (Llama a la pantalla), `dozeCounter` (Dormita apoyada), `flail` (Aspavientos (susto)), `stareTry` (Mira fijamente), `holdCup` (Sujeta la taza), `waveGlass` (Saluda tras el cristal), `idle` (Reposo), `outOfBreath` (Sin aliento), `waveHero` (Saluda contenta), `leanIn` (Se asoma / se acerca), `runSkid` (Llega corriendo y derrapa), `blush` (Se sonroja)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Cuenta atrás: toca el marco de la puerta | /?end=… (antes del lanzamiento) · 9 s sin tocar nada; a los 30 s se duerme | Las poses que usa, en orden. | `knockScreen` | ▶ |
| Cuenta atrás: se duerme (zzz) y «NO estaba durmiendo» | /?end=… · 30 s sin tocar nada; al volver, flail + hop | Las poses que usa, en orden. | `dozeCounter` `flail` | ▶ |
| Cuenta atrás: te lanza una pelota | /?end=… · Evento aleatorio cada 25-45 s (50 %) | Las poses que usa, en orden. | `throwWind` `throwIt` | ▶ |
| Cuenta atrás: pesca la pelota que rueda desde la puerta | /?end=… · Evento aleatorio (50 %) o escribir «fish» | Las poses que usa, en orden. | `fishHold` `fishWind` `fishCast` `fishReel` | ▶ |
| Cuenta atrás: la banda de sombras | /?end=… · Escribir «crew» o 4 clics en el botón de la luz (hasta 5 sombras) | Las poses que usa, en orden. | `stareTry` `holdCup` `waveGlass` `idle` `outOfBreath` | ▶ |
| Cuenta atrás: «boo» (susto) | /?end=… · Escribir «boo» | Las poses que usa, en orden. | `flail` | ▶ |
| Cuenta atrás: código Konami (fiesta) | /?end=… · ↑↑↓↓←→←→BA | Las poses que usa, en orden. | `waveHero` | ▶ |
| Cuenta atrás: «open» (la puerta se cierra de golpe) | /?end=… · Escribir «open» | Las poses que usa, en orden. | `flail` | ▶ |
| Cuenta atrás: «please» / «time» (asoma la hora) | /?end=… · Escribir «please» (responde «no ♡») o «time» | Las poses que usa, en orden. | `leanIn` | ▶ |
| Cuenta atrás: lluvia de pelotas, «reokiy», «love», «sleep» | /?end=… · Escribir «ball» · «reokiy» (letras rebotan) · «love» (caricias) · «sleep» | Truco de DOM/CSS: no necesita animación de la mascota. | — | ▶ |
| Cuenta atrás: llega a cero, la puerta se abre y todos corren | /?end=… · Al llegar a 0 (waveHero y luego runSkid de todas las sombras) | Las poses que usa, en orden. | `waveHero` `runSkid` | ▶ |
| Cuenta atrás: luna, póster, reloj frágil, cometa, headpats | /?end=… · Clics en la luna (la 5.ª cae y se hace pelota), el póster, 6 pinchazos al reloj; caricias sobre su sombra (blush) | Truco de DOM/CSS: no necesita animación de la mascota. | `blush` | a mano: Haz clic en la luna / el póster / el reloj en la vista previa de la sala. |

#### Popups (te los entrega)

Página `/`

Poses: `paperPlane` (Lanza (avión de papel))

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Te entrega el popup | Se abre un popup (promo, sorteo, canje) mientras está en reposo | Lanza un avión de papel hacia cámara. | `paperPlane` | a mano: Abre un popup en la vista previa estando ella quieta. |

#### Popup de canje / minijuegos (su gemela)

Página `/`

Poses: `magnifier` (Con la lupa), `leanIn` (Se asoma / se acerca), `boopBack` (Boop y retrocede), `waveHero` (Saluda contenta), `idle` (Reposo)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Popup de canje: su gemela reacciona al minijuego | Home > popup de canje (≥ 1100 px) · Cada reacción del juego (squint→magnifier, lean→leanIn, gasp→boopBack, cheer/clap→waveHero) | Su gemela: lupa, se asoma, boop, saluda según el minijuego. | `magnifier` `leanIn` `boopBack` `waveHero` | a mano: Abre el popup de canje. 11 minijuegos (claw, fireworks, fish, gacha, gift, pachinko, safe, scratch, sling, slots, tower). Poses extra del diseño (hop, no, slump, bite, whistle, inhale/blow…) sólo existen como DOM. |

#### Menú de perfil

Página `/`

Poses: `hangNav` (Colgada del menú), `leanIn` (Se asoma / se acerca), `reachRow` (Alarga el brazo / señala)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Menú de perfil: cuelga y tira del panel | Home, avatar del nav · Abrir el menú de perfil (mientras está abierto) | Colgada de una barra con una mano, tira hacia abajo de algo con la otra. | `hangNav` | a mano: Requiere sesión de Discord (avatar en el nav): ábrelo a mano. |

#### Web de commissions (/c)

Página `/c`

Poses: `leanSign` (Apoyada en el cartel), `boopBack` (Boop y retrocede), `cheekyCover` (Pícara: se tapa / silba), `flail` (Aspavientos (susto)), `rubHead` (Se frota la cabeza), `blush` (Se sonroja), `holdSign` (Sujeta el cartel), `magnifier` (Con la lupa), `paperPlane` (Lanza (avión de papel)), `reachRow` (Alarga el brazo / señala), `readTag` (Lee la etiqueta), `sitWave` (Sentada, saluda), `slamDrawer` (Cierra el cajón de golpe), `waveHero` (Saluda contenta), `dozeCounter` (Dormita apoyada), `staple` (Grapa / martillea / atornilla), `countCash` (Cuenta (dinero / dedos)), `leanIn` (Se asoma / se acerca), `takeTag` (Coge la etiqueta), `footFlick` (Patadita), `openCapsule` (Abre la cápsula), `plugCord` (Enchufa el cable)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Web de commissions /c: reacciones al leer y pulsar | /c, /c/tos · Scroll por escenas, procesos, productos, pedido, FAQ, reseñas, popup de pedido | Reacciones al leer /c: muchas poses cortas. | `leanIn` `blush` `dozeCounter` `countCash` `magnifier` `readTag` `openCapsule` `waveHero` `sitWave` `reachRow` `holdSign` `paperPlane` `boopBack` `slamDrawer` `plugCord` `cheekyCover` `footFlick` `takeTag` `leanSign` `staple` `rubHead` `flail` | a mano: Elige «Commissions» en el selector de página y recórrela. |

#### Términos (/c/tos)

Página `/c/tos`

Poses: `countCash` (Cuenta (dinero / dedos)), `dozeCounter` (Dormita apoyada), `leanSign` (Apoyada en el cartel), `readTag` (Lee la etiqueta), `staple` (Grapa / martillea / atornilla)

#### Página 404

Página `/no-existe-esta-pagina`

Poses: `magnifier` (Con la lupa), `digDome` (Cava), `holdSign` (Sujeta el cartel)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| 404: cava el camino a casa por el 0 | /no-existe-esta-pagina · Clic en el agujero (el 0 del 404) | Lupa, cava y sujeta el cartel. | `magnifier` `digDome` `holdSign` | ▶ |

#### Login de admin

Página `/admin/login`

Poses: `blush` (Se sonroja), `crank` (Gira la manivela / tira), `readTag` (Lee la etiqueta), `slamDrawer` (Cierra el cajón de golpe), `staple` (Grapa / martillea / atornilla), `waveHero` (Saluda contenta)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Login de admin «on air»: estados del formulario | /admin/login · Escribir (readTag), error (slamDrawer), llave de seguridad (crank), primer día (waveHero), éxito (staple), contraseña oculta (blush) | Lee al escribir, cajón al fallar, manivela con la llave, saluda, grapa al entrar, sonrojo con la contraseña oculta. | `readTag` `slamDrawer` `crank` `waveHero` `staple` `blush` | a mano: Escribe en el formulario de la vista previa. |

#### Consola de admin (con sesión)

Página `/admin`

Poses: `idle` (Reposo), `flail` (Aspavientos (susto)), `dozeCounter` (Dormita apoyada), `staple` (Grapa / martillea / atornilla), `openCapsule` (Abre la cápsula), `waveHero` (Saluda contenta)

| Gag / momento | Cuándo salta | Animación a grabar | Poses | Panel / cómo verlo |
|---|---|---|---|---|
| Consola de admin: reposo por modo y actos cortos | /admin (con sesión) · Modo ataque = flail, mantenimiento = dozeCounter; acciones: staple, openCapsule, waveHero | Aspavientos (modo ataque), dormita (mantenimiento), grapa / abre cápsula / saluda en acciones. | `flail` `dozeCounter` `staple` `openCapsule` `waveHero` | a mano: Requiere sesión de admin; no se ve en la vista previa sin ella. |

## Desactivar y marcar para revisión (/lab/anim > Lugares y Animaciones)

- **activa / desactivada** (interruptor): en una **variación** pone `off: true` en `public/anim/slots.json` (la web nunca la elige; si todas las de una pose están off, la pose se trata como sin slot). En una **pose** apaga/enciende todas sus variaciones. En un **gag/momento** lo guarda en `disabledGags`: la mascota no hace su pose/frase en la web (el elemento de la página sigue funcionando). En un **clip** (pestaña Animaciones) lo guarda en `disabledClips`: ninguna pose lo usa, sin tocar slots.json. En el estudio, ▶ aún fuerza probar algo desactivado (avisa «desactivada»). Lo desactivado no cuenta como faltante en el progreso ni en el markdown exportado.
- **⚑ revisar** (solo estudio, no afecta a la web): nota corta opcional + fecha sobre una pose, gag, variación o clip. Filtros «⚑ para revisión» y «desactivadas» en la cabecera; las marcas salen en «Para revisar» al principio del markdown exportado.
- **`public/anim/flags.json`** (se publica como slots.json; escrito por `/lab/anim/flags`; lo lee `app/(site)/mascot/flags.ts` con fetch normal, tolerante a fallos = todo activo, y se refresca con `{flags:true}` por el canal `animlab`):
  `{ "disabledClips": { "<clip>": true }, "disabledGags": { "<id del catálogo>": true }, "review": { "<id>": { "note": "…", "at": 1700000000000 } } }`.
  Ids de gag = `Item.id` de catalog.ts (`gag:knock`, `journey:tiptoe_cheat`, `links:hover`…). Ids de revisión: `pose:<id>`, `gag:<id>` (momentos: `gag:<sección>:<acto>`), `var:<pose>:<n>` (n = índice 0 del array), `clip:<nombre>`.
- Dónde se respeta un gag desactivado: los momentos de Journey/Collabs/Stats/Raffles en `pilot().act()` (lib/stageKit.ts, id `<sección>:<acto>`); el resto con `gagPose(id, pose)` / `gagOff(id)` de mascot/flags.ts en su componente (knock, navswing, profile, arrival, loader, agegate, herofall, links, music, dig, hero:iris, popups:hand, links:*, commissions:count/sign/tag/send). La lista está en `offWorks()` de catalog.ts; las escenas DOM (bonk, stomp, bell, journey, shake, raffles, commissions, redeem, c, login, console), la cuenta atrás (cd-*) y travel aún no miran flags (el estudio lo avisa en ⓘ). Un gag nuevo: usa `gagPose` y añádelo a `offWorks`.

## Animación por acción: clave `pose@accion` y `shared`

`public/anim/slots.json` admite dos tipos de clave: `pose` (general) y `pose@accion` (la animación de UNA acción, p. ej. `holdSign@gag:agegate`; la acción es el id que pasa por `gagPose(id, pose)` / `pilot().act`, el mismo `id` del catálogo de Lugares). Al tomar una pose, `clips.ts` (`slotKeyFor` en `mascot/slotkey.ts`) resuelve: 1) `pose@accion` si existe; 2) si no, la general `pose` sólo si tiene `"shared": true`; 3) si no, la pose se queda sin clip. Un `setPose` a secas (sin acción, contexto `''`) sólo usa la general si es `shared`. Los slots actuales están marcados `shared: true` (nada cambia); se asignan acción a acción desde Lugares > ⓘ de cada gag y se quita `shared` cuando todas las acciones de la pose tienen la suya. El registro (`__animLog`) incluye `action` y `slot`.
