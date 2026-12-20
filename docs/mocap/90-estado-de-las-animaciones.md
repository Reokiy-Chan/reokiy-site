# 90 · Estado de las animaciones

Qué pose tiene ya un clip grabado y cuál sigue siendo procedural (código en `life.ts`). Fuente: `public/anim/slots.json` y `public/anim/ready/`. ⭐ = grábala primero.

Clips listos hoy: `Hit`, `Idle`, `Idle2`, `LayCrystal`, `Lean`, `Sit`, `Sit2`, `Wave`, `boop`, `fliying`, `knockglass`.

| Pose | Carta | Hoy en la web |
|---|---|---|
| ⭐ `idle` | 01-puerta-18 | procedural (sin clip asignado) |
| ⭐ `holdSign` | 01-puerta-18 | clip `Sit` |
| `leanSign` | 01-puerta-18 | clip `Lean` |
| ⭐ `leanIn` | 01-puerta-18 | clips `Idle` / `Lean` |
| ⭐ `tapGlass` | 01-puerta-18 | clip `knockglass` |
| `pressGlass` | 01-puerta-18 | procedural |
| `waveGlass` | 01-puerta-18 | procedural |
| ⭐ `flail` | 01-puerta-18 | clip `fliying` (+ variante `flail@gag:agegate`, capa encima) |
| `waveHero` | 03-hero | desactivado en slots (`off`) |
| Resto de poses (`stareTry`, `boopBack`, `sitLogo`, `rubHead`, tránsitos, comisiones, rifas, links, gags, cuenta atrás) | 02 a 09 | procedurales |

Para asignar un clip a una pose: `/lab/anim` (guarda en `public/anim/slots.json`). Para un clip nuevo grabado: `edicion-tutorial.md`.
