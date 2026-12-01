# STEEL HORIZON 2D · combate mech cenital

## ▶ [Jugar ahora: https://malbot042.github.io/mechwarrior-2d/](https://malbot042.github.io/mechwarrior-2d/)

Versión 2D de [STEEL HORIZON](../mechwarrior) con la jugabilidad de [XENO MARINE](../alien): shooter cenital de píxeles con pantalla CRT plana. **WASD mueve, el ratón apunta y dispara.** Los modos, los chasis, las armas y las reglas son los del juego 3D.

HTML + JavaScript plano, sin dependencias ni build: abre `index.html` en el navegador (funciona también desde `file://`).

## Flujo

**Menú → hangar → misión.** En el menú eliges modo (↑↓ + Enter, 1 / 2 / 3 o clic). En el hangar configuras el mech y la misión, y con Enter despliegas. Al terminar, Enter vuelve al hangar. Todo se guarda en el navegador.

| Modo | Descripción |
|------|-------------|
| **[1] ENTRENAMIENTO** | Práctica libre: dianas fijas y móviles, un tanque, lecciones y sin muerte. |
| **[2] BATALLA 5 VS 5** | Tu escuadra contra otra: asalto, defensa, conquista o escolta de convoy. |
| **[3] ESTRATEGIA 6 VS 6** | Diriges una compañía desde el mapa táctico y puedes pilotar cualquier mech. |

## Controles

| Entrada | Acción |
|---------|--------|
| WASD | Moverse en los ejes de la pantalla: el mech va directo hacia allí (arranca y frena con más inercia cuanto más pesa) y se desliza por las paredes |
| Ratón | Apuntar el torso. Las piernas miran hacia donde caminas; si apuntas hacia atrás, el mech camina de espaldas |
| Clic izq. / J | Ametralladora (siempre) |
| Clic der. / F / K (mantener) | Cañón: dispara solo en cuanto recarga |
| Espacio / E | Andanada de misiles guiados hacia donde apuntas (persiguen al enemigo bajo la mira) |
| Flechas | Sin ratón: apuntar y disparar G1 |
| Q / Tab · R | Fijar el enemigo visible más cercano (seguimiento) · seguimiento on/off; → / ← cambian de blanco |
| Shift (mantener) | Propulsores de salto |
| V · T | Visión térmica · paleta CRT (color / ámbar / fósforo verde) |
| Rueda / + − | Zoom de cámara |
| M · Esc / P | Sonido · pausa (H hangar, M menú) |
| 1 · 2 · 3 · 4 | Batalla: seguidme · atacad mi blanco · al objetivo · libre acción |
| Z (mantener) | Batalla: eyección voluntaria |
| O · N · I | Entrenamiento: blancos armados · nueva diana · panel de lecciones |

Sólo se dispara con el torso encarado a la mira: la retícula es verde (*FUEGO*) con un enemigo debajo, cian (*LIBRE*) sin enemigo, ámbar mientras gira el torso y roja fuera de arco. Con blanco, las armas que no llegan no disparan (*LEJOS*); sin blanco, cada arma llega hasta su alcance.

**Mando:** stick izquierdo mueve, stick derecho apunta, RT ametralladora, RB cañón, LB misiles, A salto, X fijar blanco, Y seguimiento, B térmica, Start pausa y la cruceta da las órdenes de escuadra.

**Móvil** (en horizontal): mitad izquierda mueve, mitad derecha apunta y dispara G1. Botones CAÑ (mantener: cañón), MIS (misiles), SALTO, Q, V, pausa, zoom y, en estrategia, MAPA.

## Sistemas (los del juego 3D)

- **Chasis:** HALCÓN, CENTINELA, TITÁN y GOLIAT. En el hangar eliges el chasis; el armamento es el mismo para todos.
- **Armamento convencional:** todos los mechs llevan ametralladora (brazo izquierdo, botón izquierdo), cañón (brazo derecho, botón derecho) y un lanzamisiles guiados en cada torso (los dos a la vez, espacio). Cuanto más grande es el mech, más daño y alcance tienen sus armas, pero va más lento:

| Chasis | Ametralladora (cada 0,1 s) | Cañón | Misiles (por lanzador) |
|--------|----------------------------|-------|------------------------|
| HALCÓN | 0,8 · 150 m | 6 · 260 m · 1,4 s | 2 × 2,4 · 200 m · 3,5 s |
| CENTINELA | 1 · 170 m | 9 · 300 m · 1,6 s | 3 × 2,7 · 230 m · 4 s |
| TITÁN | 1,25 · 190 m | 12 · 340 m · 1,8 s (explosivo) | 4 × 3 · 260 m · 4,5 s |
| GOLIAT | 1,5 · 210 m | 16 · 380 m · 2 s (explosivo) | 5 × 3,3 · 290 m · 5 s |

  Los misiles persiguen al blanco fijado o bajo la mira (sin blanco van al punto apuntado), vuelan por encima de los edificios y explotan con daño en área. La ametralladora apenas calienta; el cañón y los cohetes sí.
- **Daño por secciones:**
  - Si cae un brazo o un torso lateral, se pierden sus armas (brazo izquierdo: ametralladora; brazo derecho: cañón; torsos: misiles).
  - Con las piernas dañadas vas más lento.
  - Si caen el torso central o las piernas, el mech queda destruido.
- **Calor:** al 100 % el reactor se apaga 4 s. El agua refrigera un 70 % más, pero frena un 40 %.
- **Salto:** el combustible dura unos 2 s y genera calor. Saltas por encima de los edificios y puedes aterrizar en las azoteas. Si caes demasiado rápido, se dañan las piernas.
- **Visibilidad:**
  - Alcance visual de 680 / 590 / 360 m según la hora; con térmica, 650 m.
  - Los edificios cortan la línea de visión.
  - Un enemigo dentro de un bosque a más de 150 m no se ve, salvo con térmica.
  - Sólo se fija lo que se ve. El radar (420 m) marca los contactos no visibles con un recuadro punteado.
- **Mapas** generados al azar:
  - DESIERTO ROJO: rocas y ruinas.
  - VALLE FLUVIAL: ríos, lagos y arboledas.
  - BOSQUE BOREAL: bosque denso con un río.
  - CIUDAD EN RUINAS: calles, plazas y edificios destructibles de 8 a 38 m.
- **Hora:** día, atardecer o noche. De noche hay focos y luz dinámica.
- **Escenario destructible:** los edificios se derrumban y los árboles caen al pasar o al recibir disparos.
- **IA con las mismas reglas que el jugador:**
  - Sólo dispara a lo que ve y busca por radar.
  - Rodea obstáculos con A*, flanquea y salta cuando se atasca.
  - No dispara si un compañero se interpone.

## Batalla 5 vs 5

| Objetivo | Victoria | Derrota |
|----------|----------|---------|
| ASALTO | capturar ALFA (sin defensores dentro) | se acaba el tiempo (6 min) |
| DEFENSA | aguantar 6 min | el enemigo captura ALFA |
| CONQUISTA | 250 puntos antes (o más al acabar los 7 min) | el enemigo llega antes |
| ESCOLTA | 2 de 3 camiones llegan a la extracción | se pierden 2 o pasan 8 min |

- Cada equipo tiene 10 refuerzos: los mechs destruidos reaparecen en su base.
- Al caer, tu piloto se eyecta en una cápsula con paracaídas.
- Gana también quien deja al otro sin refuerzos ni mechs.

## Estrategia 6 vs 6

1. **Despliegue:** la simulación está parada. Arrastra las unidades dentro de la zona o selecciónalas y haz clic derecho. Enter (o el botón COMBATE) empieza.
2. **Mapa táctico:**
   - Selección: clic o caja (Mayús añade), 1-6 una unidad y 0 todas.
   - Órdenes: clic derecho para mover en formación o atacar a un enemigo detectado, y Mayús + clic derecho para un punto de ruta. H mantiene posición y L da libre acción.
   - Espacio es la pausa táctica.
   - Enter o doble clic pilotan la unidad, y Enter vuelve al mapa.
   - Rueda para zoom, WASD o el botón central para mover la vista, C para centrar y F1 / I para la ayuda.
3. **Niebla de guerra:** sólo ves a los enemigos que alguna unidad tuya ve. Al perderlos queda un rombo con **?** en su última posición conocida.

Las tarjetas inferiores muestran blindaje, calor, orden y estado de cada unidad.

## Estructura

```
index.html      arranque (scripts clásicos)
js/core.js      utilidades, pantalla, fuente pixel, audio sintetizado, entrada (teclado, ratón, mando, táctil), CRT
js/data.js      armas, chasis, mapas, horas, objetivos, dificultad
js/world.js     generación de mapas, pintado previo, línea de visión, colisiones, A*, escenario destructible
js/mech.js      entidades, movimiento, salto, calor, armas, proyectiles, daño por secciones, efectos
js/ai.js        visibilidad e IA
js/modes.js     control del jugador, entrenamiento, reglas de batalla, órdenes de escuadra
js/strategy.js  modo estrategia
js/render.js    sprites cenitales, mundo, luz nocturna, visión térmica, HUD
js/ui.js        menú, hangar, pausa, resultado
js/main.js      bucle principal
```

> Para que la dirección de GitHub Pages funcione, Pages debe estar activado en **Settings → Pages → Deploy from a branch → rama `main`, carpeta `/ (root)`**.
