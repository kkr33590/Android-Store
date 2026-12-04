
# APKVault

APKVault is an Android app discovery platform.

## Features

- Google Play URL parsing
- Android package ID extraction
- F-Droid metadata discovery
- GitHub release discovery
- Responsive dark interface

## Technology

- HTML, CSS, JavaScript
- Cloudflare Workers
- GitHub Actions

## Local development

Open the backend folder and run:

```bash
npm install
npm run dev
```

## Deployment

Configure Cloudflare API credentials in GitHub repository secrets.

Required secrets:

- CLOUDFLARE_API_TOKEN
- CLOUDFLARE_ACCOUNT_ID

Push to the main branch to deploy.

## Important

APKVault does not guarantee that every Play Store application
has an available APK release.

Only use authorized APK distribution sources.

Metadata discovery does not constitute malware or signature verification.
