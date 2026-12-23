const express = require('express');
const { listarProtectoras, obtenerProtectora } = require('../controllers/protectoras.controller');

const router = express.Router();

router.get('/', listarProtectoras);
router.get('/:id', obtenerProtectora);

module.exports = router;
