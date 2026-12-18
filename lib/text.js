'use strict';
// 5SIM 有时把 UTF-8 的中文短信当成 GBK 解码后返回，例如
// 「您的 OpenAI 验证码为：206170」变成「鎮ㄧ殑 OpenAI 楠岃瘉鐮佷负锛�206170」。
// 修复：把乱码按 GBK 编码回原始字节，再按 UTF-8 解码。

let gbkEncode = null; // 字符 → GBK 字节，第一次用到时由 TextDecoder('gbk') 反推出来
function gbkTable() {
  if (gbkEncode) return gbkEncode;
  gbkEncode = new Map();
  const dec = new TextDecoder('gbk');
  for (let hi = 0x81; hi <= 0xfe; hi++) {
    for (let lo = 0x40; lo <= 0xfe; lo++) {
      if (lo === 0x7f) continue;
      const ch = dec.decode(Uint8Array.of(hi, lo));
      if (ch.length === 1 && ch !== '\ufffd' && !gbkEncode.has(ch)) gbkEncode.set(ch, [hi, lo]);
    }
  }
  return gbkEncode;
}

// 只在明显是这种乱码时才改：能完整编码回 GBK、解码后是 UTF-8 中文、坏字节很少。正常中文或英文原样返回
function fixMojibake(text) {
  if (!text || !/[\u4e00-\u9fff]/.test(text)) return text;
  let table;
  try { table = gbkTable(); } catch { return text; } // 运行环境不支持 GBK 时不处理
  const bytes = [];
  let lost = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp < 0x80) bytes.push(cp);
    else if (ch === '\ufffd') {
      // 这个字的最后一个字节已经丢了。前面是 EF BC（全角标点）时几乎都是冒号「：」，补上；否则占位，稍后去掉
      lost++;
      bytes.push(bytes.at(-2) === 0xef && bytes.at(-1) === 0xbc ? 0x9a : 0x3f);
    }
    else if (table.has(ch)) bytes.push(...table.get(ch));
    else return text;
  }
  const fixed = new TextDecoder('utf-8').decode(Uint8Array.from(bytes));
  const bad = (fixed.match(/\ufffd/g) || []).length;
  if (!/[\u4e00-\u9fff]/.test(fixed) || bad > lost + 1 || fixed.length >= text.length) return text;
  // 还原不出来的字去掉
  return fixed.replace(/\ufffd\??/g, '');
}

module.exports = { fixMojibake };
