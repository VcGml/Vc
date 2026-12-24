try { const u=($request.url||"").replace(/\?.*/,""); if(/rights\/gain|lottery|scratch|yunbei|ad\/listening/i.test(u)) console.log("[云贝探查4] "+$request.method+" "+u+" bodyLen="+String($request.body||"").length); } catch(e){}
$done({});
