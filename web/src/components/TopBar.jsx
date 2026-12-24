import {useLocation} from 'react-router-dom'
import {fresh,key,label} from '../api'

const titles = {'/':'Bin overview','/bins':'All bins','/map':'Live map','/routes':'Collection routes','/notifications':'Notifications','/reports':'Reading history'}

export default function TopBar({bin,bins,select,status}) {
  const page = useLocation().pathname
  const allBins = page==='/' || page==='/notifications'
  return <header className="topbar">
    <div className="topbar-left">
      <h1 className="topbar-title">{titles[page]}</h1>
      <p className="topbar-subtitle" role="status">{status || (allBins && bins.length ?
        <>{bins.filter(fresh).length} of {bins.length} bins live · Wi-Fi</> : bin ?
        <><b className={fresh(bin) ? 'online' : ''}>{fresh(bin) ? 'Live' : 'Offline'}</b> · Last reading {new Date(bin.received_at).toLocaleString()}</> : 'Waiting for the first reading')}</p>
    </div>
    {!allBins && <div className="topbar-actions">
      <select aria-label="Selected bin" value={bin ? key(bin) : ''} onChange={e=>select(e.target.value)}>
        {bins.map(r=><option value={key(r)} key={key(r)}>{label(r)}{fresh(r) ? ' · Live' : ' · Offline'}</option>)}
      </select>
    </div>}
  </header>
}
