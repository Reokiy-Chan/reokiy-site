# Cartas · Pantalla de carga (la mascota mira, tantea y recibe el boop)

**Cómo se ve en la web (referencia):**

![peek](../img/intro-loader-peek.jpg) ![beside](../img/intro-loader-beside.jpg) ![sit](../img/intro-loader-sit.jpg) ![face](../img/intro-loader-face.jpg)


Es lo primero que ve el visitante tras la alerta +18 (o nada más entrar si ya la pasó). Lee antes `../03-como-actuar.md` y `01-puerta-18.md`.

## Cómo funciona la escena (para saber qué estás actuando)

1. **Cuatro disposiciones al azar** (`pickVariant('loader', 4)`, nunca repite la anterior). En todas ella está **delante del logo/palabra de carga** mientras la barra sube:
   - **Asomada por abajo:** `bust`; solo cabeza, torso y la mano que alcanza asoman por el borde inferior de la pantalla.
   - **Al lado:** `bust`; a la derecha del logo, inclinada hacia él.
   - **Sentada sobre las letras:** `full`; usa `sitLogo`.
   - **Cara a pantalla completa:** `face`; la cabeza llena la pantalla.
2. Mientras carga hace `stareTry` (en la variante sentada, `sitLogo`): mira a cámara y **tantea la pantalla con la mano**.
3. **Al llegar al 100 %** se hace «boop» sola: `boopBack`; cae hacia atrás con los brazos arriba y sale disparada hacia arriba, de ahí viaja al Hero.

**Encuadre:** el de cada disposición (`bust` / `full` / `face`, ver tabla en `03-como-actuar.md`). Graba **siempre con la cabeza, el cuello, los hombros y la mano principal** bien visibles; en `face` solo importan cabeza y cuello.

Símbolos: ⭐ grábala primero · ▶ una vez · 🔁 bucle.

---

## ⭐ `stareTry` · mira y tantea la pantalla · 🔁 4,5 s

![stareTry](../ideal/stareTry.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** durante toda la carga ella lo mira, acerca la mano a la pantalla, **duda** y la retira; otra vez, y otra. Es lo que más se ve de toda la carga, así que debe ser agradable en bucle.

**Cómo posicionarte (pose de partida, mantén 1 s)**
- De pie, a un brazo del plano imaginario, pies a la anchura de la cadera, hombros paralelos al plano.
- Brazos colgando relajados, codos algo doblados. Cabeza recta, **ojos a la cámara**, leve sonrisa.
- La pantalla que vas a tantear está **delante de tu pecho, a ~45 cm**.

**Paso a paso**
1. **0–1,1 s · reposo.** Respira, mira a cámara. Un parpadeo y un leve ladeo de cabeza (~5°).
2. **1,1–2,0 s · alcanzar.** Sube la mano **derecha** despacio, brazo casi recto hacia delante (~80° de elevación), dedos **planos y sueltos**, palma hacia el plano. La cabeza avanza unos 4° hacia la mano.
3. **2,0–2,9 s · duda.** A ~8 cm del plano **frena**: la mano **tiembla un poco y se echa atrás ~3 cm** (como quien no se atreve a tocar), cabeza ladeada.
4. **2,9–3,9 s · retirar.** Baja la mano de vuelta al costado, sin prisa; sonríe de lado.
5. **3,9–4,5 s · reposo** otra vez. Mismo punto que el inicio.

**Pose final (mantén 1 s):** igual que la de partida (bucle): brazos sueltos, mirada a cámara. La mano baja **< 3 cm** de donde empezó.

**Errores típicos:** tocar de verdad el plano (debe dudar antes); mirar a la mano en vez de a cámara; movimiento brusco al retirar; puño cerrado.
**Archivo:** `stareTry.json` (`stareTry_2.json` si haces otra). **Hoy en la web:** procedural (sin clip asignado en `slots.json`).

---

## ⭐ `sitLogo` · sentada sobre el logo · 🔁 4,5 s

![sitLogo](../ideal/sitLogo.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** solo en la disposición «sentada sobre las letras» (`full`). Está **sentada en el borde del logo**, balancea las piernas y hace el tanteo de `stareTry` con la mano.

**Cómo posicionarte (pose de partida, mantén 1 s)**
- **Sentada en un reborde imaginario a la altura de tu cadera/rodilla**: si grabas de pie, **flexiona las rodillas ~90° como si estuvieras en un taburete alto** (muslos hacia delante, ~88° respecto al torso), o siéntate de verdad en un banco bajo del mundo de grabación.
- Espalda recta, ligeramente atrás (~4°). **Las piernas cuelgan** desde la rodilla, pantorrillas ~80° dobladas.
- Brazos sueltos, mirada a cámara. El plano imaginario está a un brazo delante.

**Paso a paso**
1. **0–1 s:** balancea las pantorrillas con suavidad, **una adelante y otra atrás** (ciclo ~2,4 s, ±18°).
2. **1–2,9 s:** a la vez, haz el tanteo de `stareTry`: mano **derecha** adelante, duda, retirada.
3. **2,9–4,5 s:** vuelve a reposo; el balanceo de piernas **no se interrumpe**.

**Pose final (mantén 1 s):** sentada, brazos sueltos, piernas en mitad del balanceo; debe coincidir con el inicio.

**Errores típicos:** piernas rígidas (parece una estatua); balanceo demasiado grande (se sale del encuadre); tanteo con el brazo del lado equivocado.
**Archivo:** `sitLogo.json`. **Hoy:** procedural.

---

## ⭐ `boopBack` · boop y salir disparada · ▶ ~1,5 s

![boopBack](../ideal/boopBack.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** la barra llega al 100 %: **algo la golpea en la nariz** («boop»), echa la cabeza y el cuerpo atrás con los brazos al aire y la web la lanza hacia arriba.

**Cómo posicionarte (pose de partida, mantén 1 s):** de pie, a un brazo del plano, la **mano derecha extendida al frente a ~35 cm** de tu cara, dedo índice hacia el centro del plano, ojos bizcos hacia la punta de la nariz. Pies a la anchura de la cadera.

**Paso a paso**
1. **0–0,2 s · boop.** Parpadea y **echa la cabeza atrás ~30°** de golpe; los ojos se abren.
2. **0,2–0,8 s · tambaleo.** Todo el cuerpo se **inclina hacia atrás** (espalda ~15–20°, cadera ~14°), **los dos brazos suben a los lados ~140°**, se agitan un poco (como pierde el equilibrio). Si puedes, **talones fuera del suelo**.
3. **0,8–1,5 s · queda congelada** un instante en esa pose de «¡ah!» con la boca abierta; la web hace el resto (sale despedida).

**Pose final (mantén 1 s):** cuerpo atrás, brazos en alto ~140°, cabeza atrás. Es una pose desequilibrada: **no la sostengas con peso**, solo apóyate un segundo en los talones.

**Errores típicos:** ir demasiado lenta; brazos pegados al cuerpo; no echar la cabeza atrás (se pierde el golpe); girar el torso en vez de inclinarlo.
**Archivo:** `boopBack.json` (en la guía antigua `boopFallBack`). **Hoy:** procedural; reutilizada también en `/c` y el popup de canje.
