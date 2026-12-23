const express = require('express');
const { listarTratamientos } = require('../controllers/tratamientos.controller');

const router = express.Router();

router.get('/', listarTratamientos);

module.exports = router;
