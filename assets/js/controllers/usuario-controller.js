/* PawLink · CONTROLADORES del área de usuario (PawMate / PawCare / PawGift).
   Cada pantalla es un módulo que se activa con data-module en su <main>:
     pawfriends     → views/usuario/mis-pawfriends.html   (apadrinamientos: activos, suspendido por impago, anteriores)
     miayuda        → views/usuario/mi-ayuda.html         (historial de pagos, próximos cobros, totales)
     notificaciones → views/usuario/mis-notificaciones.html
     preferidos     → views/usuario/mis-preferidos.html   (mascotas que sigue)
     resumen        → views/usuario/padrino.html          (resumen)
   Datos: GET /api/usuario/… (assets/js/models/api.js). La API devuelve siempre los del usuario de prueba.
   Cancelar, marcar como leídas y seguir son simulaciones: se guardan solo en este navegador. */
(function () {
  var db = PawLink.db, api = PawLink.api, C = PawLink.cards, e = db.esc, tag = C.tag, S = PawLink.storage;
  function $(r, s) { return r.querySelector(s); }
  function each(l, f) { Array.prototype.forEach.call(l, f); }

  /* Registra una pantalla: pide los datos, la pinta y muestra un aviso si algo falla */
  function pantalla(nombre, rutas, pinta) {
    PawLink.register(nombre, async function (root) {
      var carga = api.espera(root, 'Cargando tus datos…');
      try {
        var datos = await Promise.all(rutas.map(function (r) { return api.get(r); }));
        await pinta.apply(null, [root].concat(datos));
        carga.listo();
      } catch (error) {
        console.error(error);
        carga.error('No se han podido cargar tus datos. Inténtalo de nuevo más tarde.');
      }
    });
  }

  /* ── Funciones comunes ── */
  /* Aplica las cancelaciones simuladas que se guardaron en este navegador */
  function conCancelaciones(aps) {
    var hoy = new Date().toISOString().slice(0, 10), ids = S.getJSON('pawlink.cancelados', []);
    return aps.map(function (a) {
      if (ids.indexOf(String(a.id_apadrinamiento)) < 0 || !vigente(a)) return a;
      return Object.assign({}, a, { estado: 'CANCELADO', fecha_fin: hoy, motivo_fin: 'Cancelado por el usuario', proximo_cobro: null });
    });
  }
  function vigente(a) { return a.estado === 'ACTIVO' || a.estado === 'SUSPENDIDO'; }
  function proximosCobros(aps) {
    return aps.filter(function (a) { return a.proximo_cobro; }).sort(function (x, y) { return x.proximo_cobro < y.proximo_cobro ? -1 : 1; });
  }
  function lugar(a) { return e(a.protectora) + (a.ciudad ? ', ' + e(a.ciudad) : ''); }
  /* Solo las mascotas publicadas tienen ficha */
  function enlace(x, clase, contenido, extra) {
    return x.mascota_publicada ? '<a href="' + api.urlMascota(x.id_mascota) + '" class="' + clase + '"' + (extra || '') + '>' + contenido + '</a>' : '';
  }
  function fotoEnlazada(a, clase) {
    var img = '<img class="pic" src="' + e(db.img(a.foto)) + '" alt="Foto de ' + e(a.mascota) + '">';
    return enlace(a, clase, img) || '<span class="' + clase + '">' + img + '</span>';
  }
  function concepto(x) {
    if (x.tipo === 'care') return 'Tratamiento: ' + x.detalle;
    if (x.tipo === 'gift') return 'Regalo: ' + x.detalle;
    if (x.modalidad === 'UNICO_30D') return x.numero_cuota > 1 ? 'Renovación PawMate · 30 días' : 'PawMate · pago único de 30 días';
    return 'Cuota mensual · ' + db.mes(x.periodo);
  }
  var ESTPAGO = { COMPLETADO: ['success', 'Cobrado'], FALLIDO: ['danger', 'Fallido'], REEMBOLSADO: ['secondary', 'Reembolsado'], PENDIENTE: ['accent', 'Pendiente'] };
  var METODO = { TARJETA: 'Tarjeta', BIZUM: 'Bizum' };
  function vermas(cont, items, paso, build) {         // «Ver más» sencillo en lugar de la paginación estática
    var n = 0, btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn btn2 mt-14'; btn.textContent = 'Ver más';
    function pinta() { cont.insertAdjacentHTML('beforeend', items.slice(n, n + paso).map(build).join('')); n += paso; btn.hidden = n >= items.length; }
    btn.addEventListener('click', pinta); cont.parentNode.insertBefore(btn, cont.nextSibling); pinta(); return pinta;
  }

  /* ══════════ Mis PawFriends ══════════ */
  pantalla('pawfriends', ['/usuario/apadrinamientos', '/usuario/novedades'], function (root, lista, novedades) {
    function pinta() {
      var aps = conCancelaciones(lista), vig = aps.filter(vigente), ant = aps.filter(function (a) { return !vigente(a); });
      ant.sort(function (a, b) { return (a.fecha_fin || '') < (b.fecha_fin || '') ? 1 : -1; });
      var dd = root.querySelectorAll('dl > .card > dd'), prox = proximosCobros(aps);
      dd[0].textContent = vig.length;
      dd[1].textContent = db.eur(aps.filter(function (a) { return a.estado === 'ACTIVO' && a.modalidad === 'MENSUAL'; }).reduce(function (s, a) { return s + a.importe_mensual; }, 0));
      dd[2].textContent = prox.length ? db.fecha(prox[0].proximo_cobro) : '—';

      function tarjeta(a) {
        var sus = a.estado === 'SUSPENDIDO', fin = !vigente(a), uni = a.modalidad === 'UNICO_30D', impago = /Impago/.test(a.motivo_fin);
        var tags = '', rows = '', notas = '', acc = '';
        var ficha = enlace(a, 'btn', 'Ver ficha', ' aria-label="Ver la ficha de ' + e(a.mascota) + '"');
        function row(k, val) { return '<div class="pf-row"><dt>' + k + '</dt><dd>' + val + '</dd></div>'; }
        if (sus) tags = tag('danger', 'Suspendido por impago');
        else if (fin) tags = a.estado === 'FINALIZADO' ? tag('secondary', 'Finalizado') : tag(impago ? 'danger' : 'secondary', impago ? 'Cancelado por impago' : 'Cancelado');
        else tags = tag('success', uni ? 'PawMate · 30 días' : 'PawMate');
        if (!fin) { if (a.aportado_tratamientos) tags += tag('accent', 'PawCare'); if (a.ultimo_regalo) tags += tag('violet', 'PawGift'); }
        if (fin) {
          rows = row('PawMate', db.fecha(a.fecha_inicio) + ' – ' + db.fecha(a.fecha_fin)) + row('Total aportado', db.eur(a.total_aportado));
          notas = '<p class="pf-gift fs-14">' + (a.motivo_fin === 'Mascota adoptada' ? '¡' + e(a.mascota) + ' ya tiene familia! Gracias por haberle acompañado.' : impago ? 'El apadrinamiento se canceló al no regularizarse el pago.' : 'Gracias por haber acompañado a ' + e(a.mascota) + '.' + (a.mascota_publicada ? ' Sigue en la protectora.' : '')) + '</p>';
          acc = ficha;
        } else {
          rows = row('Tu aportación', '<b>' + db.eur(a.importe_mensual) + '</b>' + (uni ? ' pago único' : ' al mes'));
          if (sus) {
            rows += row('Suspendido desde', db.fecha(a.suspendido_desde)) + row('Se cancela el', db.fecha(a.fecha_limite) + ' · quedan ' + a.dias_restantes + ' días');
            notas = '<p class="pf-gift fs-14">No hemos podido cobrar la cuota' + (a.cuota_fallida ? ' de ' + e(db.mes(a.cuota_fallida)) + ' (' + a.intentos_fallidos + ' intentos)' : '') + '. Actualiza tu método de pago antes del ' + db.fecha(a.fecha_limite) + ' para conservar a ' + e(a.mascota) + '; si no, el apadrinamiento se cancelará y quedará libre para otros PawMates.</p>';
          }
          else if (uni) rows += row('Finaliza', db.fecha(a.fecha_fin) + ' · quedan ' + a.dias_restantes + ' días');
          else rows += row('Próximo cobro', db.fecha(a.proximo_cobro)) + row('Día de cobro', 'Día ' + a.dia_cobro + ' de cada mes');
          rows += row('PawFriend desde', db.fecha(a.fecha_inicio)) + row('Total aportado', db.eur(a.total_aportado));
          if (a.tratamiento) {
            var pc = api.porcentaje(a);
            notas += '<div class="pf-prog"><p class="m-0 fs-14 fw-700">Tratamiento: ' + e(a.tratamiento) + '</p><div class="bar" role="progressbar" aria-valuenow="' + pc + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pc + '%"></i></div><p class="m-0 fs-14 c-muted">' + db.eur(a.recaudado) + ' de ' + db.eur(a.importe_objetivo) + (a.aportado_tratamientos ? ' · tú has aportado ' + db.eur(a.aportado_tratamientos) : '') + '</p></div>';
          }
          if (a.ultimo_regalo) notas += '<p class="pf-gift fs-14"><b>Último regalo:</b> ' + e(a.ultimo_regalo) + ' · ' + db.fecha(a.fecha_ultimo_regalo) + '</p>';
          var nv = novedades.find(function (n) { return n.id_mascota === a.id_mascota; });
          if (nv) notas += '<p class="pf-news"><span class="fs-14 c-muted">Última novedad · ' + db.fecha(nv.fecha_publicacion) + '</span><br>' + e(nv.contenido) + '</p>';
          acc = ficha +
            (sus ? '<a href="mis-datos.html" class="btn-link fw-800 c-primary td-underline">Actualizar método de pago</a>' : (uni ? '<a href="pago-apadrinamiento.html?id=' + a.id_mascota + '" class="btn-link fw-800 c-primary td-underline" data-pm-reset>Renovar</a>' : '')) +
            '<button type="button" class="btn-link fw-800 c-secondary td-underline" data-cancelar="' + a.id_apadrinamiento + '" data-n="' + e(a.mascota) + '">Cancelar</button>';
        }
        return '<article class="card hov hov--static pf-card' + (fin ? ' pf-card--end' : '') + '"><figure class="ph h-190"><img class="pic" src="' + e(db.img(a.foto)) + '" alt="Foto de ' + e(a.mascota) + '"></figure><div class="p-18"><div class="pf-tags">' + tags + '</div><h3 class="m-0 ff-display fw-800 fs-22">' + e(a.mascota) + '</h3><p class="m-0 fs-14 c-muted mb-12">' + e(db.especieTxt(a)) + ' · ' + lugar(a) + '</p><dl class="pf-dl">' + rows + '</dl>' + notas + '<div class="pf-act">' + acc + '</div></div></article>';
      }
      function seccion(id, l, vacio) { var s = root.querySelector('section[aria-labelledby=' + id + ']'), h = s.querySelector('h2'); s.innerHTML = ''; s.appendChild(h); s.insertAdjacentHTML('beforeend', l.length ? '<div class="pf-g">' + l.map(tarjeta).join('') + '</div>' : '<p class="c-muted">' + vacio + '</p>'); }
      seccion('pf-a', vig, 'Todavía no tienes ningún apadrinamiento activo. <a href="../public/apadrinar.html" class="c-primary fw-800 td-underline">Descubre a quién ayudar</a>.');
      seccion('pf-b', ant, 'Aquí aparecerán los apadrinamientos que hayan terminado.');
    }
    root.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-cancelar]') : null; if (!b) return;
      PawLink.modal.confirm({ title: 'Cancelar apadrinamiento', text: '¿Quieres cancelar tu apadrinamiento de ' + b.getAttribute('data-n') + '? No se cobrarán más cuotas y ' + b.getAttribute('data-n') + ' quedará libre para otros PawMates.', ok: 'Sí, cancelar', cancel: 'Volver', tone: 'danger', trigger: b,
        onOk: function () {
          var ids = S.getJSON('pawlink.cancelados', []); ids.push(b.getAttribute('data-cancelar')); S.setJSON('pawlink.cancelados', ids);
          pinta(); PawLink.toast.show('Apadrinamiento cancelado. (Simulación: se guarda solo en este navegador.)', { type: 'ok' });
        } });
    });
    pinta();
  });

  /* ══════════ Mi ayuda ══════════ */
  pantalla('miayuda', ['/usuario/resumen', '/usuario/apadrinamientos', '/usuario/pagos'], function (root, resumen, lista, pagos) {
    var aps = conCancelaciones(lista), tot = resumen.por_tipo;
    var dd = root.querySelectorAll('dl.mb-24 > .card > dd');
    dd[0].textContent = db.eur(resumen.aportado_anio);
    dd[1].textContent = db.eur(resumen.aportado_total);
    dd[2].textContent = resumen.mascotas_ayudadas;
    var suma = resumen.aportado_total || 1, bars = root.querySelectorAll('.ay-split i');
    ['mate', 'care', 'gift'].forEach(function (k, i) { bars[i].style.width = (tot[k] / suma * 100).toFixed(1) + '%'; bars[i].style.flex = 'none'; root.querySelectorAll('.ay-leg b')[i].textContent = db.eur(tot[k]); });
    /* Aviso de cuota no cobrada (solo si hay un apadrinamiento suspendido) */
    var sus = aps.filter(function (a) { return a.estado === 'SUSPENDIDO'; }), al = $(root, '.ay-alert');
    if (al) { al.hidden = !sus.length; if (sus.length) al.innerHTML = '<b>No hemos podido cobrar la cuota de ' + e(sus[0].mascota) + '.</b> Su apadrinamiento está suspendido. <a href="mis-datos.html" class="c-primary fw-800 td-underline">Actualiza tu método de pago</a> para no perderlo.'; }
    /* Próximos cobros */
    var up = proximosCobros(aps), box = $(root, '.ay-up') && $(root, '.ay-up').parentNode;
    if (box) box.innerHTML = up.length ? up.map(function (a) {
      return '<div class="ay-up">' + fotoEnlazada(a, 'ph w-48 h-48 r-lg flex-none') + '<div class="flex-1-1-120"><p class="m-0 fw-800">' + e(a.mascota) + '</p><p class="m-0 fs-14 c-muted">PawMate · ' + db.fecha(a.proximo_cobro) + '</p></div><span class="fw-800">' + db.eur(a.proximo_importe) + '</span></div>'; }).join('') : '<p class="c-muted fs-14">No tienes cuotas pendientes de cobro.</p>';
    /* Historial con filtros por tipo, año y mascota */
    var hist = $(root, '.ay .pg'), cont = document.createElement('div'); cont.className = 'ay-list'; hist.parentNode.replaceChild(cont, hist);
    var selA = root.querySelectorAll('.ay-sel select')[0], selM = root.querySelectorAll('.ay-sel select')[1];
    var años = {}, nombres = {}; pagos.forEach(function (x) { años[x.fecha.slice(0, 4)] = 1; nombres[x.mascota] = 1; });
    selA.innerHTML = '<option value="">Todos</option>' + Object.keys(años).sort().reverse().map(function (a) { return '<option>' + a + '</option>'; }).join('');
    selM.innerHTML = '<option value="">Todas</option>' + Object.keys(nombres).sort().map(function (a) { return '<option>' + e(a) + '</option>'; }).join('');
    function fila(x) {
      var et = ESTPAGO[x.estado], T = { mate: ['success', 'PawMate'], care: ['accent', 'PawCare'], gift: ['violet', 'PawGift'] }[x.tipo];
      return '<details class="ay-row ay-t-' + x.tipo + '" data-y="' + x.fecha.slice(0, 4) + '" data-m="' + e(x.mascota) + '"><summary class="ay-sum"><span class="ay-d c-muted">' + db.fecha(x.fecha) + '</span><span class="ay-t">' + tag(T[0], T[1]) + '</span><span class="ay-c">' + (enlace(x, 'fw-800 td-underline', e(x.mascota)) || '<b>' + e(x.mascota) + '</b>') + '<br><span class="fs-14 c-muted">' + e(concepto(x)) + '</span></span><span class="ay-i fw-800">' + db.eur(x.importe) + '</span><span class="ay-s">' + tag(et[0], et[1]) + '</span><span class="ay-tg btn-link fw-800 c-primary td-underline">Detalle</span></summary>' +
        '<div class="ay-body"><dl class="ay-dl"><div><dt>Forma de pago</dt><dd>' + METODO[x.metodo_pago] + '</dd></div><div><dt>Nº de operación</dt><dd>' + e(x.num_operacion || '—') + '</dd></div><div><dt>Protectora</dt><dd>' + e(x.protectora) + '</dd></div></dl>' + (x.estado === 'COMPLETADO' ? '<button class="btn btn2" type="button" data-notify="Descarga simulada del justificante.">Descargar justificante</button>' : '') + '</div></details>';
    }
    function aplica() { each(cont.children, function (r) { r.classList.toggle('xh', (selA.value && r.getAttribute('data-y') !== selA.value) || (selM.value && r.getAttribute('data-m') !== selM.value)); }); }
    if (PawLink.FILTROS_ACTIVOS) { selA.addEventListener('change', aplica); selM.addEventListener('change', aplica); }
    vermas(cont, pagos, 12, fila);
  });

  /* ══════════ Mis notificaciones ══════════ */
  pantalla('notificaciones', ['/usuario/notificaciones'], function (root, todas) {
    function marcarLeidas() { todas.forEach(function (n) { n.leida = 1; }); }
    if (S.get('pawlink.todasLeidas')) marcarLeidas();
    var card = $(root, '.card.p-8-24'), bar = $(root, '[role=group]'), filtro = '', n = 0, mas = document.createElement('button');
    mas.type = 'button'; mas.className = 'btn btn2 mt-14'; mas.textContent = 'Ver más'; card.parentNode.insertBefore(mas, card.nextSibling);
    var vacio = document.createElement('p'); vacio.className = 'c-muted'; vacio.setAttribute('role', 'status'); card.parentNode.insertBefore(vacio, card.nextSibling);
    function ok(x) { var g = C.grupoNotif(x); return !filtro || (filtro === 'unread' ? !x.leida : (g === filtro || (filtro === 'mate' && g === 'novedad'))); }
    function pinta(reset) {
      if (reset) { n = 0; card.innerHTML = ''; }
      var l = todas.filter(ok); card.insertAdjacentHTML('beforeend', l.slice(n, n + 15).map(function (x, i) { return C.notif(x, n + i === 0); }).join('')); n += 15;
      mas.hidden = n >= l.length; vacio.textContent = l.length ? '' : 'No hay notificaciones con este filtro.';
    }
    var MAPA = { 'Todas': '', 'PawMate': 'mate', 'PawCare': 'care', 'PawGift': 'gift', 'No leídas': 'unread' };
    if (PawLink.FILTROS_ACTIVOS) bar.addEventListener('click', function (ev) { var c = ev.target.closest ? ev.target.closest('.chip') : null; if (!c) return; filtro = MAPA[c.textContent.trim()]; each(bar.querySelectorAll('.chip'), function (x) { x.classList.toggle('on', x === c); }); pinta(true); });
    mas.addEventListener('click', function () { pinta(false); });
    var todasBtn = $(root, 'span.btn.btn2'); if (todasBtn) { todasBtn.setAttribute('role', 'button'); todasBtn.tabIndex = 0; todasBtn.addEventListener('click', function () { S.set('pawlink.todasLeidas', '1'); marcarLeidas(); pinta(true); PawLink.toast.show('Todas las notificaciones marcadas como leídas.', { type: 'ok' }); }); }
    pinta(true);
  });

  /* ══════════ Mis preferidos ══════════ */
  pantalla('preferidos', ['/mascotas'], async function (root, mascotas) {
    await api.cargarSeguidos(true);
    var g = $(root, '.g'), msg = document.createElement('p'); msg.className = 'c-muted'; g.parentNode.insertBefore(msg, g);
    var ms = mascotas.filter(function (m) { return db.sigue(m.id_mascota); }).map(api.vistaMascota);
    g.innerHTML = ms.map(C.mascota).join(''); msg.textContent = ms.length ? '' : 'Todavía no sigues a ninguna mascota. Pulsa el corazón en cualquier ficha para añadirla aquí.';
    g.addEventListener('change', function (ev) { var i = ev.target; if (!i.hasAttribute('data-follow')) return; db.setSigue(i.getAttribute('data-follow'), i.checked);
      if (!i.checked) { var a = i.closest('article'); a.parentNode.removeChild(a); if (!g.children.length) msg.textContent = 'Ya no sigues a ninguna mascota.'; } });
  });

  /* ══════════ Resumen (padrino.html) ══════════ */
  pantalla('resumen', ['/usuario/resumen', '/usuario/apadrinamientos', '/usuario/novedades', '/usuario/pagos'], function (root, resumen, lista, novedades, pagos) {
    var aps = conCancelaciones(lista), vig = aps.filter(vigente), prox = proximosCobros(aps);
    $(root, 'h1').textContent = 'Hola, ' + resumen.nombre;
    var dd = root.querySelectorAll('dl > .card > dd');
    dd[0].textContent = vig.length; dd[1].textContent = db.eur(resumen.aportado_anio); dd[2].textContent = prox.length ? db.fecha(prox[0].proximo_cobro) : '—';
    /* Apadrinamientos vigentes */
    var s1 = $(root, 'section[aria-labelledby=h-4]'), t1 = s1.querySelector('h2'); s1.innerHTML = ''; s1.appendChild(t1);
    s1.insertAdjacentHTML('beforeend', vig.length ? vig.map(function (a) {
      var info = a.estado === 'SUSPENDIDO' ? tag('danger', 'Suspendido por impago') + '<br><a href="mis-datos.html" class="c-primary fw-800 td-underline">Actualizar método de pago</a>' : a.modalidad === 'UNICO_30D' ? '<b>' + db.eur(a.importe_mensual) + '</b> pago único · 30 días<br>Hasta el ' + db.fecha(a.fecha_fin) : '<b>' + db.eur(a.importe_mensual) + '</b> al mes<br>Próximo cobro: ' + db.fecha(a.proximo_cobro);
      return '<div class="d-flex ai-center gap-14 p-14-0 bdt-1-solid-line fwrap-wrap">' + fotoEnlazada(a, 'ph w-64 h-64 r-lg flex-none') + '<div class="flex-1-1-170"><p class="m-0 fw-800">' + e(a.mascota) + '</p><p class="m-0 fs-14 c-muted">' + lugar(a) + '</p></div><p class="m-0 flex-1-1-150 fs-14">' + info + '</p><a href="mis-pawfriends.html" class="fw-800 c-primary td-underline">Gestionar</a></div>'; }).join('') : '<p class="c-muted">Aún no tienes apadrinamientos activos.</p>');
    /* Última novedad de cada mascota apadrinada (vienen ordenadas de la más reciente a la más antigua) */
    var s2 = $(root, 'section[aria-labelledby=h-5]'), t2 = s2.querySelector('h2'); s2.innerHTML = ''; s2.appendChild(t2);
    var nov = vig.map(function (a) { return { a: a, n: novedades.find(function (n) { return n.id_mascota === a.id_mascota; }) }; }).filter(function (x) { return x.n; }).sort(function (x, y) { return x.n.fecha_publicacion < y.n.fecha_publicacion ? 1 : -1; }).slice(0, 3);
    s2.insertAdjacentHTML('beforeend', nov.length ? nov.map(function (x) { return '<div class="d-flex gap-16 mb-12"><figure class="ph w-96 h-96 r-md flex-none"><img class="pic" src="' + e(db.img(x.a.foto)) + '" alt="Foto de ' + e(x.a.mascota) + '"></figure><div><p class="m-0 fs-14 c-muted">' + db.fecha(x.n.fecha_publicacion) + ' · ' + e(x.a.mascota) + ' · ' + e(x.a.protectora) + '</p><b>' + e(x.n.titulo) + '</b> · ' + e(x.n.contenido) + '<div class="mt-10">' + enlace(x.a, 'fw-800 c-primary td-underline', 'Ver su ficha') + '</div></div></div>'; }).join('') : '<p class="c-muted">Todavía no hay novedades.</p>');
    /* Últimos pagos cobrados */
    var s3 = $(root, 'section[aria-labelledby=h-6]'), links = s3.querySelector('.mt-16'), t3 = s3.querySelector('h2'); s3.innerHTML = ''; s3.appendChild(t3);
    s3.insertAdjacentHTML('beforeend', pagos.filter(function (x) { return x.estado === 'COMPLETADO'; }).slice(0, 4).map(function (x) { return '<div class="d-flex gap-14 fwrap-wrap jc-space-between p-12-0 bdt-1-solid-line"><span class="flex-0-0-100 c-muted">' + db.fecha(x.fecha) + '</span><span class="flex-1-1-200 fw-700">' + { mate: 'PawMate', care: 'PawCare', gift: 'PawGift' }[x.tipo] + ' · ' + e(x.mascota) + '</span><span class="fw-800">' + db.eur(x.importe) + '</span></div>'; }).join(''));
    s3.appendChild(links);
  });
})();
