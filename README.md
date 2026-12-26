# reokiy.com

The code behind [reokiy.com](https://www.reokiy.com) and its commissions site: Next.js, three.js and a VRChat mascot who runs the place.

## The art is encrypted

The code is readable. The art (3D models, textures, animations, photos and music in `public/`, `art/` and `docs/`) is stored encrypted, because it
is not free to reuse: it belongs to Reokiy and to its respective authors, **all rights reserved**. Without the key the site still builds and runs, only
without models, photos and music.

If you see this art, these avatars or this name used by an account that is not linked from [reokiy.com](https://www.reokiy.com), it is not Reokiy.

## Run it

```bash
npm install
node tools/testenv.mjs up    # test data on http://localhost:3475, never touches a real database
node tools/testenv.mjs down
```

## With the key

```bash
# put the key in ~/.reokiy/assets.key (or in the ASSETS_KEY variable), then once per clone:
node tools/crypt.mjs install
```

After that git encrypts and decrypts by itself. `node tools/crypt.mjs check` confirms that nothing readable slipped into a commit.
In Vercel, set `ASSETS_KEY` so the build can decrypt public artwork. Original 3D models stay in local development. See the [mascot asset rollout guide](docs/mascot-asset-protection.md).

## Commission storage on Vercel

Connect an Upstash Redis database and a private Vercel Blob store to the site. Prefer an OIDC connection with the custom environment variable prefix `COMMISSIONS_BLOB`, which provides `COMMISSIONS_BLOB_STORE_ID`. An existing private store's `COMMISSIONS_BLOB_READ_WRITE_TOKEN` also works. Keep the public uploads store separate. If a private store already contains commission files, reconnect that same store so the existing files stay accessible.

See [the production deployment and upload diagnostics](docs/commission-production.md) for the required environment variables and verification steps.

Redeploy after setting the variables. Client references and admin previews are compressed before upload to fit the serverless request limit. The site checks authorization before streaming private files back.

The Discord bot runs separately from Vercel. See [the bot setup](services/bot/README.md).

## Automatic stats

Set `CRON_SECRET` on Vercel to authorize the daily stats job. The Stats panel shows the last successful reading for each configured source.

| Metric | Vercel setup |
| --- | --- |
| Discord members, Bluesky followers, Fansly followers | No key required. Fansly uses its public profile endpoint. |
| X followers | Set `X_API_BEARER_TOKEN` with access to user lookup for @Reoki14. X may charge for API reads. Set `X_POST_VIEWS_ENABLED=1` to also fetch impressions for up to 10 recent original posts. |
| VRChat hours on Steam | Set `STEAM_WEB_API_KEY` and `STEAM_ID64`. Steam game details must be visible to the API. |

Open **Admin → Stats → Connect integrations** for setup steps and missing variable names. Save the variables under **Vercel → Project → Settings → Environment Variables** for Production, redeploy, then select **Sync now** to check each source. Public stats show site visits and code redemptions over the last 30 days, alongside available Bluesky followers and Fansly post likes. Site visits appear when tracking is enabled. The separate public views total is manual. Steam hours have their own history, and a provider failure preserves the latest successful reading.
