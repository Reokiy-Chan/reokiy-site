# Cartas · Hero (cae del cielo, se frota el chichón y saluda)

**Cómo se ve en la web (referencia):**

![fall](../img/intro-hero-fall.jpg) ![wave landing](../img/intro-hero-wave.jpg)


Es la portada de la home, justo después de la carga. Lee antes `../03-como-actuar.md`.

## Cómo funciona la escena (para saber qué estás actuando)

1. Llega desde la carga en un **vuelo estirado como chicle** y **cae sobre el título** del Hero (el cristal con las letras): el aterrizaje, el aplastamiento («SPLAT») y el rebote son **animación de pantalla (CSS/muelles)**, no de tu cuerpo. En código hoy **no existe** una pose `landSquash`: ese golpe lo hace la web deformando la caja. En el vuelo y la caída se usa `flail` (carta en `01-puerta-18.md`, mismo gesto de brazos en V y gritando).
2. Se **sienta en el borde del título** balanceando las piernas y juega pateando las letras (todo DOM).
3. **Variante B (al azar, 50 %):** antes de jugar se frota el chichón (`rubHead`), se lo quita de encima saludando (`waveHero`) y vuelve a `idle`.
4. Más tarde, **al hacer scroll fuera del Hero** el iris (un círculo) se cierra sobre ella: saluda con `waveHero` a cámara.

**Encuadre:** `full` (cuerpo entero, sin slot propio: la mascota vuela por la web). En un plano general se leen el movimiento de brazos y la cabeza; las manos finas no.

Símbolos: ⭐ grábala primero · ▶ una vez · 🔁 bucle.

---

## `flail` (en el Hero, caída)

![flail](../pose/flail.jpg)
*Referencia aproximada: así queda hoy la pose en la web (clip o procedural). Imita la postura, no el detalle.*

La misma carta que en `01-puerta-18.md` (brazos en V, cabeza atrás, grito, ~1–1,5 s en bucle). Aquí se ve **entera y pequeña**, cayendo: exagera aún más (brazos ±30°, piernas separadas 25°). **No grabes otra**: sirve la de la puerta.

---

## ⭐ `rubHead` · se frota el chichón · 🔁 2,5 s

![rubHead](../ideal/rubHead.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** tras el golpe aterriza sentada en el título y se frota la cabeza con una mano con gesto de «ay». Variante B del Hero, también en el gag del tarro de Raffles y de los cordeles de Collabs.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, pies a la anchura de la cadera, hombros algo caídos, cabeza inclinada ~10° hacia delante (hacia el pecho). La **mano derecha** cuelga; la izquierda queda suelta.

**Paso a paso**
1. **0–0,5 s:** sube la **mano derecha** hacia la coronilla (**brazo de lado, ~135°**, codo hacia fuera, antebrazo curvado hacia dentro) y **apoya los dedos** en lo alto de la cabeza, ligeramente a la derecha.
2. **0,5–2,0 s:** frota en **círculos pequeños** (~3 cm, ~1,5 vueltas/s). Cierra un ojo, encoge el cuello, **cabeza ladeada ~7° hacia la mano**.
3. **2,0–2,5 s:** deja la mano en la cabeza, sin parar de frotar suavemente.

**Pose final (mantén 1 s):** mano en la cabeza, cuello encogido, mirada a cámara de reproche. Acaba como empezó el bucle: **mano a la altura de la coronilla** (< 3 cm de diferencia).
**Errores típicos:** frotar la frente en lugar de la coronilla; brazo pegado a la cabeza sin separar el codo (se pierde la silueta); ir demasiado rápido.
**Archivo:** `rubHead.json`. **Hoy:** procedural.

---

## ⭐ `waveHero` · saludo grande · 🔁 2–3 s

![waveHero](../ideal/waveHero.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** saluda a cámara con el brazo en alto; en el Hero tras frotarse la cabeza, al cerrarse el iris, y en otros sitios como celebración corta (`/c`, login, consola, cuenta atrás).

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, a un brazo del plano, pies a la anchura de la cadera, brazos sueltos, sonrisa a cámara.

**Paso a paso**
1. **0–0,5 s:** sube el brazo **derecho** hacia arriba y hacia un lado hasta **~140°** (la mano queda por encima de la cabeza, un palmo a la derecha), **cabeza ladeada ~6°** hacia ese lado.
2. **0,5–2,5 s:** **ondea la mano** (muñeca ±30°, ~2 vaivenes por segundo, dedos abiertos) con una leve oscilación del brazo (±7°). Sonríe a cámara.
3. **2,5–3 s:** deja el brazo arriba, sin parar la mano más de un instante.

**Pose final (mantén 1 s):** brazo en alto saludando, cabeza ladeada. En bucle, debe acabar con la mano a la misma altura que al empezar.
**Errores típicos:** brazo demasiado bajo (queda fuera de cuadro); movimiento de todo el brazo en vez de la muñeca; mirar a la mano.
**Archivo:** `waveHero.json`. **Hoy:** procedural (en `slots.json` está **desactivada** con `off`, así que no sale ningún clip).
