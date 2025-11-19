// backend/db.js
const { Pool } = require('pg');
require('dotenv').config();

// Configuración del Pool usando variables de entorno
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
    max: 20, // Máximo de clientes en el pool
    idleTimeoutMillis: 30000, // Tiempo de inactividad antes de cerrar
});

// Prueba de conexión al iniciar el módulo
pool.connect()
    .then(client => {
        console.log(`✅ Conectado a PostgreSQL: ${process.env.DB_NAME}`);
        client.release();
    })
    .catch(err => {
        console.error('❌ Error de conexión a PostgreSQL. Verifique su archivo .env y el estado del servidor DB.', err);
    });

/**
 * Función wrapper para ejecutar consultas SQL.
 * @param {string} text - Consulta SQL.
 * @param {Array<any>} params - Parámetros para la consulta.
 * @returns {Promise<import('pg').QueryResult<any>>}
 */
module.exports = {
    query: (text, params) => pool.query(text, params),
};