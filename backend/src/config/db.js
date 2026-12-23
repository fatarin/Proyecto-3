const mysql = require('mysql2/promise');

const esLocal = ['localhost', '127.0.0.1'].includes(process.env.DB_HOST);

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  connectionLimit: 10,
  decimalNumbers: true,
  dateStrings: true,
  // En local se permite sin cifrar; en Internet se exige conexión cifrada (TLS)
  ...(esLocal ? { allowPublicKeyRetrieval: true } : { ssl: {} })
});

module.exports = pool;