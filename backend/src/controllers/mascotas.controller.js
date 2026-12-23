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

// GET /api/mascotas/:id → ficha completa de una mascota
async function obtenerMascota(req, res) {
  const { id } = req.params;

  // Un id que no sea un número entero no puede existir
  if (!/^\d+$/.test(id)) {
    return res.status(404).json({ error: 'Mascota no encontrada' });
  }

  try {
    // Las mascotas en borrador o en revisión no son públicas
    const [mascotas] = await pool.query(`
      SELECT m.id_mascota, m.nombre, m.especie, m.raza, m.sexo, m.fecha_nacimiento,
             COALESCE(m.edad_aproximada,
                      TIMESTAMPDIFF(MONTH, m.fecha_nacimiento, CURDATE())) DIV 12 AS edad_anios,
             m.descripcion, m.historia, m.motivo_necesidad, m.estado,
             m.fecha_entrada, m.fecha_publicacion, m.fecha_adopcion,
             m.fecha_creacion, m.fecha_actualizacion,
             p.id_protectora, p.nombre AS protectora,
             IF(p.ubicacion_publica IS NULL, NULL, p.municipio) AS ciudad,
             EXISTS (SELECT 1 FROM apadrinamiento a
                     WHERE a.id_mascota = m.id_mascota
                       AND a.estado IN ('ACTIVO', 'SUSPENDIDO')) AS tiene_pawmate
      FROM mascota m
      INNER JOIN protectora p ON p.id_protectora = m.id_protectora
      WHERE m.id_mascota = ?
        AND m.estado NOT IN ('BORRADOR', 'PENDIENTE_REVISION')
        AND p.estado = 'ACTIVO'
    `, [id]);

    if (mascotas.length === 0) {
      return res.status(404).json({ error: 'Mascota no encontrada' });
    }

    // Datos relacionados: las cuatro consultas se lanzan a la vez
    const [[imagenes], [tratamientos], [actualizaciones], [regalos]] = await Promise.all([
      pool.query(`
        SELECT id_imagen, url, es_principal
        FROM mascota_imagen
        WHERE id_mascota = ?
        ORDER BY es_principal DESC, orden
      `, [id]),

      // Tratamiento que todavía necesita dinero (el urgente, primero)
      pool.query(`
        SELECT t.id_tratamiento, t.titulo, t.descripcion, t.estado, t.urgente,
               t.importe_objetivo, COALESCE(SUM(pg.importe), 0) AS recaudado
        FROM tratamiento t
        LEFT JOIN aportacion_tratamiento ap ON ap.id_tratamiento = t.id_tratamiento
        LEFT JOIN pago pg ON pg.id_pago = ap.id_pago AND pg.estado = 'COMPLETADO'
        WHERE t.id_mascota = ? AND t.estado IN ('ACTIVO', 'EN_CURSO')
        GROUP BY t.id_tratamiento
        HAVING recaudado < t.importe_objetivo
        ORDER BY t.urgente DESC, t.id_tratamiento
        LIMIT 1
      `, [id]),

      // Solo las novedades públicas
      pool.query(`
        SELECT id_actualizacion, titulo, contenido, fecha_publicacion
        FROM actualizacion
        WHERE id_mascota = ? AND estado = 'PUBLICADA' AND visibilidad = 'PUBLICA'
        ORDER BY fecha_publicacion DESC
      `, [id]),

      pool.query(`
        SELECT c.id_producto, c.nombre, c.precio, c.imagen_url, pm.recomendado
        FROM producto_mascota pm
        INNER JOIN catalogo_regalo c ON c.id_producto = pm.id_producto
        WHERE pm.id_mascota = ? AND c.activo = 1
        ORDER BY pm.recomendado DESC, c.id_producto
        LIMIT 4
      `, [id])
    ]);

    res.json({
      ...mascotas[0],
      imagenes,
      tratamiento: tratamientos[0] || null,
      actualizaciones,
      regalos
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener la mascota' });
  }
}

module.exports = { listarMascotas, obtenerMascota };