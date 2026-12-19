import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { apply, emptyUsage } from '../index.js'

let client
vm.runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), {
  window: { __ModuleLoader__: { load: (definition) => { client = definition.factory(() => ({})) } } },
}, { filename: 'client.js' })
const { resolveAmountOf } = client.__test
const config = { basis: 'auto', inputPrice: 2, outputPrice: 4, modelPrices: { 'budget/chat': { output: 4 } } }
const pricing = { providers: {
  budget: { chat: { input: 1, output: 2, cachedInput: 2, cacheWrite: 8 } },
  premium: { chat: { input: 9, output: 3 }, alternate: { input: 6, output: 5 } },
} }
const quote = (record, basis = 'auto') => ({ ...resolveAmountOf({ config: { ...config, basis }, pricing, record }) })

function harness(getTurnCost) {
  let onEvent, feed, seq = 0
  apply({
    on(_name, handler) { onEvent = handler },
    effect(register) { register() },
    get(name) { return name === 'costMeter' && getTurnCost ? { getTurnCost } : undefined },
    connection: { fetch: { register(route) {
      if (route.path === '/api/cost-voice/turns') feed = route.fetch
    } } },
  })
  const emit = (type, data) => onEvent({ id: 's' }, { type, data, seq: ++seq })
  return {
    turn(turn, events = []) {
      emit('turn/start', { turn })
      for (const [type, data] of events) emit(type, { turn, ...data })
      emit('turn/end', { turn, reason: { kind: 'completed' } })
    },
    async records() {
      const response = await feed(new Request('http://test/api/cost-voice/turns?sessionId=s'))
      assert.equal(response.status, 200)
      return (await response.json()).events
    },
  }
}

const context = (provider, model = 'chat') => ['request/context', { provider, model }]
const call = (usage, source) => ['assistant/message', { usage, message: { source } }]
const mixed = [
  context('budget'),
  call({ inputTokens: 1_000_000, outputTokens: 1_000_000, reasoningTokens: 1_000_000, cacheReadTokens: 500_000, cacheWriteTokens: 250_000 }),
  call({ inputTokens: 1_000_000, outputTokens: 1_000_000 }, { provider: 'premium', model: 'chat' }),
  context('premium', 'alternate'),
  call({ outputTokens: 1_000 }),
]

test('a mixed turn prices each call using its own provider and model', async () => {
  const host = harness(async () => ({ found: false, cost: 0 }))
  host.turn(1, mixed)
  const [record] = await host.records()
  assert.deepEqual(record.calls.map(({ provider, model }) => [provider, model]), [
    ['budget', 'chat'], ['premium', 'chat'], ['premium', 'alternate'],
  ])
  assert.equal(record.usage.inputTokens, 2_000_000)
  assert.equal(record.model, 'alternate')
  assert.deepEqual(quote(record), { amount: 20.005, source: 'estimate' })
})

test('several calls using the same model still match the aggregate price', async () => {
  const host = harness()
  host.turn(1, [context('budget'), call({ inputTokens: 4 }), call({ inputTokens: 34_996 })])
  const [record] = await host.records()
  assert.equal(record.calls.length, 2)
  assert.deepEqual(quote(record), { amount: 0.035, source: 'estimate' })
})

test('a valid whole-turn meter result takes priority, including zero', async () => {
  for (const cost of [1.25, 0]) {
    const queries = []
    const host = harness(async (...args) => {
      queries.push(args)
      return { found: true, cost }
    })
    host.turn(1, mixed)
    const [record] = await host.records()
    assert.deepEqual(queries, [['s', 1, 7, 'CNY']])
    assert.deepEqual(quote(record), { amount: cost, source: 'cost-meter' })
    assert.deepEqual(quote(record, 'tokens'), { amount: 20.005, source: 'estimate' })
  }
})

test('an aggregate-only record from an older host still estimates from its model', () => {
  const record = { provider: 'premium', model: 'chat', usage: { outputTokens: 1_000_000 } }
  assert.deepEqual(quote(record), { amount: 3, source: 'estimate' })
})

test('missing or invalid usage leaves an empty turn and clears prior call state', async () => {
  const host = harness()
  host.turn(1, mixed)
  host.turn(2, [call(), call({ inputTokens: -1, outputTokens: Infinity, cacheReadTokens: 'invalid' })])
  const [, record] = await host.records()
  assert.deepEqual(record.calls, [])
  assert.deepEqual(record.usage, emptyUsage())
  assert.deepEqual(quote(record), { amount: 0, source: 'estimate' })
})

test('an unidentified call uses the fallback rate even if a later call has a model', async () => {
  const host = harness()
  host.turn(1, [call({ inputTokens: '1000000', outputTokens: -1 }), context('premium'), call({ inputTokens: 1_000_000 })])
  const [record] = await host.records()
  assert.deepEqual(quote(record), { amount: 11, source: 'estimate' })
})
