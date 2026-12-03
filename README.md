# Folio

Folio is a static Next.js audiobook library for the seven Vietnamese Harry Potter volumes provided with this project.

## Run locally

Use Node.js 24 and npm. From the repository workspace, run:

```powershell
cd web
npm ci
npm run dev
```

Open http://localhost:3000. If the Windows NVM shim does not find Node, prepend the installed version directory to your PowerShell PATH.

## Verify and build

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

The production build writes the site to `out/`. Serve that directory over HTTP with directory index support and configure `404.html` as the error page.

The catalog lives in `data/`. A rebuild publishes catalog changes. Progress, completion, volume, and speed are saved per browser and origin. Audio streams directly from the URLs in the catalog and depends on access to the upstream host.
