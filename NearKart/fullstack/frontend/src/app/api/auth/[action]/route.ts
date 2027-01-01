import type { NextRequest } from 'next/server';
import { handleAuthAction } from '@/lib/server/auth-proxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ action: string }> },
): Promise<Response> {
  const { action } = await params;
  return handleAuthAction(request, action);
}
