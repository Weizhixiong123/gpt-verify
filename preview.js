// 本地独立测试，不使用现有数据库或外部线路。
const config = require('./lib/config');
Object.assign(config, {
  preview: true, host: '127.0.0.1', port: Number(process.env.PREVIEW_PORT || 37642),
  basePath: '/sms', dbFile: ':memory:', adminToken: '', cardApiKey: '', xgj: {},
});
Object.assign(config.fivesim, { mock: true, mockSmsRate: 0 });
Object.assign(config.routing, {
  mode: 'success', excludeCountries: [], minStock: 1, priceCap: 1, priceCapRetry: 1,
});
const five = require('./lib/fivesim');
five.guestPrices = async () => ({
  openai: Object.fromEntries(['england', 'greece', 'austria', 'vietnam', 'netherlands'].map((country, i) =>
    [country, { demo: { count: 100, cost: 0.1, rate24: 85 - i * 6 } }])),
});

const { server } = require('./server');
const previewUrl = port => `http://${config.host}:${port}${config.basePath}`;

server.once('listening', () => {
  require('./lib/service').startPoller();
  console.log(`模拟接码测试 ${previewUrl(server.address().port)} ，刷新即可重测`);
});

server.once('error', async err => {
  if (err.code !== 'EADDRINUSE') throw err;
  const url = previewUrl(config.port);
  // 兼容已启动的旧预览进程。只读页面，不生成订单，也不跟随重定向。
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(1500) });
    const html = await res.text();
    if (res.ok && html.includes('"preview":true') && html.includes('/api/mock/start')) {
      console.log(`模拟接码测试已在运行，直接打开 ${url}`);
      return;
    }
  } catch {
    // 端口上可能不是 HTTP 服务。
  }
  console.log(`端口 ${config.port} 已被占用，自动选择其他空闲端口。`);
  server.listen(0, config.host);
});

server.listen(config.port, config.host);
