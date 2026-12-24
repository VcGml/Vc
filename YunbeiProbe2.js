try { console.log("[云贝探查] " + $request.method + " " + ($request.url || "").replace(/\?.*/, "")); } catch (e) {}
$done({});
