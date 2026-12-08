/** The metropolitan-area catalogue of the prototype: picking a code fills the city, country, continent and member airports. */
export interface MetroCatalogueEntry {
  code: string
  name: string
  region: string
  continent: 'Africa' | 'Americas' | 'Asia' | 'Europe' | 'Oceania'
  airports: string[]
}

export const METRO_CATALOGUE: MetroCatalogueEntry[] = [
  { code: 'LON', name: 'London', region: 'United Kingdom', continent: 'Europe', airports: ['LHR', 'LGW', 'STN', 'LTN', 'LCY', 'SEN'] },
  { code: 'NYC', name: 'New York', region: 'USA', continent: 'Americas', airports: ['JFK', 'LGA', 'EWR', 'SWF'] },
  { code: 'PAR', name: 'Paris', region: 'France', continent: 'Europe', airports: ['CDG', 'ORY', 'BVA'] },
  { code: 'TYO', name: 'Tokyo', region: 'Japan', continent: 'Asia', airports: ['NRT', 'HND', 'OKO'] },
  { code: 'ROM', name: 'Rome', region: 'Italy', continent: 'Europe', airports: ['FCO', 'CIA'] },
  { code: 'CHI', name: 'Chicago', region: 'USA', continent: 'Americas', airports: ['ORD', 'MDW', 'RFD'] },
  { code: 'MIL', name: 'Milan', region: 'Italy', continent: 'Europe', airports: ['MXP', 'LIN', 'BGY'] },
  { code: 'WAS', name: 'Washington D.C.', region: 'USA', continent: 'Americas', airports: ['IAD', 'DCA', 'BWI'] },
  { code: 'BER', name: 'Berlin', region: 'Germany', continent: 'Europe', airports: ['BER', 'SXF'] },
  { code: 'MOW', name: 'Moscow', region: 'Russia', continent: 'Europe', airports: ['SVO', 'DME', 'VKO'] },
  { code: 'MAD', name: 'Madrid', region: 'Spain', continent: 'Europe', airports: ['MAD'] },
  { code: 'BCN', name: 'Barcelona', region: 'Spain', continent: 'Europe', airports: ['BCN'] },
  { code: 'FRA', name: 'Frankfurt', region: 'Germany', continent: 'Europe', airports: ['FRA', 'HHN'] },
  { code: 'AMS', name: 'Amsterdam', region: 'Netherlands', continent: 'Europe', airports: ['AMS'] },
  { code: 'DXB', name: 'Dubai', region: 'UAE', continent: 'Asia', airports: ['DXB', 'DWC'] },
  { code: 'SYD', name: 'Sydney', region: 'Australia', continent: 'Oceania', airports: ['SYD'] },
  { code: 'MEX', name: 'Mexico City', region: 'Mexico', continent: 'Americas', airports: ['MEX'] },
  { code: 'BOM', name: 'Mumbai', region: 'India', continent: 'Asia', airports: ['BOM'] },
  { code: 'PEK', name: 'Beijing', region: 'China', continent: 'Asia', airports: ['PEK', 'PKX'] },
  { code: 'SAO', name: 'Sao Paulo', region: 'Brazil', continent: 'Americas', airports: ['GRU', 'CGH'] },
  { code: 'JNB', name: 'Johannesburg', region: 'South Africa', continent: 'Africa', airports: ['JNB'] },
  { code: 'IST', name: 'Istanbul', region: 'Turkey', continent: 'Asia', airports: ['IST', 'SAW'] },
  { code: 'CAI', name: 'Cairo', region: 'Egypt', continent: 'Africa', airports: ['CAI'] },
  { code: 'CPT', name: 'Cape Town', region: 'South Africa', continent: 'Africa', airports: ['CPT'] },
  { code: 'MEL', name: 'Melbourne', region: 'Australia', continent: 'Oceania', airports: ['MEL'] },
]
