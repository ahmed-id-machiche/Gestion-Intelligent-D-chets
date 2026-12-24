export function Settings({enabled,permission,feedback,toggle}){
  return <section className="card alert-settings">
    <div>
      <h2>Alerts for all bins</h2>
      <p>Keep the dashboard open for collection (80% full), gas, sensor, GPS and connection alerts.</p>
      {permission==='unsupported' && <p>Desktop alerts require a supported browser on localhost or HTTPS.</p>}
      {permission==='denied' && <p>Notifications are blocked. Allow them in your browser’s site settings.</p>}
      <p role="status">{feedback}</p>
    </div>
    {permission!=='unsupported' && <button className="primary-btn" onClick={toggle}>
      {enabled?'Disable desktop notifications':'Enable desktop notifications'}
    </button>}
  </section>
}
