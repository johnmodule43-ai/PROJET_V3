'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'

type Country = { code: string; name: string }

type CountryPickerProps = {
  countries: Country[]
  invalid?: boolean
  describedBy?: string
  onSelect?: (country: Country) => void
  onOpenChange?: (open: boolean) => void
}

const flag = (code: string) => `https://flagcdn.com/w40/${code.toLowerCase()}.png`
const normalizeSearchText = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr')

export default function CountryPicker({ countries, invalid, describedBy, onSelect, onOpenChange }: CountryPickerProps) {
  const [selected, setSelected] = useState<Country | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const filtered = useMemo(() => {
    const needle = normalizeSearchText(query.trim())
    if (!needle) return countries
    return countries.filter(country => normalizeSearchText(country.name).includes(needle))
  }, [countries, query])

  const changeOpen = useCallback((next: boolean) => {
    setOpen(next)
    onOpenChange?.(next)
  }, [onOpenChange])

  useEffect(() => {
    if (!open) return
    searchRef.current?.focus()
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) changeOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open, changeOpen])

  function choose(country: Country) {
    setSelected(country)
    changeOpen(false)
    setQuery('')
    onSelect?.(country)
  }

  return (
    <div className="country-picker" ref={rootRef} onKeyDown={event => { if (event.key === 'Escape') changeOpen(false) }}>
      <input type="hidden" name="country" value={selected?.code ?? ''} />
      <button
        type="button"
        className="join-input country-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onClick={() => changeOpen(!open)}
      >
        {selected ? (
          <span className="country-option-label"><img src={flag(selected.code)} alt="" width={20} height={14} />{selected.name}</span>
        ) : (
          <span className="country-placeholder">Sélectionner votre pays</span>
        )}
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && (
        <div className="country-panel">
          <label className="country-search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Rechercher un pays</span>
            <input ref={searchRef} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher un pays" autoComplete="off" />
          </label>
          <ul id={listId} role="listbox" aria-label="Pays">
            {filtered.map(country => (
              <li key={country.code} role="option" aria-selected={selected?.code === country.code}>
                <button type="button" onClick={() => choose(country)}>
                  <img src={flag(country.code)} alt="" width={20} height={14} loading="lazy" />
                  <span>{country.name}</span>
                </button>
              </li>
            ))}
            {filtered.length === 0 && <li className="country-empty">Aucun pays trouvé</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
