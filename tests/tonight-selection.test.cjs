const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const ts = require('typescript');

// Exercise the actual server page through the data boundary, without mounting a scanner.
const source = readFileSync('features/platform/tonight/screens/TonightPage.tsx', 'utf8');
const { outputText, diagnostics } = ts.transpileModule(source, {
  fileName: 'TonightPage.tsx', reportDiagnostics: true,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
assert.deepEqual(diagnostics, []);
const missing = new Error('not found');
function page(show, calls) {
  const mod = {};
  Function('exports', 'require', outputText)(mod, name => {
    if (name === 'react/jsx-runtime') return require(name);
    if (name === 'next/navigation') return { notFound() { throw missing; } };
    if (name === '../../lib/server') return {
      venueTimezone: async () => 'UTC',
      q: async (_, vars) => {
        calls.push(vars);
        return { doorBoard: { shows: [], show, found: [], can: {} } };
      },
    };
    if (name === '../../lib/format') return { when: () => '' };
    return new Proxy({}, { get: (_, key) => String(key) });
  });
  return params => mod.default({ searchParams: Promise.resolve(params) });
}
const first = { id: 'first', occupancies: [], lineup: [], checks: [], orders: [], assignments: [] };
for (const show of [first, null]) {
  test(`stale explicit show never renders ${show ? 'another board' : 'an empty board'}`, async () => {
    const calls = [];
    await assert.rejects(page(show, calls)({ show: 'removed' }), err => err === missing);
    assert.equal(calls[0].id, 'removed');
  });
}
test('empty or repeated show cannot fall back to the default', async () => {
  const calls = [];
  for (const show of ['', '  ', ['first', 'other']]) {
    await assert.rejects(page(first, calls)({ show }), err => err === missing);
  }
  assert.equal(calls.length, 0);
});
test('default, empty schedule and exact selection still render', async () => {
  const calls = [];
  assert.ok(await page(null, calls)({}));
  assert.ok(await page(first, calls)({}));
  assert.ok(await page(first, calls)({ show: 'first', q: ' Ada ' }));
  assert.deepEqual(calls, [{ id: null, term: null }, { id: null, term: null }, { id: 'first', term: 'Ada' }]);
});
