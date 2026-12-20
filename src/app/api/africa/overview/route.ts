import { NextResponse } from 'next/server';
import { getAfricaOverview } from '@/lib/africa/operations';

export const dynamic = 'force-static';

/** Read-only static overview; provider readiness never implies live observations. */
export function GET() {
  return NextResponse.json(getAfricaOverview(), {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
