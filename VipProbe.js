const u=$request.url; if(/vip|growth|task|receive|claim/i.test(u)) console.log('[VIPPROBE] '+$request.method+' '+u.split('?')[0]);
$done({});
