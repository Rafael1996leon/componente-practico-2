-- backend/schema.sql
-- Eliminar tablas si existen para empezar limpio (opcional)
DROP TABLE IF EXISTS evaluaciones;
DROP TABLE IF EXISTS pacientes;

-- 1. Tabla: PACIENTES
-- Almacena la información demográfica básica del paciente
CREATE TABLE pacientes (
    id SERIAL PRIMARY KEY,
    cedula VARCHAR(10) UNIQUE NOT NULL, -- Cédula con restricción de 10 dígitos
    nombre VARCHAR(255) NOT NULL,
    apellido VARCHAR(255) NOT NULL,
    fecha_nacimiento DATE NOT NULL,
    edad INTEGER NOT NULL CHECK (edad >= 60), -- Restricción de edad mínima (Calculado, pero mantenemos por lógica de negocio)
    telefono VARCHAR(10), -- Teléfono (10 dígitos)
    direccion VARCHAR(500),
    fecha_registro TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabla: EVALUACIONES
-- Almacena los resultados del test de Tinetti para cada paciente
CREATE TABLE evaluaciones (
    id SERIAL PRIMARY KEY,
    paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE, -- Clave foránea
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    score_total INTEGER NOT NULL CHECK (score_total >= 0 AND score_total <= 8), -- Puntuación de 0 a 8
    nivel_riesgo VARCHAR(50) NOT NULL -- 'Bajo', 'Moderado', 'Alto'
);

-- 3. Crear un índice en paciente_id para búsquedas más rápidas
CREATE INDEX idx_evaluaciones_paciente_id ON evaluaciones (paciente_id);