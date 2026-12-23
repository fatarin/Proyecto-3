const express = require('express');
const { listarMascotas, obtenerMascota } = require('../controllers/mascotas.controller');

const router = express.Router();

router.get('/', listarMascotas);
router.get('/:id', obtenerMascota);

module.exports = router;