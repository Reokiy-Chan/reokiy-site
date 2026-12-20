# Pendiente (tuyo)

Nada de esto está commiteado todavía: todo el trabajo reciente está sin commitear en la rama `portfolio-redesign`.

## 1. Seguridad (urgente)

- [ ] Rotar `KV_REST_API_TOKEN` (Upstash/KV de producción, está en `.env.local`).
- [ ] Rotar `VERCEL_TOKEN` y sacarlo del árbol del proyecto (`.env.vercel`).
- [ ] En Vercel, definir:
  - [ ] `IP_HASH_KEY`: aleatoria, 32 caracteres o más (si falta, no se guardan hashes de IP).
  - [ ] `CRON_SECRET`: 32 caracteres o más.
  - [ ] `NEXT_PUBLIC_SITE_URL=https://reokiy.com`.
  - [ ] `WEBAUTHN_RPID` correcto (o `NEXT_PUBLIC_SITE_URL` bien puesta). Cuidado: cambiarlo invalida las llaves ya registradas.
- [ ] Comprobar en Vercel que NO existen `NEXT_PUBLIC_LAB` ni `DISCORD_DEV_LOGIN`.
- [ ] Probar el login con tu llave de seguridad real (`userVerification` quedó en `preferred`; si una llave sin PIN/huella falla, avisar).
- [ ] Probar el login de Discord completo (ahora exige la cookie de state).
- [ ] Probar permisos con usuarios reales: uno "solo comisiones" debe recibir 403 en códigos de canje y sorteos.
- [ ] Pasar la CSP de Report-Only a bloqueante cuando no queden avisos en producción.
- [ ] Ejecutar `git rm --cached tsconfig.tsbuildinfo` y `git rm --cached` del PNG de `public/uploads/990a9d7b-…`, y commitear.
- [ ] Decisiones de producto pendientes: validar `https:` en códigos tipo `link`; rate limit base en el tracking; mensajes "código inválido" y "ya usado" (hoy distintos); segunda comprobación de sesión en el layout de `/admin`.
- [ ] Fijar a un commit el `curl | bash` de `~/.claude/CLAUDE.md`.
- [ ] Informe completo: `docs/security-review.md` (sección "Estado de correcciones").

## 2. Dominio reokiy.com

- [ ] Añadir `reokiy.com` como dominio de producción en Vercel.
- [ ] Hacer deploy y comprobar `https://reokiy.com/robots.txt` y `/sitemap.xml`.
- [ ] Dar de alta el dominio en Google Search Console y enviar el sitemap.
- [ ] Decidir si quieres redirección `reokiy.vercel.app` a `reokiy.com` y canonical por página (no se hizo para no romper logins).

## 3. Despliegue

- [ ] Hacer un deploy de preview y comprobar que `.vercelignore` publica `public/anim/ready/`, `slots.json` y `status.json` y excluye el resto de `public/anim`.
- [ ] Reiniciar el dev server tras cambios en `next.config` (cabeceras de caché de `/mascot`).
- [ ] Probar la carga del modelo en un navegador con GPU real: medir tiempo hasta el primer fotograma. Se usa `airi.lite.glb`; para revertir, poner `MASCOT_GLB = 'airi.glb'` en `app/(site)/mascot/config.ts`.
- [ ] Si actualizas el GLB, renombra el archivo (caché de 7 días).

## 4. Revisar visualmente (no se pudo con GPU)

- [ ] Panel del estudio reorganizado (`/lab/anim`): secciones, "modificado", "Volver al original", Avanzado.
- [ ] Keyframes por hueso: arrastrar el gizmo con el ratón, arrastrar rombos, atajos K y Supr, aspecto de la línea de tiempo.
- [ ] Suelo falso en el visor y en la web real; que los pies se adapten.
- [ ] Lugares → Gags: disparar los 18 gags con botón y comprobar el resultado.
- [ ] Que ya no hay "saltito" en la pantalla +18 (se quitó el salto de "hurry up").
- [ ] Dedos y manos relajadas en los clips guardados (botón "Manos relajadas en todas las guardadas").
- [ ] `idle1T1`: bucle cerrado (copia previa en `scratchpad\idle1T1.backup.json`).

## 5. Animaciones

- [ ] Decidir qué clips marcar como listos (checkbox en la lista) y revisar `public/anim/slots.json` (hoy tiene `leanIn` con `lean1T1`).
- [ ] Revisar con **Calmar piernas** (60–80 %) y suelo falso las animaciones donde las piernas se agitan.
- [ ] Si los dedos de alguna animación siguen mal, decir cuál.
- [ ] Siguientes herramientas que pediste (una a una): escáner automático con antes/después, comparador A/B, pose manual con gizmos.

## 6. Gags sin poder dispararse desde el estudio (verlos a mano)

- [ ] Menú de perfil y consola admin (piden sesión).
- [ ] Popup de canje y shake de la máquina de Raffles.
- [ ] Loader, alerta +18, hero, llegadas de sección (solo al cargar o con scroll).
- [ ] Luna, póster y reloj de la cuenta atrás (clics en el DOM).
- [ ] Catálogo completo: `docs/mascot-gags.md`.

## 7. Documentación pendiente

- [ ] `docs/mocap/mocap-guide.md` y `docs/mocap/edicion-tutorial.md` no recogen las herramientas nuevas (autosave, ready, bucle perfecto, huesos, claves, suelo falso, calmar piernas, variantes y lugares). Sus tarjetas "Section gags" son del sistema antiguo.
- [ ] Actualizar la memoria `mocap-pipeline.md` con lo mismo.

## 8. Commits

- [ ] Todo está sin commitear. Revisar `git status` y commitear por funcionalidad: estudio de animación, carga del modelo, gags, seguridad, SEO.
- [ ] No commitear `.env*`, `data/`, ni `public/anim/` crudo.
