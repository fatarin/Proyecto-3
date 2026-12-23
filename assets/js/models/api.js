/* PawLink · acceso a la API (backend Node/Express).
   La dirección de la API solo se escribe aquí. */
(function (w) {
  var PL = w.PawLink = w.PawLink || {};
  var API_URL = 'http://localhost:3000/api';

  // PawLink.api.get('/mascotas') → datos de la respuesta, o un error si algo falla
  async function get(ruta) {
    const respuesta = await fetch(API_URL + ruta);
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      const error = new Error(datos.error || 'Error al consultar la API');
      error.status = respuesta.status;
      throw error;
    }
    return datos;
  }

  /* Convierte una fila de GET /mascotas en la «vista» que pintan las tarjetas (views/cards.js) */
  function vistaMascota(m) {
    const db = PL.db;
    return {
      m: m, id: m.id_mascota, nombre: m.nombre, foto: db.img(m.foto),
      especieTxt: db.especieTxt(m), edad: textoEdad(m.edad_anios), ciudad: m.ciudad || '',
      protectora: { id_protectora: m.id_protectora, nombre: m.protectora },
      urgente: !!m.urgente, muchoTiempo: !!m.mucho_tiempo, pawmate: !!m.tiene_pawmate,
      url: urlMascota(m.id_mascota)
    };
  }

  /* Lo mismo para una fila de GET /tratamientos */
  function vistaTratamiento(t) {
    return {
      id: t.id_mascota, nombre: t.mascota, foto: PL.db.img(t.foto), ciudad: t.ciudad || '',
      protectora: { id_protectora: t.id_protectora, nombre: t.protectora },
      tratamiento: t, urgente: !!t.urgente, recaudado: t.recaudado, objetivo: t.importe_objetivo,
      pct: porcentaje(t), url: urlMascota(t.id_mascota)
    };
  }

  function textoEdad(anios) { return anios == null ? '' : (anios === 1 ? '1 año' : anios + ' años'); }
  function porcentaje(t) { return Math.min(100, Math.round(t.recaudado / t.importe_objetivo * 100)); }
  function urlMascota(id) { return PL.db.root + 'views/public/mascota.html?id=' + id; }

  /* Fichas: oculta el contenido de ejemplo del HTML y muestra un texto mientras llegan los datos.
     Devuelve { listo(), error(texto) } */
  function espera(root, texto) {
    const contenido = Array.from(root.children).filter(el => !el.matches('a:first-child'));
    const aviso = document.createElement('p');
    aviso.className = 'c-muted mt-20';
    aviso.setAttribute('role', 'status');
    aviso.textContent = texto;
    contenido.forEach(el => el.classList.add('d-none'));
    root.appendChild(aviso);
    return {
      listo: function () { contenido.forEach(el => el.classList.remove('d-none')); aviso.remove(); },
      error: function (t) { aviso.textContent = t; }
    };
  }

  /* ¿Se está usando la web como «Usuario»? (sesión de prueba, core/boot.js) */
  function esUsuario() { return document.documentElement.getAttribute('data-sess') === 'usuario'; }

  /* Carga las mascotas que sigue el usuario de prueba para marcar los corazones.
     Como visitante no se carga nada, salvo que se pida con `siempre`. Si falla, la página sigue funcionando. */
  async function cargarSeguidos(siempre) {
    if (!siempre && !esUsuario()) return;
    try {
      const seguidos = await get('/usuario/preferidos');
      PL.db.fijarSeguidos(seguidos.map(m => m.id_mascota));
    } catch (error) {
      if (siempre) throw error;
      console.error(error);
    }
  }

  PL.api = { get: get, esUsuario: esUsuario, cargarSeguidos: cargarSeguidos, urlMascota: urlMascota, vistaMascota: vistaMascota, vistaTratamiento: vistaTratamiento, textoEdad: textoEdad, porcentaje: porcentaje, espera: espera };
})(window);
