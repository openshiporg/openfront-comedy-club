// From repo root: node --test tests/door-feedback.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const ts = require('typescript')
const read = path => readFileSync(path, 'utf8')
const compile = source => ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS })
const rules = {}
runInNewContext(compile(read('features/keystone/lib/doorQueue.ts')), { exports: rules })
const component = read('features/platform/tonight/components/DoorScanner.tsx')
const start = component.indexOf('  const checkIn =')
const end = component.indexOf('  return (', start)
assert.ok(start >= 0 && end > start)
const handler = compile(component.slice(start, end) + '\ncheckIn("NEXT")')

async function scan(online, duringSend = [], accepted = false) {
  const queueRef = { current: [] }
  const result = { saves: 0, sent: 0 }
  runInNewContext(handler, {
    ...rules, navigator: { onLine: online }, crypto: { randomUUID: () => 'new' }, queueRef,
    send: async () => {
      result.sent++
      if (accepted) return { ok: true, result: 'admitted' }
      queueRef.current = duringSend
      throw new Error('offline')
    },
    save: q => { result.saves++; queueRef.current = q },
    setPending: p => { result.pending = p }, setFeedback: f => { result.feedback = f },
    router: { refresh() {} },
  })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(result.pending, false)
  return { ...result, queue: queueRef.current }
}

for (const online of [false, true]) {
  test(online ? 'lost response warns rather than confirming entry' : 'offline enqueue warns rather than confirming entry', async () => {
    const r = await scan(online)
    assert.equal(r.sent, Number(online))
    assert.equal(r.queue.length, 1)
    assert.equal(r.queue[0].code, 'NEXT')
    assert.equal(r.feedback.tone, 'warn')
    assert.match(r.feedback.text, /queued/i)
  })
}

test('a queue that filled during send does not report a saved scan', async () => {
  const full = Array.from({ length: rules.MAX_QUEUE }, (_, i) => ({ code: String(i) }))
  const r = await scan(true, full)
  assert.match(r.feedback.error, /not queued/i)
  assert.equal(r.saves, 0)
  assert.equal(r.queue, full)
})

test('a duplicate arriving during send is not reported as newly saved', async () => {
  const r = await scan(true, [{ code: 'next' }])
  assert.match(r.feedback.error, /already waiting/i)
  assert.equal(r.saves, 0)
})

test('confirmed server result still uses normal feedback', async () => {
  const r = await scan(true, [], true)
  assert.equal(r.feedback.tone, 'ok')
  assert.equal(r.saves, 0)
})
