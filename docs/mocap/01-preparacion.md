# 01 · Preparación (una sola vez, ~30 min)

Todo es gratis. Se asume que el Index y los Vive Trackers ya funcionan en VRChat con full-body.

```
Te mueves en VRChat ──► el mundo «AnimRecStudio» escribe tu movimiento en el log de VRChat
                    ──► Json2Anim (programa de Windows) lee el log y guarda un .json
                    ──► JsonAnimImporter (en Unity) convierte el .json en un clip .anim
                    ──► me pasas el .anim y lo enchufo a la web
```

## 1. Descargar las herramientas (10 min)

1. Crea `Documentos\mocap\` con dos subcarpetas: `Json2Anim\` y `takes\`.
2. **Json2Anim:** [Json2Anim_release_v1.1.zip](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/Json2Anim_release_v1.1.zip). Clic derecho → *Extraer todo…* → `Documentos\mocap\Json2Anim\`. Dentro está `Json2Anim.exe`. Si Windows avisa («Windows protegió su PC»): *Más información → Ejecutar de todas formas* (herramienta comunitaria sin firmar; [código](https://github.com/taa829/AnimRec_Utilities)).
3. **JsonAnimImporter:** [JsonAnimImporter_v1.1.unitypackage](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/JsonAnimImporter_v1.1.unitypackage). Guárdalo en `Documentos\mocap\`.

## 2. Activar el log de VRChat (5 min)

1. Abre VRChat → **Settings** → sección **Debug** / logging → activa la salida del **debug log** (el [README de la herramienta](https://github.com/taa829/AnimRec_Utilities) tiene captura).
2. El log vive en `%USERPROFILE%\AppData\LocalLow\VRChat\VRChat` (`output_log_….txt`); Json2Anim lee el más reciente solo.

> ¿No encuentras el interruptor? Haz una toma de prueba (ver `02-grabar-una-toma.md`). Si Json2Anim nunca enseña vista previa, el motivo es el log.

## 3. Preparar Unity (15 min)

Usa el proyecto Unity de tu avatar solo para **mirar** los clips; no se sube nada.

1. Abre el proyecto desde VRChat Creator Companion (o Unity Hub).
2. **Assets → Import Package → Custom Package…** → `JsonAnimImporter_v1.1.unitypackage` → **Import**.
3. Debe aparecer el menú **TaaDev**. **No muevas ni renombres** la carpeta `JsonAnimImporter`.
4. Crea `Assets/Mocap` (clic derecho → *Create → Folder*).
5. Duplica tu avatar en la Hierarchy, llámalo `Avatar_MocapPreview` y oculta el original. **Nunca subas `Avatar_MocapPreview` a VRChat.**

## 4. Avatar y espacio

- Graba siempre con **el avatar de la mascota** (Airi, outfit Serene). Con otra complexión, manos y pies no caerán donde toca (ver `03-como-actuar.md`).
- Despeja ~2 × 2 m sin nada con lo que tropezar. Para caídas, colchón o sofá detrás.

Siguiente: `02-grabar-una-toma.md`.
