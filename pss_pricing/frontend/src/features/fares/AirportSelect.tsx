import { useMemo } from 'react'
import { useAirportOptions } from '@/api/inventory'
import { SearchableSelect } from '@/components/SearchableSelect'
import { withValue } from './fareUtils'

/** Inventory airport picker (3-letter IATA codes; fares never use ALL). */
export function AirportSelect({ value, onChange, invalid, placeholder = 'Select airport…', allowEmpty, id }: { value: string; onChange: (v: string) => void; invalid?: boolean; placeholder?: string; allowEmpty?: string; id?: string }) {
  const airports = useAirportOptions()
  const options = useMemo(() => {
    const list = withValue(airports, value)
    return allowEmpty ? [{ value: '', label: allowEmpty }, ...list] : list
  }, [airports, value, allowEmpty])
  return <SearchableSelect id={id} options={options} value={value} onChange={onChange} invalid={invalid} placeholder={placeholder} />
}
