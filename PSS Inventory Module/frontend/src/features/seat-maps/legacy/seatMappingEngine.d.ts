export interface SeatMappingItem {
  id: number
  aircraftType: string
  seatMap: string
  /** Aircraft registration (shown as "Registration No."). */
  aircraftCode: string
  status: string
  jumpSeats: string | number
  row13Available: boolean
  /** The saved layout, or null when the aircraft is not configured yet. */
  savedConfig: Record<string, unknown> | null
}

export interface SeatMappingHost {
  /** Persists a configuration (resolves when saved, rejects with an Error to show). */
  save: (id: number, entry: Record<string, unknown>, details: { registrationNo: string; status: string; jumpSeats: string }) => Promise<unknown>
  /** Shows a save error (a toast); falls back to alert() when absent. */
  notify?: (message: string) => void
  /** The editor or viewer was closed and the table is visible again. */
  onShowTable: () => void
  /** A seat map was exported (for the activity log). */
  onExport: (id: number) => void
}

export interface SeatMappingEngine {
  open: (item: SeatMappingItem) => void
  view: (item: SeatMappingItem) => void
  showTable: () => void
  destroy: () => void
}

export function mountSeatMappingEngine(host: SeatMappingHost): SeatMappingEngine
