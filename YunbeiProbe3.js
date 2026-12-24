try { const u=($request.url||"").replace(/\?.*/,""); if(/ad|reward|video|yunbei|point|task|bonus|activity/i.test(u)) console.log("[云贝探查3] "+$request.method+" "+u); } catch(e){}
$done({});
