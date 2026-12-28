import crypto from 'node:crypto';

const COOKIE = 'ws_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 días

function secret() {
  return process.env.SESSION_SECRET || '';
}

function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('hex');
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function checkPassword(input) {
  const pw = process.env.APP_PASSWORD || '';
  if (!pw || !secret()) return false;
  return safeEqual(input || '', pw);
}

export function makeToken(now = Date.now()) {
  const exp = Math.floor(now / 1000) + MAX_AGE;
  return `${exp}.${sign(String(exp))}`;
}

export function verifyToken(token, now = Date.now()) {
  if (!token || !secret()) return false;
  const [exp, sig] = String(token).split('.');
  if (!exp || !sig) return false;
  if (!safeEqual(sig, sign(exp))) return false;
  return Number(exp) > Math.floor(now / 1000);
}

export const cookieName = COOKIE;
export const cookieMaxAge = MAX_AGE;

/** Para rutas API: lee la cookie del Request. */
export function isAuthedRequest(request) {
  const header = request.headers.get('cookie') || '';
  const m = header.match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  return verifyToken(m ? decodeURIComponent(m[1]) : '');
}

/** Para las tareas programadas: Authorization: Bearer <CRON_SECRET>. */
export function isCronRequest(request) {
  const s = process.env.CRON_SECRET || '';
  if (!s) return false;
  const h = request.headers.get('authorization') || '';
  return safeEqual(h, `Bearer ${s}`);
}
