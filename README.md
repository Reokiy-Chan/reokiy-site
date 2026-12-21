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
