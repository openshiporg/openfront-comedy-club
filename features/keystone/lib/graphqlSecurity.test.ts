import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSchema, parse, validate, specifiedRules } from 'graphql';
import { boundedGraphqlDepthRule, rejectIntrospectionInProduction, MAX_GRAPHQL_DEPTH } from './graphqlSecurity';

const schema = buildSchema('type Node { id: ID, child: Node } type Query { node: Node }');
const check = (q: string) => validate(schema, parse(q), [...specifiedRules, boundedGraphqlDepthRule, rejectIntrospectionInProduction]).map((e) => e.message);
const nested = (n: number) => 'query { node ' + '{ child '.repeat(n - 2) + '{ id }' + ' }'.repeat(n - 2) + ' }';

test('queries within the depth limit pass', () => {
  assert.deepEqual(check(nested(MAX_GRAPHQL_DEPTH)), []);
});

test('queries deeper than the limit are refused', () => {
  assert.match(check(nested(MAX_GRAPHQL_DEPTH + 1)).join(' '), /depth exceeds/);
});

test('introspection is refused only in production', () => {
  const before = process.env.NODE_ENV;
  try {
    (process.env as any).NODE_ENV = 'development';
    assert.deepEqual(check('{ __schema { queryType { name } } }'), []);
    (process.env as any).NODE_ENV = 'production';
    assert.match(check('{ __schema { queryType { name } } }').join(' '), /introspection is disabled/);
    assert.match(check('{ __type(name: "Node") { name } }').join(' '), /introspection is disabled/);
    assert.deepEqual(check('{ node { id __typename } }'), []);
  } finally { (process.env as any).NODE_ENV = before; }
});
