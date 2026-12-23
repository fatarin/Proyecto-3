/* PawLink · CONTROLADOR del catálogo PawGift (views/public/regalos.html).  data-module="regalos" en <main>.
   Datos: GET /api/regalos (assets/js/models/api.js), que solo devuelve los productos activos. Filtra por categoría. */
PawLink.register('regalos', async function (root) {
  var C = PawLink.cards;
  var grid = root.querySelector('.g'), bar = root.querySelector('[role=group][aria-label=Filtros]');
  if (!grid || !bar) return;
  Array.prototype.forEach.call(root.querySelectorAll('input[name=pg], .pg-nav'), function (n) { n.parentNode.removeChild(n); });
  var productos, actual = '';
  grid.textContent = 'Cargando regalos…';
  try {
    productos = await PawLink.api.get('/regalos');
  } catch (error) {
    console.error(error);
    grid.textContent = 'No se han podido cargar los regalos. Inténtalo de nuevo más tarde.';
    return;
  }
  /* Un chip por cada categoría que tenga algún producto */
  var cats = ['ALIMENTACION', 'JUGUETES', 'DESCANSO', 'HIGIENE', 'SALUD', 'ACCESORIOS', 'OTROS']
    .filter(function (c) { return productos.some(function (p) { return p.categoria === c; }); });
  bar.innerHTML = '<button class="chip on" type="button" data-c="">Todo</button>' + cats.map(function (c) { return '<button class="chip" type="button" data-c="' + c + '">' + C.CATTXT[c] + '</button>'; }).join('');
  function render() {
    grid.innerHTML = productos.filter(function (p) { return !actual || p.categoria === actual; }).map(C.regalo).join('');
    Array.prototype.forEach.call(bar.querySelectorAll('.chip'), function (c) { c.classList.toggle('on', c.getAttribute('data-c') === actual); });
  }
  if (PawLink.FILTROS_ACTIVOS) bar.addEventListener('click', function (ev) { var c = ev.target.closest ? ev.target.closest('.chip') : null; if (c) { actual = c.getAttribute('data-c'); render(); } });
  render();
  if (PawLink.pager) PawLink.pager.attach({ grid: grid, nav: root.querySelector('.pgn'), per: 8, nombre: 'regalos' });   // paginación real (8 por página)
});
