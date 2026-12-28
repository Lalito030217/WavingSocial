import { getPost, savePost, listPosts } from './store.js';
import { publishToInstagram } from './instagram.js';
import { uploadDraftToTiktok } from './tiktok.js';

const MAX_RUN_MS = 4 * 60 * 1000;

function msg(e) {
  return e instanceof Error ? e.message : String(e);
}

/** Publica un post en las redes elegidas y guarda el resultado de cada una. */
export async function publishPost(id, deps = {}) {
  const ig = deps.instagram || publishToInstagram;
  const tt = deps.tiktok || uploadDraftToTiktok;
  const post = await getPost(id);
  if (!post) throw new Error('Publicación no encontrada');
  if (post.status === 'publishing') return post;

  post.status = 'publishing';
  await savePost(post);

  const started = Date.now();
  const results = { ...post.results };
  const run = async (net, fn) => {
    if (!post.targets[net]) return;
    if (results[net]?.ok) return; // ya salió: no se duplica
    if (Date.now() - started > MAX_RUN_MS) {
      results[net] = { ok: false, error: 'Tiempo agotado, reintentá.', at: Date.now() };
      return;
    }
    try {
      const r = await fn();
      results[net] = { ok: true, at: Date.now(), ...r };
    } catch (e) {
      results[net] = { ok: false, error: msg(e), at: Date.now() };
    }
  };
  await run('instagram', () => ig({ media: post.media, caption: post.texts.instagram }));
  await run('tiktok', () => tt({ media: post.media, caption: post.texts.tiktok }));

  const wanted = Object.keys(post.targets).filter((n) => post.targets[n]);
  post.results = results;
  post.status = wanted.length && wanted.every((n) => results[n]?.ok) ? 'done' : 'failed';
  await savePost(post);
  return post;
}

/** Publica todo lo programado que ya venció. */
export async function publishDue(now = Date.now(), deps = {}) {
  const due = (await listPosts()).filter((p) => p.status === 'scheduled' && p.scheduledAt && p.scheduledAt <= now);
  const out = [];
  for (const p of due) {
    const r = await publishPost(p.id, deps);
    out.push({ id: r.id, status: r.status });
  }
  return out;
}
