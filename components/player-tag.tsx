type PlayerTagProps = {
  name: string
  tag?: number
  countryCode?: string
  countryName?: string
  compact?: boolean
}

export default function PlayerTag({ name, tag, countryCode, countryName, compact = false }: PlayerTagProps) {
  const shownTag = tag === undefined ? undefined : compact ? String(tag).slice(-2) : String(tag)

  return (
    <span className={`player-tag ${compact ? 'is-compact' : ''}`}>
      <span className="player-tag-name">{name}</span>
      {shownTag !== undefined && <span className="player-tag-id">#{shownTag}</span>}
      {countryCode && (
        <img
          className="player-tag-flag"
          src={`https://flagcdn.com/w40/${countryCode.toLowerCase()}.png`}
          alt={countryName ?? countryCode}
          title={countryName}
          width={14}
          height={10}
          loading="lazy"
        />
      )}
    </span>
  )
}
