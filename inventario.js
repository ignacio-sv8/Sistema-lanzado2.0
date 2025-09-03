// inventario.js - Conectado con Supabase - VERSIÓN CON PAGINACIÓN
// Configuración de Supabase
const SUPABASE_URL = 'https://drlrjtloiopzwhqwsgqi.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRybHJqdGxvaW9wendocXdzZ3FpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0NTAwMzksImV4cCI6MjA2OTAyNjAzOX0.7f1255DDCGnNuxIOPCsXnH6RoF30l3SkLvv6f2YLXNA';

// Inicializar cliente de Supabase
const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Variables globales para paginación
let herramientasCache = [];
let herramientasFiltradas = [];
let paginaActual = 1;
const elementosPorPagina = 20; // Cambia este número según tus necesidades

// Cargar inventario desde Supabase
async function cargarInventario() {
    try {
        const { data: herramientas, error } = await supabaseClient
            .from('herramientas')
            .select('*')
            .order('id', { ascending: true });

        if (error) {
            console.error('Error loading inventory:', error);
            alert('Error al cargar el inventario');
            return;
        }

        herramientasCache = herramientas || [];
        herramientasFiltradas = [...herramientasCache];
        paginaActual = 1;
        mostrarInventario();
        actualizarPaginacion();
    } catch (error) {
        console.error('Unexpected error loading inventory:', error);
        alert('Error inesperado al cargar el inventario');
    }
}

// Mostrar inventario en la tabla con paginación
function mostrarInventario() {
    const tablaBody = document.querySelector('#tablaInventario tbody');
    
    // Calcular índices para la página actual
    const indiceInicio = (paginaActual - 1) * elementosPorPagina;
    const indiceFin = indiceInicio + elementosPorPagina;
    const herramientasPagina = herramientasFiltradas.slice(indiceInicio, indiceFin);
    
    // Verificar si hay herramientas disponibles para mostrar la columna ubicación
    const hayDisponibles = herramientasPagina.some(h => h.estado === 'Disponible');
    
    // Actualizar encabezados de la tabla
    actualizarEncabezadosTabla(hayDisponibles);
    
    tablaBody.innerHTML = '';

    if (herramientasPagina.length === 0) {
        const filaVacia = document.createElement('tr');
        filaVacia.innerHTML = `<td colspan="100%" style="text-align: center; padding: 20px; color: #666;">No se encontraron herramientas</td>`;
        tablaBody.appendChild(filaVacia);
        return;
    }

    herramientasPagina.forEach((h, i) => {
        const fila = document.createElement('tr');

        let estadoClass = '';
        switch(h.estado) {
            case 'En Mantención':
                estadoClass = 'style="background-color: #fff3cd;"';
                break;
            case 'Disponible':
                estadoClass = 'style="background-color: #d4edda;"';
                break;
            case 'Arriendo':
                estadoClass = 'style="background-color: #d1ecf1;"';
                break;
            case 'Fuera de Servicio':
                estadoClass = 'style="background-color: #f8d7da;"';
                break;
            case 'X cambio':
                estadoClass = 'style="background-color: #d1ecf1;"';
                break;
            case 'Extraviada':
                estadoClass = 'style="background-color: #c90011ff;"';
                break;
        }

        // Construir el HTML de la fila
        let filaHTML = `
            <td>${h.id_maquina}</td>
            <td>${h.nombre}</td>
            <td>${h.serie}</td>
            <td>${h.marca}</td>
            <td>${h.modelo}</td>
            <td>${h.tipo}</td>
            <td ${estadoClass}><strong>${h.estado}</strong></td>
            <td>${h.imagen ? `<img src="${h.imagen}" class="maquina-img"/>` : 'Sin imagen'}</td>
            <td>${h.fecha_ingreso}</td>
            <td>${h.categoria}</td>
            <td>${h.peso} kg</td>
        `;

        // Solo agregar la columna ubicación si hay herramientas disponibles en esta página
        if (hayDisponibles) {
            if (h.estado === 'Disponible') {
                filaHTML += `<td><strong>${h.ubicacion || 'Sin ubicación'}</strong></td>`;
            } else {
                filaHTML += `<td style="color: #6c757d; font-style: italic;">N/A</td>`;
            }
        }

        filaHTML += `
            <td>
                <button class="edit-btn" onclick="editar(${h.id})">Editar</button>
                <button class="delete-btn" onclick="eliminar(${h.id})">Eliminar</button>
                ${h.estado !== 'En Mantención' ? 
                    `<button class="mantenimiento-btn" onclick="irAMantencion(${h.id})">Mantención</button>` : 
                    `<button class="mantenimiento-btn" onclick="verEstadoMantencion('${h.serie}')" style="background-color: #6c757d;">En Mantención</button>`
                }
                <button class="mantenimiento-btn" onclick="verHistorial('${h.serie}')" style="background-color: #007bff;">Historial</button>
                <button class="mantenimiento-btn" onclick="verHistorialArriendo('${h.serie}')" style="background-color: #17a2b8;">Historial Arriendo</button>
                ${h.estado === 'Disponible' ? 
                    `<button class="arriendo-btn" onclick="irAArriendo(${h.id})">Arriendo</button>` : 
                    `<button class="arriendo-btn" onclick="alert('No disponible para arriendo')" style="background-color: #6c757d;">No Disponible</button>`
                }
            </td>
        `;

        fila.innerHTML = filaHTML;
        tablaBody.appendChild(fila);
    });

    // Mostrar información de paginación
    mostrarInfoPaginacion();
}

// Actualizar controles de paginación
function actualizarPaginacion() {
    const totalPaginas = Math.ceil(herramientasFiltradas.length / elementosPorPagina);
    const contenedorPaginacion = document.getElementById('paginacion') || crearContenedorPaginacion();
    
    contenedorPaginacion.innerHTML = '';

    if (totalPaginas <= 1) {
        contenedorPaginacion.style.display = 'none';
        return;
    }

    contenedorPaginacion.style.display = 'flex';

    // Botón Anterior
    const btnAnterior = document.createElement('button');
    btnAnterior.textContent = '← Anterior';
    btnAnterior.className = 'btn-paginacion';
    btnAnterior.disabled = paginaActual === 1;
    btnAnterior.onclick = () => cambiarPagina(paginaActual - 1);
    contenedorPaginacion.appendChild(btnAnterior);

    // Mostrar páginas
    const maxPaginasVisibles = 5;
    let paginaInicio = Math.max(1, paginaActual - Math.floor(maxPaginasVisibles / 2));
    let paginaFin = Math.min(totalPaginas, paginaInicio + maxPaginasVisibles - 1);

    // Ajustar si estamos cerca del final
    if (paginaFin - paginaInicio + 1 < maxPaginasVisibles) {
        paginaInicio = Math.max(1, paginaFin - maxPaginasVisibles + 1);
    }

    // Primera página si no está visible
    if (paginaInicio > 1) {
        const btn1 = document.createElement('button');
        btn1.textContent = '1';
        btn1.className = 'btn-paginacion';
        btn1.onclick = () => cambiarPagina(1);
        contenedorPaginacion.appendChild(btn1);

        if (paginaInicio > 2) {
            const btnPuntos = document.createElement('span');
            btnPuntos.textContent = '...';
            btnPuntos.className = 'paginacion-puntos';
            contenedorPaginacion.appendChild(btnPuntos);
        }
    }

    // Páginas visibles
    for (let i = paginaInicio; i <= paginaFin; i++) {
        const btnPagina = document.createElement('button');
        btnPagina.textContent = i;
        btnPagina.className = `btn-paginacion ${i === paginaActual ? 'activa' : ''}`;
        btnPagina.onclick = () => cambiarPagina(i);
        contenedorPaginacion.appendChild(btnPagina);
    }

    // Última página si no está visible
    if (paginaFin < totalPaginas) {
        if (paginaFin < totalPaginas - 1) {
            const btnPuntos = document.createElement('span');
            btnPuntos.textContent = '...';
            btnPuntos.className = 'paginacion-puntos';
            contenedorPaginacion.appendChild(btnPuntos);
        }

        const btnUltima = document.createElement('button');
        btnUltima.textContent = totalPaginas;
        btnUltima.className = 'btn-paginacion';
        btnUltima.onclick = () => cambiarPagina(totalPaginas);
        contenedorPaginacion.appendChild(btnUltima);
    }

    // Botón Siguiente
    const btnSiguiente = document.createElement('button');
    btnSiguiente.textContent = 'Siguiente →';
    btnSiguiente.className = 'btn-paginacion';
    btnSiguiente.disabled = paginaActual === totalPaginas;
    btnSiguiente.onclick = () => cambiarPagina(paginaActual + 1);
    contenedorPaginacion.appendChild(btnSiguiente);
}

// Crear contenedor de paginación si no existe
function crearContenedorPaginacion() {
    const contenedor = document.createElement('div');
    contenedor.id = 'paginacion';
    contenedor.className = 'paginacion';
    
    // Insertar después de la tabla
    const tabla = document.getElementById('tablaInventario');
    tabla.parentNode.insertBefore(contenedor, tabla.nextSibling);
    
    return contenedor;
}

// Cambiar página
function cambiarPagina(nuevaPagina) {
    const totalPaginas = Math.ceil(herramientasFiltradas.length / elementosPorPagina);
    
    if (nuevaPagina < 1 || nuevaPagina > totalPaginas) return;
    
    paginaActual = nuevaPagina;
    mostrarInventario();
    actualizarPaginacion();
    
    // Hacer scroll hacia arriba de la tabla
    const tabla = document.getElementById('tablaInventario');
    tabla.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Mostrar información de paginación
function mostrarInfoPaginacion() {
    let infoElemento = document.getElementById('info-paginacion');
    
    if (!infoElemento) {
        infoElemento = document.createElement('div');
        infoElemento.id = 'info-paginacion';
        infoElemento.className = 'info-paginacion';
        
        // Insertar antes de la tabla
        const tabla = document.getElementById('tablaInventario');
        tabla.parentNode.insertBefore(infoElemento, tabla);
    }
    
    const indiceInicio = (paginaActual - 1) * elementosPorPagina + 1;
    const indiceFin = Math.min(paginaActual * elementosPorPagina, herramientasFiltradas.length);
    const total = herramientasFiltradas.length;
    
    infoElemento.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding: 10px; background: #f8f9fa; border-radius: 5px;">
            <span>Mostrando ${indiceInicio} - ${indiceFin} de ${total} herramientas</span>
            <div>
                <label for="elementosPorPagina" style="margin-right: 10px;">Elementos por página:</label>
                <select id="elementosPorPagina" onchange="cambiarElementosPorPagina(this.value)" style="padding: 5px;">
                    <option value="10" ${elementosPorPagina === 10 ? 'selected' : ''}>10</option>
                    <option value="20" ${elementosPorPagina === 20 ? 'selected' : ''}>20</option>
                    <option value="50" ${elementosPorPagina === 50 ? 'selected' : ''}>50</option>
                    <option value="100" ${elementosPorPagina === 100 ? 'selected' : ''}>100</option>
                </select>
            </div>
        </div>
    `;
}

// Cambiar elementos por página
function cambiarElementosPorPagina(nuevoValor) {
    window.elementosPorPagina = parseInt(nuevoValor);
    paginaActual = 1;
    mostrarInventario();
    actualizarPaginacion();
}

// Función para actualizar los encabezados de la tabla
function actualizarEncabezadosTabla(mostrarUbicacion) {
    const tablaHead = document.querySelector('#tablaInventario thead tr');
    
    // Encabezados base
    const encabezadosBase = [
        'ID', 'Nombre', 'Serie', 'Marca', 'Modelo', 'Tipo', 'Estado', 
        'Imagen', 'Fecha', 'Categoría', 'Peso'
    ];
    
    // Agregar ubicación si hay herramientas disponibles
    if (mostrarUbicacion) {
        encabezadosBase.splice(11, 0, 'Ubicación'); // Insertar antes de "Acciones"
    }
    
    // Siempre agregar "Acciones" al final
    encabezadosBase.push('Acciones');
    
    // Limpiar y recrear encabezados
    tablaHead.innerHTML = '';
    encabezadosBase.forEach(encabezado => {
        const th = document.createElement('th');
        th.textContent = encabezado;
        tablaHead.appendChild(th);
    });
}

// Función para ir a arriendo con herramienta preseleccionada
async function irAArriendo(herramientaId) {
    const herramienta = herramientasCache.find(h => h.id === herramientaId);
    
    if (!herramienta || herramienta.estado !== 'Disponible') {
        alert('Esta herramienta no está disponible para arriendo');
        return;
    }

    // Guardar la herramienta seleccionada en sessionStorage
    sessionStorage.setItem('herramientaArriendo', JSON.stringify(herramienta));
    
    // Redirigir a la página de arriendo
    window.location.href = 'registrararriendo.html';
}

// Filtrar tabla (modificada para paginación)
function filtrarTabla() {
    const input = document.getElementById("buscarInput");
    const filtro = input.value.toLowerCase();
    
    if (filtro === '') {
        herramientasFiltradas = [...herramientasCache];
    } else {
        herramientasFiltradas = herramientasCache.filter(h => {
            return h.id_maquina.toLowerCase().includes(filtro) ||
                   h.nombre.toLowerCase().includes(filtro) ||
                   h.serie.toLowerCase().includes(filtro) ||
                   h.marca.toLowerCase().includes(filtro) ||
                   h.modelo.toLowerCase().includes(filtro) ||
                   h.tipo.toLowerCase().includes(filtro) ||
                   h.estado.toLowerCase().includes(filtro) ||
                   h.categoria.toLowerCase().includes(filtro) ||
                   (h.ubicacion && h.ubicacion.toLowerCase().includes(filtro));
        });
    }
    
    paginaActual = 1; // Resetear a la primera página cuando se filtra
    mostrarInventario();
    actualizarPaginacion();
}

// Editar herramienta
async function editar(herramientaId) {
    const herramienta = herramientasCache.find(h => h.id === herramientaId);
    
    if (!herramienta) {
        alert('Herramienta no encontrada');
        return;
    }

    document.getElementById('edit-id').value = herramienta.id;
    document.getElementById('edit-nombre').value = herramienta.nombre;
    document.getElementById('edit-serie').value = herramienta.serie;
    document.getElementById('edit-marca').value = herramienta.marca;
    document.getElementById('edit-modelo').value = herramienta.modelo;
    document.getElementById('edit-tipo').value = herramienta.tipo;
    document.getElementById('edit-estado').value = herramienta.estado;
    document.getElementById('edit-imagen').value = herramienta.imagen || '';
    document.getElementById('edit-fecha').value = herramienta.fecha_ingreso;
    document.getElementById('edit-categoria').value = herramienta.categoria;
    document.getElementById('edit-peso').value = herramienta.peso;
    document.getElementById('edit-ubicacion').value = herramienta.ubicacion || '';

    document.getElementById('modalEditar').style.display = 'flex';
}

function cerrarModal() {
    document.getElementById('modalEditar').style.display = 'none';
}

// Guardar edición
async function guardarEdicion() {
    const herramientaId = document.getElementById('edit-id').value;
    
    const datosActualizados = {
        nombre: document.getElementById('edit-nombre').value,
        serie: document.getElementById('edit-serie').value,
        marca: document.getElementById('edit-marca').value,
        modelo: document.getElementById('edit-modelo').value,
        tipo: document.getElementById('edit-tipo').value,
        estado: document.getElementById('edit-estado').value,
        imagen: document.getElementById('edit-imagen').value,
        fecha_ingreso: document.getElementById('edit-fecha').value,
        categoria: document.getElementById('edit-categoria').value,
        peso: parseFloat(document.getElementById('edit-peso').value),
        ubicacion: document.getElementById('edit-ubicacion').value,
        actualizado_en: new Date().toISOString()
    };

    try {
        const { data, error } = await supabaseClient
            .from('herramientas')
            .update(datosActualizados)
            .eq('id', herramientaId)
            .select();

        if (error) {
            console.error('Error updating tool:', error);
            alert('Error al actualizar la herramienta: ' + error.message);
        } else {
            console.log('Tool updated successfully:', data);
            alert('Herramienta actualizada con éxito');
            cerrarModal();
            cargarInventario(); // Recargar la tabla
        }
    } catch (error) {
        console.error('Unexpected error updating tool:', error);
        alert('Error inesperado al actualizar la herramienta');
    }
}

// Eliminar herramienta con clave de seguridad
async function eliminar(herramientaId) {
    // Primera confirmación
    if (!confirm('¿Estás seguro de eliminar esta herramienta?')) {
        return;
    }

    // Solicitar clave de seguridad
    const claveIngresada = prompt('Por seguridad, ingresa la clave de administrador:');
    
    // Verificar que se ingresó una clave
    if (claveIngresada === null) {
        // El usuario canceló
        return;
    }

    // Verificar la clave
    if (claveIngresada !== 'Marco2025') {
        alert('❌ Clave incorrecta. No se puede eliminar la herramienta.');
        return;
    }

    try {
        const { error } = await supabaseClient
            .from('herramientas')
            .delete()
            .eq('id', herramientaId);

        if (error) {
            console.error('Error deleting tool:', error);
            alert('Error al eliminar la herramienta: ' + error.message);
        } else {
            alert('✅ Herramienta eliminada con éxito');
            cargarInventario(); // Recargar la tabla
        }
    } catch (error) {
        console.error('Unexpected error deleting tool:', error);
        alert('Error inesperado al eliminar la herramienta');
    }
}

// Ir a mantención
async function irAMantencion(herramientaId) {
    const herramienta = herramientasCache.find(h => h.id === herramientaId);
    
    if (!herramienta) {
        alert('Herramienta no encontrada');
        return;
    }

    if (herramienta.estado === 'En Mantención') {
        alert('Esta herramienta ya está en mantención');
        return;
    }

    // Guardar la herramienta seleccionada en sessionStorage
    sessionStorage.setItem('herramientaMantencion', JSON.stringify(herramienta));
    window.location.href = 'registrarmantencion.html';
}

// Ver estado de mantención
async function verEstadoMantencion(numeroSerie) {
    try {
        const { data: mantenciones, error } = await supabaseClient
            .from('mantenciones')
            .select('*')
            .eq('herramienta_serie', numeroSerie)
            .neq('estado', 'Completada')
            .order('creado_en', { ascending: false })
            .limit(1);

        if (error) {
            console.error('Error fetching maintenance:', error);
            alert('Error al obtener información de mantención');
            return;
        }

        if (mantenciones && mantenciones.length > 0) {
            const mantencion = mantenciones[0];
            alert(`Estado de Mantención:\nTipo: ${mantencion.tipo_mantencion}\nEstado: ${mantencion.estado}\nTécnico: ${mantencion.tecnico}\nFecha Programada: ${mantencion.fecha_programada}\nPrioridad: ${mantencion.prioridad}`);
        } else {
            alert('No se encontró información de mantención activa');
        }
    } catch (error) {
        console.error('Unexpected error fetching maintenance:', error);
        alert('Error inesperado al obtener información de mantención');
    }
}

// [Resto de las funciones permanecen igual: verHistorial, verHistorialArriendo, cerrarHistorial, configurarCierreModalClick]

// FUNCIÓN MEJORADA: Ver historial de mantenimiento CON REPUESTOS
async function verHistorial(serieHerramienta) {
    try {
        console.log('Buscando historial para serie:', serieHerramienta);

        // Primero obtener el historial de mantenciones
        const { data: historial, error } = await supabaseClient
            .from('historial_mantenciones')
            .select('*')
            .eq('herramienta_serie', serieHerramienta)
            .order('fecha_fin', { ascending: false });

        if (error) {
            console.error('Error fetching maintenance history:', error);
            alert('Error al obtener historial de mantenciones');
            return;
        }

        const contenedor = document.getElementById('historialContenido');
        contenedor.innerHTML = '';

        if (!historial || historial.length === 0) {
            contenedor.innerHTML = '<p>No hay historial de mantenciones para esta herramienta.</p>';
        } else {
            // Procesar cada mantencion y obtener sus repuestos
            for (let i = 0; i < historial.length; i++) {
                const m = historial[i];
                
                // Buscar repuestos utilizados - CONSULTA MEJORADA
                let repuestosUsados = [];
                let costoTotalRepuestos = 0;
                
                try {
                    // Primero intentar por ID de mantencion en historial
                    if (m.id) {
                        const { data: repuestosPorId, error: errorId } = await supabaseClient
                            .from('mantencion_repuestos')
                            .select(`
                                *,
                                repuestos:repuesto_id (
                                    codigo,
                                    nombre,
                                    descripcion,
                                    precio
                                )
                            `)
                            .eq('mantencion_id', m.id);

                        if (!errorId && repuestosPorId && repuestosPorId.length > 0) {
                            repuestosUsados = repuestosPorId;
                        }
                    }

                    // Si no encontró por ID, buscar en la tabla de mantenciones activas
                    if (repuestosUsados.length === 0) {
                        const { data: mantencionActiva, error: errorActiva } = await supabaseClient
                            .from('mantenimientos')
                            .select('id')
                            .eq('herramienta_serie', serieHerramienta)
                            .eq('tipo_mantenimiento', m.tipo_mantenimiento)
                            .eq('tecnico', m.tecnico)
                            .gte('fecha_programada', m.fecha_inicio || m.fecha_fin)
                            .lte('fecha_programada', m.fecha_fin)
                            .limit(1);

                        if (!errorActiva && mantencionActiva && mantencionActiva.length > 0) {
                            const { data: repuestosPorMantencion, error: errorRepuestos } = await supabaseClient
                                .from('mantencion_repuestos')
                                .select(`
                                    *,
                                    repuestos:repuesto_id (
                                        codigo,
                                        nombre,
                                        descripcion,
                                        precio
                                    )
                                `)
                                .eq('mantencion_id', mantencionActiva[0].id);

                            if (!errorRepuestos && repuestosPorMantencion) {
                                repuestosUsados = repuestosPorMantencion;
                            }
                        }
                    }

                } catch (repuestosError) {
                    console.error('Error fetching spare parts for mantencion:', m.id, repuestosError);
                }

                // Calcular costo total de repuestos
                if (repuestosUsados && repuestosUsados.length > 0) {
                    costoTotalRepuestos = repuestosUsados.reduce((total, ru) => {
                        const precio = ru.repuestos?.precio || 0;
                        return total + (ru.cantidad_usada * precio);
                    }, 0);
                }

                const div = document.createElement('div');
                div.style.cssText = `
                    border: 1px solid #ddd;
                    margin-bottom: 20px;
                    padding: 20px;
                    border-radius: 8px;
                    background: #f8f9fa;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                `;
                
                // Sección de repuestos mejorada
                let seccionRepuestos = '';
                
                if (repuestosUsados && repuestosUsados.length > 0) {
                    seccionRepuestos = `
                        <div style="
                            background: #fff; 
                            padding: 15px; 
                            border-radius: 6px; 
                            margin-top: 15px;
                            border-left: 4px solid #28a745;
                        ">
                            <h5 style="margin: 0 0 15px 0; color: #28a745;">
                                🔧 Repuestos Utilizados:
                            </h5>
                            <div style="overflow-x: auto;">
                                <table style="width: 100%; border-collapse: collapse; font-size: 0.9em;">
                                    <thead>
                                        <tr style="background: #f8f9fa;">
                                            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Código</th>
                                            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Nombre</th>
                                            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Descripción</th>
                                            <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">Cantidad</th>
                                            <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Precio Unit.</th>
                                            <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${repuestosUsados.map(ru => {
                                            const precio = ru.repuestos?.precio || 0;
                                            const total = ru.cantidad_usada * precio;
                                            return `
                                                <tr>
                                                    <td style="padding: 8px; border: 1px solid #ddd;"><strong>${ru.repuestos?.codigo || 'N/A'}</strong></td>
                                                    <td style="padding: 8px; border: 1px solid #ddd;">${ru.repuestos?.nombre || 'Desconocido'}</td>
                                                    <td style="padding: 8px; border: 1px solid #ddd; font-size: 0.85em; color: #666;">${ru.repuestos?.descripcion || 'Sin descripción'}</td>
                                                    <td style="padding: 8px; border: 1px solid #ddd; text-align: center;"><strong>${ru.cantidad_usada}</strong></td>
                                                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right;">$${precio.toLocaleString('es-CL')}</td>
                                                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right;"><strong>$${total.toLocaleString('es-CL')}</strong></td>
                                                </tr>
                                            `;
                                        }).join('')}
                                    </tbody>
                                </table>
                                <div style="margin-top: 10px; text-align: right; font-weight: bold; color: #28a745;">
                                    💰 Total Repuestos: $${costoTotalRepuestos.toLocaleString('es-CL')}
                                </div>
                            </div>
                        </div>
                    `;
                } else {
                    seccionRepuestos = `
                        <div style="
                            background: #f8f9fa; 
                            padding: 15px; 
                            border-radius: 6px; 
                            margin-top: 15px;
                            text-align: center;
                            color: #6c757d;
                            font-style: italic;
                        ">
                            ℹ️ No se encontraron repuestos registrados para esta mantención
                        </div>
                    `;
                }

                div.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                        <h4 style="margin: 0; color: #333; font-size: 1.2em;">
                            🔧 Mantención ID: ${m.id || 'N/A'}
                        </h4>
                        <span style="
                            background: #007bff; 
                            color: white; 
                            padding: 6px 12px; 
                            border-radius: 20px; 
                            font-size: 0.85em;
                            font-weight: bold;
                        ">
                            ${m.tipo_mantenimiento}
                        </span>
                    </div>
                    
                    <div style="
                        background: #fff; 
                        padding: 15px; 
                        border-radius: 6px; 
                        margin-bottom: 15px;
                    ">
                        <h5 style="margin: 0 0 10px 0; color: #495057;">
                            📋 Información de la Mantención:
                        </h5>
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 10px;">
                            <p style="margin: 5px 0;"><strong>📅 Fecha Inicio:</strong> ${m.fecha_inicio || 'N/A'}</p>
                            <p style="margin: 5px 0;"><strong>📅 Fecha Fin:</strong> ${m.fecha_fin}</p>
                            <p style="margin: 5px 0;"><strong>👤 Técnico:</strong> ${m.tecnico}</p>
                            <p style="margin: 5px 0;"><strong>⚡ Prioridad:</strong> ${m.prioridad}</p>
                            <p style="margin: 5px 0;"><strong>💰 Costo Mantención:</strong> $${Number(m.costo || 0).toLocaleString('es-CL')}</p>
                            <p style="margin: 5px 0;"><strong>💰 Costo Repuestos:</strong> $${costoTotalRepuestos.toLocaleString('es-CL')}</p>
                            <p style="margin: 5px 0;"><strong>📍 Ubicación:</strong> ${m.ubicacion || 'No especificada'}</p>
                            <p style="margin: 5px 0;"><strong>💰 TOTAL:</strong> <span style="color: #dc3545; font-weight: bold;">$${(Number(m.costo || 0) + costoTotalRepuestos).toLocaleString('es-CL')}</span></p>
                        </div>
                        ${m.observaciones ? `<p style="margin: 10px 0 5px 0;"><strong>📝 Observaciones:</strong> ${m.observaciones}</p>` : ''}
                        ${m.tiempo_total_horas ? `<p style="margin: 5px 0;"><strong>⏱️ Tiempo Total:</strong> ${m.tiempo_total_horas} horas</p>` : ''}
                    </div>

                    ${seccionRepuestos}
                `;
                
                contenedor.appendChild(div);
            }
        }

        // Configurar título del modal
        const modalTitle = document.querySelector('#modalHistorial h2');
        if (modalTitle) {
            modalTitle.textContent = `Historial de Mantenciones - Serie: ${serieHerramienta}`;
        }

        document.getElementById('modalHistorial').style.display = 'flex';
        
    } catch (error) {
        console.error('Error completo en verHistorial:', error);
        
        const contenedor = document.getElementById('historialContenido');
        contenedor.innerHTML = `
            <div style="text-align: center; padding: 20px; color: #dc3545;">
                <h4>❌ Error al cargar historial</h4>
                <p>Ocurrió un error inesperado al obtener el historial de mantenciones.</p>
                <p style="font-size: 0.9em; color: #666;">
                    Error: ${error.message || 'Error desconocido'}
                </p>
                <button onclick="verHistorial('${serieHerramienta}')" style="
                    background: #007bff; 
                    color: white; 
                    border: none; 
                    padding: 8px 16px; 
                    border-radius: 4px; 
                    cursor: pointer;
                    margin-top: 10px;
                ">
                    🔄 Reintentar
                </button>
            </div>
        `;
        
        document.getElementById('modalHistorial').style.display = 'flex';
    }
}

// Ver historial de arriendos - Función corregida y simplificada
async function verHistorialArriendo(serie) {
    try {
        console.log('Buscando historial para serie:', serie);
        
        // Primero, buscar todos los arriendos donde la serie aparezca como herramienta inicial
        const { data: arriendosIniciales, error: errorIniciales } = await supabaseClient
            .from('arriendos')
            .select(`
                *,
                historial_arriendos (
                    fecha,
                    tipo,
                    herramienta_serie,
                    herramienta_nombre,
                    herramienta_marca,
                    herramienta_modelo,
                    numero_guia,
                    foto_guia,
                    observaciones
                )
            `)
            .eq('herramienta_serie', serie)
            .order('creado_en', { ascending: false });

        if (errorIniciales) {
            console.error('Error fetching initial rentals:', errorIniciales);
        }

        // Luego, buscar en el historial de arriendos
        const { data: historialData, error: errorHistorial } = await supabaseClient
            .from('historial_arriendos')
            .select('arriendo_id')
            .eq('herramienta_serie', serie);

        if (errorHistorial) {
            console.error('Error fetching history data:', errorHistorial);
        }

        // Obtener los IDs únicos de arriendos del historial
        const arriendoIdsDelHistorial = historialData ? [...new Set(historialData.map(h => h.arriendo_id))] : [];
        
        // Buscar los arriendos completos usando los IDs del historial
        let arriendosDelHistorial = [];
        if (arriendoIdsDelHistorial.length > 0) {
            const { data: arriendosHistorialCompletos, error: errorHistorialCompleto } = await supabaseClient
                .from('arriendos')
                .select(`
                    *,
                    historial_arriendos (
                        fecha,
                        tipo,
                        herramienta_serie,
                        herramienta_nombre,
                        herramienta_marca,
                        herramienta_modelo,
                        numero_guia,
                        foto_guia,
                        observaciones
                    )
                `)
                .in('id', arriendoIdsDelHistorial)
                .order('creado_en', { ascending: false });

            if (errorHistorialCompleto) {
                console.error('Error fetching complete history rentals:', errorHistorialCompleto);
            } else {
                arriendosDelHistorial = arriendosHistorialCompletos || [];
            }
        }

        // Combinar y eliminar duplicados
        const todosLosArriendos = [
            ...(arriendosIniciales || []),
            ...arriendosDelHistorial
        ];

        // Eliminar duplicados basados en ID
        const arriendosUnicos = todosLosArriendos.filter((arriendo, index, self) =>
            index === self.findIndex(a => a.id === arriendo.id)
        );

        console.log('Arriendos encontrados:', arriendosUnicos.length);

        // Ordenar por fecha de creación
        arriendosUnicos.sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en));

        const contenedor = document.getElementById('historialContenido');
        contenedor.innerHTML = '';

        if (arriendosUnicos.length === 0) {
            contenedor.innerHTML = `
                <div style="text-align: center; padding: 20px; color: #666;">
                    <p>No hay historial de arriendos para la herramienta con serie: <strong>${serie}</strong></p>
                    <p style="font-size: 0.9em;">Esta herramienta no ha sido utilizada en ningún arriendo.</p>
                </div>
            `;
        } else {
            // Agregar encabezado con información
            const header = document.createElement('div');
            header.style.cssText = `
                background: #f8f9fa;
                padding: 15px;
                border-radius: 8px;
                margin-bottom: 20px;
                border-left: 4px solid #007bff;
            `;
            header.innerHTML = `
                <h4 style="margin: 0 0 5px 0; color: #333;">
                    📋 Historial de Arriendos - Serie: ${serie}
                </h4>
                <p style="margin: 0; color: #666; font-size: 0.9em;">
                    Se encontraron ${arriendosUnicos.length} arriendo(s) donde participó esta herramienta
                </p>
            `;
            contenedor.appendChild(header);

            arriendosUnicos.forEach((arriendo, index) => {
                // Determinar el período de uso de esta herramienta específica
                let periodoUso = '';
                let esHerramientaInicial = arriendo.herramienta_serie === serie;
                let cambiosHerramienta = [];
                
                if (arriendo.historial_arriendos) {
                    cambiosHerramienta = arriendo.historial_arriendos
                        .filter(h => h.herramienta_serie === serie)
                        .sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
                }

                if (esHerramientaInicial && cambiosHerramienta.length > 0) {
                    // Fue inicial y luego cambió
                    const ultimoCambio = cambiosHerramienta[cambiosHerramienta.length - 1];
                    periodoUso = `Herramienta inicial hasta ${ultimoCambio.fecha} (${ultimoCambio.tipo})`;
                } else if (esHerramientaInicial) {
                    // Solo fue herramienta inicial
                    if (arriendo.estado === 'Completado') {
                        periodoUso = `Herramienta inicial - Todo el arriendo (${arriendo.fecha_inicio} → ${arriendo.fecha_devolucion})`;
                    } else {
                        periodoUso = `Herramienta inicial - Arriendo activo desde ${arriendo.fecha_inicio}`;
                    }
                } else if (cambiosHerramienta.length > 0) {
                    // Solo aparece en cambios
                    const primerCambio = cambiosHerramienta[0];
                    const ultimoCambio = cambiosHerramienta[cambiosHerramienta.length - 1];
                    
                    if (cambiosHerramienta.length === 1) {
                        if (arriendo.estado === 'Completado') {
                            periodoUso = `Desde ${primerCambio.fecha} hasta devolución (${arriendo.fecha_devolucion})`;
                        } else {
                            periodoUso = `Desde ${primerCambio.fecha} - Arriendo activo`;
                        }
                    } else {
                        periodoUso = `Desde ${primerCambio.fecha} hasta ${ultimoCambio.fecha}`;
                    }
                }

                const div = document.createElement('div');
                div.style.cssText = `
                    border: 1px solid #ddd;
                    margin-bottom: 20px;
                    padding: 20px;
                    border-radius: 8px;
                    background: ${arriendo.estado === 'Activo' ? '#e8f4fd' : '#f8f9fa'};
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                `;
                
                div.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                        <h4 style="margin: 0; color: #333; font-size: 1.2em;">
                            🏢 ID: ${arriendo.id_arriendo || 'N/A'}
                        </h4>
                        <span style="
                            background: ${arriendo.estado === 'Activo' ? '#28a745' : '#6c757d'}; 
                            color: white; 
                            padding: 6px 12px; 
                            border-radius: 20px; 
                            font-size: 0.85em;
                            font-weight: bold;
                        ">
                            ${arriendo.estado}
                        </span>
                    </div>
                    
                    <div style="
                        background: #fff; 
                        padding: 15px; 
                        border-radius: 6px; 
                        margin-bottom: 15px;
                        border-left: 4px solid #007bff;
                    ">
                        <h5 style="margin: 0 0 10px 0; color: #007bff;">
                            ⏱️ Período de Uso de esta Herramienta:
                        </h5>
                        <p style="margin: 0; font-weight: bold; color: #333;">
                            ${periodoUso}
                        </p>
                    </div>
                    
                    <div style="
                        background: #fff; 
                        padding: 15px; 
                        border-radius: 6px; 
                        margin-bottom: 15px;
                    ">
                        <h5 style="margin: 0 0 10px 0; color: #495057;">
                            📋 Información del Arriendo:
                        </h5>
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 10px;">
                            <p style="margin: 5px 0;"><strong>🏢 Empresa:</strong> ${arriendo.nombre_empresa}</p>
                            <p style="margin: 5px 0;"><strong>🆔 RUT:</strong> ${arriendo.rut_empresa}</p>
                            <p style="margin: 5px 0;"><strong>📅 Inicio:</strong> ${arriendo.fecha_inicio}</p>
                            <p style="margin: 5px 0;"><strong>📅 Término:</strong> ${arriendo.fecha_devolucion || '<span style="color: #28a745;">En uso</span>'}</p>
                            <p style="margin: 5px 0;"><strong>👤 Entrega:</strong> ${arriendo.responsable_entrega}</p>
                            <p style="margin: 5px 0;"><strong>👤 Recepción:</strong> ${arriendo.responsable_recepcion || 'Pendiente'}</p>
                        </div>
                        <p style="margin: 10px 0 5px 0;"><strong>📍 Dirección:</strong> ${arriendo.direccion_entrega}</p>
                    </div>

                    ${arriendo.historial_arriendos && arriendo.historial_arriendos.length > 0 ? `
                        <div style="background: #fff; padding: 15px; border-radius: 6px;">
                            <h5 style="margin: 0 0 15px 0; color: #495057;">
                                🔄 Historial Completo del Arriendo:
                            </h5>
                            ${arriendo.historial_arriendos
                                .sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
                                .map(h => `
                                <div style="
                                    border-left: 4px solid ${h.herramienta_serie === serie ? '#007bff' : '#dee2e6'}; 
                                    padding: 12px; 
                                    margin: 10px 0; 
                                    background: ${h.herramienta_serie === serie ? '#f8f9ff' : '#f8f9fa'}; 
                                    border-radius: 0 6px 6px 0;
                                    ${h.herramienta_serie === serie ? 'box-shadow: 0 2px 4px rgba(0,123,255,0.1);' : ''}
                                ">
                                    ${h.herramienta_serie === serie ? '<div style="color: #007bff; font-weight: bold; margin-bottom: 8px;">🎯 Esta Herramienta</div>' : ''}
                                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; font-size: 0.9em;">
                                        <p style="margin: 2px 0;"><strong>📅 Fecha:</strong> ${h.fecha}</p>
                                        <p style="margin: 2px 0;"><strong>🔄 Tipo:</strong> ${h.tipo}</p>
                                        <p style="margin: 2px 0;"><strong>🏷️ Serie:</strong> 
                                            <span style="
                                                font-weight: ${h.herramienta_serie === serie ? 'bold' : 'normal'}; 
                                                color: ${h.herramienta_serie === serie ? '#007bff' : 'inherit'};
                                                ${h.herramienta_serie === serie ? 'background: #e3f2fd; padding: 2px 6px; border-radius: 4px;' : ''}
                                            ">
                                                ${h.herramienta_serie}
                                            </span>
                                        </p>
                                        <p style="margin: 2px 0;"><strong>🔧 Herramienta:</strong> ${h.herramienta_nombre}</p>
                                        <p style="margin: 2px 0;"><strong>🏭 Marca/Modelo:</strong> ${h.herramienta_marca} ${h.herramienta_modelo}</p>
                                        ${h.numero_guia ? `<p style="margin: 2px 0;"><strong>📋 Guía:</strong> ${h.numero_guia}</p>` : ''}
                                    </div>
                                    ${h.observaciones ? `<p style="margin: 8px 0 2px 0;"><strong>📝 Observaciones:</strong> ${h.observaciones}</p>` : ''}
                                    ${h.foto_guia ? `
                                        <div style="margin-top: 10px;">
                                            <img src="${h.foto_guia}" alt="Foto Guía" style="
                                                max-width: 150px; 
                                                border-radius: 4px; 
                                                border: 1px solid #ccc;
                                                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                                            ">
                                        </div>
                                    ` : ''}
                                </div>
                            `).join('')}
                        </div>
                    ` : ''}
                `;
                contenedor.appendChild(div);
            });
        }

        // Configurar título del modal
        const modalTitle = document.querySelector('#modalHistorial h2');
        if (modalTitle) {
            modalTitle.textContent = `Historial de Arriendos - Serie: ${serie}`;
        }

        // Mostrar el modal
        document.getElementById('modalHistorial').style.display = 'flex';
        
    } catch (error) {
        console.error('Error completo en verHistorialArriendo:', error);
        
        const contenedor = document.getElementById('historialContenido');
        contenedor.innerHTML = `
            <div style="text-align: center; padding: 20px; color: #dc3545;">
                <h4>❌ Error al cargar historial</h4>
                <p>Ocurrió un error inesperado al obtener el historial de arriendos.</p>
                <p style="font-size: 0.9em; color: #666;">
                    Error: ${error.message || 'Error desconocido'}
                </p>
                <button onclick="verHistorialArriendo('${serie}')" style="
                    background: #007bff; 
                    color: white; 
                    border: none; 
                    padding: 8px 16px; 
                    border-radius: 4px; 
                    cursor: pointer;
                    margin-top: 10px;
                ">
                    🔄 Reintentar
                </button>
            </div>
        `;
        
        document.getElementById('modalHistorial').style.display = 'flex';
    }
}

// Cerrar modal de historial
function cerrarHistorial() {
    document.getElementById('modalHistorial').style.display = 'none';
}

// Función para cerrar modal haciendo clic fuera del contenido
function configurarCierreModalClick() {
    const modales = ['modalHistorial', 'modalEditar'];
    
    modales.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.addEventListener('click', function(event) {
                // Si se hace clic en el fondo del modal (no en el contenido)
                if (event.target === modal) {
                    modal.style.display = 'none';
                }
            });
        }
    });
}

// Cargar inventario al cargar la página
window.onload = function() {
    cargarInventario();
    configurarCierreModalClick();
};