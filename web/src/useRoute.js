import {useEffect,useRef,useState} from 'react'
import {fresh,key,position} from './api'
import {routeRequests} from './routeRequests'

function point(lat,lon) {
  if (String(lat).trim() && String(lon).trim() && Math.abs(+lat)<=90 && Math.abs(+lon)<=180) return [+lat,+lon]
}

export function useRoute(bin,status) {
  const [truck,setTruck] = useState(['',''])
  const [manual,setManual] = useState({})
  const [enabled,enable] = useState(false)
  const [result,setResult] = useState(null)
  const [tracking,track] = useState(false)
  const [note,setNote] = useState('')
  const next = useRef(0)
  const id = bin && key(bin)
  const live = !status && fresh(bin) && position(bin)
  const input = manual[id] || ['','']
  const end = live ? [bin.lat,bin.lon] : point(...input)
  const start = point(...truck)
  const path = start && end && [start,end].map(([lat,lon])=>lon+','+lat).join(';')
  const session = enabled && path && !status ? id+'|'+(live?'gps':'manual') : ''
  const requests = useRef(null)
  if (result && result.session !== session) setResult(null)
  useEffect(()=>{
    if (!tracking) return

    const watch=navigator.geolocation.watchPosition(({coords})=>{
      setTruck([coords.latitude.toFixed(5),coords.longitude.toFixed(5)])
      setNote('Estimated accuracy ±'+Math.round(coords.accuracy)+' m')
    },error=>{
      track(false)
      enable(false)
      setNote(error.code === 1 ? 'Location blocked. Allow location in browser site settings and Windows Location settings, then retry.'
        : error.code === 3 ? 'Location timed out. Retry or enter coordinates manually.'
        : 'Location unavailable. Check Windows Location settings or enter coordinates manually.')
    },
    {enableHighAccuracy:true,timeout:20000,maximumAge:10000})
    return ()=>navigator.geolocation.clearWatch(watch)
  },[tracking])
  useEffect(()=>{
    if (!session) return
    const queue = routeRequests(next, value => setResult({session,...value}))
    requests.current = queue
    return () => {
      queue.stop()
      requests.current = null
    }
  },[session])
  useEffect(()=>{
    if (session) requests.current.update(path)
  },[session,path])
  const current = session && result?.session===session ? result : null
  const message = !end?'Set bin location':!start?'Set truck location':status?'Offline':!enabled?'Routing off':current?.error?'No route · retry':current?.distance?'Driving route':'Calculating…'
  function toggle(value) { setResult(null); enable(value) }
  function locate(value) {
    if (value && !window.isSecureContext) {
      setNote('PC location requires HTTPS or a local dashboard on 127.0.0.1. You can also enter coordinates manually.')
      return
    }
    if (value && !navigator.geolocation) { setNote('This browser does not support location. Enter coordinates manually.'); return }
    setNote(value ? 'Finding your location… Allow access if prompted.' : '')
    track(value)
  }
  return {start,end,live,truck,setTruck,input,setInput:v=>setManual({...manual,[id]:v}),tracking,track:locate,note,setNote,enabled,enable:toggle,message,...current}
}


