const pool = require('../config/db');

// GET /api/estadisticas → recuento de la portada (sin borradores ni cancelados)
async function obtenerEstadisticas(req, res) {
  try {
    const [filas] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM protectora WHERE estado = 'ACTIVO') AS protectoras,
        (SELECT COUNT(*) FROM mascota
         WHERE estado NOT IN ('BORRADOR', 'PENDIENTE_REVISION')) AS mascotas,
        (SELECT COUNT(*) FROM apadrinamiento WHERE estado = 'ACTIVO') AS apadrinamientos,
        (SELECT COUNT(*) FROM tratamiento
         WHERE estado NOT IN ('BORRADOR', 'PENDIENTE_REVISION', 'CANCELADO')) AS tratamientos,
        (SELECT COUNT(*) FROM regalo WHERE estado <> 'CANCELADO') AS regalos
    `);
    res.json(filas[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener las estadísticas' });
  }
}

module.exports = { obtenerEstadisticas };
