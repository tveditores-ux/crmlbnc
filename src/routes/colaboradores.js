'use strict';
const express = require('express');
const fs = require('fs');
const path = require('path');
const { layout } = require('../views/layout');

/**
 * Pestaña «Colaboradores»: la libreta «Colaboradores de Dios» (las pantallas del tema
 * junto al bosquejo), visible SOLO para las cuentas autorizadas (Eliezer y Marita).
 * La restricción es por el correo guardado en la sesión de Google: cualquier otra
 * sesión (otro correo, o la contraseña de emergencia, que no lleva correo) no ve la
 * pestaña ni puede abrir la página: recibe el mismo 404 que cualquier ruta
 * inexistente.
 */
const COLABORADORES_EMAILS = ['eliezeralvarado@gmail.com', 'maryta68c@gmail.com'];
const COLABORADORES_EMAIL = COLABORADORES_EMAILS[0];
const LIBRETA_FILE = path.join(__dirname, '..', 'colaboradores-libreta.html');

let libretaHtml = null;
function getLibreta() {
  if (libretaHtml === null) {
    try {
      libretaHtml = fs.readFileSync(LIBRETA_FILE, 'utf8');
    } catch {
      libretaHtml = '';
    }
  }
  return libretaHtml;
}

function esSesionColaboradores(req) {
  return Boolean(
    req.session &&
      typeof req.session.email === 'string' &&
      COLABORADORES_EMAILS.includes(req.session.email.toLowerCase())
  );
}

/**
 * Agrega la pestaña «Colaboradores» al menú de las páginas del panel, solo en las
 * respuestas de las sesiones autorizadas. El menú se arma en views/layout sin
 * conocer al usuario, así que aquí se inserta el enlace (junto a la pestaña de
 * Grace) únicamente cuando la sesión es una de las autorizadas; para todos los
 * demás la respuesta sale intacta.
 */
function pestanaColaboradores(req, res, next) {
  if (!esSesionColaboradores(req)) return next();
  const send = res.send.bind(res);
  res.send = (body) => {
    if (typeof body === 'string' && body.includes('href="/grace"') && !body.includes('href="/colaboradores"')) {
      const on = req.path === '/colaboradores' ? ' class="on"' : '';
      body = body.replace('<a href="/grace"', `<a href="/colaboradores"${on}>Colaboradores</a><a href="/grace"`);
    }
    return send(body);
  };
  next();
}

function colaboradoresRouter(ctx) {
  const { config } = ctx;
  const r = express.Router();

  r.get('/colaboradores', (req, res) => {
    if (!esSesionColaboradores(req)) {
      return res
        .status(404)
        .send(layout({ title: 'No encontrado', config, body: '<h1>Página no encontrada</h1>' }));
    }
    const html = getLibreta();
    if (!html) {
      return res
        .status(500)
        .send(layout({ title: 'Error', config, body: '<h1>Algo salió mal</h1><p class="muted">La libreta no está disponible.</p>' }));
    }
    // La libreta es un documento HTML completo y autocontenido: se sirve tal cual,
    // como página propia dentro del panel (detrás del guardia de sesión).
    return res.type('html').send(html);
  });

  return r;
}

module.exports = {
  colaboradoresRouter,
  pestanaColaboradores,
  esSesionColaboradores,
  COLABORADORES_EMAIL,
  COLABORADORES_EMAILS,
};
