'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { libretaReunionRouter, libretaReunionRemotaRouter } = require('../src/routes/libreta-reunion');
const lr = require('../src/libreta-reunion');
const { openTestDb } = require('./helpers/db');

const config = { timezone: 'America/Caracas', defaultCountryCode: '58', churchName: 'Iglesia de Prueba', dryRun: false };

async function withApp(t, fn) {
  const h = await openTestDb();
  if (!h) return t.skip('sin base de datos de prueba (instala @electric-sql/pglite o define DATABASE_URL_TEST)');
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(libretaReunionRemotaRouter({ db: h.db, config }));
  app.use(libretaReunionRouter({ db: h.db, config }));
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = (p) => fetch(base + p, { redirect: 'manual' });
  const save = (k, v) => fetch(base + '/libreta-reunion/guardar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ k, v }) });
  try {
    await fn({ db: h.db, get, save, base });
  } finally {
    server.close();
    await h.close();
  }
}

test('contenido fijo: las 12 personas (equipo pastoral con Mari y los líderes), agenda de 3 pendientes y seis casillas por persona', () => {
  assert.equal(lr.PERSONAS.length, 12);
  assert.deepEqual(
    lr.PERSONAS.map((p) => p.name),
    [
      'Eliezer Alvarado', 'Pastor Sequera', 'Jesueth Belisario', 'Pablo Escalona', 'Mary Terán de Alvarado (Mari)',
      'Gabriel Alvarado', 'Gabriel Sánchez', 'Laura Vargas', 'Linda Hernández', 'Silmar Alvarado',
      'Yamilet Abarca de Escalona', 'Yanethsy Pauvil',
    ]
  );
  assert.ok(!lr.PERSONAS.some((p) => /Jesús/.test(p.name)));
  // Áreas tal como constan en el PDF de la agenda; quien no tiene área queda sin ella.
  const areas = Object.fromEntries(lr.PERSONAS.map((p) => [p.name, p.area]));
  assert.equal(areas['Pastor Sequera'], 'Trabajo misionero en Nuarito');
  assert.equal(areas['Pablo Escalona'], 'Coordina Matrimonios');
  assert.equal(areas['Gabriel Sánchez'], 'Líder de jóvenes');
  assert.equal(areas['Yanethsy Pauvil'], 'Lidera a los líderes de grupos de cuidado');
  assert.equal(areas['Eliezer Alvarado'], null);
  assert.equal(areas['Mary Terán de Alvarado (Mari)'], 'Alabanza');
  assert.equal(areas['Silmar Alvarado'], null);
  assert.deepEqual(lr.AGENDA.map((a) => a.k), ['g1', 'g2', 'g3']);
  assert.equal(lr.KEYS.size, 3 + 12 * 6);
  for (const k of ['g1', 'g2', 'g3', 'r1a', 'r1f', 'r5a', 'r8d', 'r12a', 'r12f']) assert.ok(lr.KEYS.has(k), k);
  assert.ok(!lr.KEYS.has('r13a'));
  assert.ok(!lr.KEYS.has('l1a')); // clave de la Libreta de líderes: aquí no pasa
});

test('guarda una casilla, la muestra escapada y un texto vacío la borra', async (t) => {
  await withApp(t, async ({ db, get, save }) => {
    assert.equal((await save('r8d', 'Acuerdo <b>firme</b>')).status, 204);
    assert.equal((await save('g1', 'Fiesta de gratitud: falta el lugar')).status, 204);
    const html = await (await get('/libreta-reunion')).text();
    assert.ok(html.includes('Acuerdo &lt;b&gt;firme&lt;/b&gt;'));
    assert.ok(!html.includes('<b>firme</b>'));
    assert.ok(html.includes('Laura Vargas'));
    assert.ok(html.includes('Lidera el ministerio de niños'));
    assert.ok(html.includes('Requerimiento de su ministerio'));
    assert.ok(html.includes('Pablo Escalona'));
    assert.ok(html.includes('Fiesta de gratitud'));
    assert.ok(html.includes('Comunión de este domingo'));
    assert.ok(html.includes('Área o ministerio'));
    assert.equal((await save('r8d', '  ')).status, 204);
    const { rows } = await db.query('SELECT key FROM libreta_reunion');
    assert.deepEqual(rows.map((r) => r.key), ['g1']);
  });
});

test('rechaza claves que no existen y recorta textos largos', async (t) => {
  await withApp(t, async ({ db, save }) => {
    assert.equal((await save('inventada', 'x')).status, 400);
    assert.equal((await save('e1', 'x')).status, 400); // clave de la libreta de reunión de equipo: aquí no pasa
    assert.equal((await save('r1a', 'a'.repeat(9000))).status, 204);
    const { rows } = await db.query("SELECT length(value) AS n FROM libreta_reunion WHERE key = 'r1a'");
    assert.equal(rows[0].n, 5000);
  });
});

test('borrar todo vacía la hoja y no toca las otras libretas', async (t) => {
  await withApp(t, async ({ db, save, base }) => {
    await save('r1a', 'uno');
    await save('g2', 'comunión');
    await db.query("INSERT INTO reunion_equipo (key, value) VALUES ('e1', 'de la otra libreta')");
    await db.query("INSERT INTO libreta_lideres (key, value) VALUES ('l1a', 'de la otra libreta')");
    const r = await fetch(base + '/libreta-reunion/borrar', { method: 'POST', redirect: 'manual' });
    assert.equal(r.status, 303);
    assert.equal((await db.query('SELECT 1 FROM libreta_reunion')).rows.length, 0);
    assert.equal((await db.query('SELECT 1 FROM reunion_equipo')).rows.length, 1);
    assert.equal((await db.query('SELECT 1 FROM libreta_lideres')).rows.length, 1);
  });
});

const tokenOf = (html) => /\/libreta-reunion\/([A-Za-z0-9_-]{16,64})/.exec(html)[1];

test('enlace remoto: abre la libreta con el token, no muestra lo guardado en el panel y no guarda nada', async (t) => {
  await withApp(t, async ({ db, get, save }) => {
    await save('r1a', 'texto privado del panel');
    const token = tokenOf(await (await get('/libreta-reunion')).text());
    const res = await get(`/libreta-reunion/${token}`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('noindex'));
    assert.ok(html.includes('Gabriel Alvarado'));
    assert.ok(html.includes('Eliezer Alvarado'));
    assert.ok(!html.includes('texto privado del panel'));
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal((await db.query('SELECT 1 FROM libreta_reunion')).rows.length, 1);
  });
});

test('enlace remoto: el segmento «respuestas» del panel no se confunde con un token', async (t) => {
  await withApp(t, async ({ get }) => {
    const res = await get('/libreta-reunion/respuestas');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Respuestas de la reunión'));
  });
});

test('enlace remoto: token inválido, apagado y regenerado dejan de abrir', async (t) => {
  await withApp(t, async ({ get, base }) => {
    const token = tokenOf(await (await get('/libreta-reunion')).text());
    assert.equal((await get('/libreta-reunion/no-es-el-token-1234567890')).status, 404);
    const post = (a) => fetch(`${base}/libreta-reunion/enlace/${a}`, { method: 'POST', redirect: 'manual' });
    await post('apagar');
    assert.equal((await get(`/libreta-reunion/${token}`)).status, 404);
    await post('encender');
    assert.equal((await get(`/libreta-reunion/${token}`)).status, 200);
    await post('regenerar');
    assert.equal((await get(`/libreta-reunion/${token}`)).status, 404);
    const nuevo = tokenOf(await (await get('/libreta-reunion')).text());
    assert.notEqual(nuevo, token);
    assert.equal((await get(`/libreta-reunion/${nuevo}`)).status, 200);
    assert.equal((await post('otra')).status, 404);
  });
});

const DEV = 'dispositivo-prueba-0001';
const sendTo = (base, token, body) => fetch(`${base}/libreta-reunion/${token}/enviar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('respuestas: se guardan por aparato, reenviar corrige y el panel las muestra escapadas', async (t) => {
  await withApp(t, async ({ db, get, base }) => {
    const token = tokenOf(await (await get('/libreta-reunion')).text());
    const r1 = await sendTo(base, token, { device: DEV, name: 'Laura', answers: { r8d: 'Acuerdo <i>claro</i>', r8e: 'Empezar el lunes', inventada: 'x' } });
    assert.equal(r1.status, 204);
    const r2 = await sendTo(base, token, { device: DEV, name: 'Laura V.', answers: { r8d: 'Versión corregida' } });
    assert.equal(r2.status, 204);
    const { rows } = await db.query('SELECT name, answers FROM libreta_reunion_respuestas');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].name, 'Laura V.');
    assert.deepEqual(rows[0].answers, { r8d: 'Versión corregida' });
    const tema = await (await get('/libreta-reunion/respuestas')).text();
    assert.ok(tema.includes('Versión corregida') && tema.includes('Laura V.'));
    const panel = await (await get('/libreta-reunion')).text();
    assert.ok(panel.includes('Respuestas de la reunión (1)'));
  });
});

test('respuestas: rechaza sin nombre, vacías, aparato inválido, token malo o enlace apagado; no toca people ni las otras respuestas', async (t) => {
  await withApp(t, async ({ db, get, base }) => {
    const token = tokenOf(await (await get('/libreta-reunion')).text());
    assert.equal((await sendTo(base, token, { device: DEV, name: '', answers: { r1a: 'x' } })).status, 400);
    assert.equal((await sendTo(base, token, { device: DEV, name: 'Ana', answers: {} })).status, 400);
    assert.equal((await sendTo(base, token, { device: 'corto', name: 'Ana', answers: { r1a: 'x' } })).status, 400);
    assert.equal((await sendTo(base, 'token-que-no-existe-123456', { device: DEV, name: 'Ana', answers: { r1a: 'x' } })).status, 404);
    await fetch(`${base}/libreta-reunion/enlace/apagar`, { method: 'POST', redirect: 'manual' });
    assert.equal((await sendTo(base, token, { device: DEV, name: 'Ana', answers: { r1a: 'x' } })).status, 404);
    assert.equal((await db.query('SELECT 1 FROM libreta_reunion_respuestas')).rows.length, 0);
    assert.equal((await db.query('SELECT 1 FROM libreta_lideres_respuestas')).rows.length, 0);
    assert.equal((await db.query('SELECT 1 FROM reunion_respuestas')).rows.length, 0);
    assert.equal((await db.query('SELECT 1 FROM people')).rows.length, 0);
  });
});

test('respuestas: al enviar, también entran en las casillas de la libreta (la misma hoja, como el REDIL)', async (t) => {
  await withApp(t, async ({ db, get, base }) => {
    const token = tokenOf(await (await get('/libreta-reunion')).text());
    await sendTo(base, token, { device: DEV, name: 'Laura', answers: { r8d: 'Acuerdo de Laura', g1: 'Fiesta: pendiente el lugar' } });
    await sendTo(base, token, { device: 'otro-aparato-00000002', name: 'Yanethsy', answers: { r12a: 'Requerimiento de Yanethsy' } });
    const d = await lr.loadAll(db);
    assert.equal(d.r8d, 'Acuerdo de Laura');
    assert.equal(d.g1, 'Fiesta: pendiente el lugar');
    assert.equal(d.r12a, 'Requerimiento de Yanethsy');
    assert.equal(d.r1a, undefined); // lo no enviado no aparece
    const panel = await (await get('/libreta-reunion')).text();
    assert.ok(panel.includes('Acuerdo de Laura') && panel.includes('Requerimiento de Yanethsy'));
    // Una casilla vacía en un reenvío no borra lo que ya entró a la hoja.
    await sendTo(base, token, { device: DEV, name: 'Laura', answers: { r8d: 'Acuerdo corregido' } });
    const d2 = await lr.loadAll(db);
    assert.equal(d2.r8d, 'Acuerdo corregido');
    assert.equal(d2.g1, 'Fiesta: pendiente el lugar');
  });
});

test('respuestas: borrar una respuesta desde el panel', async (t) => {
  await withApp(t, async ({ db, base, get }) => {
    const token = tokenOf(await (await get('/libreta-reunion')).text());
    await sendTo(base, token, { device: DEV, name: 'Ana', answers: { r1a: 'hola' } });
    const { rows } = await db.query('SELECT id FROM libreta_reunion_respuestas');
    const r = await fetch(`${base}/libreta-reunion/respuestas/${rows[0].id}/borrar`, { method: 'POST', redirect: 'manual' });
    assert.equal(r.status, 303);
    assert.equal((await db.query('SELECT 1 FROM libreta_reunion_respuestas')).rows.length, 0);
  });
});
