// *** SETUP ***

var B = window.B;

var folderPreviewLimit = 3, pageSize = 20;

B.prod = true;
B.internal.timeout = 500;

B.r.addLog = function (log) {
   var stripContent = function (v) {
      var t = type (v);
      if (t === 'function') return '[FUNCTION] ' + v.toString ().slice (0, 50);
      if (t === 'string') return v.length <= 100 ? v : (v.slice (0, 100) + ' [OMITTED ' + (v.length - 100) + ' CHARACTERS]');
      if (t === 'array') return dale.go (v.length <= 99 ? v : (v.slice (0, 99).concat (' [OMITTED ' + (v.length - 99) + ' ITEMS]')), function (v2) {
         return stripContent (v2);
      });
      if (t === 'object') {
         var keys = dale.keys (v);
         if (keys.length > 99) {
            var n = keys.length - 99;
            keys = keys.slice (0, 99).concat ('OMITTED KEYS');
            v ['OMITTED KEYS'] = n;
         }
         return dale.obj (keys, function (k2) {
            return [k2, stripContent (v [k2])];
         });
      }
      return v;
   }
   log.args = stripContent (log.args);
   while (B.log.length >= 1000) B.log.shift ();
   B.log.push (log);
}

B.debug = function () {
   c ('body').innerHTML = '<pre>' + lith.entityify (cell.JSToText (B.r.log)) + '</pre>';
}


var type = teishi.type, inc = teishi.inc, eq = teishi.eq, style = lith.css.style, clog = console.log, s = B.store;

// *** HELPERS ***

var ago = function (date) {
   var ms = teishi.time () - new Date (date).getTime ();
   if (ms < 0) return '';
   if (ms < 1000) return 'now';
   if (ms < 60 * 1000) return Math.round (ms / 1000) + 's ago';
   if (ms < 60 * 60 * 1000) return Math.floor (ms / (60 * 1000)) + 'm ago';
   if (ms < 24 * 60 * 60 * 1000) return Math.floor (ms / (60 * 60 * 1000)) + 'h ago';
   if (ms < 30 * 24 * 60 * 60 * 1000) return Math.floor (ms / (24 * 60 * 60 * 1000)) + 'd ago';
   if (ms < 12 * 30 * 24 * 60 * 60 * 1000) return Math.floor (ms / (30 * 24 * 60 * 60 * 1000)) + 'mo ago';
   return Math.floor (ms / (365 * 24 * 60 * 60 * 1000)) + 'y ago';
}

var size = function (bytes) {
   if (bytes < 1000) return bytes + 'B';
   if (bytes < 1000 * 1000) return Math.floor (bytes / 1000) + 'K';
   if (bytes < 10 * 1000 * 1000) return (bytes / (1000 * 1000)).toFixed (1) + 'M';
   if (bytes < 1000 * 1000 * 1000) return Math.floor (bytes / (1000 * 1000)) + 'M';
   if (bytes < 10 * 1000 * 1000 * 1000) return (bytes / (1000 * 1000 * 1000)).toFixed (1) + 'G';
   return Math.floor (bytes / (1000 * 1000 * 1000)) + 'G';
}

var shortcut = function (key, ev, x, verb, path, ...args) {
   if (! ev.metaKey || ev.key !== key) return;
   ev.preventDefault ();
   return B.call (x, verb, path, ...args);
}

// The path a new file or chat gets: `.md` is added when the name has no extension, and chats end in `.chat.md`.
var newFileName = function (name, type) {
   name = name.trim ();
   if (type === 'chat') return name.match (/\.chat\.md$/) ? name : name + '.chat.md';
   if (! name.match (/\.[a-z]{2,3}$/i)) name += '.md';
   return name;
}

var filePath = function (name) {
   return name.split ('/').map (encodeURIComponent).join ('/');
}

var modelCredential = function (model, credentials) {
   if (! model) return;
   var creds = (credentials || {}) [model.provider] || {};
   return model.requireAPIKey
      ? (creds.apiKey ? 'apiKey' : undefined)
      : creds.account ? 'account' : creds.apiKey ? 'apiKey' : undefined;
}

// Syncs vim's unnamed register with the system clipboard. Runs once; later calls do nothing.
var vimClipboard = function () {
   if (vimClipboard.done) return;
   vimClipboard.done = true;

   var unnamed = CodeMirror.Vim.getRegisterController ().unnamedRegister;
   var setText = unnamed.setText;
   var lastSynced = null;

   // Load text into the unnamed register without writing it back to the clipboard. vim.js stores linewise yanks with a trailing newline.
   var load = function (text) {
      if (typeof text !== 'string' || text === '' || text === lastSynced) return;
      lastSynced = text;
      setText.call (unnamed, text, /\n$/.test (text));
   }

   // Yank/delete/change -> system clipboard.
   unnamed.setText = function (text) {
      setText.apply (this, arguments);
      if (! text || ! navigator.clipboard) return;
      lastSynced = text;
      navigator.clipboard.writeText (text).catch (function () {});
   }

   // System clipboard -> register, whenever a vim editor gets focus.
   document.addEventListener ('focusin', function (ev) {
      var wrapper = ev.target.closest && ev.target.closest ('.CodeMirror');
      if (! wrapper || ! wrapper.CodeMirror || wrapper.CodeMirror.getOption ('keyMap') !== 'vim') return;
      if (! navigator.clipboard || ! navigator.clipboard.readText) return;
      navigator.clipboard.readText ().then (load).catch (function () {});
   });

   // Cmd-C / Ctrl-C in the page -> register.
   document.addEventListener ('copy', function () {
      setTimeout (function () {load (String (window.getSelection ()))});
   });
}

// *** EDITOR ***

var turndown = new TurndownService ({
   br: '',
   bulletListMarker: '-',
   codeBlockStyle: 'fenced',
   emDelimiter: '*',
   headingStyle: 'atx',
});
turndown.use (turndownPluginGfm.gfm);

var toMarkdown = function (element) {
   var clone = element.cloneNode (true);
   clone.querySelectorAll ('[data-generated]').forEach (function (node) {node.remove ()});
   clone.querySelectorAll ('[data-path]').forEach (function (node) {node.setAttribute (node.tagName === 'A' ? 'href' : 'src', node.getAttribute ('data-path'))});
   return turndown.turndown (clone) + '\n';
}

var format = function (command, value) {
   if (command === 'formatBlock' && document.queryCommandValue ('formatBlock') === value) value = 'p';
   if (command === 'createLink' && ! (value = prompt ('Link URL'))) return;
   document.execCommand (command, false, value);
}

// *** NATIVE RESPONDERS ***

window.addEventListener ('hashchange', function () {
   B.call ('read', 'hash');
});

window.addEventListener ('beforeunload', function (ev) {
   if (B.get ('upload') || (B.get ('fileEdits') || []).length) ev.preventDefault ();
});

window.addEventListener ('message', function (ev) {
   if (! ev.data || typeof ev.data.vibeyHeight !== 'number') return;
   document.querySelectorAll ('iframe[data-live]').forEach (function (frame) {
      if (frame.contentWindow === ev.source) frame.style.height = ev.data.vibeyHeight + 'px';
   });
});

// `mobile` is true below tachyons' `-ns` breakpoint (30em) and absent otherwise, so views can branch on `B.get ('mobile')`.
dale.go (['DOMContentLoaded', 'resize'], function (type) {
   window.addEventListener (type, function () {
      var mobile = window.matchMedia ('(min-width: 30em)').matches ? undefined : true;
      if (mobile === B.get ('mobile')) return;
      if (mobile) B.call ('set', 'mobile', true);
      else        B.call ('rem', [], 'mobile');
   });
});

dale.go (['keydown', 'keyup', 'blur'], function (type) {
   window.addEventListener (type, function (ev) {
      B.call (type, '', ev);
   });
});

document.addEventListener ('visibilitychange', function () {
   if (document.hidden || ! B.get ('user', 'loginLinkRequested') && ! B.get ('user', 'csrf')) return;
   B.call ('get', '/auth/user', function (x, error, rs) {
      if (error || ! rs.body.csrf) return;
      if (! B.get ('user', 'loginLinkRequested')) return B.call (x, 'set', ['user', 'credentials'], rs.body.credentials);
      if (B.get ('returnTo')) return window.location.href = B.get ('returnTo');
      B.call (x, 'set', 'user', rs.body);
      B.call (x, 'navigate', 'home');
      B.call (x, 'snackbar', 'ok', 'Welcome back to vibey!');
   });
});

var poll = function () {
   setTimeout (function () {
      if (document.hidden || B.get ('view') !== 'list') return poll ();
      B.call ('read', 'project', true, poll);
   }, 5000);
};
poll ();

var favicon = function () {
   fetch ('/favicon.svg').then (function (rs) {return rs.text ()}).then (function (svg) {
      document.querySelector ('link[rel="icon"]').href = 'data:image/svg+xml,' + encodeURIComponent (svg);
   }).catch (function () {});
};

setTimeout (function () {
   favicon ();
   setInterval (favicon, 60000);
}, 60000 - Date.now () % 60000);

window.onerror = async function (message, source, lineno, colno, error) {
   if (type (message) === 'string' && message.indexOf ('ResizeObserver') !== -1) return;

   B.call ('report', 'error', {message, source, lineno, colno, error: (function () {
      if (! (error instanceof Error)) return error;
      return {error: error.name, message: error.message, stack: error.stack.split ('\n')};
   }) ()});
}

window.addEventListener ('unhandledrejection', function (ev) {
   B.call ('report', 'error', {type: 'unhandledrejection', error: (function () {
      if (! (ev.reason instanceof Error)) return ev.reason;
      return {error: ev.reason.name, message: ev.reason.message, stack: ev.reason.stack.split ('\n')};
   }) ()});
});

// *** GLOBALS (we need these to be outside the store for performance reasons) ***

var clientRuns = {}, content = [], editor = [];

// *** RESPONDERS ***

var baseHost = document.querySelector ('meta[name="base-host"]').content;

B.mrespond ([

   // *** TEST ***

   ['test', '*', function (x) {
      B.call (x, 'set', 'test', {enabled: true});
      if (B.get ('user', 'admin')) c.loadScript ('test.js');
   }],

   // *** NAVIGATION ***

   ['navigate', '*', function (x, tab) {
      if (x.path [0] === 'home') {
         var username = B.get ('user', 'username');
         var home = B.get ('user', 'anonymous') ? 'public' : username && /^[a-z0-9][a-z0-9\-]{0,54}[a-z0-9]$/.test (username) ? username : B.get ('user', 'id');
         return window.open (window.location.protocol + '//' + home + '.' + baseHost + '/#/f', tab ? '_blank' : '_self');
      }
      if (inc (['login', 'settings'], x.path [0]) && window.location.host !== baseHost) return window.location.href = window.location.protocol + '//' + baseHost + '/#/' + x.path [0];
      var match = x.path [0].match (/^files\/([^/]+)(?:\/(.*))?$/);
      if (match) {
         var path = match [2] ? 'f/#lp/' + filePath (decodeURIComponent (match [2])) : 'f';
         var project = dale.stopNot (B.get ('list', 'projects'), undefined, function (project) {
            if (project.id === match [1]) return project;
         }) || {id: match [1]};
         return window.location.href = window.location.protocol + '//' + (project.subdomain || project.id) + '.' + baseHost + '/#/' + path;
      }
      var hash = '#/' + x.path;
      if (window.location.hash === hash) return B.call (x, 'read', 'hash');
      else                               window.location.hash = '#/' + x.path;
   }],

   ['go', 'back', function (x) {
      if (document.referrer) return history.back ();
      B.call (x, 'navigate', 'home');
   }],

   ['go', 'list', function (x, changes, replace, tab) {
      var next = {folder: B.get ('search', 'list', 'folder'), search: B.get ('search', 'list', 'query'), 0: B.get ('files', 0), 1: B.get ('files', 1), ... changes};
      var piles = dale.go ([0, 1], function (index) {
         var pile = (B.get ('piles', index) || []).slice (), position = pile.indexOf (B.get ('files', index, 'name'));
         if (changes && index in changes && ! (next [index] && next [index].name)) {
            if (position !== -1) pile.splice (position, 1);
            next [index] = pile.length ? {name: pile [Math.max (0, position - 1)]} : undefined;
         }
         if (next [index] && next [index].name && ! inc (pile, next [index].name)) pile.splice (position + 1, 0, next [index].name);
         return pile;
      });
      var hash = '#/f' + (next.folder ? '/' + filePath (next.folder) : '') + (next.search ? '/#s/' + encodeURIComponent (next.search) : '') + dale.go ([0, 1], function (index) {
         return dale.go (piles [index], function (name) {
            return '/#' + (index ? 'r' : 'l') + (next [index] && name === next [index].name ? (next [index].full ? 'f' : 'p') : 'h') + '/' + filePath (name);
         }).join ('');
      }).join ('');
      if (tab) return window.open (hash, '_blank');
      if (replace) history.replaceState (null, '', hash);
      if (replace || window.location.hash === hash) return B.call (x, 'read', 'hash');
      window.location.hash = hash;
   }],

   // A chat opens in the right pane and anything else in the left one; it stays full if its pane is full, and a full pane on the other side goes back to its side.
   ['open', 'file', function (x, name) {
      var names = [B.get ('files', 0, 'name'), B.get ('files', 1, 'name')];
      var full = B.get ('files', 0, 'full') ? 0 : B.get ('files', 1, 'full') ? 1 : undefined;
      var index = /\.chat\.md$/.test (name) ? 1 : 0;
      var changes = {[index]: {full: full === index, name: name}};
      if (full === 1 - index) changes [1 - index] = {name: names [1 - index]};
      if (B.get ('mobile')) B.call (x, 'set', 'flipped', index === 1);
      B.call (x, 'rem', [], 'opening');
      B.call (x, 'go', 'list', changes);
   }],

   // On mobile, with a file and a chat open, turns the card that holds them to show the other side.
   ['flip', 'card', function (x) {
      B.call (x, 'set', 'flipped', ! B.get ('flipped'));
      if (c ('#flip-card')) c ('#flip-card').classList.toggle ('flipped', B.get ('flipped'));
   }],

   ['read', 'hash', function (x) {
      var hash = window.location.hash.slice (2).split ('/');
      var subdomain = window.location.host !== baseHost ? window.location.hostname.split ('.') [0] : undefined;

      var authViews = ['login', 'verify'];

      if (subdomain && hash [0] !== 'f') return B.call (x, 'navigate', 'f');
      if (! subdomain && ! inc (['login', 'settings', 'verify'], hash [0])) return B.call (x, 'navigate', 'home');

      if (hash [0] === 'verify' && hash [1]) return B.call (x, 'verify', hash [1]);

      if (hash [0] === 'login' && /^\/auth\/project\//.test (decodeURIComponent (hash [1] || ''))) {
         if (B.get ('user', 'csrf')) return window.location.href = decodeURIComponent (hash [1]);
         B.call (x, 'set', 'returnTo', decodeURIComponent (hash [1]));
         return B.call (x, 'navigate', 'login');
      }

      if (B.get ('user', 'mode') === 'cloud') {
         if (inc (authViews,   hash [0]) &&   B.get ('user', 'csrf')) return B.call (x, 'navigate', 'home');
      }
      else {
         if (inc (authViews, hash [0])) return B.call (x, 'navigate', 'home');
      }

      if (hash.length > 1 && hash [0] !== 'f') return B.call (x, 'navigate', 'home');

      if (hash [0] === 'settings' && B.get ('user', 'anonymous')) return B.call (x, 'navigate', 'login');

      if (hash [0] === 'f') {
         var segments = dale.fil (hash.slice (1), '', function (segment) {return segment});
         var folder = [];
         while (segments.length && segments [0] [0] !== '#') folder.push (decodeURIComponent (segments.shift ()));
         var search = segments [0] === '#s' ? decodeURIComponent (segments.splice (0, 2) [1] || '') : '';
         var names = [], full, piles = [[], []];
         while (inc (['#lp', '#lf', '#lh', '#rp', '#rf', '#rh'], segments [0])) {
            var pane = segments.shift (), path = [];
            while (segments.length && segments [0] [0] !== '#') path.push (decodeURIComponent (segments.shift ()));
            if (! path.length || (subdomain === 'vibey-host' && path.join ('/') === 'APP:5353')) continue;
            var side = /\.chat\.md$/.test (path.join ('/')) ? 1 : 0;
            if (! inc (piles [side], path.join ('/'))) piles [side].push (path.join ('/'));
            if (pane [2] !== 'h') names [side] = path.join ('/');
            if (pane [2] === 'f' && full === undefined) full = side;
         }
         dale.go ([0, 1], function (index) {
            if (! names [index] && piles [index].length) names [index] = piles [index] [piles [index].length - 1];
         });
         B.call (x, 'set', 'piles', piles);
         if (folder.length) B.call (x, 'set', ['search', 'list', 'folder'], folder.join ('/'));
         else               B.call (x, 'rem', ['search', 'list'], 'folder');
         if (search) B.call (x, 'set', ['search', 'list', 'query'], search);
         else        B.call (x, 'rem', ['search', 'list'], 'query');
         // The full pane takes the focus; otherwise a newly opened file does, then the file that had it.
         var previous = [B.get ('files', 0, 'name'), B.get ('files', 1, 'name')];
         var modes = [B.get ('files', 0, 'mode'), B.get ('files', 1, 'mode')];
         var focused = previous [B.get ('files', 1, 'focus') ? 1 : 0];
         var focus = full !== undefined ? full : dale.stopNot ([0, 1], undefined, function (index) {
            if (names [index] && ! inc (previous, names [index])) return index;
         });
         if (focus === undefined && focused && inc (names, focused)) focus = names.indexOf (focused);
         if (focus === undefined) focus = names [0] ? 0 : names [1] ? 1 : undefined;
         dale.go ([0, 1], function (index) {
            if (! names [index] || names [index] !== previous [index]) return;
            if (index === focus) B.call (x, 'mset', ['files', index, 'focus'], true);
            else                 B.call (x, 'mrem', ['files', index], 'focus');
            if (index === full) B.call (x, 'set', ['files', index, 'full'], true);
            else                B.call (x, 'rem', ['files', index], 'full');
         });
         dale.go ([0, 1], function (index) {
            if (names [index] === previous [index]) return;
            var file = {name: names [index]};
            if (index === focus) file.focus = true;
            if (index === full)  file.full = true;
            if ((inc (previous, names [index]) ? modes [previous.indexOf (names [index])] : modes [index]) === 'edit') file.mode = 'edit';
            content [index] = undefined;
            B.call (x, 'set', ['files', index], names [index] ? file : undefined);
            B.call (x, 'read', 'file', index);
         });
         if (! B.get ('list', 'items')) B.call (x, 'read', 'project');
      }

      if (hash [0] === 'settings') B.call (x, 'read', 'engines');

      B.call (x, 'set', 'view', hash [0] === 'f' ? 'list' : hash [0]);

   }],

   ['stop', 'propagation', function (x, ev) {
      ev.stopPropagation ();
   }],

   // *** SNACKBAR ***

   ['snackbar', '*', function (x, message, keep) {
      var type = x.path [0];

      var snackbar = B.get ('snackbar');
      if (snackbar) {
         clearTimeout (snackbar.timeout);
         B.call (x, 'rem', [], 'snackbar');
      }
      if (type === 'clear') return;

      var timeout = setTimeout (function () {
         if (! keep) B.call (x, 'rem', [], 'snackbar')
      }, 4000);

      B.call (x, 'set', 'snackbar', {type: type, message: message, timeout: timeout});
   }],

   // *** AJAX ***

   [/^(get|post|put|delete)$/, '*', function (x, arg1, arg2) {
      var headers = {};
      var body = teishi.inc (['get', 'delete'], x.verb) ? ''   : arg1;
      var cb   = teishi.inc (['get', 'delete'], x.verb) ? arg1 : arg2;

      if (B.get ('user', 'csrf') && x.verb !== 'get') headers ['x-csrf'] = B.get ('user', 'csrf');

      if (B.get ('test')) headers ['x-test'] = 1;

      c.ajax (x.verb, x.path [0], headers, body, function (error, rs) {
         if (error) clog (error.responseText);
         if (error && error.status === 403 && x.path [0].indexOf ('/auth/') !== 0) {
            B.call (x, 'set', [], {mobile: B.get ('mobile'), user: {anonymous: true, mode: 'cloud'}, snackbar: B.get ('snackbar'), test: B.get ('test')});
            B.call (x, 'navigate', 'login');
            return;
         }

         if (error && x.path [0] !== '/auth/user') B.call (x, 'report', 'error', {type: 'ajax', method: x.verb, path: x.path [0], status: error.status, response: error.responseText});

         if (cb) {
            if (error) {
               error.body = error.responseText;
               if (teishi.parse (error.body)) error.body = teishi.parse (error.body);
            }
            cb (x, error, rs);
         }
      });
   }],

   // *** ERROR ***

   ['report', 'error', function (x, error) {
      B.call (x, 'post', '/error', {priority: 'important', ...error});
   }],

   // *** KEYBOARD SHORTCUTS ***

   ['keydown', '*', function (x, ev) {
      if (ev.key === 'Meta') return B.call ('set', ['key', 'command'], true);

      if (B.get ('user', 'admin')) shortcut ('L', ev, x, 'test', 'all');

      if (B.get ('view') === 'settings') {
         shortcut ('b', ev, x, 'go', 'back');
      }
   }],

   [/^(keyup|blur)$/, '*', function (x, ev) {
      if (x.verb === 'blur' || ev.key === 'Meta') B.call (x, 'rem', 'key', 'command');
   }],

   // *** AUTH ***

   ['read', 'user', function (x) {

      if (window.location.hash.match (/^#\/verify\/[^\\]+/)) return B.call (x, 'read', 'hash');

      B.call (x, 'get', '/auth/user', function (x, error, rs) {

         if (error && error.status !== 403) return B.call (x, 'snackbar', 'error', 'Error when reaching the server');

         if (error && error.body.location) return window.location.href = error.body.location + window.location.hash;

         B.call (x, 'set', 'user', error ? {anonymous: true, mode: 'cloud'} : rs.body);
         B.call (x, 'read', 'hash');
      });
   }],

   ['login', '*', function (x) {
      var email = x.path [0];
      if (! email) return B.call (x, 'snackbar', 'error', 'Please enter your email');
      B.call (x, 'post', '/auth/login', {email: email.trim ().toLowerCase ()}, function (x, error, rs) {
         if (error) {
            if (error.responseText) error = (teishi.parse (error.responseText) || {}).error;
            return B.call (x, 'snackbar', 'error', error || 'Failed to send login link');
         }
         B.call (x, 'snackbar', 'ok', 'Login link sent, please check your inbox');
         B.call (x, 'set', ['user', 'loginLinkRequested'], true);

         if (B.get ('test')) B.call (x, 'set', ['test', 'loginLink'], rs.body.loginLink);
      });
   }],

   ['keydown', '*', function (x, ev) {
      if (B.get ('view') !== 'login') return;

      if (ev.key === 'Escape') return B.call (x, 'navigate', 'home');
      if (ev.key === 'Enter' && c ('#login') && ! c ('#login').disabled) return B.call (x, 'login', B.get ('user', 'email'));
   }],

   ['verify', '*', function (x) {
      B.call (x, 'get', '/auth/verify/' + x.path [0], function (x, error, rs) {
         if (error) {
            B.call (x, 'snackbar', 'error', 'Invalid or expired login link');
            return B.call (x, 'navigate', 'login');
         }
         if (B.get ('returnTo')) return window.location.href = B.get ('returnTo');
         B.call (x, 'set', 'user', rs.body);
         B.call (x, 'navigate', 'home');
         B.call (x, 'snackbar', 'ok', 'Welcome back to vibey!');
      });
   }],

   ['logout', [], function (x) {
      B.call (x, 'post', '/auth/logout', {}, function (x, error) {
         B.call (x, 'set', [], {mobile: B.get ('mobile'), user: {anonymous: true, mode: 'cloud'}, snackbar: B.get ('snackbar'), test: B.get ('test')});
         B.call (x, 'navigate', 'login');
      });
   }],

   // *** PROJECTS ***

   ['request', 'subscription', function (x, type) {
      if (B.get ('user', 'subscriptionRequest') || B.get ('user', 'mode') !== 'cloud') return;

      B.call (x, 'set', ['user', 'subscriptionRequest'], 'pending');
      B.call (x, 'post', '/subscription/request', {type: type}, function (x, error) {
         if (error) {
            B.call (x, 'rem', 'user', 'subscriptionRequest');
            return B.call (x, 'snackbar', 'error', (error.body || {}).error || 'Failed to request a subscription');
         }
         B.call (x, 'set', ['user', 'subscriptionRequest'], 'sent');
         B.call (x, 'snackbar', 'ok', 'YES! Subscription requested. We\'ll get back to you ASAP.');
      });
   }],

   ['read', 'clientExtension', function (x) {
      if (B.get ('extendClient') || B.get ('view') !== 'list') return;

      if (B.get ('project', 'ownerId') !== (B.get ('user', 'id') || 'local')) return;

      if (! dale.stop (B.get ('list', 'items') || [], true, function (file) {
         return file.name === 'extend-client.js';
      })) return;

      B.call (x, 'set', 'extendClient', true);
      B.call (x, 'get', '/f/extend-client.js', function (x, error, rs) {
         if (! B.get ('extendClient') || B.get ('view') !== 'list') return;
         if (error) return B.call (x, 'snackbar', 'error', 'There was a problem loading extend-client.js');

         try {
            // Run in global scope, with access to B, views, etc.
            window.eval (rs.body + '\n//# sourceURL=extend-client.js');
         }
         catch (error) {
            B.call (x, 'snackbar', 'error', 'There was a problem running extend-client.js');
         }
      });
   }],

   ['create', 'project', function (x) {
      var name = B.get ('new', 'project', 'name').trim ();
      if (name.length === 0) return B.call (x, 'snackbar', 'error', 'Please enter a project name');

      B.call (x, 'snackbar', 'ok', 'Creating new project...');

      B.call (x, 'post', '/project', {engine: B.get ('new', 'project', 'engine'), name: name}, function (x, error, rs) {
         if (error) return B.call (x, 'snackbar', 'error', 'Failed to create project');

         B.call (x, 'snackbar', 'clear');

         B.call (x, 'rem', 'new', 'project');

         window.location.href = window.location.protocol + '//' + (rs.body.subdomain || rs.body.id) + '.' + baseHost + '/#/f/#lp/main.md';
      });
   }],

   ['change', ['new', 'project'], {priority: -1000}, function (x) {
      if (B.get ('new', 'project') !== undefined) c ('#new-project-input').focus ();
   }],

   ['start', 'project', function (x) {
      if ((B.get ('user', 'engines') || []).length > 1) B.call (x, 'read', 'engines');
      if ((B.get ('user', 'engines') || []).length) return B.call (x, 'set', ['new', 'project'], {engine: B.get ('user', 'engines') [0]});
      if (B.get ('user', 'creator')) {
         B.call (x, 'snackbar', 'error', 'Create an engine first');
         return B.call (x, 'navigate', 'settings');
      }
      B.call (x, 'set', ['show', 'subscribe'], true);
   }],

   ['edit', 'project', function (x) {
      var edit = B.get ('edit', 'project');
      var name = edit.name.trim ();
      if (! name) return;

      B.call (x, 'put', '/project', {id: edit.id, name: name}, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', 'Failed to rename project');
         B.call (x, 'rem', 'edit', 'project');
         B.call (x, 'read', 'project');
         B.call (x, 'snackbar', 'ok', 'Project renamed');
      });
   }],

   ['remove', 'project', function (x, project) {
      if (! confirm ('Delete project "' + project.name + '"? This cannot be undone.')) return;

      B.call (x, 'snackbar', 'yellow', 'Deleting project...', 'keep');
      B.call (x, 'delete', '/project/' + project.id, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', 'Failed to delete project');
         B.call (x, 'read', 'project');
         B.call (x, 'snackbar', 'ok', 'Project deleted');
      });
   }],

   ['download', 'project', function (x, project) {
      B.call (x, 'snackbar', 'yellow', 'Preparing download...', 'keep');
      B.call (x, 'post', '/project/run', {read: true, command: 'cd /project && python3 -m zipfile -c /dev/stdout . | base64 -w 0'}, function (x, error, rs) {
         if (error || rs.body.code) return B.call (x, 'snackbar', 'error', 'Failed to download project');
         var bytes = Uint8Array.fromBase64 (rs.body.stdout);
         rs.body.stdout = undefined;
         var stamp = new Date ().toISOString ().slice (0, 19).replace (/[-:]/g, '').replace ('T', '-');
         var link = document.createElement ('a');
         link.download = 'vibey-backup-' + stamp + '-' + project.name + '.zip';
         link.href = URL.createObjectURL (new Blob ([bytes], {type: 'application/zip'}));
         link.click ();
         setTimeout (function () {URL.revokeObjectURL (link.href)}, 60000);
         B.call (x, 'snackbar', 'clear');
      });
   }],

   ['keydown', '*', function (x, ev) {

      if (B.get ('view') !== 'list') return;

      if (ev.key === 'Enter' && c ('#create-project') && ! c ('#create-project').disabled) return B.call (x, 'create', 'project');
      if (ev.key === 'Enter' && c ('#rename-project') && ! c ('#rename-project').disabled) return B.call (x, 'edit', 'project');

      if (ev.key === 'Escape') B.call (x, 'rem', 'show', 'subscribe');
      if (ev.key === 'Escape') B.call (x, 'rem', 'edit', 'project');

      if (B.get ('new', 'project') === undefined) return;

      if (ev.key === 'Escape') return B.call (x, 'rem', 'new', 'project');
      if (! c ('#create-project').disabled) shortcut ('e', ev, x, 'create', 'project');
      if (ev.metaKey && ev.key === 'd') {
         ev.preventDefault ();
         c ('#dice-project').click ();
      }

   }],

   // *** FILES ***

   ['change', ['list', 'items'], {priority: -1000}, function (x) {
      B.call (x, 'read', 'hash');
   }],

   ['keydown', '*', function (x, ev) {

      if (B.get ('view') !== 'list') return;
      if (B.get ('new', 'project') !== undefined || B.get ('edit', 'project') || B.get ('show', 'subscribe')) return;

      var p = B.get ('files', 1, 'focus') ? 1 : 0, full = B.get ('files', 0, 'full') ? 0 : B.get ('files', 1, 'full') ? 1 : undefined, names = [B.get ('files', 0, 'name'), B.get ('files', 1, 'name')];

      var recipient = ev.target && ev.target.closest && ev.target.closest ('.chat-recipient');
      if (recipient && ! ev.isComposing && ! ev.altKey && ! ev.ctrlKey && ! ev.metaKey) {
         if (ev.key === 'Escape') {
            ev.preventDefault ();
            ev.target.blur ();
            return;
         }
         var options = Array.from (recipient.querySelectorAll ('.chat-recipient-options button'));
         var exact = options.filter (function (option) {return option.textContent === ev.target.value.trim ().toLowerCase ()});
         if (ev.key === 'Enter' && /^chat-to-\d$/.test (ev.target.id) && (options.length === 1 || exact.length)) {
            ev.preventDefault ();
            (exact [0] || options [0]).click ();
            return;
         }
         if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
            if (! options.length) return;

            ev.preventDefault ();
            var index = options.indexOf (document.activeElement);
            if (index === -1) index = ev.key === 'ArrowDown' ? 0 : options.length - 1;
            else index = (index + (ev.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
            options [index].focus ();
            return;
         }
      }

      if (ev.metaKey && ev.key === '/') {
         var search = c ('#search-text-' + (p + 1)) || c ('#search-messages-' + (p + 1));
         if (search && document.activeElement !== search) {
            ev.preventDefault ();
            search.focus ();
            return search.select ();
         }
         return B.call (x, 'set', ['search', 'content', p, 'query'], B.get ('search', 'content', p, 'query') === undefined ? '' : undefined);
      }

      if (ev.target && ev.target.id === 'search-text-' + (p + 1) && ! ev.isComposing) {
         if (ev.key === 'Escape') {
            ev.preventDefault ();
            ev.target.value = '';
            var position = editor [p] && editor [p].getCursor ('to');
            B.call (x, 'set', ['search', 'content', p, 'query'], '');
            if (position) {
               editor [p].setCursor (position);
               editor [p].focus ();
            }
            return;
         }
         if (ev.key === 'Enter') {
            ev.preventDefault ();
            return B.call (x, 'find', 'content', p, ev.shiftKey);
         }
      }

      if (ev.metaKey && ev.key === 'd' && c ('#chat-to-' + (p + 1))) {
         ev.preventDefault ();
         c ('#chat-to-' + (p + 1)).focus ();
         c ('#chat-to-' + (p + 1)).select ();
         return;
      }

      if (ev.metaKey && ev.key === 'Enter' && c ('#chat-editor-' + (p + 1))) {
         ev.preventDefault ();
         return B.call (x, 'create', 'message', p, B.get ('messages', p, 'to'), B.get ('messages', p, 'body'));
      }

      if (ev.key === 'Enter' && c ('#create-file') && ! c ('#create-file').disabled) return B.call (x, 'create', 'file');
      if (ev.key === 'Enter' && c ('#edit-file') && ! c ('#edit-file').disabled) return B.call (x, 'rename', 'file', B.get ('edit', 'file', 'oldName'), B.get ('edit', 'file', 'newName').trim ());

      if (ev.target && ev.target.isContentEditable && ev.metaKey && inc (['b', 'i', 'u'], ev.key)) return ev.key === 'u' ? ev.preventDefault () : undefined;
      shortcut ('b', ev, x, 'navigate', 'home');
      shortcut ('h', ev, x, 'navigate', 'home');
      if (names [p]) shortcut ('\\', ev, x, 'go', 'list', {[p]: {full: full === undefined, name: names [p]}});
      if (names [p]) shortcut ('0', ev, x, 'go', 'list', {[p]: undefined});
      if (ev.metaKey && /^[1-8]$/.test (ev.key) && c ('#tile-' + ev.key)) {
         ev.preventDefault ();
         c ('#tile-' + ev.key).click ();
      }
      if (ev.metaKey && ev.key === '9' && c ('#pane-' + ((full === undefined ? p : full) + 1))) {
         ev.preventDefault ();
         c ('#pane-' + ((full === undefined ? p : full) + 1)).click ();
      }
      if (ev.key === 'Escape' && full !== undefined && ! (editor [full] && editor [full].hasFocus ())) return B.call (x, 'go', 'list', {[full]: {name: names [full]}});

      if (B.get ('new', 'file') === undefined) {
         if (ev.metaKey && ev.key === 's') {
            ev.preventDefault ();
            if (c ('#search-file')) c ('#search-file').focus ();
         }
         if (c ('#messages-' + (p + 1))) {
            shortcut ('o', ev, x, 'scroll', 'chat', p, -1);
            shortcut ('i', ev, x, 'scroll', 'chat', p, 1);
         }
         else if (names [p]) shortcut ('i', ev, x, 'set', ['files', p, 'mode'], (B.get ('files', p, 'mode') || 'view') === 'edit' ? 'view' : 'edit');
         if (ev.metaKey && ev.key === 'e') {
            ev.preventDefault ();
            B.call (x, 'set', ['new', 'file'], '');
            B.call (x, 'set', ['new', 'type'], 'chat');
         }
         if (ev.metaKey && ev.key === 'm' && editor [p]) {
            ev.preventDefault ();
            if (editor [p].hasFocus ()) editor [p].getInputField ().blur ();
            else editor [p].focus ();
         }
         if (names [p]) shortcut ('u', ev, x, 'remove', 'file', names [p]);
         if (ev.metaKey && (ev.key === 'j' || ev.key === 'k')) {
            var step = c ('#' + (ev.key === 'j' ? 'next' : 'previous') + '-file-' + (p + 1));
            if (step) {
               ev.preventDefault ();
               step.click ();
            }
         }
         if (names [p] && ! B.get ('edit', 'file') && ! B.get ('project', 'read')) shortcut ('y', ev, x, 'set', ['edit', 'file'], {
            newName: names [p],
            oldName: names [p],
         });
      }

      if (B.get ('new', 'file') !== undefined) {
         if (ev.key === 'Escape') return B.call (x, 'rem', 'new', ['file', 'upload']);
         if (c ('#create-file') && ! c ('#create-file').disabled) shortcut ('e', ev, x, 'create', 'file');
         shortcut ('f', ev, x, 'set', ['new', 'type'], 'file');
         shortcut ('i', ev, x, 'set', ['new', 'type'], 'chat');
         shortcut ('x', ev, x, 'rem', 'new', ['file', 'upload']);
         if (ev.metaKey && (ev.key === 'u' || ev.key === 'r')) {
            var input = c (ev.key === 'u' ? '#upload-file' : '#upload-folder');
            if (input) {
               ev.preventDefault ();
               input.click ();
            }
         }
      }

      if (B.get ('edit', 'file') !== undefined) {
         if (ev.key === 'Escape') return B.call (x, 'rem', 'edit', 'file');
      }
   }],

   ['change', ['new', 'file'], {priority: -1000}, function (x) {
      if (B.get ('new', 'file') !== undefined) c ('#new-file-input').focus ();
   }],

   ['change', ['edit', 'file'], {priority: -1000}, function (x) {
      if (B.get ('edit', 'file') !== undefined) c ('#edit-file-input').focus ();
   }],

   ['read', 'project', function (x, poll, cb) {
      if (! B.get ('list', 'items')) {
         B.call (x, 'mset', ['list', 'items'], []); // Set it to an empty array to prevent multiple in-flight calls.
         B.call (x, 'set', ['list', 'loading'], true);
      }
      B.call (x, 'get', '/project', function (x, error, rs) {
         B.call (x, 'rem', 'list', 'loading');
         if (error) return poll ? cb () : B.call (x, 'snackbar', 'error', 'There was a problem loading files');
         var access = rs.body.project.access;
         B.call (x, 'set', ['project', 'id'], rs.body.project.id);
         B.call (x, 'set', ['project', 'pseudo'], rs.body.project.pseudo ? rs.body.project.id : undefined);
         B.call (x, 'set', ['list', 'projects'], rs.body.projects);
         B.call (x, 'set', ['project', 'name'], rs.body.project.pseudo ? (rs.body.project.id === 'public' ? 'public' : B.get ('user', 'username') || 'home') : rs.body.project.name);
         B.call (x, 'set', ['project', 'ownerId'], rs.body.project.ownerId);
         // Read-only unless the caller owns the project or has a write grant, even a prefix-scoped one.
         B.call (x, 'set', ['project', 'read'], rs.body.project.pseudo || access && ! dale.stop (access, true, function (grant) {
            return grant.split (':') [0] === 'write';
         }) ? true : undefined);
         B.call (x, 'set', 'apps', rs.body.apps);
         var mtimes = dale.obj (B.get ('list', 'items') || [], function (file) {return [file.name, file.mtime]});
         dale.go (rs.body.files, function (file) {
            if (mtimes [file.name] !== undefined && mtimes [file.name] !== file.mtime) B.call (x, 'rem', ['list', 'previews'], file.name);
         });
         B.call (x, 'set', ['list', 'items'], rs.body.files);

         // Second line: bytes that clearing history would free, measured against a fresh single-commit repository.
         // Read-only projects cannot run commands.
         if (! poll && ! B.get ('project', 'read')) B.call (x, 'post', '/project/run', {
            read: true,
            command: "du -sk /project && (cd /project && tmp=$(mktemp -d) && trap 'rm -rf \"$tmp\"' EXIT && git init -q -b main \"$tmp\" && export GIT_DIR=\"$tmp/.git\" GIT_WORK_TREE=/project && git add -A && git -c user.name=vibey -c user.email=vibey@local commit --allow-empty -qm Estimate && git gc --quiet && du -sk /project/.git \"$tmp/.git\" | awk 'NR == 1 {before = $1} NR == 2 {printf \"%.0f\\n\", (before - $1) * 1024}')",
         }, function (x, error, rs) {
            if (error || rs.body.code) return;
            var match = /^\s*(\d+)\s[^\n]*\n(-?\d+)/.exec (rs.body.stdout || '');
            if (! match) return;
            B.call (x, 'set', ['project', 'size', 'bytes'], Number (match [1]) * 1024);
            B.call (x, 'set', ['project', 'size', 'history'], Math.max (0, Number (match [2])));
         });

         B.call (x, 'read', 'clientExtension');
         if (! B.get ('user', 'anonymous') && ! rs.body.project.pseudo) B.call (x, 'read', 'recentProjects');
         if (poll) cb ();
      });
   }],

   ['change', [/^(list|search|view)$/], {match: B.changeResponder}, function (x) {
      if (B.get ('view') !== 'list' || x.path [1] === 'previews') return;
      var prefix = B.get ('search', 'list', 'folder') ? B.get ('search', 'list', 'folder') + '/' : '';
      var search = B.get ('search', 'list', 'query');
      var seen = {}, shown = 0, limit = B.get ('list', 'limit') || pageSize;
      dale.go (dale.fil (B.get ('list', 'items'), undefined, function (file) {
         if (file.name.indexOf (prefix) !== 0) return;
         if (search) return (search !== search.toLowerCase () ? file.name : file.name.toLowerCase ()).indexOf (search) !== -1 && shown++ < limit ? file : undefined;
         var rest = file.name.slice (prefix.length).split ('/');
         if (rest.length === 1) return shown++ < limit ? file : undefined;
         if (seen [rest [0]] === undefined) seen [rest [0]] = shown++ < limit ? 0 : false;
         if (seen [rest [0]] === false || seen [rest [0]]++ > folderPreviewLimit) return;
         return file;
      }), async function (file) {
         if (/\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i.test (file.name)) return;
         if (B.get ('list', 'previews', file.name) !== undefined) return;
         if (/\.(m4a|mov|mp3|mp4|ogg|pdf|wav|webm)$/i.test (file.name)) return B.call (x, 'set', ['list', 'previews', file.name], false);
         if (! file.size) return B.call (x, 'set', ['list', 'previews', file.name], '');
         B.call (x, 'set', ['list', 'previews', file.name], null);
         var chat = /\.chat\.md$/.test (file.name);
         var html = /\.html?$/i.test (file.name);
         var rs = await fetch ('/f/' + filePath (file.name) + '?raw=1', html ? undefined : {headers: {range: chat ? 'bytes=-12000' : 'bytes=0-11999'}});
         if (! rs.ok && rs.status !== 416) return B.call (x, 'set', ['list', 'previews', file.name], '');
         var bytes = new Uint8Array (await rs.arrayBuffer ());
         var start = 0;
         while (chat && start < 3 && (bytes [start] & 0xC0) === 0x80) start++;
         try {
            var text = new TextDecoder ('utf-8', {fatal: true}).decode (bytes.subarray (start), {stream: true});
         }
         catch (error) {
            return B.call (x, 'set', ['list', 'previews', file.name], false);
         }
         if (text.indexOf ('\u0000') !== -1) return B.call (x, 'set', ['list', 'previews', file.name], false);
         B.call (x, 'set', ['list', 'previews', file.name], chat ? text.slice (-3000) : text.slice (0, html ? undefined : 3000));
      });
   }],

   ['read', 'recentProjects', function (x) {
      B.call (x, 'get', '/project/recent', function (x, error, rs) {
         if (! error) B.call (x, 'set', ['recent', 'projects'], rs.body);
      });
   }],

   ['read', 'file', async function (x, index) {
      var name = B.get ('files', index, 'name');
      content [index] = undefined;
      if (name === undefined || name === '') return;

      B.call (x, 'set', ['sqlite', index], undefined);
      B.call (x, 'change', ['files', index, 'content']);

      // Wait for this file's previous edits to finish before loading potentially stale server content.
      if ((B.get ('fileEdits') || []).some (function (edit) {
         return edit.file === name;
      })) return;

      if (/^APP:\d+$/.test (name) || /\.(avif|bmp|gif|jpe?g|m4a|mov|mp3|mp4|ogg|pdf|png|wav|webm|webp)$/i.test (name)) return;

      try {
         // TODO: replace with c.ajax when cocholate supports responseType
         var url = '/f/' + filePath (name) + '?raw=1';
         var rs = await fetch (url, {headers: {range: 'bytes=0-4095'}});
         if (! rs.ok && rs.status !== 416) throw rs;
         var newContent = new Uint8Array (await rs.arrayBuffer ());
         var range = rs.headers.get ('content-range');
         var total = range ? Number (range.split ('/') [1]) : newContent.length;
         var text = newContent.indexOf (0) === -1;
         if (text) try {
            new TextDecoder ('utf-8', {fatal: true}).decode (newContent, {stream: true});
         }
         catch (error) {
            text = false;
         }
         if (newContent.length < total && (text || new TextDecoder ().decode (newContent.subarray (0, 16)) === 'SQLite format 3\u0000')) {
            rs = await fetch (url);
            if (! rs.ok) throw rs;
            newContent = new Uint8Array (await rs.arrayBuffer ());
         }
         if (B.get ('files', index, 'name') !== name) return;
         B.call (x, 'mset', ['files', index, 'size'], total);
         if (newContent.indexOf (0) === -1) {
            try {
               newContent = new TextDecoder ('utf-8', {fatal: true, ignoreBOM: true}).decode (newContent);
            }
            catch (error) {
               // Invalid UTF-8: keep the original bytes for the binary view.
            }
         }
         if (B.get ('files', index, 'name') !== name) return;
         content [index] = newContent;
         if (newContent instanceof Uint8Array && new TextDecoder ().decode (newContent.subarray (0, 16)) === 'SQLite format 3\u0000') {
            B.call (x, 'set', ['sqlite', index], {name: name, page: 0});
            B.call (x, 'query', 'sqlite', index);
         }
         if (type (newContent) === 'string' && /\.chat\.md$/.test (name) && ! (B.get ('messages', index, 'to') || '').trim ()) {
            var entries = newContent.split (/^əəə head [0-9a-f-]{36}\n/im).slice (1).reverse ();
            var recipient = dale.stopNot (entries, undefined, function (entry) {
               var body = entry.match (/^əəə body [0-9a-f-]{36}\n/im);
               if (! body) return;
               var head = entry.slice (0, body.index);
               var from = head.match (/^from (.+)$/m);
               if (! from || /^(ai-|shell$|systemPrompt$|main\.md$)/.test (from [1])) return;
               var to = head.match (/^to (.+)$/m);
               to = to ? to [1].trim () : '';
               if (to === 'shell') return to;
               return dale.stopNot (models, undefined, function (m) {
                  if (to === 'ai-' + m.model && modelCredential (m, B.get ('user', 'credentials'))) return to;
               }) || 'all';
            }) || 'all';
            B.call (x, 'set', ['messages', index, 'to'], recipient);
         }
         B.call (x, 'change', ['files', index, 'content']);
         if (/\.chat\.md$/.test (name)) requestAnimationFrame (function () {
            if (B.get ('view') !== 'list' || B.get ('files', index, 'name') !== name) return;
            var messages = c ('#messages-' + (index + 1));
            if (messages) messages.scrollTop = messages.scrollHeight;
         });
      }
      catch (error) {
         if (B.get ('files', index, 'name') !== name) return;
         B.call (x, 'snackbar', 'error', 'There was a problem loading the file');
      }
   }],

   ['query', 'sqlite', async function (x, index) {
      var name = B.get ('sqlite', index, 'name');
      try {
         if (! window.initSqlJs) await new Promise (function (resolve, reject) {
            var script = document.createElement ('script');
            script.src = 'assets/sql.js/dist/sql-wasm.js';
            script.onload = resolve;
            script.onerror = reject;
            document.body.appendChild (script);
         });
         var SQL = await initSqlJs ({locateFile: function (file) {return 'assets/sql.js/dist/' + file}});
      }
      catch (error) {
         return B.call (x, 'set', ['sqlite', index, 'error'], 'There was a problem loading the SQLite viewer');
      }
      if (B.get ('sqlite', index, 'name') !== name) return;

      var state = B.get ('sqlite', index), db, page, result = {name: name, page: state.page, query: state.query};
      try {
         db = new SQL.Database (content [index]);
         result.tables = dale.go ((db.exec ("SELECT name FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY name") [0] || {values: []}).values, function (row) {return row [0]});
         result.table = inc (result.tables, state.table) ? state.table : result.tables [0];
         if (state.query) {
            page = db.exec (state.query).pop ();
            result.columns = page ? page.columns : [];
            result.count = page ? page.values.length : 0;
            result.pages = 1;
         }
         else if (result.table !== undefined) {
            var table = '"' + result.table.replace (/"/g, '""') + '"';
            result.count = db.exec ('SELECT COUNT(*) FROM ' + table) [0].values [0] [0];
            result.pages = Math.max (1, Math.ceil (result.count / 100));
            page = db.exec ('SELECT * FROM ' + table + ' LIMIT 100 OFFSET ?', [state.page * 100]) [0];
            result.columns = page ? page.columns : dale.go ((db.exec ('PRAGMA table_info(' + table + ')') [0] || {values: []}).values, function (row) {return row [1]});
         }
         result.rows = dale.go (page ? page.values : [], function (row) {
            return dale.go (row, function (cell) {
               return cell instanceof Uint8Array ? '[BLOB ' + cell.length + ' bytes]' : cell;
            });
         });
      }
      catch (error) {
         result.error = error.message;
      }
      if (db) db.close ();
      B.call (x, 'set', ['sqlite', index], result);
   }],

   ['download', 'file', function (x, index) {
      var file = B.get ('files', index);
      if (! file || ! file.name) return;

      var link = document.createElement ('a');
      link.download = file.name.split ('/').pop ();
      link.href = '/f/' + filePath (file.name) + '?raw=1';
      document.body.appendChild (link);
      link.click ();
      link.remove ();
   }],

   ['edit', 'file', function (x, index, newContent) {
      var name = B.get ('files', index, 'name');
      var chunks = function (before, after) {
         if (before === after) return [];
         if (! before || before === '[EOF]') return [{overwrite: true, content: after}];

         var lines = function (text) {
            return text.match (/[^\n]*\n|[^\n]+$/g) || [];
         };
         // TODO: Remove this sentinel workaround once gotoB fixes B.diff dropping leading additions (backtracking needs x > 0 || D > 0, not just x > 0).
         var current = lines (before), sentinel = {};
         var diff = B.diff ([sentinel].concat (current), [sentinel].concat (lines (after)));
         if (diff === false) return false;
         diff.shift ();

         var edits = [], position = 0, removed = 0, added = [];
         dale.go (diff.concat ([['keep']]), function (entry) {
            if (entry [0] === 'rem') return removed++;
            if (entry [0] === 'add') return added.push (entry [1]);
            if (removed || added.length) {
               var end = position + removed, above = position, below = end;
               var oldText = current.slice (position, end).join ('');
               var newText = added.join ('');
               while (true) {
                  var first = before.indexOf (oldText);
                  if (oldText && oldText !== '[EOF]' && before.indexOf (oldText, first + 1) === -1) break;
                  if (above > 0) {
                     above--;
                     oldText = current [above] + oldText;
                     newText = current [above] + newText;
                  }
                  if (below < current.length) {
                     oldText += current [below];
                     newText += current [below];
                     below++;
                  }
               }
               edits.push ({oldText: oldText, newText: newText});
               current = current.slice (0, position).concat (added, current.slice (end));
               before = current.join ('');
               position += added.length;
               removed = 0;
               added = [];
            }
            position++;
         });
         return edits;
      };

      var edits = chunks (content [index], newContent);
      if (edits === false) edits = [{overwrite: true, content: newContent}];
      if (! edits.length) return;

      var queue = B.get ('fileEdits');
      if (! queue) {
         queue = [];
         B.call (x, 'mset', 'fileEdits', queue);
      }
      var idle = queue.length === 0;
      dale.go (edits, function (edit) {
         edit.file = name;
         edit.index = index;
         queue.push (edit);
      });
      content [index] = newContent;
      if (! idle) return;

      var next = function () {
         var edit = queue [0];
         if (! edit) return;
         var write = edit.overwrite;
         var body = {path: edit.file};
         if (write) body.content = edit.content;
         else {
            body.oldText = edit.oldText;
            body.newText = edit.newText;
         }
         B.call (x, 'post', write ? '/project/write' : '/project/edit', body, function (x, error) {
            var selected = B.get ('files', edit.index, 'name') === edit.file;
            if (error) {
               console.error ('Error saving file', edit.file, error);
               dale.go (queue.slice (), function (entry) {
                  if (entry.file === edit.file) queue.splice (queue.indexOf (entry), 1);
               });
               if (selected && content [edit.index] !== undefined && editor [edit.index] && c ('#file-editor-' + (edit.index + 1)) && confirm (
                  'Could not save ' + edit.file + '.\n\nOK: overwrite with your local version.\nCancel: load the server version.'
               )) {
                  queue.unshift ({file: edit.file, index: edit.index, overwrite: true, content: editor [edit.index].getValue ()});
               }
               else {
                  B.call (x, 'snackbar', 'error', 'Could not save ' + edit.file);
                  if (selected) content [edit.index] = undefined;
               }
            }
            else queue.shift ();

            var pending = queue.some (function (entry) {
               return entry.file === edit.file;
            });
            if (selected && ! pending && content [edit.index] === undefined) B.call (x, 'read', 'file', edit.index);
            next ();
         });
      };
      next ();
   }],

   ['write', 'file', function (x, name, newContent, New) {
      B.call (x, 'post', '/project/write', {path: name, content: newContent}, function (x, error, rs) {
         if (error) return B.call (x, 'snackbar', 'error', 'There was a problem ' + (New ? 'creating' : 'saving') + ' the file');

         if (New) {
            B.call (x, 'open', 'file', name);
            B.call (x, 'read', 'project');
         }
         if (! New) dale.go ([0, 1], function (index) {
            if (B.get ('files', index, 'name') === name) content [index] = newContent;
         });

         dale.go (B.get ('list', 'items') || [], function (file, index) {
            if (file.name === name) {
               B.call (x, 'set', ['list', 'items', index, 'mtime'], Date.now ());
               B.call (x, 'set', ['list', 'items', index, 'size'], new TextEncoder ().encode (newContent).length);
            }
         });
      });
   }],

   ['create', 'file', function (x) {
      if (B.get ('new', 'upload')) {
         B.call (x, 'upload', 'file', B.get ('new', 'upload'));
         return B.call (x, 'rem', 'new', ['file', 'upload']);
      }
      if (B.get ('new', 'file').trim ().length === 0) return B.call (x, 'snackbar', 'error', 'Please enter a name');

      var name = newFileName (B.get ('new', 'file'), B.get ('new', 'type'));

      B.call (x, 'write', 'file', name, '', 'new');

      B.call (x, 'add', ['list', 'items'], {name}); // Put the file in the list temporarily until the project is read again, so we can navigate to it.

      B.call (x, 'rem', 'new', 'file');
   }],

   ['clear', 'history', function (x) {
      var projectSize = B.get ('project', 'size') || {};
      if (! confirm ('Clear the history of this project?' + (projectSize.history === undefined ? '' : ' This frees about ' + size (projectSize.history) + '.') + ' Past versions will be gone; current files stay. This cannot be undone.')) return;

      B.call (x, 'snackbar', 'yellow', 'Clearing history...', 'keep');
      B.call (x, 'post', '/project/run', {
         read: true,
         command: 'cd /project && rm -rf .git && git init -q -b main && git config user.name vibey && git config user.email vibey@local && git add -A && git commit -qm "Fresh start" && git gc --quiet',
      }, function (x, error, rs) {
         if (error || rs.body.code) return B.call (x, 'snackbar', 'error', 'Failed to clear history');
         B.call (x, 'set', ['project', 'size'], {bytes: Math.max (0, (projectSize.bytes || 0) - (projectSize.history || 0))});
         B.call (x, 'snackbar', 'ok', 'History cleared');
      });
   }],

   ['remove', 'file', function (x, name) {
      if (! confirm ('Delete file "' + name + '"? This cannot be undone.')) return;

      var path = "'" + ('/project/' + name).replace (/'/g, "'\\''") + "'";
      B.call (x, 'post', '/project/run', {command: 'rm -- ' + path}, function (x, error, rs) {
         if (error || rs.body.code) return B.call (x, 'snackbar', 'error', 'Failed to delete file');
         B.call (x, 'read', 'project');
         if (inc ([B.get ('files', 0, 'name'), B.get ('files', 1, 'name')], name)) B.call (x, 'go', 'list', dale.obj ([0, 1], function (index) {
            if (B.get ('files', index, 'name') === name) return [index, undefined];
         }));
      });
   }],

   ['remove', 'folder', function (x, folder) {
      if (! confirm ('Delete folder "' + folder.name + '" and its ' + folder.count + (folder.count === 1 ? ' file' : ' files') + '? This cannot be undone.')) return;

      var path = "'" + ('/project/' + folder.name).replace (/'/g, "'\\''") + "'";
      B.call (x, 'post', '/project/run', {command: 'rm -rf -- ' + path}, function (x, error, rs) {
         if (error || rs.body.code) return B.call (x, 'snackbar', 'error', 'Failed to delete folder');
         B.call (x, 'read', 'project');
         if (dale.stop ([0, 1], true, function (index) {
            return (B.get ('files', index, 'name') || '').indexOf (folder.name + '/') === 0;
         })) B.call (x, 'go', 'list', dale.obj ([0, 1], function (index) {
            if ((B.get ('files', index, 'name') || '').indexOf (folder.name + '/') === 0) return [index, undefined];
         }));
      });
   }],

   ['rename', 'file', function (x, oldName, newName) {

      if (dale.stop (newName.split ('/'), true, function (part) {
         return part === '..' || part === '.' || part === '.git' || part === '';
      })) return B.call (x, 'snackbar', 'error', 'Please enter a valid relative file path');

      var quote = function (value) {
         return "'" + value.replace (/'/g, "'\\''") + "'";
      }
      var source = quote ('/project/' + oldName);
      var target = quote ('/project/' + newName);
      var oldFolder = oldName.split ('/').slice (0, -1).join ('/');
      var newFolder = quote ('/project/' + newName.split ('/').slice (0, -1).join ('/'));

      var command = '{ mkdir -p -- ' + newFolder + ' && mv -nT -- ' + source + ' ' + target + ' && test ! -e ' + source + ' && test ! -L ' + source + '; } || exit 1';
      if (oldFolder) command += '; rmdir -- ' + quote ('/project/' + oldFolder) + ' 2>/dev/null || true';

      B.call (x, 'post', '/project/run', {
         command: command,
      }, function (x, error, rs) {
         if (error || rs.body.code) return B.call (x, 'snackbar', 'error', 'Failed to rename file: check if there is a file in the way of the path you are setting');
         B.call (x, 'rem', 'edit', 'file');
         B.call (x, 'add', ['list', 'items'], {name: newName}); // Put the file in the list temporarily until the project is read again, so we can navigate to it.
         B.call (x, 'read', 'project');
         var moved = function (name) {return name === oldName || (name || '').indexOf (oldName + '/') === 0;};
         if (moved (B.get ('files', 0, 'name')) || moved (B.get ('files', 1, 'name'))) B.call (x, 'go', 'list', dale.obj ([0, 1], function (index) {
            if (moved (B.get ('files', index, 'name'))) return [index, {full: B.get ('files', index, 'full'), name: newName + B.get ('files', index, 'name').slice (oldName.length)}];
         }));
      });
   }],

   // Each call adds a batch to the upload queue; a file whose name and size match one already in the project is skipped as already uploaded.
   // options.prefix replaces each file's relative path with prefix + file name; options.cb receives the written names by index (undefined for failures) instead of refreshing and navigating.
   ['upload', [/^(file|folder)$/], function (x, files, options) {
      if (! files || ! files.length) return;
      var folder = (B.get ('new', 'file') || '').trim ().replace (/^\/+|\/+$/g, '');
      var batch = {options: options || {}};
      batch.entries = dale.go (files, function (file) {
         var name = batch.options.prefix !== undefined ? batch.options.prefix + file.name : (folder ? folder + '/' : '') + (file.webkitRelativePath || file.name);
         var uploaded = dale.stop (B.get ('list', 'items') || [], true, function (item) {
            return item.name === name && item.size === file.size;
         });
         return {batch: batch, file: file, name: name, status: uploaded ? 'skipped' : 'queued'};
      });
      B.call (x, 'set', 'upload', (B.get ('upload') || []).concat (batch.entries));
      B.call (x, 'upload', 'next');
   }],

   // Starts queued files two at a time, finishes each batch once all its files settle, and clears the queue once every file has settled.
   ['upload', 'next', function (x) {
      var queue = B.get ('upload') || [];
      var settled = function (entry) {return entry.status !== 'queued' && entry.status !== 'uploading';};
      var active = queue.filter (function (entry) {return entry.status === 'uploading';}).length;

      dale.go (queue, function (entry) {
         if (entry.status !== 'queued' || active === 2) return;
         active++;
         entry.status = 'uploading';
         var body = new FormData ();
         body.append ('path', entry.name);
         body.append ('file', entry.file, 'upload');
         var settle = function (ok) {
            if (entry.status !== 'cancelled') entry.status = ok ? 'done' : 'failed';
            B.call (x, 'upload', 'next');
         };
         entry.controller = new AbortController ();
         fetch ('/project/write', {
            method: 'POST',
            headers: {'x-csrf': B.get ('user', 'csrf')},
            body: body,
            signal: entry.controller.signal,
         }).then (function (rs) {
            settle (rs.ok);
         }, function () {
            settle (false);
         });
      });

      dale.go (queue, function (entry) {
         var batch = entry.batch;
         if (batch.finished || ! batch.entries.every (settled)) return;
         batch.finished = true;
         var count = function (status) {return batch.entries.filter (function (entry) {return entry.status === status;}).length;};
         var total = batch.entries.length, cancelled = count ('cancelled'), failed = count ('failed'), skipped = count ('skipped');
         if (failed) {
            B.call (x, 'snackbar', 'error', 'Uploaded ' + count ('done') + ' of ' + total + ' files; ' + failed + ' failed' + (cancelled ? ', ' + cancelled + ' cancelled' : ''));
         }
         else if (cancelled) {
            B.call (x, 'snackbar', 'yellow', 'Uploaded ' + count ('done') + ' of ' + total + ' files; ' + cancelled + ' cancelled');
         }
         else {
            B.call (x, 'snackbar', 'ok', 'Uploaded ' + (total - skipped) + ' file' + (total - skipped === 1 ? '' : 's') + (skipped ? '; ' + skipped + ' already uploaded' : ''));
         }
         if (batch.options.cb) return batch.options.cb (dale.go (batch.entries, function (entry) {
            if (entry.status === 'done' || entry.status === 'skipped') return entry.name;
         }));
         B.call (x, 'read', 'project');
         if (total !== 1 || failed || cancelled) return;
         B.call (x, 'add', ['list', 'items'], {name: batch.entries [0].name}); // Put the file in the list temporarily until the project is read again, so we can navigate to it.
         B.call (x, 'open', 'file', batch.entries [0].name);
      });

      if (queue.every (settled)) B.call (x, 'rem', [], 'upload');
      else                       B.call (x, 'change', 'upload');
   }],

   // Marks every queued or uploading file as cancelled and aborts the uploads in flight.
   ['upload', 'cancel', function (x) {
      dale.go (B.get ('upload') || [], function (entry) {
         if (entry.status !== 'queued' && entry.status !== 'uploading') return;
         if (entry.status === 'uploading') entry.controller.abort ();
         entry.status = 'cancelled';
      });
      B.call (x, 'upload', 'next');
   }],

   ['update', 'user', function (x, body) {
      B.call (x, 'put', '/auth/user', body, function (x, error, rs) {
         if (error) return B.call (x, 'snackbar', 'error', (error.body || {}).error || 'Could not update user');
         if (rs.body.username !== undefined && rs.body.username !== B.get ('user', 'username')) B.call (x, 'snackbar', 'ok', 'Username changed to ' + rs.body.username);
         if (body.username !== undefined) B.call (x, 'rem', 'edit', 'username');
         dale.go (rs.body, function (value, key) {
            B.call (x, 'set', ['user', key], value);
         });
      });
   }],

   ['change', ['user', 'settings'], {match: B.changeResponder}, function (x) {
      if (B.get ('user', 'settings', 'vi') && ! B.get ('mobile')) vimClipboard ();
      dale.go (editor, function (instance) {
         if (instance) instance.setOption ('keyMap', B.get ('user', 'settings', 'vi') && ! B.get ('mobile') ? 'vim' : 'default');
      });
   }],

   ['change', [/^(project|files)$/], {match: B.changeResponder, priority: -1000}, function (x) {
      if (B.get ('view') !== 'list') return;
      if (x.path [0] === 'project' && x.path [1] === 'size') return;

      dale.go ([0, 1], function (index) {
         // A change to the other pane can still redraw this one, which takes its editor out of the page.
         var target = c ('#file-editor-' + (index + 1)) || c ('#chat-editor-' + (index + 1));
         if (x.path [0] === 'files' && x.path.length > 1 && x.path [1] !== index && editor [index] && target && target.contains (editor [index].getWrapperElement ())) return;

         var name = B.get ('files', index, 'name') || '';
         var focused = !! B.get ('files', index, 'focus');

         // *** EDITOR ***

         if (editor [index]) editor [index].getWrapperElement ().remove ();
         editor [index] = undefined;

         if (c ('#file-editor-' + (index + 1))) {
            editor [index] = CodeMirror (c ('#file-editor-' + (index + 1)), {
               readOnly: content [index] === undefined || !! B.get ('project', 'read'),
               keyMap: B.get ('user', 'settings', 'vi') && ! B.get ('mobile') ? 'vim' : 'default',
               lineNumbers: true,
               lineWrapping: true,
               mode: name.match (/\.js$/) ? 'javascript' : name.match (/\.py$/) ? 'python' : name.match (/\.md$/) ? 'markdown' : null,
               value: content [index] || '',
            });

            var position = B.get ('editor', 'position', B.get ('project', 'name'), name);
            if (position) editor [index].setCursor (position.line, position.ch);
            if (focused) editor [index].focus ();
            if (position) editor [index].scrollTo (position.left, position.top);
            var savePosition = function (cm) {
               B.call (x, 'mset', ['editor', 'position', B.get ('project', 'name'), name], {
                  ch: cm.getCursor ().ch,
                  left: cm.getScrollInfo ().left,
                  line: cm.getCursor ().line,
                  top: cm.getScrollInfo ().top,
               });
            };
            editor [index].on ('cursorActivity', savePosition);
            editor [index].on ('scroll', savePosition);
            var relativeLines = function (cm) {
               var current = cm.getCursor ().line + 1;
               cm.setOption ('lineNumberFormatter', function (n) {return n === current ? n : Math.abs (n - current)});
            };
            if (B.get ('user', 'settings', 'vi') && ! B.get ('mobile')) {
               editor [index].on ('cursorActivity', relativeLines);
               relativeLines (editor [index]);
            }
            editor [index].on ('change', function (cm) {
               var newContent = cm.getValue ();
               if (content [index] !== undefined && content [index] !== newContent) B.call (x, 'edit', 'file', index, newContent);
               B.call (x, 'highlight', 'content', index);
            });
         }

         if (c ('#chat-editor-' + (index + 1))) {
            var shellCommands = function () {
               if ((B.get ('messages', index, 'to') || '').trim () !== 'shell' || type (content [index]) !== 'string') return;
               var commands = dale.fil (content [index].split (/^(?=əəə head )/m), undefined, function (message) {
                  var body = message.match (/^əəə body [0-9a-f-]{36}\n/m);
                  if (body && /^to shell$/m.test (message.slice (0, body.index))) return message.slice (body.index + body [0].length).replace (/\n$/, '');
               });
               return dale.fil (commands, undefined, function (command, position) {
                  if (commands.lastIndexOf (command) === position) return command;
               });
            };
            editor [index] = CodeMirror (c ('#chat-editor-' + (index + 1)), {
               extraKeys: {
                  'Cmd-D': false,
                  Down: function (cm) {
                     var commands = cm.getCursor ().line === cm.lastLine () && ! cm.somethingSelected () && shellCommands ();
                     var current = commands ? commands.indexOf (cm.getValue ()) : -1;
                     if (current === -1) return CodeMirror.Pass;
                     cm.setValue (commands [current + 1] === undefined ? '' : commands [current + 1]);
                     cm.setCursor (0, 0);
                  },
                  Up: function (cm) {
                     var cursor = cm.getCursor ();
                     var commands = ! cursor.line && ! cursor.ch && ! cm.somethingSelected () && shellCommands ();
                     if (! commands) return CodeMirror.Pass;
                     var current = commands.indexOf (cm.getValue ());
                     var previous = commands [(current === -1 ? commands.length : current) - 1];
                     if (previous === undefined) return;
                     cm.setValue (previous);
                     cm.setCursor (0, 0);
                  },
               },
               keyMap: B.get ('user', 'settings', 'vi') && ! B.get ('mobile') ? 'vim' : 'default',
               lineWrapping: true,
               mode: 'markdown',
               value: B.get ('messages', index, 'body') || '',
            });

            editor [index].setCursor (editor [index].lineCount () - 1, Infinity);
            if (focused) editor [index].focus ();
            editor [index].on ('change', function (cm) {
               B.call (x, 'set', ['messages', index, 'body'], cm.getValue ());
            });
         }
         if (editor [index]) editor [index].on ('focus', function () {
            editor [index].refresh ();
            B.call (x, 'mrem', ['files', 1 - index], 'focus');
            B.call (x, 'mset', ['files', index, 'focus'], true);
         });
         B.call (x, 'highlight', 'content', index);
      });
   }],

   ['change', [/^(project|files)$/], {match: B.changeResponder, priority: -1000}, function (x) {
      dale.go ([0, 1], function (index) {
         var mount = c ('#client-app-' + (index + 1)), running = B.get ('clientApp', index) || {}, name = B.get ('files', index, 'name');
         if (! running.element && ! mount) return;
         if (running.element === mount && running.source === content [index]) return;
         if (running.element) {
            try {
               running.app.close ();
            }
            catch (error) {}
            c ({selector: '*', from: running.element}, function (child) {
               if (B.responders [child.id]) B.forget (child.id);
            });
            running.element.innerHTML = '';
         }
         B.call (x, 'mset', ['clientApp', index], mount ? {
            element: mount,
            name: name,
            source: content [index],
            state: running.name === name ? running.state : undefined,
         } : {
            name: running.name,
            state: running.state,
         });
         if (mount) try {
            B.call (x, 'mset', ['clientApp', index, 'app'], new Function (content [index] + '\n//# sourceURL=' + name) ());
            B.get ('clientApp', index, 'app').load (mount.id, ['clientApp', index, 'state']);
         }
         catch (error) {
            B.call (x, 'snackbar', 'error', 'There was a problem running ' + name + ': ' + error.message);
         }
      });
   }],

   ['change', ['search', 'content', /^\d$/, 'query'], function (x, query, previous) {
      var index = x.path [2];
      B.call (x, 'highlight', 'content', index);
      var viewport = c ('#messages-' + (index + 1));
      if (viewport && query === '' && previous === undefined) {
         var top = dale.stopNot (Array.from (viewport.querySelectorAll ('[id^="message-"]')), undefined, function (row) {
            if (row.getBoundingClientRect ().bottom > viewport.getBoundingClientRect ().top) return row;
         });
         B.call (x, 'mset', ['search', 'content', index, 'message'], top && top.id.slice ('message-'.length));
      }
      if (! query || ! c ('#file-editor-' + (index + 1))) return;
      editor [index].setCursor (editor [index].getCursor ('from'));
      B.call (x, 'find', 'content', index);
   }],

   ['change', ['search', 'content', /^\d$/, 'query'], {priority: -1001}, function (x, query, previous) {
      var viewport = c ('#messages-' + (x.path [2] + 1));
      var anchor = B.get ('search', 'content', x.path [2], 'message');
      if (viewport && anchor) {
         var text = (content [x.path [2]] || '').toLowerCase ();
         var rows = Array.from (viewport.querySelectorAll ('[id^="message-"]'));
         var target = dale.stopNot (rows, undefined, function (row) {
            if (text.indexOf (row.id.slice ('message-'.length)) >= text.indexOf (anchor)) return row;
         }) || rows [rows.length - 1];
         if (target) viewport.scrollTop += target.getBoundingClientRect ().top - viewport.getBoundingClientRect ().top;
      }
      if (window.CSS && CSS.highlights) {
         var ranges = [];
         dale.go (viewport && query ? Array.from (viewport.querySelectorAll ('.chat-message')) : [], function (message) {
            var walker = document.createTreeWalker (message, NodeFilter.SHOW_TEXT);
            while (walker.nextNode ()) {
               var value = query !== query.toLowerCase () ? walker.currentNode.nodeValue : walker.currentNode.nodeValue.toLowerCase ();
               for (var at = value.indexOf (query); at !== -1; at = value.indexOf (query, at + query.length)) {
                  var range = new Range ();
                  range.setStart (walker.currentNode, at);
                  range.setEnd (walker.currentNode, at + query.length);
                  ranges.push (range);
               }
            }
         });
         CSS.highlights.set ('chat-search-' + x.path [2], new Highlight (...ranges));
      }
      if (B.get ('view') !== 'list' || query === undefined || previous !== undefined) return;
      var input = c ('#search-text-' + (x.path [2] + 1)) || c ('#search-messages-' + (x.path [2] + 1));
      if (input) {
         input.focus ();
         input.select ();
      }
   }],

   ['change', 'view', {priority: -1001}, function (x) {
      B.call (x, 'highlight', 'content', 0);
      B.call (x, 'highlight', 'content', 1);
   }],

   ['highlight', 'content', function (x, index) {
      B.call (x, 'set', ['search', 'content', index, 'current'], 0);
      var instance = editor [index];
      if (B.get ('view') !== 'list' || ! instance || ! c ('#file-editor-' + (index + 1))) {
         return B.call (x, 'set', ['search', 'content', index, 'count'], 0);
      }

      var query = B.get ('search', 'content', index, 'query') || '';
      instance.operation (function () {
         if (instance.state.contentSearchCurrent) instance.state.contentSearchCurrent.clear ();
         instance.state.contentSearchCurrent = undefined;
         dale.go (instance.state.contentSearchMarks || [], function (mark) {
            mark.clear ();
         });
         instance.state.contentSearchMarks = [];
         if (! query) return;

         var cursor = instance.getSearchCursor (query, {
            ch: 0,
            line: 0,
         }, true);
         while (cursor.findNext ()) {
            instance.state.contentSearchMarks.push (instance.markText (cursor.from (), cursor.to (), {
               className: 'content-search-match',
            }));
         }
      });
      B.call (x, 'set', ['search', 'content', index, 'count'], instance.state.contentSearchMarks.length);
   }],

   ['find', 'content', function (x, index, backwards) {
      var query = B.get ('search', 'content', index, 'query') || '';
      var instance = editor [index];
      if (! query || ! instance || ! c ('#file-editor-' + (index + 1))) return;

      var cursor = instance.getSearchCursor (
         query,
         instance.getCursor (backwards ? 'from' : 'to'),
         true
      );
      if (! cursor.find (backwards)) {
         cursor = instance.getSearchCursor (query, backwards ? {
            ch: instance.getLine (instance.lastLine ()).length,
            line: instance.lastLine (),
         } : {
            ch: 0,
            line: 0,
         }, true);
         if (! cursor.find (backwards)) return;
      }

      if (instance.state.contentSearchCurrent) instance.state.contentSearchCurrent.clear ();
      instance.state.contentSearchCurrent = instance.markText (cursor.from (), cursor.to (), {
         className: 'content-search-current',
      });
      var current = dale.stopNot (instance.state.contentSearchMarks || [], undefined, function (mark, index) {
         var range = mark.find ();
         if (range && range.from.line === cursor.from ().line && range.from.ch === cursor.from ().ch) return index + 1;
      });
      B.call (x, 'set', ['search', 'content', index, 'current'], current || 0);
      instance.setSelection (cursor.from (), cursor.to ());
      instance.scrollIntoView ({
         from: cursor.from (),
         to: cursor.to (),
      });
   }],

   // *** CHATS ***

   ['cancel', 'message', function (x, index, id) {
      var name = B.get ('files', index, 'name');
      if (! name || type (content [index]) !== 'string') return;
      if (B.get ('messages', index, 'cancelling', id)) return;

      var head = content [index].match (new RegExp (
         '^əəə head ' + id + '\\n(?:(?!əəə (?:head|body) )[^\\n]*\\n)*?pending 1\\n', 'im'
      ));
      if (! head) return;

      B.call (x, 'set', ['messages', index, 'cancelling', id], true);
      B.call (x, 'post', '/project/edit', {
         newText: head [0].replace (/^pending 1$/m, 'cancelled ' + new Date ().toISOString () + '\npending 0'),
         oldText: head [0],
         path: name,
      }, function (x, error) {
         B.call (x, 'rem', ['messages', index, 'cancelling'], id);
         if (error) return B.call (x, 'snackbar', 'error', 'Could not stop the message; it may have already finished');
         if (B.get ('files', index, 'name') !== name) return;
         B.call (x, 'read', 'file', index);
      });
   }],

   ['scroll', 'chat', function (x, index, direction) {
      var viewport = c ('#messages-' + (index + 1));
      if (! viewport) return;

      var rows = Array.from (viewport.children);
      var up = direction < 0;
      if (! up) rows.reverse ();

      var top = viewport.getBoundingClientRect ().top + viewport.clientTop;
      var bottom = top + viewport.clientHeight;
      var tolerance = parseFloat (getComputedStyle (document.documentElement).fontSize) / 16;

      var target = dale.stopNot (rows, undefined, function (row, index) {
         var rect = row.getBoundingClientRect ();
         if (rect.bottom <= top + tolerance || rect.top >= bottom - tolerance) return;

         var fullyVisible = rect.top >= top - tolerance && rect.bottom <= bottom + tolerance;
         var oversized = rect.height > viewport.clientHeight;
         var aligned = Math.abs (up ? rect.top - top : rect.bottom - bottom) <= tolerance;

         if (fullyVisible || (oversized && aligned)) {
            return index === 0 ? false : rows [index - 1].getBoundingClientRect ();
         }
         return rect;
      });

      if (target) viewport.scrollTop += up ? target.top - top : target.bottom - bottom;
   }],

   ['scroll', 'message', function (x, id) {
      var row = document.getElementById ('message-' + id);
      if (row) row.scrollIntoView ({behavior: 'smooth', block: 'start'});
   }],

   ['change', [/^(content|files|view)$/], {match: B.changeResponder}, function (x) {
      dale.go ([0, 1], function (index) {
         if (inc (['content', 'files'], x.path [0]) && x.path.length > 1 && x.path [1] !== index) return;
         var name = B.get ('files', index, 'name') || '';
         var pending = [];
         if (B.get ('view') === 'list' && /\.chat\.md$/.test (name) && type (content [index]) === 'string') {
            var heads = /^əəə head ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\n([\s\S]*?)^əəə body \1\n/gim;
            var match;
            while ((match = heads.exec (content [index]))) {
               if (/^pending 1$/m.test (match [2])) pending.push (name + '/' + match [1]);
            }
         }
         B.call (x, 'mset', ['pending', index, 'messages'], pending);
         B.call (x, 'change', ['pending', index, 'messages']);
      });
   }],

   ['change', ['pending', /^\d$/, 'messages'], function (x) {
      var index = x.path [1];
      var pending = B.get ('pending', index, 'messages') || [];
      // Appends messages missing from content, in order; skips ids that are already present.
      var appendMessages = function (x, name, ids, cb) {
         var stale = function () {
            return B.get ('files', index, 'name') !== name || type (content [index]) !== 'string';
         };
         var present = function (id) {
            return new RegExp ('^əəə head ' + id + '\\n', 'im').test (content [index]);
         };
         if (! ids.length || stale ()) return cb ();
         if (present (ids [0])) return appendMessages (x, name, ids.slice (1), cb);
         B.call (x, 'get', '/project/message/' + ids [0] + '/' + filePath (name), function (x, error, rs) {
            if (error || stale ()) return cb ();
            if (! present (ids [0])) {
               content [index] += '\n' + rs.body.message;
               B.call (x, 'change', ['content', index]);
            }
            appendMessages (x, name, ids.slice (1), cb);
         });
      };
      dale.go (pending, function (key) {
         if (B.get ('pending', index, 'requests', key) !== undefined) return;
         var parts = key.split ('/');
         var id = parts.pop ();
         var name = parts.join ('/');
         var inFlight = false;

         var interval = setInterval (function () {
            if (B.get ('pending', index, 'requests', key) !== interval) return clearInterval (interval);
            if (inFlight) return;
            inFlight = true;
            B.call (x, 'get', '/project/message/' + id + '/' + filePath (name), function (x, error, rs) {
               if (error || B.get ('pending', index, 'requests', key) !== interval) return inFlight = false;
               if (B.get ('files', index, 'name') !== name || type (content [index]) !== 'string') return inFlight = false;

               var head = content [index].match (new RegExp ('^əəə head ' + id + '\\n', 'im'));
               if (! head) return inFlight = false;
               var rest = content [index].slice (head.index + head [0].length);
               var nextHead = rest.match (/^əəə head [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\n/im);
               var end = nextHead ? head.index + head [0].length + nextHead.index - 1 : content [index].length;
               var updated = content [index].slice (0, head.index) + rs.body.message + content [index].slice (end);
               if (updated !== content [index]) {
                  var body = rs.body.message.match (/^əəə body [0-9a-f-]{36}\n/im);
                  var finished = body && ! /^pending 1$/m.test (rs.body.message.slice (0, body.index));
                  var exited = /\nExit code: -?\d+\s*$/.test (rs.body.message) && ! /\nExit code: -?\d+\s*$/.test (content [index].slice (head.index, end));
                  content [index] = updated;
                  B.call (x, 'change', ['content', index]);
                  if (finished || exited) B.call (x, 'read', 'project');
               }
               appendMessages (x, name, rs.body.next, function () {
                  inFlight = false;
               });
            });
         }, 200);
         B.call (x, 'set', ['pending', index, 'requests', key], interval);
      });
      dale.go (B.get ('pending', index, 'requests') || {}, function (interval, key) {
         if (inc (pending, key)) return;
         clearInterval (interval);
         B.call (x, 'rem', ['pending', index, 'requests'], key);
      });

      clearTimeout (B.get ('pending', index, 'idle'));
      B.call (x, 'mset', ['pending', index, 'idle'], undefined);
      var name = B.get ('files', index, 'name') || '';
      if (pending.length || B.get ('view') !== 'list' || type (content [index]) !== 'string') return;
      var ids = /\.chat\.md$/.test (name) && content [index].match (/^əəə head [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/gim) || [];
      var lastId = ids.length ? ids [ids.length - 1].slice ('əəə head '.length) : undefined;
      var before = content [index];
      var timer = setTimeout (function () {
         if (B.get ('pending', index, 'idle') !== timer || B.get ('files', index, 'name') !== name) return;
         var again = function () {
            if (B.get ('pending', index, 'idle') === timer) B.call (x, 'change', ['pending', index, 'messages']);
         };
         if (! lastId) return fetch ('/f/' + filePath (name) + '?raw=1').then (function (rs) {
            return rs.ok ? rs.text () : content [index];
         }).then (function (text) {
            if (B.get ('pending', index, 'idle') !== timer || B.get ('files', index, 'name') !== name || text === content [index]) return again ();
            if (content [index] !== before || (B.get ('fileEdits') || []).some (function (edit) {return edit.file === name})) return again ();
            content [index] = text;
            var instance = editor [index];
            if (! /\.chat\.md$/.test (name) && instance && c ('#file-editor-' + (index + 1))) {
               var lines = function (text) {
                  return text.match (/[^\n]*\n|[^\n]+$/g) || [];
               };
               var sentinel = {};
               var diff = B.diff ([sentinel].concat (lines (instance.getValue ())), [sentinel].concat (lines (text)));
               if (diff === false) instance.setValue (text);
               else instance.operation (function () {
                  var line = 0, removed = 0, added = [];
                  dale.go (diff.slice (1).concat ([['keep']]), function (entry) {
                     if (entry [0] === 'rem') return removed++;
                     if (entry [0] === 'add') return added.push (entry [1]);
                     if (removed || added.length) instance.replaceRange (added.join (''), {line: line, ch: 0}, {line: line + removed, ch: 0});
                     line += added.length + 1;
                     removed = 0;
                     added = [];
                  });
               });
            }
            else B.call (x, 'change', ['files', index, 'content']);
            B.call (x, 'change', ['content', index]);
         }, again);
         B.call (x, 'get', '/project/message/' + lastId + '/' + filePath (name), function (x, error, rs) {
            if (B.get ('pending', index, 'idle') !== timer || B.get ('files', index, 'name') !== name) return;
            if (error) return again ();
            var head = content [index].match (new RegExp ('^əəə head ' + lastId + '\\n', 'im'));
            var updated = head ? content [index].slice (0, head.index) + rs.body.message : content [index];
            if (updated !== content [index]) {
               content [index] = updated;
               B.call (x, 'change', ['content', index]);
            }
            appendMessages (x, name, rs.body.next, again);
         });
      }, 2000);
      B.call (x, 'mset', ['pending', index, 'idle'], timer);
   }],

   // Before views redraw: remember whether each chat was at the bottom, since large appends (tool calls) grow it by more than the threshold, and where each rendered file was scrolled to.
   ['change', [/^(content|files)$/], {match: B.changeResponder, priority: 1001}, function (x) {
      dale.go ([0, 1], function (index) {
         var messages = c ('#messages-' + (index + 1));
         B.call (x, 'mset', ['messages', index, 'atBottom'], ! messages || messages.scrollHeight - messages.scrollTop - messages.clientHeight < 50);
         var view = c ('#file-view-' + (index + 1));
         B.call (x, 'mset', ['scrollTop', index], view ? {name: view.dataset.name, top: view.scrollTop} : undefined);
      });
   }],

   ['change', [/^(content|files)$/], {match: B.changeResponder, priority: -1001}, function (x) {
      dale.go ([0, 1], function (index) {
         var messages = c ('#messages-' + (index + 1));
         if (messages && B.get ('messages', index, 'atBottom')) messages.scrollTop = messages.scrollHeight;
         var view = c ('#file-view-' + (index + 1)), saved = B.get ('scrollTop', index);
         if (view && saved && saved.name === view.dataset.name) view.scrollTop = saved.top;
      });
   }],

   ['change', [/^(content|files)$/], {match: B.changeResponder}, function (x) {
      dale.go ([0, 1], function (index) {
         var name = B.get ('files', index, 'name') || '';
         if (B.get ('project', 'read') || ! /\.chat\.md$/.test (name) || type (content [index]) !== 'string') return;
         var last = content [index].split (/^(?=əəə head )/m).pop ();
         var call = last.match (/^əəə head ([0-9a-f-]{36})\nfrom shell\n[^]*?\nto ([0-9a-f-]{36})\nəəə body [0-9a-f-]{36}\ntool-call: client-run\n.*\ncommand: (.+)\n\nResult:\n*$/);
         if (! call || /\npending 1\n/.test (last) || clientRuns [call [1]]) return;
         var model = (content [index].match (new RegExp ('^əəə head ' + call [2] + '\\nfrom (ai-\\S+)$', 'm')) || []) [1];
         if (! model) return;
         var human = dale.stopNot (content [index].split (/^əəə head /m).slice (1).reverse (), undefined, function (entry) {
            var from = (entry.slice (0, entry.search (/^əəə body /m)).match (/^from (.+)$/m) || []) [1];
            if (from && ! /^(ai-|client$|cron$|main\.md$|shell$|systemPrompt$|token$)/.test (from)) return from;
         });
         if (human !== (B.get ('user', 'id') || 'local')) return;
         clientRuns [call [1]] = true;
         Promise.resolve ().then (function () {
            return new Function ('return (' + call [3] + '\n)') ();
         }).then (function (value) {
            return String (JSON.stringify (value, null, 3));
         }).catch (function (error) {
            return 'Error: ' + (error && error.message || error);
         }).then (function (result) {
            B.call (x, 'post', '/project/message', {
               body: result,
               file: name,
               from: 'client',
               to: model,
            }, function (x, error) {
               if (error) return B.call (x, 'snackbar', 'error', 'There was a problem sending the result of client-run');
               if (B.get ('files', index, 'name') === name) B.call (x, 'read', 'file', index);
            });
         });
      });
   }],

   ['create', 'message', function (x, index, to, body) {
      var name = B.get ('files', index, 'name');
      // On mobile, CodeMirror reads text the keyboard is still composing only after a delay: read it now and send what the editor shows.
      if (body !== 'fresh' && editor [index] && c ('#chat-editor-' + (index + 1))) {
         editor [index].display.input.ensurePolled ();
         body = editor [index].getValue ();
      }
      if (! name) return;
      if (! (body || '').trim ()) return;

      to = (to || '').trim () || 'all';

      var model = dale.stopNot (models, undefined, function (m) {
         if (to === 'ai-' + m.model) return m;
      });
      if (model && ! modelCredential (model, B.get ('user', 'credentials'))) {
         return B.call (x, 'snackbar', 'warning', 'Open settings to add ' + model.provider + (model.requireAPIKey ? ' API key credentials' : ' credentials'));
      }

      B.call (x, 'post', '/project/message', {
         body: body,
         file: name,
         to: to,
      }, function (x, error, rs) {
         if (error) return B.call (x, 'snackbar', 'error', 'There was a problem sending the message');
         if (B.get ('files', index, 'name') !== name) return;
         if (B.get ('messages', index, 'body') === body) B.call (x, 'set', ['messages', index, 'body'], '');
         B.call (x, 'read', 'project');
         B.call (x, 'read', 'file', index);
      });
   }],

   ['update', 'vibey', function (x, index, what) {
      var tz = /^\s*timezone\s+([+-]?)(1[0-4]|\d)(?::([0-5]\d))?\s*$/m.exec (type (content [index]) === 'string' ? content [index] : '');
      var offset = tz ? (tz [1] === '-' ? -1 : 1) * (tz [2] * 60 + Number (tz [3] || 0)) : 0;
      var chat = what === 'access' ? 'vibey/access.chat.md' : 'vibey/cron-' + new Date (Date.now () + offset * 60000).toISOString ().slice (0, 10).replace (/-/g, '') + '.chat.md';
      B.call (x, 'post', '/project/message', {
         body: 'vibey ' + what,
         file: chat,
         to: 'shell',
      }, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', 'There was a problem updating ' + what);
         var list = B.get ('list', 'items') || [];
         if (! dale.stop (list, true, function (f) {
            return f.name === chat;
         })) B.call (x, 'set', ['list', 'items'], list.concat ([{name: chat, size: 0, mtime: teishi.time ()}]));
         B.call (x, 'open', 'file', chat);
         B.call (x, 'read', 'project');
      });
   }],

   ['download', 'message', function (x, index, id) {
      if (type (content [index]) !== 'string') return;
      // base64 bodies are a single line, so the body ends at the first newline.
      var message = content [index].match (new RegExp ('^əəə head ' + id + '\\n([\\s\\S]*?)^əəə body ' + id + '\\n([^\\n]*)', 'im'));
      if (! message || ! /^base64 1$/m.test (message [1])) return;

      var bytes = Uint8Array.from (atob (message [2]), function (character) {
         return character.charCodeAt (0);
      });
      var link = document.createElement ('a');
      link.download = (message [1].match (/^name (.+)$/m) || ['', 'file']) [1];
      link.href = URL.createObjectURL (new Blob ([bytes]));
      document.body.appendChild (link);
      link.click ();
      link.remove ();
      // Revoke after the click has handed the Blob to the download.
      setTimeout (function () {
         URL.revokeObjectURL (link.href);
      }, 1000);
   }],

   ['upload', 'message', function (x, index, files) {
      var chat = B.get ('files', index, 'name');
      if (! files || ! files.length || ! /\.chat\.md$/.test (chat || '')) return;
      files = Array.from (files); // Copy: the file input clears its live list right after this call.

      // Files go to everyone or as a reply: sending them to the shell or AI would start one run per file.
      var to = (B.get ('messages', index, 'to') || '').trim ();
      if (! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test (to)) to = 'all';

      // Writes each file next to the chat as <chat>-<file name>, then posts one link per uploaded file, in the order picked, each after the previous one.
      B.call (x, 'upload', 'file', files, {
         cb: function (uploaded) {
            var post = function (n) {
               if (n === files.length) {
                  B.call (x, 'read', 'project');
                  if (B.get ('files', index, 'name') === chat) B.call (x, 'read', 'file', index);
                  return;
               }
               if (uploaded [n] === undefined) return post (n + 1);
               B.call (x, 'post', '/project/message', {
                  body: '[' + files [n].name.replace (/[\\[\]]/g, '\\$&') + '](<' + uploaded [n] + '>)',
                  file: chat,
                  to: to,
               }, function (x, error) {
                  if (error) return B.call (x, 'snackbar', 'error', 'Could not post ' + files [n].name + ' to the chat');
                  post (n + 1);
               });
            };
            post (0);
         },
         prefix: chat + '-',
      });
   }],

   // *** CREDENTIALS ***

   ['start', 'pkce', function (x, provider) {
      B.call (x, 'set', ['pkce', 'account', 'loading'], provider);
      B.call (x, 'post', '/credentials/' + provider + '/start', {}, function (x, error, rs) {
         if (error) {
            B.call (x, 'rem', ['pkce', 'account'], 'loading');
            return B.call (x, 'snackbar', 'error', 'Failed to start login');
         }
         window.open (rs.body.url, '_blank');
         B.call (x, 'set', ['pkce', 'account', 'provider'], provider);
         B.call (x, 'rem', ['pkce', 'account'], 'loading');
      });
   }],

   ['complete', 'pkce', function (x, provider, code) {
      B.call (x, 'set', ['pkce', 'account', 'loading'], provider);
      B.call (x, 'post', '/credentials/' + provider + '/complete', {code: code}, function (x, error, rs) {
         B.call (x, 'rem', [], 'pkce');
         if (error) return B.call (x, 'snackbar', 'error', 'Login failed');
         B.call (x, 'read', 'user');
      });
   }],

   ['save', 'apiKey', function (x, provider, key) {
      B.call (x, 'post', '/credentials/' + provider + '/apiKey', {key: key}, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', 'Failed to save API key');
         B.call (x, 'rem', [], 'pkce');
         B.call (x, 'read', 'user');
      });
   }],

   ['remove', 'credential', function (x, provider, name) {
      if (! confirm ('Remove ' + (provider === 'anthropic' ? 'Anthropic' : 'OpenAI') + ' ' + (name === 'account' ? 'account' : 'API key') + '?')) return;
      B.call (x, 'delete', '/credentials/' + provider + '/' + name, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', 'Failed to remove credential');
         B.call (x, 'read', 'user');
      });
   }],

   // *** ENGINES ***

   ['read', 'engines', function (x) {
      B.call (x, 'get', '/engines', function (x, error, rs) {
         if (error) return B.call (x, 'snackbar', 'error', 'There was a problem loading engines');
         B.call (x, 'set', 'engines', rs.body.sort (function (a, b) {
            return a.name.localeCompare (b.name);
         }));
      });
   }],

   ['create', 'engine', function (x) {
      var engine = B.get ('new', 'engine') || {};
      B.call (x, 'snackbar', 'ok', 'Reaching engine...');
      B.call (x, 'post', '/engine', {ip: (engine.ip || '').trim (), name: (engine.name || '').trim ()}, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', (error.body || {}).error || 'Failed to create engine');
         B.call (x, 'snackbar', 'clear');
         B.call (x, 'rem', 'new', 'engine');
         B.call (x, 'read', 'engines');
         B.call (x, 'read', 'user');
      });
   }],

   ['edit', 'engine', function (x, id, name) {
      if (! name.trim ()) return;
      B.call (x, 'put', '/engine', {id: id, name: name.trim ()}, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', 'Failed to rename engine');
         B.call (x, 'snackbar', 'ok', 'Engine renamed');
         B.call (x, 'rem', 'edit', 'engine');
         B.call (x, 'read', 'engines');
      });
   }],

   ['delete', 'engine', function (x, id, name) {
      if (! confirm ('Delete engine ' + name + '?')) return;
      B.call (x, 'delete', '/engine/' + id, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', (error.body || {}).error || 'Failed to delete engine');
         B.call (x, 'read', 'engines');
         B.call (x, 'read', 'user');
      });
   }],


]);

// *** VIEWS ***

var css = {
   button: 'bg-vblue bn br2 fw6 pa3 pointer white',
   input: 'ba bg-vdeepnavy br2 db mb3 outline-0 pa3 placeholder-vgray vborderblue-border vnearwhite w-100',
   join: function () {
      return dale.go (arguments, function (v) {return v}).join (' ');
   },
   palettes: {
      dark: {
         vblack:          '#000000',
         vblue:           '#4a69bd',
         vbrick:          '#d98e86',
         vdeepnavy:       '#0f3015',
         vgold:           '#e3c07a',
         vgray:           '#9aa4bf',
         vgreen:          '#86c99a',
         vlightblue:      '#94b8ff',
         vlightgray:      '#eeeeee',
         vlink:           '#7fd4ff',
         vmidnight:       '#1a2e1a',
         vnavy:           '#163e21',
         vnearwhite:      '#f5f7ff',
         vorange:         '#e0a878',
         vpurple:         '#bba6dd',
         vred:            '#d33e43',
         vsilver:         '#b8bec9',
         vturquoise:      '#7cc7b5',
         vwhite:          '#ffffff',
      },
      light: {
         vblack:          '#000000',
         vblue:           '#3b5bdb',
         vbrick:          '#a95a55',
         vdeepnavy:       '#e8f2eb',
         vgold:           '#9c7a3c',
         vgray:           '#5f6b85',
         vgreen:          '#3f7d52',
         vlightblue:      '#2f5fd0',
         vlightgray:      '#1f2433',
         vmidnight:       '#eef8f1',
         vnavy:           '#dfebe2',
         vnearwhite:      '#141a2e',
         vorange:         '#b0643a',
         vpurple:         '#7a62b0',
         vred:            '#c62828',
         vsilver:         '#6b7585',
         vturquoise:      '#3f8577',
         vwhite:          '#ffffff',
      },
   },
   rgba: function (color, transparency) {
      var r = parseInt (color.slice (1, 3), 16);
      var g = parseInt (color.slice (3, 5), 16);
      var b = parseInt (color.slice (5, 7), 16);
      return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + transparency + ')';
   }
}

css.vibeyV = function (white) {
   return [
      '<path fill="' + white + '" d="M1 1h2v2H1z M2 3h2v2H2z M3 5h2v2H3z M4 7h2v2H4z M5 9h1v1H5z M5 10h2v1H5z M6 11h2v2H6z M8 9h1v1H8z M7 10h2v1H7z M8 7h2v2H8z M9 5h2v2H9z M10 3h2v2H10z M11 1h2v2H11z"/>',
      '<path fill="' + css.colors.vpurple + '" d="M15 1h2v2h-2z M14 3h2v2h-2z M13 5h2v2h-2z M12 7h2v2h-2z M11 9h2v2h-2z M10 11h2v2h-2z"/>',
   ].join ('');
}

css.pijama = function () {
   return {
      'background-image': 'url("data:image/svg+xml,' + encodeURIComponent ([
         '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 40" width="48" height="40">',
         '<defs><g id="v" opacity="0.3">',
         css.vibeyV (css.colors.vnearwhite),
         '</g></defs>',
         '<use href="#v" x="3" y="2"/>',
         '<use href="#v" x="27" y="22"/>',
         '</svg>',
      ].join ('')) + '")',
      'background-size': '3rem 2.5rem',
   };
}

// *** HELPER VIEWS ***

var views = {};

views.tooltip = function (tooltip, placement) {
   var position = {
      above: {
         bottom: '100%',
         left: '50%',
         transform: 'translateX(-50%)',
      },
      below: {
         left: '50%',
         top: '100%',
         transform: 'translateX(-50%)',
      },
      corner: {
         left: '0.75rem',
         top: 0,
         transform: 'translateY(-50%)',
      },
      right: {
         right: '0.5rem',
         top: '50%',
         transform: 'translateY(-50%)',
      },
   } [placement || 'above'];
   return B.view (['key', 'command'], function (command) {
      if (! command) return ['span'];
      return ['span', {
         class: 'absolute bg-vpurple fw7 nowrap tooltip vdeepnavy',
         style: style ({
            ...position,
            'border-radius': 6,
            'box-shadow': '0 0 0.75rem ' + css.colors.vpurple,
            'font-size': '0.9rem',
            padding: '0.15625rem 0.625rem',
            'pointer-events': 'none',
            'z-index': '10'
         }),
      }, tooltip];
   });
}

views.spinny = function (color, size) {
   return ['span', {
      class: 'dib f2 lh-solid spinny',
      style: style ({
         'animation-delay': -(Date.now () % 1000) + 'ms',
         height: size || '0.5em',
         width: size || '0.5em',
      }),
   }, ['LITERAL', '<svg xmlns="http://www.w3.org/2000/svg" class="db" viewBox="0 0 18 14" width="100%" height="100%">' + css.vibeyV (css.colors [color || 'vnearwhite'] || color) + '</svg>']];
}

views.media = function (name, base64, index) {
   var type = {
      avif: 'image/avif',
      bmp: 'image/bmp',
      gif: 'image/gif',
      jpeg: 'image/jpeg',
      jpg: 'image/jpeg',
      m4a: 'audio/mp4',
      mov: 'video/quicktime',
      mp3: 'audio/mpeg',
      mp4: 'video/mp4',
      ogg: 'audio/ogg',
      pdf: 'application/pdf',
      png: 'image/png',
      wav: 'audio/wav',
      webm: 'video/webm',
      webp: 'image/webp',
   } [(name.match (/\.([^.]+)$/) || ['', '']) [1].toLowerCase ()] || '';
   var fill = base64 === undefined;
   var src = fill ? '/f/' + filePath (name) : 'data:' + type + ';base64,' + base64;
   // Inline, fits the visible chat area (cqh is relative to .messages); 6rem leaves room for the message padding and the caption below.
   var box = fill ? {class: 'absolute h-100 left-0 top-0 w-100', style: style ({'object-fit': 'contain'})} : {class: 'db mt2 mw-100', style: style ({'max-height': 'calc(100cqh - 6rem)'})};
   var onerror = B.ev ('snackbar', 'error', 'There was a problem loading ' + name);
   var element = /^audio\//.test (type) ? ['audio', {
      class: fill ? 'w-100' : 'db mt2 mw-100',
      controls: true,
      onerror: onerror,
      preload: 'metadata',
      src: src,
   }] : /^image\//.test (type) ? ['img', {
      alt: name,
      class: box.class,
      onerror: onerror,
      src: src,
      style: box.style,
   }] : /^video\//.test (type) ? ['video', {
      autoplay: true,
      class: box.class,
      controls: true,
      loop: true,
      onerror: onerror,
      playsinline: true,
      preload: 'metadata',
      src: src,
      style: box.style,
   }] : type === 'application/pdf' && fill ? ['object', {
      class: 'absolute bn h-100 left-0 top-0 w-100',
      data: src,
      title: name,
      type: type,
   }, [
      ['p', {class: 'vgray'}, 'Your browser cannot display this PDF.'],
      ['button', {
         class: css.button,
         onclick: B.ev ('download', 'file', index),
      }, 'Download PDF'],
   ]] : undefined;
   if (! element || ! fill) return element;
   return ['div', {class: /^audio\//.test (type) ? 'flex flex-auto items-center justify-center' : 'flex-auto relative'}, [element]];
}

views.modal = function (attributes, contents) {
   return ['div', {
      ... (attributes || {}),
      class: 'bottom-0 fixed flex items-center justify-center left-0 right-0 top-0',
      style: style ({
         ... css.pijama (),
         'background-color': css.rgba (css.colors.vmidnight, 0.9),
      })
   }, [
      B.view (['mobile'], function (mobile) {
         return ['div', {
            class: 'bg-vdeepnavy border-box relative',
            onclick: B.ev ('stop', 'propagation', {raw: 'event'}),
            style: style ({
               border: '0.0625rem solid ' + css.colors.vborderblue,
               'border-radius': mobile ? undefined : '1.125rem',
               'box-shadow': '0 1.75rem 5rem rgba(0, 0, 0, 0.38)',
               'max-height': '100dvh',
               'min-height': mobile ? undefined : '25vh',
               'overflow-y': 'auto',
               padding: mobile ? '1rem 1rem 1.5rem' : '3rem 2.25rem',
               width: mobile ? '100%' : '50vw',
            }),
         }, [
            attributes && attributes.onclick ? ['button', {
               'aria-label': 'Close',
               class: 'absolute bg-transparent bn f3 lh-solid pointer vgray',
               onclick: attributes.onclick,
               style: style ({
                  right: '1rem',
                  top: '1rem',
               }),
               title: 'Close',
            }, '×'] : '',
            contents
         ]];
      }),
   ]];
}

views.projectColor = function (text, textOnly) {

   var projectColors = [
      {bg: 'bg-vturquoise',   fg: 'vdeepnavy'},
      {bg: 'bg-vgreen',       fg: 'vdeepnavy'},
      {bg: 'bg-vgold',        fg: 'vdeepnavy'},
      {bg: 'bg-vsilver',      fg: 'vdeepnavy'},
      {bg: 'bg-vpurple',      fg: 'vdeepnavy'},
      {bg: 'bg-vorange',      fg: 'vdeepnavy'},
      {bg: 'bg-vbrick',       fg: 'vdeepnavy'},
   ];

   var sum = dale.acc (((text || '') + '').split (''), 0, function (a, b) {
      return a + b.charCodeAt (0);
   });
   var colors = projectColors [sum % projectColors.length];
   return textOnly ? colors.bg.replace (/^bg-/, '') : colors.bg + ' ' + colors.fg;
}

// *** MAIN ***

views.main = function () {
   return B.view ([['view'], ['snackbar'], ['user', 'settings', 'theme']], function (view, snackbar, theme) {
      var dark = (theme || (matchMedia ('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
      css.colors = css.palettes [dark ? 'dark' : 'light'];
      css.colors = {
         ...css.colors,
         vborderblue:    css.rgba (css.colors.vlightblue, 0.22),
         vhighlightblue: css.rgba (css.colors.vblue, 0.25),
         vmidblue:       css.rgba (css.colors.vlightblue, 0.4),
         vstripeblue:    css.rgba (css.colors.vlightblue, 0.05),
      };

      return ['div', {class: 'min-vh-100 relative'}, [
         ['style', [

            // *** BODY ***

            ['body', {
               'background-color': css.colors.vmidnight,
               color: css.colors.vlightgray,
               'font-family': '"Recursive Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
               'font-variation-settings': '"CASL" 0.3',
               height: '100dvh',
               margin: 0,
               padding: 0,
            }],
            ['.vh-100', {height: '100dvh'}],
            ['code, pre, .code', {
               'font-family': '"Recursive Variable", Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace',
               'font-variation-settings': '"CASL" 0, "MONO" 1',
            }],

            // *** COLORS ***

            dale.go (css.colors, function (color, name) {
               return [
                  ['.bg-' + name, {'background-color': color}],
                  ['.' + name, {'color': color}],
               ];
            }),

            ['.icon-inherit i', {color: 'inherit'}],
            ['.vborderblue-border', {'border-color': css.colors.vborderblue}],
            ['.vgreen-border', {'border-color': css.colors.vgreen}],
            ['.vmidblue-border', {'border-color': css.colors.vmidblue}],
            ['.outline-0:focus', {outline: 'none'}],
            ['.placeholder-vgray::placeholder', {color: css.colors.vgray, opacity: '1'}],

            // *** CHAT ***

            ['.chat-recipient-options', {display: 'none'}],
            ['.chat-draft', {
               'border-top': '0 solid ' + css.colors.vborderblue,
               height: 0,
               overflow: 'hidden',
               'padding-bottom': 0,
               transition: 'all 0s 0.25s',
            }],
            ['.chat-draft:focus-within', {
               'border-top-width': '0.1875rem',
               height: '30%',
               overflow: 'visible',
               'padding-bottom': '0.5rem',
               'transition-delay': '0s',
            }],
            ['.chat-draft:focus-within + .chat-draft-plus', {display: 'none'}],
            ['.chat-draft-plus', {'border-top': '0.1875rem solid ' + css.colors.vborderblue}],
            ['.chat-draft-content:has(.chat-credentials-warning) > .chat-draft-editor', {visibility: 'hidden'}],
            ['.chat-recipient:focus-within .chat-recipient-options', {display: 'block'}],
            ['.chat-recipient-options button:focus, .chat-recipient-options button:only-child', {
               'background-color': css.colors.vhighlightblue,
            }],
            ['.chat-message a', {
               color: 'inherit',
               'text-decoration': 'underline',
            }],
            dark ? ['a, .chat-message a, .tile-chat a', {color: css.colors.vlink}] : [],
            ['.chat-message a:hover', {
               color: css.colors.vlightblue,
            }],

            // *** PROJECTS ***

            ['LITERAL', '@keyframes project-tile {from {opacity: 0; transform: translateY(0.5rem);} to {opacity: 1; transform: none;}}'],
            ['.project-input-icon', {
               top: '50%',
               transform: 'translateY(-50%)',
            }],
            ['.project-tile', {
               animation: 'project-tile 0.5s ease-out both',
            }],

            // *** SPINNY ***

            ['LITERAL', '@keyframes spinny {from {transform: rotate(0deg);} to {transform: rotate(360deg);}}'],
            ['.spinny', {
               animation: 'spinny 1s steps(4) infinite',
            }],
         ]],
         ['style', [
            ['.CodeMirror', {
               'background-color': css.colors.vnavy,
               'border-radius': '1.125rem',
               color: css.colors.vnearwhite,
               'font-family': '"Recursive Variable", Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace',
               'font-variation-settings': '"CASL" 0, "MONO" 1',
               height: '100%',
            }],
            ['.CodeMirror-lines', {
               padding: '0.75rem 0',
            }],
            ['.CodeMirror pre.CodeMirror-line, .CodeMirror pre.CodeMirror-line-like', {
               padding: '0 0.75rem',
            }],
            ['.CodeMirror-cursor', {
               'border-left-color': css.colors.vnearwhite,
            }],
            ['.CodeMirror-gutters', {
               'background-color': css.colors.vnavy,
               'border-right': '0.0625rem solid ' + css.colors.vborderblue,
            }],
            ['.CodeMirror .CodeMirror-selected, .CodeMirror-focused .CodeMirror-selected', {
               'background-color': css.colors.vhighlightblue,
            }],
            ['.CodeMirror .content-search-current', {
               'border-radius': '0.125rem',
               outline: '0.125rem solid ' + css.colors.vnearwhite,
            }],
            ['.CodeMirror .content-search-match', {
               'background-color': css.colors.vorange,
               color: css.colors.vblack,
            }],
            ['::highlight(chat-search-0), ::highlight(chat-search-1)', {
               'background-color': css.colors.vorange,
               color: css.colors.vblack,
            }],
            ['.CodeMirror-linenumber', {
               color: css.colors.vgray,
            }],
            ['.cm-s-default .cm-comment, .cm-s-default .cm-quote', {
               color: css.colors.vgray,
            }],
            ['.cm-s-default .cm-keyword, .cm-s-default .cm-atom', {
               color: css.colors.vpurple,
            }],
            ['.cm-s-default .cm-number, .cm-s-default .cm-string-2', {
               color: css.colors.vorange,
            }],
            ['.cm-s-default .cm-string', {
               color: css.colors.vgreen,
            }],
            ['.cm-s-default .cm-def, .cm-s-default .cm-header, .cm-s-default .cm-link', {
               color: css.colors.vlightblue,
            }],
            ['.cm-s-default .cm-variable, .cm-s-default .cm-operator', {
               color: css.colors.vnearwhite,
            }],
            ['.cm-s-default .cm-variable-2, .cm-s-default .cm-property, .cm-s-default .cm-attribute', {
               color: css.colors.vlightblue,
            }],
            ['.cm-s-default .cm-variable-3, .cm-s-default .cm-type, .cm-s-default .cm-builtin', {
               color: css.colors.vpurple,
            }],
            ['.cm-s-default .cm-tag, .cm-s-default .cm-meta, .cm-s-default .cm-qualifier', {
               color: css.colors.vorange,
            }],
            ['.cm-s-default .cm-bracket', {
               color: css.colors.vnearwhite,
            }],
            ['.cm-s-default .cm-error', {
               color: css.colors.vred,
            }],
         ]],

         // Dynamic view
         (function () {
            var render = views [view];
            if (! render) return ['div'];
            return ['div', {class: 'vh-100'}, render ()];
         }) (),

         // Snackbar
         (function () {
            if (! snackbar) return;

            var snackbarClass = {
               error: 'bg-vred white',
               ok: 'bg-vgreen black',
               warning: 'bg-yellow black',
            } [snackbar.type] || 'bg-dark-gray white';

            var spinnies = snackbar.type !== 'yellow' ? '' : ['span', {
               class: 'dib nowrap',
               style: style ({transform: 'scale(0.75)'}),
            }, dale.go (dale.times (3), function () {return views.spinny ('white')})];

            if (snackbar) return ['div', {
               class: 'bottom-0 fixed left-0 pa3 pa4-ns right-0 z-999',
               onclick: B.ev ('snackbar', 'clear'),
            }, ['div', {
               class: 'br3 center flex fw5 items-center justify-center lh-copy mw7 pa3 ph4-ns shadow-4 tc ' + snackbarClass,
               style: style ({gap: '1rem'}),
            }, [spinnies, snackbar.message || '', spinnies]]];
         }) (),
      ]];
   });
}

// *** AUTH ***

views.login = function () {
   return B.view ('user', function (user) {
      user = user || {};

      var emailValid = user.email && user.email.match (/^(?=[A-Z0-9][A-Z0-9@._%+-]{5,253}$)[A-Z0-9._%+-]{1,64}@(?:(?=[A-Z0-9-]{1,63}\.)[A-Z0-9]+(?:-[A-Z0-9]+)*\.){1,8}[A-Z]{2,63}$/i);

      return views.modal ({'aria-modal': 'true', onclick: B.ev ('navigate', 'home'), role: 'dialog'}, [
         ['h1', {class: 'f3 fw6 ma0 mb2 vnearwhite'}, 'Enter vibey'],
         ['div', {class: 'f4 fw5 light-blue mb2'}],
         ['div', {class: 'lh-copy mb4 vgray'}, user.loginLinkRequested ? 'Check your inbox for a login link.' : ''],
         ['div', [
            ['input', {
               class: css.input,
               oninput: B.ev ('set', ['user', 'email']),
               placeholder: 'your email',
               type: 'email',
               value: user.email
            }],
            ['button', {
               class: css.join (emailValid ? 'bg-vgreen' : 'bg-mid-gray', emailValid ? css.button.replace ('white', 'vdeepnavy') : css.button, 'db w-100').replace ('bg-vblue', ''),
               disabled: ! emailValid,
               id: 'login',
               onclick: B.ev ('login', user.email),
            }, emailValid ? (user.loginLinkRequested ? 'Send another link' : 'Let me in') : 'Enter your email'],
         ]]
      ]);
   });
}

// *** SETTINGS ***

views.settings = function () {
   return ['div', {class: 'bg-vmidnight border-box min-vh-100 pa3 pa4-ns'}, [
      ['div', {class: 'bg-vdeepnavy br3 center mw7 pa4'}, [
         ['div', {class: 'flex items-center mb3'}, [
            ['span', {
               class: 'f2 fw7 lh-solid mr3 pointer relative vnearwhite',
               onclick: B.ev ('go', 'back'),
            }, ['‹', views.tooltip ('B', 'below')]],
            ['span', {class: 'f4 fw6 vnearwhite'}, 'Settings'],

            // Account and logout
            B.view ([['user', 'email'], ['user', 'anonymous']], function (email, anonymous) {
               return ['button', {
                  class: 'bg-vpurple bn br3 f6 flex fw6 items-center ml-auto ph3 pointer pv2 vdeepnavy',
                  onclick: anonymous ? B.ev ('navigate', 'login') : B.ev ('logout', []),
                  title: email || '',
               }, [
                  ['i', {class: 'bi bi-person-walking mr2'}],
                  anonymous ? 'Login' : 'Logout'
               ]];
            }),
         ]],
         B.view ([['edit', 'username'], ['user', 'username']], function (editUsername, username) {
            return ['section', {class: 'ba bg-vnavy br3 mb4 pa3 vborderblue-border'}, [
               ['h3', {class: 'f5 fw6 mb3 mt0 vlightblue'}, 'Username'],
               ['div', {class: 'flex items-center', style: style ({gap: '0.75rem'})}, [
                  ['i', {class: 'bi bi-person-circle f4 vlightblue'}],
                  editUsername ? ['form', {
                     class: 'flex flex-auto items-center',
                     onsubmit: B.ev ('update', 'user', {raw: '(event.preventDefault (), {username: this.elements.username.value})'}),
                     style: style ({
                        gap: '0.5rem',
                        'min-width': 0,
                     }),
                  }, [
                     ['input', {
                        'aria-label': 'Username',
                        autocapitalize: 'none',
                        autocomplete: 'username',
                        autofocus: true,
                        class: css.input.replace (' mb3', '').replace ('pa3', 'pa2') + ' f6 flex-auto',
                        name: 'username',
                        required: true,
                        spellcheck: false,
                        style: style ({'min-width': 0}),
                        type: 'text',
                        value: username || '',
                     }],
                     ['button', {
                        'aria-label': 'Save username',
                        class: 'bg-transparent bn f5 pointer vgreen',
                        type: 'submit',
                     }, ['i', {class: 'bi bi-check-lg'}]],
                     ['button', {
                        'aria-label': 'Cancel rename',
                        class: 'bg-transparent bn f5 pointer vgray',
                        onclick: B.ev ('rem', 'edit', 'username'),
                        type: 'button',
                     }, ['i', {class: 'bi bi-x-lg'}]],
                  ]] : ['span', {class: 'f5 fw6 truncate vnearwhite'}, username],
                  editUsername ? '' : ['button', {
                     'aria-label': 'Edit username',
                     class: 'bg-transparent bn f5 pointer vlightblue',
                     onclick: B.ev ('set', ['edit', 'username'], {raw: '(event.preventDefault (), true)'}),
                     type: 'button',
                  }, ['i', {class: 'bi bi-pencil'}]],
               ]],
            ]];
         }),
         B.view (['user', 'settings'], function (settings) {
            settings = settings || {};
            return ['section', {class: 'ba bg-vnavy br3 mb4 pa3 vborderblue-border'}, [
               ['h3', {class: 'f5 fw6 mb3 mt0 vlightblue'}, 'Theme'],
               ['div', {class: 'flex items-center', style: style ({gap: '0.5rem'})}, dale.go (['system', 'light', 'dark'], function (theme) {
                  return ['button', {
                     class: 'ba br2 f6 ph2 pointer pv1 vborderblue-border ' + ((settings.theme || 'system') === theme ? 'bg-vhighlightblue vlightblue' : 'bg-transparent vgray'),
                     onclick: B.ev ('update', 'user', {settings: {... settings, theme: theme === 'system' ? undefined : theme}}),
                     type: 'button',
                  }, theme [0].toUpperCase () + theme.slice (1)];
               })],
            ]];
         }),
         B.view ([['pkce'], ['user', 'credentials']], function (pkce, credentials) {
            pkce = pkce || {};
            var account = pkce.account || {};
            if (pkce.apiKey) return views.modal ({
               'aria-label': 'Add API key',
               'aria-modal': 'true',
               role: 'dialog',
            }, [
               ['h3', {class: 'f4 fw6 mb3 mt0 vlightblue'}, (pkce.apiKey === 'anthropic' ? 'Anthropic' : 'OpenAI') + ' API key'],
               ['input', {
                  class: css.input + ' f6 mb3 w-100',
                  oninput: B.ev ('set', ['pkce', 'code']),
                  placeholder: pkce.apiKey === 'anthropic' ? 'sk-ant-...' : 'sk-...',
                  type: 'password',
                  value: pkce.code || '',
               }],
               ['div', {class: 'flex', style: style ({gap: '0.75rem'})}, [
                  ['button', {
                     class: css.button + ' f6 flex-auto',
                     disabled: ! (pkce.code || '').trim (),
                     onclick: B.ev ('save', 'apiKey', pkce.apiKey, pkce.code || ''),
                  }, 'Save'],
                  ['button', {
                     class: 'bg-vhighlightblue bn br2 f6 fw6 pa3 pointer vlightblue',
                     onclick: B.ev ('rem', [], 'pkce'),
                     type: 'button',
                  }, 'Cancel'],
               ]],
            ]);
            if (account.confirm && ! account.provider) return views.modal ({
               'aria-label': 'Connect account',
               'aria-modal': 'true',
               role: 'dialog',
            }, [
               ['h3', {class: 'f4 fw6 mb3 mt0 vlightblue'}, 'Connect ' + (account.confirm === 'anthropic' ? 'Anthropic' : 'OpenAI')],
               ['p', {class: 'lh-copy mb3 mt0 vnearwhite'}, 'Here’s what will happen:'],
               ['ol', {class: 'lh-copy mb4 mt0 pl3 vlightblue'}, account.confirm === 'anthropic' ? [
                  ['li', 'Click the button below to be taken to Claude\'s login page.'],
                  ['li', 'Come back and paste the code you got.'],
               ] : [
                  ['li', 'Click the button below to be taken to OpenAI\'s login page.'],
                  ['li', 'You’ll be taken to a broken page with a URL that starts with "localhost:1455...". This is expected.'],
                  ['li', 'Copy that entire URL, come back and paste it here.'],
               ]],
               ((credentials || {}) [account.confirm] || {}).account
                  ? ['p', {class: 'lh-copy mb4 mt0 vpurple'}, 'Completing this login will replace your currently connected account for this provider.']
                  : '',
               ['div', {
                  class: 'flex flex-wrap',
                  style: style ({gap: '0.75rem'}),
               }, [
                  ['button', {
                     class: (css.button.replace ('bg-vblue', account.confirm === 'anthropic' ? 'bg-vpurple' : 'bg-vgreen').replace ('white', 'vdeepnavy') + ' f6 flex-auto').split (' ').sort ().join (' '),
                     disabled: !! account.loading,
                     onclick: B.ev ('start', 'pkce', account.confirm),
                     type: 'button',
                  }, account.loading ? 'Opening browser...' : 'Start login'],
                  ['button', {
                     class: 'bg-vhighlightblue bn br2 f6 fw6 pa3 pointer vlightblue',
                     disabled: !! account.loading,
                     onclick: B.ev ('rem', [], 'pkce'),
                     type: 'button',
                  }, 'Cancel'],
               ]],
            ]);
            if (account.provider) return ['div', [
               ['div', {class: 'f6 lh-copy mb2 gold'}, 'A browser tab opened for ' + (account.provider === 'anthropic' ? 'Anthropic' : 'OpenAI') + '. Paste the code or URL you received below.'],
               ['input', {
                  class: css.input + ' f6 mb2 w-100',
                  oninput: B.ev ('set', ['pkce', 'code']),
                  placeholder: 'Paste code here...',
                  type: 'text',
                  value: pkce.code || '',
               }],
               ['div', {class: 'flex', style: style ({gap: '0.5rem'})}, [
                  ['button', {
                     class: css.button + ' f6 flex-auto',
                     disabled: ! (pkce.code || '').trim (),
                     onclick: B.ev ('complete', 'pkce', account.provider, pkce.code || ''),
                  }, 'Submit'],
                  ['button', {
                     class: css.button + ' f6',
                     style: style ({'background-color': css.colors.vborderblue}),
                     onclick: B.ev ('rem', [], 'pkce'),
                  }, 'Cancel'],
               ]],
            ]];
            return ['div', [['section', {class: 'ba bg-vnavy br3 mb4 pa3 vborderblue-border'}, [
               ['h3', {class: 'f5 fw6 mb3 mt0 vlightblue'}, 'AI credentials'],
               dale.go (['anthropic', 'openai'], function (provider) {
               var configured = dale.fil ((credentials || {}) [provider] || {}, undefined, function (present, name) {
                  if (present) return name;
               }).sort ();
               return ['div', {class: provider === 'anthropic' ? 'mb4' : ''}, [
                  ['h4', {class: 'f6 fw6 mb3 mt0 vnearwhite'}, provider === 'anthropic' ? 'Anthropic' : 'OpenAI'],
                  configured.length ? ['div', {class: 'mb3'}, dale.go (configured, function (name) {
                     return ['div', {class: 'flex items-center mb2', style: style ({gap: '0.75rem'})}, [
                        ['span', {class: 'f6 vlightblue'}, [
                           ['i', {class: 'bi bi-check-circle mr2 vgreen'}],
                           (name === 'account' ? 'Account' : name === 'apiKey' ? 'API key' : name) + ' added',
                        ]],
                        ['button', {
                           class: 'bg-vred bn br2 f6 fw6 ml3 pointer vnearwhite',
                           onclick: B.ev ('remove', 'credential', provider, name),
                           style: style ({padding: '0.5rem 0.75rem'}),
                           type: 'button',
                        }, 'Remove'],
                     ]];
                  })] : ['p', {class: 'f6 mb3 mt0 vgray'}, 'No credentials added'],
                  ['div', {
                     class: 'flex flex-wrap',
                     style: style ({gap: '0.75rem'}),
                  }, [
                     ['button', {
                        class: (css.button.replace ('bg-vblue', provider === 'anthropic' ? 'bg-vpurple' : 'bg-vgreen').replace ('white', 'vdeepnavy') + ' f6 flex-auto').split (' ').sort ().join (' '),
                        disabled: !! account.loading,
                        onclick: B.ev ('set', 'pkce', {account: {confirm: provider}}),
                        type: 'button',
                     }, account.loading === provider ? 'Opening browser...' : inc (configured, 'account') ? 'Add new account' : 'Add account'],
                     ['button', {
                        class: 'bg-transparent br2 f6 flex-auto fw6 pa3 pointer',
                        onclick: B.ev ('set', 'pkce', {apiKey: provider}),
                        style: style ({
                           border: '0.125rem solid ' + (provider === 'anthropic' ? css.colors.vpurple : css.colors.vgreen),
                           color: provider === 'anthropic' ? css.colors.vpurple : css.colors.vgreen,
                        }),
                        type: 'button',
                     }, inc (configured, 'apiKey') ? 'Add new API key' : 'Add API key'],
                  ]],
               ]];
            })]],
            B.view ([['edit', 'engine'], ['engines'], ['new', 'engine'], ['projects'], ['user']], function (editEngine, engines, newEngine, projects, user) {
               return ['section', {class: 'mb4'}, [
                  ['div', {class: 'flex items-center justify-between mb3'}, [
                     ['h3', {class: 'f5 fw6 ma0 vlightblue'}, 'Engines'],
                     user.mode === 'local' || user.admin || user.creator ? ['button', {
                        class: 'bg-transparent ba br2 f6 fw6 ph3 pointer pv2 vborderblue-border vlightblue',
                        onclick: B.ev ('set', ['new', 'engine'], {}),
                        type: 'button',
                     }, [['i', {class: 'bi bi-plus-lg mr2'}], 'Add engine']] : '',
                  ]],
                  (engines || []).length ? dale.go (engines, function (engine) {
                     var bound = dale.fil (projects, undefined, function (project) {
                        if (project.engine === engine.id && project.owner === user.id) return project;
                     });
                     return ['div', {class: 'ba bg-vnavy br3 mb3 overflow-hidden vborderblue-border'}, [
                        ['div', {class: 'flex items-center pa3', style: style ({gap: '0.75rem'})}, [
                           ['i', {class: 'bi bi-hdd-rack f4 vgreen'}],
                           editEngine === engine.id ? ['form', {
                              class: 'flex flex-auto items-center',
                              onsubmit: B.ev ('edit', 'engine', engine.id, {raw: '(event.preventDefault (), this.elements.name.value)'}),
                              style: style ({
                                 gap: '0.5rem',
                                 'min-width': 0,
                              }),
                           }, [
                              ['input', {
                                 'aria-label': 'Engine name',
                                 autofocus: true,
                                 class: css.input.replace (' mb3', '').replace ('pa3', 'pa2') + ' f6 flex-auto',
                                 name: 'name',
                                 required: true,
                                 style: style ({'min-width': 0}),
                                 type: 'text',
                                 value: engine.name,
                              }],
                              ['button', {
                                 'aria-label': 'Save name',
                                 class: 'bg-transparent bn f5 pointer vgreen',
                                 type: 'submit',
                              }, ['i', {class: 'bi bi-check-lg'}]],
                              ['button', {
                                 'aria-label': 'Cancel rename',
                                 class: 'bg-transparent bn f5 pointer vgray',
                                 onclick: B.ev ('rem', 'edit', 'engine'),
                                 type: 'button',
                              }, ['i', {class: 'bi bi-x-lg'}]],
                           ]] : ['div', {class: 'flex-auto', style: style ({'min-width': 0})}, [
                              ['div', {class: 'f5 fw6 truncate vnearwhite'}, engine.name],
                              ['div', {class: 'code f7 vgray'}, engine.ip],
                           ]],
                           editEngine === engine.id ? '' : ['button', {
                              'aria-label': 'Rename engine ' + engine.name,
                              class: 'bg-transparent bn f5 pointer vlightblue',
                              onclick: B.ev ('set', ['edit', 'engine'], {raw: '(event.preventDefault (), ' + JSON.stringify (engine.id) + ')'}),
                              type: 'button',
                           }, ['i', {class: 'bi bi-pencil'}]],
                           ['button', {
                              'aria-label': 'Delete engine ' + engine.name,
                              class: 'bg-transparent bn f5 pointer vred',
                              onclick: B.ev ('delete', 'engine', engine.id, engine.name),
                              type: 'button',
                           }, ['i', {class: 'bi bi-trash'}]],
                        ]],
                        ['div', {class: 'bt f6 pa3 vborderblue-border'}, [
                           bound.length ? ['div', {class: 'mb2 vgray'}, 'Projects'] : '',
                           bound.length ? ['div', {class: 'flex flex-wrap mb3', style: style ({gap: '0.5rem'})}, dale.go (bound, function (project) {
                              return ['span', {
                                 class: 'br2 f6 fw6 ph2 pointer pv1 ' + views.projectColor (project.name),
                                 onclick: B.ev ('navigate', 'files/' + project.id),
                              }, project.name];
                           })] : '',
                           ['div', {class: 'mb2 vgray'}, 'Public key'],
                           ['div', {class: 'bg-vdeepnavy br2 code f7 pa2 vgray word-wrap'}, engine.publicKey],
                        ]],
                     ]];
                  }) : ['p', {class: 'f6 mb3 mt0 vgray'}, 'No engines added'],
                  ! newEngine ? '' : views.modal ({
                     'aria-label': 'Add engine',
                     'aria-modal': 'true',
                     onclick: B.ev ('rem', 'new', 'engine'),
                     role: 'dialog',
                  }, [
                     ['form', {onsubmit: B.ev ('create', 'engine', {raw: 'event.preventDefault ()'})}, [
                        ['h3', {class: 'f4 fw6 mb2 mt0 vlightblue'}, 'Add engine'],
                        ['p', {class: 'f6 mb4 mt0 vgray'}, 'Connect a machine that runs your projects.'],
                        ['label', {class: 'db f6 mb2 vgray', for: 'new-engine-name'}, 'Name'],
                        ['input', {
                           class: css.input + ' f6',
                           id: 'new-engine-name',
                           oninput: B.ev ('set', ['new', 'engine', 'name']),
                           placeholder: 'My server',
                           type: 'text',
                           value: newEngine.name || '',
                        }],
                        ['label', {class: 'db f6 mb2 vgray', for: 'new-engine-ip'}, 'IP address'],
                        ['input', {
                           class: css.input + ' code f6',
                           id: 'new-engine-ip',
                           oninput: B.ev ('set', ['new', 'engine', 'ip']),
                           placeholder: '203.0.113.10',
                           type: 'text',
                           value: newEngine.ip || '',
                        }],
                        ['div', {class: 'flex mt2', style: style ({gap: '0.75rem'})}, [
                           ['button', {
                              class: css.button + ' f6 flex-auto',
                              disabled: ! (newEngine.name || '').trim () || ! (newEngine.ip || '').trim (),
                              type: 'submit',
                           }, 'Add engine'],
                           ['button', {
                              class: 'bg-vhighlightblue bn br2 f6 fw6 pa3 pointer vlightblue',
                              onclick: B.ev ('rem', 'new', 'engine'),
                              type: 'button',
                           }, 'Cancel'],
                        ]],
                     ]],
                  ]),
               ]];
            }),
            B.view (['user', 'settings'], function (settings) {
               settings = settings || {};
               return ['label', {class: 'f6 flex items-center vgray'}, [
                  ['input', {
                     checked: !! settings.vi,
                     class: 'mr2',
                     onchange: (settings.vi ? '' : 'if (! confirm ("WARNING: MIGHT CAUSE ANXIETY AND PROWESS. Proceed?")) return this.checked = false; ') + B.ev ('update', 'user', {settings: {... settings, vi: ! settings.vi}}),
                     type: 'checkbox',
                  }],
                  'vi mode',
               ]];
            })]];
         }),
      ]],
   ]];
}

// *** PROJECTS ***

views.projectModals = function () {
   return ['div', [

         // Subscription modal
         B.view ([['show', 'subscribe'], ['user', 'subscriptionRequest']], function (subscribe, subscriptionRequest) {
            if (! subscribe) return ['div'];

            if (subscribe !== true) return views.modal ({onclick: B.ev ('rem', 'show', 'subscribe')}, [
               ['p', {class: 'f4 lh-copy ma0 mb4 vnearwhite'}, 'Are you sure that you want to give me money and start a vibey subscription? Don\'t play with my feelings'],
               ['div', {
                  class: 'flex flex-column flex-row-ns',
                  style: style ({gap: '1rem'}),
               }, [
                  ['button', {
                     class: css.button.replace ('white', 'vdeepnavy') + ' bg-vgreen f5',
                     onclick: B.ev (['request', 'subscription', subscribe], ['set', ['show', 'subscribe'], true]),
                     type: 'button',
                  }, 'Of course, confirm'],
                  ['button', {
                     class: css.button + ' f5',
                     onclick: B.ev ('set', ['show', 'subscribe'], true),
                     type: 'button',
                  }, 'Maybe not'],
               ]],
            ]);

            var plan = function (type, title, description, price, icons) {
               return ['div', {class: 'ba br3 flex flex-column flex-auto justify-between pa4 vborderblue-border w-100 w-50-ns'}, [
                  ['div', [
                     ['h3', {class: 'f4 fw6 ma0 mb2 vnearwhite'}, title],
                     ['p', {class: 'lh-copy ma0 mb3 vlightblue'}, description],
                     ['div', {class: 'f3 fw6 mb4 vnearwhite'}, [price, ['span', {class: 'f6 fw4 vgray'}, ' EUR/mo + VAT']]],
                  ]],
                  ['button', {
                     class: css.button.replace ('white', 'vdeepnavy') + ' bg-vgreen f5 w-100',
                     disabled: !! subscriptionRequest,
                     onclick: B.ev ('set', ['show', 'subscribe'], type),
                     type: 'button',
                  }, [['span', {class: 'mr2'}, icons], subscriptionRequest === 'sent' ? 'Requested' : 'Request']],
               ]];
            }

            return views.modal ({onclick: B.ev ('rem', 'show', 'subscribe')}, [
               ['h2', {class: 'f3 fw6 ma0 mb3 vnearwhite'}, 'Subscribe to create projects'],
               ['div', {
                  class: 'flex flex-column flex-row-ns',
                  style: style ({gap: '1.5rem'}),
               }, [
                  plan ('full', 'Subscription + Small server', 'We host your projects on a small server.', '25', '💸💸'),
                  plan ('byoe', 'Subscription + Bring my own server', 'Run your projects on a server you provide.', '10', '💸🤖'),
               ]],
               ['p', {class: 'lh-copy ma0 mt4 vgray'}, [
                  'Remember that vibey is ',
                  ['a', {
                     class: 'underline vlightblue',
                     href: 'https://github.com/altocodenl/vibey',
                     target: '_blank',
                  }, 'open source'],
                  ' and you can run it for free, both locally and in your own server.',
               ]],
            ]);
         }),

         // Project creation modal
         B.view ([['engines'], ['new', 'project'], ['user'], ['list', 'projects']], function (engines, newProject, user, projects) {
            if (newProject === undefined) return ['div'];

            var randomName = function () {
               var verbs = ['be', 'have', 'do', 'say', 'go', 'get', 'make', 'know', 'think', 'take', 'see', 'come', 'want', 'look', 'use', 'find', 'give', 'tell', 'work', 'call', 'try', 'ask', 'need', 'feel', 'become', 'leave', 'put', 'mean', 'keep', 'let'];
               var nouns = ['time', 'year', 'people', 'way', 'day', 'man', 'woman', 'child', 'world', 'life', 'hand', 'part', 'place', 'case', 'week', 'company', 'system', 'program', 'question', 'work', 'government', 'number', 'night', 'point', 'home', 'water', 'room', 'mother', 'area', 'money'];
               var random = function (list) {
                  return list [Math.floor (Math.random () * list.length)];
               }

               return random (verbs) + ' ' + random (nouns);
            }

            var allowCreation = (function () {
               var name = (newProject.name || '').trim ();
               if (name.length === 0) return 'empty';
               var conflict = dale.stop (projects, true, function (project) {
                  return project.name === name;
               });
               return conflict ? 'conflict' : true;
            }) ();

            return views.modal ({onclick: B.ev ('rem', 'new', 'project')}, [
               ['div', {
                  class: 'h3 relative w-100',
               }, [
                  ['i', {class: 'absolute bi bi-pencil left-1 project-input-icon vmidblue'}],
                  ['span', {
                     class: 'absolute pointer project-input-icon right-1',
                     id: 'dice-project',
                     onclick: B.ev ('set', ['new', 'project', 'name'], randomName ()),
                  }, [
                     ['i', {class: 'bi bi-dice-' + Math.ceil (Math.random () * 5) + ' vmidblue'}],
                     views.tooltip ('D'),
                  ]],
                  ['input', {
                     class: 'ba bg-vnavy border-box br3 f5 h-100 outline-0 vborderblue-border vlightblue w-100',
                     id: 'new-project-input',
                     oninput: B.ev ('set', ['new', 'project', 'name']),
                     placeholder: 'Name your project',
                     style: style ({
                        'padding-left': '2.75rem',
                        'padding-right': '2.75rem',
                     }),
                     type: 'text',
                     value: newProject.name,
                  }],
               ]],
               (user.engines || []).length < 2 ? '' : ['div', {class: 'flex items-center mt3'}, [
                  ['label', {class: 'f5 mr3 vgray', for: 'new-project-engine'}, 'Engine'],
                  ['select', {
                     class: 'ba bg-vnavy border-box br3 f5 outline-0 pa3 pointer vborderblue-border vlightblue w-50',
                     id: 'new-project-engine',
                     onchange: B.ev ('set', ['new', 'project', 'engine']),
                  }, dale.go (user.engines, function (engine) {
                     return ['option', {selected: engine === newProject.engine, value: engine}, dale.fil (engines, undefined, function (e) {
                        if (e.id === engine) return e.name;
                     }) [0] || engine];
                  })],
               ]],
               ['button', {
                  class: 'bn br3 f5 fw7 mt3 pointer pv3 relative vblack w-100 ' + (allowCreation === true ? 'bg-vgreen' : 'bg-mid-gray'),
                  disabled: allowCreation !== true,
                  id: 'create-project',
                  onclick: B.ev ('create', 'project'),
               }, [allowCreation === true ? views.tooltip ('E') : '', {
                  conflict: 'That name\'s taken',
                  empty: 'Enter a name',
                  true: 'Boom',
               } [allowCreation]]]
            ]);
         }),

         // Edit project modal
         B.view ([['edit', 'project'], ['list', 'projects']], function (editProject, projects) {
            if (! editProject) return ['div'];

            var allowEdit = (function () {
               var name = (editProject.name || '').trim ();
               if (name.length === 0) return 'empty';
               var conflict = dale.stop (projects, true, function (project) {
                  return project.id !== editProject.id && project.name === name;
               });
               return conflict ? 'conflict' : true;
            }) ();

            return views.modal ({onclick: B.ev ('rem', 'edit', 'project')}, [
               ['div', {class: 'h3 relative w-100'}, [
                  ['i', {class: 'absolute bi bi-pencil left-1 project-input-icon vmidblue'}],
                  ['input', {
                     class: 'ba bg-vnavy border-box br3 f5 h-100 outline-0 vborderblue-border vlightblue w-100',
                     id: 'edit-project-input',
                     oninput: B.ev ('set', ['edit', 'project', 'name']),
                     placeholder: 'Rename your project',
                     style: style ({'padding-left': '2.75rem'}),
                     type: 'text',
                     value: editProject.name,
                  }],
               ]],
               ['button', {
                  class: 'bn br3 f5 fw7 mt3 pointer pv3 vblack w-100 ' + (allowEdit === true ? 'bg-vgreen' : 'bg-mid-gray'),
                  disabled: allowEdit !== true,
                  id: 'rename-project',
                  onclick: B.ev ('edit', 'project'),
               }, {
                  conflict: 'That name\'s taken',
                  empty: 'Enter a name',
                  true: 'Rename',
               } [allowEdit]]
            ]);
         }),
   ]];
}

// *** FILES ***

// Rewrites relative paths in rendered markdown, resolving them against `folder` (a doc's folder, or '' for the project root): srcs load through the file endpoint and hrefs open the file in vibey. Links to images, audio and video also show the media; images and video fit the visible area (cqh falls back to the viewport outside the chat). Used by doc views and chat messages.
var localPaths = function (html, folder, tile) {
   var fit = 'max-height: calc(100cqh - 6rem)';
   return html.replace (/<img\b/gi, '<img class="mw-100" style="' + fit + '"').replace (/(<a\b[^>]*?\bhref="((?![a-z][a-z0-9+.-]*:|\/|#)[^"]*\.(avif|bmp|gif|jpe?g|m4a|mov|mp3|mp4|ogg|png|wav|webm|webp))"[^>]*>)([\s\S]*?)<\/a>/gi, function (match, open, href, extension, text) {
      // Players go after the link, so clicking their controls doesn't follow it.
      if (/^(m4a|mp3|ogg|wav)$/i.test (extension)) return match + '<audio class="db mt2 mw-100" controls data-generated src="' + href + '"></audio>';
      if (/^(mov|mp4|webm)$/i.test (extension)) return match + '<video ' + (tile ? '' : 'autoplay ') + 'class="db mt2 mw-100" controls data-generated loop ' + (tile ? 'preload="none" ' : '') + 'src="' + href + '" style="' + fit + '"></video>';
      return open + text + '<img alt="' + text.replace (/<[^>]*>/g, '').replace (/"/g, '&quot;') + '" class="db mt2 mw-100" data-generated src="' + href + '" style="' + fit + '"></a>';
   }).replace (/(<(a|audio|img|video)\b[^>]*?\b(?:href|src)=")(?![a-z][a-z0-9+.-]*:|\/|#)([^"]*)"/gi, function (match, prefix, tag, src) {
      var parts = folder ? folder.split ('/') : [], original = src;
      try {src = decodeURI (src.replace (/&amp;/g, '&'));} catch (error) {}
      dale.go (src.split (/[?#]/) [0].split ('/'), function (part) {
         if (part === '..') parts.pop ();
         else if (part !== '.' && part !== '') parts.push (part);
      });
      if (tag.toLowerCase () === 'a') return prefix + '#/f/#lp/' + filePath (parts.join ('/')) + '" data-file="' + filePath (parts.join ('/')) + '" data-path="' + original + '" onclick="if (! event.metaKey && ! event.ctrlKey && ! event.shiftKey) {event.preventDefault (); event.stopPropagation (); B.call (\'open\', \'file\', decodeURIComponent (this.dataset.file));}"';
      return prefix + '/f/' + filePath (parts.join ('/')) + '" data-path="' + original + '"';
   }).replace (/<pre><code class="language-html">([\s\S]*?)<\/code><\/pre>/g, function (match, code) {
      if (tile) return match;
      var resize = '&lt;script&gt;new ResizeObserver (function () {parent.postMessage ({vibeyHeight: document.documentElement.scrollHeight}, &#39;*&#39;);}).observe (document.body);&lt;/script&gt;';
      return match.replace ('<pre>', '<pre style="display: none">') + '<iframe class="bg-white bn br2 db w-100" data-generated data-live sandbox="allow-scripts" srcdoc="' + code + resize + '" style="height: 9.375rem"></iframe>';
   });
}

views.railButton = function (icon, label, attributes, active, tooltip) {
   return [attributes.href ? 'a' : 'button', {
      ... (attributes.href ? {} : {type: 'button'}),
      ... attributes,
      class: 'bn color-inherit f7 flex flex-column fw6 items-center no-underline pointer pv1 relative w-100 ' + (active ? 'bg-black-20' : 'bg-transparent'),
   }, [
      tooltip ? views.tooltip (tooltip, 'right') : '',
      ['i', {class: 'bi f4 ' + icon}],
      label,
   ]];
}

views.list = function () {
   return B.view ([['mobile'], ['project', 'name'], ['project', 'read'], ['files', 0, 'name'], ['files', 1, 'name'], ['files', 0, 'full'], ['files', 1, 'full'], ['user', 'id'], ['project', 'pseudo'], ['project', 'id'], ['opening']], function (mobile, project, read, first, second, firstFull, secondFull, userId, pseudo, projectId, opening) {
      var all, previews, search, folder, prefix;
      var names = [first, second];
      var canCreate = ! read || (pseudo && pseudo !== 'public');
      var create = pseudo ? B.ev ('start', 'project') : B.ev (['set', ['new', 'file'], ''], ['set', ['new', 'type'], 'chat']);
      var plusTile = function () {
         return ! canCreate ? '' : ['button', {
            'aria-label': 'Add',
            class: 'b--dashed ba bg-transparent br3 dim f3 flex flex-column fw7 items-center justify-center pointer relative vborderblue-border vgreen',
            onclick: create,
            style: style ({
               'border-width': '0.1875rem',
               height: mobile ? 'calc((100vw - 2rem) * 8 / 21)' : '11rem',
            }),
            title: 'Add',
            type: 'button',
         }, [views.tooltip ('E', 'right'), ['i', {class: 'bi bi-plus-lg', style: style ({'font-size': '4rem'})}], 'Add']];
      };
      // On mobile, an open file always takes the full pane.
      var full = opening ? undefined : firstFull ? 0 : secondFull ? 1 : mobile && (first || second) ? (first ? 0 : 1) : undefined;
      var refresh = function () {
         all = dale.fil (B.get ('list', 'items'), undefined, function (file) {
            if (! B.get ('show', 'chats') || /\.chat\.md$/.test (file.name)) return file;
         });
         previews = B.get ('list', 'previews') || {};
         search = B.get ('search', 'list', 'query');
         folder = B.get ('search', 'list', 'folder') ? B.get ('search', 'list', 'folder').split ('/') : [];
         prefix = B.get ('search', 'list', 'folder') ? B.get ('search', 'list', 'folder') + '/' : '';
      };
      refresh ();
      var list = function () {
         var publicProjects = dale.fil (B.get ('list', 'projects'), undefined, function (other) {
            if (other.public) return other;
         });
         var projects = prefix || B.get ('show', 'chats') || ! B.get ('list', 'projects') ? [] : (pseudo === 'public' || B.get ('user', 'mode') !== 'cloud' ? [] : [{id: 'public', name: 'public', preview: publicProjects.slice (0, 8), previewCount: publicProjects.length}]).concat (B.get ('list', 'projects'));
         return dale.acc (dale.fil (projects, undefined, function (other) {
            if (! search || (search !== search.toLowerCase () ? other.name : other.name.toLowerCase ()).indexOf (search) !== -1) return {... other, project: true};
         }), [], function (items, other) {
            if (! other.preview || ! other.preview.length) return items.concat (other);
            var shown = other.previewCount === folderPreviewLimit + 1 ? other.previewCount : folderPreviewLimit;
            return items.concat ({... other, total: other.previewCount}, dale.go (other.preview.slice (0, shown), function (entry) {
               return type (entry) === 'object' ? {entry: true, id: entry.id, name: other.name + '/' + entry.name, project: true} : {entry: true, folder: /\/$/.test (entry), id: other.id, name: other.name + '/' + entry.replace (/\/$/, '')};
            }));
         }).concat (prefix || B.get ('show', 'chats') ? [] : dale.go (B.get ('apps') || [], function (port) {
            return {app: true, name: 'APP:' + port};
         })).concat (search ? dale.fil (all, undefined, function (file) {
            if (file.name.indexOf (prefix) === 0 && (search !== search.toLowerCase () ? file.name : file.name.toLowerCase ()).indexOf (search) !== -1) return file;
         }) : dale.acc (group (prefix), [], function (items, item) {
            if (! item.folder) return items.concat (item);
            var children = dale.fil (all, undefined, function (file) {
               if (file.name.indexOf (item.name + '/') === 0) return {... file, child: true};
            });
            var shown = children.length === folderPreviewLimit + 1 ? children.length : folderPreviewLimit;
            return items.concat (item, children.slice (0, shown));
         }));
      };
      var icon = function (name) {
         return dale.stopNot ([
            [/^APP:\d+$/, 'bi-window'],
            [/\.chat\.md$/, 'bi-chat-left-dots'],
            [/\.md$/, 'bi-file-text'],
            [/\.pdf$/i, 'bi-file-earmark-pdf'],
            [/\.(avif|bmp|gif|heic|ico|jpe?g|png|svg|webp)$/i, 'bi-image'],
            [/\.(avi|m4v|mkv|mov|mp4|ogv|webm)$/i, 'bi-film'],
            [/\.(flac|m4a|mp3|ogg|wav)$/i, 'bi-music-note-beamed'],
            [/\.html?$/i, 'bi-filetype-html'],
            [/\.css$/i, 'bi-filetype-css'],
            [/\.json$/i, 'bi-filetype-json'],
            [/\.(csv|tsv|xlsx?)$/i, 'bi-file-earmark-spreadsheet'],
            [/\.(db|sqlite3?)$/i, 'bi-database'],
            [/\.(7z|gz|rar|tar|tgz|zip)$/i, 'bi-file-earmark-zip'],
            [/\.(c|cpp|go|java|js|jsx|mjs|php|py|rb|rs|sh|sql|ts|tsx)$/i, 'bi-file-earmark-code'],
            [/\.(log|txt)$/i, 'bi-file-earmark-text'],
         ], undefined, function (pair) {
            if (pair [0].test (name)) return pair [1];
         }) || (previews [name] === false ? 'bi-file-earmark-binary' : 'bi-file-earmark');
      };
      var group = function (prefix) {
         return dale.acc (all, [], function (items, file) {
            if (file.name.indexOf (prefix) !== 0) return items;
            var rest = file.name.slice (prefix.length);
            if (rest.indexOf ('/') === -1) return items.concat (file);
            var name = prefix + rest.split ('/') [0];
            var folder = dale.stopNot (items, undefined, function (item) {
               if (item.folder && item.name === name) return item;
            });
            if (! folder) items.push (folder = {count: 0, folder: true, mtime: file.mtime, name: name, size: 0});
            folder.count++;
            folder.size += file.size;
            if (new Date (file.mtime) > new Date (folder.mtime)) folder.mtime = file.mtime;
            return items;
         });
      };
      var show = function (name, text, big) {
         return /\.mp4$/i.test (name) ? ['video', {
            class: 'bg-black-10 br2 flex-auto',
            muted: true,
            playsinline: true,
            preload: 'metadata',
            src: '/f/' + filePath (name) + '#t=0.1',
            style: style ({
               'min-width': '0',
               'object-fit': big ? 'contain' : 'cover',
               'pointer-events': 'none',
            }),
         }] : /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i.test (name) ? ['div', {
            class: 'bg-black-10 br2 flex-auto overflow-hidden relative',
            style: style ({
               'min-width': '0',
            }),
         }, [
            ['div', {class: 'absolute absolute--fill flex items-center justify-center'}, views.spinny ('white')],
            ['img', {
               alt: name,
               class: 'absolute absolute--fill br2 h-100 w-100',
               loading: 'lazy',
               onerror: 'this.previousSibling.style.display = "none"',
               onload: 'this.previousSibling.style.display = "none"',
               src: '/f/' + filePath (name),
               style: style ({
                  'object-fit': big ? 'contain' : 'cover',
               }),
            }],
         ]] : text === false ? ['div', {class: 'bg-black-10 br2 flex-auto overflow-hidden relative'}, [
            ['pre', {
               class: 'absolute absolute--fill code f7 lh-copy ma0 o-40 pa2',
               style: style ({
                  'white-space': 'pre-wrap',
                  'word-break': 'break-all',
               }),
            }, dale.go (dale.times (12), function () {
               return dale.go (name.split (''), function (character) {
                  return ('0000000' + character.charCodeAt (0).toString (2)).slice (-8);
               }).join (' ');
            }).join (' ')],
            ['div', {class: 'absolute absolute--fill flex items-center justify-center'}, ['i', {
               class: 'bi bi-file-earmark-binary-fill f1',
            }]],
         ]] : text == null ? ['div', {class: 'bg-black-10 br2 flex flex-auto items-center justify-center'}, views.spinny ('white')] : /\.html?$/i.test (name) && big ? ['div', {class: 'bg-white br2 flex-auto relative'}, ['iframe', {
            class: 'absolute bn h-100 left-0 top-0 w-100',
            sandbox: 'allow-scripts',
            srcdoc: text,
            title: name,
         }]] : /\.html?$/i.test (name) ? ['div', {class: 'bg-white br2 flex-auto overflow-hidden relative'}, ['iframe', {
            class: 'absolute bn left-0 top-0',
            sandbox: 'allow-scripts',
            srcdoc: text || '',
            style: style ({
               height: '400%',
               'pointer-events': 'none',
               transform: 'scale(0.25)',
               'transform-origin': '0 0',
               width: '400%',
            }),
            tabindex: '-1',
            title: name,
         }]] : /\.chat\.md$/.test (name) ? ['div', {
            class: 'bg-vdeepnavy br2 flex flex-auto flex-column-reverse lh-copy pa2 tile-chat vnearwhite ' + (big ? 'f6 ' : 'f7 ') + 'overflow-hidden',
            opaque: true,
         }, ['div', dale.go ((text || '').split (/^əəə head [0-9a-f-]{36}\n/im), function (message, index) {
            var body = message.match (/^əəə body [0-9a-f-]{36}\n/im);
            if (index > 0 && ! body) return;
            var head = body ? message.slice (0, body.index) : '';
            if (/^from systemPrompt$/m.test (head)) return;
            var from = (head.match (/^from (.+)$/m) || ['', '']) [1];
            var to = (head.match (/^to (.+)$/m) || ['', '']) [1];
            var said = (body ? message.slice (body.index + body [0].length) : message).trim ();
            if (! said) return;
            return ['div', {
               class: 'mb2 relative',
               style: style ({
                  padding: '0.375rem 0.5rem',
               }),
            }, [
               ['div', {
                  class: 'absolute absolute--fill br3 ' + views.projectColor (from),
                  style: style ({
                     opacity: '0.12',
                     'pointer-events': 'none',
                  }),
               }],
               from ? ['span', {class: 'br1 code dib fw7 mb1 ph1 relative ' + views.projectColor (from)}, from === userId ? 'you' : from] : '',
               ['div', {
                  class: 'relative' + (from === 'shell' || to === 'shell' || from === 'client' || /^ai-/.test (from) ? ' code' : ''),
                  style: style ({
                     'overflow-wrap': 'anywhere',
                  }),
               }, /^base64 1$/m.test (head) ? [['i', {class: 'bi bi-paperclip mr1'}], (head.match (/^name (.+)$/m) || ['', 'file']) [1]] : from === 'shell' || to === 'shell' || from === 'client' ? ['pre', {class: 'code ma0'}, big ? said : said.slice (0, 300)] : ['LITERAL', localPaths (marked.parse (said, {breaks: true}), '', true)]],
            ]];
         })]] : /\.md$/i.test (name) ? ['div', {
            class: 'bg-vdeepnavy br2 flex-auto lh-copy pa2 vgray ' + (big ? 'f6 ' : 'f7 ') + 'overflow-hidden',
            opaque: true,
         }, ['LITERAL', localPaths (marked.parse (text || '', {breaks: true}), name.split ('/').slice (0, -1).join ('/'), true)]] : ['pre', {
            class: 'bg-vnavy br2 code flex-auto lh-copy ma0 pa2 vnearwhite ' + (big ? 'f6 ' : 'f7 ') + 'overflow-hidden',
            style: style ({
               'white-space': 'pre-wrap',
            }),
         }, text || ''];
      };
      var card = function (file, index, small) {
         var preview = previews [file.name];
         var tileIcon = file.project ? (file.id === 'public' ? 'bi-globe' : 'bi-box') : file.folder ? 'bi-folder' : icon (file.name);
         var thin = file.entry || file.project || file.folder;
         var rail = thin ? '0rem' : mobile && ! small ? 'calc(100vw * 2 / 13)' : (small ? 3.75 : 5) / (mobile ? 2 : 1) + 'rem';
         var host = projectId === 'vibey-host' && file.name === 'APP:5353';
         return ['div', {
            class: 'bg-vnavy br3 ' + (host ? '' : 'dim ') + 'flex flex-column flex-shrink-0 overflow-hidden ' + (host ? '' : 'pointer ') + 'relative shadow-4 vlightblue' + (small ? '' : ' project-tile'),
            id: small || file.entry || host || index > 7 ? undefined : 'tile-' + (index + 1),
            onclick: host ? undefined : B.ev (['stop', 'propagation', {raw: 'event'}], file.project || file.entry ? ['navigate', 'files/' + file.id] : file.folder ? ['go', 'list', {
               folder: file.name,
               search: '',
            }] : ['open', 'file', file.name]),
            style: style ({
               'animation-delay': Math.min (index, 24) * 0.04 + 's',
               border: (small ? '0.125rem' : '0.1875rem') + ' solid ' + css.colors [views.projectColor (file.name, true)],
               'border-left-width': small ? '0.375rem' : '0.5rem',
               height: thin ? undefined : mobile && ! small ? 'calc((100vw - 2rem) * 8 / 21)' : (small ? 5 : 11) / (mobile ? 2 : 1) + 'rem',
               'margin-left': file.child || file.entry ? '1rem' : undefined,
               'padding-right': rail,
            }),
         }, [
            ['div', {
               class: 'absolute bottom-0 flex items-start justify-center right-0 top-0 ' + (small ? 'pt1 ' : 'pt2 ') + views.projectColor (file.name),
               style: style ({
                  width: rail,
               }),
            }, [
               thin || file.app || small || read ? '' : ['div', {
                  class: 'absolute bottom-0 flex flex-column items-center pb2 w-100',
                  onclick: B.ev ('stop', 'propagation', {raw: 'event'}),
               }, views.railButton ('bi-trash', 'Delete', {
                  onclick: B.ev ('remove', 'file', file.name),
                  title: 'Delete file',
               })],
            ]],
            ['div', {
               class: 'flex flex-shrink-0 items-center relative z-1 ' + (small ? 'ph1 ' : 'ph2 pv1 ') + views.projectColor (file.name),
               style: style ({
                  gap: '0.5rem',
                  height: small || thin ? undefined : '23.8%',
                  'margin-right': 'calc(-1 * ' + rail + ')',
                  'padding-bottom': small ? '0.1667rem' : undefined,
                  'padding-top': small ? '0.1667rem' : undefined,
               }),
            }, [
               small || file.entry || host || index > 7 ? '' : views.tooltip (String (index + 1), 'right'),
               ['i', {class: 'bi flex-shrink-0 lh-solid ' + (small ? 'f6 ' : 'f4 ') + tileIcon}],
               ['div', {
                  class: (small ? 'f7' : 'f6') + ' flex-auto fw7 truncate',
                  title: file.name,
               }, [
                  ['span', file.project ? (file.ownerUsername && file.owner !== userId ? file.ownerUsername + '/' : '') + file.name : ((small ? file.name.split ('/').pop () : file.name.slice (prefix.length)) + (file.folder ? '/' : '')).replace (/([^/])\.[^./]{1,4}$/, '$1')],
                  /\.chat\.md$/.test (file.name) ? B.view ([['pending', 0, 'messages'], ['pending', 1, 'messages']], function (first, second) {
                     return ['span', (first || []).concat (second || []).some (function (k) {return k.indexOf (file.name) !== -1;}) ? ['span', {class: 'dib ml1', style: style ({transform: 'scale(0.75)'})}, views.spinny ('vnearwhite')] : ''];
                  }) : '',
               ]],
               file.entry ? '' : ['div', {
                  class: 'f7 flex-shrink-0 o-70',
                  style: style ({
                     'font-size': small ? '0.625rem' : undefined,
                  }),
               }, file.project ? (file.total ? file.total + (file.total === 1 ? ' item · ' : ' items · ') : '') + (file.last ? ago (file.last) : 'Public projects') : host ? '' : file.app ? ['a', {
                  class: 'color-inherit no-underline',
                  href: window.location.protocol + '//' + file.name.slice (4) + '--' + window.location.host + '/',
                  onclick: B.ev ('stop', 'propagation', {raw: 'event'}),
                  target: '_blank',
                  title: 'Open app in a new tab',
               }, [['i', {class: 'bi bi-box-arrow-up-right mr1'}], 'Open app']] : (file.folder ? (file.total ? file.total + (file.total === 1 ? ' item' : ' items') : file.count + (file.count === 1 ? ' file' : ' files')) + ' · ' : '') + size (file.size) + ' · ' + ago (file.mtime)],
               dale.fil (file.entry ? [] : file.project ? (file.owner !== userId ? [] : [
                  ['bi-pencil', 'Rename', ['set', ['edit', 'project'], {id: file.id, name: file.name}]],
                  file.id === 'vibey-host' ? undefined : ['bi-trash', 'Delete project', ['remove', 'project', file]],
               ]) : file.folder && ! read ? [
                  ['bi-pencil', 'Rename folder', ['set', ['edit', 'file'], {newName: file.name, oldName: file.name}]],
                  ['bi-trash', 'Delete folder', ['remove', 'folder', {count: file.count, name: file.name}]],
               ] : [], undefined, function (button) {
                  if (button) return ['button', {
                     'aria-label': button [1],
                     class: 'bg-transparent bn color-inherit dim f6 flex-shrink-0 pa0 pointer',
                     onclick: B.ev (['stop', 'propagation', {raw: 'event'}], button [2]),
                     title: button [1],
                     type: 'button',
                  }, ['i', {class: 'bi ' + button [0]}]];
               }),
            ]],
            thin ? '' : ['div', {
               class: 'flex flex-auto',
               style: style ({
                  'min-height': '0',
                  'min-width': '0',
               }),
            }, [
               file.app ? ['div', {class: 'bg-black-10 br2 f2 flex flex-auto items-center justify-center'}, host ? ['LITERAL', '<svg xmlns="http://www.w3.org/2000/svg" class="db" viewBox="0 0 18 16" width="2.5rem" height="2.25rem">' + css.vibeyV (css.colors.vnearwhite) + '</svg>'] : ['i', {class: 'bi bi-window'}]] : show (file.name, preview),
            ]],
         ]];
      };
      return ['div', {class: css.join ('flex overflow-hidden vh-100', mobile ? 'flex-column' : '')}, [
         ['style', [
            ['.tile-chat h1, .tile-chat h2, .tile-chat h3, .tile-chat h4', {
               'font-size': '1em',
               margin: '0.25em 0',
            }],
            ['.tile-chat p', {
               margin: '0.25em 0',
            }],
            ['.tile-chat pre', {
               'white-space': 'pre-wrap',
            }],
            ['.flip-card', {
               'transform-style': 'preserve-3d',
               transition: 'transform 0.6s',
            }],
            ['.flip-card > div', {
               'backface-visibility': 'hidden',
            }],
            ['.flip-card > div:last-child', {
               'pointer-events': 'none',
               transform: 'rotateY(180deg)',
            }],
            ['.flip-card.flipped', {
               transform: 'rotateY(180deg)',
            }],
            ['.flip-card.flipped > div:first-child', {
               'pointer-events': 'none',
            }],
            ['.flip-card.flipped > div:last-child', {
               'pointer-events': 'auto',
            }],
         ]],
         ['div', {
            class: 'flex flex-auto flex-column',
            style: style ({
               'min-height': '0',
               'min-width': '0',
            }),
         }, [
            (function () {
               var header = function () {return B.view ([['search', 'list', 'folder'], ['search', 'list', 'query'], ['show', 'chats']], function () {
                  refresh ();
                  return ['div', {class: 'bg-vdeepnavy flex-shrink-0 pb1 pt2 ' + (mobile ? 'ph2' : 'ph3')}, [
                     ['div', {
                        class: 'f5 flex flex-wrap fw6 items-center mb2 vlightblue',
                        style: style ({
                           gap: '0.5rem',
                           'min-width': '0',
                        }),
                     }, [
                        B.get ('user', 'anonymous') ? ['a', {
                           class: 'db dim flex-shrink-0',
                           href: 'https://hivibey.com',
                           title: 'vibey',
                        }, ['div', {
                           'aria-label': 'vibey',
                           class: 'db pa1',
                           role: 'img',
                           style: style ({
                              height: '2rem',
                              width: '2rem',
                           }),
                        }, ['LITERAL', '<svg xmlns="http://www.w3.org/2000/svg" class="db" viewBox="0 0 18 16" width="100%" height="100%">' + css.vibeyV (css.colors.vnearwhite) + '</svg>']]] : userId && (pseudo || projectId) === userId ? ['div', {
                           'aria-label': 'vibey',
                           class: 'db dim flex-shrink-0 pa1 pointer',
                           onclick: B.ev ('navigate', 'settings'),
                           role: 'img',
                           style: style ({
                              height: '2rem',
                              width: '2rem',
                           }),
                           title: 'Settings',
                        }, ['LITERAL', '<svg xmlns="http://www.w3.org/2000/svg" class="db" viewBox="0 0 18 16" width="100%" height="100%">' + css.vibeyV (css.colors.vnearwhite) + '</svg>']] : '',
                        B.get ('user', 'anonymous') || userId && (pseudo || projectId) === userId ? ['i', {class: 'bi bi-chevron-right f6 flex-shrink-0 vmidblue'}] : '',
                        B.get ('user', 'anonymous') ? (pseudo === 'public' ? '' : [
                           ['span', {
                              class: 'dim flex-shrink-0 pointer',
                              onclick: B.ev ('navigate', 'home', {raw: 'event.metaKey || event.ctrlKey'}),
                              title: 'Public projects',
                           }, [['i', {class: 'bi bi-globe mr1'}], 'public']],
                           ['i', {class: 'bi bi-chevron-right f6 flex-shrink-0 vmidblue'}],
                        ]) : ['div', {
                           class: 'dim flex flex-shrink-0 items-end pointer relative',
                           onclick: B.ev ('navigate', 'home', {raw: 'event.metaKey || event.ctrlKey'}),
                           title: 'Home',
                        }, [
                           views.tooltip ('H', 'below'),
                           ['i', {class: 'bi bi-house-fill f3 lh-solid'}],
                           ['i', {class: 'bi bi-tree-fill f5 lh-solid vgreen'}],
                        ]],
                        userId && (pseudo || projectId) === userId ? '' : ['div', {
                           class: 'flex items-center',
                           style: style ({
                              gap: '0.5rem',
                              'min-width': '0',
                           }),
                        }, [
                           B.get ('user', 'anonymous') ? '' : ['i', {class: 'bi bi-chevron-right f6 flex-shrink-0 vmidblue'}],
                           ['span', {
                              class: 'dim pointer truncate',
                              onclick: B.ev ('go', 'list', {
                                 0: undefined,
                                 1: undefined,
                                 folder: '',
                                 search: '',
                              }, false, {raw: 'event.metaKey || event.ctrlKey'}),
                              style: style ({
                                 'border-bottom': '0.125rem solid ' + css.colors [views.projectColor (project, true)],
                              }),
                              title: project || '',
                           }, [pseudo === 'public' ? ['i', {class: 'bi bi-globe mr1'}] : '', project || '']],
                        ]],
                        dale.go (folder, function (part, index) {
                           return ['div', {
                              class: 'flex items-center',
                              style: style ({
                                 gap: '0.5rem',
                                 'min-width': '0',
                              }),
                           }, [
                              ['i', {class: 'bi bi-chevron-right f6 flex-shrink-0 vmidblue'}],
                              ['span', {
                                 class: 'dim pointer truncate',
                                 onclick: B.ev ('go', 'list', {
                                    folder: folder.slice (0, index + 1).join ('/'),
                                    search: '',
                                 }, false, {raw: 'event.metaKey || event.ctrlKey'}),
                                 style: style ({
                                    'border-bottom': '0.125rem solid ' + css.colors [views.projectColor (folder.slice (0, index + 1).join ('/'), true)],
                                 }),
                                 title: part,
                              }, [['i', {class: 'bi bi-folder mr1'}], part]],
                           ]];
                        }),
                        ['div', {
                           class: 'flex flex-shrink-0 items-center ml-auto',
                           style: style ({
                              gap: '0.5rem',
                           }),
                        }, [
                           read || pseudo || (mobile && folder.length) ? '' : B.view (['project', 'size', 'bytes'], function (bytes) {
                              return ['button', {
                                 'aria-label': 'Download project',
                                 class: 'ba bg-transparent br2 f6 fw6 ph3 pointer pv2 vborderblue-border vgray',
                                 onclick: B.ev ('download', 'project', {name: project}),
                                 title: 'Download project',
                                 type: 'button',
                              }, [
                                 ['i', {class: 'bi bi-download mr1'}],
                                 'Download' + (bytes === undefined ? '' : ' (' + size (bytes) + ')'),
                              ]];
                           }),
                           read || pseudo || mobile ? '' : ['button', {
                              'aria-label': 'Clear history',
                              class: 'ba bg-transparent br2 f6 fw6 ph3 pointer pv2 vborderblue-border vgray',
                              onclick: B.ev ('clear', 'history'),
                              title: 'Clear history',
                              type: 'button',
                           }, ['i', {class: 'bi bi-eraser'}]],
                           B.get ('user', 'anonymous') ? ['button', {
                              'aria-label': 'Login',
                              class: 'ba bg-transparent br2 f6 fw6 ph3 pointer pv2 vborderblue-border vgray',
                              onclick: B.ev ('navigate', 'login'),
                              title: 'Login',
                              type: 'button',
                           }, [
                              ['i', {class: 'bi bi-person-walking mr1'}],
                              'Login',
                           ]] : '',
                        ]],
                     ]],
                     ['div', {
                        class: 'flex',
                        style: style ({
                           gap: '0.75rem',
                        }),
                     }, [
                        ['div', {class: 'flex-auto relative'}, [
                           views.tooltip ('S', 'corner'),
                           ['i', {
                              class: 'absolute bi bi-search left-1 project-input-icon vmidblue',
                              style: style ({
                                 'pointer-events': 'none',
                              }),
                           }],
                           ['input', {
                              class: 'ba bg-vdeepnavy border-box bw1 f5 fw6 outline-0 vlightblue vmidblue-border w-100',
                              id: 'search-file',
                              oninput: B.ev ('go', 'list', {raw: '({search: this.value})'}, true),
                              placeholder: 'Search',
                              style: style ({
                                 'border-radius': '0.75rem',
                                 height: '3rem',
                                 'padding-left': '2.5rem',
                                 'padding-right': '3rem',
                              }),
                              type: 'text',
                              value: search || '',
                           }],
                           ['button', {
                              'aria-pressed': B.get ('show', 'chats') ? 'true' : 'false',
                              class: 'absolute bn f5 flex items-center justify-center pointer project-input-icon ' + (B.get ('show', 'chats') ? 'bg-vpurple vdeepnavy' : 'bg-vhighlightblue vpurple'),
                              onclick: B.ev ('set', ['show', 'chats'], ! B.get ('show', 'chats')),
                              style: style ({
                                 'border-radius': '0.5rem',
                                 height: '2.25rem',
                                 right: '0.375rem',
                                 width: '2.25rem',
                              }),
                              title: B.get ('show', 'chats') ? 'Show all files' : 'Show only chats',
                              type: 'button',
                           }, ['i', {class: 'bi bi-chat-left-dots'}]],
                        ]],
                        ! canCreate ? '' : ['button', {
                           'aria-label': 'New file',
                           class: 'bg-vgreen bn f5 flex flex-shrink-0 fw6 items-center justify-center pointer vdeepnavy',
                           onclick: create,
                           style: style ({
                              'border-radius': '0.75rem',
                              gap: '0.5rem',
                              height: '3rem',
                              width: mobile || read ? '3rem' : '6.75rem',
                           }),
                           title: 'New file',
                        }, [['i', {class: 'bi bi-plus-lg f4'}], mobile || read ? '' : 'Add']],
                     ]],
                  ]];
               });};
               var grid = function () {return B.view ([['apps'], ['list', 'items'], ['list', 'loading'], ['list', 'projects'], ['search', 'list', 'folder'], ['search', 'list', 'query'], ['show', 'chats']], function () {
                  refresh ();
                  if (B.get ('list', 'loading')) return ['div', {class: 'flex flex-auto items-center justify-center'}, ['div', {style: style ({transform: 'scale(4)'})}, views.spinny ()]];
                  var items = list ();
                  return ['div', {
                     class: 'flex-auto overflow-y-auto pb3 pt1 ' + (mobile ? 'ph2' : 'ph3'),
                     onscroll: items.length > pageSize ? 'var limit = B.get ("list", "limit") || pageSize; if (limit < ' + items.length + ' && this.scrollTop + this.clientHeight > this.scrollHeight - 400) B.call ("set", ["list", "limit"], limit + pageSize)' : undefined,
                     style: style ({
                        'align-content': 'start',
                        display: 'grid',
                        gap: '0.3333rem',
                        'grid-auto-flow': 'dense',
                        'grid-auto-rows': 'max-content',
                        'grid-template-columns': 'minmax(0, 1fr)',
                        'min-width': '0',
                        'padding-left': mobile ? undefined : '0.1667rem',
                     }),
                  }, [
                     B.view (['upload'], function (upload) {
                        if (! upload) return ['div', {class: 'dn'}];
                        var settled = upload.filter (function (entry) {return entry.status !== 'queued' && entry.status !== 'uploading';}).length;
                        return ['div', {
                           'aria-live': 'polite',
                           class: 'bg-vnavy br3 flex flex-column overflow-hidden shadow-4 vlightblue',
                           role: 'status',
                           style: style ({
                              border: '0.1875rem solid ' + css.colors [views.projectColor ('upload', true)],
                              'border-left-width': '0.5rem',
                              height: '11rem',
                           }),
                        }, [
                           ['div', {
                              class: 'f6 flex flex-shrink-0 fw7 items-center ph2 pv1 ' + views.projectColor ('upload'),
                              style: style ({gap: '0.5rem'}),
                           }, [
                              views.spinny (),
                              ['span', {class: 'flex-auto'}, 'Uploading'],
                              ['span', {class: 'f7 o-70'}, settled + ' of ' + upload.length],
                              ['button', {
                                 class: 'bg-transparent bn color-inherit f7 fw6 pointer underline',
                                 onclick: B.ev ('upload', 'cancel'),
                                 title: 'Cancel uploads',
                                 type: 'button',
                              }, [['i', {class: 'bi bi-x-circle mr1'}], 'Cancel']],
                           ]],
                           ['div', {
                              class: 'bg-black-10 br2 f7 flex-auto ma1 overflow-y-auto pa1',
                              style: style ({'overscroll-behavior': 'contain'}),
                           }, dale.go (upload, function (entry) {
                              return ['div', {
                                 class: 'flex items-center' + (entry.status === 'cancelled' || entry.status === 'skipped' ? ' o-50' : ''),
                                 style: style ({gap: '0.5rem'}),
                              }, [
                                 ['i', {class: 'bi ' + {cancelled: 'bi-slash-circle', done: 'bi-check-lg', failed: 'bi-x-lg', queued: 'bi-clock', skipped: 'bi-check2-all', uploading: 'bi-arrow-up'} [entry.status]}],
                                 ['span', {class: 'flex-auto truncate', title: entry.name}, entry.name],
                                 entry.status === 'skipped' ? ['span', {class: 'flex-shrink-0 o-70'}, 'already uploaded'] : '',
                              ]];
                           })],
                        ]];
                     }),
                     B.view ([['list', 'limit'], ['list', 'previews']], function (limit) {
                        refresh ();
                        var items = list ();
                        limit = limit || pageSize;
                        var perScreen = Math.floor (window.innerHeight / (mobile ? (window.innerWidth - 32) * 8 / 21 : 176));
                        return ['div', {style: style ({display: 'contents'})}, [
                           items.length + 1 > perScreen ? plusTile () : '',
                           dale.go (items.slice (0, limit), function (file, index) {
                              return card (file, index);
                           }),
                           limit < items.length ? ['div', {
                              class: 'flex items-center justify-center pv3',
                              style: style ({
                                 gap: '1rem',
                                 'grid-column': '1 / -1',
                              }),
                           }, dale.go (dale.times (3), function () {return views.spinny (undefined, mobile ? 'calc((100vw - 3rem) / 3)' : '8rem')})] : plusTile (),
                        ]];
                     }),
                  ]];
               })};
               var main = function (index) {
                  var at = full !== undefined ? 'fp' : index ? 'rp' : 'lp';
                  return ['div', {
                     class: 'flex-shrink-0 pt1 ' + (at === 'fp' ? '' : 'pb3 ' + (mobile ? 'ph2' : 'ph3')),
                     onmousedown: B.ev (['mrem', ['files', 1 - index], 'focus'], ['mset', ['files', index, 'focus'], true]),
                     style: style ({
                        'padding-left': at === 'rp' ? '0.1667rem' : undefined,
                        'padding-right': at === 'lp' ? '0.1667rem' : undefined,
                        width: {fp: '100%', lp: '61.8%', rp: '38.2%'} [at],
                     }),
                  }, ['div', {class: 'h-100 relative'}, views.filePane ({name: project, read: read}, index, {
                        create: canCreate ? views.railButton ('bi-plus-lg', 'Add', {
                           onclick: create,
                           title: 'Add',
                        }, false, 'E') : '',
                        open: views.railButton ('bi-folder2-open', 'Open', {
                           onclick: B.ev ('set', 'opening', ! opening),
                           title: opening ? 'Back to the pane' : 'Open a file into its pane',
                        }, opening),
                        cycle: function () {return B.view (['piles', index], function (pile) {
                           pile = pile || [];
                           var position = pile.indexOf (names [index]);
                           if (pile.length < 2) return ['span'];
                           return ['span', {style: style ({display: 'contents'})}, dale.go ([
                              [-1, 'bi-chevron-left', 'Prev', 'Previous open file'],
                              [1, 'bi-chevron-right', 'Next', 'Next open file'],
                           ], function (option) {
                              return views.railButton (option [1], option [2], {
                                 onclick: B.ev ('go', 'list', {[index]: {full: B.get ('files', index, 'full'), name: pile [(position + option [0] + pile.length) % pile.length]}}),
                                 title: option [3],
                              });
                           })];
                        })},
                        panes: mobile ? (first && second ? views.railButton ('bi-arrow-repeat', 'Flip', {
                           onclick: B.ev ('flip', 'card'),
                           title: index ? 'Flip to the file' : 'Flip to the chat',
                        }) : '') : (function (option) {
                           return views.railButton (option [0], option [1], {
                              id: 'pane-' + (index + 1),
                              onclick: B.ev ('go', 'list', option [3]),
                              title: option [2],
                           }, false, '9');
                        }) ({
                           fp: ['bi-fullscreen-exit', 'Pane', 'Show in its pane', {[index]: {name: names [index]}}],
                           lp: ['bi-fullscreen', 'Full', 'Show full', {[index]: {full: true, name: names [index]}}],
                           rp: ['bi-fullscreen', 'Full', 'Show full', {[index]: {full: true, name: names [index]}}],
                        } [at]),
                        actions: [
                           read || ! /\.chat\.md$/.test (names [index]) ? '' : views.railButton ('bi-eraser', 'Fresh', {
                              onclick: B.ev ('create', 'message', index, 'all', 'fresh'),
                              title: 'Fresh context: AI messages after this see only the system prompt, main.md and what follows',
                           }),
                        ],
                        full: at === 'fp',
                        icon: icon (names [index]),
                        meta: function () {return B.view (['list', 'items'], function (items) {
                           var item = dale.stopNot (items, undefined, function (item) {
                              if (item.name === names [index]) return item;
                           });
                           return ['span', item ? size (item.size) + ' · ' + ago (item.mtime) : ''];
                        })},
                        pill: function () {return B.view ([['apps'], ['list', 'items'], ['search', 'list', 'folder'], ['search', 'list', 'query'], ['show', 'chats']], function () {
                           refresh ();
                           var listed = dale.fil (list (), undefined, function (file) {
                              if (! file.entry && ! file.folder && ! file.project && /\.chat\.md$/.test (file.name) === !! index) return file.name;
                           });
                           var position = listed.indexOf (names [index]);
                           return ['span', {class: 'flex items-center ' + (mobile ? 'flex-column' : '')}, ! listed.length ? '' : dale.go ([
                              [-1, 'bi-chevron-left', 'Previous file', 'previous', 'K'],
                              [1, 'bi-chevron-right', 'Next file', 'next', 'J'],
                           ], function (option) {
                              var next = listed [position === -1 ? (option [0] === 1 ? 0 : listed.length - 1) : (position + option [0] + listed.length) % listed.length];
                              return ['button', {
                                 'aria-label': option [2],
                                 class: 'bg-transparent bn br-pill color-inherit f4 pointer pv1 relative' + (B.get ('mobile') ? ' ph0' : ''),
                                 id: option [3] + '-file-' + (index + 1),
                                 onclick: B.ev ('go', 'list', {[index]: {full: B.get ('files', index, 'full'), name: next}}),
                                 title: option [2],
                                 type: 'button',
                              }, [views.tooltip (option [4], 'below'), ['i', {class: 'bi ' + option [1]}]]];
                           })];
                        })},
                     })]];
               };
               return ['div', {
                  class: 'flex flex-auto',
                  style: style ({
                     'min-height': '0',
                  }),
               }, mobile && first && second && ! opening ? ['div', {
                  class: 'flex-auto relative',
                  style: style ({
                     perspective: '1500px',
                  }),
               }, ['div', {
                  class: 'absolute absolute--fill flip-card' + (B.get ('flipped') ? ' flipped' : ''),
                  id: 'flip-card',
               }, [
                  ['div', {class: 'absolute absolute--fill flex'}, main (0)],
                  ['div', {class: 'absolute absolute--fill flex'}, main (1)],
               ]]] : full !== undefined ? main (full) : [first && ! (mobile && opening) ? main (0) : mobile ? '' : ['div', {
                  class: 'flex flex-shrink-0 items-center justify-center relative',
                  style: style ({
                     width: '61.8%',
                  }),
               }, [
                  ['div', {
                     class: 'absolute absolute--fill',
                     style: style ({
                        ... css.pijama (),
                        opacity: '0.5',
                     }),
                  }],
                  second && ! opening ? ['button', {
                     'aria-label': 'Open',
                     class: 'b--dashed ba bg-vdeepnavy br3 dim f3 flex flex-column fw7 items-center justify-center pointer relative vborderblue-border vgreen',
                     onclick: B.ev ('set', 'opening', true),
                     style: style ({
                        'border-width': '0.1875rem',
                        height: '11rem',
                        width: '11rem',
                     }),
                     title: 'Open a file into the left pane',
                     type: 'button',
                  }, [['i', {class: 'bi bi-folder2-open', style: style ({'font-size': '4rem'})}], 'Open']] : '',
               ]], second && ! opening ? main (1) : ['div', {
                  class: 'flex flex-auto flex-column',
                  style: style ({
                     'min-height': '0',
                     'min-width': '0',
                  }),
               }, [header (), grid ()]]]];
            }) (),
            B.view ([['new', 'file'], ['new', 'type'], ['new', 'upload'], ['list', 'items']], function (newFile, newType, newUpload, list) {
               if (newFile === undefined) return ['div'];

               var allowCreation = (function () {
                  if (newUpload) return true;
                  if ((newFile || '').trim ().length === 0) return 'empty';
                  var name = newFileName (newFile, newType);
                  var conflict = dale.stop (list || [], true, function (file) {
                     return file.name === name;
                  });
                  return conflict ? 'conflict' : true;
               }) ();

               return views.modal ({onclick: B.ev (['rem', 'new', 'file'], ['rem', 'new', 'type'], ['rem', 'new', 'upload'])}, [
                  ['div', {
                     class: 'flex flex-wrap mb3',
                     style: style ({
                        gap: '0.5rem',
                        'padding-right': '2rem',
                     }),
                  }, [
                     ['button', {
                        class: 'br2 f6 fw6 pointer pv2 relative ' + (mobile ? 'ph2 ' : 'ph3 ') + (newType === 'chat' ? 'bg-vgreen bn' : 'ba bg-transparent vborderblue-border vgray'),
                        onclick: B.ev ('set', ['new', 'type'], 'chat'),
                     }, [
                        newType === 'chat' ? '' : views.tooltip ('I'),
                        ['i', {class: 'bi bi-chat-dots mr1'}],
                        'Chat',
                     ]],
                     ['button', {
                        class: 'br2 f6 fw6 pointer pv2 relative ' + (mobile ? 'ph2 ' : 'ph3 ') + (newType === 'file' ? 'bg-vgreen bn' : 'ba bg-transparent vborderblue-border vgray'),
                        onclick: B.ev ('set', ['new', 'type'], 'file'),
                     }, [
                        newType === 'file' ? '' : views.tooltip ('F'),
                        ['i', {class: 'bi bi-file-text mr1'}],
                        'File',
                     ]],
                     mobile ? '' : ['button', {
                        class: 'ba bg-transparent br2 f6 fw6 o-40 ph3 pv2 vborderblue-border vgray',
                        disabled: true,
                        style: style ({
                           cursor: 'not-allowed',
                        }),
                     }, [
                        ['i', {class: 'bi bi-code-square mr1'}],
                        'App',
                     ]],
                     projectId === userId ? ['button', {
                        class: 'ba bg-transparent br2 f6 fw6 pointer pv2 vborderblue-border vgray ' + (mobile ? 'ph2' : 'ph3'),
                        onclick: B.ev (['rem', 'new', 'file'], ['rem', 'new', 'type'], ['rem', 'new', 'upload'], ['start', 'project']),
                     }, [
                        ['i', {class: 'bi bi-box mr1'}],
                        'Project',
                     ]] : '',
                  ]],
                  ['div', {class: 'relative w-100'}, [
                     newType === 'chat' && ! newUpload ? ['span', {
                        class: 'absolute f5 fw6 project-input-icon right-1 vmidblue',
                        style: style ({
                           'pointer-events': 'none',
                        }),
                     }, '.chat.md'] : '',
                     ['i', {
                        class: 'absolute bi bi-pencil left-1 project-input-icon vmidblue',
                        style: style ({
                           'pointer-events': 'none',
                        }),
                     }],
                     ['input', {
                        class: 'ba bg-vdeepnavy border-box f5 outline-0 pr3 vborderblue-border vlightblue w-100',
                        id: 'new-file-input',
                        oninput: B.ev ('set', ['new', 'file']),
                        placeholder: newUpload ? 'Folder to upload into (optional)' : newType === 'chat' ? 'Name your chat' : 'Name your file',
                        style: style ({
                           'border-radius': '0.75rem',
                           height: '3rem',
                           'padding-left': '2.5rem',
                           'padding-right': newType === 'chat' ? '6.5rem' : '1rem',
                        }),
                        type: 'text',
                        value: newFile,
                     }],
                  ]],
                  ['button', {
                     class: (allowCreation === true ? 'bg-vgreen' : 'bg-vgray') + ' black bn br2 f5 fw7 mt3 pointer pv3 relative w-100',
                     disabled: allowCreation !== true,
                     id: 'create-file',
                     onclick: B.ev ('create', 'file'),
                  }, [
                     allowCreation === true ? views.tooltip ('E') : '',
                     {
                        conflict: 'That name\'s taken',
                        empty: 'Enter a name',
                        true: newUpload ? 'Upload ' + newUpload.length + (newUpload.length === 1 ? ' file' : ' files') : 'Boom',
                     } [allowCreation],
                  ]],
                  ['div', {
                     class: 'f6 flex fw6 items-center justify-center mt3 vgray',
                     style: style ({gap: '0.5rem'}),
                  }, [
                     ['input', {
                        hidden: true,
                        id: 'upload-file',
                        multiple: true,
                        onchange: B.ev ('set', ['new', 'upload'], {raw: 'Array.from (this.files)'}) + '; this.value = "";',
                        type: 'file',
                     }],
                     ['input', {
                        hidden: true,
                        id: 'upload-folder',
                        multiple: true,
                        onchange: B.ev ('set', ['new', 'upload'], {raw: 'Array.from (this.files)'}) + '; this.value = "";',
                        type: 'file',
                        webkitdirectory: true,
                     }],
                     ['button', {
                        class: 'bg-transparent bn color-inherit fw6 pointer relative underline',
                        onclick: "c ('#upload-file').click ()",
                     }, [views.tooltip ('U'), ['i', {class: 'bi bi-file-earmark-arrow-up mr1'}], 'Upload file']],
                     ['span', '·'],
                     ['button', {
                        class: 'bg-transparent bn color-inherit fw6 pointer relative underline',
                        onclick: "c ('#upload-folder').click ()",
                     }, [views.tooltip ('R'), ['i', {class: 'bi bi-folder mr1'}], 'Upload folder']],
                  ]],
               ]);
            }),
         ]],
         views.renameModal (),
         views.projectModals (),
      ]];
   });
}

views.iconAndName = function (name, label) {
   if (name.match (/^APP:\d+$/)) return [['i', {class: 'bi bi-window mr1 vlightblue'}], 'Port ' + name.slice (4)];
   var parts = (label || name).split ('/');
   var styled = [];
   dale.go (parts, function (part, index) {
      if (index > 0) styled.push (['span', {class: 'vgray'}, ' / ']);
      styled.push (part);
   });
   if (name.match (/\.chat\.md$/)) return [['i', {class: 'bi bi-chat-left-dots mr1 vpurple'}], styled];
   if (name.match (/\.md$/)) return [['i', {class: 'bi bi-file-text mr1 vlightblue'}], styled];
   if (name.match (/\.pdf$/i)) return [['i', {class: 'bi bi-file-earmark-pdf mr1 vbrick'}], styled];
   if (name.match (/\.(avif|bmp|gif|heic|ico|jpe?g|png|svg|webp)$/i)) return [['i', {class: 'bi bi-image mr1 vgreen'}], styled];
   if (name.match (/\.(avi|m4v|mkv|mov|mp4|ogv|webm)$/i)) return [['i', {class: 'bi bi-film mr1 vorange'}], styled];
   return styled;
}

views.filePane = function (project, index, extras) {
   return B.view (['files', index], function (file) {
      if (! file) return ['div'];

      var isChat = !! file.name.match (/\.chat\.md$/);

      // In read-only projects, markdown is always rendered.
      var mode = project.read ? 'view' : file.mode || 'view';

      var isApp = /^APP:\d+$/.test (file.name);
      var appUrl = isApp ? window.location.protocol + '//' + file.name.slice (4) + '--' + window.location.host + '/' : undefined;
      var media = views.media (file.name, undefined, index);
      var isBinary = isApp || media || content [index] instanceof Uint8Array;
      var isMd = ! isBinary && file.name.match (/\.md$/);
      var isHtml = ! isBinary && file.name.match (/\.html?$/);
      var isClientApp = ! isBinary && file.name.match (/\.app\.js$/);

      var frame = function (body) {
         return ['div', {
            class: 'absolute absolute--fill bg-vdeepnavy ' + (extras.full ? 'br--top ' : '') + 'br3 flex flex-column overflow-hidden pane-frame-' + index + ' shadow-4 vlightblue',
            style: style ({
               border: '0.1875rem solid ' + css.colors [views.projectColor (file.name, true)],
               'border-left-width': '0.5rem',
            }),
         }, [
            B.view (['show', 'actions', index], function (actions) {
               var collapsed = isChat && ! actions;
               var railWidth = collapsed ? '0.875rem' : B.get ('mobile') ? '3.5rem' : '5rem';
               return ['div', {
                  class: 'absolute bottom-0 flex flex-column items-center pt2 right-0 top-0 ' + views.projectColor (file.name),
                  style: style ({
                     gap: '0.25rem',
                     width: railWidth,
                  }),
               }, [
                  ['style', [['.pane-frame-' + index, {
                     '--gutter': collapsed ? '1.125rem' : B.get ('mobile') ? '4rem' : '5.5rem',
                     '--header': railWidth,
                     '--header-pad': collapsed ? '0.875rem' : '0.5rem',
                  }]]],
                  collapsed ? ['button', {
                     'aria-label': 'Close',
                     class: 'absolute bg-transparent bn color-inherit f4 lh-solid pa0 pointer',
                     onclick: B.ev ('go', 'list', {[index]: undefined}),
                     style: style ({
                        right: '0.125rem',
                        top: '0.6875rem',
                     }),
                     title: 'Close',
                     type: 'button',
                  }, [views.tooltip ('0', 'right'), ['i', {class: 'bi bi-x-lg'}]]] : views.railButton ('bi-x-lg', 'Close', {
                     onclick: B.ev ('go', 'list', {[index]: undefined}),
                     title: 'Close',
                  }, false, '0'),
                  ['div', {
                     style: style ({
                        display: collapsed ? 'none' : 'contents',
                     }),
                  }, [
                     extras.create,
                     extras.panes,
                     extras.open,
                     extras.cycle (),
                     /\.(avif|bmp|gif|heic|ico|jpe?g|png|svg|webp)$/i.test (file.name) ? extras.pill () : '',
                     ! isChat && (isMd || isHtml) && ! project.read ? views.railButton (mode === 'edit' ? 'bi-eye' : 'bi-pencil', mode === 'edit' ? 'View' : 'Edit', {
                        onclick: B.ev ('set', ['files', index, 'mode'], mode === 'edit' ? 'view' : 'edit'),
                        title: mode === 'edit' ? 'View' : 'Edit',
                     }, false, 'I') : '',
                     views.railButton ('bi-link-45deg', 'Link', {
                        href: isApp ? appUrl : '/f/' + filePath (file.name),
                        target: '_blank',
                        title: 'Open file directly',
                     }),
                     isClientApp && ! project.read ? views.railButton (mode === 'run' ? 'bi-stop' : 'bi-play', mode === 'run' ? 'Stop' : 'Run', {
                        onclick: B.ev ('set', ['files', index, 'mode'], mode === 'run' ? 'edit' : 'run'),
                        title: mode === 'run' ? 'Stop app' : 'Run app',
                     }) : '',
                     isChat || (! isBinary && (! (isMd || isHtml) || mode === 'edit')) ? B.view (['search', 'content', index, 'query'], function (query) {
                        return views.railButton ('bi-search', 'Search', {
                           'aria-expanded': query !== undefined ? 'true' : 'false',
                           onclick: B.ev ('set', ['search', 'content', index, 'query'], query === undefined ? '' : undefined),
                           title: isChat ? 'Search messages' : 'Search text',
                        }, query !== undefined, '/');
                     }) : '',
                     (file.name === 'vibey/access.md' || file.name === 'vibey/cron.md') && ! project.read ? views.railButton ('bi-arrow-repeat', 'Update', {
                        onclick: B.ev ('update', 'vibey', index, file.name.slice (6, -3)),
                        title: 'Sync ' + file.name.slice (6, -3) + ' from ' + file.name,
                     }) : '',
                     extras.actions,
                     isApp ? '' : views.railButton ('bi-download', 'Down', {
                        onclick: B.ev ('download', 'file', index),
                        title: 'Download file',
                     }),
                     isApp || project.read ? '' : views.railButton ('bi-input-cursor-text', 'Rename', {
                        onclick: B.ev ('set', ['edit', 'file'], {
                           newName: file.name,
                           oldName: file.name,
                        }),
                        title: 'Rename file',
                     }, false, 'Y'),
                     isApp || project.read ? '' : views.railButton ('bi-trash', 'Delete', {
                        onclick: B.ev ('remove', 'file', file.name),
                        style: style ({
                           'margin-bottom': '0.5rem',
                        }),
                        title: 'Delete file',
                     }),
                  ]],
               ]];
            }),
            ['div', {
               class: 'flex flex-shrink-0 items-center ph2 pv1 ' + views.projectColor (file.name),
               style: style ({
                  gap: '0.5rem',
                  height: '2.618rem',
                  'margin-right': 'var(--header)',
                  'padding-right': 'var(--header-pad)',
               }),
            }, [
               ['i', {class: 'bi f4 flex-shrink-0 lh-solid ' + extras.icon}],
               ['div', {
                  class: 'f6 fw7 truncate',
                  title: file.name,
               }, isApp ? 'Port ' + file.name.slice (4) : file.name.replace (/([^/])\.[^./]{1,4}$/, '$1')],
               isChat ? B.view ([['content', index], ['pending', index, 'messages'], ['bottom', index]], function (text, pending, bottom) {
                  var total = dale.fil ((content [index] || '').split (/^əəə head [0-9a-f-]{36}\n/im).slice (1), undefined, function (message) {
                     if (! /^from systemPrompt$/m.test (message.slice (0, message.search (/^əəə body /m)))) return message;
                  }).length;
                  return ['div', {class: 'f6 flex flex-shrink-0 fw7 items-center'}, [
                     (pending || []).length ? ['span', {class: 'dib mr2'}, views.spinny ('vnearwhite')] : '',
                     (bottom && bottom <= total ? bottom + '/' : '') + total + (total === 1 ? ' message' : ' messages'),
                  ]];
               }) : '',
               isChat ? B.view (['show', 'actions', index], function (actions) {
                  return ['button', {
                     'aria-expanded': actions ? 'true' : 'false',
                     'aria-label': actions ? 'Hide options' : 'Show options',
                     class: 'bg-transparent bn color-inherit f6 flex-shrink-0 pa0 pointer',
                     onclick: B.ev ('set', ['show', 'actions', index], ! actions),
                     title: actions ? 'Hide options' : 'Show options',
                     type: 'button',
                  }, ['i', {class: 'bi ' + (actions ? 'bi-chevron-right' : 'bi-chevron-left')}]];
               }) : '',
               ['div', {class: 'f7 flex-shrink-0 ml-auto o-70'}, extras.meta ()],
            ]],
            ['div', {
               class: 'flex flex-auto flex-column overflow-auto pt2 ' + (isChat ? '' : 'pb2 pr2'),
               style: style ({
                  'margin-right': isChat ? undefined : B.get ('mobile') ? '3.5rem' : '5rem',
                  'min-height': '0',
               }),
            }, body],
         ]];
      };

      if (isChat) return frame ([views.chat (project.read, file.name, index)]);

      return frame ([
         media ? media :
         isApp ? ['div', {class: 'flex-auto relative'}, [
            ['iframe', {
               class: 'absolute bn h-100 left-0 top-0 w-100',
               src: appUrl,
               title: file.name,
            }],
         ]] :
         content [index] === undefined ? ['div', {class: 'flex flex-auto items-center justify-center'}, views.spinny ()] :
         isClientApp && mode === 'run' ? ['div', {
            class: 'flex-auto overflow-auto',
            id: 'client-app-' + (index + 1),
            opaque: true,
         }] :
         B.get ('sqlite', index, 'name') === file.name ? B.view (['sqlite', index], function (sqlite) {
            if (! sqlite) return ['div'];
            var center = function (contents) {return ['div', {class: 'flex flex-auto items-center justify-center vgray'}, contents]};
            if (sqlite.error && ! sqlite.tables) return center (sqlite.error);
            if (! sqlite.tables) return center (views.spinny ());
            if (! sqlite.tables.length) return center ('This database has no tables.');
            var button = 'bg-transparent bn br2 f6 fw6 pointer vgray';
            var field = 'ba bg-vdeepnavy border-box br2 f6 outline-0 vborderblue-border vnearwhite';
            return ['div', {
               class: 'flex flex-auto flex-column',
               style: style ({
                  'min-height': '0',
               }),
            }, [
               ['div', {
                  class: 'flex flex-wrap items-center mb2',
                  style: style ({
                     gap: '0.5rem',
                  }),
               }, [
                  ['select', {
                     class: field + ' pointer',
                     onchange: B.ev (['set', ['sqlite', index, 'table'], {raw: 'this.value'}], ['set', ['sqlite', index, 'page'], 0], ['rem', ['sqlite', index], 'query'], ['query', 'sqlite', index]),
                     style: style ({
                        padding: '0.375rem 0.5rem',
                     }),
                  }, dale.go (sqlite.tables, function (table) {
                     return ['option', {
                        selected: table === sqlite.table,
                        value: table,
                     }, table];
                  })],
                  ['input', {
                     class: field + ' code flex-auto placeholder-vgray',
                     onchange: B.ev (['set', ['sqlite', index, 'query'], {raw: 'this.value.trim ()'}], ['query', 'sqlite', index]),
                     placeholder: 'SQL query',
                     style: style ({
                        'min-width': '12rem',
                        padding: '0.375rem 0.5rem',
                     }),
                     type: 'text',
                     value: sqlite.query || '',
                  }],
                  ['span', {class: 'f6 vgray'}, sqlite.count + ' row' + (sqlite.count === 1 ? '' : 's')],
                  sqlite.query ? '' : ['button', {
                     class: button,
                     disabled: sqlite.page === 0,
                     onclick: B.ev (['set', ['sqlite', index, 'page'], sqlite.page - 1], ['query', 'sqlite', index]),
                     type: 'button',
                  }, '‹'],
                  sqlite.query ? '' : ['span', {class: 'f6 vgray'}, (sqlite.page + 1) + ' / ' + sqlite.pages],
                  sqlite.query ? '' : ['button', {
                     class: button,
                     disabled: sqlite.page >= sqlite.pages - 1,
                     onclick: B.ev (['set', ['sqlite', index, 'page'], sqlite.page + 1], ['query', 'sqlite', index]),
                     type: 'button',
                  }, '›'],
               ]],
               sqlite.error ? ['div', {class: 'f6 mb2 vred'}, sqlite.error] : '',
               ['div', {class: 'flex-auto overflow-auto'}, ['table', {class: 'collapse f6 vgray'}, [
                  ['thead', ['tr', dale.go (sqlite.columns, function (column) {
                     return ['th', {
                        class: 'bb bg-vdeepnavy fw6 pa2 tl top-0',
                        style: style ({
                           position: 'sticky',
                        }),
                     }, column];
                  })]],
                  ['tbody', dale.go (sqlite.rows, function (row) {
                     return ['tr', dale.go (row, function (cell) {
                        return ['td', {
                           class: 'bb pa2 truncate',
                           style: style ({
                              'max-width': '24rem',
                           }),
                           title: cell === null ? 'NULL' : String (cell),
                        }, cell === null ? ['span', {class: 'i o-50'}, 'NULL'] : String (cell)];
                     })];
                  })],
               ]]],
            ]];
         }) :
         isBinary ? (function () {
            return ['div', {class: 'flex flex-auto items-center justify-center vgray'}, [
               ['div', {class: 'tc'}, [
                  ['i', {class: 'bi bi-file-earmark-binary db f1 mb3'}],
                  ['div', {class: 'f5'}, file.name],
                  ['div', {class: 'f6 mt2'}, Math.round (file.size / 1024) + ' KB'],
               ]],
            ]];
         }) () : (isHtml && mode === 'view') ? ['div', {class: 'flex-auto relative'}, [
            ['iframe', {
               class: 'absolute bg-white bn h-100 left-0 top-0 w-100',
               sandbox: 'allow-scripts',
               srcdoc: content [index],
               title: file.name,
            }],
         ]] : (isMd && mode === 'view') ? ['div', {
            class: 'flex flex-auto flex-column',
            style: style ({
               'min-height': '0',
            }),
         }, [
            project.read ? '' : ['div', {
               class: 'flex flex-shrink-0 ph2 pt1 vlightblue',
               style: style ({
                  gap: '0.25rem',
               }),
            }, dale.go ([
               ['bi-type-bold', 'Bold', 'bold'],
               ['bi-type-italic', 'Italic', 'italic'],
               ['bi-type-h2', 'Heading', 'formatBlock', 'h2'],
               ['bi-list-ul', 'Bulleted list', 'insertUnorderedList'],
               ['bi-list-ol', 'Numbered list', 'insertOrderedList'],
               ['bi-quote', 'Quote', 'formatBlock', 'blockquote'],
               ['bi-link-45deg', 'Link', 'createLink'],
            ], function (button) {
               return ['button', {
                  'aria-label': button [1],
                  class: 'bg-transparent bn br2 color-inherit dim f5 pointer ph2 pv1',
                  onmousedown: 'event.preventDefault (); format ("' + button [2] + '"' + (button [3] ? ', "' + button [3] + '"' : '') + ')',
                  title: button [1],
                  type: 'button',
               }, ['i', {class: 'bi ' + button [0]}]];
            })],
            ['div', {
               class: 'flex-auto lh-copy outline-0 overflow-auto ph3 pv2 vnearwhite',
               contenteditable: project.read ? undefined : 'true',
               'data-name': file.name,
               id: 'file-view-' + (index + 1),
               oninput: project.read ? undefined : B.ev ('edit', 'file', index, {raw: 'toMarkdown (this)'}),
               opaque: true,
            }, ['LITERAL', localPaths (marked.parse (content [index] || '', {breaks: true}), file.name.split ('/').slice (0, -1).join ('/'))]],
         ]]
            : ['div', {
               class: 'flex-auto mt2 overflow-hidden',
               id: 'file-editor-' + (index + 1),
               opaque: true,
            }],
         ! isBinary && (! (isMd || isHtml) || mode === 'edit') ? B.view (['search', 'content', index, 'query'], function (query) {
            return query === undefined ? ['div'] : ['div', {class: 'flex-shrink-0 mt3 relative w-100'}, [
            views.tooltip ('/'),
            ['i', {
               class: 'absolute bi bi-search left-1 project-input-icon vmidblue',
               style: style ({
                  'pointer-events': 'none',
               }),
            }],
            ['input', {
               'aria-label': 'Search text',
               class: 'ba bg-vdeepnavy border-box bw1 f5 fw6 outline-0 pr3 vlightblue vmidblue-border w-100',
               id: 'search-text-' + (index + 1),
               oninput: B.ev ('set', ['search', 'content', index, 'query']),
               placeholder: 'Search text',
               style: style ({
                  'border-radius': '0.75rem',
                  height: '3rem',
                  'padding-left': '2.5rem',
                  'padding-right': '8rem',
               }),
               type: 'text',
               value: query,
            }],
            B.view (['search', 'content', index], function (search) {
               search = search || {};
               return ['span', {
                  'aria-live': 'polite',
                  class: 'absolute f6 nowrap project-input-icon right-1 vgray',
                  style: style ({
                     'pointer-events': 'none',
                  }),
               }, ! search.query ? '' : search.current ? search.current + ' of ' + search.count : search.count + (search.count === 1 ? ' match' : ' matches')];
            }),
            ]];
         }) : '',
      ]);
   });
}

views.renameModal = function () {
   return B.view ([['edit', 'file'], ['list', 'items']], function (editFile, list) {
      if (! editFile) return ['div'];
      var name = (editFile.newName || '').trim ();
      var allowEdit = (function () {
         if (! name) return 'empty';
         if (name === editFile.oldName) return 'unchanged';
         if (dale.stop (list || [], true, function (file) {
            return file.name === name;
         })) return 'conflict';
         return true;
      }) ();

      return views.modal ({onclick: B.ev ('rem', 'edit', 'file')}, [
         ['div', {class: 'relative w-100'}, [
            ['i', {
               class: 'absolute bi bi-pencil left-1 project-input-icon vmidblue',
               style: style ({
                  'pointer-events': 'none',
               }),
            }],
            ['input', {
               class: 'ba bg-vdeepnavy border-box f5 outline-0 pr3 vborderblue-border vlightblue w-100',
               id: 'edit-file-input',
               oninput: B.ev ('set', ['edit', 'file', 'newName']),
               placeholder: 'Rename your file',
               style: style ({
                  'border-radius': '0.75rem',
                  height: '3rem',
                  'padding-left': '2.5rem',
               }),
               type: 'text',
               value: editFile.newName,
            }],
         ]],
         ['button', {
            class: (allowEdit === true ? 'bg-vgreen' : 'bg-vgray') + ' black bn br2 f5 fw7 mt3 pointer pv3 w-100',
            disabled: allowEdit !== true,
            id: 'edit-file',
            onclick: B.ev ('rename', 'file', editFile.oldName, name),
         }, {
            conflict: 'That name\'s taken',
            empty: 'Enter a name',
            true: 'Rename',
            unchanged: 'Enter a new name',
         } [allowEdit]],
      ]);
   });
}

// *** CHAT ***

views.chat = function (read, name, index) {
   var matchesQuery = function (message, query, userId) {
      var body = message.match (/^əəə body ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\n/im);
      if (! body) return false;
      var head = message.slice (0, body.index);
      var from = head.match (/^from (.+)$/m);
      var to = head.match (/^to (.+)$/m);
      from = from ? from [1] : '';
      // Search file messages by name, not by their base64 content.
      body = /^base64 1$/m.test (head)
         ? (head.match (/^name (.+)$/m) || ['', '']) [1]
         : message.slice (body.index + body [0].length).replace (/\n$/, '');
      var text = [body, from === userId ? 'you' : from, to ? to [1] : ''].join ('\n');
      return ! query || (query !== query.toLowerCase () ? text : text.toLowerCase ()).indexOf (query) !== -1;
   };

   var parseToolResult = function (b) {
      var match = b.match (/^tool-call: (agent|client-run|edit|read|run|write)(?:\n|$)/);
      if (! match) return;
      var op = match [1];
      var rest = b.slice (match [0].length);
      var description = rest.match (/^(?!path: |command: )(.+)\n/);
      if (description) rest = rest.slice (description [0].length);
      var resultSplit = rest.indexOf ('\n\nResult:\n');
      var header = resultSplit === -1 ? rest : rest.slice (0, resultSplit);
      var result = resultSplit === -1 ? '' : rest.slice (resultSplit + '\n\nResult:\n'.length);
      var exitMatch = result.match (/\nExit code: (-?\d+)$/);
      var exitCode = exitMatch ? parseInt (exitMatch [1]) : undefined;
      if (exitMatch) result = result.slice (0, exitMatch.index);
      var tool = {
         description: description ? description [1] : undefined,
         exitCode: exitCode,
         op: op,
         result: result.replace (/\n+$/, ''),
      };
      if (op === 'agent') {
         tool.calls = dale.go (b.split ('\n\nResult:\n') [0].split (/^tool-call: agent\n/m).slice (1), function (block) {
            var lines = block.split ('\n');
            var to = lines [2] && lines [2].startsWith ('to: ');
            return {
               description: lines [0],
               message: lines.slice (to ? 3 : 2).join ('\n').replace (/\n+$/, ''),
               path: (lines [1] || '').replace (/^path: /, ''),
               to: to ? lines [2].slice (4) : '',
            };
         });
         tool.results = tool.result ? tool.result.split ('\n') : [];
         return tool;
      }
      if (op === 'run' || op === 'client-run') {
         var cmdMatch = header.match (/^command: (.+)/);
         tool.command = cmdMatch ? cmdMatch [1] : '';
      }
      else {
         var pathMatch = header.match (/^path: (.+)/);
         tool.path = pathMatch ? pathMatch [1] : '';
         if (op === 'edit') {
            var oldStart = header.indexOf ('\nold text:\n');
            if (oldStart !== -1) {
               var afterOld = header.slice (oldStart + '\nold text:\n'.length);
               var newStart = afterOld.indexOf ('\nnew line:\n');
               if (newStart !== -1) {
                  tool.newText = afterOld.slice (newStart + '\nnew line:\n'.length);
                  tool.oldText = afterOld.slice (0, newStart);
               }
            }
         }
         if (op === 'write') {
            var pathEnd = header.indexOf ('\n');
            tool.content = pathEnd !== -1 ? header.slice (pathEnd + 1) : '';
         }
      }
      return tool;
   };

   var renderToolResult = function (tool) {
      var icons = {
         agent: 'bi-robot',
         'client-run': 'bi-window',
         edit: 'bi-pencil',
         read: 'bi-eye',
         run: 'bi-terminal',
         write: 'bi-file-earmark-plus',
      };
      var opColors = {
         agent: css.colors.vturquoise,
         'client-run': css.colors.vgold,
         edit: css.colors.vorange,
         read: css.colors.vlightblue,
         run: css.colors.vpurple,
         write: css.colors.vgreen,
      };
      var color = opColors [tool.op];
      var border = css.rgba (color, 0.2);
      var ok = tool.exitCode === 0;

      if (tool.op === 'agent') return ['div', {class: 'code overflow-hidden'}, dale.go (tool.calls, function (call, index) {
         var result = tool.results [index];
         var started = result !== undefined && (teishi.parse (result) || {}).id;
         return ['div', {
            style: style ({
               'border-top': index ? '0.0625rem solid ' + border : 'none',
            }),
         }, [
            call.description ? ['div', {
               class: 'f6 lh-copy sans-serif vlightblue',
               style: style ({
                  padding: '0.375rem 0.625rem',
               }),
            }, call.description] : '',
            ['div', {
               class: 'f7 flex fw7 items-center',
               style: style ({
                  'background-color': css.rgba (color, 0.15),
                  color: color,
                  gap: '0.375rem',
                  padding: '0.375rem 0.625rem',
               }),
            }, [
               ['i', {class: 'bi ' + icons.agent}],
               ['span', {class: 'flex-shrink-0'}, 'agent'],
               ['span', {
                  class: 'f7 fw5 truncate',
                  style: style ({
                     color: css.colors.vgray,
                     'min-width': 0,
                  }),
               }, call.path],
               call.to ? ['i', {class: 'bi bi-arrow-right flex-shrink-0'}] : '',
               call.to ? ['span', {class: 'flex-shrink-0'}, call.to] : '',
            ]],
            call.message ? ['div', {
               class: 'f7',
               style: style ({
                  'border-top': '0.0625rem solid ' + border,
                  'max-height': '12rem',
                  'overflow-y': 'auto',
                  padding: '0.375rem 0.625rem',
               }),
            }, ['pre', {class: 'ma0 overflow-x-auto vnearwhite'}, call.message]] : '',
            result !== undefined ? ['div', {
               class: 'f7 fw7 tr',
               style: style ({
                  'border-top': '0.0625rem solid ' + border,
                  color: started ? css.colors.vgreen : css.colors.vred,
                  padding: '0.25rem 0.625rem',
               }),
            }, [
               ['i', {class: 'bi mr1 ' + (started ? 'bi-check-circle' : 'bi-x-circle')}],
               started ? 'started' : result,
            ]] : '',
         ]];
      })];

      return ['div', {
         class: 'code overflow-hidden',
      }, [
         tool.description ? ['div', {
            class: 'f6 lh-copy sans-serif vlightblue',
            style: style ({
               padding: '0.375rem 0.625rem',
            }),
         }, tool.description] : '',
         ['div', {
            class: 'f7 flex fw7 items-center',
            style: style ({
               'background-color': css.rgba (color, 0.15),
               color: color,
               gap: '0.375rem',
               padding: '0.375rem 0.625rem',
            }),
         }, [
            ['i', {class: 'bi ' + icons [tool.op]}],
            ['span', {class: 'flex-shrink-0'}, tool.op],
            ['span', {
               class: 'f7 fw5 truncate',
               style: style ({
                  color: css.colors.vgray,
                  'min-width': 0,
               }),
            }, tool.op === 'run' || tool.op === 'client-run' ? '' : (tool.path || '').replace (/^\/project\//, '')],
         ]],
         (tool.op === 'run' || tool.op === 'client-run') && tool.command ? ['div', {
            class: 'f7',
            style: style ({
               'border-top': '0.0625rem solid ' + border,
               'max-height': '12rem',
               'overflow-y': 'auto',
               padding: '0.375rem 0.625rem',
            }),
         }, ['pre', {class: 'ma0 overflow-x-auto vgray'}, tool.command]] : '',
         tool.op === 'edit' && tool.oldText !== undefined ? ['div', [
            ['div', {
               class: 'f7',
               style: style ({
                  'background-color': css.rgba (css.colors.vred, 0.08),
                  'border-top': '0.0625rem solid ' + css.rgba (css.colors.vred, 0.15),
                  padding: '0.375rem 0.625rem',
               }),
            }, [
               ['div', {
                  class: 'fw7 mb1',
                  style: style ({
                     color: css.colors.vred,
                     'font-size': '0.5625rem',
                  }),
               }, '− old'],
               ['pre', {
                  class: 'ma0 overflow-x-auto',
                  style: style ({opacity: '0.7'}),
               }, tool.oldText || '(empty)'],
            ]],
            ['div', {
               class: 'f7',
               style: style ({
                  'background-color': css.rgba (css.colors.vgreen, 0.08),
                  'border-top': '0.0625rem solid ' + css.rgba (css.colors.vgreen, 0.15),
                  padding: '0.375rem 0.625rem',
               }),
            }, [
               ['div', {
                  class: 'fw7 mb1',
                  style: style ({
                     color: css.colors.vgreen,
                     'font-size': '0.5625rem',
                  }),
               }, '+ new'],
               ['pre', {class: 'ma0 overflow-x-auto vgreen'}, tool.newText || '(empty)'],
            ]],
         ]] : '',
         tool.op === 'write' && tool.content ? ['div', {
            class: 'f7',
            style: style ({
               'border-top': '0.0625rem solid ' + border,
               'max-height': '12rem',
               'overflow-y': 'auto',
               padding: '0.375rem 0.625rem',
            }),
         }, ['pre', {class: 'ma0 overflow-x-auto vgray'}, tool.content]] : '',
         tool.result ? ['div', {
            class: 'f7',
            style: style ({
               'border-top': '0.0625rem solid ' + border,
               'max-height': '20rem',
               'overflow-y': 'auto',
               padding: '0.375rem 0.625rem',
            }),
         }, ['pre', {class: 'ma0 overflow-x-auto vnearwhite'}, tool.result]] : '',
         tool.exitCode !== undefined ? ['div', {
            class: 'f7 fw7 tr',
            style: style ({
               'border-top': '0.0625rem solid ' + border,
               color: ok ? css.colors.vgreen : css.colors.vred,
               padding: '0.25rem 0.625rem',
            }),
         }, [
            ['i', {class: 'bi mr1 ' + (ok ? 'bi-check-circle' : 'bi-x-circle')}],
            ok ? 'ok' : 'exit ' + tool.exitCode,
         ]] : '',
      ]];
   };

   return ['div', {
         class: 'flex flex-auto flex-column',
         style: style ({'min-height': 0}),
      }, [
         ['style', [
            ['.chat-message > :first-child', {
               'margin-top': 0,
            }],
            ['.chat-message p', {
               margin: '0.5em 0',
            }],
            ['.chat-message pre', {
               'max-width': '100%',
               'overflow-x': 'auto',
               'white-space': 'pre-wrap',
            }],
         ]],
         // Messages
         B.view ([['mobile'], ['search', 'content', index, 'query'], ['user', 'id'], ['content', index]], function (mobile, query, userId) {
            query = query || '';
            var messages = (type (content [index]) === 'string' ? content [index] : '').split (/^əəə head [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\n/im).slice (1);
            messages = dale.fil (messages, undefined, function (message) {
               var body = message.match (/^əəə body [0-9a-f-]{36}\n/im);
               if (body && /^from systemPrompt$/m.test (message.slice (0, body.index))) return;
               return message;
            });
            var messageIndexes = {};
            var messageFroms = {};
            var messageReplies = {};
            var messageCount = 0;
            dale.go (messages, function (message) {
               var id = message.match (/^əəə body ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\n/im);
               if (! id) return;
               var key = id [1].toLowerCase ();
               messageIndexes [key] = String (++messageCount);
               var head = message.slice (0, id.index);
               messageFroms [key] = (head.match (/^from (.+)$/m) || ['', '']) [1];
               var replyTo = head.match (/^to ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/im);
               if (replyTo) (messageReplies [replyTo [1].toLowerCase ()] = messageReplies [replyTo [1].toLowerCase ()] || []).push (key);
            });

            var rendered = dale.fil (messages, undefined, function (message) {
               if (! matchesQuery (message, query, userId)) return;
               var body = message.match (/^əəə body ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\n/im);
               if (! body) return;
               var messageId = body [1];
               var head = message.slice (0, body.index);
               var replyTo = head.match (/^to ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/im);
               var from = head.match (/^from (.+)$/m) [1];
               var to = head.match (/^to (.+)$/m);
               to = to ? to [1] : '';
               var senderLabel = function (sender) {return sender === userId ? 'you' : sender};
               var fromLabel = senderLabel (from);
               // Replies show only the direct parent's sender, not the whole chain.
               if (replyTo) {
                  var parentFrom = messageFroms [replyTo [1].toLowerCase ()];
                  if (parentFrom) fromLabel += ' -> ' + senderLabel (parentFrom);
               }
               else if (to && to !== 'all') fromLabel += ' -> ' + to;
               var shell = from === 'shell' || to === 'shell' || from === 'client';
               var media = /^base64 1$/m.test (head);
               var mediaName = (head.match (/^name (.+)$/m) || ['', 'file']) [1];
               var start = head.match (/^t-start (.+)$/m);
               var end = head.match (/^t-end (.+)$/m);
               var cancelled = head.match (/^cancelled (.+)$/m);
               var time = head.match (/^t (.+)$/m) || start;
               var timeLabel = time ? ago (time [1]) : '';
               var tokenLabel = dale.fil (['cache', 'in', 'out'], undefined, function (name) {
                  var tokens = head.match (new RegExp ('^tokens-' + name + ' (\\d+)$', 'm'));
                  if (tokens) return size (Number (tokens [1])).replace (/B$/, '') + 't' + {cache: 'c', in: 'i', out: 'o'} [name];
               }).join (' + ');
               var model = dale.stopNot (models, undefined, function (m) {
                  if (from === 'ai-' + m.model) return m;
               });
               var usageLabel = '', costLabel = '';
               if (model) {
                  var tokensIn = head.match (/^tokens-in (\d+)$/m);
                  var tokensCache = head.match (/^tokens-cache (\d+)$/m);
                  var tokensOut = head.match (/^tokens-out (\d+)$/m);
                  if (tokensIn && tokensCache && tokensOut) {
                     var total = Number (tokensIn [1]) + Number (tokensCache [1]) + Number (tokensOut [1]);
                     if (model.window) usageLabel = '- ' + (total / model.window * 100).toFixed (1) + '%';
                     if (/^credential apiKey$/m.test (head)) {
                        var cost = (
                           Number (tokensIn [1]) * model.priceIn
                           + Number (tokensCache [1]) * model.priceCache
                           + Number (tokensOut [1]) * model.priceOut
                        ) / 1000000;
                        if (isFinite (cost) && cost >= 0) costLabel = '≈ $' + cost.toFixed (3);
                     }
                  }
               }
               if (start && end) {
                  var duration = new Date (end [1]).getTime () - new Date (start [1]).getTime ();
                  if (isFinite (duration) && duration >= 0) timeLabel = (duration < 1000 ? Math.ceil (duration) + 'ms' : Math.ceil (duration / 1000) + 's') + ' · ' + timeLabel;
               }
               body = message.slice (body.index + body [0].length).replace (/\n$/, '');
               var originalLength = body.length;
               var expandKey = ['show', 'message', name, messageId];
               var truncatedBody;
               if (originalLength > 10000 && ! media) {
                  var firstEnd = body.lastIndexOf ('\n', 50);
                  var lastStart = body.indexOf ('\n', body.length - 50);
                  if (firstEnd === -1) firstEnd = 50;
                  if (lastStart === -1) lastStart = body.length - 50;
                  var omitted = body.slice (firstEnd, lastStart).split ('\n').length - 1;
                  truncatedBody = body.slice (0, firstEnd) + '\n\n(omitting ' + omitted + ' lines)\n\n' + body.slice (lastStart + 1);
               }
               var renderBody = function (b) {
                  if (media) {
                     // File messages hold one base64-encoded file; its name gives the type.
                     var player = views.media (mediaName, b);
                     var caption = ['div', {class: 'f6 pv1 vlightblue'}, mediaName + ' (' + size (Math.floor (b.length * 3 / 4)) + ')'];
                     return player ? ['div', [player, caption]] : caption;
                  }
                  if (shell) {
                     var tool = parseToolResult (b);
                     if (tool) return renderToolResult (tool);
                     return ['pre', {
                        class: 'code f7 ma0 mw-100 overflow-x-auto pa2',
                        style: style ({
                           'max-height': '20rem',
                           'overflow-y': 'auto',
                        }),
                     }, b];
                  }
                  var call = /^ai-/.test (from) && /^tool-call:.*$/m.exec (b);
                  if (call) {
                     var streaming = parseToolResult (b.slice (call.index));
                     return ['div', [
                        call.index ? ['LITERAL', localPaths (marked.parse (b.slice (0, call.index), {breaks: true}), '')] : '',
                        streaming ? renderToolResult (streaming) : ['pre', {class: 'code f7 ma0 mw-100 overflow-x-auto pa2'}, b.slice (call.index)],
                     ]];
                  }
                  return ['LITERAL', localPaths (marked.parse (b, {breaks: true}), '')];
               };
               var isToolResult = shell && parseToolResult (truncatedBody || body);
               var stopButton = function () {
                  return B.view (['messages', index, 'cancelling', messageId], function (cancelling) {
                     return ['button', {
                        'aria-label': 'Stop message ' + messageIndexes [messageId.toLowerCase ()],
                        class: 'bg-vred bn br2 db f7 fw7 mt2 ph2 pointer pv1 relative white',
                        disabled: !! cancelling,
                        onclick: B.ev ('cancel', 'message', index, messageId),
                        type: 'button',
                     }, cancelling ? 'Stopping...' : '■ Stop'];
                  });
               };
               return ['div', {
                  class: 'border-box items-start mb3 mw-100 pr3 pv2 relative w-100',
                  'data-index': messageIndexes [messageId.toLowerCase ()],
                  id: 'message-' + messageId.toLowerCase (),
                  style: style ({
                     display: 'grid',
                     gap: '0.5rem',
                     'grid-template-columns': mobile ? 'max-content minmax(0, 1fr) max-content' : 'max-content minmax(0, 1fr)',
                  }),
               }, [
                  ['div', {
                     class: views.projectColor (messageIndexes [messageId.toLowerCase ()]) + ' absolute absolute--fill',
                     style: style ({
                        'border-radius': '0.75rem',
                        opacity: 0.12,
                        'pointer-events': 'none',
                     }),
                  }],
                  ['div', {
                     class: 'code f6 flex flex-wrap fw7 items-center lh-solid',
                     style: style ({
                        gap: '0.5rem',
                        'grid-column': mobile ? '2 / -1' : '2',
                        'grid-row': '1',
                        'justify-self': mobile ? undefined : 'start',
                        'min-width': 0,
                     }),
                  }, [
                     ['span', {class: 'br2 dib ph2 pv1 ' + views.projectColor (messageIndexes [messageId.toLowerCase ()])}, messageIndexes [messageId.toLowerCase ()]],
                     ['span', {class: 'br2 dib pv1 vnearwhite'}, parentFrom ? [senderLabel (from) + ' -> ', ['button', {
                        class: 'bn br2 code f6 fw7 lh-solid ph2 pointer pv1 ' + views.projectColor (messageIndexes [replyTo [1].toLowerCase ()]),
                        onclick: B.ev ('scroll', 'message', replyTo [1].toLowerCase ()),
                        title: 'Go to message ' + messageIndexes [replyTo [1].toLowerCase ()],
                        type: 'button',
                     }, senderLabel (parentFrom)]] : fromLabel],
                  ]],
                  ['pre', {
                     class: 'code f6 flex flex-column fw7 justify-between lh-solid ma0 pl3',
                     style: style ({
                        'align-self': 'stretch',
                        'grid-column': mobile ? undefined : '1',
                        'grid-row': mobile ? undefined : '2',
                     }),
                  }, [
                     /^pending 1$/m.test (head) ? stopButton () : media ? ['button', {
                        'aria-label': 'Download ' + mediaName,
                        class: 'bn br2 db f7 fw7 mt2 ph2 pointer pv1 relative vnearwhite',
                        onclick: B.ev ('download', 'message', index, messageId),
                        title: 'Download ' + mediaName,
                        type: 'button',
                     }, [['i', {class: 'bi bi-download mr1'}], 'Save']] : ['span'],
                     /^pending 1$/m.test (head) && body.split ('\n').length > 20 ? stopButton () : '',
                  ]],
                  ['div', {
                     class: 'border-box chat-message lh-copy mw-100 vnearwhite' + (isToolResult ? '' : ' pv1') + (shell ? ' code' : ''),
                     opaque: true,
                     style: style ({
                        'font-size': from === userId ? '1.125rem' : undefined,
                        'grid-column': mobile ? '2 / -1' : '2',
                        'grid-row': mobile ? undefined : '2',
                        'min-width': 0,
                        'overflow-wrap': 'anywhere',
                        width: 'fit-content',
                     }),
                  }, [
                     originalLength > 10000 && ! media ? B.view (expandKey, function (expanded) {
                        return ['div', {opaque: true}, [
                           renderBody (expanded ? body : truncatedBody),
                           ['div', {
                              class: 'f6 pointer pv2 underline vgray',
                              onclick: B.ev ('set', expandKey, expanded ? undefined : true),
                           }, expanded ? 'Collapse' : 'Expand (' + Math.ceil (originalLength / 1000) + 'k)'],
                        ]];
                     }) : renderBody (body),
                     /^pending 1$/m.test (head) ? ['div', {
                        'aria-label': 'Response in progress',
                        class: 'pv2',
                        role: 'status',
                     }, dale.go (dale.times (3), function () {
                        return views.spinny (views.projectColor (messageIndexes [messageId.toLowerCase ()], true));
                     })] : '',
                     cancelled ? ['div', {
                        class: 'f7' + (isToolResult ? ' ph3' : '') + ' pv2',
                     }, '(cancelled ' + ago (cancelled [1]) + ')'] : ['span'],
                  ]],
                  messageReplies [messageId.toLowerCase ()] ? ['div', {
                     class: 'code f6 flex flex-wrap fw7 items-center lh-solid vnearwhite',
                     style: style ({
                        gap: '0.5rem',
                        'grid-column': '2',
                        'grid-row': '3',
                        'justify-self': 'start',
                     }),
                  }, [
                     messageReplies [messageId.toLowerCase ()].length === 1 ? 'Reply:' : 'Replies:',
                     dale.go (messageReplies [messageId.toLowerCase ()], function (reply) {
                        return ['button', {
                           class: 'bn br2 code f6 fw7 lh-solid ph2 pointer pv1 ' + views.projectColor (messageIndexes [reply]),
                           onclick: B.ev ('scroll', 'message', reply),
                           title: 'Go to message ' + messageIndexes [reply],
                           type: 'button',
                        }, messageIndexes [reply]];
                     }),
                  ]] : '',
                  ['div', {
                     class: 'code f6 flex fw7 items-center justify-between lh-solid vnearwhite',
                     style: style ({
                        gap: '0.5rem',
                        'grid-column': '2 / -1',
                        'grid-row': messageReplies [messageId.toLowerCase ()] ? '4' : '3',
                     }),
                  }, [
                     ['div', {
                        class: 'f7 flex items-center nowrap',
                        style: style ({gap: '0.5rem'}),
                     }, [
                        tokenLabel ? ['span', {class: 'br2 dib pv1 vlightblue'}, tokenLabel] : '',
                        usageLabel ? ['span', {class: 'br2 dib pv1 vlightblue'}, usageLabel] : '',
                        costLabel ? ['span', {
                           class: 'br2 dib pv1 vgreen',
                           title: 'Estimated API cost in USD, using configured model prices.',
                        }, costLabel] : '',
                     ]],
                     ['span', {class: 'br2 dib ph2 pv1'}, timeLabel],
                  ]],
               ]];
            });
            return ['div', {
               class: 'flex flex-auto flex-column',
               style: style ({
                  'margin-right': 'var(--gutter)',
                  'min-height': 0,
               }),
            }, [
               ['div', {
                  class: 'flex flex-auto relative',
                  style: style ({'min-height': 0}),
               }, [
                  ['div', {
                     class: 'flex-auto messages overflow-y-auto',
                     id: 'messages-' + (index + 1),
                     onscroll: 'var bottom = this.getBoundingClientRect ().bottom, n; this.querySelectorAll ("[data-index]").forEach (function (row) {if (row.getBoundingClientRect ().top < bottom) n = Number (row.dataset.index);}); if (n !== B.get ("bottom", ' + index + ')) B.call ("set", ["bottom", ' + index + '], n);',
                     style: style ({
                        'container-type': 'size',
                        'min-height': 0,
                        'min-width': 0,
                     }),
                  }, rendered],
                  ['div', {
                     class: 'absolute mv1 top-0 z-1',
                     style: style ({
                        left: '0.75rem',
                        'pointer-events': 'none',
                     }),
                  }, views.tooltip ('O', 'below')],
                  ['div', {
                     class: 'absolute bottom-0 mv1 z-1',
                     style: style ({
                        left: '0.75rem',
                        'pointer-events': 'none',
                     }),
                  }, views.tooltip ('I')],
               ]],
               B.view (['search', 'content', index, 'query'], function (query) {
                  return query === undefined ? ['div'] : ['div', {class: 'flex-shrink-0 mv3 relative w-100'}, [
                  views.tooltip ('/', 'corner'),
                  ['i', {
                     class: 'absolute bi bi-search vmidblue',
                     style: style ({
                        left: '0.875rem',
                        'pointer-events': 'none',
                        top: '50%',
                        transform: 'translateY(-50%)',
                     }),
                  }],
                  ['input', {
                     'aria-label': 'Search messages',
                     class: 'ba bg-vdeepnavy border-box bw1 f5 fw6 outline-0 pr3 vlightblue vmidblue-border w-100',
                     id: 'search-messages-' + (index + 1),
                     oninput: B.ev ('set', ['search', 'content', index, 'query']),
                     placeholder: 'Search messages',
                     style: style ({
                        'border-radius': '0.75rem',
                        height: '3rem',
                        'padding-left': '2.5rem',
                        'padding-right': '12rem',
                     }),
                     type: 'text',
                     value: query,
                  }],
                  ['span', {
                     'aria-live': 'polite',
                     class: 'absolute f6 nowrap right-1 vgray',
                     style: style ({
                        'pointer-events': 'none',
                        top: '50%',
                        transform: 'translateY(-50%)',
                     }),
                  }, rendered.length + ' of ' + messages.length + (messages.length === 1 ? ' message' : ' messages')],
                  ]];
               }),
            ]];
         }),
         // Draft
         // Hide the draft without a session or write access.
         read ? '' : ['div', {
            class: 'bg-vdeepnavy chat-draft flex flex-column flex-shrink-0 ph2 relative',
         }, [
            B.view ([['messages', index], ['user', 'credentials']], function (message, credentials) {
               message = message || {};
               var recipient = message.to || '';
               var options = ['all', 'shell'].concat (function () {
                  var aiOptions = dale.fil (models, undefined, function (m) {
                     if (modelCredential (m, credentials)) return 'ai-' + m.model;
                  });
                  return aiOptions.length ? aiOptions : ['ai'];
               } ());
               // A recipient that is already an option shows every option; anything else filters them.
               var filter = options.indexOf (recipient.trim ().toLowerCase ()) === -1 ? recipient.trim ().toLowerCase () : '';
               return ['div', {
                  class: 'flex items-center pv3',
                  style: style ({gap: '0.75rem'}),
               }, [
                  ['label', {
                     class: 'fw6 relative vlightblue',
                     for: 'chat-to-' + (index + 1),
                  }, [views.tooltip ('D'), 'To:']],
                  ['div', {
                     class: 'chat-recipient flex-auto relative',
                     style: style ({'min-width': 0}),
                  }, [
                     ['input', {
                        autocomplete: 'off',
                        class: 'ba bg-vdeepnavy border-box br2 f5 outline-0 pa2 vborderblue-border vlightblue w-100',
                        id: 'chat-to-' + (index + 1),
                        oninput: B.ev ('set', ['messages', index, 'to']),
                        placeholder: 'all',
                        type: 'text',
                        value: recipient,
                     }],
                     ['div', {
                        class: 'absolute ba bg-vdeepnavy border-box br2 chat-recipient-options w-100',
                        style: style ({bottom: '100%', 'z-index': '10'}),
                     }, dale.fil (options, undefined, function (to) {
                        if (to.indexOf (filter) === -1) return;
                        return ['button', {
                           class: 'bg-vdeepnavy bn db f5 pa2 pointer tl vlightblue w-100',
                           type: 'button',
                           onclick: B.ev ('set', ['messages', index, 'to'], to) + ' if (editor [' + index + ']) editor [' + index + '].focus ();',
                        }, to];
                     })],

                  ]],
                  ['input', {
                     hidden: true,
                     id: 'chat-attach-' + (index + 1),
                     multiple: true,
                     onchange: B.ev ('upload', 'message', index, {raw: 'this.files'}) + '; this.value = "";',
                     type: 'file',
                  }],
                  ['button', {
                     'aria-label': 'Send files',
                     class: 'bg-transparent bn br2 f4 flex-shrink-0 ph2 pv1 pointer vlightblue',
                     onclick: "c ('#chat-attach-" + (index + 1) + "').click ()",
                     title: 'Send files, one message each',
                     type: 'button',
                  }, ['i', {class: 'bi bi-paperclip'}]],
                  ['button', {
                     class: 'bg-vgreen black bn br2 f5 flex-shrink-0 fw7 ph3 pv2 pointer relative',
                     onclick: B.ev ('create', 'message', index, message.to, message.body),
                     type: 'button',
                  }, [views.tooltip ('↵'), 'Boom']],
               ]];
            }),
            ['div', {
               class: 'chat-draft-content flex-auto relative',
               style: style ({'min-height': 0}),
            }, [
               ['div', {
                  class: 'absolute absolute--fill chat-draft-editor',
               }, [
                  views.tooltip ('M', 'corner'),
                  ['div', {
                     class: 'absolute absolute--fill overflow-hidden',
                     id: 'chat-editor-' + (index + 1),
                     opaque: true,
                  }],
               ]],
               B.view ([['messages', index, 'to'], ['user', 'credentials']], function (recipient, credentials) {
                  recipient = (recipient || '').trim ();
                  var model = dale.stopNot (models, undefined, function (m) {
                     if (recipient === 'ai-' + m.model) return m;
                  });
                  var needsCredentials = /^ai/i.test (recipient) && (model
                     ? ! modelCredential (model, credentials)
                     : ! dale.fil (models, undefined, function (m) {
                        if (modelCredential (m, credentials)) return true;
                     }).length);

                  return ['div', {
                     class: 'absolute absolute--fill flex items-center justify-center overflow-auto pa2 tc' + (needsCredentials ? ' chat-credentials-warning' : ''),
                     style: style ({
                        display: needsCredentials ? 'flex' : 'none',
                        gap: '0.5rem',
                     }),
                     role: 'status',
                  }, needsCredentials ? [
                     ['p', {class: 'f7 gold ma0'}, model
                        ? 'Add ' + model.provider + (model.requireAPIKey ? ' API key.' : ' credentials.')
                        : 'Add an AI provider to chat.'],
                     ['button', {
                        class: 'bg-vgreen black bn br2 f7 flex-shrink-0 ph2 pv1 pointer',
                        onclick: B.ev ('navigate', 'settings'),
                        type: 'button',
                     }, 'Open settings'],
                  ] : []];
               }),
            ]],
         ]],
         read ? '' : ['div', {
            class: 'bg-vdeepnavy chat-draft-plus flex flex-shrink-0 pa2',
            style: style ({'margin-right': 'var(--gutter)'}),
         }, [
            ['button', {
               'aria-label': 'Write message',
               class: 'bg-vgreen black bn flex items-center justify-center pointer relative w-100',
               onclick: 'if (editor [' + index + ']) editor [' + index + '].focus ();',
               style: style ({
                  'border-radius': '0.75rem',
                  height: '3rem',
               }),
               type: 'button',
            }, [views.tooltip ('M'), ['i', {class: 'bi bi-plus-lg f4'}]]],
         ]],
   ]];
}

// *** ENTRYPOINT ***

CodeMirror.Vim.unmap ('/');

B.call ('read', 'user');
B.mount ('body', views.main);
