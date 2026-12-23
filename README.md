# Casa Segura · Gemelo digital 3D de alarma contra incendios

Demo funcional de una **vivienda pequeña de 6 zonas** con sistema de detección y alarma contra incendios: sensores de humo y temperatura simulados, lógica de confirmación de alarma, sirena, balizas visuales, panel de control, registro de eventos y escenarios de prueba.

> 🔗 **Demo en línea:** https://hansecuador7-afk.github.io/casa-segura-3d/

![Pantalla inicial de permiso de audio](docs/preview-bienvenida.png)

![Vista general de la demo](docs/preview.png)

![Alarma activa en la cocina](docs/preview-alarma.png)

## Qué incluye

- **Pantalla inicial de permiso de audio**: al entrar, la demo pide activar el sonido con un botón. Al pulsarlo se reproduce un tono breve de confirmación y el audio queda habilitado para toda la sesión; también existe la opción **Entrar sin sonido** (se puede activar después con el botón de sonido). Hasta que se activa, no suena nada.
- **Casa 3D interactiva** (Three.js): 2 dormitorios, sala–comedor, cocina, pasillo y baño, con mobiliario, pisos texturizados, ventanas, puerta principal, escalón y sendero. Cámara orbital (girar, acercar, desplazar) y vistas **3/4**, **Planta** y **Frente**.
- **Vista de corte / paredes completas**: modelo arquitectónico con muros bajos o fachada completa con ventanas, puerta, muebles altos y campana extractora.
- **6 zonas con detector óptico + térmico** sobre el plano: etiquetas flotantes con temperatura y humo en tiempo real. Clic en un detector o ambiente abre la ficha de la zona.
- **Simulación física sencilla y explicable**:
  - Calefacción por foco, enfriamiento y ventilación.
  - Propagación de humo por el grafo de puertas y aberturas (sala ↔ cocina ↔ pasillo ↔ dormitorios/baño).
  - Umbrales de **alerta** (45 °C / humo 12) y **alarma** (57 °C / humo 35) con tiempo de confirmación (1,2 s / 2,2 s) para evitar falsos disparos.
  - Alarmas enclavadas (latched) hasta restablecer el sistema.
- **Panel de alarma**: estados Normal, Alerta preventiva, Avería de sensor, Simulacro y Alarma de incendio; salidas (sirena, balizas, zonas en alarma), acciones **Silenciar sirena** y **Restablecer**, pestañas de **Zonas** y **Eventos**.
- **Sirena bitonal** generada en el navegador (sin archivos externos): Web Audio API en escritorio/Android y un WAV bitonal reproducido con un único elemento `<audio>` reutilizado en **iPhone/iPad**, donde así suena incluso con el interruptor de silencio activado. En iOS el elemento se desbloquea con el tono de confirmación del botón **Activar sonido** (mismo elemento que luego usa la sirena); la sirena suena únicamente durante una alarma o simulacro y se pausa de verdad al silenciar o restablecer. Las balizas y el resaltado rojo de la zona siguen activos al silenciar la sirena; una nueva alarma la reactiva. Botón de sonido general.
- **Escenarios de demostración**: incendio en cocina, conato de humo en la sala, incendio en dormitorio, vapor en el baño (falsa alarma), fallo de sensor y simulacro de prueba de 6 s.
- **Velocidad de simulación** 1× / 5× / 20×, reloj de simulación y registro de eventos con marca de tiempo.
- **Diseño responsive**: en móvil la vista 3D queda fija arriba mientras se desplazan escenarios y panel.

## Escenarios

| Escenario | Qué demuestra |
|---|---|
| Incendio en la cocina | Alerta por humo → alarma por humo y temperatura → sirena + balizas. |
| Conato de humo en la sala | El sistema avisa con alerta antes de declarar la alarma; el humo se propaga a la cocina y al pasillo. |
| Incendio en dormitorio | Detección en zona privada y propagación por el pasillo. |
| Vapor en el baño | Falsa alarma: solo se activa la alerta (sin sirena) y la zona vuelve sola a normal al cesar el vapor. |
| Fallo de sensor | El panel reporta la avería; el resto del sistema sigue operando. |
| Simulacro de prueba | Comprueba sirena y balizas de todas las zonas durante 6 s. |

## Ejecutar en local

Requisitos: Node.js 20.19+ / 22.12+ (probado con Node 24) y npm.

```bash
npm install
npm run dev       # servidor de desarrollo
npm run build     # genera dist/ listo para publicar
npm run preview   # sirve la build
npm test          # pruebas de la lógica de simulación
```

La build usa rutas relativas (`base: './'`), por lo que puede publicarse en cualquier subcarpeta o CDN estático.

## Arquitectura

```
index.html          Estructura de la interfaz (topbar, paneles, viewport, ficha de zona)
src/config.js       Zonas, umbrales, grafo de propagación y escenarios
src/simulation.js   Núcleo de simulación y lógica de alarma (sin DOM ni Three.js)
src/scene.js        Escena 3D: casa, mobiliario, detectores, humo, llamas, cámara e interacción
src/audio.js        Sirena bitonal: Web Audio API (escritorio/Android) y WAV + <audio> (iOS)
src/ui.js           Render de la interfaz, escenarios, zonas, eventos y ficha
src/main.js         Orquestación, bucle de simulación a paso fijo y velocidad ajustable
src/styles.css      Diseño visual y adaptación responsive
tests/              Pruebas de la lógica de simulación (node:test)
```

La lógica (`simulation.js`) está desacoplada de la vista: recibe pasos de 0,1 s y expone estados y acciones. Esto permite probarla con tests, cambiar la escena sin tocar las reglas y, más adelante, sustituir las fuentes simuladas por hardware real.

### Modelo de simulación (resumen)

- Temperatura: `dT/dt = aporte − 0,03·(T − T_base)`; humo: `dS/dt = aporte − 0,05·S`.
- Fuego: +5 °C/s y +6,4 de humo/s (escalado por potencia). Conato: +2,4 °C/s y +4,2/s. Vapor: humo limitado a 19 (por debajo del umbral de alarma).
- Propagación de humo entre zonas: flujo proporcional a la diferencia de concentración y a la conductancia de la abertura (0,05 en el arco sala–cocina; 0,028–0,03 en puertas).
- Confirmación: una lectura debe mantenerse por encima del umbral durante el tiempo configurado antes de cambiar de estado.
- Las alarmas quedan enclavadas hasta pulsar **Restablecer**.

## Notas de uso

- El navegador exige una interacción del usuario para reproducir audio: la sirena se habilita con el primer clic o toque (por ejemplo, al pulsar un escenario). Si el botón dice **Sonido activo**, el audio está permitido.
- **Al entrar** la demo muestra una pantalla para **activar el sonido**. Al pulsar **Activar sonido y entrar** se escucha un tono breve de confirmación (dos notas suaves) y el audio queda permitido para el resto de la sesión; la sirena no suena hasta que hay una alarma o un simulacro. Si se elige **Entrar sin sonido**, no se reproduce nada y puede activarse luego con el botón de sonido.
- **En iPhone / iPad**: la activación usa el mismo elemento `<audio>` que después reproduce la sirena (WebKit da permiso de reproducción por elemento). El tono de confirmación es la primera reproducción audible y se hace dentro del gesto del botón; el desbloqueo silencioso posterior solo se intenta con gestos válidos (`click`, `touchend`, `pointerup`, `keydown`; nunca con el `pointerdown` táctil). La sirena suena aunque el interruptor de timbre/silencio esté activado y se pausa al silenciar, restablecer o desactivar el sonido. El volumen se controla con los botones físicos de volumen multimedia del teléfono (iOS no permite cambiarlo desde JavaScript). Se declara `navigator.audioSession.type = 'playback'` cuando el navegador lo admite (Safari 16.4+). Si el tono de confirmación no se escucha, subí el volumen multimedia: es la señal de que el audio del teléfono está funcionando.
- En escritorio y Android la sirena usa Web Audio API; si el navegador suspende el audio al cambiar de pestaña o recibir una llamada, se reanuda en cuanto la página vuelve a estar visible o el usuario la toca.
- Todo el sistema es una **simulación software-in-the-loop** con fines demostrativos y académicos: los sensores y sus lecturas son simulados.

## Próximos pasos sugeridos

- Conectar el gemelo digital a un **ESP32** real o a **Wokwi** vía MQTT (el firmware podría reutilizarse en la maqueta física).
- Añadir más zonas/edificios, rutas de evacuación animadas, reportes PDF/CSV y usuarios con roles.
- Sustituir el modelo de humo por uno más detallado (CFD simplificado o autómata celular).
