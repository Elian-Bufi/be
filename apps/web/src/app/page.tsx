import { AVISOS_DE_PRUEBA } from '@be/domain';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { AvisoDeLlegada } from '../components/aviso-de-llegada';
import { DescargaDeLaApp } from '../components/descarga-de-la-app';
import { Encabezado } from '../components/encabezado';
import { Icono } from '../components/icono';
import { Pie } from '../components/pie';
import { PortadaConSesion } from '../components/portada-con-sesion';
import { MuestraEnElTiempo } from '../components/presentacion/muestra-en-el-tiempo';
import { Precios } from '../components/presentacion/precios';
import { AVISOS_DE_PRUEBA_VISIBLES } from '../lib/ambiente';
import { COPY_DESCARGA } from '../lib/descarga-de-la-app';
import './presentacion.css';

export const metadata: Metadata = {
  title: 'BE · El seguimiento de tus personas, en el tiempo',
  description:
    'Nutrición, Entrenamiento y Antropometría en un mismo lugar: planes, lo que la persona registra desde su app, revisiones con gráficos y los patrones entre áreas sobre las mismas fechas.',
};

/**
 * La portada pública: la página oficial de BE para profesionales (pedido de Dirección del 2026-12-02, para la
 * presentación del 4/12), sin dejar de servir a la persona ni el acceso (el estado `PUBLIC` de B10-02 §3).
 * El orden es el de una página que presenta un servicio: la promesa (el seguimiento en el tiempo, con las tres áreas en
 * un mismo lugar), el problema en el idioma del profesional, cada área con lo que tiene de verdad, cómo se complementan
 * (el diferencial, con una muestra que se puede tocar), la app de la persona, cómo se empieza, los precios, las
 * preguntas frecuentes y el cierre. Al final, «La app para Android» (PG-06, `DescargaDeLaApp`), donde lleva
 * «Soy una persona: descargá la app».
 * Reglas de la página: en presente y como sistema terminado; ni testimonios, ni cifras de clientes, ni promesas de
 * resultados de salud; los nombres reales de las funciones y de los métodos, verificados en el código. Lo que BE no hace
 * (02 §14; RNF-ACC-002) sigue a la vista, en las preguntas frecuentes. Las capturas son de personas de muestra, sin
 * correos ni nombres de profesionales (`public/presentacion`). Los avisos de prueba (08 §33) salen del ambiente (UF-08).
 * Con la sesión abierta no se muestra: `PortadaConSesion` lleva a la persona a su inicio (DL-025, 2026-10-17).
 */
export default function Inicio() {
  return (
    <div className="cara-publica">
      <Encabezado />
      <PortadaConSesion>
        <main id="contenido" className="landing presentacion">
          <section className="presentacion__portada" aria-labelledby="titulo-portada">
            <div className="presentacion__promesa">
              <p className="presentacion__antetitulo">Para nutricionistas, entrenadores y antropometristas</p>
              <h1 id="titulo-portada">El seguimiento de tus personas, en el tiempo</h1>
              <p className="presentacion__lema">
                Nutrición, Entrenamiento y Antropometría en un mismo lugar. Planificás, la persona registra desde su app y ves cómo evoluciona semana a
                semana: cada revisión parte de lo que pasó.
              </p>
              <Suspense fallback={null}>
                <AvisoDeLlegada />
              </Suspense>
              <nav className="acciones presentacion__acciones" aria-label="Acceso">
                <Link className="boton boton--primario" href="/register">
                  Sumate al piloto
                </Link>
                <Link className="boton boton--secundario" href="/login">
                  Ya tengo cuenta
                </Link>
              </nav>
              <a className="boton boton--discreto boton--con-flecha presentacion__persona" href="#la-app">
                Soy una persona: descargá la app
              </a>
            </div>
            <Captura
              archivo="ficha-de-la-persona.webp"
              ancho={1600}
              alto={642}
              arriba
              descripcion="La ficha de una persona de muestra en el escritorio de BE: Nutrición, Entrenamiento y Antropometría lado a lado, cada una con su objetivo, su plan vigente, la próxima revisión y lo registrado en el período."
            />
            <ul className="presentacion__datos" role="list">
              <Dato icono="inicio">Desde el navegador de tu compu, sin instalar nada.</Dato>
              <Dato icono="persona">La app para Android de la persona, sin costo para ella.</Dato>
              <Dato icono="candado">La persona decide qué ve cada profesional.</Dato>
            </ul>
          </section>

          <section className="presentacion__seccion" aria-labelledby="titulo-problema">
            <Cabeza antetitulo="El día a día" id="titulo-problema" titulo="Menos tiempo juntando datos, más tiempo para decidir">
              Lo que hoy está repartido entre mensajes, planillas y archivos, en BE queda en la historia de cada persona.
            </Cabeza>
            <ul className="presentacion__problemas" role="list">
              <Problema hoy="Las fotos de las comidas llegan por WhatsApp, entre audios y mensajes sueltos.">
                La persona registra desde su app, con foto, y queda en su historia con su fecha.
              </Problema>
              <Problema hoy="El plan en un PDF, las medidas en una planilla y el entrenamiento en otra aplicación.">
                Nutrición, Entrenamiento y Antropometría en un mismo lugar, sobre las mismas fechas.
              </Problema>
              <Problema hoy="Cada revisión se arma a mano, buscando qué pasó desde la anterior.">
                Preparás la revisión con el período ya ordenado y sus gráficos.
              </Problema>
            </ul>
          </section>

          <section className="presentacion__seccion" aria-labelledby="titulo-areas">
            <Cabeza antetitulo="Las tres áreas" id="titulo-areas" titulo="Cada especialidad, con sus herramientas">
              Cada profesional trabaja en su área, sobre la misma historia de la persona.
            </Cabeza>
            <Area
              icono="nutricion"
              titulo="Nutrición"
              lema="Planes con opciones, como come la persona de verdad."
              captura={
                <Captura
                  archivo="nutricion-plan-por-comida.webp"
                  ancho={1547}
                  alto={985}
                  descripcion="El editor del plan de Nutrición: el almuerzo con tres opciones (arroz, pollo y lentejas), los gramos de cada alimento y, al costado, los rangos y totales del día."
                />
              }
            >
              <li>Planes por comida con opciones: la persona elige una, y los rangos del día se ven al costado.</li>
              <li>El Recetario de BE, con fotos, para sumar una receta como opción de una comida.</li>
              <li>La calculadora del requerimiento con su método a la vista: Mifflin-St Jeor, Harris-Benedict, FAO/OMS/UNU, Katch-McArdle y Cunningham.</li>
              <li>Lo que la persona registra desde la app, con foto, junto a lo que indica el plan.</li>
              <li>Las revisiones, con los gráficos del período.</li>
            </Area>
            <Area
              icono="entrenamiento"
              titulo="Entrenamiento"
              lema="Cada serie planificada y cada serie hecha."
              captura={
                <Captura
                  archivo="entrenamiento-por-ejercicio.webp"
                  ancho={1544}
                  alto={653}
                  descripcion="«Qué cambió esta semana, por ejercicio»: para cada ejercicio, lo indicado, los últimos 7 días frente a los 7 anteriores, el 1RM estimado y las últimas cuatro semanas."
                />
              }
            >
              <li>Planes por serie: carga, repeticiones y RIR, semana por semana.</li>
              <li>El catálogo de ejercicios de BE, con imágenes y filtro por grupo muscular.</li>
              <li>La sesión en curso en la app: la persona registra cada serie mientras entrena.</li>
              <li>El tablero por ejercicio: lo indicado, lo hecho, el 1RM estimado (Epley) y las últimas cuatro semanas.</li>
            </Area>
            <Area
              icono="antropometria"
              titulo="Antropometría"
              lema="Cada toma con su protocolo, cada resultado con su método."
              captura={
                <Captura
                  archivo="antropometria-por-metodo.webp"
                  ancho={990}
                  alto={675}
                  descripcion="Los resultados de una toma, método por método: la suma de 8 pliegues de ISAK, la grasa corporal según Durnin y Womersley, Faulkner, Jackson y Pollock y Yuhasz-Carter, y la masa muscular esquelética de Lee."
                />
              }
            >
              <li>La toma sobre la silueta: cada sitio de medición, marcado en el cuerpo.</li>
              <li>La composición corporal por método: Durnin y Womersley, Jackson y Pollock, Yuhasz-Carter, la masa muscular de Lee y más.</li>
              <li>La lámina de cada toma, para descargar como imagen.</li>
              <li>La evolución de cada medida, desde el inicio y desde la toma anterior.</li>
            </Area>
          </section>

          <section className="presentacion__seccion presentacion__complemento" aria-labelledby="titulo-complemento">
            <Cabeza antetitulo="Cómo se complementan" id="titulo-complemento" titulo="Las tres áreas, sobre las mismas fechas">
              En «Patrones», las versiones de cada plan, las revisiones, las tomas y lo que la persona registra van sobre un mismo eje de fechas. Elegís
              un día en un gráfico y se marca en todos: ves qué cambió junto a qué.
            </Cabeza>
            <div className="presentacion__complemento-cuerpo">
              <ul className="presentacion__claves" role="list">
                <Dato icono="linea-de-tiempo">Lo que pasó en el período: planes, revisiones, notas y tomas, en una sola línea.</Dato>
                <Dato icono="seguimiento">Los gráficos de las tres áreas, alineados día por día.</Dato>
                <Dato icono="comparar">Dos áreas en el mismo tiempo, con una ventana fijada antes de mirar.</Dato>
                <Dato icono="informacion">BE muestra qué coincidió, sin afirmar causas: la lectura es tuya.</Dato>
              </ul>
              <Captura
                archivo="patrones-en-el-tiempo.webp"
                ancho={1315}
                alto={935}
                descripcion="La vista Patrones de una persona de muestra: arriba, lo que pasó en el período (las versiones de los planes de Entrenamiento y de Nutrición, las revisiones, una nota y las tomas) y debajo, el 1RM estimado de la sentadilla sobre las mismas fechas."
              />
            </div>
            <MuestraEnElTiempo />
          </section>

          <section className="presentacion__seccion presentacion__app" aria-labelledby="titulo-app">
            <Cabeza antetitulo="La app de la persona" id="titulo-app" titulo="Para la persona, registrar le lleva un toque">
              La persona baja la app para Android, acepta tu invitación y registra desde el teléfono. Para ella, BE no tiene costo.
            </Cabeza>
            <ul className="presentacion__claves presentacion__claves--dos" role="list">
              <Dato icono="camara">Ve el plan del día y registra lo que comió, con una foto si quiere.</Dato>
              <Dato icono="series">Registra cada serie mientras entrena, con la sesión en curso.</Dato>
              <Dato icono="seguimiento">Ve su evolución y tiene a sus profesionales en un mismo lugar, uno por área.</Dato>
              <Dato icono="candado">Decide qué ve cada profesional, y lo puede cambiar cuando quiera.</Dato>
            </ul>
            <a className="boton boton--discreto boton--con-flecha" href="#la-app">
              Cómo bajar la app
            </a>
          </section>

          <section className="presentacion__seccion" aria-labelledby="titulo-pasos">
            <Cabeza antetitulo="Cómo funciona" id="titulo-pasos" titulo="En tres pasos">
              Sin instalar nada de tu lado: tu espacio está en el navegador.
            </Cabeza>
            <ol className="presentacion__pasos" role="list">
              <Paso numero={1} titulo="Invitás a la persona">
                Con un link, un QR o un código, desde tu espacio.
              </Paso>
              <Paso numero={2} titulo="La persona registra desde su app">
                Lo que come, cada sesión de entrenamiento y lo que te quiere contar.
              </Paso>
              <Paso numero={3} titulo="Ves su evolución y preparás las revisiones">
                Con la historia a la vista, área por área y en gráficos.
              </Paso>
            </ol>
          </section>

          <Precios />

          <section className="presentacion__seccion" aria-labelledby="titulo-preguntas">
            <Cabeza antetitulo="Preguntas frecuentes" id="titulo-preguntas" titulo="Lo que más nos preguntan" />
            <div className="preguntas">
              <Pregunta titulo="¿Qué necesito instalar?">Nada: usás BE desde el navegador de tu compu. La persona baja la app para Android desde esta página.</Pregunta>
              <Pregunta titulo="¿Quién ve los datos de la persona?">
                Cada profesional ve lo que la persona le autorizó: su área y, si ella quiere, el contexto de las otras. La persona decide quién ve qué y lo
                puede cambiar desde su app.
              </Pregunta>
              <Pregunta titulo="¿Cómo invito a mis personas?">
                Desde tu espacio, con un link, un QR o un código de invitación. La persona lo abre en su app, acepta y empieza a registrar.
              </Pregunta>
              <Pregunta titulo="¿Qué pasa si acompaño a más de 10 personas?">
                El precio es por bloques de 10 personas: si acompañás a más, se suma otro bloque. Por ejemplo, de 11 a 20 personas son dos bloques.
              </Pregunta>
              <Pregunta titulo="¿BE arma los planes o diagnostica?">
                No. BE no diagnostica ni prescribe, y no arma planes por su cuenta: cada plan lo arma un profesional. BE ordena la historia para que decidas
                con todo a la vista.
              </Pregunta>
              <Pregunta titulo="¿Cómo me sumo como profesional?">
                Creá tu cuenta y escribinos desde <Link href="/help">Ayuda y contacto</Link> con tu matrícula (número y jurisdicción) si sos profesional de
                la salud, o tu formación si no, y las áreas en que trabajás.
              </Pregunta>
            </div>
          </section>

          <section className="presentacion__seccion presentacion__cierre" aria-labelledby="titulo-cierre">
            <div className="presentacion__cierre-profesional">
              <h2 id="titulo-cierre">Empezá a seguir a tus personas en el tiempo</h2>
              <p>Sumate al piloto: creá tu cuenta, contanos en qué áreas trabajás y empezá a invitar a tus personas.</p>
              <div className="acciones">
                <Link className="boton boton--primario" href="/register">
                  Sumate al piloto
                </Link>
                <Link className="boton boton--secundario" href="/login">
                  Ya tengo cuenta
                </Link>
              </div>
            </div>
            <div className="presentacion__cierre-persona">
              <h3>¿Te acompaña un profesional?</h3>
              <p>Bajá la app para Android y registrá desde tu teléfono.</p>
              <a className="boton boton--discreto boton--con-flecha" href="#la-app">
                Ir a la descarga
              </a>
            </div>
          </section>

          <div id="la-app" className="presentacion__descarga">
            <DescargaDeLaApp textoDelBoton={AVISOS_DE_PRUEBA_VISIBLES ? AVISOS_DE_PRUEBA.descargarLaApk : COPY_DESCARGA.bajar} />
          </div>
        </main>
      </PortadaConSesion>
      <Pie />
    </div>
  );
}

/** El encabezado de una sección: el antetítulo, el título y, si hay, la bajada. */
function Cabeza({ antetitulo, id, titulo, children }: { antetitulo: string; id: string; titulo: string; children?: ReactNode }) {
  return (
    <header className="presentacion__cabeza">
      <p className="presentacion__antetitulo">{antetitulo}</p>
      <h2 id={id}>{titulo}</h2>
      {children ? <p className="presentacion__bajada">{children}</p> : null}
    </header>
  );
}

/**
 * Una captura real del escritorio, con personas de muestra. La de arriba se pide enseguida; las demás, recién cuando se
 * acercan a la pantalla.
 */
function Captura({ archivo, ancho, alto, descripcion, arriba = false }: { archivo: string; ancho: number; alto: number; descripcion: string; arriba?: boolean }) {
  return (
    <figure className="presentacion__captura">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/presentacion/${archivo}`}
        width={ancho}
        height={alto}
        alt={descripcion}
        loading={arriba ? 'eager' : 'lazy'}
        fetchPriority={arriba ? 'high' : 'auto'}
        decoding="async"
      />
    </figure>
  );
}

/** Un dato corto con su ícono de la familia de BE. El ícono es decorativo: el texto dice lo mismo. */
function Dato({ icono, children }: { icono: Parameters<typeof Icono>[0]['nombre']; children: ReactNode }) {
  return (
    <li className="presentacion__dato">
      <span className="presentacion__dato-icono" aria-hidden="true">
        <Icono nombre={icono} tamano={18} />
      </span>
      <span>{children}</span>
    </li>
  );
}

/** Una tarjeta del problema: cómo se hace hoy y cómo se hace con BE, del lado del trabajo del profesional. */
function Problema({ hoy, children }: { hoy: string; children: ReactNode }) {
  return (
    <li className="problema">
      <p className="problema__rotulo">Hoy</p>
      <p className="problema__hoy">{hoy}</p>
      <p className="problema__rotulo problema__rotulo--be">Con BE</p>
      <p className="problema__be">{children}</p>
    </li>
  );
}

/** Un área de BE: su ícono, su título, su lema, lo que tiene y una captura. Las áreas alternan el lado de la captura. */
function Area({
  icono,
  titulo,
  lema,
  captura,
  children,
}: {
  icono: Parameters<typeof Icono>[0]['nombre'];
  titulo: string;
  lema: string;
  captura: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="area-de-be">
      <div className="area-de-be__texto">
        <h3>
          <span className="area-de-be__icono" aria-hidden="true">
            <Icono nombre={icono} tamano={24} />
          </span>
          {titulo}
        </h3>
        <p className="area-de-be__lema">{lema}</p>
        <ul className="area-de-be__lista">{children}</ul>
      </div>
      {captura}
    </article>
  );
}

/** Un paso de «Cómo funciona», con su número. */
function Paso({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <li className="presentacion__paso">
      <span className="presentacion__paso-numero" aria-hidden="true">
        {numero}
      </span>
      <h3>{titulo}</h3>
      <p>{children}</p>
    </li>
  );
}

/** Una pregunta frecuente que se abre y se cierra sin JavaScript. */
function Pregunta({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="pregunta">
      <summary>{titulo}</summary>
      <p>{children}</p>
    </details>
  );
}
