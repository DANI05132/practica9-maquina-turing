// ==========================================
// 1. PARSER (Código del Integrante 1)
// ==========================================
function parsearMaquinaTuring(contenidoTxt) {
  const maquina = {
    nombre: "Máquina de Turing",
    Q: [],
    sigma: [],
    T: [],
    q0: "",
    B: "%",
    F: [],
    transiciones: {}
  };

  const lineas = contenidoTxt.split(/\r?\n/);

  for (let linea of lineas) {
    linea = linea.trim();
    if (!linea) continue;

    if (linea.startsWith("###")) {
      maquina.nombre = linea.replace(/#/g, "").trim();
      continue;
    }

    const extraerLista = (str) => {
      const match = str.match(/\{([^}]*)\}/);
      if (!match) return [];
      return match[1]
        .split(",")
        .map(item => item.trim())
        .filter(item => item !== "");
    };

    if (linea.startsWith("Q=")) {
      maquina.Q = extraerLista(linea);
    } else if (linea.startsWith("Σ=") || linea.startsWith("E=")) {
      maquina.sigma = extraerLista(linea);
    } else if (linea.startsWith("T=") || linea.startsWith("Γ=")) {
      maquina.T = extraerLista(linea);
    } else if (linea.startsWith("q0=")) {
      maquina.q0 = linea.split("=")[1].trim();
    } else if (linea.startsWith("B=")) {
      maquina.B = linea.split("=")[1].trim();
    } else if (linea.startsWith("F=")) {
      maquina.F = extraerLista(linea);
    } else if (linea.startsWith("δ") || linea.startsWith("d(") || linea.startsWith("d ")) {
      const regexTransicion = /^[δd]\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)\s*=\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([LRS])\s*\)$/i;
      const match = linea.match(regexTransicion);

      if (match) {
        const estadoActual = match[1].trim();
        const simboloLeido = match[2].trim();
        const estadoSiguiente = match[3].trim();
        const simboloEscrito = match[4].trim();
        const movimiento = match[5].trim().toUpperCase();

        const clave = `${estadoActual},${simboloLeido}`;
        maquina.transiciones[clave] = {
          estado: estadoSiguiente,
          escribe: simboloEscrito,
          mueve: movimiento
        };
      } else {
        throw new Error(`Error de sintaxis en la transición: "${linea}"`);
      }
    }
  }

  if (!maquina.q0 || maquina.Q.length === 0 || maquina.F.length === 0) {
    throw new Error("El archivo .txt está incompleto: verifica que incluya Q, q0 y F.");
  }

  return maquina;
}

// ==========================================
// 2. ADAPTADOR (Conecta Parser -> Logica.js)
// ==========================================
function adaptarParaLogica(parsed) {
  // Asegura que el símbolo blanco B esté incluido en el alfabeto de cinta T
  const T_completo = parsed.T.includes(parsed.B)
    ? [...parsed.T]
    : [...parsed.T, parsed.B];

  // Convierte el diccionario transiciones al arreglo delta que espera MaquinaTuring
  const delta = Object.entries(parsed.transiciones).map(([clave, val]) => {
    const [estado, lee] = clave.split(",");
    return {
      estado,
      lee,
      siguiente: val.estado,
      escribe: val.escribe,
      mueve: val.mueve
    };
  });

  return {
    nombre: parsed.nombre,
    Q: parsed.Q,
    Sigma: parsed.sigma,
    T: T_completo,
    q0: parsed.q0,
    B: parsed.B,
    F: parsed.F,
    delta
  };
}

// ==========================================
// 3. CONTROLADOR DE INTERFAZ GRÁFICA (DOM)
// ==========================================
let mt = null;
let definicionActual = null;

// Referencias DOM
const archivoInput = document.getElementById("archivo-txt");
const nombreArchivoEl = document.getElementById("nombre-archivo");
const tituloMaquinaEl = document.getElementById("titulo-maquina");
const inputPalabra = document.getElementById("input-palabra");
const infoAlfabetoEl = document.getElementById("info-alfabeto");

const btnCargar = document.getElementById("btn-cargar");
const btnPaso = document.getElementById("btn-paso");
const btnTodo = document.getElementById("btn-todo");
const btnReiniciar = document.getElementById("btn-reiniciar");

const bannerMensaje = document.getElementById("banner-mensaje");
const estadoActualEl = document.getElementById("estado-actual");
const simboloActualEl = document.getElementById("simbolo-actual");
const contadorPasosEl = document.getElementById("contador-pasos");
const estatusMaquinaEl = document.getElementById("estatus-maquina");

const cintaContenedor = document.getElementById("cinta-contenedor");
const infoFormalEl = document.getElementById("info-formal");
const historialContenedor = document.getElementById("historial-contenedor");

// Evento: Subir archivo .txt
archivoInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  nombreArchivoEl.textContent = `Archivo: ${file.name}`;
  const reader = new FileReader();

  reader.onload = (evento) => {
    try {
      ocultarBanner();
      const contenido = evento.target.result;
      const parsed = parsearMaquinaTuring(contenido);
      definicionActual = adaptarParaLogica(parsed);

      // Instanciar la clase del Integrante 2
      mt = new MaquinaTuring(definicionActual);

      // Actualizar UI con datos de la definición
      tituloMaquinaEl.textContent = definicionActual.nombre;
      infoAlfabetoEl.textContent = `Alfabeto Σ: { ${definicionActual.Sigma.join(", ")} } | Blanco: ${definicionActual.B}`;
      renderizarDefinicionFormal(definicionActual);

      // Habilitar entrada de palabra
      inputPalabra.disabled = false;
      btnCargar.disabled = false;
      inputPalabra.value = "";
      inputPalabra.focus();

      // Cargar palabra vacía por defecto para mostrar la cinta lista
      cargarPalabraEnMaquina("");
    } catch (err) {
      mostrarBanner(err.message, "error");
      deshabilitarEjecucion();
    }
  };

  reader.readAsText(file);
});

// Evento: Cargar palabra en la cinta
btnCargar.addEventListener("click", () => {
  cargarPalabraEnMaquina(inputPalabra.value.trim());
});

inputPalabra.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    cargarPalabraEnMaquina(inputPalabra.value.trim());
  }
});

function cargarPalabraEnMaquina(palabra) {
  if (!mt) return;
  try {
    ocultarBanner();
    mt.cargar(palabra);
    actualizarVista();
  } catch (err) {
    mostrarBanner(err.message, "error");
  }
}

// Evento: Siguiente paso
btnPaso.addEventListener("click", () => {
  if (!mt || mt.terminada) return;
  mt.paso();
  actualizarVista();
});

// Evento: Ejecutar todo
btnTodo.addEventListener("click", () => {
  if (!mt || mt.terminada) return;
  mt.ejecutarTodo();
  actualizarVista();
});

// Evento: Reiniciar
btnReiniciar.addEventListener("click", () => {
  cargarPalabraEnMaquina(inputPalabra.value.trim());
});

// Renderizado principal de la cinta y estado
function actualizarVista() {
  const est = mt.getEstado();

  // 1. Indicadores superiores
  estadoActualEl.textContent = est.estado;
  simboloActualEl.textContent = est.cinta[est.cabezal] ?? definicionActual.B;
  contadorPasosEl.textContent = est.paso;
  estatusMaquinaEl.textContent = est.estatus.toUpperCase();

  // 2. Renderizar casillas de la cinta
  cintaContenedor.innerHTML = "";

  // Agregamos celdas blancas visuales a los extremos para dar sensación de cinta infinita
  const paddingCeldas = 3;
  const totalRender = est.cinta.length + paddingCeldas * 2;

  for (let i = 0; i < totalRender; i++) {
    const idxReal = i - paddingCeldas;
    const esActiva = idxReal === est.cabezal;
    const simbolo = (idxReal >= 0 && idxReal < est.cinta.length)
      ? est.cinta[idxReal]
      : definicionActual.B;

    const celda = document.createElement("div");
    celda.className = "celda";
    if (simbolo === definicionActual.B) celda.classList.add("blanco");

    if (esActiva) {
      celda.classList.add("activa");
      if (est.estatus === "aceptada") celda.classList.add("aceptada");
      if (["rechazada", "ciclo", "limite"].includes(est.estatus)) {
        celda.classList.add("rechazada");
      }

      // Etiqueta superior indicando en qué estado está parado el cabezal
      const tag = document.createElement("div");
      tag.className = "cabezal-tag";
      tag.textContent = `Cabezal (${est.estado})`;
      celda.appendChild(tag);
    }

    const textoSimbolo = document.createElement("span");
    textoSimbolo.textContent = simbolo;
    celda.appendChild(textoSimbolo);

    cintaContenedor.appendChild(celda);

    // Centrar automáticamente el scroll en la celda activa
    if (esActiva) {
      setTimeout(() => {
        celda.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }, 10);
    }
  }

  // 3. Actualizar botones
  btnPaso.disabled = est.terminada;
  btnTodo.disabled = est.terminada;
  btnReiniciar.disabled = false;

  // 4. Mostrar banner si terminó
  if (est.terminada) {
    const tipoBanner = est.estatus === "aceptada" ? "aceptada" : "rechazada";
    mostrarBanner(`Resultado (${est.estatus.toUpperCase()}): ${est.motivo} | Cinta final: "${est.cintaFinal}"`, tipoBanner);
  }

  // 5. Actualizar bitácora paso a paso
  renderizarHistorial();
}

function renderizarDefinicionFormal(def) {
  infoFormalEl.innerHTML = `
    <p><strong>Q</strong> = { ${def.Q.join(", ")} }</p>
    <p><strong>Σ</strong> = { ${def.Sigma.join(", ")} }</p>
    <p><strong>T</strong> = { ${def.T.join(", ")} }</p>
    <p><strong>q0</strong> = ${def.q0}</p>
    <p><strong>B</strong> = ${def.B}</p>
    <p><strong>F</strong> = { ${def.F.join(", ")} }</p>
    <p><strong>Transiciones (δ)</strong>: ${def.delta.length} reglas cargadas</p>
  `;
}

function renderizarHistorial() {
  historialContenedor.innerHTML = "";
  mt.historial.forEach((h) => {
    const item = document.createElement("div");
    item.className = "paso-item";
    const descTrans = h.transicion ? h.transicion : "Configuración inicial";
    item.textContent = `Paso ${h.paso} [${h.estado}]: ${descTrans} → Cinta: ${h.cinta.join("")}`;
    historialContenedor.appendChild(item);
  });
  historialContenedor.scrollTop = historialContenedor.scrollHeight;
}

function mostrarBanner(texto, tipo) {
  bannerMensaje.textContent = texto;
  bannerMensaje.className = `banner ${tipo}`;
}

function ocultarBanner() {
  bannerMensaje.className = "banner oculto";
}

function deshabilitarEjecucion() {
  btnPaso.disabled = true;
  btnTodo.disabled = true;
  btnReiniciar.disabled = true;
}