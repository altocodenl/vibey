// Removes `pinned` from every user's settings. Run it from the directory that holds config.4tx, as server.js does:
//    docker exec -i vibey-host node - < utils/2026-12-04-pinned-cleanup.js

var fs = require ('fs');
var util = require ('util');
var cell = require (process.cwd () + '/cell.js');

var CONFIG = cell.textToJS (fs.readFileSync ('config.4tx', 'utf8'));
var Redis = require (process.cwd () + '/node_modules/redis').createClient ({db: CONFIG.redis?.db});

var redis = function (command, ... args) {
   return util.promisify (Redis [command].bind (Redis)).apply (null, args);
};

(async function () {
   var keys = await redis ('keys', 'user:*');
   var removed = 0;
   for (var key of keys) {
      var settings = JSON.parse (await redis ('hget', key, 'settings') || '{}');
      if (! ('pinned' in settings)) continue;
      delete settings.pinned;
      await redis ('hset', key, 'settings', JSON.stringify (settings));
      removed++;
   }
   console.log ('Removed pinned from ' + removed + ' of ' + keys.length + ' users in redis db ' + (CONFIG.redis?.db || 0));
   Redis.quit ();
}) ().catch (function (error) {
   console.error (error);
   process.exit (1);
});
