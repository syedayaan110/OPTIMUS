# Deploying OPTIMUS

Share **[optimus-chat.vercel.app](https://optimus-chat.vercel.app/)**. Browser storage and the native clients depend on this address. Both projects use the same GitHub repository. Each can be deployed separately.

| Vercel project | What it serves | Source |
| --- | --- | --- |
| [optimus-frontend-ayaan](https://vercel.com/ayaan-hasan/optimus-frontend-ayaan) | HTML, JavaScript, styles, icons, manifest and the service worker | [public](public/) and its [static configuration](public/vercel.json) |
| [optimus-chat](https://vercel.com/ayaan-hasan/optimus-chat) | Public entry point, API functions, provider calls and the owner vault | [api](api/), server modules and [routing configuration](vercel.json) |

## How requests travel

The public site serves `/` and `/owner` through rewrites to the frontend project's HTML files. Assets use the same public origin. Opening the frontend project's root or owner shortcut directly redirects to the public site, keeping one history and one trusted owner address.

The browser calls relative `/api/*` paths. The public project handles them directly, including [versioned routes](https://optimus-chat.vercel.app/api/v1) and older client URLs. No API request needs to cross the frontend project. Keep provider keys, the owner code, vault key, storage token and quota settings in **optimus-chat** only. [Configure shared AI](README.md#enable-shared-chat-for-all-visitors) separately.

[deployment.mjs](deployment.mjs) stages each target in a fresh temporary directory. The backend includes three shared browser modules for routing, input checks and provider definitions. Only its `gateway` directory is a static output. The local launcher and the repository's top-level `backend/` workspace stay local.

## Release from a reviewed revision

Deployment is manual. A GitHub merge runs checks but does not publish these projects. Use Node.js 22 or newer and the [Vercel CLI](https://vercel.com/docs/cli) signed in to the `ayaan-hasan` team. Start at the repository root on a clean, reviewed commit. Run the following in PowerShell.

```powershell
npm ci --ignore-scripts --prefix web
npm test --prefix web
```

For an interface change, prepare and preview the static files.

```powershell
$ui = node web/deployment.mjs frontend
vercel deploy --cwd "$ui" --scope ayaan-hasan --project optimus-frontend-ayaan
```

Check `/index.html` on the preview. The frontend root is a redirect. Publish the same directory when ready.

```powershell
vercel deploy --cwd "$ui" --scope ayaan-hasan --project optimus-frontend-ayaan --prod
```

For a server change, prepare and preview the API. Its rewrites use the current production frontend.

```powershell
$api = node web/deployment.mjs backend
vercel deploy --cwd "$api" --scope ayaan-hasan --project optimus-chat
```

Verify the home page, `/owner`, `/api/v1` and `/api/shared` in the preview. Owner sign-in is restricted to the public production address. Publish the API when ready.

```powershell
vercel deploy --cwd "$api" --scope ayaan-hasan --project optimus-chat --prod
```

When an interface change needs a new API, release the backwards-compatible API first. Deploy both projects for changes to `public/intelligence.js`, `public/providers.js` or `public/live.js`. If a new asset type or route is needed, add it to the staging rules and public rewrites together. Run `node web/local.mjs` for local development.

## Verify or recover

- Open the public site in a fresh browser. Try `17 times 9`, then approve a date-specific sunrise query and inspect its sources.
- Check [shared availability](https://optimus-chat.vercel.app/api/shared). A disabled model is a valid configuration. Opening [owner settings](https://optimus-chat.vercel.app/owner) should show a locked form.
- Check the frontend project for static files only. Its direct `/api/shared` path should return 404. On the public site, an unauthenticated owner POST must be denied.
- If a release fails, restore the previous working production deployment of the affected project in Vercel. Recheck the public site and both API versions before releasing the other side.
