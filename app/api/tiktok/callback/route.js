import { guard } from '@/lib/guard.js';
import { exchangeCode } from '@/lib/tiktok.js';

export async function GET(request) {
  const d = guard(request);
  if (d) return d;
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookie = (request.headers.get('cookie') || '').match(/(?:^|; )ws_tt_state=([^;]+)/)?.[1];
  if (!code || !state || state !== cookie) {
    return Response.redirect(new URL('/settings?tiktok=error', url.origin), 302);
  }
  try {
    await exchangeCode(code);
    return Response.redirect(new URL('/settings?tiktok=ok', url.origin), 302);
  } catch {
    return Response.redirect(new URL('/settings?tiktok=error', url.origin), 302);
  }
}
