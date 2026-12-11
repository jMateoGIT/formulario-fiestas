(() => {
  "use strict";

// ---------- Flatpickr ----------
document.addEventListener("DOMContentLoaded", () => {
  flatpickr("#fechaConsulta", {
    mode: "single",
    dateFormat: "Y-m-d",   // formato enviado al Flow
    altInput: true,
    altFormat: "d/m/Y",    // formato visual
    locale: flatpickr.l10ns.es,
    allowInput: true,
    minDate: "2026-01-01",
    maxDate: "2027-12-31"
  });
});

// ---------- Botón consultar ----------
// Guarda de "petición en curso": del primer clic a la respuesta, botón desactivado y
// cualquier otro clic ignorado. Cada flujo recibe una sola llamada, sin reintentos.
const btn = document.getElementById("btnConsultar");
const conGuarda = FPRed.guarda(btn, "Enviando…");

btn.addEventListener("click", () => {

  const numero = document.getElementById("numEmpleado").value.trim();
  const clave = document.getElementById("claveAcceso").value.trim();
  const fecha = document.getElementById("fechaConsulta").value.trim();
  const fechaVisual = fecha.split("-").reverse().join("/");

  const msg = document.getElementById("msgFecha");
  const resultadosBox = document.getElementById("resultadosBox");
  const tablaCont = document.getElementById("tablaPeticiones");

  const NPETICIONES_ENDPOINT = "https://3bc87869448de3f3a03874e3248ce1.5a.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/03/workflows/e601a4dab568481d8a66d0647c33ed60/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=W1J3pAxsWfY2lasa-X-7d72ehF-uVj9jLKYDtSbb25M";

  const VALIDACION_ENDPOINT = "https://3bc87869448de3f3a03874e3248ce1.5a.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/09/workflows/150d0b206030438093f821baa98122dd/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=FqLJfLHaCBOulkUPP2dZul-fZ1KF2kNfG3suaG2MNls";

  // Reset visual
  msg.textContent = "";
  resultadosBox.style.display = "none";
  tablaCont.innerHTML = "";

  // Validaciones básicas
  if (!/^\d{6}$/.test(numero)) {
    msg.textContent = "❌ Número de empleado inválido.";
    return;
  }

  if (!clave) {
    msg.textContent = "❌ Debes introducir la clave.";
    return;
  }

  if (!fecha) {
    msg.textContent = "❌ Selecciona una fecha.";
    return;
  }

  const sinRespuesta = (err) => {
    console.error(err);
    msg.textContent = err.tipo === "tiempo"
      ? "⚠️ El servicio no ha respondido a tiempo. Inténtalo de nuevo en unos minutos."
      : "⚠️ Error de conexión.";
  };
  const alTardar = () => {
    msg.textContent = "⏳ El servicio está tardando más de lo habitual (puede llevar hasta un minuto)…";
  };

  conGuarda(async () => {
    // 1️⃣ Validación usuario
    msg.textContent = "🔐 Validando acceso...";

    let validacion;
    try {
      validacion = await FPRed.postJson(VALIDACION_ENDPOINT, { numeroEmpleado: numero, clave }, { alTardar });
    } catch (err) {
      sinRespuesta(err);
      return;
    }

    if (!validacion.ok) {
      msg.textContent = "❌ Clave incorrecta o usuario no válido.";
      return;
    }

    if (!validacion.datos || !validacion.datos.valido) {
      msg.textContent = "❌ Usuario o clave incorrecta.";
      return;
    }

    // 2️⃣ Consulta peticiones
    msg.textContent = "📄 Obteniendo peticiones...";

    let peticiones;
    try {
      peticiones = await FPRed.postJson(NPETICIONES_ENDPOINT, { numeroEmpleado: numero, clave, fecha }, { alTardar });
    } catch (err) {
      sinRespuesta(err);
      return;
    }

    if (peticiones.status === 401) {
      msg.textContent = "❌ Clave incorrecta o usuario no válido.";
      return;
    }

    if (!peticiones.ok) {
      console.error("NPeticiones HTTP", peticiones.status, peticiones.datos);
      msg.textContent = `❌ Error HTTP ${peticiones.status} (ver consola).`;
      return;
    }

    const datos = peticiones.datos;

    if (!Array.isArray(datos) || datos.length === 0) {
      msg.textContent = "⚠️ No hay peticiones para esa fecha.";
      return;
    }

    msg.textContent = "";
    document.getElementById("tituloPeticiones").textContent =
      `Peticiones — ${fechaVisual}`;

    resultadosBox.style.display = "block";
    renderizarTabla(datos);
  });
});

// ---------- Tabla ----------
function renderizarTabla(peticiones) {
  const contenedor = document.getElementById("tablaPeticiones");

  contenedor.innerHTML = `
    <table class="tabla-npeticiones">
      <thead>
        <tr>
          <th style="text-align:center;">Posición</th>
          <th style="text-align:center;">Fecha solicitud</th>
          <th style="text-align:center;">Número nómina</th>
        </tr>
      </thead>
      <tbody>
        ${peticiones.map(p => {

          const nominaMostrar = (p.numeroNomina ?? "").toString().trim();
          // El flujo (HTTP_PeticionesFP) marca en el servidor las filas de quien consulta:
          // no devuelve el número de empleado de los demás.
          const isSelf = p.esPropia === true;

          return `
            <tr class="${isSelf ? "row-self" : ""}">
              <td style="text-align:center;">${p.posicionFecha ?? "-"}</td>
              <td style="text-align:center;">${p.fechaSolicitud ?? "-"}</td>
              <td style="text-align:center;">${nominaMostrar || "-"}</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

})();

