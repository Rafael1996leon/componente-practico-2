// backend/server.js
const express = require('express');
const path = require('path');
const dotenv = require('dotenv');
const apiRoutes = require('./api');

// Cargar variables de entorno del archivo .env
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware para parsear JSON en el cuerpo de las peticiones
app.use(express.json());

// =======================================================
// 1. RUTAS DE API (BACKEND)
// Las peticiones a /api/... serán manejadas por api.js
app.use('/api', apiRoutes);

// =======================================================
// 2. SERVIR FRONTEND ESTATICAMENTE
// El error se produce porque la ruta estaba apuntando a: '..', 'Nueva carpeta'.
// Como 'backend' ya está dentro de 'Nueva carpeta', solo necesitamos ir a '..' (la carpeta padre).
// __dirname apunta a C:\Users\byron\...\backend
// path.join(__dirname, '..') apunta a C:\Users\byron\...\Nueva carpeta
const frontendPath = path.join(__dirname, '..');

// Servir archivos estáticos (CSS, JS)
app.use(express.static(frontendPath));

// Ruta principal para servir index.html
app.get('/', (req, res) => {
    // Esto busca el archivo index.html DENTRO de la carpeta padre
    res.sendFile(path.join(frontendPath, 'index.html'));
});

// =======================================================
// INICIO DEL SERVIDOR
app.listen(PORT, () => {
    console.log(`🚀 Servidor Express escuchando en http://localhost:${PORT}`);
    console.log('Rutas API disponibles: /api/pacientes, /api/evaluaciones');
});

// Nota: La conexión a la DB se inicializa en el archivo db.js
require('./db');