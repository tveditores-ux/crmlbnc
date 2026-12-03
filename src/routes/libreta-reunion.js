'use strict';
const express = require('express');
const { layout } = require('../views/layout');
const { esc } = require('../util');
const { createRateLimiter } = require('../attendance-store');
const lr = require('../libreta-reunion');
const { CSS, REMOTE_CSS, squig } = require('./reunion-equipo');

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/**
 * Las secciones de la hoja: una por líder/coordinador, con su punto expuesto y su solución clave
 * (solo lectura, dato en código) y las tres casillas que se llenan. `d` trae los valores
 * guardados (vacío en la libreta del teléfono).
 */
function sheet(d = {}) {
  const ta = (k, val) => `<textarea data-k="${k}" rows="3" spellcheck="false" autocomplete="off" aria-label="${esc(k)}">${esc(val || '')}</textarea>`;
  let h = '<section><h2>Agenda de la reunión</h2>';
  for (const a of lr.AGENDA) {
    h += `<p class="lbl">${esc(a.title)}</p><p class="q" style="text-transform:none">${esc(a.nota)}</p>${ta(a.k, d[a.k])}`;
  }
  h += '</section>';
  let seed = 11;
  for (const p of lr.PERSONAS) {
    h += `<section><h2>${p.n}. ${esc(p.name)}${squig((seed += 7))}</h2>`;
    if (p.punto) h += `<p class="lbl">Punto que expuso</p><p class="q" style="text-transform:none">${esc(p.punto)}</p>`;
    if (p.solucion) h += `<p class="lbl">Solución clave</p><p class="q" style="text-transform:none">${esc(p.solucion)}</p>`;
    for (const [c, l] of lr.CAMPOS) h += `<p class="lbl">${esc(l)}</p>${ta(lr.keyOf(p.n, c), d[lr.keyOf(p.n, c)])}`;
    h += '</section>';
  }
  return h;
}

/** Libreta del teléfono: guarda en el propio aparato de cada persona (no en el CRM). */
const REMOTE_SCRIPT = `
(function(){
  var KEY='lbnc-libreta-reunion-v1',data={};
  try{data=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){data={}}
  function persist(){try{localStorage.setItem(KEY,JSON.stringify(data))}catch(e){}}
  function grow(e){e.style.height='auto';e.style.height=Math.max(108,e.scrollHeight)+'px'}
  var dev=null;
  try{dev=localStorage.getItem('lbnc-libreta-reunion-device')}catch(e){}
  if(!dev){dev=(window.crypto&&crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+String(Date.now())).replace(/[^A-Za-z0-9_-]/g,'');while(dev.length<16)dev+='x';try{localStorage.setItem('lbnc-libreta-reunion-device',dev)}catch(e){}}
  var msg=document.getElementById('msg');
  function say(t){msg.textContent=t;setTimeout(function(){msg.textContent=''},2500)}
  document.querySelectorAll('.re textarea,.re input').forEach(function(e){
    var k=e.getAttribute('data-k');if(data[k])e.value=data[k];
    if(e.tagName==='TEXTAREA')grow(e);
    e.addEventListener('input',function(){data[k]=e.value;persist();if(e.tagName==='TEXTAREA')grow(e)});
  });
  function compile(){
    var o=[],q=function(e){return (e.value||'').trim()||'—'};
    document.querySelectorAll('.re section').forEach(function(sec){
      o.push(sec.querySelector('h2').textContent.toUpperCase());
      sec.querySelectorAll('.q,.lbl,textarea').forEach(function(n){
        if(n.tagName==='TEXTAREA')o.push(q(n));
        else o.push(n.textContent)
      });o.push('');
    });
    return o.join('\\n');
  }
  function fb(t){var x=document.createElement('textarea');x.value=t;document.body.appendChild(x);x.select();try{document.execCommand('copy');say('Copiado')}catch(e){say('No se pudo copiar')}document.body.removeChild(x)}
  document.getElementById('send').onclick=function(){
    var ans={},name='';
    document.querySelectorAll('.re textarea,.re input').forEach(function(e){var k=e.getAttribute('data-k');if(k==='nombre')name=e.value;else ans[k]=e.value});
    if(name.trim().length<2){say('Escribe tu nombre arriba');return}
    say('Enviando…');
    fetch(location.pathname+'/enviar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({device:dev,name:name,answers:ans})})
      .then(function(r){if(r.ok)say('Enviado: ya está en la libreta');else if(r.status===400)return r.json().then(function(j){say((j.errors||['No se pudo enviar'])[0])});else throw 0})
      .catch(function(){say('No se pudo enviar. Intenta de nuevo')});
  };
  document.getElementById('copy').onclick=function(){var t=compile();try{navigator.clipboard.writeText(t).then(function(){say('Copiado')},function(){fb(t)})}catch(e){fb(t)}};
  document.getElementById('wa').onclick=function(){window.location.href='https://wa.me/?text='+encodeURIComponent(compile())};
  var armed=false;
  document.getElementById('clear').onclick=function(){
    if(!armed){armed=true;say('Toca otra vez para borrar');setTimeout(function(){armed=false},3000);return}
    data={};persist();document.querySelectorAll('.re textarea,.re input').forEach(function(e){e.value='';if(e.tagName==='TEXTAREA')grow(e)});armed=false;say('Borrado')
  };
})();`;

const SCRIPT = `
(function(){
  var state=document.getElementById('re-state');
  function say(t){state.textContent=t;state.parentNode.style.visibility=t?'visible':'hidden'}
  function grow(e){e.style.height='auto';e.style.height=Math.max(108,e.scrollHeight)+'px'}
  var timers={},pending=0;
  function save(e){
    var k=e.getAttribute('data-k');
    fetch('/libreta-reunion/guardar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({k:k,v:e.value})})
      .then(function(r){if(!r.ok)throw 0;pending--;say(pending>0?'Guardando…':'Guardado')})
      .catch(function(){pending--;say('No se pudo guardar: revisa la conexión')});
  }
  document.querySelectorAll('.re textarea,.re input').forEach(function(e){
    if(e.tagName==='TEXTAREA')grow(e);
    e.addEventListener('input',function(){
      if(e.tagName==='TEXTAREA')grow(e);
      var k=e.getAttribute('data-k');clearTimeout(timers[k]);say('Guardando…');pending++;
      timers[k]=setTimeout(function(){save(e)},600);
    });
  });
  var copy=document.getElementById('re-copy');
  if(copy)copy.onclick=function(){
    var t=document.getElementById('re-text').value;
    function fb(){var x=document.getElementById('re-text');x.hidden=false;x.select();try{document.execCommand('copy');say('Copiado')}catch(e){say('Selecciona y copia el texto')}}
    try{navigator.clipboard.writeText(t).then(function(){say('Copiado')},fb)}catch(e){fb()}
  };
})();`;

function compile(d) {
  const v = (k) => (d[k] || '').trim() || '—';
  const o = ['LIBRETA DE LA REUNIÓN', '', 'AGENDA DE LA REUNIÓN'];
  for (const a of lr.AGENDA) o.push(`${a.title}:`, v(a.k));
  o.push('');
  for (const p of lr.PERSONAS) {
    o.push(`${p.n}. ${p.name.toUpperCase()}`);
    if (p.punto) o.push(`Punto que expuso: ${p.punto}`);
    if (p.solucion) o.push(`Solución clave: ${p.solucion}`);
    for (const [c, l] of lr.CAMPOS) o.push(`${l}:`, v(lr.keyOf(p.n, c)));
    o.push('');
  }
  return o.join('\n');
}

/** Pestaña "Libreta de la reunión": hoja con cajas de texto que se guardan solas en la base. */
function libretaReunionRouter(ctx) {
  const { db, config } = ctx;
  const r = express.Router();
  r.use('/libreta-reunion', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  r.get(
    '/libreta-reunion',
    ah(async (req, res) => {
      const d = await lr.loadAll(db);
      const h = sheet(d);
      const link = await lr.ensureLink(db);
      const nResp = await lr.countSubmissions(db);
      const url = `${String(config.publicUrl || '').replace(/\/$/, '')}/libreta-reunion/${link.token}`;
      const body = `<style>${CSS}</style>
        <h1>Libreta de la reunión</h1>
        <p class="sub">La agenda de la reunión de equipo, persona a persona: los 7 líderes y coordinadores (con el punto que cada uno expuso y su solución clave) y el equipo pastoral. Lo que se escribe en las casillas se guarda solo y lo ve cualquiera que entre al panel.</p>
        <div class="card">
          <h2 style="margin-top:0">Libreta para el equipo</h2>
          <p class="muted" style="margin:0 0 10px">Envía este enlace por WhatsApp: cada persona abre solo esta libreta en el teléfono, sin entrar al CRM. Lo que escribe se queda en su teléfono hasta que toque «Enviar a la iglesia»; entonces entra aquí mismo, en las casillas de esta libreta, y queda también en <a href="/libreta-reunion/respuestas">Respuestas de la reunión (${nResp})</a>.</p>
          ${link.active ? `<input type="text" readonly value="${esc(url)}" onclick="this.select()" class="mono">` : '<p><span class="badge b-warn">Enlace apagado</span></p>'}
          <div class="actions">
            ${link.active ? `<a class="btn small" href="https://wa.me/?text=${encodeURIComponent('Libreta de la reunión: ' + url)}" target="_blank" rel="noopener">Enviar por WhatsApp</a>` : ''}
            <form class="inline" method="post" action="/libreta-reunion/enlace/${link.active ? 'apagar' : 'encender'}"><button class="sec small">${link.active ? 'Apagar enlace' : 'Encender enlace'}</button></form>
            <form class="inline" method="post" action="/libreta-reunion/enlace/regenerar" onsubmit="return confirm('El enlace anterior dejará de funcionar. ¿Generar uno nuevo?')"><button class="sec small">Generar enlace nuevo</button></form>
          </div>
        </div>
        <div class="re-state"><span id="re-state"></span></div>
        <div class="re">${h}</div>
        <div class="actions"><button type="button" class="sec" id="re-copy">Copiar todo</button>
          <form class="inline" method="post" action="/libreta-reunion/borrar" onsubmit="return confirm('¿Borrar todo lo escrito en la hoja? No se puede deshacer.')"><button class="danger">Borrar todo</button></form></div>
        <textarea id="re-text" hidden readonly style="min-height:200px">${esc(compile(d))}</textarea>
        <script>${SCRIPT}</script>`;
      res.send(layout({ title: 'Libreta de la reunión', active: '/libreta-reunion', body, config, query: req.query }));
    })
  );

  r.post(
    '/libreta-reunion/guardar',
    ah(async (req, res) => {
      const ok = await lr.saveField(db, String(req.body && req.body.k), req.body && req.body.v);
      res.sendStatus(ok ? 204 : 400);
    })
  );

  r.post(
    '/libreta-reunion/borrar',
    ah(async (req, res) => {
      await lr.clearAll(db);
      res.redirect(303, '/libreta-reunion?ok=' + encodeURIComponent('Hoja borrada.'));
    })
  );

  r.get(
    '/libreta-reunion/respuestas',
    ah(async (req, res) => {
      const rows = await lr.listSubmissions(db);
      const porPersona = req.query.ver === 'persona';
      const fecha = (d) => new Date(d).toLocaleString('es-VE', { timeZone: config.timezone, dateStyle: 'short', timeStyle: 'short' });
      const bloque = (nombre, texto) => `<p style="margin:4px 0 10px"><strong>${esc(nombre)}:</strong> <span style="white-space:pre-wrap">${esc(texto)}</span></p>`;
      let h = '';
      if (porPersona) {
        for (const x of rows) {
          let inner = '';
          const campo = (k, etiqueta) => (x.answers[k] ? `<p class="muted" style="margin:10px 0 0;font-size:13px">${esc(etiqueta)}</p><p style="margin:2px 0;white-space:pre-wrap">${esc(x.answers[k])}</p>` : '');
          for (const a of lr.AGENDA) inner += campo(a.k, `Agenda · ${a.title}`);
          for (const p of lr.PERSONAS) for (const [c, l] of lr.CAMPOS) inner += campo(lr.keyOf(p.n, c), `${p.n}. ${p.name} · ${l}`);
          h += `<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><h2 style="margin:0">${esc(x.name)}</h2><span class="muted" style="font-size:12px">${esc(fecha(x.updated_at))}</span></div>${inner}
            <form method="post" action="/libreta-reunion/respuestas/${x.id}/borrar" onsubmit="return confirm('¿Borrar la respuesta de ${esc(x.name).replace(/'/g, '')}?')" style="margin-top:12px"><button class="danger small">Borrar</button></form></div>`;
        }
      } else {
        const seccion = (titulo, items) => {
          const parts = items
            .map(([k, etiqueta]) => {
              const con = rows.filter((x) => x.answers[k]);
              return con.length ? `<p class="muted" style="margin:14px 0 2px;font-size:13px">${esc(etiqueta)}</p>${con.map((x) => bloque(x.name, x.answers[k])).join('')}` : '';
            })
            .join('');
          return parts ? `<div class="card"><h2 style="margin-top:0">${esc(titulo)}</h2>${parts}</div>` : '';
        };
        h += seccion('Agenda de la reunión', lr.AGENDA.map((a) => [a.k, a.title]));
        for (const p of lr.PERSONAS) h += seccion(`${p.n}. ${p.name}`, lr.CAMPOS.map(([c, l]) => [lr.keyOf(p.n, c), l]));
      }
      const body = `<p><a href="/libreta-reunion">← Libreta de la reunión</a></p><h1>Respuestas de la reunión</h1>
        <p class="sub">${rows.length} ${rows.length === 1 ? 'persona ha enviado' : 'personas han enviado'} su libreta.</p>
        <div class="actions"><a class="btn ${porPersona ? 'sec' : ''} small" href="/libreta-reunion/respuestas">Por persona y tema</a><a class="btn ${porPersona ? '' : 'sec'} small" href="/libreta-reunion/respuestas?ver=persona">Por persona</a></div>
        ${h || '<div class="card muted">Aún no ha llegado ninguna respuesta.</div>'}`;
      res.send(layout({ title: 'Respuestas de la reunión', active: '/libreta-reunion', body, config, query: req.query }));
    })
  );

  r.post(
    '/libreta-reunion/respuestas/:id/borrar',
    ah(async (req, res) => {
      const id = /^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : 0;
      const ok = id && (await lr.deleteSubmission(db, id));
      res.redirect(303, '/libreta-reunion/respuestas?' + (ok ? 'ok=' + encodeURIComponent('Respuesta borrada.') : 'err=' + encodeURIComponent('No se encontró esa respuesta.')));
    })
  );

  r.post(
    '/libreta-reunion/enlace/:accion',
    ah(async (req, res) => {
      const a = req.params.accion;
      const go = (ok) => res.redirect(303, '/libreta-reunion?ok=' + encodeURIComponent(ok));
      if (a === 'regenerar') {
        await lr.regenerateLink(db);
        return go('Enlace nuevo generado. El anterior ya no funciona; vuelve a enviarlo.');
      }
      if (a !== 'apagar' && a !== 'encender') return res.sendStatus(404);
      await lr.ensureLink(db);
      await lr.setLinkActive(db, a === 'encender');
      go(a === 'encender' ? 'Enlace encendido.' : 'Enlace apagado.');
    })
  );

  return r;
}

/**
 * Libreta de la reunión: sin sesión, protegida por el enlace secreto. La página no lee la base;
 * al enviar, las respuestas se guardan por aparato Y llenan las casillas de la hoja del panel
 * (la misma libreta), como en la libretica del REDIL.
 * El panel comparte el prefijo /libreta-reunion: los segmentos cortos de sus rutas (respuestas,
 * guardar, …) no son tokens (un token tiene 16+ caracteres), así que se dejan pasar con next()
 * para que los atienda el guardia de sesión y el router del panel.
 */
function libretaReunionRemotaRouter(ctx) {
  const { db, config } = ctx;
  const r = express.Router();
  const limiter = createRateLimiter({ max: 120 });
  const sendLimiter = createRateLimiter({ max: 60 });
  const page = (status, body, extra = '') => ({
    status,
    html: `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#faf8f3">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<title>Libreta de la reunión</title><style>${REMOTE_CSS}${CSS}</style></head><body><div class="wrapr">${body}</div>${extra}</body></html>`,
  });
  const send = (res, o) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(o.status).send(o.html);
  };
  const esToken = (t) => /^[A-Za-z0-9_-]{16,64}$/.test(String(t));

  r.get(
    '/libreta-reunion/:token',
    ah(async (req, res, next) => {
      if (!esToken(req.params.token)) return next();
      if (!limiter.take(`${req.ip}|get`)) return res.sendStatus(429);
      if (!(await lr.linkIsValid(db, req.params.token))) {
        return send(res, page(404, '<div class="re"><h2>Enlace no válido</h2><p class="q">Pídele uno nuevo a quien administra el panel.</p></div>'));
      }
      send(
        res,
        page(
          200,
          `<div class="re"><p class="lbl" style="margin-top:0">Mi nombre</p><input data-k="nombre" maxlength="80" autocomplete="name" style="border-bottom:1px solid #b9b6ae;height:36px;margin-bottom:40px">${sheet()}<div class="tools"><button type="button" id="send">Enviar a la iglesia</button><button type="button" id="copy">Copiar todo</button><button type="button" id="wa">Enviar por WhatsApp</button><button type="button" id="clear">Borrar</button><span id="msg"></span></div></div>`,
          `<script>${REMOTE_SCRIPT}</script>`
        )
      );
    })
  );

  r.post(
    '/libreta-reunion/:token/enviar',
    ah(async (req, res) => {
      if (!(await lr.linkIsValid(db, req.params.token))) return res.sendStatus(404);
      if (!sendLimiter.take(`${req.ip}|${req.params.token}`)) return res.sendStatus(429);
      const sub = lr.parseSubmission(req.body);
      if (sub.errors.length) return res.status(400).json({ errors: sub.errors });
      await lr.saveSubmission(db, sub.value);
      res.sendStatus(204);
    })
  );

  return r;
}

module.exports = { libretaReunionRouter, libretaReunionRemotaRouter };
