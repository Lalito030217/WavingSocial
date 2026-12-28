import crypto from 'node:crypto';
import { guard } from '@/lib/guard.js';
import { authorizeUrl, tiktokConfigured } from '@/lib/tiktok.js';

export async function GET(request) {
  const d = guard(request);
  if (d) return d;
  if (!tiktokConfigured() || !process.env.APP_BASE_URL) {
    return Response.json({ error: 'Faltan TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET / APP_BASE_URL.' }, { status: 400 });
  }
  const state = crypto.randomBytes(12).toString('hex');
  const res = Response.redirect(authorizeUrl(state), 302);
  res.headers.append('Set-Cookie', `ws_tt_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600; Secure`);
  return res;
}
