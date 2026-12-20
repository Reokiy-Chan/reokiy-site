# Panel de control y bot de Discord · 2026-12-20

## Hecho en esta pasada
- **Lentitud del panel.** Causa: cada petición admin releía *todos* los usuarios de Redis para validar la sesión (`getUser` → `hgetall`) y luego hacía sus propias lecturas, en serie. Ahora: una sola lectura por id con memo de 10 s (se limpia al escribir), la sesión se valida en paralelo con los datos en `home`, `codes`, `raffles`, `calendar` y `accounts`, y `lastActive` se escribe como mucho una vez por minuto. En modo archivo las llamadas bajaron de 200–1000 ms a 10–20 ms (el servidor de dev usaba el Redis de producción por `.env.local`: arrancarlo siempre con `npm run dev:safe`).
- **Raffles ↔ códigos.** Cada premio puede llevar un código (`RafflePrize.codeId`). Al sortear, el ganador recibe el código de su premio (`RaffleWinner.code`), el admin lo ve con "copy dm". Un código de un solo uso no se puede dar a dos ganadores, ni siquiera en sorteos distintos.
- **VRChat Plus.** Nuevo tipo de código `vrcplus` (`plusMonths`, enlace o código de regalo en `rewardContent`), tarjeta `app/components/VrcPlusCard.tsx` (en el popup de canje y en la vista previa de rewards).
- **Bot, lado web.** `app/lib/commissions/bot.ts` y `app/api/bot/{dms,failed,inbound,beat}`, protegidos por `BOT_SHARED_SECRET`. El tablero de commissions muestra bot online/offline, DMs en espera y no entregados. El mensaje de la dueña viaja completo en el DM.
- **Bot, servicio.** `services/bot` (discord.js, systemd, README con el contrato y la puesta en marcha).

## Pendiente del bot (de `HANDOFF.md`, `specs/2026-11-25-commissions-site-design.md` y `todo.md`)
1. **Tuyo**: crear la aplicación de Discord, resetear el token, invitar el bot, poner en Vercel `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `BOT_SHARED_SECRET`, y desplegar `services/bot` en la VM Arch.
2. **Sin probar contra Discord real**: `services/bot/index.mjs` solo pasó la comprobación de sintaxis; la API web sí se probó en local (cola, latido, fallo, entrada).
3. Las imágenes que llegan por DM se guardan como URL de la CDN de Discord, que caduca: hay que copiarlas a Blob privado.
4. "Ask me" de la landing: lo que no entiende debería mandar a hablar con el bot (aún no conectado).
5. Plan B del spec (botón "reply" por interacciones HTTP) no construido.
6. Sorteos: anunciar el ganador en Discord (pregunta abierta de `2026-11-22-trabajo-pendiente.md`; el webhook `FANSLY_DISCORD_WEBHOOK` ya existe como base).
7. Fase 3 del spec: reseñas, galería, cola pública, pulido.

## Documentación desactualizada
- `HANDOFF.md` (25/11) dice que la web de commissions "no está construida", que no se debe hacer push de la rama y usa el trailer de Opus; hoy existe en `app/(commissions)`, el PR #1 está fusionado y el trailer es Sonnet 5.5.
- `todo.md` sigue vigente: rotar `KV_REST_API_TOKEN`/`VERCEL_TOKEN`, variables de Vercel (`IP_HASH_KEY`, `CRON_SECRET`…), dominio, y revisar `ALWAYS_ASK` en `AgeGate.tsx` (temporal).
