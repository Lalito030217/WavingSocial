import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyToken, cookieName } from './auth.js';

/** Para páginas del servidor: manda a /login si no hay sesión. */
export async function requireAuth() {
  const c = (await cookies()).get(cookieName);
  if (!verifyToken(c?.value)) redirect('/login');
}
