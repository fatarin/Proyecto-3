const pool = require('../config/db');

// GET /api/regalos → productos activos del catálogo (stock 0 = agotado, NULL = sin límite)
async function listarRegalos(req, res) {
  try {
    const [regalos] = await pool.query(`
      SELECT id_producto, nombre, descripcion, categoria, precio, stock, imagen_url
      FROM catalogo_regalo
      WHERE activo = 1
      ORDER BY id_producto
    `);
    res.json(regalos);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener los regalos' });
  }
}

module.exports = { listarRegalos };
