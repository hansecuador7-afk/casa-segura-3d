import { ZONES, SCENARIOS, THRESHOLDS } from './config.js';

const ICONS = {
  flame:
    '<path d="M12 3c.9 3.2 4.7 4.7 4.7 9.2a4.7 4.7 0 0 1-9.4 0c0-1.8.8-3.1 2-4.1.1 1.4.8 2.3 1.7 2.8-.3-2.7 0-5.5 1-7.9z"/>',
  smoke:
    '<path d="M4 8c2-1.5 4-1.5 6 0s4 1.5 6 0 3-1.2 4-.4"/><path d="M4 12.5c2-1.5 4-1.5 6 0s4 1.5 6 0 3-1.2 4-.4"/><path d="M4 17c2-1.5 4-1.5 6 0s4 1.5 6 0 3-1.2 4-.4"/>',
  bed: '<path d="M3 7v11"/><path d="M3 15h18v3"/><path d="M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11.5" r="1.7"/>',
  steam:
    '<path d="M12 3c3 4 5 6.6 5 9.5a5 5 0 0 1-10 0C7 9.6 9 7 12 3z"/><path d="M9.3 13.6c.9.9 1.8 1.2 2.7 1.2s1.8-.3 2.7-1.2"/>',
  fault: '<path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2z"/>',
  plug: '<path d="M9 2v6M15 2v6"/><path d="M6 8h12v3a6 6 0 0 1-6 6 6 6 0 0 1-6-6V8z"/><path d="M12 17v5"/>',
  door: '<path d="M5 21h14"/><path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><circle cx="15.4" cy="12" r=".9" fill="currentColor" stroke="none"/><path d="M9.5 21v-6"/><path d="M9.5 15h5"/>',
  test: '<path d="M9 3h6"/><path d="M10 3v6l-4.6 8.2A2 2 0 0 0 7.1 20h9.8a2 2 0 0 0 1.7-2.8L14 9V3"/><path d="M8 14h8"/>',
  shield:
    '<path d="M12 3 5 6v5c0 4.4 2.9 8.2 7 9.5 4.1-1.3 7-5.1 7-9.5V6l-7-3z"/><path d="m9 12 2.2 2.2L15.2 10"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4L12 4z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="16.7" r=".7" fill="currentColor" stroke="none"/>',
  siren:
    '<path d="M6 18v-5a6 6 0 0 1 12 0v5"/><path d="M4 18h16"/><path d="M12 3v2M5 6l1.4 1.4M19 6l-1.4 1.4"/><path d="M10 21h4"/>',
  faultCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><circle cx="12" cy="16.4" r=".7" fill="currentColor" stroke="none"/>',
};

const svgIcon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

const STATE_LABEL = {
  normal: 'Normal',
  alerta: 'Alerta',
  alarma: 'Alarma',
  fallo: 'Avería',
  prueba: 'En prueba',
};

const STATUS_META = {
  normal: { pill: 'Sistema normal', title: 'Sistema normal', icon: 'shield' },
  alerta: { pill: 'Alerta preventiva', title: 'Alerta preventiva', icon: 'alert' },
  averia: { pill: 'Avería de sensor', title: 'Avería detectada', icon: 'faultCircle' },
  prueba: { pill: 'Simulacro en curso', title: 'Simulacro de prueba', icon: 'test' },
  alarma: { pill: 'Alarma de incendio', title: '¡Alarma de incendio!', icon: 'siren' },
};

const fmtClock = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

const joinNames = (names) =>
  names.length <= 1 ? names[0] || '' : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;

export class UI {
  constructor(system, handlers) {
    this.system = system;
    this.handlers = handlers;
    this.selectedZone = null;
    this.tab = 'zones';
    this.unread = 0;
    this._lastEventId = 0;
    this._lastStatus = null;
    this._lastEventCount = 0;
    this._cache = new Map();

    this.el = {
      app: document.getElementById('app'),
      welcome: document.getElementById('welcome'),
      welcomeEnable: document.getElementById('welcomeEnable'),
      welcomeMuted: document.getElementById('welcomeMuted'),
      statusPill: document.getElementById('statusPill'),
      statusPillText: document.getElementById('statusPillText'),
      simClock: document.getElementById('simClock'),
      soundBtn: document.getElementById('soundBtn'),
      soundLabel: document.getElementById('soundLabel'),
      simSpeedLabel: document.getElementById('simSpeedLabel'),
      scenarioList: document.getElementById('scenarioList'),
      wallBtn: document.getElementById('wallBtn'),
      wallBtnLabel: document.getElementById('wallBtnLabel'),
      zoneCard: document.getElementById('zoneCard'),
      zcClose: document.getElementById('zcClose'),
      zcNumber: document.getElementById('zcNumber'),
      zcName: document.getElementById('zcName'),
      zcSensor: document.getElementById('zcSensor'),
      zcState: document.getElementById('zcState'),
      zcFoot: document.getElementById('zcFoot'),
      zcTemp: document.getElementById('zcTemp'),
      zcSmoke: document.getElementById('zcSmoke'),
      zcTempBar: document.getElementById('zcTempBar'),
      zcSmokeBar: document.getElementById('zcSmokeBar'),
      zcTempFoot: document.getElementById('zcTempFoot'),
      zcMetrics: document.getElementById('zcMetrics'),
      statusCard: document.getElementById('statusCard'),
      statusIcon: document.getElementById('statusIcon'),
      statusTitle: document.getElementById('statusTitle'),
      statusDesc: document.getElementById('statusDesc'),
      outSiren: document.getElementById('outSiren'),
      outSirenVal: document.getElementById('outSirenVal'),
      outStrobe: document.getElementById('outStrobe'),
      outStrobeVal: document.getElementById('outStrobeVal'),
      outAlarm: document.getElementById('outAlarm'),
      outAlarmVal: document.getElementById('outAlarmVal'),
      silenceBtn: document.getElementById('silenceBtn'),
      resetBtn: document.getElementById('resetBtn'),
      eventsBadge: document.getElementById('eventsBadge'),
      zoneList: document.getElementById('zoneList'),
      eventList: document.getElementById('eventList'),
      tabZones: document.getElementById('tabZones'),
      tabEvents: document.getElementById('tabEvents'),
    };

    this.rowRefs = new Map();
    this.scenarioRefs = [];

    this._buildScenarios();
    this._buildZoneRows();
    this._bindControls();
    this._bindWelcome();
  }

  _bindWelcome() {
    this.el.welcomeEnable?.addEventListener('click', () => this.handlers.onEnter?.(true));
    this.el.welcomeMuted?.addEventListener('click', () => this.handlers.onEnter?.(false));
    // Enfocar la acción principal al cargar (accesibilidad y claridad).
    requestAnimationFrame(() => this.el.welcomeEnable?.focus({ preventScroll: true }));
  }

  dismissWelcome() {
    if (!this.el.welcome) return;
    this.el.welcome.hidden = true;
    this.el.app?.removeAttribute('inert');
  }

  // ------------------------------------------------------------ construcción
  _buildScenarios() {
    const frag = document.createDocumentFragment();
    for (const sc of SCENARIOS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scenario';
      btn.dataset.scenario = sc.id;
      btn.style.setProperty('--tone', `var(--tone-${sc.tone}, #94a3b8)`);
      btn.title = `Simular: ${sc.title}`;

      const icon = document.createElement('span');
      icon.className = 'sc-icon';
      icon.innerHTML = svgIcon(sc.icon);

      const body = document.createElement('span');
      body.className = 'sc-body';
      const title = document.createElement('span');
      title.className = 'sc-title';
      title.append(document.createTextNode(sc.title));
      const live = document.createElement('span');
      live.className = 'sc-live';
      live.textContent = 'En curso';
      title.append(live);
      const desc = document.createElement('span');
      desc.className = 'sc-desc';
      desc.textContent = sc.desc;
      body.append(title, desc);

      btn.append(icon, body);
      btn.addEventListener('click', () => this.handlers.onScenario?.(sc.id));

      frag.append(btn);
      this.scenarioRefs.push({ id: sc.id, el: btn, test: !!sc.test, active: false });
    }
    this.el.scenarioList.replaceChildren(frag);
  }

  _buildZoneRows() {
    const frag = document.createDocumentFragment();
    for (const def of ZONES) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'zone-row';
      row.dataset.zone = def.id;
      row.dataset.state = 'normal';
      row.title = `Inspeccionar ${def.name}`;

      const dot = document.createElement('span');
      dot.className = 'zone-dot';

      const main = document.createElement('span');
      main.className = 'zone-main';

      const top = document.createElement('span');
      top.className = 'zone-top';
      const name = document.createElement('span');
      name.className = 'zone-name';
      name.textContent = def.name;
      const chip = document.createElement('span');
      chip.className = 'zone-chip';
      chip.textContent = 'Normal';
      top.append(name, chip);

      const bars = document.createElement('span');
      bars.className = 'zone-bars';
      const barTemp = document.createElement('span');
      barTemp.className = 'zbar';
      const fillTemp = document.createElement('i');
      fillTemp.className = 'zbar-fill zbar-temp';
      barTemp.append(fillTemp);
      const barSmoke = document.createElement('span');
      barSmoke.className = 'zbar';
      const fillSmoke = document.createElement('i');
      fillSmoke.className = 'zbar-fill zbar-smoke';
      barSmoke.append(fillSmoke);
      bars.append(barTemp, barSmoke);

      const sub = document.createElement('span');
      sub.className = 'zone-sub';
      const tempTxt = document.createElement('span');
      tempTxt.className = 'zone-temp';
      const sep = document.createElement('span');
      sep.className = 'zone-sep';
      sep.textContent = '·';
      const smokeTxt = document.createElement('span');
      smokeTxt.className = 'zone-smoke';
      sub.append(tempTxt, sep, smokeTxt);

      main.append(top, bars, sub);
      row.append(dot, main);
      row.addEventListener('click', () => this.handlers.onSelectZone?.(def.id));

      frag.append(row);
      this.rowRefs.set(def.id, { row, chip, fillTemp, fillSmoke, tempTxt, sep, smokeTxt });
    }
    this.el.zoneList.replaceChildren(frag);
  }

  _bindControls() {
    // velocidad
    document.querySelectorAll('#speedGroup .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = Number(btn.dataset.speed);
        document.querySelectorAll('#speedGroup .seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
        if (this.el.simSpeedLabel) this.el.simSpeedLabel.textContent = `${s}×`;
        this.handlers.onSpeed?.(s);
      });
    });

    // sonido
    this.el.soundBtn.addEventListener('click', () => this.handlers.onSound?.());

    // acciones del panel
    this.el.silenceBtn.addEventListener('click', () => this.handlers.onSilence?.());
    this.el.resetBtn.addEventListener('click', () => this.handlers.onReset?.());

    // vistas de cámara
    document.querySelectorAll('.tool-btn[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tool-btn[data-view]').forEach((b) => b.classList.toggle('is-active', b === btn));
        this.handlers.onView?.(btn.dataset.view);
      });
    });

    this.el.wallBtn.addEventListener('click', () => this.handlers.onWall?.());

    // pestañas
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.setTab(btn.dataset.tab));
    });

    // cerrar ficha
    this.el.zcClose.addEventListener('click', () => this.handlers.onSelectZone?.(null));

    // teclado: Escape deselecciona
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.selectedZone) this.handlers.onSelectZone?.(null);
    });
  }

  // ------------------------------------------------------------ API externa
  setTab(tab) {
    this.tab = tab;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    this.el.tabZones.hidden = tab !== 'zones';
    this.el.tabEvents.hidden = tab !== 'events';
    if (tab === 'events') {
      this.unread = 0;
      this._renderEvents(this.system.events);
      this._updateBadge();
    }
  }

  setSoundEnabled(on) {
    this.el.soundBtn.setAttribute('aria-pressed', String(on));
    this.el.soundLabel.textContent = on ? 'Sonido activo' : 'Sonido silenciado';
  }

  setWallMode(mode) {
    const full = mode === 'full';
    this.el.wallBtn.classList.toggle('is-active', full);
    this.el.wallBtn.setAttribute('aria-pressed', String(full));
    this.el.wallBtnLabel.textContent = full ? 'Vista de corte' : 'Paredes completas';
  }

  setSelectedZone(id) {
    this.selectedZone = id || null;
    const card = this.el.zoneCard;
    if (!this.selectedZone || !this.system.byId[this.selectedZone]) {
      card.hidden = true;
    } else {
      const def = this.system.byId[this.selectedZone];
      card.hidden = false;
      this.el.zcNumber.textContent = String(def.number);
      this.el.zcName.textContent = def.name;
      this.el.zcSensor.textContent = def.sensor;
      this._updateZoneCard();
    }
    for (const [zoneId, ref] of this.rowRefs) {
      ref.row.classList.toggle('is-selected', zoneId === this.selectedZone);
    }
  }

  // ------------------------------------------------------------ render
  _setText(el, text) {
    if (el && this._cache.get(el) !== text) {
      this._cache.set(el, text);
      el.textContent = text;
    }
  }

  _setAttr(el, name, value) {
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }

  update() {
    const sys = this.system;
    const status = sys.status;
    const meta = STATUS_META[status];
    const zones = sys.zones;

    // --- cabecera
    this._setText(this.el.statusPillText, meta.pill);
    this._setAttr(this.el.statusPill, 'data-status', status);
    this._setText(this.el.simClock, fmtClock(sys.clock));

    // --- panel de estado
    this._setAttr(this.el.statusCard, 'data-status', status);
    if (this._lastStatus !== status) {
      this._lastStatus = status;
      this.el.statusIcon.innerHTML = svgIcon(meta.icon);
      this.el.statusTitle.textContent = meta.title;
    }

    const alarmZones = zones.filter((z) => z.state === 'alarma');
    const alertZones = zones.filter((z) => z.state === 'alerta');
    const faultZones = zones.filter((z) => z.state === 'fallo');
    const faultNote = faultZones.length
      ? ` Sin comunicación con ${joinNames(faultZones.map((z) => z.name))}.`
      : '';

    let desc = '';
    if (status === 'alarma') {
      desc = `Alarma confirmada en ${joinNames(alarmZones.map((z) => z.name))}. ${
        sys.silenced ? 'Sirena silenciada por el operador; las balizas siguen activas.' : 'Sirena y balizas activadas.'
      }`;
    } else if (status === 'prueba') {
      desc = sys.silenced
        ? 'Simulacro en curso: sirena silenciada; las balizas continúan activas en todas las zonas.'
        : 'Simulacro en curso: sirena y balizas activas en todas las zonas.';
    } else if (status === 'alerta') {
      desc = `Alerta en ${joinNames(alertZones.map((z) => z.name))}. Lectura sobre el umbral preventivo: el sistema espera confirmación antes de activar la alarma.${faultNote}`;
    } else if (status === 'averia') {
      desc = `Sin comunicación con ${joinNames(faultZones.map((z) => z.name))}. El resto del sistema continúa operando con normalidad.`;
    } else {
      desc = 'Todos los sensores operan con normalidad. No hay alertas ni averías.';
    }
    this._setText(this.el.statusDesc, desc);

    // salidas
    const sirenActive = sys.sirenOn;
    const sirenSilenced = sys.silenced && (status === 'alarma' || (status === 'prueba' && sys.testActive));
    this._setOut(this.el.outSiren, this.el.outSirenVal, sirenActive ? 'Activa' : sirenSilenced ? 'Silenciada' : 'En espera', sirenActive ? 'is-on' : sirenSilenced ? 'is-warn' : '');

    const strobes = sys.strobesOn;
    this._setOut(this.el.outStrobe, this.el.outStrobeVal, strobes ? 'Activas' : 'En espera', strobes ? 'is-on' : '');

    const nAlarm = alarmZones.length;
    this._setOut(
      this.el.outAlarm,
      this.el.outAlarmVal,
      nAlarm === 0 ? '0 zonas' : `${nAlarm} ${nAlarm === 1 ? 'zona' : 'zonas'}`,
      nAlarm > 0 ? 'is-danger' : ''
    );

    // botón silenciar
    const canSilence = sys.sirenOn;
    if (this.el.silenceBtn.disabled === canSilence) this.el.silenceBtn.disabled = !canSilence;

    // --- escenarios activos
    for (const ref of this.scenarioRefs) {
      const active = ref.test ? sys.testActive : zones.some((z) => z.source && z.source.scenarioId === ref.id);
      if (active !== ref.active) {
        ref.active = active;
        ref.el.classList.toggle('is-active', active);
      }
    }

    // --- filas de zonas
    for (const def of ZONES) {
      const ref = this.rowRefs.get(def.id);
      const z = sys.byId[def.id];
      const fault = z.state === 'fallo';
      const pending = !fault && !z.latched && z.candidate !== z.state && z.candidate !== 'normal' && z.candidateTime > 0.12;
      ref.row.dataset.state = z.state;
      ref.row.dataset.pending = pending ? 'true' : 'false';
      ref.row.classList.toggle('is-selected', def.id === this.selectedZone);
      this._setText(ref.chip, pending ? 'Verificando…' : STATE_LABEL[z.state] || z.state);

      const tempPct = fault ? 0 : Math.max(0, Math.min(100, (z.temp / 100) * 100));
      const smokePct = fault ? 0 : Math.max(0, Math.min(100, z.smoke));
      const wt = `${tempPct.toFixed(1)}%`;
      const ws = `${smokePct.toFixed(1)}%`;
      if (ref.fillTemp.style.width !== wt) ref.fillTemp.style.width = wt;
      if (ref.fillSmoke.style.width !== ws) ref.fillSmoke.style.width = ws;

      if (fault) {
        this._setText(ref.tempTxt, 'Sin señal del sensor');
        this._setText(ref.sep, '');
        this._setText(ref.smokeTxt, '');
      } else {
        this._setText(ref.tempTxt, `${z.temp.toFixed(1)} °C`);
        this._setText(ref.sep, '·');
        this._setText(ref.smokeTxt, `Humo ${Math.round(z.smoke)}`);
      }
    }

    // --- ficha de zona seleccionada
    if (this.selectedZone) this._updateZoneCard();

    // --- eventos
    this._updateEvents();
  }

  _setOut(outEl, valEl, text, cls) {
    this._setText(valEl, text);
    const next = `out ${cls}`.trim();
    if (outEl.className !== next) outEl.className = next;
  }

  _updateZoneCard() {
    const z = this.system.byId[this.selectedZone];
    if (!z) return;
    const card = this.el.zoneCard;
    const fault = z.state === 'fallo';
    const pending = !fault && !z.latched && z.candidate !== z.state && z.candidate !== 'normal' && z.candidateTime > 0.12;
    const visualState = pending ? z.candidate : z.state;

    card.dataset.state = z.state;
    this.el.zcMetrics.dataset.state = visualState;
    this.el.zcState.dataset.state = visualState;
    this._setText(
      this.el.zcState,
      pending ? `Verificando ${z.candidate === 'alarma' ? 'alarma' : 'alerta'}` : STATE_LABEL[z.state] || z.state
    );

    this._setText(this.el.zcTemp, fault ? '—' : `${z.temp.toFixed(1)} °C`);
    this._setText(this.el.zcSmoke, fault ? '—' : `${Math.round(z.smoke)} / 100`);
    this.el.zcTempBar.style.width = `${fault ? 0 : Math.max(0, Math.min(100, z.temp))}%`;
    this.el.zcSmokeBar.style.width = `${fault ? 0 : Math.max(0, Math.min(100, z.smoke))}%`;
    this._setText(
      this.el.zcTempFoot,
      fault ? '—' : `ΔT ${Math.max(0, z.rate).toFixed(0)} °C/min · Alarma ${THRESHOLDS.tempAlarm} °C`
    );

    let foot;
    if (fault) foot = 'Sensor sin comunicación. Restablece el sistema.';
    else if (pending) {
      const remain = Math.max(0, THRESHOLDS.confirm[z.candidate] - z.candidateTime);
      foot = `Confirmando ${z.candidate}: quedan ${remain.toFixed(1)} s de verificación.`;
    } else if (z.source) {
      foot = `Fuente activa: ${z.source.label}${z.source.type === 'steam' ? ' · posible falsa alarma' : ''}`;
    } else if (z.state === 'normal') foot = 'Sin fuentes activas en esta zona.';
    else foot = 'Afectada por propagación de humo desde otra zona.';
    this._setText(this.el.zcFoot, foot);
  }

  _updateEvents() {
    const sys = this.system;
    const latest = sys.events[0]?.id ?? 0;
    if (latest !== this._lastEventId) {
      const fresh = sys.events.filter((e) => e.id > this._lastEventId).length;
      this._lastEventId = latest;
      if (this.tab !== 'events') this.unread += fresh;
      this._renderEvents(sys.events);
      this._updateBadge();
    }
  }

  _renderEvents(events) {
    const frag = document.createDocumentFragment();
    if (!events.length) {
      const empty = document.createElement('li');
      empty.className = 'event-empty';
      empty.textContent = 'Sin eventos todavía. Inicia un escenario para ver el registro.';
      frag.append(empty);
    }
    for (const ev of events.slice(0, 60)) {
      const li = document.createElement('li');
      li.className = 'event';
      li.dataset.type = ev.type;
      const time = document.createElement('span');
      time.className = 'ev-time';
      time.textContent = fmtClock(ev.t);
      const dot = document.createElement('span');
      dot.className = 'ev-dot';
      const text = document.createElement('span');
      text.className = 'ev-text';
      text.textContent = ev.text;
      li.append(time, dot, text);
      frag.append(li);
    }
    this.el.eventList.replaceChildren(frag);
  }

  _updateBadge() {
    const badge = this.el.eventsBadge;
    if (this.unread > 0) {
      badge.textContent = this.unread > 99 ? '99+' : String(this.unread);
      badge.classList.remove('is-quiet');
    } else {
      const total = this.system.events.length;
      badge.textContent = total > 99 ? '99+' : String(total);
      badge.classList.add('is-quiet');
    }
  }
}
