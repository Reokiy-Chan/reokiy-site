# Airi como mascota 3D en la web (fase 1)

Estado: **borrador para aprobar** (2026-11-22). Parte del bloque A de `docs/superpowers/2026-11-22-trabajo-pendiente.md`.
Base técnica: el spike `docs/avatar-spike/report.md` (three.js con shader tipo lilToon, outfits exportados por separado, sandbox `/lab`).

## Intención

La web es un portfolio-juguete guiado por una mascota. Hoy hay 8 cápsulas punteadas (`MascotSlot`) que marcan dónde va: `#hm`, `#cm` (collabs), `#sm`, `#jm`, `#cm` (commissions), `#rm`, `#mm` y `#lm`.

Esta fase pone a **Airi en 3D, con su aspecto de VRChat**, en esos huecos. **Todavía no actúa**: eso llega con las animaciones de captura de movimiento (bloque B). Por ahora "está viva": respira, se balancea un poco, parpadea y sigue el cursor con la cabeza.

## Objetivos

- Airi en 3D en el hueco de mascota visible, con el mismo tamaño y posición que la cápsula. El layout no se mueve.
- Fidelidad del spike: shader tipo lilToon, sombras suaves, pelo mate, outline.
- Vida procedural:
  - respiración: escala leve del pecho o columna, en un ciclo de ~4 s;
  - balanceo de cadera y cabeza;
  - parpadeo con el blendshape de la base, cada 2–6 s al azar;
  - la cabeza y el cuello giran hacia el cursor con límites (±35° en horizontal y ±20° en vertical, con amortiguación).
- Pose de reposo natural: brazos bajados, no en pose T.
- **Un solo lienzo WebGL compartido** y el modelo cargado **una sola vez**.
- El outfit se elige con una constante de configuración. **Por defecto: Serene** (decisión del usuario, 2026-11-22).

## Fuera de alcance (fases siguientes)

- Las acciones de cada hueco (tendera, abrazando la máquina, reapareciendo...) y los gags del catálogo. Dependen del bloque B.
- Viajar animada entre secciones. En esta fase solo hay un fundido de entrada y salida al cambiar de hueco.
- Físicas de pelo y ropa (spring bones).
- Los 6 avatares de la familia.

## Anti-objetivos (fallar aunque funcione)

- Que la página cargue o vaya más lenta por la mascota:
  - el primer render del sitio no espera al 3D;
  - el 3D se carga después del loader;
  - 60 fps en un escritorio medio.
- Que se vea "genérica" (MToon o plástico) en vez de como en VRChat.
- Que tape textos, botones, popups o la barra de navegación.
- Que salga en móvil o con movimiento reducido de forma molesta.

## Restricciones

- Por debajo de 768 px **no hay mascota** y **no se descarga nada** del 3D.
- `prefers-reduced-motion`:
  - Airi aparece en pose de reposo, **quieta**: sin balanceo ni seguimiento del cursor;
  - el parpadeo se mantiene, porque no es movimiento de pantalla;
  - el cambio de hueco es instantáneo.
- Si WebGL falla, o el modelo no carga, se quedan las cápsulas como hoy, sin error visible.
- Licencia: la base de Airi es de uso libre (lo comprobó el usuario). La licencia del outfit elegido debe revisarse antes de publicar.
- Nueva dependencia de runtime permitida: `three`. Es la única. Se carga con `import()` dinámico para que no pese en el bundle inicial.
- La caption `.act` sigue visible solo con `?mockup`.
- CSS con ámbito por id, como el resto (`npm run scope`).

## Enfoques considerados

| | Elegido | Por qué |
|---|---|---|
| **A. Un lienzo fijo compartido** que dibuja a Airi sobre el hueco visible | ✅ (lo eligió el usuario) | Una carga, un contexto WebGL; permite que viaje en el futuro |
| B. Un lienzo por hueco | ✗ | 8 contextos WebGL, el modelo subido varias veces a la GPU, límite de contextos del navegador |
| C. Vídeo o sprites renderizados | ✗ | Solo tenía sentido si la licencia no dejaba publicar el modelo. No reacciona al cursor |

## Diseño

### Lienzo y posicionamiento
- Un `<canvas>` `position:fixed; inset:0; pointer-events:none`, montado una vez en `Portfolio.tsx`.
  - Va por **encima de las secciones y por debajo de la nav, los popups (`<dialog>` en top layer) y el gate/loader**. En la práctica, `z-index` justo por debajo del de la nav.
- Cada `MascotSlot` registra su `.body` en un registro compartido: contexto React o módulo, decisión del builder.
- Un `IntersectionObserver` dice qué huecos están en pantalla. El **hueco activo** es el que tiene más área visible.
- En cada frame se lee el `getBoundingClientRect()` del hueco activo y se dibuja con `renderer.setViewport` y `setScissor` en ese rectángulo.
  - Así sigue a las secciones fijadas y a los efectos de scroll sin lógica propia por sección.
- **Una sola Airi a la vez.** Al cambiar el hueco activo, sale con un fundido corto (opacidad del lienzo o del material, ~200 ms) y entra en el nuevo.
- Mientras se dibuja a Airi, la cápsula de ese hueco se oculta (una clase en `.m`). Si no hay modelo, la cápsula sigue.
- Encuadre: de la cabeza a los pies dentro del rectángulo de la cápsula, con la cámara fija por hueco (la misma para todos en esta fase). Los huecos son de 80–150 px de ancho y 150–290 de alto. El ratio de píxeles se limita a 2.
- El render se para cuando no hay ningún hueco visible, la pestaña está oculta o el loader o el gate están activos.

### Modelo y pipeline
- Nueva exportación **con esqueleto y blendshapes**. El GLB actual es una malla fija.
  - Se amplía `tools/unity/WebSpikePrepare.cs` (o un `ExportGlbSkinned`) para escribir los huesos humanoides, la piel y los blendshapes de la cara (parpadeo y los que existan).
  - Se mantiene el bake por outfit, que ya funciona.
- Los parámetros de material van en un `mats.json` junto al GLB, y las texturas extra de lilToon (máscaras de sombra, matcap, etc., que UniGLTF no exporta) como WebP en `tex/`. Todo vive en `public/mascot/<outfit>/` y cuenta dentro del presupuesto. *(Ajuste al escribir el plan: meterlas en el GLB obligaría a reescribir el binario, y servirlas sueltas cuesta lo mismo.)*
- Optimización con `npx @gltf-transform/cli`, solo como herramienta y no como dependencia: texturas a WebP o KTX2, mallas con meshopt, y resize a 1024 como máximo.
  - Presupuesto: **≤ 8 MB** por outfit transferido.
  - Un comando nuevo, `python tools/avatar.py publish --outfit <slug>`, deja `public/mascot/<slug>/airi.glb`, `mats.json` y `tex/*.webp`.
- El shader del visor (`docs/avatar-spike/three/outfits.html`) pasa a un módulo TypeScript del sitio, `app/(site)/mascot/`, con el material tipo lilToon, el PCSS y el outline.

### Luz y tema
- Fondo transparente: se ve la sección de detrás.
- Luz principal y ambiente como en el spike.
- En tema claro, el ambiente sube un poco para que no quede oscura sobre fondo claro. Lo ajusta el builder con capturas en los dos temas.

### Carga
- Empieza cuando el loader termina y el navegador está ocioso (`requestIdleCallback`), solo en ≥ 768 px y con WebGL disponible.
- `import('three')` y el loader de GLTF con el decodificador de meshopt, todo dinámico.

## Lo que se deja al builder

- Dónde vive el registro de huecos: contexto o módulo.
- La curva exacta de la vida procedural y del fundido.
- El z-index concreto.
- El nombre de los blendshapes de parpadeo, que se mira en el export.
- La pose de reposo de brazos: rotación de hombros y codos aplicada por código sobre los huesos.

## Decisiones tras la revisión (llamadas mías, corregibles)

- **Listón de fidelidad: el look actual del spike**, tal como se ve en `/lab`. Cerrar las diferencias pendientes con VRChat no es requisito de esta fase. Las principales son la sombra del pelo en la cara y los metales.
- **Arreglos por outfit:**
  - en la exportación con esqueleto se rehacen solo para el outfit por defecto, **Serene**: pie plano con `High heels_OFF`=100, la subida por la plataforma y el aplanado del empeine de las medias;
  - el resto de outfits queda a mejor esfuerzo;
  - la pose de brazos bajados se aplica por código y se comprueba que no rompe esos arreglos.
- **Sombras:** mapa de 1024–2048 ajustado al cuerpo; con huecos de 80–150 px no hace falta más. Si no se llega a 60 fps, se baja.
- **Límite de 16 texturas:** se comprueba en la implementación con `renderer.capabilities.maxTextures`. Si algún material lo supera, se desactivan sus funciones menos visibles (orden: 3.ª capa → 2.ª capa → matcap).
- **Recorte:** Airi se dibuja siempre recortada (scissor) al rectángulo del hueco, intersectado con el área visible del ancestro que recorte (`overflow` o `clip-path`), si lo hay. Ocupa exactamente el sitio de la cápsula, que ya estaba aprobado en el mockup, así que no tapa nada nuevo.
- **Hosting:** los GLB comprimidos (≤ 8 MB cada uno) se suben a git en `public/mascot/`. La licencia lo permite y Vercel los sirve como estáticos.
- **Exportador:** el usuario autoriza instalar **UniGLTF** (paquete `com.vrmc.gltf`, gratuito y de código abierto) **solo en la copia de trabajo** (`D:/Reo1-spike`, o `D:/Reo1-webgl` si hace falta). Lo usamos para exportar esqueleto, piel y blendshapes. El proyecto original no se toca.
- **Unity:** está en esta máquina (`D:/2022.3.22f1`). La copia de trabajo `D:/Reo1-spike` ya está importada, así que la exportación la hace el agente en local.

## Criterios de terminado

- Airi visible en los 8 huecos al hacer scroll por la web, sin mover el layout. La herramienta visual compara con el mockup: solo debe cambiar el contenido de las cápsulas.
- 60 fps en escritorio con Airi en pantalla. El 3D no retrasa el LCP.
- En < 768 px no se pide ningún `.glb` ni `three` (se verifica en la pestaña de red).
- Movimiento reducido: Airi quieta.
- Sin WebGL: cápsulas.
- Tema claro y oscuro revisados.
- `npx tsc --noEmit`, `npm run build` y `npm run scope` limpios.
