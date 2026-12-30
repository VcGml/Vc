// 新歌评审自动通过测试4：等35秒发请求，通知里带响应长度和开头
const now = Date.now();
const last = Number($persistentStore.read('WYY_VOTE_TEST4_LAST') || 0);
if (now - last < 60000) {
  $done({});
} else {
  $persistentStore.write(String(now), 'WYY_VOTE_TEST4_LAST');
  const url = $request.url.replace('/vote/status', '/vote');
  const headers = Object.assign({}, $request.headers);
  delete headers['Content-Length'];
  delete headers['content-length'];
  const body = $request.body;
  setTimeout(function () {
    $httpClient.post({ url: url, headers: headers, body: body }, function (error, response, data) {
      if (error) {
        $notification.post('新歌评审测试', '失败', String(error));
      } else {
        const s = typeof data === 'string' ? data : '';
        $notification.post('新歌评审测试', 'HTTP ' + response.status + ' 长度' + s.length, s.slice(0, 80));
      }
      $done({});
    });
  }, 35000);
}
