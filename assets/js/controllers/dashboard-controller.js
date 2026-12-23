/* PawLink · CONTROLADOR del Dashboard (index.html).  Módulo en <div id="dashboard" data-module="dashboard">.
   Datos: GET /api/mascotas (assets/js/models/api.js).
   Muestra hasta 6 mascotas con un tratamiento que aún necesita ayuda, las urgentes primero. */
PawLink.register('dashboard', async function (root) {
  const db = PawLink.db;
  const list = root.querySelector('#dash-cards');
  const tpl = document.getElementById('tpl-card-pawfriend');
  const search = root.querySelector('#dash-q');

  function porcentaje(m) {
    return Math.min(100, Math.round(m.recaudado / m.importe_objetivo * 100));
  }

  /* Pide las mascotas a la API y elige las que se muestran en la portada */
  async function getData() {
    const mascotas = await PawLink.api.get('/mascotas');
    return mascotas
      .filter(m => m.id_tratamiento)
      .sort((a, b) => (b.urgente - a.urgente) || (porcentaje(b) - porcentaje(a)))
      .slice(0, 6);
  }

  /* Crea una tarjeta clonando el <template> y rellenando los [data-field] */
  function card(m) {
    const el = tpl.content.firstElementChild.cloneNode(true);
    const campo = nombre => el.querySelector('[data-field=' + nombre + ']');
    const pct = porcentaje(m);

    el.setAttribute('data-id', m.id_mascota);
    el.querySelector('.hrt').title = 'Seguir a ' + m.nombre;

    const seguir = campo('seguir');
    seguir.setAttribute('aria-label', 'Seguir a ' + m.nombre);
    seguir.checked = db.sigue(m.id_mascota);
    seguir.addEventListener('change', () => db.setSigue(m.id_mascota, seguir.checked));

    campo('foto').src = db.img(m.foto);
    campo('foto').alt = 'Foto de ' + m.nombre;
    campo('nombre').textContent = m.nombre;
    campo('tratamiento').textContent = m.tratamiento;
    campo('protectora').textContent = m.protectora;
    campo('ciudad').textContent = m.ciudad || 'Ubicación reservada';
    campo('progreso').setAttribute('aria-valuenow', pct);
    campo('barra').style.width = pct + '%';
    campo('recaudado').textContent = db.eur(m.recaudado).replace(' €', '');
    campo('objetivo').textContent = db.eur(m.importe_objetivo).replace(' €', '');
    campo('enlace').href = 'views/public/mascota.html?id=' + m.id_mascota;
    return el;
  }

  /* Carga inicial */
  list.textContent = 'Cargando mascotas…';
  try {
    await PawLink.api.cargarSeguidos();
    const mascotas = await getData();
    list.replaceChildren(...mascotas.map(card));
    if (search) search.dispatchEvent(new Event('input'));   // aplica el buscador a las tarjetas nuevas
  } catch (error) {
    console.error(error);
    list.textContent = 'No se han podido cargar las mascotas. Inténtalo de nuevo más tarde.';
  }
});
