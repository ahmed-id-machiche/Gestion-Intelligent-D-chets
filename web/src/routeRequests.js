// Keep only the newest pair of coordinates while a request is pending.
export function routeRequests(next, publish) {
  let latest, sent, timer, controller
  let stopped = false

  function update(path) {
    latest = path
    if (!stopped && !controller && !timer && latest !== sent)
      timer = setTimeout(run, Math.max(0, next.current - Date.now()))
  }

  async function run() {
    timer = null
    if (latest === sent) return
    sent = latest
    next.current = Date.now() + 15000
    controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)
    try {
      const response = await fetch('https://routing.openstreetmap.de/routed-car/route/v1/driving/'+sent+'?overview=simplified&geometries=geojson&steps=false&radiuses=500;500', {signal:controller.signal})
      const data = await response.json()
      const route = data.routes?.[0]
      if (!response.ok || data.code !== 'Ok' || !Number.isFinite(route?.distance)) throw Error()
      const distance = route.distance < 1000 ? Math.round(route.distance)+' m' : (route.distance/1000).toFixed(2)+' km'
      const line = route.geometry.coordinates.map(([lon,lat]) => [lat,lon])
      if (!stopped) publish({distance, line})
    } catch {
      if (!stopped) publish({error:true})
    } finally {
      clearTimeout(timeout)
      controller = null
      update(latest)
    }
  }

  return {update, stop() {
    stopped = true
    clearTimeout(timer)
    controller?.abort()
  }}
}
