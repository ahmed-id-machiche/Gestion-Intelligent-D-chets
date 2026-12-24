import {useEffect, useState} from 'react'

export const key = r => r.source + ':' + r.BIN_ID
export const label = r => 'Bin ' + r.BIN_ID + ' · Wi-Fi'
export const fresh = r => !!r && Date.now() - Date.parse(r.received_at) < 60000
export const wifiReadings = rows => rows.filter(row => row.source === 'wifi')
export function selectedBin(bins, selection) {
  return bins.find(r => key(r) === selection)
    || bins.find(fresh)
    || bins[0]
}
export const position = r => !!r?.gps && Number.isFinite(r.lat) && Number.isFinite(r.lon)
export const gpsText = r => position(r) ? 'GPS fix' : ({
  no_data:'No data from shared GPS on GPIO14',
  unparsed:'Unreadable GPS data', no_fix:'Seeking satellites'
}[r?.gps_state] || 'No GPS fix')
export const level = r => r?.DIST > 0 && r.FILL != null ? r.FILL : null
export const percent = v => v == null ? '—' : v + '%'
export const color = r => level(r) == null ? '#85968e' : r.FILL >= 80 ? '#cb453b' : r.FILL >= 70 ? '#d98226' : '#25855b'
export const alerts = r => [
  !fresh(r) && 'Offline', level(r) == null && 'Missing echo',
  level(r) >= 80 && 'Collection due', r.ODOR === 1 && 'Gas alert',
  !position(r) && gpsText(r)
].filter(Boolean)

// The API returns newest first. Keep that ordering within each bin.
export function groupReadings(rows) {
  const histories = new Map()
  for (const row of rows) {
    const id = key(row)
    if (!histories.has(id)) histories.set(id, [])
    histories.get(id).push(row)
  }
  return histories
}

export function useFleet() {
  const [rows, setRows] = useState([])
  const [status, setStatus] = useState('Connecting…')
  const [selection, select] = useState('')
  useEffect(() => {
    let disposed = false, timer
    async function update() {
      try {
        const res = await fetch('/api/dashboard', { signal: AbortSignal.timeout(8000) })
        if (!res.ok) throw Error()
        const next = await res.json()
        if (!disposed) { setRows(wifiReadings(next)); setStatus('') }
      } catch {
        if (!disposed) setStatus('Server unavailable · showing last readings')
      } finally {
        if (!disposed) timer = setTimeout(update, 3000)
      }
    }
    update()
    return () => { disposed = true; clearTimeout(timer) }
  }, [])
  const histories = groupReadings(rows)
  const bins = Array.from(histories.values(), readings => readings[0])
    .sort((a,b) => a.BIN_ID - b.BIN_ID)
  const bin = selectedBin(bins, selection)
  const history = bin ? histories.get(key(bin)) : []
  return {status, bins, bin, history, histories, select}
}
