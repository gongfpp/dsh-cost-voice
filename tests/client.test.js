import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL(import.meta.resolve('dsh-cost-voice/client')), 'utf8')
const key = 'dsh-cost-voice.config.v1'

function loadClient(t, read = () => null) {
  let definition
  runInNewContext(source, {
    window: { __ModuleLoader__: { load: value => { definition = value } } },
    localStorage: { getItem: name => name === key ? read() : null, setItem() {} },
    document: { addEventListener() {}, removeEventListener() {} },
    setInterval: () => 1,
    clearInterval() {},
    fetch: async () => ({ ok: true, json: async () => ({ providers: {} }) }),
  }, { filename: 'client.js' })
  const plugin = definition.factory(name => {
    assert.equal(name, 'react')
    return { createElement: (type, props) => ({ type, props }) }
  })
  const slots = new Map()
  const cleanups = []
  t.after(() => cleanups.forEach(clean => clean()))
  plugin.apply({
    get: () => undefined,
    effect: start => cleanups.push(start()),
    slots: {
      inject: (_name, start) => start(),
      register: (spec, render) => slots.set(spec.name, render),
    },
  })
  const settings = slots.get('plugins.bundle.config')
  const config = JSON.parse(JSON.stringify(settings({ view: 'page' }).props.controller.getSnapshot().config))
  return { config, settings, helpers: plugin.__test }
}

const defaults = {
  enabled: true, voice: 'dabaifan', basis: 'auto', inputPrice: 1, outputPrice: 2,
  minAmount: 0, volume: 0.9, gapMs: 40, modelPrices: {}, completedOnly: true,
  quiet: false, quietStart: '00:00', quietEnd: '08:00',
}

test('settings are page-scoped and apply defaults to empty or invalid stored JSON', t => {
  for (const stored of [null, '{', 'null', 'false', '[]']) {
    const { config, settings } = loadClient(t, () => stored)
    assert.equal(settings({ view: 'inline' }), null)
    assert.deepEqual(config, defaults, `stored config: ${stored}`)
  }
})

test('denied storage falls back to defaults and a partial config preserves false and zero', t => {
  const unavailable = loadClient(t, () => { throw new Error('Storage denied') })
  assert.deepEqual(unavailable.config, defaults)
  const saved = { enabled: false, volume: 0, quiet: true, quietStart: '21:30' }
  const restored = loadClient(t, () => JSON.stringify(saved))
  assert.deepEqual(restored.config, { ...defaults, ...saved })
})

test('a free model override stays zero and only metered token categories contribute to the estimate', t => {
  const { helpers: { pickPrice, estimateFromUsage } } = loadClient(t)
  const price = pickPrice({
    config: { ...defaults, modelPrices: { 'p/m': { input: 0, output: 0 } } },
    pricing: { providers: { p: { m: { input: 25, output: 50, cachedInput: 0.5, cacheWrite: 2 } } } },
    record: { provider: 'p', model: 'm' },
  })
  assert.deepEqual({ ...price }, { input: 0, output: 0, cachedInput: 0.5, cacheWrite: 2 })
  assert.equal(estimateFromUsage({ inputTokens: 'invalid', outputTokens: 10, cacheReadTokens: 1_000_000, cacheWriteTokens: 500_000, reasoningTokens: 5 }, price), 1.5)
})

test('clip formatting rounds half cents up without rounding values below the midpoint up', t => {
  const { helpers: { amountClips } } = loadClient(t)
  for (const [amount, clips] of [
    [0.1449, ['0', 'dot', '1', '4', 'yuan']],
    [0.145, ['0', 'dot', '1', '5', 'yuan']],
    [1.005, ['1', 'dot', '0', '1', 'yuan']],
    [1e-8, ['0', 'dot', '0', '1', 'yuan']],
  ]) {
    assert.deepEqual([...amountClips(amount)], clips, String(amount))
  }
})
