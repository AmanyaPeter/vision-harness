import assert from 'node:assert/strict'
import test from 'node:test'
import { controlCognition, finishCognition, inspectCognition, prepareCognition } from '../runtime/bokero.mjs'

test('cognitive context and storage stay bounded under repeated updates', () => {
  const state = { id: 'synthetic' }
  controlCognition(state, 'enable', [])
  for (let n = 0; n < 64; n++) {
    controlCognition(state, 'remember', ['shared', 'observation', 'compass report ' + n])
  }
  const view = inspectCognition(state, {}, true)
  assert.equal(view.memoryCount, 16)
  assert.equal(view.eventCount, 48)
  assert.ok(view.affect.pressure >= 50 && view.affect.pressure <= 100)
  assert.equal(view.memory.every(note => note.verification === 'operator-reported'), true)
  const limited = prepareCognition(state, 'compass', 7)
  assert.equal(limited.input, 'compass')
  finishCognition(state, limited, 'interrupted', [])
  controlCognition(state, 'reset-affect', [])
  assert.equal(inspectCognition(state, {}, false).affect.pressure, 25)
  controlCognition(state, 'affect', ['off'])
  finishCognition(state, prepareCognition(state, 'compass', 512), 'failed', [])
  assert.deepEqual(inspectCognition(state, {}, false).affect, { enabled: false, pressure: 25 })
})

test('invalid modes, implied authority, and malformed notes are refused', () => {
  const state = { id: 'synthetic' }
  assert.equal(prepareCognition(state, 'anything', 100), null)
  controlCognition(state, 'enable', [])
  assert.throws(() => controlCognition(state, 'mode', ['__proto__']), /Invalid/)
  assert.throws(() => controlCognition(state, 'commands', ['allow']), /Invalid/)
  assert.throws(() => controlCognition(state, 'remember', ['test', 'verified', 'invented history']), /Invalid/)
  assert.throws(() => controlCognition(state, 'remember', ['test', 'fiction', 'x'.repeat(513)]), /Invalid/)
  controlCognition(state, 'disable', [])
  assert.equal(prepareCognition(state, 'anything', 100), null)
  controlCognition(state, 'clear', [])
  assert.equal(Object.hasOwn(state, 'cognition'), false)
})
