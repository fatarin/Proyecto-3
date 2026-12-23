const pool = require('../config/db');

// GET /api/mascotas → mascotas publicadas
async function listarMascotas(req, res) {
  try {
    const [mascotas] = await pool.query(`
      SELECT m.id_mascota, m.nombre, m.especie, m.raza, m.sexo, m.descripcion,
             COALESCE(m.edad_aproximada,
                      TIMESTAMPDIFF(MONTH, m.fecha_nacimiento, CURDATE())) DIV 12 AS edad_anios,
             m.fecha_entrada <= CURDATE() - INTERVAL 12 MONTH AS mucho_tiempo,
             i.url AS foto,
             p.id_protectora, p.nombre AS protectora,
             IF(p.ubicacion_publica IS NULL, NULL, p.municipio) AS ciudad,
             EXISTS (SELECT 1 FROM apadrinamiento a
                     WHERE a.id_mascota = m.id_mascota
                       AND a.estado IN ('ACTIVO', 'SUSPENDIDO')) AS tiene_pawmate,
             t.id_tratamiento, t.titulo AS tratamiento, t.estado AS estado_tratamiento,
             t.urgente, t.importe_objetivo, t.recaudado
      FROM mascota m
      INNER JOIN protectora p ON p.id_protectora = m.id_protectora
      LEFT JOIN mascota_imagen i ON i.id_mascota = m.id_mascota AND i.es_principal = 1
      LEFT JOIN LATERAL (
        SELECT tr.id_tratamiento, tr.titulo, tr.estado, tr.urgente, tr.importe_objetivo,
               (SELECT COALESCE(SUM(ap.importe), 0)
                FROM aportacion_tratamiento ap
                INNER JOIN pago pg ON pg.id_pago = ap.id_pago
                WHERE ap.id_tratamiento = tr.id_tratamiento
                  AND pg.estado = 'COMPLETADO') AS recaudado
        FROM tratamiento tr
        WHERE tr.id_mascota = m.id_mascota AND tr.estado IN ('ACTIVO', 'EN_CURSO')
        HAVING recaudado < tr.importe_objetivo
        ORDER BY tr.urgente DESC, tr.id_tratamiento
        LIMIT 1
      ) t ON TRUE
      WHERE m.estado = 'PUBLICADA' AND p.estado = 'ACTIVO'
      ORDER BY m.id_mascota
    `);
    res.json(mascotas);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener las mascotas' });
  }
}

module.exports = { listarMascotas };