
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;  //process.env lee variables entorno, incluidas las definidas en .env

// Webs autorizadas a llamar a la API
app.use(cors({ origin: process.env.CORS_ORIGIN.split(',') }));

//ruta mascotas
const mascotasRoutes = require('./src/routes/mascotas.routes');
app.use('/api/mascotas', mascotasRoutes);

//ruta tratamientos
const tratamientosRoutes = require('./src/routes/tratamientos.routes');
app.use('/api/tratamientos', tratamientosRoutes);

//ruta protectoras
const protectorasRoutes = require('./src/routes/protectoras.routes');
app.use('/api/protectoras', protectorasRoutes);

//ruta regalos
const regalosRoutes = require('./src/routes/regalos.routes');
app.use('/api/regalos', regalosRoutes);

//ruta estadisticas
const estadisticasRoutes = require('./src/routes/estadisticas.routes');
app.use('/api/estadisticas', estadisticasRoutes);

//rutas privadas: datos del usuario y la protectora de prueba (src/config/demo.js)
const usuarioRoutes = require('./src/routes/usuario.routes');
app.use('/api/usuario', usuarioRoutes);
const protectoraRoutes = require('./src/routes/protectora.routes');
app.use('/api/protectora', protectoraRoutes);

app.get('/', (req, res) => {
  res.json({ mensaje: 'API de PawLink en funcionamiento' });
});

app.listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`);
});