/* PawLink · CONTROLADOR de la ficha de mascota (views/public/mascota.html?id=…).  data-module="ficha" en <main>.
   Datos: GET /api/mascotas/:id (assets/js/models/api.js). Sin ?id= muestra la primera mascota publicada.
   La API solo devuelve mascotas publicadas y novedades públicas. En la sesión de usuario se añaden sus notificaciones
   y las novedades para colaboradores (GET /api/usuario/…). */
PawLink.register('ficha', async function (root) {
  const db = PawLink.db, api = PawLink.api, e = db.esc, tag = PawLink.cards.tag;
  const carga = api.espera(root, 'Cargando la ficha…');

  try {
    const id = db.param('id') || (await api.get('/mascotas'))[0].id_mascota;
    const mascota = await api.get('/mascotas/' + encodeURIComponent(id));
    const avisos = await datosUsuario(mascota);
    pintarFicha(mascota);
    pintarPanel(mascota);
    pintarHistoria(mascota, avisos);
    carga.listo();
  } catch (error) {
    console.error(error);
    carga.error(error.status === 404 ? 'No hemos encontrado esta mascota.' : 'No se ha podido cargar la ficha. Inténtalo de nuevo más tarde.');
  }

  /* Sesión de usuario: completa las novedades y devuelve sus notificaciones sobre esta mascota */
  async function datosUsuario(m) {
    if (!api.esUsuario()) return [];
    try {
      const [novedades, notificaciones] = await Promise.all([api.get('/usuario/novedades'), api.get('/usuario/notificaciones'), api.cargarSeguidos()]);
      const suyas = novedades.filter(n => n.id_mascota === m.id_mascota);
      if (suyas.length) m.actualizaciones = suyas;
      return notificaciones.filter(n => n.id_mascota === m.id_mascota && !n.id_actualizacion);
    } catch (error) {
      console.error(error);          // la ficha pública se muestra igualmente
      return [];
    }
  }

  /* ── Columna izquierda ── */
  function pintarFicha(m) {
    const SEXO = { HEMBRA: 'Hembra', MACHO: 'Macho' }, ESPECIE = { PERRO: 'Perro', GATO: 'Gato', CONEJO: 'Conejo', OTRO: 'Otro' };
    const foto = db.img(m.imagenes[0] && m.imagenes[0].url), edad = api.textoEdad(m.edad_anios), t = m.tratamiento;
    document.title = 'PawLink – ' + m.nombre;

    const fila = (k, val, full) => '<div' + (full ? ' class="gridcolumn-1-1"' : '') + '><dt class="m-0 fs-13 fw-800 c-muted mb-2">' + k + '</dt><dd class="m-0">' + val + '</dd></div>';
    const miniaturas = m.imagenes.slice(1).map(i => '<div class="ph flex-1 h-90 r-lg"><img class="pic" src="' + e(db.img(i.url)) + '" alt="Foto de ' + e(m.nombre) + '"></div>').join('');
    const situacion = tag('success', 'Publicada') + (t ? ' ' + tag('danger', 'Necesita tratamiento') : '') +
      ' ' + (m.tiene_pawmate ? tag('secondary', 'Tiene PawMate') : tag('success', 'Disponible para apadrinar'));

    const datos = '<section class="card p-24 mb-36" aria-labelledby="h-1"><h2 id="h-1">Datos de la ficha</h2><dl class="d-grid cols-repeat-auto-fi0a3fd gap-18-28">' +
      fila('Nombre', e(m.nombre)) + fila('Especie', ESPECIE[m.especie]) + fila('Raza', e(m.raza || '—')) + fila('Sexo', SEXO[m.sexo] || '—') +
      fila('Fecha de nacimiento', db.fecha(m.fecha_nacimiento)) + fila('Edad aproximada', m.fecha_nacimiento ? '—' : (edad || '—')) +
      fila('Descripción', e(m.descripcion), 1) + fila('Historia', e(m.historia), 1) + fila('Motivo', e(m.motivo_necesidad), 1) +
      fila('Estado', situacion) + fila('Entrada en la protectora', db.fecha(m.fecha_entrada)) +
      fila('Publicación', db.fecha(m.fecha_publicacion)) + fila('Creación', db.fecha(m.fecha_creacion)) + fila('Actualización', db.fecha(m.fecha_actualizacion)) + '</dl></section>';

    let necesita = '';
    if (t) {
      const pct = api.porcentaje(t);
      necesita = '<h2>Necesita ahora</h2><div class="card p-22 mb-36"><div class="d-flex jc-space-between gap-12 fwrap-wrap fw-800"><span>' + e(t.titulo) + (t.urgente ? ' ' + tag('danger', 'Urgente') : '') + '</span><span>' + db.eur(t.recaudado) + ' de ' + db.eur(t.importe_objetivo) + '</span></div>' +
        '<div class="bar m-12-0" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct + '%"></i></div>' +
        (t.estado === 'EN_CURSO' ? '<p class="m-0-0-12 fs-14 c-muted">El tratamiento ya ha empezado; faltan ' + db.eur(t.importe_objetivo - t.recaudado) + ' por cubrir.</p>' : '') +
        '<div class="d-flex jc-space-between gap-12 fwrap-wrap ai-center"><span class="d-flex gap-16 ai-center fwrap-wrap"><a href="../dialogs/ver-presupuesto.html" class="c-primary fw-800 td-underline">Ver presupuesto del veterinario</a><span class="fs-14 c-muted">✔ Revisado por PawLink</span></span><a href="../usuario/aportar-tratamiento.html" class="btn">Ser PawCare</a></div></div>';
    }

    const regalos = m.regalos.length ? '<h2>Regálale algo · PawGift</h2><div class="d-flex gap-16 fwrap-wrap mb-36">' + m.regalos.map(p =>
      '<div class="card flex-1-1-150 p-14"><figure class="ph h-90 r-md mb-10"><img class="ill" src="' + e(db.img(p.imagen_url)) + '" alt="' + e(p.nombre) + '"></figure><h3 class="m-0 fw-800 card-title">' + e(p.nombre) + '</h3><p class="m-0 fs-14">' + db.eur(p.precio) + '</p></div>').join('') + '</div>' : '';

    const novedades = '<h2>Novedades de ' + e(m.nombre) + '</h2>' + (m.actualizaciones.slice(0, 2).map(u =>
      '<div class="card p-20 d-flex gap-16 mb-12"><figure class="ph w-96 h-96 r-md flex-none"><img class="pic" src="' + e(foto) + '" alt="Foto de ' + e(m.nombre) + '"></figure><div><p class="m-0 fs-14 c-muted">' + db.fecha(u.fecha_publicacion) + ' · ' + e(m.protectora) + (u.visibilidad === 'COLABORADORES' ? ' · solo colaboradores' : '') + '</p><p class="m-0 fw-800">' + e(u.titulo) + '</p>' + e(u.contenido) + '</div></div>').join('') || '<p class="c-muted">Aún no hay novedades publicadas.</p>');

    const izq = root.querySelector('.flex-1-1-600');
    izq.innerHTML = '<figure class="ph h-440 r-28"><img class="pic" src="' + e(foto) + '" alt="Foto de ' + e(m.nombre) + '"></figure>' +
      (miniaturas ? '<div class="d-flex gap-12 m-12-0-32">' + miniaturas + '</div>' : '<div class="m-12-0-32"></div>') +
      '<div class="d-flex ai-center jc-space-between gap-16 fwrap-wrap"><h1 class="m-0 ff-display fw-800 fs-48">' + e(m.nombre) + '</h1>' +
      '<label class="fw"><input type="checkbox" class="sr" aria-label="Seguir a ' + e(m.nombre) + '"' + (db.sigue(m.id_mascota) ? ' checked' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg><span class="t1">Seguir</span><span class="t2">Siguiendo</span></label></div>' +
      '<p class="m-4-0-20 c-muted">' + e(db.especieTxt(m)) + (edad ? ' · ' + e(edad) : '') + (m.ciudad ? ' · ' + e(m.ciudad) : '') + ' · <a href="ficha-protectora.html?id=' + e(m.id_protectora) + '" class="c-primary fw-800 td-underline">' + e(m.protectora) + ' ✔ Verificada</a></p>' +
      datos + necesita + regalos + novedades;
    const seguir = izq.querySelector('.fw input');
    seguir.addEventListener('change', () => db.setSigue(m.id_mascota, seguir.checked));
  }

  /* ── Columna derecha: panel PawMate ── */
  function pintarPanel(m) {
    const panel = root.querySelector('section[aria-labelledby=h-2]');
    const btn = panel.querySelector('a.btn'), nota = panel.querySelector('p.ta-center');
    panel.querySelector('h2').textContent = 'Sé PawMate de ' + m.nombre;
    if (!m.tiene_pawmate) {
      nota.textContent = '✔ ' + m.nombre + ' está disponible: solo puede tener un PawMate a la vez.';
      btn.href = '../usuario/pago-apadrinamiento.html?id=' + m.id_mascota;
      return;
    }
    nota.textContent = m.nombre + ' ya tiene PawMate. Puedes seguirla y ayudarla con un tratamiento o un regalo.';
    btn.removeAttribute('href');
    btn.setAttribute('aria-disabled', 'true');
    btn.classList.add('btn--off');
    btn.textContent = 'No disponible para PawMate';
    panel.querySelectorAll('.opt').forEach(b => { b.disabled = true; });
  }

  /* ── Mi Historia: novedades de la mascota y notificaciones del usuario sobre ella ── */
  function pintarHistoria(m, avisos) {
    const hist = root.querySelector('.mt-56'), lista = hist.querySelector('ul.tl'), chips = hist.querySelectorAll('.chip');
    hist.querySelector('.m-0-0-20').textContent = 'Todas las novedades' + (api.esUsuario() ? ' y notificaciones' : '') + ' relacionadas con ' + m.nombre + '.';
    const GRUPO = { mate: ['notif', 'success', 'PawMate'], care: ['trat', 'accent', 'PawCare'], gift: ['regalo', 'secondary', 'PawGift'] };
    const items = m.actualizaciones.map(u => ({ k: 'novedad', fecha: u.fecha_publicacion, tag: tag('violet', 'Novedad'), texto: '<b>' + e(u.titulo) + '</b> · ' + e(u.contenido) }))
      .concat(avisos.map(n => { const g = GRUPO[PawLink.cards.grupoNotif(n)] || ['notif', 'secondary', 'Notificación']; return { k: g[0], fecha: n.fecha_creacion, tag: tag(g[1], g[2]), texto: e(n.mensaje) }; }))
      .sort((a, b) => a.fecha < b.fecha ? 1 : -1);
    lista.innerHTML = items.map(i => '<li data-k="' + i.k + '"><div class="card p-16-20"><div class="d-flex gap-12 ai-center fwrap-wrap mb-6">' + i.tag + '<span class="fs-14 c-muted">' + db.fecha(i.fecha) + '</span></div>' + i.texto + '</div></li>').join('') ||
      '<li><div class="card p-16-20 c-muted">Todavía no hay movimientos que mostrar.</div></li>';
    const MAPA = { 'Todo': '', 'Novedades': 'novedad', 'Notificaciones': 'notif', 'Tratamientos': 'trat', 'Regalos': 'regalo' };
    if (PawLink.FILTROS_ACTIVOS) hist.querySelector('[role=group]').addEventListener('click', ev => {
      const c = ev.target.closest('.chip');
      if (!c) return;
      const k = MAPA[c.textContent.trim()];
      chips.forEach(x => x.classList.toggle('on', x === c));
      Array.from(lista.children).forEach(li => { li.hidden = !!k && li.getAttribute('data-k') !== k; });
    });
  }
});
