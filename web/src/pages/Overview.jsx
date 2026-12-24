import KPICard from '../components/KPICard'
import {key,color,level,percent,label,gpsText,position,alerts,fresh} from '../api'
import Reports from './Reports'
import {Link} from 'react-router-dom'

function Trend({history,bin,select}) {
  const samples = history.slice(0,30).reverse()
  return <div className="card trend">
    <div className="card-head"><div><h2>Fill history · Bin {bin.BIN_ID}</h2><p>Last {samples.length} readings · oldest first</p></div>
    <Link to="/reports" onClick={()=>select(key(bin))} aria-label={'View readings for Bin '+bin.BIN_ID}>View readings →</Link></div>
    <div className="bars">{samples.map((r,i)=><div key={i} title={new Date(r.received_at).toLocaleTimeString()+' · '+percent(level(r))}
      style={{background:color(r),height:level(r)==null?'2px':Math.max(3,r.FILL)+'%'}} />)}</div>
    <div className="axis"><span>0%</span><span>Collection threshold · 80%</span></div>
  </div>
}

export default function Overview({bin,bins,select,histories,route}) {
  if (!bins.length) return <div className="card">Waiting for sensor readings. Check the ESP32 Wi-Fi connection.</div>
  return <div className="split">{bins.map(r=>{
    const history = histories.get(key(r))
    // Only share a calculated distance when both bins use the shared GPS.
    const sameDestination = key(r) === key(bin) || (route.live && fresh(r) && position(r))
    const directions = sameDestination ? route : {message: fresh(r) && position(r) ? 'Start routing' : 'Set bin location'}
    return <section className="bin-column" aria-label={label(r)} key={key(r)}>
      <BinGauge bin={r} select={select}/>
      <Metrics bin={r} route={directions}/>
      <Trend history={history} bin={r} select={select}/>
      <Reports bin={r} history={history} limit={6} compact/>
    </section>
  })}</div>
}

function Metrics({bin:r,route}) {
  const pct=level(r), tint=color(r)
  const metrics = [
    ['Fill level',percent(pct),pct==null?'Check echo':r.DIST+' cm sensor gap',pct,tint,'M3 6h18M9 6V3h6v3M5 6l1.5 15h11L19 6M7 14h10'],
    ['Gas level',percent(r.gas_pct),r.GAS+' / 1023 ADC',r.gas_pct,r.ODOR?'#cb453b':'#3976a2','M3 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h9a3 3 0 1 1-3 3'],
    ['Gas alert',r.ODOR?'Active':'Clear','MQ-2 threshold',null,r.ODOR?'#cb453b':'#25855b','M12 2l8 3v6q0 7-8 11-8-4-8-11V5z'+(r.ODOR?'M12 8v4m0 3v.1':'M8.5 11.5l2.5 2.5 5-5')],
    ['Road distance',route.distance || '—',route.message,null,'#7160ab','M8 18h9a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h9M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0']
  ]
  return <div className="kpis">{metrics.map(([title,value,sub,meterValue,meterColor,symbol])=>
      <KPICard key={title} {...{title,value,sub,meterValue,meterColor}} icon={{bg:meterColor+'18',color:meterColor,
        svg:<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={symbol}/></svg>}}/>)}</div>
}

function BinGauge({bin:r,select}) {
  const pct=level(r), tint=color(r)
  const clipId='inside-bin-'+r.BIN_ID
  return <div className="card gauge">
    <svg viewBox="0 0 144 166" width="142" role="img" aria-label={'Bin '+r.BIN_ID+' fill '+percent(pct)}>
      <defs><clipPath id={clipId}><path d="M23 37H121L110 141H34Z"/></clipPath></defs>
      <path d="M18 32H126L114 146H30Z" fill="#e9f0eb" stroke="#194c3a" strokeWidth="5"/>
      <rect clipPath={`url(#${clipId})`} x="20" width="104" y={141-(pct||0)*1.04} height="110" fill={tint}/>
      <path d="M13 29H131L124 17H20ZM55 16V9H89V16" fill="#255c47" stroke="#194c3a" strokeWidth="6" strokeLinejoin="round"/>
      <path d="M16 58H128" stroke="#b35522" strokeWidth="2" strokeDasharray="5 4"/>
      <circle cx="39" cy="153" r="9" fill="#163e31"/><circle cx="105" cy="153" r="9" fill="#163e31"/>
    </svg>
    <div><h2>{label(r)}</h2>
    <small>{fresh(r) ? 'Live' : 'Last reading'} · {new Date(r.received_at).toLocaleTimeString()}</small>
    <strong>{percent(pct)}</strong>
    <p>{alerts(r).join(' · ') || 'No active alerts'}</p>
    {position(r) && <p>{gpsText(r)} · {r.lat.toFixed(5)}, {r.lon.toFixed(5)}</p>}
    <Link to="/routes" onClick={()=>select(key(r))} aria-label={`Truck location and route for Bin ${r.BIN_ID}`}>Truck location &amp; route →</Link></div>
  </div>
}
