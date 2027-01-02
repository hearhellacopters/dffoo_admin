# Opera Omnia admin panel

The React admin panel of the `dffoo_server` emulator: Vite 6, React 19, one WebSocket to the
server's admin port. The production build is what the server serves from `web/adminPanel`.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Dev server on `http://127.0.0.1:9000`, talking to the real game server (below) |
| `npm run build` | Production build into `dist/` |
| `npm run lint` | `eslint .` |
| `npm run preview` | Serves `dist/` locally |

## Dev mode against the real server

There is no mock server. In dev the panel's socket goes to the admin panel of a running
`dffoo_server` instead of the page's own host:

1. Copy `.env.example` to `.env` and set `VITE_ADMIN_HOST` to the server's admin address
   (default `127.0.0.1:8080`, the server's fallback `ADMIN_PORT`).
2. Start the server with the admin panel enabled.
3. Open the real admin URL once in the same browser, `http://127.0.0.1:8080/adminPanel`,
   and log in. That sets the `admin_token` cookie the socket is authenticated with.
4. `npm start`. The page opens on `http://127.0.0.1:9000` and its socket connects to
   `ws://127.0.0.1:8080/` with that cookie.

The cookie is `SameSite=Strict`, so the dev page and the admin URL must share a host name:
log in on `127.0.0.1`, not `localhost`, when `VITE_ADMIN_HOST` is `127.0.0.1:8080`. The
admin panel binds `127.0.0.1` only.

## Build and deploy

`npm run build` writes `dist/index.html` and `dist/static/{js,css,img}` (hashed bundles).
Copy `dist/index.html` and the whole `dist/static` folder into
`dffoo_server/web/adminPanel/`, deleting the old `static` folder there first so stale hashed
bundles do not pile up. The icon files and `favicon.ico` in `web/adminPanel` stay as they are.

## Layout

```
src/services/socket.js      the WebSocket: request / reply by id, log and job pushes, job state cache
src/services/socket.js.d.ts the message contract (what the server sends and expects)
src/App.jsx                 routes
src/Home.jsx                status, update check
src/Settings.jsx            .env editor
src/Clients.jsx             game client download links off the gateway's clients.json (the server reads it, the browser downloads)
src/Assets.jsx              asset package install / uninstall
src/Patches.jsx             patch install / uninstall, download links, markdown descriptions
src/Players.jsx             players of GL and JP (one card each, their devices under them, marked by version), unlink, device switch, reset secret (running version only)
src/components/Page.jsx     the top of every page (title, Refresh) and its General Info list
src/components/             layout, header, sidebar, live console log, Markdown (marked + DOMPurify)
```

The server runs one job at a time (an asset or patch install or uninstall). It pushes
`jobState` once per connection and broadcasts `jobProgress` / `jobComplete` to every client,
so a reload or a second tab keeps following a running job.
