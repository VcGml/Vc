// 新歌评审自动通过测试5：通知带响应base64
const now = Date.now();
const last = Number($persistentStore.read('WYY_VOTE_TEST5_LAST') || 0);
if (now - last < 60000) {
  $done({});
} else {
  $persistentStore.write(String(now), 'WYY_VOTE_TEST5_LAST');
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
        let bin = '';
        for (let i = 0; i < data.length; i++) bin += String.fromCharCode(data.charCodeAt(i) & 0xff);
        $notification.post('新歌评审测试', 'HTTP ' + response.status, btoa(bin));
      }
      $done({});
    });
  }, 35000);
}
