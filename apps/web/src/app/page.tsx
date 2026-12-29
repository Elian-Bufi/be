import { AREAS_QUE_SE_CONTRATAN, AVISOS_DE_PRUEBA, importeEnPesos, PERSONAS_POR_BLOQUE, PRECIO_POR_AREA } from '@be/domain';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { AvisoDeLlegada } from '../components/aviso-de-llegada';
import { DescargaDeLaApp } from '../components/descarga-de-la-app';
import { MenuDeCuenta } from '../components/menu-de-cuenta';
import { Pie } from '../components/pie';
import { PortadaConSesion } from '../components/portada-con-sesion';
import { Astro } from '../components/presentacion/astro';
import { Lupa, Marco, Telefono } from '../components/presentacion/capturas';
import { CarruselDeTelefonos } from '../components/presentacion/carrusel-de-telefonos';
import { Carriles } from '../components/presentacion/carriles';
import { DatosDeLaLamina } from '../components/presentacion/datos-de-la-lamina';
import { LaminaDeMuestra } from '../components/presentacion/lamina-de-muestra';
import { DOCE_SEMANAS, fuerzaEstimada, numero, RANGO_DEL_PLAN, SERIES_DE_NOVIEMBRE } from '../components/presentacion/muestra';
import { MuestraEnElTiempo } from '../components/presentacion/muestra-en-el-tiempo';
import { Precios } from '../components/presentacion/precios';
import { SalidasDeLaRevision } from '../components/presentacion/salidas-de-la-revision';
import { AVISOS_DE_PRUEBA_VISIBLES } from '../lib/ambiente';
import { COPY_DESCARGA } from '../lib/descarga-de-la-app';
import { LETRAS_DE_LA_PORTADA } from '../letra/letra-de-la-portada';
import isotipo from '../marca/isotipo-96.png';
import './presentacion.css';

export const metadata: Metadata = {
  title: 'BE · El seguimiento de tus personas, en el tiempo',
  description:
    'Nutrición, Entrenamiento y Antropometría en un mismo lugar: planes, lo que la persona registra desde su app, revisiones con gráficos y los patrones entre áreas sobre las mismas fechas.',
};

/**
 * La portada pública: la página oficial de BE para profesionales, en alta gama (pedido de Dirección del 2026-12-02;
 * maqueta A aprobada, «el instrumento»), sin dejar de servir a la persona ni el acceso (el estado `PUBLIC` de B10-02 §3).
 * Bandas a todo el ancho que alternan el Azul noche de la tapa y un blanco limpio (`presentacion.css`):
 * - la portada: la esfera dentro de un cuadrante de 12 semanas (`Astro`), la promesa y los carriles de una persona de
 *   muestra (`Carriles`); debajo, la ficha de la persona cruzando el borde;
 * - 01 el día a día, 02 cómo se complementan (el instrumento de 12 semanas que se puede tocar, `MuestraEnElTiempo`, y
 *   «Patrones» de verdad), 03 las tres áreas con sus láminas (`LaminaDeMuestra`) y sus capturas, 04 la app de la persona
 *   (tres teléfonos con pantallas reales, `CarruselDeTelefonos`, y el registro diario), 05 cómo funciona, 06 los precios
 *   (`Precios`, del dominio) y 07 las preguntas frecuentes;
 * - el cierre: el llamado a sumarse, «La app para Android» (PG-06, `DescargaDeLaApp`, con su ancla `#la-app`) y la regla
 *   de 12 semanas: la página abre y cierra con el mismo instrumento.
 * Reglas de la página: en presente y como sistema terminado; ni testimonios, ni cifras de clientes, ni promesas de
 * resultados de salud; los nombres reales de las funciones y de los métodos. Lo que BE no hace (02 §14; RNF-ACC-002) sigue
 * a la vista, en las preguntas frecuentes. Las capturas y los gráficos son de personas de muestra, y lo dicen. Los avisos
 * de prueba (08 §33) salen del ambiente (UF-08).
 * Con la sesión abierta no se muestra: `PortadaConSesion` lleva a la persona a su inicio (DL-025, 2026-10-17).
 */
export default function Inicio() {
  const desde = importeEnPesos(Math.min(...AREAS_QUE_SE_CONTRATAN.map((a) => PRECIO_POR_AREA[a])));
  return (
    <div className={`pt ${LETRAS_DE_LA_PORTADA}`}>
      <PortadaConSesion>
        <header className="pt-encabezado pt-noche">
          <a className="saltar" href="#contenido">
            Saltar al contenido
          </a>
          <div className="pt-envase pt-barra">
            <Link className="pt-marca" href="/" aria-label="BE, inicio">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={isotipo.src} width={32} height={32} alt="" />
              <span aria-hidden="true">BE</span>
            </Link>
            <nav aria-label="Secciones">
              <a href="#tiempo">En el tiempo</a>
              <a href="#areas">Las áreas</a>
              <a href="#app">La app</a>
              <a href="#revisiones">Las revisiones</a>
              <a href="#precios">Precios</a>
              <a href="#preguntas">Preguntas</a>
            </nav>
            <div className="pt-acciones">
              <Link className="pt-boton pt-boton--secundario" href="/nuevo/entrar">
                Ya tengo cuenta
              </Link>
              <Link className="pt-boton pt-boton--primario" href="/nuevo/entrar/cuenta">
                Sumate al piloto
              </Link>
            </div>
            <div className="pt-ajeno pt-barra__cuenta">
              <MenuDeCuenta />
            </div>
          </div>
        </header>

        <main id="contenido">
          <section className="pt-portada pt-banda pt-noche" aria-labelledby="titulo-portada">
            <div className="pt-envase">
              <div className="pt-portada__escena">
                <Astro clase="pt-astro" arriba />
                <div className="pt-portada__cuerpo">
                  <p className="pt-antetitulo">Para nutricionistas, entrenadores y antropometristas</p>
                  <h1 id="titulo-portada">
                    El seguimiento de tus personas, <span className="pt-serif">en el tiempo.</span>
                  </h1>
                  <p className="pt-portada__lema">
                    <strong>Nutrición, Entrenamiento y Antropometría sobre las mismas fechas.</strong> Planificás, la persona registra desde su app y ves
                    cómo evoluciona semana a semana: cada revisión parte de lo que pasó.
                  </p>
                  <Suspense fallback={null}>
                    <div className="pt-ajeno">
                      <AvisoDeLlegada />
                    </div>
                  </Suspense>
                  <div className="pt-acciones">
                    <Link className="pt-boton pt-boton--primario" href="/nuevo/entrar/cuenta">
                      Sumate al piloto{' '}
                      <span className="pt-flechita" aria-hidden="true">
                        →
                      </span>
                    </Link>
                    <Link className="pt-boton pt-boton--secundario" href="/nuevo/entrar">
                      Ya tengo cuenta
                    </Link>
                  </div>
                  <p className="pt-portada__datos">
                    <span>
                      Desde {desde} pesos por mes, cada {PERSONAS_POR_BLOQUE} personas
                    </span>
                    <span>Desde el navegador de tu compu</span>
                    <span>App para Android, sin costo para la persona</span>
                  </p>
                  <p className="pt-portada__persona">
                    ¿Te acompaña un profesional? <a href="#la-app">Descargá la app para Android</a>
                  </p>
                </div>
              </div>
              <Carriles />
            </div>
          </section>

          <div className="pt-cruce">
            <div className="pt-envase">
              <Marco
                tono="azul"
                ruta="BE · Ficha de la persona · Vista general · 21 sept a 17 dic"
                detalle="Persona de muestra · 12 semanas"
                archivo="ficha-de-la-persona.webp"
                ancho={1440}
                alto={1224}
                angosta="ficha-de-la-persona-angosta.webp"
                anchoAngosta={451}
                altoAngosta={960}
                descripcion="La vista general de la ficha de Carolina R., una persona de muestra, del 21 sept al 17 dic: Nutrición, Entrenamiento y Antropometría lado a lado. En Nutrición, el objetivo de 1.950 kcal por día y la media registrada de 1.793, el reparto de los macros en dos anillos (afuera el objetivo, adentro lo registrado) y las kcal semana a semana. En Entrenamiento, 31 sesiones registradas, las series por zona del plan y las registradas, y las sesiones de cada semana. En Antropometría, tres tomas, la composición de la última sobre 63,5 kg (grasa, músculo y resto) y la composición toma a toma."
                pie={
                  <>
                    <b>La ficha de la persona.</b> Las tres áreas lado a lado: lo indicado y lo registrado, el reparto en anillos, cómo vino cada semana y la
                    próxima revisión a la vista.
                  </>
                }
              />
            </div>
          </div>

          {/* ============ 01 · El día a día (blanco) ============ */}
          <section className="pt-banda pt-seccion" aria-labelledby="titulo-dia">
            <div className="pt-envase pt-dia">
              <Cabeza numero="01" antetitulo="El día a día" id="titulo-dia" titulo="Menos tiempo juntando datos, más tiempo para decidir">
                Lo que hoy está repartido entre mensajes, planillas y archivos, en BE queda en la historia de cada persona, con su fecha.
              </Cabeza>
              <ul className="pt-comparacion">
                <Comparacion que="Las comidas" hoy="Las fotos llegan por WhatsApp, entre audios y mensajes sueltos.">
                  La persona registra desde su app, con foto, y queda en su historia con su fecha.
                </Comparacion>
                <Comparacion que="Los planes y las medidas" hoy="El plan en un PDF, las medidas en una planilla y el entrenamiento en otra aplicación.">
                  Nutrición, Entrenamiento y Antropometría en un mismo lugar, sobre las mismas fechas.
                </Comparacion>
                <Comparacion que="Las revisiones" hoy="Cada revisión se arma a mano, buscando qué pasó desde la anterior.">
                  Preparás la revisión con el período ya ordenado y sus gráficos, y se la mostrás a la persona: una presentación, un PDF y las imágenes
                  para su teléfono.
                </Comparacion>
              </ul>
            </div>
          </section>

          {/* ============ 02 · En el tiempo (Azul noche) ============ */}
          <section id="tiempo" className="pt-banda pt-noche pt-seccion" aria-labelledby="titulo-tiempo">
            <div className="pt-envase">
              <Cabeza
                numero="02"
                antetitulo="Cómo se complementan"
                id="titulo-tiempo"
                titulo={
                  <>
                    Las tres áreas, sobre <span className="pt-serif">las mismas fechas</span>
                  </>
                }
                partida
              >
                En «Patrones», los planes, las revisiones, las tomas y lo que la persona registra van sobre un mismo eje. Elegís un momento y se marca en todos
                los gráficos: ves qué cambió junto a qué.
              </Cabeza>

              <MuestraEnElTiempo />

              <div className="pt-real">
                <figure className="pt-figura">
                  <div className="pt-marco pt-marco--azul pt-real__apilado">
                    <div className="pt-marco__barra">
                      <span className="pt-puntos" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className="pt-ruta">BE · Patrones · Sentadilla trasera con barra</span>
                      <span>19 sept a 17 dic</span>
                    </div>
                    <Imagen
                      archivo="patrones-lo-que-paso.webp"
                      ancho={1314}
                      alto={92}
                      angosta="patrones-lo-que-paso-angosta.webp"
                      anchoAngosta={560}
                      altoAngosta={92}
                      descripcion="Lo que pasó en el período: la barra del plan de Entrenamiento (V2) y la del plan de Nutrición (su cuarta versión), con sus revisiones, una nota de la persona y las tomas, de 19 sept a 17 dic."
                    />
                    <Imagen
                      archivo="patrones-sentadilla.webp"
                      ancho={1314}
                      alto={580}
                      angosta="patrones-sentadilla-angosta.webp"
                      anchoAngosta={560}
                      altoAngosta={580}
                      descripcion="Tres gráficos alineados sobre las mismas fechas: la carga, las repeticiones y el RIR registrados en la última serie de la sentadilla, con la franja de lo indicado en el plan."
                    />
                  </div>
                  <figcaption>
                    <b>Así se ve en BE.</b> Patrones de una persona de muestra: arriba, las versiones de los planes, las revisiones y las tomas; abajo, la carga,
                    las repeticiones y el RIR de la sentadilla, sobre las mismas fechas y con la franja de lo indicado.
                  </figcaption>
                </figure>
                <ul className="pt-claves">
                  <Clave titulo="Lo que pasó en el período">Planes, revisiones, notas y tomas, en una sola línea.</Clave>
                  <Clave titulo="Los gráficos, alineados día por día">Las tres áreas sobre el mismo eje, con la primera o la última serie de cada sesión.</Clave>
                  <Clave titulo="Dos áreas en el mismo tiempo">Con una ventana fijada antes de mirar.</Clave>
                  <Clave titulo="La lectura es tuya">BE muestra qué coincidió y no afirma causas.</Clave>
                </ul>
              </div>
            </div>
          </section>

          {/* ============ 03 · Las tres áreas (blanco) ============ */}
          <section id="areas" className="pt-banda pt-seccion" aria-labelledby="titulo-areas">
            <div className="pt-envase">
              <Cabeza numero="03" antetitulo="Las tres áreas" id="titulo-areas" titulo="Cada especialidad, con sus herramientas" partida>
                Cada profesional trabaja en su área, sobre la misma historia de la persona. Los gráficos de esta sección están dibujados con datos de muestra,
                como los muestra BE.
              </Cabeza>

              <Capitulo
                clase="pt-de-nutricion"
                area="Nutrición"
                id="titulo-nutricion"
                titulo="Planes con opciones, como come la persona de verdad"
                funciones={[
                  ['Planes por comida', 'Cada comida con sus opciones: la persona elige una, y los rangos y totales del día se ven al costado.'],
                  ['El Recetario de BE', 'Recetas con foto, para sumar una como opción de una comida.'],
                  [
                    'El requerimiento',
                    <>
                      La calculadora con su método a la vista:{' '}
                      <span className="pt-metodo">Mifflin-St Jeor, Harris-Benedict, FAO/OMS/UNU, Katch-McArdle y Cunningham</span>.
                    </>,
                  ],
                  ['El registro con foto', 'Lo que la persona registra desde la app, junto a lo que indica el plan.'],
                  ['La semana de un vistazo', 'Cada comida del plan, día por día.'],
                ]}
              >
                <Lamina
                  numero="01"
                  titulo="Cuatro semanas de comidas"
                  detalle="Cada comida del plan, día por día, y las calorías de las opciones del plan que registró"
                  leyenda={
                    <>
                      <span>
                        <svg width="10" height="10">
                          <circle cx="5" cy="5" r="4.5" fill="var(--pt-area-n)" />
                        </svg>
                        registrada
                      </span>
                      <span>
                        <svg width="10" height="10">
                          <circle cx="5" cy="5" r="4" fill="none" stroke="var(--pt-area-n)" strokeWidth="1.5" />
                          <line x1="1.5" y1="8.5" x2="8.5" y2="1.5" stroke="var(--pt-area-n)" strokeWidth="1.5" />
                        </svg>
                        comió algo diferente
                      </span>
                      <span>
                        <svg width="10" height="10">
                          <circle cx="5" cy="5" r="1.6" fill="var(--pt-linea-fuerte)" />
                        </svg>
                        sin registro
                      </span>
                      <span>
                        <svg width="16" height="10">
                          <rect x="0" y="1" width="16" height="8" fill="var(--pt-banda)" />
                          <line x1="0" y1="1" x2="16" y2="1" stroke="var(--pt-acento)" strokeDasharray="2 3" />
                        </svg>
                        rango del plan
                      </span>
                    </>
                  }
                  grafico="nutricion"
                  resumen={`Del 2 al 29 de noviembre: cada comida del plan por día y las calorías de las opciones del plan registradas, frente al rango del plan, de ${numero(RANGO_DEL_PLAN[0])} a ${numero(RANGO_DEL_PLAN[1])} kcal.`}
                  pie="Si comió algo diferente, también lo registra, con foto: queda marcado en su día."
                  datos
                />
                <Marco
                  tono="azul"
                  ruta="BE · Nutrición · Plan · versión 1"
                  detalle="Persona de muestra"
                  archivo="nutricion-plan-por-comida.webp"
                  ancho={1156}
                  alto={632}
                  angosta="nutricion-plan-por-comida-angosta.webp"
                  anchoAngosta={700}
                  altoAngosta={470}
                  descripcion="El editor del plan de Nutrición: el almuerzo con tres opciones (arroz, pollo y lentejas), cada una con sus calorías y macros, y la opción de lentejas abierta con 200 g de lentejas cocidas y su estimación."
                  pie={
                    <>
                      <b>El plan, comida por comida.</b> El almuerzo con tres opciones, cada una con sus calorías y macros, y los gramos de cada alimento.
                    </>
                  }
                />
              </Capitulo>

              <Capitulo
                clase="pt-de-entrenamiento"
                area="Entrenamiento"
                id="titulo-entrenamiento"
                titulo="Cada serie planificada y cada serie hecha"
                funciones={[
                  ['Planes por serie', 'Carga, repeticiones y RIR, semana por semana.'],
                  ['El catálogo de BE', 'Ejercicios con imágenes y filtro por grupo muscular.'],
                  ['La sesión en curso', 'En la app, la persona registra cada serie mientras entrena.'],
                  ['La agenda', 'Cada sesión del plan en su día y cuántas registró la persona, semana por semana.'],
                  [
                    'El 1RM estimado',
                    <>
                      La mejor serie de cada semana, ejercicio por ejercicio, con <span className="pt-metodo">Epley</span>.
                    </>,
                  ],
                  ['Primera y última serie', 'Elegís qué serie de cada sesión ver en el gráfico.'],
                ]}
              >
                <Lamina
                  numero="02"
                  titulo="Sentadilla trasera con barra, serie por serie"
                  detalle="Ocho sesiones de noviembre: la carga indicada y la registrada en cada una de las cuatro series"
                  leyenda={
                    <>
                      <span>
                        <svg width="10" height="10">
                          <circle cx="5" cy="5" r="4" fill="none" stroke="var(--pt-tenue)" strokeWidth="1.5" />
                        </svg>
                        indicada
                      </span>
                      <span>
                        <svg width="10" height="10">
                          <circle cx="5" cy="5" r="3.5" fill="var(--pt-area-e)" />
                        </svg>
                        registrada
                      </span>
                      <span>
                        <svg width="22" height="10">
                          <line x1="0" y1="5" x2="22" y2="5" stroke="var(--pt-tenue)" strokeWidth="1" strokeDasharray="3 3" />
                        </svg>
                        nueva semana del plan
                      </span>
                    </>
                  }
                  grafico="series"
                  resumen="Sentadilla trasera con barra, del 2 al 26 de noviembre: la carga indicada sube de 50 a 55 kg y la registrada la acompaña; en tres series la registrada quedó 2,5 kg debajo."
                  pie={<span className="pt-num">{ultimaSesion()}</span>}
                  datos
                />
                <div className="pt-lupas">
                  <p className="pt-lupas__titulo">
                    <span>En la app de la persona</span>Mientras entrena
                  </p>
                  <Lupa
                    archivo="app-la-vez-pasada.webp"
                    ancho={680}
                    alto={640}
                    descripcion="Las series de un ejercicio en la sesión: dos de calentamiento tildadas «como el plan» y la serie 1 con 7 repeticiones y RIR 2 anotados, cada una con su tiempo; abajo, la serie actual con lo indicado: 6 a 8 repeticiones y RIR 2."
                  >
                    <b>Serie por serie, con el plan a la vista.</b> Si la hizo como estaba indicada, la tilda y queda «como el plan»; si no, anota lo que hizo. La que sigue ya trae lo indicado.
                  </Lupa>
                  <Lupa
                    archivo="app-sesion-en-curso.webp"
                    ancho={760}
                    alto={228}
                    barra
                    descripcion="La parte de abajo de la sesión en curso: el descanso, 0:05 de 2:30, y la barra con Pausar, Empezar serie 2 y Siguiente."
                  >
                    <b>La sesión en curso.</b> El descanso corre solo. Empezar la serie, pausar o pasar al siguiente ejercicio, con un toque.
                  </Lupa>
                </div>
                <Marco
                  tono="azul"
                  ruta="BE · Entrenamiento · Resumen"
                  detalle="21 sept a 17 dic"
                  archivo="entrenamiento-agenda.webp"
                  ancho={799}
                  alto={371}
                  descripcion="«La agenda, semana por semana», de una persona de muestra: trece semanas, del 21 sept al 14 dic, con cada sesión del plan en su día y su número (1 el miércoles, 2 el viernes y 3 el lunes) y, abajo, cuántas registró cada semana: 3, 3, 1, 2, 3, 3, 3, 3, 3, 1, 2, 2 y 2."
                  pie={
                    <>
                      <b>La agenda, semana por semana.</b> Cada sesión del plan en su día y cuántas registró la persona cada semana.
                    </>
                  }
                />
              </Capitulo>

              <Capitulo
                clase="pt-de-antropometria"
                area="Antropometría"
                id="titulo-antropometria"
                titulo="Cada toma con su protocolo, cada resultado con su método"
                funciones={[
                  ['La toma sobre la silueta', 'Cada sitio de medición, marcado en el cuerpo.'],
                  [
                    'La composición corporal',
                    <>
                      Por método: <span className="pt-metodo">Durnin y Womersley, Jackson y Pollock, Yuhasz-Carter</span>, la masa muscular de{' '}
                      <span className="pt-metodo">Lee</span> y las cinco masas de <span className="pt-metodo">Kerr</span>.
                    </>,
                  ],
                  ['La lámina', 'Circunferencias, pliegues y conclusiones de cada toma, para descargar como imagen.'],
                  ['La evolución', 'Cada medida, desde la primera toma y desde la anterior.'],
                ]}
              >
                <div className="pt-par">
                  <Lamina
                    numero="03"
                    titulo="La composición en cada toma"
                    detalle="Masa libre de grasa y masa grasa, en kg · Durnin y Womersley"
                    leyenda={
                      <>
                        <span>
                          <svg width="10" height="10">
                            <rect width="10" height="10" rx="2" fill="var(--pt-libre)" />
                          </svg>
                          masa libre de grasa
                        </span>
                        <span>
                          <svg width="10" height="10">
                            <rect width="10" height="10" rx="2" fill="var(--pt-grasa)" />
                          </svg>
                          masa grasa
                        </span>
                      </>
                    }
                    grafico="composicion"
                    resumen="Cuatro tomas, del 7 de septiembre al 23 de noviembre: el peso pasa de 74,2 a 72,8 kg; la masa grasa, de 14,0 a 11,8 kg, y la masa libre de grasa, de 60,2 a 61,0 kg."
                    pie="Cada resultado dice con qué método se calculó."
                    datos
                  />
                  <Marco
                    tono="blanco"
                    clase="pt-marco--lamina"
                    ruta="BE · Lámina · Circunferencias"
                    archivo="antropometria-lamina.webp"
                    ancho={490}
                    alto={872}
                    descripcion="La lámina de circunferencias de una toma de muestra: la figura del cuerpo entero con brazo relajado 27,7 cm, brazo contraído 29 cm, cintura 74,7 cm, cadera 98,1 cm, muslo 54,5 cm y pantorrilla 35,6 cm, y debajo los diámetros óseos."
                    pie={
                      <>
                        <b>La lámina de cada toma</b>, lista para descargar como imagen y compartir con la persona.
                      </>
                    }
                  />
                </div>
                <Lamina
                  numero="04"
                  titulo="La evolución de cada medida"
                  detalle="Cuatro tomas · desde la primera y desde la anterior"
                  grafico="medidas"
                  resumen="Perímetro de cintura: de 78,4 a 76,5 cm. Suma de 8 pliegues: de 96,0 a 87,0 mm. Cuatro tomas, del 7 de septiembre al 23 de noviembre."
                />
              </Capitulo>
            </div>
          </section>

          {/* ============ 04 · La app (Azul noche) ============ */}
          <section id="app" className="pt-banda pt-noche pt-seccion" aria-labelledby="titulo-app">
            <div className="pt-envase">
              <Cabeza
                numero="04"
                antetitulo="La app de la persona"
                id="titulo-app"
                titulo={
                  <>
                    Para la persona, registrar le lleva <span className="pt-serif">un toque</span>
                  </>
                }
                partida
              >
                Baja la app para Android, acepta tu invitación y registra desde el teléfono. Para ella, BE no tiene costo.
              </Cabeza>

              <p className="pt-flujo__ejemplo">
                <span>Un ejemplo, paso a paso</span>Si hizo otro ejercicio que el planificado
              </p>
              <CarruselDeTelefonos etiqueta="Si hizo otro ejercicio: tres pantallas de la app" pasos={['Ver la rutina', 'Sustituir un ejercicio', 'Elegir del catálogo']}>
                <PasoDeLaApp numero="01" titulo="Ver la rutina" texto="Los ejercicios de la sesión, lo indicado en cada serie y cuántas lleva hechas, sin salir de la sesión.">
                  <Telefono
                    archivo="app-ver-la-rutina.webp"
                    ancho={824}
                    alto={1784}
                    llena
                    descripcion="La app durante una sesión: «Día 1», con la caminata, la sentadilla trasera con barra, marcada «Ahora», y el press de banca con mancuernas; cada uno con su imagen, lo indicado en cada serie, cuántas registró y Ver técnica."
                  />
                </PasoDeLaApp>
                <PasoDeLaApp numero="02" titulo="Sustituir un ejercicio" texto="Si hizo otro, BE le propone los que trabajan el mismo músculo. Lo planificado no cambia." centro>
                  <Telefono
                    archivo="app-sustituir-ejercicio.webp"
                    ancho={824}
                    alto={1784}
                    llena
                    descripcion="«Sustituir ejercicio»: planificado, sentadilla trasera con barra. Un campo para buscar el que hizo y, debajo, los que trabajan el mismo músculo: subidas al cajón, sentadilla al cajón, sentadilla hack en máquina, hip thrust con barra y otros."
                  />
                </PasoDeLaApp>
                <PasoDeLaApp numero="03" titulo="Elegir del catálogo" texto="O lo busca por su nombre, entre los ejercicios del catálogo de BE.">
                  <Telefono
                    archivo="app-elegir-del-catalogo.webp"
                    ancho={824}
                    alto={1784}
                    llena
                    descripcion="La búsqueda «prensa» en «Sustituir ejercicio», con sus dos resultados del catálogo: prensa de piernas y gemelos en prensa."
                  />
                </PasoDeLaApp>
              </CarruselDeTelefonos>
              <p className="pt-flujo__nota">Pantallas reales de la app para Android, en una sesión de muestra.</p>

              <div className="pt-diario">
                <div className="pt-diario__texto">
                  <p className="pt-area-nombre pt-del-acento">Su registro diario</p>
                  <h3>
                    Pasos, horas de sueño y peso, <span className="pt-serif">sobre las mismas fechas</span> que todo lo demás
                  </h3>
                  <p>Lo que la persona anota en su día queda junto a sus comidas, sus sesiones y sus tomas.</p>
                </div>
                <Lamina
                  noche
                  numero="05"
                  titulo="Cuatro semanas de registro diario"
                  detalle="Del 2 al 29 de noviembre · un día por columna"
                  grafico="diario"
                  resumen="Cuatro semanas de registro diario: pasos entre 4.800 y 11.900 por día, sueño entre 5,9 y 8,2 horas y el peso en 9 días, de 73,4 a 72,8 kg."
                />
              </div>

              <dl className="pt-registros">
                <div>
                  <dt>Sus comidas, con foto</dt>
                  <dd>Ve el plan del día y registra lo que comió; si comió algo diferente, también.</dd>
                </div>
                <div>
                  <dt>Sus sesiones, serie por serie</dt>
                  <dd>Con la sesión en curso, mientras entrena.</dd>
                </div>
                <div>
                  <dt>Sus pasos, su peso y su sueño</dt>
                  <dd>En su registro diario, sobre las mismas fechas que todo lo demás.</dd>
                </div>
                <div>
                  <dt>Quién ve qué</dt>
                  <dd>Decide qué ve cada profesional y lo puede cambiar cuando quiera.</dd>
                </div>
              </dl>
              <div className="pt-recordatorio">
                <p>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L4 20.5l1.2-4.2A8.5 8.5 0 1 1 21 12Z" />
                    <path d="M9 10.5c.4 1.6 1.9 3.2 3.6 3.8" />
                  </svg>
                  <span>
                    <b>Si pasan unos días sin registros</b>, se lo recordás por WhatsApp con un enlace que abre la app.
                  </span>
                </p>
                <a className="pt-boton pt-boton--secundario" href="#la-app">
                  Descargá la app para Android
                </a>
              </div>
            </div>
          </section>

          {/* ============ 05 · Las revisiones (blanco) ============ */}
          <section id="revisiones" className="pt-banda pt-seccion" aria-labelledby="titulo-revisiones">
            <div className="pt-envase">
              <Cabeza
                numero="05"
                antetitulo="Las revisiones"
                id="titulo-revisiones"
                titulo={
                  <>
                    Tu trabajo, como lo ve <span className="pt-serif">la persona</span>
                  </>
                }
                partida
              >
                El análisis que hacés casi nunca se ve. En BE, cada revisión termina en algo que podés mostrar: la persona entiende qué cambió, por qué ajustaste y
                qué sigue.
              </Cabeza>
              <SalidasDeLaRevision />
              <ul className="pt-claves pt-claves--revisiones">
                <Clave titulo="Se ve lo que pensaste">Elegís el gráfico, señalás el tramo que importa y escribís qué ves ahí.</Clave>
                <Clave titulo="Cada ajuste, con su porqué">La persona no recibe un plan nuevo y nada más: sabe por qué cambió.</Clave>
                <Clave titulo="Partís de lo que ya está">Las comidas, las sesiones y las tomas del período llegan ordenadas, con sus fechas.</Clave>
                <Clave titulo="Se lleva algo tuyo">Un informe con tu nombre, para volver a mirar entre una consulta y la otra.</Clave>
              </ul>
            </div>
          </section>

          {/* ============ 06 · En tres pasos (blanco) ============ */}
          <section className="pt-banda pt-seccion pt-borde-arriba" aria-labelledby="titulo-pasos">
            <div className="pt-envase">
              <Cabeza numero="06" antetitulo="Cómo funciona" id="titulo-pasos" titulo="En tres pasos" partida>
                Sin instalar nada de tu lado: tu espacio está en el navegador.
              </Cabeza>
              <ol className="pt-pasos">
                <Paso numero={1} titulo="Invitás a la persona">
                  Con un enlace, un QR o un código, desde tu espacio.
                </Paso>
                <Paso numero={2} titulo="La persona registra desde su app">
                  Lo que come, cada sesión de entrenamiento, sus pasos, su peso y su sueño.
                </Paso>
                <Paso numero={3} titulo="Ves su evolución y preparás las revisiones">
                  Con la historia a la vista, área por área y en gráficos.
                </Paso>
              </ol>
            </div>
          </section>

          {/* ============ 07 · Precios (blanco) ============ */}
          <Precios />

          {/* ============ 08 · Preguntas (blanco) ============ */}
          <section id="preguntas" className="pt-banda pt-seccion pt-borde-arriba" aria-labelledby="titulo-preguntas">
            <div className="pt-envase pt-preguntas">
              <Cabeza numero="08" antetitulo="Preguntas frecuentes" id="titulo-preguntas" titulo="Lo que más nos preguntan" />
              <div>
                <Pregunta titulo="¿Qué necesito instalar?" abierta>
                  Nada: usás BE desde el navegador de tu compu. La persona baja la app para Android desde esta página.
                </Pregunta>
                <Pregunta titulo="¿Quién ve los datos de la persona?">
                  Cada profesional ve lo que la persona le autorizó: su área y, si ella quiere, el contexto de las otras. La persona decide quién ve qué y lo puede
                  cambiar desde su app.
                </Pregunta>
                <Pregunta titulo="¿Cómo invito a mis personas?">
                  Desde tu espacio, con un enlace, un QR o un código de invitación. La persona lo abre en su app, acepta y empieza a registrar.
                </Pregunta>
                <Pregunta titulo="¿Qué pasa si acompaño a más de 10 personas?">
                  El precio es por bloques de {PERSONAS_POR_BLOQUE} personas: si acompañás a más, se suma otro bloque. Por ejemplo, de 11 a 20 personas son dos
                  bloques.
                </Pregunta>
                <Pregunta titulo="¿Antropometría se paga aparte?">
                  No: va incluida en cualquier suscripción, sea de Nutrición, de Entrenamiento o de las dos.
                </Pregunta>
                <Pregunta titulo="¿BE arma los planes o diagnostica?">
                  No. BE no diagnostica ni prescribe, y no arma planes por su cuenta: cada plan lo arma un profesional. BE ordena la historia para que decidas con
                  todo a la vista.
                </Pregunta>
                <Pregunta titulo="¿Tenés un gimnasio, un club o un consultorio?">
                  Lo estamos armando para el equipo entero, en una sede o en varias. Mirá <Link href="/nuevo/instituciones">BE para instituciones</Link>.
                </Pregunta>
                <Pregunta titulo="¿Cómo me sumo como profesional?">
                  Creá tu cuenta y escribinos desde <Link href="/help">Ayuda y contacto</Link> con tu matrícula (número y jurisdicción) si sos profesional de la
                  salud, o tu formación si no, y las áreas en que trabajás.
                </Pregunta>
              </div>
            </div>
          </section>
        </main>

        {/* ============ Cierre (Azul noche) ============ */}
        <footer className="pt-banda pt-noche">
          <div className="pt-envase pt-cierre">
            <div className="pt-cierre__luz" aria-hidden="true" />
            <Astro clase="pt-cierre__astro" />
            <div className="pt-cierre__centro">
              <p className="pt-antetitulo pt-antetitulo--centro">Programa piloto 2027</p>
              <h2>
                Empezá a seguir a tus personas <span className="pt-serif">en el tiempo</span>
              </h2>
              <p>Sumate al piloto: creá tu cuenta, contanos en qué áreas trabajás y empezá a invitar a tus personas.</p>
              <div className="pt-acciones">
                <Link className="pt-boton pt-boton--primario" href="/nuevo/entrar/cuenta">
                  Sumate al piloto{' '}
                  <span className="pt-flechita" aria-hidden="true">
                    →
                  </span>
                </Link>
                <Link className="pt-boton pt-boton--secundario" href="/nuevo/entrar">
                  Ya tengo cuenta
                </Link>
              </div>
            </div>
            <div className="pt-descarga">
              <p className="pt-descarga__antes">
                <b>¿Te acompaña un profesional?</b> Bajá la app para Android y registrá desde tu teléfono lo que comés, cada sesión, tus pasos, tu peso y tu
                sueño.
              </p>
              <div className="pt-ajeno pt-descarga__real">
                <div id="la-app" className="presentacion__descarga">
                  <DescargaDeLaApp textoDelBoton={AVISOS_DE_PRUEBA_VISIBLES ? AVISOS_DE_PRUEBA.descargarLaApk : COPY_DESCARGA.bajar} />
                </div>
              </div>
            </div>
            <div className="pt-cierre__eje" aria-hidden="true">
              <div className="pt-cierre__eje-cabeza">
                <span>Una persona · 12 semanas · 84 días</span>
                <span>Datos de muestra</span>
              </div>
              <div className="pt-semanas-eje">
                {Array.from({ length: 12 }, (_, i) => (
                  <span key={i}>{String(i + 1).padStart(2, '0')}</span>
                ))}
              </div>
              <div className="pt-marcas">
                <span>7 sep</span>
                <span>5 oct</span>
                <span>2 nov</span>
                <span className="pt-hoy">30 nov</span>
              </div>
            </div>
            <div className="pt-pie">
              <span className="pt-pie__marca">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={isotipo.src} width={22} height={22} alt="" loading="lazy" decoding="async" />
                BE · Nutrición, Entrenamiento y Antropometría
              </span>
              <span>Capturas y gráficos con personas de muestra</span>
            </div>
          </div>
        </footer>
      </PortadaConSesion>
      <div className="pt-ajeno pt-pie-del-sitio">
        <Pie />
      </div>
    </div>
  );
}

/** La última sesión de la Lámina 02, con su 1RM estimado. */
function ultimaSesion() {
  const [carga, repeticiones] = SERIES_DE_NOVIEMBRE[SERIES_DE_NOVIEMBRE.length - 1]!.plan;
  const rir = DOCE_SEMANAS.rir[DOCE_SEMANAS.rir.length - 1]!;
  return `Última sesión: 4 × ${repeticiones} con ${numero(carga)} kg y RIR ${rir} · 1RM estimado (Epley) ≈ ${numero(fuerzaEstimada(carga, repeticiones, rir), 1)} kg`;
}

/** El encabezado de una sección: la regla con su número, el título y, si hay, la bajada. `partida`: la bajada al costado. */
function Cabeza({ numero, antetitulo, id, titulo, partida = false, children }: { numero: string; antetitulo: string; id: string; titulo: ReactNode; partida?: boolean; children?: ReactNode }) {
  return (
    <div className={`pt-cabeza${partida ? ' pt-cabeza--partida' : ''}`}>
      <p className="pt-regla">
        <b>{numero}</b>
        {antetitulo}
      </p>
      <h2 id={id}>{titulo}</h2>
      {children ? <p className="pt-bajada">{children}</p> : null}
    </div>
  );
}

/** Una columna de «El día a día»: cómo se hace hoy y cómo se hace con BE, del lado del trabajo del profesional. */
function Comparacion({ que, hoy, children }: { que: string; hoy: string; children: ReactNode }) {
  return (
    <li>
      <span className="pt-comparacion__n">{que}</span>
      <p className="pt-comparacion__hoy">{hoy}</p>
      <p className="pt-comparacion__be">{children}</p>
    </li>
  );
}

function Clave({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <li>
      <b>{titulo}</b>
      <span>{children}</span>
    </li>
  );
}

/** Un área de BE: su nombre, su título y sus funciones a la izquierda (fijos al bajar), y sus láminas y capturas. */
function Capitulo({
  clase,
  area,
  id,
  titulo,
  funciones,
  children,
}: {
  clase: string;
  area: string;
  id: string;
  titulo: string;
  funciones: readonly (readonly [string, ReactNode])[];
  children: ReactNode;
}) {
  return (
    <article className={`pt-capitulo ${clase}`} aria-labelledby={id}>
      <div className="pt-capitulo__texto">
        <p className="pt-area-nombre">{area}</p>
        <h3 id={id}>{titulo}</h3>
        <dl className="pt-funciones">
          {funciones.map(([nombre, que]) => (
            <div key={nombre}>
              <dt>{nombre}</dt>
              <dd>{que}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="pt-capitulo__medios">{children}</div>
    </article>
  );
}

/**
 * Una lámina: un gráfico propio con datos de muestra, numerado como en una revista, con su leyenda y, si tiene, su pie y
 * sus datos en una tabla. En una banda Azul noche (`noche`), va en una caja; en el blanco, con un filete arriba.
 */
function Lamina({
  numero,
  titulo,
  detalle,
  leyenda,
  grafico,
  resumen,
  pie,
  datos = false,
  noche = false,
}: {
  numero: string;
  titulo: string;
  detalle: string;
  leyenda?: ReactNode;
  grafico: 'nutricion' | 'series' | 'composicion' | 'medidas' | 'diario';
  resumen: string;
  pie?: ReactNode;
  datos?: boolean;
  noche?: boolean;
}) {
  const lamina = (
    <div className={`pt-lamina${noche ? ' pt-lamina--noche' : ''}`}>
      <div className="pt-lamina__cabeza">
        <p className="pt-lamina__titulo">
          <span className="pt-lamina__n">Lámina {numero}</span>
          {titulo}
          <span>{detalle}</span>
        </p>
        <span className="pt-chip">Datos de muestra</span>
      </div>
      {leyenda ? (
        <div className="pt-leyenda" aria-hidden="true">
          {leyenda}
        </div>
      ) : null}
      <LaminaDeMuestra grafico={grafico} titulo={`Lámina ${numero}: ${titulo}, con datos de muestra`} resumen={resumen} />
      {pie || datos ? (
        <div className="pt-lamina__pie">
          {pie ? <span>{pie}</span> : null}
          {datos && grafico !== 'medidas' && grafico !== 'diario' ? <DatosDeLaLamina grafico={grafico} /> : null}
        </div>
      ) : null}
    </div>
  );
  return noche ? lamina : <figure className="pt-figura">{lamina}</figure>;
}

/** Una imagen apilada dentro de un marco, con su recorte para el teléfono. */
function Imagen({
  archivo,
  ancho,
  alto,
  angosta,
  anchoAngosta,
  altoAngosta,
  descripcion,
}: {
  archivo: string;
  ancho: number;
  alto: number;
  angosta: string;
  anchoAngosta: number;
  altoAngosta: number;
  descripcion: string;
}) {
  return (
    <picture>
      <source media="(max-width: 640px)" srcSet={`/presentacion/${angosta}`} width={anchoAngosta} height={altoAngosta} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/presentacion/${archivo}`} width={ancho} height={alto} alt={descripcion} loading="lazy" decoding="async" />
    </picture>
  );
}

/** Un paso del ejemplo de la app: el teléfono y, debajo, su número, su título y qué hace. */
function PasoDeLaApp({ numero, titulo, texto, centro = false, children }: { numero: string; titulo: string; texto: string; centro?: boolean; children: ReactNode }) {
  return (
    <li className={`pt-flujo__paso${centro ? ' pt-flujo__paso--centro' : ''}`}>
      {children}
      <div className="pt-flujo__texto">
        <span className="pt-flujo__n" aria-hidden="true">
          {numero}
        </span>
        <h3>{titulo}</h3>
        <p>{texto}</p>
      </div>
    </li>
  );
}

/** Un paso de «Cómo funciona», con su número. */
function Paso({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <li className="pt-paso">
      <span className="pt-paso__n" aria-hidden="true">
        {numero}
      </span>
      <h3>{titulo}</h3>
      <p>{children}</p>
    </li>
  );
}

/** Una pregunta frecuente que se abre y se cierra sin JavaScript. */
function Pregunta({ titulo, abierta = false, children }: { titulo: string; abierta?: boolean; children: ReactNode }) {
  return (
    <details className="pt-pregunta" open={abierta}>
      <summary className="pt-pregunta__titulo">{titulo}</summary>
      <p>{children}</p>
    </details>
  );
}
