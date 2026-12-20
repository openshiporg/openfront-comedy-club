const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');

const fileName = 'features/storefront/components/ShowFinder.tsx';
const { outputText, diagnostics } = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
  fileName, reportDiagnostics: true,
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
});
assert.equal(diagnostics.length, 0);

// Retain the same finder state as the schedule changes. Inspect controls and
// ordered poster groups without rendering any ticket links.
function finder() {
  const states = [];
  let cursor;
  const react = { useState(initial) {
    const i = cursor++;
    if (!(i in states)) states[i] = initial;
    return [states[i], value => { states[i] = value; }];
  } };
  const imports = { react, 'react/jsx-runtime': require('react/jsx-runtime'), 'next/link': {}, './ui': {} };
  const out = {};
  Function('exports', 'require', outputText)(out, name => {
    assert.ok(Object.hasOwn(imports, name), name);
    return imports[name];
  });
  return (...shows) => {
    cursor = 0;
    const controls = {}, groups = [];
    let reset, count;
    function walk(node) {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node?.props) return;
      const props = node.props;
      if (node.type === 'select') controls[props['aria-label']] = props;
      if (props.run) groups.push(props.run.map(s => s.id));
      if (props.role === 'status') count = props.children[0];
      if (node.type === 'button') reset = props.onClick;
      walk(props.children);
    }
    walk(out.ShowFinder({ shows, today: '1/1/31' }));
    assert.equal(count, groups.flat().length);
    return { groups, reset, date: controls.Date.value, kind: controls['Kind of show']?.value,
      pick(name, value) { controls[name].onChange({ target: { value } }); } };
  };
}
const first = { id: 'a', title: 'A', day: '1/1/31', dayLabel: 'Jan 1', kind: 'openmic' };
const second = { id: 'b', title: 'B', day: '1/2/31', dayLabel: 'Jan 2', kind: 'standup' };
const third = { ...first, id: 'c', day: second.day, dayLabel: second.dayLabel };

function selected() {
  const render = finder();
  const view = render(first, second, third);
  view.pick('Kind of show', first.kind);
  view.pick('Date', first.day);
  assert.deepEqual(render(first, second, third).groups, [['a']]);
  return render;
}

test('removed date falls back to Any date while retaining the chosen kind', () => {
  const render = selected();
  const next = render(second, third);
  assert.equal(next.date, '');
  assert.equal(next.kind, first.kind);
  assert.deepEqual(next.groups, [['c']]);
  assert.deepEqual(render(first, second, third).groups, [['a'], ['c']]);
});

test('removed kind cannot silently filter the remaining day after the kind menu disappears', () => {
  const render = selected();
  const replacement = { ...second, id: 'd', day: first.day, dayLabel: first.dayLabel };
  const next = render(second, replacement);
  assert.equal(next.kind, undefined);
  assert.equal(next.date, first.day);
  assert.deepEqual(next.groups, [['d']]);
  assert.equal(render(first, replacement).kind, 'all');
});

test('both stale filters clear together and grouped performances keep source order', () => {
  const render = selected();
  const next = render(second, { ...second, id: 'e' });
  assert.deepEqual(next.groups, [['b', 'e']]);
  assert.equal(next.reset, undefined);
});

test('individually valid filters with no overlap stay selected until explicitly cleared', () => {
  const render = selected();
  const next = render({ ...second, day: first.day }, third);
  assert.deepEqual(next.groups, []);
  assert.equal(next.kind, first.kind);
  assert.equal(next.date, first.day);
  next.reset();
  assert.deepEqual(render(first, second, third).groups, [['a'], ['b'], ['c']]);
});
