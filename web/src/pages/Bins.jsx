import {Link} from 'react-router-dom'
import {key,label,level,percent,color} from '../api'
import {activeIssues} from '../notifications'
export default function Bins({bins, select, status, notifications=false}) {
  return <section className="card scroll">
    <h2>{notifications?'Alert status by bin':'Select a bin to inspect its readings'}</h2>
    {!bins.length ? <p>{status || 'Waiting for readings'}</p> :
    <table><thead><tr><th>Bin & source</th><th>Fill</th><th>Gas</th><th>Status</th><th>Last reading</th></tr></thead>
    <tbody>{bins.map(r=><tr key={key(r)}>
      <td><Link to="/" onClick={()=>select(key(r))}>{label(r)} →</Link></td>
      <td><b style={{color:color(r)}}>{percent(level(r))}</b></td><td>{percent(r.gas_pct)}</td>
      <td>{activeIssues(r,status).join(' · ') || 'No active alerts'}</td><td>{new Date(r.received_at).toLocaleString()}</td>
    </tr>)}</tbody></table>}
  </section>
}
