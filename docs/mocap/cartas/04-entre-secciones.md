# Cartas · Entre secciones (llegadas, salidas, columpio y «¿sigues ahí?»)

**Cómo se ve en la web (referencia):**

![turntable](../img/polish-dark-gag-musicsleep.jpg) ![knock](../img/polish-dark-gag-knock.jpg) ![nav swing](../img/polish-dark-gag-navhang.jpg)


Todo lo que hace por la home **entre** secciones. Lee antes `../03-como-actuar.md`.

## Cómo funciona la escena (para saber qué estás actuando)

1. **Viaje entre secciones.** Al cambiar de sección vuela en arco (geometría de código, `travel.ts`): no es una pose y no hay que grabarlo.
2. **Llegadas.** Al verse la sección a medias, llega con una de **3 variantes al azar**: `runSkid` (corre y derrapa), `dropSquash` (cae y se aplasta) o `rideIn` (llega montada/deslizando). Tras algunas, `yawnArrive` (bostezo) o `outOfBreath` (sin aliento). Se usa en Commissions, Raffles y Links.
3. **Salida.** Al salir la sección de pantalla se va con `walkOff`.
4. **Reposo largo en Música:** `sleepTurntable` (dormida en el plato).
5. **Gags de página:** `hangNav`/`dropFall` (se cuelga del menú y se suelta) y `knockScreen` (tras 9 s sin tocar nada llama al cristal).

**Encuadre:** el del hueco donde cae (`MascotSlot`): Commissions = `bust` (cintura para arriba), Raffles = `full`, Links = `bust` o `full`, Música = `full`, colgada = `full`, `knockScreen` = `face`. **Las llegadas se ven con las piernas casi siempre** (carrera, derrape); grábalas pensando en `full`.

Símbolos: ⭐ grábala primero · ▶ una vez · 🔁 bucle.

---

## ⭐ `runSkid` · llega corriendo y derrapa · ▶ 1,5 s

![runSkid](../ideal/runSkid.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** entra corriendo al hueco de la sección y **frena derrapando** con los brazos abiertos.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, en carrera: **cuerpo inclinado ~14° hacia delante**, un pie delante del otro, brazos doblados ~70° (codos pegados, puños sueltos). Mira a cámara.

**Paso a paso**
1. **0–0,8 s · carrera en el sitio.** Corre **sin avanzar más de 30 cm**: rodillas arriba, brazos en contrafase, ~3 zancadas por segundo, inclinado.
2. **0,8–1,0 s · derrape.** Inclínate **hacia atrás ~8°**, planta ambos pies **abiertos ~22°**, estira los brazos **abiertos a ~65° para equilibrarte**, cabeza un poco atrás.
3. **1,0–1,5 s:** quédate sosteniendo el derrape y recupérate despacio a postura casi neutra.

**Pose final (mantén 1 s):** pies abiertos, brazos abiertos ~60°, cuerpo algo atrás, sonrisa «uf». Sin paso adicional.
**Errores típicos:** avanzar de verdad (los trackers se salen); no frenar de golpe; brazos pegados al cuerpo.
**Archivo:** `runSkid.json`. **Hoy:** procedural. (También la usan las sombras de la cuenta atrás al abrirse la puerta.)

---

## ⭐ `dropSquash` · cae y aterriza agachada · ▶ 1 s

![dropSquash](../ideal/dropSquash.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** cae desde arriba al hueco; aplasta las rodillas al aterrizar y se levanta de un salto con los brazos arriba. También en Journey, Stats y Raffles (primera vez).

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, **de puntillas**, brazos a los lados a ~70° (como cayendo), cabeza algo adelantada (~8°).

**Paso a paso**
1. **0–0,35 s · caída.** Mantente de puntillas, brazos abiertos, piernas ligeramente adelantadas.
2. **0,35–0,45 s · impacto.** **Agáchate de golpe**: rodillas ~100°, torso inclinado ~22°, brazos algo adelante, cabeza abajo. Es un golpe seco (flexiona **rápido**).
3. **0,45–0,65 s:** aguanta aplastada.
4. **0,65–0,85 s · levantarse.** Estira piernas y **sube los brazos en V (~105° más)**, como «¡ta-dá!».
5. **0,85–1 s:** sostén la pose.

**Pose final (mantén 1 s):** de pie, brazos en V, sonrisa. Pose estable.
**Errores típicos:** agacharse despacio (no se lee el impacto); saltar de verdad (puedes perder trackers); olvidar el «ta-dá».
**Archivo:** `dropSquash.json`. **Hoy:** procedural.

---

## `rideIn` · llega deslizándose sentada · ▶ 2 s

![rideIn](../ideal/rideIn.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** desliza hacia el hueco **sentada en el aire** (como en una nube o un carrito) y al final se pone de pie de un salto.

**Cómo posicionarte (pose de partida, mantén 1 s):** como sentada en un taburete alto: **muslos hacia delante ~85°, pantorrillas dobladas ~80°**, espalda inclinada ~8° hacia delante, manos agarrando el borde imaginario a la altura del regazo (brazos doblados ~55°).

**Paso a paso**
1. **0–1,4 s · deslizar.** Mece suavemente la cadera de lado a lado (±5°, ~2 s por ciclo), sigue sentada.
2. **1,4–1,85 s · salto.** **Estira las piernas** hasta ponerte de pie y **separa los brazos ~85° a los lados**, cuerpo algo atrás.
3. **1,85–2 s:** sostén.

**Pose final (mantén 1 s):** de pie, brazos abiertos a los lados, sonrisa a cámara.
**Errores típicos:** no sostener la postura sentada (te hundes); levantarte antes de tiempo; brazos pegados.
**Archivo:** `rideIn.json`. **Hoy:** procedural.

---

## `outOfBreath` · sin aliento, «espera» · ▶ 2 s

![outOfBreath](../ideal/outOfBreath.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** acaba de llegar corriendo: dobla el cuerpo jadeando y levanta un dedo («espera un segundo»).

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, piernas casi rectas, **torso inclinado ~36° hacia delante**, **manos en los muslos** (brazos hacia delante, ~55°), cabeza baja (~12°), hombros caídos.

**Paso a paso**
1. **0–1,1 s · jadeo.** Sube y baja los hombros y el pecho (~1,5 respiraciones/s), cabeza acompañando.
2. **1,1–1,5 s · dedo.** Levanta el **brazo izquierdo de lado hasta ~125°** con **un dedo en alto**.
3. **1,5–2 s:** agita el dedo un poco (±8°) mientras sigues jadeando menos.

**Pose final (mantén 1 s):** torso doblado, brazo izquierdo arriba con un dedo, jadeo suave.
**Errores típicos:** quedarte erguida; olvidar el dedo; jadeo demasiado pequeño.
**Archivo:** `outOfBreath.json`. **Hoy:** procedural.

---

## `walkOff` · se va andando y saluda por encima del hombro · ▶ 2 s

![walkOff](../ideal/walkOff.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** gira y **se aleja de lado** andando; mira atrás y saluda.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, de frente al plano, brazos sueltos.

**Paso a paso**
1. **0–0,6 s · giro.** Gira **82° sobre los talones** hacia tu izquierda (queda de perfil).
2. **0,6–1,1 s · caminar en el sitio.** Pasos cortos (~3,5/s), brazos en balanceo (±22°); no avances más de 30 cm.
3. **1,1–1,6 s · saludo.** **Gira solo la cabeza ~70°** hacia la cámara y **sube el brazo derecho ~130°** ondeando la mano.
4. **1,6–2 s:** sigue saludando, andando.

**Pose final (mantén 1 s):** de perfil, cabeza girada a cámara, brazo derecho saludando.
**Errores típicos:** girar todo el cuerpo hacia la cámara; olvidar el saludo; avanzar con pasos largos.
**Archivo:** `walkOff.json`. **Hoy:** procedural.

---

## `sleepTurntable` · dormida en el plato · 🔁 4 s

![sleepTurntable](../ideal/sleepTurntable.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** sección Música (si no ha dado play): ella **duerme sobre el plato** del tocadiscos, de lado, respirando.

**Cómo posicionarte (pose de partida, mantén 1 s):** **sentada en el suelo (o un banco bajo) con las piernas encogidas** (muslos ~85°, pantorrillas ~105°). **Cadera girada ~78°** a tu derecha (apoyas el costado derecho, como tumbada). Espalda curvada ~30° hacia delante, **cabeza caída** ladeada hacia el hombro (~8°) y bajada ~18°. Brazos cruzados delante (codos ~95°, antebrazos juntos, como un cojín).

**Paso a paso**
1. **0–2 s:** respira muy despacio: el torso sube y baja ~2°, **sin mover cabeza ni brazos**.
2. **2–4 s:** otra respiración; si quieres, un ronquido corto con un leve encogimiento de hombros.

**Pose final (mantén 1 s):** misma postura dormida. Bucle sin saltos.
**Errores típicos:** moverte demasiado (parece despierta); abrir los ojos; cabeza erguida.
**Archivo:** `sleepTurntable.json`. **Hoy:** procedural.

---

## `yawnArrive` · llega bostezando · ▶ 2,5 s

![yawnArrive](../ideal/yawnArrive.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** llega andando adormilada, **se frota un ojo** y **bosteza con los brazos al techo**.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, cabeza algo adelantada (~14°), **mano derecha al ojo** (codo ~110°, antebrazo hacia la cara), otra mano suelta.

**Paso a paso**
1. **0–0,9 s · andar.** Camina en el sitio con pasos lentos (~2/s), frotándote el ojo.
2. **0,9–1,0 s:** baja la mano.
3. **1,0–2,0 s · bostezo.** **Brazos arriba en V ~150°**, cabeza atrás ~26°, torso estirado, boca abierta.
4. **2,0–2,5 s:** baja los brazos y relaja los hombros.

**Pose final (mantén 1 s):** de pie, relajada, hombros caídos.
**Errores típicos:** bostezar sin levantar los brazos; ojos muy abiertos; caminar demasiado rápido.
**Archivo:** `yawnArrive.json`. **Hoy:** procedural.

---

## ⭐ `knockScreen` · llama al cristal · 🔁 3 s

![knockScreen](../ideal/knockScreen.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** tras 9 s sin tocar nada, aparece en **primer plano de cara** (`face`, caja de 540 px) y **llama con los nudillos** a la pantalla: «¿sigues ahí?». También en la cuenta atrás (marco de la puerta).

**Cómo posicionarte (pose de partida, mantén 1 s)**
- De pie, a **~30 cm del plano**, espalda inclinada ~10° hacia delante.
- **Mano izquierda abierta apoyada en el plano** a la altura del hombro (codo ~50°).
- **Mano derecha en puño flojo** a la altura de la cara, antebrazo casi vertical (~40°). Cabeza ladeada ~7° hacia la mano, ojos a cámara.

**Paso a paso**
1. **0–0,6 s · ráfaga.** **Dos golpes secos** con los nudillos (~0,16 s cada uno), mueve **solo muñeca y antebrazo**.
2. **0,6–1,4 s · pausa.** Mano en el aire, **ladea la cabeza ~8°** como escuchando.
3. **1,4–2,0 s:** otra ráfaga de dos golpes.
4. **2,0–3,0 s:** pausa, mirada de «¿hola?».

**Pose final (mantén 1 s):** igual que la de partida.
**Errores típicos:** brazo entero oscilando; golpear con el índice; atravesar el plano; mover la cabeza a cada golpe.
**Archivo:** `knockScreen.json`. **Hoy:** procedural.

---

## ⭐ `hangNav` · colgada del menú · 🔁 2,6 s

![hangNav](../ideal/hangNav.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** gag del columpio (al llegar a Collabs, una vez) y menú de perfil: se cuelga de la barra del menú con **las dos manos** y se balancea.

**Cómo posicionarte (pose de partida, mantén 1 s):** **brazos estirados rectos hacia arriba** (~168° desde el cuerpo, **no flexiones los codos**), manos agarrando una barra imaginaria sobre tu cabeza a la anchura de los hombros. Pies **sin apoyo** (talones levantados o rodillas flexionadas), cabeza algo atrás (~6°).

**Paso a paso**
1. **0–1,3 s:** **balancea el cuerpo de lado a lado** (cadera ±9°, torso ±4°), piernas **colgando y arrastrándose** un poco detrás.
2. **1,3–2,6 s:** vuelta al otro lado. La cabeza hace contrapeso (±5°).

**Pose final (mantén 1 s):** colgada en el centro de la oscilación, brazos rectos. Bucle limpio.
**Errores típicos:** flexionar los codos; apoyar los pies; no balancear la cadera.
**Archivo:** `hangNav.json`. **Hoy:** procedural.

---

## `dropFall` · se suelta y cae · ▶ 1,5 s

![dropFall](../ideal/dropFall.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** final del columpio: **se suelta** de la barra y cae de pie con las piernas pataleando.

**Cómo posicionarte (pose de partida, mantén 1 s):** la final de `hangNav` (brazos arriba, colgada).

**Paso a paso**
1. **0–0,3 s:** **suelta la barra** y abre los brazos en V (~140°), **agítalos** (~7 vaivenes/s, ±18°).
2. **0,3–1,2 s:** **patalea con las piernas** (pasos en el aire, ±12°), cabeza atrás ~14° (gritando).
3. **1,2–1,5 s:** deja de agitarte, brazos aún en alto.

**Pose final (mantén 1 s):** brazos en V, piernas separadas ~14°, cabeza atrás. Pose estable.
**Errores típicos:** brazos que bajan demasiado pronto; saltar de verdad; no patalear.
**Archivo:** `dropFall.json`. **Hoy:** procedural.
