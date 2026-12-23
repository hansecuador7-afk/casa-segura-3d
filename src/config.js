// Configuración compartida entre la simulación, la escena 3D y la interfaz.

export const HOUSE_HEIGHT = 2.62;
export const CUT_HEIGHT = 1.14;

export const ZONES = [
  {
    id: 'sala',
    name: 'Sala – Comedor',
    short: 'Sala',
    number: 1,
    bounds: { x1: -6, x2: 1, z1: 0, z2: 4.5 },
    sensor: 'Óptico + térmico',
    baseTemp: 22.6,
    detector: [-2.5, 2.25],
  },
  {
    id: 'cocina',
    name: 'Cocina',
    short: 'Cocina',
    number: 2,
    bounds: { x1: 1, x2: 6, z1: 0, z2: 4.5 },
    sensor: 'Óptico + térmico',
    baseTemp: 23.4,
    detector: [4.2, 3.15],
  },
  {
    id: 'pasillo',
    name: 'Pasillo',
    short: 'Pasillo',
    number: 3,
    bounds: { x1: -1, x2: 1.5, z1: -4.5, z2: 0 },
    sensor: 'Óptico + térmico',
    baseTemp: 22.4,
    detector: [0.25, -2.25],
  },
  {
    id: 'dorm1',
    name: 'Dormitorio principal',
    short: 'Dorm. 1',
    number: 4,
    bounds: { x1: -6, x2: -1, z1: -4.5, z2: 0 },
    sensor: 'Óptico + térmico',
    baseTemp: 22.2,
    detector: [-2.9, -1.1],
  },
  {
    id: 'dorm2',
    name: 'Dormitorio 2',
    short: 'Dorm. 2',
    number: 5,
    bounds: { x1: 1.5, x2: 6, z1: -4.5, z2: -2 },
    sensor: 'Óptico + térmico',
    baseTemp: 22.3,
    detector: [2.9, -3.2],
  },
  {
    id: 'bano',
    name: 'Baño',
    short: 'Baño',
    number: 6,
    bounds: { x1: 1.5, x2: 6, z1: -2, z2: 0 },
    sensor: 'Óptico + térmico',
    baseTemp: 23.0,
    detector: [3.2, -1.15],
  },
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

// Umbrales del panel (valores de demostración).
export const THRESHOLDS = {
  tempAlert: 45, // °C
  tempAlarm: 57, // °C
  smokeAlert: 12, // índice 0-100
  smokeAlarm: 35, // índice 0-100
  rateAlert: 55, // °C/min: alerta por tasa de subida (detección térmica rápida)
  rateTempMin: 30, // °C mínimos para que aplique la tasa de subida
  confirm: { alerta: 1.2, alarma: 2.2, normal: 1.0 }, // segundos de confirmación
};

// Propagación de humo entre recintos (grafo de puertas y aberturas).
export const ADJACENCY = [
  { id: 'sala-cocina', a: 'sala', b: 'cocina', k: 0.05 }, // arco abierto
  { id: 'sala-pasillo', a: 'sala', b: 'pasillo', k: 0.03 },
  { id: 'pasillo-dorm1', a: 'pasillo', b: 'dorm1', k: 0.032 },
  { id: 'pasillo-dorm2', a: 'pasillo', b: 'dorm2', k: 0.032 },
  { id: 'pasillo-bano', a: 'pasillo', b: 'bano', k: 0.032 },
];

export const SCENARIOS = [
  {
    id: 'kitchen_fire',
    icon: 'flame',
    tone: 'red',
    title: 'Incendio en la cocina',
    desc: 'Fuego en la estufa con crecimiento progresivo. Humo y calor disparan la alarma en segundos.',
    zone: 'cocina',
    source: { type: 'fire', power: 1.0, startPower: 0.55, ramp: 6, label: 'Fuego en estufa' },
    fx: [3.2, 0.96, 0.5],
    logType: 'danger',
    logText: 'Foco de incendio iniciado en Cocina (estufa). El fuego crece de forma progresiva.',
  },
  {
    id: 'drapes_fire',
    icon: 'flame',
    tone: 'red',
    title: 'Cortina en llamas en la sala',
    desc: 'El fuego prende en la cortina junto a la ventana y avanza rápido hacia el sofá.',
    zone: 'sala',
    source: { type: 'fire', power: 0.82, startPower: 0.42, ramp: 7, label: 'Cortina en llamas' },
    fx: [-4.3, 0.72, 4.08],
    logType: 'danger',
    logText: 'Foco de incendio iniciado en Sala – Comedor (cortina junto a la ventana).',
  },
  {
    id: 'sofa_smolder',
    icon: 'smoke',
    tone: 'amber',
    title: 'Conato de humo en la sala',
    desc: 'El sofá humea sin llama. Si no se atiende, el conato puede avivarse y pasar a incendio.',
    zone: 'sala',
    source: { type: 'smolder', power: 1.0, igniteAfter: 22, firePower: 0.9, label: 'Sofá humeando' },
    fx: [-3.25, 0.6, 2.15],
    logType: 'warning',
    logText: 'Humo detectado en Sala – Comedor (sofá). Conato incipiente sin llama.',
  },
  {
    id: 'bedroom_fire',
    icon: 'bed',
    tone: 'red',
    title: 'Incendio en el dormitorio principal',
    desc: 'Fuego en la cama principal. El humo se propaga por el pasillo hacia las demás zonas.',
    zone: 'dorm1',
    source: { type: 'fire', power: 0.86, startPower: 0.5, ramp: 6, label: 'Fuego en cama' },
    fx: [-4.7, 0.68, -2.8],
    logType: 'danger',
    logText: 'Foco de incendio iniciado en Dormitorio principal (cama).',
  },
  {
    id: 'cable_smolder',
    icon: 'smoke',
    tone: 'amber',
    title: 'Cable recalentado en dormitorio',
    desc: 'Un cable detrás del armario humea sin llama: el humo se acumula y se filtra al pasillo.',
    zone: 'dorm1',
    source: { type: 'electrical', power: 0.85, label: 'Cable recalentado' },
    fx: [-3.42, 0.58, -0.52],
    logType: 'warning',
    logText: 'Cable recalentado en Dormitorio principal: humo sin llama, posible incendio eléctrico.',
  },
  {
    id: 'dorm2_fire',
    icon: 'bed',
    tone: 'red',
    title: 'Incendio en el dormitorio 2',
    desc: 'Fuego en la cama del dormitorio 2. El humo sale al pasillo y alcanza el baño y la sala.',
    zone: 'dorm2',
    source: { type: 'fire', power: 0.84, startPower: 0.5, ramp: 6, label: 'Fuego en cama' },
    fx: [4.72, 0.62, -3.5],
    logType: 'danger',
    logText: 'Foco de incendio iniciado en Dormitorio 2 (cama).',
  },
  {
    id: 'dorm2_closed_door',
    icon: 'door',
    tone: 'red',
    title: 'Dormitorio 2 con puerta cerrada',
    desc: 'El mismo fuego con la puerta cortafuego cerrada: el humo queda confinado y da más tiempo para evacuar.',
    zone: 'dorm2',
    source: { type: 'fire', power: 0.84, startPower: 0.5, ramp: 6, label: 'Fuego en cama (puerta cerrada)' },
    fx: [4.72, 0.62, -3.5],
    doors: { 'pasillo-dorm2': 0.12 },
    logType: 'danger',
    logText: 'Foco de incendio iniciado en Dormitorio 2 (cama). Puerta cortafuego cerrada: propagación de humo reducida.',
  },
  {
    id: 'hallway_smoke',
    icon: 'plug',
    tone: 'amber',
    title: 'Sobrecarga eléctrica en el pasillo',
    desc: 'Un tomacorriente recalentado humea sin llama. El humo denso invade el pasillo y las habitaciones.',
    zone: 'pasillo',
    source: { type: 'electrical', power: 1.0, label: 'Sobrecarga eléctrica' },
    fx: [-0.74, 0.78, -3.62],
    logType: 'warning',
    logText: 'Sobrecarga eléctrica en Pasillo (tomacorriente): humo denso sin llama.',
  },
  {
    id: 'steam_bath',
    icon: 'steam',
    tone: 'sky',
    title: 'Vapor en el baño',
    desc: 'Falsa alarma: la ducha dispara el sensor de humo, pero solo genera alerta.',
    zone: 'bano',
    source: { type: 'steam', power: 1.0, duration: 12, smokeMax: 19, label: 'Vapor de ducha' },
    fx: [5.25, 1.12, -1.3],
    logType: 'info',
    logText: 'Vapor de ducha en Baño: posible falsa alarma por humo.',
  },
  {
    id: 'sensor_fault',
    icon: 'fault',
    tone: 'violet',
    title: 'Fallo de sensor',
    desc: 'El detector de un dormitorio deja de comunicarse. El panel reporta la avería.',
    zone: 'dorm2',
    source: { type: 'fault', label: 'Sin comunicación' },
    fx: null,
    logType: 'warning',
    logText: 'Fallo de comunicación: sensor de Dormitorio 2 sin respuesta.',
  },
  {
    id: 'drill',
    icon: 'test',
    tone: 'emerald',
    title: 'Simulacro de prueba',
    desc: 'Comprueba durante 6 segundos la sirena y las balizas de todas las zonas.',
    zone: null,
    test: true,
    fx: null,
    logType: 'info',
    logText: 'Simulacro de prueba iniciado: sirena y balizas activadas durante 6 s.',
  },
];

export const SCENARIO_BY_ID = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));
