export type BlobAuth = { token: string } | { storeId: string; oidcToken: string }

/** Prefer the dedicated private store; support Vercel's rotating OIDC credentials and existing read/write tokens. */
export function commissionBlobAuth(env: Record<string, string | undefined> = process.env) {
  const oidcToken = env.VERCEL_OIDC_TOKEN?.trim()
  const dedicatedId = env.COMMISSIONS_BLOB_STORE_ID?.trim()
  const dedicatedToken = env.COMMISSIONS_BLOB_READ_WRITE_TOKEN?.trim()
  const defaultId = env.BLOB_STORE_ID?.trim()
  const defaultToken = env.BLOB_READ_WRITE_TOKEN?.trim()
  const dedicated: BlobAuth | null = dedicatedId && oidcToken ? { storeId: dedicatedId, oidcToken } : dedicatedToken ? { token: dedicatedToken } : null
  const legacy: BlobAuth | null = defaultId && oidcToken ? { storeId: defaultId, oidcToken } : defaultToken ? { token: defaultToken } : null
  return { dedicated, legacy }
}
