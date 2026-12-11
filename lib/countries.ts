import 'server-only'

export type Country = { code: string; name: string }

const COUNTRIES_URL = 'https://flagcdn.com/fr/codes.json'
const NOT_COUNTRIES = new Set(['EU', 'UN'])

export function flagUrl(code: string) {
  return `https://flagcdn.com/w40/${code.toLowerCase()}.png`
}

export async function getCountries(): Promise<Country[]> {
  try {
    const response = await fetch(COUNTRIES_URL, { next: { revalidate: 60 * 60 * 24 } })
    if (!response.ok) return []
    const data = (await response.json()) as Record<string, string>
    return Object.entries(data)
      .map(([code, name]) => ({ code: code.toUpperCase(), name }))
      .filter(country => /^[A-Z]{2}$/.test(country.code) && !NOT_COUNTRIES.has(country.code))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  } catch {
    return []
  }
}
