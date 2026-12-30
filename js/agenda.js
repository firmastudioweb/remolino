/* Agenda de DEMOSTRACIÓN. No envía ni guarda nada: todo vive en esta pantalla y se pierde al cerrarla. */
(() => {
  "use strict";
  // Datos de ejemplo. Deben coincidir con la lista de servicios y el horario de index.html
  const SERVICIOS = {
    "corte": ["Corte", 45, 28],
    "corte-peinado": ["Corte y peinado", 60, 36],
    "color": ["Color de raíz", 90, 45],
    "mechas": ["Mechas", 150, 85],
    "mascarilla": ["Mascarilla y secado", 30, 20],
  };
  const MANANA_TARDE = [10 * 60, 19 * 60], SABADO = [10 * 60, 14 * 60];
  const HORARIO = { 2: MANANA_TARDE, 3: MANANA_TARDE, 4: MANANA_TARDE, 5: MANANA_TARDE, 6: SABADO }; // 0 = domingo
  const PASO = 30, DIAS = 12;
  const FESTIVOS = ["1-1", "1-6", "5-1", "8-15", "10-12", "11-1", "12-6", "12-8", "12-25"]; // mes-día, cerrados en el ejemplo

  const $ = (id) => document.getElementById(id);
  const form = $("agenda"), elegido = { servicio: null, dia: null, hora: null };
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const texto = (f, o) => new Intl.DateTimeFormat("es-ES", o).format(f);
  const dias = new Map();

  function opcion(grupo, valor, ...partes) {
    const l = document.createElement("label"), i = document.createElement("input"), c = document.createElement("span");
    i.type = "radio"; i.name = grupo; i.value = valor; c.className = "caja";
    partes.forEach(([etiqueta, t]) => { const e = document.createElement(etiqueta); e.textContent = t; c.append(e); });
    l.append(i, c);
    return l;
  }

  function horas(dia, minutos) {
    const [abre, cierra] = HORARIO[dia.getDay()], ahora = new Date(), out = [];
    const hoy = dia.toDateString() === ahora.toDateString(), min = ahora.getHours() * 60 + ahora.getMinutes();
    for (let m = abre; m + minutos <= cierra; m += PASO) if (!hoy || m > min) out.push(m);
    return out;
  }

  /* Servicios y días */
  for (const [id, [n, min, eur]] of Object.entries(SERVICIOS)) $("op-servicio").append(opcion("servicio", id, ["span", n], ["small", `${min} min · ${eur} €`]));
  const f = new Date(); f.setHours(12, 0, 0, 0);
  while (dias.size < DIAS) {
    const d = new Date(f);
    if (HORARIO[d.getDay()] && !FESTIVOS.includes(`${d.getMonth() + 1}-${d.getDate()}`) && horas(d, 150).length) {
      const id = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      dias.set(id, d);
      const o = opcion("dia", id, ["small", texto(d, { weekday: "short" })], ["b", d.getDate()], ["small", texto(d, { month: "short" })]);
      o.querySelector("input").setAttribute("aria-label", texto(d, { weekday: "long", day: "numeric", month: "long" }));
      $("op-dia").append(o);
    }
    f.setDate(f.getDate() + 1);
  }

  function pintarHoras() {
    const caja = $("op-hora"), ayuda = $("hora-ayuda");
    caja.replaceChildren();
    if (!elegido.servicio || !elegido.dia) { ayuda.hidden = false; elegido.hora = null; return; }
    ayuda.hidden = true;
    const libres = horas(dias.get(elegido.dia), SERVICIOS[elegido.servicio][1]);
    if (!libres.includes(elegido.hora)) elegido.hora = null;
    libres.forEach((m) => {
      const o = opcion("hora", m, ["span", hhmm(m)]);
      o.querySelector("input").checked = m === elegido.hora;
      caja.append(o);
    });
  }

  const cuando = () => texto(dias.get(elegido.dia), { weekday: "long", day: "numeric", month: "long" });
  function resumir() {
    const p = [];
    if (elegido.servicio) p.push(SERVICIOS[elegido.servicio][0]);
    if (elegido.dia) p.push(cuando());
    if (elegido.hora !== null) p.push(`a las ${hhmm(elegido.hora)}`);
    $("resumen").textContent = p.length ? p.join(", ") : "Aún no has elegido nada.";
  }

  function elegirServicio(id) {
    elegido.servicio = id;
    form.querySelector(`input[name="servicio"][value="${id}"]`).checked = true;
    $("error-servicio").textContent = "";
    pintarHoras(); resumir();
  }

  form.addEventListener("change", (e) => {
    const { name, value } = e.target;
    if (name === "servicio") return elegirServicio(value);
    if (name === "dia") { elegido.dia = value; pintarHoras(); }
    else if (name === "hora") elegido.hora = +value;
    else return;
    $(`error-${name}`).textContent = "";
    resumir();
  });

  document.querySelectorAll("[data-servicio]").forEach((a) => a.addEventListener("click", () => {
    if (form.hidden) volver(false);
    elegirServicio(a.dataset.servicio);
  }));

  /* Comprobación */
  const reglas = {
    servicio: () => elegido.servicio ? "" : "Elige un servicio.",
    dia: () => elegido.dia ? "" : "Elige un día.",
    hora: () => elegido.hora !== null ? "" : "Elige una hora.",
    nombre: () => $("nombre").value.trim() ? "" : "Escribe un nombre.",
    telefono: () => /^(\+|00)?\d{9,14}$/.test($("telefono").value.replace(/[\s().-]/g, "")) ? "" : "Escribe un teléfono de al menos 9 cifras, por ejemplo 600 000 000.",
  };
  const revisar = (k) => {
    const m = reglas[k]();
    $(`error-${k}`).textContent = m;
    if (k === "nombre" || k === "telefono") $(k).setAttribute("aria-invalid", !!m);
    return !m;
  };
  ["nombre", "telefono"].forEach((k) => $(k).addEventListener("input", () => $(`error-${k}`).textContent && revisar(k)));

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const mal = Object.keys(reglas).filter((k) => !revisar(k));
    if (mal.length) {
      const k = mal[0], campo = $(k) || form.querySelector(`#op-${k} input`) || form.querySelector("#op-dia input");
      campo.focus({ preventScroll: true });
      (campo.closest("fieldset")).scrollIntoView({ block: "start" });
      return;
    }
    const [n, min, eur] = SERVICIOS[elegido.servicio];
    const filas = [["Servicio", `${n} (${min} min)`], ["Día", cuando()], ["Hora", hhmm(elegido.hora)], ["Precio", `${eur} €, de ejemplo`],
      ["Nombre", $("nombre").value.trim()], ["Teléfono", $("telefono").value.trim()]];
    $("detalle").replaceChildren(...filas.map(([a, b]) => {
      const d = document.createElement("div"), t = document.createElement("dt"), v = document.createElement("dd");
      t.textContent = a; v.textContent = b; d.append(t, v); return d;
    }));
    form.hidden = true; $("confirmacion").hidden = false;
    recolocar();
    $("cita").scrollIntoView();
    $("titulo-confirmacion").focus({ preventScroll: true });
  });

  const recolocar = () => window.ScrollTrigger && ScrollTrigger.refresh();
  function volver(foco = true) {
    $("confirmacion").hidden = true; form.hidden = false;
    recolocar();
    if (foco) { $("cita").scrollIntoView(); (form.querySelector("input:checked") || form.querySelector("input")).focus({ preventScroll: true }); }
  }
  $("cambiar").addEventListener("click", () => volver());
  $("borrar").addEventListener("click", () => {
    form.reset(); Object.assign(elegido, { servicio: null, dia: null, hora: null });
    ["nombre", "telefono"].forEach((k) => $(k).removeAttribute("aria-invalid"));
    $("detalle").replaceChildren(); pintarHoras(); resumir(); volver();
  });

  form.reset();
  $("confirmar").disabled = false;
})();
