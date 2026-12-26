import { NextResponse } from 'next/server'

// Tombstone for old client bundles and cached links.
export function GET() {
  return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
}
