// Crides a l'API del servidor. El token d'organitzador l'aporta el mode actiu (vegeu auth.js).
import { auth } from '/js/core/auth.js';
import { isAdminEntry } from '/js/core/env.js';

export const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const api = async (url, options = {}) => { const headers = new Headers(options.headers || {}); const token = isAdminEntry ? auth.token() : null; if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`); const response = await fetch(url, { ...options, headers }); const raw = await response.text(); let data = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { if (!response.ok) throw new Error(raw || `Error HTTP ${response.status}`); throw new Error('Resposta invàlida del servidor'); } if (!response.ok) throw new Error(data.error || raw || 'Hi ha hagut un error'); return data; };
