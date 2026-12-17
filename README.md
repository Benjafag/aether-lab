# AETHER — Laboratorio de Física Visual

Aplicación web interactiva de simulaciones físicas en tiempo real construida con **React**, **Vite**, **TypeScript** y **KaTeX**, con estética de laboratorio oscuro y neón científico.

## Simulaciones incluidas

1. **Fluidos de Navier-Stokes** — Solver incompresible 2D (`260 × 156`) con confinamiento de vorticidad, viscosidad, paletas de tinta (`Neón`, `Plasma`, `Aurora`), modo libre, túnel de viento (vórtices de von Kármán), chorros enfrentados y campo vectorial opcional.
2. **Efecto Doppler y Cono de Mach** — Propagación de ondas con corrimiento azul/rojo, trayectorias lineal, orbital y manual, cono de Mach en régimen supersónico (`Mach ≥ 1`), observador móvil arrastrable y audio Doppler opcional (Web Audio API).
3. **Gravedad y Espacio-Tiempo (N-Cuerpos)** — Integración simpléctica Velocity Verlet, malla deformable de espacio-tiempo, lanzamiento de cuerpos con predicción de trayectoria y presets (`Sistema Solar`, `3 Cuerpos ∞`, `Estrella Binaria`, `Colisión`).
4. **Péndulo Doble y Teoría del Caos** — Integración Runge-Kutta de 4.º orden (RK4) de las ecuaciones de Euler-Lagrange con hasta 12 péndulos paralelos (efecto mariposa) y telemetría de divergencia angular y energía mecánica.
5. **Interferencia y Doble Rendija** — Solver FDTD 2D de la ecuación de onda con capa absorbente en los bordes, modos `2 Rendijas`, `1 Rendija` y `2 Fuentes`, y pantalla detectora de intensidad `I(y)` en vivo.
6. **Campos Electromagnéticos** — Cargas `+q` y `−q` arrastrables, líneas de campo eléctrico integradas por RK2, partículas de prueba animadas, grilla vectorial y presets (`Dipolo`, `Cuadrupolo`, `Repulsión`, `Capacitor`).
7. **Atractor de Lorenz 3D** — Proyección 3D interactiva con cámara orbital (arrastrar para rotar), integración RK4 de hasta 5 trayectorias paralelas y parámetros `σ`, `ρ` y `β` ajustables.

## Controles generales

- **Teoría en LaTeX:** cada experimento incluye tarjeta expandible (**Ver teoría detallada**) con desglose de variables, ecuaciones complementarias, qué observar y contexto histórico.
- **Pan & Zoom:** mové el plano con el botón de mano, `Espacio + arrastrar` o clic central; acercá/alejá con la rueda del mouse o los botones `−` / `+` (`50%` a `250%` dentro de un plano expandido sin bordes negros).
- **Modo pantalla completa automático:** tras 3 segundos de inactividad se ocultan los paneles (dejando solo la telemetría, y la teoría si está expandida).

## Desarrollo local

```bash
npm install
npm run dev
```

## Build de producción

```bash
npm run build
npm run preview
```
