# Trabajo pendiente tras el frontend del portfolio

Estado a 2026-11-22: el **plan 1 (frontend)** está terminado en la rama `portfolio-redesign`. Son 16 tareas, cada una revisada contra `docs/mockups/v11.html`. Falta la revisión final de la rama y decidir cómo integrarla.

Quedan **tres bloques de trabajo grandes**. Cada uno necesita **su propio plan** (`writing-plans`) y, si hace falta, una ronda de diseño previa. No dependen entre sí salvo donde se indica.

| # | Bloque | Depende de | Plan |
|---|---|---|---|
| A | Portar los avatares y la mascota al navegador | Nada (es el primero del 3D) | `plans/…-avatar-port.md` (por escribir) |
| B | Animaciones con captura de movimiento: guía desde cero | A para ver el resultado en la web; la captura puede empezar ya | `plans/…-mocap-guide.md` (por escribir) |
| C | Panel de control y administración | Nada (backend + admin) | `plans/…-admin-backend.md` (por escribir) |

Orden recomendado: **A y C en paralelo**, y **B arranca en cuanto A tenga un avatar viéndose en el navegador** (así cada toma capturada se puede probar al momento en la web).

---

## A. Portar avatares y mascota al navegador

> **Estado (2026-11-23): fase 1 hecha.** Airi (la mascota) ya se dibuja en 3D en los huecos de mascota con un único canvas compartido (`MascotLayer`), shader propio tipo lilToon con PCSS, vida básica (respiración, parpadeo, mirada) y fallback a la cápsula en móvil, sin WebGL o con `NEXT_PUBLIC_MASCOT=0`. Medido en GPU real (RTX 4070 SUPER, ANGLE D3D11, 1440x900): 60 fps de media; LCP igual con y sin mascota. En tema claro el ambiente sube un 20 %.
>
> **Queda por hacer:**
> - Acciones en los huecos y gags de la mascota (bloque B).
> - Viaje de la mascota entre huecos.
> - Física (spring bones / PhysBones).
> - Avatares de la familia (los 6 restantes).
> - Los huecos de fidelidad del informe de la fase 1 respecto a VRChat.
> - Pequeños detalles diferidos: `prefers-reduced-motion` leído una sola vez, caché de clips sin invalidar.
>
> **Huecos de fidelidad concretos (fase 1 frente al spike de VRChat):**
> - El halo queda ~1 cm más bajo que en el spike y medio oculto en el pelo. Es un problema de colocación en la exportación (nodo `base|Plane` bajo la cabeza), no del material.
> - El pelo se ve algo más claro y con menos contraste en las bandas de sombra; los cuernos también un poco más claros.
> - Las normales se publican en WebP con pérdida (q85). Se compensa bajando el umbral de `decodeN` de 0.98 a 0.75; si se publican sin pérdida, se puede restaurar 0.98.
> - La contrarrotación de la columna cancela el balanceo de las caderas. Ajuste artístico: probar a 0.5x.
>
> **Rendimiento medido:** Lighthouse de escritorio con la mascota, LCP igual y TBT ~+40 ms (puntuación 0.62-0.63 frente a 0.64-0.67 sin ella). La compilación de shaders ahora se hace antes de mostrarla.
>
> **Decisiones abiertas del propietario:**
> - (a) Revisar la licencia del outfit Serene antes de publicar: el rig, los 671 morphs y las texturas se sirven como archivos estáticos y cualquiera puede descargarlos.
> - (b) Las tablets y los móviles en horizontal de 768 px o más reciben hoy la ruta 3D (el guardia es solo de ancho). Decidir si se exige también `(hover:hover) and (pointer:fine)` o se acepta el límite.

### Objetivo
Llevar a `three.js` el avatar de VRChat de Reokiy (la mascota) y los **6 avatares de la familia**. Cada uno debe verse bien y cargar rápido. Hay que probarlos en el navegador y dejarlos listos para sustituir las **cápsulas punteadas** (`MascotSlot` y chibis), que hoy marcan su sitio.

### Lo que ya está decidido (spec §4.1)
- Ruta técnica: **Unity/VRChat → VRM → `three.js` + `@pixiv/three-vrm`**.
- Conversión con un exportador gratuito, p. ej. **SoulFlame VRM Exporter**. Los PhysBones pasan a spring bones.
- Shader: lilToon/Poiyomi **no existen en web**. Se rehace con **MToon** o un shader propio que imite el aspecto.
- Optimización:
  - reducir polígonos;
  - atlas de texturas;
  - **KTX2**;
  - **Draco/meshopt**;
  - LODs.
- La familia son **modelos distintos**, pero comparten animaciones gracias al humanoide normalizado de VRM, con ajuste IK de manos y pies según las proporciones de cada uno.
- Se cargan **solo al acercarse a su sección** (lazy load). La familia, al llegar a `#avatars`.
- En móvil **no hay mascota** (decisión del plan 1). Las cápsulas ya se ocultan por debajo de 768 px.

### Alcance del plan
1. **Inventario**: los 7 avatares (mascota y 6 de la familia), su base (¿Booth?), su shader y sus PhysBones.
2. **Licencias**: comprobar que cada base permite publicarla en una web. El `.glb`/`.vrm` sería **descargable** por cualquiera. **Bloqueante** para publicar, no para probar en local.
3. **Conversión** de un avatar piloto (la mascota) de principio a fin, documentada paso a paso para repetirla con los otros 6.
4. **Shader web**: MToon o un shader propio, comparado lado a lado con capturas de VRChat.
5. **Pipeline de optimización** con presupuesto por avatar (triángulos, tamaño del archivo, texturas). Un script lo hace con un clic (`gltf-transform`).
6. **Visor de pruebas** en el navegador (ruta interna, p. ej. `/lab/avatars`):
   - cargar cada modelo;
   - rotar la cámara;
   - activar y desactivar spring bones;
   - ver FPS, draw calls y memoria;
   - probar en los dos temas.
7. **Integración en el sitio**: un componente `<Mascot>` que sustituye a `MascotSlot` con **el mismo tamaño y la misma posición**. Para el renderizado hay que decidir entre un único canvas compartido y uno por sección.
8. **Criterios de terminado**:
   - los 7 avatares se ven en el visor;
   - 60 fps en un escritorio medio con la mascota en pantalla;
   - carga perezosa verificada;
   - las cápsulas sustituidas sin mover el layout (la herramienta visual compara con el mockup).

### Preguntas abiertas (para la ronda de diseño)
- ¿De dónde viene cada uno de los 7 avatares? ¿Los tienes todos en proyectos de Unity?
- ¿Qué aspecto mínimo es aceptable? ¿Cel-shading fiel al de VRChat o algo más estilizado para la web?
- ¿Las chibis de la familia son los **mismos modelos a escala** o versiones chibi aparte?
- Presupuesto de peso total aceptable para la página con el 3D (orientativo: < 8 MB entre todos los modelos, cargados por partes).

---

## B. Animaciones con captura de movimiento: guía desde cero

### Objetivo
Que puedas **grabar tú las animaciones** con tu equipo y llevarlas a la web sin saber animar.

La guía irá desde **cero absoluto**: instalar, calibrar, grabar, limpiar, exportar y ver el resultado en el navegador. La parte técnica se automatiza con scripts de un clic y una herramienta de dirección con sliders.

### Lo que ya está decidido (spec §4.1)
- **Equipo**: Meta Quest más 8 trackers **HaritoraX Pro**. Coste cero en software.
- **Captura de cuerpo**:
  - principal: **ShaderMotion**, que graba en VRChat sobre tu propio avatar;
  - alternativa: **SlimeTora → SlimeVR Server → `.bvh`**;
  - **tomas cortas (5–15 s)**, recalibrando entre tomas por la deriva de los IMU;
  - el andar también se graba (Mixamo solo como plan B).
- **Limpieza en Blender** (gratis) con **scripts propios de un clic**:
  - quitar la deriva de cadera;
  - fijar los pies;
  - suavizar;
  - recortar y hacer bucle;
  - sustituir las piernas por una base limpia si una toma sale mal.
- **Dedos: nunca se capturan.** Habrá una biblioteca de **8–10 poses de mano**, hechas una vez, con fundido entre ellas.
- **Capa procedural en tiempo real** (la programa el desarrollador):
  - mirada y cabeza que siguen al cursor;
  - parpadeo;
  - respiración;
  - cambios de peso;
  - expresiones con blendshapes;
  - físicas de pelo y ropa;
  - transiciones entre clips.
- **Herramienta de dirección en el navegador**. Por sección eliges:
  - animación;
  - objetivo de la mirada;
  - expresión;
  - poses de mano;
  - punto del scroll.

  Se retoca con **sliders**, no editando fotogramas: contoneo, balanceo de brazos, postura, inclinación de cabeza, velocidad y rebote.

### Contenido de la guía (capítulos)
1. **Qué vas a hacer y por qué así**: mapa del pipeline en un diagrama.
2. **Preparar el equipo**:
   - poner los HaritoraX;
   - colocarlos en el cuerpo;
   - batería y firmware;
   - la Quest en modo PC (Link / Air Link / Virtual Desktop).
3. **Instalar el software**, todo gratis:
   - SlimeTora;
   - SlimeVR Server;
   - VRChat con ShaderMotion;
   - Blender;
   - el visor web del bloque A.
4. **Calibrar bien**: postura T/I, montura de los trackers, cómo detectar la deriva y cuándo recalibrar.
5. **Tu primera toma**: un "hola" de 5 s, grabado con ShaderMotion **y** con SlimeVR, para comparar.
6. **Exportar**: de ShaderMotion a clip y de SlimeVR a `.bvh`.
7. **Limpiar en Blender con un clic**: cómo usar cada script y qué hacer si algo sale raro.
8. **Ver la toma en la web**: arrastrar el archivo al visor y verla sobre tu avatar al momento.
9. **Dirigir en el navegador**: sliders, mirada, manos y expresión. Guardar el preset de cada sección.
10. **Lista de tomas del sitio**, sacada del mockup. Es tu "guion de rodaje":

| Sección | Tomas a grabar |
|---|---|
| Hero | caer del cielo, aterrizaje con squash, sentarse, patadas a las letras, bajar con cuidado, resbalón y voltereta, levantarse y disimular |
| Aviso 18+ | sujetar cartel, lanzar cartel, saltar |
| Avatars | asomarse, entrar, saludar levantando el brazo |
| Journey | respawn (aparecer con rayo), golpe a la pantalla |
| Collabs | caminar, pararse a pensar, mirar arriba, BONK y puchero |
| Stats | caminar, girarse de espaldas, mirar atrás orgullosa, puchero furioso, pisotear, lanzar |
| Commissions | apoyada en el mostrador, molesta por el timbre, lanzar el timbre, golpe en la cabeza |
| Raffles | girar manivela, agitar la máquina, alejarse silbando |
| Music | dos saltos fallidos, subirse, girar con el disco, salir disparada, quedar aplastada, levantarse mareada |
| Links | sentada, taparse los ojos, tomar café, ojitos, sonrojarse, lanzar un beso |
| Gags | golpecitos en la pantalla (enorme desde abajo), colgarse de la nav y columpiarse |

11. **Problemas típicos**: pies que patinan, cadera que flota, brazos que atraviesan el cuerpo, tomas con deriva. Cómo se ve cada uno y cómo se arregla.

### Alcance del plan (lo que construye el desarrollador)
- Scripts de Blender: limpieza, bucle, pies fijos y sustituir piernas.
- Conversor e importador de ShaderMotion/BVH a clips de `three.js` (retarget a VRM).
- Biblioteca de poses de mano.
- Capa procedural: mirada, parpadeo, respiración, peso y expresiones.
- Herramienta de dirección con sliders y presets por sección, que exporta a un JSON que lee el sitio.
- La guía en sí, en `docs/guides/mocap/`, con capturas de pantalla.

### Preguntas abiertas
- ¿Prefieres la guía en texto con capturas, en vídeo o mixta?
- ¿Has usado ya SlimeVR o SlimeTora con tus HaritoraX, o empezamos desde la caja?
- ¿Grabas en tu habitación? Importa por el espacio para saltos y caídas: algunas tomas se pueden "fingir" de pie y el exceso lo pone la capa procedural.

---

## C. Panel de control y administración

> **Actualización 23-11-2026:** la ronda de diseño del panel ya está hecha. Todo lo decidido (dirección E "broadcast console", secciones, requisitos de sorteos, recompensas, comisiones, calendario, alarmas y el orden de 7 proyectos) está en `docs/superpowers/specs/2026-11-23-admin-panel-design.md`. Varias preguntas de abajo ya tienen respuesta allí: estadísticas automáticas donde se pueda y a mano para X y Fansly con historial; avisos por Discord y push; admin con el diseño nuevo, en móvil y escritorio. Pendiente: aprobar los mockups y escribir la spec y el plan del proyecto 1.

### Objetivo
Llevar al admin todo lo que el portfolio necesita como **datos reales**. Ahora mismo viene de archivos de contenido y de un backend simulado (`app/(site)/lib/backend.mock.ts`). El bloque construye el **backend real** detrás de la interfaz tipada `app/(site)/lib/backend.ts`.

### Lo que ya existe
- Panel en `app/(legacy)/admin/`: account, audit, codes, fansly, geography, live, raffles (el antiguo), sessions, settings, traffic y users.
- **Autenticación multiusuario**:
  - root más usuarios;
  - contraseña de un solo uso al crear un usuario;
  - llaves de seguridad;
  - WebAuthn;
  - permisos por sección.
- Almacenamiento: **Upstash Redis** en producción y archivos en `data/` en local.
- APIs: `/api/redeem`, `/api/fansly`, `/api/songs`, `/api/admin/*`.

### Lo que hay que construir (spec §7b y §10.5)
1. **Sorteos nuevos**, reescritos desde cero:
   - **login con Discord** (OAuth2);
   - comprobación de que el usuario está en el servidor;
   - **una participación por cuenta y sorteo**;
   - varios sorteos activos a la vez;
   - **ganador elegido a mano** desde el admin;
   - "past winners".

   Implementa `getActiveRaffle`, `discordLoginUrl`, `getRaffleSession` y `enterRaffle`. Por decidir: repetir ganador y anunciarlo en Discord.
2. **Comisiones**:
   - formulario que guarda las solicitudes;
   - estados *en cola → trabajando → entregado*;
   - cartel OPEN/CLOSED, huecos y contadores calculados con esos datos;
   - lista de espera;
   - subida de referencias, porque hoy el campo `.refdrop` no hace nada.

   Implementa `getShopStatus`, `submitCommission` y `joinWaitlist`.
3. **Contenido editable** que hoy está en `app/(site)/content/*.ts`:
   - familia: nombres, datos, historias y fotos;
   - trayectoria: partidas guardadas;
   - colaboradores, con sus redes;
   - estadísticas y su comparación mensual (por decidir: manual o desde APIs);
   - precios de las comisiones;
   - canciones y portadas.
4. **Unificar el admin con el nuevo diseño**: mover o adaptar `(legacy)/admin` y reutilizar la autenticación existente. Por decidir si se rediseña con el lenguaje visual del portfolio (skill `reokiy-design`) o se queda funcional.
5. **Retirar lo viejo** cuando lo nuevo funcione: `/raffles` antiguo y el linktree antiguo (`HomeClient.tsx`).

### Preguntas abiertas
- Estadísticas: ¿las metes a mano cada mes o intentamos leerlas de las APIs (X, Discord, YouTube, Twitch, Fansly)? Muchas APIs no dan seguidores sin claves de pago o tienen límites.
- Sorteos: ¿qué pasa si el ganador no responde? ¿Se repite? ¿Se anuncia solo en la web o también en Discord con un bot?
- Comisiones: ¿te avisa el admin de las solicitudes nuevas (Discord, push, email)?
- ¿Quieres el admin con el diseño nuevo o basta con que funcione bien en el móvil?
- Decisión pendiente del plan 1: girar la manivela a mano **suma una participación sin login** (igual que en el mockup). Con el backend real, ¿la manivela debería abrir el popup de participar?

---

## Otros pendientes menores (sin plan propio)

| Tema | Dónde está | Nota |
|---|---|---|
| Revisión final de la rama del frontend y decidir cómo integrarla (merge, PR) | Rama `portfolio-redesign` | Siguiente paso inmediato |
| Hallazgos menores aplazados durante el plan 1 | `.superpowers/sdd/2026-11-22-portfolio-frontend/progress.md` (líneas `minor (deferred)`) | Los tría la revisión final |
| Secciones sin mockup: `#about` y `#gallery` | Spec §8 | Requieren ronda de diseño |
| Refinar el loader | Spec §8 | El contador pasará a ser el progreso real de carga del 3D (bloque A) |
| Contenido real: textos, cifras, colaboradores | Spec §8 | Llega con el bloque C |
| Cambios respecto al mockup aceptados en el plan 1, pendientes de tu visto bueno | Ledger | Palabra del loader centrada; burbuja de collabs que no se sale de pantalla; confeti visible; disco visible en vuelo; listas con movimiento reducido; tocadiscos escalado entre 768 y 979 px |
| `data/settings.json` tiene `maintenanceMode: true` en git | Repo | Ya estaba así antes; revisar si es intencionado |
| `public/images/Neuer Ordner (8).rar` sin seguimiento | Repo | Decidir si se borra o se ignora |
