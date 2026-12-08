// From Metropoliton City/Metropoliton_city.html. Single-airport entries (MAD, BCN, AMS, SYD, MEX,
// BOM, JNB, CAI, CPT, MEL) were dropped: an IATA metropolitan code groups two or more airports.
// Removed outdated members SXF (closed 2020) and OKO (Yokota, military), which leaves Berlin
// single-airport, so BER is dropped too.
import type { MetroCityInput } from '@/api/types'

export const METRO_SEED: MetroCityInput[] = [
  { code: 'LON', name: 'London', country: 'United Kingdom', continent: 'Europe', airports: ['LHR', 'LGW', 'STN', 'LTN', 'LCY', 'SEN'] },
  { code: 'NYC', name: 'New York', country: 'USA', continent: 'Americas', airports: ['JFK', 'LGA', 'EWR', 'SWF'] },
  { code: 'PAR', name: 'Paris', country: 'France', continent: 'Europe', airports: ['CDG', 'ORY', 'BVA'] },
  { code: 'TYO', name: 'Tokyo', country: 'Japan', continent: 'Asia', airports: ['NRT', 'HND'] },
  { code: 'ROM', name: 'Rome', country: 'Italy', continent: 'Europe', airports: ['FCO', 'CIA'] },
  { code: 'CHI', name: 'Chicago', country: 'USA', continent: 'Americas', airports: ['ORD', 'MDW', 'RFD'] },
  { code: 'MIL', name: 'Milan', country: 'Italy', continent: 'Europe', airports: ['MXP', 'LIN', 'BGY'] },
  { code: 'WAS', name: 'Washington D.C.', country: 'USA', continent: 'Americas', airports: ['IAD', 'DCA', 'BWI'] },
  { code: 'MOW', name: 'Moscow', country: 'Russia', continent: 'Europe', airports: ['SVO', 'DME', 'VKO'] },
  { code: 'FRA', name: 'Frankfurt', country: 'Germany', continent: 'Europe', airports: ['FRA', 'HHN'] },
  { code: 'DXB', name: 'Dubai', country: 'UAE', continent: 'Asia', airports: ['DXB', 'DWC'] },
  { code: 'BJS', name: 'Beijing', country: 'China', continent: 'Asia', airports: ['PEK', 'PKX'] },
  { code: 'SAO', name: 'Sao Paulo', country: 'Brazil', continent: 'Americas', airports: ['GRU', 'CGH'] },
  { code: 'IST', name: 'Istanbul', country: 'Türkiye', continent: 'Europe', airports: ['IST', 'SAW'] },
]
