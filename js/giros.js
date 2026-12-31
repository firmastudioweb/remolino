/* Giros: 96 fotogramas por envase; el scroll (o el dedo) elige cuál se ve.
   Las posiciones se miden en 48avos de vuelta; entre dos fotogramas se funden para que no haya saltos. */
(() => {
  "use strict";
  const N = 96;          // fotogramas
  const VUELTA = 48;     // unidades de posición por vuelta
  const F = N / VUELTA;
  const quieto = { matches: false, addEventListener() {} }; // las animaciones van siempre
  const ahorro = !!(navigator.connection && navigator.connection.saveData);
  const juegos = {};

  /* ---------- Carga ---------- */
  const juego = (nombre) => juegos[nombre] || (juegos[nombre] = { fotos: new Array(N), listas: 0, pedido: null });

  function pedir(nombre, avance) {
    const j = juego(nombre);
    if (j.pedido) return j.pedido;
    // Primero uno de cada cuatro: el giro ya se ve entero (a saltos) con poca descarga
    const orden = [...Array(N).keys()].sort((a, b) => (a % 4 ? 1 : 0) - (b % 4 ? 1 : 0) || a - b);
    let hechas = 0;
    const una = async () => {
      while (orden.length) {
        const i = orden.shift();
        const im = new Image();
        im.src = `giros/${nombre}/${String(i).padStart(2, "0")}.webp?v=2`;
        try { await im.decode(); j.fotos[i] = im; j.listas++; } catch (e) { /* se usa el fotograma más cercano */ }
        hechas++;
        if (avance) avance(hechas / N);
        visores.forEach((v) => v.nombre === nombre && v.pintar(true));
      }
    };
    j.pedido = Promise.all([una(), una(), una(), una(), una(), una()]);
    return j.pedido;
  }

  function cercana(nombre, i) {
    const f = juego(nombre).fotos;
    for (let d = 0; d <= N / 2; d++) {
      const a = f[(i + d) % N] || f[(i - d + N) % N];
      if (a) return a;
    }
    return null;
  }

  /* ---------- Visor: un lienzo que pinta el fotograma pedido ---------- */
  const visores = [];
  class Visor {
    constructor(caja) {
      this.caja = caja; this.nombre = caja.dataset.giro;
      this.pos = 0; this.ver = 0; this.ultima = ""; this.cuadro = 0; this.movido = 0;
      this.ctx = caja.querySelector("canvas").getContext("2d");
      visores.push(this);
    }
    get indice() { return ((Math.round(this.pos) % VUELTA) + VUELTA) % VUELTA; }
    ir(pos) {
      this.pos = pos; this.movido = performance.now();
      if (!this.cuadro) this.cuadro = requestAnimationFrame(() => this.seguir());
    }
    // Persigue la posición pedida; al pararse, se asienta en un fotograma entero (texto nítido)
    seguir() {
      const quietoYa = performance.now() - this.movido > 140;
      const meta = quietoYa ? Math.round(this.pos * F) / F : this.pos;
      this.ver += (meta - this.ver) * .28;
      if (Math.abs(meta - this.ver) < .01) this.ver = meta;
      this.pintar();
      this.cuadro = !quietoYa || this.ver !== meta ? requestAnimationFrame(() => this.seguir()) : 0;
    }
    pintar(forzar) {
      const x = this.ver * F, base = Math.floor(x), mezcla = x - base;
      const i = ((base % N) + N) % N;
      const a = cercana(this.nombre, i), b = cercana(this.nombre, (i + 1) % N);
      if (!a) return;
      const clave = `${this.nombre} ${i} ${mezcla.toFixed(2)}`;
      if (!forzar && clave === this.ultima) return;
      this.ultima = clave;
      this.ctx.globalAlpha = 1;
      this.ctx.clearRect(0, 0, 720, 900);
      this.ctx.drawImage(a, 0, 0, 720, 900);
      if (b && b !== a && mezcla > .01) {
        this.ctx.globalAlpha = mezcla;
        this.ctx.drawImage(b, 0, 0, 720, 900);
        this.ctx.globalAlpha = 1;
      }
      this.caja.classList.add("vivo");
    }
  }

  const portada = new Visor(document.getElementById("envase-portada"));
  const productos = [...document.querySelectorAll(".producto")].map((el) => ({
    el, caja: el.querySelector(".envase"), visor: new Visor(el.querySelector(".envase")),
    letra: el.querySelector(".letra"), texto: el.querySelector(".producto-texto"),
  }));

  // Los otros dos giros se piden al acercarse, no al entrar
  const alAcercarse = (el, fn, margen) => new IntersectionObserver((e, o) => {
    if (e.some((x) => x.isIntersecting)) { o.disconnect(); fn(); }
  }, { rootMargin: margen }).observe(el);

  function cargarPortada() {
    const aviso = document.getElementById("carga"), num = aviso.querySelector("span");
    aviso.hidden = false;
    pedir("raiz", (p) => { num.textContent = Math.round(p * 100); if (p === 1) aviso.hidden = true; });
  }

  /* ---------- Mechón de fondo ---------- */
  const mechon = document.querySelector(".mechon");
  for (let k = 0; k < 9; k++) {
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const d = k * 15, e = k * 9;
    p.setAttribute("d", `M${330 + d} -20 C${330 + d} 220 ${760 + e} 260 ${740 + e} 480 S${240 + d} 700 ${300 + d} 1020`);
    p.setAttribute("pathLength", "1");
    mechon.append(p);
  }

  /* ---------- Animación con el scroll ---------- */
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    const boton = document.getElementById("ver-movimiento");
    // Quien tiene las animaciones desactivadas ve la versión quieta y puede pedir el movimiento
    let pedido = new URLSearchParams(location.search).get("movimiento") === "si";
    let ctx = null;
    const ajustar = () => {
      const mover = pedido || (!quieto.matches && !ahorro);
      boton.hidden = mover;
      if (mover && !ctx) ctx = gsap.context(animar);
      else if (!mover && ctx) { ctx.revert(); ctx = null; ScrollTrigger.refresh(); }
    };
    const animar = () => {
      document.documentElement.classList.add("anim");
      if (document.readyState === "complete") cargarPortada(); else addEventListener("load", cargarPortada, { once: true });
      alAcercarse(document.querySelector(".servicios"), () => pedir("medios"), "0px");
      alAcercarse(document.querySelector(".viaje"), () => pedir("puntas"), "0px");

      // Portada: el bote cae, se inclina y gira, y desaparece detrás de los servicios
      const g0 = { f: 0 };
      gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: ".portada", start: "top top", end: "bottom top", scrub: .6, invalidateOnRefresh: true },
      })
        .to(portada.caja, { y: () => innerHeight * .85, rotation: 20 }, 0)
        .fromTo([".portada-texto", ".portada-accion"], { opacity: 1 }, { opacity: 0, duration: .12 }, .02)
        .to(g0, { f: 22, onUpdate: () => portada.ir(g0.f) }, 0);

      // Productos: cada envase entra cayendo, se endereza de frente y sale por abajo
      const escena = document.querySelector(".escena");
      const alto = () => escena.offsetHeight;
      const fondos = ["#BFD9CC", "#F2B9A5", "#EDCF8A"];
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: ".viaje", start: "top 55%", end: "bottom bottom", scrub: .6, invalidateOnRefresh: true },
      });
      gsap.set(escena, { backgroundColor: fondos[0] });
      productos.forEach((p, i) => {
        const g = { f: -34 }, pinta = () => p.visor.ir(g.f), fin = i === productos.length - 1;
        const t0 = i === 0 ? 0 : i - .2;
        p.caja.classList.add("dentro");
        gsap.set(p.caja, { y: () => -alto() * 1.1, rotation: -20 });
        tl.fromTo(p.caja, { y: () => -alto() * 1.1, rotation: -20 }, { y: 0, rotation: 7, duration: .5, ease: "power2.out", immediateRender: true }, t0)
          .to(g, { f: -4, duration: .5, ease: "power1.out", onUpdate: pinta }, t0)
          .fromTo([p.letra, p.texto], { opacity: 0 }, { opacity: 1, duration: .14 }, i + .16)
          .to(p.caja, { rotation: fin ? 0 : -5, duration: .4 }, t0 + .5)
          .to(g, { f: fin ? 0 : 4, duration: .4, onUpdate: pinta }, t0 + .5);
        if (!fin) {
          tl.to([p.letra, p.texto], { opacity: 0, duration: .12 }, i + .72)
            .to(p.caja, { y: () => alto() * 1.1, rotation: 20, duration: .38, ease: "power2.in" }, i + .7)
            .to(g, { f: 32, duration: .38, ease: "power1.in", onUpdate: pinta }, i + .7)
            .to(escena, { backgroundColor: fondos[i + 1], duration: .26 }, i + .76);
        }
      });
      tl.fromTo(".mechon path", { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.7, stagger: .02 }, 0);

      // Desplazamiento suave solo con ratón; en el móvil manda el dedo
      let lenis, tic;
      if (window.Lenis && matchMedia("(hover: hover) and (pointer: fine)").matches) {
        lenis = new Lenis({ lerp: .14, anchors: true });
        lenis.on("scroll", ScrollTrigger.update);
        tic = (t) => lenis.raf(t * 1000);
        gsap.ticker.add(tic); gsap.ticker.lagSmoothing(0);
      }
      return () => {
        document.documentElement.classList.remove("anim");
        productos.forEach((p) => p.caja.classList.remove("dentro"));
        visores.forEach((v) => v.ir(0));
        if (lenis) { gsap.ticker.remove(tic); lenis.destroy(); }
      };
    };
    quieto.addEventListener("change", ajustar);
    boton.addEventListener("click", () => {
      pedido = true; ajustar(); ScrollTrigger.refresh();
      document.querySelector(".viaje").scrollIntoView();
    });
    ajustar();
  }

  /* ---------- Girar con la mano ---------- */
  const caja = document.getElementById("envase-mano"), barra = document.getElementById("giro-mano");
  const mano = new Visor(caja), foto = caja.querySelector("img");
  const nombres = { raiz: "Champú Raíz", medios: "Mascarilla Medios", puntas: "Aceite Puntas" };
  alAcercarse(document.querySelector(".mano"), () => pedir(mano.nombre), "300px");

  let ultimoX = 0, ultimoT = 0, vel = 0, cuadro = 0;
  const poner = (p) => { mano.ir(p); barra.value = mano.indice; barra.setAttribute("aria-valuetext", `${Math.round(mano.indice * 360 / VUELTA)} grados`); };
  const parar = () => cancelAnimationFrame(cuadro);
  const porPixel = () => VUELTA / (caja.offsetWidth * 1.5);

  caja.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    parar(); vel = 0; ultimoX = e.clientX; ultimoT = e.timeStamp;
    caja.setPointerCapture(e.pointerId); caja.classList.add("cogido");
  });
  caja.addEventListener("pointermove", (e) => {
    if (!caja.classList.contains("cogido")) return;
    const d = (e.clientX - ultimoX) * porPixel(), dt = Math.max(1, e.timeStamp - ultimoT);
    vel = vel * .6 + (d / dt) * .4;
    ultimoX = e.clientX; ultimoT = e.timeStamp;
    poner(mano.pos + d);
  });
  const soltar = (e) => {
    if (!caja.classList.contains("cogido")) return;
    caja.classList.remove("cogido");
    if (quieto.matches || e.timeStamp - ultimoT > 80) return;
    let antes = performance.now();
    const sigue = (ahora) => {
      const dt = Math.min(40, ahora - antes); antes = ahora;
      vel *= Math.pow(.9965, dt);
      poner(mano.pos + vel * dt);
      if (Math.abs(vel) > .002) cuadro = requestAnimationFrame(sigue);
    };
    cuadro = requestAnimationFrame(sigue);
  };
  caja.addEventListener("pointerup", soltar);
  caja.addEventListener("pointercancel", soltar);
  caja.addEventListener("dragstart", (e) => e.preventDefault());
  barra.addEventListener("input", () => { parar(); poner(+barra.value); });

  document.querySelectorAll("[data-ver]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-ver]").forEach((o) => o.setAttribute("aria-pressed", o === b));
    parar();
    mano.nombre = b.dataset.ver; mano.ultima = ""; caja.classList.remove("vivo");
    foto.src = `giros/${mano.nombre}/00.webp?v=2`; foto.alt = nombres[mano.nombre];
    pedir(mano.nombre); poner(0);
  }));
})();
