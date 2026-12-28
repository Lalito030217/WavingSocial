import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { guard } from '@/lib/guard.js';

// SOLO desarrollo local (sin Vercel Blob). En producción esta ruta está apagada.
const DIR = path.join(process.cwd(), '.dev-data');

export async function POST(request) {
  const d = guard(request);
  if (d) return d;
  if (process.env.BLOB_READ_WRITE_TOKEN) return Response.json({ error: 'Usá /api/upload' }, { status: 404 });
  const form = await request.formData();
  const file = form.get('file');
  if (!file || typeof file === 'string') return Response.json({ error: 'Falta el archivo' }, { status: 400 });
  fs.mkdirSync(DIR, { recursive: true });
  const ext = (file.name.match(/\.[a-z0-9]{1,5}$/i) || [''])[0].toLowerCase();
  const name = crypto.randomBytes(8).toString('hex') + ext;
  fs.writeFileSync(path.join(DIR, name), Buffer.from(await file.arrayBuffer()));
  return Response.json({ url: new URL(`/api/media/${name}`, request.url).toString() });
}
