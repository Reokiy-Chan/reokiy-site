'use client'

// Pestaña «Física» de /lab/anim: ajustes del pelo (spring bones), nivel de calidad y métricas de la web real.
// Habla con la web por el canal 'animlab' (stage.ts, solo dev) y lee window.__mascot.stats() del iframe.
import { useEffect, useState } from 'react'
import { HAIR_TUNE_DEFAULT, TUNE_RANGE, type HairTune } from '../../../(site)/mascot/physmap'
import type { Level } from '../../../(site)/mascot/quality'

const LS = 'rk-lab-hair'
type Saved = { tune: HairTune; quality: Level | null; debug: boolean }

/** Saved studio state with defaults filled in (also used by AnimLab to re-send it when the iframe loads). */
export function loadLabHair(): Saved {
  const d: Saved = { tune: { ...HAIR_TUNE_DEFAULT }, quality: null, debug: false }
  try {
    const o = JSON.parse(localStorage.getItem(LS) || 'null') as Partial<Saved> | null
    if (o) {
      if (o.tune) d.tune = { ...HAIR_TUNE_DEFAULT, ...o.tune }
      if (typeof o.quality === 'number' && o.quality >= 0 && o.quality <= 4) d.quality = o.quality as Level
      d.debug = !!o.debug
    }
  } catch {}
  return d
}
const store = (s: Saved) => { try { localStorage.setItem(LS, JSON.stringify(s)) } catch {} }

type Stats = {
  quality: { level: number; cap: number; forced: boolean; frozen: boolean; avgIv: number; avgWork: number; fps: number; last: { from: number; to: number; reason: string; at: number } | null }
  levelName: string; pixelRatio: number; shadowEvery: number; shadowSize: number; pcss: number; outlines: boolean | null
  twin: { allowed: boolean; built: boolean }
  hair: { enabled: boolean; detail: string; source: string; chains: number; joints: number; colliders: number; missing: string[]; resets: number; steps: number } | null
  hairMs: number; renderMs: number; workMs: number; reduced: boolean
}

const SLIDERS: [keyof typeof TUNE_RANGE, string][] = [['stiffness', 'Rigidez'], ['gravity', 'Gravedad'], ['drag', 'Amortiguación'], ['wind', 'Viento'], ['radius', 'Escala de radio']]
const PCSS = ['4+8 muestras', '8+16 muestras', '16+32 muestras']
const f1 = (n: number) => (Math.round(n * 10) / 10).toString()

export default function Fisica({ post, frame }: { post: (m: unknown) => void; frame: () => (Window & { __mascot?: { stats?: () => unknown } }) | null }) {
  const [st, setSt] = useState<Saved>(() => loadLabHair())
  const [m, setM] = useState<Stats | null>(null)
  const [now, setNow] = useState(0)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const tick = () => {
      try {
        const s = frame()?.__mascot?.stats?.() as Stats | undefined
        setM(s && s.quality ? s : null) // the stage's first stats() has no quality until it finishes loading
      } catch { setM(null) }
      setNow(performance.now())
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [frame])

  const save = (n: Saved) => { setSt(n); store(n) }
  const setTune = (patch: Partial<HairTune>) => { save({ ...st, tune: { ...st.tune, ...patch } }); post({ hair: patch }) }

  return (
    <>
      <div className="sec">
        <div className="sech">Pelo</div>
        <label className="row"><input type="checkbox" checked={st.tune.on} onChange={(e) => setTune({ on: e.target.checked })} /> Física del pelo</label>
        {SLIDERS.map(([k, label]) => (
          <div className="field" key={k}>
            <label className="lab"><span>{label}</span><span className="val">{st.tune[k].toFixed(2)}</span></label>
            <input type="range" min={TUNE_RANGE[k][0]} max={TUNE_RANGE[k][1]} step={0.05} value={st.tune[k]} onChange={(e) => setTune({ [k]: Number(e.target.value) })} />
          </div>
        ))}
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn sm" onClick={() => post({ hairReset: true })}>Reiniciar pelo</button>
          <button className="btn sm" onClick={() => { save({ ...st, tune: { ...HAIR_TUNE_DEFAULT } }); post({ hair: HAIR_TUNE_DEFAULT }) }}>Valores por defecto</button>
          <button className={`btn sm ${st.debug ? 'on' : ''}`} onClick={() => { save({ ...st, debug: !st.debug }); post({ hairDebug: !st.debug }) }}>Ver colliders</button>
          <button className="btn sm" onClick={() => { navigator.clipboard?.writeText(JSON.stringify(st.tune)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }, () => {}) }}>{copied ? 'Copiado' : 'Copiar ajustes'}</button>
        </div>
        <div className="hint dim" style={{ fontSize: 12 }}>«Copiar ajustes»: pásaselo al agente para fijarlos como valores por defecto en physmap.ts.</div>
      </div>

      <div className="sec">
        <div className="sech">Calidad</div>
        <div className="row">
          <select className="grow" value={st.quality ?? ''} onChange={(e) => { const q = e.target.value === '' ? null : (Number(e.target.value) as Level); save({ ...st, quality: q }); post({ quality: q }) }}>
            <option value="">Automática</option>
            <option value="4">4 · Alta</option>
            <option value="3">3 · Media</option>
            <option value="2">2 · Baja</option>
            <option value="1">1 · Mínima</option>
            <option value="0">0 · Emergencia</option>
          </select>
          <button className="btn sm" onClick={() => post({ qualityForget: true })}>Olvidar calidad guardada</button>
        </div>
      </div>

      <div className="sec">
        <div className="sech">Métricas</div>
        {!m ? (
          <div className="empty">Abre la vista Web real para ver métricas</div>
        ) : (
          <div className="list" style={{ fontVariantNumeric: 'tabular-nums' }}>
            <div>Nivel {m.quality.level} · {m.levelName} · {m.quality.frozen ? 'congelada' : m.quality.forced ? 'forzada' : 'auto'} (tope {m.quality.cap})</div>
            <div>{f1(m.quality.fps)} fps · trabajo {f1(m.workMs)} ms · pelo {f1(m.hairMs)} ms · render {f1(m.renderMs)} ms</div>
            <div>Pixel ratio {m.pixelRatio.toFixed(2)} · sombra {m.shadowSize}px cada {m.shadowEvery} · PCSS {PCSS[m.pcss] ?? m.pcss}</div>
            <div>Contornos {m.outlines === null ? '-' : m.outlines ? 'sí' : 'no'} · gemela {m.twin.allowed ? (m.twin.built ? 'lista' : 'permitida') : 'apagada'}</div>
            <div>Física: {m.hair ? `${m.hair.source} (${m.hair.enabled ? m.hair.detail : 'apagada'})` : m.reduced ? 'reduced' : '-'}</div>
            {m.hair && <div>{m.hair.chains} cadenas · {m.hair.joints} juntas · {m.hair.colliders} colliders · {m.hair.resets} reinicios</div>}
            {m.hair && m.hair.missing.length > 0 && <div className="dim">No encontrados: {m.hair.missing.join(', ')}</div>}
            {m.quality.last && <div className="dim">Último cambio: {m.quality.last.from} → {m.quality.last.to} ({m.quality.last.reason}) hace {Math.max(0, Math.round((now - m.quality.last.at) / 1000))} s</div>}
          </div>
        )}
      </div>
    </>
  )
}
