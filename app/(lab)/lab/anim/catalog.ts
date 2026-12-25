// Mapa de la web para /lab/anim > Lugares: cada sección de la web con sus poses y sus gags juntos.
// Datos puros. Fuentes (no se tocan desde aquí):
//  - poses y lugares: app/(site)/mascot/director.ts (PLACES, FOREGROUND)
//  - gags con guion: app/(site)/mascot/gags.ts (GAGS)
//  - «momentos» de las secciones con escenario (Journey, Collabs, Stats, Raffles): los ids que pasan por pilot().act() /
//    gagSay() / sayIt() en app/(site)/lib/sections/*.ts y que lib/stageKit.ts (POSES, no exportado) convierte en una pose.
//    ACT_POSE de abajo es una COPIA de esa tabla: si cambias stageKit, cámbiala aquí también (docs/mascot-gags.md lo recuerda).
// La animación se asigna siempre a la POSE (public/anim/slots.json va por pose): todos los momentos que caen en la misma pose
// comparten su animación.
import { isFgKey, PLACES, type Pose } from '../../../(site)/mascot/director'
import { GAGS, type GagDef } from '../../../(site)/mascot/gags'

/** Un mensaje para la vista previa. Los de la web (clips.ts) van por BroadcastChannel; tres los hace el estudio en el iframe:
 *  { type: 'texto' } teclea, { keys: [...] } pulsa teclas, { call: 'fn', args } llama a window.fn (solo dev). */
export type Msg = Record<string, unknown>
export type Fire = { route: string; msgs: Msg[] }
export type Group = 'Inicio' | 'Otras páginas y escenas'
export type Sec = { id: string; group: Group; label: string; route: string; goto?: Msg; place?: string; note?: string; poses: Pose[] }
export type Item = {
  id: string
  sec: string
  /** escena = gag con guion de gags.ts (varias poses o trucos de DOM); momento = un acto suelto de la sección */
  kind: 'escena' | 'momento'
  name: string
  /** poses que usa (vacío = no necesita animación: es DOM/CSS) */
  poses: Pose[]
  when: string
  script: string
  /** se puede lanzar el momento de verdad desde el estudio */
  fire?: Fire
  /** cómo verlo a mano cuando no hay fire */
  how?: string
  /** código que lo dispara */
  code?: string
  warn?: string
}

export const isFg = (p: string) => isFgKey(p)

/** Nombre en castellano de cada pose (el id sale al lado, pequeño). */
export const POSE_ES: Record<Pose, string> = {
  idle: 'Reposo', holdSign: 'Sentada junto al cartel', leanIn: 'Apoyada e inclinada', tapGlass: 'Golpecitos al cristal', flail: 'Aspavientos de susto',
  stareTry: 'Mira y tantea con la mano', boopBack: 'Boop y retrocede', leanSign: 'Apoyada en el cartel', pressGlass: 'Pegada al cristal', waveGlass: 'Saluda con la mano',
  sitLogo: 'Sentada en el logo', rubHead: 'Se frota la cabeza', waveHero: 'Celebra con el brazo en alto', runSkid: 'Llega corriendo y derrapa', dropSquash: 'Cae y aterriza agachada',
  rideIn: 'Llega deslizándose', outOfBreath: 'Sin aliento', walkOff: 'Se va andando', sleepTurntable: 'Dormida en el plato', yawnArrive: 'Llega bostezando',
  takeTag: 'Coge la etiqueta', readTag: 'Lee la etiqueta', ladderDown: 'Baja por la escalera', countCash: 'Cuenta (dinero / dedos)', slamDrawer: 'Cierra el cajón de golpe',
  staple: 'Grapa / martillea / atornilla', dozeCounter: 'Dormita apoyada', crank: 'Gira la manivela / tira', catchCapsule: 'Atrapa al vuelo', openCapsule: 'Abre la cápsula',
  magnifier: 'Con la lupa', digDome: 'Cava un agujero', kickCrank: 'Patea / sacude la máquina', rollAway: 'Se va rodando', reachRow: 'Alarga el brazo / señala',
  plugCord: 'Enchufa el cable', paperPlane: 'Lanza (avión de papel)', footFlick: 'Patadita', cheekyCover: 'Pícara: se tapa / silba', blush: 'Se sonroja',
  holdCup: 'Sujeta la taza', backAlready: '«¿Ya has vuelto?»', sitWave: 'Sentada, saluda', knockScreen: 'Llama a la pantalla', hangNav: 'Colgada del menú',
  dropFall: 'Se suelta y cae', fishHold: 'Caña: sujeta', fishWind: 'Caña: prepara', fishCast: 'Caña: lanza', fishReel: 'Caña: recoge',
  throwWind: 'Prepara el lanzamiento', throwIt: 'Lanza la pelota',
  famShiro: 'Ficha de Shiro abierta', famScarlet: 'Ficha de Scarlet abierta', famSakura: 'Ficha de Sakura abierta',
}

/** COPIA de POSES en app/(site)/lib/stageKit.ts: id del momento -> pose real. Lo que no esté aquí hace «idle». */
export const ACT_POSE: Record<string, Pose> = {
  walk_in: 'runSkid', step_up: 'dropSquash', offstage: 'leanIn', drop_from_rigging: 'dropSquash', drop_land_on_digit: 'dropSquash',
  jump_onto_number: 'dropSquash', land_proud: 'waveHero', solemn_walk: 'holdSign', slow_steps_podium: 'holdCup', fetch_hammer: 'runSkid',
  draw_line: 'reachRow', draw_on_frame: 'reachRow', tape_photo: 'reachRow', slap_sticker: 'reachRow', scribble_out: 'flail', tiptoe_cheat: 'reachRow',
  erase_sleeve: 'reachRow', yank_down: 'reachRow', climb_grab: 'reachRow', broom_sweep_back: 'reachRow', reroute_strings: 'reachRow',
  retie_all: 'reachRow', throw_photos: 'reachRow', hammer_pin: 'staple', screw_digit_back: 'staple', screw_bulb: 'staple', polish_sleeve: 'staple',
  water_plant: 'reachRow', tie_balloon: 'reachRow', kick_under_rug: 'footFlick', kick_board: 'footFlick',
  bonk_lintel: 'rubHead', glare: 'rubHead', lid_bonk_head: 'rubHead', glare_offscreen: 'rubHead', facepalm: 'rubHead',
  glitch_respawn: 'flail', smack_frame: 'flail', panic_cover: 'cheekyCover', startle_dark: 'flail', startle_jump: 'flail', startle: 'flail',
  lid_pop_shock: 'flail', gasp: 'flail', gasp_point: 'flail', flinch: 'flail', wince: 'flail', duck: 'flail', stomp: 'flail', stomp_request: 'flail',
  stretch_ceiling: 'flail', spin_detective: 'flail', rip_down: 'flail', freeze_ears_down: 'stareTry', squint_light: 'stareTry',
  idle_proud_to_camera: 'waveHero', idle_wave_offscreen: 'waveHero', wave_family: 'waveHero', idle_jump_arms_up: 'waveHero', cheer: 'waveHero',
  cheer_toy: 'waveHero', bow_clap_hop: 'waveHero', thumbs_up: 'waveHero', point_self: 'waveHero', turn_back_proud: 'waveHero', idle_hairflip: 'waveHero',
  conduct_wave: 'waveHero', read_and_bow: 'readTag', wink: 'blush', shush: 'cheekyCover',
  point_your_entry: 'reachRow', nudge_point_join: 'reachRow', point_down: 'reachRow', point_both_sides: 'reachRow', point_down_chip: 'reachRow',
  idle_point_shelf: 'reachRow', wag_finger: 'reachRow', look_back_wall: 'leanIn',
  magnify_peer: 'magnifier', adjust_glass: 'magnifier', detective_nod: 'magnifier', hold_cord: 'idle', unlock_jar_eyes_closed: 'readTag',
  brace: 'crank', pull_cord: 'crank', pull_cord_soft: 'crank', wind_crank_with_you: 'crank', warmup_crank: 'crank', shake_machine: 'kickCrank',
  throw_hat: 'paperPlane', catch_hat: 'catchCapsule', wind_up_throw: 'paperPlane', yeet: 'paperPlane', spare_digit_pocket: 'paperPlane',
  catch_floating_capsule: 'catchCapsule', catch_heart: 'catchCapsule', watch_ball: 'stareTry', twist_toy_overhead: 'openCapsule', open_read_gasp: 'openCapsule',
  spill_tin: 'flail', pull_drawer: 'reachRow', pluck_string: 'reachRow',
  puff_cheeks: 'blush', pout_cheeks_puff: 'blush', consolation_hug: 'blush', melt: 'blush', hop_out_blush: 'blush', sip: 'holdCup',
  idle_lost: 'stareTry', idle_whistle: 'cheekyCover', whistle_innocent: 'cheekyCover', hop_down_whistle: 'cheekyCover', whistle_walk_away: 'walkOff',
  dust_hands: 'idle', lean_nod: 'leanSign', count_fingers: 'countCash', out_of_fingers: 'countCash', count_heads: 'countCash', react_comparison: 'blush',
  sit_in_slot: 'sitWave', sleep_on_board: 'dozeCounter', tap_pencil: 'dozeCounter', yawn_stretch: 'yawnArrive', foot_tap: 'idle', poke_digit: 'reachRow',
  jump_wish_mark: 'reachRow', wishful_roll_back: 'reachRow', cheek_glass: 'pressGlass', whisper_jar: 'leanIn', close_curtains: 'reachRow',
  open_curtains: 'reachRow', shrug: 'idle', sigh: 'idle', idle_glass: 'pressGlass',
}

// ---------- secciones ----------
const HOME = '/'
const placePoses = (...ids: string[]) => [...new Set(ids.flatMap((id) => PLACES.find((p) => p.id === id)?.poses ?? []))]

export const SECTIONS: Sec[] = [
  { id: 'general', group: 'Inicio', label: 'Toda la página: reposo, llegadas y viajes', route: HOME, place: 'arrive', poses: placePoses('idle', 'arrive', 'gags'), note: 'Lo que hace en cualquier sección de la home: reposo, llegar a una sección, irse, «¿sigues ahí?» y el columpio del menú.' },
  { id: 'hero', group: 'Inicio', label: 'Hero (portada)', route: HOME, goto: { goto: 'home', at: 0 }, place: 'hero', poses: placePoses('hero') },
  { id: 'family', group: 'Inicio', label: 'Family (avatares)', route: HOME, goto: { goto: 'avatars', at: 0 }, place: 'family', poses: placePoses('family'), note: 'Al abrir la ficha de una de ellas (clic en su tira) su modelo 3D hace esta pose.' },
  { id: 'journey', group: 'Inicio', label: 'Journey (marco de la puerta)', route: HOME, goto: { goto: 'journey', at: 0.5 }, poses: [] },
  { id: 'collabs', group: 'Inicio', label: 'Collabs (tablero de cordeles)', route: HOME, goto: { goto: 'collabs', at: 0 }, poses: [] },
  { id: 'stats', group: 'Inicio', label: 'Stats (marcador)', route: HOME, goto: { goto: 'stats', at: 0.155 }, poses: [] },
  { id: 'commissions', group: 'Inicio', label: 'Commissions (mostrador)', route: HOME, goto: { goto: 'commissions', at: 0 }, place: 'commissions', poses: placePoses('commissions') },
  { id: 'raffles', group: 'Inicio', label: 'Raffles (tarro y warm-up)', route: HOME, goto: { goto: 'raffles', at: 0 }, place: 'raffles', poses: placePoses('raffles'), note: 'Ojo: Raffles está en obras (otro agente). Si un momento deja de salir, revisa lib/sections/raffles.ts.' },
  { id: 'music', group: 'Inicio', label: 'Music (tocadiscos)', route: HOME, goto: { goto: 'music', at: 0 }, place: 'music', poses: placePoses('music') },
  { id: 'links', group: 'Inicio', label: 'Links', route: HOME, goto: { goto: 'links', at: 0 }, place: 'links', poses: placePoses('links') },
  { id: 'loader', group: 'Otras páginas y escenas', label: 'Pantalla de carga', route: HOME, place: 'loader', poses: placePoses('loader') },
  { id: 'age', group: 'Otras páginas y escenas', label: 'Alerta +18 (detrás del cristal)', route: '/?gate', place: 'age', poses: placePoses('age'), note: 'Sus poses de cristal van en PRIMER PLANO por defecto (encima de todo). ▶ espera a que tú aceptes la alerta (no la salta ni lanza a la mascota).' },
  { id: 'countdown', group: 'Otras páginas y escenas', label: 'Sala de cuenta atrás (su sombra)', route: '/?end=36000', place: 'countdown', poses: placePoses('countdown'), note: 'Aquí es una silueta (sombra) detrás de la puerta.' },
  { id: 'popups', group: 'Otras páginas y escenas', label: 'Popups (te los entrega)', route: HOME, poses: ['paperPlane'] },
  { id: 'redeem', group: 'Otras páginas y escenas', label: 'Popup de canje / minijuegos (su gemela)', route: HOME, place: 'redeem', poses: placePoses('redeem') },
  { id: 'profile', group: 'Otras páginas y escenas', label: 'Menú de perfil', route: HOME, place: 'profile', poses: placePoses('profile') },
  { id: 'c', group: 'Otras páginas y escenas', label: 'Web de commissions (/c)', route: '/c', place: 'c', poses: placePoses('c') },
  { id: 'tos', group: 'Otras páginas y escenas', label: 'Términos (/c/tos)', route: '/c/tos', place: 'tos', poses: placePoses('tos') },
  { id: '404', group: 'Otras páginas y escenas', label: 'Página 404', route: '/no-existe-esta-pagina', place: '404', poses: placePoses('404') },
  { id: 'login', group: 'Otras páginas y escenas', label: 'Login de admin', route: '/admin/login', place: 'login', poses: placePoses('login') },
  { id: 'console', group: 'Otras páginas y escenas', label: 'Consola de admin (con sesión)', route: '/admin', place: 'console', poses: placePoses('console') },
]

// ---------- ayudantes para disparar ----------
const go = (id: string, at = 0): Msg => ({ goto: id, at })
const click = (sel: string, times?: number, gap?: number): Msg => (times ? { click: sel, times, gap: gap ?? 350 } : { click: sel })
const home = (...msgs: Msg[]): Fire => ({ route: HOME, msgs })
// Journey: tiempo de la historia (save i, instante t de 0 a 1) -> progreso del pin. Copia de fToP en lib/sections/journey.ts.
const JW = [0.8, 0.55, 0.7, 0.7, 0.7, 0.7, 0.85], JTOT = 0.3 + JW.reduce((a, b) => a + b, 0) + 0.1
const jAt = (i: number, t: number) => {
  let x = 0.3
  for (let k = 0; k < i; k++) x += JW[k]
  const u = t < 0.9 ? (t / 0.9) * 0.62 : 0.62 + ((t - 0.9) / 0.1) * 0.38
  return +((x + u * JW[i]) / JTOT).toFixed(4)
}
const J = (sel: string, times?: number, gap?: number) => home(go('journey', 0.5), click('#journey ' + sel, times, gap))
const JS = (i: number, t: number) => home(go('journey', jAt(Math.max(0, i - 1), 0.95)), go('journey', jAt(i, t)))
const C = (sel: string, times?: number, gap?: number) => home(go('collabs', 0), click('#collabs ' + sel, times, gap))
const STEP = (k: number) => (k + 0.62) / 4 // como goStep en stats.ts
const S = (k: number, from = k === 0 ? 1 : 0) => home(go('stats', STEP(from)), go('stats', STEP(k)))
const SC = (k: number, sel: string) => home(go('stats', STEP(k)), click('#stats ' + sel))
const R = (...msgs: Msg[]) => home(go('raffles', 0), ...msgs)

type A = [act: string, name: string, when: string, script: string, fire?: Fire, how?: string, warn?: string]
const acts = (sec: string, file: string, list: A[]): Item[] =>
  list.map(([act, name, when, script, fire, how, warn]) => ({
    id: `${sec}:${act}`, sec, kind: 'momento', name, poses: [ACT_POSE[act] ?? 'idle'], when, script, fire, how, code: `${file} · '${act}'`,
    warn: warn ?? (ACT_POSE[act] ? undefined : `'${act}' no está en stageKit.ts (POSES): en la web hace «idle».`),
  }))

const IDLE_J = 'Sin tocar nada en Journey'
const JOURNEY = acts('journey', 'lib/sections/journey.ts', [
  ['offstage', 'Espera en el pasillo, asomándose', 'Journey recién llega a pantalla (antes de hacer scroll)', 'Asomada de lado por el marco, solo cabeza y hombro; mira hacia dentro y vuelve (loop corto).', home(go('journey', 0))],
  ['walk_in', 'Entra andando y se pega al marco, barbilla arriba', 'Primer save (2021), al empezar', 'Entra andando desde la izquierda, se gira de espaldas al marco, se estira y sube la barbilla.', JS(0, 0.08)],
  ['step_up', 'Se sube al marco: más alta, se estira', 'Inicio de cada save desde el segundo', 'Pequeño paso adelante, se estira de puntillas y aguanta el estirón, orgullosa.', JS(2, 0.08)],
  ['draw_line', 'Saca el lápiz de la oreja y marca su altura', 'Cada save normal, tras subirse', 'Saca el lápiz de detrás de la oreja y raya horizontal sobre su cabeza con la mano derecha.', JS(0, 0.3)],
  ['tape_photo', 'Pega la foto del año junto a la raya (dos palmadas)', 'Cada save normal, tras la raya; también en el último', 'Pega una foto en la pared a la altura del hombro y le da dos palmaditas.', JS(0, 0.5)],
  ['glitch_respawn', 'Reaparece… mal (glitch)', 'Save de 2022 (corrupto), al empezar', 'Aparece rígida en pose T, tiembla y se recoloca a tirones.', JS(1, 0.07)],
  ['smack_frame', 'Raya torcida y golpe al marco', 'Save de 2022, a mitad', 'Dibuja una raya temblorosa, se enfada y golpea el marco con la palma.', JS(1, 0.25)],
  ['scribble_out', 'Tacha la raya con rabia y rompe la foto', 'Save de 2022, al final', 'Tacha con fuerza (brazo grande), luego coge la foto y la rompe por la mitad.', JS(1, 0.5)],
  ['bonk_lintel', 'Se estira y se da con el dintel', 'Último save («now»), al empezar', 'Se estira muy recta y se da en la cabeza con el dintel: encoge el cuello.', JS(6, 0.12)],
  ['draw_on_frame', 'Frotándose la cabeza, raya en el propio marco', 'Último save, tras el golpe', 'Una mano en la cabeza, con la otra raya sobre el marco, por encima.', JS(6, 0.33)],
  ['idle_lost', '2021: mira alrededor, perdida', 'Reposo del save 2021', 'Mira a un lado y otro, brazos caídos, desorientada (loop).', JS(0, 0.95)],
  ['idle_whistle', '2022: silba disimulando', 'Reposo del save 2022', 'Manos a la espalda, mira al techo silbando (loop).', JS(1, 0.95)],
  ['idle_hairflip', '2023: se echa el pelo atrás, orgullosa', 'Reposo del save 2023', 'Mano al pelo, lo lanza hacia atrás con un giro de cabeza (loop).', JS(2, 0.95)],
  ['idle_jump_arms_up', '1.000 seguidores: salta con los brazos arriba', 'Reposo del save «1,000 of you»', 'Salto pequeño con los dos brazos arriba, celebrando (loop).', JS(3, 0.95)],
  ['idle_point_shelf', 'La familia crece: señala la estantería', 'Reposo del save 2024', 'Señala detrás de ella con el pulgar, sonríe a cámara (loop).', JS(4, 0.95)],
  ['idle_wave_offscreen', 'Saluda a alguien fuera de cuadro', 'Reposo del save 2025', 'Saluda con la mano hacia un lado, fuera de cámara (loop).', JS(5, 0.95)],
  ['idle_proud_to_camera', 'Se gira hacia ti, sonrisa orgullosa', 'Reposo del último save', 'Se gira a cámara, manos juntas delante, pequeño balanceo (loop).', JS(6, 0.95)],
  ['slap_sticker', 'Vuelve a pegar el sticker de un manotazo', 'Clic en un logro (sticker) del panel', 'Palmada firme contra la pared a la altura del pecho.', J('.stk')],
  ['flinch', 'Se encoge: «estate quieto, que estoy midiendo»', 'Clic en ella (1.º y 2.º toque)', 'Respingo rápido: hombros arriba, cierra los ojos, vuelve.', J('.herhit')],
  ['puff_cheeks', 'Hincha los mofletes y mira mal', 'Clic en ella (3.º y 4.º toque)', 'Mofletes hinchados, brazos cruzados, mira de reojo.', J('.herhit', 3, 300)],
  ['tiptoe_cheat', 'De puntillas, se marca +4 cm de trampa', 'Clic en ella 5 veces seguidas', 'Se pone de puntillas y raya por encima de su cabeza, mirando a los lados.', J('.herhit', 5, 300)],
  ['erase_sleeve', 'La pillan: borra con la manga', 'Tras la trampa (5 toques) o si dibujas en la pared', 'Frota la pared con el antebrazo, rápido, culpable.', J('.herhit', 5, 300), undefined],
  ['close_curtains', 'Cierra las cortinas y enciende la lámpara', 'Interruptor de la luz en tema claro', 'Tira de dos cortinas hacia el centro con ambos brazos, luego pulsa algo a su lado.', J('.sw')],
  ['open_curtains', 'Abre las cortinas y entrecierra los ojos', 'Interruptor otra vez, tema claro', 'Abre los brazos de golpe y se tapa los ojos del sol.', J('.sw', 2, 900)],
  ['startle_dark', 'Se asusta: «¡estaba leyendo!»', 'Interruptor de la luz en tema oscuro (apaga)', 'Respingo con los brazos arriba, mira alrededor en la oscuridad.', J('.sw')],
  ['squint_light', '«¿Quién ha sido?» (entrecierra los ojos)', 'Interruptor otra vez, tema oscuro (enciende)', 'Mano de visera, entrecierra los ojos, busca al culpable.', J('.sw', 2, 900)],
  ['duck', 'Se agacha bajo la bombilla', 'Clic en la bombilla', 'Agacharse rápido con las manos en la cabeza y volver.', J('.bulb')],
  ['wag_finger', '«¡Todavía no!» (dedo)', 'Clic en el calendario', 'Dedo índice de lado a lado, otra mano en la cadera.', J('.cal')],
  ['water_plant', 'Riega la planta', 'Clic en la planta', 'Inclina una regadera imaginaria hacia abajo a su lado.', J('.plant')],
  ['sip', 'Da un sorbo: está fría (es de 2022)', 'Clic en una taza', 'Sorbo de taza, mueca de asco, la aparta.', J('.mug')],
  ['startle_jump', 'Salta del susto', 'Clic en el globo (explota)', 'Salto en el sitio con brazos abiertos, aterriza temblando.', J('.balloon')],
  ['tie_balloon', 'Ata un globo nuevo', '3 s después de explotar el globo', 'Ata un nudo a la altura del pecho y suelta hacia arriba.', J('.balloon')],
  ['shush', 'On air / off air: suspira o se arregla el pelo', 'Clic en el cartel ON AIR', 'Dedo en los labios; luego se coloca el pelo y sonríe.', J('.onair')],
  ['wave_family', 'Saluda a la familia de la estantería', 'Clic en la estantería', 'Se gira hacia atrás y saluda con toda la mano.', J('.shelf > i')],
  ['kick_under_rug', 'Esconde el papel roto bajo la alfombra de una patada', 'Clic en el papel roto (2022)', 'Mira a los lados y da una patadita lateral barriendo algo al suelo.', J('.torn')],
  ['point_down', '«Aún no puede entrar: la siguiente sala, abajo ↓»', 'Clic en el felpudo', 'Señala hacia abajo con energía, dos veces.', J('.mat')],
  ['watch_ball', 'Sigue la bola de papel con toda la cabeza', 'Lanzar una bola de papel (arrastrar y soltar)', 'Sigue con la cabeza un objeto que cruza de izquierda a derecha.', undefined, 'Arrastra una bola de papel del suelo y lánzala.'],
  ['cheer', 'Aplaude la canasta a la papelera', 'La bola entra en la papelera', 'Aplausos rápidos y saltito.', undefined, 'Lanza bolas de papel a la papelera.'],
  ['glare', 'Le da una bola en la cabeza: se gira despacio y te mira mal', 'Una bola le golpea la cabeza', 'Encaja el golpe, se gira lentamente a cámara, mirada asesina.', undefined, 'Lanza una bola de papel contra ella.'],
  ['tap_pencil', 'Golpea el lápiz contra el marco, aburrida', IDLE_J + ' 9 s', 'Apoyada, golpecitos de lápiz en el marco con la muñeca (loop).', undefined, 'Deja Journey en pantalla 9 s sin tocar.'],
  ['jump_wish_mark', 'Salta y marca muy arriba: «¿2030?»', IDLE_J + ' 18 s', 'Salto alto con el brazo estirado haciendo una raya, aterriza y mira arriba soñadora.', undefined, 'Deja Journey en pantalla 18 s sin tocar.'],
  ['panic_cover', 'Se lanza delante del marco: «aquí no hay nada»', 'Escribir «2022»', 'Salto lateral con los brazos abiertos tapando algo a su espalda.', home(go('journey', 0.5), { type: '2022' })],
  ['stretch_ceiling', 'Se estira hasta atravesar el techo y baja avergonzada', 'Escribir «tall» o «grow»', 'Estirón exagerado hacia arriba, encoge de golpe, se rasca la nuca.', home(go('journey', 0.5), { type: 'tall' })],
])

const IDLE_C = 'Sin tocar nada en Collabs'
const COLLABS = acts('collabs', 'lib/sections/collabs.ts', [
  ['throw_photos', 'Saca fotos de una caja y las lanza al tablero', 'Al llegar al tablero (una vez) y tras «empezar de nuevo»', 'Mete la mano en una caja a la altura de la cadera y lanza cosas hacia arriba, una tras otra.', C('.replay')],
  ['rip_down', 'Arranca todo: «empezamos de nuevo»', 'Botón de repetir (replay)', 'Agarra con las dos manos algo alto y tira hacia abajo con fuerza.', C('.replay')],
  ['hold_cord', 'Sujeta el cordel maestro como una cuerda de campana', 'Reposo del tablero', 'Las dos manos sujetando una cuerda vertical sobre la cabeza (loop).', home(go('collabs', 0))],
  ['pull_cord_soft', 'Tirón suave: los cordeles zumban', 'Tirar poco de la borla', 'Tirón corto hacia abajo de una cuerda vertical.', undefined, 'Arrastra la borla un poco hacia abajo y suéltala.'],
  ['pull_cord', 'Tirón fuerte de campana: twaaang', 'Botón «tug ♡», tecla T o tirón medio de la borla', 'Tirón largo hacia abajo con todo el cuerpo, rebote.', C('.tug')],
  ['facepalm', 'Ha tirado demasiado: saltan 4 chinchetas. Facepalm', 'Tirón máximo de la borla', 'Mano a la cara, cabeza abajo, suspiro.', undefined, 'Arrastra la borla hasta abajo del todo.'],
  ['brace', 'Afianza los pies: lista', 'Agarrar la borla', 'Separa los pies, flexiona rodillas, manos arriba agarrando.', undefined, 'Pulsa sobre la borla y mantén.'],
  ['magnify_peer', 'Mira un collab con la lupa', 'Pasar el ratón por una foto', 'Lupa al ojo, se inclina hacia un lado, entrecierra el otro ojo.', undefined, 'Pasa el ratón por las fotos del tablero.'],
  ['detective_nod', 'Asiente despacio: reorganiza las pruebas', 'Mover una foto clavada', 'Mano en la barbilla, asiente lento dos veces.', undefined, 'Arrastra una foto un poco y suéltala.'],
  ['gasp', 'Jadeo: «¿¡estos dos!?»', 'Mayús + arrastrar un cordel de una foto a otra', 'Manos a la boca, se echa atrás sorprendida.', undefined, 'Con Mayús pulsado arrastra desde una foto hasta otra.'],
  ['shrug', 'El cordel vuelve: hoy no hay conspiración', 'Mayús + arrastrar y soltar en vacío', 'Encogimiento de hombros con las palmas arriba.', undefined, 'Con Mayús arrastra desde una foto y suelta fuera.'],
  ['wince', 'Hace una mueca: «ni se te ocurra»', 'Agarrar una chincheta', 'Encoge un ojo y se tapa a medias, tensa.', undefined, 'Pulsa sobre la cabeza de una chincheta.'],
  ['thumbs_up', 'Pulgar arriba: la has vuelto a clavar tú', 'Clavar de nuevo una foto caída', 'Pulgar arriba a cámara con guiño.', undefined, 'Haz saltar una chincheta y arrastra la foto arriba.'],
  ['sigh', 'Se ha vuelto a caer: suspira', 'Soltar una foto caída abajo', 'Hombros caen, suspiro largo.', undefined, 'Suelta una foto caída en la parte baja.'],
  ['fetch_hammer', 'Coge el martillito y va hacia la foto', 'Una foto se ha caído', 'Anda decidida con algo pequeño en la mano.', undefined, 'Tira fuerte de la borla para que salten chinchetas.'],
  ['hammer_pin', 'Re-clava la foto con el martillito: ¡toc!', 'Tras ir con el martillo', 'Martillazos cortos a la altura de la cara (3 golpes).', undefined, 'Igual que el anterior: espera a que llegue.'],
  ['reroute_strings', 'Desata los cordeles y los ata a su etiqueta', 'Elegir un filtro (VRChat, arte…) o tecla F', 'Manos ocupadas atando nudos, rápido, a varias alturas.', C('.chips button:nth-child(2)')],
  ['retie_all', 'Lo vuelve a atar todo a su foto', 'Volver al filtro «everyone»', 'Igual que atar nudos, termina con palmada de satisfacción.', home(go('collabs', 0), click('#collabs .chips button:nth-child(2)'), click('#collabs .chips button:nth-child(1)'))],
  ['flinch', 'Se encoge: «estoy con un caso»', 'Clic en ella (1.º toque de cada 4)', 'Respingo rápido.', C('.herhit')],
  ['adjust_glass', 'Se ajusta la lupa, muy oficial', 'Clic en ella (2.º toque)', 'Ajusta algo delante del ojo con dos dedos, pose seria.', C('.herhit', 2, 300)],
  ['puff_cheeks', 'Hincha los mofletes: «uno más y eres sospechoso»', 'Clic en ella (3.º toque)', 'Mofletes hinchados, señala con el dedo.', C('.herhit', 3, 300)],
  ['spin_detective', 'Giro dramático: «¡has sido TÚ!»', 'Clic en ella (4.º toque)', 'Giro de 360° y señala a cámara.', C('.herhit', 4, 300)],
  ['point_self', 'Se señala en la foto central', 'Clic en su foto (centro)', 'Pulgares hacia sí misma, pecho fuera.', C('.hub')],
  ['throw_hat', 'Lanza su sombrero a un collab: «este ha sido ♡»', 'Clic en el sombrero', 'Coge el sombrero de la cabeza y lo lanza girando.', C('.hat')],
  ['catch_hat', 'Recupera el sombrero: caso cerrado', 'Clic en el sombrero otra vez', 'Atrapa algo al vuelo y se lo pone.', C('.hat', 2, 900)],
  ['spill_tin', 'Tira la lata de chinchetas y las recoge', 'Clic en la lata', 'Golpe con el codo, susto, se agacha a recoger.', C('.tin')],
  ['wink', 'Guiño: «acepta solicitudes, trae snacks ♡»', 'Clic en el hueco «you»', 'Guiño y saludo con dos dedos.', C('.you')],
  ['pull_drawer', 'Abre el cajón del índice de un tirón', 'Clic en el índice o tecla I', 'Tira de un cajón hacia sí con las dos manos.', C('.idx')],
  ['pluck_string', 'Pulsa un cordel y tararea', IDLE_C + ' 9 s', 'Pellizca una cuerda a la altura del hombro, escucha, balancea la cabeza (loop).', undefined, 'Deja Collabs en pantalla 9 s sin tocar.'],
  ['sleep_on_board', 'Dormida apoyada en el tablero (zzz)', IDLE_C + ' 20 s', 'Apoyada de lado, cabeza caída, respiración lenta (loop).', undefined, 'Deja Collabs en pantalla 20 s sin tocar.'],
  ['startle', 'Se despierta de golpe: «no estaba durmiendo»', 'Mover el ratón mientras duerme', 'Despertar sobresaltado, se endereza, disimula.', undefined, 'Espera a que se duerma y mueve el ratón.'],
])

const STATS = acts('stats', 'lib/sections/stats.ts', [
  ['drop_land_on_digit', 'Cae del techo encima del 4 (los dígitos se aplastan)', 'Primera vez que llegas a Stats', 'Caída desde arriba, aterriza de pie flexionando mucho.', S(0), 'Solo la primera vez por carga: ↻ Recargar y baja a Stats.'],
  ['lean_nod', 'Apoya el codo en la «k» y asiente con la cuenta', 'Paso 1 (seguidores)', 'Codo apoyado a la altura del hombro, asiente al ritmo (loop).', S(0)],
  ['point_down_chip', '«Toca el chip de humanos: ha hecho cuentas»', 'Paso 1, al acabar de rodar', 'Señala hacia abajo a su lado, guiño.', S(0)],
  ['kick_board', 'Patea los números viejos fuera del marcador', 'Al bajar al paso siguiente', 'Coge impulso y patada lateral fuerte.', S(1)],
  ['yank_down', 'Tira de los números viejos hacia abajo', 'Al volver a un paso anterior', 'Agarra algo arriba con las dos manos y tira abajo.', home(go('stats', STEP(1)), go('stats', STEP(0)))],
  ['land_proud', 'Aterriza junto a las visitas, rebotito orgulloso', 'Paso 2 (watching)', 'Aterrizaje con rebote y manos en la cadera.', S(1)],
  ['freeze_ears_down', 'Ve que una cifra BAJÓ: se congela', 'Paso 2, cifra en negativo', 'Se queda helada mirando arriba, hombros caen poco a poco.', S(1)],
  ['pout_cheeks_puff', 'Hincha los mofletes y mira mal a la cifra', 'Paso 2, tras congelarse', 'Mofletes hinchados, puños cerrados abajo.', S(1)],
  ['stomp', 'Pataletas (stomp, STOMP)', 'Paso 2, tras el puchero', 'Tres pisotones con rabieta, brazos rígidos.', S(1)],
  ['climb_grab', 'Trepa al número y agarra la cifra mala', 'Paso 2, tras las pataletas', 'Trepa un escalón alto y agarra algo grande con las dos manos.', S(1)],
  ['wind_up_throw', 'Coge carrerilla para lanzar, lengua fuera', 'Paso 2, antes de lanzar', 'Carga el lanzamiento con todo el cuerpo hacia atrás.', S(1)],
  ['yeet', 'YEET: lanza el número', 'Paso 2, el lanzamiento', 'Lanzamiento enorme por encima de la cabeza y sigue el vuelo.', S(1)],
  ['dust_hands', 'Se sacude las manos', 'Paso 2, tras lanzar', 'Palmadas de sacudirse el polvo.', S(1)],
  ['hop_down_whistle', 'Baja de un salto silbando', 'Paso 2, final', 'Saltito abajo, manos a la espalda, silba.', S(1)],
  ['whistle_innocent', 'Silba como si el hueco siempre hubiera estado ahí', 'Paso 2 cuando ya lanzó el número antes (2.ª visita)', 'Mira al techo silbando, balanceándose.', S(1)],
  ['glare_offscreen', 'El número lanzado se asoma: lo mira mal y se va', 'Clic en el hueco vacío (tras el YEET)', 'Se gira hacia un lado y fulmina con la mirada.', SC(1, '.ghost'), 'Tiene que haber hecho el YEET antes.'],
  ['jump_onto_number', 'Salta ENCIMA de las horas (es más ancho que ella)', 'Paso 3 (horas)', 'Salto alto y aterriza en equilibrio.', S(2)],
  ['balance_walk', 'Camina por encima como en una barra de equilibrio', 'Paso 3, tras subir', 'Camina con los brazos en cruz, tambaleándose.', S(2)],
  ['turn_back_proud', 'De espaldas lo lee y mira por encima del hombro, orgullosa', 'Paso 3, final', 'Gira de espaldas, mira a cámara por encima del hombro y sonríe.', S(2)],
  ['react_comparison', 'Reacciona a la comparación de horas', 'Clic en el chip bajo las horas', 'Pequeñas reacciones: asiente / aparta la mirada / parpadea.', SC(2, '.total')],
  ['count_heads', 'Intenta contar cabezas y se pierde en 40', 'Clic en el chip de humanos (paso 1)', 'Señala con el dedo contando rápido, se lía, se rasca la cabeza.', SC(0, '.total')],
  ['count_fingers', 'Se pone junto a la cifra y cuenta con los dedos', 'Paso 4 (tienda)', 'Cuenta con los dedos, mirándolos (loop).', S(3)],
  ['out_of_fingers', 'Se queda sin dedos en el 10: mira tu mano', 'Paso 4, tras contar', 'Mira sus manos, luego a cámara pidiendo ayuda.', S(3)],
  ['sit_in_slot', 'Se sienta en un hueco libre («no es un hueco»)', 'Paso 4, final', 'Se sienta en un hueco bajo, piernas colgando, saluda.', S(3)],
  ['hop_out_blush', 'Sale del hueco sonrojada', 'Clic en un hueco mientras está sentada', 'Salta de pie, se tapa la cara sonrojada.', home(go('stats', STEP(2)), go('stats', STEP(3)), { click: '#stats [data-slot]', times: 1 }), 'Si aún no se ha sentado, espera unos segundos y pulsa un hueco.'],
  ['look_back_wall', 'Se gira a mirar la foto: «qué noche»', 'Clic en el fondo del marcador', 'Se gira hacia atrás, mano en el pecho, suspiro nostálgico.', SC(0, '.scene')],
  ['gasp_point', 'Jadeo: alguien está sacando un dígito', 'Arrastrar un dígito', 'Manos a la boca y señala.', undefined, 'Arrastra un dígito del marcador.'],
  ['spare_digit_pocket', 'Saca un dígito de repuesto del bolsillo', 'Lanzar un dígito lejos', 'Mano al bolsillo, saca algo, lo coloca arriba.', undefined, 'Arrastra un dígito y lánzalo con fuerza.'],
  ['screw_digit_back', 'Lo recoge y lo vuelve a atornillar, lengua fuera', 'Pulsar 5 veces rápido un dígito (se cae)', 'Gira la muñeca atornillando algo a la altura de la cara.', undefined, 'Pulsa 5 veces seguidas un dígito.'],
  ['polish_sleeve', 'Echa el aliento y lo pule con la manga', 'Mantener pulsado un dígito', 'Echa el aliento y frota en círculos con el antebrazo.', undefined, 'Mantén pulsado un dígito 1 s.'],
  ['stomp_request', 'Pisotón a petición: todos los dígitos saltan', 'Espacio con el marcador enfocado', 'Un pisotón seco con las manos en puño.', undefined, 'Haz clic en el marcador y pulsa Espacio.'],
  ['conduct_wave', 'Dirige los dígitos como una orquesta', 'Escribir «reokiy»', 'Batuta imaginaria, brazos amplios de director.', home(go('stats', STEP(0)), { type: 'reokiy' })],
  ['wishful_roll_back', 'Mira los 9, suspira y los devuelve a mano', 'Código Konami', 'Mira arriba, suspira y gira algo hacia abajo con la mano.', home(go('stats', STEP(0)), { keys: ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'] })],
  ['poke_digit', 'Empuja el último dígito y lo devuelve', 'Sin tocar 9 s (aburrimiento 1 de 3)', 'Pincha con un dedo, se sorprende, lo devuelve.', undefined, 'Deja Stats quieta 9 s.'],
  ['yawn_stretch', 'Bosteza: llevas un rato mirando', 'Sin tocar (aburrimiento 2 de 3)', 'Bostezo con estiramiento de brazos.', undefined, 'Deja Stats quieta 9 s dos veces.'],
  ['foot_tap', 'Golpea el suelo con el pie: «¿sigues bajando?»', 'Sin tocar (aburrimiento 3 de 3)', 'Brazos cruzados, pie golpeando el suelo (loop).', undefined, 'Deja Stats quieta 9 s tres veces.'],
])

const RAFFLES = acts('raffles', 'lib/sections/raffles.ts', [
  ['drop_from_rigging', 'Baja del techo al lado del warm-up', 'Primera vez que llegas a Raffles', 'Caída desde arriba, aterriza flexionando.', R(), 'Solo la primera vez por carga: ↻ Recargar y baja a Raffles.'],
  ['point_both_sides', 'Explica: este lado es el show, el sorteo real es el botón rosa', 'Tras aterrizar en la intro', 'Señala a un lado, luego al otro, sonriendo.', R(), 'Solo la primera vez por carga.'],
  ['nudge_point_join', '«Psst: esto es solo el show, el sorteo real es el botón rosa ♡»', 'Jugar con el warm-up sin estar apuntado (cada 20 s)', 'Se inclina hacia ti con la mano en la boca y señala.', R(click('#raffles .crank'))],
  ['lid_pop_shock', '3.ª vuelta: salta la tapa del juguete. Uh oh', '3.ª vuelta completa de la manivela', 'Susto con brazos arriba mirando hacia arriba.', R(click('#raffles .crank', 12, 360))],
  ['whistle_walk_away', 'Mira el desastre, silba y se va despacio', 'Tras saltar la tapa', 'Mira al suelo, silba y se aleja de puntillas.', R(click('#raffles .crank', 12, 360))],
  ['broom_sweep_back', 'Vuelve con una escoba y lo barre todo dentro', 'Tras irse silbando', 'Barre con escoba, movimientos amplios.', R(click('#raffles .crank', 12, 360))],
  ['lid_bonk_head', 'La tapa vuelve y le da en la cabeza', 'Final del gag de la tapa', 'Golpe en la cabeza, se agacha y se frota.', R(click('#raffles .crank', 12, 360))],
  ['idle_glass', 'Mejilla pegada a la cúpula, mirando las cápsulas', 'Reposo tras un gag', 'Mejilla apoyada en un cristal, ojos soñadores (loop).', R(click('#raffles .crank', 12, 360))],
  ['wind_crank_with_you', 'Gira la manivela contigo, lengua fuera', 'Girar la manivela estando apuntado', 'Gira una manivela a la altura del pecho, con esfuerzo.', undefined, 'Únete al sorteo real y gira la manivela.'],
  ['cheer_toy', 'Anima a un juguete contigo', 'Clic en un juguete estando apuntado', 'Agita los brazos animando.', undefined, 'Únete al sorteo y pulsa un juguete.'],
  ['warmup_crank', '¡Barra llena! Se escupe en las manos y coge la manivela', 'La barra de energía llega al 100 %', 'Se frota las manos, agarra la manivela y gira fuerte.', undefined, 'Gira la manivela hasta llenar la barra (≈14 vueltas).'],
  ['twist_toy_overhead', 'Abre el juguete sobre la cabeza: atascado… NO atascado', 'Ronda warm-up', 'Brazos arriba girando algo redondo, forcejea.', undefined, 'Igual que el anterior.'],
  ['read_and_bow', 'Lee el chiste en voz alta y hace una reverencia', 'Ronda warm-up, final', 'Lee un papel, luego reverencia.', undefined, 'Igual que el anterior.'],
  ['shake_machine', 'Sacude la máquina como una bola de nieve', 'Escribir «shake»', 'Agarra algo grande y lo sacude a los lados.', R({ type: 'shake' })],
  ['solemn_walk', 'El reloj real llega a cero: se coloca el lazo y va al tarro, muy seria', 'Sorteo real', 'Se arregla el lazo, anda despacio y solemne.', R({ call: '__rafflesDraw', args: ['someone'] })],
  ['unlock_jar_eyes_closed', 'Abre el candado con los ojos cerrados (redoble)', 'Sorteo real', 'Gira una llave con los ojos cerrados.', R({ call: '__rafflesDraw', args: ['someone'] })],
  ['catch_floating_capsule', 'Una cápsula sale flotando y la atrapa con las dos manos', 'Sorteo real', 'Atrapa algo que sube con las dos manos.', R({ call: '__rafflesDraw', args: ['someone'] })],
  ['slow_steps_podium', 'La lleva al podio a pasitos', 'Sorteo real', 'Pasos cortos llevando algo delante con cuidado.', R({ call: '__rafflesDraw', args: ['someone'] })],
  ['open_read_gasp', 'La abre, lee el nombre y se tapa la boca', 'Sorteo real', 'Abre algo pequeño, lee, mano a la boca.', R({ call: '__rafflesDraw', args: ['someone'] })],
  ['bow_clap_hop', 'Reverencia al ganador, aplaude, saltito', 'Sorteo real, final', 'Reverencia, aplausos y saltito.', R({ call: '__rafflesDraw', args: ['someone'] })],
  ['consolation_hug', 'Te da una cápsula de consolación', 'Sorteo real, si no has ganado', 'Ofrece algo pequeño con las dos manos, cabeza ladeada.', R({ call: '__rafflesDraw', args: ['someone'] })],
  ['point_your_entry', 'Corre al tarro y señala tu cápsula', 'Al apuntarte al sorteo real', 'Corre y señala hacia abajo con entusiasmo.', undefined, 'Requiere unirte al sorteo (sesión de Discord).'],
  ['cheek_glass', 'Mejilla en la cúpula, el aliento la empaña', 'Reposo largo (10 s sin tocar)', 'Mejilla pegada a un cristal, empaña con el aliento.', undefined, 'Deja Raffles quieta 10 s.'],
  ['whisper_jar', 'Susurra «suerte» al tarro sellado', 'Reposo largo (alterna)', 'Se inclina hacia un lado y susurra con la mano en la boca.', undefined, 'Deja Raffles quieta 10 s dos veces.'],
  ['melt', 'Se derrite de vergüenza y se recompone', 'Reacciones de corazones', 'Se derrite hacia el suelo y vuelve a subir.', undefined, 'Ya no se dispara: Raffles quitó las reacciones.', 'Raffles ya no lo usa (reacciones quitadas en la versión actual).'],
  ['catch_heart', 'Atrapa un corazón y se sonroja', 'Reacciones de corazones', 'Atrapa algo pequeño contra el pecho, sonrojada.', undefined, 'Ya no se dispara: Raffles quitó las reacciones.', 'Raffles ya no lo usa (reacciones quitadas en la versión actual).'],
])

/** Momentos de secciones sin escenario (los dispara el componente con setPose). */
const EXTRA: Item[] = [
  { id: 'hero:iris', sec: 'hero', kind: 'momento', name: 'El iris se cierra sobre ella: saluda', poses: ['waveHero'], when: 'Scroll al salir del Hero (iris > 25 %)', script: 'Saludo amplio a cámara mientras se cierra el círculo.', how: 'Baja despacio desde el Hero.', code: 'lib/useHeroIris.ts' },
  { id: 'popups:hand', sec: 'popups', kind: 'momento', name: 'Te entrega el popup', poses: ['paperPlane'], when: 'Se abre un popup (promo, sorteo, canje) mientras está en reposo', script: 'Lanza un avión de papel hacia cámara.', how: 'Abre un popup en la vista previa estando ella quieta.', code: 'lib/popFx.ts' },
  { id: 'links:hover', sec: 'links', kind: 'momento', name: 'Alcanza la fila del link (frase según el link)', poses: ['reachRow', 'cheekyCover', 'blush', 'holdCup'], when: 'Ratón sobre una fila: Fansly = pícara, Lovense = sonrojo, Ko-fi = taza, el resto alcanza', script: 'Estira el brazo hacia un lado como agarrando algo; variantes con taza, pícara y sonrojada.', how: 'Pasa el ratón por las filas de Links.', code: 'components/Links.tsx · content/links.ts (ROW_LINES)' },
  { id: 'links:click', sec: 'links', kind: 'momento', name: 'Te lo entrega: enchufa, avión de papel o patadita', poses: ['plugCord', 'paperPlane', 'footFlick'], when: 'Clic en un link', script: 'Tres variantes: enchufa un cable, lanza un avión, patadita lateral.', how: 'Haz clic en un link (abre pestaña nueva).', code: 'components/Links.tsx' },
  { id: 'links:back', sec: 'links', kind: 'momento', name: '«¿Ya has vuelto?»', poses: ['backAlready'], when: 'Volver a la pestaña tras abrir un link', script: 'Se gira sorprendida, manos en la cadera, sonrisa.', how: 'Abre un link y vuelve a esta pestaña.', code: 'components/Links.tsx' },
  { id: 'links:end', sec: 'links', kind: 'momento', name: 'Se sienta al final de la lista y saluda', poses: ['sitWave'], when: 'Llegar al final de Links', script: 'Sentada en un borde, piernas colgando, saluda.', how: 'Baja hasta el final de Links.', code: 'components/Links.tsx' },
  { id: 'commissions:count', sec: 'commissions', kind: 'momento', name: 'Cuenta el dinero hasta que eliges tarifa', poses: ['countCash'], when: 'Variante 2 de llegada, hasta el primer clic', script: 'Cuenta billetes pasándolos de una mano a otra (loop).', how: 'Baja a Commissions (sale 1 de cada 3 veces).', code: 'components/Commissions.tsx' },
  { id: 'commissions:sign', sec: 'commissions', kind: 'momento', name: 'Tienda cerrada: dormita en el mostrador', poses: ['dozeCounter'], when: 'Girar el cartel a «closed»', script: 'Apoyada en los brazos sobre el mostrador, dormida (loop).', how: 'Pulsa el cartel de abierto/cerrado.', code: 'components/Commissions.tsx' },
  { id: 'commissions:tag', sec: 'commissions', kind: 'momento', name: 'Elige tarifa: baja la escalera / cierra el cajón, coge y lee la etiqueta', poses: ['ladderDown', 'slamDrawer', 'takeTag', 'readTag'], when: 'Clic en una etiqueta de tarifa (3 variantes)', script: 'Baja una escalera o cierra un cajón; luego coge una etiqueta y la lee de cerca.', how: 'Pulsa una tarifa en Commissions.', code: 'components/Commissions.tsx' },
  { id: 'commissions:send', sec: 'commissions', kind: 'momento', name: 'Grapa el ticket y te lo da', poses: ['staple'], when: 'Botón de abrir la tienda (abre /c en pestaña nueva)', script: 'Golpe de grapadora seco con la palma.', how: 'Pulsa el botón de pedir (abre una pestaña).', code: 'components/Commissions.tsx' },
]

const GAG_SEC: Record<string, string> = {
  knock: 'general', navswing: 'general', travel: 'general', arrival: 'general', profile: 'profile', loader: 'loader', agegate: 'age', 'agegate-hurry': 'age', herofall: 'hero',
  links: 'links', music: 'music', bonk: 'collabs', stomp: 'stats', bell: 'commissions', journey: 'journey', shake: 'raffles', raffles: 'raffles',
  commissions: 'commissions', dig: '404', redeem: 'redeem', c: 'c', login: 'login', console: 'console',
}
const GAG_SCRIPT: Record<string, string> = {
  knock: 'Se acerca a cámara y llama con los nudillos al cristal, ladeando la cabeza («¿sigues ahí?»).',
  navswing: 'Colgada con las dos manos de una barra, se balancea y se suelta cayendo de pie.',
  profile: 'Colgada de una barra con una mano, tira hacia abajo de algo con la otra.',
  arrival: 'Tres llegadas (corriendo y derrapa / cae y se aplasta / montada) + bostezo y sin aliento; salida andando.',
  loader: 'Mira fijamente, sentada sobre el logo; al 100 % boop y sale disparada.',
  agegate: 'Detrás de un cristal: sujeta el cartel, se apoya, golpecitos, pegada, saluda; aspavientos al lanzarla.',
  'agegate-hurry': 'Tras 8 s sin aceptar, impaciente junto al cartel (gesto de «date prisa»).',
  herofall: 'Cae desde arriba con aspavientos, rebota, se frota la cabeza y saluda.',
  links: 'Ver los momentos de Links (alcanzar, entregar, volver, sentarse).',
  music: 'Dormida apoyada en el plato del tocadiscos (loop), respiración lenta.',
  bonk: 'Tira de una cuerda, se frota la cabeza, vuelve corriendo con un martillo y clava.',
  stomp: 'Mira fija, sonrojada, pataleta, trepa, lanza y se tapa pícara.',
  journey: 'Aspavientos de frustración y se tapa pícara (2022).',
  shake: 'Aspavientos, se va, vuelve a alcanzar algo y se frota la cabeza.',
  raffles: 'Manivela, patada a la máquina, atrapa y abre la cápsula, lee, saluda…',
  commissions: 'Ver los momentos de Commissions.',
  dig: 'Lupa, cava y sujeta el cartel.',
  redeem: 'Su gemela: lupa, se asoma, boop, saluda según el minijuego.',
  c: 'Reacciones al leer /c: muchas poses cortas.',
  login: 'Lee al escribir, cajón al fallar, manivela con la llave, saluda, grapa al entrar, sonrojo con la contraseña oculta.',
  console: 'Aspavientos (modo ataque), dormita (mantenimiento), grapa / abre cápsula / saluda en acciones.',
}
const fromGag = (g: GagDef): Item => ({
  id: 'gag:' + g.id, sec: g.id.startsWith('cd-') ? 'countdown' : (GAG_SEC[g.id] ?? 'general'), kind: 'escena', name: g.name, poses: g.poses ?? [],
  when: `${g.where} · ${g.trigger}`, script: GAG_SCRIPT[g.id] ?? (g.kind === 'dom' ? 'Truco de DOM/CSS: no necesita animación de la mascota.' : 'Las poses que usa, en orden.'),
  fire: g.lab, how: g.how, code: `mascot/gags.ts · '${g.id}'`,
})

export const ITEMS: Item[] = [...GAGS.map(fromGag), ...JOURNEY, ...COLLABS, ...STATS, ...RAFFLES, ...EXTRA]

/** Todas las poses de una sección: las de su lugar (PLACES) + las que usan sus gags, sin repetir. */
export const secPoses = (s: Sec): Pose[] => [...new Set([...s.poses, ...ITEMS.filter((i) => i.sec === s.id).flatMap((i) => i.poses)])]
/** Cuántos gags (de toda la web) usan cada pose. */
export const POSE_USERS: Record<string, Item[]> = {}
for (const it of ITEMS) for (const p of it.poses) (POSE_USERS[p] ??= []).push(it)
/** Todas las poses que aparecen en el mapa. */
export const ALL_POSES: Pose[] = [...new Set(SECTIONS.flatMap(secPoses))]

/** Gags de gags.ts cuyo interruptor «desactivada» ya corta la actuación de la mascota en la web (flags.json > disabledGags).
 *  Los momentos de secciones con escenario (journey, collabs, stats, raffles) pasan todos por pilot().act() en stageKit.ts; los de EXTRA y
 *  estos gags, por mascot/flags.ts gagPose()/gagOff() en su componente. El resto (escenas DOM, cuenta atrás, travel...) aún no mira flags. */
const OFF_GAGS = new Set(['gag:knock', 'gag:navswing', 'gag:profile', 'gag:arrival', 'gag:loader', 'gag:agegate', 'gag:herofall', 'gag:links', 'gag:music', 'gag:dig'])
const OFF_EXTRA = new Set(['hero:iris', 'popups:hand', 'links:hover', 'links:click', 'links:back', 'links:end', 'commissions:count', 'commissions:sign', 'commissions:tag', 'commissions:send'])
export const offWorks = (it: Item) => OFF_GAGS.has(it.id) || OFF_EXTRA.has(it.id) || (it.kind === 'momento' && ['journey', 'collabs', 'stats', 'raffles'].includes(it.sec))
/** Id de revisión de un gag: gag:<id> (los momentos, gag:<sección>:<acto>). */
export const reviewIdOf = (it: Item) => (it.id.startsWith('gag:') ? it.id : 'gag:' + it.id)


/** Sección sin el paréntesis: «Stats (marcador)» -> «Stats». */
export const secShort = (id: string) => (SECTIONS.find((s) => s.id === id)?.label ?? id).replace(/\s*\(.*\)\s*$/, '')
/**
 * En lenguaje de persona, dónde suena un slot de slots.json (`pose` o `pose@acción`): «Stats › Cae del techo encima del 4».
 * Una pose general (sin @) sirve a todos los momentos que la usan y a los lugares que la listan.
 */
export const whereIs = (key: string): string[] => {
  const [pose, act] = key.split('@')
  if (act) {
    const it = ITEMS.find((i) => reviewIdOf(i) === act)
    return [it ? `${secShort(it.sec)} › ${it.name}` : act]
  }
  const out = (POSE_USERS[pose] ?? []).map((it) => `${secShort(it.sec)} › ${it.name}`)
  for (const s of SECTIONS) if ((s.poses as string[]).includes(pose)) out.push(`${secShort(s.id)} (pose del lugar: ${POSE_ES[pose as Pose] ?? pose})`)
  return [...new Set(out)]
}
/** Resumen corto para una etiqueta: el primer sitio y cuántos más. */
export const whereShort = (keys: string[] | undefined): string => {
  if (!keys?.length) return 'sin usar'
  const all = [...new Set(keys.flatMap(whereIs))]
  return all.length > 1 ? `${all[0]} +${all.length - 1}` : (all[0] ?? 'sin usar')
}
