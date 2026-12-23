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

  PL.api = { get: get };
})(window);
