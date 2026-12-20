# 02 · Grabar una toma (5 min por toma)

Primera vez: prueba con `idle` (`cartas/01-puerta-18.md`): es fácil y comprueba que todo funciona.

## 1. Grabar

1. **Abre Json2Anim antes** y espera a «Monitoring client log file...». Déjalo abierto.
2. Inicia VRChat en VR con los trackers.
3. Cámbiate al **avatar de la mascota** (Airi / Serene).
4. Entra al mundo [AnimRecStudio](https://vrchat.com/home/world/wrld_210c3cfe-3fc9-48e4-9a9f-f5ff31cb4ea5/info) → **Invite Me** → acepta. Mejor solo (Invite o Private).
5. **Calibra:** recto, pies a la anchura de la cadera, brazos relajados; comprueba en un espejo rodillas y pies. Si un tracker tiembla, reempareja.
6. **Lee los paneles del mundo**: sus botones de grabar/parar/exportar mandan.
7. **Toma:**
   - Pose inicial de la carta, **1 s quieta**.
   - Pulsa grabar en el mundo.
   - Actúa la carta (reglas en `03-como-actuar.md`).
   - Pose final, **1 s quieta**.
   - Parar.
8. **Exporta** desde el mundo: escribe la toma en el log y Json2Anim la recoge.
9. En Json2Anim aparece una **vista previa** con *Play*. Si no te gusta (tracker raro, pose mala, risa), repite: no se guarda nada hasta exportar.

## 2. Guardar el archivo

Json2Anim → **Export** → espera → guarda en `Documentos\mocap\takes\` con el **nombre de la carta** (`leanIn.json`; si repites, `leanIn_2.json`).

## 3. Convertir a clip en Unity (2 min)

1. **TaaDev → Anim Importer** → *Select file & Import clip* → tu `.json`.
2. Guárdalo en `Assets/Mocap/` con el mismo nombre.
3. **Keyframe reduction: DESACTIVADO** (si no, el movimiento sale robótico).

## 4. Comprobar en tu avatar (2 min)

1. Arrastra el `.anim` sobre `Avatar_MocapPreview` → *Play*.
2. Mira: pies deslizando, manos atravesando el cuerpo, saltos al inicio o al final, dedos (en cartas con manos). Si algo falla, **repite la toma**: es más rápido que arreglarlo.
3. Para el *Play* (nada de lo hecho en Play se guarda).

## 5. Enviar

Mete los `.anim` (o los `.json`) en una carpeta, comprímela en zip y pásamela: convierto los clips al modelo de la web y los enchufo a su momento.

## Lista antes de enviar

- [ ] Empieza y acaba en la pose de la carta, 1 s quieta.
- [ ] Los bucles (🔁) cierran: el final = el principio.
- [ ] En el sitio, sin andar.
- [ ] Dedos bien en las cartas de manos (`tapGlass`, `pressGlass`, `stareTry`, `knockScreen`).
- [ ] Archivo con el nombre de la carta.

## Si algo falla

| Problema | Arreglo |
|---|---|
| Json2Anim no enseña vista previa | Revisa el log (`01-preparacion.md`, paso 2). Json2Anim debía estar abierto **antes** de exportar. Reinícialo y exporta otra vez. |
| No hay menú **TaaDev** | No se importó el paquete: repite el paso 3 de `01-preparacion.md` y pulsa **Import**. |
| El clip tiembla o las piernas se retuercen | Un tracker perdió señal: reempareja, recalibra, repite. No des la espalda a las estaciones base. |
| Pies que resbalan o flotan | Recalibra recto; revisa altura y escala del avatar en VRChat. |
| La toma es larguísima | Solo la carta, más 1 s antes y 1 s después. |
