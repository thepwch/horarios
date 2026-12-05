// 1. Importamos Firebase directamente desde internet
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// 2. PEGA TU CONFIGURACIÓN AQUÍ (Reemplaza este bloque con el tuyo)
const firebaseConfig = {
  apiKey: "AIzaSyBjWow7Mhbw00VvnILjDFObBJX059_ANro",
  authDomain: "horariosbd.firebaseapp.com",
  projectId: "horariosbd",
  storageBucket: "horariosbd.firebasestorage.app",
  messagingSenderId: "764174890234",
  appId: "1:764174890234:web:fad07ee9f7cd5214dbc543"
};


const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Definición de los bloques horarios de la app
const bloquesHorarios = [
    "Despertar", "09:00", "10:00", "11:00", "12:00",
    "13:00", "14:00", "15:00", "16:00", "17:00",
    "18:00", "19:00", "20:00", "21:00", "Dormir"
];

// Lunes a Sábado
const diasSemana = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const nombresCortos = { "Lunes": "Lun", "Martes": "Mar", "Miércoles": "Mie", "Jueves": "Jue", "Viernes": "Vie", "Sábado": "Sab" };
const mesesCortos = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const nombresUbicacion = { M: "Miraflores", G: "Guarangos", C: "Calle 11" };

// Fecha que el usuario está mirando. Los domingos se salta a la semana que empieza el lunes.
let fechaActualVista = new Date();
if (fechaActualVista.getDay() === 0) {
    fechaActualVista.setDate(fechaActualVista.getDate() + 1);
}
let semanaActualId = "";

// --- PLANTILLAS ---
function obtenerDatosPlantilla(tipoPlantilla) {
    let delDia = {};
    bloquesHorarios.forEach(bloque => {
        const hora = parseInt(bloque);
        const esHora = bloque !== "Despertar" && bloque !== "Dormir";
        if (tipoPlantilla === "Guarangos") {
            const extremo = ["Despertar", "09:00", "20:00", "21:00", "Dormir"].includes(bloque);
            delDia[bloque] = { oli: extremo ? "M" : "G", flor: (esHora && hora >= 9 && hora <= 17) ? "F" : "" };
        } else { // Miraflores
            delDia[bloque] = { oli: "M", flor: (esHora && hora >= 12 && hora <= 20) ? "F" : "" };
        }
    });
    return delDia;
}

// Semana por defecto de fábrica: Miércoles Guarangos, el resto Miraflores
function semanaDeFabrica() {
    let dias = {};
    diasSemana.forEach(dia => {
        dias[dia] = { bloques: obtenerDatosPlantilla(dia === "Miércoles" ? "Guarangos" : "Miraflores") };
    });
    return dias;
}

// Semana por defecto configurada en Firestore (config/semanaPorDefecto); null = usar la de fábrica
let configDefecto = null;

function bloquesPorDefecto(dia) {
    const fabrica = semanaDeFabrica()[dia].bloques;
    const config = configDefecto?.[dia]?.bloques;
    return JSON.parse(JSON.stringify(config ? { ...fabrica, ...config } : fabrica));
}

function generarSemanaPorDefecto() {
    let semana = {};
    diasSemana.forEach(dia => {
        semana[dia] = { bloques: bloquesPorDefecto(dia), comentarios: "" };
    });
    return semana;
}

// Combina lo guardado en la nube sobre la semana por defecto (rellena días o bloques faltantes)
function combinarConDefecto(datosGuardados) {
    let semana = generarSemanaPorDefecto();
    if (!datosGuardados) return semana;
    for (let dia in datosGuardados) {
        if (!semana[dia]) continue;
        let guardado = datosGuardados[dia] || {};
        semana[dia] = {
            ...semana[dia],
            ...guardado,
            bloques: { ...semana[dia].bloques, ...(guardado.bloques || {}) }
        };
    }
    return semana;
}

// --- UTILIDADES ---
function esMismaFecha(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function escaparHTML(texto) {
    return String(texto).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function obtenerLunes(fecha) {
    let d = new Date(fecha);
    let dia = d.getDay();
    let diff = d.getDate() - dia + (dia === 0 ? -6 : 1);
    return new Date(d.setDate(diff));
}

function fechaDeDia(dia) {
    let f = obtenerLunes(fechaActualVista);
    f.setDate(f.getDate() + diasSemana.indexOf(dia));
    return f;
}

function generarIdSemana(fechaLunes) {
    let anio = fechaLunes.getFullYear();
    let mes = String(fechaLunes.getMonth() + 1).padStart(2, '0');
    let dia = String(fechaLunes.getDate()).padStart(2, '0');
    return `semana_${anio}-${mes}-${dia}`;
}

// Título corto en una sola línea: "Semana del 30 nov al 6 dic" / "Semana del 7 al 13 dic"
function actualizarTituloWeb(fechaLunes) {
    let fechaDomingo = new Date(fechaLunes);
    fechaDomingo.setDate(fechaDomingo.getDate() + 6);
    const mesL = mesesCortos[fechaLunes.getMonth()];
    const mesD = mesesCortos[fechaDomingo.getMonth()];
    // "30 nov – 6 dic" o, si es el mismo mes, "7 – 13 dic"
    let texto = `${fechaLunes.getDate()}`;
    if (mesL !== mesD) texto += ` ${mesL}`;
    texto += ` – ${fechaDomingo.getDate()} ${mesD}`;
    document.getElementById('weekTitle').innerText = texto;
}

function indiceBloqueActual() {
    const h = new Date().getHours();
    if (h < 9) return 0;
    if (h > 21) return bloquesHorarios.length - 1;
    return bloquesHorarios.indexOf(String(h).padStart(2, '0') + ":00");
}

// --- ESTADO ---
// datosNube: lo confirmado en Firestore (combinado con la semana por defecto)
// borrador: { dia, datos } mientras el popup está abierto; se ve en la tabla como vista previa
let datosNube = generarSemanaPorDefecto();
let borrador = null;
let primeraCarga = true;
let cancelarSuscripcion = null;
let ultimoGuardado = null; // datos crudos de la semana visible tal como están en Firestore

function datosEnPantalla() {
    if (!borrador) return datosNube;
    return { ...datosNube, [borrador.dia]: borrador.datos };
}

// --- TABLA PRINCIPAL ---
function renderizarTabla() {
    const datosSemana = datosEnPantalla();
    const headerDias = document.getElementById('headerDias');
    const subHeaderEntidades = document.getElementById('subHeaderEntidades');
    const tableBody = document.getElementById('tableBody');

    let fechaLunes = obtenerLunes(fechaActualVista);
    const hoy = new Date();
    let diaHoy = null;

    let htmlHeader = '<th class="sticky-col"></th>';
    let htmlSub = '<td class="sticky-col"></td>';
    diasSemana.forEach((dia, index) => {
        let fechaDelDia = new Date(fechaLunes);
        fechaDelDia.setDate(fechaLunes.getDate() + index);
        const esHoy = esMismaFecha(fechaDelDia, hoy);
        if (esHoy) diaHoy = dia;
        const claseHoy = esHoy ? ' dia-actual' : '';
        const tieneNota = (datosSemana[dia].comentarios || '').trim() !== '';
        const tagHoy = esHoy ? '<span class="tag-hoy">HOY</span>' : '';
        const puntoNota = tieneNota ? '<span class="dot-nota"></span>' : '';

        htmlHeader += `<th colspan="2" class="dia-header fin-dia${claseHoy}" onclick="abrirModalEdicion('${dia}')">${tagHoy}<span class="dia-nombre">${nombresCortos[dia]} ${fechaDelDia.getDate()}${puntoNota}</span></th>`;
        htmlSub += `<td class="${claseHoy.trim()}">O</td><td class="fin-dia${claseHoy}">F</td>`;
    });
    headerDias.innerHTML = htmlHeader;
    subHeaderEntidades.innerHTML = htmlSub;

    // Franjas: la letra solo en la primera celda de cada tramo; esquinas redondeadas al inicio y al final
    const valor = (dia, idx, campo) => (idx < 0 || idx >= bloquesHorarios.length) ? null : (datosSemana[dia].bloques[bloquesHorarios[idx]]?.[campo] || "");
    function celda(dia, idx, campo, clasesExtra) {
        const v = valor(dia, idx, campo);
        if (!v) return { clase: clasesExtra.trim(), texto: "" };
        const inicio = valor(dia, idx - 1, campo) !== v;
        const fin = valor(dia, idx + 1, campo) !== v;
        const clase = `celda-${v.toLowerCase()}${inicio ? ' tramo-inicio' : ''}${fin ? ' tramo-fin' : ''} ${clasesExtra}`.trim();
        return { clase, texto: inicio ? v : "" };
    }

    let htmlBody = '';
    bloquesHorarios.forEach((bloque, idx) => {
        let fila = `<tr><td class="sticky-col">${bloque}</td>`;
        diasSemana.forEach(dia => {
            const claseHoy = dia === diaHoy ? ' dia-actual' : '';
            const o = celda(dia, idx, 'oli', claseHoy);
            const f = celda(dia, idx, 'flor', 'fin-dia' + claseHoy);
            fila += `<td class="${o.clase}">${o.texto}</td><td class="${f.clase}">${f.texto}</td>`;
        });
        htmlBody += fila + '</tr>';
    });
    tableBody.innerHTML = htmlBody;

    // Notas
    let htmlNotas = '';
    diasSemana.forEach(dia => {
        let c = datosSemana[dia].comentarios;
        if (c && c.trim() !== "") htmlNotas += `<p><strong>${nombresCortos[dia]} ${fechaDeDia(dia).getDate()}:</strong> ${escaparHTML(c)}</p>`;
    });
    document.getElementById('listaComentarios').innerHTML = htmlNotas || '<p style="color: #ccc;"><em>Sin notas.</em></p>';
    posicionarLineaHora();
}

// --- LÍNEA DE LA HORA ACTUAL ---
// Línea sutil a la altura exacta del minuto actual, solo si hoy está en la semana visible
function posicionarLineaHora() {
    const contenedor = document.querySelector('.table-container');
    let linea = document.getElementById('lineaHora');
    if (!linea) {
        linea = document.createElement('div');
        linea.id = 'lineaHora';
        linea.className = 'linea-hora';
        contenedor.appendChild(linea);
    }
    const ahora = new Date();
    const lunes = obtenerLunes(fechaActualVista);
    const enSemana = diasSemana.some((_, i) => {
        const f = new Date(lunes); f.setDate(lunes.getDate() + i);
        return esMismaFecha(f, ahora);
    });
    const fila = document.getElementById('tableBody').rows[indiceBloqueActual()];
    if (!enSemana || !fila) { linea.style.display = 'none'; return; }

    const h = ahora.getHours();
    // Dentro de 09:00–21:59 la línea avanza con los minutos; en Despertar y Dormir va al centro de la fila
    const fraccion = (h >= 9 && h <= 21) ? ahora.getMinutes() / 60 : 0.5;
    const tabla = document.getElementById('horarioTable');
    const primeraCol = fila.cells[0];
    linea.style.display = 'block';
    linea.style.top = `${tabla.offsetTop + fila.offsetTop + fila.offsetHeight * fraccion}px`;
    linea.style.left = `${primeraCol.offsetWidth - 3}px`;
}
setInterval(posicionarLineaHora, 60 * 1000);
window.addEventListener('resize', posicionarLineaHora);

function autoscrollHoraActual() {
    const contenedor = document.querySelector('.table-container');
    const fila = document.getElementById('tableBody').rows[indiceBloqueActual()];
    if (!contenedor || !fila) return;
    const rc = contenedor.getBoundingClientRect();
    const rf = fila.getBoundingClientRect();
    const destino = contenedor.scrollTop + (rf.top - rc.top) - rc.height / 2 + rf.height / 2;
    contenedor.scrollTo({ top: Math.max(0, destino), behavior: 'smooth' });
}

// --- SINCRONIZACIÓN EN VIVO ---
// Escucha la semana visible: si otra persona guarda, la tabla se actualiza sola.
function suscribirSemana() {
    if (cancelarSuscripcion) cancelarSuscripcion();

    let lunes = obtenerLunes(fechaActualVista);
    semanaActualId = generarIdSemana(lunes);
    actualizarTituloWeb(lunes);

    ultimoGuardado = null;
    datosNube = generarSemanaPorDefecto();
    renderizarTabla();

    const idEscuchado = semanaActualId;
    cancelarSuscripcion = onSnapshot(doc(db, "semanas", idEscuchado), snap => {
        if (idEscuchado !== semanaActualId) return; // respuesta de una semana que ya no se mira
        ultimoGuardado = snap.exists() ? snap.data() : null;
        datosNube = combinarConDefecto(ultimoGuardado);
        renderizarTabla();
        if (primeraCarga) {
            primeraCarga = false;
            requestAnimationFrame(autoscrollHoraActual);
        }
    }, error => {
        console.error("Error al conectar:", error);
    });
}
window.inicializarApp = suscribirSemana;

// Escucha la configuración de la semana por defecto
onSnapshot(doc(db, "config", "semanaPorDefecto"), snap => {
    configDefecto = snap.exists() ? (snap.data().dias || null) : null;
    datosNube = combinarConDefecto(ultimoGuardado);
    renderizarTabla();
}, error => console.error("Error leyendo configuración:", error));

// --- POPUP DE EDICIÓN ---
let guardando = false;

// Selector de ingreso de Flor: "Sin Flor" + 09:00 a 15:00 (lista corta para que la ventana del celular sea pequeña)
const ingresosFlor = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00"];
['florIngreso', 'cfgFlor'].forEach(function cargarSelectorFlor(id) {
    const select = document.getElementById(id);
    select.innerHTML = '<option value="">Sin Flor</option>' +
        ingresosFlor.map(b => `<option value="${b}">Flor ${b}</option>`).join('');
});

function ingresoActualDeFlor(datos) {
    const primero = bloquesHorarios.find(b => b !== "Despertar" && b !== "Dormir" && datos.bloques[b]?.flor === "F");
    return primero || "";
}

// --- BOTÓN ATRÁS DEL CELULAR ---
// Al abrir un popup se agrega una entrada al historial; "atrás" cierra el popup en lugar de salir de la app.
let capaEnHistorial = false;
let ignorarPopstate = false;

function registrarCapaAbierta() {
    if (capaEnHistorial) return;
    history.pushState({ capa: true }, '');
    capaEnHistorial = true;
}

// Al cerrar con la X, tocando afuera o guardando: quitamos la entrada que agregamos
function quitarCapaDelHistorial() {
    if (!capaEnHistorial) return;
    capaEnHistorial = false;
    ignorarPopstate = true;
    history.back();
}

window.addEventListener('popstate', () => {
    if (ignorarPopstate) { ignorarPopstate = false; return; }
    if (!capaEnHistorial) return;
    capaEnHistorial = false; // el navegador ya quitó la entrada
    if (document.getElementById('editModal').classList.contains('show')) cancelarEdicion();
    else if (document.getElementById('configModal').classList.contains('show')) cerrarConfigurador();
});

window.abrirModalEdicion = function(dia) {
    borrador = { dia, datos: JSON.parse(JSON.stringify(datosNube[dia])) };
    const f = fechaDeDia(dia);
    document.getElementById('modalTitle').innerText = `${dia} ${f.getDate()} ${mesesCortos[f.getMonth()]}`;
    document.getElementById('comentariosDia').value = borrador.datos.comentarios || "";
    editorDia.sincronizarSelect();
    renderizarEditor();

    let modal = document.getElementById('editModal');
    modal.style.display = 'block';
    document.querySelector('.bottom-sheet').scrollTop = 0;
    setTimeout(() => modal.classList.add('show'), 10);
    registrarCapaAbierta();
};

function cerrarModalAnimado() {
    quitarCapaDelHistorial();
    let modal = document.getElementById('editModal');
    modal.classList.remove('show');
    setTimeout(() => { modal.style.display = 'none'; }, 300);
}

// Cerrar sin guardar: se descarta el borrador
function cancelarEdicion() {
    if (guardando) return;
    borrador = null;
    renderizarTabla();
    cerrarModalAnimado();
}
document.getElementById('closeModal').addEventListener('click', cancelarEdicion);
document.getElementById('modalOverlay').addEventListener('click', cancelarEdicion);

// --- EDITOR DE FRANJAS (reutilizable) ---
// Pincel de Oli (tocar/arrastrar) + ingreso de Flor (9 horas). obtenerDatos() devuelve {bloques}.
function montarEditor({ grid, radioName, select, obtenerDatos, alCambiar }) {
    let pintando = false;

    function render() {
        const datos = obtenerDatos();
        if (!datos) return;
        let html = '';
        bloquesHorarios.forEach(bloque => {
            const b = datos.bloques[bloque];
            const claseOli = b.oli ? `celda-${b.oli.toLowerCase()}` : '';
            const claseFlor = b.flor ? 'celda-f' : '';
            html += `<div class="ed-hora">${bloque}</div>` +
                    `<div class="ed-oli ${claseOli}" data-bloque="${bloque}">${b.oli ? nombresUbicacion[b.oli] : '—'}</div>` +
                    `<div class="ed-flor ${claseFlor}">${b.flor}</div>`;
        });
        grid.innerHTML = html;
    }

    function sincronizarSelect() {
        const datos = obtenerDatos();
        if (!datos) return;
        const ingreso = ingresoActualDeFlor(datos);
        // Si un día guardado tiene un ingreso fuera de la lista corta (ej. 16:00), se muestra igual
        select.querySelectorAll('option[data-extra]').forEach(o => o.remove());
        if (ingreso && !ingresosFlor.includes(ingreso)) {
            select.insertAdjacentHTML('beforeend', `<option value="${ingreso}" data-extra>Flor ${ingreso}</option>`);
        }
        select.value = ingreso;
    }

    function pintar(celda) {
        const datos = obtenerDatos();
        if (!celda || !celda.classList.contains('ed-oli') || !datos) return;
        const bloque = celda.dataset.bloque;
        const ubi = document.querySelector(`input[name="${radioName}"]:checked`).value;
        if (datos.bloques[bloque].oli === ubi) return;
        datos.bloques[bloque].oli = ubi;
        celda.className = `ed-oli celda-${ubi.toLowerCase()}`;
        celda.textContent = nombresUbicacion[ubi];
        alCambiar();
    }

    grid.addEventListener('pointerdown', e => {
        const celda = e.target.closest('.ed-oli');
        if (!celda) return;
        e.preventDefault();
        if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
        pintando = true;
        pintar(celda);
    });
    grid.addEventListener('pointermove', e => {
        if (!pintando) return;
        const el = document.elementFromPoint(e.clientX, e.clientY);
        pintar(el && el.closest('.ed-oli'));
    });
    ['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, () => { pintando = false; }));

    // Turno de Flor: 9 horas consecutivas desde el ingreso (nunca Despertar ni Dormir)
    select.addEventListener('change', () => {
        const datos = obtenerDatos();
        if (!datos) return;
        const idxIngreso = select.value ? bloquesHorarios.indexOf(select.value) : Infinity;
        let horas = 0;
        bloquesHorarios.forEach((bloque, idx) => {
            let marca = "";
            if (bloque !== "Despertar" && bloque !== "Dormir" && idx >= idxIngreso && horas < 9) {
                marca = "F";
                horas++;
            }
            datos.bloques[bloque].flor = marca;
        });
        render();
        alCambiar();
    });

    return { render, sincronizarSelect };
}

const editorDia = montarEditor({
    grid: document.getElementById('editorGrid'),
    radioName: 'oliUbicacion',
    select: document.getElementById('florIngreso'),
    obtenerDatos: () => borrador?.datos,
    alCambiar: renderizarTabla
});
function renderizarEditor() { editorDia.render(); }

// Muestra el botón con "Guardando…" → "✓ Guardado" y ejecuta cerrar() al final
async function guardarConAnimacion(btn, accion, cerrar) {
    const textoOriginal = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = 'Guardando…';
    try {
        await accion();
        btn.classList.add('btn-ok');
        btn.innerHTML = '✓ Guardado';
        await new Promise(r => setTimeout(r, 800));
        cerrar();
        setTimeout(() => {
            btn.classList.remove('btn-ok');
            btn.innerHTML = textoOriginal;
            btn.disabled = false;
        }, 300);
        return true;
    } catch (error) {
        console.error("Error guardando datos:", error);
        btn.innerHTML = textoOriginal;
        btn.disabled = false;
        alert("No se pudo guardar: hubo un error al conectar con la base de datos. Revisa tu conexión e inténtalo de nuevo.");
        return false;
    }
}

// Guardar SOLO el día editado (merge), para no pisar cambios de otra persona en otros días
window.guardarDiaEnFirebase = async function() {
    if (guardando || !borrador) return;
    const btn = document.getElementById('btnGuardar');
    const textoOriginal = btn.innerHTML;
    guardando = true;
    btn.disabled = true;
    btn.innerHTML = 'Guardando…';

    try {
        borrador.datos.comentarios = document.getElementById('comentariosDia').value;
        const { dia, datos } = borrador;
        await setDoc(doc(db, "semanas", semanaActualId), { [dia]: datos }, { merge: true });

        datosNube[dia] = datos;
        borrador = null;
        renderizarTabla();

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
        btn.innerHTML = textoOriginal;
        btn.disabled = false;
        guardando = false;
        alert("No se pudo guardar: hubo un error al conectar con la base de datos. Revisa tu conexión e inténtalo de nuevo.");
    }
};

// --- CONFIGURADOR DE LA SEMANA POR DEFECTO ---
let cfgBorrador = null;   // { Lunes: {bloques}, ... } mientras el configurador está abierto
let cfgDia = "Lunes";
let cfgGuardando = false;

const editorConfig = montarEditor({
    grid: document.getElementById('cfgGrid'),
    radioName: 'cfgUbicacion',
    select: document.getElementById('cfgFlor'),
    obtenerDatos: () => cfgBorrador?.[cfgDia],
    alCambiar: () => {}
});

function renderizarTabsConfig() {
    document.getElementById('cfgTabs').innerHTML = diasSemana.map(dia =>
        `<button class="cfg-tab${dia === cfgDia ? ' activo' : ''}" onclick="elegirDiaConfig('${dia}')">${nombresWhatsapp[dia]}</button>`
    ).join('');
}

window.elegirDiaConfig = function(dia) {
    cfgDia = dia;
    renderizarTabsConfig();
    editorConfig.sincronizarSelect();
    editorConfig.render();
};

window.abrirConfigurador = function() {
    cfgBorrador = {};
    diasSemana.forEach(dia => { cfgBorrador[dia] = { bloques: bloquesPorDefecto(dia) }; });
    elegirDiaConfig("Lunes");
    const modal = document.getElementById('configModal');
    modal.style.display = 'block';
    setTimeout(() => modal.classList.add('show'), 10);
    registrarCapaAbierta();
};

function cerrarConfigurador() {
    if (cfgGuardando) return;
    cfgBorrador = null;
    quitarCapaDelHistorial();
    const modal = document.getElementById('configModal');
    modal.classList.remove('show');
    setTimeout(() => { modal.style.display = 'none'; }, 300);
}
document.getElementById('closeConfig').addEventListener('click', cerrarConfigurador);
document.getElementById('configOverlay').addEventListener('click', cerrarConfigurador);

window.guardarConfigurador = async function() {
    if (cfgGuardando || !cfgBorrador) return;
    cfgGuardando = true;
    const datos = JSON.parse(JSON.stringify(cfgBorrador));
    await guardarConAnimacion(
        document.getElementById('btnGuardarConfig'),
        () => setDoc(doc(db, "config", "semanaPorDefecto"), { dias: datos, actualizado: new Date().toISOString() }),
        () => { cfgGuardando = false; cerrarConfigurador(); }
    );
    cfgGuardando = false;
};

// --- COMPARTIR SEMANA POR WHATSAPP ---
const nombresWhatsapp = { "Lunes": "Lun", "Martes": "Mar", "Miércoles": "Mié", "Jueves": "Jue", "Viernes": "Vie", "Sábado": "Sáb" };

// Agrupa bloques consecutivos con el mismo valor: [{valor, desde, hasta}]
function agruparTramos(datos, campo) {
    let tramos = [];
    bloquesHorarios.forEach(bloque => {
        const v = datos.bloques[bloque]?.[campo] || "";
        const ultimo = tramos[tramos.length - 1];
        if (ultimo && ultimo.valor === v) ultimo.hasta = bloque;
        else tramos.push({ valor: v, desde: bloque, hasta: bloque });
    });
    return tramos;
}

// Hora en que termina un bloque: "17:00" cubre de 17:00 a 18:00; Despertar termina a las 09:00
function horaSalida(bloque) {
    if (bloque === "Despertar") return "09:00";
    const h = parseInt(bloque);
    return isNaN(h) ? bloque : String(h + 1).padStart(2, '0') + ":00";
}

function rangoTexto(t) {
    if (t.desde === t.hasta && (t.desde === "Despertar" || t.desde === "Dormir")) return t.desde;
    if (t.hasta === "Dormir") return `${t.desde}–Dormir`;
    return `${t.desde}–${horaSalida(t.hasta)}`;
}

function textoDeLaSemana() {
    let lineas = [`*Semana ${document.getElementById('weekTitle').innerText}*`];
    diasSemana.forEach(dia => {
        const datos = datosNube[dia];
        const f = fechaDeDia(dia);
        lineas.push('', `*${nombresWhatsapp[dia]} ${f.getDate()}*`);

        const tramosOli = agruparTramos(datos, 'oli').filter(t => t.valor);
        if (tramosOli.length === 1 && tramosOli[0].desde === "Despertar" && tramosOli[0].hasta === "Dormir") {
            lineas.push(`📍 ${nombresUbicacion[tramosOli[0].valor] || tramosOli[0].valor} todo el día`);
        } else {
            lineas.push('📍 ' + tramosOli.map(t => `${nombresUbicacion[t.valor] || t.valor} ${rangoTexto(t)}`).join(' · '));
        }

        const turnos = agruparTramos(datos, 'flor').filter(t => t.valor === "F");
        lineas.push('👩‍🍼 ' + (turnos.length ? 'Flor ' + turnos.map(rangoTexto).join(' y ') : 'Flor no viene'));

        const c = (datos.comentarios || '').trim();
        if (c) lineas.push(`📝 ${c}`);
    });
    return lineas.join('\n');
}

window.compartirSemana = function() {
    window.open('https://wa.me/?text=' + encodeURIComponent(textoDeLaSemana()), '_blank');
};

// --- NAVEGACIÓN ENTRE SEMANAS ---
const fechaInicial = new Date(fechaActualVista); // semana que se muestra al abrir (lunes siguiente si es domingo)
const idSemanaInicial = generarIdSemana(obtenerLunes(fechaInicial));

function animarTabla(direccion) {
    const tabla = document.getElementById('horarioTable');
    tabla.classList.remove('slide-izq', 'slide-der');
    void tabla.offsetWidth; // reinicia la animación
    tabla.classList.add(direccion > 0 ? 'slide-izq' : 'slide-der');
}

function actualizarBotonHoy() {
    document.getElementById('btnHoy').classList.toggle('visible', semanaActualId !== idSemanaInicial);
}

function cambiarSemana(semanas) {
    fechaActualVista.setDate(fechaActualVista.getDate() + 7 * semanas);
    suscribirSemana();
    animarTabla(semanas);
    actualizarBotonHoy();
}

document.getElementById('prevWeek').addEventListener('click', () => cambiarSemana(-1));
document.getElementById('nextWeek').addEventListener('click', () => cambiarSemana(1));

document.getElementById('btnHoy').addEventListener('click', () => {
    const direccion = semanaActualId < idSemanaInicial ? 1 : -1;
    fechaActualVista = new Date(fechaInicial);
    suscribirSemana();
    animarTabla(direccion);
    actualizarBotonHoy();
    setTimeout(autoscrollHoraActual, 350);
});

// Deslizar el dedo sobre la tabla: izquierda = semana siguiente, derecha = semana anterior
(function activarSwipe() {
    const zona = document.querySelector('.table-container');
    let x0 = null, y0 = null;
    zona.addEventListener('touchstart', e => {
        if (e.touches.length !== 1) { x0 = null; return; }
        x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    zona.addEventListener('touchend', e => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0;
        const dy = e.changedTouches[0].clientY - y0;
        x0 = null;
        if (Math.abs(dx) >= 70 && Math.abs(dx) > Math.abs(dy) * 1.5) cambiarSemana(dx < 0 ? 1 : -1);
    }, { passive: true });
})();

// --- INSTALAR COMO APP (PWA) ---
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW no registrado:', err));
    });
}

suscribirSemana();
