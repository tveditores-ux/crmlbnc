'use strict';
const crypto = require('crypto');
const lideres = require('./libreta-lideres');

/**
 * Libreta de la reunión: agenda persona a persona para la reunión de equipo, hermana de la
 * Libreta de líderes (mismo patrón de hoja, enlace y respuestas; tablas propias).
 * Van TODOS: los 7 líderes/coordinadores de la Libreta de líderes (con su punto expuesto y su
 * solución clave, tomados de ese módulo para no duplicar el dato) y el equipo pastoral
 * (Mesa Pastoral), que en aquella libreta no está. El equipo pastoral no tiene punto/solución
 * previos: su sección trae solo las casillas, vacías.
 * Por persona hay seis casillas: requerimiento del ministerio, avance de los últimos 15 días,
 * pendiente, acuerdo de hoy, primer paso y fecha, y revisión. Al inicio va la agenda general
 * de la reunión, con una casilla por pendiente.
 */

const PERSONAS = [
  ...lideres.PERSONAS.map((p) => ({ n: p.n, name: p.name, punto: p.punto, solucion: p.solucion })),
  { n: 8, name: 'Eliezer Alvarado', punto: null, solucion: null },
  { n: 9, name: 'Pastor Sequera', punto: null, solucion: null },
  { n: 10, name: 'Jesueth Belisario', punto: null, solucion: null },
  { n: 11, name: 'Pablo Escalona', punto: null, solucion: null },
];

const CAMPOS = [
  ['a', 'Requerimiento del ministerio'],
  ['b', 'Avance (últimos 15 días)'],
  ['c', 'Pendiente'],
  ['d', 'Acuerdo de hoy'],
  ['e', 'Primer paso y fecha'],
  ['f', 'Revisión'],
];

/** Agenda general de la reunión: pendientes comunes, cada uno con su casilla (claves g1…g3).
 * Sin fechas ni datos inventados: lo que falte se llena en la reunión. */
const AGENDA = [
  { k: 'g1', title: 'Fiesta de gratitud', nota: 'Es próximamente: todo lo que implica.' },
  { k: 'g2', title: 'Comunión de este domingo', nota: 'El tiempo de comunión y lo que cada ministerio requiere para ese día.' },
  { k: 'g3', title: 'Requerimientos de cada ministerio', nota: 'Revisión general, ministerio por ministerio.' },
];

/** Clave de la casilla `campo` de la persona `n`: r1a … r11f. */
const keyOf = (n, campo) => `r${n}${campo}`;

/** Únicas claves aceptadas (el servidor no guarda nada fuera de esta lista). */
const KEYS = new Set([
  ...AGENDA.map((a) => a.k),
  ...PERSONAS.flatMap((p) => CAMPOS.map(([c]) => keyOf(p.n, c))),
]);
const MAX_LEN = 5000;

async function loadAll(db) {
  const { rows } = await db.query('SELECT key, value FROM libreta_reunion');
  const out = {};
  for (const r of rows) if (KEYS.has(r.key)) out[r.key] = r.value;
  return out;
}

/** Guarda una casilla. Devuelve false si la clave no existe. Un texto vacío borra la fila. */
async function saveField(db, key, value) {
  if (!KEYS.has(key)) return false;
  const v = String(value ?? '').replace(/\r\n/g, '\n').slice(0, MAX_LEN);
  if (!v.trim()) {
    await db.query('DELETE FROM libreta_reunion WHERE key = $1', [key]);
    return true;
  }
  await db.query(
    `INSERT INTO libreta_reunion (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, v]
  );
  return true;
}

async function clearAll(db) {
  await db.query('DELETE FROM libreta_reunion');
}

/* ---------- Enlace remoto (libreta personal, sin sesión del panel) ----------
 * El token vive en care_settings, con claves propias (no las de reunión de equipo, líderes ni REDIL). */
const newToken = () => crypto.randomBytes(16).toString('base64url');

async function getLink(db) {
  const { rows } = await db.query("SELECT key, value FROM care_settings WHERE key IN ('libreta_reunion_token', 'libreta_reunion_active')");
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { token: m.libreta_reunion_token || '', active: m.libreta_reunion_active !== 'no' };
}
async function ensureLink(db) {
  const cur = await getLink(db);
  if (cur.token) return cur;
  await db.query("INSERT INTO care_settings (key, value) VALUES ('libreta_reunion_token', $1) ON CONFLICT (key) DO NOTHING", [newToken()]);
  return getLink(db);
}
async function regenerateLink(db) {
  await db.query("INSERT INTO care_settings (key, value) VALUES ('libreta_reunion_token', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [newToken()]);
  await db.query("INSERT INTO care_settings (key, value) VALUES ('libreta_reunion_active', 'si') ON CONFLICT (key) DO UPDATE SET value = 'si'");
}
async function setLinkActive(db, on) {
  await db.query("INSERT INTO care_settings (key, value) VALUES ('libreta_reunion_active', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [on ? 'si' : 'no']);
}
/** Solo el enlace vigente y encendido abre la libreta. */
async function linkIsValid(db, token) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(String(token))) return false;
  const l = await getLink(db);
  return l.active && l.token === token;
}

/* ---------- Respuestas enviadas desde el teléfono ---------- */
const DEVICE_RE = /^[A-Za-z0-9_-]{16,64}$/;

/** Valida lo que llega del teléfono. Devuelve { value, errors }. Solo pasan las casillas conocidas. */
function parseSubmission(body) {
  const b = body || {};
  const errors = [];
  const name = String(b.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
  if (name.length < 2) errors.push('Escribe tu nombre.');
  const device = String(b.device ?? '');
  if (!DEVICE_RE.test(device)) errors.push('Aparato no válido.');
  const answers = {};
  const raw = b.answers && typeof b.answers === 'object' && !Array.isArray(b.answers) ? b.answers : {};
  for (const k of Object.keys(raw)) {
    if (!KEYS.has(k)) continue;
    const v = String(raw[k] ?? '').replace(/\r\n/g, '\n').trim().slice(0, MAX_LEN);
    if (v) answers[k] = v;
  }
  if (!Object.keys(answers).length) errors.push('Escribe al menos una respuesta antes de enviar.');
  return { value: { device, name, answers }, errors };
}

async function saveSubmission(db, { device, name, answers }) {
  await db.query(
    `INSERT INTO libreta_reunion_respuestas (device_id, name, answers) VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (device_id) DO UPDATE SET name = EXCLUDED.name, answers = EXCLUDED.answers, updated_at = now()`,
    [device, name, JSON.stringify(answers)]
  );
  /* Lo enviado entra también en la hoja misma (libreta_reunion): como en la libretica del REDIL
   * y en la Libreta de líderes, lo que llega por el enlace se ve al abrir la libreta, en sus
   * casillas. Solo se llenan las casillas que traen texto; una vacía no borra lo que ya tenga. */
  for (const [k, v] of Object.entries(answers || {})) {
    if (!KEYS.has(k)) continue;
    if (!String(v ?? '').trim()) continue;
    await saveField(db, k, v);
  }
}
async function listSubmissions(db) {
  const { rows } = await db.query('SELECT id, name, answers, updated_at FROM libreta_reunion_respuestas ORDER BY lower(name), id');
  return rows;
}
async function countSubmissions(db) {
  const { rows } = await db.query('SELECT count(*)::int AS n FROM libreta_reunion_respuestas');
  return rows[0].n;
}
async function deleteSubmission(db, id) {
  const { rowCount } = await db.query('DELETE FROM libreta_reunion_respuestas WHERE id = $1', [id]);
  return rowCount > 0;
}

module.exports = { parseSubmission, saveSubmission, listSubmissions, countSubmissions, deleteSubmission, getLink, ensureLink, regenerateLink, setLinkActive, linkIsValid, PERSONAS, CAMPOS, AGENDA, keyOf, KEYS, MAX_LEN, loadAll, saveField, clearAll };
