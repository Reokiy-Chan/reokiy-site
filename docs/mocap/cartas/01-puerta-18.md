# Cartas · Alerta +18 (la puerta con cristal)

**Cómo se ve en la web (referencia):**

![sign (hold)](../img/intro-gate.jpg) ![sign (lean)](../img/intro-gate-lean.jpg) ![knock](../img/intro-glass.jpg) ![press](../img/intro-glass-press.jpg) ![wave](../img/intro-glass-wave.jpg)


Es lo primero que ve cualquier visitante. Lee antes `../03-como-actuar.md` (dónde está la «pantalla» imaginaria y qué encuadre se ve).

## Cómo funciona la escena (para saber qué estás actuando)

1. **Pregunta de edad.** La mascota está junto al cartel «+18». La web elige al azar `holdSign` (presenta el cartel) o `leanSign` (se apoya en él).
2. **Pulsa «yes».** El cartel sale volando y ella **se asoma desde el borde inferior de la pantalla**: la caja donde se dibuja empieza casi toda por debajo del borde y sube en ~0,9 s hasta quedar centrada. Al principio solo se ven **cabeza y manos por encima del borde**. Esa subida la hace la web: **tu cabeza no tiene que subir**.
3. **Acto del cristal** (una de tres versiones al azar):
   - **Golpecitos:** `leanIn` → `tapGlass` en bucle hasta que la lanzan.
   - **Pegada:** `leanIn` → `pressGlass`.
   - **Saludo:** entra por la derecha con `waveGlass`, vuelve al centro y sigue con `leanIn` → `tapGlass`.
4. **La lanzan** (clic o arrastre hacia arriba): `flail` en primer plano mientras sube y se encoge hasta salir.

**Encuadre:** `glass` en todo el acto → se ve **cabeza, cuello, hombros y parte alta del pecho**. Las piernas no importan. Las manos solo se ven a la altura de los hombros o por encima.

**Pantalla imaginaria:** plano vertical a un brazo de distancia; **su borde inferior** (el que ella agarra) está a la altura de tu esternón.

Símbolos: ⭐ grábala primero · ▶ una vez · 🔁 bucle.

---

## ⭐ `leanIn` · agarrarse al borde y llegar al cristal · ▶ 1,5 s + 🔁 2 s

![leanIn](../ideal/leanIn.jpg)
*Referencia de la postura ideal (el texto de la imagen está en inglés).*

**Qué ve el visitante:** tras pulsar «yes», ella aparece **agarrada al borde inferior de la pantalla**, se impulsa y acaba inclinada hacia el cristal mirándolo a los ojos. Es la primera animación de las tres versiones del acto.

**Cómo posicionarte (pose de partida, mantén 1 s)**
- De pie, a un brazo del plano, pies a la anchura de la cadera.
- **Imagina un reborde horizontal (el borde de la pantalla) delante de tu esternón.**
- **Las dos manos agarran ese reborde desde arriba**, como quien se aúpa en un muro: codos hacia fuera y doblados ~90°, muñecas dobladas, dedos **curvados** (garra suave, no puños). Los nudillos quedan a la altura de las orejas o algo más abajo.
- **Cabeza baja**, barbilla hacia el pecho, **ojos hacia arriba, a la cámara**. Hombros algo subidos (esfuerzo).
- Tu cabeza **no sube ni baja** en toda la toma.

**Paso a paso**
1. **0–0,4 s · asomada.** Sigue agarrada. Ladea la cabeza ~10° a la derecha y vuelve, sin soltar el reborde.
2. **0,4–1,0 s · «me aúpo».** Estira los codos a la vez: hombros suben ~5 cm y el pecho se adelanta hacia el plano. Las manos **resbalan hacia abajo y delante** por el reborde hasta quedar **planas, a la altura de los hombros**, palmas hacia el plano, sin tocarlo.
3. **1,0–1,5 s · llegar al cristal.** Inclina la espalda ~10° hacia delante y la cara a ~30 cm del plano. **La barbilla sube**: mira a los ojos del visitante, no al plano.
4. **Reposo (2 s):** sostén la postura y respira (hombros y cabeza muy leves). La web lo deja en bucle mientras espera.

**Pose final (mantén 1 s):** espalda ~10° adelantada, codos ~90°, manos abiertas a la altura de los hombros, cabeza ladeada ~5° a la derecha, mirando a la cámara por encima de las manos. De aquí arrancan `tapGlass` y `pressGlass`: **no te muevas más de 3 cm** al terminar.

**Errores típicos**
- Subir o bajar la cabeza en vez de dejar que lo haga la web: parece que rebota.
- Soltar el reborde demasiado pronto: se pierde el gesto de agarrarse.
- Terminar con las manos a la cintura: quedan fuera de cuadro.

**Archivo:** `leanIn.json` (`leanIn_2.json` para una segunda versión).
**Hoy en la web:** clip `Idle|Lean` asignado en `/lab/anim`; la pose procedural `lean` es la referencia (espalda ~10°, cabeza arriba ~28°, antebrazos ~−95°).

---

## ⭐ `tapGlass` · golpecitos al cristal · 🔁 2–3 s

![tapGlass](../ideal/tapGlass.jpg)
*Referencia de la postura ideal (el texto de la imagen está en inglés).*

**Qué ve el visitante:** llama al cristal con los nudillos, inclinando la cabeza entre golpes. Dura hasta que la lanzan, así que debe aguantar sin cansar.

**Pose de partida (1 s):** la pose final de `leanIn`. Mano izquierda abierta y apoyada en el plano a la altura del hombro.

**Paso a paso**
1. Mano derecha: **puño flojo a la altura del hombro**, antebrazo casi vertical.
2. **Tres golpes seguidos** con los nudillos (~0,2 s cada uno), moviendo **solo muñeca y antebrazo**; codo y hombro quietos.
3. Entre ráfagas, **ladea la cabeza ~8°** hacia la mano, como escuchando, y vuelve.
4. **Pausa 0,6–0,8 s** con la mano en el aire y repite 2–3 ráfagas.

**Pose final (1 s):** igual que la de partida; la mano derecha vuelve al punto de arranque (bucle).
**Errores típicos:** brazo entero oscilando (parece un saludo); golpear con el índice; mover la cabeza al ritmo del golpe; atravesar el plano.
**Archivo:** `tapGlass.json`. **Hoy:** clip `knockglass` en bucle (el tic del tobillo viene de este clip).

---

## `pressGlass` · pegada al cristal · 🔁 3 s

![pressGlass](../ideal/pressGlass.jpg)
*Referencia de la postura ideal (el texto de la imagen está en inglés).*

**Qué ve el visitante:** se aplasta contra el cristal con las dos palmas y la mejilla se pega despacio.

**Pose de partida (1 s):** pose final de `leanIn`.

**Paso a paso**
1. **Dos palmas planas contra el plano** a la altura de los hombros, dedos abiertos hacia arriba, codos hacia fuera ~20°. Tocan el plano, no lo atraviesan.
2. **Inclínate** (espalda 12–18° adelantada) hasta que la **mejilla derecha** casi roce el plano; ladea la cabeza ~10°.
3. **Aplástate despacio (2 s)** moviendo hombros y espalda, no las manos: las palmas **no resbalan**.
4. Ojos en la cámara por encima del brazo.

**Pose final (1 s):** palmas pegadas, máxima presión; el bucle vuelve a ese punto.
**Errores típicos:** manos que resbalan; hombros a las orejas; mirar al plano.
**Archivo:** `pressGlass.json`. **Hoy:** procedural.

---

## `waveGlass` · asomarse por un lado y saludar · ▶ 2 s

![waveGlass](../ideal/waveGlass.jpg)
*Referencia de la postura ideal (el texto de la imagen está en inglés).*

**Qué ve el visitante:** entra por el lado derecho (la caja es el doble de ancha y se desliza desde ese borde), saluda a lo grande y la web la lleva al centro.

**Pose de partida (1 s):** de pie, **girada ligeramente a tu izquierda** (hombro derecho adelantado, mirando a la cámara por encima del hombro), como tras una pared a tu derecha. Brazo interior (hacia el centro de la pantalla) pegado al cuerpo.

**Paso a paso**
1. **0–0,5 s:** asoma la cabeza, curiosa, ladeada ~9° hacia el centro.
2. **0,5–1,7 s:** sube el brazo interior **por encima de la cabeza** y saluda en ondas amplias (±25°, 4–5 vaivenes), sonriendo.
3. **1,7–2 s:** baja el brazo despacio, **medio paso hacia el centro** y gira los hombros de cara al plano.

**Pose final (1 s):** de cara al plano, centrada, manos a la altura de los hombros (arranque de `leanIn`/`tapGlass`).
**Errores típicos:** saludar con el brazo pegado al cuerpo; olvidar el medio paso final.
**Archivo:** `waveGlass.json`. **Hoy:** procedural.

---

## ⭐ `idle` · reposo · 🔁 4–6 s

![idle](../ideal/idle.jpg)
*Referencia de la postura ideal (el texto de la imagen está en inglés).*

**Dónde sale:** en toda la web cuando no hace otra cosa.

**Qué hacer:** de pie y relajada, pies a la anchura de la cadera, brazos colgando con **codos algo doblados**. Cambios de peso cada ~2 s, respiración visible (~1 cm), cabeza casi quieta, leve sonrisa a la cámara. Sin gestos bruscos. **El final debe parecerse al principio.**

**Errores típicos:** moverse demasiado; balancearse como un metrónomo; congelarse como un maniquí.
**Archivo:** `idle.json` (`idle_2.json`). **Hoy:** procedural (pendiente decidir qué clip usar).

---

## ⭐ `holdSign` · presenta el cartel · ▶ 2 s + 🔁 3 s

![holdSign](../ideal/holdSign.jpg)
*Referencia de la postura ideal (el texto de la imagen está en inglés).*

**Dónde sale:** pregunta de edad; el cartel está a su derecha (a tu izquierda mirando a la pantalla).

**Pose de partida (1 s):** de pie, algo girada hacia el cartel, mano libre en la cadera.

**Paso a paso**
1. **0–1 s:** extiende el brazo derecho hacia el cartel, de lado, a la altura del pecho, **palma arriba**, dedos abiertos, como un presentador. Brazo a ~50° del cuerpo.
2. **1–2 s:** sostén, sonríe a la cámara, ladea la cabeza ~8°.
3. **Bucle 3 s:** brazo extendido con balanceo suave de cadera (±5°).

**Pose final (1 s):** brazo extendido hacia el cartel, mano libre en la cadera.
**Errores típicos:** brazo demasiado bajo; señalar con el dedo; mirar al cartel en vez de a la cámara.
**Archivo:** `holdSign.json`. **Hoy:** clip `Sit`.

---

## `leanSign` · apoyada en el cartel · 🔁 3 s

![leanSign](../ideal/leanSign.jpg)
*Referencia de la postura ideal (el texto de la imagen está en inglés).*

**Pose de partida (1 s):** de pie, cuerpo girado hacia el cartel (a tu derecha).

**Paso a paso**
1. **Apoya costado y codo derecho** en el cartel imaginario: cuerpo ~10° hacia él, cadera desplazada, antebrazo apoyado (codo ~85°).
2. **Mano izquierda a la altura de la cabeza**, saludando despacio (muñeca ±35°, ~2 veces/s), brazo casi recto.
3. Cabeza ladeada ~14° hacia el cartel, sonrisa tranquila, mirando a la cámara.

**Pose final (1 s):** igual que la de partida.
**Errores típicos:** apoyarte de verdad con peso (los trackers se mueven); saludar con la mano pegada al cuerpo.
**Archivo:** `leanSign.json`. **Hoy:** clip `Lean`.

---

## ⭐ `flail` · lanzamiento · 🔁 1–1,5 s

![flail](../ideal/flail.jpg)
*Referencia de la postura ideal (el texto de la imagen está en inglés).*

**Dónde sale:** cuando la lanzan. Se ve en primer plano, sin moverse, ~0,3 s; luego sube y se encoge hasta salir por arriba. Corta y frenética.

**Pose de partida (1 s):** la final de cualquier versión del acto: de cara al plano, manos a la altura de los hombros.

**Paso a paso**
1. **Brazos arriba, abiertos en V** (~120°), agitándolos rápido (~6 veces/s, ±25°).
2. **Cabeza atrás ~15°**, boca abierta (un grito), piernas separadas ~20°.
3. Si puedes, **despega los talones** con saltitos, cuerpo ligero.

**Pose final (1 s):** brazos en V, cabeza atrás, en pleno movimiento (la web la saca de pantalla antes de pararse).
**Errores típicos:** gestos pequeños; brazos delante en vez de a los lados; ciclos lentos.
**Archivo:** `flail.json`. **Hoy:** clip `fliying` en bucle (`flail@gag:agegate`, capa «encima»).
