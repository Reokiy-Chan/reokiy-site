# De la toma grabada a la animación lista · tutorial (Unity → Blender)

Para después de grabar (la grabación está en `README.md`). Aquí conviertes los `.json` de Json2Anim en clips, los pasas a Blender, los limpias con botones y los dejas listos para la web. Primera vez: ~1 hora. Después, 5 minutos por toma.

```
public/anim/*.json ──Unity──► .anim ──Unity (MocapBake)──► .bvh ──Blender (panel Mocap)──► .glb / .bvh limpio ──► me lo pasas
```

Todo lo que usas está en el repo: `tools/unity/MocapBake.cs` y `tools/blender/mocap_tools.py`.

---

## Flujo rápido (automático, el que vas a usar)

Una vez montado (partes A1–A3), grabar una toma hasta verla lista son estos pasos:

1. **Graba** como siempre y exporta con Json2Anim. Deja el `.json` en cualquier carpeta de `E:\linktree\public\anim\` (o arrástralo a la ventana del visor).
2. **Unity abierto** con el proyecto `D:\reo1\Airi Crimson` y `Avatar_MocapPreview` en la escena: en unos segundos convierte solo la toma y la deja en `public\anim\baked\`. En la consola sale `[MocapAuto] … -> baked/…`. Se apaga o enciende en **TaaDev → Mocap → Auto-bake watcher (toggle)**.
3. **Abre `http://localhost:3474/lab/anim`** (con `npm run dev`). En «Tomas» verás cada toma cruda como ⏳ en cola o ✓ convertida, y la convertida en «Convertidas, sin editar».
4. **Edita en el visor**, con vista previa en vivo sobre la mascota: recorte (dos deslizadores), cerrar bucle, suavizar, cadera, pies al suelo y dedos. Se ve el cierre del bucle en la tarjeta de abajo.
5. **Guarda** con el nombre de la carta: queda en `public\anim\ready\<nombre>.json`. Ese archivo es el que usará la web.

Blender ya no es necesario para esto. Se queda para lo que el visor aún no hace (por ejemplo **Plant feet**, que fija los pies al suelo con IK) y para retoques a mano en el Graph Editor.

---

## Parte A · Unity: de `.json` a `.bvh` (una vez la preparación, luego 2 min por toma)

### A1 · Importar el importador (una vez)
1. Abre `D:\reo1\Airi Crimson` con Unity 2022.3.22f1. La primera carga tarda mucho (reimporta todo); es normal.
2. **Assets → Import Package → Custom Package…** → elige `C:\Users\NICKE\Downloads\JsonAnimImporter_v1.1.unitypackage` → **Import**.
3. Debe aparecer el menú **TaaDev** arriba. No muevas ni renombres la carpeta `JsonAnimImporter`.
4. En Project: clic derecho en `Assets` → **Create → Folder** → `Mocap`.

### A2 · Instalar mi script (una vez)
1. Copia `E:\linktree\tools\unity\MocapBake.cs` a `D:\reo1\Airi Crimson\Assets\Editor\` (crea la carpeta `Editor` si no existe).
2. Unity compila solo. Si sale algún error rojo en la Console, cópiamelo y lo arreglo.
3. Aparece el menú **TaaDev → Mocap → Bake clips to BVH**.

### A3 · Avatar de prueba (una vez)
1. En la escena, clic derecho sobre tu avatar en la Hierarchy → **Duplicate** → renómbralo **`Avatar_MocapPreview`**. Oculta el original (casilla del Inspector).
2. Comprueba en el Inspector que su **Animator** tiene un Avatar humanoide. *Nunca* subas esta copia a VRChat.

### A4 · Convertir cada toma
1. **TaaDev → Anim Importer → Select file & Import clip** → elige un `.json` de `E:\linktree\public\anim\…`.
2. Guárdalo en `Assets/Mocap/` con un nombre claro de carta (`idle.anim`, `holdSign.anim`, `stareTry.anim`…). Los `export_…` ponles ya el nombre de lo que son.
3. **Keyframe reduction: apagada.**
4. Comprueba que se ve bien: arrastra el `.anim` sobre `Avatar_MocapPreview` y dale a ▶. Mira si los dedos funcionan. Para el ▶, nada se guarda.

### A5 · Sacar el `.bvh`
1. En Project, selecciona uno o varios `.anim` de `Assets/Mocap` (Ctrl+clic para varios).
2. **TaaDev → Mocap → Bake clips to BVH**.
3. Se abre la carpeta `D:\reo1\Airi Crimson\MocapBVH\` con un `.bvh` por clip (30 fps, con dedos).

---

## Parte B · Blender: limpiar y retocar

### B1 · Instalar Blender (una vez)
Descarga Blender 4.x desde blender.org (gratis) e instálalo. Ábrelo y deja la escena por defecto.

### B2 · Cargar el panel (cada vez que abres Blender, 10 s)
1. Arriba, pestaña **Scripting**.
2. **Open** → `E:\linktree\tools\blender\mocap_tools.py` → **▶ Run Script**.
3. Vuelve a la pestaña **Layout**. En la vista 3D pulsa **N** y busca la pestaña **Mocap** de la barra lateral.

### B3 · Una toma
1. Borra lo de la escena por defecto (cubo, cámara, luz) con **A** y **X**.
2. Botón **Import BVH** → elige un `.bvh` de `MocapBVH`. Aparece el esqueleto animado. Pulsa **Espacio** para verlo.
3. Con el esqueleto seleccionado, trabaja el panel **en este orden**:

| Paso | Botón | Para qué |
|---|---|---|
| 1 | **Trim** | En la Timeline de abajo pon *Start* y *End* en el fotograma donde empieza y acaba la carta (mantén ~1 s de la pose inicial/final). Pulsa Trim. |
| 2 | **Hips in place** | "Lock": cadera fija en X/Z (la web mueve a la mascota, tú solo actúas). "Remove drift": quita solo la deriva lineal y conserva el vaivén. Empieza por Lock. |
| 3 | **Ground feet** | Sube o baja la cadera para que el tobillo más bajo toque el suelo (arregla pies flotando o hundidos). |
| 4 | **Plant feet** | Detecta cuándo cada pie está apoyado y lo fija con IK mientras dura el apoyo, y luego lo hornea a fotogramas. Si dice "No foot contacts found", sube *Floor tolerance*. *Ease in/out* suaviza el despegue del pie (3 fotogramas va bien). Tarda unos segundos. |
| 5 | **Smooth** | Quita temblor de los trackers. Radio 2 es suave; sube a 4–6 si tiembla mucho. Más alto = movimiento más blando. |
| 6 | **Finger amount** | Slider 0–1.5. 1 = dedos como los grabaste; 0 = manos neutras. Pulsa **Apply** cada vez que lo cambies. **Restore** vuelve a lo grabado. |
| 7 | **Close loop** | Solo en cartas 🔁. Mezcla los últimos N fotogramas hacia el primero para que el bucle no dé salto. |

Cada botón se deshace con **Ctrl+Z**.

### B4 · Retoques que el panel no hace (a mano, aprende esto)
- **Mover un hueso concreto:** Modo Pose (Ctrl+Tab con el esqueleto), selecciona el hueso, ábrelo en el **Graph Editor** (cambia un panel a ese editor) y arrastra los puntos de la curva. Para ver solo ese hueso, activa *Only Show Selected*.
- **Pie que resbala:** usa **Ground feet** y luego **Plant feet** (paso 3-4). Si aún se ve mal en una toma concreta, es que el pie estaba en el aire de verdad: sube *Floor tolerance* poco a poco o corrígelo a mano en el Graph Editor.
- **Cortar una toma larga en varias cartas:** en la Timeline marca el Start/End de la primera carta → Trim → **Export** → deshaz (Ctrl+Z varias veces o reimporta el `.bvh`) y repite para la siguiente.

### B5 · Exportar (una toma)
1. En la sección **Folders** del panel, comprueba **JSON out** = `E:\linktree\public\anim\ready\` (ya viene puesta) y **BVH in** = `D:\reo1\Airi Crimson\MocapBVH\`.
2. En **Name** escribe el nombre de la carta (`idle`, `tapGlass`…). Si lo dejas vacío usa el nombre del `.bvh`.
3. Pulsa **Export for web (.json)**. Se guarda directo en la carpeta, sin ventana. Pulsa ↻ en el visor y ya está.

> No uses **glTF** para la web: la exportación glTF de Blender deforma los giros de brazos y piernas (lo comprobamos con la toma `idle`). **BVH** sirve para guardar tu versión editada y volver a abrirla.

### B6 · Volcar todas las tomas de golpe (lote)
Cuando ya sabes qué ajustes te gustan, la sección **Batch** procesa todos los `.bvh` de la carpeta *BVH in* y deja un `.json` por cada uno en *JSON out*, sin tocar nada más:
1. Marca los pasos: *Hips in place*, *Ground feet* (vienen marcados), y si quieres *Plant feet*, *Smooth*, *Finger amount* (usa el valor del slider).
2. Los archivos cuyo nombre acaba en `_loop` (por ejemplo `idle_loop.bvh`) cierran además el bucle y se guardan como `idle.json`.
3. Pulsa **Process whole folder**. Al acabar sale un mensaje abajo con `n/n files done`; si alguna toma falla, dice cuál y sigue con las demás.

El lote **no recorta** (no sabe qué parte de cada toma quieres). Para las tomas largas, recórtalas a mano en una por una (B3 paso 1) y expórtalas con el botón de arriba.

---

## Parte C · Verla en la web (visor de animaciones)

Con el servidor de desarrollo encendido (`npm run dev`), abre **`/lab/anim`** (solo existe en dev).

1. Deja tus `.json` exportados de Blender en `public/anim/ready/` (el nombre del archivo es el de la carta) y pulsa ↻, o arrástralos a la ventana.
2. Elige la animación en la lista. Se ve sobre la mascota real, con sus materiales.
3. Controles: ▶/⏸ (o Espacio), ◀ ▶ un fotograma (flechas), barra de tiempo, velocidad 0,1×–2×, bucle, cámaras Frente/Lado/3-4/Cara, ratón para girar.
4. **Dedos:** el slider cambia la intensidad en directo, para decidir qué valor poner en el panel de Blender.
5. **Esqueleto original:** dibuja el esqueleto del clip al lado, para comparar.
6. **Cierre del bucle:** muestra cuánto difiere el primer y el último fotograma (menos de 2° es un bucle limpio).

Si la pose no se parece a la que grabaste, mira primero que el avatar `Avatar_MocapPreview` esté en su T-pose normal antes de hacer Bake.

## Antes de pasármelas
- [ ] Empieza y acaba en la pose de la carta (Trim hecho).
- [ ] Cadera sin derivar (Hips in place) y pies apoyados (Ground / Plant feet).
- [ ] Bucles (🔁) cerrados.
- [ ] Dedos al nivel que te guste.
- [ ] Exportado como `.json` (no glTF) con el nombre de la carta.

## Si algo falla
| Problema | Qué hacer |
|---|---|
| No existe el menú *TaaDev → Mocap* | El script no compiló. Mira la Console de Unity y pásame el error. |
| "No encuentro un avatar humanoide" | Falta `Avatar_MocapPreview` en la escena, o su Avatar no es Humanoid. |
| Esqueleto del `.bvh` mirando hacia atrás o tumbado | Importa de nuevo con el botón **Import BVH** del panel (ya trae los ejes buenos). Si sigue, dímelo. |
| Las piernas giran raro en una toma | Un tracker se perdió. Repite la grabación; es más rápido que arreglarlo. |
| El panel Mocap no aparece | Re-ejecuta el script en Scripting y mira que el esqueleto esté seleccionado. |
| Los botones salen en gris | Selecciona el esqueleto y comprueba que tiene animación (se ve en la Timeline). |

> Aviso: los scripts los he escrito sin poder abrir Unity ni Blender, así que la primera toma servirá de prueba. Si algo no cuadra, pásame el mensaje de error y lo corrijo.
