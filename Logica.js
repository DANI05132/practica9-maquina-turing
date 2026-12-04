class MaquinaTuring {
  constructor(d, maxPasos = 10000) {
    const err = [];
    if (!d.Q.includes(d.q0)) err.push(`q0 "${d.q0}" no está en Q`);
    if (!d.T.includes(d.B)) err.push(`B "${d.B}" no está en T`);
    d.F.forEach(f => d.Q.includes(f) || err.push(`F: "${f}" no está en Q`));
    this.tabla = new Map();
    d.delta.forEach((t, i) => {
      const k = t.estado + "\0" + t.lee, m = String(t.mueve).toUpperCase();
      if (!d.Q.includes(t.estado) || !d.Q.includes(t.siguiente)) err.push(`Transición ${i + 1}: estado inválido`);
      if (!d.T.includes(t.lee) || !d.T.includes(t.escribe)) err.push(`Transición ${i + 1}: símbolo fuera de T`);
      if (!"LRS".includes(m) || m.length !== 1) err.push(`Transición ${i + 1}: movimiento "${t.mueve}" inválido`);
      if (this.tabla.has(k)) err.push(`δ(${t.estado},${t.lee}) definida dos veces`);
      this.tabla.set(k, { ...t, mueve: m });
    });
    if (err.length) throw new Error("Definición inválida:\n- " + err.join("\n- "));
    Object.assign(this, { d, B: d.B, F: new Set(d.F), maxPasos });
    this.cargar("");
  }

  cargar(entrada) {
    const s = Array.from(entrada), mal = s.filter(c => !this.d.Sigma.includes(c));
    if (mal.length) throw new Error(`Símbolos fuera de Σ: ${[...new Set(mal)].join(", ")}`);
    Object.assign(this, { cinta: s.length ? s : [this.B], cabezal: 0, pos: 0, inicio: 0,
      estado: this.d.q0, pasos: 0, estatus: "listo", motivo: "", historial: [] });
    this.vistas = new Set([this._clave()]);
    this._foto(null);
    if (this.F.has(this.estado)) this._fin("aceptada", "El estado inicial ya es de aceptación.");
    return this;
  }

  get terminada() { return this.estatus !== "listo"; }

  paso() {
    if (this.terminada) return false;
    const leido = this.cinta[this.cabezal];
    const t = this.tabla.get(this.estado + "\0" + leido);
    if (!t) return this._fin("rechazada", `No hay transición para δ(${this.estado}, ${leido}).`), false;

    this.cinta[this.cabezal] = t.escribe;
    this.estado = t.siguiente;
    if (t.mueve === "R") { this.cabezal++; this.pos++; if (this.cabezal === this.cinta.length) this.cinta.push(this.B); }
    if (t.mueve === "L") { this.pos--; this.cabezal ? this.cabezal-- : (this.cinta.unshift(this.B), this.inicio--); }
    this.pasos++;
    this._foto(t);

    if (this.F.has(this.estado)) this._fin("aceptada", `Llegó al estado de aceptación ${this.estado}.`);
    else if (this.vistas.has(this._clave())) this._fin("ciclo", "Se repitió una configuración: ciclo infinito.");
    else if (this.pasos >= this.maxPasos) this._fin("limite", `Límite de ${this.maxPasos} pasos: posible ciclo infinito.`);
    else this.vistas.add(this._clave());
    return true;
  }

  ejecutarTodo() { while (this.paso()); return this.getEstado(); }

  getEstado() {
    const { estado, cinta, cabezal, pos: posicion, pasos: paso, estatus, motivo } = this;
    return { estado, cinta: [...cinta], cabezal, posicion, paso, estatus, motivo,
             terminada: this.terminada, cintaFinal: this.cintaFinal() };
  }

  cintaFinal() { const [a, b] = this._rango(); return this.cinta.slice(a, b + 1).join(""); }

  _rango() {
    let a = 0, b = this.cinta.length - 1;
    while (a <= b && this.cinta[a] === this.B) a++;
    while (b >= a && this.cinta[b] === this.B) b--;
    return [a, b];
  }
  _clave() {   // estado + cinta + cabezal
    const [a, b] = this._rango();
    return [this.estado, this.pos, this.inicio + a, this.cinta.slice(a, b + 1).join("\u0001")].join("|");
  }
  _foto(t) {
    this.historial.push({ paso: this.pasos, estado: this.estado, cinta: [...this.cinta],
      cabezal: this.cabezal, posicion: this.pos,
      transicion: t && `δ(${t.estado},${t.lee})=(${t.siguiente},${t.escribe},${t.mueve})` });
  }
  _fin(estatus, motivo) { this.estatus = estatus; this.motivo = motivo; }
}

if (typeof window !== "undefined") window.MaquinaTuring = MaquinaTuring;
if (typeof module !== "undefined") module.exports = { MaquinaTuring };
