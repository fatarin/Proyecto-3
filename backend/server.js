
const express = require('express');

const app = express();
const PORT = process.env.PORT || 3000;  //process.env lee variables entorno, incluidas las definidas en .env

//ruta mascotas
const mascotasRoutes = require('./src/routes/mascotas.routes');
app.use('/api/mascotas', mascotasRoutes);

app.get('/', (req, res) => {
  res.json({ mensaje: 'API de PawLink en funcionamiento' });
});

app.listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`);
});