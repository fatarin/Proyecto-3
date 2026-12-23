const pool = require('../config/db');
const { ID_USUARIO, HOY } = require('../config/demo');

// Todos los pagos del usuario: cuotas (mate), aportaciones (care) y regalos (gift)
async function buscarPagos() {
  const [pagos] = await pool.query(`
    SELECT op.tipo, op.fecha, op.importe, op.modalidad, op.numero_cuota, op.periodo, op.detalle,
           pg.id_pago, pg.estado, pg.metodo_pago, pg.id_externo_proveedor AS num_operacion,
           m.id_mascota, m.nombre AS mascota, m.estado = 'PUBLICADA' AS mascota_publicada,
           p.nombre AS protectora
    FROM (
      SELECT 'mate' AS tipo, pc.fecha_creacion AS fecha, pc.importe, a.modalidad,
             c.numero_cuota, c.periodo, NULL AS detalle, c.id_pago, a.id_mascota
      FROM cuota_apadrinamiento c
      INNER JOIN apadrinamiento a ON a.id_apadrinamiento = c.id_apadrinamiento
      INNER JOIN pago pc ON pc.id_pago = c.id_pago
      WHERE a.id_usuario = ?
      UNION ALL
      SELECT 'care', ap.fecha_aportacion, ap.importe, NULL, NULL, NULL, t.titulo, ap.id_pago, t.id_mascota
      FROM aportacion_tratamiento ap
      INNER JOIN tratamiento t ON t.id_tratamiento = ap.id_tratamiento
      WHERE ap.id_usuario = ?
      UNION ALL
      SELECT 'gift', r.fecha_creacion, r.precio, NULL, NULL, NULL, c.nombre, r.id_pago, r.id_mascota
      FROM regalo r
      INNER JOIN catalogo_regalo c ON c.id_producto = r.id_producto
      WHERE r.id_usuario = ?
    ) op
    INNER JOIN pago pg ON pg.id_pago = op.id_pago
    INNER JOIN mascota m ON m.id_mascota = op.id_mascota
    INNER JOIN protectora p ON p.id_protectora = m.id_protectora
    ORDER BY op.fecha DESC, pg.id_pago DESC
  `, [ID_USUARIO, ID_USUARIO, ID_USUARIO]);

  return pagos;
}

// GET /api/usuario/resumen → nombre y totales aportados
async function obtenerResumen(req, res) {
  try {
    const [[usuarios], pagos] = await Promise.all([
      pool.query('SELECT nombre FROM usuario WHERE id_usuario = ?', [ID_USUARIO]),
      buscarPagos()
    ]);
    if (usuarios.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const cobrados = pagos.filter(p => p.estado === 'COMPLETADO');
    const sumar = lista => Math.round(lista.reduce((total, p) => total + p.importe, 0) * 100) / 100;

    res.json({
      nombre: usuarios[0].nombre,
      aportado_anio: sumar(cobrados.filter(p => p.fecha.slice(0, 4) === HOY.slice(0, 4))),
      aportado_total: sumar(cobrados),
      mascotas_ayudadas: new Set(cobrados.map(p => p.id_mascota)).size,
      por_tipo: {
        mate: sumar(cobrados.filter(p => p.tipo === 'mate')),
        care: sumar(cobrados.filter(p => p.tipo === 'care')),
        gift: sumar(cobrados.filter(p => p.tipo === 'gift'))
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener el resumen' });
  }
}

// GET /api/usuario/pagos → historial de pagos
async function listarPagos(req, res) {
  try {
    res.json(await buscarPagos());
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener los pagos' });
  }
}

// GET /api/usuario/apadrinamientos → apadrinamientos vigentes y terminados
async function listarApadrinamientos(req, res) {
  try {
    const [apadrinamientos] = await pool.query(`
      SELECT a.id_apadrinamiento, a.modalidad, a.importe_mensual, a.dia_cobro, a.estado,
             a.fecha_inicio, a.fecha_fin, a.motivo_fin,
             m.id_mascota, m.nombre AS mascota, m.especie, m.sexo,
             m.estado = 'PUBLICADA' AS mascota_publicada,
             i.url AS foto, p.nombre AS protectora,
             IF(p.ubicacion_publica IS NULL, NULL, p.municipio) AS ciudad,

             -- Suspendido: 15 días para regularizar el pago
             IF(a.estado = 'SUSPENDIDO', DATE(a.fecha_actualizacion), NULL) AS suspendido_desde,
             IF(a.estado = 'SUSPENDIDO', DATE(a.fecha_actualizacion) + INTERVAL 15 DAY, NULL) AS fecha_limite,
             GREATEST(0, DATEDIFF(IF(a.estado = 'SUSPENDIDO',
                                     DATE(a.fecha_actualizacion) + INTERVAL 15 DAY,
                                     a.fecha_fin), ?)) AS dias_restantes,

             (SELECT COALESCE(SUM(pg.importe), 0)
              FROM cuota_apadrinamiento c
              INNER JOIN pago pg ON pg.id_pago = c.id_pago AND pg.estado = 'COMPLETADO'
              WHERE c.id_apadrinamiento = a.id_apadrinamiento) AS total_aportado,

             cp.fecha_cobro_esperada AS proximo_cobro, cp.importe_esperado AS proximo_importe,
             cf.periodo AS cuota_fallida, cf.intentos AS intentos_fallidos,

             (SELECT COALESCE(SUM(ap.importe), 0)
              FROM aportacion_tratamiento ap
              INNER JOIN tratamiento t ON t.id_tratamiento = ap.id_tratamiento
              INNER JOIN pago pg ON pg.id_pago = ap.id_pago AND pg.estado = 'COMPLETADO'
              WHERE t.id_mascota = a.id_mascota AND ap.id_usuario = a.id_usuario) AS aportado_tratamientos,

             ur.nombre AS ultimo_regalo, ur.fecha_creacion AS fecha_ultimo_regalo,
             tr.titulo AS tratamiento, tr.importe_objetivo, tr.recaudado
      FROM apadrinamiento a
      INNER JOIN mascota m ON m.id_mascota = a.id_mascota
      INNER JOIN protectora p ON p.id_protectora = m.id_protectora
      LEFT JOIN mascota_imagen i ON i.id_mascota = m.id_mascota AND i.es_principal = 1

      -- Próxima cuota pendiente
      LEFT JOIN LATERAL (
        SELECT c.fecha_cobro_esperada, c.importe_esperado
        FROM cuota_apadrinamiento c
        WHERE c.id_apadrinamiento = a.id_apadrinamiento
          AND c.estado = 'PENDIENTE' AND a.estado = 'ACTIVO'
        ORDER BY c.numero_cuota
        LIMIT 1
      ) cp ON TRUE

      -- Última cuota que no se pudo cobrar
      LEFT JOIN LATERAL (
        SELECT c.periodo, c.intentos
        FROM cuota_apadrinamiento c
        WHERE c.id_apadrinamiento = a.id_apadrinamiento AND c.estado = 'FALLIDA'
        ORDER BY c.numero_cuota DESC
        LIMIT 1
      ) cf ON TRUE

      -- Último regalo del usuario a esta mascota
      LEFT JOIN LATERAL (
        SELECT cr.nombre, r.fecha_creacion
        FROM regalo r
        INNER JOIN catalogo_regalo cr ON cr.id_producto = r.id_producto
        WHERE r.id_mascota = a.id_mascota AND r.id_usuario = a.id_usuario
          AND r.estado <> 'CANCELADO'
        ORDER BY r.fecha_creacion DESC
        LIMIT 1
      ) ur ON TRUE

      -- Tratamiento de la mascota que todavía necesita dinero
      LEFT JOIN LATERAL (
        SELECT t.titulo, t.importe_objetivo,
               (SELECT COALESCE(SUM(ap.importe), 0)
                FROM aportacion_tratamiento ap
                INNER JOIN pago pg ON pg.id_pago = ap.id_pago AND pg.estado = 'COMPLETADO'
                WHERE ap.id_tratamiento = t.id_tratamiento) AS recaudado
        FROM tratamiento t
        WHERE t.id_mascota = a.id_mascota AND t.estado IN ('ACTIVO', 'EN_CURSO')
        HAVING recaudado < t.importe_objetivo
        ORDER BY t.urgente DESC, t.id_tratamiento
        LIMIT 1
      ) tr ON TRUE

      WHERE a.id_usuario = ?
      ORDER BY a.id_apadrinamiento
    `, [HOY, ID_USUARIO]);
    res.json(apadrinamientos);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener los apadrinamientos' });
  }
}

// GET /api/usuario/novedades → novedades de las mascotas a las que apadrina o ayuda.
// Las de COLABORADORES solo se incluyen si ha aportado a un tratamiento o ha hecho un regalo.
async function listarNovedades(req, res) {
  try {
    const [novedades] = await pool.query(`
      SELECT ac.id_actualizacion, ac.id_mascota, ac.titulo, ac.contenido,
             ac.visibilidad, ac.fecha_publicacion
      FROM actualizacion ac
      INNER JOIN mascota m ON m.id_mascota = ac.id_mascota AND m.estado = 'PUBLICADA'
      LEFT JOIN (
        SELECT t.id_mascota
        FROM aportacion_tratamiento ap
        INNER JOIN tratamiento t ON t.id_tratamiento = ap.id_tratamiento
        INNER JOIN pago pg ON pg.id_pago = ap.id_pago AND pg.estado = 'COMPLETADO'
        WHERE ap.id_usuario = ?
        UNION
        SELECT r.id_mascota
        FROM regalo r
        INNER JOIN pago pg ON pg.id_pago = r.id_pago AND pg.estado = 'COMPLETADO'
        WHERE r.id_usuario = ?
      ) col ON col.id_mascota = ac.id_mascota
      WHERE ac.estado = 'PUBLICADA'
        AND ((ac.visibilidad = 'PUBLICA'
              AND (col.id_mascota IS NOT NULL
                   OR ac.id_mascota IN (SELECT id_mascota FROM apadrinamiento WHERE id_usuario = ?)))
             OR (ac.visibilidad = 'COLABORADORES' AND col.id_mascota IS NOT NULL))
      ORDER BY ac.fecha_publicacion DESC
    `, [ID_USUARIO, ID_USUARIO, ID_USUARIO]);
    res.json(novedades);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener las novedades' });
  }
}

// GET /api/usuario/preferidos → mascotas publicadas que sigue
async function listarPreferidos(req, res) {
  try {
    const [preferidos] = await pool.query(`
      SELECT m.id_mascota, m.nombre, s.fecha_seguimiento
      FROM seguimiento_mascota s
      INNER JOIN mascota m ON m.id_mascota = s.id_mascota
      INNER JOIN protectora p ON p.id_protectora = m.id_protectora
      WHERE s.id_usuario = ? AND m.estado = 'PUBLICADA' AND p.estado = 'ACTIVO'
      ORDER BY m.id_mascota
    `, [ID_USUARIO]);
    res.json(preferidos);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener los preferidos' });
  }
}

// GET /api/usuario/notificaciones → notificaciones, las más recientes primero
async function listarNotificaciones(req, res) {
  try {
    const [[notificaciones], [mascotas]] = await Promise.all([
      pool.query(`
        SELECT n.id_notificacion, n.tipo, n.titulo, n.mensaje, n.leida, n.fecha_creacion,
               n.id_actualizacion, ac.id_mascota
        FROM notificacion n
        LEFT JOIN actualizacion ac ON ac.id_actualizacion = n.id_actualizacion
        WHERE n.id_usuario = ?
        ORDER BY n.fecha_creacion DESC, n.id_notificacion DESC
      `, [ID_USUARIO]),
      pool.query(`
        SELECT m.id_mascota, m.nombre, m.estado = 'PUBLICADA' AS publicada, i.url AS foto
        FROM mascota m
        LEFT JOIN mascota_imagen i ON i.id_mascota = m.id_mascota AND i.es_principal = 1
        ORDER BY m.id_mascota
      `)
    ]);

    // La tabla solo enlaza con la mascota en las novedades; en el resto se busca su nombre en el texto
    const palabras = texto => texto.split(/[^\p{L}\p{N}]+/u);
    res.json(notificaciones.map(n => {
      const texto = palabras(n.mensaje + ' ' + n.titulo);
      const mascota = n.id_mascota
        ? mascotas.find(m => m.id_mascota === n.id_mascota)
        : mascotas.find(m => texto.includes(m.nombre));
      return {
        ...n,
        id_mascota: mascota ? mascota.id_mascota : null,
        mascota: mascota ? mascota.nombre : null,
        mascota_publicada: mascota ? mascota.publicada : 0,
        foto: mascota ? mascota.foto : null
      };
    }));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener las notificaciones' });
  }
}

module.exports = {
  obtenerResumen,
  listarPagos,
  listarApadrinamientos,
  listarNovedades,
  listarPreferidos,
  listarNotificaciones
};
