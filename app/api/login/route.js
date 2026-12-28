import { checkPassword, makeToken, cookieName, cookieMaxAge } from '@/lib/auth.js';

export async function POST(request) {
  const { password } = await request.json().catch(() => ({}));
  if (!checkPassword(password)) {
    await new Promise((r) => setTimeout(r, 800)); // frena fuerza bruta
    return Response.json({ error: 'Contraseña incorrecta' }, { status: 401 });
  }
  const res = Response.json({ ok: true });
  res.headers.append(
    'Set-Cookie',
    `${cookieName}=${encodeURIComponent(makeToken())}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${cookieMaxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`,
  );
  return res;
}

export async function DELETE() {
  const res = Response.json({ ok: true });
  res.headers.append('Set-Cookie', `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  return res;
}
