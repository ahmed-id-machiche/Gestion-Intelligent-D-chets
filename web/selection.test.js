import test from 'node:test'
import assert from 'node:assert/strict'
import {selectedBin,wifiReadings,gpsText,groupReadings} from './src/api.js'

test('interleaved readings stay newest first in separate bin histories', () => {
  const reading=(BIN_ID,FILL)=>({source:'wifi',BIN_ID,FILL})
  const groups=groupReadings([reading(2,55),reading(1,73),reading(2,9),reading(1,null)])
  assert.deepEqual(groups.get('wifi:1').map(r=>r.FILL),[73,null])
  assert.deepEqual(groups.get('wifi:2').map(r=>r.FILL),[55,9])
})

test('both bins use the same GPS receiver', () => {
  for (const BIN_ID of [1,2]) {
    assert.equal(gpsText({BIN_ID,gps_state:'no_data'}),'No data from shared GPS on GPIO14')
  }
})

test('only Wi-Fi bins appear, even when USB is live', () => {
  const wifi = {source:'wifi', BIN_ID:1, received_at:new Date(0).toISOString()}
  const serial = {source:'serial', BIN_ID:1, received_at:new Date().toISOString()}
  const demo = {...serial, source:'demo'}
  const second = {...serial, source:'wifi', BIN_ID:2}
  const bins = wifiReadings([wifi,serial,demo,second])
  assert.deepEqual(bins,[wifi,second])
  assert.equal(selectedBin(bins,''),second)
  assert.equal(selectedBin(bins,'wifi:1'),wifi)
  assert.equal(selectedBin(wifiReadings([serial,demo]),''),undefined)
})
