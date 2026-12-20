/*
 * 微信支付提现笔笔省 领取提现券 for Surge
 * 用法：开启 MITM 后打开微信「微信支付提现笔笔省」小程序，自动捕获 Session-Token
 * 每天自动：查余额、领取所有可用提现券、再查余额
 */
const KEY = "TXBBS_SESSION_TOKEN";
const TITLE = "提现笔笔省";
const HOST = "https://discount.wxpapp.wechatpay.cn";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.48 MiniProgramEnv/iOS";
const isPanel = typeof $argument === "string" && ($argument.indexOf("panel") >= 0 || $argument.indexOf("manual") >= 0);
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
const emit = (lines, text) => { lines.push(text); console.log("[" + TITLE + "] " + text); };

if (typeof $request !== "undefined" && $request && $request.headers && !isPanel) {
  capture();
} else if (typeof $persistentStore !== "undefined") {
  run().then(finish).catch((e) => finish({ ok: false, lines: ["执行异常: " + (e && e.message ? e.message : e)] }));
}

function capture() {
  const h = $request.headers || {};
  const hl = {}; Object.keys(h).forEach((k) => hl[k.toLowerCase()] = h[k]);
  const token = hl["session-token"] || "";
  if (token && token !== ($persistentStore.read(KEY) || "")) {
    $persistentStore.write(token, KEY);
    console.log("[" + TITLE + "] Session-Token 已更新，立即领取");
    run().then(finish).catch((e) => finish({ ok: false, lines: ["执行异常: " + (e && e.message ? e.message : e)] }));
    return;
  }
  $done({});
}

function finish(result) {
  const text = result.lines.join("\n");
  console.log("[" + TITLE + "] 全部完成");
  if (typeof $notification !== "undefined")
    $notification.post(TITLE, result.ok ? "领取完成" : "领取未完成", text);
  if (isPanel)
    $done({ title: TITLE, content: text, icon: result.ok ? "checkmark.circle" : "exclamationmark.triangle",
            "icon-color": result.ok ? "#34C759" : "#FF9500" });
  else $done({});
}

function req(token, method, path, body) {
  return new Promise((resolve) => {
    const opt = { url: HOST + path,
      headers: { "User-Agent": UA, "Session-Token": token, "Accept": "*/*" } };
    if (body) { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
    $httpClient[method](opt, (err, resp, data) => {
      if (err) return resolve({ error: String(err) });
      try { resolve(JSON.parse(data) || {}); } catch (e) { resolve({ error: "响应解析失败" }); }
    });
  });
}

async function balance(token, lines, label) {
  const r = await req(token, "get", "/txbbs-mall/cashoutfree/getbalance");
  if (Number(r.errcode) === 0 && r.data) {
    emit(lines, label + "提现券 " + Math.floor(Number(r.data.balance || 0) / 100) + "元");
    return true;
  }
  emit(lines, "✗ 查询失败 " + (r.error || r.msg || ("errcode=" + r.errcode)) +
    (/登录|token|session/i.test(String(r.msg || "")) ? "（重新打开小程序捕获）" : ""));
  return false;
}

async function run() {
  const token = $persistentStore.read(KEY) || "";
  if (!token) return { ok: false, lines: ["未捕获登录：开启 MITM 后打开微信「微信支付提现笔笔省」小程序一次"] };
  const lines = [];
  console.log("[" + TITLE + "] 开始");
  emit(lines, "正在查询…");
  if (!(await balance(token, lines, "当前"))) return { ok: false, lines };
  await sleep(3);
  emit(lines, "正在领取提现券…");
  const r = await req(token, "get", "/txbbs-mall/gift/listgifts?longitude=0&latitude=0");
  const gifts = (Number(r.errcode) === 0 && r.data && r.data.gift_info_list) || [];
  const avail = gifts.filter((g) => g.gift_type === "GT_COUPON" && g.gift_status === "GS_AVAILABLE");
  if (!avail.length) emit(lines, "暂无可领取的提现券");
  for (const g of avail) {
    await sleep(3);
    const rr = await req(token, "post", "/txbbs-mall/gift/redeemgift", { gift_id: g.gift_id });
    if (Number(rr.errcode) === 0) {
      const name = (((rr.data || {}).gift_info || {}).coupon_info || {}).name || "提现券";
      emit(lines, "✓ 领取成功 " + name);
    } else emit(lines, "✗ 领取失败 " + (rr.error || rr.msg || ("errcode=" + rr.errcode)));
  }
  await sleep(3);
  await balance(token, lines, "领取后");
  return { ok: true, lines };
}
