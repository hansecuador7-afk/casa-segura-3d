import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FireAlarmSystem } from '../src/simulation.js';
import { THRESHOLDS } from '../src/config.js';

const run = (sys, seconds) => {
  for (let t = 0; t < Math.round(seconds * 10); t++) sys.step(0.1);
};

test('incendio en cocina: alerta -> alarma con sirena y balizas', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('kitchen_fire');

  run(sys, 5);
  assert.equal(sys.byId.cocina.state, 'alerta');
  assert.equal(sys.status, 'alerta');
  assert.equal(sys.sirenOn, false);

  run(sys, 10);
  assert.equal(sys.byId.cocina.state, 'alarma');
  assert.equal(sys.status, 'alarma');
  assert.equal(sys.sirenOn, true);
  assert.equal(sys.strobesOn, true);
  assert.ok(sys.byId.cocina.temp >= 57);
  assert.ok(sys.events.some((e) => e.type === 'danger' && e.text.includes('ALARMA en Cocina')));
});

test('el fuego crece por etapas: la potencia aumenta hasta estabilizarse', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('kitchen_fire');
  sys.step(0.1);
  const p0 = sys.byId.cocina.source.powerNow;
  run(sys, 3);
  const p1 = sys.byId.cocina.source.powerNow;
  run(sys, 5);
  const p2 = sys.byId.cocina.source.powerNow;
  assert.ok(p0 < p1 && p1 < p2, `la potencia debe crecer (${p0.toFixed(2)} -> ${p1.toFixed(2)} -> ${p2.toFixed(2)})`);
  assert.ok(Math.abs(p2 - 1) < 0.01, 'la potencia se estabiliza en 1');
});

test('confirmación visible: la alerta pasa por un periodo de verificación antes de confirmarse', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('kitchen_fire');
  let sawPending = false;
  let maxRate = 0;
  for (let i = 0; i < 120; i++) {
    sys.step(0.1);
    const z = sys.byId.cocina;
    maxRate = Math.max(maxRate, z.rate);
    if (z.candidate === 'alerta' && z.state === 'normal' && z.candidateTime > 0) sawPending = true;
  }
  assert.ok(sawPending, 'debe existir una ventana de verificación antes de confirmar la alerta');
  assert.ok(maxRate > 100, `la tasa de subida debe reflejar el fuego (${maxRate.toFixed(0)} °C/min)`);
  assert.ok(sys.events.some((e) => e.text.includes('Alerta en Cocina')));

  // El vapor no debe disparar la detección térmica rápida.
  const steam = new FireAlarmSystem();
  steam.activateScenario('steam_bath');
  let maxSteamRate = 0;
  for (let i = 0; i < 100; i++) {
    steam.step(0.1);
    maxSteamRate = Math.max(maxSteamRate, steam.byId.bano.rate);
  }
  assert.ok(maxSteamRate < THRESHOLDS.rateAlert, `el vapor no debe activar tasa de subida (${maxSteamRate.toFixed(0)} °C/min)`);
});

test('el humo se propaga a zonas vecinas', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('bedroom_fire');
  // A los 15 s el dormitorio ya está en alarma; el pasillo empieza a cargarse de humo.
  run(sys, 15);
  assert.equal(sys.byId.dorm1.state, 'alarma');
  assert.ok(sys.byId.pasillo.smoke > 2, 'el pasillo debe empezar a recibir humo');
  assert.equal(sys.byId.pasillo.state, 'normal');

  // Más tarde el humo acumulado hace saltar la alerta en el pasillo.
  run(sys, 25);
  assert.equal(sys.byId.pasillo.state, 'alerta');
  assert.ok(sys.byId.pasillo.smoke >= THRESHOLDS.smokeAlert);
});

test('cortina en llamas en la sala: alarma rápida y propagación a la cocina', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('drapes_fire');
  run(sys, 15);
  assert.equal(sys.byId.sala.state, 'alarma');
  run(sys, 10);
  assert.notEqual(sys.byId.cocina.state, 'normal', 'la cocina (arco abierto) debe recibir humo');
  assert.equal(sys.status, 'alarma');
});

test('conato en la sala: evoluciona de humo sin llama a incendio abierto', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('sofa_smolder');
  run(sys, 10);
  assert.equal(sys.byId.sala.state, 'alerta');
  assert.equal(sys.byId.sala.source.type, 'smolder');

  run(sys, 14); // t = 24 s
  assert.equal(sys.byId.sala.source.type, 'fire', 'el conato debe avivarse');
  assert.equal(sys.byId.sala.state, 'alarma');
  assert.ok(sys.events.some((e) => e.text.includes('avivado')), 'debe registrarse el avivamiento');
});

test('cable recalentado: alarma por humo sin que la temperatura llegue al umbral térmico', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('cable_smolder');
  run(sys, 14);
  const z = sys.byId.dorm1;
  assert.equal(z.state, 'alarma');
  assert.equal(z.source.type, 'electrical');
  assert.ok(z.temp < THRESHOLDS.tempAlert, `temperatura baja (${z.temp.toFixed(1)} °C) frente a ${THRESHOLDS.tempAlert} °C`);
  assert.ok(z.smoke >= THRESHOLDS.smokeAlarm);
});

test('sobrecarga eléctrica en el pasillo: humo denso que invade las habitaciones', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('hallway_smoke');
  run(sys, 25);
  assert.equal(sys.byId.pasillo.state, 'alarma');
  assert.ok(sys.byId.sala.smoke > 6);
  run(sys, 10); // t = 35 s
  assert.equal(sys.byId.dorm1.state, 'alerta');
  assert.equal(sys.byId.dorm2.state, 'alerta');
  assert.equal(sys.byId.bano.state, 'alerta');
  assert.ok(sys.byId.sala.smoke > 5);
});

test('puerta cortafuego: confina el humo frente al mismo incendio con puerta abierta', () => {
  const open = new FireAlarmSystem();
  open.activateScenario('dorm2_fire');
  run(open, 38);
  assert.equal(open.byId.dorm2.state, 'alarma');
  assert.equal(open.byId.pasillo.state, 'alerta');

  const closed = new FireAlarmSystem();
  closed.activateScenario('dorm2_closed_door');
  run(closed, 38);
  assert.equal(closed.byId.dorm2.state, 'alarma');
  assert.equal(closed.byId.pasillo.state, 'normal', 'con la puerta cerrada el pasillo no debe entrar en alerta');
  assert.ok(closed.byId.pasillo.smoke < 3, `humo confinado (${closed.byId.pasillo.smoke.toFixed(1)})`);
  assert.ok(open.byId.pasillo.smoke > closed.byId.pasillo.smoke * 3, 'debe haber mucha más fuga con la puerta abierta');

  // Restablecer vuelve a abrir la puerta (se elimina el confinamiento).
  closed.reset();
  assert.equal(closed.byId.pasillo.state, 'normal');
  closed.activateScenario('dorm2_fire');
  run(closed, 38);
  assert.equal(closed.byId.pasillo.state, 'alerta');
});

test('vapor en el baño: falsa alarma, solo alerta y vuelve a normal sin sirena', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('steam_bath');

  run(sys, 8);
  assert.equal(sys.byId.bano.state, 'alerta');
  assert.equal(sys.status, 'alerta');
  assert.equal(sys.sirenOn, false);
  assert.equal(sys.alarmZones.length, 0);

  run(sys, 40);
  assert.equal(sys.byId.bano.state, 'normal');
  assert.equal(sys.status, 'normal');
  assert.ok(sys.byId.bano.temp < 30);
});

test('fallo de sensor: estado avería, sin sirena, y se limpia al restablecer', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('sensor_fault');
  run(sys, 1);
  assert.equal(sys.byId.dorm2.state, 'fallo');
  assert.equal(sys.status, 'averia');
  assert.equal(sys.sirenOn, false);

  // Otra zona sigue funcionando aunque haya una avería
  sys.activateScenario('kitchen_fire');
  run(sys, 15);
  assert.equal(sys.byId.cocina.state, 'alarma');
  assert.equal(sys.status, 'alarma');
  assert.equal(sys.byId.dorm2.state, 'fallo');

  sys.reset();
  assert.equal(sys.status, 'normal');
  assert.equal(sys.sirenOn, false);
  assert.ok(sys.zones.every((z) => z.state === 'normal' && !z.fault && !z.source && z.rate === 0));
});

test('silenciar detiene la sirena pero mantiene balizas; una nueva alarma la reactiva', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('kitchen_fire');
  run(sys, 15);
  assert.equal(sys.sirenOn, true);

  assert.equal(sys.silence(), true);
  assert.equal(sys.sirenOn, false);
  assert.equal(sys.strobesOn, true);
  assert.equal(sys.status, 'alarma');
  assert.equal(sys.silence(), false, 'no debe registrar dos silencios seguidos');

  sys.activateScenario('bedroom_fire');
  run(sys, 18);
  assert.equal(sys.byId.dorm1.state, 'alarma');
  assert.equal(sys.silenced, false, 'una nueva alarma reactiva la sirena');
  assert.equal(sys.sirenOn, true);
});

test('simulacro de prueba: activa salidas 6 s y luego vuelve a normal', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('drill');
  assert.equal(sys.status, 'prueba');
  assert.equal(sys.sirenOn, true);
  assert.equal(sys.strobesOn, true);

  run(sys, 7);
  assert.equal(sys.status, 'normal');
  assert.equal(sys.sirenOn, false);
  assert.equal(sys.testActive, false);
});

test('restablecer durante una alarma vuelve al estado normal', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('sofa_smolder');
  run(sys, 40);
  assert.equal(sys.status, 'alarma');
  sys.reset();
  assert.equal(sys.status, 'normal');
  assert.equal(sys.sirenOn, false);
  assert.equal(sys.alarmZones.length, 0);
  run(sys, 5);
  assert.equal(sys.status, 'normal');
});
