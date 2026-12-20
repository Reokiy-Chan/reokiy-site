# Exportar los PhysBones del avatar (pelo, orejas, cintas)

El script `tools/unity/PhysBoneExport.cs` lee los `VRCPhysBone` y `VRCPhysBoneCollider` del avatar (y `DynamicBone` si existe) y escribe un JSON que la web usa para simular resortes. Usa reflexion por nombre de tipo, asi que compila aunque el SDK de VRChat no este referenciado. Ejemplo del formato: `docs/mascot-physbones-example.json`.

## 1. Instalar

Copia `tools/unity/PhysBoneExport.cs` a `<proyecto Unity>/Assets/Editor/WebSpike/` (junto a `WebSpikePrepare.cs`). Unity 2022.3.

## 2. Antes de ejecutar

- Escena `Assets/scene.unity` con el avatar `lilToon_Airi` (el script lo busca igual que `WebSpikePrepare`).
- El proyecto debe tener cargado el SDK de VRChat (si no, el script avisa «VRCPhysBone no encontrado» y exporta 0 cadenas).
- Por linea de comandos no hace falta activar nada: el script clona el avatar, borra las demas raices de outfit y activa la del outfit elegido. Los PhysBones de pelo/orejas/cintas son de «base» y estan siempre.
- Desde el menu NO se modifica nada: se exporta tal cual esta el avatar seleccionado, asi que activa antes a mano las prendas del outfit. Solo se exportan componentes activos y habilitados.

## 3. Ejecutar

Linea de comandos (con el editor cerrado):

```
Unity.exe -batchmode -nographics -projectPath <proyecto> ^
  -executeMethod Reokiy.PhysBoneExport.ExportCli ^
  -outfit serene -out E:/linktree/public/mascot/serene/physbones.json -quit
```

- `-outfit`: `base | neko | comfy | serene | succubus | santa`.
- `-out`: ruta del `.json` (o una carpeta: se crea `physbones.json` dentro).
- `-bake 0|1` (por defecto 1): ejecuta el bake NDMF/Modular Avatar antes de leer, igual que el export a GLB, para que los nombres coincidan con los nodos del `.glb`. `-bake 0` lo omite.
- `-scene <ruta>` (por defecto `Assets/scene.unity`).

Menu: `Tools/Reokiy/Export PhysBones` (avatar seleccionado, o el activo de la escena) y te pide donde guardar. El campo `outfit` sale como `manual`.

El resumen (cadenas, huesos, colliders, componentes omitidos) sale en la consola de Unity / `-logFile`, linea `PhysBoneExport RESUMEN`.

## 4. Copiar el JSON

Si no usaste `-out` directo a la web: copialo a `public/mascot/<outfit>/physbones.json` (p. ej. `public/mascot/serene/physbones.json`).

## 5. Comprobar que los nombres coinciden con el .glb

El bake NDMF y el export pueden renombrar o fusionar huesos. Cada cadena trae `root` y la lista plana `bones` (raiz a hojas) con los nombres exactos de Unity, incluidos sufijos `$guid` (p. ej. `backroot$91400b1c-...`). Verificalo contra los nodos del GLB:

```
node -e "const g=require('fs').readFileSync('public/mascot/serene/airi.lite.glb');const l=g.readUInt32LE(12);const j=JSON.parse(g.slice(20,20+l).toString());const n=new Set(j.nodes.map(x=>x.name));const p=require('./public/mascot/serene/physbones.json');for(const c of p.chains){const m=c.bones.filter(b=>!n.has(b));console.log(c.name,c.bones.length,'faltan',m.length,m.slice(0,5))}"
```

Si faltan nombres: (1) exporta con `-bake 1` (por defecto) para reproducir los renombrados; (2) comprueba que el GLB es del mismo outfit; (3) el exportador glTF puede cambiar caracteres raros del nombre (la web deberia comparar tambien con el nombre saneado). Los colliders se enlazan por `bone` (nombre del transform), valida igual.

## Notas

- Unidades: metros / unidades locales de Unity sin transformar. `position`/`rotation` de colliders son locales al hueso. `radiusCurve` va muestreada en 9 puntos (t de 0 a 1).
- Campos opcionales extra por cadena: `version`, `integration`, `limitRotation`, `*Curve` (solo si no son planas), `source: "DynamicBone"` y `bonePath` en colliders. La web puede ignorarlos.
- `allowCollision`: el SDK lo guarda como True/False/Other; `Other` se exporta como `true`.
- `allowGrabbing`/`allowPosing` se ignoran. Si un campo no existe en tu version del SDK, se omite sin fallar.
