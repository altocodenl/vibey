// *** SETUP ***

var B = window.B;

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

var shortcut = function (key, ev, x, verb, path, arg) {
   if (! ev.metaKey || ev.key !== key) return;
   ev.preventDefault ();
   return B.call (x, verb, path, arg);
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

// *** NATIVE RESPONDERS ***

window.addEventListener ('hashchange', function () {
   B.call ('read', 'hash');
});

// Exiting browser full screen (Escape, or the browser's own controls) also turns off `file.full`.
document.addEventListener ('fullscreenchange', function () {
   if (! document.fullscreenElement && B.get ('file', 'full')) B.call ('set', ['file', 'full'], false);
});

// `mobile` is true below tachyons' `-ns` breakpoint (30em) and absent otherwise, so views can branch on `B.get ('mobile')`.
dale.go (['DOMContentLoaded', 'resize'], function (type) {
   window.addEventListener (type, function () {
      var mobile = window.top.matchMedia ('(min-width: 30em)').matches ? undefined : true;
      if (mobile === B.get ('mobile')) return;
      if (mobile) B.call ('set', 'mobile', true);
      else        B.call ('rem', [], 'mobile');
   });
});

// On mobile, a horizontal swipe on the right pane of the files view acts as Command+J (left) or Command+K (right). Swipes that start inside something that scrolls sideways are left to it.
dale.go (['touchstart', 'touchend'], function (type) {
   document.addEventListener (type, function (ev) {
      var touch = ev.changedTouches [0];
      if (type === 'touchstart') {
         var scrolls = false;
         for (var node = ev.target; node && node !== document.body; node = node.parentNode) {
            if (node.scrollWidth > node.clientWidth && /auto|scroll/.test (getComputedStyle (node).overflowX)) scrolls = true;
         }
         return B.call ('mset', 'swipe', scrolls ? undefined : {x: touch.clientX, y: touch.clientY});
      }
      var start = B.get ('swipe');
      if (! start || ! B.get ('mobile') || B.get ('show', 'pane') !== 'right') return;
      var dx = touch.clientX - start.x, dy = touch.clientY - start.y;
      if (Math.abs (dx) > 60 && Math.abs (dx) > 2 * Math.abs (dy)) window.dispatchEvent (new KeyboardEvent ('keydown', {key: dx < 0 ? 'j' : 'k', metaKey: true}));
   }, {capture: true, passive: true});
});

dale.go (['keydown', 'keyup', 'blur'], function (type) {
   window.addEventListener (type, function (ev) {
      B.call (type, '', ev);
   });
});

document.addEventListener ('visibilitychange', function () {
   if (document.hidden || ! B.get ('user', 'loginLinkRequested')) return;
   B.call ('get', '/auth/user', function (x, error, rs) {
      if (error || ! rs.body.csrf) return;
      if (B.get ('returnTo')) return window.location.href = B.get ('returnTo');
      B.call (x, 'set', 'user', rs.body);
      B.call (x, 'read', 'projects');
      B.call (x, 'navigate', 'projects');
      B.call (x, 'snackbar', 'ok', 'Welcome back to vibey!');
   });
});

window.onerror = async function (message, source, lineno, colno, error) {
   if (type (message) === 'string' && message.indexOf ('ResizeObserver') !== -1) return;

   B.call ('report', 'error', {message, source, lineno, colno, error: (function () {
      if (! (error instanceof Error)) return error;
      return {error: error.name, message: error.message, stack: error.stack.split ('\n')};
   }) ()});
}

// *** GLOBALS (we need these to be outside the store for performance reasons) ***

var content, editor;

// *** RESPONDERS ***

var baseHost = document.querySelector ('meta[name="base-host"]').content;

B.mrespond ([

   // *** TEST ***

   ['test', '*', function (x) {
      B.call (x, 'set', 'test', {enabled: true});
      if (B.get ('user', 'admin')) c.loadScript ('test.js');
   }],

   // *** NAVIGATION ***

   ['navigate', '*', function (x) {
      if (inc (['projects', 'settings'], x.path [0]) && window.location.host !== baseHost) return window.location.href = window.location.protocol + '//' + baseHost + '/#/' + x.path [0];
      var match = x.path [0].match (/^files\/([^/]+)(?:\/(.*))?$/);
      if (match) {
         var path = match [2] ? 'f/' + filePath (decodeURIComponent (match [2])) : 'f';
         var project = dale.stopNot (B.get ('projects'), undefined, function (project) {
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
      B.call (x, 'navigate', 'projects');
   }],

   ['go', 'tiles', function (x, changes, replace) {
      var tiles = {... B.get ('tiles'), ... changes};
      var hash = '#/p' + (tiles.folder ? '/' + filePath (tiles.folder) : '') + (tiles.search ? '/s/' + encodeURIComponent (tiles.search) : '') + (tiles.file && tiles.chat ? '/c/' + encodeURIComponent (tiles.chat) : '') + (tiles.file ? '/' + tiles.pane + '/' + filePath (tiles.file) : '');
      if (replace) history.replaceState (null, '', hash);
      if (replace || window.location.hash === hash) return B.call (x, 'read', 'hash');
      window.location.hash = hash;
   }],

   ['read', 'hash', function (x) {
      var hash = window.location.hash.slice (2).split ('/');
      var subdomain = window.location.host !== baseHost ? window.location.hostname.split ('.') [0] : undefined;

      var authViews = ['login', 'verify'];

      if (subdomain && ! inc (['c', 'f', 'p'], hash [0])) return B.call (x, 'navigate', 'f');
      if (! subdomain && inc (['c', 'f', 'p'], hash [0])) return B.call (x, 'navigate', 'projects');

      if (! inc (['c', 'f', 'login', 'p', 'projects', 'settings', 'verify'], hash [0])) return B.call (x, 'navigate', 'projects');

      if (hash [0] === 'verify' && hash [1]) return B.call (x, 'verify', hash [1]);

      if (hash [0] === 'login' && /^\/auth\/project\//.test (decodeURIComponent (hash [1] || ''))) {
         if (B.get ('user', 'csrf')) return window.location.href = decodeURIComponent (hash [1]);
         B.call (x, 'set', 'returnTo', decodeURIComponent (hash [1]));
         return B.call (x, 'navigate', 'login');
      }

      if (B.get ('user', 'mode') === 'cloud') {
         if (inc (authViews,   hash [0]) &&   B.get ('user', 'csrf')) return B.call (x, 'navigate', 'projects');
      }
      else {
         if (inc (authViews, hash [0])) return B.call (x, 'navigate', 'projects');
      }

      if (hash.length > 1 && ! inc (['c', 'f', 'p'], hash [0])) return B.call (x, 'navigate', 'projects');

      if (hash [0] === 'settings' && B.get ('user', 'anonymous')) return B.call (x, 'navigate', 'login');

      if (hash [0] === 'c' || hash [0] === 'f') {

         var file = decodeURIComponent (hash.slice (1).join ('/'));

         var files = B.get ('files');

         var defaultFile = '';
         if (files) dale.stop (files, true, function (f) {
            if (f.name === 'main.md') {
               defaultFile = 'main.md';
               return true;
            }
         });
         if (! defaultFile && files && files.length) defaultFile = files [0].name;

         if (! file && defaultFile !== '') return B.call (x, 'navigate', 'f/' + filePath (defaultFile));

         var isApp = /^APP:\d+$/.test (file) && inc (B.get ('apps') || [], parseInt (file.slice (4)));
         if (files && files.length && ! isApp && ! dale.stop (files, true, function (f) {
            if (f.name === file) return true;
         })) return B.call (x, 'navigate', 'f/' + filePath (defaultFile));

         B.call (x, 'set', ['file', 'name'], file);

         if (! B.get ('files')) B.call (x, 'read', 'project');
      }

      if (hash [0] === 'p') {
         var segments = dale.fil (hash.slice (1), '', decodeURIComponent);
         var folder = [];
         while (segments.length && ! inc (['c', 's', 'lp', 'rp', 'fp'], segments [0])) folder.push (segments.shift ());
         var search = segments [0] === 's' ? segments.splice (0, 2) [1] || '' : '';
         var chat = segments [0] === 'c' ? segments.splice (0, 2) [1] : undefined;
         var pane = inc (['lp', 'rp', 'fp'], segments [0]) ? segments.shift () : undefined;
         var shown = pane && segments.length ? segments.join ('/') : undefined;
         var previous = {... B.get ('tiles')};
         dale.go ({
            chat: shown ? chat : undefined,
            file: shown,
            folder: folder.join ('/'),
            pane: shown ? pane : undefined,
            search: search,
         }, function (value, key) {
            B.call (x, 'set', ['tiles', key], value);
         });
         if ((shown || '') !== (B.get ('file', 'name') || '')) B.call (x, 'set', ['file', 'name'], shown || '');
         else if (shown && (pane !== previous.pane || chat !== previous.chat)) B.call (x, 'change', 'file');
         if (! B.get ('files')) B.call (x, 'read', 'project', true);
      }

      if (hash [0] === 'settings') B.call (x, 'read', 'engines');

      B.call (x, 'set', 'view', {c: 'solo', f: 'files', p: 'tiles'} [hash [0]] || hash [0]);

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

      if (B.get ('view') === 'files') dale.keys (B.get ('recent', 'files') || {}).forEach (function (name, i) {
         shortcut (String (i + 1), ev, x, 'navigate', 'f/' + filePath (name));
      });

      if (B.get ('user', 'admin')) shortcut ('L', ev, x, 'test', 'all');

      if (B.get ('view') === 'settings') {
         shortcut ('9', ev, x, 'go', 'back');
         shortcut ('b', ev, x, 'go', 'back');
      }
      else if (! B.get ('user', 'anonymous')) shortcut ('9', ev, x, 'navigate', 'settings');
   }],

   [/^(keyup|blur)$/, '*', function (x, ev) {
      if (x.verb === 'keyup' && ev.key === 'Meta') B.call (x, 'rem', 'key', 'command');
      if (x.verb === 'blur') {
         B.call (x, 'rem', 'key', 'command');
         // Leaving the window (e.g. Cmd-Tab) closes full screen; focus moving into an embedded frame (like the PDF viewer) does not.
         if (B.get ('file', 'full') && ! document.hasFocus ()) B.call (x, 'set', ['file', 'full'], false);
      }
   }],

   // *** AUTH ***

   ['read', 'user', function (x) {

      if (window.location.hash.match (/^#\/verify\/[^\\]+/)) return B.call (x, 'read', 'hash');

      B.call (x, 'get', '/auth/user', function (x, error, rs) {

         if (error && error.status !== 403) return B.call (x, 'snackbar', 'error', 'Error when reaching the server');

         if (error && error.body.location) return window.location.href = error.body.location + window.location.hash;

         B.call (x, 'set', 'user', error ? {anonymous: true, mode: 'cloud'} : rs.body);
         if (window.location.host === baseHost) B.call (x, 'read', 'projects');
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

      if (ev.key === 'Escape') return B.call (x, 'navigate', 'projects');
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
         B.call (x, 'read', 'projects');
         B.call (x, 'navigate', 'projects');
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
      if (B.get ('extendClient') || B.get ('view') !== 'files') return;

      if (B.get ('project', 'ownerId') !== (B.get ('user', 'id') || 'local')) return;

      if (! dale.stop (B.get ('files') || [], true, function (file) {
         return file.name === 'extend-client.js';
      })) return;

      B.call (x, 'set', 'extendClient', true);
      B.call (x, 'get', '/f/extend-client.js', function (x, error, rs) {
         if (! B.get ('extendClient') || B.get ('view') !== 'files') return;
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

   ['read', 'projects', function (x) {
      B.call (x, 'get', '/projects', function (x, error, rs) {
         if (error) return B.call (x, 'snackbar', 'error', 'There was a problem loading projects');
         B.call (x, 'set', 'projects', rs.body);
         var settings = B.get ('user', 'settings') || {};
         var pinned = dale.fil (settings.pinned, undefined, function (pin) {
            if (dale.stop (rs.body, true, function (project) {return project.id === pin})) return pin;
         });
         if (pinned.length < (settings.pinned || []).length) B.call (x, 'update', 'user', {settings: {... settings, pinned: pinned}});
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
         B.call (x, 'rem', 'search', 'project');

         window.location.href = window.location.protocol + '//' + (rs.body.subdomain || rs.body.id) + '.' + window.location.host + '/#/f/main.md';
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

   ['pin', 'project', function (x, id) {
      var settings = B.get ('user', 'settings') || {};
      var pinned = settings.pinned || [];
      B.call (x, 'update', 'user', {settings: {... settings, pinned: inc (pinned, id) ? dale.fil (pinned, id, function (v) {return v}) : pinned.concat (id)}});
   }],

   ['edit', 'project', function (x) {
      var edit = B.get ('edit', 'project');
      var name = edit.name.trim ();
      if (! name) return;

      B.call (x, 'put', '/project', {id: edit.id, name: name}, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', 'Failed to rename project');
         B.call (x, 'rem', 'edit', 'project');
         B.call (x, 'read', 'projects');
         B.call (x, 'snackbar', 'ok', 'Project renamed');
      });
   }],

   ['remove', 'project', function (x, project) {
      if (! confirm ('Delete project "' + project.name + '"? This cannot be undone.')) return;

      B.call (x, 'snackbar', 'yellow', 'Deleting project...', 'keep');
      B.call (x, 'delete', '/project/' + project.id, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', 'Failed to delete project');
         B.call (x, 'read', 'projects');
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

      if (B.get ('view') !== 'projects') return;

      if (ev.metaKey && inc (['1', '2', '3', '4', '5'], ev.key) && B.get ('projects')) {
         var project = views.projectList () [parseInt (ev.key) - 1];
         if (project) {
            ev.preventDefault ();
            B.call (x, 'navigate', 'files/' + project.id);
         }
      }

      if (ev.metaKey && ev.key === 's') {
         ev.preventDefault ();
         c ('#search-project').focus ();
      }

      if (ev.key === 'Enter' && c ('#create-project') && ! c ('#create-project').disabled) return B.call (x, 'create', 'project');
      if (ev.key === 'Enter' && c ('#rename-project') && ! c ('#rename-project').disabled) return B.call (x, 'edit', 'project');

      if (ev.key === 'Escape') B.call (x, 'rem', 'show', 'subscribe');

      if (B.get ('new', 'project') === undefined) {
         if (! B.get ('user', 'anonymous')) shortcut ('e', ev, x, 'start', 'project');
         return;
      }

      if (ev.key === 'Escape') return B.call (x, 'rem', 'new', 'project');
      if (! c ('#create-project').disabled) shortcut ('e', ev, x, 'create', 'project');
      if (ev.metaKey && ev.key === 'd') {
         ev.preventDefault ();
         c ('#dice-project').click ();
      }

   }],

   // *** FILES ***

   ['change', 'files', {priority: -1000}, function (x) {
      B.call (x, 'read', 'hash');
      var selected = c ('#selected-file');
      if (selected) selected.scrollIntoView ({block: 'center'});
   }],

   ['change', ['file', 'name'], {priority: -1000}, function (x) {
      B.call (x, 'read', 'file');
      var selected = c ('#selected-file');
      if (selected) selected.scrollIntoView ({block: 'center'});
   }],

   ['keydown', '*', function (x, ev) {

      if (! inc (['files', 'solo', 'tiles'], B.get ('view'))) return;
      if (B.get ('upload')) return;

      var recipient = ev.target && ev.target.closest && ev.target.closest ('.chat-recipient');
      if (recipient && ! ev.isComposing && ! ev.altKey && ! ev.ctrlKey && ! ev.metaKey) {
         if (ev.key === 'Escape') {
            ev.preventDefault ();
            ev.target.blur ();
            return;
         }
         var options = Array.from (recipient.querySelectorAll ('.chat-recipient-options button'));
         var exact = options.filter (function (option) {return option.textContent === ev.target.value.trim ().toLowerCase ()});
         if (ev.key === 'Enter' && ev.target.id === 'chat-to' && (options.length === 1 || exact.length)) {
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

      if (ev.metaKey && ev.key === '/') return B.call (x, 'set', ['search', 'content', 'query'], B.get ('search', 'content', 'query') === undefined ? '' : undefined);

      if (ev.target && ev.target.id === 'search-text' && ! ev.isComposing) {
         if (ev.key === 'Escape') {
            ev.preventDefault ();
            ev.target.value = '';
            var position = editor && editor.getCursor ('to');
            B.call (x, 'set', ['search', 'content', 'query'], '');
            if (position) {
               editor.setCursor (position);
               editor.focus ();
            }
            return;
         }
         if (ev.key === 'Enter') {
            ev.preventDefault ();
            return B.call (x, 'find', 'content', ev.shiftKey);
         }
      }

      if (ev.metaKey && ev.key === 'd' && c ('#chat-to')) {
         ev.preventDefault ();
         c ('#chat-to').focus ();
         c ('#chat-to').select ();
         return;
      }

      if (ev.metaKey && ev.key === 'Enter' && c ('#chat-editor')) {
         ev.preventDefault ();
         return B.call (x, 'create', 'message', B.get ('message', 'to'), B.get ('file', 'name'), B.get ('message', 'body'));
      }

      if (ev.key === 'Enter' && c ('#create-file') && ! c ('#create-file').disabled) return B.call (x, 'create', 'file');
      if (ev.key === 'Enter' && c ('#edit-file') && ! c ('#edit-file').disabled) return B.call (x, 'rename', 'file', B.get ('edit', 'file', 'oldName'), B.get ('edit', 'file', 'newName').trim ());

      if (B.get ('mobile') && B.get ('show', 'pane') === 'right') shortcut ('b', ev, x, 'rem', 'show', 'pane');
      else                                                        shortcut ('b', ev, x, 'navigate', 'projects');
      shortcut ('\\', ev, x, 'set', ['file', 'full'], ! B.get ('file', 'full'));
      if (ev.key === 'Escape' && B.get ('file', 'full') && ! (editor && editor.hasFocus ())) return B.call (x, 'set', ['file', 'full'], false);

      if (B.get ('new', 'file') === undefined) {
         if (ev.metaKey && ev.key === 's') {
            ev.preventDefault ();
            if (c ('#search-file')) c ('#search-file').focus ();
         }
         if (c ('.messages') [0]) {
            shortcut ('o', ev, x, 'scroll', 'chat', -1);
            shortcut ('i', ev, x, 'scroll', 'chat', 1);
         }
         else shortcut ('i', ev, x, 'set', ['file', 'mode'], (B.get ('file', 'mode') || 'edit') === 'edit' ? 'view' : 'edit');
         if (ev.metaKey && ev.key === 'e') {
            ev.preventDefault ();
            B.call (x, 'set', ['new', 'file'], '');
            B.call (x, 'set', ['new', 'type'], 'file');
         }
         if (ev.metaKey && ev.key === 'm' && editor) {
            ev.preventDefault ();
            editor.focus ();
         }
         shortcut ('u', ev, x, 'remove', 'file', B.get ('file', 'name'));
         if (B.get ('file', 'name') && ! B.get ('edit', 'file')) shortcut ('y', ev, x, 'set', ['edit', 'file'], {
            newName: B.get ('file', 'name'),
            oldName: B.get ('file', 'name'),
         });

         if (B.get ('view') === 'files' && ev.metaKey && (ev.key === 'j' || ev.key === 'k')) {
            var files = B.get ('files'), current = B.get ('file', 'name');
            if (! files || ! files.length) return;
            ev.preventDefault ();

            var search = B.get ('search', 'file');
            var expand = B.get ('show', 'files') || {};
            files = dale.fil (files, undefined, function (file) {
               if (search && (search !== search.toLowerCase () ? file.name : file.name.toLowerCase ()).indexOf (search) === -1) return;
               var parts = file.name.split ('/');
               if (! search && dale.stop (parts.slice (0, -1), true, function (part, depth) {
                  var prefix = parts.slice (0, depth + 1).join ('/') + '/';
                  return ! (expand [prefix] !== undefined ? expand [prefix] : (current || '').indexOf (prefix) === 0);
               })) return;
               return file;
            });
            if (! files.length) return;

            var index = dale.stopNot (files, undefined, function (f, k) {
               if (f.name === current) return k;
            });
            if (index === undefined) index = 0;
            var next = ev.key === 'j' ? index + 1 : index - 1;
            if (next < 0) next = files.length - 1;
            if (next >= files.length) next = 0;
            return B.call (x, 'navigate', 'f/' + filePath (files [next].name));
         }
      }

      if (B.get ('new', 'file') !== undefined) {
         if (ev.key === 'Escape') return B.call (x, 'rem', 'new', 'file');
         if (c ('#create-file') && ! c ('#create-file').disabled) shortcut ('e', ev, x, 'create', 'file');
         shortcut ('f', ev, x, 'set', ['new', 'type'], 'file');
         shortcut ('i', ev, x, 'set', ['new', 'type'], 'chat');
         shortcut ('x', ev, x, 'rem', 'new', 'file');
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

   ['read', 'project', function (x, noRead) {
      if (! B.get ('files')) B.call (x, 'mset', 'files', []); // Set it to an empty array to prevent multiple in-flight calls.
      B.call (x, 'get', '/project', function (x, error, rs) {
         if (error) return B.call (x, 'snackbar', 'error', 'There was a problem loading files');
         var access = rs.body.project.access;
         B.call (x, 'set', ['project', 'name'], rs.body.project.name);
         B.call (x, 'set', ['project', 'ownerId'], rs.body.project.ownerId);
         // Read-only unless the caller owns the project or has a write grant, even a prefix-scoped one.
         B.call (x, 'set', ['project', 'read'], access && ! dale.stop (access, true, function (grant) {
            return grant.split (':') [0] === 'write';
         }) ? true : undefined);
         B.call (x, 'set', 'apps', rs.body.apps);
         B.call (x, 'set', 'files', rs.body.files);

         // Second line: bytes that clearing history would free, measured against a fresh single-commit repository.
         // Read-only projects cannot run commands.
         if (! B.get ('project', 'read')) B.call (x, 'post', '/project/run', {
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
         if (! B.get ('user', 'anonymous')) B.call (x, 'read', 'recentProjects');
         if (! noRead) B.call (x, 'read', 'file');
      });
   }],

   ['change', [/^(files|view)$/], {match: B.changeResponder}, function (x) {
      if (B.get ('view') !== 'tiles') return;
      dale.go (B.get ('files'), async function (file) {
         if (/\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i.test (file.name)) return;
         if ((B.get ('previews') || {}) [file.name] !== undefined) return;
         if (/\.(m4a|mov|mp3|mp4|ogg|pdf|wav|webm)$/i.test (file.name)) return B.call (x, 'set', ['previews', file.name], false);
         B.call (x, 'set', ['previews', file.name], null);
         var rs = await fetch ('/f/' + filePath (file.name) + '?raw=1');
         if (! rs.ok) return B.call (x, 'set', ['previews', file.name], '');
         try {
            var text = new TextDecoder ('utf-8', {fatal: true}).decode (await rs.arrayBuffer ());
         }
         catch (error) {
            return B.call (x, 'set', ['previews', file.name], false);
         }
         if (text.indexOf ('\u0000') !== -1) return B.call (x, 'set', ['previews', file.name], false);
         B.call (x, 'set', ['previews', file.name], /\.chat\.md$/.test (file.name) ? text.slice (-3000) : text.slice (0, /\.html?$/i.test (file.name) ? undefined : 3000));
      });
   }],

   ['read', 'recentProjects', function (x) {
      B.call (x, 'get', '/project/recent', function (x, error, rs) {
         if (! error) B.call (x, 'set', ['recent', 'projects'], rs.body);
      });
   }],

   ['read', 'file', async function (x) {
      var name = B.get ('file', 'name');
      if (name === undefined || name === '') return;

      if (! /^APP:/.test (name)) {
         var recent = B.get ('recent', 'files') || {};
         var names = dale.keys (recent);
         if (names.indexOf (name) === -1) {
            if (names.length < 3) names.push (name);
            else {
               var oldest = names.reduce (function (a, b) {return recent [a] <= recent [b] ? a : b});
               names [names.indexOf (oldest)] = name;
            }
         }
         var now = new Date ().toISOString ();
         B.call (x, 'set', ['recent', 'files'], dale.obj (names, function (key) {
            return [key, key === name ? now : recent [key]];
         }));
      }

      content = undefined;
      B.call (x, 'rem', [], 'sqlite');
      B.call (x, 'change', 'file');

      // Wait for this file's previous edits to finish before loading potentially stale server content.
      if ((B.get ('fileEdits') || []).some (function (edit) {
         return edit.file === name;
      })) return;

      if (/^APP:\d+$/.test (name) || /\.(avif|bmp|gif|jpe?g|m4a|mov|mp3|mp4|ogg|pdf|png|wav|webm|webp)$/i.test (name)) return;

      try {
         // TODO: replace with c.ajax when cocholate supports responseType
         var rs = await fetch ('/f/' + filePath (name) + '?raw=1');
         if (! rs.ok) throw rs;
         var newContent = new Uint8Array (await rs.arrayBuffer ());
         if (newContent.indexOf (0) === -1) {
            try {
               newContent = new TextDecoder ('utf-8', {fatal: true, ignoreBOM: true}).decode (newContent);
            }
            catch (error) {
               // Invalid UTF-8: keep the original bytes for the binary view.
            }
         }
         if (B.get ('file', 'name') !== name) return;
         content = newContent;
         if (content instanceof Uint8Array && new TextDecoder ().decode (content.subarray (0, 16)) === 'SQLite format 3\u0000') {
            B.call (x, 'set', 'sqlite', {name: name, page: 0});
            B.call (x, 'query', 'sqlite');
         }
         if (type (content) === 'string' && /\.chat\.md$/.test (name) && ! (B.get ('message', 'to') || '').trim ()) {
            var entries = content.split (/^əəə head [0-9a-f-]{36}\n/im).slice (1).reverse ();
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
            B.call (x, 'set', ['message', 'to'], recipient);
         }
         B.call (x, 'change', 'file');
         if (/\.chat\.md$/.test (name)) requestAnimationFrame (function () {
            if (! inc (['files', 'solo', 'tiles'], B.get ('view')) || B.get ('file', 'name') !== name) return;
            var messages = c ('.messages') [0];
            if (messages) messages.scrollTop = messages.scrollHeight;
         });
      }
      catch (error) {
         if (B.get ('file', 'name') !== name) return;
         B.call (x, 'snackbar', 'error', 'There was a problem loading the file');
      }
   }],

   ['query', 'sqlite', async function (x) {
      var name = B.get ('sqlite', 'name');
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
         return B.call (x, 'set', ['sqlite', 'error'], 'There was a problem loading the SQLite viewer');
      }
      if (B.get ('sqlite', 'name') !== name) return;

      var state = B.get ('sqlite'), db, page, result = {name: name, page: state.page, query: state.query};
      try {
         db = new SQL.Database (content);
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
      B.call (x, 'set', 'sqlite', result);
   }],

   ['download', 'file', function (x) {
      var file = B.get ('file');
      if (! file || ! file.name) return;

      var link = document.createElement ('a');
      link.download = file.name.split ('/').pop ();
      link.href = '/f/' + filePath (file.name) + '?raw=1';
      document.body.appendChild (link);
      link.click ();
      link.remove ();
   }],

   ['edit', 'file', function (x, name, newContent) {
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

      var edits = chunks (content, newContent);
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
         queue.push (edit);
      });
      content = newContent;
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
            var selected = B.get ('file', 'name') === edit.file;
            if (error) {
               console.error ('Error saving file', edit.file, error);
               dale.go (queue.slice (), function (entry) {
                  if (entry.file === edit.file) queue.splice (queue.indexOf (entry), 1);
               });
               if (selected && content !== undefined && c ('#file-editor') && confirm (
                  'Could not save ' + edit.file + '.\n\nOK: overwrite with your local version.\nCancel: load the server version.'
               )) {
                  queue.unshift ({file: edit.file, overwrite: true, content: editor.getValue ()});
               }
               else {
                  B.call (x, 'snackbar', 'error', 'Could not save ' + edit.file);
                  if (selected) content = undefined;
               }
            }
            else queue.shift ();

            var pending = queue.some (function (entry) {
               return entry.file === edit.file;
            });
            if (selected && ! pending && content === undefined) B.call (x, 'read', 'file');
            next ();
         });
      };
      next ();
   }],

   ['write', 'file', function (x, name, newContent, New) {
      B.call (x, 'post', '/project/write', {path: name, content: newContent}, function (x, error, rs) {
         if (error) return B.call (x, 'snackbar', 'error', 'There was a problem ' + (New ? 'creating' : 'saving') + ' the file');

         if (New) {
            B.call (x, 'navigate', 'f/' + filePath (name));
            B.call (x, 'read', 'project');
         }
         if (! New && B.get ('file', 'name') === name) content = newContent;

         dale.go (B.get ('files') || [], function (file, index) {
            if (file.name === name) {
               B.call (x, 'set', ['files', index, 'mtime'], Date.now ());
               B.call (x, 'set', ['files', index, 'size'], newContent.length);
            }
         });
      });
   }],

   ['create', 'file', function (x) {
      if (B.get ('new', 'file').trim ().length === 0) return B.call (x, 'snackbar', 'error', 'Please enter a name');

      var name = newFileName (B.get ('new', 'file'), B.get ('new', 'type'));

      B.call (x, 'write', 'file', name, '', 'new');

      B.call (x, 'add', 'files', {name}); // Put the file in files temporarily until the list of projects is refreshed, so we can navigate to it.
      if (B.get ('file', 'name') === name) B.call (x, 'navigate', 'f/' + filePath (name));

      B.call (x, 'rem', 'new', 'file');
      if (B.get ('mobile')) B.call (x, 'set', ['show', 'pane'], 'right');
   }],

   ['clear', 'history', function (x) {
      if (! confirm ('Clear the history of this project? Past versions will be gone; current files stay. This cannot be undone.')) return;

      var projectSize = B.get ('project', 'size') || {};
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
         if (B.get ('file', 'name') === name) B.get ('view') === 'tiles' ? B.call (x, 'go', 'tiles', {file: ''}) : B.call (x, 'navigate', 'f');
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
         B.call (x, 'add', 'files', {name: newName}); // Put the file in files temporarily until the list of projects is refreshed, so we can navigate to it.
         B.call (x, 'read', 'project');
         if (B.get ('file', 'name') === oldName) B.get ('view') === 'tiles' ? B.call (x, 'go', 'tiles', {file: newName}) : B.call (x, 'navigate', 'f/' + filePath (newName));
      });
   }],

   // options.prefix replaces each file's relative path with prefix + file name; options.cb receives the written names by index (undefined for failures) instead of refreshing and navigating.
   ['upload', [/^(file|folder)$/], function (x, files, options) {
      if (! files || ! files.length || B.get ('upload')) return;
      options = options || {};
      var done = 0, finished = 0, total = files.length, uploaded = [];
      B.call (x, 'set', 'upload', {done: done, total: total});

      var complete = function (error, name, index) {
         finished++;
         if (! error) B.call (x, 'set', ['upload', 'done'], ++done);
         if (! error) uploaded [index] = name;
         if (finished !== total) return;

         B.call (x, 'rem', [], 'upload');
         if (done !== total) {
            B.call (x, 'snackbar', 'error', 'Uploaded ' + done + ' of ' + total + ' files; ' + (total - done) + ' failed');
         }
         else {
            B.call (x, 'rem', 'new', ['file', 'type']);
            B.call (x, 'snackbar', 'ok', 'Uploaded ' + total + ' file' + (total > 1 ? 's' : ''));
         }
         if (options.cb) return options.cb (uploaded);
         B.call (x, 'read', 'project');
         B.call (x, 'add', 'files', {name}); // Put the file in files temporarily until the list of projects is refreshed, so we can navigate to it.
         if (total === 1 && done === total) B.call (x, 'navigate', 'f/' + filePath (name));
      }

      dale.go (files, function (file, index) {
         var name = options.prefix !== undefined ? options.prefix + file.name : file.webkitRelativePath || file.name;
         var body = new FormData ();
         body.append ('path', name);
         body.append ('file', file, 'upload');

         fetch ('/project/write', {
            method: 'POST',
            headers: {'x-csrf': B.get ('user', 'csrf')},
            body: body,
         }).then (function (rs) {
            complete (! rs.ok, name, index);
         }, function () {
            complete (true, name, index);
         });
      });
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
      if (editor) editor.setOption ('keyMap', B.get ('user', 'settings', 'vi') && ! B.get ('mobile') ? 'vim' : 'default');
   }],

   ['change', [/^(project|file)$/], {match: B.changeResponder, priority: -1000}, function (x) {
      if (! inc (['files', 'solo', 'tiles'], B.get ('view'))) return;
      if (x.path [0] === 'project' && x.path [1] === 'size') return;

      var name = B.get ('file', 'name') || '';

      // *** EDITOR ***

      if (editor) editor.getWrapperElement ().remove ();

      if (c ('#file-editor')) {
         editor = CodeMirror (c ('#file-editor'), {
            readOnly: content === undefined || !! B.get ('project', 'read'),
            keyMap: B.get ('user', 'settings', 'vi') && ! B.get ('mobile') ? 'vim' : 'default',
            lineNumbers: true,
            lineWrapping: true,
            mode: name.match (/\.js$/) ? 'javascript' : name.match (/\.py$/) ? 'python' : name.match (/\.md$/) ? 'markdown' : null,
            value: content || '',
         });

         var position = B.get ('editor', 'position', B.get ('project', 'name'), name);
         if (position) editor.setCursor (position.line, position.ch);
         editor.focus ();
         if (position) editor.scrollTo (position.left, position.top);
         var savePosition = function (cm) {
            B.call (x, 'mset', ['editor', 'position', B.get ('project', 'name'), name], {
               ch: cm.getCursor ().ch,
               left: cm.getScrollInfo ().left,
               line: cm.getCursor ().line,
               top: cm.getScrollInfo ().top,
            });
         };
         editor.on ('cursorActivity', savePosition);
         editor.on ('scroll', savePosition);
         editor.on ('change', function (cm) {
            var newContent = cm.getValue ();
            if (content !== undefined && content !== newContent) B.call (x, 'edit', 'file', B.get ('file', 'name'), newContent);
            B.call (x, 'highlight', 'content');
         });
      }

      if (c ('#chat-editor')) {
         editor = CodeMirror (c ('#chat-editor'), {
            extraKeys: {
               'Cmd-D': false,
            },
            keyMap: B.get ('user', 'settings', 'vi') && ! B.get ('mobile') ? 'vim' : 'default',
            lineWrapping: true,
            mode: 'markdown',
            value: B.get ('message', 'body') || '',
         });

         editor.setCursor (editor.lineCount () - 1, Infinity);
         editor.focus ();
         editor.on ('change', function (cm) {
            B.call (x, 'set', ['message', 'body'], cm.getValue ());
         });
      }
      B.call (x, 'highlight', 'content');
   }],

   ['change', ['search', 'content', 'query'], function (x) {
      B.call (x, 'highlight', 'content');
   }],

   ['change', ['search', 'content', 'query'], {priority: -1001}, function (x, query, previous) {
      if (! inc (['files', 'solo', 'tiles'], B.get ('view')) || query === undefined || previous !== undefined) return;
      var input = c ('input[aria-label="Search messages"], input[aria-label="Search text"]') [0];
      if (input) {
         input.focus ();
         input.select ();
      }
   }],

   ['change', 'view', {priority: -1001}, function (x) {
      B.call (x, 'highlight', 'content');
   }],

   ['change', ['show', 'pane'], {priority: -1000}, function (x) {
      if (! B.get ('mobile') || ! document.querySelector ('#panes')) return;
      window.scrollTo (0, 0);
      document.querySelector ('#panes > ' + (B.get ('show', 'pane') === 'right' ? ':last-child' : ':first-child')).scrollTop = 0;
   }],

   ['change', ['file', 'full'], {match: B.changeResponder}, function (x) {
      var full = !! B.get ('file', 'full');
      if (full === !! document.fullscreenElement) return;
      if (full) document.documentElement.requestFullscreen ().then (function () {
         if (navigator.keyboard && B.get ('user', 'settings', 'vi')) navigator.keyboard.lock (['Escape']);
      }).catch (function () {});
      else {
         if (navigator.keyboard) navigator.keyboard.unlock ();
         document.exitFullscreen ();
      }
   }],

   ['highlight', 'content', function (x) {
      B.call (x, 'set', ['search', 'content', 'current'], 0);
      if (! inc (['files', 'solo', 'tiles'], B.get ('view')) || ! editor || ! c ('#file-editor')) {
         return B.call (x, 'set', ['search', 'content', 'count'], 0);
      }

      var query = B.get ('search', 'content', 'query') || '';
      editor.operation (function () {
         if (editor.state.contentSearchCurrent) editor.state.contentSearchCurrent.clear ();
         editor.state.contentSearchCurrent = undefined;
         dale.go (editor.state.contentSearchMarks || [], function (mark) {
            mark.clear ();
         });
         editor.state.contentSearchMarks = [];
         if (! query) return;

         var cursor = editor.getSearchCursor (query, {
            ch: 0,
            line: 0,
         }, true);
         while (cursor.findNext ()) {
            editor.state.contentSearchMarks.push (editor.markText (cursor.from (), cursor.to (), {
               className: 'content-search-match',
            }));
         }
      });
      B.call (x, 'set', ['search', 'content', 'count'], editor.state.contentSearchMarks.length);
   }],

   ['find', 'content', function (x, backwards) {
      var query = B.get ('search', 'content', 'query') || '';
      if (! query || ! editor || ! c ('#file-editor')) return;

      var cursor = editor.getSearchCursor (
         query,
         editor.getCursor (backwards ? 'from' : 'to'),
         true
      );
      if (! cursor.find (backwards)) {
         cursor = editor.getSearchCursor (query, backwards ? {
            ch: editor.getLine (editor.lastLine ()).length,
            line: editor.lastLine (),
         } : {
            ch: 0,
            line: 0,
         }, true);
         if (! cursor.find (backwards)) return;
      }

      if (editor.state.contentSearchCurrent) editor.state.contentSearchCurrent.clear ();
      editor.state.contentSearchCurrent = editor.markText (cursor.from (), cursor.to (), {
         className: 'content-search-current',
      });
      var current = dale.stopNot (editor.state.contentSearchMarks || [], undefined, function (mark, index) {
         var range = mark.find ();
         if (range && range.from.line === cursor.from ().line && range.from.ch === cursor.from ().ch) return index + 1;
      });
      B.call (x, 'set', ['search', 'content', 'current'], current || 0);
      editor.setSelection (cursor.from (), cursor.to ());
      editor.scrollIntoView ({
         from: cursor.from (),
         to: cursor.to (),
      });
   }],

   // *** CHATS ***

   ['cancel', 'message', function (x, id) {
      var name = B.get ('file', 'name');
      if (! name || type (content) !== 'string') return;
      if (B.get ('message', 'cancelling', id)) return;

      var head = content.match (new RegExp (
         '^əəə head ' + id + '\\n(?:(?!əəə (?:head|body) )[^\\n]*\\n)*?pending 1\\n', 'im'
      ));
      if (! head) return;

      B.call (x, 'set', ['message', 'cancelling', id], true);
      B.call (x, 'post', '/project/edit', {
         newText: head [0].replace (/^pending 1$/m, 'cancelled ' + new Date ().toISOString () + '\npending 0'),
         oldText: head [0],
         path: name,
      }, function (x, error) {
         B.call (x, 'rem', ['message', 'cancelling'], id);
         if (error) return B.call (x, 'snackbar', 'error', 'Could not stop the message; it may have already finished');
         if (B.get ('file', 'name') !== name) return;
         B.call (x, 'read', 'file');
      });
   }],

   ['scroll', 'chat', function (x, direction) {
      var viewport = c ('.messages') [0];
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

   ['change', [/^(content|file|view)$/], {match: B.changeResponder}, function (x) {
      var name = B.get ('file', 'name') || '';
      var pending = [];
      if (inc (['files', 'solo', 'tiles'], B.get ('view')) && /\.chat\.md$/.test (name) && type (content) === 'string') {
         var heads = /^əəə head ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\n([\s\S]*?)^əəə body \1\n/gim;
         var match;
         while ((match = heads.exec (content))) {
            if (/^pending 1$/m.test (match [2])) pending.push (name + '/' + match [1]);
         }
      }
      B.call (x, 'mset', ['pending', 'messages'], pending);
      B.call (x, 'change', ['pending', 'messages']);
   }],

   ['change', ['pending', 'messages'], function (x) {
      var pending = B.get ('pending', 'messages') || [];
      // Appends messages missing from content, in order; skips ids that are already present.
      var appendMessages = function (x, name, ids, cb) {
         var stale = function () {
            return B.get ('file', 'name') !== name || type (content) !== 'string';
         };
         var present = function (id) {
            return new RegExp ('^əəə head ' + id + '\\n', 'im').test (content);
         };
         if (! ids.length || stale ()) return cb ();
         if (present (ids [0])) return appendMessages (x, name, ids.slice (1), cb);
         B.call (x, 'get', '/project/message/' + ids [0] + '/' + filePath (name), function (x, error, rs) {
            if (error || stale ()) return cb ();
            if (! present (ids [0])) {
               content += '\n' + rs.body.message;
               B.call (x, 'change', 'content');
            }
            appendMessages (x, name, ids.slice (1), cb);
         });
      };
      dale.go (pending, function (key) {
         if (B.get ('pending', 'requests', key) !== undefined) return;
         var parts = key.split ('/');
         var id = parts.pop ();
         var name = parts.join ('/');
         var inFlight = false;

         // TODO: remove
         //return;

         var interval = setInterval (function () {
            if (B.get ('pending', 'requests', key) !== interval) return clearInterval (interval);
            if (inFlight) return;
            inFlight = true;
            B.call (x, 'get', '/project/message/' + id + '/' + filePath (name), function (x, error, rs) {
               if (error || B.get ('pending', 'requests', key) !== interval) return inFlight = false;
               if (B.get ('file', 'name') !== name || type (content) !== 'string') return inFlight = false;

               var head = content.match (new RegExp ('^əəə head ' + id + '\\n', 'im'));
               if (! head) return inFlight = false;
               var rest = content.slice (head.index + head [0].length);
               var nextHead = rest.match (/^əəə head [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\n/im);
               var end = nextHead ? head.index + head [0].length + nextHead.index - 1 : content.length;
               var updated = content.slice (0, head.index) + rs.body.message + content.slice (end);
               if (updated !== content) {
                  var body = rs.body.message.match (/^əəə body [0-9a-f-]{36}\n/im);
                  var finished = body && ! /^pending 1$/m.test (rs.body.message.slice (0, body.index));
                  var exited = /\nExit code: -?\d+\s*$/.test (rs.body.message) && ! /\nExit code: -?\d+\s*$/.test (content.slice (head.index, end));
                  content = updated;
                  B.call (x, 'change', 'content');
                  if (finished || exited) B.call (x, 'read', 'project', true);
               }
               appendMessages (x, name, rs.body.next, function () {
                  inFlight = false;
               });
            });
         }, 100);
         B.call (x, 'set', ['pending', 'requests', key], interval);
      });
      dale.go (B.get ('pending', 'requests') || {}, function (interval, key) {
         if (inc (pending, key)) return;
         clearInterval (interval);
         B.call (x, 'rem', ['pending', 'requests'], key);
      });

      clearTimeout (B.get ('pending', 'idle'));
      B.call (x, 'mset', ['pending', 'idle'], undefined);
      var name = B.get ('file', 'name') || '';
      if (pending.length || ! inc (['files', 'solo', 'tiles'], B.get ('view')) || type (content) !== 'string') return;
      var ids = /\.chat\.md$/.test (name) && content.match (/^əəə head [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/gim) || [];
      var lastId = ids.length ? ids [ids.length - 1].slice ('əəə head '.length) : undefined;
      var before = content;
      var timer = setTimeout (function () {
         if (B.get ('pending', 'idle') !== timer || B.get ('file', 'name') !== name) return;
         var again = function () {
            if (B.get ('pending', 'idle') === timer) B.call (x, 'change', ['pending', 'messages']);
         };
         if (! lastId) return fetch ('/f/' + filePath (name) + '?raw=1').then (function (rs) {
            return rs.ok ? rs.text () : content;
         }).then (function (text) {
            if (B.get ('pending', 'idle') !== timer || B.get ('file', 'name') !== name || text === content) return again ();
            if (content !== before || (B.get ('fileEdits') || []).some (function (edit) {return edit.file === name})) return again ();
            content = text;
            if (! /\.chat\.md$/.test (name) && c ('#file-editor')) {
               var lines = function (text) {
                  return text.match (/[^\n]*\n|[^\n]+$/g) || [];
               };
               var sentinel = {};
               var diff = B.diff ([sentinel].concat (lines (editor.getValue ())), [sentinel].concat (lines (text)));
               if (diff === false) editor.setValue (text);
               else editor.operation (function () {
                  var line = 0, removed = 0, added = [];
                  dale.go (diff.slice (1).concat ([['keep']]), function (entry) {
                     if (entry [0] === 'rem') return removed++;
                     if (entry [0] === 'add') return added.push (entry [1]);
                     if (removed || added.length) editor.replaceRange (added.join (''), {line: line, ch: 0}, {line: line + removed, ch: 0});
                     line += added.length + 1;
                     removed = 0;
                     added = [];
                  });
               });
            }
            B.call (x, 'change', 'content');
         }, again);
         B.call (x, 'get', '/project/message/' + lastId + '/' + filePath (name), function (x, error, rs) {
            if (B.get ('pending', 'idle') !== timer || B.get ('file', 'name') !== name) return;
            if (error) return again ();
            var head = content.match (new RegExp ('^əəə head ' + lastId + '\\n', 'im'));
            var updated = head ? content.slice (0, head.index) + rs.body.message : content;
            if (updated !== content) {
               content = updated;
               B.call (x, 'change', 'content');
            }
            appendMessages (x, name, rs.body.next, again);
         });
      }, 2000);
      B.call (x, 'mset', ['pending', 'idle'], timer);
   }],

   // Before views redraw: remember whether the chat was at the bottom, since large appends (tool calls) grow it by more than the threshold.
   ['change', [/^(content|file)$/], {match: B.changeResponder, priority: 1001}, function (x) {
      var messages = c ('.messages') [0];
      B.call (x, 'mset', ['message', 'atBottom'], ! messages || messages.scrollHeight - messages.scrollTop - messages.clientHeight < 50);
   }],

   ['change', [/^(content|file)$/], {match: B.changeResponder, priority: -1001}, function (x) {
      var messages = c ('.messages') [0];
      if (messages && B.get ('message', 'atBottom')) messages.scrollTop = messages.scrollHeight;
   }],

   ['create', 'message', function (x, to, name, body) {
      // On mobile, CodeMirror reads text the keyboard is still composing only after a delay: read it now and send what the editor shows.
      if (editor && c ('#chat-editor')) {
         editor.display.input.ensurePolled ();
         body = editor.getValue ();
      }
      if (B.get ('file', 'name') !== name) return;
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
         if (B.get ('file', 'name') !== name) return;
         if (B.get ('message', 'body') === body) B.call (x, 'set', ['message', 'body'], '');
         B.call (x, 'read', 'project');
      });
   }],

   ['update', 'vibey', function (x, what) {
      var tz = /^\s*timezone\s+([+-]?)(1[0-4]|\d)(?::([0-5]\d))?\s*$/m.exec (type (content) === 'string' ? content : '');
      var offset = tz ? (tz [1] === '-' ? -1 : 1) * (tz [2] * 60 + Number (tz [3] || 0)) : 0;
      var chat = what === 'access' ? 'vibey/access.chat.md' : 'vibey/cron-' + new Date (Date.now () + offset * 60000).toISOString ().slice (0, 10).replace (/-/g, '') + '.chat.md';
      B.call (x, 'post', '/project/message', {
         body: 'vibey ' + what,
         file: chat,
         to: 'shell',
      }, function (x, error) {
         if (error) return B.call (x, 'snackbar', 'error', 'There was a problem updating ' + what);
         var files = B.get ('files') || [];
         if (! dale.stop (files, true, function (f) {
            return f.name === chat;
         })) B.call (x, 'set', 'files', files.concat ([{name: chat, size: 0, mtime: teishi.time ()}]));
         B.call (x, 'navigate', 'f/' + filePath (chat));
         B.call (x, 'read', 'project');
      });
   }],

   ['download', 'message', function (x, id) {
      if (type (content) !== 'string') return;
      // base64 bodies are a single line, so the body ends at the first newline.
      var message = content.match (new RegExp ('^əəə head ' + id + '\\n([\\s\\S]*?)^əəə body ' + id + '\\n([^\\n]*)', 'im'));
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

   ['upload', 'message', function (x, files) {
      var chat = B.get ('file', 'name');
      if (! files || ! files.length || ! /\.chat\.md$/.test (chat || '')) return;
      files = Array.from (files); // Copy: the file input clears its live list right after this call.

      // Files go to everyone or as a reply: sending them to the shell or AI would start one run per file.
      var to = (B.get ('message', 'to') || '').trim ();
      if (! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test (to)) to = 'all';

      // Writes each file next to the chat as <chat>-<file name>, then posts one link per uploaded file, in the order picked, each after the previous one.
      B.call (x, 'upload', 'file', files, {
         cb: function (uploaded) {
            var post = function (index) {
               if (index === files.length) {
                  B.call (x, 'read', 'project');
                  if (B.get ('file', 'name') === chat) B.call (x, 'read', 'file');
                  return;
               }
               if (uploaded [index] === undefined) return post (index + 1);
               B.call (x, 'post', '/project/message', {
                  body: '[' + files [index].name.replace (/[\\[\]]/g, '\\$&') + '](<' + uploaded [index] + '>)',
                  file: chat,
                  to: to,
               }, function (x, error) {
                  if (error) return B.call (x, 'snackbar', 'error', 'Could not post ' + files [index].name + ' to the chat');
                  post (index + 1);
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

var mode = (new Date ().getHours () >= 18 || new Date ().getHours () < 6) ? 'dark' : 'light';

var css = {
   button: 'bg-vblue bn br2 fw6 pa3 pointer white',
   colors: {
      dark: {
         vblack:          '#000000',
         vblue:           '#4a69bd',
         vbrick:          '#ff7a75',
         vdeepnavy:       '#0f3015',
         vgold:           '#ffc83d',
         vgray:           '#9aa4bf',
         vgreen:          '#4ade80',
         vlightblue:      '#94b8ff',
         vlightgray:      '#eeeeee',
         vmidnight:       '#1a2e1a',
         vnavy:           '#163e21',
         vnearwhite:      '#f5f7ff',
         vorange:         '#f59e4c',
         vpurple:         '#d4a8ff',
         vred:            '#d33e43',
         vsilver:         '#c8cdd8',
         vturquoise:      '#3ee0c0',
         vwhite:          '#ffffff',
      },
      light: {
         vblack:          '#000000',
         vblue:           '#3b5bdb',
         vbrick:          '#c94a45',
         vdeepnavy:       '#e8f2eb',
         vgold:           '#b7791f',
         vgray:           '#5f6b85',
         vgreen:          '#15803d',
         vlightblue:      '#2f5fd0',
         vlightgray:      '#1f2433',
         vmidnight:       '#eef8f1',
         vnavy:           '#dfebe2',
         vnearwhite:      '#141a2e',
         vorange:         '#c2410c',
         vpurple:         '#7c3aed',
         vred:            '#c62828',
         vsilver:         '#64748b',
         vturquoise:      '#0f8f7a',
         vwhite:          '#ffffff',
      },
   } [mode],
   input: 'ba bg-vdeepnavy br2 db mb3 outline-0 pa3 placeholder-vgray vborderblue-border vnearwhite w-100',
   join: function () {
      return dale.go (arguments, function (v) {return v}).join (' ');
   },
   rgba: function (color, transparency) {
      var r = parseInt (color.slice (1, 3), 16);
      var g = parseInt (color.slice (3, 5), 16);
      var b = parseInt (color.slice (5, 7), 16);
      return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + transparency + ')';
   }
}

css.colors = {
   ...css.colors,
   vborderblue:    css.rgba (css.colors.vlightblue, 0.22),
   vhighlightblue: css.rgba (css.colors.vblue, 0.25),
   vmidblue:       css.rgba (css.colors.vlightblue, 0.4),
   vstripeblue:    css.rgba (css.colors.vlightblue, 0.05),
};

css.style = [

   // *** BODY ***

   ['body', {
      'background-color': css.colors.vmidnight,
      color: css.colors.vlightgray,
      'font-family': '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      height: '100vh',
      margin: 0,
      padding: 0,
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
   ['.outline-0:focus', {outline: 'none'}],
   ['.placeholder-vgray::placeholder', {color: css.colors.vgray, opacity: '1'}],

   // *** CHAT ***

   ['.chat-recipient-options', {display: 'none'}],
   ['.chat-draft-content:has(.chat-credentials-warning) > .chat-draft-editor', {visibility: 'hidden'}],
   ['.chat-recipient:focus-within .chat-recipient-options', {display: 'block'}],
   ['.chat-recipient-options button:focus, .chat-recipient-options button:only-child', {
      'background-color': css.colors.vhighlightblue,
   }],
   ['.chat-message a', {
      color: 'inherit',
      'text-decoration': 'underline',
   }],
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

   ['LITERAL', '@keyframes spinny {0%, 24.99% { content: "|"; } 25%, 49.99% { content: "/"; } 50%, 74.99% { content: "-"; } 75%, 100% { content: "\\\\"; }}'],
   ['.spinny:before', {
      content: '"|"',
      animation: 'spinny 0.8s steps(1) infinite'
   }],
]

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

views.spinny = function (color) {
   return ['span', {
      class: 'b code dib f2 lh-solid spinny tc ' + (color || 'vblue'),
      style: style ({width: '2ch'}),
   }];
}

views.media = function (name, base64) {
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
         onclick: B.ev ('download', 'file'),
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
         background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.3) 0rem, rgba(0,0,0,0.3) 0.125rem, transparent 0.125rem, transparent 0.375rem), repeating-linear-gradient(90deg, rgba(0,0,0,0.3) 0rem, rgba(0,0,0,0.3) 0.125rem, transparent 0.125rem, transparent 0.375rem), ' + css.rgba (css.colors.vgreen, 0.5),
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
               'min-height': '25vh',
               padding: mobile ? '1.5rem 1rem' : '3rem 2.25rem',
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
   return B.view ([['view'], ['snackbar']], function (view, snackbar) {
      return ['div', {class: 'min-vh-100 relative'}, [
         ['style', css.style],

         // Header
         (function () {
            if (inc (['files', 'login', 'projects', 'solo', 'tiles'], view)) return;
            return ['div', {
               class: 'absolute flex right-0 top-0',
               style: style ({
                  gap: '1.5rem',
                  margin: 'calc(1.5rem - 2vh) 1.5rem 0 0',
               })
            }, [

               // Account and logout
               B.view ([['user', 'email'], ['user', 'anonymous']], function (email, anonymous) {
                  return ['button', {
                     class: css.button.replace ('white', 'vdeepnavy') + ' bg-vpurple f5 pa2 ph3',
                     onclick: anonymous ? B.ev ('navigate', 'login') : B.ev ('logout', []),
                     title: email || '',
                  }, [
                     ['i', {class: 'bi bi-person-walking mr1'}],
                     anonymous ? 'Login' : 'Logout'
                  ]];
               })
            ]];

         }) (),

         // Dynamic view
         (function () {
            var render = views [{files: 'inner', login: 'outer', projects: 'outer'} [view] || view];
            if (! render) return ['div'];
            return ['div', {class: 'vh-100'}, [render (), view === 'login' ? views.login () : '']];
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

      return views.modal ({'aria-modal': 'true', onclick: B.ev ('navigate', 'projects'), role: 'dialog'}, [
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
                     onchange: B.ev ('update', 'user', {settings: {... settings, vi: ! settings.vi}}),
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

// Visible projects in display order: pinned first, then the rest, each most recently active first. Public projects show only to anonymous users or when `show.public` is set.
views.projectList = function () {
   var pinned = B.get ('user', 'settings', 'pinned') || [];
   var search = B.get ('search', 'project') || '';
   var visible = dale.fil (B.get ('projects'), undefined, function (project) {
      if ((B.get ('user', 'anonymous') || B.get ('show', 'public') || ! project.public) && (search !== search.toLowerCase () ? project.name : project.name.toLowerCase ()).indexOf (search) !== -1) return project;
   });
   return dale.fil (visible, undefined, function (project) {
      if (inc (pinned, project.id)) return project;
   }).concat (dale.fil (visible, undefined, function (project) {
      if (! inc (pinned, project.id)) return project;
   }));
}

views.outer = function () {
   return B.view ([['mobile'], ['projects'], ['search', 'project'], ['show', 'public'], ['user']], function (mobile, projects, search, showPublic, user) {
      user = user || {};
      var pinned = (user.settings || {}).pinned || [];

      var iconButton = function (icon, title, ev) {
         return ['span', {
            class: 'br2 f5 flex h2 items-center justify-center pointer w2',
            onclick: ev,
            title: title,
         }, ['i', {class: 'bi bi-' + icon}]];
      }

      var account = ['div', {
         class: 'flex items-center',
         style: style ({gap: '0.75rem'}),
      }, [
         user.anonymous ? '' : ['button', {
            class: 'bg-vblue bn br2 f5 pa2 ph3 pointer relative white',
            onclick: B.ev ('navigate', 'settings'),
            title: 'Settings',
         }, [['i', {class: 'bi bi-wrench-adjustable'}], views.tooltip ('9', 'below')]],
         user.mode === 'local' ? '' : ['button', {
            class: css.button.replace ('white', 'vdeepnavy') + ' bg-vpurple f5 pa2 ph3',
            onclick: user.anonymous ? B.ev ('navigate', 'login') : B.ev ('logout', []),
            title: user.email || '',
         }, [
            ['i', {class: 'bi bi-person-walking mr1'}],
            user.anonymous ? 'Login' : 'Logout'
         ]],
      ]];

      var logo = ['a', {
         class: 'db',
         href: 'https://hivibey.com',
      }, ['img', {
         alt: 'vibey',
         class: 'bg-vmidnight db',
         src: '/favicon.svg',
         style: style ({
            'border-radius': mobile ? '0.75rem' : '1.125rem',
            height: mobile ? '3rem' : '5rem',
            padding: mobile ? '0.5rem' : '0.875rem',
            width: mobile ? '3.375rem' : '5.625rem',
         }),
      }]];

      var columns = mobile ? 'minmax(0, 1fr)' : 'repeat(4, minmax(0, 1fr))';
      var userColor = 'hsla(' + dale.acc ((user.email || '').split (''), 0, function (a, b) {return a + b.charCodeAt (0)}) % 360 + ', 70%, 50%, 0.2)';
      var publicOn = user.anonymous || showPublic;

      return ['div', {
         class: 'bg-vdeepnavy border-box min-vh-100 vnearwhite',
         style: style ({
            display: 'grid',
            gap: mobile ? '1rem' : '1.5rem',
            'grid-template-columns': mobile ? 'minmax(0, 1fr)' : '8rem minmax(0, 1fr) 14rem',
            'grid-template-rows': mobile ? 'auto 1fr' : '1fr',
            padding: mobile ? '1rem' : '1.5rem',
         }),
      }, [
         mobile ? ['div', {class: 'flex items-center justify-between'}, [logo, account]] : ['div', [logo]],

         // Projects column
         ['div', {
            class: 'ba border-box br3 bw2 flex flex-column ' + (mobile ? 'pa3' : 'pa4') + ' vgreen-border',
            style: style ({'background-color': userColor}),
         }, [
            ['div', {
               class: 'flex-auto',
               style: style ({
                  'align-content': 'start',
                  display: 'grid',
                  gap: '1.5rem',
                  'grid-template-columns': columns,
               }),
            }, projects === undefined ? [] : dale.go (views.projectList (), function (project, index) {
               var isPinned = inc (pinned, project.id);
               var owned = project.owner === user.id;
               return ['div', {
                  class: 'border-box br3 flex flex-column justify-between pa3 pointer project-tile relative ' + views.projectColor (project.name),
                  onclick: B.ev ('navigate', 'files/' + project.id),
                  style: style ({
                     'animation-delay': Math.min (index, 24) * 0.08 + 's',
                     'min-height': '7rem',
                  }),
               }, [
                  index < 5 ? views.tooltip (index + 1) : '',
                  // Projects owned by someone else show as username/name.
                  ['span', {
                     class: 'f4 fw6',
                     style: style ({'overflow-wrap': 'anywhere'}),
                  }, (project.ownerUsername && project.owner !== (user.id || 'local') ? project.ownerUsername + '/' : '') + project.name],
                  ['div', {class: 'flex items-center justify-between mt3'}, [
                     ['span', {class: 'f6 o-70'}, project.last ? ago (project.last) : ''],
                     user.anonymous ? '' : ['div', {
                        class: 'flex items-center',
                        onclick: B.ev ('stop', 'propagation', {raw: 'event'}),
                        style: style ({gap: '0.25rem'}),
                     }, [
                        owned ? iconButton ('pencil', 'Rename', B.ev ('set', ['edit', 'project'], {id: project.id, name: project.name})) : '',
                        owned ? iconButton ('trash', 'Delete', B.ev ('remove', 'project', project)) : '',
                        iconButton (isPinned ? 'pin-angle-fill' : 'pin-angle', isPinned ? 'Unpin' : 'Pin', B.ev ('pin', 'project', project.id)),
                     ]],
                  ]],
               ]];
            })],

            // Creation tile and search
            ['div', {
               class: 'bottom-0 flex flex-column pv3 sticky',
               style: style ({
                  background: 'linear-gradient(' + userColor + ', ' + userColor + '), ' + css.colors.vdeepnavy,
                  gap: '1rem',
               }),
            }, [
               user.anonymous ? '' : ['div', {
                  style: style ({
                     display: 'grid',
                     gap: '1.5rem',
                     'grid-template-columns': columns,
                  }),
               }, ['div', {
                  class: 'bg-vgreen border-box br3 f4 flex fw6 items-center justify-center pa3 pointer relative vdeepnavy',
                  onclick: B.ev ('start', 'project'),
                  style: style ({
                     gap: '0.5rem',
                     'grid-column': mobile ? '1' : '4',
                  }),
               }, [views.tooltip ('E'), ['i', {class: 'bi bi-plus-lg'}], 'Create project']]],
               ['div', {
                  class: 'flex items-center',
                  style: style ({gap: '1rem'}),
               }, [
                  ['div', {class: 'flex-auto relative'}, [
                     views.tooltip ('S'),
                     ['i', {class: 'absolute bi bi-search left-1 project-input-icon vmidblue'}],
                     ['input', {
                        class: 'ba bg-vnavy border-box br3 f5 outline-0 pv3 vborderblue-border vlightblue w-100',
                        id: 'search-project',
                        oninput: B.ev ('set', ['search', 'project']),
                        placeholder: 'Search projects',
                        style: style ({
                           'padding-left': '2.75rem',
                           'padding-right': '1rem',
                        }),
                        type: 'text',
                        value: search || '',
                     }],
                  ]],
                  ['button', {
                     'aria-checked': publicOn ? 'true' : 'false',
                     class: 'ba bg-vnavy border-box br3 f5 flex fw6 items-center nowrap ' + (user.anonymous ? 'o-60' : 'pointer') + ' ph3 self-stretch ' + (publicOn ? 'vgreen vgreen-border' : 'vborderblue-border vlightblue'),
                     disabled: !! user.anonymous,
                     onclick: B.ev ('set', ['show', 'public'], ! showPublic),
                     role: 'switch',
                     style: style ({transition: 'border-color 0.2s, color 0.2s'}),
                     type: 'button',
                  }, [
                     ['span', {
                        class: 'border-box relative',
                        style: style ({
                           border: '0.125rem solid currentColor',
                           'border-radius': '1rem',
                           height: '1.5rem',
                           'margin-right': '0.625rem',
                           width: '2.5rem',
                        }),
                     }, ['span', {
                        class: 'absolute',
                        style: style ({
                           background: 'currentColor',
                           'border-radius': '50%',
                           height: '0.875rem',
                           left: '0.1875rem',
                           top: '0.1875rem',
                           transform: publicOn ? 'translateX(1rem)' : 'none',
                           transition: 'transform 0.2s',
                           width: '0.875rem',
                        }),
                     }]],
                     'Show public',
                  ]],
               ]],
            ]],
         ]],

         mobile ? '' : ['div', {class: 'flex items-start justify-end'}, [account]],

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
         B.view ([['engines'], ['new', 'project']], function (engines, newProject) {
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
         B.view (['edit', 'project'], function (editProject) {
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
   });
}

// *** FILES ***

// Rewrites relative paths in rendered markdown, resolving them against `folder` (a doc's folder, or '' for the project root): srcs load through the file endpoint and hrefs open the file in vibey. Links to images, audio and video also show the media; images and video fit the visible area (cqh falls back to the viewport outside the chat). Used by doc views and chat messages.
var localPaths = function (html, folder) {
   var fit = 'max-height: calc(100cqh - 6rem)';
   return html.replace (/<img\b/gi, '<img class="mw-100" style="' + fit + '"').replace (/(<a\b[^>]*?\bhref="((?![a-z][a-z0-9+.-]*:|\/|#)[^"]*\.(avif|bmp|gif|jpe?g|m4a|mov|mp3|mp4|ogg|png|wav|webm|webp))"[^>]*>)([\s\S]*?)<\/a>/gi, function (match, open, href, extension, text) {
      // Players go after the link, so clicking their controls doesn't follow it.
      if (/^(m4a|mp3|ogg|wav)$/i.test (extension)) return match + '<audio class="db mt2 mw-100" controls src="' + href + '"></audio>';
      if (/^(mov|mp4|webm)$/i.test (extension)) return match + '<video autoplay class="db mt2 mw-100" controls loop src="' + href + '" style="' + fit + '"></video>';
      return open + text + '<img alt="' + text.replace (/<[^>]*>/g, '').replace (/"/g, '&quot;') + '" class="db mt2 mw-100" src="' + href + '" style="' + fit + '"></a>';
   }).replace (/(<(a|audio|img|video)\b[^>]*?\b(?:href|src)=")(?![a-z][a-z0-9+.-]*:|\/|#)([^"]*)"/gi, function (match, prefix, tag, src) {
      var parts = folder ? folder.split ('/') : [];
      try {src = decodeURI (src.replace (/&amp;/g, '&'));} catch (error) {}
      dale.go (src.split (/[?#]/) [0].split ('/'), function (part) {
         if (part === '..') parts.pop ();
         else if (part !== '.' && part !== '') parts.push (part);
      });
      if (tag.toLowerCase () === 'a') return prefix + '#/f/' + filePath (parts.join ('/')) + '"';
      return prefix + '/f/' + filePath (parts.join ('/')) + '"';
   });
}

// On mobile, panes go edge to edge: no rounded corners or shadow, and less padding.
views.tiles_old = function () {
   return B.view ([['files'], ['mobile'], ['previews'], ['search', 'file'], ['user', 'id']], function (files, mobile, previews, search, userId) {
      return ['div', {class: css.join ('flex min-vh-100', mobile ? 'flex-column' : '')}, [
         ['div', {
            class: css.join ('bg-vdeepnavy flex flex-shrink-0 items-center pa2 sticky top-0 z-999', mobile ? '' : 'flex-column self-start vh-100'),
            style: style ({
               gap: '0.75rem',
               width: mobile ? 'auto' : '4.5rem',
            }),
         }, [
            ['a', {
               class: 'db dim',
               href: 'https://hivibey.com',
               title: 'vibey',
            }, ['img', {
               alt: 'vibey',
               class: 'bg-vmidnight br3 db',
               src: '/favicon.svg',
               style: style ({
                  height: '3rem',
                  padding: '0.5rem',
                  width: '3rem',
               }),
            }]],
            ['div', {
               class: 'br3 dim flex items-end justify-center pointer vlightblue',
               onclick: B.ev ('navigate', 'projects'),
               style: style ({
                  height: '3rem',
                  width: '3rem',
               }),
               title: 'Home',
            }, [
               ['i', {class: 'bi bi-house-fill f3 lh-solid'}],
               ['i', {
                  class: 'bi bi-tree-fill lh-solid vgreen',
                  style: style ({
                     'font-size': '1rem',
                  }),
               }],
            ]],
            B.get ('user', 'anonymous') ? '' : ['div', {
               class: 'br3 dim f3 flex items-center justify-center pointer vlightblue',
               onclick: B.ev ('navigate', 'settings'),
               style: style ({
                  height: '3rem',
                  width: '3rem',
               }),
               title: 'Settings',
            }, ['i', {class: 'bi bi-wrench-adjustable'}]],
            mobile ? '' : B.view (['recent', 'projects'], function (projects) {
               return ['div', {
                  class: 'flex flex-column mt3',
                  style: style ({
                     gap: '0.75rem',
                  }),
               }, dale.go ((projects || []).slice (0, 3), function (other) {
                  return ['div', {
                     class: 'br3 dim f5 flex fw7 items-center justify-center pointer ' + views.projectColor (other.name),
                     onclick: B.ev ('navigate', 'files/' + other.id),
                     style: style ({
                        height: '3rem',
                        width: '3rem',
                     }),
                     title: other.name,
                  }, dale.go (other.name.split (/[^a-zA-Z0-9]+/).slice (0, 3), function (word) {
                     return word.charAt (0).toUpperCase ();
                  }).join ('')];
               })];
            }),
         ]],
         ['div', {
            class: 'flex-auto pa3',
            style: style ({
               'align-content': 'start',
               'padding-bottom': '7rem',
               display: 'grid',
               gap: '1rem',
               'grid-template-columns': 'repeat(' + (mobile ? 2 : 5) + ', minmax(0, 1fr))',
               'min-width': '0',
            }),
         }, dale.go (dale.acc (files, [], function (items, file) {
            if (search && (search !== search.toLowerCase () ? file.name : file.name.toLowerCase ()).indexOf (search) === -1) return items;
            if (search || file.name.indexOf ('/') === -1) return items.concat (file);
            var name = file.name.split ('/') [0];
            var folder = dale.stopNot (items, undefined, function (item) {
               if (item.folder && item.name === name) return item;
            });
            if (! folder) items.push (folder = {count: 0, folder: true, mtime: file.mtime, name: name, size: 0});
            folder.count++;
            folder.size += file.size;
            if (new Date (file.mtime) > new Date (folder.mtime)) folder.mtime = file.mtime;
            return items;
         }), function (file, index) {
            if (file.folder) return ['div', {
               class: 'br3 dim flex flex-column overflow-hidden pa2 pointer project-tile shadow-4 ' + views.projectColor (file.name),
               onclick: B.ev ('set', ['search', 'file'], file.name + '/'),
               style: style ({
                  'animation-delay': Math.min (index, 24) * 0.04 + 's',
                  height: '11rem',
               }),
            }, [
               ['div', {class: 'bg-black-10 br2 flex flex-auto items-center justify-center'}, ['i', {
                  class: 'bi bi-folder-fill',
                  style: style ({
                     'font-size': '4rem',
                  }),
               }]],
               ['div', {class: 'pa1 pt2'}, [
                  ['div', {
                     class: 'f6 fw7 truncate',
                     title: file.name,
                  }, [['i', {class: 'bi bi-folder mr1'}], file.name + '/']],
                  ['div', {class: 'f7 mt1 o-70'}, file.count + (file.count === 1 ? ' file' : ' files') + ' · ' + size (file.size) + ' · ' + ago (file.mtime)],
               ]],
            ]];
            return ['div', {
               class: 'br3 dim flex flex-column overflow-hidden pa2 pointer project-tile shadow-4 ' + views.projectColor (file.name),
               onclick: B.ev ('navigate', 'f/' + filePath (file.name)),
               style: style ({
                  'animation-delay': Math.min (index, 24) * 0.04 + 's',
                  'grid-column': /\.chat\.md$/.test (file.name) ? 'span 2' : 'auto',
                  height: '11rem',
               }),
            }, [
               /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i.test (file.name) ? ['img', {
                  alt: file.name,
                  class: 'bg-black-10 br2 flex-auto w-100',
                  loading: 'lazy',
                  src: '/f/' + filePath (file.name),
                  style: style ({
                     'min-height': '0',
                     'object-fit': 'cover',
                  }),
               }] : (previews || {}) [file.name] === false ? ['div', {class: 'bg-black-10 br2 flex-auto overflow-hidden relative'}, [
                  ['pre', {
                     class: 'absolute absolute--fill code f7 lh-copy ma0 o-40 pa2',
                     style: style ({
                        'white-space': 'pre-wrap',
                        'word-break': 'break-all',
                     }),
                  }, dale.go (dale.times (12), function () {
                     return dale.go (file.name.split (''), function (character) {
                        return ('0000000' + character.charCodeAt (0).toString (2)).slice (-8);
                     }).join (' ');
                  }).join (' ')],
                  ['div', {class: 'absolute absolute--fill flex items-center justify-center'}, ['i', {
                     class: 'bi bi-file-earmark-binary-fill',
                     style: style ({
                        'font-size': '3rem',
                     }),
                  }]],
               ]] : (previews || {}) [file.name] == null ? ['div', {class: 'bg-black-10 br2 flex flex-auto items-center justify-center'}, views.spinny ('white')] : /\.html?$/i.test (file.name) ? ['div', {class: 'bg-white br2 flex-auto overflow-hidden relative'}, ['iframe', {
                  class: 'absolute bn left-0 top-0',
                  sandbox: 'allow-scripts',
                  srcdoc: (previews || {}) [file.name] || '',
                  style: style ({
                     height: '400%',
                     'pointer-events': 'none',
                     transform: 'scale(0.25)',
                     'transform-origin': '0 0',
                     width: '400%',
                  }),
                  tabindex: '-1',
                  title: file.name,
               }]] : /\.chat\.md$/.test (file.name) ? ['pre', {
                  class: 'bg-black-10 br2 f7 flex flex-auto flex-column-reverse lh-copy ma0 pa2 ' + (mobile ? 'overflow-hidden' : 'overflow-y-auto'),
                  style: style ({
                     'overscroll-behavior': 'contain',
                     'white-space': 'pre-wrap',
                  }),
               }, ['div', dale.go (((previews || {}) [file.name] || '').split (/^əəə head [0-9a-f-]{36}\n/im), function (message, index) {
                  var body = message.match (/^əəə body [0-9a-f-]{36}\n/im);
                  if (index > 0 && ! body) return;
                  var head = body ? message.slice (0, body.index) : '';
                  if (/^from systemPrompt$/m.test (head)) return;
                  var from = (head.match (/^from (.+)$/m) || ['', '']) [1];
                  var text = /^base64 1$/m.test (head) ? '[' + (head.match (/^name (.+)$/m) || ['', 'file']) [1] + ']' : (body ? message.slice (body.index + body [0].length) : message).replace (/^```.*$/gm, '').replace (/^#+\s*/gm, '').replace (/\*\*|__|`/g, '').replace (/\n{3,}/g, '\n\n').trim ();
                  if (! text) return;
                  return ['div', {class: 'mb2'}, [
                     from ? ['div', {class: 'fw7'}, from === userId ? 'you' : from] : '',
                     ['div', text],
                  ]];
               })]] : /\.md$/i.test (file.name) ? ['div', {
                  class: 'bg-black-10 br2 f7 flex-auto lh-copy pa2 ' + (mobile ? 'overflow-hidden' : 'overflow-y-auto'),
                  opaque: true,
                  style: style ({
                     'overscroll-behavior': 'contain',
                  }),
               }, ['LITERAL', localPaths (marked.parse ((previews || {}) [file.name] || '', {breaks: true}), file.name.split ('/').slice (0, -1).join ('/'))]] : ['pre', {
                  class: 'bg-black-10 br2 code f7 flex-auto lh-copy ma0 pa2 ' + (mobile ? 'overflow-hidden' : 'overflow-y-auto'),
                  style: style ({
                     'overscroll-behavior': 'contain',
                     'white-space': 'pre-wrap',
                  }),
               }, (previews || {}) [file.name] || ''],
               ['div', {class: 'pa1 pt2'}, [
                  ['div', {
                     class: 'f6 fw7 truncate',
                     title: file.name,
                  }, [['i', {class: 'bi mr1 ' + (dale.stopNot ([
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
                     if (pair [0].test (file.name)) return pair [1];
                  }) || ((previews || {}) [file.name] === false ? 'bi-file-earmark-binary' : 'bi-file-earmark'))}], file.name]],
                  ['div', {class: 'f7 mt1 o-70'}, size (file.size) + ' · ' + ago (file.mtime)],
               ]],
            ]];
         })],
         ['div', {
            class: 'bottom-0 center fixed left-0 mw7 right-0 z-999',
            style: style ({padding: '0 1rem 1.5rem'}),
         }, ['div', {class: 'br3 relative shadow-4'}, [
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
               class: 'ba bg-vdeepnavy border-box bw1 f5 fw6 outline-0 pr3 vlightblue vmidblue-border w-100',
               oninput: B.ev ('set', ['search', 'file']),
               placeholder: 'Search files',
               style: style ({
                  'border-radius': '0.75rem',
                  height: '3rem',
                  'padding-left': '2.5rem',
               }),
               type: 'text',
               value: search || '',
            }],
         ]]],
      ]];
   });
}

views.pane = function (paneClass, contents) {
   return B.view ('mobile', function (mobile) {
      return ['div', {
         class: 'bg-vdeepnavy bn border-box flex flex-column ' + paneClass,
         style: style ({
            'border-radius': mobile ? undefined : '1.125rem',
            'box-shadow': mobile ? undefined : [
               '0.75rem 0.75rem 2.25rem ' + css.rgba (css.colors.vblack, 0.45),
               '-0.75rem -0.75rem 2.25rem ' + css.rgba (css.colors.vwhite, 0.1),
               '0.1875rem 0.1875rem 0.5625rem ' + css.rgba (css.colors.vblack, 0.3),
               '-0.1875rem -0.1875rem 0.5625rem ' + css.rgba (css.colors.vwhite, 0.07),
            ].join (', '),
            padding: mobile ? '0.75rem' : '1.5rem',
         }),
      }, contents ()];
   });
}

views.tiles = function () {
   return B.view ([['mobile'], ['project', 'name'], ['project', 'read'], ['tiles', 'chat'], ['tiles', 'file'], ['tiles', 'pane'], ['user', 'id']], function (mobile, project, read, chat, file, pane, userId) {
      var files, previews, tiles, search, folder, prefix;
      var refresh = function () {
         files = B.get ('files');
         previews = B.get ('previews') || {};
         tiles = B.get ('tiles') || {};
         search = tiles.search;
         folder = tiles.folder ? tiles.folder.split ('/') : [];
         prefix = tiles.folder ? tiles.folder + '/' : '';
      };
      refresh ();
      pane = ! file ? undefined : mobile ? 'fp' : pane;
      var list = function () {
         var items = search ? dale.fil (files, undefined, function (file) {
            if (file.name.indexOf (prefix) === 0 && (search !== search.toLowerCase () ? file.name : file.name.toLowerCase ()).indexOf (search) !== -1) return file;
         }) : group (prefix);
         return {
            items: items,
            listed: dale.fil (items, undefined, function (file) {
               if (! file.folder && file.name !== tiles.chat) return file.name;
            }),
         };
      };
      var icon = function (name) {
         return dale.stopNot ([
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
         return dale.acc (files, [], function (items, file) {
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
         return /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i.test (name) ? ['img', {
            alt: name,
            class: 'bg-black-10 br2 flex-auto',
            loading: 'lazy',
            src: '/f/' + filePath (name),
            style: style ({
               'min-width': '0',
               'object-fit': big ? 'contain' : 'cover',
            }),
         }] : text === false ? ['div', {class: 'bg-black-10 br2 flex-auto overflow-hidden relative'}, [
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
               class: 'bi bi-file-earmark-binary-fill',
               style: style ({
                  'font-size': '3rem',
               }),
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
            class: 'bg-vdeepnavy br2 flex flex-auto flex-column-reverse lh-copy pa2 tile-chat vnearwhite ' + (big ? 'f6 ' : 'f7 ') + (mobile && ! big ? 'overflow-hidden' : 'overflow-y-auto'),
            opaque: true,
            style: style ({
               'overscroll-behavior': 'contain',
            }),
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
                  class: 'absolute absolute--fill ' + views.projectColor (from),
                  style: style ({
                     'border-radius': '0.5rem',
                     opacity: '0.12',
                     'pointer-events': 'none',
                  }),
               }],
               from ? ['span', {class: 'br1 code dib fw7 mb1 ph1 relative ' + views.projectColor (from)}, from === userId ? 'you' : from] : '',
               ['div', {
                  class: 'relative' + (from === 'shell' || to === 'shell' || /^ai-/.test (from) ? ' code' : ''),
                  style: style ({
                     'overflow-wrap': 'anywhere',
                  }),
               }, /^base64 1$/m.test (head) ? [['i', {class: 'bi bi-paperclip mr1'}], (head.match (/^name (.+)$/m) || ['', 'file']) [1]] : from === 'shell' || to === 'shell' ? ['pre', {class: 'code ma0'}, big ? said : said.slice (0, 300)] : ['LITERAL', localPaths (marked.parse (said, {breaks: true}), '')]],
            ]];
         })]] : /\.md$/i.test (name) ? ['div', {
            class: 'bg-vdeepnavy br2 flex-auto lh-copy pa2 vgray ' + (big ? 'f6 ' : 'f7 ') + (mobile && ! big ? 'overflow-hidden' : 'overflow-y-auto'),
            opaque: true,
            style: style ({
               'overscroll-behavior': 'contain',
            }),
         }, ['LITERAL', localPaths (marked.parse (text || '', {breaks: true}), name.split ('/').slice (0, -1).join ('/'))]] : ['pre', {
            class: 'bg-vnavy br2 code flex-auto lh-copy ma0 pa2 vnearwhite ' + (big ? 'f6 ' : 'f7 ') + (mobile && ! big ? 'overflow-hidden' : 'overflow-y-auto'),
            style: style ({
               'overscroll-behavior': 'contain',
               'white-space': 'pre-wrap',
            }),
         }, text || ''];
      };
      var card = function (file, index, small) {
         var preview = previews [file.name];
         return ['div', {
            class: 'br3 dim flex flex-shrink-0 overflow-hidden pointer shadow-4 ' + (small ? 'pa1 ' : 'pa2 project-tile ') + views.projectColor (file.name),
            onclick: B.ev (['stop', 'propagation', {raw: 'event'}], ['go', 'tiles', file.folder ? {
               folder: file.name,
               search: '',
            } : pane && pane !== 'fp' && file.name !== tiles.file && /\.chat\.md$/.test (file.name) ? {
               chat: file.name,
            } : {
               file: file.name,
               pane: tiles.pane || 'lp',
            }]),
            style: style ({
               'animation-delay': Math.min (index, 24) * 0.04 + 's',
               gap: small ? '0.5rem' : '0.75rem',
               height: small ? '5rem' : '11rem',
            }),
         }, [
            ['div', {
               class: 'flex flex-column flex-shrink-0 justify-between pa1',
               style: style ({
                  width: '27.6%',
               }),
            }, [
               ['div', {
                  class: (small ? 'f7' : 'f6') + ' fw7 overflow-hidden',
                  style: style ({
                     'overflow-wrap': 'anywhere',
                  }),
                  title: file.name,
               }, [['i', {class: 'bi mr1 ' + (file.folder ? 'bi-folder' : icon (file.name))}], (small ? file.name.split ('/').pop () : file.name.slice (prefix.length)) + (file.folder ? '/' : '')]],
               ['div', {
                  class: 'f7 o-70',
                  style: style ({
                     'font-size': small ? '0.625rem' : undefined,
                  }),
               }, (file.folder ? file.count + (file.count === 1 ? ' file' : ' files') + ' · ' : '') + size (file.size) + ' · ' + ago (file.mtime)],
            ]],
            ['div', {
               class: 'flex flex-auto',
               style: style ({
                  'min-width': '0',
               }),
            }, [
               file.folder && small ? ['div', {class: 'bg-black-10 br2 f2 flex flex-auto items-center justify-center'}, ['i', {class: 'bi bi-folder-fill'}]] : file.folder ? ['div', {
                  class: 'bg-black-10 br2 flex flex-auto flex-column pa1 ' + (mobile ? 'overflow-hidden' : 'overflow-y-auto'),
                  style: style ({
                     gap: '0.25rem',
                     'overscroll-behavior': 'contain',
                  }),
               }, dale.go (group (file.name + '/'), function (child) {
                  return card (child, 0, true);
               })] : show (file.name, preview),
            ]],
         ]];
      };
      return ['div', {class: css.join ('flex overflow-hidden vh-100', mobile ? 'flex-column' : '')}, [
         ['style', views.editorStyle],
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
         ]],
         ['div', {
            class: css.join ('bg-vdeepnavy flex flex-shrink-0 items-center pa2 sticky top-0 z-999', mobile ? '' : 'flex-column self-start vh-100'),
            style: style ({
               gap: '0.75rem',
               width: mobile ? 'auto' : '4.5rem',
            }),
         }, [
            ['a', {
               class: 'db dim',
               href: 'https://hivibey.com',
               title: 'vibey',
            }, ['img', {
               alt: 'vibey',
               class: 'bg-vmidnight br3 db',
               src: '/favicon.svg',
               style: style ({
                  height: '3rem',
                  padding: '0.5rem',
                  width: '3rem',
               }),
            }]],
            ['div', {
               class: 'br3 dim flex items-end justify-center pointer vlightblue',
               onclick: B.ev ('navigate', 'projects'),
               style: style ({
                  height: '3rem',
                  width: '3rem',
               }),
               title: 'Home',
            }, [
               ['i', {class: 'bi bi-house-fill f3 lh-solid'}],
               ['i', {
                  class: 'bi bi-tree-fill lh-solid vgreen',
                  style: style ({
                     'font-size': '1rem',
                  }),
               }],
            ]],
            B.get ('user', 'anonymous') ? '' : ['div', {
               class: 'br3 dim f3 flex items-center justify-center pointer vlightblue',
               onclick: B.ev ('navigate', 'settings'),
               style: style ({
                  height: '3rem',
                  width: '3rem',
               }),
               title: 'Settings',
            }, ['i', {class: 'bi bi-wrench-adjustable'}]],
            mobile ? '' : B.view (['recent', 'projects'], function (projects) {
               return ['div', {
                  class: 'flex flex-column mt3',
                  style: style ({
                     gap: '0.75rem',
                  }),
               }, dale.go ((projects || []).slice (0, 3), function (other) {
                  return ['div', {
                     class: 'br3 dim f5 flex fw7 items-center justify-center pointer ' + views.projectColor (other.name),
                     onclick: B.ev ('navigate', 'files/' + other.id),
                     style: style ({
                        height: '3rem',
                        width: '3rem',
                     }),
                     title: other.name,
                  }, dale.go (other.name.split (/[^a-zA-Z0-9]+/).slice (0, 3), function (word) {
                     return word.charAt (0).toUpperCase ();
                  }).join ('')];
               })];
            }),
         ]],
         ['div', {
            class: 'flex flex-auto flex-column',
            style: style ({
               'min-height': '0',
               'min-width': '0',
            }),
         }, [
            B.view ([['tiles', 'folder'], ['tiles', 'search']], function () {
               refresh ();
               return ['div', {class: 'bg-vdeepnavy flex-shrink-0 pa3'}, [
                  ['div', {
                     class: 'f5 flex fw6 items-center mb3 vlightblue',
                     style: style ({
                        gap: '0.5rem',
                        'min-width': '0',
                     }),
                  }, [
                     ['div', {
                        class: 'dim flex flex-shrink-0 items-end pointer',
                        onclick: B.ev ('navigate', 'projects'),
                        title: 'Home',
                     }, [
                        ['i', {class: 'bi bi-house-fill f3 lh-solid'}],
                        ['i', {
                           class: 'bi bi-tree-fill lh-solid vgreen',
                           style: style ({
                              'font-size': '1rem',
                           }),
                        }],
                     ]],
                     ['i', {class: 'bi bi-chevron-right f6 flex-shrink-0 vmidblue'}],
                     ['span', {
                        class: 'dim pointer truncate',
                        onclick: B.ev ('go', 'tiles', {
                           folder: '',
                           search: '',
                        }),
                        title: project || '',
                     }, project || ''],
                     dale.go (folder, function (part, index) {
                        return [
                           ['i', {class: 'bi bi-chevron-right f6 flex-shrink-0 vmidblue'}],
                           ['span', {
                              class: 'dim pointer truncate',
                              onclick: B.ev ('go', 'tiles', {
                                 folder: folder.slice (0, index + 1).join ('/'),
                                 search: '',
                              }),
                              title: part,
                           }, [['i', {class: 'bi bi-folder mr1'}], part]],
                        ];
                     }),
                  ]],
                  ['div', {
                     class: 'flex',
                     style: style ({
                        gap: '0.75rem',
                     }),
                  }, [
                     ['div', {class: 'flex-auto relative'}, [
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
                           class: 'ba bg-vdeepnavy border-box bw1 f5 fw6 outline-0 pr3 vlightblue vmidblue-border w-100',
                           id: 'search-file',
                           oninput: B.ev ('go', 'tiles', {raw: '({search: this.value})'}, true),
                           placeholder: 'Search files',
                           style: style ({
                              'border-radius': '0.75rem',
                              height: '3rem',
                              'padding-left': '2.5rem',
                           }),
                           type: 'text',
                           value: search || '',
                        }],
                     ]],
                     read ? '' : ['button', {
                        'aria-label': 'New file',
                        class: 'bg-vgreen bn f3 flex flex-shrink-0 items-center justify-center pointer vdeepnavy',
                        onclick: B.ev (['set', ['new', 'file'], ''], ['set', ['new', 'type'], 'file']),
                        style: style ({
                           'border-radius': '0.75rem',
                           height: '3rem',
                           width: '3rem',
                        }),
                        title: 'New file',
                     }, ['i', {class: 'bi bi-plus-lg'}]],
                  ]],
               ]];
            }),
            (function () {
               var grid = function () {return B.view ([['files'], ['previews'], ['tiles', 'folder'], ['tiles', 'search']], function () {
                  refresh ();
                  return ['div', {
                     class: 'flex-auto overflow-y-auto pa3',
                     style: style ({
                        'align-content': 'start',
                        display: 'grid',
                        gap: '1rem',
                        'grid-template-columns': 'repeat(' + (mobile || pane ? 1 : 2) + ', minmax(0, 1fr))',
                        'min-width': '0',
                     }),
                  }, dale.go (list ().items, function (file, index) {
                     return card (file, index);
                  })];
               })};
               if (! pane) return ['div', {
                  class: 'flex flex-auto',
                  style: style ({
                     'min-height': '0',
                  }),
               }, grid ()];
               var other = pane === 'lp' ? 'rp' : 'lp';
               var button = function (icon, label, title, onclick) {
                  return ['button', {
                     class: 'bg-transparent bn br2 f6 fw6 ml2 pointer vgray',
                     onclick: onclick,
                     style: style ({padding: '0.25rem 0.75rem'}),
                     title: title,
                     type: 'button',
                  }, [['i', {class: 'bi mr1 ' + icon}], label]];
               };
               var main = ['div', {
                  class: 'flex-shrink-0 pa3',
                  style: style ({
                     width: {fp: '100%', lp: '61.8%', rp: '38.2%'} [pane],
                  }),
               }, ['div', {class: 'h-100 relative'}, views.pane ('absolute absolute--fill overflow-auto', function () {
                  return views.filePane ({name: project, read: read}, {
                     actions: [
                        mobile ? '' : dale.go ([
                           ['lp', 'bi-arrow-bar-left', 'Left', 'Shift to the left pane'],
                           ['rp', 'bi-arrow-bar-right', 'Right', 'Shift to the right pane'],
                           ['fp', 'bi-fullscreen', 'Full', 'Show full'],
                        ], function (option) {
                           if (option [0] !== pane) return button (option [1], option [2], option [3], B.ev ('go', 'tiles', {pane: option [0]}));
                        }),
                        button ('bi-x-lg', 'Close', 'Close', B.ev ('go', 'tiles', tiles.chat ? {chat: '', file: tiles.chat, pane: other} : {file: ''})),
                     ],
                     pill: function () {return B.view ([['files'], ['tiles', 'folder'], ['tiles', 'search']], function () {
                        refresh ();
                        var listed = list ().listed, position = listed.indexOf (file);
                        return ['span', {class: 'flex items-center'}, ! listed.length ? '' : dale.go ([
                           [-1, 'bi-chevron-left', 'Previous file'],
                           [1, 'bi-chevron-right', 'Next file'],
                        ], function (option) {
                           return ['button', {
                              'aria-label': option [2],
                              class: 'bg-transparent bn br-pill pointer pv1 vnearwhite',
                              onclick: B.ev ('go', 'tiles', {file: listed [position === -1 ? (option [0] === 1 ? 0 : listed.length - 1) : (position + option [0] + listed.length) % listed.length]}),
                              title: option [2],
                              type: 'button',
                           }, ['i', {class: 'bi ' + option [1]}]];
                        })];
                     })},
                  });
               })]];
               var side = function () {return tiles.chat ? ['div', {
                  class: 'flex-shrink-0 pa3',
                  style: style ({
                     width: {lp: '61.8%', rp: '38.2%'} [other],
                  }),
               }, ['iframe', {
                  class: 'bn db h-100 w-100',
                  src: '/#/c/' + filePath (tiles.chat),
                  title: tiles.chat,
               }]] : grid ()};
               return ['div', {
                  class: 'flex flex-auto',
                  style: style ({
                     'min-height': '0',
                  }),
               }, pane === 'fp' ? main : pane === 'lp' ? [main, side ()] : [side (), main]];
            }) (),
            B.view ([['new', 'file'], ['new', 'type'], ['files'], ['upload']], function (newFile, newType, files, upload) {
               if (upload) return views.modal ({}, [
                  ['div', {
                     'aria-live': 'polite',
                     class: 'flex items-center justify-center',
                     role: 'status',
                     style: style ({gap: '1rem'}),
                  }, [
                     views.spinny (),
                     ['span', {class: 'fw6 vnearwhite'}, 'Uploaded ' + upload.done + ' of ' + upload.total],
                  ]],
               ]);
               if (newFile === undefined) return ['div'];

               var allowCreation = (function () {
                  if ((newFile || '').trim ().length === 0) return 'empty';
                  var name = newFileName (newFile, newType);
                  var conflict = dale.stop (files || [], true, function (file) {
                     return file.name === name;
                  });
                  return conflict ? 'conflict' : true;
               }) ();

               return views.modal ({onclick: B.ev (['rem', 'new', 'file'], ['rem', 'new', 'type'])}, [
                  ['div', {
                     class: 'flex items-center justify-between mb3',
                  }, [
                     ['div', {
                        class: 'flex',
                        style: style ({gap: '0.5rem'}),
                     }, [
                        ['button', {
                           class: 'bn br2 f6 fw6 ph3 pointer pv2 relative ' + (newType === 'file' ? 'bg-vgreen' : 'bg-transparent vgray'),
                           onclick: B.ev ('set', ['new', 'type'], 'file'),
                           style: newType === 'file' ? undefined : style ({
                              border: '0.0625rem solid ' + css.colors.vborderblue,
                           }),
                        }, [
                           newType === 'file' ? '' : views.tooltip ('F'),
                           ['i', {class: 'bi bi-file-text mr1'}],
                           'File',
                        ]],
                        ['button', {
                           class: 'bn br2 f6 fw6 ph3 pointer pv2 relative ' + (newType === 'chat' ? 'bg-vgreen' : 'bg-transparent vgray'),
                           onclick: B.ev ('set', ['new', 'type'], 'chat'),
                           style: newType === 'chat' ? undefined : style ({
                              border: '0.0625rem solid ' + css.colors.vborderblue,
                           }),
                        }, [
                           newType === 'chat' ? '' : views.tooltip ('I'),
                           ['i', {class: 'bi bi-chat-dots mr1'}],
                           'Chat',
                        ]],
                        ['button', {
                           class: 'bg-transparent bn br2 f6 fw6 o-40 ph3 pv2 vgray',
                           disabled: true,
                           style: style ({
                              border: '0.0625rem solid ' + css.colors.vborderblue,
                              cursor: 'not-allowed',
                           }),
                        }, [
                           ['i', {class: 'bi bi-code-square mr1'}],
                           'App',
                        ]],
                     ]],
                     ['div', {
                        class: 'flex items-center',
                        style: style ({gap: '0.5rem'}),
                     }, [
                        ['span', {class: 'f6 fw6 vmidblue'}, 'Upload'],
                        ['input', {
                           hidden: true,
                           id: 'upload-file',
                           multiple: true,
                           onchange: B.ev ('upload', 'file', {raw: 'this.files'}),
                           type: 'file',
                        }],
                        ['input', {
                           hidden: true,
                           id: 'upload-folder',
                           multiple: true,
                           onchange: B.ev ('upload', 'folder', {raw: 'this.files'}),
                           type: 'file',
                           webkitdirectory: true,
                        }],
                        ['button', {
                           class: 'bg-transparent bn br2 f6 fw6 ph3 pointer pv2 relative vgray',
                           onclick: "c ('#upload-file').click ()",
                           style: style ({
                              border: '0.0625rem solid ' + css.colors.vborderblue,
                           }),
                        }, [
                           views.tooltip ('U'),
                           ['i', {class: 'bi bi-file-text mr1'}],
                           'File',
                        ]],
                        ['button', {
                           class: 'bg-transparent bn br2 f6 fw6 ph3 pointer pv2 relative vgray',
                           onclick: "c ('#upload-folder').click ()",
                           style: style ({
                              border: '0.0625rem solid ' + css.colors.vborderblue,
                           }),
                        }, [
                           views.tooltip ('R'),
                           ['i', {class: 'bi bi-folder mr1'}],
                           'Folder',
                        ]],
                     ]],
                  ]],
                  ['div', {class: 'relative w-100'}, [
                     newType === 'chat' ? ['span', {
                        class: 'absolute f5 fw6 vmidblue',
                        style: style ({
                           'pointer-events': 'none',
                           right: '1rem',
                           top: '50%',
                           transform: 'translateY(-50%)',
                        }),
                     }, '.chat.md'] : '',
                     ['i', {
                        class: 'absolute bi bi-pencil vmidblue',
                        style: style ({
                           left: '0.875rem',
                           'pointer-events': 'none',
                           top: '50%',
                           transform: 'translateY(-50%)',
                        }),
                     }],
                     ['input', {
                        class: 'bg-vdeepnavy border-box f5 outline-0 pr3 w-100',
                        id: 'new-file-input',
                        oninput: B.ev ('set', ['new', 'file']),
                        placeholder: newType === 'chat' ? 'Name your chat' : 'Name your file',
                        style: style ({
                           border: '0.09375rem solid ' + css.rgba (css.colors.vlightblue, 0.15),
                           'border-radius': '0.75rem',
                           color: css.rgba (css.colors.vlightblue, 0.8),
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
                        true: 'Boom',
                     } [allowCreation],
                  ]],
               ]);
            }),
         ]],
         views.renameModal (),
      ]];
   });
}

var iconAndName = function (name, label) {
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

views.editorStyle = [
   ['.CodeMirror', {
      'background-color': css.colors.vnavy,
      'border-radius': '1.125rem',
      color: css.colors.vnearwhite,
      'font-family': 'Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace',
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
]

views.filePane = function (project, extras) {
   return B.view ([['file'], ['mobile']], function (file, mobile) {
      if (! file) return ['div'];

      var isChat = !! file.name.match (/\.chat\.md$/);

      // In read-only projects, markdown is always rendered.
      var mode = project.read ? 'view' : file.mode || 'edit';

      var isApp = /^APP:\d+$/.test (file.name);
      var appUrl = isApp ? window.location.protocol + '//' + file.name.slice (4) + '--' + window.location.host + '/' : undefined;
      var media = views.media (file.name);
      var isBinary = isApp || media || content instanceof Uint8Array;
      var isMd = ! isBinary && file.name.match (/\.md$/);
      var isHtml = ! isBinary && file.name.match (/\.html?$/);

      var fileHeader = ['div', {class: 'flex items-center mb2'}, [
            mobile && ! extras ? ['span', {
               class: 'f2 fw7 lh-solid mr2 pointer vnearwhite',
               onclick: B.ev ('rem', 'show', 'pane'),
            }, '‹'] : '',
            ['div', {
               class: 'bg-vhighlightblue br-pill flex items-center vnearwhite',
               style: style ({
                  gap: '0.5rem',
                  padding: '0.5rem 0.5rem 0.5rem 1.25rem',
               }),
            }, [
               ['span', {class: 'fw6 ' + views.projectColor (file.name, true)}, iconAndName (file.name)],
               file.actions ? ['button', {
                  'aria-label': 'Rename file',
                  class: 'bg-vhighlightblue bn br2 f6 fw6 ml3 pointer relative vnearwhite',
                  onclick: B.ev ('set', ['edit', 'file'], {
                     newName: file.name,
                     oldName: file.name,
                  }),
                  style: style ({
                     padding: '0.25rem 0.75rem',
                  }),
                  title: 'Rename file',
               }, [views.tooltip ('Y'), ['i', {class: 'bi bi-pencil mr1'}], 'Rename']] : '',
               file.actions ? ['button', {
                  class: 'bg-vhighlightblue bn br2 f6 fw6 ml2 pointer vnearwhite',
                  onclick: B.ev ('download', 'file'),
                  style: style ({
                     padding: '0.25rem 0.75rem',
                  }),
                  title: 'Download file',
               }, [['i', {class: 'bi bi-download mr1'}], 'Download']] : '',
               isApp ? '' : ['button', {
                  'aria-expanded': file.actions ? 'true' : 'false',
                  'aria-label': file.actions ? 'Hide file actions' : 'Show file actions',
                  class: 'bg-transparent bn br-pill pointer pv1 vnearwhite',
                  onclick: B.ev ('set', ['file', 'actions'], ! file.actions),
                  title: file.actions ? 'Hide file actions' : 'Show file actions',
                  type: 'button',
               }, ['i', {class: 'bi bi-chevron-' + (file.actions ? 'left' : 'right')}]],
               extras ? extras.pill () : '',
            ]],
            ['div', {class: 'flex items-center ml-auto'}, [
               ['a', {
                  class: 'bg-transparent br2 f6 fw6 mr2 no-underline pointer vgray',
                  href: isApp ? appUrl : '/f/' + filePath (file.name),
                  style: style ({padding: '0.25rem 0.75rem'}),
                  target: '_blank',
                  title: 'Open file directly',
               }, [['i', {class: 'bi bi-link-45deg mr1'}], 'Link']],
               ! isChat && (isMd || isHtml) && ! project.read ? ['div', {class: 'flex'}, [
                  ['span', {
                     class: 'br2 f6 fw6 mr2 pointer relative ' + (mode !== 'edit' ? 'bg-vhighlightblue vnearwhite' : 'vgray'),
                     onclick: B.ev ('set', ['file', 'mode'], 'view'),
                     style: style ({
                        padding: '0.25rem 0.75rem',
                     }),
                  }, [mode === 'edit' ? views.tooltip ('I') : '', ['i', {class: 'bi bi-eye mr1'}], 'View']],
                  ['span', {
                     class: 'br2 f6 fw6 pointer relative ' + (mode === 'edit' ? 'bg-vhighlightblue vnearwhite' : 'vgray'),
                     onclick: B.ev ('set', ['file', 'mode'], 'edit'),
                     style: style ({
                        padding: '0.25rem 0.75rem',
                     }),
                  }, [mode !== 'edit' ? views.tooltip ('I') : '', ['i', {class: 'bi bi-pencil mr1'}], 'Edit']],
               ]] : ['div'],
               isChat || (! isBinary && (! (isMd || isHtml) || mode === 'edit')) ? B.view (['search', 'content', 'query'], function (query) {
                  return ['button', {
                     class: 'bn br2 f6 fw6 ml2 pointer relative ' + (query !== undefined ? 'bg-vhighlightblue vnearwhite' : 'bg-transparent vgray'),
                     'aria-expanded': query !== undefined ? 'true' : 'false',
                     style: style ({padding: '0.25rem 0.75rem'}),
                     onclick: B.ev ('set', ['search', 'content', 'query'], query === undefined ? '' : undefined),
                     title: isChat ? 'Search messages' : 'Search text',
                     type: 'button',
                  }, [views.tooltip ('/', 'below'), ['i', {class: 'bi bi-search mr1'}], 'Search']];
               }) : '',
               extras ? extras.actions : ['button', {
                  'aria-label': file.full ? 'Exit full screen' : 'Full screen',
                  class: 'bn br2 f6 fw6 ml2 pointer relative ' + (file.full ? 'bg-vhighlightblue vnearwhite' : 'bg-transparent vgray'),
                  style: style ({padding: '0.25rem 0.75rem'}),
                  onclick: B.ev ('set', ['file', 'full'], ! file.full),
                  title: file.full ? 'Exit full screen' : 'Full screen',
                  type: 'button',
               }, [views.tooltip ('\\', 'below'), ['i', {class: 'bi bi-' + (file.full ? 'fullscreen-exit' : 'fullscreen') + ' mr1'}], 'Full']],
               (file.name === 'vibey/access.md' || file.name === 'vibey/cron.md') && ! project.read ? ['button', {
                  class: 'bg-vgreen bn br2 f6 fw6 ml2 pointer vdeepnavy',
                  onclick: B.ev ('update', 'vibey', file.name.slice (6, -3)),
                  style: style ({padding: '0.25rem 0.75rem'}),
                  title: 'Sync ' + file.name.slice (6, -3) + ' from ' + file.name,
                  type: 'button',
               }, [['i', {class: 'bi bi-arrow-repeat mr1'}], 'Update ' + file.name.slice (6, -3)]] : '',
            ]],
         ]];

      if (isChat) return ['div', {class: 'flex flex-auto flex-column'}, [
         fileHeader,
         views.chat (project.read, file.name, function () {return content}),
      ]];

      return ['div', {class: 'flex flex-auto flex-column'}, [
         fileHeader,
         media ? media :
         isApp ? ['div', {class: 'flex-auto relative'}, [
            ['iframe', {
               class: 'absolute bn h-100 left-0 top-0 w-100',
               src: appUrl,
               title: file.name,
            }],
         ]] :
         content === undefined ? ['div', {class: 'flex flex-auto items-center justify-center'}, views.spinny ()] :
         B.get ('sqlite', 'name') === file.name ? B.view ('sqlite', function (sqlite) {
            if (! sqlite) return ['div'];
            var center = function (contents) {return ['div', {class: 'flex flex-auto items-center justify-center vgray'}, contents]};
            if (sqlite.error && ! sqlite.tables) return center (sqlite.error);
            if (! sqlite.tables) return center (views.spinny ());
            if (! sqlite.tables.length) return center ('This database has no tables.');
            var button = 'bg-transparent bn br2 f6 fw6 pointer vgray';
            var field = 'ba bg-vdeepnavy border-box br2 f6 outline-0 vborderblue-border vnearwhite';
            return ['div', {class: 'flex flex-auto flex-column', style: style ({'min-height': 0})}, [
               ['div', {class: 'flex flex-wrap items-center mb2', style: style ({gap: '0.5rem'})}, [
                  ['select', {
                     class: field + ' pointer',
                     onchange: B.ev (['set', ['sqlite', 'table'], {raw: 'this.value'}], ['set', ['sqlite', 'page'], 0], ['rem', 'sqlite', 'query'], ['query', 'sqlite']),
                     style: style ({padding: '0.375rem 0.5rem'}),
                  }, dale.go (sqlite.tables, function (table) {
                     return ['option', {selected: table === sqlite.table, value: table}, table];
                  })],
                  ['input', {
                     class: field + ' flex-auto placeholder-vgray',
                     onchange: B.ev (['set', ['sqlite', 'query'], {raw: 'this.value.trim ()'}], ['query', 'sqlite']),
                     placeholder: 'SQL query',
                     style: style ({'font-family': 'monospace', 'min-width': '12rem', padding: '0.375rem 0.5rem'}),
                     type: 'text',
                     value: sqlite.query || '',
                  }],
                  ['span', {class: 'f6 vgray'}, sqlite.count + ' row' + (sqlite.count === 1 ? '' : 's')],
                  sqlite.query ? '' : ['button', {class: button, disabled: sqlite.page === 0, onclick: B.ev (['set', ['sqlite', 'page'], sqlite.page - 1], ['query', 'sqlite']), type: 'button'}, '‹'],
                  sqlite.query ? '' : ['span', {class: 'f6 vgray'}, (sqlite.page + 1) + ' / ' + sqlite.pages],
                  sqlite.query ? '' : ['button', {class: button, disabled: sqlite.page >= sqlite.pages - 1, onclick: B.ev (['set', ['sqlite', 'page'], sqlite.page + 1], ['query', 'sqlite']), type: 'button'}, '›'],
               ]],
               sqlite.error ? ['div', {class: 'f6 mb2 vred'}, sqlite.error] : '',
               ['div', {class: 'flex-auto overflow-auto'}, ['table', {class: 'f6 vgray', style: style ({'border-collapse': 'collapse'})}, [
                  ['thead', ['tr', dale.go (sqlite.columns, function (column) {
                     return ['th', {class: 'bb bg-vdeepnavy fw6 pa2 tl', style: style ({position: 'sticky', top: 0})}, column];
                  })]],
                  ['tbody', dale.go (sqlite.rows, function (row) {
                     return ['tr', dale.go (row, function (cell) {
                        return ['td', {
                           class: 'bb pa2',
                           style: style ({'max-width': '24rem', overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap'}),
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
                  ['div', {class: 'f6 mt2'}, Math.round (content.length / 1024) + ' KB'],
               ]],
            ]];
         }) () : (isHtml && mode === 'view') ? ['div', {class: 'flex-auto relative'}, [
            ['iframe', {
               class: 'absolute bg-white bn h-100 left-0 top-0 w-100',
               sandbox: 'allow-scripts',
               srcdoc: content,
               title: file.name,
            }],
         ]] : (isMd && mode === 'view') ?
            ['div', {
               class: 'flex-auto lh-copy overflow-auto vgray',
               opaque: true,
            }, ['LITERAL', localPaths (marked.parse (content || '', {breaks: true}), file.name.split ('/').slice (0, -1).join ('/'))]]
            : ['div', {
               class: 'flex-auto mt2 overflow-hidden',
               id: 'file-editor',
               opaque: true,
            }],
         ! isBinary && (! (isMd || isHtml) || mode === 'edit') ? B.view (['search', 'content', 'query'], function (query) {
            return query === undefined ? ['div'] : ['div', {class: 'flex-shrink-0 mt3 relative w-100'}, [
            views.tooltip ('/'),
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
               'aria-label': 'Search text',
               class: 'ba bg-vdeepnavy border-box bw1 f5 fw6 outline-0 pr3 vlightblue vmidblue-border w-100',
               id: 'search-text',
               oninput: B.ev ('set', ['search', 'content', 'query']),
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
            B.view (['search', 'content'], function (search) {
               search = search || {};
               return ['span', {
                  'aria-live': 'polite',
                  class: 'absolute f6 nowrap right-1 vgray',
                  style: style ({
                     'pointer-events': 'none',
                     top: '50%',
                     transform: 'translateY(-50%)',
                  }),
               }, ! search.query ? '' : search.current ? search.current + ' of ' + search.count : search.count + (search.count === 1 ? ' match' : ' matches')];
            }),
            ]];
         }) : '',
      ]];
   });
}

views.renameModal = function () {
   return B.view ([['edit', 'file'], ['files']], function (editFile, files) {
      if (! editFile) return ['div'];
      var name = (editFile.newName || '').trim ();
      var allowEdit = (function () {
         if (! name) return 'empty';
         if (name === editFile.oldName) return 'unchanged';
         if (dale.stop (files || [], true, function (file) {
            return file.name === name;
         })) return 'conflict';
         return true;
      }) ();

      return views.modal ({onclick: B.ev ('rem', 'edit', 'file')}, [
         ['div', {class: 'relative w-100'}, [
            ['i', {
               class: 'absolute bi bi-pencil vmidblue',
               style: style ({
                  left: '0.875rem',
                  'pointer-events': 'none',
                  top: '50%',
                  transform: 'translateY(-50%)',
               }),
            }],
            ['input', {
               class: 'bg-vdeepnavy border-box f5 outline-0 pr3 w-100',
               id: 'edit-file-input',
               oninput: B.ev ('set', ['edit', 'file', 'newName']),
               placeholder: 'Rename your file',
               style: style ({
                  border: '0.09375rem solid ' + css.rgba (css.colors.vlightblue, 0.15),
                  'border-radius': '0.75rem',
                  color: css.rgba (css.colors.vlightblue, 0.8),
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

views.solo = function () {
   return B.view ([['project', 'name'], ['project', 'read']], function (name, read) {
      if (name === undefined) return ['div', {class: 'flex items-center justify-center vh-100'}, views.spinny ()];
      var button = function (icon, label, title, onclick) {
         return ['button', {
            class: 'bg-transparent bn br2 f6 fw6 ml2 pointer vgray',
            onclick: onclick,
            style: style ({padding: '0.25rem 0.75rem'}),
            title: title,
            type: 'button',
         }, [['i', {class: 'bi mr1 ' + icon}], label]];
      };
      return ['div', {class: 'overflow-hidden relative vh-100'}, [
         ['style', views.editorStyle],
         views.pane ('absolute absolute--fill overflow-auto', function () {
            return views.filePane ({name: name, read: read}, {
               actions: window.parent === window ? '' : [
                  button ('bi-arrow-left-right', 'Swap', 'Swap with the other pane', "parent.B.call ('go', 'tiles', {chat: parent.B.get ('tiles', 'file'), file: parent.B.get ('tiles', 'chat')})"),
                  button ('bi-x-lg', 'Close', 'Close', "parent.B.call ('go', 'tiles', {chat: ''})"),
               ],
               pill: function () {return ''},
            });
         }),
         views.renameModal (),
      ]];
   });
}

views.inner = function () {


   var pane = views.pane;

   return B.view ([['mobile'], ['project', 'name'], ['project', 'read']], function (mobile, name, read) {
      if (name === undefined) return ['div', {
         class: 'bg-vmidnight flex flex-wrap items-center justify-center overflow-hidden vh-100',
         style: style ({gap: '2rem'}),
      }, dale.go (dale.times (80), () => views.spinny ())];

      var project = {name, read};

      return ['div', {
         class: views.projectColor (project.name) + ' border-box flex flex-column overflow-hidden vh-100',
         style: style ({
            padding: mobile ? '0' : '0.75rem 1.5rem 0 1.5rem',
         }),
      }, [
         ['style', views.editorStyle],
         // In full screen, the right pane covers the window; the left pane stays rendered underneath.
         B.view (['file', 'full'], function (full) {
            return ['style', full ? [
               ['#panes > :first-child .tooltip', {display: 'none'}],
               // Offsets match the outer container's padding, so the project color still frames the pane.
               ['#panes > :last-child', {
                  bottom: 0,
                  left: '0.5rem',
                  position: 'fixed',
                  right: '0.5rem',
                  top: '0.75rem',
               }],
            ] : []];
         }),
         // On mobile, only one pane shows at a time; both stay rendered, so switching keeps the editor and scroll positions.
         B.view (['show', 'pane'], function (pane) {
            return ['style', mobile ? [
               ['#panes > ' + (pane === 'right' ? ':first-child' : ':last-child'), {
                  display: 'none',
               }],
            ] : []];
         }),
         ['div', {
            id: 'panes',
            style: style ({
               display: 'grid',
               flex: 1,
               gap: '1.5rem',
               'grid-template-columns': mobile ? 'minmax(0, 1fr)' : 'minmax(0, 23.6fr) minmax(0, 76.4fr)',
               'grid-template-rows': 'minmax(0, 1fr)',
               'min-height': 0,
            }),
         }, [
            // Left pane
            pane ('overflow-hidden', function () {return [
               B.view (['recent', 'projects'], function (projects) {
                  return ['div', {
                     class: 'flex flex-shrink-0 mb3',
                     style: style ({
                        gap: '0.5rem',
                     }),
                  }, dale.go ([0, 1, 2], function (i) {
                     var other = (projects || []) [i];
                     return ['div', {
                        class: css.join ('br3 f5 flex fw7 items-center justify-center', other ? views.projectColor (other.name) + ' pointer' : 'b--dashed ba bw1 vborderblue-border'),
                        onclick: other ? B.ev ('navigate', 'files/' + other.id) : undefined,
                        style: style ({
                           flex: '1',
                           height: '3rem',
                        }),
                        title: other ? other.name : '',
                     }, other ? dale.go (other.name.split (/[^a-zA-Z0-9]+/).slice (0, 3), function (word) {
                        return word.charAt (0).toUpperCase ();
                     }).join ('') : ''];
                  })];
               }),
               B.view ([['project', 'size'], ['show', 'projectDetails']], function (projectSize, details) {
                  projectSize = projectSize || {};
                  return ['div', {class: views.projectColor (project.name) + ' br3 flex-shrink-0 mb3 ph3 pv2 relative'}, [
                     ['div', {class: 'flex items-center'}, [
                        ['span', {
                           class: 'f2 fw7 lh-solid mr3 pointer relative',
                           onclick: B.ev ('navigate', 'projects'),
                        }, ['‹', views.tooltip ('B', 'below')]],
                        ['span', {class: 'f4 fw7'}, project.name],
                     ]],
                     details ? ['div', {
                        class: 'flex flex-wrap items-center mb3 mt2',
                        style: style ({
                           gap: '0.5rem',
                        }),
                     }, [
                        ['button', {
                           class: 'bg-vdeepnavy bn br-pill f7 fw6 pointer vnearwhite',
                           onclick: B.ev ('download', 'project', project),
                           style: style ({
                              padding: '0.25rem 0.75rem',
                           }),
                           title: 'Download project as zip',
                           type: 'button',
                        }, [['i', {class: 'bi bi-download mr1'}], 'Download']],
                        projectSize.bytes ? ['span', {
                           class: 'fw7',
                           style: style ({
                              'font-size': '0.875rem',
                           }),
                        }, size (projectSize.bytes)] : '',
                        projectSize.history ? ['button', {
                           class: 'bg-vorange bn br-pill f7 fw6 pointer vdeepnavy',
                           onclick: B.ev ('clear', 'history'),
                           style: style ({
                              padding: '0.25rem 0.75rem',
                           }),
                           title: 'Remove all past versions of this project',
                           type: 'button',
                        }, 'Clear history (' + size (projectSize.history) + ')'] : '',
                        B.get ('user', 'anonymous') ? '' : ['span', {
                           class: 'f4 pointer relative',
                           onclick: B.ev ('navigate', 'settings'),
                           title: 'Settings',
                        }, [['i', {class: 'bi bi-wrench-adjustable'}], views.tooltip ('9', 'below')]],
                     ]] : '',
                     project.read ? '' : ['span', {
                        'aria-expanded': details ? 'true' : 'false',
                        class: 'absolute f2 fw7 lh-solid pointer',
                        onclick: B.ev ('set', ['show', 'projectDetails'], details ? undefined : true),
                        style: style ({
                           bottom: '0.5rem',
                           right: '0.75rem',
                           transform: 'rotate(' + (details ? '90' : '-90') + 'deg)',
                        }),
                        title: details ? 'Hide project details' : 'Show project details',
                     }, '‹'],
                  ]];
               }),
               project.read ? '' : ['div', {class: 'flex flex-shrink-0 mb3'}, [
                  ['button', {
                     class: 'bg-vgreen bn br2 flex-auto fw6 mr2 pointer relative vdeepnavy',
                     onclick: B.ev (['set', ['new', 'file'], ''], ['set', ['new', 'type'], 'file']),
                     style: style ({padding: '0.75rem'}),
                  }, [views.tooltip ('E', 'below'), '+ New']],
                  B.view (['file', 'name'], function (name) {
                     return ['button', {
                        'aria-label': 'Delete current file',
                        class: 'bg-vred bn br2 fw6 ' + (name ? 'ph3 pointer' : 'o-50 ph3') + ' relative vnearwhite',
                        disabled: ! name,
                        onclick: name ? B.ev ('remove', 'file', name) : undefined,
                        style: style ({
                           'padding-bottom': '0.75rem',
                           'padding-top': '0.75rem',
                        }),
                        title: 'Delete current file',
                     }, [views.tooltip ('U', 'below'), '×']];
                  }),
                  B.view (['show', 'chats'], function (chats) {
                     return ['button', {
                        'aria-pressed': chats ? 'true' : 'false',
                        class: 'bn br2 ml2 ph2 pointer ' + (chats ? 'bg-vpurple vdeepnavy' : 'bg-vhighlightblue vpurple'),
                        onclick: B.ev ('set', ['show', 'chats'], ! chats),
                        title: chats ? 'Show all files' : 'Show only chats',
                        type: 'button',
                     }, ['i', {class: 'bi bi-chat-left-dots'}]];
                  }),
               ]],
               B.view ([['recent', 'files'], ['file', 'name']], function (recent, current) {
                  var names = dale.keys (recent || {});
                  return ['div', {
                     class: 'flex flex-shrink-0 mb2',
                     style: style ({
                        gap: '0.5rem',
                     }),
                  }, [0, 1, 2].map (function (i) {
                     var name = names [i];
                     var base = (name || '').split ('/').pop ();
                     var ext = (base.match (/[^.](\.[^.]+){1,2}$/) || [''])[0].slice (1);
                     var stem = base.slice (0, base.length - ext.length);
                     return ['button', {
                        type: 'button',
                        class: css.join ('bn br3 fw7 icon-inherit relative', name ? views.projectColor (name) + ' pointer' : 'b--dashed ba bg-transparent bw1 vborderblue-border vlightblue', name && name !== current ? 'o-70' : ''),
                        disabled: ! name,
                        title: name || '',
                        onclick: name ? B.ev (['navigate', 'f/' + filePath (name)], ['set', ['show', 'pane'], 'right']) : undefined,
                        style: style ({
                           flex: '1',
                           'min-height': '3rem',
                           'min-width': 0,
                           padding: '0.5rem',
                        }),
                     }, [
                        ['span', {
                           class: 'overflow-hidden',
                           style: style ({
                              '-webkit-box-orient': 'vertical',
                              '-webkit-line-clamp': '2',
                              display: '-webkit-box',
                              'overflow-wrap': 'anywhere',
                           }),
                        }, name ? iconAndName (base, stem.length > 24 ? stem.slice (0, 12) + '…' + stem.slice (-11) : stem) : ''],
                        name ? views.tooltip (String (i + 1), 'below') : '',
                     ]];
                  })];
               }),
               B.view ([['apps'], ['files'], ['file', 'name'], ['pending', 'messages'], ['search', 'file'], ['show', 'chats'], ['show', 'files']], function (apps, files, current, pending, search, chats, expand) {
                  if (! files) return ['div', {class: 'flex-auto overflow-y-auto pa3 tc vgray'}, dale.go (dale.times (50), () => views.spinny ())];
                  if (! files.length && ! (apps || []).length) return ['div', {class: 'flex-auto overflow-y-auto pa3 tc vgray'}, 'No files yet.'];
                  expand = expand || {};
                  var shown = {};
                  var stripe = 0;
                  var visible = {};
                  var folderRow = function (prefix, open) {
                     var parts = prefix.slice (0, -1).split ('/');
                     return ['div', {
                        class: 'br1 flex fw5 items-center lh-copy pointer vnearwhite',
                        onclick: B.ev ('set', ['show', 'files', prefix], ! open),
                        style: style ({
                           'border-left': '0.1875rem solid transparent',
                           padding: '0.5rem 0.625rem',
                           'padding-left': (0.625 + parts.length - 1) + 'rem',
                        }),
                     }, [
                        ['i', {class: 'bi bi-folder mr1'}],
                        parts [parts.length - 1],
                        ['i', {class: 'bi bi-chevron-' + (open ? 'up' : 'down') + ' ml-auto'}],
                     ]];
                  };
                  var currentIndex = dale.stopNot (files, undefined, function (f, k) {
                     if (f.name === current) return k;
                  });
                  var prevIndex = currentIndex !== undefined ? (currentIndex === 0 ? files.length - 1 : currentIndex - 1) : undefined;
                  var nextIndex = currentIndex !== undefined ? (currentIndex >= files.length - 1 ? 0 : currentIndex + 1) : undefined;
                  return ['div', {class: 'flex-auto overflow-y-auto'}, [dale.go (chats ? [] : apps || [], function (port) {
                     var active = current === 'APP:' + port;
                     return ['div', {
                        class: css.join ('br1 fw5 lh-copy pointer relative vnearwhite', active ? 'bg-vhighlightblue' : '', stripe++ % 2 && ! active ? 'bg-vstripeblue' : ''),
                        id: active ? 'selected-file' : undefined,
                        onclick: B.ev (['navigate', 'f/APP:' + port], ['set', ['show', 'pane'], 'right']),
                        style: style ({
                           'border-left': '0.1875rem solid ' + (active ? css.colors.vblue : 'transparent'),
                           padding: '0.5rem 0.625rem',
                        }),
                     }, iconAndName ('APP:' + port)];
                  }), dale.fil (files, undefined, function (file, index) {
                     if (search && (search !== search.toLowerCase () ? file.name : file.name.toLowerCase ()).indexOf (search) === -1) return;
                     if (chats && ! /\.chat\.md$/.test (file.name)) return;
                     var parts = file.name.split ('/');
                     var rows = [];
                     var folders = dale.go (parts.slice (0, -1), function (part, depth) {
                        return parts.slice (0, depth + 1).join ('/') + '/';
                     });
                     var count = function (prefixes) {
                        dale.go (prefixes, function (prefix) {
                           visible [prefix] = (visible [prefix] || 0) + 1;
                        });
                     };
                     var finish = function (rows) {
                        if (! search) dale.go (folders.slice ().reverse (), function (prefix) {
                           var next = files [index + 1];
                           if (next && next.name.indexOf (prefix) === 0) return;
                           if (visible [prefix] > 5) rows.push (folderRow (prefix, true));
                        });
                        return rows;
                     };
                     var hidden = ! search && dale.stop (parts.slice (0, -1), true, function (part, depth) {
                        var prefix = parts.slice (0, depth + 1).join ('/') + '/';
                        var open = expand [prefix] !== undefined ? expand [prefix] : (current || '').indexOf (prefix) === 0;
                        if (! shown [prefix]) {
                           shown [prefix] = true;
                           count (folders.slice (0, depth));
                           rows.push (folderRow (prefix, open));
                        }
                        return ! open;
                     });
                     if (hidden) return finish (rows);
                     if (! search) count (folders);
                     var active = file.name === current;
                     var tooltip = index === prevIndex ? 'K' : index === nextIndex ? 'J' : '';
                     return finish (rows.concat ([['div', {
                        class: css.join ('br1 fw5 lh-copy pointer relative vnearwhite', active ? 'bg-vhighlightblue' : '', stripe++ % 2 && ! active ? 'bg-vstripeblue' : ''),
                        id: active ? 'selected-file' : undefined,
                        onclick: B.ev (['navigate', 'f/' + filePath (file.name)], ['set', ['show', 'pane'], 'right']),
                        style: style ({
                           'border-left': '0.1875rem solid ' + (active ? css.colors.vblue : 'transparent'),
                           padding: '0.5rem 0.625rem',
                           'padding-left': (0.625 + (search ? 0 : parts.length - 1)) + 'rem',
                        }),
                     }, [
                        tooltip ? views.tooltip (tooltip, 'right') : '',
                        ['div', {class: 'flex items-center', style: style ({gap: '0.5rem'})}, [
                           ['span', {class: views.projectColor (file.name, true)}, iconAndName (search ? file.name : parts [parts.length - 1])],
                           (pending || []).some (function (k) {return k.indexOf (file.name) !== -1;}) ? ['span', {style: style ({transform: 'scale(0.75)'})}, views.spinny ('vnearwhite')] : '',
                        ]],
                        ['div', {class: 'f7 mt1 tr vgray'}, size (file.size) + ' · ' + ago (file.mtime)],
                     ]]]));
                  })]];
               }),
               ['div', {class: 'flex-shrink-0 mt3 relative w-100'}, [
                  views.tooltip ('S', 'corner'),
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
                     class: 'ba bg-vdeepnavy border-box bw1 f5 fw6 outline-0 pr3 vlightblue vmidblue-border w-100',
                     id: 'search-file',
                     oninput: B.ev ('set', ['search', 'file']),
                     placeholder: 'Search files',
                     style: style ({
                        'border-radius': '0.75rem',
                        height: '3rem',
                        'padding-left': '2.5rem',
                     }),
                     type: 'text',
                  }],
               ]],
            ]}, []),
            // Right pane
            pane ('overflow-auto', function () {return views.filePane (project)}),
         ]],

         // File creation modal
         B.view ([['new', 'file'], ['new', 'type'], ['files'], ['upload']], function (newFile, newType, files, upload) {
            if (upload) return views.modal ({}, [
               ['div', {
                  'aria-live': 'polite',
                  class: 'flex items-center justify-center',
                  role: 'status',
                  style: style ({gap: '1rem'}),
               }, [
                  views.spinny (),
                  ['span', {class: 'fw6 vnearwhite'}, 'Uploaded ' + upload.done + ' of ' + upload.total],
               ]],
            ]);
            if (newFile === undefined) return ['div'];

            var allowCreation = (function () {
               if ((newFile || '').trim ().length === 0) return 'empty';
               var name = newFileName (newFile, newType);
               var conflict = dale.stop (files || [], true, function (file) {
                  return file.name === name;
               });
               return conflict ? 'conflict' : true;
            }) ();

            return views.modal ({onclick: B.ev (['rem', 'new', 'file'], ['rem', 'new', 'type'])}, [
               ['div', {
                  class: 'flex items-center justify-between mb3',
               }, [
                  ['div', {
                     class: 'flex',
                     style: style ({gap: '0.5rem'}),
                  }, [
                     ['button', {
                        class: 'bn br2 f6 fw6 ph3 pointer pv2 relative ' + (newType === 'file' ? 'bg-vgreen' : 'bg-transparent vgray'),
                        onclick: B.ev ('set', ['new', 'type'], 'file'),
                        style: newType === 'file' ? undefined : style ({
                           border: '0.0625rem solid ' + css.colors.vborderblue,
                        }),
                     }, [
                        newType === 'file' ? '' : views.tooltip ('F'),
                        ['i', {class: 'bi bi-file-text mr1'}],
                        'File',
                     ]],
                     ['button', {
                        class: 'bn br2 f6 fw6 ph3 pointer pv2 relative ' + (newType === 'chat' ? 'bg-vgreen' : 'bg-transparent vgray'),
                        onclick: B.ev ('set', ['new', 'type'], 'chat'),
                        style: newType === 'chat' ? undefined : style ({
                           border: '0.0625rem solid ' + css.colors.vborderblue,
                        }),
                     }, [
                        newType === 'chat' ? '' : views.tooltip ('I'),
                        ['i', {class: 'bi bi-chat-dots mr1'}],
                        'Chat',
                     ]],
                     ['button', {
                        class: 'bg-transparent bn br2 f6 fw6 o-40 ph3 pv2 vgray',
                        disabled: true,
                        style: style ({
                           border: '0.0625rem solid ' + css.colors.vborderblue,
                           cursor: 'not-allowed',
                        }),
                     }, [
                        ['i', {class: 'bi bi-code-square mr1'}],
                        'App',
                     ]],
                  ]],
                  ['div', {
                     class: 'flex items-center',
                     style: style ({gap: '0.5rem'}),
                  }, [
                     ['span', {class: 'f6 fw6 vmidblue'}, 'Upload'],
                     ['input', {
                        hidden: true,
                        id: 'upload-file',
                        multiple: true,
                        onchange: B.ev ('upload', 'file', {raw: 'this.files'}),
                        type: 'file',
                     }],
                     ['input', {
                        hidden: true,
                        id: 'upload-folder',
                        multiple: true,
                        onchange: B.ev ('upload', 'folder', {raw: 'this.files'}),
                        type: 'file',
                        webkitdirectory: true,
                     }],
                     ['button', {
                        class: 'bg-transparent bn br2 f6 fw6 ph3 pointer pv2 relative vgray',
                        onclick: "c ('#upload-file').click ()",
                        style: style ({
                           border: '0.0625rem solid ' + css.colors.vborderblue,
                        }),
                     }, [
                        views.tooltip ('U'),
                        ['i', {class: 'bi bi-file-text mr1'}],
                        'File',
                     ]],
                     ['button', {
                        class: 'bg-transparent bn br2 f6 fw6 ph3 pointer pv2 relative vgray',
                        onclick: "c ('#upload-folder').click ()",
                        style: style ({
                           border: '0.0625rem solid ' + css.colors.vborderblue,
                        }),
                     }, [
                        views.tooltip ('R'),
                        ['i', {class: 'bi bi-folder mr1'}],
                        'Folder',
                     ]],
                  ]],
               ]],
               ['div', {class: 'relative w-100'}, [
                  newType === 'chat' ? ['span', {
                     class: 'absolute f5 fw6 vmidblue',
                     style: style ({
                        'pointer-events': 'none',
                        right: '1rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                     }),
                  }, '.chat.md'] : '',
                  ['i', {
                     class: 'absolute bi bi-pencil vmidblue',
                     style: style ({
                        left: '0.875rem',
                        'pointer-events': 'none',
                        top: '50%',
                        transform: 'translateY(-50%)',
                     }),
                  }],
                  ['input', {
                     class: 'bg-vdeepnavy border-box f5 outline-0 pr3 w-100',
                     id: 'new-file-input',
                     oninput: B.ev ('set', ['new', 'file']),
                     placeholder: newType === 'chat' ? 'Name your chat' : 'Name your file',
                     style: style ({
                        border: '0.09375rem solid ' + css.rgba (css.colors.vlightblue, 0.15),
                        'border-radius': '0.75rem',
                        color: css.rgba (css.colors.vlightblue, 0.8),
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
                     true: 'Boom',
                  } [allowCreation],
               ]],
            ]);
         }),

         // File rename modal
         views.renameModal (),

      ]];
   });
}

// *** CHAT ***

views.chat = function (read, name, getContent) {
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
      var match = b.match (/^tool-call: (agent|edit|read|run|write)(?:\n|$)/);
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
      if (op === 'run') {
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
         edit: 'bi-pencil',
         read: 'bi-eye',
         run: 'bi-terminal',
         write: 'bi-file-earmark-plus',
      };
      var opColors = {
         agent: css.colors.vturquoise,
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
            }, tool.op === 'run' ? tool.command : (tool.path || '').replace (/^\/project\//, '')],
         ]],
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
         B.view ([['mobile'], ['search', 'content', 'query'], ['user', 'id'], ['content']], function (mobile, query, userId) {
            query = query || '';
            var messages = (type (getContent ()) === 'string' ? getContent () : '').split (/^əəə head [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\n/im).slice (1);
            messages = dale.fil (messages, undefined, function (message) {
               var body = message.match (/^əəə body [0-9a-f-]{36}\n/im);
               if (body && /^from systemPrompt$/m.test (message.slice (0, body.index))) return;
               return message;
            });
            var maxIndent = 4;
            var messageIndexes = {};
            var messageLevels = {};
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
               messageLevels [key] = replyTo ? Math.min ((messageLevels [replyTo [1].toLowerCase ()] || 0) + 1, maxIndent - 1) : 0;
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
               var shell = from === 'shell' || to === 'shell';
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
                     if (model.window) usageLabel = (total / model.window * 100).toFixed (1) + '% context';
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
                     return ['pre', {class: 'code f7 ma0 mw-100 overflow-x-auto pa2'}, b];
                  }
                  return ['LITERAL', localPaths (marked.parse (b, {breaks: true}), '')];
               };
               var isToolResult = shell && parseToolResult (truncatedBody || body);
               var stopButton = function () {
                  return B.view (['message', 'cancelling', messageId], function (cancelling) {
                     return ['button', {
                        'aria-label': 'Stop message ' + messageIndexes [messageId.toLowerCase ()],
                        class: 'bn br2 db f7 fw7 mt2 ph2 pointer pv1 relative vnearwhite',
                        disabled: !! cancelling,
                        onclick: B.ev ('cancel', 'message', messageId),
                        type: 'button',
                     }, cancelling ? 'Stopping...' : '■ Stop'];
                  });
               };
               // Replies indent the whole row, which also narrows the bubble.
               var indent = (messageLevels [messageId.toLowerCase ()] || 0) * (mobile ? 0.5 : 2);
               return ['div', {
                  class: 'border-box items-start mb3 mw-100 pr3 pv2 relative w-100',
                  id: 'message-' + messageId.toLowerCase (),
                  style: style ({
                     display: 'grid',
                     gap: '0.5rem',
                     'grid-template-columns': mobile ? 'max-content minmax(0, 1fr) max-content' : 'max-content minmax(0, 1fr)',
                     'margin-left': indent ? indent + 'rem' : undefined,
                     width: indent ? 'calc(100% - ' + indent + 'rem)' : undefined,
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
                     tokenLabel ? ['span', {class: 'br2 dib ph2 pv1 vlightblue'}, tokenLabel] : '',
                     usageLabel ? ['span', {class: 'br2 dib ph2 pv1 vlightblue'}, usageLabel] : '',
                     costLabel ? ['span', {
                        class: 'br2 dib ph2 pv1 vgreen',
                        title: 'Estimated API cost in USD, using configured model prices.',
                     }, costLabel] : '',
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
                        onclick: B.ev ('download', 'message', messageId),
                        title: 'Download ' + mediaName,
                        type: 'button',
                     }, [['i', {class: 'bi bi-download mr1'}], 'Save']] : ['span'],
                     /^pending 1$/m.test (head) && body.split ('\n').length > 20 ? stopButton () : '',
                  ]],
                  ['div', {
                     class: 'border-box chat-message lh-copy mw-100 vnearwhite' + (isToolResult ? '' : ' pv1') + (shell || /^ai-/.test (from) ? ' code' : ''),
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
                     class: 'br2 code dib f6 fw7 lh-solid ph2 pv1 vnearwhite',
                     style: style ({
                        'grid-column': mobile ? '3' : '2',
                        'grid-row': '3',
                        'justify-self': 'end',
                     }),
                  }, timeLabel],
               ]];
            });
            return ['div', {
               class: 'flex flex-auto flex-column',
               style: style ({'min-height': 0}),
            }, [
               ['div', {
                  class: 'flex flex-auto relative',
                  style: style ({'min-height': 0}),
               }, [
                  ['div', {
                     class: 'flex-auto messages overflow-y-auto ' + (mobile ? 'pa1' : 'pa3'),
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
               B.view (['search', 'content', 'query'], function (query) {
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
                     id: 'search-messages',
                     oninput: B.ev ('set', ['search', 'content', 'query']),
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
            class: 'flex flex-column flex-shrink-0',
            style: style ({
               'border-top': '0.1875rem solid ' + css.colors.vborderblue,
               height: '20%',
            }),
         }, [
            B.view ([['message'], ['user', 'credentials']], function (message, credentials) {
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
                     for: 'chat-to',
                  }, [views.tooltip ('D'), 'To:']],
                  ['div', {
                     class: 'chat-recipient flex-auto relative',
                     style: style ({'min-width': 0}),
                  }, [
                     ['input', {
                        autocomplete: 'off',
                        class: 'ba bg-vdeepnavy border-box br2 f5 outline-0 pa2 vborderblue-border vlightblue w-100',
                        id: 'chat-to',
                        oninput: B.ev ('set', ['message', 'to']),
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
                           onclick: B.ev ('set', ['message', 'to'], to) + ' if (editor) editor.focus ();',
                        }, to];
                     })],

                  ]],
                  ['input', {
                     hidden: true,
                     id: 'chat-attach',
                     multiple: true,
                     onchange: B.ev ('upload', 'message', {raw: 'this.files'}) + '; this.value = "";',
                     type: 'file',
                  }],
                  ['button', {
                     'aria-label': 'Send files',
                     class: 'bg-transparent bn br2 f4 flex-shrink-0 ph2 pv1 pointer vlightblue',
                     onclick: "c ('#chat-attach').click ()",
                     title: 'Send files, one message each',
                     type: 'button',
                  }, ['i', {class: 'bi bi-paperclip'}]],
                  ['button', {
                     class: 'bg-vgreen black bn br2 f5 flex-shrink-0 fw7 ph3 pv2 pointer relative',
                     onclick: B.ev ('create', 'message', message.to, name, message.body),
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
                     id: 'chat-editor',
                     opaque: true,
                  }],
               ]],
               B.view ([['message', 'to'], ['user', 'credentials']], function (recipient, credentials) {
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
   ]];
}

// *** ENTRYPOINT ***

CodeMirror.Vim.unmap ('/');

B.call ('read', 'user');
B.mount ('body', views.main);
