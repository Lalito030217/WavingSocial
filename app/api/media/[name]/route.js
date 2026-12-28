import fs from 'node:fs';
import path from 'node:path';
import { guard } from '@/lib/guard.js';

const DIR = path.join(process.cwd(), '.dev-data');
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp4': 'video/mp4', '.mov': 'video/quicktime' };

export async function GET(request, { params }) {
  const d = guard(request);
  if (d) return d;
  const { name } = await params;
  if (!/^[a-f0-9]{16}\.[a-z0-9]{1,5}$/.test(name)) return new Response('No', { status: 404 });
  const file = path.join(DIR, name);
  if (!fs.existsSync(file)) return new Response('No', { status: 404 });
  return new Response(fs.readFileSync(file), {
    headers: { 'Content-Type': TYPES[path.extname(name)] || 'application/octet-stream' },
  });
}
