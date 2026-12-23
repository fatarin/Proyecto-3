/* PawLink · CONTROLADOR del recuento de la portada (index.html).  data-module="recuento" en la lista de cifras.
   Datos: GET /api/estadisticas. Cada cifra lleva data-cifra="protectoras|mascotas|…". Si la API falla, se queda el guion. */
PawLink.register('recuento', async function (root) {
  try {
    const cifras = await PawLink.api.get('/estadisticas');
    root.querySelectorAll('[data-cifra]').forEach(el => { el.textContent = cifras[el.getAttribute('data-cifra')]; });
  } catch (error) {
    console.error(error);
  }
});
