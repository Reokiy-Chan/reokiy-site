# Cartas · Sala de cuenta atrás (su sombra)

**Cómo se ve en la web (referencia):**

![room](../img/new-countdown-room.jpg) ![throw](../img/new-countdown-throw.jpg) ![rod ready](../img/new-countdown-fish-hold.jpg) ![cast](../img/new-countdown-fish-cast.jpg) ![reel](../img/new-countdown-fish-reel.jpg)


Lee antes `../03-como-actuar.md` (reglas generales). **Esta escena es distinta**: no se ve a la mascota, solo **su sombra** proyectada en el suelo.

## Cómo funciona la escena (para saber qué estás actuando)

1. **Sala oscura con un reloj gigante.** El visitante ve una **sombra 3D real del mismo modelo, vista desde atrás y estirada** sobre el suelo, delante de él. Tú actúas **de espaldas a la cámara** (el visitante te ve la nuca).
2. **Es una silueta:** importan los **brazos y piernas grandes y legibles**, no los dedos ni la cara. Exagera un 30–40 % (más que en el resto de la web). Cabeza y hombros marcan la intención.
3. **Encuadre:** `full`. Vales con el cuerpo entero visible; no cuentan los detalles pequeños.
4. **Objetos dibujados por el código:** la caña y la pelota. Los **mimas** con las manos vacías.
5. **Dos eventos aleatorios nuevos** (cada ~25–45 s): **te lanza una pelota** (`throwWind` + `throwIt`) y **pesca una pelota** que rueda desde la puerta (`fishHold` → `fishWind` → `fishCast` → `fishReel`).
6. **Poses que ya existen y se reutilizan** (no hay que grabar nada nuevo):

| Momento | Pose | Estado |
|---|---|---|
| Reposo de la sombra | `idle` | reutiliza |
| Últimos 10 s, «ahí viene», charla al azar | `stareTry` 🔁 | reutiliza |
| Se asoma al minuto completo | `leanIn` ▶ 1,6 s | reutiliza |
| Charla al azar (saluda) | `waveGlass` | reutiliza |
| Caricias en la sombra | `blush` ▶ 4 s | reutiliza |
| Si nadie viene, se duerme | `dozeCounter` 🔁 | reutiliza |
| Susto (la puerta se agita) | `flail` ▶ 1 s | reutiliza |
| Tú llamas a la puerta | `knockScreen` ▶ 2 s | reutiliza |
| Pulsas el botón «golpear» | `cheekyCover` ▶ 1,4 s | reutiliza |
| Una pelota le cae encima («ay») | `rubHead` ▶ 1,5 s | reutiliza |
| A cero (todos celebran y se van) | `waveHero` y luego `runSkid` | reutiliza |
| **Te lanza una pelota** | `throwWind` + `throwIt` | **nuevas** |
| **Pesca una pelota** | `fishHold`, `fishWind`, `fishCast`, `fishReel` | **nuevas** |

Easter egg «crew» (escribir «crew» o pulsar 4 veces): otras sombras toman prestadas poses ya hechas (gato `stareTry`, conejo `holdCup`, chibi `waveGlass`, alto `idle`, zorro `outOfBreath`). No hay nada que grabar.

Símbolos: ⭐ grábala primero · ▶ una vez · 🔁 bucle.

---

## ⭐ `throwWind` + `throwIt` · te lanza una pelota · ▶ 0,4 s + 0,2 s

![throwWind](../ideal/throwWind.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** la sombra arma el brazo derecho y lo lanza **hacia el visitante**. Graba las dos como **un solo lanzamiento continuo**; la web lo corta en dos (`throwWind` hasta el punto más atrás, `throwIt` desde ahí).

**Qué significa para ti:** de espaldas a la cámara, la «pantalla» es la cámara/visitante delante de ti. Tiras **hacia delante, hacia la pantalla**.

**Cómo posicionarte (pose de partida, 1 s):** de espaldas a la cámara, de pie, pies a la anchura de la cadera, brazos colgando, **pelota imaginaria en la mano derecha** (del tamaño de una pelota de tenis), cabeza al frente.

**Paso a paso**
1. **0–0,4 s · armar (`throwWind`).** Brazo derecho **arriba y atrás** de la cabeza (hombro ~165° hacia arriba, codo ~70° flexionado, desplazado ~22° hacia fuera). **El brazo izquierdo sale hacia delante** para equilibrio (~60° delante, ~20° abierto). Tronco inclinado ~10° atrás y **girado ~25° lejos de la cámara**. **Rodilla izquierda levantada** ~38° (muslo) y 50° (pierna).
2. **0,4–0,6 s · lanzar (`throwIt`).** El brazo **cruza el cuerpo en un latigazo** hacia delante (hombro de ~165° a ~40°, codo estira de ~70° a ~10°). El tronco pasa de -10° a +16° y se gira ~15° hacia el frente. **La rodilla baja y el pie izquierdo se apoya** (el muslo ~-22°, rodilla ~10°). La cabeza baja ~10°.
3. **0,6 s en adelante:** mantén el follow-through.

**Pose final (1 s):** tronco adelantado ~16°, brazo derecho extendido hacia delante y abajo, peso sobre el pie izquierdo.

**Errores típicos:** lanzar con el codo pegado; olvidar la rodilla (la silueta pierde fuerza); lanzar por un lado en vez de hacia la cámara; tomas largas: el lanzamiento entero dura **menos de 0,7 s**.

**Archivo:** `throwWind.json` y `throwIt.json` (o una sola toma `throw.json` que cortaré). **Hoy en la web:** procedural.

---

## ⭐ `fishHold` · sujeta la caña · 🔁 2 s

![fishHold](../ideal/fishHold.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** la silueta con una caña apuntando hacia delante y abajo, balanceándose un poco, cabeza baja siguiendo el hilo. Es también **la pose entre los otros pasos**.

**Cómo posicionarte (pose de partida, 1 s):** de espaldas a la cámara, de pie. **Las dos manos delante de la barriga**, a ~30 cm, **agarrando una caña imaginaria que apunta hacia delante y abajo** (unos 30° bajo la horizontal). Codos ~40° doblados y a ~14° del cuerpo; hombros relajados. Tronco ~3° hacia atrás, cabeza ~10° baja.

**Paso a paso**
1. Mantén la caña quieta y deja **un vaivén diminuto** de los antebrazos (±2°, ~2,4 s por ciclo).
2. La cabeza baja (~10°) mirando dónde cae el hilo.
3. Cierra el ciclo en la misma postura.

**Pose final (1 s):** igual que la de partida.

**Errores típicos:** caña demasiado vertical (se lee como un bastón); codos separados; mover los hombros.

**Archivo:** `fishHold.json`. **Hoy:** procedural.

---

## `fishWind` · caña atrás · ▶ 0,5 s

![fishWind](../ideal/fishWind.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** la caña pasa por encima del hombro, el peso va al pie de atrás y el tronco se inclina y gira.

**Pose de partida (1 s):** la de `fishHold`.

**Paso a paso**
1. **0–0,5 s:** los dos brazos suben **~100° más** hasta quedar **por encima de la cabeza, apuntando atrás**; codos se doblan ~70°. 
2. El **tronco se inclina ~12° hacia atrás** y **gira ~18° lejos de la cámara**; la cabeza ~6° atrás.
3. **La pierna derecha (trasera) se carga:** el muslo sube ~10° y el peso se va a ese pie.

**Pose final (1 s):** caña tendida atrás sobre el hombro, tronco girado ~18°.

**Errores típicos:** subir solo el brazo derecho; no girar el tronco (la silueta queda plana).

**Archivo:** `fishWind.json`. **Hoy:** procedural.

---

## `fishCast` · el latigazo · ▶ 0,25 s

![fishCast](../ideal/fishCast.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** la caña restalla hacia delante y el hilo vuela.

**Pose de partida (1 s):** la final de `fishWind`.

**Paso a paso**
1. **0–0,22 s:** **latigazo**: los dos brazos vuelven **hacia delante** (de ~152° a ~40°), antebrazos se estiran (de ~70° a ~20°). El tronco pasa de -12° (atrás) a +12° (adelante) y **se des-gira** hacia la cámara. La cabeza baja ~14°.
2. El **pie delantero (izquierdo) da un paso corto** hacia delante: muslo ~-18°, rodilla ~12°.
3. **Mantén el final un instante** (una pausa para que el hilo caiga).

**Pose final (1 s):** brazos adelante y abajo, tronco adelantado, un pie adelantado.

**Errores típicos:** dar el paso antes de lanzar; frenar el brazo a medias; mover los hombros hacia arriba.

**Archivo:** `fishCast.json`. **Hoy:** procedural.

---

## `fishReel` · recoge contra el tirón · 🔁 2 s

![fishReel](../ideal/fishReel.jpg)
*Referencia de la postura ideal (el texto de la imagen esta en ingles).*

**Qué ve el visitante:** se inclina hacia atrás contra el tirón del pez/pelota, con las piernas plantadas; una mano gira el carrete.

**Pose de partida (1 s):** la de `fishHold`.

**Paso a paso**
1. **0–0,6 s · 3 tirones.** Los brazos tiran hacia ti **3 veces** (~14° de amplitud) con el tronco yendo atrás ~6° cada vez.
2. **0,6–2 s · recoger.** La **mano izquierda gira el carrete** en círculos pequeños (~28°, ~1,5 vueltas/s); la derecha mantiene tensa la caña. El **tronco queda inclinado ~14–20° atrás**.
3. **Piernas plantadas:** pie izquierdo adelantado (muslo ~-24°, rodilla ~14°), cadera ~6° hacia atrás, cabeza ~12° adelante.

**Pose final (1 s):** igual que la de partida del bucle (tronco ~14° atrás, brazos tensos).

**Errores típicos:** carrete sin ritmo; olvidar la cadera y las piernas (en silueta son lo más visible); soltar la caña con una mano.

**Archivo:** `fishReel.json`. **Hoy:** procedural.
