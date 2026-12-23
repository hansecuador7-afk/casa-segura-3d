import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FireAlarmSystem } from '../src/simulation.js';

const run = (sys, seconds) => {
  for (let t = 0; t < seconds * 10; t++) sys.step(0.1);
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

test('el humo se propaga a zonas vecinas', () => {
  const sys = new FireAlarmSystem();
  sys.activateScenario('bedroom_fire');
  run(sys, 35);
  assert.equal(sys.byId.dorm1.state, 'alarma');
  assert.ok(sys.byId.pasillo.smoke > 10, 'el pasillo debe recibir humo');
  assert.notEqual(sys.byId.pasillo.state, 'normal');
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
  assert.ok(sys.zones.every((z) => z.state === 'normal' && !z.fault && !z.source));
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
