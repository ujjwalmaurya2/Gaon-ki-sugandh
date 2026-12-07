import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNavFromQuery, serializeNavToQuery } from '../../src/utils/navigation.ts';

test('Orders and a selected tracking ID survive URL refresh and preserve the return view', () => {
  const orders = parseNavFromQuery('?view=orders');
  assert.equal(orders.view, 'orders');
  assert.equal(serializeNavToQuery(orders), '?view=orders');
  const tracking = { ...orders, trackingId: 'GKS-10001' };
  assert.deepEqual(parseNavFromQuery(serializeNavToQuery(tracking)), tracking);
  assert.equal(parseNavFromQuery('?view=unknown').view, 'store');
  assert.equal(parseNavFromQuery('?view=admin').view, 'admin');
});
