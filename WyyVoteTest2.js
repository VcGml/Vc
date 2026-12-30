// 新歌评审自动通过测试2：状态请求后等35秒再复制发到投票接口
const now = Date.now();
const last = Number($persistentStore.read('WYY_VOTE_TEST2_LAST') || 0);
if (now - last < 60000) {
  $done({});
} else {
  $persistentStore.write(String(now), 'WYY_VOTE_TEST2_LAST');
  const url = $request.url.replace('/vote/status', '/vote');
  const headers = Object.assign({}, $request.headers);
  delete headers['Content-Length'];
  delete headers['content-length'];
  const body = $request.body;
  $notification.post('新歌评审测试', '35秒后自动通过', '');
  setTimeout(function () {
    $httpClient.post({ url: url, headers: headers, body: body }, function (error, response, data) {
      if (error) {
        $notification.post('新歌评审测试', '自动通过请求失败', String(error));
      } else {
        $notification.post('新歌评审测试', '已发自动通过请求', 'HTTP ' + response.status + '，看按钮还亮不亮');
      }
      $done({});
    });
  }, 35000);
}
