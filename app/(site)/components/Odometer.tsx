import type { CSSProperties } from 'react'

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

/** Digit columns: 1em cells, line-height 1, rolled with translateY by `settle` (0 = all zeros, 1 = final). */
export default function Odometer({ value, decimals = 0, suffix, settle = 1 }: { value: number; decimals?: number; suffix?: string; settle?: number }) {
  const text = value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  const s = Math.min(1, Math.max(0, settle))
  return (
    <span className="odo" role="text" aria-label={text + (suffix ?? '')}>
      {[...text].map((c, i) =>
        /\d/.test(c) ? (
          <span className="col" data-d={c} key={i} aria-hidden="true">
            <span style={{ transform: `translateY(${-Math.round(+c * s)}em)` } as CSSProperties}>
              {DIGITS.map((d) => (
                <b key={d}>{d}</b>
              ))}
            </span>
          </span>
        ) : (
          <span className="st" key={i} aria-hidden="true">
            {c}
          </span>
        ),
      )}
      {suffix ? (
        <span className="suf" aria-hidden="true">
          {suffix}
        </span>
      ) : null}
    </span>
  )
}
