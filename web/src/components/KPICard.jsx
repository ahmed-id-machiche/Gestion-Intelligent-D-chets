
export default function KPICard({ title, value, sub, tag, tagVariant, meterValue, meterColor, icon }) {
  return (
    <div className="kpi">
      <div className="kpi-top">
        <span className="kpi-ico" style={{ background: icon.bg, color: icon.color }}>{icon.svg}</span>
        <span className="kpi-label">{title}</span>
        {tag && <span className={`tag ${tagVariant}`}>{tag}</span>}
      </div>
      <div className="kpi-value">
        <strong>{value}</strong>
        <small>{sub}</small>
      </div>
      {meterValue != null && <div className="meter"><i style={{ width: `${Math.min(100, meterValue)}%`, background: meterColor || 'var(--green)' }} /></div>}
    </div>
  );
}

