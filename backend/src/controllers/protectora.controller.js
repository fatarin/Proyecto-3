const pool = require('../config/db');
const { ID_PROTECTORA, HOY } = require('../config/demo');

// GET /api/protectora/panel → cifras, mascotas y tratamientos de la protectora
async function obtenerPanel(req, res) {
  try {
    const [[protectoras], [cuotas], [mascotas], [tratamientos]] = await Promise.all([
      pool.query('SELECT nombre FROM protectora WHERE id_protectora = ?', [ID_PROTECTORA]),

      // Cuotas cobradas en el mes de referencia y cuotas pendientes
      pool.query(`
        SELECT COALESCE(SUM(IF(pg.estado = 'COMPLETADO'
                               AND DATE_FORMAT(pg.fecha_creacion, '%Y-%m') = ?, c.importe_esperado, 0)), 0) AS cobrado_mes,
               COALESCE(SUM(IF(c.estado = 'PENDIENTE', c.importe_esperado, 0)), 0) AS pendiente
        FROM cuota_apadrinamiento c
        INNER JOIN apadrinamiento a ON a.id_apadrinamiento = c.id_apadrinamiento
        INNER JOIN mascota m ON m.id_mascota = a.id_mascota
        LEFT JOIN pago pg ON pg.id_pago = c.id_pago
        WHERE m.id_protectora = ?
      `, [HOY.slice(0, 7), ID_PROTECTORA]),

      // Del PawMate solo se muestra el nombre y la inicial del apellido
      pool.query(`
        SELECT m.id_mascota, m.nombre, m.especie, m.sexo, m.estado, i.url AS foto,
               COALESCE(m.edad_aproximada,
                        TIMESTAMPDIFF(MONTH, m.fecha_nacimiento, ?)) DIV 12 AS edad_anios,
               a.estado AS estado_apadrinamiento,
               CONCAT(u.nombre, ' ', LEFT(u.apellidos, 1), '.') AS pawmate
        FROM mascota m
        LEFT JOIN mascota_imagen i ON i.id_mascota = m.id_mascota AND i.es_principal = 1
        LEFT JOIN apadrinamiento a ON a.id_mascota = m.id_mascota AND a.estado IN ('ACTIVO', 'SUSPENDIDO')
        LEFT JOIN usuario u ON u.id_usuario = a.id_usuario
        WHERE m.id_protectora = ?
        ORDER BY m.id_mascota
      `, [HOY, ID_PROTECTORA]),

      pool.query(`
        SELECT t.id_tratamiento, t.id_mascota, m.nombre AS mascota, t.titulo, t.estado, t.importe_objetivo,
               (SELECT COALESCE(SUM(ap.importe), 0)
                FROM aportacion_tratamiento ap
                INNER JOIN pago pg ON pg.id_pago = ap.id_pago AND pg.estado = 'COMPLETADO'
                WHERE ap.id_tratamiento = t.id_tratamiento) AS recaudado
        FROM tratamiento t
        INNER JOIN mascota m ON m.id_mascota = t.id_mascota
        WHERE m.id_protectora = ?
        ORDER BY t.id_tratamiento
      `, [ID_PROTECTORA])
    ]);

    if (protectoras.length === 0) {
      return res.status(404).json({ error: 'Protectora no encontrada' });
    }

    res.json({
      nombre: protectoras[0].nombre,
      num_pawmates: mascotas.filter(m => m.estado_apadrinamiento === 'ACTIVO').length,
      ...cuotas[0],
      mascotas,
      tratamientos
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener el panel' });
  }
}

// GET /api/protectora/regalos → regalos recibidos por sus mascotas
async function listarRegalosRecibidos(req, res) {
  try {
    const [regalos] = await pool.query(`
      SELECT r.id_regalo, r.estado, r.precio, r.fecha_creacion, r.fecha_actualizacion,
             c.nombre AS producto, m.nombre AS mascota, i.url AS foto,
             CONCAT(u.nombre, ' ', LEFT(u.apellidos, 1), '.') AS donante
      FROM regalo r
      INNER JOIN catalogo_regalo c ON c.id_producto = r.id_producto
      INNER JOIN mascota m ON m.id_mascota = r.id_mascota
      INNER JOIN usuario u ON u.id_usuario = r.id_usuario
      LEFT JOIN mascota_imagen i ON i.id_mascota = m.id_mascota AND i.es_principal = 1
      WHERE m.id_protectora = ?
      ORDER BY r.fecha_creacion DESC
    `, [ID_PROTECTORA]);

    const mes = HOY.slice(0, 7);
    res.json({
      por_entregar: regalos.filter(r => r.estado === 'RECIBIDO_PROTECTORA').length,
      entregados_mes: regalos.filter(r => r.estado === 'ENTREGADO_MASCOTA'
        && r.fecha_actualizacion.slice(0, 7) === mes).length,
      regalos
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener los regalos recibidos' });
  }
}

module.exports = { obtenerPanel, listarRegalosRecibidos };
