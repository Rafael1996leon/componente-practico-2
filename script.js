// --- CONFIGURACIÓN DE DATOS (YA NO SE USA LOCALSTORAGE) ---

// La lista de pacientes se cargará desde el backend
let pacientes = [];

/**
 * Función que obtiene todos los pacientes (con su última evaluación) del API.
 */
async function obtenerPacientes() {
    try {
        // GET al endpoint que devuelve pacientes ordenados por riesgo
        const response = await fetch('/api/pacientes');
        
        if (!response.ok) {
            throw new Error(`Error en la respuesta del servidor: ${response.status}`);
        }
        
        pacientes = await response.json();
        return pacientes;
    } catch (error) {
        console.error('Error al obtener pacientes del backend:', error);
        // Mostrar un error al usuario sin interrumpir la app
        document.getElementById('lista-pacientes').innerHTML = 
            '<p class="riesgo-alto">⚠️ Error de conexión: No se pudieron cargar los datos. Verifique el servidor.</p>';
        return [];
    }
}

// --- CLASIFICACIÓN DE RIESGO (Solo para la validación interna del frontend, el backend también la tiene) ---

/**
 * Clasifica el riesgo de caída basado en el Score Tinetti Simplificado.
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

// --- UTILIDAD: CÁLCULO Y VALIDACIÓN DE EDAD ---

/**
 * Calcula la edad de una persona a partir de su fecha de nacimiento.
 * @param {string} fechaNacimiento - Fecha de nacimiento en formato YYYY-MM-DD.
 * @returns {number} La edad en años.
 */
function calcularEdad(fechaNacimiento) {
    const hoy = new Date();
    const nacimiento = new Date(fechaNacimiento);
    let edad = hoy.getFullYear() - nacimiento.getFullYear();
    const mes = hoy.getMonth() - nacimiento.getMonth();
    
    // Si el mes o día de hoy es menor al de nacimiento, aún no ha cumplido años
    if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) {
        edad--;
    }
    return edad;
}


// --- MANEJO DE PESTAÑAS (TABS) ---

/**
 * Cambia la pestaña principal activa.
 * @param {string} id - ID del contenido de la pestaña (e.g., 'dashboard').
 */
function mostrarPestana(id) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active-content'));
    document.querySelectorAll('.tabs-nav .tab-button').forEach(btn => btn.classList.remove('active'));

    document.getElementById(id).classList.add('active-content');
    document.querySelector(`.tabs-nav button[data-tab-id="${id}"]`).classList.add('active');

    // Lógica adicional para la pestaña de Gestión de Pacientes
    if (id === 'gestion-pacientes') {
        // Asegurar que al entrar a 'Gestión de Pacientes', se muestre por defecto 'Crear Paciente'
        mostrarSubPestana('crear-paciente-view');
    }
}

// --- MANEJO DE SUB-PESTAÑAS (CREAR/EDITAR) ---

/**
 * Cambia la sub-pestaña activa dentro de Gestión de Pacientes.
 * @param {string} id - ID del contenido de la sub-pestaña (e.g., 'crear-paciente-view').
 */
function mostrarSubPestana(id) {
    // Solo busca sub-pestañas dentro del contenedor de 'Gestión de Pacientes'
    document.querySelectorAll('#gestion-pacientes .sub-tab-content').forEach(el => el.classList.remove('active-sub-content'));
    document.querySelectorAll('#gestion-pacientes .sub-tab-button').forEach(btn => btn.classList.remove('active'));

    document.getElementById(id).classList.add('active-sub-content');
    document.querySelector(`.sub-tab-button[data-sub-tab-id="${id}"]`).classList.add('active');
    
    // Resetear formulario de edición si cambiamos a crear
    if (id === 'crear-paciente-view') {
        document.getElementById('form-edicion').classList.add('hidden');
        document.getElementById('form-edicion').reset();
        document.getElementById('search-cedula').value = ''; // Limpiar búsqueda al cambiar de vista
        document.getElementById('mensaje-edicion').classList.remove('hidden');
        document.getElementById('mensaje-edicion').textContent = 'Use la barra de búsqueda para encontrar un paciente.';
    }
}


// --- UTILIDAD: MOSTRAR MENSAJES DE ALERTA SIN USAR alert() ---
// Sustituimos el alert() por una función que añade un elemento temporal al body
function mostrarMensaje(mensaje, tipo = 'success', detalles = []) {
    const contenedor = document.createElement('div');
    contenedor.className = `custom-alert custom-alert-${tipo}`;
    
    let htmlContent = `<strong>${mensaje}</strong>`;

    if (detalles.length > 0) {
        htmlContent += '<ul>' + detalles.map(d => `<li>${d}</li>`).join('') + '</ul>';
    }
    
    contenedor.innerHTML = htmlContent;
    document.body.appendChild(contenedor);

    setTimeout(() => {
        contenedor.remove();
    }, 5000); // 5 segundos para mensajes con detalles
}


// --- MANEJO DE FORMULARIOS ---

// 1. Registro de Paciente (POST)
document.getElementById('form-paciente').addEventListener('submit', async function(e) {
    e.preventDefault();

    const cedula = document.getElementById('cedula').value.trim();
    const nombre = document.getElementById('nombre').value.trim();
    const apellido = document.getElementById('apellido').value.trim();
    const fechaNacimientoStr = document.getElementById('fecha_nacimiento').value;
    const telefono = document.getElementById('telefono').value.trim();
    const direccion = document.getElementById('direccion').value.trim();
    
    // Validación de Edad en Frontend (Mínimo 60 años)
    const edadCalculada = calcularEdad(fechaNacimientoStr);
    
    if (edadCalculada < 60) {
        mostrarMensaje('❌ Error de Edad', 'error', ['El paciente debe tener 60 años o más para la evaluación.']);
        return;
    }
    
    // Construir el objeto paciente a enviar al backend
    const nuevoPaciente = { 
        cedula, 
        nombre, 
        apellido, 
        fecha_nacimiento: fechaNacimientoStr, 
        edad: edadCalculada, 
        telefono, 
        direccion 
    };

    try {
        const response = await fetch('/api/pacientes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(nuevoPaciente)
        });

        if (!response.ok) {
             const errorData = await response.json().catch(() => ({ message: 'Error desconocido.' }));
             // Si el backend envió una lista de errores (details), la mostramos
             const details = errorData.details || [errorData.message || `Fallo al guardar (${response.status}).`];
            
             throw { message: errorData.message || 'Errores en el formulario.', details };
        }

        const pacienteGuardado = await response.json();
        
        mostrarMensaje(`✅ Paciente ${pacienteGuardado.nombre} ${pacienteGuardado.apellido} registrado con éxito.`);
        this.reset();
        
        // Recargar datos y actualizar UI
        await cargarDatosIniciales();
        mostrarPestana('dashboard'); 
    } catch (error) {
        mostrarMensaje(error.message || 'Error al registrar paciente.', 'error', error.details);
    }
});


// 2. Búsqueda de Paciente para Edición (GET by cedula)
document.getElementById('btn-buscar-paciente').addEventListener('click', async function() {
    const cedula = document.getElementById('search-cedula').value.trim();
    const formEdicion = document.getElementById('form-edicion');
    const mensajeEdicion = document.getElementById('mensaje-edicion');

    formEdicion.classList.add('hidden');
    mensajeEdicion.classList.add('hidden');

    if (!/^\d{10}$/.test(cedula)) {
        mostrarMensaje('❌ Error: Ingrese una cédula válida de 10 dígitos.', 'error');
        mensajeEdicion.textContent = 'Ingrese una cédula válida para la búsqueda.';
        mensajeEdicion.classList.remove('hidden');
        return;
    }

    try {
        const response = await fetch(`/api/pacientes/cedula/${cedula}`);

        if (response.status === 404) {
            mostrarMensaje('❌ Error: Paciente no encontrado.', 'error', [`No existe un paciente registrado con la cédula ${cedula}.`]);
            mensajeEdicion.textContent = 'Paciente no encontrado.';
            mensajeEdicion.classList.remove('hidden');
            return;
        }

        if (!response.ok) {
            throw new Error('Fallo en la búsqueda del paciente.');
        }

        const paciente = await response.json();
        
        // --- Cargar datos en el formulario de edición ---
        document.getElementById('edicion-id').value = paciente.id;
        document.getElementById('edicion-cedula').value = paciente.cedula;
        document.getElementById('edicion-nombre').value = paciente.nombre;
        document.getElementById('edicion-apellido').value = paciente.apellido;
        
        // PostgreSQL devuelve la fecha como objeto Date; necesitamos un string YYYY-MM-DD para el input type="date"
        const fechaISO = paciente.fecha_nacimiento ? new Date(paciente.fecha_nacimiento).toISOString().split('T')[0] : '';
        document.getElementById('edicion-fecha_nacimiento').value = fechaISO; 
        document.getElementById('edicion-telefono').value = paciente.telefono || '';
        document.getElementById('edicion-direccion').value = paciente.direccion || '';
        
        // Actualizar el título del formulario
        document.getElementById('nombre-paciente-edicion').textContent = `${paciente.nombre} ${paciente.apellido}`;

        // Mostrar el formulario
        formEdicion.classList.remove('hidden');
        mensajeEdicion.classList.add('hidden');
        mostrarMensaje(`✅ Paciente ${paciente.nombre} ${paciente.apellido} cargado para edición.`, 'success');

    } catch (error) {
        console.error('Error durante la búsqueda:', error);
        mostrarMensaje('❌ Error interno del servidor al buscar paciente.', 'error');
        mensajeEdicion.textContent = 'Error al buscar el paciente. Intente de nuevo.';
        mensajeEdicion.classList.remove('hidden');
    }
});


// 3. Edición de Paciente (PUT)
document.getElementById('form-edicion').addEventListener('submit', async function(e) {
    e.preventDefault();

    const pacienteId = document.getElementById('edicion-id').value; 
    
    if (!pacienteId) {
         mostrarMensaje('❌ Error: No se ha cargado un ID de paciente para la edición.', 'error');
         return;
    }

    const cedula = document.getElementById('edicion-cedula').value.trim();
    const nombre = document.getElementById('edicion-nombre').value.trim();
    const apellido = document.getElementById('edicion-apellido').value.trim();
    const fechaNacimientoStr = document.getElementById('edicion-fecha_nacimiento').value;
    const telefono = document.getElementById('edicion-telefono').value.trim();
    const direccion = document.getElementById('edicion-direccion').value.trim();
    
    const edadCalculada = calcularEdad(fechaNacimientoStr);
    
    if (edadCalculada < 60) {
        mostrarMensaje('❌ Error de Edad', 'error', ['El paciente debe tener 60 años o más para la evaluación.']);
        return;
    }
    
    const pacienteActualizado = { 
        cedula, 
        nombre, 
        apellido, 
        fecha_nacimiento: fechaNacimientoStr, 
        edad: edadCalculada, 
        telefono, 
        direccion 
    };

    try {
        const response = await fetch(`/api/pacientes/${pacienteId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pacienteActualizado)
        });

        if (!response.ok) {
             const errorData = await response.json().catch(() => ({ message: 'Error desconocido.' }));
             const details = errorData.details || [errorData.message || `Fallo al actualizar (${response.status}).`];
            
             throw { message: errorData.message || 'Errores en el formulario de edición.', details };
        }

        const pacienteGuardado = await response.json();
        
        mostrarMensaje(`✅ Paciente ${pacienteGuardado.nombre} ${pacienteGuardado.apellido} actualizado con éxito.`);
        
        // Ocultar formulario de edición y resetear búsqueda
        document.getElementById('form-edicion').classList.add('hidden');
        document.getElementById('search-cedula').value = '';
        document.getElementById('mensaje-edicion').textContent = 'Use la barra de búsqueda para encontrar otro paciente.';
        document.getElementById('mensaje-edicion').classList.remove('hidden');

        // Recargar datos y actualizar UI
        await cargarDatosIniciales();
    } catch (error) {
        mostrarMensaje(error.message || 'Error al actualizar paciente.', 'error', error.details);
    }
});


// 4. Registro de Evaluación (POST)
document.getElementById('form-evaluacion').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const selectElement = document.getElementById('select-paciente');
    const pacienteId = parseInt(selectElement.value);
    
    if (!pacienteId) {
        mostrarMensaje('❌ Error: Por favor, seleccione un paciente.', 'error');
        return;
    }

    const scoreInputs = Array.from(document.querySelectorAll('.tinetti-score'));
    let scores = [];
    let scoreTotal = 0;
    let tieneError = false;

    // Validación y suma de puntajes
    scoreInputs.forEach(input => {
        // Aseguramos que el valor sea numérico, aunque el input HTML ya lo restringe
        const score = parseInt(input.value); 
        if (isNaN(score) || score < 0 || score > 2) {
            tieneError = true;
        }
        scores.push(score);
        scoreTotal += score;
    });

    if (tieneError) {
        mostrarMensaje('❌ Error: Asegúrese de que todos los puntajes sean números enteros entre 0 y 2.', 'error');
        return;
    }
    
    const nuevaEvaluacion = {
        paciente_id: pacienteId,
        scores: scores
    };
    
    try {
        const response = await fetch('/api/evaluaciones', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(nuevaEvaluacion)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ message: 'Error desconocido.' }));
            throw new Error(errorData.message || `Fallo al guardar (${response.status}).`);
        }

        const evaluacionGuardada = await response.json();

        mostrarMensaje(`✅ Evaluación registrada. Score total: ${evaluacionGuardada.score_total}/8. Riesgo: ${evaluacionGuardada.nivel_riesgo}.`);
        this.reset();
        selectElement.value = "";
        
        // Recargar datos y actualizar UI
        await cargarDatosIniciales();
        mostrarPestana('dashboard');
    } catch (error) {
        mostrarMensaje('❌ Error al registrar evaluación: ' + error.message, 'error');
    }
});

// --- FUNCIONES DE MODAL ---

/**
 * Muestra el historial de evaluaciones de un paciente en un modal.
 * @param {number} pacienteId - ID del paciente.
 * @param {string} nombrePaciente - Nombre del paciente.
 */
async function mostrarHistorial(pacienteId, nombrePaciente) {
    const modalContent = document.getElementById('historial-modal-content');
    const modalTitle = document.getElementById('historial-modal-title');
    
    const paciente = pacientes.find(p => p.id === pacienteId);
    
    modalTitle.textContent = `Historial de Evaluaciones: ${paciente ? paciente.nombre + ' ' + paciente.apellido : 'Paciente Desconocido'}`;
    modalContent.innerHTML = '<p>Cargando historial...</p>';

    // 1. Mostrar el modal mientras carga
    document.getElementById('historial-modal').style.display = 'flex';

    try {
        // 2. Llamada a la nueva API para obtener el historial
        const response = await fetch(`/api/pacientes/${pacienteId}/evaluaciones`);
        if (!response.ok) throw new Error('Fallo al obtener el historial.');
        
        const historial = await response.json();

        if (historial.length === 0) {
            modalContent.innerHTML = '<p>Este paciente aún no tiene evaluaciones registradas.</p>';
            return;
        }

        // 3. Renderizar el historial en una tabla
        let tablaHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Fecha</th>
                        <th>Score Total</th>
                        <th>Nivel de Riesgo</th>
                    </tr>
                </thead>
                <tbody>
        `;

        historial.forEach(eval => {
            const claseRiesgo = `riesgo-${eval.nivel_riesgo.toLowerCase()}`;
            // Formateamos la fecha del objeto Date de PostgreSQL
            const fechaFormateada = new Date(eval.fecha).toLocaleDateString('es-ES', { year: 'numeric', month: '2-digit', day: '2-digit' });

            tablaHTML += `
                <tr>
                    <td>${fechaFormateada}</td>
                    <td>${eval.score_total}/8</td>
                    <td><span class="${claseRiesgo}">${eval.nivel_riesgo}</span></td>
                </tr>
            `;
        });

        tablaHTML += '</tbody></table>';
        modalContent.innerHTML = tablaHTML;

    } catch (error) {
        modalContent.innerHTML = `<p class="riesgo-alto">❌ Error: No se pudo cargar el historial. ${error.message}</p>`;
    }
}

// Llena el <select> de evaluaciones con los pacientes disponibles
function cargarPacientesEnSelect() {
    const select = document.getElementById('select-paciente');
    select.innerHTML = '<option value="">-- Seleccione --</option>'; 
    
    pacientes.forEach(p => {
        const option = document.createElement('option');
        // El ID es un INTEGER del PostgreSQL
        option.value = p.id; 
        option.textContent = `${p.nombre} ${p.apellido} (${p.edad} años)`; // Mostrar nombre y apellido
        select.appendChild(option);
    });
}

/**
 * Dibuja la lista de pacientes y sus últimos resultados en el dashboard.
 */
function renderizarDashboard() {
    const dashboard = document.getElementById('lista-pacientes');
    dashboard.innerHTML = ''; // Limpiar

    if (pacientes.length === 0) {
        dashboard.innerHTML = '<p>No hay pacientes registrados aún.</p>';
        return;
    }

    pacientes.forEach(p => {
        const item = document.createElement('div');
        item.classList.add('paciente-item', 'flex-between'); 
        
        // Obtención de datos de evaluación
        const ultimaEvalFecha = p.ultima_evaluacion_fecha;
        const ultimoScore = p.ultimo_score;
        const ultimoRiesgo = p.ultimo_riesgo;

        let infoRiesgo = 'Sin evaluaciones registradas.';
        
        if (ultimoRiesgo) {
            const claseRiesgo = `riesgo-${ultimoRiesgo.toLowerCase()}`;
            // Formatear la fecha
            const fechaFormateada = new Date(ultimaEvalFecha).toLocaleDateString('es-ES', { year: 'numeric', month: '2-digit', day: '2-digit' });

            infoRiesgo = `
                Última Evaluación (${fechaFormateada}): 
                Score <strong>${ultimoScore}/8</strong>. 
                Riesgo: <span class="${claseRiesgo}">${ultimoRiesgo}</span>.
            `;
        }
        
        // Estructura del item del dashboard SOLO con el botón de historial
        item.innerHTML = `
            <div class="paciente-info">
                <h4>${p.nombre} ${p.apellido}</h4>
                <p><strong>Cédula:</strong> ${p.cedula} | <strong>Edad:</strong> ${p.edad} años</p>
                <p>${infoRiesgo}</p>
            </div>
            <div class="paciente-actions">
                <button class="btn-historial" data-paciente-id="${p.id}" data-paciente-nombre="${p.nombre}">
                    👁️ Historial
                </button>
            </div>
        `;
        
        // Adjuntar el evento 'click' al botón de historial
        const historialButton = item.querySelector('.btn-historial');
        historialButton.addEventListener('click', () => {
            const id = parseInt(historialButton.dataset.pacienteId);
            const nombre = historialButton.dataset.pacienteNombre;
            mostrarHistorial(id, nombre);
        });

        dashboard.appendChild(item);
    });
}


/**
 * Inicializa todos los event listeners de la interfaz (navegación y modales).
 */
function inicializarEventosUI() {
    // 1. Manejo de Pestañas Principales
    document.querySelectorAll('.tabs-nav .tab-button').forEach(button => {
        button.addEventListener('click', () => {
            mostrarPestana(button.dataset.tabId);
        });
    });

    // 2. Manejo de Sub-Pestañas
    document.querySelectorAll('.sub-tabs-nav .sub-tab-button').forEach(button => {
        button.addEventListener('click', () => {
            mostrarSubPestana(button.dataset.subTabId);
        });
    });

    // 3. Cierre de Modales
    document.querySelectorAll('.close-button[data-close-modal]').forEach(button => {
        button.addEventListener('click', () => {
            const modalId = button.dataset.closeModal;
            document.getElementById(modalId).style.display = 'none';
        });
    });
    
    // Opcional: Cerrar modal al hacer clic fuera del contenido
    document.getElementById('historial-modal').addEventListener('click', (event) => {
        if (event.target === document.getElementById('historial-modal')) {
            document.getElementById('historial-modal').style.display = 'none';
        }
    });

    // Mostrar la pestaña por defecto al inicio
    mostrarPestana('dashboard');
}

// --- INICIALIZACIÓN ---

// Función unificada para cargar todos los datos necesarios
async function cargarDatosIniciales() {
    await obtenerPacientes();
    cargarPacientesEnSelect();
    renderizarDashboard();
}

document.addEventListener('DOMContentLoaded', function() {
    // Inicializar eventos de la interfaz
    inicializarEventosUI();
    
    // Cargar datos al inicio desde el backend
    cargarDatosIniciales();
});