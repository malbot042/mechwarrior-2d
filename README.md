# STEEL HORIZON 2D · combate mech cenital

## ▶ [Jugar ahora: https://malbot042.github.io/mechwarrior-2d/](https://malbot042.github.io/mechwarrior-2d/)

Versión 2D de [STEEL HORIZON](../mechwarrior) con la jugabilidad de [XENO MARINE](../alien): shooter cenital de píxeles con pantalla CRT plana. **WASD mueve, el ratón apunta y dispara.** Los modos, los chasis, las armas y las reglas son los del juego 3D.

HTML + JavaScript plano, sin dependencias ni build: abre `index.html` en el navegador (funciona también desde `file://`).

## Flujo

**Menú → hangar → misión.** En el menú eliges modo (↑↓ + Enter, 1 a 4 o clic) u OPCIONES (O). En el hangar configuras el mech y la misión, y con Enter despliegas. Al terminar, Enter vuelve al hangar. Todo se guarda en el navegador.

| Modo | Descripción |
|------|-------------|
| **[1] CAMPAÑA** | Sectores encadenados, cada vez más duros, con armería entre misiones y top 10 de récords. |
| **[2] ENTRENAMIENTO** | Práctica libre: elige blancos (dianas, tanques, helicópteros o mechs y su modelo), lecciones y sin muerte. |
| **[3] BATALLA 5 VS 5** | Tu escuadra contra otra: asalto, defensa, conquista o escolta de convoy. |
| **[4] ESTRATEGIA** | Mandas un ejército de 16 unidades en grupos: los mueves por el mapa, les ordenas atacar o defender en conjunto y puedes pilotar cualquiera. |

## Controles

| Entrada | Acción |
|---------|--------|
| WASD | Moverse en los ejes de la pantalla: el mech va directo hacia allí (arranca y frena con más inercia cuanto más pesa) y se desliza por las paredes |
| Ratón | Apuntar el torso. Las piernas miran hacia donde caminas; si apuntas hacia atrás, el mech camina de espaldas |
| Clic izq. / J | Ametralladora (siempre) |
| Clic der. / F / K (mantener) | Cañón: dispara solo en cuanto recarga |
| Espacio / E | Andanada de misiles guiados hacia donde apuntas (persiguen al enemigo bajo la mira) |
| Flechas | Sin ratón: apuntar y disparar G1 |
| Q / Tab · R | Fijar/ciclar blanco visible · seguimiento on/off |
| 1 · 2 · 3 · 4 | Escuadra: seguidme · atacad mi blanco · al objetivo · libre acción |
| Shift (mantener) | Propulsores de salto |
| C | Cortina de humo (bloquea visión enemiga, recarga 18 s) |
| V · T · B · N | Visión térmica · paleta CRT · minimapa on/off · zoom del mapa táctico |
| Rueda / + − | Zoom de cámara |
| M · O · Esc / P | Sonido · opciones/teclas · pausa (H hangar, M menú, O teclas) |
| Z (mantener) | Batalla: eyección voluntaria |
| O · N · I | Entrenamiento: blancos armados · nuevo blanco (según el tipo elegido) · panel de lecciones |

Sólo se dispara con el torso encarado a la mira: la retícula es verde (*FUEGO*) con un enemigo debajo, cian (*LIBRE*) sin enemigo, ámbar mientras gira el torso y roja fuera de arco. Con blanco, las armas que no llegan no disparan (*LEJOS*); sin blanco, cada arma llega hasta su alcance.

**Mando:** stick izquierdo mueve, stick derecho apunta, RT ametralladora, RB cañón, LB misiles, A salto, X fijar blanco, Y seguimiento, B térmica, Start pausa y la cruceta da las órdenes de escuadra.

**Móvil** (en horizontal): mitad izquierda mueve, mitad derecha apunta y dispara G1. Botones CAÑ (mantener: cañón), MIS (misiles), SALTO, Q, V, pausa, zoom y, en estrategia, MAPA.

## Infantería, tanques, helicópteros y aviones

En el hangar, la fila CHASIS recorre los cuatro mechs y después los vehículos: puedes pilotar cualquiera en entrenamiento, batalla y campaña, y en estrategia la compañía lleva uno de cada.

| Unidad | Blindaje | Armas (G1 · G2 · G3) | Cómo se pilota |
|--------|----------|----------------------|----------------|
| INFANTERÍA | 40 (escuadra de 4) | fusiles · lanzacohetes | WASD mueve, el ratón apunta. Lenta, pero en el bosque no se ve a más de 150 m. Pierde soldados según recibe daño |
| TANQUE | 95 | ametralladora · cañón pesado | WASD: el casco gira y avanza hacia allí; si pides la dirección contraria, va marcha atrás. La torreta gira 360° hacia el ratón |
| HELICÓPTERO | 70 | ametralladora · cohetes · misiles guiados | Vuela a 22 m, por encima de los edificios. WASD lo desplaza en cualquier dirección y el morro sigue al ratón |
| AVIÓN | 55 | cañones · bombas · misiles aire | Vuela a 40 m y nunca se para: gira hacia donde está el ratón respecto al centro de la pantalla. W acelera, S frena, Shift postcombustión. Los cañones disparan hacia delante; las bombas caen delante del avión con daño en área. En el borde del mapa da media vuelta |

- Sólo la infantería, los tanques y los mechs capturan puntos; helicópteros y aviones no.
- Las bombas y las explosiones no dañan a lo que vuela; las balas, los cohetes y los misiles sí.
- Los vehículos no se calientan. La munición es ilimitada para todos: sólo cuenta la recarga de cada arma.
- La armería también mejora los vehículos: blindaje, cadencia de G1, daño de G2, misiles por andanada y velocidad.

## Sistemas (los del juego 3D)

- **Chasis:** HALCÓN, CENTINELA, TITÁN y GOLIAT. En el hangar eliges el chasis; el armamento es el mismo para todos.
- **Armamento convencional:** todos los mechs llevan ametralladora (brazo izquierdo, botón izquierdo), cañón (brazo derecho, botón derecho) y un lanzamisiles guiados en cada torso (los dos a la vez, espacio). Cuanto más grande es el mech, más daño y alcance tienen sus armas, pero va más lento:

| Chasis | Ametralladora (cada 0,1 s) | Cañón | Misiles (por lanzador) |
|--------|----------------------------|-------|------------------------|
| HALCÓN | 0,8 · 150 m | 6 · 260 m · 1,4 s | 2 × 2,4 · 200 m · 5 s |
| CENTINELA | 1 · 170 m | 9 · 300 m · 1,6 s | 3 × 2,7 · 230 m · 5,5 s |
| TITÁN | 1,25 · 190 m | 12 · 340 m · 1,8 s (explosivo) | 4 × 3 · 260 m · 6 s |
| GOLIAT | 1,5 · 210 m | 16 · 380 m · 2 s (explosivo) | 5 × 3,3 · 290 m · 6,5 s |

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
- **Todo el mapa en juego:** las bases no están enfrentadas por el centro (son simétricas por un giro de 180°), los objetivos se reparten por el mapa (en estrategia, conquista tiene 5 puntos: ALFA a ECHO, y para ganar hacen falta más puntos) y hay tres caminos entre las bases: los dos flancos y el centro. La IA se acerca por carriles distintos, cada bando cambia su eje de ataque cada minuto o así y en conquista cada unidad prefiere un punto distinto, así que las escaramuzas se reparten en lugar de concentrarse en el centro.
- **Hora:** día, atardecer o noche. De noche hay focos y luz dinámica.
- **Escenario destructible:** los edificios se derrumban y los árboles caen al pasar o al recibir disparos.
- **IA con las mismas reglas que el jugador:**
  - Sólo dispara a lo que ve y busca por radar.
  - Rodea obstáculos con A*, flanquea y salta cuando se atasca.
  - No dispara si un compañero se interpone.

## Campaña

Una serie de batallas en sectores: cada sector tiene mapa, hora y objetivo al azar (se ven en el hangar antes de desplegar). Con cada sector superado el enemigo apunta mejor, hace más daño, trae más mechs (hasta 7), más refuerzos y más vehículos de apoyo, y los puntos valen más. Si pierdes una misión, la campaña termina: si tu puntuación total entra en el **top 10**, escribes tus iniciales (como en XENO MARINE). Los récords se ven en el menú, alternando con los controles.

## Créditos y armería

Cada misión (batalla, estrategia o campaña) da **créditos**: por cada derribo tuyo, una parte por los de tu escuadra, y un premio por ganar (mayor en campaña). En el hangar, la fila **ARMERÍA** abre la tienda de mejoras permanentes para tu mech:

| Mejora | Efecto por nivel | Niveles |
|--------|------------------|---------|
| Blindaje reforzado | +12 % de blindaje | 3 |
| Ametralladora rápida | +12 % de cadencia | 3 |
| Cañón de alto calibre | +15 % de daño | 3 |
| Lanzadores ampliados | +1 misil por lanzador | 2 |
| Disipadores | +1,2 de disipación | 3 |
| Servomotores | +6 % de velocidad | 3 |
| Propulsores | +25 % de combustible de salto | 2 |

Se aplican a lo que pilotes en todos los modos (en estrategia, a la unidad 1).

## En el campo

- **Munición ilimitada:** ningún arma se agota; los misiles y las bombas sólo dependen de su tiempo de recarga.
- **Cajas:** los enemigos destruidos sueltan a veces una caja que dura 25 s: **reparación** (+30 % de blindaje) o **refrigerante** (calor a cero, doble disipación 8 s y armas recargadas al instante). Sólo las recoge el jugador.
- **Vehículos de apoyo:** el enemigo lleva tanques, **infantería**, **helicópteros** (rodean a su blanco), **aviones** (en difícil y en campaña; hacen pasadas de ataque) y **torretas** fijas junto a su base y los puntos que defienden. En batalla tu bando lleva un tanque, un helicóptero y dos escuadras de infantería. El apoyo que cae vuelve cada minuto y medio.
- **Respuesta a los impactos:** retroceso del cañón, casquillos, marca en la retícula al acertar (roja al destruir) y humo y chispas en las secciones muy dañadas.
- **Minimapa** del mapa entero en la esquina inferior derecha (B lo oculta), además del radar.

## Opciones

Desde el menú (O) o la pausa: volumen general y de música, intensidad del efecto CRT (0 lo quita), paleta, zoom, minimapa y **todas las teclas** reasignables (Enter sobre una acción y pulsa la nueva tecla).

## Batalla 5 vs 5

| Objetivo | Victoria | Derrota |
|----------|----------|---------|
| ASALTO | capturar ALFA (sin defensores dentro) | se acaba el tiempo (6 min) |
| DEFENSA | aguantar 6 min | el enemigo captura ALFA |
| CONQUISTA | 250 puntos antes (o más al acabar los 7 min) | el enemigo llega antes |
| ESCOLTA | 2 de 3 camiones llegan a la extracción | se pierden 2 o pasan 8 min |

- Cada equipo tiene 10 refuerzos: las unidades de línea destruidas (tu unidad y los mechs de cada escuadra) reaparecen en su base; el apoyo no gasta refuerzos.
- Al caer un mech, su piloto se eyecta en una cápsula con paracaídas.
- Gana también quien deja al otro sin refuerzos ni unidades de línea.

## Estrategia

Se juega con **la misma vista cenital que el resto de modos** (mundo, sprites, luz y niebla de guerra), con zoom, y encima las marcas de mando. El mapa es más grande (256 m más por lado) para maniobrar.

Mandas un **ejército de 16 unidades** organizado en grupos, contra 6 mechs enemigos, su ejército (tanques, infantería, helicópteros y, según la dificultad, aviones) y sus torretas.

| Grupo | Unidades |
|-------|----------|
| 1 MECHS | tu unidad del hangar, CENTINELA, TITÁN, HALCÓN |
| 2 BLINDADOS | 4 tanques |
| 3 INFANTERÍA | 4 escuadras |
| 4 AVIACIÓN | 2 helicópteros y 2 aviones |

1. **Despliegue:** la simulación está parada. Arrastra las unidades dentro de la zona, o selecciona y haz clic derecho para colocarlas en formación. Enter (o el botón COMBATE) empieza.
2. **Grupos:**
   - 1-9 selecciona un grupo (pulsado dos veces, centra la vista en él), Mayús + número lo añade a la selección y 0 selecciona todo el ejército.
   - Clic en una unidad selecciona su grupo entero; otro clic (o Alt + clic) deja sólo esa unidad. La caja selecciona lo que encierre y Mayús añade.
   - **G + número** crea un grupo con la selección (las unidades salen de su grupo anterior). Así formas grupos mixtos, por ejemplo tanques con infantería.
3. **Órdenes en conjunto:**
   - **Clic derecho:** mover en formación (blindados delante, infantería en medio, aviación detrás). Sobre un enemigo detectado, todos lo atacan. Mayús + clic derecho añade un punto de ruta.
   - **Q + clic (ATACAR):** el grupo avanza hacia la zona combatiendo todo lo que encuentra y, al llegar, se queda defendiéndola.
   - **E + clic (DEFENDER):** el grupo toma posiciones alrededor del punto y sale a combatir a quien entre en un radio de 200 m, para volver luego a su puesto.
   - **H** mantener posición (disparan sin moverse) y **L** libre acción.
   - Un grupo en marcha va a la velocidad de su unidad de tierra más lenta, para llegar junto. Los refuerzos que despliegan se unen a la orden de su grupo.
4. **Mover el campo de batalla:** arrastra con el botón derecho (un clic sin arrastrar es una orden), lleva el ratón a los bordes, usa WASD o el botón central, o haz clic en el **minimapa** (clic derecho en el minimapa ordena ir allí). Rueda para zoom y C para centrar en la selección.
5. **Mapa táctico:** espacio es la pausa táctica; Enter o doble clic pilotan la unidad, y Enter vuelve al mapa; F1 / I muestra la ayuda.
6. **Niebla de guerra:** sólo ves a los enemigos que alguna unidad tuya ve. Al perderlos queda un rombo con **?** en su última posición conocida.

Las tarjetas inferiores muestran cada grupo: unidades vivas, salud media y orden dominante. En el mapa, las unidades seleccionadas llevan esquinas verdes, su número de grupo y su salud; con poco zoom se marca la letra de su tipo (L/M/P/A mechs, T tanque, H helicóptero, V avión, I infantería). Al pilotar, el panel lateral resume el estado de los grupos.

## Estructura

```
index.html      arranque (scripts clásicos)
js/core.js      utilidades, pantalla, fuente pixel, audio sintetizado, entrada (teclado, ratón, mando, táctil), CRT
js/data.js      armas, chasis, vehículos, mapas, horas, objetivos, dificultad
js/world.js     generación de mapas, pintado previo, línea de visión, colisiones, A*, escenario destructible
js/mech.js      entidades (mechs y vehículos), movimiento, vuelo, salto, calor, armas, bombas, daño por secciones, efectos
js/ai.js        visibilidad e IA (también de helicópteros y aviones)
js/modes.js     control del jugador, entrenamiento, reglas de batalla, órdenes de escuadra
js/strategy.js  modo estrategia
js/render.js    sprites cenitales, mundo, luz nocturna, visión térmica, HUD
js/ui.js        menú, hangar, pausa, resultado
js/meta.js      créditos y armería, campaña y récords, opciones y teclas
js/main.js      bucle principal
```

> Para que la dirección de GitHub Pages funcione, Pages debe estar activado en **Settings → Pages → Deploy from a branch → rama `main`, carpeta `/ (root)`**.

## Pruebas

Parámetros de URL para arrancar directamente (útiles para depurar o sacar capturas con un navegador sin interfaz):

```
index.html?demo=battle&obj=0&map=3&time=0     # batalla (obj 0-3, map 0-3, time 0-2, diff 0-2)
index.html?demo=strat&combat=1&pilot=5        # estrategia, ya en combate y pilotando la unidad 5
index.html?demo=battle&ch=plane               # pilotando un vehículo (ch: halcon … goliat, inf, tank, heli, plane; se guarda en el hangar)
index.html?demo=battle&warp=1800              # simula 30 s antes de mostrar
index.html?screen=hangar&mode=camp            # también armory y options
```
