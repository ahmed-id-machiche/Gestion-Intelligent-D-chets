function Pair({name,values,change}) {
  return <div className="coords">{['Latitude','Longitude'].map((field,i)=>
    <input key={field} type="number" step="any" aria-label={name+' '+field} placeholder={field} value={values[i]}
      onChange={e=>change(values.map((v,j)=>i===j?e.target.value:v))}/>)}</div>
}

import {key} from '../api'

export default function RoutesPage({route:r,bin,select}) {
  function toggleRouting() {
    // Keep the chosen destination even if another feed comes online.
    if (!r.enabled && bin) select(key(bin))
    r.enable(!r.enabled)
  }
  return <section className="card routing"><h2>Truck to bin</h2>
    <p>Truck location <button className="chip" onClick={()=>r.track(!r.tracking)}>{r.tracking?'Stop tracking':'Use PC location'}</button></p>
    <Pair name="Truck" values={r.truck} change={v=>{r.track(false);r.setNote('');r.enable(false);r.setTruck(v)}}/>
    <small role="status">{r.note}</small>
    {r.live?<p>Bin GPS · {r.end.join(', ')}</p>:bin && <>
      <p>Manual bin location · optional</p>
      <Pair name="Bin" values={r.input} change={v=>{r.enable(false);r.setInput(v)}}/>
      <small>Used in this tab until fresh GPS data arrives.</small></>}
    <p><b>{r.distance || r.message}</b></p>
    <button className="primary-btn" disabled={!r.enabled && (!r.start || !r.end)} onClick={toggleRouting}>{r.enabled?'Stop routing':'Start routing'}</button>
    <small>Routing shares both points with <a href="https://routing.openstreetmap.de/about.html">FOSSGIS</a>, which logs requests. OSRM uses standard driving routes without truck restrictions. © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap">Fix the map</a></small>
  </section>
}

