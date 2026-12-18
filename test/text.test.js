const assert = require('node:assert/strict');
const { test } = require('node:test');
const { fixMojibake } = require('../lib/text');

// 把 UTF-8 中文当成 GBK 解码，模拟 5SIM 返回的乱码
const garble = (s) => new TextDecoder('gbk').decode(Buffer.from(s, 'utf8'));

test('repairs UTF-8 Chinese SMS that was decoded as GBK', () => {
  const bad = garble('您的 OpenAI 验证码为：206170');
  assert.equal(bad, '鎮ㄧ殑 OpenAI 楠岃瘉鐮佷负锛\ufffd206170');
  assert.equal(fixMojibake(bad), '您的 OpenAI 验证码为：206170');
  // 丢了最后一个字节的汉字无法还原，只去掉这一个字，其余照常显示
  assert.equal(fixMojibake(garble('你的 ChatGPT 代码为 123456')), '你的 ChatGPT 代码 123456');
});

test('leaves normal text unchanged', () => {
  for (const s of ['Your OpenAI verification code is: 208126', '您的 OpenAI 验证码为：206170', '你的验证码是 123456', '', null]) {
    assert.equal(fixMojibake(s), s);
  }
});
