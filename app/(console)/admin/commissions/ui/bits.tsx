'use client'
import { useEffect, useState } from 'react'

/** a number input that keeps what you type until it parses: onChange only fires with a valid value */
export function Num({ value, min, max, int, onChange, ...rest }: { value: number; min: number; max: number; int?: boolean; onChange: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'max'>) {
  const [s, setS] = useState(String(value))
  useEffect(() => { setS((cur) => (Number(cur.replace(',', '.')) === value ? cur : String(value))) }, [value])
  return (
    <input
      {...rest}
      value={s}
      inputMode={int ? 'numeric' : 'decimal'}
      onChange={(e) => {
        setS(e.target.value)
        const n = Number(e.target.value.replace(',', '.'))
        if (e.target.value.trim() !== '' && Number.isFinite(n) && n >= min && n <= max && (!int || Number.isInteger(n))) onChange(n)
      }}
      onBlur={() => setS(String(value))}
    />
  )
}

/** euros typed, cents kept */
export function Euro({ cents, onChange }: { cents: number; onChange: (c: number) => void }) {
  return <Num value={cents / 100} min={0} max={100000} onChange={(n) => onChange(Math.round(n * 100))} />
}

export function Save({ dirty, busy, onClick }: { dirty: boolean; busy: boolean; onClick: () => void }) {
  return <button className={`savebtn ${dirty ? 'on' : ''}`} disabled={!dirty || busy} onClick={onClick}>{dirty ? 'save' : 'saved'}</button>
}
