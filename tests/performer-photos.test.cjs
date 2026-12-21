const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

const fileName = 'app/(storefront)/shows/[id]/page.tsx';
const { outputText, diagnostics } = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
  fileName, reportDiagnostics: true,
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
});
assert.equal(diagnostics.length, 0);

const lead = { id: 'a', name: 'Alex', role: 'headliner', photo: '/a.jpg' };
const other = { ...lead, id: 'b', photo: '/b.jpg' };
const fallback = '/storefront/stage.webp';

async function portraits(slots, acts) {
  const show = { id: 'current', title: 'Show', status: 'sold_out', startsAt: '2031-01-01T00:00:00Z',
    lineup: slots.map(({ role, name }) => ({ role, comedian: { stageName: name } })) };
  const content = { lineups: { current: acts, elsewhere: [other] },
    comedians: [...acts, other].map(c => ({ id: c.id, stageName: c.name, headshot: c.photo })) };
  const modules = {
    'react/jsx-runtime': require('react/jsx-runtime'), 'next/link': { default: 'a' },
    '@/features/storefront/lib/data': { loadShow: async () => ({ ok: true, data: { showAvailability: show } }), gqlCall: async () => ({ ok: false }) },
    '@/features/storefront/lib/venue': { venueTimeZone: async () => 'UTC', venueContent: async () => content },
    '@/features/dashboard/lib/getBaseUrl': { getBaseUrl: async () => 'https://example.org' },
    '@/features/storefront/lib/format': { showTime: () => '', ageLabel: () => '' },
  };
  const out = {};
  Function('exports', 'require', outputText)(out, id => modules[id] ?? {});
  const images = [];
  let structured;
  function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node?.props) return;
    if (node.type === 'img') images.push(node.props.src);
    if (node.type === 'script') structured = JSON.parse(node.props.dangerouslySetInnerHTML.__html).image[0];
    walk(node.props.children);
  }
  walk(await out.default({ params: Promise.resolve({ id: show.id }) }));
  assert.equal(structured, images[0] === fallback ? 'https://example.org' + fallback : images[0]);
  return images;
}

test('same stage name elsewhere cannot replace this headliner', async () => {
  assert.deepEqual(await portraits([lead], [lead]), ['/a.jpg', '/a.jpg']);
});
test('same name on one bill uses the role, not catalog order', async () => {
  const host = { ...other, role: 'host' };
  assert.deepEqual(await portraits([host, lead], [lead, host]), ['/a.jpg', '/b.jpg', '/a.jpg']);
});
test('ambiguous or absent matches keep stage and initials fallbacks', async () => {
  assert.deepEqual(await portraits([lead, other], [lead, other]), [fallback]);
  assert.deepEqual(await portraits([lead, other], [lead]), [fallback]);
  assert.deepEqual(await portraits([lead], []), [fallback]);
});
test('a unique supporting performer still supplies the photo when the lead has none', async () => {
  const guest = { ...other, id: 'c', name: 'Sam', role: 'feature', photo: '/c.jpg' };
  assert.deepEqual(await portraits([lead, guest], [{ ...lead, photo: null }, guest]), ['/c.jpg', '/c.jpg']);
});
