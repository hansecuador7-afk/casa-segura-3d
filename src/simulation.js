// Núcleo de simulación del sistema de detección y alarma.
// No depende del DOM ni de Three.js: se puede probar con Node.

import { ZONES, SCENARIOS, THRESHOLDS, ADJACENCY } from './config.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export class FireAlarmSystem {
  constructor() {
    this.clock = 0;
    this.eventSeq = 0;
    this.events = [];
    this._initZones();
    this.log('info', 'Sistema iniciado. 6 sensores en línea, sin novedades.');
  }

  _initZones() {
    this.zones = ZONES.map((def) => ({
      ...def,
      temp: def.baseTemp,
      smoke: 0,
      rate: 0, // tasa de subida de temperatura suavizada (°C/min)
      state: 'normal',
      fault: false,
      latched: false,
      candidate: 'normal',
      candidateTime: 0,
      source: null,
    }));
    this.byId = Object.fromEntries(this.zones.map((z) => [z.id, z]));
    this.silenced = false;
    this.testActive = false;
    this.testEnd = 0;
  }

  log(type, text) {
    this.events.unshift({ id: ++this.eventSeq, t: this.clock, type, text });
    if (this.events.length > 100) this.events.pop();
  }

  // ---------------------------------------------------------------- estado
  get status() {
    if (this.zones.some((z) => z.state === 'alarma')) return 'alarma';
    if (this.testActive) return 'prueba';
    if (this.zones.some((z) => z.state === 'alerta')) return 'alerta';
    if (this.zones.some((z) => z.state === 'fallo')) return 'averia';
    return 'normal';
  }

  get sirenOn() {
    return !this.silenced && (this.status === 'alarma' || this.testActive);
  }

  get strobesOn() {
    return this.status === 'alarma' || this.testActive;
  }

  get alarmZones() {
    return this.zones.filter((z) => z.state === 'alarma');
  }

  get alertZones() {
    return this.zones.filter((z) => z.state === 'alerta');
  }

  /** Factor de conductancia de una arista según puertas cerradas por escenarios activos. */
  _doorFactor(edgeId) {
    let factor = 1;
    for (const z of this.zones) {
      const doors = z.source && z.source.doors;
      if (doors && doors[edgeId] != null) factor *= doors[edgeId];
    }
    return factor;
  }

  // ---------------------------------------------------------------- acciones
  activateScenario(id) {
    const sc = SCENARIOS.find((s) => s.id === id);
    if (!sc) return;

    if (sc.test) {
      this.startTest();
      return;
    }

    const zone = this.byId[sc.zone];
    if (!zone) return;

    if (zone.state === 'fallo') {
      this.log('warning', `Acción ignorada: el sensor de ${zone.name} está fuera de servicio. Restablece el sistema.`);
      return;
    }

    if (sc.source.type === 'fault') {
      zone.fault = true;
      zone.state = 'fallo';
      zone.latched = false;
      zone.rate = 0;
      zone.source = { ...sc.source, scenarioId: sc.id, elapsed: 0, doors: sc.doors || null };
      zone.candidate = 'normal';
      zone.candidateTime = 0;
      this.log(sc.logType, sc.logText);
      return;
    }

    zone.source = {
      ...sc.source,
      scenarioId: sc.id,
      elapsed: 0,
      doors: sc.doors || null,
      powerNow: sc.source.power ?? 0,
    };
    this.log(sc.logType, sc.logText);
  }

  startTest() {
    this.testActive = true;
    this.testEnd = this.clock + 6;
    this.silenced = false;
    this.log('info', 'Simulacro de prueba iniciado: sirena y balizas activadas durante 6 s en todas las zonas.');
  }

  silence() {
    if (!this.sirenOn) return false;
    this.silenced = true;
    this.log('info', 'Sirena silenciada por el operador. Las balizas continúan activas.');
    return true;
  }

  reset() {
    this._initZones();
    this.log('success', 'Sistema restablecido por el operador. Sensores y salidas en estado normal.');
  }

  // ---------------------------------------------------------------- dinámica
  step(dt) {
    this.clock += dt;

    if (this.testActive && this.clock >= this.testEnd) {
      this.testActive = false;
      this.log('success', 'Simulacro finalizado: sirena y balizas vuelven a su estado normal.');
    }

    const prevTemps = this.zones.map((z) => z.temp);

    // 1) Fuentes de calor/humo, crecimiento del fuego, enfriamiento y ventilación
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (z.fault) {
        z.rate = 0;
        continue;
      }

      z.temp -= (z.temp - z.baseTemp) * 0.03 * dt;
      z.smoke -= z.smoke * 0.05 * dt;

      let s = z.source;
      if (s) {
        s.elapsed += dt;

        // Un conato sin llama puede avivarse y convertirse en incendio abierto.
        if (s.type === 'smolder' && s.igniteAfter && s.elapsed >= s.igniteAfter) {
          z.source = s = {
            type: 'fire',
            power: s.firePower ?? 0.9,
            startPower: 0.6,
            ramp: 5,
            label: s.fireLabel ?? 'Llama abierta',
            scenarioId: s.scenarioId,
            elapsed: 0,
            doors: s.doors ?? null,
            powerNow: 0,
          };
          this.log('danger', `El conato de humo en ${z.name} se ha avivado: llama abierta. El fuego crece con rapidez.`);
        }

        if (s.type === 'fire') {
          // Curva de crecimiento: el fuego parte de una fracción de su potencia y crece hasta 1.
          const start = s.startPower ?? 0.55;
          const ramp = s.ramp ?? 6;
          const growth = ramp > 0 ? Math.min(1, start + (1 - start) * (s.elapsed / ramp)) : 1;
          s.powerNow = s.power * growth;
          z.temp = Math.min(220, z.temp + 5.0 * s.powerNow * dt);
          z.smoke = Math.min(100, z.smoke + 6.4 * s.powerNow * dt);
        } else if (s.type === 'smolder') {
          s.powerNow = s.power;
          z.temp = Math.min(170, z.temp + 2.3 * s.power * dt);
          z.smoke = Math.min(100, z.smoke + 4.3 * s.power * dt);
        } else if (s.type === 'electrical') {
          // Humo abundante y poco calor: típico de un cable o tomacorriente recalentado.
          s.powerNow = s.power;
          z.temp = Math.min(90, z.temp + 1.45 * s.power * dt);
          z.smoke = Math.min(100, z.smoke + 5.7 * s.power * dt);
        } else if (s.type === 'steam') {
          s.powerNow = s.power;
          z.temp = Math.min(40, z.temp + 0.35 * s.power * dt);
          z.smoke = Math.min(s.smokeMax ?? 19, z.smoke + 4.0 * s.power * dt);
          if (s.duration && s.elapsed >= s.duration) {
            z.source = null;
            this.log('info', `El vapor en ${z.name} se ha detenido.`);
          }
        }
      }

      if (z.temp < z.baseTemp) z.temp = z.baseTemp;

      // Tasa de subida de temperatura suavizada (°C/min), usada como detección térmica rápida.
      const inst = ((z.temp - prevTemps[i]) / dt) * 60;
      z.rate = Math.max(0, z.rate * 0.82 + inst * 0.18);
    }

    // 2) Propagación de humo por puertas y aberturas (una puerta cerrada reduce la conductancia)
    for (const edge of ADJACENCY) {
      const a = this.byId[edge.a];
      const b = this.byId[edge.b];
      if (a.fault || b.fault) continue;
      let k = edge.k;
      const doorFactor = this._doorFactor(edge.id);
      if (doorFactor !== 1) k *= doorFactor;
      const flow = (a.smoke - b.smoke) * k * dt;
      a.smoke -= flow;
      b.smoke += flow;
    }

    // 3) Lógica de detección con tiempo de confirmación
    for (const z of this.zones) {
      if (z.fault) continue;
      z.smoke = clamp(z.smoke, 0, 100);

      if (z.latched) {
        z.candidate = 'normal';
        z.candidateTime = 0;
        continue;
      }

      const rateAlert = z.rate >= THRESHOLDS.rateAlert && z.temp >= THRESHOLDS.rateTempMin;
      const raw =
        z.temp >= THRESHOLDS.tempAlarm || z.smoke >= THRESHOLDS.smokeAlarm
          ? 'alarma'
          : z.temp >= THRESHOLDS.tempAlert || z.smoke >= THRESHOLDS.smokeAlert || rateAlert
            ? 'alerta'
            : 'normal';

      if (raw !== z.candidate) {
        z.candidate = raw;
        z.candidateTime = 0;
      }
      z.candidateTime += dt;

      if (z.candidate !== z.state && z.candidateTime >= THRESHOLDS.confirm[z.candidate]) {
        this._applyState(z, z.candidate);
      }
    }
  }

  _reason(z) {
    const parts = [];
    if (z.temp >= THRESHOLDS.tempAlert) parts.push(`temperatura ${z.temp.toFixed(1)} °C`);
    if (z.smoke >= THRESHOLDS.smokeAlert) parts.push(`humo ${Math.round(z.smoke)}/100`);
    if (!parts.length && z.rate >= THRESHOLDS.rateAlert && z.temp >= THRESHOLDS.rateTempMin) {
      parts.push(`tasa de subida ${Math.round(z.rate)} °C/min`);
    }
    return parts.join(' y ') || 'lectura fuera de rango';
  }

  _applyState(z, next) {
    const prev = z.state;
    z.state = next;
    z.candidateTime = 0;

    if (next === 'alarma') {
      z.latched = true;
      const wasSilenced = this.silenced;
      this.silenced = false;
      this.log('danger', `ALARMA en ${z.name}: ${this._reason(z)}. Sirena y balizas activadas.`);
      if (wasSilenced) this.log('danger', `Nueva alarma en ${z.name}: sirena reactivada automáticamente.`);
    } else if (next === 'alerta') {
      this.log('warning', `Alerta en ${z.name}: ${this._reason(z)}. Nivel preventivo (sin sirena).`);
    } else if (next === 'normal' && prev !== 'normal') {
      this.log('success', `Zona ${z.name} normalizada.`);
    }
  }
}
