'use strict';
const express = require('express');
const path = require('path');
const { adminRouter } = require('./routes/admin');
const { publicRouter } = require('./routes/public');
const { conversationsRouter } = require('./routes/conversations');
const { asistenteRouter } = require('./routes/asistente');
const { peopleWipeRouter } = require('./routes/people-wipe');
const { leaderGuideRouter } = require('./routes/leader-guide');
const { ministriesMergeRouter } = require('./routes/ministries-merge');
const { googleRouter } = require('./routes/google');
const { attendanceRouter } = require('./routes/attendance');
const { membersRouter } = require('./routes/members');
const { duplicatesRouter } = require('./routes/duplicates');
const { reportRouter } = require('./routes/report');
const { consolidationRouter } = require('./routes/consolidation');
const { nuevaVidaRouter } = require('./routes/nueva-vida');
const { bautizadosRouter } = require('./routes/bautizados');
const { presentacionesNinosRouter } = require('./routes/presentaciones-ninos');
const { reunionEquipoRouter, reunionRemotaRouter } = require('./routes/reunion-equipo');
const { libretaLideresRouter, libretaLideresRemotaRouter } = require('./routes/libreta-lideres');
const { libretaReunionRouter, libretaReunionRemotaRouter } = require('./routes/libreta-reunion');
const { remoteRouter } = require('./routes/attendance-remote');
const { careRemoteRouter } = require('./routes/care-remote');
const { careIntakeRouter } = require('./routes/care-intake');
const { cartasRouter } = require('./routes/cartas');
const { memberIntakeRouter } = require('./routes/member-intake');
const { memberRequestsRouter } = require('./routes/member-requests');
const { careGroupsRouter } = require('./routes/care-groups');
const { redilPreguntasRouter } = require('./routes/redil-preguntas');
const { redilConfirmarRouter } = require('./routes/redil-confirmar');
const { libretaRemotaRouter } = require('./routes/libreta-remota');
const { reporteComunRouter } = require('./routes/reporte-comun');
const { nuevosCreyentesRouter } = require('./routes/nuevos-creyentes');
const { pastorIntakeRouter } = require('./routes/pastor-intake');
const { pastorRequestsRouter } = require('./routes/pastor-requests');
const { ministryLeaderIntakeRouter } = require('./routes/ministry-leader-intake');
const { ministryLeaderRequestsRouter } = require('./routes/ministry-leader-requests');
const { childIntakeRouter } = require('./routes/child-intake');
const { childRequestsRouter } = require('./routes/child-requests');
const { chatLideresRouter } = require('./routes/chat-lideres');
const { chatLideresPanelRouter } = require('./routes/chat-lideres-panel');
const { registrosRouter } = require('./routes/registros');
const { configuracionRouter } = require('./routes/configuracion');
const { calendarRouter } = require('./routes/calendar');
const { graceRemotoRouter } = require('./routes/grace-remoto');
const { oracionRouter } = require('./routes/oracion');
const { colaboradoresRouter, pestanaColaboradores } = require('./routes/colaboradores');
const { layout } = require('./views/layout');
const { esc } = require('./util');
const auth = require('./auth');

/**
 * Crea la aplicación Express.
 * ctx = { db (pg Pool), config, channels }
 */
function createApp(ctx) {
  const { db, config } = ctx;
  const app = express();
  const limiter = auth.createLoginLimiter();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Railway está detrás de un proxy

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });

  // Guardamos el cuerpo crudo para validar la firma de Meta.
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: false, limit: '5mb' }));

  app.get('/health', async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ ok: true });
    } catch (e) {
      res.status(503).json({ ok: false, error: 'db' });
    }
  });

  // Favicon e íconos: públicos (la página de entrada también los necesita) y con caché.
  app.use(express.static(path.join(__dirname, 'public'), { maxAge: '7d', index: false }));

  app.use(publicRouter(ctx));

  /* ---------- Inicio de sesión ---------- */
  const loginPage = (error) =>
    layout({
      title: 'Entrar',
      config,
      bare: true,
      body: `<form method="post" action="/entrar" class="card" style="max-width:380px;margin:40px auto">
        <h1>Entrar</h1><p class="sub">Panel de comunicación</p>
        ${error ? `<div class="flash err">${esc(error)}</div>` : ''}
        ${config.google && config.google.clientId ? '<div class="actions" style="margin:0 0 14px"><a class="btn" href="/auth/google" style="width:100%;text-align:center;box-sizing:border-box">Entrar con Google</a></div><p class="muted" style="text-align:center;margin:0 0 10px">o con la contraseña de emergencia</p>' : ''}
        <label>Contraseña</label><input type="password" name="password" required autofocus autocomplete="current-password">
        <div class="actions"><button>Entrar</button></div></form>`,
    });

  app.use(googleRouter(ctx));
  app.use(remoteRouter(ctx)); // formulario del teléfono: protegido por enlace secreto, sin sesión
  app.use(memberIntakeRouter(ctx)); // "Mis datos": enlace común para toda la gente, sin sesión
  app.use(pastorIntakeRouter(ctx)); // registro pastoral: enlace común para los pastores, sin sesión
  app.use(ministryLeaderIntakeRouter(ctx)); // líderes de ministerios de desarrollo: enlace común solo para ellos, sin sesión
  app.use(chatLideresRouter(ctx)); // chat de líderes: sala común con enlace PERSONAL por líder/servidor, sin sesión
  app.use(cartasRouter()); // la carta de bienvenida se lee sin sesión: el enlace se manda por WhatsApp
  app.use(careIntakeRouter(ctx)); // enlace común para todos los líderes: también por enlace secreto
  app.use(reunionRemotaRouter(ctx)); // libreta de la reunión de equipo: enlace secreto, sin sesión
  app.use(libretaLideresRemotaRouter(ctx));
  app.use(libretaReunionRemotaRouter(ctx)); // libreta de la reunión: enlace secreto, sin sesión (comparte prefijo con el panel; los segmentos que no son token pasan al guardia de sesión) // libreta de líderes — propuestas: enlace secreto, sin sesión (comparte prefijo con el panel; los segmentos que no son token pasan al guardia de sesión)
  app.use(libretaRemotaRouter(ctx)); // libretica del REDIL por enlace común (control remoto): enlace secreto, sin sesión
  app.use(careRemoteRouter(ctx)); // reporte del líder de grupo de cuidado: igual, enlace secreto
  app.use(reporteComunRouter(ctx)); // reporte semanal APARTE: un solo enlace para todos los líderes, solo con su nombre
  app.use(nuevosCreyentesRouter(ctx)); // registro de nuevos creyentes el día de su conversión: un solo enlace, entra a Nueva Vida por revisar
  app.use(childIntakeRouter(ctx)); // registro de niños y adolescentes: un solo enlace para los padres, entra por revisar

  app.get('/entrar', (req, res) => res.send(loginPage()));

  app.post('/entrar', (req, res) => {
    const ip = req.ip;
    if (limiter.blocked(ip)) return res.status(429).send(loginPage('Demasiados intentos. Espera 15 minutos.'));
    if (!auth.passwordMatches(req.body.password, config.adminPassword)) {
      limiter.fail(ip);
      return res.status(401).send(loginPage('Contraseña incorrecta.'));
    }
    limiter.clear(ip);
    const secure = config.publicUrl.startsWith('https://');
    res.setHeader(
      'Set-Cookie',
      `${auth.COOKIE}=${auth.makeSession(config.sessionSecret)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${
        auth.MAX_AGE_MS / 1000
      }${secure ? '; Secure' : ''}`
    );
    res.redirect(303, '/');
  });

  app.post('/salir', (req, res) => {
    res.setHeader('Set-Cookie', `${auth.COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    res.redirect(303, '/entrar');
  });

  // Todo lo demás requiere sesión.
  app.use((req, res, next) => {
    const cookies = auth.parseCookies(req.headers.cookie);
    const session = auth.readSession(cookies[auth.COOKIE], config.sessionSecret);
    if (session) {
      req.session = session; // datos de la sesión (role, pid y, con Google, email) para quien los necesite
      return next();
    }
    if (req.method === 'GET') return res.redirect(303, '/entrar');
    res.sendStatus(401);
  });

  // Pestaña «Colaboradores»: solo aparece en el menú de la sesión de Eliezer.
  app.use(pestanaColaboradores);

  app.use(conversationsRouter(ctx));
  app.use(asistenteRouter(ctx));
  app.use(peopleWipeRouter(ctx));
  app.use(leaderGuideRouter(ctx));
  app.use(ministriesMergeRouter(ctx));
  app.use(memberRequestsRouter(ctx));
  app.use(pastorRequestsRouter(ctx));
  app.use(ministryLeaderRequestsRouter(ctx));
  app.use(childRequestsRouter(ctx));
  app.use(chatLideresPanelRouter(ctx));
  app.use(registrosRouter(ctx)); // «Registros»: todos los enlaces de registro en un solo lugar
  app.use(attendanceRouter(ctx));
  app.use(membersRouter(ctx));
  app.use(duplicatesRouter(ctx));
  app.use(reportRouter(ctx));
  app.use(consolidationRouter(ctx));
  app.use(nuevaVidaRouter(ctx));
  app.use(bautizadosRouter(ctx));
  app.use(presentacionesNinosRouter(ctx));
  app.use(reunionEquipoRouter(ctx));
  app.use(libretaLideresRouter(ctx));
  app.use(libretaReunionRouter(ctx));
  app.use(careGroupsRouter(ctx));
  app.use(redilPreguntasRouter(ctx));
  app.use(redilConfirmarRouter(ctx));
  app.use(calendarRouter(ctx));
  app.use(graceRemotoRouter(ctx));
  app.use(oracionRouter(ctx));
  app.use(colaboradoresRouter(ctx));
  app.use(configuracionRouter(ctx));
  app.use(adminRouter(ctx));

  app.use((req, res) => res.status(404).send(layout({ title: 'No encontrado', config, body: '<h1>Página no encontrada</h1>' })));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error('[error]', err);
    res
      .status(500)
      .send(layout({ title: 'Error', config, body: `<h1>Algo salió mal</h1><p class="muted">${esc(err.message)}</p>` }));
  });

  return app;
}

module.exports = { createApp };
