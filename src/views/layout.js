'use strict';
const { GUIDE_SCRIPT, GUIDE_CSS } = require('./guide');
const { esc } = require('../util');

const { CSS: CHARTS_CSS } = require('./charts');

const CSS = `
:root{
  --bg:#f5f2eb;--surface:#fffdf8;--ink:#1f2a2e;--muted:#6b665c;--line:#e3ddcf;
  --accent:#2f5d62;--accent-ink:#fff;--ok:#2f6b4f;--ok-bg:#e3f0e7;--warn:#8a6116;--warn-bg:#f8eed8;
  --bad:#8a3b2e;--bad-bg:#f6e2dc;--chip:#ece6d8;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--accent)}
header.top{background:var(--ink);color:#f5f2eb}
header.top .wrap{display:flex;align-items:center;gap:20px;flex-wrap:wrap;padding-top:12px;padding-bottom:12px}
.brand{font-weight:700;letter-spacing:.01em;margin-right:auto}
.brand small{display:block;font-weight:400;opacity:.7;font-size:12px}
nav{display:flex;flex-wrap:wrap;align-items:center;row-gap:2px;min-width:0}
nav a{color:#f5f2eb;text-decoration:none;opacity:.8;padding:6px 2px;margin-right:12px;font-size:14px}
nav a.on,nav a:hover{opacity:1;border-bottom:2px solid #d9b56a}
.wrap{max-width:1080px;margin:0 auto;padding:0 16px}
main{padding:24px 0 60px}
h1{font-size:24px;margin:0 0 4px}
h2{font-size:17px;margin:28px 0 10px}
.sub{color:var(--muted);margin:0 0 20px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:18px;margin-bottom:16px}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
.stat{font-size:28px;font-weight:700}
.stat-label{color:var(--muted);font-size:13px}
[hidden]{display:none!important}
table{width:100%;border-collapse:collapse;background:var(--surface);border:1px solid var(--line);border-radius:10px;overflow:hidden}
th,td{text-align:left;padding:9px 12px;border-bottom:1px solid var(--line);vertical-align:top;font-size:14px}
th{background:#efe9dc;font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
tr:last-child td{border-bottom:0}
.table-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.tfilter{display:flex;gap:10px;align-items:center;margin:0 0 8px}.tfilter input{max-width:340px}
.chip{display:inline-block;background:var(--chip);border-radius:20px;padding:1px 9px;font-size:12px;margin:1px 3px 1px 0}
.badge{display:inline-block;border-radius:5px;padding:1px 8px;font-size:12px;font-weight:600}
.b-ok{background:var(--ok-bg);color:var(--ok)}.b-warn{background:var(--warn-bg);color:var(--warn)}.b-bad{background:var(--bad-bg);color:var(--bad)}.b-muted{background:var(--chip);color:var(--muted)}
.flash{padding:10px 14px;border-radius:8px;margin-bottom:16px}
.flash.ok{background:var(--ok-bg);color:var(--ok)}.flash.err{background:var(--bad-bg);color:var(--bad)}
form.inline{display:inline}
label{display:block;font-weight:600;font-size:13px;margin:12px 0 4px}
label.check{font-weight:400;font-size:14px;display:flex;gap:8px;align-items:center;margin:6px 0}
input[type=text],input[type=email],input[type=tel],input[type=password],input[type=datetime-local],input[type=search],select,textarea{
  width:100%;padding:9px 10px;border:1px solid #cfc7b5;border-radius:7px;background:#fff;font:inherit;color:inherit}
textarea{min-height:90px}
.row{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
button,.btn{display:inline-block;border:0;border-radius:7px;padding:9px 16px;font:inherit;font-weight:600;cursor:pointer;
  background:var(--accent);color:var(--accent-ink);text-decoration:none;line-height:1.3}
.btn.sec,button.sec{background:var(--chip);color:var(--ink)}
.btn.danger,button.danger{background:var(--bad);color:#fff}
.btn.small,button.small{padding:5px 10px;font-size:13px}
.actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0}
.muted{color:var(--muted)}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px}
pre{white-space:pre-wrap;background:#f0ebdf;padding:12px;border-radius:8px;font-size:13px}
.checks{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:2px 12px}
.toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-bottom:14px}
.toolbar > *{flex:1 1 180px}
.toolbar > button,.toolbar > .btn{flex:0 0 auto}
@media (max-width:640px){nav a{margin-right:8px;font-size:13px}h1{font-size:21px}}
#menu-abierto{position:absolute;opacity:0;pointer-events:none}
.menu-btn{display:none}
/* menú vertical: barra fija a la izquierda en computadoras; en teléfonos y tabletas se abre con las tres rayitas */
body.con-menu nav{flex-direction:column;flex-wrap:nowrap;align-items:stretch;row-gap:1px}
body.con-menu nav a{margin:0;padding:8px 12px;border-radius:7px;border-bottom:0;font-size:14px}
body.con-menu nav a.on{background:rgba(217,181,106,.22);border-bottom:0;opacity:1}
body.con-menu nav a:hover{background:rgba(255,255,255,.1);border-bottom:0}
body.con-menu nav form.inline{display:block;margin-top:10px}
nav details.nav-group{display:block;margin:4px 0 0}
nav details.nav-group summary{color:#f5f2eb;opacity:.6;font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:.07em;padding:9px 12px 3px;cursor:pointer;list-style:none}
nav details.nav-group summary::-webkit-details-marker{display:none}
nav details.nav-group summary::after{content:'\\25B8';float:right;opacity:.8}
nav details.nav-group[open ] summary::after{content:'\\25BE'}
nav details.nav-group summary:hover{opacity:.9}
nav details.nav-group a{display:block}
body.con-menu nav details.nav-group a{padding-left:22px}
nav a.grace-tab{background:#d9b56a;color:#1f2a2e;opacity:1;font-weight:600;border-radius:7px;margin-top:12px}
nav a.grace-tab:hover{background:#e6c87e;border-bottom:0}
body.con-menu nav a.grace-tab.on{background:#e6c87e;box-shadow:inset 0 0 0 2px #1f2a2e33}
body.con-menu nav form.inline button{width:100%;margin:0!important}
@media screen and (min-width:1025px){
  body.con-menu{padding-left:216px}
  body.con-menu nav{position:fixed;top:0;left:0;bottom:0;width:216px;background:var(--ink);padding:14px 10px 20px;overflow-y:auto;z-index:5;
    border-right:1px solid rgba(255,255,255,.12)}
}
@media screen and (max-width:1024px){
  body.con-menu .menu-btn{display:inline-flex;align-items:center;justify-content:center;width:42px;height:38px;border-radius:7px;cursor:pointer;
    background:rgba(255,255,255,.1);font-size:22px;line-height:1;color:#f5f2eb;user-select:none}
  body.con-menu nav{display:none;flex-basis:100%;padding:6px 0 4px;border-top:1px solid rgba(255,255,255,.15)}
  body.con-menu #menu-abierto:checked ~ nav{display:flex}
  body.con-menu #menu-abierto:focus-visible + .menu-btn{outline:2px solid #d9b56a}
  body.con-menu nav a{padding:11px 12px;font-size:15px}
}
@media print{nav,.menu-btn{display:none!important}body.con-menu{padding-left:0}}
${CHARTS_CSS}
`;

/* Menú agrupado (a pedido de Eliezer, 2026-11-25): 6 grupos con sub-pestañas que se abren;
 * el grupo de la página actual entra abierto. Inicio va suelto arriba y Grace (control remoto)
 * queda fuera de los grupos, como pestaña propia de otro color. */
const NAV_GROUPS = [
  {
    title: 'Personas y grupos',
    items: [
      ['/personas', 'Personas'],
      ['/grupos', 'Grupos de cuidado'],
      ['/ministerios', 'Ministerios'],
      ['/registros', 'Registros'],
    ],
  },
  {
    title: 'Seguimiento',
    items: [
      ['/nueva-vida', 'Nueva Vida'],
      ['/consolidacion', 'Consolidación'],
      ['/bautizados', 'Bautizados'],
      ['/presentacion-ninos', 'Presentación de Niños'],
      ['/oracion', 'Buzón de oración'],
    ],
  },
  {
    title: 'Equipo y reuniones',
    items: [
      ['/reunion-equipo', 'Reunión de equipo'],
      ['/libreta-lideres', 'Libreta de líderes'],
      ['/libreta-reunion', 'Libreta de la reunión'],
      ['/redil/libreta', 'Libretica REDIL'],
      ['/redil/preguntas', 'Preguntas REDIL'],
      ['/redil/confirmar', 'Confirmación REDIL'],
      ['/guia', 'Guía del líder'],
    ],
  },
  {
    title: 'Agenda y servicios',
    items: [
      ['/eventos', 'Eventos'],
      ['/calendario', 'Calendario'],
      ['/asistencia', 'Asistencia'],
      ['/reporte', 'Reporte'],
    ],
  },
  {
    title: 'Comunicación',
    items: [
      ['/mensajes', 'Mensajes'],
      ['/conversaciones', 'Conversaciones'],
      ['/asistente', 'Asistente'],
    ],
  },
  {
    title: 'Configuración',
    items: [
      ['/configuracion', 'Configuración'],
      ['/pruebas', 'Pruebas'],
    ],
  },
];
const NAV = [
  ['/', 'Inicio'],
  ...NAV_GROUPS.flatMap((g) => g.items),
  ['/grace', 'Grace (control remoto)'],
];

function navHtml(active) {
  const link = ([href, label]) => `<a href="${href}" class="${active === href ? 'on' : ''}">${label}</a>`;
  const groups = NAV_GROUPS.map((g) => {
    const open = g.items.some(([h]) => h === active) ? ' open' : '';
    return `<details class="nav-group"${open}><summary>${g.title}</summary>${g.items.map(link).join('')}</details>`;
  }).join('');
  return `<a href="/" class="${active === '/' ? 'on' : ''}">Inicio</a>${groups}<a href="/grace" class="grace-tab${active === '/grace' ? ' on' : ''}">Grace (control remoto)</a>`;
}

function flash(query) {
  if (!query) return '';
  if (query.ok) return `<div class="flash ok">${esc(query.ok)}</div>`;
  if (query.err) return `<div class="flash err">${esc(query.err)}</div>`;
  return '';
}

/**
 * Buscador para las listas: cualquier <table data-filter="Buscar persona…"> recibe una casilla arriba que oculta las filas que
 * no coinciden. Ignora mayúsculas y tildes, y también encuentra teléfonos sin importar cómo se escriban (0414-123.45.67).
 * Se ejecuta en el navegador: no consulta nada al servidor ni cambia datos.
 */
const TABLE_FILTER_SCRIPT = `<script>
(function () {
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''); }
  document.querySelectorAll('table[data-filter]').forEach(function (t) {
    var wrap = t.closest('.table-scroll') || t;
    var box = document.createElement('div'); box.className = 'tfilter no-print';
    var inp = document.createElement('input'); inp.type = 'search'; inp.placeholder = t.getAttribute('data-filter') || 'Buscar…'; inp.setAttribute('aria-label', inp.placeholder); inp.autocomplete = 'off';
    var info = document.createElement('span'); info.className = 'muted';
    box.appendChild(inp); box.appendChild(info);
    wrap.parentNode.insertBefore(box, wrap);
    var rows = Array.prototype.slice.call(t.querySelectorAll('tr')).filter(function (r) { return !r.querySelector('th'); });
    var text = rows.map(function (r) { var x = norm(r.textContent); return { x: x, d: x.replace(/\\D/g, '') }; });
    inp.addEventListener('input', function () {
      var q = norm(inp.value.trim()), qd = /^[\\d\\s().+-]+$/.test(q) ? q.replace(/\\D/g, '') : '', shown = 0;
      // un teléfono se puede escribir con 0414…, con 414… o con el código del país (+58 414…)
      var cand = qd ? [qd, qd.replace(/^58(?=\\d{9,})/, ''), qd.replace(/^0+/, '')].filter(function (c) { return c.length >= 3; }) : [];
      rows.forEach(function (r, i) {
        var ok = !q || text[i].x.indexOf(q) >= 0 || cand.some(function (c) { return text[i].d.indexOf(c) >= 0; });
        r.style.display = ok ? '' : 'none'; if (ok) shown++;
      });
      info.textContent = q ? shown + ' de ' + rows.length : '';
    });
  });
})();
</script>`;

function layout({ title, active, body, config, query, bare = false }) {
  const church = config ? config.churchName : '';
  const nav = bare
    ? ''
    : `<input type="checkbox" id="menu-abierto" aria-label="Abrir o cerrar el menú"><label for="menu-abierto" class="menu-btn" aria-hidden="true">☰</label>
       <nav>${navHtml(active)}
       <form class="inline" method="post" action="/salir"><button class="small sec" style="margin-left:6px">Salir</button></form></nav>`;
  const dryBanner =
    !bare && config && config.dryRun
      ? `<div class="no-print" style="background:#d9b56a;color:#1f2a2e;font-size:13px;text-align:center;padding:5px">Modo de prueba (DRY_RUN): los mensajes se registran pero no se envían.</div>`
      : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#1e3a8a">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<title>${esc(title)} · ${esc(church)}</title><style>${CSS}${bare ? '' : GUIDE_CSS}</style></head><body${bare ? '' : ' class="con-menu"'}>
${dryBanner}
<header class="top"><div class="wrap"><div class="brand">Comunicación<small>${esc(church)}</small></div>${nav}</div></header>
<main><div class="wrap">${flash(query)}${body}</div></main>
${bare ? '' : TABLE_FILTER_SCRIPT + GUIDE_SCRIPT}</body></html>`;
}

const STATUS_BADGE = {
  pendiente: '<span class="badge b-warn">Pendiente</span>',
  confirmado: '<span class="badge b-ok">Confirmado</span>',
  no_puede: '<span class="badge b-bad">No puede</span>',
};

const NOTIF_BADGE = {
  enviado: '<span class="badge b-ok">Enviado</span>',
  simulado: '<span class="badge b-muted">Simulado</span>',
  enviando: '<span class="badge b-warn">Enviando</span>',
  fallido: '<span class="badge b-bad">Falló</span>',
};

module.exports = { layout, STATUS_BADGE, NOTIF_BADGE, CSS };
