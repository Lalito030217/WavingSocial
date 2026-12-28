import { isAuthedRequest } from './auth.js';

export function deny() {
  return Response.json({ error: 'No autorizado' }, { status: 401 });
}

export function guard(request) {
  return isAuthedRequest(request) ? null : deny();
}
