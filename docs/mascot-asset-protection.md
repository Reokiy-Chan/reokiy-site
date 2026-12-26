# Keep original mascot models private

Production uses pre-rendered avatar artwork. Keep original models, textures and rig metadata under the encrypted `public/mascot` directory for trusted local development. Keep `ASSETS_KEY` in Vercel build configuration for the artwork that is still public. Keep development servers private.

1. Deploy this change to every production project serving the site, including the commissions site if it has a separate project. Confirm the Vercel build passes the private model check. [Vercel deployment exclusions](https://vercel.com/docs/deployments/vercel-ignore)
2. Check each public hostname after deployment. Confirm that `/api/art`, `/mascot/serene/airi.lite.glb`, and `/mascot/serene/mats.json` return 404. Check the home page and commissions showcase to confirm the avatar artwork displays.
3. Review historical production and preview deployment URLs. Protect or remove any publicly reachable deployment built before the fix. Invalidate retained CDN responses for the old asset paths where applicable. Avoid rolling back to a build that served these files. [Vercel deployment management](https://vercel.com/docs/deployments/managing-deployments)

Files already downloaded or cached on a visitor's device cannot be recalled.
