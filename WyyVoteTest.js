// 新歌评审自动通过测试：把 vote/status 请求复制一份发到 vote 接口
// 未验证：vote 参数加密看不到，status 参数里有没有投票字段未知
const now = Date.now();
const last = Number($persistentStore.read('WYY_VOTE_TEST_LAST') || 0);
if (now - last < 60000) {
  $done({});
} else {
  $persistentStore.write(String(now), 'WYY_VOTE_TEST_LAST');
  const url = $request.url.replace('/vote/status', '/vote');
  const headers = Object.assign({}, $request.headers);
  delete headers['Content-Length'];
  delete headers['content-length'];
  $httpClient.post({ url: url, headers: headers, body: $request.body }, function (error, response, data) {
    if (error) {
      $notification.post('新歌评审测试', '自动通过请求失败', String(error));
    } else {
      $notification.post('新歌评审测试', '已发自动通过请求', 'HTTP ' + response.status + '，回App看通过没');
    }
    $done({});
  });
}
