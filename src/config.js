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
  confirm: { alerta: 1.2, alarma: 2.2, normal: 1.0 }, // segundos de confirmación
};

// Propagación de humo entre recintos (grafo de puertas y aberturas).
export const ADJACENCY = [
  { a: 'sala', b: 'cocina', k: 0.05 }, // arco abierto
  { a: 'sala', b: 'pasillo', k: 0.03 },
  { a: 'pasillo', b: 'dorm1', k: 0.028 },
  { a: 'pasillo', b: 'dorm2', k: 0.028 },
  { a: 'pasillo', b: 'bano', k: 0.028 },
];

export const SCENARIOS = [
  {
    id: 'kitchen_fire',
    icon: 'flame',
    tone: 'red',
    title: 'Incendio en la cocina',
    desc: 'Fuego en la estufa. Calor y humo disparan la alarma en segundos.',
    zone: 'cocina',
    source: { type: 'fire', power: 1.0, label: 'Fuego en estufa' },
    fx: [3.2, 0.96, 0.5],
    logType: 'danger',
    logText: 'Foco de incendio iniciado en Cocina (estufa).',
  },
  {
    id: 'sofa_smolder',
    icon: 'smoke',
    tone: 'amber',
    title: 'Conato de humo en la sala',
    desc: 'El sofá humea sin llama. El sistema avisa con alerta antes de la alarma.',
    zone: 'sala',
    source: { type: 'smolder', power: 1.0, label: 'Sofá humeando' },
    fx: [-3.25, 0.6, 2.15],
    logType: 'warning',
    logText: 'Humo detectado en Sala – Comedor (sofá).',
  },
  {
    id: 'bedroom_fire',
    icon: 'bed',
    tone: 'red',
    title: 'Incendio en dormitorio',
    desc: 'Fuego en la cama principal. El humo se propaga por el pasillo.',
    zone: 'dorm1',
    source: { type: 'fire', power: 0.88, label: 'Fuego en cama' },
    fx: [-4.7, 0.68, -2.8],
    logType: 'danger',
    logText: 'Foco de incendio iniciado en Dormitorio principal (cama).',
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
