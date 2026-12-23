const pool = require('../config/db');

// Tratamientos públicos que todavía necesitan dinero, los urgentes primero.
// Con idProtectora devuelve solo los de esa protectora.
async function buscarTratamientosAbiertos(idProtectora = null) {
  const [tratamientos] = await pool.query(`
    SELECT t.id_tratamiento, t.titulo, t.categoria, t.urgente, t.estado, t.importe_objetivo,
           (SELECT COALESCE(SUM(ap.importe), 0)
            FROM aportacion_tratamiento ap
            INNER JOIN pago pg ON pg.id_pago = ap.id_pago
            WHERE ap.id_tratamiento = t.id_tratamiento
              AND pg.estado = 'COMPLETADO') AS recaudado,
           m.id_mascota, m.nombre AS mascota, i.url AS foto,
           p.id_protectora, p.nombre AS protectora,
           IF(p.ubicacion_publica IS NULL, NULL, p.municipio) AS ciudad
    FROM tratamiento t
    INNER JOIN mascota m ON m.id_mascota = t.id_mascota
    INNER JOIN protectora p ON p.id_protectora = m.id_protectora
    LEFT JOIN mascota_imagen i ON i.id_mascota = m.id_mascota AND i.es_principal = 1
    WHERE t.estado IN ('ACTIVO', 'EN_CURSO')
      AND m.estado = 'PUBLICADA'
      AND p.estado = 'ACTIVO'
      AND (? IS NULL OR p.id_protectora = ?)
    HAVING recaudado < importe_objetivo
    ORDER BY t.urgente DESC, recaudado / importe_objetivo DESC, t.id_tratamiento
  `, [idProtectora, idProtectora]);

  return tratamientos;
}

// GET /api/tratamientos → tratamientos que necesitan ayuda
async function listarTratamientos(req, res) {
  try {
    res.json(await buscarTratamientosAbiertos());
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener los tratamientos' });
  }
}

module.exports = { listarTratamientos, buscarTratamientosAbiertos };
