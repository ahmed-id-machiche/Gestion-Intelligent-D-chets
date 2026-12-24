import {alerts,fresh,key,label} from './api.js'

export function notificationGroups(bins,status) {
  if (status) {
    const issues=activeIssues(null,status)
    return issues.length ? [{id:'dashboard',name:'Dashboard',issues}] : []
  }
  return bins.map(bin=>({id:key(bin),name:label(bin),bin,issues:activeIssues(bin)}))
    .filter(group=>group.issues.length)
}

export function pendingAlerts(previous,groups) {
  return groups.flatMap(group=>{
    const added=newIssues(previous.find(item=>item.id===group.id),group.id,group.issues)
    return added.length ? [{...group,issues:added}] : []
  })
}

export function activeIssues(bin,status) {
  if (status) return status.startsWith('Connecting') ? [] : ['Server unavailable']
  if (!bin) return []
  return fresh(bin) ? alerts(bin) : ['Offline']
}

export function describe(issues,bin) {
  return issues.map(issue => {
    if (issue==='Collection due') return issue+' ('+bin.FILL+'% full)'
    if (issue==='Gas alert') return issue+' (ADC '+bin.GAS+')'
    return issue
  }).join(' · ')
}

export function newIssues(previous,id,issues) {
  return issues.filter(issue=>previous?.id!==id || !previous.issues.includes(issue))
}
