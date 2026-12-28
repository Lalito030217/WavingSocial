import { isCronRequest } from '@/lib/auth.js';
import { refreshIgToken } from '@/lib/instagram.js';
import { deny } from '@/lib/guard.js';

export async function GET(request) {
  if (!isCronRequest(request)) return deny();
  try {
    return Response.json({ instagram: await refreshIgToken() });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
