import {gpsText,level,percent} from '../api'
export default function Reports({bin,history,limit=50,compact=false}) {
  const headers=compact ? ['Time','Fill','Gap','Gas','ADC','Alert'] :
    ['Received','Fill','Sensor gap','Gas level','Raw ADC','Gas alert','Bin GPS']
  return <section className="card scroll"><h2>Recent readings{bin && ' · Bin '+bin.BIN_ID}</h2><table><thead><tr>
    {headers.map(t=><th key={t}>{t}</th>)}
  </tr></thead><tbody>{history.slice(0,limit).map((r,i)=><tr key={i}>
    <td title={new Date(r.received_at).toLocaleString()}>{compact ? new Date(r.received_at).toLocaleTimeString() : new Date(r.received_at).toLocaleString()}</td><td>{percent(level(r))}</td>
    <td>{r.DIST ? r.DIST+' cm':'—'}</td><td>{percent(r.gas_pct)}</td><td>{r.GAS}</td>
    <td className={r.ODOR?'gas-active':''}>{r.ODOR?'Active':'Clear'}</td>{!compact && <td>{gpsText(r)}</td>}
  </tr>)}</tbody></table></section>
}
