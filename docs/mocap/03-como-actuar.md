# 03 · Cómo actuar para la cámara de la web

Antes de grabar cualquier carta, lee esto una vez. Explica **dónde está la pantalla**, **qué parte de tu cuerpo ve la web** en cada encuadre y las reglas que valen para todas las animaciones. Cada carta de `cartas/` las da por sabidas.

## 1. La idea: actúas hacia una pantalla imaginaria

Casi todas las animaciones son de ella **detrás o dentro de la pantalla** del visitante: lo mira, lo toca, se asoma. Tú grabas en VRChat, sin pantalla delante, así que hay que imaginarla siempre en el mismo sitio:

```
        vista desde arriba

           la pantalla (un plano vertical imaginario)
   ────────────────┬────────────────
                   │  ← 40–50 cm: la longitud de tu brazo, un poco doblado
                   │
                  (tú)  mirando de frente, hombros paralelos al plano
```

- **El plano está a un brazo de distancia**, delante de tu pecho, perpendicular al suelo y paralelo a tus hombros. Mantenlo en el mismo sitio en todas las tomas.
- **Su borde inferior** está a la altura de tu **pecho** (más o menos el esternón) cuando estás de pie. Es el borde por el que se asoma en la alerta +18: ver `cartas/01-puerta-18.md`.
- **Tocar el cristal** = que las palmas o los nudillos lleguen al plano. No lo atravieses: si la mano pasa de ese punto se verá como si se hundiera en la pantalla.
- **Mira siempre a la cámara** (la cámara eres «tú viéndote desde el otro lado del cristal»). La mirada hacia un lado solo cuando la carta lo pide.
- Si usas un espejo o una pared de referencia en el mundo de grabación, ponte **de cara a ella** y trátala como la pantalla.

## 2. Qué parte de tu cuerpo ve la web (encuadres)

La web enfoca con cinco cámaras (`data-shot`). El encuadre decide **qué importa en cada toma**: lo que queda fuera de cuadro no se ve, así que no te esfuerces en ello.

| Encuadre | Se ve (desde la coronilla) | Se corta | Cartas donde se usa |
|---|---|---|---|
| `glass` | Cabeza, cuello, hombros y la parte alta del pecho (hasta ~27 % de tu altura bajo la coronilla) | Todo lo de más abajo | Alerta +18 (`leanIn`, `tapGlass`, `pressGlass`, `waveGlass`) |
| `face` | Cabeza y cuello (~22 % de tu altura) | Hombros hacia abajo | Detalles de cara |
| `bust` | De la cabeza a la cintura (~42 % de tu altura) | Caderas y piernas | Tarjetas, cartas de mano, banners |
| `legs` | De los pies a las caderas (~55 %) | La mitad de arriba | Poses con piernas (patadas, columpio) |
| `full` | Cuerpo entero con un poco de aire (104 % de tu altura) | Nada | Casi todo lo demás |

**Consecuencia práctica:** en `glass` y `face` la cara, el cuello, los hombros y las manos a la altura de los hombros hacen todo el trabajo. Las piernas no importan: puedes flexionarlas o echarte hacia atrás si eso te ayuda, mientras la cabeza y los brazos hagan lo correcto. En `full` y `legs` sí cuentan los pies y el equilibrio.

Las alturas se miden respecto a la del avatar: usa siempre **el mismo avatar** que la mascota (Airi, outfit Serene) o la proporción de tus manos y pies no caerá donde debe.

## 3. Reglas para todas las tomas

1. **Posición inicial y final.** Empieza en la pose de partida y **mantenla 1 s**, luego actúa, y termina en la pose final y **mantenla otro segundo**. Con eso la web puede unir esta animación con la anterior y la siguiente sin saltos.
2. **En el sitio.** No des pasos largos. La web mueve a la mascota por la pantalla; tú solo actúas. Las únicas excepciones son las cartas que lo piden (`runSkid`, `walkOff`, `rideIn`…), y aun así acabas más o menos donde empezaste.
3. **Exagera un 20–30 %.** Es un personaje de dibujos, no un vídeo realista. Los gestos pequeños se pierden cuando la cámara está lejos o la mascota va encogida.
4. **Bucles (🔁).** Una animación en bucle debe **acabar como empieza**: misma postura, mismos brazos y misma cabeza. Graba 1–2 ciclos más de la cuenta y recorta el sobrante; que el final se parezca al principio con una diferencia < 3 cm en las manos.
5. **Una vez (▶).** La animación se queda en la **última postura**, así que termina en una postura natural, no a mitad de movimiento.
6. **Lado derecho.** Salvo que la carta diga lo contrario, la mano principal es la **derecha** (la que ves a la izquierda de la pantalla del visitante). Los gestos de «cartel» y «golpear el cristal» van con ella. Si eres zurdo, graba igual con la derecha: la web ya sabe cuál es.
7. **Manos y dedos.** En las cartas con manos visibles (`tapGlass`, `pressGlass`, `stareTry`, `knockScreen`) mantén los dedos **relajados o planos**: puños cerrados a medias o dedos cruzados se leen mal a esa distancia. Comprueba los dedos en la vista previa de Unity antes de dar la toma por buena.
8. **Duración.** Que no sobre nada: solo la carta, más 1 s antes y 1 s después.
9. **No hables ni te rías** durante la toma: los labios no se graban, pero la cabeza se mueve.

## 4. Utilería: se mima, nunca se lleva

Cartel, cuerda, cámara, caña, pelota, taza, carrito… son objetos que **dibuja el código**. Tú los mimas con las manos vacías y tienes que **respetar su tamaño y peso**:

- Algo pesado (la máquina, la caja): las dos manos, hombros hundidos, rodillas flexionadas.
- Algo ligero (una etiqueta, una pelota de papel): dos dedos, muñeca suelta, sin tensión en los hombros.
- Algo que cuelga (la barra, el menú): brazos estirados hacia arriba, **no** flexiones los codos.
- Una **superficie** (cristal, mesa, pared): decide su altura al empezar y no la muevas; las manos «apoyadas» no se deslizan.

## 5. Errores que echan una toma a perder

| Error | Cómo se ve | Arreglo |
|---|---|---|
| Un tracker pierde la señal | Piernas o codos que se retuercen | Reempareja, recalibra, repite |
| Te acercas o alejas de la «pantalla» | Las manos atraviesan el cristal o flotan delante | Ponte una referencia en el mundo y no la pierdas |
| Cabeza que no mira a la cámara | Parece que mira a otro lado | Barbilla al frente; gira solo los ojos si hace falta |
| Bucle con salto | Un «tirón» cada vez que repite | Recorta para que el final = el principio |
| Brazos pegados al cuerpo | No se ve el gesto en `glass` y `bust` | Aleja los codos 15–20 cm del torso |
| Empezar a moverte antes de que corra el segundo de reposo | La web no puede enlazar | Cuenta mentalmente «uno» al empezar |

## 6. Cómo llamar a cada archivo

- El archivo se llama **como la pose en el código**, en `camelCase`: `leanIn.json`, `tapGlass.json`. Si haces varias versiones: `tapGlass_2.json`.
- `boopFallBack` (nombre de la guía antigua) es **`boopBack`** en el código.
- Qué poses existen y cuáles ya tienen clip: `90-estado-de-las-animaciones.md`.
