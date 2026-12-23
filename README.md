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
In Vercel, set `ASSETS_KEY`; the build decrypts the art before compiling.

## Commission storage on Vercel

Connect an Upstash Redis database and a private Vercel Blob store to the site. In the Vercel project environment, set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (the existing `KV_REST_API_*` names also work), and put the private store's read/write token in `COMMISSIONS_BLOB_READ_WRITE_TOKEN`. Keep `BLOB_READ_WRITE_TOKEN` for public uploads. If a private store already contains commission files, use its token for `COMMISSIONS_BLOB_READ_WRITE_TOKEN` so the existing files stay accessible.

Redeploy after setting the variables. Client references and admin previews are compressed before upload to fit the serverless request limit. The site checks authorization before streaming private files back.

The Discord bot runs separately from Vercel. See [the bot setup](services/bot/README.md).
