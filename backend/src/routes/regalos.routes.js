const express = require('express');
const { listarRegalos } = require('../controllers/regalos.controller');

const router = express.Router();

router.get('/', listarRegalos);

module.exports = router;
