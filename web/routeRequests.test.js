import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {routeRequests} from './src/routeRequests.js'

function setup(t) {
  t.mock.timers.enable({apis:['Date','setTimeout'],now:1000})
  const calls = [], results = []
  t.mock.method(globalThis,'fetch',(url,{signal})=>new Promise((resolve,reject)=>{
    calls.push({url,signal,resolve})
    signal.addEventListener('abort',()=>reject(Error('aborted')))
  }))
  const queue = routeRequests({current:0},r=>results.push(r))
  return {queue,calls,results,tick:ms=>t.mock.timers.tick(ms)}
}

test('three-second GPS updates allow a slow response and coalesce into one refresh',async t=>{
  const {queue,calls,results,tick}=setup(t)
  queue.update('1,2;3,4')
  tick(0)
  for(let i=1;i<=5;i++){
    tick(3000)
    if(i===5) break
    queue.update('1,2;3,4.'+i)
    if(i===2){
      calls[0].resolve({ok:true,json:async()=>({code:'Ok',routes:[{distance:1250,geometry:{coordinates:[[1,2],[3,4]]}}]})})
      await setImmediate()
    }
    assert.equal(calls.length,1)
  }
  assert.equal(calls.length,2)
  assert.match(calls[1].url,/1,2;3,4\.4\?/)
  assert.deepEqual(results,[{distance:'1.25 km',line:[[2,1],[4,3]]}])
  queue.update('1,2;3,5')
  queue.stop()
  assert.ok(calls[1].signal.aborted)
  await setImmediate()
  tick(30000)
  assert.equal(calls.length,2)
  assert.equal(results.length,1)
})

test('timeout reports an error and stopping cancels queued requests',async t=>{
  const {queue,calls,results,tick}=setup(t)
  queue.update('1,2;3,4')
  tick(0)
  tick(10000)
  await setImmediate()
  assert.deepEqual(results,[{error:true}])
  queue.update('1,2;3,5')
  queue.stop()
  tick(15000)
  assert.equal(calls.length,1)
})
