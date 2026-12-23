# PawLink

Web que conecta protectoras de animales con personas que quieren ayudar: apadrinar una mascota (PawMate), aportar a un tratamiento veterinario (PawCare) o enviar un regalo (PawGift).

Proyecto Intermodular de 2.º DAW · Proyecto 3 · Hito 1: base de datos MySQL y API REST de lectura.

| Parte | Tecnología | Carpeta |
|---|---|---|
| Web | HTML, CSS y JavaScript | `index.html`, `views/`, `assets/` |
| API REST | Node.js, Express y mysql2 | `backend/` |
| Base de datos | MySQL 8 | `database/` |

## Requisitos

- [Node.js](https://nodejs.org) 20.6 o posterior
- MySQL Server 8.0.16 o posterior y MySQL Workbench (MariaDB, incluido en XAMPP, no es compatible)
- Visual Studio Code con la extensión **Live Server**, de Ritwick Dey

## Instalación

### 1. Descargar el proyecto

```bash
git clone https://github.com/fatarin/Proyecto-3.git
```

También se puede descargar desde GitHub con *Code → Download ZIP*.

### 2. Crear la base de datos

En MySQL Workbench, con un usuario administrador (por ejemplo, `root`), abrir y ejecutar completos estos dos archivos, en este orden:

1. `database/schema.sql`: crea la base de datos `pawlink` y sus 18 tablas.
2. `database/seed.sql`: añade los datos de prueba.

Para comprobarlo:

```sql
SELECT COUNT(*) FROM pawlink.mascota;   -- 20
```

<details>
<summary>Alternativa: importar <code>database/pawlink.sql</code></summary>

Es una exportación de la base de datos ya cargada, con los mismos datos. No crea la base de datos, así que antes hay que ejecutar:

```sql
CREATE DATABASE pawlink CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE pawlink;
```

y después, en la misma pestaña, el contenido del archivo. No incluye el trigger `trg_cuota_no_borrar`, que sí crea `schema.sql`. Si las tablas ya existen, las borra y las vuelve a crear.

</details>

### 3. Crear el usuario de la aplicación

En Workbench, eligiendo una contraseña:

```sql
CREATE USER 'pawlink_app'@'localhost' IDENTIFIED BY 'UNA_CONTRASEÑA';
GRANT SELECT, INSERT, UPDATE, DELETE ON pawlink.* TO 'pawlink_app'@'localhost';
```

### 4. Configurar el backend

En la carpeta `backend`, copiar `.env.example` con el nombre `.env` y escribir la contraseña del paso anterior en `DB_PASSWORD`. El resto de valores sirve para una instalación local de MySQL en el puerto 3306.

### 5. Arrancar la API

```bash
cd backend
npm install
npm run dev
```

Debe aparecer `Servidor en http://localhost:3000`. Hay que dejar esta terminal abierta. Para comprobarlo: <http://localhost:3000/api/mascotas>.

### 6. Abrir la web

En Visual Studio Code, abrir la carpeta del proyecto, después `index.html`, y pulsar **Go Live** (abajo a la derecha). La web se abre en <http://127.0.0.1:5500/index.html>.

No funciona con doble clic en `index.html`: la API solo acepta peticiones desde el puerto 5500 (CORS).

## Uso

La web aún no tiene inicio de sesión real. La barra **Modo prueba**, en la parte superior, permite verla como visitante, usuario, protectora o administrador.

- Las páginas de usuario muestran los datos de Lucía Ferrer, y las de protectora, los de Huella Abierta. Se configuran en `backend/src/config/demo.js`.
- Los datos de prueba tienen como fecha de referencia el 13/11/2026.
- La API es de solo lectura: seguir una mascota, cancelar un apadrinamiento o marcar notificaciones como leídas se guarda únicamente en el navegador.
- Las páginas de administración, pagos y noticias tienen contenido de ejemplo.

## Rutas de la API

Todas son `GET` y devuelven JSON. Códigos de respuesta: `200` correcto, `404` no encontrado y `500` error del servidor.

| Ruta | Devuelve |
|---|---|
| `/api/mascotas` | Mascotas publicadas |
| `/api/mascotas/:id` | Ficha de una mascota |
| `/api/tratamientos` | Tratamientos que necesitan ayuda |
| `/api/protectoras` | Protectoras activas |
| `/api/protectoras/:id` | Ficha de una protectora |
| `/api/regalos` | Catálogo de regalos |
| `/api/estadisticas` | Recuento de la portada |
| `/api/usuario/resumen` | Nombre y totales aportados por el usuario de prueba |
| `/api/usuario/apadrinamientos` | Sus apadrinamientos |
| `/api/usuario/pagos` | Su historial de pagos |
| `/api/usuario/novedades` | Novedades de las mascotas a las que ayuda |
| `/api/usuario/preferidos` | Mascotas que sigue |
| `/api/usuario/notificaciones` | Sus notificaciones |
| `/api/protectora/panel` | Panel de la protectora de prueba |
| `/api/protectora/regalos` | Regalos recibidos por sus mascotas |

## Estructura

```
├── index.html, views/, assets/   Web
├── backend/
│   ├── server.js                 Arranque de Express, CORS y rutas
│   ├── .env.example              Plantilla de configuración
│   └── src/
│       ├── config/               Conexión a MySQL y datos de prueba
│       ├── controllers/          Consultas SQL y respuestas
│       └── routes/               Rutas de la API
├── database/
│   ├── schema.sql                Tablas
│   ├── seed.sql                  Datos de prueba
│   └── pawlink.sql               Exportación completa
└── docs/tablas_sql/              Diseño de cada tabla
```

## Problemas frecuentes

| Qué ocurre | Causa y solución |
|---|---|
| «No se han podido cargar las mascotas» | La API no está arrancada, o la web no se ha abierto con Live Server en el puerto 5500 |
| `ER_ACCESS_DENIED_ERROR` en la terminal | La contraseña de `.env` no coincide con la de `pawlink_app` |
| `ECONNREFUSED` en la terminal | MySQL está parado o usa otro puerto (`DB_PORT`) |
| `EADDRINUSE` al arrancar | El puerto 3000 ya está ocupado, quizá porque la API ya está en marcha |
| `Table 'usuario' already exists` | Las tablas ya están creadas. Para empezar de cero: `DROP DATABASE pawlink;` (borra todos los datos) |

## Versión en GitHub Pages

<https://fatarin.github.io/Proyecto-3> publica solo las páginas. La API y la base de datos no están en Internet, así que allí no se cargan los datos: para ver el proyecto completo hay que instalarlo en local.
