import assert from 'node:assert/strict'
import test from 'node:test'
import { apply, inject, name } from 'dsh-cost-voice'

function host() {
  const routes = new Map()
  const listeners = []
  apply({
    get: () => undefined,
    on: (...args) => listeners.push(args),
    effect: start => start(),
    connection: { fetch: { register: route => routes.set(route.path, route) } },
  })
  return {
    routes,
    listeners,
    emitTurn(turn) {
      const emit = listeners[0][1]
      emit({ id: 'session' }, { type: 'turn/start', seq: 2 * turn - 1, data: { turn } })
      emit({ id: 'session' }, { type: 'turn/end', seq: 2 * turn, data: { turn } })
    },
    request(endpoint, params = {}) {
      const path = `/api/cost-voice/${endpoint}`
      return routes.get(path).fetch(new Request(`https://dsh.test${path}?${new URLSearchParams(params)}`))
    },
  }
}

test('host package registers one global listener and three buffered GET handlers', () => {
  const { routes, listeners } = host()
  assert.equal(name, 'cost-voice')
  assert.deepEqual(inject, ['connection'])
  assert.equal(listeners.length, 1)
  assert.equal(listeners[0][0], 'session/event')
  assert.deepEqual(listeners[0][2], { global: true })
  assert.deepEqual([...routes.keys()].sort(), ['clip', 'pricing', 'turns'].map(path => `/api/cost-voice/${path}`))
  for (const route of routes.values()) {
    assert.deepEqual(route.methods, ['GET'])
    assert.equal(route.requestBody, 'buffered')
    assert.equal(typeof route.fetch, 'function')
  }
})

test('turn feed keeps the most recent 200 turns and recovers invalid cursors', async () => {
  const { emitTurn, request } = host()
  for (let turn = 1; turn <= 205; turn++) emitTurn(turn)
  const feed = await request('turns', { sessionId: 'session', since: '9007199254740992' })
  assert.equal(feed.headers.get('cache-control'), 'no-store')
  const snapshot = await feed.json()
  assert.equal(snapshot.seq, 205)
  assert.deepEqual(snapshot.events.map(event => event.seq), Array.from({ length: 200 }, (_, i) => i + 6))
  const next = await request('turns', { sessionId: 'session', since: '204' })
  assert.deepEqual((await next.json()).events.map(event => event.seq), [205])
})

test('turns expire at the ten-minute boundary while the feed cursor stays monotonic', async t => {
  t.mock.method(Date, 'now', () => 0)
  const { emitTurn, request } = host()
  emitTurn(1)
  Date.now.mock.mockImplementation(() => 599_999)
  assert.equal((await (await request('turns', { sessionId: 'session' })).json()).events.length, 1)
  Date.now.mock.mockImplementation(() => 600_000)
  assert.deepEqual(await (await request('turns', { sessionId: 'session' })).json(), {
    costMeter: false, seq: 1, models: [], events: [],
  })
})

test('clip route returns a missing result for empty and oversized invalid clip names', async () => {
  const { request } = host()
  for (const name of ['', `alipay-zh/${'a '.repeat(2048)}.mp3`]) {
    const response = await request('clip', { name })
    assert.equal(response.status, 404)
    assert.equal(await response.text(), 'unknown clip')
  }
})
