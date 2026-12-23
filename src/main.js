import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import './styles.css';

import { FireAlarmSystem } from './simulation.js';
import { HouseScene } from './scene.js';
import { Siren } from './audio.js';
import { UI } from './ui.js';

const system = new FireAlarmSystem();
const siren = new Siren();

let speed = 1;
let scene = null;
let ui = null;

function selectZone(id) {
  const zoneId = id && system.byId[id] ? id : null;
  scene?.setSelectedZone(zoneId);
  ui?.setSelectedZone(zoneId);
}

ui = new UI(system, {
  onScenario: (id) => {
    siren.unlock();
    system.activateScenario(id);
    siren.setPlaying(system.sirenOn);
    ui.update();
  },
  onSilence: () => {
    system.silence();
    siren.setPlaying(system.sirenOn);
    ui.update();
  },
  onReset: () => {
    system.reset();
    siren.setPlaying(system.sirenOn);
    ui.update();
  },
  onSpeed: (value) => {
    speed = value;
  },
  onSound: () => {
    const next = !siren.enabled;
    siren.setEnabled(next);
    ui.setSoundEnabled(next);
  },
  onSelectZone: (id) => selectZone(id),
  onView: (view) => scene?.setView(view),
  onWall: () => {
    if (!scene) return;
    const mode = scene.cut ? 'full' : 'cut';
    scene.setWallMode(mode);
    ui.setWallMode(mode);
  },
});

try {
  scene = new HouseScene(document.getElementById('canvasHost'), {
    onSelectZone: (id) => selectZone(id),
  });
} catch (error) {
  console.error('No se pudo iniciar la vista 3D (WebGL):', error);
  const host = document.getElementById('canvasHost');
  const fallback = document.createElement('div');
  fallback.className = 'webgl-fallback';
  fallback.innerHTML =
    '<strong>No se pudo iniciar la vista 3D</strong><span>Este navegador o equipo no tiene WebGL disponible. El panel de alarma y los escenarios siguen funcionando.</span>';
  host.replaceChildren(fallback);
}

// Desbloquea el audio en gestos válidos para iOS (click/touchend/keydown, además de pointerdown).
const unlockAudio = () => siren.unlock();
for (const evt of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(evt, unlockAudio, { passive: true, capture: true });
}

ui.setSelectedZone(null);
ui.setSoundEnabled(siren.enabled);
ui.setWallMode('cut');
ui.update();

// ------------------------------------------------------------ bucle principal
let last = performance.now();
let acc = 0;
let lastUi = 0;

function frame(now) {
  // En equipos con pocos FPS se permite un dt mayor para que el reloj de simulación no se atrase.
  const dtReal = Math.min((now - last) / 1000, 0.5);
  last = now;

  // Simulación a paso fijo (0.1 s) con velocidad ajustable.
  acc += dtReal * speed;
  let guard = 0;
  while (acc >= 0.1 && guard < 120) {
    system.step(0.1);
    acc -= 0.1;
    guard += 1;
  }
  if (acc > 0.4) acc = 0.2;

  siren.setPlaying(system.sirenOn);
  scene?.update(dtReal, system, now / 1000);

  if (now - lastUi > 90) {
    lastUi = now;
    ui.update();
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Útil para depuración manual desde la consola del navegador.
if (typeof window !== 'undefined') {
  window.__casaSegura = { system, siren, get scene() { return scene; }, get ui() { return ui; } };
}
