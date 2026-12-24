export type BlobAuth = { token: string } | { storeId: string; oidcToken: string }

/** Prefer the dedicated private store; support Vercel's rotating OIDC credentials and existing read/write tokens. */
export function commissionBlobAuth(env: Record<string, string | undefined> = process.env, runtimeToken?: string) {
  const oidcToken = runtimeToken?.trim() || env.VERCEL_OIDC_TOKEN?.trim()
  const dedicatedId = env.COMMISSIONS_BLOB_STORE_ID?.trim()
  const dedicatedToken = env.COMMISSIONS_BLOB_READ_WRITE_TOKEN?.trim()
  const defaultId = env.BLOB_STORE_ID?.trim()
  const defaultToken = env.BLOB_READ_WRITE_TOKEN?.trim()
  const dedicated: BlobAuth | null = dedicatedId && oidcToken ? { storeId: dedicatedId, oidcToken } : dedicatedToken ? { token: dedicatedToken } : null
  const legacy: BlobAuth | null = defaultId && oidcToken ? { storeId: defaultId, oidcToken } : defaultToken ? { token: defaultToken } : null
  return { dedicated, legacy }
}

/** Vercel exposes OIDC as a build environment variable and as a per-request header at runtime. */
export async function resolveCommissionBlobAuth() {
  let runtimeToken: string | undefined
  if (process.env.VERCEL && (process.env.COMMISSIONS_BLOB_STORE_ID || process.env.BLOB_STORE_ID)) {
    try {
      const { headers } = await import('next/headers')
      runtimeToken = (await headers()).get('x-vercel-oidc-token') ?? undefined
    } catch { /* a build has no request context; its identity comes from the environment */ }
  }
  return commissionBlobAuth(process.env, runtimeToken)
}
