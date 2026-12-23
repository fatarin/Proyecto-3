const express = require('express');
const {
  obtenerResumen,
  listarPagos,
  listarApadrinamientos,
  listarNovedades,
  listarPreferidos,
  listarNotificaciones
} = require('../controllers/usuario.controller');

const router = express.Router();

router.get('/resumen', obtenerResumen);
router.get('/pagos', listarPagos);
router.get('/apadrinamientos', listarApadrinamientos);
router.get('/novedades', listarNovedades);
router.get('/preferidos', listarPreferidos);
router.get('/notificaciones', listarNotificaciones);

module.exports = router;
