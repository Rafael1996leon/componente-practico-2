// backend/api.js
const express = require('express');
const router = express.Router();
const db = require('./db');

/**
 * Función de lógica de negocio para clasificar el riesgo de caída (idéntica a la original).
 * @param {number} score - Puntuación total del test (0-8).
 * @returns {string} Nivel de riesgo.
 */
function clasificarRiesgo(score) {
    if (score >= 7) {
        return 'Bajo';
    } else if (score >= 4) {
        return 'Moderado';
    } else {
        return 'Alto';
    }
}

// =======================================================
// RUTAS DE PACIENTES
// =======================================================

// GET /api/pacientes: Obtiene todos los pacientes con su última evaluación y ordena por riesgo
router.get('/pacientes', async (req, res) => {
    try {
        // Consulta SQL compleja: Obtiene todos los pacientes. Para cada paciente,
        // busca su evaluación más reciente y adjunta el score y el riesgo.
        const queryText = `
            SELECT
                p.id, p.nombre, p.apellido, p.edad, p.cedula, p.telefono, p.direccion, p.fecha_nacimiento,
                e.fecha AS ultima_evaluacion_fecha,
                e.score_total AS ultimo_score,
                e.nivel_riesgo AS ultimo_riesgo
            FROM pacientes p
            LEFT JOIN evaluaciones e ON e.id = (
                SELECT id FROM evaluaciones 
                WHERE paciente_id = p.id 
                ORDER BY fecha DESC, id DESC 
                LIMIT 1
            )
            ORDER BY 
                CASE 
                    WHEN e.nivel_riesgo = 'Alto' THEN 1
                    WHEN e.nivel_riesgo = 'Moderado' THEN 2
                    WHEN e.nivel_riesgo = 'Bajo' THEN 3
                    ELSE 4 -- Pacientes sin evaluación al final
                END,
                p.nombre ASC;
        `;
        const result = await db.query(queryText);
        res.json(result.rows);
    } catch (error) {
        console.error('Error al obtener pacientes:', error);
        res.status(500).json({ message: 'Error interno del servidor al obtener pacientes.' });
    }
});

// GET /api/pacientes/cedula/:cedula: Obtiene un paciente por su cédula
router.get('/pacientes/cedula/:cedula', async (req, res) => {
    const cedula = req.params.cedula.trim();

    // Validación de formato de cédula básica
    if (!/^\d{10}$/.test(cedula)) {
        return res.status(400).json({ message: 'Formato de cédula inválido. Debe contener 10 dígitos.' });
    }

    try {
        const queryText = `
            SELECT id, cedula, nombre, apellido, fecha_nacimiento, edad, telefono, direccion
            FROM pacientes
            WHERE cedula = $1;
        `;
        const result = await db.query(queryText, [cedula]);
        
        if (result.rowCount === 0) {
            return res.status(404).json({ message: 'Paciente con esa cédula no encontrado.' });
        }
        
        // Se devuelve el primer (y único) paciente encontrado con esa cédula
        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Error al buscar paciente por cédula:', error);
        res.status(500).json({ message: 'Error interno del servidor al buscar paciente.' });
    }
});


// GET /api/pacientes/:id/evaluaciones: Obtiene el historial completo de un paciente
router.get('/pacientes/:id/evaluaciones', async (req, res) => {
    const pacienteId = parseInt(req.params.id);
    if (isNaN(pacienteId)) {
        return res.status(400).json({ message: 'ID de paciente inválido.' });
    }

    try {
        const queryText = `
            SELECT id, fecha, score_total, nivel_riesgo 
            FROM evaluaciones 
            WHERE paciente_id = $1 
            ORDER BY fecha DESC, id DESC;
        `;
        const result = await db.query(queryText, [pacienteId]);
        res.json(result.rows);
    } catch (error) {
        console.error(`Error al obtener evaluaciones para paciente ${pacienteId}:`, error);
        res.status(500).json({ message: 'Error interno del servidor al obtener el historial.' });
    }
});


// POST /api/pacientes: Registra un nuevo paciente
router.post('/pacientes', async (req, res) => {
    const { cedula, nombre, apellido, fecha_nacimiento, edad, telefono, direccion } = req.body;
    
    // --- VALIDACIONES DEL BACKEND ---
    const errors = [];

    // Validar Cédula (solo 10 dígitos, solo números)
    if (!cedula || !/^\d{10}$/.test(cedula)) {
        errors.push("Cédula inválida. Debe contener exactamente 10 dígitos numéricos.");
    }

    // Validar Nombre y Apellido (solo letras y espacios)
    const nameRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/;
    if (!nombre || !nameRegex.test(nombre)) {
        errors.push("Nombre inválido. Solo se permiten letras y espacios.");
    }
    if (!apellido || !nameRegex.test(apellido)) {
        errors.push("Apellido inválido. Solo se permiten letras y espacios.");
    }

    // Validar Edad (Mín. 60)
    if (edad < 60) {
        errors.push("El paciente debe tener 60 años o más.");
    }
    
    // Validar Teléfono (opcional, pero si existe, 10 dígitos numéricos)
    if (telefono && !/^\d{10}$/.test(telefono)) {
        errors.push("Teléfono inválido. Debe contener exactamente 10 dígitos numéricos.");
    }

    if (errors.length > 0) {
        return res.status(400).json({ message: 'Errores de validación:', details: errors });
    }
    // --- FIN VALIDACIONES DEL BACKEND ---

    try {
        const queryText = `
            INSERT INTO pacientes (cedula, nombre, apellido, fecha_nacimiento, edad, telefono, direccion) 
            VALUES ($1, $2, $3, $4, $5, $6, $7) 
            RETURNING *;
        `;
        const result = await db.query(queryText, [cedula, nombre, apellido, fecha_nacimiento, edad, telefono, direccion]);
        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Error al insertar paciente:', error);
        // Manejar error específico de clave única (ej: Cédula ya existe)
        if (error.code === '23505') { 
            return res.status(409).json({ message: 'Error de clave única. La cédula ya está registrada.' });
        }
        res.status(500).json({ message: 'Error interno del servidor al registrar paciente.' });
    }
});

// PUT /api/pacientes/:id: Actualiza los datos de un paciente existente
router.put('/pacientes/:id', async (req, res) => {
    const pacienteId = parseInt(req.params.id);
    const { cedula, nombre, apellido, fecha_nacimiento, edad, telefono, direccion } = req.body;
    
    // --- VALIDACIONES DEL BACKEND (Repetimos para asegurar integridad en la actualización) ---
    const errors = [];

    if (isNaN(pacienteId)) {
        return res.status(400).json({ message: 'ID de paciente inválido para la actualización.' });
    }

    if (!cedula || !/^\d{10}$/.test(cedula)) {
        errors.push("Cédula inválida. Debe contener exactamente 10 dígitos numéricos.");
    }

    const nameRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/;
    if (!nombre || !nameRegex.test(nombre)) {
        errors.push("Nombre inválido. Solo se permiten letras y espacios.");
    }
    if (!apellido || !nameRegex.test(apellido)) {
        errors.push("Apellido inválido. Solo se permiten letras y espacios.");
    }

    if (edad < 60) {
        errors.push("El paciente debe tener 60 años o más.");
    }
    
    if (telefono && !/^\d{10}$/.test(telefono)) {
        errors.push("Teléfono inválido. Debe contener exactamente 10 dígitos numéricos.");
    }

    if (errors.length > 0) {
        return res.status(400).json({ message: 'Errores de validación:', details: errors });
    }
    // --- FIN VALIDACIONES DEL BACKEND ---

    try {
        const queryText = `
            UPDATE pacientes 
            SET cedula=$1, nombre=$2, apellido=$3, fecha_nacimiento=$4, edad=$5, telefono=$6, direccion=$7
            WHERE id=$8
            RETURNING *;
        `;
        const result = await db.query(queryText, [cedula, nombre, apellido, fecha_nacimiento, edad, telefono, direccion, pacienteId]);
        
        if (result.rowCount === 0) {
            return res.status(404).json({ message: 'Paciente no encontrado.' });
        }
        
        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Error al actualizar paciente:', error);
        if (error.code === '23505') { 
            // Manejar error específico de clave única (ej: Cédula ya existe en otro paciente)
            return res.status(409).json({ message: 'Error de clave única. La cédula ya está registrada en otro paciente.' });
        }
        res.status(500).json({ message: 'Error interno del servidor al actualizar paciente.' });
    }
});


// =======================================================
// RUTAS DE EVALUACIONES
// =======================================================

// POST /api/evaluaciones: Registra una nueva evaluación
router.post('/evaluaciones', async (req, res) => {
    const { paciente_id, scores } = req.body;

    if (!paciente_id || !Array.isArray(scores) || scores.length !== 4) {
        return res.status(400).json({ message: 'Datos de evaluación incompletos o inválidos.' });
    }

    // Validar que todos los scores sean números válidos entre 0 y 2
    const scoreValid = scores.every(score => typeof score === 'number' && score >= 0 && score <= 2);
    if (!scoreValid) {
         return res.status(400).json({ message: 'Los puntajes individuales deben ser números entre 0 y 2.' });
    }

    const score_total = scores.reduce((sum, score) => sum + score, 0);
    const nivel_riesgo = clasificarRiesgo(score_total);

    // Validación de rango de score total
    if (score_total < 0 || score_total > 8) {
        return res.status(400).json({ message: 'Score total fuera de rango (0-8).' });
    }

    try {
        const queryText = `
            INSERT INTO evaluaciones (paciente_id, score_total, nivel_riesgo)
            VALUES ($1, $2, $3)
            RETURNING *;
        `;
        const result = await db.query(queryText, [paciente_id, score_total, nivel_riesgo]);
        // Devolver la evaluación junto con el nivel de riesgo calculado
        res.status(201).json({ 
            ...result.rows[0],
            nivel_riesgo: nivel_riesgo 
        });
    } catch (error) {
        console.error('Error al registrar evaluación:', error);
        res.status(500).json({ message: 'Error interno del servidor al registrar evaluación.' });
    }
});

module.exports = router;