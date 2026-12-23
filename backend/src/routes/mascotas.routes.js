const express = require('express');
const { listarMascotas } = require('../controllers/mascotas.controller');

const router = express.Router();

router.get('/', listarMascotas);

module.exports = router;