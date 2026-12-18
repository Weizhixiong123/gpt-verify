const assert = require('node:assert/strict');
const { test } = require('node:test');
const { once } = require('node:events');
const config = require('../lib/config');
Object.assign(config, { dbFile: ':memory:', basePath: '/sms', maxSwaps: 4 });
Object.assign(config.fivesim, { mock: true, mockSmsRate: 0, mockSmsDelaySec: 3600 });
Object.assign(config.routing, { mode: 'success', excludeCountries: [], minStock: 1, priceCap: 1, priceCapRetry: 1 });
const five = require('../lib/fivesim');
const offer = { cost: 0.1, count: 100, rate24: 85 };
five.guestPrices = async () => ({ openai: { england: { a: offer }, greece: { b: offer } } });
const { server } = require('../server');
const { db } = require('../lib/db');

test('模拟收码跳过等待、拒绝过期请求，真实模式关闭测试接口', async t => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); db.close(); });
  async function post(route, body = {}, status = 200) {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/sms/api/${route}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    assert.equal(res.status, status);
    return res.json();
  }
  await post('mock/start', {}, 404);
  config.preview = true;
  const first = await post('mock/start');
  const cdk = first.cdk;
  assert.equal(first.order.status, 'pending');
  const next = await post('swap', { cdk, reason: 'rejected' });
  await post('mock/sms', { cdk, orderId: first.mockOrderId }, 409);
  const body = { cdk, orderId: next.mockOrderId };
  const done = await post('mock/sms', body);
  assert.match(done.order.code, /^\d{6}$/);
  assert.equal(done.status, 'used');
  assert.equal((await post('mock/sms', body)).order.code, done.order.code);
  assert.equal((await post('redeem', { cdk })).order.code, done.order.code);
  assert.notEqual((await post('mock/start')).cdk, cdk);
  config.fivesim.mock = false;
  await post('mock/start', {}, 404);
  await post('mock/sms', body, 404);
});
