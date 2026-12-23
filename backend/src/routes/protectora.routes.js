const express = require('express');
const { obtenerPanel, listarRegalosRecibidos } = require('../controllers/protectora.controller');

const router = express.Router();

router.get('/panel', obtenerPanel);
router.get('/regalos', listarRegalosRecibidos);

module.exports = router;
