# ASEDIO INTEGRAL — La batalla de las antiderivadas

Juego web para la **ACA de Cálculo Integral**. De dos a cuatro escuadrones compiten por derribar la flota del
Guardián, pero cada disparo se calcula: **la trayectoria del cohete es la antiderivada de la función
que escribe el jugador**. La altura alcanzada en `x` es el área acumulada bajo `f`:

```
F(x) = ∫₀ˣ f(t) dt   →   el cohete vuela sobre la curva F(x)
```

Para impactar una nave en `(x, y)` hay que elegir una `f(x)` tal que `F(x) = y`. El juego calcula la
antiderivada exacta, dibuja el campo de batalla, la trayectoria, las explosiones y una mini-gráfica
donde se ve crecer el área.

- **Archivo principal:** `index.html` (carpeta `asedio-integral`).
- **Modos:** 2 jugadores, **4 jugadores** (mismo teclado) o jugador vs CPU.
- **Vista 3D/2D:** campo de batalla en perspectiva 3D con cámara inclinada; se alterna con el botón
  **Vista: 3D** sin cambiar las reglas ni las coordenadas matemáticas.
- **Duración:** 4–8 minutos por partida.
- **Sin instalación, sin internet, sin librerías externas.**

---

## 1. Archivos

```
asedio-integral/
├── index.html      Estructura, textos y pantallas
├── style.css       Interfaz HUD, panel de disparo y responsive
├── js/core.js      Motor matemático, generación de flota, sonido
├── js/render.js    Canvas: cámara 2D/3D, naves, trayectoria, efectos
├── js/game.js      Turnos, economía, validación, CPU y registro
├── SUBIR_A_GITHUB.md  Guía paso a paso para publicar el juego
└── README.md       Esta guía
```

## 2. Cómo ejecutarlo

1. Descarga la carpeta completa `asedio-integral` (no muevas los archivos de `js/`).
2. Abre `index.html` con Chrome, Edge o Firefox.
3. Pulsa **Jugar 4 jugadores**, **Jugar 2 jugadores** o **Jugar vs CPU**.

## 3. Cómo publicarlo para el enlace de Anexos

### Opción A — GitHub Pages (recomendada)

1. Crea un repositorio público, por ejemplo `asedio-integral`.
2. Sube **todo el contenido** de la carpeta (index.html en la raíz, style.css y la carpeta js).
3. Ve a **Settings → Pages → Deploy from a branch → main / (root)** y guarda.
4. El enlace será `https://TU-USUARIO.github.io/asedio-integral/`.

> Guía detallada con comandos, GitHub Desktop y solución de errores: **`SUBIR_A_GITHUB.md`**.

### Opción B — Netlify Drop

1. Entra a <https://app.netlify.com/drop>.
2. Arrastra la carpeta `asedio-integral`.
3. Copia el enlace generado.

> Abre el enlace en una ventana de incógnito antes de entregarlo.

---

## 4. Narrativa

Año 1711. El **Guardián del Teorema** encerró Integralia en un bucle de áreas infinitas. Dos
escuadrones de cartógrafos deben romper el asedio derribando su flota. Cada disparo abre una
integral: la altura del cohete es el **área acumulada** bajo la función elegida.

**Roles sugeridos para el equipo de 4:** narrador (historia), operador del teclado, analista de
puntajes y moderador de turnos. En el video pueden rotarse el control.

---

## 5. Reglas y sistema de puntaje

### Economía de energía

| Acción | Efecto |
|---|---|
| Energía inicial por escuadrón | **8.000 ⚡** |
| Disparo con técnica constante | −1.200 ⚡ |
| Disparo con técnica lineal | −2.000 ⚡ |
| Disparo con técnica inversa (`a/x`) | −2.400 ⚡ |
| Disparo con técnica raíz (`a√x`) | −2.600 ⚡ |
| Disparo con técnica cuadrática | −3.000 ⚡ |
| Disparo con técnica cúbica | −3.800 ⚡ |
| Impacto | **+2.200 ⚡** |
| Impacto perfecto (muy preciso) | **+600 ⚡** extra |
| Quiebra al iniciar turno (menos de 1.200 ⚡) | Eliminado |

El puntaje del marcador son los **impactos**. La energía es el recurso que limita los disparos:
fallar cuesta, impactar recupera. Las técnicas caras permiten trayectorias más curvas, pero si se
fallan dejan al equipo cerca de la quiebra.

### Turnos

- En 2 jugadores: Azul → Magenta y sube la ronda.
- En **4 jugadores**: Azul → Magenta → Verde → Ámbar; al volver al Azul sube la ronda. Los cuatro
  comparten el teclado y juegan por turnos.
- En cada turno: **elige técnica → escribe f(x) → lanza**.
- La técnica debe coincidir con el **tipo** de la función. Si escribes una cuadrática con la técnica
  lineal, el juego lo rechaza y explica por qué.
- No hay límite de tiempo: se prioriza pensar la integral.

### Condiciones de victoria / derrota

- **Victoria por flota:** cuando caen las **6 naves**, gana quien tenga más impactos. Si hay empate,
  gana quien conserve más energía.
- **Eliminación por quiebra:** si al comenzar su turno un equipo tiene menos de **1.200 ⚡**, queda
  fuera y la partida continúa entre los que sigan en pie. En 2 jugadores gana el rival; en 4 jugadores
  gana el último escuadrón que conserve energía.
- **Empate:** mismos impactos y misma energía entre los líderes, o todos los equipos eliminados con el
  mismo marcador.

### Asistencia (modo aprendizaje / desafío)

- **Asistencia ON** (por defecto): muestra la trayectoria fantasma de `F(x)`, el valor `F(x)` sobre el
  objetivo seleccionado y el área acumulada en la mini-gráfica.
- **Asistencia OFF**: solo se muestra la fórmula de `F(x)`. El jugador debe evaluar mentalmente
  `F(x_objetivo)` y decidir si el disparo sirve. Ideal para el modo experto o para el video.

---

## 6. Contenido matemático y sintaxis

El motor reconoce polinomios hasta grado 3, `1/x` y `√x`, y calcula la antiderivada exacta:

| Escribes | Tipo detectado | Antiderivada F(x) |
|---|---|---|
| `3` | constante | `3x` |
| `2x + 1` | lineal | `x² + x` |
| `x/2` | lineal | `x²/4` |
| `x^2 - 2x + 3` | cuadrática | `x³/3 − x² + 3x` |
| `x^3` | cúbica | `x⁴/4` |
| `2/x` | inversa | `2·ln|x|` |
| `sqrt(x)` | raíz | `(2/3)x^(3/2)` |

Sintaxis admitida: `+ - * / ^ ( )`, la variable `x`, `sqrt(x)` y coeficientes decimales (`0.5x`).
La constante de integración no se muestra porque se usa la integral acumulada desde 0 (`F(0)=0`).

### Estrategia (ejemplo para explicar en el video)

La nave está en **(4, 8)**. Opciones:

- `f(x) = x` → `F(x) = x²/2` → `F(4) = 8` ✅ (técnica lineal, cuesta 2.000)
- `f(x) = 2` → `F(x) = 2x` → `F(4) = 8` ✅ (técnica constante, cuesta 1.200)
- `f(x) = x/2` → `F(x) = x²/4` → `F(4) = 4` ❌ (pasa 4 unidades abajo)

La segunda opción es más barata: **la misma área se puede conseguir con distintas funciones**. Esa
discusión es excelente para el análisis de resultados.

---

## 7. Cómo se relaciona con la rúbrica ACA

| Criterio | Cómo lo cumple el juego |
|---|---|
| **Diseño, narrativa y mecánicas (1.5)** | Historia del asedio, rol de cartógrafo, hasta cuatro escuadrones, reglas, economía clara y meta explícita. |
| **Aplicación de temas (1.0)** | Cada disparo exige escribir una función y comprender su antiderivada; el impacto depende del área acumulada. Se trabajan reglas de integración, integral definida y TFC. |
| **Análisis de resultados (0.5)** | El registro CSV guarda ronda, equipo, técnica, `f(x)`, `F(x)`, costo, resultado, objetivo y energía. Permite analizar decisiones (técnica barata vs. cara, precisión vs. riesgo). |
| **Sustentación (1.5)** | Partida corta y demostrable en vivo; el panel muestra `f(x)` y `F(x)` en todo momento; la asistencia permite explicar el área. |
| **Estructura y normas (0.5)** | Esta guía resume reglas, puntaje y análisis para transcribirlos al documento en APA 7. |

> Penalizaciones de la guía: video entre **3 y 5 minutos**, todos los integrantes en cámara, sin leer
> el documento, entrega en Word/PDF con APA 7 y **el mismo archivo** subido por todo el equipo.

---

## 8. Guion sugerido para el video (3–5 minutos)

| Tiempo | Quién | Qué mostrar |
|---|---|---|
| 0:00–0:25 | Integrante 1 | Saludo y narrativa: Integralia, el Guardián y el rol de los escuadrones. |
| 0:25–1:00 | Integrante 2 | Reglas en pantalla: 8.000 ⚡, costos, impacto +2.200, quiebra y victoria. Abre **?**. |
| 1:00–2:10 | Integrante 3 | Turno 1: elige **Lineal**, escribe `x`, muestra la trayectoria fantasma, el `F(x)=x²/2` y el impacto en `(4,8)`. Explica que la altura es el área. |
| 2:10–3:20 | Integrante 4 | Turno 2: busca otra nave, prueba una técnica distinta y muestra un error de validación (tipo equivocado) y un fallo o impacto. Comenta el costo en energía. |
| 3:20–4:15 | Todos | Pantalla final: impactos, precisión, energía y ganador. Descarguen el CSV y expliquen una decisión con los datos. |
| 4:15–4:40 | Integrante 1 | Conclusión: qué aprendió el equipo sobre antiderivadas, área acumulada y TFC. Muestren el enlace o un QR. |

**Consejos de grabación:** usen **Asistencia ON** para que se vea la curva y el área; seleccionen una
nave en el radar para que el panel muestre `F(x_objetivo)`; prueben antes una partida completa para
elegir una buena corrida. Mantengan las caras visibles y no lean el documento.

---

## 9. Estructura del documento (según la guía)

1. **Portada** (formato institucional).
2. **Tabla de contenido.**
3. **Resumen y Abstract** (español e inglés).
4. **Introducción**: justificación del ABJ y de un juego de trayectorias para Cálculo Integral.
5. **Objetivos**.
6. **Marco teórico**: derivada, antiderivada, integral definida, Teorema Fundamental del Cálculo, ABJ.
7. **Metodología (el juego)**: narrativa, reglas, economía, puntaje, condiciones de victoria y modos.
8. **Desarrollo / Análisis de resultados**: capturas del juego + lectura del CSV. Ejemplos de análisis:
   - “El Escuadrón Azul eligió la técnica constante (1.200 ⚡) en vez de la lineal (2.000 ⚡) para el
     mismo impacto: ahorró 800 ⚡ y conservó ventaja para el desempate.”
   - “La técnica cúbica (3.800 ⚡) produjo una trayectoria más curva, pero un fallo dejó al equipo a
     una jugada de la quiebra.”
   - “La precisión del 100 % en los impactos no garantiza la victoria: la energía restante definió
     el empate en impactos.”
9. **Conclusiones**: relación entre el área acumulada, la elección de la antiderivada y la toma de
   decisiones bajo restricciones.
10. **Referencias APA 7.**
11. **Anexos**: enlace al juego + enlace al video.

### Objetivos de ejemplo

- **General:** diseñar e implementar un juego digital con intencionalidad pedagógica que fortalezca
  la comprensión de la antiderivada, la integral definida y el Teorema Fundamental del Cálculo.
- **Específico 1:** representar la relación área-altura mediante una trayectoria generada por
  `F(x)=∫₀ˣ f(t)dt` dentro de una mecánica de combate por turnos.
- **Específico 2:** implementar un prototipo web funcional, accesible por enlace, con validación
  algebraica y retroalimentación inmediata.
- **Específico 3:** analizar las métricas de una partida (impactos, precisión, energía y decisiones
  de técnica) para vincular los hallazgos matemáticos con la estrategia de juego.

### Referencias de apoyo (verifica la edición consultada)

- Stewart, J. (2018). *Cálculo de una variable: trascendentes tempranas* (8.ª ed.). Cengage Learning.
- Larson, R., & Edwards, B. (2016). *Cálculo* (10.ª ed.). Cengage Learning.
- Gee, J. P. (2007). *What video games have to teach us about learning and literacy* (2.ª ed.). Palgrave Macmillan.

---

## 10. Análisis de resultados con el CSV

Al terminar, pulsa **Descargar registro (CSV)**. Columnas:

`Ronda · Equipo · Técnica · f(x) · F(x) · Costo · Resultado · Objetivo · Energía restante`

Sugerencias para el apartado de análisis:

- Comparar el costo de la técnica usada con la energía recuperada por impacto.
- Identificar disparos con “IMPACTO PERFECTO” y explicar por qué la trayectoria pasó exactamente
  por el centro de la nave.
- Relacionar los fallos con errores de antiderivada (por ejemplo, olvidar dividir entre `n+1`).
- Discutir si conviene arriesgar una técnica cara o asegurar un impacto barato.
- Usar la columna `F(x)` como evidencia del procedimiento matemático realizado por el equipo.

---

## 11. Personalización rápida

- **Energía, recompensas y número de naves:** constantes al inicio de `js/core.js`
  (`INITIAL_ENERGY`, `HIT_REWARD`, `PERFECT_BONUS`, `MIN_COST`, `TARGET_COUNT`).
- **Técnicas, costos y ejemplos:** arreglo `TECHS` en `js/core.js`.
- **Flota y coordenadas de las naves:** `SOLUTION_POOL`, `TARGET_KINDS` y `generateTargets()`.
- **Velocidad del cohete:** `ROCKET_SPEED`.
- **Reglas y textos:** `index.html` (intro y ayuda) y `js/game.js` (mensajes).
- Si agregas tipos de función, actualiza también `parseTerm`, `detectType`, `ALLOWED_POWERS` y los
  ejemplos de la técnica. Prueba siempre en el navegador con F12 abierto.

---

## 12. Pruebas realizadas

- Partida completa de 2 y de 4 jugadores hasta la pantalla final.
- Eliminación de un escuadrón en 4 jugadores sin detener la partida.
- Turno de la CPU y resolución de su disparo.
- Validación de tipos (por ejemplo, cuadrática con técnica lineal) y energía insuficiente.
- Generación de flota 40 veces: siempre 6 naves, sin coordenadas duplicadas.
- Vista 3D y 2D: proyección, disparos, cambio de cámara y etiquetas sin errores.
- Diseño responsive en 1440×900 y 390×844, sin desbordamiento horizontal.
- Consola del navegador sin errores.
