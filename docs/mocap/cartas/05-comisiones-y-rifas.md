# Cartas · Commissions (mostrador) y Raffles (máquina de cápsulas)

**Cómo se ve en la web (referencia):**

![counter](../img/polish-dark-shm-0.jpg) ![ladder](../img/polish-dark-shm-1.jpg) ![cash](../img/polish-dark-shm-2.jpg) ![hugging](../img/polish-dark-rm-0.jpg) ![inside the dome](../img/polish-dark-rm-1.jpg) ![on top](../img/polish-dark-rm-2.jpg)


Las dos secciones de «tienda» de la home. Lee antes `../03-como-actuar.md`.

## Cómo funciona la escena (para saber qué estás actuando)

**Commissions.** Ella es la **tendera detrás del mostrador** (`bust`: se ve de la cabeza a la cintura; caja de 310×320 px). La web dibuja mostrador, etiquetas de tarifa, escalera, cajón, grapadora y dinero.
1. **Al llegar** a veces cuenta dinero (`countCash`, 1 de cada 3 veces) hasta que pulsas una tarifa.
2. **Si pulsas una tarifa** (3 variantes): baja una escalera (`ladderDown`) o cierra el cajón de golpe (`slamDrawer`), después **coge la etiqueta** (`takeTag`) y **la lee** (`readTag`).
3. **Botón de pedir:** la grapa y te la da (`staple`).
4. **Cerrar la tienda** (cartel «closed»): dormita en el mostrador (`dozeCounter`).

**Raffles.** Ella está junto a la **máquina de cápsulas** (`full`, caja de 140×270 px, pequeña): se ve el cuerpo entero a poco tamaño, así que **exagera los gestos de brazos y cuerpo** (las manos finas casi no se leen).
1. **Warm-up (show):** gira la manivela (`crank`); a la 3.ª vuelta salta la tapa y hace el gag de la lupa/silbido/escoba (ver `04-entre-secciones.md`).
2. **Sorteo real:** abre la cápsula (`openCapsule`), la atrapa (`catchCapsule`).
3. **Gags sueltos:** `kickCrank` (patada a la máquina), `magnifier` (lupa), `digDome` (cava un agujero, 404), `rollAway` (se va rodando).

Símbolos: ⭐ grábala primero · ▶ una vez · 🔁 bucle.

---

# COMMISSIONS · mostrador (`bust`, cintura para arriba)

## ⭐ `countCash` · cuenta el dinero · 🔁 3 s

![countCash](../ideal/countCash.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** al llegar a la sección, **cuenta billetes**, pasándolos de una mano a otra, **hasta que eliges tarifa**. Se repite sin parar.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, **mostrador imaginario a la altura de tu cintura**. Torso inclinado ~8° hacia delante, **cabeza baja ~22°** mirando a las manos. **Las dos manos a la altura del pecho, delante**, codos ~100° con los antebrazos casi horizontales, como sosteniendo un fajo de billetes: **mano izquierda sujeta el fajo, derecha lo recorre**.

**Paso a paso**
1. **0–1 s:** con el pulgar de la derecha, **«pasa los billetes»** uno a uno: la mano sube y baja ~3 cm (~8 pasadas/s), el fajo en la izquierda.
2. **1–2,2 s:** mueve la cabeza un poco de lado a lado (±5°) como contando. Una micro-pausa a mitad (como perder la cuenta).
3. **2,2–3 s:** vuelve al ritmo del inicio.

**Pose final (mantén 1 s):** igual que la de partida (bucle).
**Errores típicos:** manos demasiado bajas (el mostrador esconde); mirar a cámara (debe mirar al dinero); dedos en puño.
**Archivo:** `countCash.json`. **Hoy:** procedural.

---

## ⭐ `takeTag` · coge la etiqueta · ▶ 1,5 s

![takeTag](../ideal/takeTag.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** estira el brazo, **coge una etiqueta de tarifa** y la trae a la cara.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, a un brazo del plano; brazos sueltos, mirada al frente. **La etiqueta cuelga delante y arriba, a la altura de tu frente y ~20 cm a la derecha.**

**Paso a paso**
1. **0–0,5 s · alcanzar.** Sube el brazo **derecho** hacia arriba y a un lado (~165°), **cabeza hacia atrás ~18°** mirando la etiqueta. Pellizca **entre dos dedos** (es de papel, ligera).
2. **0,5–0,8 s:** tira un poco hacia ti.
3. **0,8–1,2 s · a la cara.** Baja el brazo y **dobla el codo ~110°** acercando la etiqueta a ~25 cm de la cara; **cabeza adelante ~16°**.
4. **1,2–1,5 s:** sostén.

**Pose final (mantén 1 s):** codo doblado, etiqueta a la altura de los ojos, cabeza inclinada hacia ella. De aquí sigue `readTag`.
**Errores típicos:** brazo demasiado bajo (no se ve); sujetar con toda la mano (parece pesada); no acercar la etiqueta a la cara.
**Archivo:** `takeTag.json`. **Hoy:** procedural.

---

## ⭐ `readTag` · lee la etiqueta de cerca · ▶ 2 s

![readTag](../ideal/readTag.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** sostiene la etiqueta con **las dos manos** y la lee asintiendo. También en login (escribiendo), `/c` y los Términos.

**Cómo posicionarte (pose de partida, mantén 1 s):** **dos manos delante del pecho** (~45° de brazo, codos ~100°), sujetando una **tarjeta pequeña** a la altura del esternón (pulgares arriba). Cabeza baja ~24° mirando a la tarjeta. Torso inclinado ~6°.

**Paso a paso**
1. **0–0,8 s:** asiente con la cabeza (±7°, un ciclo), moviendo solo los ojos de izquierda a derecha como leyendo.
2. **0,8–1,4 s:** acerca la tarjeta ~10 cm a la cara, torso adelante ~8°.
3. **1,4–2 s:** la **baja y la apoya** en el mostrador imaginario (manos a ~20 cm más abajo), sin soltarla.

**Pose final (mantén 1 s):** tarjeta apoyada, cabeza inclinada, mirada a cámara.
**Errores típicos:** manos demasiado abiertas (no se ve que sujeta algo); olvidar el asentimiento; mirar a cámara mientras lee.
**Archivo:** `readTag.json`. **Hoy:** procedural.

---

## `ladderDown` · baja la escalera · 🔁 2 s

![ladderDown](../ideal/ladderDown.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** variante de «elegir tarifa»: **baja por una escalera** hacia el mostrador, agarrándose.

**Cómo posicionarte (pose de partida, mantén 1 s):** **brazos arriba a ~118°** agarrando los peldaños (como un cabo), codos **casi estirados** (no flexiones), torso 5° adelante. Rodillas ~40° para empezar a bajar.

**Paso a paso (ciclo)**
1. **0–0,5 s:** baja una mano ~15 cm (la otra queda arriba). Una pierna baja, la otra se flexiona ~80°.
2. **0,5–1 s:** cambia de mano y de pierna.
3. **1–2 s:** repite (2 ciclos). Hazlo **en el sitio**, sin avanzar ni bajar de verdad.

**Pose final (mantén 1 s):** agarrada, rodillas flexionadas, cabeza ligeramente baja (−8°).
**Errores típicos:** brazos pegados al cuerpo; avanzar; sin ritmo de manos.
**Archivo:** `ladderDown.json`. **Hoy:** procedural.

---

## `slamDrawer` · cierra el cajón de golpe · ▶ 1 s

![slamDrawer](../ideal/slamDrawer.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** variante de «elegir tarifa» (y error en el login): **empuja un cajón con un golpe seco** y mira a cámara.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, **brazos delante ~48°**, codos ~25° doblados, manos abiertas a la altura del vientre (cajón imaginario abierto delante de la cintura).

**Paso a paso**
1. **0–0,3 s:** **empuja con las dos manos hacia delante y abajo**, torso inclinado ~22°, cabeza abajo.
2. **0,3–0,45 s:** golpe seco, **frena en seco**.
3. **0,45–0,7 s:** vuelve a erguirte y **mira a cámara con cara de «¿qué?»** (cabeza arriba).
4. **0,7–1 s:** sostén.

**Pose final (mantén 1 s):** erguida, manos en el borde, mirada a cámara.
**Errores típicos:** empujar despacio (no suena); olvidar la mirada a cámara.
**Archivo:** `slamDrawer.json`. **Hoy:** procedural.

---

## ⭐ `staple` · grapa el ticket · ▶ 1 s

![staple](../ideal/staple.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** al pulsar «pedir», ella **golpea una grapadora con la palma**. También en login (éxito) y consola.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, **grapadora imaginaria sobre el mostrador a la altura de tu cintura, delante de la mano derecha**. Brazo derecho a ~90° hacia delante, mano abierta con la palma hacia abajo, ~25 cm sobre la grapadora; izquierda suelta.

**Paso a paso**
1. **0–0,2 s:** sube la mano (antebrazo ~30°) como preparando el golpe.
2. **0,2–0,45 s:** **golpe seco hacia abajo** con la palma, torso adelante ~10°, cabeza adelante ~8°.
3. **0,45–0,6 s:** rebote y deja la mano.
4. **0,6–1 s:** **asiente satisfecha** (~10°) y mira a cámara.

**Pose final (mantén 1 s):** mano apoyada en la grapadora, cabeza ligeramente inclinada.
**Errores típicos:** golpear con el puño; despacio; pasar de la altura del mostrador.
**Archivo:** `staple.json`. **Hoy:** procedural.

---

## ⭐ `dozeCounter` · dormita sobre el mostrador · 🔁 4 s

![dozeCounter](../ideal/dozeCounter.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** tras cerrar la tienda, **dormita apoyada en los brazos sobre el mostrador**. También en la cuenta atrás (a los 30 s) y la consola (mantenimiento).

**Cómo posicionarte (pose de partida, mantén 1 s):** **mostrador imaginario a la altura del pecho**. **Torso doblado ~38° sobre él**, antebrazos cruzados apoyados delante (codos ~100°, brazos ~78° hacia delante), **la frente descansa sobre los brazos**: cabeza bajada ~42° y ladeada ~12°.

**Paso a paso**
1. **0–2 s:** respira muy despacio; **el torso sube ~2° y baja**, sin mover brazos ni cabeza.
2. **2–4 s:** una micro-sacudida de cabeza (como un cabeceo) a ~3 s y vuelve.

**Pose final (mantén 1 s):** misma postura. Bucle sin saltos.
**Errores típicos:** moverte demasiado; cabeza recta (parece despierta); apoyar peso real (los trackers se mueven).
**Archivo:** `dozeCounter.json`. **Hoy:** procedural.

---

# RAFFLES · máquina de cápsulas (`full`, ~140 px de ancho: exagera)

## ⭐ `crank` · gira la manivela · 🔁 2 s por vuelta

![crank](../ideal/crank.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** gira la **manivela de la máquina** a la altura del pecho; también en login (llave de seguridad).

**Cómo posicionarte (pose de partida, mantén 1 s):** **manivela imaginaria delante del pecho, a ~40 cm**, plano vertical. **Las dos manos en el mango** (una sobre otra), codos ~70° doblados, brazos ~38° adelante. Torso adelante ~7°, cabeza hacia abajo ~14° mirando la manivela. Piernas separadas a la anchura de los hombros, **ligeramente flexionadas** (es dura).

**Paso a paso**
1. **0–2 s · una vuelta.** **Dibuja un círculo de ~25 cm de diámetro** en el plano con las dos manos (sentido de las agujas del reloj mirando a la pantalla); el pecho acompaña con un balanceo leve (±3°).
2. **2–4 s:** segunda vuelta, igual.

**Pose final (mantén 1 s):** manos en el punto más bajo del círculo. Bucle: la mano acaba donde empezó (< 3 cm).
**Errores típicos:** círculo demasiado pequeño; manos separadas; ritmo irregular.
**Archivo:** `crank.json`. **Hoy:** procedural.

---

## `kickCrank` · patea la máquina · 🔁 1 s

![kickCrank](../ideal/kickCrank.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** hace la pataleta: **da patadas a la máquina** que no gira (o sacude el gag de la tapa).

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, de frente, brazos **ligeramente adelante y abiertos (~24°)**, cabeza algo atrás (−6°). **Cadera algo atrás**, pierna izquierda plantada, la derecha se prepara para la patada hacia delante.

**Paso a paso (ciclo 1 s)**
1. **0–0,5 s:** **patea hacia delante con la pierna derecha**: rodilla ~110° al máximo, pie a ~20 cm de la máquina imaginaria, sin tocar.
2. **0,5–1 s:** recoge la pierna y plántala; el torso se balancea.

**Pose final (mantén 1 s):** de pie estable, igual que al inicio.
**Errores típicos:** golpear de verdad; perder el equilibrio; patada muy baja.
**Archivo:** `kickCrank.json`. **Hoy:** procedural.

---

## `catchCapsule` · atrapa la cápsula al vuelo · ▶ 1,5 s

![catchCapsule](../ideal/catchCapsule.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** sorteo real: **una cápsula sale volando** y la atrapa con las dos manos.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, de frente, manos abiertas a los costados, mirada hacia arriba-izquierda.

**Paso a paso**
1. **0–0,45 s · alcanzar.** Sube los dos brazos al frente (~110°), manos abiertas y **cabeza atrás ~26°** siguiendo el vuelo.
2. **0,45–0,65 s · atrapar.** **Cierra las manos juntas** y llévalas al pecho de golpe.
3. **0,65–1,2 s:** doblada hacia delante, cabeza abajo (~24°) mirando lo que sostienes en cuenco, **brazos ~52°, codos ~95°**.
4. **1,2–1,5 s:** sostén.

**Pose final (mantén 1 s):** manos en cuenco a la altura del pecho, mirando hacia abajo. De aquí sigue `openCapsule`.
**Errores típicos:** manos abiertas al final; mirar a cámara en vez de la cápsula; sin el «golpe» al atrapar.
**Archivo:** `catchCapsule.json`. **Hoy:** procedural.

---

## ⭐ `openCapsule` · abre la cápsula · ▶ 2 s

![openCapsule](../ideal/openCapsule.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** gira las dos mitades de la cápsula, **la abre** y enseña lo que hay dentro. Sorteo real, consola de admin.

**Cómo posicionarte (pose de partida, mantén 1 s):** **dos manos delante del pecho** (brazos ~62°, codos ~100°), agarrando una cápsula del tamaño de una pelota de tenis (una mitad cada mano).

**Paso a paso**
1. **0–0,3 s:** cabeza adelante ~20° mirando.
2. **0,3–1,0 s · girar.** **Gira las muñecas en sentidos contrarios** (±50°, ~1,5 ciclos/s) como desenroscando.
3. **1,0–1,2 s:** separa las manos (~10 cm).
4. **1,2–1,7 s · mostrar.** La **mano derecha sube y avanza** (brazo +22°) mostrando el contenido, cabeza ligeramente atrás (−4°).
5. **1,7–2 s:** sostén.

**Pose final (mantén 1 s):** mano derecha adelante con la palma arriba, mostrando; cabeza algo atrás.
**Errores típicos:** girar con todo el brazo; no separar las manos; mirada a cámara durante el giro.
**Archivo:** `openCapsule.json`. **Hoy:** procedural.

---

## `magnifier` · mira con la lupa · 🔁 4 s

![magnifier](../ideal/magnifier.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** examina algo con una **lupa**: Collabs, 404, popup de canje, `/c`.

**Cómo posicionarte (pose de partida, mantén 1 s):** **lupa imaginaria en la mano derecha, a ~30 cm de la cara**, brazo ~88° al frente, codo ~108° doblado; la **izquierda sostiene algo a la altura del pecho** (brazo ~35°). Torso adelante ~14°, cabeza ladeada ~8° hacia la derecha. Un ojo ampliado: guiña el otro.

**Paso a paso**
1. **0–2 s:** **gira la cabeza** de izquierda a derecha (±16°, ~1 ciclo cada 3 s) como escaneando.
2. **2–4 s:** vuelve. Acércate un poco (~4 cm) a mitad del ciclo.

**Pose final (mantén 1 s):** igual que la de partida (bucle).
**Errores típicos:** lupa demasiado cerca (la cara se tapa); mover los dos brazos a la vez; no guiñar.
**Archivo:** `magnifier.json`. **Hoy:** procedural.

---

## `digDome` · cava un agujero · ▶ 2,5 s

![digDome](../ideal/digDome.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** (404 y escena del domo) **se sienta y cava** con las dos manos, y al final **asoma un brazo** de un salto.

**Cómo posicionarte (pose de partida, mantén 1 s):** **agachada/sentada** (muslos ~85°, pantorrillas ~80°), torso inclinado ~20° hacia delante, **cabeza baja ~14°**, las dos manos como palas delante a la altura del vientre (brazos ~48°).

**Paso a paso**
1. **0–1,8 s · cavar.** **Mueve las dos manos alternando arriba y abajo** (±22°, ~1,5 ciclos/s) como excavando.
2. **1,8–2,1 s · asoma.** Se endereza (torso ~−2°), **el brazo derecho sale disparado de lado ~130°** y la cabeza sube ~16°.
3. **2,1–2,5 s:** sostén.

**Pose final (mantén 1 s):** sentada, brazo derecho en alto, cabeza erguida.
**Errores típicos:** cavar en silencio (sin esfuerzo); olvidar el brazo final.
**Archivo:** `digDome.json`. **Hoy:** procedural.

---

## `rollAway` · se va rodando · ▶ 2 s

![rollAway](../ideal/rollAway.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** se hace una bola y **se aleja rodando** (casi ~310° de giro).

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, brazos sueltos.

**Paso a paso**
1. **0–0,4 s · hacerse bola.** **Agáchate en cuclillas** (muslos ~112°, pantorrillas ~130° doblados), **torso inclinado ~40°, cabeza metida ~30°**, brazos abrazando las rodillas (codos ~105°).
2. **0,3–1,8 s · rodar.** **Gira la cadera hacia el lado** (~310° en total, es un movimiento **imaginario**: no ruedes de verdad, simula con balanceo de hombros y cabeza).
3. **1,8–2 s:** sostén.

**Pose final (mantén 1 s):** en cuclillas, hecha bola.
**Errores típicos:** rodar de verdad (pierdes trackers); quedarte erguida; no recoger las rodillas.
**Archivo:** `rollAway.json`. **Hoy:** procedural.
