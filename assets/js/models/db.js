/* PawLink · utilidades comunes de la web: formatos, rutas, corazones de «Seguir» y simulaciones guardadas en el navegador.
   Los datos vienen de la API (assets/js/models/api.js).
     PawLink.db.eur(24.9)                 → '24,90 €'
     PawLink.db.fecha('2026-11-13')       → '13/11/2026'
     PawLink.db.img('assets/img/x.jpg')   → ruta válida desde cualquier página
     PawLink.db.reiniciarDemo()           → borra las simulaciones de este navegador (cancelar, seguir, marcar como leídas) */
(function (w, d) {
  var PL = w.PawLink = w.PawLink || {};

  /* Ruta relativa a la raíz del sitio (index.html = '', views/x/y.html = '../../') */
  var ROOT = (function () {
    var s = d.querySelectorAll('script[src*="assets/js/"]'), i, m;
    for (i = 0; i < s.length; i++) { m = (s[i].getAttribute('src') || '').match(/^(.*?)assets\/js\//); if (m) return m[1]; }
    return '';
  })();

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function param(k) { var m = new RegExp('[?&]' + k + '=([^&]*)').exec(w.location.search); return m ? decodeURIComponent(m[1]) : null; }

  /* ── Formatos ── */
  function eur(n) { n = Number(n); var s = (n % 1 === 0 ? String(n) : n.toFixed(2).replace('.', ',')); return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €'; }
  function fecha(s) { if (!s) return '—'; var x = String(s).slice(0, 10).split('-'); return x[2] + '/' + x[1] + '/' + x[0]; }
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function mes(p) { var x = String(p).split('-'); return MESES[+x[1] - 1] + ' ' + x[0]; }
  function img(u) { return u ? (/^(https?:|data:)/.test(u) ? u : ROOT + u) : ROOT + 'assets/img/avatar.svg'; }
  var ESP = { PERRO: ['Perro', 'Perra'], GATO: ['Gato', 'Gata'], CONEJO: ['Conejo', 'Coneja'], OTRO: ['Otro', 'Otra'] };
  function especieTxt(m) { return (ESP[m.especie] || ESP.OTRO)[m.sexo === 'HEMBRA' ? 1 : 0]; }

  /* Si una foto de mascota no carga (ruta rota, fichero borrado), se muestra la imagen por defecto. */
  d.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && t.classList.contains('pic') && !t.getAttribute('data-fb')) { t.setAttribute('data-fb', '1'); t.src = ROOT + 'assets/img/random.jpg'; }
  }, true);

  /* ── Seguimiento (corazón) ──
     Parte de las mascotas que sigue el usuario según la API (PawLink.api.cargarSeguidos).
     Los cambios se guardan solo en este navegador y tienen prioridad. */
  var SEGUIDOS = {}, CLAVE = 'pawlink.seguidos';
  function cambios() { return PL.storage.getJSON(CLAVE, {}) || {}; }
  function fijarSeguidos(ids) { SEGUIDOS = {}; ids.forEach(function (id) { SEGUIDOS[id] = 1; }); }
  function sigue(idMascota) { var c = cambios(), k = 'demo|' + idMascota; return k in c ? !!c[k] : !!SEGUIDOS[idMascota]; }
  function setSigue(idMascota, v) { var c = cambios(); c['demo|' + idMascota] = !!v; PL.storage.setJSON(CLAVE, c); }

  function reiniciarDemo() { [CLAVE, 'pawlink.cancelados', 'pawlink.todasLeidas'].forEach(PL.storage.remove); w.location.reload(); }

  PL.db = { root: ROOT, esc: esc, param: param, eur: eur, fecha: fecha, mes: mes, img: img, especieTxt: especieTxt,
    sigue: sigue, setSigue: setSigue, fijarSeguidos: fijarSeguidos, reiniciarDemo: reiniciarDemo };
})(window, document);
