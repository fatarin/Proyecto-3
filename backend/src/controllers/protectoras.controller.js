const pool = require('../config/db');
const { buscarTratamientosAbiertos } = require('./tratamientos.controller');

// GET /api/protectoras → protectoras activas
async function listarProtectoras(req, res) {
  try {
    const [[protectoras], tratamientos] = await Promise.all([
      pool.query(`
        SELECT p.id_protectora, p.nombre, p.tipo, p.descripcion, p.logo_url,
               IF(p.ubicacion_publica IS NULL, NULL, p.municipio) AS ciudad,
               COUNT(m.id_mascota) AS num_mascotas
        FROM protectora p
        LEFT JOIN mascota m ON m.id_protectora = p.id_protectora AND m.estado = 'PUBLICADA'
        WHERE p.estado = 'ACTIVO'
        GROUP BY p.id_protectora
        ORDER BY p.nombre
      `),
      buscarTratamientosAbiertos()
    ]);

    // Para el filtro «Con tratamientos activos»
    const conTratamiento = new Set(tratamientos.map(t => t.id_protectora));

    res.json(protectoras.map(p => ({
      ...p,
      tiene_tratamientos: conTratamiento.has(p.id_protectora) ? 1 : 0
    })));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener las protectoras' });
  }
}

// GET /api/protectoras/:id → ficha completa de una protectora
async function obtenerProtectora(req, res) {
  const { id } = req.params;

  // Un id que no sea un número entero no puede existir
  if (!/^\d+$/.test(id)) {
    return res.status(404).json({ error: 'Protectora no encontrada' });
  }

  try {
    // Solo datos públicos: nunca nombre_legal, nif_cif ni password_hash
    const [protectoras] = await pool.query(`
      SELECT p.id_protectora, p.nombre, p.tipo, p.anio_fundacion, p.descripcion,
             p.logo_url, p.web, p.email, p.telefono,
             IF(p.ubicacion_publica IS NULL, NULL, p.municipio) AS ciudad,
             IF(p.ubicacion_publica IS NULL, NULL, p.provincia) AS provincia,
             (SELECT COUNT(*) FROM mascota m
              WHERE m.id_protectora = p.id_protectora
                AND m.estado = 'ADOPTADA') AS num_adoptadas,
             (SELECT COUNT(*) FROM apadrinamiento a
              INNER JOIN mascota m ON m.id_mascota = a.id_mascota
              WHERE m.id_protectora = p.id_protectora
                AND a.estado = 'ACTIVO') AS num_pawmates
      FROM protectora p
      WHERE p.id_protectora = ? AND p.estado = 'ACTIVO'
    `, [id]);

    if (protectoras.length === 0) {
      return res.status(404).json({ error: 'Protectora no encontrada' });
    }

    // Datos relacionados: las tres consultas se lanzan a la vez
    const [[mascotas], tratamientos, [aportaciones]] = await Promise.all([
      pool.query(`
        SELECT m.id_mascota, m.nombre, m.especie, m.sexo,
               COALESCE(m.edad_aproximada,
                        TIMESTAMPDIFF(MONTH, m.fecha_nacimiento, CURDATE())) DIV 12 AS edad_anios,
               i.url AS foto,
               EXISTS (SELECT 1 FROM apadrinamiento a
                       WHERE a.id_mascota = m.id_mascota
                         AND a.estado IN ('ACTIVO', 'SUSPENDIDO')) AS tiene_pawmate
        FROM mascota m
        LEFT JOIN mascota_imagen i ON i.id_mascota = m.id_mascota AND i.es_principal = 1
        WHERE m.id_protectora = ? AND m.estado = 'PUBLICADA'
        ORDER BY m.id_mascota
      `, [id]),

      buscarTratamientosAbiertos(id),

      // Total recibido cada año: cuotas, aportaciones a tratamientos y regalos ya pagados
      pool.query(`
        SELECT YEAR(pg.fecha_creacion) AS anio, SUM(pg.importe) AS total
        FROM (
          SELECT c.id_pago, a.id_mascota
          FROM cuota_apadrinamiento c
          INNER JOIN apadrinamiento a ON a.id_apadrinamiento = c.id_apadrinamiento
          WHERE c.estado = 'COBRADA'
          UNION ALL
          SELECT ap.id_pago, t.id_mascota
          FROM aportacion_tratamiento ap
          INNER JOIN tratamiento t ON t.id_tratamiento = ap.id_tratamiento
          UNION ALL
          SELECT r.id_pago, r.id_mascota
          FROM regalo r
        ) op
        INNER JOIN pago pg ON pg.id_pago = op.id_pago AND pg.estado = 'COMPLETADO'
        INNER JOIN mascota m ON m.id_mascota = op.id_mascota
        WHERE m.id_protectora = ?
        GROUP BY anio
        ORDER BY anio DESC
      `, [id])
    ]);

    res.json({
      ...protectoras[0],
      mascotas,
      tratamientos,
      aportaciones
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener la protectora' });
  }
}

module.exports = { listarProtectoras, obtenerProtectora };
