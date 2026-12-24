import {useRef,useEffect} from 'react'
import L from 'leaflet'
import {label,position,level,key,fresh,color,percent,gpsText} from '../api'

export default function MapCard({bins,bin,route,select,status}) {
  const container=useRef(null)
  const map=useRef(null)
  const lastBounds=useRef('')
  const markers=bins.filter(r=>!status && r.source===bin?.source && fresh(r) && position(r))
    .map(r=>({id:key(r),coords:[r.lat,r.lon],name:label(r),pct:percent(level(r)),color:color(r),number:r.BIN_ID}))
  const shared = markers.length === 2 && markers.every(m=>[1,2].includes(m.number))
  // Offset only the icons. Both marker coordinates stay at the GPS position.
  if (shared) for (const m of markers) m.offset = m.number === 1 ? -27 : 27
  if (route.end && !route.live && bin) markers.push({id:key(bin),coords:route.end,name:label(bin)+' (manual)',pct:percent(level(bin)),color:'#7561a8'})
  const points=JSON.stringify(markers)
  const origin=JSON.stringify(route.start ?? null)
  useEffect(()=>{
    const m=map.current=L.map(container.current)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}).addTo(m)
    lastBounds.current=''
    return ()=>{m.remove();map.current=null}
  },[])
  useEffect(()=>{
    const m=map.current
    if(!m) return
    const group=L.featureGroup().addTo(m)
    for (const item of JSON.parse(points)) {
      const icon=L.divIcon({className:'bin-pin',html:'<div class="pin" style="background:'+item.color+'"><span>'+item.pct+'</span></div>',iconSize:[40,40],iconAnchor:[20-(item.offset||0),46]})
      L.marker(item.coords,{icon,title:item.name}).bindTooltip(item.name).on('click',()=>select(item.id)).addTo(group)
    }
    const from=JSON.parse(origin)
    if (from) L.circleMarker(from,{radius:9,color:'#2059b0',fillOpacity:1}).bindTooltip('Truck',{permanent:true}).addTo(group)
    if (route.line) L.polyline(route.line,{color:'#2854af',weight:5}).addTo(group)
    const bounds=group.getBounds()
    if (!bounds.isValid()) {
      if (lastBounds.current!=='world') m.fitWorld()
      lastBounds.current='world'
    } else if (lastBounds.current!==bounds.toBBoxString()) {
      m.fitBounds(bounds,{maxZoom:16,padding:[48,48]})
      lastBounds.current=bounds.toBBoxString()
    }
    return ()=>group.remove()
  },[points,origin,route.line,select])
  return <section className="card map-card"><div className="card-head"><div>
    <h2>Bin locations</h2><p>{shared ? 'Shared GPS · Bin 1 left, Bin 2 right' : markers.length+' mapped · '+(bin?.source || 'no source')} {route.end&&!route.live?'· Purple pin is manual':''}</p>
    {!markers.length && <p>{status || (!bin ? 'Waiting for readings' : fresh(bin) ? gpsText(bin) : 'Bin offline')} · A bin pin appears when GPS or manual coordinates are available.</p>}
  </div></div>
  <div ref={container} id="map"/>
  </section>
}

