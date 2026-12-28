import { isCronRequest } from '@/lib/auth.js';
import { publishDue } from '@/lib/publish.js';
import { deny } from '@/lib/guard.js';

export const maxDuration = 300;

export async function GET(request) {
  if (!isCronRequest(request)) return deny();
  return Response.json({ published: await publishDue() });
}
