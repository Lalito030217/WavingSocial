'use client';
import { useState } from 'react';

export default function Login() {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const r = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw }),
    });
    if (r.ok) location.href = '/';
    else {
      setErr('Contraseña incorrecta');
      setBusy(false);
    }
  }

  return (
    <div className="wrap" style={{ maxWidth: 380, paddingTop: 90 }}>
      <h1 style={{ textAlign: 'center' }}>WavingSocial</h1>
      <form className="card" onSubmit={submit}>
        <label htmlFor="pw">Contraseña</label>
        <input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        {err && <p className="err">{err}</p>}
        <p><button disabled={busy || !pw}>Entrar</button></p>
      </form>
    </div>
  );
}
