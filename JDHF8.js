/*
 * 京东赚话费签到 for Surge（双账号）
 * 每天自动：两个账号各签到一次赚话费积分
 * 用法：开启 MITM 后分别登录两个京东账号进「赚话费」页，自动按 pt_pin 捕获 Cookie
 */
const KEY_COOKIES = "JDHUAFEI_COOKIES";
const KEY_AUTOSIGN = "JDHUAFEI_AUTOSIGN";
const KEY_DEVICES = "JDHUAFEI_DEVICES";
const TITLE = "京东赚话费";
const JD_UA = "jdapp;iPhone;10.1.0;13.5;network/wifi;model/iPhone11,6;appBuild/167774;jdSupportDarkMode/0;Mozilla/5.0 (iPhone; CPU iPhone OS 13_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148;supportJDSHWK/1";
const isPanel = typeof $argument === "string" && ($argument.indexOf("panel") >= 0 || $argument.indexOf("manual") >= 0);
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
let curAcct = "";
const emit = (lines, text) => { lines.push(text); console.log("[" + TITLE + "]" + (curAcct ? "[" + curAcct + "] " : " ") + text); };
const pinOf = (c) => { try { return decodeURIComponent((String(c).match(/pt_pin=([^;,\\s]+)/) || [])[1] || ""); } catch (e) { return ""; } };

function loadAccounts() {
  let arr = [];
  try { arr = JSON.parse($persistentStore.read(KEY_COOKIES) || "[]"); } catch (e) {}
  return (Array.isArray(arr) ? arr : []).filter(Boolean).slice(0, 2);
}

if (typeof $request !== "undefined" && $request && $request.headers && !isPanel) {
  capture();
} else if (typeof $persistentStore !== "undefined") {
  run().then(finish).catch((e) => finish({ ok: false, lines: ["执行异常: " + (e && e.message ? e.message : e)] }));
}

function capture() {
  const h = $request.headers || {};
  const cookie = h.Cookie || h.cookie || "";
  const key = (cookie.match(/pt_key=([^;,\\s]+)/) || [])[1];
  const pin = (cookie.match(/pt_pin=([^;,\\s]+)/) || [])[1];
  if (key && pin) {
    const val = cookie; // 保存完整 Cookie，避免只存 pt_key 导致未登录
    let arr = loadAccounts();
    const idx = arr.findIndex((c) => pinOf(c) === pinOf(val));
    if (idx >= 0) arr[idx] = val;
    else if (arr.length < 2) arr.push(val);
    else arr[1] = val;
    try {
      const url = $request.url || "";
      const q = (k) => { const m = url.match(new RegExp("[?&]" + k + "=([^&]+)")); return m ? decodeURIComponent(m[1]) : ""; };
      const hl = {}; Object.keys(h).forEach((k) => hl[k.toLowerCase()] = h[k]);
      const dev = { ua: hl["user-agent"] || "", eid: hl["x-api-eid-token"] || "",
                    uuid: q("uuid"), build: q("build"), clientVersion: q("clientVersion"),
                    osVersion: q("osVersion"), d_brand: q("d_brand"), d_model: q("d_model") };
      if (dev.ua && dev.eid) {
        let devs = {}; try { devs = JSON.parse($persistentStore.read(KEY_DEVICES) || "{}"); } catch (e) {}
        if (JSON.stringify(devs[pin]) !== JSON.stringify(dev)) {
          devs[pin] = dev;
          $persistentStore.write(JSON.stringify(devs), KEY_DEVICES);
          console.log("[" + TITLE + "] 设备指纹已捕获 " + pin);
        }
      }
    } catch (e) {}
    const after = JSON.stringify(arr);
    if (after !== ($persistentStore.read(KEY_COOKIES) || "")) {
      $persistentStore.write(after, KEY_COOKIES);
      console.log("[" + TITLE + "] Cookie 已更新（" + arr.length + "/2 个账号）");
    }
    autoSignOnCapture(val, pin);
    return;
  }
  $done({});
}

function autoSignOnCapture(cookie, pin) {
  const today = new Date().toDateString();
  let rec = {}; try { rec = JSON.parse($persistentStore.read(KEY_AUTOSIGN) || "{}"); } catch (e) {}
  const r = rec[pin] || {};
  if (r.date === today) { $done({}); return; }
  if (r.attempt && Date.now() - r.attempt < 30 * 60 * 1000) { $done({}); return; }
  rec[pin] = { attempt: Date.now() };
  $persistentStore.write(JSON.stringify(rec), KEY_AUTOSIGN);
  curAcct = ({ "jd_4e64556b5c933": "维", "jd_EoEwNNcnZgSv": "洛" })[pinOf(cookie)] || pinOf(cookie);
  const lines = [];
  console.log("[" + TITLE + "] 抓取到 Cookie，自动签到【" + curAcct + "】");
  signOne(cookie, lines).then((ok) => {
    if (ok) {
      rec[pin] = { date: today, attempt: Date.now() };
      $persistentStore.write(JSON.stringify(rec), KEY_AUTOSIGN);
    }
    if (typeof $notification !== "undefined")
      $notification.post(TITLE, ok ? "抓取后已自动签到" : "抓取后自动签到未完成", "【" + curAcct + "】" + lines.join("\n"));
    $done({});
  }).catch((e) => { console.log("[" + TITLE + "] 自动签到异常 " + (e && e.message ? e.message : e)); $done({}); });
}

function finish(result) {
  const text = result.lines.join("\n");
  console.log("[" + TITLE + "] 全部完成");
  if (typeof $notification !== "undefined")
    $notification.post(TITLE, result.ok ? "签到完成" : "签到未完成", text);
  if (isPanel)
    $done({ title: TITLE, content: text, icon: result.ok ? "checkmark.circle" : "exclamationmark.triangle",
            "icon-color": result.ok ? "#34C759" : "#FF9500" });
  else $done({});
}

function dwSign() {
  const t = Date.now();
  return { t: t, encStr: md5(t + "e9c398ffcb2d4824b4d0a703e38yffdd") };
}

async function signOne(cookie, lines) {
  emit(lines, "正在签到…");
  let res = await signReq(cookie);
  if (res.error && /空响应/.test(res.error)) {
    emit(lines, "服务器空响应，10秒后重试一次…");
    await sleep(10);
    res = await signReq(cookie);
  }
  if (res.error && /空响应/.test(res.error)) {
    emit(lines, "✗ 未确认签上（服务器空响应 " + res.error + "，不算已签到）");
    return false;
  }
  const d = res.data || {};
  const code = res.code !== undefined ? res.code : d.code;
  const msg = String(res.message || res.msg || d.message || d.msg || res.errorMessage || "");
  if ((code === 200 || code === "200") && (d.signInfo || {}).signNum) {
    emit(lines, "✓ 签到成功 得" + d.signInfo.signNum + "元话费 总" + (d.totalNum || "?") + "元");
    return true;
  }
  if (code === 302 || code === "302" || /已签|重复签|already/i.test(msg)) {
    emit(lines, "已签到");
    return true;
  }
  emit(lines, "✗ 签到失败 " + (res.error || msg || ("code=" + code)) +
    " 返回:" + JSON.stringify(res).slice(0, 200) +
    (/未登录/.test(msg) ? "（重新登录该账号进赚话费页捕获）" : ""));
  return false;
}
function signReq(cookie) {
  return new Promise((resolve) => {
    $httpClient.post({
      url: "https://api.m.jd.com/api?functionId=DATAWALLET_USER_SIGN",
      headers: { "Origin": "https://mypoint.jd.com", "Accept": "*/*", "User-Agent": JD_UA,
                 "Referer": "https://mypoint.jd.com/", "Cookie": cookie,
                 "Content-Type": "application/x-www-form-urlencoded" },
      body: "appid=h5-sep&client=m&&body=" + encodeURIComponent(JSON.stringify(dwSign())),
    }, (err, resp, data) => {
      if (err) return resolve({ error: String(err) });
      const status = resp && (resp.status || resp.statusCode);
      if (!data || !String(data).trim()) return resolve({ error: "服务器空响应 HTTP" + status });
      try { resolve(JSON.parse(data) || {}); } catch (e) { resolve({ error: "响应解析失败 HTTP" + status + " " + String(data).slice(0, 60) }); }
    });
  });
}

async function run() {
  const accounts = loadAccounts();
  if (!accounts.length)
    return { ok: false, lines: ["未捕获 Cookie：开启 MITM 后登录京东 App 进「赚话费」页一次（两个账号各一次）"] };
  const lines = [];
  let allOk = true;
  console.log("[" + TITLE + "] 开始，共 " + accounts.length + " 个账号");
  for (let i = 0; i < accounts.length; i++) {
    curAcct = ({ "jd_4e64556b5c933": "维", "jd_EoEwNNcnZgSv": "洛" })[pinOf(accounts[i])] || pinOf(accounts[i]) || ("账号" + (i + 1));
    emit(lines, "【" + curAcct + "】");
    try { if (!(await signOne(accounts[i], lines))) allOk = false; }
    catch (e) { allOk = false; emit(lines, "✗ 异常 " + (e && e.message ? e.message : e)); }
    if (i < accounts.length - 1) await sleep(3);
  }
  return { ok: allOk, lines };
}

/* MD5（纯 JS） */
function utf8Bytes(str) {
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const c2 = str.charCodeAt(++i);
      c = 0x10000 + ((c & 0x3ff) << 10) + (c2 & 0x3ff);
      out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return out;
}
function md5(input) {
  const bytes = utf8Bytes(input);
  const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
             5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
             4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
             6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K = [];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 0; i < 8; i++) bytes.push(Math.floor(bitLen / Math.pow(2, 8 * i)) & 0xff);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const rotl = (x, n) => ((x << n) | (x >>> (32 - n))) | 0;
  for (let off = 0; off < bytes.length; off += 64) {
    const M = [];
    for (let i = 0; i < 16; i++)
      M[i] = bytes[off + i * 4] | (bytes[off + i * 4 + 1] << 8) |
             (bytes[off + i * 4 + 2] << 16) | (bytes[off + i * 4 + 3] << 24);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) | 0;
      A = D; D = C; C = B;
      B = (B + rotl(F, S[i])) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  return [a0, b0, c0, d0].map((w) =>
    [0, 8, 16, 24].map((s) => {
      const b = (w >>> s) & 0xff;
      return (b < 16 ? "0" : "") + b.toString(16);
    }).join("")).join("");
}
