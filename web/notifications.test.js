import test from 'node:test'
import assert from 'node:assert/strict'
import {activeIssues,newIssues,describe,notificationGroups,pendingAlerts} from './src/notifications.js'

test('both bins alert independently and only re-alert after recovery',()=>{
  const one={source:'wifi',BIN_ID:1,DIST:4,FILL:82,gps:1,lat:1,lon:2,ODOR:0,received_at:new Date().toISOString()}
  const two={...one,BIN_ID:2,FILL:50,DIST:8}
  const first=notificationGroups([one,two])
  const both=notificationGroups([one,{...two,FILL:80,ODOR:1,GAS:422}])
  const added=pendingAlerts(first,both)
  assert.deepEqual(added.map(g=>g.id),['wifi:2'])
  assert.deepEqual(added[0].issues,['Collection due','Gas alert'])
  assert.deepEqual(pendingAlerts(both,[...both].reverse()),[])
  assert.deepEqual(pendingAlerts(both,first),[])
  assert.deepEqual(pendingAlerts(first,both),added)
  assert.deepEqual(notificationGroups([one,two],'Server unavailable').map(g=>g.id),['dashboard'])
})

test('alerts only on onset, and again after recovery',()=>{
  const r={DIST:5,FILL:73,gps:1,lat:1,lon:2,ODOR:0,received_at:new Date().toISOString()}
  assert.deepEqual(activeIssues(r),[])
  const full={...r,DIST:4,FILL:82}
  const issues=activeIssues(full)
  assert.deepEqual(issues,['Collection due'])
  assert.match(describe(issues,full),/82%/)
  const previous={id:'wifi:1',issues}
  assert.deepEqual(newIssues(previous,'wifi:1',activeIssues({...full,FILL:91})),[])
  assert.deepEqual(newIssues(previous,'wifi:1',activeIssues({...full,ODOR:1})),['Gas alert'])
  assert.deepEqual(newIssues({id:'wifi:1',issues:[]},'wifi:1',issues),issues)
  assert.deepEqual(newIssues(previous,'wifi:2',issues),issues)
})
test('stale data cannot trigger old collection or gas warnings',()=>{
  const old={received_at:'2000-01-01',DIST:3,FILL:91,ODOR:1}
  assert.deepEqual(activeIssues(old),['Offline'])
  assert.deepEqual(activeIssues(old,'Server unavailable'),['Server unavailable'])
  assert.deepEqual(activeIssues({DIST:0,gps_state:'no_fix',received_at:new Date().toISOString()}),['Missing echo','Seeking satellites'])
})
