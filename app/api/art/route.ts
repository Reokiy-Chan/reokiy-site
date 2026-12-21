import { createHmac } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'

// The key the page opens the published models with (tools/crypt.mjs `web` seals them at build time, lib/art.ts opens them).
// It stops people from saving the files by their url and other sites from hotlinking them. It is not a vault: a browser that can draw a model can,
// with enough work, be made to give it up.
export async function GET(req: NextRequest) {
  const secret = process.env.ASSETS_KEY?.trim()
  const from = req.headers.get('sec-fetch-site')
  if (!secret || (from !== null && from !== 'same-origin') || req.headers.get('x-rk') !== '1') return new NextResponse(null, { status: 404 })
  const key = createHmac('sha256', Buffer.from(secret, 'base64')).update('web-v1').digest('base64')
  return NextResponse.json({ k: key }, { headers: { 'Cache-Control': 'private, no-store' } })
}
