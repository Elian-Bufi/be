import type { Metadata } from 'next';
import Link from 'next/link';
import { Pie } from '../../components/pie';
import { Astro } from '../../components/presentacion/astro';
import { Lupa } from '../../components/presentacion/capturas';
import { FormularioDeInteres } from '../../components/presentacion/formulario-de-interes';
import { Cabeza, Paso, Pregunta } from '../../components/presentacion/piezas';
import { LETRAS_DE_LA_PORTADA } from '../../letra/letra-de-la-portada';
import isotipo from '../../marca/isotipo-96.png';
import '../presentacion.css';

export const metadata: Metadata = {
  title: 'Elián Bufi · Seguimiento personalizado con BE',
  description:
    'Entrenamiento, comidas organizadas y medidas en ciclos de 5 semanas, en Avellaneda y Capital. Tu plan y tus registros en la app de BE, y en cada revisión ves qué cambió.',
};

/**
 * La página del servicio de seguimiento de Elián Bufi (pedido del 21/12): la que ve la persona interesada, distinta de la
 * portada para profesionales. Es un embudo: explica el servicio y termina en «Quiero empezar», que arma un mensaje de
 * WhatsApp (`FormularioDeInteres`). Sin precio: «Consultá» (decisión de Elián del 21/12).
 * Pensada primero para el teléfono: una columna, botones al alcance del pulgar y el formulario corto.
 * Mismas reglas que la portada: en presente; ni testimonios, ni promesas de resultados de salud.
 * Las pantallas de la app son de una persona de muestra, y lo dicen. Las láminas de antropometría son de un cliente real
 * de Elián, con su permiso (21/12), recortadas sin el logo viejo del pie; no se reutilizan en otras piezas sin preguntarle.
 * El ciclo de 5 semanas es el que Elián ya publica en sus historias: Empezamos, Ajustamos, Seguimos y Resultados.
 */
export default function Seguimiento() {
  return (
    <div className={`pt pt-servicio ${LETRAS_DE_LA_PORTADA}`}>
      <header className="pt-encabezado pt-noche">
        <a className="saltar" href="#contenido">
          Saltar al contenido
        </a>
        <div className="pt-envase pt-barra">
          <Link className="pt-marca" href="/seguimiento" aria-label="Seguimiento con Elián Bufi, inicio">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={isotipo.src} width={32} height={32} alt="" />
            <span aria-hidden="true">Elián Bufi</span>
          </Link>
          <nav aria-label="Secciones">
            <a href="#ciclo">El ciclo</a>
            <a href="#app">Tu app</a>
            <a href="#revisiones">Las revisiones</a>
            <a href="#preguntas">Preguntas</a>
          </nav>
          <div className="pt-acciones">
            <a className="pt-boton pt-boton--primario" href="#empezar">
              Quiero empezar
            </a>
          </div>
        </div>
      </header>

      <main id="contenido">
        <section className="pt-portada pt-banda pt-noche" aria-labelledby="titulo-servicio">
          <div className="pt-envase">
            <div className="pt-portada__escena">
              <Astro clase="pt-astro" arriba />
              <div className="pt-portada__cuerpo">
                <p className="pt-antetitulo">Seguimiento personalizado · Avellaneda y Capital</p>
                <h1 id="titulo-servicio">
                  Entrenamiento, comidas y medidas, <span className="pt-serif">en un mismo seguimiento.</span>
                </h1>
                <p className="pt-portada__lema">
                  <strong>Te acompaño en ciclos de 5 semanas.</strong> Empezamos con una evaluación, tenés tu plan en la app y en cada revisión ves qué
                  cambió y qué ajustamos.
                </p>
                <div className="pt-acciones">
                  <a className="pt-boton pt-boton--primario" href="#empezar">
                    Quiero empezar{' '}
                    <span className="pt-flechita" aria-hidden="true">
                      →
                    </span>
                  </a>
                  <a className="pt-boton pt-boton--secundario" href="#ciclo">
                    Cómo es el ciclo
                  </a>
                </div>
                <p className="pt-portada__datos">
                  <span>Ciclos de 5 semanas</span>
                  <span>Evaluación presencial</span>
                  <span>Tu plan y tus registros en la app de BE</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ============ 01 · El ciclo (blanco) ============ */}
        <section id="ciclo" className="pt-banda pt-seccion" aria-labelledby="titulo-ciclo">
          <div className="pt-envase">
            <Cabeza
              numero="01"
              antetitulo="El ciclo"
              id="titulo-ciclo"
              titulo={
                <>
                  Cinco semanas, <span className="pt-serif">con un plan y una revisión</span>
                </>
              }
              partida
            >
              Cada número es una semana. Partimos de dónde estás hoy, medimos y ajustamos sobre lo que pasa de verdad.
            </Cabeza>
            <ol className="pt-pasos pt-pasos--cuatro">
              <Paso numero={1} titulo="Empezamos">
                En la semana 1, una evaluación presencial: tus objetivos, tus medidas (peso, perímetros y pliegues) y tu plan de entrenamiento y de comidas, cargado en tu app.
              </Paso>
              <Paso numero={2} titulo="Ajustamos">
                En la semana 2 vemos cómo te sentiste con el plan y lo que registraste, y hacemos los primeros ajustes.
              </Paso>
              <Paso numero="3–4" titulo="Seguimos">
                Registrás desde tu app lo que comés y cada sesión. Yo lo reviso y ajusto lo que haga falta.
              </Paso>
              <Paso numero={5} titulo="Resultados">
                En la semana 5, una nueva toma de medidas y la revisión del ciclo: qué cambió, qué funcionó y cómo seguimos.
              </Paso>
            </ol>
          </div>
        </section>

        {/* ============ 02 · Tu app (Azul noche) ============ */}
        <section id="app" className="pt-banda pt-noche pt-seccion" aria-labelledby="titulo-app">
          <div className="pt-envase">
            <Cabeza
              numero="02"
              antetitulo="Tu app"
              id="titulo-app"
              titulo={
                <>
                  Tu plan en el teléfono, y registrar te lleva <span className="pt-serif">un toque</span>
                </>
              }
              partida
            >
              Usás la app de BE: ves tu plan del día y registrás lo que hacés. Yo veo lo mismo que vos, con su fecha.
            </Cabeza>
            <dl className="pt-registros">
              <div>
                <dt>Tus comidas, con foto</dt>
                <dd>Ves el plan del día y registrás lo que comiste; si comiste algo diferente, también.</dd>
              </div>
              <div>
                <dt>Tus sesiones, serie por serie</dt>
                <dd>Mientras entrenás, con lo que hiciste la vez pasada a la vista.</dd>
              </div>
              <div>
                <dt>Tus pasos, tu peso y tu sueño</dt>
                <dd>En tu registro diario, sobre las mismas fechas que todo lo demás.</dd>
              </div>
              <div>
                <dt>Quién ve qué</dt>
                <dd>Decidís qué ve cada profesional y lo podés cambiar cuando quieras.</dd>
              </div>
            </dl>
            <div className="pt-lupas pt-servicio__lupas">
              <p className="pt-lupas__titulo">
                <span>En tu app</span>Mientras entrenás
              </p>
              <Lupa
                archivo="app-la-vez-pasada.webp"
                ancho={340}
                alto={232}
                descripcion="La tarjeta del ejercicio en la sesión: «La vez pasada, vie 13 nov: 125 kg × 3 · RIR 2 (como el plan)» en cada serie, y los enlaces Ver técnica y Sustituir ejercicio."
              >
                <b>La vez pasada, serie por serie.</b> Antes de cada serie ves qué hiciste la última vez.
              </Lupa>
              <Lupa
                archivo="app-sesion-en-curso.webp"
                ancho={380}
                alto={156}
                barra
                descripcion="La parte de abajo de la sesión en curso: el botón Finalizar entrenamiento y la barra con Pausar, Empezar serie 1 y Siguiente ejercicio."
              >
                <b>La sesión en curso.</b> Empezar la serie, pausar o pasar al siguiente ejercicio, con un toque.
              </Lupa>
            </div>
            <p className="pt-flujo__nota">Pantallas reales de la app, en una sesión de muestra.</p>
          </div>
        </section>

        {/* ============ 03 · Las revisiones (blanco) ============ */}
        <section id="revisiones" className="pt-banda pt-seccion" aria-labelledby="titulo-revisiones">
          <div className="pt-envase">
            <Cabeza
              numero="03"
              antetitulo="Las revisiones"
              id="titulo-revisiones"
              titulo={
                <>
                  En cada revisión, ves <span className="pt-serif">qué cambió</span>
                </>
              }
              partida
            >
              Te la muestro en una presentación y te queda en PDF y en imágenes para tu teléfono: tus medidas toma a toma, cómo vinieron tus semanas y qué
              ajustamos.
            </Cabeza>
            <ul className="pt-servicio__hojas" aria-label="Las láminas de un cliente, con cuatro tomas">
              {LAMINAS_DEL_CLIENTE.map((lamina) => (
                <li key={lamina.archivo}>
                  <figure className="pt-servicio__hoja">
                    <a href={`/servicio/${lamina.archivo}`} target="_blank" rel="noopener" aria-label={`${lamina.titulo}: abrir la lámina en grande`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/servicio/${lamina.archivo}`} width={900} height={1508} loading="lazy" decoding="async" alt={lamina.descripcion} />
                    </a>
                    <figcaption>
                      <b>{lamina.titulo}</b>, {lamina.pie}
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
            <p className="pt-servicio__nota">
              Láminas reales de un cliente, compartidas con su permiso.<span className="pt-servicio__deslizar"> Deslizá para ver las otras; tocá una para verla en grande.</span>
            </p>
            <div className="pt-servicio__toma">
              <figure className="pt-servicio__video">
                <video
                  src="/servicio/evaluacion.mp4"
                  poster="/servicio/evaluacion.webp"
                  width={540}
                  height={960}
                  controls
                  muted
                  loop
                  playsInline
                  preload="none"
                  aria-describedby="video-de-la-toma"
                />
              </figure>
              <div className="pt-servicio__toma-texto">
                <p className="pt-servicio__toma-antetitulo">Así es una toma</p>
                <h3>
                  En persona, <span className="pt-serif">con cinta y plicómetro</span>
                </h3>
                <p id="video-de-la-toma">
                  Peso, perímetros y pliegues, uno por uno, siempre en los mismos puntos. El video va y viene entre la primera toma de un
                  cliente y una de las últimas, pose por pose.
                </p>
                <p className="pt-servicio__nota">Un cliente real, con su permiso. Sin sonido; 40 segundos.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ============ 04 · Empezá (Azul noche) ============ */}
        <section id="empezar" className="pt-banda pt-noche pt-seccion" aria-labelledby="titulo-empezar">
          <div className="pt-envase pt-servicio__empezar">
            <Cabeza
              numero="04"
              antetitulo="Quiero empezar"
              id="titulo-empezar"
              titulo={
                <>
                  Contame de vos y <span className="pt-serif">te respondo por WhatsApp</span>
                </>
              }
            >
              Con tu zona y lo que querés lograr te paso el precio, los horarios y dónde hacemos la evaluación.
            </Cabeza>
            <FormularioDeInteres />
          </div>
        </section>

        {/* ============ 05 · Preguntas (blanco) ============ */}
        <section id="preguntas" className="pt-banda pt-seccion" aria-labelledby="titulo-preguntas">
          <div className="pt-envase pt-preguntas">
            <Cabeza numero="05" antetitulo="Preguntas frecuentes" id="titulo-preguntas" titulo="Lo que más me preguntan" />
            <div>
              <Pregunta titulo="¿Cuánto cuesta?" abierta>
                Depende de lo que necesites. Completá «Quiero empezar» y te paso el precio por WhatsApp.
              </Pregunta>
              <Pregunta titulo="¿Tengo que ir en persona?">
                La evaluación del principio y las tomas de medidas son presenciales, en Avellaneda o en Capital. El resto del seguimiento es con la app.
              </Pregunta>
              <Pregunta titulo="¿Qué necesito para usar la app?">Un teléfono Android. La app no tiene costo aparte: va incluida en el seguimiento.</Pregunta>
              <Pregunta titulo="¿Qué pasa después de las 5 semanas?">
                Si querés, seguimos con un nuevo ciclo, que parte de la revisión del anterior.
              </Pregunta>
              <Pregunta titulo="¿Quién ve mis datos?">
                Solo los profesionales que vos autorizás, y solo lo que autorizás. Lo podés cambiar desde tu app.
              </Pregunta>
              <Pregunta titulo="¿Reemplaza una consulta médica?">
                No. El seguimiento no diagnostica ni trata. Si tenés una condición de salud, contámelo en el formulario.
              </Pregunta>
            </div>
          </div>
        </section>
      </main>

      <footer className="pt-banda pt-noche">
        <div className="pt-envase pt-cierre pt-servicio__cierre">
          <div className="pt-cierre__luz" aria-hidden="true" />
          <div className="pt-cierre__centro">
            <p className="pt-antetitulo pt-antetitulo--centro">Avellaneda y Capital</p>
            <h2>
              Tu próximo ciclo <span className="pt-serif">empieza con una evaluación</span>
            </h2>
            <div className="pt-acciones">
              <a className="pt-boton pt-boton--primario" href="#empezar">
                Quiero empezar{' '}
                <span className="pt-flechita" aria-hidden="true">
                  →
                </span>
              </a>
            </div>
          </div>
          <div className="pt-pie">
            <span className="pt-pie__marca">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={isotipo.src} width={22} height={22} alt="" loading="lazy" decoding="async" />
              Elián Bufi · con BE
            </span>
            <span>App con una persona de muestra · láminas de un cliente, con su permiso</span>
          </div>
        </div>
      </footer>
      <div className="pt-ajeno pt-pie-del-sitio">
        <Pie />
      </div>
    </div>
  );
}

/** Las láminas de un cliente real de Elián (Azul noche, como la página), con su permiso; recortadas sin el logo del pie. */
const LAMINAS_DEL_CLIENTE = [
  {
    archivo: 'evolucion.webp',
    titulo: 'Evolución',
    pie: 'lo principal en una sola lámina.',
    descripcion:
      'Lámina de evolución de un cliente, cuatro tomas del 06/09/25 al 29/07/26: peso de 97,8 a 76,8 kg; grasa (JP7) de 25,3 a 10,1 %; masa magra de 73,1 a 69,1 kg; músculo de 32,9 a 31,1 kg; suma de 7 pliegues de 134 a 41,5 mm; cintura de 90 a 76 cm.',
  },
  {
    archivo: 'circunferencias.webp',
    titulo: 'Circunferencias',
    pie: 'cada perímetro, toma a toma.',
    descripcion:
      'Lámina de circunferencias del mismo cliente, cuatro tomas: hombros, cuello, brazo relajado y contraído, pecho, cintura, antebrazo, abdomen bajo, muñeca y cadera, cada uno con su gráfico; la cintura pasa de 90 a 76 cm y la cadera de 116 a 97 cm.',
  },
  {
    archivo: 'pliegues.webp',
    titulo: 'Pliegues',
    pie: 'con dónde se toma cada uno.',
    descripcion:
      'Lámina de pliegues del mismo cliente, cuatro tomas: pectoral, axilar media, tríceps, antebrazo, subescapular, suprailíaco y abdominal, en milímetros con su gráfico; el abdominal pasa de 24 a 7 mm.',
  },
] as const;
