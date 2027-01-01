'use client';

/**
 * La máquina que se escaneó: dónde está, qué se hace ahí, cómo es el movimiento y qué músculos trabajan.
 * - Se cuenta que se abrió, una vez por visita, y nada más: ni quién fue ni desde dónde. Acá no se guarda nada.
 * - El cuerpo en movimiento se trae solo si hay uno para ese ejercicio; si no, o hasta que llega, se ve la foto.
 */
import { codigoALaVista, LARGO_DEL_CODIGO_DE_MAQUINA, RUTA_DE_LA_MAQUINA, type MaquinaPublica } from '@be/domain';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { adelantarElCuerpo, CREDITO_DEL_CUERPO, CuerpoEnMovimiento, type Cual } from '../../../components/portada/cuerpo-en-movimiento';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { api } from '../../../lib/api';
import { useALaVista, useImagenDeRutaFirmada } from '../../../lib/medios';
import { Campo } from '../../nuevo/piezas/campo';
import { Segmento, useLoQueSigue } from '../../nuevo/piezas/segmento';
import { DondeEsta } from './donde-esta';
import { hayQueNombrarlo, loPedido, porQueNoAbre, SIN_CONTAR, susMusculos, type EjercicioDeLaMaquina } from './lectura';

type Lectura = { readonly tipo: 'cargando' } | { readonly tipo: 'lista'; readonly maquina: MaquinaPublica } | { readonly tipo: 'no-esta' } | { readonly tipo: 'falla'; readonly texto: string };

const CUERPOS: readonly { readonly valor: Cual; readonly texto: string }[] = [
  { valor: 'mujer', texto: 'Ella' },
  { valor: 'hombre', texto: 'Él' },
];

/** La misma dirección del QR, para el botón que abre la app instalada. */
const paraAbrirLaApp = (codigo: string) => `be://abrir/maquina?c=${codigo}`;

/** Las que ya se contaron en esta visita: reintentar o volver con «atrás» no suma otra. */
const contadas = new Set<string>();

export function LaMaquina() {
  const parametros = useSearchParams();
  const pedido = loPedido(parametros.get('c'));
  const codigo = pedido.tipo === 'codigo' ? pedido.codigo : null;
  const mirando = parametros.has(SIN_CONTAR);
  const [vez, setVez] = useState(0);
  const [lectura, setLectura] = useState<Lectura>({ tipo: 'cargando' });
  /** Al reintentar, el aviso se queda hasta que hay respuesta: si se fuera, quien usa teclado perdería el lugar. */
  const [probando, setProbando] = useState(false);

  // Casi todos los ejercicios tienen su movimiento: empieza a bajar junto con la máquina, no después.
  useEffect(() => {
    if (codigo) void adelantarElCuerpo('mujer');
  }, [codigo]);

  useEffect(() => {
    if (!codigo) return;
    let vigente = true;
    setLectura((l) => (vez > 0 && l.tipo === 'falla' ? l : { tipo: 'cargando' }));
    void api.consultarMaquina(codigo).then((r) => {
      if (!vigente) return;
      setProbando(false);
      if (!r.ok) return setLectura(r.tipo === 'API' && r.status === 404 ? { tipo: 'no-esta' } : { tipo: 'falla', texto: porQueNoAbre(r) });
      setLectura({ tipo: 'lista', maquina: r.datos.data });
      if (mirando || contadas.has(codigo)) return;
      contadas.add(codigo);
      void api.contarAperturaDeMaquina(codigo);
    });
    return () => {
      vigente = false;
    };
  }, [codigo, mirando, vez]);

  if (pedido.tipo !== 'codigo') return <EscribirElCodigo titulo={pedido.tipo === 'nada' ? '¿Qué máquina es?' : 'Ese código no es de una máquina'} />;
  if (lectura.tipo === 'no-esta') return <EscribirElCodigo titulo="No encontramos esa máquina" explica={`Con el código ${codigoALaVista(pedido.codigo)} no hay ninguna: puede que el gimnasio la haya sacado.`} />;
  if (lectura.tipo === 'falla') {
    return (
      <div className="maq-aviso" role="alert">
        <h1>No pudimos abrir la máquina</h1>
        <p>{lectura.texto}</p>
        <button
          type="button"
          className="be-boton"
          aria-disabled={probando || undefined}
          onClick={() => {
            if (probando) return;
            setProbando(true);
            setVez((v) => v + 1);
          }}
        >
          {probando ? 'Buscando…' : 'Reintentar'}
        </button>
      </div>
    );
  }
  if (lectura.tipo === 'cargando') {
    return (
      <div className="maq-hoja" role="status">
        <span className="visualmente-oculto">Buscando la máquina…</span>
        <span className="be-espera maq-espera-titulo" aria-hidden="true" />
        <span className="be-espera maq-espera-cuerpo" aria-hidden="true" />
      </div>
    );
  }
  return <Hoja key={lectura.maquina.code} maquina={lectura.maquina} enfocar={vez > 0} />;
}

export function Hoja({ maquina, enfocar }: { maquina: MaquinaPublica; enfocar: boolean }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (enfocar) titulo.current?.focus();
  }, [enfocar]);
  const [elegido, setElegido] = useState(0);
  const [quien, setQuien] = useState<Cual>('mujer');
  const ejercicio = maquina.exercises[elegido] ?? maquina.exercises[0];
  const seMueven = useLosQueSeMueven();
  if (!ejercicio) return null;
  const { principales, acompanan, encendidos } = susMusculos(ejercicio.muscleZones);
  const varios = maquina.exercises.length > 1;
  const seMueve = seMueven?.has(ejercicio.name) ?? false;
  const foto = <Foto key={ejercicio.exerciseId} clave={claveDe(maquina, ejercicio)} ejercicio={ejercicio} />;
  return (
    <article className="maq-hoja">
      <header>
        <p className="maq-donde">
          {maquina.gym.name}
          {maquina.spot ? <span>{maquina.spot}</span> : null}
        </p>
        <h1 ref={titulo} tabIndex={-1}>
          {maquina.name}
        </h1>
      </header>
      <div className="maq-ver">
        <div className="maq-escenario">
          {seMueve ? <Segmento className="maq-quien" etiqueta="Qué cuerpo lo hace" valor={quien} opciones={CUERPOS} alElegir={setQuien} /> : null}
          {seMueve ? (
            <CuerpoEnMovimiento ejercicio={ejercicio.name} quien={quien} musculos={encendidos} lleva={null}>
              {foto}
            </CuerpoEnMovimiento>
          ) : (
            <div className="maq-quieta">{foto}</div>
          )}
        </div>
        {varios ? <LosEjercicios maquina={maquina} elegido={elegido} alElegir={setElegido} /> : null}
      </div>
      <div className="maq-dice">
        {varios || hayQueNombrarlo(maquina, ejercicio) ? <h2>{ejercicio.name}</h2> : null}
        {principales.length > 0 ? (
          <dl className="maq-musculos">
            <div>
              <dt>Trabajan</dt>
              <dd>{principales.join(' · ')}</dd>
            </div>
            {acompanan.length > 0 ? (
              <div data-acompanan="">
                <dt>Acompañan</dt>
                <dd>{acompanan.join(' · ')}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        {seMueve && principales.length > 0 ? <p className="maq-guia">Se encienden más fuerte al empujar y más suave al volver. Es una guía visual, no una medición.</p> : null}
        {maquina.onFloorPlan ? <DondeEsta codigo={maquina.code} nombre={maquina.name} ejercicio={ejercicio.name} /> : null}
        <section className="maq-seguir" aria-labelledby="titulo-seguir">
          <h2 id="titulo-seguir">¿Entrenás con BE?</h2>
          <p>Tus series, tus kilos y tus descansos están en la app.</p>
          <a className="be-boton" href={paraAbrirLaApp(maquina.code)} data-abrir-be>
            Abrir BE
          </a>
          <Enlace className="be-boton be-boton--secundario" href="/#la-app">
            Todavía no la tengo
          </Enlace>
        </section>
        <p className="maq-credito">
          Código {codigoALaVista(maquina.code)}.{ejercicio.image ? ` Imagen: ${ejercicio.image.authorship}.` : ''}
          {seMueve ? ` ${CREDITO_DEL_CUERPO}` : ''}
        </p>
      </div>
    </article>
  );
}

/** Lo que se hace en esta máquina, en fotos: se elige una sola, así que con teclado es una sola parada y se recorre con las flechas. */
function LosEjercicios({ maquina, elegido, alElegir }: { maquina: MaquinaPublica; elegido: number; alElegir: (i: number) => void }) {
  const nombre = useId();
  const sigue = useLoQueSigue<HTMLFieldSetElement>(String(elegido), maquina.code);
  return (
    <fieldset {...sigue} className="maq-tira">
      <legend className="visualmente-oculto">Qué se hace en esta máquina</legend>
      {maquina.exercises.map((e, i) => (
        <label key={e.exerciseId}>
          <input type="radio" name={nombre} checked={i === elegido} onChange={() => alElegir(i)} />
          <Miniatura clave={claveDe(maquina, e)} ejercicio={e} />
          <span>{e.name}</span>
        </label>
      ))}
    </fieldset>
  );
}

const claveDe = (maquina: MaquinaPublica, e: EjercicioDeLaMaquina) => `${maquina.code}|${e.exerciseId}`;

function Miniatura({ clave, ejercicio }: { clave: string; ejercicio: EjercicioDeLaMaquina }) {
  const { ref, aLaVista } = useALaVista<HTMLSpanElement>(ejercicio.image !== null);
  const estado = useImagenDeRutaFirmada(ejercicio.image ? `${clave}|chica` : null, ejercicio.image?.thumbnail, aLaVista);
  return (
    <span ref={ref} className={`maq-tira__foto ${estado.tipo === 'cargando' ? 'be-espera' : ''}`}>
      {/* El nombre va al lado: la foto no suma otra lectura. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {estado.tipo === 'lista' ? <img src={estado.dataUrl} alt="" decoding="async" /> : estado.tipo === 'cargando' ? null : <Icono nombre="entrenamiento" tamano={20} />}
    </span>
  );
}

/** La foto grande y, hasta que llega, la chica: pesa poco y suele estar ya en la tira. */
function Foto({ clave, ejercicio }: { clave: string; ejercicio: EjercicioDeLaMaquina }) {
  const grande = useImagenDeRutaFirmada(ejercicio.image ? clave : null, ejercicio.image?.large);
  const chica = useImagenDeRutaFirmada(ejercicio.image ? `${clave}|chica` : null, ejercicio.image?.thumbnail);
  const estado = grande.tipo === 'lista' ? grande : chica.tipo === 'lista' ? chica : grande;
  if (estado.tipo === 'cargando') return <span className="be-espera maq-espera-foto" aria-hidden="true" />;
  if (estado.tipo !== 'lista') return <Icono nombre="entrenamiento" tamano={20} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={estado.dataUrl} alt={ejercicio.image?.altText ?? ''} decoding="async" />;
}

/** Los ejercicios que el cuerpo sabe hacer: sin mirarlo antes se bajaría el cuerpo para nada. `null`: todavía no se sabe. */
function useLosQueSeMueven(): ReadonlySet<string> | null {
  const [cuales, setCuales] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => {
    let vigente = true;
    void fetch('/cuerpo-3d/indice.json')
      .then(async (r) => (r.ok ? ((await r.json()) as { ejercicios: readonly string[] }).ejercicios : []))
      .catch(() => [])
      .then((l) => vigente && setCuales(new Set(l)));
    return () => {
      vigente = false;
    };
  }, []);
  return cuales;
}

/** Sin un código que sirva, se lo puede escribir: está impreso debajo del QR. */
function EscribirElCodigo({ titulo, explica = null }: { titulo: string; explica?: string | null }) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const abrir = (e: FormEvent) => {
    e.preventDefault();
    const p = loPedido(texto);
    if (p.tipo !== 'codigo') return setError(`Son ${LARGO_DEL_CODIGO_DE_MAQUINA} letras y números. Fijate que estén todos.`);
    router.replace(`${RUTA_DE_LA_MAQUINA}?c=${p.codigo}`);
  };
  return (
    <form className="maq-aviso" onSubmit={abrir} noValidate>
      <h1>{titulo}</h1>
      <p>{explica ?? 'Escaneá el QR que tiene pegado, o escribí el código que está debajo.'}</p>
      <Campo
        etiqueta="Código de la máquina"
        valor={texto}
        alCambiar={(v) => {
          setTexto(v);
          setError(null);
        }}
        // Con lugar para los espacios o los guiones con que se lo escriba.
        maximo={LARGO_DEL_CODIGO_DE_MAQUINA + 4}
        error={error}
      />
      <button type="submit" className="be-boton">
        Ver la máquina
      </button>
    </form>
  );
}
