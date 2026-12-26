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

// Guest-list buttons use the same door commands but don't enqueue or replay them.
const guest = ts.transpileModule(read('features/platform/tonight/components/GuestList.tsx'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText

async function guestAction(status, reply, nextStatus) {
  const calls = []
  let message = '', work, refreshes = 0
  const ports = {
    react: { useState: () => [message, text => { message = text }], useTransition: () => [false, fn => { work = fn() }] },
    'react/jsx-runtime': require('react/jsx-runtime'),
    'next/navigation': { useRouter: () => ({ refresh: () => refreshes++ }) },
    '../../actions/commands': { runCommand: async (op, vars) => { calls.push({ op, vars }); return reply() } },
    '../../components/ActionButton': { pillClass: '' },
    '../../components/ui': { Status: 'status' },
    '@/features/keystone/lib/doorQueue': rules,
  }
  const mod = {}
  Function('exports', 'require', guest)(mod, id => ports[id])
  function render(status) {
    const tree = mod.GuestTicketRow({ ticket: { id: 't', ticketCode: 'T1', status }, showId: 'show-2' })
    const nodes = []
    function visit(node) {
      if (Array.isArray(node)) return node.forEach(visit)
      if (!node?.props) return
      nodes.push(node)
      visit(node.props.children)
    }
    visit(tree)
    return { button: nodes.find(n => n.type === 'button')?.props, alert: nodes.find(n => n.props.role === 'alert')?.props.children }
  }
  render(status).button.onClick()
  await work
  assert.equal(refreshes, 1)
  assert.deepEqual(calls, [status === 'valid'
    ? { op: 'checkInTicket', vars: { tokenOrCode: 'T1', showId: 'show-2', method: 'manual' } }
    : { op: 'undoCheckIn', vars: { ticketId: 't', showId: 'show-2', reason: 'Checked in by mistake' } }])
  return render(nextStatus)
}

test('a stale undo keeps the refusal and renders the refreshed ticket action', async () => {
  const row = await guestAction('checked_in', () => ({ ok: false, error: 'Ticket is not checked in' }), 'valid')
  assert.equal(row.alert, 'Ticket is not checked in')
  assert.equal(row.button.children, 'Check in')
})

test('a successful command can still report a duplicate, void or wrong-show ticket', async () => {
  for (const [result, warning] of [['duplicate', /already admitted/], ['void', /void/], ['wrong_show', /different show/]]) {
    const row = await guestAction('valid', () => ({ ok: true, data: { result } }), 'checked_in')
    assert.match(row.alert, warning)
  }
})

test('a lost guest-list reply requests fresh state without resending the command', async () => {
  const row = await guestAction('valid', () => { throw new Error('transport') }, 'valid')
  assert.match(row.alert, /could not confirm/i)
})

test('normal guest check-in and undo still follow the refreshed status', async () => {
  const admitted = await guestAction('valid', () => ({ ok: true, data: { result: 'admitted' } }), 'checked_in')
  const undone = await guestAction('checked_in', () => ({ ok: true, data: { status: 'valid' } }), 'valid')
  assert.equal(admitted.button.children, 'Undo check-in')
  assert.equal(undone.button.children, 'Check in')
  assert.equal(admitted.alert, undefined)
  assert.equal(undone.alert, undefined)
})
