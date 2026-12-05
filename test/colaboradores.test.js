'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const fs = require('fs');
const path = require('path');
const {
  colaboradoresRouter,
  pestanaColaboradores,
  COLABORADORES_EMAIL,
  COLABORADORES_EMAILS,
} = require('../src/routes/colaboradores');

const MARITA_EMAIL = 'maryta68c@gmail.com';

const config = { churchName: 'Iglesia de Prueba', dryRun: false };

function buildApp() {
  const app = express();
  // Simula el guardia de sesión de app.js: deja los datos de la sesión en req.session.
  app.use((req, res, next) => {
    const email = req.get('x-test-email');
    req.session = email ? { role: 'admin', pid: null, email } : { role: 'admin', pid: null };
    next();
  });
  app.use(pestanaColaboradores);
  app.get('/inicio', (req, res) =>
    res.type('html').send('<html><body><nav><a href="/grace" class="grace-tab">Grace (control remoto)</a></nav></body></html>')
  );
  app.use(colaboradoresRouter({ config }));
  return app;
}

async function withServer(fn) {
  const server = await new Promise((resolve) => {
    const s = buildApp().listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
  }
}

test('colaboradores: la lista de correos autorizados es solo Eliezer y Marita', () => {
  assert.deepEqual(COLABORADORES_EMAILS, ['eliezeralvarado@gmail.com', 'maryta68c@gmail.com']);
});

test('colaboradores: la libreta solo se sirve a las sesiones autorizadas', async () => {
  const esperada = fs.readFileSync(path.join(__dirname, '..', 'src', 'colaboradores-libreta.html'), 'utf8');
  await withServer(async (base) => {
    const ok = await fetch(`${base}/colaboradores`, { headers: { 'x-test-email': COLABORADORES_EMAIL } });
    assert.equal(ok.status, 200);
    assert.equal(await ok.text(), esperada);

    const marita = await fetch(`${base}/colaboradores`, { headers: { 'x-test-email': MARITA_EMAIL } });
    assert.equal(marita.status, 200);
    assert.equal(await marita.text(), esperada);

    const otro = await fetch(`${base}/colaboradores`, { headers: { 'x-test-email': 'otra.persona@gmail.com' } });
    assert.equal(otro.status, 404);

    const sinCorreo = await fetch(`${base}/colaboradores`);
    assert.equal(sinCorreo.status, 404);
  });
});

test('colaboradores: la pestaña solo aparece en el menú de las sesiones autorizadas', async () => {
  await withServer(async (base) => {
    const suya = await (await fetch(`${base}/inicio`, { headers: { 'x-test-email': COLABORADORES_EMAIL } })).text();
    assert.ok(suya.includes('<a href="/colaboradores">Colaboradores</a>'), 'su menú trae la pestaña');

    const deMarita = await (await fetch(`${base}/inicio`, { headers: { 'x-test-email': MARITA_EMAIL } })).text();
    assert.ok(deMarita.includes('<a href="/colaboradores">Colaboradores</a>'), 'el menú de Marita trae la pestaña');

    const ajena = await (await fetch(`${base}/inicio`, { headers: { 'x-test-email': 'otra.persona@gmail.com' } })).text();
    assert.ok(!ajena.includes('/colaboradores'), 'el menú de otros no trae la pestaña');

    const sinCorreo = await (await fetch(`${base}/inicio`)).text();
    assert.ok(!sinCorreo.includes('/colaboradores'), 'la sesión sin correo tampoco la ve');
  });
});
