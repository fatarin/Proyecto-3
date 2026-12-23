const express = require('express');
const { obtenerEstadisticas } = require('../controllers/estadisticas.controller');

const router = express.Router();

router.get('/', obtenerEstadisticas);

module.exports = router;
