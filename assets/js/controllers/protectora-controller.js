/* PawLink · CONTROLADORES del área de protectora.
     protpanel   → views/protectora/panel.html            (estadísticas, mis mascotas, tratamientos)
     protgifts   → views/protectora/pawgifts-recibidos.html (regalos con sus 6 estados)
   Datos: GET /api/protectora/… (assets/js/models/api.js). La API devuelve siempre los de la protectora de prueba. */
(function () {
  var db = PawLink.db, api = PawLink.api, C = PawLink.cards, e = db.esc, tag = C.tag;
  function $(r, s) { return r.querySelector(s); }
  /* Registra una pantalla: pide los datos, la pinta y muestra un aviso si algo falla */
  function pantalla(nombre, ruta, pinta) {
    PawLink.register(nombre, async function (root) {
      var carga = api.espera(root, 'Cargando tus datos…');
      try { pinta(root, await api.get(ruta)); carga.listo(); }
      catch (error) { console.error(error); carga.error('No se han podido cargar tus datos. Inténtalo de nuevo más tarde.'); }
    });
  }
  /* Estado de PUBLICACIÓN de la ficha (no mezclar con la situación de la mascota, RN-30) */
  var EST = { PUBLICADA: ['success', 'Publicada'], BORRADOR: ['secondary', 'Borrador'], PENDIENTE_REVISION: ['accent', 'En revisión'], PAUSADA: ['secondary', 'Pausada'], ADOPTADA: ['secondary', 'Adoptada'], NO_DISPONIBLE: ['danger', 'No disponible'] };
  var ESTTR = { BORRADOR: ['secondary', 'Borrador'], PENDIENTE_REVISION: ['accent', 'En revisión'], ACTIVO: ['success', 'Publicado'], FINANCIADO: ['success', 'Financiado'], EN_CURSO: ['accent', 'En curso'], COMPLETADO: ['success', 'Completado'], CANCELADO: ['secondary', 'Cancelado'] };

  pantalla('protpanel', '/protectora/panel', function (root, p) {
    $(root, 'h1').textContent = 'Hola, ' + p.nombre;
    var dd = root.querySelectorAll('dl > .card > dd');
    dd[0].textContent = p.mascotas.length; dd[1].textContent = p.num_pawmates; dd[2].textContent = db.eur(p.cobrado_mes); dd[3].textContent = db.eur(p.pendiente);
    /* Mascotas con un tratamiento que todavía necesita dinero */
    var necesitan = p.tratamientos.filter(function (t) { return (t.estado === 'ACTIVO' || t.estado === 'EN_CURSO') && t.recaudado < t.importe_objetivo; }).map(function (t) { return t.id_mascota; });
    /* Mis mascotas: la etiqueta es el estado de la ficha; la situación va aparte */
    var f = $(root, 'form[aria-labelledby=h-5]'), nota = f.querySelector('p.m-12-0-0'), h = f.querySelector('h2');
    f.innerHTML = ''; f.appendChild(h);
    p.mascotas.forEach(function (m) {
      var st = EST[m.estado], edad = api.textoEdad(m.edad_anios);
      f.insertAdjacentHTML('beforeend', '<div class="d-flex ai-center gap-14 p-12-0 bdt-1-solid-line fwrap-wrap"><figure class="ph w-56 h-56 r-md flex-none"><img class="pic" src="' + e(db.img(m.foto)) + '" alt="Foto de ' + e(m.nombre) + '"></figure><div class="flex-1-1-160"><p class="m-0 fw-800">' + e(m.nombre) + '</p><p class="m-0 fs-14 c-muted">' + e(db.especieTxt(m)) + (edad ? ' · ' + edad : '') + '</p></div><p class="m-0 flex-1-1-120 fs-14">' + (necesitan.indexOf(m.id_mascota) > -1 ? 'Necesita tratamiento' : '') + '</p><p class="m-0 flex-0-0-130 fs-14">PawMate: ' + e(m.pawmate || '—') + '</p>' + tag(st[0], st[1]) + '<a href="nueva-mascota.html" class="fw-800 c-primary td-underline">Editar</a></div>');
    });
    f.appendChild(nota);
    /* Tratamientos */
    var s = $(root, 'section[aria-labelledby=h-6]'), head = s.firstElementChild, btn = s.lastElementChild; s.innerHTML = ''; s.appendChild(head);
    p.tratamientos.forEach(function (t) {
      var st = ESTTR[t.estado], pc = api.porcentaje(t);
      s.insertAdjacentHTML('beforeend', '<div class="p-12-0 bdt-1-solid-line"><div class="d-flex jc-space-between ai-center gap-12 fwrap-wrap fw-800"><span>' + e(t.mascota) + ' · ' + e(t.titulo) + '</span>' + tag(st[0], st[1]) + '</div>' + (t.estado === 'BORRADOR' ? '' : '<div class="d-flex jc-space-between gap-12 fwrap-wrap fs-14 m-6-0-0"><span>' + db.eur(t.recaudado) + ' de ' + db.eur(t.importe_objetivo) + '</span></div><div class="bar mt-8" role="progressbar" aria-valuenow="' + pc + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pc + '%"></i></div>') + (t.estado === 'COMPLETADO' ? '<p class="m-6-0-0 fs-14">Falta la factura final. <a href="subir-factura.html" class="fw-800 c-primary td-underline">Subirla</a></p>' : '') + '</div>');
    });
    s.appendChild(btn);
  });

  pantalla('protgifts', '/protectora/regalos', function (root, datos) {
    var PEN = ['PENDIENTE', 'PREPARANDO', 'ENVIADO', 'RECIBIDO_PROTECTORA'];
    var T = { PENDIENTE: ['accent', 'Pendiente de envío'], PREPARANDO: ['accent', 'Preparando'], ENVIADO: ['accent', 'En camino'], RECIBIDO_PROTECTORA: ['accent', 'Recibido · falta entregar'], ENTREGADO_MASCOTA: ['success', 'Entregado'], CANCELADO: ['secondary', 'Cancelado'] };
    var dd = root.querySelectorAll('dl > .card > dd'); dd[0].textContent = datos.por_entregar; dd[1].textContent = datos.entregados_mes;
    root.querySelectorAll('dt')[0].textContent = 'Por entregar a la mascota';
    var gf = $(root, '.gf'), lista = document.createElement('div'); lista.className = 'gf-list';
    var pg = $(gf, '.pg'); pg.parentNode.replaceChild(lista, pg);
    lista.innerHTML = datos.regalos.map(function (g) {
      var t = T[g.estado], pen = PEN.indexOf(g.estado) > -1;
      return '<article class="card p-20 gf-row ' + (pen ? 'gf-pen' : 'gf-ent') + '" data-estado="' + g.estado + '"><div class="d-flex ai-center gap-14 fwrap-wrap"><figure class="ph w-56 h-56 r-md flex-none"><img class="pic" src="' + e(db.img(g.foto)) + '" alt="Foto de ' + e(g.mascota) + '"></figure><div class="flex-1-1-220"><p class="m-0 fw-800 fs-18">' + e(g.producto) + ' · ' + e(g.mascota) + '</p><p class="m-0 fs-14 c-muted">De ' + e(g.donante) + ' · ' + db.fecha(g.fecha_creacion) + ' · ' + db.eur(g.precio) + '</p></div>' + tag(t[0], t[1]) + '</div><div class="mt-14">' +
        (g.estado === 'RECIBIDO_PROTECTORA' ? '<label class="btn btn2 gf-up">Subir foto y marcar como entregado<input type="file" accept="image/*" class="sr"></label>' : g.estado === 'ENTREGADO_MASCOTA' ? '<p class="m-0 fs-14 c-muted">Entregado el ' + db.fecha(g.fecha_actualizacion) + ' · foto enviada al donante.</p>' : g.estado === 'CANCELADO' ? '<p class="m-0 fs-14 c-muted">Regalo cancelado.</p>' : '<p class="m-0 fs-14 c-muted">Aún no ha llegado a la protectora.</p>') + '</div></article>';
    }).join('');
  });
})();
