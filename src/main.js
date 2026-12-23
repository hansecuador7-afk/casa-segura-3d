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
let appReady = false;
let unlockArmed = false;

function selectZone(id) {
  const zoneId = id && system.byId[id] ? id : null;
  scene?.setSelectedZone(zoneId);
  ui?.setSelectedZone(zoneId);
}

/**
 * Se ejecuta al pulsar "Activar sonido y entrar" o "Entrar sin sonido".
 * Con sonido: siren.activate() corre de forma síncrona dentro del clic, reproduce el
 * tono de confirmación y deja el audio desbloqueado para la sesión.
 */
function enterApp(withSound) {
  if (withSound) {
    siren.activate();
    ui.setSoundEnabled(true);
  } else {
    siren.setEnabled(false);
    ui.setSoundEnabled(false);
  }
  ui.dismissWelcome();
  armUnlock();
  appReady = true;
  last = performance.now();
  acc = 0;
  ui.update();
}

/**
 * Tras entrar, cualquier gesto válido (click, touchend, pointerup, keydown o pointerdown
 * de ratón) reintenta el desbloqueo silencioso o reanuda la sirena si quedó pendiente.
 * Importante: en pantallas táctiles el pointerdown NO cuenta como gesto en iOS.
 */
function armUnlock() {
  if (unlockArmed) return;
  unlockArmed = true;
  const onGesture = (e) => {
    if (e.type === 'pointerdown' && e.pointerType !== 'mouse') return;
    siren.unlock();
  };
  for (const evt of ['click', 'touchend', 'pointerup', 'keydown', 'pointerdown']) {
    window.addEventListener(evt, onGesture, { passive: true, capture: true });
  }
}

ui = new UI(system, {
  onEnter: (withSound) => enterApp(withSound),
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
    if (next) siren.activate();
    else siren.setEnabled(false);
    ui.setSoundEnabled(next);
    siren.setPlaying(system.sirenOn);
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

  if (appReady) {
    // Simulación a paso fijo (0.1 s) con velocidad ajustable.
    acc += dtReal * speed;
    let guard = 0;
    while (acc >= 0.1 && guard < 120) {
      system.step(0.1);
      acc -= 0.1;
      guard += 1;
    }
    if (acc > 0.4) acc = 0.2;
  }

  siren.setPlaying(appReady && system.sirenOn);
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
