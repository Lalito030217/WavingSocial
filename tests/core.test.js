import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

process.env.WS_LOCAL_DB = path.join(os.tmpdir(), `ws-test-${process.pid}.json`);
process.env.SESSION_SECRET = 'x'.repeat(40);
process.env.APP_PASSWORD = 'secreto-de-prueba';
process.env.IG_USER_ID = '123';
process.env.IG_ACCESS_TOKEN = 'tok';
process.env.TIKTOK_CLIENT_KEY = 'k';
process.env.TIKTOK_CLIENT_SECRET = 's';
process.env.APP_BASE_URL = 'https://social.example.com';

const auth = await import('../lib/auth.js');
const ai = await import('../lib/ai.js');
const ig = await import('../lib/instagram.js');
const tt = await import('../lib/tiktok.js');
const store = await import('../lib/store.js');
const pub = await import('../lib/publish.js');

test('auth: contraseña y token', () => {
  assert.equal(auth.checkPassword('secreto-de-prueba'), true);
  assert.equal(auth.checkPassword('otra'), false);
  const t = auth.makeToken();
  assert.equal(auth.verifyToken(t), true);
  assert.equal(auth.verifyToken(t + 'x'), false);
  assert.equal(auth.verifyToken('1.abc'), false);
  assert.equal(auth.verifyToken(t, Date.now() + 40 * 86400 * 1000), false, 'vence a los 30 días');
});

test('ai: parsea JSON con o sin vallas de código', () => {
  const r = ai.parseJsonLoose('```json\n{"instagram":"a","tiktok":"b","notes":"c"}\n```');
  assert.deepEqual(r, { instagram: 'a', tiktok: 'b', notes: 'c' });
  assert.throws(() => ai.parseJsonLoose('sin json'));
  const c = ai.buildUserContent({ brief: 'x', media: [{ type: 'image', url: 'u' }, { type: 'video', url: 'v' }] });
  assert.equal(c[0].type, 'image');
  assert.match(c.at(-1).text, /1 video/);
});

test('instagram: formato automático', () => {
  const v = { type: 'video', url: 'v' };
  const i = { type: 'image', url: 'i' };
  assert.equal(ig.igFormat([v]), 'REELS');
  assert.equal(ig.igFormat([i]), 'IMAGE');
  assert.equal(ig.igFormat([i, i, v]), 'CAROUSEL');
  assert.equal(ig.igFormat([]), null);
  assert.equal(ig.igFormat(Array(11).fill(i)), null);
});

function fakeIg(log) {
  let n = 0;
  return async (url, opts = {}) => {
    const u = new URL(url);
    const body = opts.body ? Object.fromEntries(new URLSearchParams(opts.body)) : Object.fromEntries(u.searchParams);
    log.push({ path: u.pathname, body });
    if (u.pathname.endsWith('/media_publish')) return Response.json({ id: 'POST1' });
    if (u.pathname.endsWith('/media')) return Response.json({ id: `C${++n}` });
    return Response.json({ status_code: 'FINISHED' });
  };
}

test('instagram: reel, foto y carrusel', async () => {
  for (const [media, check] of [
    [[{ type: 'video', url: 'https://x/v.mp4' }], (l) => l[0].body.media_type === 'REELS' && l[0].body.video_url === 'https://x/v.mp4'],
    [[{ type: 'image', url: 'https://x/a.jpg' }], (l) => l[0].body.image_url === 'https://x/a.jpg'],
    [[{ type: 'image', url: 'a' }, { type: 'video', url: 'b' }], (l) => l.some((e) => e.body.media_type === 'CAROUSEL' && e.body.children === 'C1,C2')],
  ]) {
    const log = [];
    const r = await ig.publishToInstagram({ media, caption: 'hola' }, { fetchImpl: fakeIg(log), delayMs: 0 });
    assert.equal(r.id, 'POST1');
    assert.ok(check(log), JSON.stringify(log));
    assert.equal(log.at(-1).path.endsWith('/media_publish'), true);
    assert.equal(log[0].body.access_token, 'tok');
  }
});

test('instagram: error de la API se informa', async () => {
  const f = async () => Response.json({ error: { message: 'token vencido' } }, { status: 400 });
  await assert.rejects(ig.publishToInstagram({ media: [{ type: 'image', url: 'a' }], caption: '' }, { fetchImpl: f }), /token vencido/);
});

test('tiktok: plan de partes', () => {
  const MB = 1024 * 1024;
  assert.deepEqual(tt.chunkPlan(10 * MB), { chunk_size: 10 * MB, total_chunk_count: 1 });
  const p = tt.chunkPlan(100 * MB);
  assert.equal(p.chunk_size, 32 * MB);
  assert.equal(p.total_chunk_count, 3);
  assert.ok(100 * MB - (p.total_chunk_count - 1) * p.chunk_size <= 128 * MB);
});

test('tiktok: sube borrador por partes y manda Content-Range', async () => {
  await store.setKV('tiktok:token', { access_token: 'at', refresh_token: 'rt', expires_at: Date.now() + 3600e3 });
  const puts = [];
  const f = async (url, opts = {}) => {
    if (url === 'https://cdn/v.mp4') return new Response(Buffer.alloc(1000));
    if (String(url).includes('inbox/video/init')) {
      const b = JSON.parse(opts.body);
      assert.equal(b.source_info.source, 'FILE_UPLOAD');
      assert.equal(b.source_info.video_size, 1000);
      assert.equal(opts.headers.Authorization, 'Bearer at');
      return Response.json({ data: { publish_id: 'P1', upload_url: 'https://up/x' }, error: { code: 'ok' } });
    }
    puts.push(opts.headers['Content-Range']);
    return new Response(null, { status: 201 });
  };
  const r = await tt.uploadDraftToTiktok({ media: [{ type: 'video', url: 'https://cdn/v.mp4' }] }, { fetchImpl: f });
  assert.deepEqual(r, { id: 'P1', mode: 'draft' });
  assert.deepEqual(puts, ['bytes 0-999/1000']);
  await assert.rejects(tt.uploadDraftToTiktok({ media: [{ type: 'image', url: 'a' }] }, { fetchImpl: f }), /video/);
});

test('tiktok: renueva el token vencido', async () => {
  await store.setKV('tiktok:token', { access_token: 'old', refresh_token: 'rt', expires_at: Date.now() - 1000 });
  const f = async (url, opts) => {
    assert.match(String(opts.body), /grant_type=refresh_token/);
    return Response.json({ access_token: 'new', refresh_token: 'rt2', open_id: 'o', expires_in: 86400 });
  };
  const t = await tt.validToken(f);
  assert.equal(t.access_token, 'new');
  assert.equal((await store.getKV('tiktok:token')).refresh_token, 'rt2');
});

test('publish: guarda resultados y no duplica una red que ya salió', async () => {
  const p = store.createPostObject({ brief: 'b', media: [{ type: 'video', url: 'v' }] });
  p.texts = { instagram: 'ig', tiktok: 'tt' };
  await store.savePost(p);
  let igCalls = 0;
  let ttCalls = 0;
  const deps = {
    instagram: async () => { igCalls++; return { id: 'I1' }; },
    tiktok: async () => { ttCalls++; throw new Error('boom'); },
  };
  let r = await pub.publishPost(p.id, deps);
  assert.equal(r.status, 'failed');
  assert.equal(r.results.instagram.ok, true);
  assert.equal(r.results.tiktok.error, 'boom');
  deps.tiktok = async () => { ttCalls++; return { id: 'T1', mode: 'draft' }; };
  r = await pub.publishPost(p.id, deps);
  assert.equal(r.status, 'done');
  assert.equal(igCalls, 1, 'Instagram no se republica');
  assert.equal(ttCalls, 2);
});

test('publish: solo publica lo programado que ya venció', async () => {
  const mk = async (at, status) => {
    const p = store.createPostObject({ brief: 'x', media: [{ type: 'image', url: 'i' }], targets: { instagram: true, tiktok: false } });
    p.status = status;
    p.scheduledAt = at;
    await store.savePost(p);
    return p.id;
  };
  const due = await mk(Date.now() - 1000, 'scheduled');
  const later = await mk(Date.now() + 3600e3, 'scheduled');
  const draft = await mk(Date.now() - 1000, 'draft');
  const out = await pub.publishDue(Date.now(), { instagram: async () => ({ id: 'ok' }), tiktok: async () => ({}) });
  assert.deepEqual(out.map((o) => o.id), [due]);
  assert.equal((await store.getPost(later)).status, 'scheduled');
  assert.equal((await store.getPost(draft)).status, 'draft');
});
