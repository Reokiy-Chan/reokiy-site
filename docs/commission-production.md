# Commission production setup and upload diagnostics

The commission upload route stores image bytes in private Vercel Blob storage and tracks the file, customer and order in Upstash Redis. Both services must be available to the production deployment. Commission images are served through authenticated application routes.

## Required Vercel configuration

In the Vercel project, open **Storage** and connect the existing Upstash Redis database and the private Blob store containing commission images. Avoid creating a replacement for a store that already holds customer files.

1. Make sure the Redis connection includes **Production**. Under **Settings → Environment Variables**, verify one complete pair is present:
   - `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
   - `KV_REST_API_URL` and `KV_REST_API_TOKEN`
2. Open the **private** Blob store's project connection. Select the Production environment and set its custom environment variable prefix to `COMMISSIONS_BLOB`. The current SDK uses `COMMISSIONS_BLOB_STORE_ID` together with the automatically supplied `VERCEL_OIDC_TOKEN`.
3. If the private store uses a legacy static read/write token, configure its token as `COMMISSIONS_BLOB_READ_WRITE_TOKEN`. When migrating an existing store to OIDC, keep the old token valid until the new deployment has been tested. The separate public upload store may continue to use `BLOB_READ_WRITE_TOKEN`.
4. Open **Deployments** and redeploy after changing variables or storage connections. Verify that the deployment is assigned to the commissions domain.

Store credentials belong in the Vercel project environment. Keep them out of source control and browser-side `NEXT_PUBLIC_*` variables.

Vercel documentation: [Private Blob storage](https://vercel.com/docs/vercel-blob/private-storage), [server uploads](https://vercel.com/docs/vercel-blob/server-upload), [Blob authentication](https://vercel.com/docs/vercel-blob/using-blob-sdk#authentication).

## Automatic build-time storage test

Vercel runs `npm run check:commission-storage` before its Next.js build. The check acquires a unique Redis reference lock, uploads a tiny synthetic PNG through the same private file-storage code as the order upload, reads the metadata and file bytes back, and deletes the test data. Search the **build logs** for `[commission storage build check]`. A failed production check stops the deployment and identifies the failing stage. Preview deployments with no storage configured report a skip; connected previews are tested. The check does not need customer files or a customer account.

If the check fails, follow the configuration steps above and redeploy. A successful build validates the build environment's storage permissions. Runtime requests still require the Vercel OIDC request identity (or the configured private read/write token).

## Verification after deployment

1. Sign in to the website as an administrator with root access. Open `/api/admin/env-check` on the same live domain. Verify the Redis URL/token and `Private commission Blob credentials` entries report `set: true`. This confirms credential presence. It takes a real upload to verify the permissions.
2. Sign in as a test customer, start a commission and add a small PNG or JPEG reference. Confirm it appears in the form. Open the associated order in the admin and verify the image is accessible there.
3. If the upload fails, open the Vercel project **Logs**, select the production deployment, and filter for `/api/c/refs` or `[commission reference upload]`. Copy the error message and HTTP status from the failed request, leaving out credential values.

| Result | What to check |
| --- | --- |
| 503, storage requires persistent Upstash Redis | Connect Redis and verify a matching URL/token pair in Production. |
| 503, private Blob credentials or OIDC unavailable | Connect a private Blob store using `COMMISSIONS_BLOB` or set the correct private store token. Redeploy. |
| 503, Blob access mismatch / forbidden | Verify the connected store is private and the deployment is authorized to access it. |
| 503, Redis or Blob service error | Use the provider error in Vercel Logs to identify expired credentials, quota, or service availability. |
| 413, payload too large | Try a smaller image. The browser compresses large references to remain below Vercel's request limit. |
| 400, invalid image | Use a real JPEG, PNG or WebP under 4 MB after compression. |

## Firefox console messages

- The age cookie now uses the matching Reokiy domain family, including `commissions.reokiy.s7lver.xyz`. The 30-minute acceptance can survive navigation and reloads.
- The report-only CSP includes the narrow `wasm-unsafe-eval` permission for the mascot's WebAssembly. A report-only policy without a reporting destination produces a console notice. A reporting service would need to be configured separately if remote CSP reports are wanted.
- The initial WebGL capability probe intentionally releases its temporary graphics context. The unsupported parallel-shader extension, preload timing and missing WebAssembly source-map messages are Firefox diagnostics. If the mascot itself disappears, check Firefox's hardware acceleration and WebGL status.

The commission image upload failure must be diagnosed using the production function and storage logs. The Firefox console messages above concern page rendering and cookies.

## Commission terms, model license and FAQ

After deploying the commission policy update, open **Admin → Commissions → Shop settings → Texts**. The original short terms placeholder, empty model license and empty FAQ receive the new English content. The fields remain editable in the control panel. Existing custom content remains available and can be updated by the owner here.

Check `/c/tos#license` on the live site to verify the two model license tiers. The avatar deadline begins at deposit confirmation. The customer sees the 10-day estimate, and the admin order shows the seven-day internal target alongside the customer estimate.
