# Vibey

> "Thou shalt not make a machine in the likeness of a human mind." -- Orange Catholic Bible

You already have AI. All you need now is files and a server.

## What is vibey?

1. A *place* where you can have agents, files and a server, working together. Each place is a *project*.
2. Vibey lives on the web. This has two consequences:
   A. You access it through a browser from any device with an internet connection: computer, phone, tablet.
   B. You can share your place with anyone.
3. You bring your own AI subscriptions or credentials.
4. How to use it? A fork in the road!
   A. Run it locally or in your server. Here are the [installation instructions](#installation). Vibey is fully open source.
   B. Set up a subscription to vibey cloud: 10 bucks a month, plus whatever servers you use charged at cost (25 bucks/mo total should be enough).

## How is it different from...

Claude Code/Codex:

1. Your agents are on the web and can do things on a server.
2. Markdown files are both chat and context.
3. Use different providers in the same place, even checking each other.

Replit/Lovable:

1. A project is not just an app: documents, chats.
2. You bring your own AI subscription.
3. Based on open source and open standards.

OpenClaw:

1. Already on the web.
2. Considerably more secure by default.
3. Multi-user.

Glitch/Sandstorm/Val.town:

1. Includes a full server.
2. You bring your own AI subscription.
3. Apps don't need to be ported, any code can run.

## What can I do with vibey?

1. Workflows: run processes with agents, scripts, intervals and API/email triggers.
2. Communication: interact with colleagues and agents in a shared workspace with chat and files.
3. Websites: ask an agent to create a website for you. The hosting is already included in vibey.
4. Apps: create small apps, for internal or external use.

## Installation

### Local

Requires Docker ([installation instructions here](https://docs.docker.com/engine/install)).

#1: download the latest version of vibey from the [releases page](https://github.com/altocodenl/vibey/releases).

#1 alternative: if you have git installed, you can just clone the repo:

```
git clone https://github.com/altocodenl/vibey.git
```

#2: Run it, just like that

```
docker compose up --build
```

#3: open http://localhost:5353

### Remote

You'll need:
1. A command line with rsync in your computer.
2. A Linux server that you can access through SSH, with Docker, Node and rsync installed.
3. A static IP for the server, with DNS A records for both your domain and its subdomains (`example.com` and `*.example.com`) pointing to it.
4. A reverse proxy (like Caddy or nginx) with a wildcard HTTPS certificate, forwarding to `127.0.0.1:5353` and keeping the `Host` header. (Please don't run vibey through http, it's a bad idea, especially if you set up AI credentials). This can be done for free with certbot and Let's Encrypt.
5. AWS SES credentials.

#1: in `config.4tx`, change `admin` to your email and `email from address` to an address verified in SES.

#2: change the `HOST` and `BASE_URL` variables in `deploy.sh` to that of your server and your domain, respectively.

#3: create `secret.4tx` with your AWS SES credentials:

```
email ses accessKeyId ...
          region ...
          secretAccessKey ...
```

#4: deploy with:

```
./deploy.sh prod confirm
```

#4 alternative: if you need to rebuild the containers, deploy with the command below. The script rebuilds the project image on the host; on startup, the server rebuilds it on every engine and recreates the project containers that run an outdated image.

```
./deploy.sh prod rebuild confirm
```

## How vibey does it?

0. Bring your own AI credentials. Vibey works with openai & anthropic (more to come on request).
1. Auth: a simple identity layer where you log in through login links that you get in your inbox.
2. Project: a docker container that has your files, chats and apps.
3. Engine: a virtual server on top of which you run your projects.
4. File: upload, search and see files of all kinds. Edit text files.
5. Chat: talk to AI, interact with humans and send commands to your project, all in the same place. AI makes tool calls also in the chat.
6. App: create and host apps that run in your project.
7. Publish: provide public access to files (text or media) and apps. Point a domain to a project.

### Interesting design decisions

1. The chat as a markdown file with a simple format.
2. The chat as a place that merges communication between humans, between agents, between humans and agents, and between humans/agents and computers. Also (soon), as a space for receiving/sending email.
3. A project as an unrestricted docker container.
4. Autogit + autobackup running in the background.
5. Permissions expressed as a file inside the project.
6. Projects exposed in a subdomain of the host, to achieve isolation in the browser.
7. Engines as servers that have docker installed and get calls through ssh. Project containers run with `--restart unless-stopped`, so they come back up when an engine restarts.
8. The host as a web service that is a sort of hypervisor, in that it handles all the traffic to a project, adding an auth layer.
9. Auto-login to a project if you have credentials on the host, through redirects.

## The feeling of vibey

- So that you come alive when you work with computers.
- So that your digital workspace feels as comfortable as an old shoe.
- So that your digital memory is portable and reliable, now and in five years.
- So that you are able to learn and build at the speed of thought.
- So that you love your digital workspace and can't wait to get back to it when you're away.
- So that you can finally build, plan or learn what you have been dreaming of for a while now.
- So that what you do with a computer can make the world a more meaningful place.

## Dataspace

### secret.4tx

```
backup bucket accessKeyId <accessKey>
              bucketName <bucketName>
              host <host>
              region <region>
              secretAccessKey <secretKey>
email ses accessKeyId <accessKey>
          region <region>
          secretAccessKey <secretKey>
```

### config.4tx

```
admin <adminEmail>
baseURL <url>
backup enable <0|1>
cloud <0|1>
cookie expires <expiration in seconds>
       name <cookieName>
email enable <0|1>
      from address <email>
           name <name>
port <portNumber>
redis db <number>
```

### Redis

```
accessBy:<projectId> 1 <read|write>:<userId|email|PUBLIC|token:<secret>>
                     2 <read|write>:<userId|email|PUBLIC|token:<secret>>:<prefix>
                     3 list:PUBLIC
                     ...
accessTo:<userId|email|PUBLIC|token:<secret>> 1 <verb>:<projectId>
                                              2 <verb>:<projectId>:<prefix>
                                              3 list:<projectId> // Only in accessTo:PUBLIC
                               ...
credentials:<userId> data <JSON> // {<anthropic|openai>: {account: {access, expires, refresh, ...}, apiKey: "<key>"}}
email:<email> <userId>
engine:<engineId> created <date>
                  id <id>
                  ip <ip>
                  knownHost <known_hosts lines> // from ssh-keyscan when the engine is created
                  name <name>
                  owner <userId>
                  privateKey <OpenSSH private key> // never returned by the API
                  publicKey <OpenSSH public key>
hostEmails 1 <email> // lowercased; can create projects on the host, before or after signing up
           ...
lock:commit:<projectId> <1|undefined>
     edit:<projectId>:<path> <1|undefined>
loginLink:<link> <email>
loginLinkR:<email> <loginLink> // reverse login link
owner:<userId> 1 session-h:<sessionId>
               2 session-p:<sessionId>
               3 project:<projectId>
               4 engine:<engineId>
               5 credentials:<userId>
               ...
pkce:<userId>:<provider> <JSON>
project:<projectId> created <date>
                    engine <engineId|undefined> // absent means host
                    id <id>
                    last <date>
                    name <name>
                    owner <userId>
rateLimit:<identifier> <number>
session-code:<code> hostSession <sessionId>
                    state <state>
                    subdomain <projectId>
                    user <userId>
session-h:<sessionId> csrf <csrfToken>
                      expires <date>
                      last <JSON> // {date: <date>, ip: <ip>}
                      user <userId>
session-p:<sessionId> csrf <csrfToken> // expires through the key's TTL
                      hostSession <sessionId>
                      project <projectId>
                      user <userId>
user:<id> count <integer>
          created <date>
          creator <1|undefined> // can create engines
          email <email>
          id <id>
          last <date>
          settings <JSON> // {theme: 'dark'|'light'|undefined, vi: true|false|undefined}; absent means {}
          username <username|undefined>
userCount <integer>
username:<username> <userId>
```

### vibey/access.md

This file determines who can access a project, and for what purposes.

Each line has the shape `<email|PUBLIC|token:<secret>> <read|write|list> [prefix]`, with `prefix` being optional. In the example below, Alice can read the entire project, Bob can read and write files and run commands in the `chat` folder, Eve can read and write the entire project (including `vibey/access.md`, so she can change everyone's access), and everyone (even anonymous users) can read the files in `docs`:

```
alice@example.com read
bob@example.com write chat/
eve@example.com write
PUBLIC read docs/
```

All prefixes are relative to the working directory of each project (`/project`).

Writing also enables reading. If a user can write anywhere in the project (no prefix, like Eve above), they can also run commands and calls to AI in the project.

Apps on a certain port can also be opened. Below, Alice can send GET and HEAD methods to an app at port 8000, and Bob can do the same.

```
alice@example.com read APP:8000
bob@example.com write APP:8000
```

A line without a prefix covers the whole project, apps included. A line with a file prefix never covers apps, and `APP:8000` covers only port 8000. Prefixes match literally, so `docs` also matches `docs.md` and `docs-private/`. To cover only a folder, end the prefix with `/`, as in `docs/`. Prefixes must be relative paths, without backslashes, control characters, doubled slashes or `.`/`..` segments.

`PUBLIC` lines only support `read`. By default, a public project can be read by anyone with its URL, but it doesn't show up in anyone's project list. To list it for everyone, add:

```
PUBLIC list
```

Lines starting with `project:` give other projects access to this one; see [Apps](#apps).

```
project:<projectId1> read scripts/
project:<projectId2> write
```

Lines starting with `token:` give access to any request that sends the secret in the `x-token` header. Tokens only work on project hosts and only when the request has no session. Secrets are 32 to 256 characters from `A-Z`, `a-z`, `0-9`, `_` and `-`, and are case-sensitive. Requests with a token don't need `x-csrf`, and apps never receive the `x-token` header. Request logs show `token` instead of the secret.

```
token:<secret> read docs/
token:<secret> write
```

A few things always hold, whatever the file says:

- The owner has full access.
- Anything inside `.git` requires `write` on the whole project, even to read it.
- `vibey/access.md` itself can only be read or changed by the owner and by whole-project writers, since it holds token secrets; read lines, prefixed lines and `PUBLIC` lines don't cover it.

Once the file is updated, to put the changes in effect, run this shell command in any chat of the project: `vibey access`.

### Cron

`vibey/cron.md` schedules commands inside the project's container. An optional `timezone <offset from UTC>` line (`-3`, `+5:30`) sets the timezone the selectors are written in; the container always runs in UTC and the schedule is converted to it. Every other line is `<time selector> <command>`, with the selector in double quotes when it contains spaces: a weekday (`Monday`), a day of the month (`3rd`), a time (`18:00`), an interval under a day (`5m`, `6h30m`, counted from midnight), a day plus a time or interval (`"Friday 18:00"`, `"18th 5m"`), or `start` (on container start). A day without a time runs at a fixed minute between 00:30 and 01:29, derived from the line. Each command goes through the host as a shell message, from `cron`, in `vibey/cron-YYYYMMDD.chat.md`, dated in the file's timezone; its stdout and stderr are both recorded there. If the host can't be reached or rejects the call, the container writes the failure, from `cron`, to that same chat directly. To put the changes in effect, run `vibey cron`, or press Update cron on `vibey/cron.md`; without `vibey/cron.md`, it clears the schedule. The schedule is restored whenever the project's container is recreated.

### Apps

Any TCP port listening inside a project's container is an app, served at `<port>--<subdomain>.<host>`. Usernames can't be only digits, so a leading `<digits>--` always names a port. The gatekeeper rewrites every request on an app host to `/p/<port><path>`, a public route that checks access itself; `/p/` returns 404 on every other host. App hosts use their own project session cookie, obtained through the same `/auth/project/` exchange as project hosts.

Tool calls can target another project: `tool-call: read <projectId>` (also write, edit and run; agent and client-run calls only work on the current project). The target's `vibey/access.md` must grant `project:<originId> <read|write> [prefix]`. These process grants are checked on every call. Run requires whole-project write access. Omitting the ID targets the current project. A target that isn't an existing project ID returns `Access denied`.

Shell messages can also target another project: `vibey project <projectId> <command>`. The target's `vibey/access.md` must grant `project:<originId> write`, for the whole project; otherwise, or if the target isn't an existing project ID, returns 404.

Shell messages can also start an agent in the same chat: `vibey agent <model> <body>` posts `<body>` from `shell` to `ai-<model>` and returns `{id, responseId}` with the AI response's id. An unknown model returns 400.

Syncing replaces the project's grants, removing entries no longer present. Invalid entries abort the sync. Grants for unverified recipients remain keyed by email until login verification transfers them to the user ID.

### Chat files

A `.chat.md` is a list of messages. Each one is a head and a body, both marked with the message's UUID:

```
əəə head <id>
<key> <value>
...
əəə body <id>
<body>
```

A body runs until the next `əəə head` line or the end of the file.

Head keys, one per line:

- `base64 1`: binary message; the body is base64 and goes to `all` or a message UUID. `name` gives its file name.
- `cancelled <ISO date>`: when the reply was stopped; comes with `pending 0`.
- `credential`: kind of AI credential used for the reply: `account`, `apiKey` or `test`.
- `from`: user id, `shell`, `ai-<model>`, `client` (a browser answering a `client-run` call), `systemPrompt`, `main.md`, `cron` (a cron job, or its failure to reach the host) or `token` (an access token).
- `id`: the message's UUID.
- `name`: file name of a `base64` message.
- `pending 1`: the reply is still being written.
- `reply`: chat file where the outcome gets posted back.
- `session`: Codex thread id of an AI reply; the next turn resumes that thread, sending only the new part of the prompt.
- `t`: when a sent message was written.
- `t-end`, `t-start`: when a reply finished and started.
- `to`: `all`, `shell`, `ai-<model>`, or the UUID of the message it answers.
- `tokens-cache`, `tokens-in`, `tokens-out`: AI token usage.

Body lines starting with `əəə head` or `əəə body` are escaped as `> əəə`.

### Client apps

A file ending in `.app.js` is a client app: it runs inside a pane, in the browser, without a port or a backend of its own. Its body is a function body that returns `{load, close}`. It runs in global scope, with access to `B`, `c`, `dale`, `views`, etc., and with the session of the user who runs it. `load <elementId>` gets the id of an opaque element in the pane and mounts the app there, for example with `B.mount ('#' + elementId, view)`; `load <elementId> <path>` also gets the store path for the app's state, `clientApp.<index>.state`. `close` is optional cleanup, such as clearing timers. Apps don't need to unmount or clear their state: on close, vibey forgets the gotoB views inside the element and empties it. The state stays until a different app loads in that pane, so stopping and running the app again, or a reload after its code changes, keeps it.

```
return {
   load: function (target, path) {
      B.mount ('#' + target, function () {
         return B.view (path.concat ('count'), function (count) {
            return ['button', {onclick: B.ev ('set', path.concat ('count'), (count || 0) + 1)}, 'Clicked ' + (count || 0) + ' times'];
         });
      });
   },
};
```

An `.app.js` file opens in the text editor. The Run button on the pane's rail, shown without `project.read`, starts the app; while it runs, the button reads Stop and switches back to the editor. When the file changes, for example through an agent in a chat, the pane's idle check picks up the new content and the app reloads.

Agents debug running client apps with `tool-call: client-run`, whose `command: <expression>` line is JavaScript evaluated in the browser; apps on a port are debugged with `run`, from the container. The AI run ends with the call: the server writes the tool message from `shell`, finished, with an empty `Result:`. The first client that has the chat open in a pane, without `project.read`, whose user sent the chat's last message from a person, and sees that message as the chat's last one, evaluates the expression and posts the result from `client` to the model, which starts the next run. A client that sees the call already answered, that is, no longer last, leaves it alone. There is no timeout: an unanswered call waits for a browser.

### API

`HEAD` requests are handled as `GET` requests; the response carries the same status and headers, without a body. The CSRF check applies only to `POST`, `PUT` and `DELETE` requests. Requests with `x-test: 1` return 403 unless `baseURL` is `http://localhost:5353`.

#### Public

- **Static**: `GET /`, `/assets/*`, `/cell.js`, `/client.js`, `/favicon.svg`, `/icon/icon-<180|192|512>.png` and `/manifest.json`.
- **Post error**: `POST /error`: accepts any body.
- **Project reads**: **Get project**, **Get file** and **Read message** don't require a session; requests without one are checked against `PUBLIC` grants. Like the other public routes, they skip the CSRF check.
- **Get user on a project host**: `GET /auth/user` doesn't require a session on a project host (see **Get user**).

#### Auth

Except for `GET /auth/user` and `PUT /auth/user`, all other auth routes will return a 404 in local mode. In local mode, every request acts as the user `local`, which the server creates on startup, with the username `local`, if it doesn't exist.

- **Get user**: `GET /auth/user`: returns `{admin: true|undefined, count: <integer>, creator: true|undefined, credentials: <object>, csrf: <token>, email: <email>, engines: [<engineId>, ...], id: <user id>, mode: 'cloud', settings: <object>, username: <username|undefined>}` in cloud mode and `{credentials: <object>, engines: ['host', <engineId>, ...], id: 'local', mode: 'local', settings: <object>, username: <username|undefined>}` in local mode. On a project host, `email` is omitted. `engines` lists the ids of the engines the user owns (the `engine:<id>` keys in `owner:<userId>`), sorted, preceded by `host` for the admin and for emails in `hostEmails`. `credentials` lists stored providers and credential types as presence flags (for example, `anthropic.account: true`), never credential values or tokens. `settings` defaults to `{}` and can only contain `theme` (`dark` or `light`) and `vi` (a boolean). If the user can create projects (on `host` or an owned engine) and `project:<userId>` doesn't exist, it creates their personal project before replying: named `home`, on `host` if available or else on the first engine, with a committed `main.md`. Without a session on a project host, returns `{anonymous: true, mode: 'cloud'}` if the project has a `PUBLIC` grant and the request carries a `__Host-<cookie name>-project-state` cookie; otherwise, sets that cookie, expiring in 10 minutes, and returns 403 with `{location: <url>}`, the **Project code** URL whose `returnUrl` is the root of the project host, with `optional=1` if the project has a `PUBLIC` grant. Clients navigate to `location` to open a project session. Without a session elsewhere, returns 403.
- **Update user**: `PUT /auth/user`: accepts `{settings: <object>|undefined, username: <string>|undefined}`, at least one of them. `settings` is an object with an optional `theme` (`dark` or `light`; absent means the system theme) and an optional `vi` (a boolean), and replaces the settings object; omitting a key clears it (undefined), since JSON cannot represent an explicit `undefined`. `username` is lowercased and NFC-normalized, with a minimum length of 3 UTF-16 units. Allows Unicode letters, combining marks, numbers and single internal dashes; must start with a letter or number, cannot have a combining mark after a dash, and cannot be a UUID. `public` and `vibey-host` are reserved and return 409. Whitespace and mixing ASCII letters with non-ASCII characters are rejected; ASCII numbers and dashes can accompany non-ASCII names. Setting a new username releases the previous one. Returns `{settings, username}` with whichever was sent, using the normalized username. Rejects missing fields, unknown keys, invalid types and invalid usernames with 400, and a username owned by another user with 409; on any rejection nothing is changed. Available in local mode; cloud mode requires a valid session and CSRF token. This endpoint stores the settings only; it does not change editor bindings.
- **Login**: `POST /auth/login`: expects `{email: <email>}`. Returns 403 if rate limited. Creates a user for that email if it doesn't exist yet, with a username generated from the email: the local part (`hello@example.com` → `hello`), then local part plus domain without its TLD (`hello-example`), then that with `-1`, `-2`… until one is free. Candidates are lowercased, characters other than ASCII letters and digits become single dashes, and leading/trailing dashes are removed. Empty candidates become `user`; short candidates are padded with trailing ones to 3 characters (`a` → `a11`, `ab` → `ab1`). UUID candidates get `-1` appended. Reserved usernames (`public`, `vibey-host`) are skipped. Sends a login link by email. With `x-test: 1`, returns `{loginLink}`.
- **Verify login link**: `GET /auth/verify/<loginLink>`: Returns 403 if link not found. Returns the same than what `GET /auth/user` does, and sets a session cookie.
- **Get project code**: `GET /auth/project/<subdomain>?returnUrl=<url>&state=<state>[&optional=1]`: `<subdomain>` must be 1–63 lowercase letters, digits or dashes, and the origin of `returnUrl` must be its project host (`<subdomain>.<host>`). Returns 400 for an invalid subdomain or `returnUrl`, or a missing `state`. Without a session, redirects to `returnUrl` if `optional` is set, otherwise to `/#/login/<this path, URI-encoded>`. Otherwise, redirects to `returnUrl` with a single-use `sessionCode` that is bound to the host session, the subdomain and `state`, and expires in 60 seconds. It doesn't check access to the project: the project session only says who the user is, and the project routes decide what they can see.
- **List sessions**: `GET /auth/list`: returns a list of sessions with `{expired: <boolean>, last: {date: <date>, ip: <ip>}}`.
- **Logout**: `POST /auth/logout`: deletes the current session and the project sessions it issued, and clears the cookie.
- **Delete account**: `POST /auth/delete`: deletes the user and all their resources (sessions, projects). Clears the cookie.

#### Project (host)

- **Request subscription**: `POST /subscription/request`: expects `{type: 'full'|'byoe'}` and emails the admin with the request. Returns 400 for any other body. In local mode, this route returns a 404.
- **Create project**: `POST /project`: expects `{name: <name>, engine: <engineId|undefined>}`. Names must contain 2–500 UTF-16 units, and must stay encodable in readable subdomains: a name can't be a UUID (in any case), contain `/` or `?`, have two spaces in a row, or have a space next to a dash; these return 400. In cloud mode, returns 403 if `engine` is absent or `host` and the user is neither the admin nor in `hostEmails`: only they can create projects on the host. Test requests (`x-test: 1`) skip this check. Returns 404 if `engine` is not owned by the user, 409 if an owned or shared project other than the caller's personal project already has that name, comparing lowercased names. Stored names retain their case. Returns `{id: <projectId>, subdomain: <subdomain>|undefined}`.
- **Update project**: `PUT /project`: expects `{id: <id>, name: <name>}`. Names follow the same rules as in **Create project**; breaking them returns 400. Existing projects keep a name that breaks these rules until renamed. Returns 404 if the project is missing or not owned by the caller, 403 if it is the caller's personal project, 409 if another owned or shared project other than the caller's personal project has the new name, comparing lowercased names. Stored names retain their case; case-only renames are allowed.
- **Delete project**: `DELETE /project/<projectId>`: requires ownership. Returns 404 if the project is missing or inaccessible, 403 if it is shared with the caller but not owned by them.

#### Engine (host)

- **Create engine**: `POST /engine`: expects `{ip: <IPv4|IPv6>, name: <name>}`. Names must contain 1–500 UTF-16 units. Returns 400 for an invalid body or IP. In cloud mode, returns 403 unless the user is the admin or has `creator` set. Generates an ed25519 key pair with `ssh-keygen` and stores both keys in the engine. Trusts the engine's host keys on first use: reads them with `ssh-keyscan` and stores them as `knownHost`, which every later ssh connection to the engine requires (`StrictHostKeyChecking=yes`). Returns 400 if the engine doesn't answer over ssh. Returns `{id: <engineId>, publicKey: <OpenSSH public key>}`; add the public key to the engine's `authorized_keys`.
- **List engines**: `GET /engines`: returns the engines owned by the user, without `privateKey`.
- **Update engine**: `PUT /engine`: expects `{id: <id>, name: <name>}`, with the same name rules as **Create engine**. Only the name can change. Returns 404 if the engine is missing or not owned by the caller.
- **Delete engine**: `DELETE /engine/<engineId>`: returns 404 if the engine is missing or not owned by the caller, 409 if any of the caller's projects run on it.

#### Project (subdomain)

Project routes (**Get project**, **Get recent projects**, **Get file**, **Write file**, **Edit file**, **Run command**, **Read message** and **Send message**) are served on the project host, `<subdomain>.<host>`, and act on that project. `<subdomain>` is either the project id or `<username>--<encoded name>`, where the name is lowercased, each dash is written as `--` and each space as `-` (so `x-y z` under `alice` is `alice--x--y-z`). An unknown subdomain resolves to no project, so its project routes return 404. On the main host, project routes return 404; on a project host, every route other than the project routes, the static routes and `GET /auth/user` returns 404. On the caller's own personal project, the home routes are also served: `GET /engines`, `POST /project`, `PUT /project`, `DELETE /project/:id` and `POST /subscription/request`.

Two subdomains are pseudo projects, with no container behind them:
- `public`: anyone can open it. Its tiles are the projects with `PUBLIC read` and `PUBLIC list` grants.
- `<username>` (or the user id, if the username isn't a valid subdomain): the user's personal project. If `project:<userId>` exists, it resolves to that project, which is a normal one; **Get user** creates it for users who can create projects. Otherwise it is a pseudo project, visible only to that user, whose tiles are their owned and shared projects plus the listed public ones.

On a pseudo project, every route other than the static routes, `GET /auth/user`, `GET /project` and, for its own user, the home routes returns 403. On a personal project's user id subdomain, the readable redirect goes to `<username>`.

File reads and message reads require read access to their path, which `PUBLIC` grants give to every caller. File writes, edits and messages require write access to their path. Shell commands and messages addressed to shell or AI additionally require whole-project write access. Denied access returns 404.

- **Readable redirect**: on a project id subdomain whose readable subdomain is valid (2–56 characters, starting and ending with a letter or digit), `GET /` redirects to the same URL on the readable subdomain if the caller owns the project or has any read or write grant on it, and `GET /f/<path>` redirects there after its access check.
- **Open project session**: any request on a project host with a `sessionCode` query parameter exchanges it: returns 403 if the code is missing or expired, or if its subdomain or the `__Host-<cookie name>-project-state` cookie doesn't match. Otherwise, creates a project session for that project, sets the `__Host-<cookie name>-project` cookie, clears the state cookie and redirects to the same path without `sessionCode`, with `Referrer-Policy: no-referrer`. A project session is valid only for its project and only while the host session that issued it is valid.

- **Get project**: `GET /project`: returns `{apps: [<port>], files: [{name: <relativePath>, size: <bytes>, mtime: <milliseconds since Unix epoch>}], project: {access: [<grant>]|undefined, id: <projectId>, name: <name>, ownerId: <userId>, subdomain: <subdomain>|undefined}, projects: [<project>]|undefined}`. `apps` lists the container's listening TCP ports that answer HTTP, in ascending order, limited to those covered by the caller's whole-project or `APP:<port>` grants. `files` is sorted by name, excludes `.git` contents and invalid paths, and includes only files covered by the caller's read or write grants (including `PUBLIC` ones), or all valid files for the owner. It excludes `vibey/access.md` unless the caller is the owner or has a whole-project write grant. `access` is omitted for the owner; otherwise, it lists the caller's grants on the project as `<read|write>[:<prefix>]`. `subdomain` is the request's subdomain when it isn't the project id. Each entry in `projects` the caller owns or has a read or write grant on carries `preview`: up to 8 top-level entries, folders ending in `/`, and `previewCount`, the total number of top-level entries. For the owner and whole-project grants it lists the project's top level, without `.git`, and is omitted if listing fails; for folder-limited grants it holds the first segment of each granted folder, sorted. `APP:<port>` grants don't count. Returns 404 if the project is missing or the caller has no read or write grant on it, and 500 if listing fails.
  On a pseudo project, returns `{apps: [], files: [], project: {id: <public|userId>, pseudo: true}, projects}`, and 404 to anyone but its user on a personal one. `projects` is set on pseudo projects and on the caller's own personal project. It holds owned and shared projects, plus every project with `PUBLIC read` and `PUBLIC list` grants (`public: true` on each of these, owned and shared ones included), without the caller's personal project, most recently active (`last`) first. On `public`, it holds only the listed ones. Each has `ownerUsername`, `read: true` when the caller has no write access, and `subdomain` when `<ownerUsername>[--<encoded name>]` is a valid subdomain.
- **Get recent projects**: `GET /project/recent`: returns `[{id: <projectId>, name: <name>}]`: up to three projects owned by the user, other than the current one, most recently active (`last`) first. Returns 403 without a session.
- **Get file**: `GET /f/<path>`: serves a file from `/project` through `docker.read`, with its MIME type or `application/octet-stream`, except `.md` files, which are rendered to HTML with a Download link unless `?raw=1` is set. Responses carry `Cache-Control: private, no-cache`, `nosniff` and `Access-Control-Allow-Origin: *`. Browsers don't let pages read `*` responses to requests sent with cookies, so other origins, including sandboxed pages, can only read files that `PUBLIC` can read. HTML and SVG files also get `Content-Security-Policy: sandbox` with scripts, forms, modals, popups that escape the sandbox, and downloads allowed, but not `allow-same-origin`: they run on an opaque origin, so their scripts can't use the viewer's session or read the project API. `localStorage` and cookies are unavailable, and their requests to the project host, including `fetch`, go out without cookies, so in projects without a `PUBLIC` grant they get the login redirect. Uses `cicek.cache` for ETags and 304 responses. `.mp4` files are streamed with support for byte ranges, with their own CSP (`default-src 'none'; media-src 'self'`). Symlinks are followed. Returns 400 for invalid paths and 500 for other read errors. Without access, requests without a session set a `__Host-<cookie name>-project-state` cookie that expires in 10 minutes and redirect to **Project code**, with this URL as `returnUrl`; requests with a session get 404. A 404, for a denied or missing file, returns the not-found page as HTML: a question mark drawn with spinnies and a `Take me to safety` link to the main host, which opens the user's home.
- **App**: `<any method> /p/<port><path>`, reached only through an app host's rewrite: forwards the request to `http://127.0.0.1:<port><path>` inside the container through `curl`, keeping method, query, headers and body, without the project session and state cookies, `x-csrf` and `x-token`, and adding `x-forwarded-proto`. `GET` requires read access to `APP:<port>`; other methods require write access. On a project id app host whose readable app subdomain is at most 63 characters, redirects there first. Without access, `GET` requests without a session set a `__Host-<cookie name>-project-state` cookie and redirect to **Project code**, like **Get file**; other denied requests get 404. The body is forwarded byte for byte: on app hosts, cicek doesn't read or parse it, so multipart uploads, forms and binary bodies arrive unchanged. Returns 502 when nothing listens on the port or the request fails. Responses are buffered and passed through without `Connection`, `Keep-Alive` and `Transfer-Encoding`.
- **Write file**: `POST /project/write`: expects `{path: <path>, content: <string>}` or a multipart field `path` and a single file in the `file` field. Writes content to the file. If operation concludes with a non-zero code, returns 400 instead of 200.
- **Edit file**: `POST /project/edit`: expects `{path: <path>, oldText: <string>, newText: <string>}`. Replaces `oldText` with `newText` in the file. `oldText` must match exactly once, except for the reserved value `'[EOF]'`, which appends `newText` to the end of the file. Returns 400 if `oldText` is absent, matches multiple times, or the edit otherwise fails. If operation concludes with a non-zero code, returns 400 instead of 200.
- **Run command**: `POST /project/run`: expects `{command: <string>, read: <boolean|undefined>}`. Runs the command inside the project's container. Requires whole-project write access even when `read` is true. The `read` flag only prevents updating the project's `last` timestamp and committing. The special commands `vibey access` and `vibey cron` sync sharing grants and the cron schedule. Returns 200 with the command's `code`, `stdout` and `stderr`, even if it fails.
- **Send message**: `POST /project/message`: expects `{file: <fileName>, base64: <boolean|undefined>, name: <fileName|undefined>, body: <text|base64>, from: <sender|undefined>, reply: <fileName|undefined>, to: <all|shell|ai-<model>|messageUUID>}`. The sender is `from` when given, taken at face value, otherwise the user ID. `reply` requires `from` and adds a `reply <fileName>` line; when the AI run for that message finishes, the result goes back to `reply`: in the same chat, `All agents finished.` is posted from `shell` to `from` once no other run started by `from` with `reply` is pending; in another chat, the final message is posted from the AI to `from`. `from` and `reply` must be single lines. Appends a message with server-generated UUID, timestamp and sender, creating the file and parent folders if needed. Rejects complete header/body marker lines in `body`. With `base64`, `body` must be valid base64, `to` must be `all` or a message UUID (files go to people, not to the shell or AI), and the head gets a `base64 1` line; `name` (only allowed with `base64`, no slashes or newlines) adds a `name <fileName>` line. Absent headers are omitted, not left as blank lines. AI messages require the provider's account or API key credentials (API key only for models that require one); otherwise, returns 400. Expired account tokens are refreshed first; if refreshing fails, the error is appended as the response. Before each AI run, the system prompt (once per chat) and `main.md` (when changed since its last copy) are appended to the chat. When building AI prompts, the body of each `base64 1` message is replaced with `[BASE64 FILE: N BYTES OMITTED]`, and other bodies over 10000 characters keep only their first and last 5000. If the chat has a message whose trimmed body is exactly `fresh`, the prompt starts at the last such message: it keeps the system prompt, the last `main.md` message before it, and that message and everything after it, preceded by a note telling the AI that earlier messages are omitted and that it can search the chat file for them. AI responses carry `credential <account|apiKey>` and `tokens-in`, `tokens-cache` and `tokens-out` head lines. An AI run stops after 50 responses, or after a `client-run` tool call, whose result comes later as a new message from the browser. With `x-test: 1`, the AI is replaced by a fake that outputs `word0` to `word999`; if the message body starts with a `fake-output:` line, the first response is the rest of the body instead, so tests can script tool calls. Returns `{id: <messageUUID>, responseId: <messageUUID>}` for shell and AI messages, otherwise `{id: <messageUUID>}`; 400 if validation or persistence fails. During AI runs, each response or tool message is appended before the previous one is marked finished, so a pending chain never appears finished between steps.
- **Read message**: `GET /project/message/<messageUUID>/<path>`: returns `{message: <text>, next: [<messageUUID>, ...]}`: the message including its head and body markers, and the ids of the messages after it, in file order. Clients use `next` to append new messages without rereading the whole file. Returns 404 if access is denied, the file is missing, or the message is not found, and 500 for other read errors.

#### Credentials

- **Start PKCE**: `POST /credentials/:provider/start`: starts the OAuth PKCE flow for `:provider` (`anthropic` or `openai`). Returns a URL to open in the browser.
- **Complete PKCE**: `POST /credentials/:provider/complete`: expects `{code: <string>}`. Exchanges the authorization code for tokens and stores the account credential.
- **Add API key**: `POST /credentials/:provider/apiKey`: expects `{key: <string>}`. Stores the API key for the provider.
- **Remove credential**: `DELETE /credentials/:provider/:name`: removes a single credential type (`:name` is `account` or `apiKey`) for the given provider.

#### Admin

- **Run server tests**: `GET /test`. This is a `GET` so that it can be triggered from the browser. Returns the result of running the server test suite.
- **Get client tests**: `GET /test.js`.
- **Cleanup after tests**: `POST /test/cleanup`. Used to run after the client tests.

### Responders

#### Native

- `hashchange`: calls `read hash` whenever the URL hash changes.
- `beforeunload`: while `upload` is set or `fileEdits` has edits not yet saved, asks the browser to confirm leaving the page, on refresh, close or leaving the project.
- `DOMContentLoaded`, `resize`: sets `mobile` to true when the screen is narrower than tachyons' `-ns` breakpoint (30em), and removes it otherwise. Skips the update when the value is unchanged. The 403 reset and `logout` preserve `mobile`.
- `keydown`, `keyup`, `blur`: forwarded to `B.call` so responders can react to keyboard state (e.g. detecting the Command key).
- `visibilitychange`: when the tab regains focus and the user is logged in or a login link has been requested, reads `GET /auth/user`. For a logged-in user, sets `user.credentials`, so that credentials added in settings show up in the chat. When a login link has been requested and the user logged in via the link, opens `returnTo` if set; otherwise sets user state, navigates home and shows a welcome snackbar.
- `window.onerror`: reports client errors to the server via `report error`. Ignores ResizeObserver errors.
- `message`: sets the height of a live html block (an `iframe[data-live]`) to the `vibeyHeight` its frame posts. Ignores other messages, and messages from other frames.

#### General

- `keydown *`: tracks the Command key and handles the global test shortcut:
  - Command+Shift+L: calls `test all` if the logged in user is admin (matches Command plus uppercase `L`).
  - Meta: sets `key.command` to true, showing keyboard shortcut tooltips.
  - Command+B: in settings, calls `go back`.
- `keyup|blur *`: clears `key.command` when Meta is released or the window loses focus.
- `test *`: sets `test` to `{enabled: true}`. Loads the client side test suite (`test.js`) only if the logged in user is admin.
- `navigate <targetPath>`: reads and optionally updates the hash. `home` opens `#/f` on the user's personal subdomain, or on `public` when logged out. On a project host, `login` and `settings` open the main host. Code navigates to projects as `files/<projectId>[/<filename>]`, which loads the project's subdomain of the main host (from `list.projects`, or the project id), at `#/f`, or `#/f/#lp/<filename>` with the file in the left pane, from either host. If the current hash doesn't match the target path, it sets the hash. If the existing hash matches the target, it calls `read hash`.
- `go back`: calls `history.back ()` if there is a referrer, otherwise navigates home.
- `go list <changes> [replace]`: builds the list view hash from the current folder, search and panes, overridden by `changes` (`folder`, `search`, `0`, `1`; a pane is `{name, full}`, or undefined to close its file), and sets it. A pane's file is added to its pile, right after the file it replaces, unless already there. Closing removes the shown file from the pile and shows the one before it (or after, if it was first); the pane empties with its pile. With `replace`, replaces the history entry instead. Calls `read hash` when the hash doesn't change.
- `open file <name>`: opens a chat in the right pane and anything else in the left one, through `go list`, adding it to that pane's pile. It stays full if its pane is full, and a full pane on the other side goes back to its side. Clears `opening`, so the right pane shows again.
- `read hash`: handles `verify/<loginLink>` and checks that the requested view is reachable by the user. On a project host (when the page's host differs from its `base-host` meta tag), the only view is `list`, at `f[/<folder>][/#s/<query>][/#<l|r><p|f|h>/<filename>]...`, and other hashes navigate to `f`; on the main host, hashes other than `login`, `settings` and `verify` navigate home. `login/<path>`, with a path under `/auth/project/`, opens the path if logged in; otherwise stores it at `returnTo` and navigates to login. Anonymous users navigating to `settings` go to login. In the list view, sets or removes `search.list.folder` and `search.list.query`, sets `piles` from the `#l…` and `#r…` segments in order, chats in the right pile and anything else in the left one, and sets `files.0` (left pane) and `files.1` (right pane) from them, where `p` shows the file in its pane, `f` shows it full and `h` keeps it in the pile without showing it. A pile with no shown file shows its last one. The full pane takes the focus; otherwise a newly opened file does, then the file that had it. Each pane whose file changed has its `content` cleared and is read through `read file`. It keeps edit mode (`files.<index>.mode` set to `edit`) when its new file came from the other pane in edit mode, or, for a file new to the panes, when the pane was in edit mode. Calls `read project` if `list.items` isn't loaded. In the settings view, calls `read engines`.
- `stop propagation`: a helper to stop the bubbling up of an event (like a click).
- `snackbar <type> [message] [keep]`: shows a notification with type (`ok`, `warning`, `error`, or `yellow`, which shows spinnies). Auto-clears after 4 seconds unless `keep` is set. `snackbar clear` dismisses it immediately.
- `get|post|put|delete <path> [body] [callback]`: makes an AJAX request. Puts the CSRF header in `post`, `put` and `delete` requests if the CSRF token is available. Adds `x-test: 1` when `test` is truthy. On 403 from a non-auth path, resets user state and redirects to login. Reports errors to the server.

#### Auth

- `report error <error>`: posts an error to the server via `POST /error`.
- `read user`: if the hash contains a verification link, calls `read hash` directly. Otherwise, fetches user information from `GET /auth/user`. On 403 with a `location`, navigates to it, keeping the hash, to open a project session; other non-403 errors show a snackbar. Otherwise, sets `user` to the response body, or to `{anonymous: true, mode: 'cloud'}` on 403, and calls `read hash`.
- `login <email>`: trims and lowercases the email, then sends a login link via `POST /auth/login`. On success, sets `user.loginLinkRequested` and, when `test` is truthy, stores the returned link at `test.loginLink`.
- `keydown *`: in the login view, Enter calls `login` when the `#login` button is enabled; Escape navigates home.
- `verify <loginLink>`: verifies the login link via `GET /auth/verify/<loginLink>`. On success, opens `returnTo` if set; otherwise stores the user info, navigates home and shows a welcome snackbar. On error, shows a snackbar and navigates to login.
- `logout`: logs out via `POST /auth/logout`. Resets user state to anonymous and navigates to login.
- `update user <body>`: sends `body` (`{settings: <object>}` and/or `{username: <string>}`) through `PUT /auth/user`. On success, sets each key of the response under `user` (e.g. `user.settings`, `user.username`), showing an `ok` snackbar (`Username changed to <username>`) when the username differs from the current one; on failure, keeps the current values and shows the server's error (such as an invalid or taken username) in a snackbar, or `Could not update user`. When `body` includes `username`, clears `edit.username` on success. At the top of the settings view, the pencil button next to the username opens an inline form that calls it with `{username}` on submit; the System/Light/Dark buttons in the Theme section below it and the `vi mode` checkbox below the engines call it with the complete settings object as `{settings}`; the buttons set or clear `settings.theme`. The main view renders its colors and styles from `user.settings.theme`, or from the system's `prefers-color-scheme` when it is absent, and redraws when it changes.
- `change user.settings`: updates both panes' editor key maps without recreating them. Uses Vim bindings when `user.settings.vi` is true and not on mobile, otherwise default bindings. With Vim bindings, also syncs vim's unnamed register with the system clipboard.

#### Credentials

- `start pkce <provider>`: opens the provider's login page in a new tab and sets `pkce.account.provider` to receive the code.
- `complete pkce <provider> <code>`: exchanges the authorization code for tokens via `POST /credentials/:provider/complete`. On success, clears `pkce` and reloads user.
- `save apiKey <provider> <key>`: saves the API key via `POST /credentials/:provider/apiKey`. On success, clears `pkce` and reloads user.
- `remove credential <provider> <name>`: asks for confirmation, then removes the credential via `DELETE /credentials/:provider/:name`. On success, reloads user.

#### Engines

- `read engines`: gets the user's engines via `GET /engines`, sorted by name, and sets them in `engines`.
- `create engine`: creates an engine using the trimmed values at `new.engine.name` and `new.engine.ip` via `POST /engine`. Shows a snackbar while the server reaches the engine. On success, clears `new.engine`, reloads engines and reloads user, so that `user.engines` includes the new engine; on failure, shows the server's error (such as an unreachable engine) in a snackbar.
- `edit engine <id> <name>`: ignores blank names, otherwise renames the engine via `PUT /engine`. On success, shows a snackbar and reloads engines.
- `delete engine <id> <name>`: asks for confirmation, then deletes the engine via `DELETE /engine/<id>`. On success, reloads engines and user; on failure, shows the server's error (such as projects still running on the engine) in a snackbar.

#### Projects

- `request subscription <full|byoe>`: requests a subscription via `POST /subscription/request` with `{type}`. Ignores requests outside cloud mode or when `user.subscriptionRequest` is already set. Sets `user.subscriptionRequest` to `pending` while sending and `sent` on success, showing a snackbar confirming admin review. On error, clears the request state to allow retrying and shows an error snackbar.
- `keydown *`: handles the project modals while in the list view:
  - Command+D: in the creation modal, generates a random name.
  - Command+E: in the creation modal, creates the project when the button is enabled.
  - Enter: creates the project when the creation button is enabled, or renames it when `#rename-project` is enabled.
  - Escape: closes the creation, rename and subscription modals.
- `read clientExtension`: runs only for projects the user owns, so shared and public projects' code never runs in another user's session. Otherwise checks `list.items` for root-level `extend-client.js`. If present and the list view is still showing, sets `extendClient`, reads the script via `GET /f/extend-client.js`, and evaluates it in global scope with access to `B`, `views`, etc. Skips loading when `extendClient` is already set and ignores responses if the marker is cleared or the view has changed. Loading and evaluation errors show a snackbar. Only use trusted project code: extensions run with full app privileges. Refresh the page to activate extension changes. Logout clears the marker but does not undo already-running extension code.
- `create project`: creates a new project using the trimmed name at `new.project.name` and the engine at `new.project.engine` via `POST /project`. Shows a snackbar while creating. On success, clears the creation modal and opens `#/f/#lp/main.md` on the project's subdomain.
- `change new.project`: when `new.project` is set, focuses the new project name input field. Runs at low priority so the DOM is ready.
- `start project`: opens the creation modal (sets `new.project` to `{engine: <first of user.engines>}`) when `user.engines` is non-empty: in local mode, for the admin, for users in `hostEmails` and for users who own an engine. The modal shows an engine picker when there is more than one engine, labeled with engine names from `engines` (`host` and engines not yet loaded show their id), and calls `read engines` to load them. Otherwise, users with `creator` set get an error snackbar and go to settings to create an engine; everyone else gets `show.subscribe`, which opens the subscription modal.
- `edit project`: renames a project using the values at `edit.project` via `PUT /project`. On success, calls `read project` and shows a snackbar.
- `remove project <project>`: asks for confirmation, then deletes the project via `DELETE /project/<id>`. On success, calls `read project` and shows a snackbar.
- `download project <project>`: zips `/project` through `POST /project/run` with `read: true` and downloads it as `vibey-backup-<timestamp>-<name>.zip`. Shows a `yellow` snackbar while preparing.

#### Files

Responders that take an `index` act on that pane: 0 is the left pane, 1 is the right pane.

- `keydown *`: handles shortcuts while in the list view, for the focused pane; returns without handling them while a project modal is open.
  - In the chat recipient input: Escape blurs it, Enter picks the only or exactly matching option, and ArrowUp/ArrowDown move through the options.
  - Command+/: opens content search, or focuses and selects its input when open but unfocused; closes it when the input has focus.
  - Enter/Shift+Enter in text search: selects the next/previous match, wrapping around.
  - Escape in text search: clears the query and highlights, and returns focus to the editor at its cursor.
  - Command+D: when the chat recipient input is present, focuses it and selects its text.
  - Command+Enter: when the chat editor is present, calls `create message` with the pane, recipient and draft body (the same action as Boom).
  - Enter: creates a file when the creation button is enabled, or renames the file when `#edit-file` is enabled.
  - Command+B/Command+H: navigates home.
  - Command+\: toggles the pane full.
  - Command+0: closes the pane.
  - Command+9: clicks the pane's position button (full → left → right → full).
  - Command+1 to Command+8: clicks the first eight tiles of the grid, when shown.
  - Escape: shows the full pane next to the other one again when its editor doesn't have focus; closes the creation or rename modal.
  - Command+S: outside creation, focuses search.
  - Command+O: outside creation, scrolls up by chat message when the chat is visible.
  - Command+I: outside creation, scrolls down by chat message when the chat is visible, otherwise toggles `files.<index>.mode` between `view` and `edit`; in creation, selects chat type.
  - Command+E: opens file creation with the chat type selected; in the creation modal, creates when enabled. The Add button, the Add button below Close in each pane and the dashed + tiles (at the end of the grid, and at its start when the tiles don't fit on one screen) open it the same way, or start a project from a pseudo project.
  - Command+M: outside creation, focuses the pane's editor, or blurs it when it has focus.
  - Command+U: outside creation, deletes the pane's file; in creation, opens file upload.
  - Command+J/Command+K: outside creation, when the pane shows an image, opens the next/previous file in the focused pane, the same as the arrows in its pill.
  - Command+Y: outside creation, opens rename if the pane has a file and rename is not already open.
  - Command+F: in creation, selects file type.
  - Command+R: in creation, opens folder upload.
  - Command+X: closes the creation modal.
- `change list.items`: calls `read hash`. Runs at low priority so the DOM is ready.
- `change new.file`: focuses the new file name input when the creation modal opens. Runs at low priority.
- `change edit.file`: focuses the rename input when the rename modal opens. Runs at low priority.
- `read project`: sets `list.items` to `[]` if unset, to avoid concurrent calls. Lists readable project files through `GET /project` and sets `list.items` with each file's name, size and modification time, plus `apps`, `list.projects`, `project.id`, `project.pseudo`, `project.name` (`public`, or the username, on pseudo projects), `project.ownerId` and `project.read` (set on pseudo projects, and unless the caller owns the project or has a write grant). After a successful listing, also runs `du -sk /project` through `POST /project/run` with `read: true`, converting KiB to bytes in `project.size.bytes`. This measures disk usage including `.git`; `views.inner` displays it as a `size: <size>` pill beside the project title, using the same `size()` formatter as file sizes. The same command then estimates what `clear history` would free: it commits the worktree into a temporary repository (via `GIT_DIR`/`GIT_WORK_TREE`, leaving `/project/.git` untouched), runs `git gc` on it, and prints the difference between both `.git` sizes in bytes, stored (floored at 0) in `project.size.history`. When nonzero, `views.inner` shows a `clear history (<size>)` pill after the project size. Failed or denied size requests are silently ignored; command execution requires whole-project write access, and it is skipped when `project.read` is set. Then calls `read clientExtension` and, when logged in and not on a pseudo project, `read recentProjects`.
- `change list|view`: in the list view, loads a preview of each file in `list.items` into `list.previews.<name>`: `null` while loading, `false` for audio, video, PDFs and binaries, `''` on error, and otherwise the text: the last 3000 characters for chats, the whole file for HTML and the first 3000 characters for the rest. Skips images and files that already have a preview.
- `read recentProjects`: gets up to three other projects through `GET /project/recent` and sets them in `recent.projects`. They appear above the project title, except on mobile, as boxes with the project's color and the initials of its first three words, which navigate to `files/<projectId>`; empty slots are shown as dashed boxes. Errors are ignored.
- `read file <index>`: clears the pane's `content` and `sqlite` and emits `change files.<index>.content`. If `fileEdits` contains pending edits for the pane's file, returns without fetching potentially stale server content; the edit queue resumes the read when that file's edits finish, provided it is still in the pane and `content` is undefined. For apps, images (`avif`, `bmp`, `gif`, `jpg`, `jpeg`, `png`, `webp`), audio and video (`m4a`, `mov`, `mp3`, `mp4`, `ogg`, `wav`, `webm`) and PDFs (case-insensitive), returns without fetching content; the view loads them directly through `GET /f/<path>`. Images show a snackbar on load failure; PDFs provide a download fallback. For other files, fetches through the same GET endpoint with `?raw=1` as bytes, decodes them as text only if they contain no null bytes and are valid UTF-8, otherwise retains a `Uint8Array`, and emits `change files.<index>.content`. If the bytes start with the SQLite header, sets `sqlite.<index>` to `{name, page: 0}` and calls `query sqlite`. For text chats, if the recipient is blank, restores the latest human message's recipient when it is `shell` or an `ai-<model>` the user has credentials for, otherwise uses `all`, and scrolls to the bottom. Ignores responses if the pane's file has changed.
- `query sqlite <index>`: loads sql.js from `assets/sql.js/dist/` on first use, opens the pane's `content` as a database, reads the tables and either runs `sqlite.<index>.query` and keeps its last result set, or reads up to 100 rows of `sqlite.<index>.table` (default: the first) at `sqlite.<index>.page`, closes the database and replaces `sqlite.<index>` with the result. Blobs become `[BLOB <n> bytes]`. Ignores the result if `sqlite.<index>.name` changed while sql.js loaded.
- `edit file <index> <newContent>`: compares the pane's `content` with the full editor text using an internal chunking function. Splits into lines while preserving line endings, uses `B.diff` to group contiguous additions/deletions, and expands each chunk with unchanged lines above/below until its `oldText` is unique. Each chunk's context accounts for preceding chunks. A shared sentinel works around gotoB dropping leading additions during backtracking; remove it once gotoB uses `x > 0 || D > 0` instead of `x > 0`. A diff timeout overwrites the whole file instead. Appends chunks with the captured filename and pane to `fileEdits` and immediately advances `content` to the editor text. An initially empty queue starts a recursive, callback-driven drain, keeping the in-flight entry at the head and sending one request at a time through `POST /project/edit`; no timers or separate saving flag. Empty originals and originals exactly `[EOF]` use unconditional `POST /project/write` entries instead. The queue survives file navigation. On failure, logs the error and removes all queued edits for the failed file, retaining other files' edits. If that file is still in its pane and loaded in the file editor, a native confirmation offers overwriting with its current editor text or discarding edits and loading the server version. Otherwise, shows an error snackbar and rereads the failed file only if it is still in its pane. Successful requests remove the head and continue draining; deferred reads resume when their file has no remaining edits.
- `write file <name> <content> [new]`: saves through `POST /project/write`. On success, updates the file's size and modification time in `list.items`. For a new file, opens it through `open file` and refreshes the list; otherwise, updates the `content` of any pane showing it.
- `create file`: when `new.upload` holds files picked through Upload file or Upload folder, uploads them through `upload file` into the folder named at `new.file` (the project root when empty) and closes the creation modal; the button then reads `Upload <n> files` and needs no name. Otherwise, creates an empty file from the trimmed name at `new.file`, adding `.md` when it has no extension, or `.chat.md` (unless already present) when `new.type` is `chat`. Temporarily adds it to `list.items` and closes the creation modal. The successful write triggers the list refresh. The modal checks for a name conflict against this same final path, so creating never overwrites an existing file or chat.
- `clear history`: asks for confirmation, including `project.size.history` as the space freed when known, then replaces the project's git history with a single commit through `POST /project/run` with `read: true`: deletes `/project/.git`, reinitializes it on `main` with the `vibey` user, commits all files as `Fresh start` and runs `git gc`. Files are unchanged; past versions, and when they were made, are gone for everyone with access. On success, subtracts `project.size.history` from `project.size.bytes` and clears `project.size.history` (hiding the pill), and shows a snackbar. Triggered by the eraser button next to Download, shown on desktop.
- `remove file <name>`: asks for confirmation, then deletes the file through `POST /project/run`. Refreshes the list and closes any pane showing it.
- `remove folder <folder>`: asks for confirmation, then deletes the folder and its files through `POST /project/run`. Refreshes the list and closes any pane showing a file inside it. Triggered by the trash icon on the folder's tile, shown without `project.read`.
- `rename file <oldName> <newName>`: validates the new relative path, creates destination folders and moves the file without overwriting an existing destination through `POST /project/run`. Removes the old folder if left empty. On success, closes the rename modal, temporarily adds the new name to `list.items`, refreshes the list and points any pane showing the old name to the new one.
- `download file <index>`: downloads the pane's file through `GET /f/<path>?raw=1`, with the path URI-encoded. Uses a temporary anchor with the file's basename as its download name; does not require loaded content.
- `upload file|folder <files> [options]`: queues a file or folder's files in `upload` as one batch, preserving relative paths, and calls `upload next`. Files whose path and size match an entry in `list.items` are skipped as already uploaded. `options.prefix` writes each file as prefix + file name instead; `options.cb` is called with the written names by index (undefined for failed or cancelled files; skipped files count as written) instead of refreshing the list and opening the file.
- `upload next`: uploads queued files through `POST /project/write`, two at a time, sending file content as multipart without base64 encoding; calls itself after each upload. When a batch finishes, shows a failure summary on failures, a summary of cancelled files on cancellations, and otherwise a snackbar with the uploaded and already uploaded counts. Then calls `options.cb`, or refreshes the list and opens the file through `open file` for a successful single-file batch. When the whole queue finishes, removes `upload`. While uploading, the file grid starts with a tile listing each queued file and its status, with a Cancel button that calls `upload cancel`.
- `upload cancel`: marks every queued or uploading file in `upload` as `cancelled`, aborting the uploads in flight, and calls `upload next`.
- `change project|files`: recreates the CodeMirror editor of each pane whose editor container is present. Runs at low priority, only in the list view; ignores `project.size`, and skips a pane whose editor is still on the page when only the other pane changed. Enables Vim bindings when `user.settings.vi` is true and not on mobile, line wrapping and JavaScript/Python/Markdown modes. File editors (`#file-editor-<n>`) show line numbers, restore the cursor and scroll position stored at `editor.position.<project name>.<file>` (opening at the top when there is none) and store them silently on every cursor move and scroll; they are read-only while `content` is undefined or `project.read` is set, and loaded editor changes call `edit file` with the pane and full editor text. Chat editors (`#chat-editor-<n>`) disable `Cmd-D`, place the cursor at the end of the draft and update `messages.<index>.body`. Focusing an editor sets `files.<index>.focus` and clears the other pane's. Calls `highlight content` after editor setup and file edits.
- `change project|files`: runs the client app of each pane. Runs at low priority, after rendering. A pane whose `#client-app-<n>` element and `content` match those of its running app is left alone. Otherwise, closes the running app: calls its `close`, ignoring errors, forgets the gotoB views inside its element, even when the element is no longer on the page, and empties it, keeping only `name` and `state` in `clientApp.<index>`. If `#client-app-<n>` is present, evaluates `content` as a function body, keeps the result in `clientApp.<index>`, along with the previous `state` if the pane's file is the same app, and calls its `load` with the element's id and the state path `clientApp.<index>.state`. Evaluation and load errors show a snackbar.
- `change search.content.<index>.query`: calls `highlight content`. In a text editor, calls `find content` from the start of the selection, so typing jumps to the first match at or after the cursor. In a chat, opening the search stores the message at the top of the viewport in `search.content.<index>.message`; after rendering, scrolls to the first matching message at or after it (or the last match), and highlights matches inside the messages through the CSS Custom Highlight API (`chat-search-<index>`). When search opens in the list view, focuses and selects the input after rendering.
- `change view`: calls `highlight content` for both panes at low priority, after rendering.
- `highlight content <index>`: highlights literal, case-insensitive matches for `search.content.<index>.query`, sets `search.content.<index>.count` and resets `search.content.<index>.current` to 0. Clears both integers when the query is empty or the pane has no text editor.
- `find content <index> <backwards>`: selects, outlines and scrolls to the next/previous match, wrapping at either end. Sets the 1-based `search.content.<index>.current` without moving focus from search.

#### Chat

- `cancel message <index> <id>`: replaces `pending 1` in the message header with `cancelled <ISO timestamp>` and `pending 0` through `POST /project/edit`. Sets `messages.<index>.cancelling.<id>` while saving and clears it afterward. On success, rereads the pane's chat; on failure, shows a snackbar. The server checks for cancellation every 100ms while an AI, shell message or run tool process is active and kills its process group when cancelled.
- `scroll chat <index> <direction>`: scrolls the pane's chat by message, up for negative values and down otherwise. Aligns a partially visible message before advancing to the adjacent one.
- `scroll message <id>`: smoothly scrolls the message with that lowercased UUID to the top of the chat, if it is rendered.
- `change content|files|view`: for each pane showing a loaded chat, sets `pending.<index>.messages` to the `file/messageId` keys of its messages with `pending 1` in their headers. Clears the list for other panes.
- `change pending.<index>.messages`: starts a 100ms polling interval for each new key and clears intervals for keys no longer pending. Calls `GET /project/message/<messageId>/<file>`, skipping ticks while a request or its follow-up appends are in flight. Checks file and interval before replacing only that message in the pane's `content`, then emits `change content`. Fetches each id in `next` that is not yet in `content` through the same endpoint and appends it in order, so new pending messages start their own polling. When the updated message is no longer pending or prints its exit code, refreshes the file list; does not write to the server or recreate the draft editor directly. When nothing is pending, polls the pane's file every two seconds: chats reread their last message and append any ids in `next`; other text files, and chats with no messages yet, are reread through `GET /f/<path>?raw=1` and, when no local edits are pending, the changed lines are applied to the open file editor.
- `change content|files` (priority `1001`): before views redraw, stores in `messages.<index>.atBottom` (via `mset`, without a change event) whether `#messages-<n>` is within 50px of its bottom, and in `scrollTop.<index>` the name and scroll position of the pane's rendered file (`#file-view-<n>`). Measuring before rendering keeps large appends, such as tool-call messages, from breaking the stick-to-bottom behaviour.
- `change content|files` (priority `-1001`): after rendering, scrolls each `#messages-<n>` to its `scrollHeight` if `messages.<index>.atBottom` is set, and restores the scroll position of `#file-view-<n>` if it still shows the same file, so updates to a file keep its place.
- `change content|files`: answers a `client-run` tool call in each pane's chat, including one already waiting when the chat loads. Ignored with `project.read`, and unless the chat's last message from a person (not `ai-*`, `client`, `cron`, `main.md`, `shell`, `systemPrompt` or `token`) is from the current user, so another user's agent can't run code with this user's session. If the chat's last message is a finished `client-run` tool message from `shell` with an empty result, and this client hasn't already started on it, evaluates its command as an expression, waits for it if it's a promise, and posts the value as JSON (or `Error: <message>`) through `POST /project/message`, from `client`, to the AI model that made the call. Then rereads the chat if the pane still shows it.
- `create message <index> <to> <body>`: posts to the pane's chat through `POST /project/message`, trimming the recipient and defaulting it to `all` when blank. Ignores blank messages. Reads the body from the chat editor when present, to include text still being composed on mobile, unless the body is `fresh`. The eraser button on the rail of chat panes (shown without `project.read`) calls it with `all` and `fresh`, so AI runs after it only see the system prompt, the latest `main.md` and the messages from `fresh` on. Shows a warning snackbar instead of posting to an AI model without credentials. On success, if the pane still shows the chat, clears the draft if unchanged and refreshes the file list and chat. Preserves the draft on failure.
- `download message <index> <id>`: downloads the file in a `base64 1` message of the pane's chat, triggered by the Save button under the message number. Decodes the single-line body into a Blob and downloads it through a temporary anchor named after the message's `name` header (`file` if absent). Ignores messages without the `base64 1` header.
- `upload message <index> <files>`: sends files picked with the paperclip button next to Boom to the pane's chat. Writes them through `upload file` with the prefix `<chat>-` (e.g. `chat/party.md-X.png`, overwriting any existing file), then posts one message per uploaded file, in the order picked and each after the previous one: a markdown link to the file (`[X.png](<chat/party.md-X.png>)`), which the chat renders inline. Messages go to the recipient if it is a message UUID, otherwise to `all`, so the shell or AI don't get one run per file. A failed post stops the remaining ones with a snackbar. Then refreshes the file list and rereads the chat if the pane still shows it.
- `update vibey <index> <access|cron>`: posts `vibey access` to `shell` in `vibey/access.chat.md`, or `vibey cron` in `vibey/cron-YYYYMMDD.chat.md` (dated in the timezone of the pane's `vibey/cron.md`), through `POST /project/message`, triggered by the Update access and Update cron buttons at the top right of `vibey/access.md` and `vibey/cron.md` (shown without `project.read`). On success, adds the chat to `list.items` if missing, opens it through `open file` and refreshes the file list; on failure, shows a snackbar.

### Client state

For performance purposes, we use three globals outside of the store. `content` and `editor` are arrays with up to two entries, one per pane: the first is the left pane, the second is the right pane.

```
clientRuns <messageUUID> true // client-run tool messages this client has started answering
content 1 <string|Uint8Array|undefined> // Text, binary data (or undefined while loading/waiting for pending edits)
        2 ...
editor 1 <CodeMirror instance>
       2 ...
```

#### Store

Entries indexed by pane (`bottom`, `clientApp`, `files`, `messages`, `pending`, `piles`, `scrollTop`, `search content`, `show actions`, `sqlite`) follow `content`: the first entry is the left pane, the second is the right pane. Either pane can be shown full.

```
apps <array of ports> // Listening ports the caller can access, shown as `APP:<port>` entries above the files
bottom 1 <integer|undefined> // Number of the chat's last message whose top is on screen, set on scroll; shown as MM/NN messages next to the chat's name
       2 ...
clientApp 1 app <{load, close}|undefined> // undefined if evaluation failed
            element <DOM element> // The `#client-app-<n>` element the app is mounted in
            name <filename> // Kept, with `state`, after the app stops
            source <string> // The content the app was evaluated from
            state ... // The app's own state, under the path passed to `load`; kept until a different app loads in the pane
          2 ...
edit engine <engineId>
     file newName "<new name>"
          oldName "<original name>"
     project id <id>
             name "<project name>"
     username <true|undefined>
editor position <project name> <filename> ch <integer>
                                          left <integer> // Horizontal scroll in pixels
                                          line <integer>
                                          top <integer> // Vertical scroll in pixels
engines 1 created <date>
          id <engineId>
          ip <IP>
          knownHost <known_hosts lines>
          name "<engine name>"
          owner <userId>
          publicKey <OpenSSH public key>
        ...
extendClient <true|undefined>
fileEdits 1 content <string|undefined> // Set with `overwrite`
            file <filename>
            index <0|1> // Pane the edit was made in
            newText <string|undefined>
            oldText <string|undefined>
            overwrite <true|undefined> // Writes `content` as the whole file instead of replacing `oldText` with `newText`
          ...
files 1 focus <true|undefined> // Set on the pane with focus only
        full <true|undefined> // Set on the pane shown full only; the other pane is hidden
        mode <edit|run|view> // `run` shows a client app running instead of its code
        name "..." // `APP:<port>` when an app is open
      2 ...
flipped <true|undefined> // On mobile, with a file and a chat open, the card that holds them shows the chat
key command <true|undefined>
list items 1 mtime <integer> // Modification time in milliseconds since Unix epoch
             name "<filename>"
             size <integer> // File size in bytes
           ...
     previews <filename> <text|null|false|''> // Card text in the file grid: null while loading, false for binary or media files, '' if the fetch failed; images have no entry
     projects <array of projects> // Tiles from `GET /project`, on pseudo projects and the user's personal project
messages 1 atBottom <false|true>
           body <text|undefined>
           cancelling <messageId> <true|undefined>
           to <all|shell|ai|ai-<model>|messageUUID>
         2 ...
mobile <true|undefined>
new engine ip "<IP>"
           name "<engine name>"
    file "<file name>"
    project engine "<engineId>" // Defaults to the first of `user.engines`
            name "<project name>"
    type "chat|file"
    upload <array of files|undefined> // Picked through Upload file or Upload folder, uploaded by `create file`
opening <true|undefined> // Set by the Open button on a pane's rail; the right column shows the file list until a file is opened
pkce account confirm <provider|undefined>
             loading <provider|undefined>
             provider <provider|undefined>
     apiKey <provider|undefined>
     code "<string>"
pending 1 messages <array of "file/messageId">
          idle <timeout ID|undefined> // Checks for new messages while nothing is pending
          requests <map of "file/messageId" to interval ID>
        2 ...
piles 1 <array of filenames> // Files open in the pane, in order; `files.<index>.name` is the one shown, Prev and Next on the rail cycle through them
      2 ...
project id <projectId|public|userId>
        name "<project name>"
        ownerId <userId>
        pseudo <public|userId|undefined>
        read <true|undefined>
        size bytes <integer>
             history <integer> // Bytes that `clear history` would free
recent projects <array of {id, name}> // Up to three other owned projects, most recently active first
returnTo "</auth/project/... path>" // Set from `#/login/<path>`; opened instead of home once the user logs in
scrollTop 1 <{name, top}|undefined> // Scroll position of the pane's rendered file, saved before a redraw and restored after it
          2 ...
search content 1 count <integer>
                 current <integer>
                 query <text|undefined>
               2 ...
       list folder "<path>|undefined" // Current folder; undefined at the root
            query <text|undefined>
show actions 1 <true|undefined> // Set by the chevron next to a chat's name; shows the chat's right column with all its options instead of only the close button
             2 ...
     chats <true|undefined> // Set by the chat button next to the file actions; the file list shows only `.chat.md` files and hides apps
     message <filename> <messageId> <true|undefined>
     subscribe <true|undefined> // Subscription modal, opened by `start project` for users who can't create projects
snackbar message <message>
         timeout "<JS timeout to clear the snackbar>"
         type "<ok|warning|error|yellow>"
sqlite 1 columns <array of names> // Set while an SQLite file is open in the pane
         count <integer>
         error <message|undefined>
         name <filename>
         page <integer> // 0-based, 100 rows per page
         pages <integer>
         query <string|undefined>
         rows <array of arrays>
         table <name>
         tables <array of table and view names|undefined> // undefined while loading
       2 ...
test enabled <true|undefined>
     loginLink
upload <array of {batch, controller, file, name, status: cancelled|done|failed|queued|skipped|uploading}|undefined> // Upload queue; `batch` holds the uploading call's `entries`, `options` and `finished`; `controller` aborts an upload in flight
user admin <true|undefined>
     anonymous <true|undefined>
     subscriptionRequest <pending|sent|undefined>
     credentials anthropic account <true|undefined>
                           apiKey <true|undefined>
                 openai account <true|undefined>
                        apiKey <true|undefined>
     creator <true|undefined> // Can create engines
     csrf "<CSRF token>"
     email "<email>" // Entered in the login form; set from the server once logged in
     engines <array of engineIds> // `host` first for the admin, for users in `hostEmails` and in local mode
     id <userId>
     loginLinkRequested <true|undefined>
     mode <local|cloud>
     settings vi <boolean|undefined>
     username <username|undefined>
view <login|verify|list|settings>
```

## License

Vibey is written by [Altocode](https://altocode.nl) and released into the public domain.
