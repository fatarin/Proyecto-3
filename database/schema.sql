-- ============================================================
-- PawLink · schema.sql
-- Crea la base de datos y sus 18 tablas (MySQL 8.0.16 o posterior).
-- Origen: docs/tablas_sql. El orden importa: cada tabla se crea
-- después de las tablas a las que hace referencia.
--
-- El script no borra nada: si las tablas ya existen, da error.
-- En un MySQL alojado donde la base de datos ya esté creada,
-- omite CREATE DATABASE y pon su nombre en USE.
-- ============================================================

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS pawlink
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE pawlink;


-- ------------------------------------------------------------
-- 1. Tablas sin claves foráneas
-- ------------------------------------------------------------

CREATE TABLE usuario (
  id_usuario           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre               VARCHAR(100)    NOT NULL,
  apellidos            VARCHAR(150)    NOT NULL,
  email                VARCHAR(254)    NOT NULL,
  password_hash        CHAR(60) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  rol                  ENUM('USUARIO','ADMIN') NOT NULL DEFAULT 'USUARIO',
  telefono             VARCHAR(16) CHARACTER SET ascii NULL,
  foto_url             VARCHAR(255)    NULL,
  email_verificado     TINYINT(1)      NOT NULL DEFAULT 0,
  estado               ENUM('PENDIENTE','ACTIVO','BLOQUEADO','BAJA')
                                       NOT NULL DEFAULT 'PENDIENTE',
  fecha_creacion       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                       ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario),
  UNIQUE KEY uq_usuario_email (email),
  CONSTRAINT chk_usuario_telefono
    CHECK (telefono IS NULL OR telefono REGEXP '^\\+?[0-9]{6,15}$'),
  CONSTRAINT chk_usuario_estado_email CHECK (
        (estado = 'PENDIENTE' AND email_verificado = 0)
     OR (estado = 'ACTIVO'    AND email_verificado = 1)
     OR (estado IN ('BLOQUEADO','BAJA'))
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE protectora (
  id_protectora        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre               VARCHAR(150)    NOT NULL,
  nombre_legal         VARCHAR(200)    NOT NULL,
  tipo                 ENUM('ASOCIACION','FUNDACION','PROTECTORA',
                            'REFUGIO','OTRO') NOT NULL,
  nif_cif              CHAR(9) CHARACTER SET ascii COLLATE ascii_bin NULL,
  anio_fundacion       YEAR            NULL,
  descripcion          VARCHAR(2000)   NULL,
  email                VARCHAR(254)    NOT NULL,
  password_hash        CHAR(60) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  telefono             VARCHAR(16) CHARACTER SET ascii NOT NULL,
  web                  VARCHAR(255) CHARACTER SET ascii NULL,
  direccion            VARCHAR(200)    NOT NULL,
  municipio            VARCHAR(60)     NOT NULL,
  provincia            VARCHAR(60)     NOT NULL,
  codigo_postal        CHAR(5) CHARACTER SET ascii NOT NULL,
  ubicacion_publica    VARCHAR(255)    NULL,
  logo_url             VARCHAR(255)    NULL,
  estado               ENUM('PENDIENTE','RECHAZADA','ACTIVO','BLOQUEADO','BAJA')
                                       NOT NULL DEFAULT 'PENDIENTE',
  fecha_creacion       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                       ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_protectora),
  UNIQUE KEY uq_protectora_email (email),
  UNIQUE KEY uq_protectora_nif (nif_cif),
  KEY idx_protectora_estado_nombre (estado, nombre),
  CONSTRAINT chk_protectora_nif
    CHECK (nif_cif IS NULL OR nif_cif REGEXP '^[A-Z0-9]{9}$'),
  CONSTRAINT chk_protectora_telefono
    CHECK (telefono REGEXP '^\\+?[0-9]{6,15}$'),
  CONSTRAINT chk_protectora_cp
    CHECK (codigo_postal REGEXP '^[0-9]{5}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE catalogo_regalo (
  id_producto     BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT,
  nombre          VARCHAR(150)      NOT NULL,
  descripcion     VARCHAR(1000)     NOT NULL,
  categoria       ENUM('ALIMENTACION','JUGUETES','DESCANSO','HIGIENE',
                       'SALUD','ACCESORIOS','OTROS')
                                    NOT NULL,
  precio          DECIMAL(6,2)      NOT NULL,
  stock           SMALLINT UNSIGNED NULL,
  imagen_url      VARCHAR(255)      NULL,
  activo          TINYINT(1)        NOT NULL DEFAULT 1,
  fecha_creacion  TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_producto),
  KEY idx_catalogo_activo_categoria (activo, categoria),
  CONSTRAINT chk_catalogo_precio CHECK (precio > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


-- ------------------------------------------------------------
-- 2. Dependen de usuario o protectora
-- ------------------------------------------------------------

CREATE TABLE cuenta_bancaria_protectora (
  id_cuenta            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_protectora        BIGINT UNSIGNED NOT NULL,
  titular              VARCHAR(200)    NOT NULL,
  iban                 VARCHAR(34) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  estado_verificacion  ENUM('PENDIENTE','VERIFICADA','RECHAZADA')
                                       NOT NULL DEFAULT 'PENDIENTE',
  habilitada           TINYINT(1)      NOT NULL DEFAULT 0,
  fecha_creacion       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_cuenta),
  UNIQUE KEY uq_cuenta_iban (iban),
  UNIQUE KEY uq_cuenta_habilitada ((CASE WHEN habilitada = 1 THEN id_protectora END)),
  KEY idx_cuenta_protectora (id_protectora),
  CONSTRAINT fk_cuenta_protectora FOREIGN KEY (id_protectora)
    REFERENCES protectora (id_protectora) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_cuenta_iban
    CHECK (iban REGEXP '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  CONSTRAINT chk_cuenta_habilitada
    CHECK (habilitada = 0 OR estado_verificacion = 'VERIFICADA')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE verificacion_protectora (
  id_verificacion   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_protectora     BIGINT UNSIGNED NOT NULL,
  estado            ENUM('PENDIENTE','EN_REVISION','VERIFICADA','RECHAZADA')
                                    NOT NULL DEFAULT 'PENDIENTE',
  observaciones     VARCHAR(2000)   NULL,
  fecha_inicio      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_resolucion  TIMESTAMP       NULL DEFAULT NULL,
  PRIMARY KEY (id_verificacion),
  KEY idx_verificacion_protectora (id_protectora, fecha_inicio),
  KEY idx_verificacion_estado (estado, fecha_inicio),
  CONSTRAINT fk_verificacion_protectora FOREIGN KEY (id_protectora)
    REFERENCES protectora (id_protectora) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_verificacion_resolucion CHECK (
       (estado IN ('PENDIENTE','EN_REVISION') AND fecha_resolucion IS NULL)
    OR (estado IN ('VERIFICADA','RECHAZADA')  AND fecha_resolucion IS NOT NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE solicitud_baja (
  id_solicitud      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tipo              ENUM('USUARIO','PROTECTORA') NOT NULL,
  id_usuario        BIGINT UNSIGNED NULL,
  id_protectora     BIGINT UNSIGNED NULL,
  motivo            ENUM('CESE_ACTIVIDAD','FUSION_O_CAMBIO_ENTIDAD',
                         'INSATISFACCION_SERVICIO','FALTA_DE_USO','PRIVACIDAD',
                         'DIFICULTAD_DE_USO','OTRO') NOT NULL,
  comentario        VARCHAR(1000)   NULL,
  solicitante       VARCHAR(150)    NULL,
  estado            ENUM('PENDIENTE','APROBADA','RECHAZADA','CANCELADA')
                                    NOT NULL DEFAULT 'PENDIENTE',
  fecha_solicitud   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_resolucion  TIMESTAMP       NULL DEFAULT NULL,
  observaciones     VARCHAR(1000)   NULL,
  PRIMARY KEY (id_solicitud),
  UNIQUE KEY uq_solicitud_pendiente
    ((CASE WHEN estado = 'PENDIENTE' THEN id_protectora END)),
  KEY idx_solicitud_estado_fecha (estado, fecha_solicitud),
  KEY idx_solicitud_usuario (id_usuario),
  KEY idx_solicitud_protectora (id_protectora),
  CONSTRAINT fk_solicitud_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_solicitud_protectora FOREIGN KEY (id_protectora)
    REFERENCES protectora (id_protectora) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_solicitud_sujeto CHECK (
       (tipo = 'USUARIO'    AND id_usuario IS NOT NULL AND id_protectora IS NULL)
    OR (tipo = 'PROTECTORA' AND id_protectora IS NOT NULL AND id_usuario IS NULL)
  ),
  CONSTRAINT chk_solicitud_resolucion CHECK (
    (estado = 'PENDIENTE' AND fecha_resolucion IS NULL)
    OR (estado <> 'PENDIENTE' AND fecha_resolucion IS NOT NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE mascota (
  id_mascota           BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  id_protectora        BIGINT UNSIGNED  NOT NULL,
  nombre               VARCHAR(60)      NOT NULL,
  especie              ENUM('PERRO','GATO','CONEJO','OTRO') NOT NULL,
  raza                 VARCHAR(60)      NULL,
  sexo                 ENUM('MACHO','HEMBRA','DESCONOCIDO')
                                        NOT NULL DEFAULT 'DESCONOCIDO',
  fecha_nacimiento     DATE             NULL,
  edad_aproximada      SMALLINT UNSIGNED NULL,
  descripcion          VARCHAR(2000)    NULL,
  historia             TEXT             NULL,
  motivo_necesidad     VARCHAR(1000)    NULL,
  estado               ENUM('BORRADOR','PENDIENTE_REVISION','PUBLICADA',
                            'PAUSADA','ADOPTADA','NO_DISPONIBLE')
                                        NOT NULL DEFAULT 'BORRADOR',
  fecha_entrada        DATE             NULL,
  fecha_publicacion    TIMESTAMP        NULL DEFAULT NULL,
  fecha_adopcion       DATE             NULL,
  fecha_creacion       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                        ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_mascota),
  KEY idx_mascota_protectora_estado (id_protectora, estado),
  KEY idx_mascota_estado_publicacion (estado, fecha_publicacion),
  CONSTRAINT fk_mascota_protectora FOREIGN KEY (id_protectora)
    REFERENCES protectora (id_protectora) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_mascota_edad
    CHECK (fecha_nacimiento IS NULL OR edad_aproximada IS NULL),
  CONSTRAINT chk_mascota_publicacion
    CHECK (estado <> 'PUBLICADA' OR fecha_publicacion IS NOT NULL),
  CONSTRAINT chk_mascota_adopcion
    CHECK (fecha_adopcion IS NULL OR estado = 'ADOPTADA')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE pago (
  id_pago               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario            BIGINT UNSIGNED NOT NULL,
  tipo_operacion        ENUM('CUOTA','APORTACION','REGALO') NOT NULL,
  importe               DECIMAL(8,2)    NOT NULL,
  moneda                CHAR(3) CHARACTER SET ascii NOT NULL DEFAULT 'EUR',
  metodo_pago           ENUM('TARJETA','BIZUM') NOT NULL,
  proveedor             VARCHAR(30) CHARACTER SET ascii NOT NULL,
  id_externo_proveedor  VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NULL,
  estado                ENUM('PENDIENTE','COMPLETADO','FALLIDO','REEMBOLSADO')
                                        NOT NULL DEFAULT 'PENDIENTE',
  fecha_creacion        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                        ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_pago),
  UNIQUE KEY uq_pago_tipo (id_pago, tipo_operacion),
  UNIQUE KEY uq_pago_externo (proveedor, id_externo_proveedor),
  KEY idx_pago_usuario_fecha (id_usuario, fecha_creacion),
  CONSTRAINT fk_pago_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_pago_importe CHECK (importe > 0),
  CONSTRAINT chk_pago_moneda  CHECK (moneda REGEXP '^[A-Z]{3}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


-- ------------------------------------------------------------
-- 3. Dependen de mascota
-- ------------------------------------------------------------

CREATE TABLE mascota_imagen (
  id_imagen       BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  id_mascota      BIGINT UNSIGNED  NOT NULL,
  url             VARCHAR(255)     NOT NULL,
  orden           TINYINT UNSIGNED NOT NULL DEFAULT 0,
  es_principal    TINYINT(1)       NOT NULL DEFAULT 0,
  fecha_creacion  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_imagen),
  KEY idx_imagen_mascota_orden (id_mascota, orden),
  UNIQUE KEY uq_imagen_principal ((CASE WHEN es_principal = 1 THEN id_mascota END)),
  CONSTRAINT fk_imagen_mascota FOREIGN KEY (id_mascota)
    REFERENCES mascota (id_mascota) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE seguimiento_mascota (
  id_usuario         BIGINT UNSIGNED NOT NULL,
  id_mascota         BIGINT UNSIGNED NOT NULL,
  fecha_seguimiento  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario, id_mascota),
  KEY idx_seguimiento_mascota (id_mascota),
  CONSTRAINT fk_seguimiento_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_seguimiento_mascota FOREIGN KEY (id_mascota)
    REFERENCES mascota (id_mascota) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE producto_mascota (
  id_producto     BIGINT UNSIGNED NOT NULL,
  id_mascota      BIGINT UNSIGNED NOT NULL,
  recomendado     TINYINT(1)      NOT NULL DEFAULT 0,
  motivo          VARCHAR(255)    NULL,
  fecha_creacion  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_producto, id_mascota),
  KEY idx_prodmascota_mascota (id_mascota),
  CONSTRAINT fk_prodmascota_producto FOREIGN KEY (id_producto)
    REFERENCES catalogo_regalo (id_producto) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_prodmascota_mascota FOREIGN KEY (id_mascota)
    REFERENCES mascota (id_mascota) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE apadrinamiento (
  id_apadrinamiento    BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  id_usuario           BIGINT UNSIGNED  NOT NULL,
  id_mascota           BIGINT UNSIGNED  NOT NULL,
  modalidad            ENUM('MENSUAL','UNICO_30D') NOT NULL DEFAULT 'MENSUAL',
  importe_mensual      DECIMAL(6,2)     NOT NULL,
  dia_cobro            TINYINT UNSIGNED NOT NULL,
  estado               ENUM('ACTIVO','SUSPENDIDO','CANCELADO','FINALIZADO')
                                        NOT NULL DEFAULT 'ACTIVO',
  fecha_inicio         DATE             NOT NULL,
  fecha_fin            DATE             NULL,
  motivo_fin           VARCHAR(500)     NULL,
  fecha_creacion       TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                        ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_apadrinamiento),
  UNIQUE KEY uq_apadrinamiento_vigente
    ((CASE WHEN estado IN ('ACTIVO','SUSPENDIDO') THEN id_mascota END)),
  KEY idx_apadrinamiento_usuario (id_usuario, estado),
  KEY idx_apadrinamiento_mascota (id_mascota, estado),
  CONSTRAINT fk_apadrinamiento_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_apadrinamiento_mascota FOREIGN KEY (id_mascota)
    REFERENCES mascota (id_mascota) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_apadrinamiento_importe CHECK (importe_mensual > 0),
  CONSTRAINT chk_apadrinamiento_dia CHECK (dia_cobro BETWEEN 1 AND 28),
  CONSTRAINT chk_apadrinamiento_fechas
    CHECK (fecha_fin IS NULL OR fecha_fin >= fecha_inicio),
  CONSTRAINT chk_apadrinamiento_fin CHECK (
       (modalidad = 'MENSUAL'   AND estado IN ('ACTIVO','SUSPENDIDO') AND fecha_fin IS NULL)
    OR (modalidad = 'UNICO_30D' AND estado = 'ACTIVO' AND fecha_fin IS NOT NULL)
    OR (estado IN ('CANCELADO','FINALIZADO') AND fecha_fin IS NOT NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE tratamiento (
  id_tratamiento           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_mascota               BIGINT UNSIGNED NOT NULL,
  titulo                   VARCHAR(150)    NOT NULL,
  descripcion              VARCHAR(2000)   NULL,
  motivo                   VARCHAR(1000)   NULL,
  importe_objetivo         DECIMAL(8,2)    NULL,
  categoria                ENUM('CIRUGIA','CUIDADOS') NOT NULL,
  urgente                  TINYINT(1)      NOT NULL DEFAULT 0,
  estado                   ENUM('BORRADOR','PENDIENTE_REVISION','ACTIVO',
                                'FINANCIADO','EN_CURSO','COMPLETADO','CANCELADO')
                                           NOT NULL DEFAULT 'BORRADOR',
  fecha_inicio             DATE            NULL,
  fecha_fin                DATE            NULL,
  informacion_veterinaria  VARCHAR(2000)   NULL,
  fecha_creacion           TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_tratamiento),
  KEY idx_tratamiento_mascota (id_mascota, estado),
  KEY idx_tratamiento_estado (estado, fecha_creacion),
  CONSTRAINT fk_tratamiento_mascota FOREIGN KEY (id_mascota)
    REFERENCES mascota (id_mascota) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_tratamiento_importe
    CHECK (importe_objetivo IS NULL OR importe_objetivo > 0),
  CONSTRAINT chk_tratamiento_objetivo
    CHECK (estado = 'BORRADOR' OR importe_objetivo IS NOT NULL),
  CONSTRAINT chk_tratamiento_fechas
    CHECK (fecha_fin IS NULL OR fecha_inicio IS NULL OR fecha_fin >= fecha_inicio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE actualizacion (
  id_actualizacion   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_mascota         BIGINT UNSIGNED NOT NULL,
  titulo             VARCHAR(200)    NOT NULL,
  contenido          TEXT            NOT NULL,
  visibilidad        ENUM('PUBLICA','COLABORADORES','PRIVADA')
                                     NOT NULL DEFAULT 'PUBLICA',
  estado             ENUM('BORRADOR','PUBLICADA','ARCHIVADA')
                                     NOT NULL DEFAULT 'BORRADOR',
  fecha_publicacion  TIMESTAMP       NULL DEFAULT NULL,
  fecha_creacion     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_actualizacion),
  KEY idx_actualizacion_mascota (id_mascota, estado, fecha_publicacion),
  CONSTRAINT fk_actualizacion_mascota FOREIGN KEY (id_mascota)
    REFERENCES mascota (id_mascota) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT chk_actualizacion_publicacion
    CHECK (estado <> 'PUBLICADA' OR fecha_publicacion IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


-- ------------------------------------------------------------
-- 4. Operaciones y avisos
-- ------------------------------------------------------------

CREATE TABLE cuota_apadrinamiento (
  id_cuota              BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT,
  id_apadrinamiento     BIGINT UNSIGNED   NOT NULL,
  id_pago               BIGINT UNSIGNED   NULL,
  tipo_operacion        ENUM('CUOTA','APORTACION','REGALO') NOT NULL DEFAULT 'CUOTA',
  numero_cuota          SMALLINT UNSIGNED NOT NULL,
  periodo               DATE              NOT NULL,
  importe_esperado      DECIMAL(6,2)      NOT NULL,
  fecha_cobro_esperada  DATE              NOT NULL,
  fecha_cobro_efectiva  DATE              NULL,
  estado                ENUM('PENDIENTE','COBRADA','FALLIDA','REEMBOLSADA','CANCELADA')
                                          NOT NULL DEFAULT 'PENDIENTE',
  motivo_fallo          VARCHAR(255)      NULL,
  intentos              TINYINT UNSIGNED  NOT NULL DEFAULT 0,
  fecha_creacion        TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion   TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP
                                          ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_cuota),
  UNIQUE KEY uq_cuota_periodo (id_apadrinamiento, periodo),
  UNIQUE KEY uq_cuota_numero (id_apadrinamiento, numero_cuota),
  UNIQUE KEY uq_cuota_pago (id_pago, tipo_operacion),
  KEY idx_cuota_estado_fecha (estado, fecha_cobro_esperada),
  CONSTRAINT fk_cuota_apadrinamiento FOREIGN KEY (id_apadrinamiento)
    REFERENCES apadrinamiento (id_apadrinamiento) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_cuota_pago FOREIGN KEY (id_pago, tipo_operacion)
    REFERENCES pago (id_pago, tipo_operacion) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_cuota_tipo CHECK (tipo_operacion = 'CUOTA'),
  CONSTRAINT chk_cuota_periodo CHECK (DAY(periodo) = 1),
  CONSTRAINT chk_cuota_importe CHECK (importe_esperado > 0),
  CONSTRAINT chk_cuota_cobro CHECK (
    estado NOT IN ('COBRADA','REEMBOLSADA')
    OR (id_pago IS NOT NULL AND fecha_cobro_efectiva IS NOT NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DELIMITER //
CREATE TRIGGER trg_cuota_no_borrar BEFORE DELETE ON cuota_apadrinamiento
FOR EACH ROW
BEGIN
  IF OLD.estado IN ('COBRADA','FALLIDA','REEMBOLSADA') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Una cuota cobrada, fallida o reembolsada no se borra';
  END IF;
END//
DELIMITER ;

CREATE TABLE aportacion_tratamiento (
  id_aportacion    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_tratamiento   BIGINT UNSIGNED NOT NULL,
  id_usuario       BIGINT UNSIGNED NOT NULL,
  id_pago          BIGINT UNSIGNED NOT NULL,
  tipo_operacion   ENUM('CUOTA','APORTACION','REGALO') NOT NULL DEFAULT 'APORTACION',
  importe          DECIMAL(8,2)    NOT NULL,
  fecha_aportacion TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_aportacion),
  UNIQUE KEY uq_aportacion_pago (id_pago, tipo_operacion),
  KEY idx_aportacion_tratamiento (id_tratamiento),
  KEY idx_aportacion_usuario (id_usuario, fecha_aportacion),
  CONSTRAINT fk_aportacion_tratamiento FOREIGN KEY (id_tratamiento)
    REFERENCES tratamiento (id_tratamiento) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_aportacion_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_aportacion_pago FOREIGN KEY (id_pago, tipo_operacion)
    REFERENCES pago (id_pago, tipo_operacion) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_aportacion_tipo CHECK (tipo_operacion = 'APORTACION'),
  CONSTRAINT chk_aportacion_importe CHECK (importe > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE regalo (
  id_regalo            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario           BIGINT UNSIGNED NOT NULL,
  id_mascota           BIGINT UNSIGNED NOT NULL,
  id_producto          BIGINT UNSIGNED NOT NULL,
  id_pago              BIGINT UNSIGNED NOT NULL,
  tipo_operacion       ENUM('CUOTA','APORTACION','REGALO') NOT NULL DEFAULT 'REGALO',
  precio               DECIMAL(6,2)    NOT NULL,
  estado               ENUM('PENDIENTE','PREPARANDO','ENVIADO',
                            'RECIBIDO_PROTECTORA','ENTREGADO_MASCOTA','CANCELADO')
                                       NOT NULL DEFAULT 'PENDIENTE',
  fecha_creacion       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                       ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_regalo),
  UNIQUE KEY uq_regalo_pago (id_pago, tipo_operacion),
  KEY idx_regalo_usuario (id_usuario, estado),
  KEY idx_regalo_mascota (id_mascota, estado),
  KEY idx_regalo_producto (id_producto),
  CONSTRAINT fk_regalo_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_regalo_mascota FOREIGN KEY (id_mascota)
    REFERENCES mascota (id_mascota) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_regalo_producto FOREIGN KEY (id_producto)
    REFERENCES catalogo_regalo (id_producto) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_regalo_pago FOREIGN KEY (id_pago, tipo_operacion)
    REFERENCES pago (id_pago, tipo_operacion) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_regalo_tipo CHECK (tipo_operacion = 'REGALO'),
  CONSTRAINT chk_regalo_precio CHECK (precio > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE notificacion (
  id_notificacion   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario        BIGINT UNSIGNED NOT NULL,
  id_actualizacion  BIGINT UNSIGNED NULL,
  tipo              ENUM('NUEVA_ACTUALIZACION','PAWMATE_NUEVO','PAWMATE_FINALIZADO',
                         'MASCOTA_ADOPTADA','TRATAMIENTO_NUEVO','TRATAMIENTO_COMPLETADO',
                         'TRATAMIENTO_CANCELADO','PAWGIFT_ENVIADO','PAWGIFT_ENTREGADO',
                         'PAWGIFT_CANCELADO','PAGO_FALLIDO','PAGO_REEMBOLSADO',
                         'CUOTA_COBRADA','CUOTA_FALLIDA','CUOTA_POR_COBRAR',
                         'PAGO_CONFIRMADO','PAWGIFT_CONFIRMADO',
                         'PAWGIFT_RECIBIDO','RECOMENDACION_MASCOTA')
                                    NOT NULL,
  titulo            VARCHAR(200)    NOT NULL,
  mensaje           VARCHAR(1000)   NOT NULL,
  leida             TINYINT(1)      NOT NULL DEFAULT 0,
  fecha_creacion    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_notificacion),
  KEY idx_notificacion_usuario (id_usuario, leida, fecha_creacion),
  KEY idx_notificacion_actualizacion (id_actualizacion),
  CONSTRAINT fk_notificacion_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_notificacion_actualizacion FOREIGN KEY (id_actualizacion)
    REFERENCES actualizacion (id_actualizacion) ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
