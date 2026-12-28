import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

// Almacenamiento: Upstash Redis si hay claves; si no, un archivo local (solo para desarrollo).

function redisCreds() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

let redisClient = null;
async function redis() {
  const c = redisCreds();
  if (!c) return null;
  if (!redisClient) {
    const { Redis } = await import('@upstash/redis');
    redisClient = new Redis(c);
  }
  return redisClient;
}

export function storageMode() {
  return redisCreds() ? 'redis' : 'local';
}

const FILE = process.env.WS_LOCAL_DB || path.join(os.tmpdir(), 'wavingsocial-dev.json');

function readLocal() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return { posts: {}, kv: {} };
  }
}
function writeLocal(db) {
  fs.writeFileSync(FILE, JSON.stringify(db));
}

export function newId() {
  return crypto.randomBytes(6).toString('hex');
}

export async function listPosts() {
  const r = await redis();
  let posts;
  if (r) {
    const ids = (await r.zrange('posts', 0, -1, { rev: true })) || [];
    posts = ids.length ? await Promise.all(ids.map((id) => r.get(`post:${id}`))) : [];
  } else {
    posts = Object.values(readLocal().posts);
  }
  return posts.filter(Boolean).sort((a, b) => b.createdAt - a.createdAt);
}

export async function getPost(id) {
  const r = await redis();
  if (r) return (await r.get(`post:${id}`)) || null;
  return readLocal().posts[id] || null;
}

export async function savePost(post) {
  const r = await redis();
  if (r) {
    await r.set(`post:${post.id}`, post);
    await r.zadd('posts', { score: post.createdAt, member: post.id });
    return post;
  }
  const db = readLocal();
  db.posts[post.id] = post;
  writeLocal(db);
  return post;
}

export async function deletePost(id) {
  const r = await redis();
  if (r) {
    await r.del(`post:${id}`);
    await r.zrem('posts', id);
    return;
  }
  const db = readLocal();
  delete db.posts[id];
  writeLocal(db);
}

export async function getKV(key) {
  const r = await redis();
  if (r) return (await r.get(`kv:${key}`)) ?? null;
  return readLocal().kv[key] ?? null;
}

export async function setKV(key, value) {
  const r = await redis();
  if (r) {
    await r.set(`kv:${key}`, value);
    return;
  }
  const db = readLocal();
  db.kv[key] = value;
  writeLocal(db);
}

export function createPostObject({ brief = '', media = [], targets } = {}) {
  return {
    id: newId(),
    createdAt: Date.now(),
    brief,
    media,
    targets: targets || { instagram: true, tiktok: true },
    texts: { instagram: '', tiktok: '' },
    status: 'draft', // draft | scheduled | publishing | done | failed
    scheduledAt: null,
    results: {},
  };
}
