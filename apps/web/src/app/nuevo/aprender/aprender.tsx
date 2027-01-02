'use client';

/**
 * Aprender: las palabras de BE y 74 temas de comida, movimiento y salud, que se entienden tocando un dibujo.
 * - **Lo que se mira va en la dirección** (`?tema=…`, `?leccion=…`): volver o recargar lo conserva. Lo que se busca, no.
 * - **Cuánto se cuenta se elige una vez** y vale para todos los dibujos.
 * - **Todavía no los revisó nadie del área, y se dice.** Son para el profesional: a la persona no le aparecen en ningún lado.
 */
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Cargando } from '../../../components/estados';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { Buscar } from '../piezas/buscar';
import { Falla } from '../piezas/falla';
import { Segmento } from '../piezas/segmento';
import { usePreferencia } from '../piezas/usar-preferencia';
import './aprender.css';
import { Glifo, Lamina, LaminaDeLaLeccion, Portada, UnEjemplo } from './lamina';
import { CERTEZA, elQueSigue, enTramos, estaEnLaLista, HONDURAS, hrefDeLaLeccion, hrefDelTema, lasLecciones, losQueVan, NOMBRE_DE_LA_HONDURA, RESPUESTA, RUTA_DE_APRENDER as RUTA, type Hondura } from './lectura';
import { traerElIndice, traerElMotor, traerElTema, type Certeza, type Fuente, type Indice, type Leccion, type Motor, type Tema } from './motor';

export function Aprender() {
  const { token } = useSesionRequerida(RUTA);
  const parametros = useSearchParams();
  if (!token) return <EsperandoSesion />;
  return <LoQueSeMira tema={parametros.get('tema')} leccion={parametros.get('leccion')} />;
}

/** Algo que se trae una vez, con su falla y cómo volver a pedirlo. */
function useTraido<T>(traer: () => Promise<T>): { readonly valor: T | null; readonly fallo: boolean; readonly reintentar: () => void } {
  const [estado, setEstado] = useState<{ readonly de: unknown; readonly valor: T | null; readonly fallo: boolean }>({ de: null, valor: null, fallo: false });
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let sigue = true;
    setEstado({ de: traer, valor: null, fallo: false });
    traer().then(
      (valor) => sigue && setEstado({ de: traer, valor, fallo: false }),
      () => sigue && setEstado({ de: traer, valor: null, fallo: true }),
    );
    return () => {
      sigue = false;
    };
  }, [traer, vez]);
  const deAhora = estado.de === traer;
  return { valor: deAhora ? estado.valor : null, fallo: deAhora && estado.fallo, reintentar: useCallback(() => setVez((v) => v + 1), []) };
}

const TODO = () => Promise.all([traerElMotor(), traerElIndice()]);

function LoQueSeMira({ tema, leccion }: { tema: string | null; leccion: string | null }) {
  const { valor, fallo, reintentar } = useTraido(TODO);
  const [hondura, elegirHondura] = usePreferencia<Hondura>('be.aprender.hondura', HONDURAS);
  const cual = tema ?? leccion;
  if (fallo) return <Marco><Cabeza /><Falla texto="No pudimos traer los temas." reintentar={reintentar} /></Marco>;
  if (!valor) return <Cargando />;
  const [motor, indice] = valor;
  const laLeccion = leccion ? (lasLecciones(motor).find((l) => l.id === leccion) ?? null) : null;
  const esUnTema = tema !== null && estaEnLaLista(indice, tema);
  const barra = (
    <div className="be-aprender__barra">
      <Enlace href={RUTA} className="be-volver">
        <Icono nombre="volver" tamano={18} />
        Aprender
      </Enlace>
      <Segmento etiqueta="Cuánto querés saber" valor={hondura} opciones={HONDURAS.map((h) => ({ valor: h, texto: NOMBRE_DE_LA_HONDURA[h] }))} alElegir={elegirHondura} />
    </div>
  );
  if (laLeccion)
    return (
      <Marco hondura={hondura}>
        {barra}
        <UnaLeccion key={laLeccion.id} motor={motor} leccion={laLeccion} hondura={hondura} />
      </Marco>
    );
  if (esUnTema)
    return (
      <Marco hondura={hondura}>
        {barra}
        <ElTema key={tema} motor={motor} id={tema} indice={indice} hondura={hondura} />
      </Marco>
    );
  return (
    <Marco>
      <Cabeza />
      {cual ? <Falla texto="Ese tema no está. Estos son los que hay." /> : null}
      <LaPortada motor={motor} indice={indice} />
    </Marco>
  );
}

const Marco = ({ hondura, children }: { hondura?: Hondura; children: ReactNode }) => (
  <div className="be-aprender" data-hondo={hondura ? HONDURAS.indexOf(hondura) + 1 : undefined}>
    {children}
  </div>
);
const Cabeza = () => (
  <header className="be-cabeza">
    <h1>Aprender</h1>
    <p className="be-nota">Casi todo se entiende tocando un dibujo. Está escrito como para contárselo a una persona, pero a las que acompañás todavía no les aparece: falta que lo revise alguien del área.</p>
  </header>
);
/** Quién lo tiene que leer antes de contarlo: en cada tema, porque también se llega por un enlace. */
const SinRevisar = ({ espera }: { espera?: string }) => <p className="be-aprender__espera">{espera ? `Todavía no lo revisó nadie del área. Antes de contarlo, lo tiene que leer ${espera}.` : 'Todavía no lo revisó nadie del área.'}</p>;

/** Al pasar de una página a otra: arriba de todo, con el foco en el título. El de la pestaña es fijo, como en toda la web. */
function Titulo({ texto }: { texto: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    ref.current?.focus({ preventScroll: true });
  }, [texto]);
  return (
    <h1 ref={ref} tabIndex={-1}>
      <Pregunta texto={texto} />
    </h1>
  );
}

const Pregunta = ({ texto }: { texto: string }) => enTramos(texto).map((t, i) => (t.destacado ? <em key={i}>{t.texto}</em> : t.texto));
const Sello = ({ certeza, conLoQueDice = false }: { certeza: Certeza; conLoQueDice?: boolean }) => (
  <span className="be-aprender__sello" data-certeza={certeza}>
    <i aria-hidden="true" />
    {CERTEZA[certeza].nombre}
    {conLoQueDice ? <small>{CERTEZA[certeza].dice}</small> : null}
  </span>
);

function LaPortada({ motor, indice }: { motor: Motor; indice: Indice }) {
  const [bloque, setBloque] = useState('todos');
  const [texto, setTexto] = useState('');
  const van = losQueVan(indice, bloque, texto);
  const cuantos = (i: Indice['bloques']) => i.reduce((s, b) => s + b.temas.length, 0);
  return (
    <>
      <section aria-labelledby="para-usar-be">
        <h2 id="para-usar-be">Para usar BE</h2>
        <ul className="be-aprender__palabras">
          {lasLecciones(motor).map((l) => (
            <li key={l.id}>
              <Enlace href={hrefDeLaLeccion(l.id)} className="be-aprender__palabra">
                <Portada motor={motor} cual={l === motor.LECCION ? 'bocado' : l.id} chica />
                <strong>{l === motor.LECCION ? 'El viaje de un bocado' : l.n}</strong>
                <span>{l === motor.LECCION ? 'Qué pasa con lo que comés, de la boca a la salida.' : l.corta}</span>
              </Enlace>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="para-medir">
        <h2 id="para-medir">Para medir</h2>
        <Enlace href="/nuevo/medir" className="be-aprender__medir">
          <span aria-hidden="true">
            <Icono nombre="ver" tamano={20} />
          </span>
          <span>
            <strong>Medir bien</strong>
            <small>Dónde se toma cada medida y cómo, paso por paso sobre el cuerpo: cintas, pliegues, diámetros, peso y talla.</small>
          </span>
          <Icono nombre="derecha" tamano={18} />
        </Enlace>
      </section>
      <section aria-labelledby="los-temas">
        <h2 id="los-temas">Los temas</h2>
        <div className="be-aprender__filtros">
          <Buscar etiqueta="Buscar un tema" ayuda="Buscar un tema" texto={texto} alEscribir={setTexto} />
          <Segmento
            etiqueta="De qué"
            valor={bloque}
            opciones={[{ valor: 'todos', texto: 'Todos', cuantas: cuantos(losQueVan(indice, 'todos', texto)) }, ...indice.bloques.map((b) => ({ valor: b.id, texto: b.n.split(',')[0], dicho: b.n, cuantas: cuantos(losQueVan(indice, b.id, texto)) }))]}
            alElegir={setBloque}
          />
        </div>
        <p className="visualmente-oculto" role="status">
          {texto ? `${cuantos(van)} ${cuantos(van) === 1 ? 'tema' : 'temas'}` : ''}
        </p>
        {van.length === 0 ? <p className="be-vacio">No hay ningún tema con esas palabras.</p> : null}
        {van.map((b) => (
          <section key={b.id} aria-labelledby={`bloque-${b.id}`} className="be-aprender__bloque">
            <h3 id={`bloque-${b.id}`}>{b.n}</h3>
            <ul>
              {b.temas.map((t) => (
                <li key={t.id}>
                  <Enlace href={hrefDelTema(t.id)} className="be-aprender__tema">
                    <strong>{t.n}</strong>
                    <span>
                      <Pregunta texto={t.pregunta} />
                    </span>
                    <Sello certeza={t.certeza} />
                  </Enlace>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>
    </>
  );
}

function UnaLeccion({ motor, leccion, hondura }: { motor: Motor; leccion: Leccion; hondura: Hondura }) {
  const todas = lasLecciones(motor);
  const sigue = todas[todas.indexOf(leccion) + 1] ?? null;
  return (
    <article>
      <header className="be-aprender__abre">
        <div>
          <Titulo texto={leccion.titulo} />
          <p>{leccion.baja}</p>
          <SinRevisar />
        </div>
        <Portada motor={motor} cual={leccion === motor.LECCION ? 'bocado' : leccion.id} />
      </header>
      {leccion.partes.map((p, i) => (
        <section key={p.n} aria-label={p.n} className="be-aprender__parte">
          <LaminaDeLaLeccion motor={motor} parte={p} numero={i + 1} hondura={hondura} />
          {p.ej ? <UnEjemplo motor={motor} ejemplo={p.ej} /> : null}
        </section>
      ))}
      <section className="be-aprender__parte">
        <h2>Para llevarte</h2>
        <ul className="be-aprender__llevate">
          {leccion.llevate.map(([g, t]) => (
            <li key={t}>
              <Glifo motor={motor} cual={g} />
              <p>{t}</p>
            </li>
          ))}
        </ul>
      </section>
      <CuandoConsultar texto={leccion.cuidado} />
      {sigue ? <Sigue href={hrefDeLaLeccion(sigue.id)} que={sigue === motor.LECCION ? 'El viaje de un bocado' : sigue.n} /> : null}
    </article>
  );
}

function ElTema({ motor, id, indice, hondura }: { motor: Motor; id: string; indice: Indice; hondura: Hondura }) {
  const traer = useCallback(() => traerElTema(id), [id]);
  const { valor: tema, fallo, reintentar } = useTraido(traer);
  const sigue = elQueSigue(indice, id);
  if (fallo) return <Falla texto="No pudimos traer este tema." reintentar={reintentar} />;
  if (!tema) return <Cargando />;
  return (
    <article>
      <header className="be-aprender__abre">
        <div>
          <p className="be-nota">
            {tema.bloque} · {tema.n}
          </p>
          <Titulo texto={tema.pregunta} />
          <p>{tema.idea}</p>
          <Sello certeza={tema.certeza} conLoQueDice />
          <SinRevisar espera={tema.espera} />
        </div>
      </header>
      {tema.partes.map((p) => (
        <section key={p.n} className="be-aprender__parte">
          <div className="be-aprender__idea">
            <h2>{p.n}</h2>
            <p>{p.idea}</p>
          </div>
          {p.datos ? <Lamina motor={motor} datos={p.datos} hondura={hondura} /> : null}
        </section>
      ))}
      {tema.ejemplos.length > 0 ? (
        <section aria-label="Ejemplos de todos los días" className="be-aprender__parte">
          {tema.ejemplos.map((e) => (
            <UnEjemplo key={e.n} motor={motor} ejemplo={e} />
          ))}
        </section>
      ) : null}
      {tema.dicen.length > 0 ? (
        <section className="be-aprender__parte">
          <h2>Dicen que</h2>
          <ul className="be-aprender__dicen">
            {tema.dicen.map((d) => (
              <li key={d.frase}>
                <p>«{d.frase}»</p>
                <p>
                  <strong>{RESPUESTA[d.respuesta]}.</strong> {d.por}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {tema.cuidado ? <CuandoConsultar texto={tema.cuidado} /> : null}
      <DeDondeSale tema={tema} />
      {sigue ? <Sigue href={hrefDelTema(sigue.id)} que={sigue.n} /> : null}
    </article>
  );
}

const CuandoConsultar = ({ texto }: { texto: string }) => (
  <section className="be-aprender__parte be-aprender__idea">
    <h2>Cuándo consultar</h2>
    <p>{texto}</p>
  </section>
);
const Sigue = ({ href, que }: { href: string; que: string }) => (
  <p className="be-aprender__sigue">
    <Enlace href={href} className="be-boton">
      Seguir con «{que}»
    </Enlace>
  </p>
);

/** Las fuentes y lo que quedó sin comprobar: guardado, para quien quiera revisarlo. */
function DeDondeSale({ tema }: { tema: Tema }) {
  const [abierto, setAbierto] = useState(false);
  const fuentes = tema.fuentes;
  return (
    <section className="be-aprender__parte">
      <button type="button" className="be-boton be-boton--secundario" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        De dónde sale y qué falta comprobar
        <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} />
      </button>
      {abierto ? (
        <div className="be-aprender__fuentes">
          {tema.falta ? <p>{tema.falta}</p> : null}
          <ul>
            {fuentes.map((f) => (
              <UnaFuente key={`${f.t}${f.url ?? ''}`} fuente={f} />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
const UnaFuente = ({ fuente: { t, url, dice } }: { fuente: Fuente }) => (
  <li>
    {url ? (
      <a href={url} target="_blank" rel="noopener noreferrer">
        {t}
      </a>
    ) : (
      t
    )}
    {dice ? <span>{dice}</span> : null}
  </li>
);
