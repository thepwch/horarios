// 1. Importamos Firebase directamente desde internet
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getFirestore, doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// 2. PEGA TU CONFIGURACIÓN AQUÍ (Reemplaza este bloque con el tuyo)
const firebaseConfig = {
  apiKey: "AIzaSyBjWow7Mhbw00VvnILjDFObBJX059_ANro",
  authDomain: "horariosbd.firebaseapp.com",
  projectId: "horariosbd",
  storageBucket: "horariosbd.firebasestorage.app",
  messagingSenderId: "764174890234",
  appId: "1:764174890234:web:fad07ee9f7cd5214dbc543"
};

// ... (Tus imports y firebaseConfig de Firebase se quedan igualitos arriba) ...

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Definición de los bloques horarios de la app
const bloquesHorarios = [
    "Despertar", "09:00", "10:00", "11:00", "12:00", 
    "13:00", "14:00", "15:00", "16:00", "17:00", 
    "18:00", "19:00", "20:00", "21:00", "Dormir"
];

// Nombres de los días a procesar (De Lunes a Sábado según la especificación)
const diasSemana = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

// Variable global para controlar en qué semana está parado el usuario (Ej: "2026-W25")
//let semanaActualId = "2026-W25"; 

// Variable para saber la fecha exacta que el usuario está mirando en pantalla
// Busca esta línea en tu app.js (está cerca de donde declaras las variables globales) 

// REEMPLÁZALA POR ESTO:
let fechaActualVista = new Date();
if (fechaActualVista.getDay() === 0) { // 0 significa Domingo
    fechaActualVista.setDate(fechaActualVista.getDate() + 1); // Saltamos al lunes
}

let semanaActualId = ""; // Se calculará automáticamente

// --- REQUISITO FUNCIONAL: LÓGICA DE PLANTILLAS ---

// Genera la configuración limpia de un día en base a la plantilla seleccionada
function obtenerDatosPlantilla(tipoPlantilla) {
    let delDia = {};
    
    if (tipoPlantilla === "Miraflores") {
        bloquesHorarios.forEach(bloque => {
            // Oli siempre en Miraflores (M)
            // Flor de 12:00 a 21:00 (F)
            let esHoraFlor = (bloque !== "Despertar" && bloque !== "Dormir" && parseInt(bloque) >= 12 && parseInt(bloque) <= 21);
            delDia[bloque] = {
                oli: "M",
                flor: esHoraFlor ? "F" : ""
            };
        });
    } else if (tipoPlantilla === "Guarangos") {
        bloquesHorarios.forEach(bloque => {
            let configOli = "G"; // Por defecto Guarangos
            if (bloque === "Despertar" || bloque === "09:00" || bloque === "20:00" || bloque === "21:00" || bloque === "Dormir") {
                configOli = "M"; // Miraflores en extremos del día
            }
            
            // Flor de 09:00 a 18:00 (F)
            let esHoraFlor = (bloque !== "Despertar" && bloque !== "Dormir" && parseInt(bloque) >= 9 && parseInt(bloque) <= 18);
            delDia[bloque] = {
                oli: configOli,
                flor: esHoraFlor ? "F" : ""
            };
        });
    }
    return delDia;
}

// --- GENERACIÓN DE NUEVAS SEMANAS POR DEFECTO ---
function generarSemanaPorDefecto() {
    let estructuraSemana = {};
    diasSemana.forEach(dia => {
        // Miércoles va a Guarangos, el resto a Miraflores por defecto
        if (dia === "Miércoles") {
            estructuraSemana[dia] = { plantilla: "Guarangos", bloques: obtenerDatosPlantilla("Guarangos"), comentarios: "" };
        } else {
            estructuraSemana[dia] = { plantilla: "Miraflores", bloques: obtenerDatosPlantilla("Miraflores"), comentarios: "" };
        }
    });
    return estructuraSemana;
}

// --- UTILIDADES DE FECHA ---
function esMismaFecha(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// Índice del bloque horario que corresponde a la hora actual
function indiceBloqueActual() {
    const h = new Date().getHours();
    if (h < 9) return 0;                       // Despertar
    if (h > 21) return bloquesHorarios.length - 1; // Dormir
    return bloquesHorarios.indexOf(String(h).padStart(2, '0') + ":00");
}

function renderizarTabla(datosSemana) {
    const headerDias = document.getElementById('headerDias');
    const subHeaderEntidades = document.getElementById('subHeaderEntidades');
    const tableBody = document.getElementById('tableBody');

    // Limpiamos contenido anterior
    headerDias.innerHTML = '<th class="sticky-col"></th>';
    subHeaderEntidades.innerHTML = '<td class="sticky-col"></td>';
    tableBody.innerHTML = '';

    let fechaLunes = obtenerLunes(fechaActualVista);
    const hoy = new Date();

    const nombresCortos = {
        "Lunes": "Lun", "Martes": "Mar", "Miércoles": "Mie",
        "Jueves": "Jue", "Viernes": "Vie", "Sábado": "Sab"
    };

    // Qué día de la semana visible es hoy (si alguno)
    let diaHoy = null;

    // 1. Crear columnas de los días (Con raya separadora fin-dia)
    let htmlHeader = '';
    let htmlSub = '';
    diasSemana.forEach((dia, index) => {
        let fechaDelDia = new Date(fechaLunes);
        fechaDelDia.setDate(fechaLunes.getDate() + index);

        const esHoy = esMismaFecha(fechaDelDia, hoy);
        if (esHoy) diaHoy = dia;
        const claseHoy = esHoy ? ' dia-actual' : '';

        const tieneNota = (datosSemana[dia].comentarios || '').trim() !== '';
        const tagHoy = esHoy ? '<span class="tag-hoy">HOY</span>' : '';
        const puntoNota = tieneNota ? '<span class="dot-nota"></span>' : '';

        let tituloDia = `${nombresCortos[dia]} ${fechaDelDia.getDate()}`;

        htmlHeader += `<th colspan="2" class="dia-header fin-dia${claseHoy}" onclick="abrirModalEdicion('${dia}')">${tagHoy}${tituloDia}${puntoNota}</th>`;
        htmlSub += `<td class="${claseHoy.trim()}">O</td><td class="fin-dia${claseHoy}">F</td>`;
    });
    headerDias.innerHTML += htmlHeader;
    subHeaderEntidades.innerHTML += htmlSub;

    // 2. Crear filas de horarios
    let htmlBody = '';
    bloquesHorarios.forEach(bloque => {
        let filaHTML = `<tr><td class="sticky-col">${bloque}</td>`;

        diasSemana.forEach(dia => {
            let dataBloque = datosSemana[dia].bloques[bloque] || { oli: "", flor: "" };
            const claseHoy = dia === diaHoy ? ' dia-actual' : '';

            let claseOli = (dataBloque.oli ? `celda-${dataBloque.oli.toLowerCase()}` : '') + claseHoy;
            // A Flor SIEMPRE le ponemos la clase fin-dia para dibujar la línea blanca
            let claseFlor = (dataBloque.flor ? `celda-${dataBloque.flor.toLowerCase()} fin-dia` : 'fin-dia') + claseHoy;

            filaHTML += `<td class="${claseOli.trim()}">${dataBloque.oli}</td>`;
            filaHTML += `<td class="${claseFlor}">${dataBloque.flor}</td>`;
        });

        filaHTML += `</tr>`;
        htmlBody += filaHTML;
    });
    tableBody.innerHTML = htmlBody;

    // Mostrar comentarios abajo
    const listaComentarios = document.getElementById('listaComentarios');
    listaComentarios.innerHTML = '';
    let hayComentarios = false;

    diasSemana.forEach(dia => {
        let comentario = datosSemana[dia].comentarios;
        if (comentario && comentario.trim() !== "") {
            hayComentarios = true;
            listaComentarios.innerHTML += `<p><strong>${dia}:</strong> ${comentario}</p>`;
        }
    });

    if (!hayComentarios) {
        listaComentarios.innerHTML = '<p style="color: #ccc;"><em>Sin notas.</em></p>';
    }
}

// Desplaza suavemente la tabla para centrar la fila de la hora actual
function autoscrollHoraActual() {
    const contenedor = document.querySelector('.table-container');
    const fila = document.getElementById('tableBody').rows[indiceBloqueActual()];
    if (!contenedor || !fila) return;
    const rc = contenedor.getBoundingClientRect();
    const rf = fila.getBoundingClientRect();
    const destino = contenedor.scrollTop + (rf.top - rc.top) - rc.height / 2 + rf.height / 2;
    contenedor.scrollTo({ top: Math.max(0, destino), behavior: 'smooth' });
}

// Datos de la semana en pantalla (lo confirmado en Firestore + vista previa de la edición en curso)
let semanaDePrueba = {};
let primeraCarga = true;

// --- MOTOR DE NAVEGACIÓN TEMPORAL ---

// 1. Función para encontrar siempre el Lunes de la semana que estamos viendo
function obtenerLunes(fecha) {
    let d = new Date(fecha);
    let dia = d.getDay(); // 0 es domingo, 1 es lunes...
    let diff = d.getDate() - dia + (dia === 0 ? -6 : 1); // Ajuste matemático
    return new Date(d.setDate(diff));
}

// 2. Función para crear un ID único para Firebase basado en el Lunes (Ej: "semana_2026-05-11")
function generarIdSemana(fechaLunes) {
    let anio = fechaLunes.getFullYear();
    let mes = String(fechaLunes.getMonth() + 1).padStart(2, '0');
    let dia = String(fechaLunes.getDate()).padStart(2, '0');
    return `semana_${anio}-${mes}-${dia}`;
}

// 3. Función para cambiar el título grande de la pantalla
function actualizarTituloWeb(fechaLunes) {
    let fechaDomingo = new Date(fechaLunes);
    fechaDomingo.setDate(fechaDomingo.getDate() + 6); // Le sumamos 6 días al lunes

    const opciones = { month: 'long' };
    let mesLunes = fechaLunes.toLocaleDateString('es-ES', opciones);
    let mesDomingo = fechaDomingo.toLocaleDateString('es-ES', opciones);

    // Si la semana cruza de un mes a otro (Ej: 28 Mayo al 3 Junio)
    let texto = `Semana del ${fechaLunes.getDate()} `;
    if (mesLunes !== mesDomingo) texto += `de ${mesLunes} `;
    texto += `al ${fechaDomingo.getDate()} de ${mesDomingo}`;

    document.getElementById('weekTitle').innerText = texto;
}

// --- INICIALIZACIÓN DE LA APLICACIÓN ---
// Parte siempre de la semana por defecto y "plancha" encima lo guardado en la nube,
// completando días o bloques que falten con su plantilla.
window.inicializarApp = async function() {
    let lunes = obtenerLunes(fechaActualVista);
    semanaActualId = generarIdSemana(lunes);
    actualizarTituloWeb(lunes);

    semanaDePrueba = generarSemanaPorDefecto();

    try {
        const semanaRef = doc(db, "semanas", semanaActualId);
        const docSnap = await getDoc(semanaRef);

        if (docSnap.exists()) {
            let datosGuardados = docSnap.data();
            for (let dia in datosGuardados) {
                if (!semanaDePrueba[dia]) continue; // ignoramos claves desconocidas
                let guardado = datosGuardados[dia] || {};
                semanaDePrueba[dia] = {
                    ...semanaDePrueba[dia],
                    ...guardado,
                    bloques: { ...semanaDePrueba[dia].bloques, ...(guardado.bloques || {}) }
                };
            }
        }
    } catch (error) {
        console.error("Error al conectar:", error);
    }

    renderizarTabla(semanaDePrueba);

    if (primeraCarga) {
        primeraCarga = false;
        requestAnimationFrame(autoscrollHoraActual);
    }
};

// --- MODAL DE EDICIÓN ---

// Día que se está editando y copia de cómo estaba antes de abrir el modal
let diaSeleccionado = "";
let respaldoDia = null;
let guardando = false;

// Llenar los campos de selección con los horarios (Incluye Despertar y Dormir)
const cargarDesplegables = () => {
    const selects = ['oliDesde', 'oliHasta', 'florIngreso'];
    selects.forEach(id => {
        const select = document.getElementById(id);
        select.innerHTML = '';
        bloquesHorarios.forEach(bloque => {
            select.innerHTML += `<option value="${bloque}">${bloque}</option>`;
        });
    });
};
cargarDesplegables();

window.abrirModalEdicion = function(dia) {
    diaSeleccionado = dia;
    respaldoDia = JSON.parse(JSON.stringify(semanaDePrueba[dia])); // borrador: guardamos el estado original
    document.getElementById('modalTitle').innerText = `Editar: ${dia}`;
    document.getElementById('comentariosDia').value = semanaDePrueba[dia].comentarios || "";

    let modal = document.getElementById('editModal');
    modal.style.display = 'block';
    setTimeout(() => modal.classList.add('show'), 10);
};

function cerrarModalAnimado() {
    let modal = document.getElementById('editModal');
    modal.classList.remove('show');
    setTimeout(() => { modal.style.display = 'none'; }, 300);
}

// Cerrar sin guardar: descartamos la vista previa y volvemos al estado original
function cancelarEdicion() {
    if (guardando) return;
    if (respaldoDia && diaSeleccionado) {
        semanaDePrueba[diaSeleccionado] = respaldoDia;
        respaldoDia = null;
        renderizarTabla(semanaDePrueba);
    }
    cerrarModalAnimado();
}

document.getElementById('closeModal').addEventListener('click', cancelarEdicion);
document.getElementById('modalOverlay').addEventListener('click', cancelarEdicion);

// Aplicar bloque de horas a Oli (vista previa hasta guardar)
window.aplicarBloqueOli = function() {
    let desdeVal = document.getElementById('oliDesde').value;
    let hastaVal = document.getElementById('oliHasta').value;
    let ubiSeleccionada = document.querySelector('input[name="oliUbicacion"]:checked').value;

    let idxDesde = bloquesHorarios.indexOf(desdeVal);
    let idxHasta = bloquesHorarios.indexOf(hastaVal);

    if (idxDesde > idxHasta) return alert("La hora de inicio debe ser antes que la hora de fin.");

    bloquesHorarios.forEach((bloque, idx) => {
        if (idx >= idxDesde && idx <= idxHasta) {
            semanaDePrueba[diaSeleccionado].bloques[bloque].oli = ubiSeleccionada;
        }
    });

    renderizarTabla(semanaDePrueba);
};

// Calcular 9 horas automáticas de Flor (vista previa hasta guardar)
window.aplicarTurnoFlor = function() {
    let horaIngreso = document.getElementById('florIngreso').value;
    let idxIngreso = bloquesHorarios.indexOf(horaIngreso);
    let horasAsignadas = 0;

    bloquesHorarios.forEach((bloque, idx) => {
        // Flor nunca está en Despertar ni Dormir
        if (bloque === "Despertar" || bloque === "Dormir") {
            semanaDePrueba[diaSeleccionado].bloques[bloque].flor = "";
            return;
        }
        if (idx >= idxIngreso && horasAsignadas < 9) {
            semanaDePrueba[diaSeleccionado].bloques[bloque].flor = "F";
            horasAsignadas++;
        } else {
            semanaDePrueba[diaSeleccionado].bloques[bloque].flor = "";
        }
    });

    renderizarTabla(semanaDePrueba);
};

// GUARDAR EN BASE DE DATOS (FIREBASE)
window.guardarDiaEnFirebase = async function() {
    if (guardando) return;
    const btn = document.getElementById('btnGuardar');
    const textoOriginal = btn.innerHTML;
    const comentarioAnterior = semanaDePrueba[diaSeleccionado].comentarios;

    guardando = true;
    btn.disabled = true;
    btn.innerHTML = 'Guardando…';

    try {
        semanaDePrueba[diaSeleccionado].comentarios = document.getElementById('comentariosDia').value;

        const semanaRef = doc(db, "semanas", semanaActualId);
        await setDoc(semanaRef, semanaDePrueba);

        respaldoDia = null; // ya es definitivo
        renderizarTabla(semanaDePrueba);

        btn.classList.add('btn-ok');
        btn.innerHTML = '✓ Guardado';
        setTimeout(() => {
            cerrarModalAnimado();
            setTimeout(() => {
                btn.classList.remove('btn-ok');
                btn.innerHTML = textoOriginal;
                btn.disabled = false;
                guardando = false;
            }, 300);
        }, 800);

    } catch (error) {
        console.error("Error guardando datos:", error);
        semanaDePrueba[diaSeleccionado].comentarios = comentarioAnterior;
        btn.innerHTML = textoOriginal;
        btn.disabled = false;
        guardando = false;
        alert("No se pudo guardar: hubo un error al conectar con la base de datos. Revisa tu conexión e inténtalo de nuevo.");
    }
};

// --- EVENTOS DE LOS BOTONES < y > ---
document.getElementById('prevWeek').addEventListener('click', () => {
    fechaActualVista.setDate(fechaActualVista.getDate() - 7);
    inicializarApp();
});

document.getElementById('nextWeek').addEventListener('click', () => {
    fechaActualVista.setDate(fechaActualVista.getDate() + 7);
    inicializarApp();
});

// Ejecutamos la función apenas cargue la página
inicializarApp();
