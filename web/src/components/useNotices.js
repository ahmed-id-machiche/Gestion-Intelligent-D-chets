import {useEffect,useRef,useState} from 'react'
import {notificationGroups,describe,pendingAlerts} from '../notifications'

const preference='smartbin.desktop'
function optedIn(){
  try {return localStorage.getItem(preference)!=='off'}
  catch {return true}
}

export function useNotices(bins,status){
  const [allowed,setAllowed]=useState(optedIn)
  const [feedback,setFeedback]=useState('')
  const previous=useRef([])
  const permission=window.Notification?.permission || 'unsupported'
  const enabled=allowed && permission==='granted'
  const groups=notificationGroups(bins,status)
  const count=groups.reduce((total,group)=>total+group.issues.length,0)
  const warnings=groups.map(({id,name,issues,bin})=>({id,text:name+' · '+describe(issues,bin)}))

  function notify({id,name,issues,bin}){
    const body=describe(issues,bin)
    try {
      const popup=new Notification('Smart Waste Monitor · '+name,{body,tag:'smartbin-'+id})
      popup.onclick=()=>{window.focus();popup.close()}
      popup.onerror=()=>setFeedback('Desktop delivery failed. Dashboard alerts remain active.')
    } catch {setFeedback('Desktop delivery failed. Dashboard alerts remain active.')}
  }
  useEffect(()=>{
    if(enabled) pendingAlerts(previous.current,groups).forEach(notify)
    previous.current=enabled ? groups : []
  })

  async function toggle(){
    try {
      if(!enabled && await Notification.requestPermission()!=='granted'){
        setFeedback('Allow notifications in your browser’s site settings, then try again.')
        return
      }
      setAllowed(!enabled)
      setFeedback('')
      try {localStorage.setItem(preference,enabled?'off':'on')}
      catch {setFeedback('This preference applies only to this tab.')}
      if(!enabled && !groups.length) setFeedback('Desktop notifications enabled for all bins.')
    } catch {setFeedback('Could not request permission. Check browser settings.')}
  }
  return {warnings,count,enabled,permission,feedback,toggle}
}

