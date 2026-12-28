'use client';
import Link from 'next/link';

export default function Nav() {
  async function logout() {
    await fetch('/api/login', { method: 'DELETE' });
    location.href = '/login';
  }
  return (
    <nav>
      <Link href="/" className="brand">WavingSocial</Link>
      <Link href="/new">Nueva publicación</Link>
      <Link href="/settings">Ajustes</Link>
      <span className="sp" />
      <button className="ghost" onClick={logout}>Salir</button>
    </nav>
  );
}
