
/* 云贝中心任务 for Surge（单独模块，不动 WyyPartner 定版13）未验证
 * 参考 ncmm 云贝子任务开关；复用 PARTNER_ Cookie。
 * 领取: weapi/pointmall/task/todo + task/finish (公开 NeteaseCloudMusicApi 文档)
 * 判定: App 云贝余额增长。广告/刮刮乐/宝箱/红包未包含。
 */
const KEY_U="PARTNER_MUSIC_U",KEY_CSRF="PARTNER_CSRF",KEY_FULL="PARTNER_FULL_COOKIE";
const TITLE="云贝任务";
const isPanel=typeof $argument==="string"&&$argument.indexOf("panel")>=0;
const sleep=s=>new Promise(r=>setTimeout(r,s*1000));
function getAuth(){const u=$persistentStore.read(KEY_U)||"",csrf=$persistentStore.read(KEY_CSRF)||"",full=$persistentStore.read(KEY_FULL)||"";let cookie=full&&full.indexOf(u)>=0?full:(u?"MUSIC_U="+u:"");if(cookie&&csrf&&cookie.indexOf("__csrf=")<0)cookie+="; __csrf="+csrf;return{u,csrf,cookie};}
async function run(){
 const auth=getAuth(); if(!auth.u) return{ok:false,lines:["还没有 Cookie，先开合集进云豆中心抓取"]};
 const lines=[]; const log=s=>{lines.push(s);console.log("[云贝] "+s);};
 await ensureCsrf(auth,lines);
 const W=(p,d)=>weapiPost(auth,"https://music.163.com/weapi"+p,d||{});
 let uid=null,songId="65528",artistId=null;
 try{const acc=await W("/w/nuser/account/get");uid=acc.profile&&acc.profile.userId;
  if(uid){const like=await W("/song/like/get",{uid});const ids=like.ids||[];if(ids.length)songId=String(ids[Math.floor(Math.random()*ids.length)]);}
  const det=await W("/v3/song/detail",{c:JSON.stringify([{id:songId}])});const s=(det.songs||[])[0];if(s&&s.ar&&s.ar[0])artistId=s.ar[0].id;
 }catch(e){log("取账号失败 "+e.message);}
 const step=async(name,fn)=>{try{const r=await fn();log(name+" "+(r&&r.code===200?"已完成":"code="+(r&&r.code)+" "+((r&&(r.message||r.msg))||"")));}catch(e){log(name+" 失败 "+e.message);} await sleep(2);};
 await step("浏览会员中心",()=>W("/vipnewcenter/app/level/task/list",{}));
 await step("点赞评论",async()=>{const tid="R_SO_4_"+songId;const cm=await W("/v1/resource/comments/"+tid,{rid:tid,limit:20,offset:0,beforeTime:0});const c=(cm.comments||[]).find(x=>x.commentId&&!x.liked);if(!c)return{code:200};return W("/v1/comment/like",{threadId:tid,commentId:c.commentId});});
 await step("探索小众(未验证)",()=>W("/v3/discovery/recommend/songs",{}));
 await step("预约新歌(未验证)",()=>W("/pointmall/activity/reserve",{}));
 if(artistId) await step("关注歌手",()=>W("/artist/sub",{artistId:String(artistId),artistIds:JSON.stringify([artistId])}));
 await step("红心歌曲",()=>W("/song/like",{trackId:songId,like:true}));
 await step("收藏歌单(未验证)",async()=>{const r=await W("/discovery/recommend/resource",{});const p=(r.recommend||[])[0];if(!p)return{code:404,message:"无推荐歌单"};return W("/playlist/subscribe",{id:String(p.id)});});
 let eid=null;
 await step("发布图文/分享",async()=>{const r=await W("/share/friends/resource",{type:"song",msg:"今日推荐这首歌给大家，旋律动听歌词走心，值得单曲循环一整天。",id:songId});eid=(r.event&&(r.event.id||r.event.eventId))||r.id;return r;});
 if(eid) await step("删除动态",()=>W("/event/delete",{id:eid}));
 // 领取
 try{
  const todo=await W("/pointmall/task/todo",{});
  log("待领取查询 "+(todo.code===200?"已完成":"code="+todo.code));
  const tasks=(todo.data&&todo.data.tasks)||todo.tasks||[];
  let got=0;
  for(const t of tasks){ if(!(t.userTaskId>0))continue;
    const r=await W("/pointmall/task/finish",{userTaskId:t.userTaskId});
    log("领取 "+(t.taskName||t.userTaskId)+" "+(r.code===200?"已完成 +"+((r.data&&r.data.point)||""):"code="+r.code));
    if(r.code===200)got++; await sleep(1);
  }
  if(!tasks.length)log("领取 无待领(任务可能未计数，未验证)");
 }catch(e){log("领取 失败 "+e.message);}
 return{ok:true,lines};
}
run().then(r=>{const t=r.lines.join("\n");$notification.post("网易云"+TITLE,r.ok?"任务完成":"未完成",t);$done(isPanel?{title:TITLE,content:t,icon:"checkmark.circle","icon-color":"#34C759"}:{});})
.catch(e=>{$notification.post("网易云"+TITLE,"失败",String(e.message||e));$done({});});

function eapiPost(auth, apiPath, payload) {
  const header = { os: "iOS", appver: "9.1.65", osver: "18.0", requestId: String(Date.now()) };
  if (auth.u) header.MUSIC_U = auth.u;
  const text = JSON.stringify(Object.assign({}, payload || {}, { header }));
  const digest = md5("nobody" + apiPath + "use" + text + "md5forencrypt");
  const data = apiPath + "-36cd479b6b5-" + text + "-36cd479b6b5-" + digest;
  const params = bytesToHex(aesEcbEncrypt(utf8Bytes(data), utf8Bytes("e82ckenh8dichen8"))).toUpperCase();
  return new Promise((resolve, reject) => {
    $httpClient.post({
      url: "https://interface3.music.163.com/eapi" + apiPath.replace(/^\/api/, ""),
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Cookie": auth.cookie,
                 "User-Agent": "NeteaseMusic/9.1.65 (iPhone; iOS 18.0; Scale/3.00)", "Referer": "https://music.163.com/" },
      body: "params=" + params, timeout: 20,
    }, (err, resp, body) => {
      if (err) return reject(new Error(String(err)));
      try { resolve(JSON.parse(body)); } catch (e) { reject(new Error("响应非JSON " + String(body).slice(0, 80))); }
    });
  });
}


function httpRaw(opts) {
  return new Promise((resolve, reject) => {
    $httpClient[opts.method || "get"](opts, (err, resp, body) => {
      if (err) return reject(new Error(String(err)));
      resolve({ resp, body });
    });
  });
}
function b64Bytes(b64) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const out = [];
  let buf = 0, bits = 0;
  for (const c of b64) {
    const v = chars.indexOf(c);
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
  }
  return new Uint8Array(out);
}
async function uploadPic(auth, picUrl, lines) {
  const bytes = picUrl.length > 500 ? b64Bytes(picUrl)
    : (await httpRaw({ url: picUrl + "?param=300y300", "binary-body": true, timeout: 20 })).body;
  const alloc = await weapiPost(auth, "https://music.163.com/weapi/nos/token/alloc",
    { bucket: "yyimgs", ext: "jpg", filename: "cover" + Date.now() + ".jpg", local: false, nos_product: 0, type: "image" });
  const r = alloc.result || alloc.data || {};
  if (!r.token || !r.objectKey) return null;
  const up = await httpRaw({ method: "post",
    url: "https://nosup-hz1.127.net/yyimgs/" + r.objectKey + "?offset=0&complete=true&version=1.0",
    headers: { "x-nos-token": r.token, "Content-Type": "image/jpeg" },
    body: bytes, "binary-body": true, timeout: 30 });
  // 生成 picInfo 走 eapi，参数是 imgid + format（不是 GET ?imgId=）
  const info = await eapiPost(auth, "/api/upload/event/img/v1",
    { imgid: String(r.docId), format: "jpeg" });
  const pi = info && info.picInfo;
  if (!pi) return null;
  // pics 带完整 picInfo（含 originUrl/squareUrl/rectangleUrl），只带四个 id 字段时 App 里实际不显示图
  pi.format = pi.format || "jpeg";
  return pi;
}

function ensureCsrf(auth, lines) {
  if (auth.csrf) return Promise.resolve();
  return new Promise((resolve) => {
    $httpClient.get({
      url: "https://music.163.com/", timeout: 15,
      headers: { "Cookie": auth.cookie,
                 "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" },
    }, (err, resp) => {
      try {
        const h = (resp && resp.headers) || {};
        let setCookie = "";
        Object.keys(h).forEach((k) => { if (k.toLowerCase() === "set-cookie") setCookie = String(h[k]); });
        const csrf = (setCookie.match(/__csrf=([^;,\s]+)/) || [])[1];
        if (csrf) {
          auth.csrf = csrf;
          // 把 __csrf 追加到完整 Cookie 上，不要丢掉 App 的设备标识字段
          if (auth.cookie.indexOf("__csrf=") < 0) auth.cookie += "; __csrf=" + csrf;
          $persistentStore.write(csrf, KEY_CSRF);
          lines.push("已自动补齐 __csrf");
        } else lines.push("未能补齐 __csrf，weapi 可能失败");
      } catch (e) { lines.push("补齐 __csrf 失败: " + e); }
      resolve();
    });
  });
}

function apiGet(auth, url) {
  return new Promise((resolve, reject) => {
    $httpClient.get({
      url, timeout: 20,
      headers: { "Cookie": auth.cookie, "Referer": "https://mp.music.163.com/",
                 "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" },
    }, (err, resp, data) => {
      if (err) return reject(new Error(String(err)));
      try { resolve(JSON.parse(data)); } catch (e) { reject(new Error("响应非 JSON")); }
    });
  });
}

function weapiPost(auth, url, payload) {
  const body = Object.assign({}, payload, { csrf_token: auth.csrf });
  const enc = weapiEncrypt(JSON.stringify(body));
  return new Promise((resolve, reject) => {
    $httpClient.post({
      url: url + "?csrf_token=" + encodeURIComponent(auth.csrf), timeout: 20,
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Cookie": auth.cookie,
                 "Referer": url.indexOf("interface.music") >= 0 ? "https://mp.music.163.com/" : "https://music.163.com/",
                 "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" },
      body: "params=" + encodeURIComponent(enc.params) + "&encSecKey=" + encodeURIComponent(enc.encSecKey),
    }, (err, resp, data) => {
      if (err) return reject(new Error(String(err)));
      try { resolve(JSON.parse(data)); } catch (e) { reject(new Error("响应非 JSON: " + String(data).slice(0, 80))); }
    });
  });
}

const WEAPI_MODULUS = "00e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7";

function weapiEncrypt(text) {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let secret = "";
  for (let i = 0; i < 16; i++) secret += chars[Math.floor(Math.random() * chars.length)];
  const iv = utf8Bytes("0102030405060708");
  const first = base64Encode(aesCbcEncrypt(utf8Bytes(text), utf8Bytes("0CoJUm6Qyw8W8jud"), iv));
  const params = base64Encode(aesCbcEncrypt(utf8Bytes(first), utf8Bytes(secret), iv));
  const reversedHex = utf8Bytes(secret.split("").reverse().join(""))
    .map((b) => (b < 16 ? "0" : "") + b.toString(16)).join("");
  const enc = modPow(BigInt("0x" + reversedHex), 65537n, BigInt("0x" + WEAPI_MODULUS))
    .toString(16).padStart(256, "0");
  return { params, encSecKey: enc };
}

function modPow(base, exp, mod) {
  let result = 1n;
  base %= mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    exp >>= 1n;
    base = (base * base) % mod;
  }
  return result;
}

function aesCbcEncrypt(dataBytes, keyBytes, ivBytes) {
  const roundKeys = aesKeyExpand(keyBytes);
  const pad = 16 - (dataBytes.length % 16);
  const data = dataBytes.concat(new Array(pad).fill(pad));
  const out = [];
  let prev = ivBytes.slice();
  for (let i = 0; i < data.length; i += 16) {
    const block = data.slice(i, i + 16).map((b, j) => b ^ prev[j]);
    prev = aesEncryptBlock(block, roundKeys);
    out.push.apply(out, prev);
  }
  return out;
}

function base64Encode(bytes) {
  const table = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out += table[a >> 2];
    out += table[((a & 3) << 4) | ((b || 0) >> 4)];
    out += b === undefined ? "=" : table[((b & 15) << 2) | ((c || 0) >> 6)];
    out += c === undefined ? "=" : table[c & 63];
  }
  return out;
}

/* ---------------- 工具：UTF-8 / Hex ---------------- */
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
function bytesToHex(bytes) {
  return bytes.map((b) => (b < 16 ? "0" : "") + b.toString(16)).join("");
}

/* ---------------- MD5（纯 JS） ---------------- */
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

/* ---------------- AES-128 ECB 加密（纯 JS，S-box 现场生成） ---------------- */
const AES_SBOX = (() => {
  const p = new Array(256), q = new Array(256);
  let x = 1, y = 1;
  do {
    x = x ^ ((x << 1) & 0xff) ^ (x & 0x80 ? 0x1b : 0);
    y ^= (y << 1) & 0xff; y ^= (y << 2) & 0xff; y ^= (y << 4) & 0xff;
    y &= 0xff; if (y & 0x80) y ^= 0x09; y &= 0xff;
    p[x] = y; q[y] = x;
  } while (x !== 1);
  const sbox = new Array(256);
  sbox[0] = 0x63;
  for (let i = 1; i < 256; i++) {
    let s = q[i], r = q[i];
    for (let j = 0; j < 4; j++) { r = ((r << 1) | (r >> 7)) & 0xff; s ^= r; }
    sbox[i] = (s ^ 0x63) & 0xff;
  }
  return sbox;
})();

function aesKeyExpand(key) {
  const w = key.slice();
  const rcon = [0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80,0x1b,0x36];
  for (let i = 4; i < 44; i++) {
    let t = w.slice((i - 1) * 4, i * 4);
    if (i % 4 === 0) {
      t = [AES_SBOX[t[1]] ^ rcon[i / 4 - 1], AES_SBOX[t[2]], AES_SBOX[t[3]], AES_SBOX[t[0]]];
    }
    for (let j = 0; j < 4; j++) w.push(w[(i - 4) * 4 + j] ^ t[j]);
  }
  return w;
}

function aesEncryptBlock(block, roundKeys) {
  const s = block.slice();
  const addRound = (r) => { for (let i = 0; i < 16; i++) s[i] ^= roundKeys[r * 16 + i]; };
  const xtime = (a) => ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff;
  addRound(0);
  for (let round = 1; round <= 10; round++) {
    for (let i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]];
    // ShiftRows（列优先布局 s[col*4+row]）
    const t = s.slice();
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4; col++)
        s[col * 4 + row] = t[((col + row) % 4) * 4 + row];
    if (round < 10) {
      for (let col = 0; col < 4; col++) {
        const a = s.slice(col * 4, col * 4 + 4);
        s[col * 4 + 0] = xtime(a[0]) ^ (xtime(a[1]) ^ a[1]) ^ a[2] ^ a[3];
        s[col * 4 + 1] = a[0] ^ xtime(a[1]) ^ (xtime(a[2]) ^ a[2]) ^ a[3];
        s[col * 4 + 2] = a[0] ^ a[1] ^ xtime(a[2]) ^ (xtime(a[3]) ^ a[3]);
        s[col * 4 + 3] = (xtime(a[0]) ^ a[0]) ^ a[1] ^ a[2] ^ xtime(a[3]);
      }
    }
    addRound(round);
  }
  return s;
}

function aesEcbEncrypt(dataBytes, keyBytes) {
  const roundKeys = aesKeyExpand(keyBytes);
  const pad = 16 - (dataBytes.length % 16);
  const data = dataBytes.concat(new Array(pad).fill(pad)); // PKCS7
  const out = [];
  for (let i = 0; i < data.length; i += 16)
    out.push.apply(out, aesEncryptBlock(data.slice(i, i + 16), roundKeys));
  return out;
}

/* ---------------- AES-128 ECB 解密（设置入口注入用） ---------------- */
function aesDecryptBlock(block, roundKeys) {
  if (!aesDecryptBlock._inv) {
    const inv = new Array(256);
    AES_SBOX.forEach((v, i) => { inv[v] = i; });
    aesDecryptBlock._inv = inv;
  }
  const AES_INV_SBOX = aesDecryptBlock._inv;
  const s = block.slice();
  const addRound = (r) => { for (let i = 0; i < 16; i++) s[i] ^= roundKeys[r * 16 + i]; };
  const mul = (a, b) => {
    let r = 0;
    while (b) { if (b & 1) r ^= a; a = ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff; b >>= 1; }
    return r;
  };
  addRound(10);
  for (let round = 9; round >= 0; round--) {
    const t = s.slice();
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4; col++)
        s[col * 4 + row] = t[((col - row + 4) % 4) * 4 + row];
    for (let i = 0; i < 16; i++) s[i] = AES_INV_SBOX[s[i]];
    addRound(round);
    if (round > 0) {
      for (let col = 0; col < 4; col++) {
        const a = s.slice(col * 4, col * 4 + 4);
        s[col * 4 + 0] = mul(a[0], 14) ^ mul(a[1], 11) ^ mul(a[2], 13) ^ mul(a[3], 9);
        s[col * 4 + 1] = mul(a[0], 9) ^ mul(a[1], 14) ^ mul(a[2], 11) ^ mul(a[3], 13);
        s[col * 4 + 2] = mul(a[0], 13) ^ mul(a[1], 9) ^ mul(a[2], 14) ^ mul(a[3], 11);
        s[col * 4 + 3] = mul(a[0], 11) ^ mul(a[1], 13) ^ mul(a[2], 9) ^ mul(a[3], 14);
      }
    }
  }
  return s;
}

function aesEcbDecrypt(dataBytes, keyBytes) {
  const roundKeys = aesKeyExpand(keyBytes);
  const out = [];
  for (let i = 0; i + 16 <= dataBytes.length; i += 16)
    out.push.apply(out, aesDecryptBlock(dataBytes.slice(i, i + 16), roundKeys));
  const pad = out[out.length - 1];
  if (pad > 0 && pad <= 16) out.length -= pad;
  return out;
}

// 本地测试导出（Surge 环境忽略）
if (typeof module !== "undefined" && module.exports) {
  module.exports = { md5, aesEcbEncrypt, aesCbcEncrypt, weapiEncrypt, utf8Bytes, bytesToHex };
}