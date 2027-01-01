import { AREAS_QUE_SE_CONTRATAN, AVISOS_DE_PRUEBA, importeEnPesos, PERSONAS_POR_BLOQUE, PRECIO_POR_AREA } from '@be/domain';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { AvisoDeLlegada } from '../components/aviso-de-llegada';
import { DescargaDeLaApp } from '../components/descarga-de-la-app';
import { Pie } from '../components/pie';
import { PortadaConSesion } from '../components/portada-con-sesion';
import { DeQueEstaHecho } from '../components/portada/antropometria';
import { Barra } from '../components/portada/barra';
import { MusculoPorMusculo } from '../components/portada/entrenamiento';
import { DondeTrabajas } from '../components/portada/donde-trabajas';
import { LoQueEscribis } from '../components/portada/lo-que-escribis';
import { ElDiaDeComidas } from '../components/portada/nutricion';
import { Precios } from '../components/portada/precios';
import { LaSemana } from '../components/portada/semana';
import { TiempoYRevisiones } from '../components/portada/tiempo-y-revisiones';
import { AVISOS_DE_PRUEBA_VISIBLES } from '../lib/ambiente';
import { COPY_DESCARGA } from '../lib/descarga-de-la-app';
import { tarjeta } from '../lib/tarjeta';
import { LETRAS_DE_LA_VERSION_NUEVA } from '../letra/letra-de-la-version-nueva';
import './nuevo/nuevo.css';
import './portada.css';

const TITULO = 'BE · El seguimiento de tus personas, en el tiempo';
const DESCRIPCION =
  'Nutrición, Entrenamiento y Antropometría en un mismo lugar: planes, lo que la persona registra desde su app, revisiones con gráficos y las áreas sobre las mismas fechas.';

export const metadata: Metadata = { title: TITULO, description: DESCRIPCION, ...tarjeta(TITULO, DESCRIPCION) };

/**
 * La portada pública de BE para profesionales (maqueta «La web de BE», aprobada por Dirección el 29/12). Cada parte es una pieza
 * que se usa, con una persona de muestra inventada y los mismos números en toda la página (`components/portada/muestra.json`):
 * - un año de esa persona, con las tres áreas sobre las mismas fechas; lo que se marca ahí es lo que sale en la revisión;
 * - las tres áreas, cada una con la pregunta que contesta, y lo que se escribe en un renglón, como le llega a la persona;
 * - la app con pantallas de verdad, la semana del profesional, los precios (del dominio), las preguntas y las instituciones.
 * Alternan bandas de Azul noche y hojas claras, siempre iguales: `data-tema` va en cada una, sin seguir la apariencia elegida.
 * Reglas: en presente; ni testimonios, ni cifras de clientes, ni promesas de salud. Los avisos de prueba (08 §33) salen del
 * ambiente (UF-08). Con la sesión abierta no se muestra: `PortadaConSesion` lleva a la persona a su inicio (DL-025).
 */
export default function Inicio() {
  const desde = importeEnPesos(Math.min(...AREAS_QUE_SE_CONTRATAN.map((a) => PRECIO_POR_AREA[a])));
  return (
    <div className={`be po ${LETRAS_DE_LA_VERSION_NUEVA}`} data-tema="azul-noche">
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <PortadaConSesion>
        <Barra />
        <main id="contenido">
          <TiempoYRevisiones>
            <div className="po-uno__cabeza">
              <p className="po-uno__ante">
                <span>Para quienes trabajan en Nutrición o Entrenamiento, con Antropometría incluida</span>
                <span className="po-uno__persona">
                  ¿Te acompaña un profesional?{' '}
                  <a className="be-boton be-boton--secundario be-boton--compacto" href="#la-app">
                    Bajá la app
                  </a>
                </span>
              </p>
              <h1 id="titulo-portada">
                El seguimiento de tus personas, <em>en el tiempo.</em>
              </h1>
              <Suspense fallback={null}>
                <AvisoDeLlegada />
              </Suspense>
              <div className="po-uno__abajo">
                <p className="po-bajada">
                  Las áreas que llevás con cada persona, sobre las mismas fechas. <b className="po-con-mouse">Arrastrá para marcar unas semanas</b>
                  <b className="po-con-dedo">Tocá una de las tres frases</b> y mirá qué pasó.
                </p>
                <p className="po-uno__sumate">
                  <Link className="be-boton po-grande" href="/nuevo/entrar/cuenta">
                    Sumate al piloto
                  </Link>
                  <small>
                    Desde {desde} pesos por mes, cada {PERSONAS_POR_BLOQUE} personas
                  </small>
                </p>
              </div>
            </div>
          </TiempoYRevisiones>

          <section className="po-banda po-hoja" id="entrenamiento" data-tema="claro" aria-labelledby="titulo-entrenamiento">
            <div className="po-envase">
              <div className="po-tres">
                <div className="po-tres__titulo">
                  <p className="po-area po-de-entrenamiento">Entrenamiento</p>
                  <h2 id="titulo-entrenamiento">
                    ¿Cuántas series planificaste y cuántas <em>registró?</em>
                  </h2>
                  <p className="po-bajada">Músculo por músculo, en las últimas cinco semanas. Tocá uno y mirá qué ejercicios lo trabajan.</p>
                </div>
                <MusculoPorMusculo />
              </div>
              <LoQueEscribis />
              <Ademas>
                <li>Cada serie, con su carga y sus repeticiones, al lado de lo indicado.</li>
                <li>Lo que registró la vez pasada, junto al plan.</li>
                <li>Bloques, circuitos, aproximaciones y cardio, con el mismo renglón.</li>
              </Ademas>
            </div>
          </section>

          <section className="po-banda" id="nutricion" data-tema="azul-noche" aria-labelledby="titulo-nutricion">
            <div className="po-envase">
              <ElDiaDeComidas>
                <p className="po-area po-de-nutricion">Nutrición</p>
                <h2 id="titulo-nutricion">
                  ¿A cuánto llega el día, según lo que <em>elija?</em>
                </h2>
                <p className="po-bajada">Cargás varias opciones por comida, con sus cantidades, y BE te muestra entre cuánto y cuánto puede quedar el día. Tocá los platos y compará con el objetivo.</p>
              </ElDiaDeComidas>
              <Ademas>
                <li>El requerimiento, con la fórmula y los números a la vista.</li>
                <li>Lo que comió cada día, también cuando fue otra cosa.</li>
                <li>Tus plantillas y el Recetario de BE.</li>
              </Ademas>
            </div>
          </section>

          <section className="po-banda po-hoja" id="antropometria" data-tema="claro" aria-labelledby="titulo-antropometria">
            <div className="po-envase">
              <div className="po-cinco">
                <DeQueEstaHecho />
              </div>
              <p className="po-pie-de-grafico">
                <span>El resto es lo que no es grasa ni músculo esquelético: hueso, órganos, piel y líquidos. Sale por diferencia.</span>
              </p>
              <Ademas titulo="Los métodos, por su nombre">
                <li>Durnin y Womersley, Faulkner, Lee, Kerr y el somatotipo de Heath y Carter.</li>
                <li>Si falta una medida, lo ves: BE no la completa.</li>
                <li>Cada toma tiene su lámina, para descargar como imagen.</li>
              </Ademas>
            </div>
          </section>

          <section className="po-banda" id="donde-trabajas" data-tema="azul-noche" aria-labelledby="titulo-donde-trabajas">
            <div className="po-envase">
              <DondeTrabajas>
                <h2 id="titulo-donde-trabajas">
                  Para cada cosa que hacés, <em>su lugar de trabajo</em>
                </h2>
                <p className="po-bajada">Armar una rutina, elegir los platos, mirar cómo viene o decidir qué sigue: cada una tiene su pantalla, con lo que necesitás a mano. Desde el navegador, sin instalar nada.</p>
              </DondeTrabajas>
            </div>
          </section>

          <section className="po-banda" id="app" data-tema="azul-noche" aria-labelledby="titulo-app">
            <div className="po-envase">
              <div className="po-cabeza">
                <h2 id="titulo-app">
                  Si siguió el plan, registrar le lleva <em>un toque</em>
                </h2>
                <p className="po-bajada">La persona baja la app para Android, acepta tu invitación, elige qué comparte y registra desde el teléfono. Para ella, BE no tiene costo.</p>
              </div>
              <div className="po-app">
                <Telefono
                  archivo="app-inicio.webp"
                  titulo="Sus comidas"
                  descripcion="El inicio de la app de la persona: el día en un aro, lo que sigue en el plan, desayuno, avena cocida con banana y canela, con su foto, sus calorías y sus tres macros, y los botones «Comí esto», «Otra opción» y «Comí algo diferente»."
                >
                  Ve el plan del día y registra lo que comió. Si fue otra cosa, la anota.
                </Telefono>
                <Telefono
                  archivo="app-sesion.webp"
                  titulo="Sus sesiones, serie por serie"
                  descripcion="Una sesión en curso en la app: el peso muerto rumano con barra y su imagen, el descanso que baja, lo que pide el entrenador para la serie que sigue y la carga de la persona, con los discos que van de cada lado de la barra."
                >
                  Mientras entrena, con el descanso y la imagen de cada ejercicio.
                </Telefono>
                <Telefono
                  archivo="app-revision.webp"
                  titulo="Tu revisión, en su teléfono"
                  descripcion="Una revisión de Entrenamiento vista por la persona en la app: el título con lo que vio el profesional y la carga del hip thrust con barra a lo largo de las semanas, con el tramo A marcado sobre el gráfico."
                >
                  Lo que viste y lo que sigue, con los gráficos que elegiste.
                </Telefono>
                <dl>
                  <div>
                    <dt>Si va a otro profesional</dt>
                    <dd>Decide quién ve qué. Si comparte las otras áreas, ves el resumen y el plan vigente, y pueden dejarse notas.</dd>
                  </div>
                  <div>
                    <dt>Si pasan días sin registros</dt>
                    <dd>BE te deja escrito un recordatorio para mandarle por WhatsApp, con un enlace que abre la app.</dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>

          <div className="po-banda po-hoja" data-tema="claro">
            <div className="po-envase">
              <section className="po-siete" id="semana" aria-labelledby="titulo-semana">
                <div className="po-cabeza">
                  <h2 id="titulo-semana">
                    Carolina es una de diez. ¿A quién mirás <em>primero?</em>
                  </h2>
                  <p className="po-bajada">Primero, las revisiones vencidas; después, las que vienen. Al lado, el último registro de esa persona en el área.</p>
                </div>
                <LaSemana />
              </section>
              <Precios />
              <section className="po-preguntas" id="preguntas" aria-labelledby="titulo-preguntas">
                <h2 id="titulo-preguntas">
                  Antes de <em>sumarte</em>
                </h2>
                <div>
                  <Pregunta titulo="¿Quién ve los datos de la persona?" abierta>
                    Cada profesional ve su área cuando la persona la autoriza. De las otras, el resumen y el plan vigente, si ella los comparte. Lo decide y lo cambia cuando quiere, desde su app.
                  </Pregunta>
                  <Pregunta titulo="¿BE arma los planes o diagnostica?">
                    No. BE no diagnostica ni arma planes por su cuenta: te da plantillas, cuentas y sugerencias, y cada plan lo definís vos.
                  </Pregunta>
                  <Pregunta titulo="¿Qué más trae?">
                    Formularios de inicio y evaluación inicial, plantillas propias, un catálogo de más de 200 ejercicios, la mayoría con los músculos que trabaja, el Recetario de BE para Nutrición y el plan para imprimir o guardar en PDF.
                  </Pregunta>
                  <Pregunta titulo="¿Qué necesito para usarlo?">
                    Vos, un navegador: no se instala nada. La persona, un teléfono con Android: por ahora la app es solo para Android.
                  </Pregunta>
                  <Pregunta titulo="¿Cómo me sumo?">
                    Creá tu cuenta como profesional y completá el pedido con tu matrícula o tu formación, y tus áreas. Lo revisamos y te habilitamos. Después invitás a tus personas con un enlace, un QR o un código. Si te queda una duda, escribinos desde <Link href="/help">Ayuda y contacto</Link>.
                  </Pregunta>
                </div>
              </section>
            </div>
          </div>

          <section className="po-banda po-puerta" id="para-instituciones" data-tema="azul-noche" aria-labelledby="titulo-instituciones">
            <div className="po-envase">
              <div>
                <h2 id="titulo-instituciones">
                  ¿Tenés un gimnasio, un club o <em>un consultorio?</em>
                </h2>
                <p className="po-bajada">
                  Buscamos los primeros lugares para llevar BE al equipo entero, en una sede o en varias: quién trabaja con quién, qué se puede hacer en tu salón, cuánto se queda cada persona y qué le toca a cada profesional. Sin abrir la salud de nadie.
                </p>
                <Link className="be-boton be-boton--secundario po-grande" href="/nuevo/instituciones">
                  Ver BE para instituciones
                </Link>
              </div>
              <Equipo />
            </div>
          </section>
        </main>

        <footer className="po-banda po-cierre" data-tema="azul-noche">
          <div className="po-envase">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="po-cierre__esfera" src="/portada/esfera.webp" width={768} height={768} alt="" loading="lazy" decoding="async" />
            <h2>
              Empezá a seguir a tus personas <em>en el tiempo</em>
            </h2>
            <p className="po-bajada">Creá tu cuenta, contanos en qué áreas trabajás y, cuando te habilitamos, invitás a tus personas.</p>
            <p className="po-cierre__botones">
              <Link className="be-boton po-grande" href="/nuevo/entrar/cuenta">
                Sumate al piloto
              </Link>
              <Link className="be-boton be-boton--secundario po-grande" href="/nuevo/entrar">
                Ya tengo cuenta
              </Link>
            </p>
            <div className="po-descarga">
              <p>
                <b>¿Te acompaña un profesional?</b> Bajá la app para Android y registrá desde tu teléfono lo que comés, cada sesión, tus pasos, tu peso y tu sueño.
              </p>
              <div id="la-app" className="presentacion__descarga">
                <DescargaDeLaApp textoDelBoton={AVISOS_DE_PRUEBA_VISIBLES ? AVISOS_DE_PRUEBA.descargarLaApk : COPY_DESCARGA.bajar} />
              </div>
            </div>
          </div>
        </footer>
      </PortadaConSesion>
      <Pie />
    </div>
  );
}

function Ademas({ titulo = 'Además', children }: { titulo?: string; children: ReactNode }) {
  return (
    <div className="po-ademas">
      <b>{titulo}</b>
      <ul>{children}</ul>
    </div>
  );
}

/** Una pantalla de la app, con su pie. */
function Telefono({ archivo, titulo, descripcion, children }: { archivo: string; titulo: string; descripcion: string; children: ReactNode }) {
  return (
    <figure className="po-telefono">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/portada/${archivo}`} width={824} height={1784} alt={descripcion} loading="lazy" decoding="async" />
      <figcaption>
        <b>{titulo}</b>
        {children}
      </figcaption>
    </figure>
  );
}

/** Una pregunta que se abre y se cierra sin JavaScript. */
function Pregunta({ titulo, abierta = false, children }: { titulo: string; abierta?: boolean; children: ReactNode }) {
  return (
    <details open={abierta}>
      <summary>{titulo}</summary>
      <p>{children}</p>
    </details>
  );
}

/** El mismo equipo, con la misma gente, que la página para instituciones (`test/nuevo-instituciones.test.mjs`). */
const EQUIPO = [
  { nombre: 'Tomás', cara: 'tomas', area: 'entrenamiento', personas: 13 },
  { nombre: 'Paula', cara: 'paula', area: 'nutricion', personas: 13 },
  { nombre: 'Micaela', cara: 'micaela', area: 'entrenamiento', personas: 10 },
  { nombre: 'Andrés', cara: 'andres', area: 'entrenamiento', personas: 6 },
  { nombre: 'Bruno', cara: 'bruno', area: 'entrenamiento', personas: 8 },
] as const;

/** Un equipo alrededor de su sede: cada raya es una persona. */
function Equipo() {
  return (
    <svg className="po-equipo" viewBox="0 -18 440 460" role="img" aria-label={`El equipo: ${EQUIPO.map((p) => `${p.nombre}, con ${p.personas} personas`).join('; ')}.`}>
      <defs>
        <clipPath id="po-equipo-cara">
          <circle r="43" />
        </clipPath>
        <radialGradient id="po-equipo-vidrio" cx="0.36" cy="0.28" r="0.85">
          <stop offset="0" stopColor="var(--texto)" stopOpacity="0.34" />
          <stop offset="0.42" stopColor="var(--be-entrenamiento)" stopOpacity="0.16" />
          <stop offset="1" stopColor="var(--superficie)" stopOpacity="0.9" />
        </radialGradient>
      </defs>
      <circle className="po-equipo__orbita" cx="220" cy="220" r="145" />
      {EQUIPO.map((p, i) => {
        const giro = (i / EQUIPO.length) * 2 * Math.PI - Math.PI / 2;
        const [x, y] = [220 + Math.cos(giro) * 145, 220 + Math.sin(giro) * 145];
        return (
          <g key={p.nombre} className={`po-de-${p.area}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            {Array.from({ length: p.personas }, (_, j) => (
              <line key={j} x1="0" x2="0" y1="-52" y2="-63" transform={`rotate(${(j - (p.personas - 1) / 2) * 13 + (giro * 180) / Math.PI + 90})`} />
            ))}
            <circle r="46" />
            <image href={`/instituciones/equipo/${p.cara}.webp`} x="-43" y="-43" width="86" height="86" clipPath="url(#po-equipo-cara)" />
            <text y={Math.sin(giro) < 0 ? -73 : 85}>{p.nombre}</text>
          </g>
        );
      })}
      <circle className="po-equipo__sede" cx="220" cy="220" r="58" />
      <text className="po-equipo__centro" x="220" y="227">
        Tu sede
      </text>
    </svg>
  );
}
