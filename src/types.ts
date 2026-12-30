export type SimulationId =
  | 'navier-stokes'
  | 'doppler'
  | 'gravity'
  | 'double-pendulum'
  | 'double-slit'
  | 'electromagnetism'
  | 'lorenz'
  | 'water'

export interface TheoryTerm {
  symbol: string
  meaning: string
}

export interface TheoryExtraEquation {
  label: string
  latex: string
}

export interface SimulationTheory {
  terms: TheoryTerm[]
  extraEquations: TheoryExtraEquation[]
  keyPhenomena: { title: string; detail: string }[]
  historicalNote: string
}

export interface SimulationMeta {
  id: SimulationId
  title: string
  shortTitle: string
  subtitle: string
  accent: string
  accentGlow: string
  equation: string
  equationLabel: string
  description: string
  hint: string
  theory: SimulationTheory
}

export const SIMULATIONS: SimulationMeta[] = [
  {
    id: 'navier-stokes',
    title: 'Fluidos de Navier-Stokes',
    shortTitle: 'Navier-Stokes',
    subtitle: 'Dinámica de fluidos incompresibles en tiempo real',
    accent: '#38bdf8',
    accentGlow: 'rgba(56, 189, 248, 0.2)',
    equation:
      '\\rho \\left(\\frac{\\partial \\mathbf{u}}{\\partial t} + (\\mathbf{u} \\cdot \\nabla)\\mathbf{u}\\right) = -\\nabla p + \\mu \\nabla^2 \\mathbf{u} + \\mathbf{f}',
    equationLabel: 'Ecuación de momento de Navier-Stokes',
    description:
      'Es esencialmente la segunda ley de Newton (F = ma) aplicada a un medio continuo fluido. Equilibra la inercia del movimiento con los gradientes de presión, el rozamiento interno (viscosidad) y las fuerzas externas.',
    hint: 'Arrastrá el cursor para inyectar tinta y crear vórtices. Doble clic para generar un pulso.',
    theory: {
      terms: [
        { symbol: '\\rho', meaning: 'Densidad del fluido (constante en flujo incompresible).' },
        { symbol: '\\mathbf{u}(\\mathbf{x}, t)', meaning: 'Campo vectorial de velocidad en cada punto.' },
        { symbol: '(\\mathbf{u}\\cdot\\nabla)\\mathbf{u}', meaning: 'Advección no lineal: el fluido se transporta a sí mismo y genera turbulencia.' },
        { symbol: '-\\nabla p', meaning: 'Gradiente de presión: empuja el fluido desde zonas de alta hacia baja presión.' },
        { symbol: '\\mu \\nabla^2 \\mathbf{u}', meaning: 'Difusión viscosa: amortigua diferencias bruscas de velocidad.' },
      ],
      extraEquations: [
        {
          label: 'Condición de incompresibilidad (conservación de masa)',
          latex: '\\nabla \\cdot \\mathbf{u} = 0',
        },
        {
          label: 'Número de Reynolds (flujo laminar vs. turbulento)',
          latex: '\\mathrm{Re} = \\frac{\\rho u L}{\\mu} = \\frac{u L}{\\nu}',
        },
      ],
      keyPhenomena: [
        {
          title: 'Calle de vórtices de von Kármán',
          detail:
            'En el modo "Túnel", el flujo se separa detrás del obstáculo circular y desprende remolinos alternados de signo opuesto.',
        },
        {
          title: 'Vorticidad y viscosidad',
          detail:
            'Subir la vorticidad amplifica la rotación local (ω = ∇ × u); subir la viscosidad ν frena los remolinos y vuelve el flujo más laminar.',
        },
        {
          title: 'Método de proyección',
          detail:
            'En cada paso temporal, el solver calcula la presión p para eliminar la divergencia y garantizar que el fluido ni se comprima ni desaparezca.',
        },
      ],
      historicalNote:
        'Formuladas por Claude-Louis Navier (1822) y George Gabriel Stokes (1845). Demostrar si siempre existen soluciones suaves en 3D sigue siendo uno de los 7 Problemas del Milenio (con un premio de 1 millón de dólares).',
    },
  },
  {
    id: 'doppler',
    title: 'Efecto Doppler y Cono de Mach',
    shortTitle: 'Doppler',
    subtitle: 'Propagación de ondas y régimen supersónico',
    accent: '#c084fc',
    accentGlow: 'rgba(192, 132, 252, 0.2)',
    equation:
      "f' = f_0 \\left(\\frac{c}{c \\mp v_s}\\right) \\qquad \\sin\\theta = \\frac{c}{v_s}",
    equationLabel: 'Corrimiento Doppler y ángulo de Mach',
    description:
      'Cuando una fuente emisora se desplaza a través de un medio, cada nuevo frente de onda nace más cerca del frente anterior en la dirección de avance y más lejos en la dirección opuesta, alterando la longitud de onda y la frecuencia percibida.',
    hint: 'Arrastrá la fuente (en modo Manual) o mové el observador verde para medir la frecuencia',
    theory: {
      terms: [
        { symbol: 'f_0,\\, f\'', meaning: 'Frecuencia emitida por la fuente y frecuencia medida por el observador.' },
        { symbol: 'c', meaning: 'Velocidad de propagación de la onda en el medio.' },
        { symbol: 'v_s', meaning: 'Componente radial de la velocidad de la fuente hacia el observador.' },
        { symbol: 'M = v_s / c', meaning: 'Número de Mach: razón entre velocidad de la fuente y la de la onda.' },
        { symbol: '\\theta', meaning: 'Semiángulo de apertura del cono de Mach cuando M > 1.' },
      ],
      extraEquations: [
        {
          label: 'Fórmula general con observador y fuente en movimiento',
          latex: "f' = f_0 \\left(\\frac{c \\pm v_o}{c \\mp v_s}\\right)",
        },
        {
          label: 'Corrimiento al rojo/azul en luz (Doppler relativista)',
          latex: "f' = f_0 \\sqrt{\\frac{1 + \\beta}{1 - \\beta}}, \\quad \\beta = \\frac{v}{c}",
        },
      ],
      keyPhenomena: [
        {
          title: 'Régimen subsónico (M < 1)',
          detail:
            'Los frentes de onda nunca se cruzan: por delante se comprimen (corrimiento al azul / tono más agudo) y por detrás se estiran (corrimiento al rojo / tono más grave).',
        },
        {
          title: 'Barrera sónica (M = 1)',
          detail:
            'La fuente viaja exactamente a la misma velocidad que sus propias ondas; todos los frentes se apilan en un muro frontal de altísima presión.',
        },
        {
          title: 'Onda de choque y Cono de Mach (M > 1)',
          detail:
            'La fuente adelanta a sus ondas. La envolvente tangente a todos los frentes forma un cono más cerrado cuanto mayor es el número de Mach (θ = arcsin(1/M)).',
        },
      ],
      historicalNote:
        'Propuesto por Christian Doppler en 1842 para explicar el color de estrellas binarias y confirmado acústicamente en 1845 con trompetistas tocando sobre un tren en movimiento. El mismo principio permitió a Edwin Hubble descubrir la expansión del universo.',
    },
  },
  {
    id: 'gravity',
    title: 'Gravedad y Espacio-Tiempo',
    shortTitle: 'Gravedad',
    subtitle: 'Dinámica orbital N-Cuerpos y curvatura gravitacional',
    accent: '#f59e0b',
    accentGlow: 'rgba(245, 158, 11, 0.2)',
    equation:
      '\\mathbf{F}_i = G \\sum_{j \\neq i} \\frac{m_i m_j}{|\\mathbf{r}_{ij}|^3}\\,\\mathbf{r}_{ij}',
    equationLabel: 'Ley de gravitación universal (N-Cuerpos)',
    description:
      'Todo par de cuerpos con masa se atrae con una fuerza inversamente proporcional al cuadrado de la distancia. Mientras el problema de 2 cuerpos tiene solución exacta (órbitas cónicas), para 3 o más cuerpos el sistema se vuelve generalmente caótico.',
    hint: 'Hacé clic y arrastrá en el espacio para lanzar un nuevo cuerpo con velocidad inicial',
    theory: {
      terms: [
        { symbol: 'G', meaning: 'Constante de gravitación universal (escala la intensidad de la atracción).' },
        { symbol: 'm_i,\\, m_j', meaning: 'Masas gravitacionales de los cuerpos que interactúan.' },
        { symbol: '\\mathbf{r}_{ij}', meaning: 'Vector posición relativo rⱼ − rᵢ entre el cuerpo i y el j.' },
        { symbol: '\\Phi(\\mathbf{r})', meaning: 'Potencial gravitacional que visualizamos como deformación de la malla.' },
      ],
      extraEquations: [
        {
          label: 'Potencial gravitacional y velocidad orbital circular',
          latex: '\\Phi(r) = -\\frac{GM}{r} \\qquad v_{\\text{orb}} = \\sqrt{\\frac{GM}{r}}',
        },
        {
          label: 'Velocidad de escape y 3.ª Ley de Kepler',
          latex: 'v_{\\text{esc}} = \\sqrt{\\frac{2GM}{r}} \\qquad T^2 = \\frac{4\\pi^2}{GM} a^3',
        },
      ],
      keyPhenomena: [
        {
          title: 'Problema de los 3 cuerpos (Figura de 8)',
          detail:
            'El escenario "3 Cuerpos" reproduce la coreografía estable descubierta por Moore (1993) y probada por Chenciner y Montgomery (2000), donde tres masas iguales se persiguen sobre la misma curva en forma de ocho.',
        },
        {
          title: 'Integración simpléctica (Velocity Verlet)',
          detail:
            'A diferencia de Euler simple, Velocity Verlet conserva la energía orbital a largo plazo evitando que los planetas caigan en espiral o escapen por error numérico.',
        },
        {
          title: 'Asistencia gravitacional (Slingshot)',
          detail:
            'Al lanzar un cuerpo pequeño cerca de una estrella binaria o planeta masivo, puede robar momento angular y salir eyectado a gran velocidad.',
        },
      ],
      historicalNote:
        'Henri Poincaré demostró en 1889 que el problema general de los 3 cuerpos no tiene solución analítica cerrada, fundando sin saberlo la teoría moderna del caos. En 1915, Einstein reinterpretó la gravedad como la curvatura geométrica del espacio-tiempo.',
    },
  },
  {
    id: 'double-pendulum',
    title: 'Péndulo Doble y Teoría del Caos',
    shortTitle: 'Caos',
    subtitle: 'Sensibilidad extrema a las condiciones iniciales',
    accent: '#f43f5e',
    accentGlow: 'rgba(244, 63, 94, 0.2)',
    equation:
      '\\frac{d}{dt}\\left(\\frac{\\partial \\mathcal{L}}{\\partial \\dot{\\theta}_i}\\right) - \\frac{\\partial \\mathcal{L}}{\\partial \\theta_i} = 0, \\quad \\mathcal{L} = T - V',
    equationLabel: 'Ecuaciones de Euler-Lagrange',
    description:
      'Aunque el péndulo doble obedece leyes 100% deterministas y conserva su energía mecánica, para energías altas exhibe caos determinista: dos estados iniciales casi indistinguibles terminan en trayectorias completamente distintas.',
    hint: 'Hacé clic en el lienzo para definir un nuevo ángulo inicial y soltar todos los péndulos',
    theory: {
      terms: [
        { symbol: '\\mathcal{L} = T - V', meaning: 'Lagrangiano del sistema: energía cinética T menos energía potencial V.' },
        { symbol: '\\theta_1,\\, \\theta_2', meaning: 'Ángulos de cada brazo respecto de la vertical.' },
        { symbol: '\\dot{\\theta}_1,\\, \\dot{\\theta}_2', meaning: 'Velocidades angulares de cada segmento.' },
        { symbol: '\\lambda', meaning: 'Exponente de Lyapunov: mide cuán rápido divergen dos trayectorias cercanas.' },
      ],
      extraEquations: [
        {
          label: 'Energía potencial gravitacional del péndulo doble',
          latex: 'V = -(m_1 + m_2) g L_1 \\cos\\theta_1 - m_2 g L_2 \\cos\\theta_2',
        },
        {
          label: 'Divergencia exponencial de condiciones iniciales (Caos)',
          latex: '|\\delta\\theta(t)| \\approx |\\delta\\theta_0|\\, e^{\\lambda t}',
        },
      ],
      keyPhenomena: [
        {
          title: 'Horizonte de predictibilidad',
          detail:
            'Con "6 péndulos", todos parten con apenas 0.01° de diferencia. Durante los primeros segundos se mueven al unísono, hasta que un giro crítico amplifica la diferencia exponencialmente.',
        },
        {
          title: 'Baja vs. alta energía',
          detail:
            'Si hacés clic cerca de la parte inferior (ángulos pequeños), el movimiento es casi periódico y predecible. Arriba de 120° domina el caos y los volteos completos.',
        },
        {
          title: 'Conservación de energía con RK4',
          detail:
            'Con amortiguamiento en 0, observá que la telemetría de Energía E se mantiene prácticamente constante gracias a la integración Runge-Kutta de 4.º orden.',
        },
      ],
      historicalNote:
        'El formalismo lagrangiano de Joseph-Louis Lagrange (1788) permite deducir las ecuaciones de sistemas acoplados sin calcular fuerzas de tensión internas. Hoy el péndulo doble es el ejemplo canónico de caos hamiltoniano.',
    },
  },
  {
    id: 'double-slit',
    title: 'Interferencia y Doble Rendija',
    shortTitle: 'Rendija',
    subtitle: 'Difracción y superposición de ondas (Experimento de Young)',
    accent: '#2dd4bf',
    accentGlow: 'rgba(45, 212, 191, 0.2)',
    equation:
      '\\frac{\\partial^2 \\psi}{\\partial t^2} = c^2 \\nabla^2 \\psi \\qquad d \\sin\\theta = m\\lambda',
    equationLabel: 'Ecuación de onda 2D y condición de máximos',
    description:
      'Según el principio de Huygens-Fresnel, cada rendija actúa como una nueva fuente coherente de ondas circulares. Al superponerse en el espacio, las diferencias de camino óptico crean zonas fijas de refuerzo (máximos) y cancelación (nodos).',
    hint: 'Hacé clic o arrastrá en el estanque para generar pulsos de onda adicionales',
    theory: {
      terms: [
        { symbol: '\\psi(x, y, t)', meaning: 'Amplitud de la onda (altura de agua, campo eléctrico o función de onda).' },
        { symbol: '\\lambda', meaning: 'Longitud de onda: distancia entre dos crestas consecutivas.' },
        { symbol: 'd', meaning: 'Distancia de separación entre los centros de las dos rendijas.' },
        { symbol: 'm \\in \\mathbb{Z}', meaning: 'Orden de interferencia (0 = máximo central, ±1, ±2... franjas laterales).' },
      ],
      extraEquations: [
        {
          label: 'Distribución de intensidad en campo lejano (Fraunhofer)',
          latex: 'I(\\theta) = I_0 \\cos^2\\!\\left(\\frac{\\pi d \\sin\\theta}{\\lambda}\\right) \\operatorname{sinc}^2\\!\\left(\\frac{\\pi a \\sin\\theta}{\\lambda}\\right)',
        },
        {
          label: 'Separación entre franjas brillantes en pantalla a distancia L',
          latex: '\\Delta y \\approx \\frac{\\lambda L}{d}',
        },
      ],
      keyPhenomena: [
        {
          title: 'Efecto de la separación d y frecuencia ω',
          detail:
            'Al aumentar la separación d entre rendijas (o subir la frecuencia, reduciendo λ), aparecen más franjas de interferencia y más juntas en la curva verde I(y).',
        },
        {
          title: 'Difracción por rendija simple',
          detail:
            'Cambiá a "1 Rendija": desaparecen las franjas rápidas de interferencia, pero la onda igual se curva al atravesar la abertura formando un pico central ancho.',
        },
        {
          title: 'Conexión con la mecánica cuántica',
          detail:
            'Incluso enviando electrones o fotones de uno en uno, el patrón estadístico acumulado sobre la pantalla reproduce exactamente la curva I(y) de la ecuación de onda.',
        },
      ],
      historicalNote:
        'Thomas Young realizó el experimento original con luz solar en 1801, demostrando su naturaleza ondulatoria. En 1927 Davisson y Germer (y luego Jönsson en 1961) lo replicaron con electrones, consolidando la dualidad onda-partícula.',
    },
  },
  {
    id: 'electromagnetism',
    title: 'Campos Electromagnéticos',
    shortTitle: 'Electro',
    subtitle: 'Líneas de campo eléctrico, potencial y partículas de prueba',
    accent: '#60a5fa',
    accentGlow: 'rgba(96, 165, 250, 0.35)',
    equation:
      '\\mathbf{E}(\\mathbf{r}) = \\frac{1}{4\\pi\\varepsilon_0} \\sum_{i} \\frac{q_i}{|\\mathbf{r} - \\mathbf{r}_i|^3}(\\mathbf{r} - \\mathbf{r}_i)',
    equationLabel: 'Principio de superposición de Coulomb',
    description:
      'Una carga eléctrica modifica el espacio circundante creando un campo vectorial E(r). Cualquier carga de prueba q₀ colocada en ese espacio experimenta una fuerza F = q₀E tangente a las líneas de campo.',
    hint: 'Arrastrá cualquier carga para moverla. Clic en vacío para agregar y clic derecho para quitar.',
    theory: {
      terms: [
        { symbol: '\\mathbf{E}(\\mathbf{r})', meaning: 'Vector campo eléctrico (fuerza por unidad de carga positiva, en N/C).' },
        { symbol: '\\varepsilon_0', meaning: 'Permitividad eléctrica del vacío (8.854 × 10⁻¹² F/m).' },
        { symbol: 'q_i', meaning: 'Magnitud y signo de cada carga fuente (+ repulsiva, − atractiva).' },
        { symbol: 'V(\\mathbf{r})', meaning: 'Potencial electrostático escalar (voltaje), cuya pendiente negativa es E.' },
      ],
      extraEquations: [
        {
          label: 'Ley de Gauss (1.ª ecuación de Maxwell)',
          latex: '\\nabla \\cdot \\mathbf{E} = \\frac{\\rho}{\\varepsilon_0} \\qquad \\oint_S \\mathbf{E}\\cdot d\\mathbf{A} = \\frac{Q_{\\text{enc}}}{\\varepsilon_0}',
        },
        {
          label: 'Relación entre campo eléctrico y potencial',
          latex: '\\mathbf{E} = -\\nabla V \\qquad \\mathbf{F} = q_0 \\mathbf{E}',
        },
      ],
      keyPhenomena: [
        {
          title: 'Dipolo vs. Cuadrupolo',
          detail:
            'En el Dipolo las líneas salen de +q y terminan en −q. En el Cuadrupolo el campo decae más rápido con la distancia (1/r⁴ en lugar de 1/r³) y crea un punto neutro en el centro.',
        },
        {
          title: 'Campo uniforme en un Capacitor',
          detail:
            'Probá el preset "Capacitor": entre las placas paralelas + y − las líneas se vuelven paralelas y casi uniformes, mientras que afuera tienden a cancelarse.',
        },
        {
          title: 'Las líneas nunca se cruzan',
          detail:
            'Porque en cada punto del espacio el campo eléctrico E(r) tiene una única dirección resultante; si se cruzaran habría dos direcciones simultáneas.',
        },
      ],
      historicalNote:
        'Michael Faraday introdujo la idea visual de "líneas de fuerza" en la década de 1830, y James Clerk Maxwell (1865) las unificó matemáticamente con el magnetismo, descubriendo que la luz es una onda electromagnética.',
    },
  },
  {
    id: 'lorenz',
    title: 'Atractor de Lorenz 3D',
    shortTitle: 'Lorenz 3D',
    subtitle: 'Caos determinista en convección atmosférica (3D interactivo)',
    accent: '#fb923c',
    accentGlow: 'rgba(251, 146, 60, 0.2)',
    equation:
      '\\dot{x} = \\sigma(y - x), \\quad \\dot{y} = x(\\rho - z) - y, \\quad \\dot{z} = xy - \\beta z',
    equationLabel: 'Sistema dinámico de Lorenz (1963)',
    description:
      'Es un modelo simplificado de convección en una capa fluida calentada desde abajo. A pesar de tener solo 3 variables y ser disipativo, sus trayectorias quedan atrapadas en un objeto fractal de dimensión ≈ 2.06 sin repetirse jamás.',
    hint: 'Arrastrá para rotar la cámara en 3D y usá la rueda del mouse para hacer zoom.',
    theory: {
      terms: [
        { symbol: 'x', meaning: 'Intensidad del flujo convectivo (velocidad de rotación del fluido).' },
        { symbol: 'y', meaning: 'Diferencia horizontal de temperatura entre corrientes ascendentes y descendentes.' },
        { symbol: 'z', meaning: 'Desviación del perfil vertical de temperatura respecto de la linealidad.' },
        { symbol: '\\sigma,\\, \\rho,\\, \\beta', meaning: 'Número de Prandtl (σ), número de Rayleigh (ρ) y factor geométrico (β).' },
      ],
      extraEquations: [
        {
          label: 'Contracción del volumen en el espacio de fases (sistema disipativo)',
          latex: '\\nabla \\cdot \\dot{\\mathbf{r}} = \\frac{\\partial \\dot{x}}{\\partial x} + \\frac{\\partial \\dot{y}}{\\partial y} + \\frac{\\partial \\dot{z}}{\\partial z} = -(\\sigma + 1 + \\beta) < 0',
        },
        {
          label: 'Puntos de equilibrio simétricos (para ρ > 1)',
          latex: 'C_{\\pm} = \\left(\\pm\\sqrt{\\beta(\\rho - 1)},\\; \\pm\\sqrt{\\beta(\\rho - 1)},\\; \\rho - 1\\right)',
        },
      ],
      keyPhenomena: [
        {
          title: 'Bifurcación en ρ ≈ 24.74',
          detail:
            'En el régimen "Convergente" (ρ=15), las trayectorias caen en espiral hacia uno de los dos puntos fijos C±. Al subir ρ a 28, ambos puntos se vuelven inestables y aparece el atractor caótico.',
        },
        {
          title: 'Atractor extraño (dimensión fractal)',
          detail:
            'Como la divergencia es negativa, el volumen de estados iniciales se contrae a cero, pero las trayectorias se estiran y pliegan formando infinitas láminas que nunca se cortan.',
        },
        {
          title: 'Trayectorias paralelas',
          detail:
            'Las 3 curvas arrancan separadas por apenas 0.04 en x. Rotá la cámara en 3D para ver cómo saltan entre un ala y la otra en instantes completamente impredecibles.',
        },
      ],
      historicalNote:
        'En 1961 el meteorólogo Edward Lorenz redondeó un número de 0.506127 a 0.506 al reiniciar una simulación climática y obtuvo un pronóstico totalmente distinto, dando origen al célebre concepto del "Efecto Mariposa".',
    },
  },
  {
    id: 'water',
    title: 'Gota y ondas en agua',
    shortTitle: 'Agua',
    subtitle: 'Ondas superficiales, refracción e iluminación especular',
    accent: '#38bdf8',
    accentGlow: 'rgba(56, 189, 248, 0.2)',
    equation:
      '\\frac{\\partial^2 h}{\\partial t^2} = c^2 \\nabla^2 h - \\gamma \\frac{\\partial h}{\\partial t}',
    equationLabel: 'Ecuación de onda superficial amortiguada',
    description:
      'Al impactar una gota sobre el agua, deforma la superficie formando un cráter y una corona que colapsan hacia el centro (rebote o jet de Worthington), irradiando anillos concéntricos. El aspecto realista surge de calcular la normal de la superficie en cada punto para simular refracción y reflejos especulares.',
    hint: 'Hacé clic o arrastrá sobre el agua para soltar gotas y trazar estelas.',
    theory: {
      terms: [
        { symbol: 'h(x,y,t)', meaning: 'Desplazamiento vertical de la superficie libre del agua.' },
        { symbol: 'c', meaning: 'Velocidad de propagación de las ondas superficiales.' },
        { symbol: '\\gamma', meaning: 'Coeficiente de amortiguación viscosa que disipa la energía.' },
        { symbol: '\\mathbf{n}', meaning: 'Vector normal a la superficie, obtenido del gradiente −∇h para calcular la luz.' },
      ],
      extraEquations: [
        {
          label: 'Dispersión de ondas capilares y gravitatorias',
          latex: '\\omega^2 = \\left(g k + \\frac{\\sigma}{\\rho} k^3\\right) \\tanh(k H)',
        },
        {
          label: 'Ley de Snell (refracción de la luz al entrar al agua)',
          latex: 'n_1 \\sin\\theta_1 = n_2 \\sin\\theta_2 \\qquad (n_{\\text{agua}} \\approx 1.333)',
        },
      ],
      keyPhenomena: [
        {
          title: 'Cráter de impacto y rebote central',
          detail:
            'Al caer una gota grande se abre primero una cavidad rodeada por un borde elevado; al cerrarse, el agua rebota hacia arriba en el centro generando una segunda tanda de ondas más finas.',
        },
        {
          title: 'Interferencia en modo Lluvia',
          detail:
            'Cuando caen varias gotas a la vez, las crestas y valles se suman linealmente (principio de superposición), creando brillos complejos donde coinciden múltiples frentes.',
        },
        {
          title: 'Reflexión en los bordes',
          detail:
            'Al cambiar los bordes de "Absorber" a "Reflejar", la superficie se comporta como un recipiente cerrado y las ondas rebotan invirtiendo su dirección.',
        },
      ],
      historicalNote:
        'Arthur Mason Worthington fue el primero en fotografiar en detalle el impacto de gotas de agua en 1876 usando chispas eléctricas de microsegundos, revelando la corona simétrica y el chorro central que hoy lleva su nombre.',
    },
  },
]
