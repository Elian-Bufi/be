'use client';

/**
 * La máquina que se escaneó: dónde está, qué se hace ahí, cómo es el movimiento y qué músculos trabajan.
 * - Se cuenta que se abrió, una vez por visita, y nada más: ni quién fue ni desde dónde. Acá no se guarda nada.
 * - El cuerpo en movimiento se trae solo si hay uno para ese ejercicio; si no, o hasta que llega, se ve la foto.
 */
import { codigoALaVista, LARGO_DEL_CODIGO_DE_MAQUINA, RUTA_DE_LA_MAQUINA, type MaquinaPublica } from '@be/domain';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { CREDITO_DEL_CUERPO, CuerpoEnMovimiento, type Cual } from '../../../components/portada/cuerpo-en-movimiento';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { api } from '../../../lib/api';
import { useALaVista, usarLaQueViene, useImagenDeRutaFirmada } from '../../../lib/medios';
import { Campo } from '../../nuevo/piezas/campo';
import { Segmento, useLoQueSigue } from '../../nuevo/piezas/segmento';
import { sinFondo } from '../../nuevo/piezas/sin-fondo';
import { DondeEsta } from './donde-esta';
import { hayQueNombrarlo, loPedido, porQueNoAbre, SIN_CONTAR, susMusculos, type EjercicioDeLaMaquina } from './lectura';
import { laQueViene, laQueYaEsta, lasFotosQueVienen, losCuerposQueYaEstan, porDondeIba, type PorDondeIba } from './ya';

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
  // Casi siempre ya está: la pidió la primera hoja, mientras bajaba todo esto.
  const [lectura, setLectura] = useState<Lectura>(() => {
    const maquina = laQueYaEsta(codigo);
    return maquina ? { tipo: 'lista', maquina } : { tipo: 'cargando' };
  });
  /** Al reintentar, el aviso se queda hasta que hay respuesta: si se fuera, quien usa teclado perdería el lugar. */
  const [probando, setProbando] = useState(false);

  useEffect(() => {
    if (!codigo) return;
    let vigente = true;
    setLectura((l) => ((vez > 0 && l.tipo === 'falla') || (l.tipo === 'lista' && l.maquina.code === codigo) ? l : { tipo: 'cargando' }));
    void (async () => {
      let maquina = vez === 0 ? await laQueViene(codigo) : null;
      if (!vigente) return;
      if (!maquina) {
        const r = await api.consultarMaquina(codigo);
        if (!vigente) return;
        setProbando(false);
        if (!r.ok) return setLectura(r.tipo === 'API' && r.status === 404 ? { tipo: 'no-esta' } : { tipo: 'falla', texto: porQueNoAbre(r) });
        maquina = r.datos.data;
      }
      const llego = maquina;
      setLectura((l) => (l.tipo === 'lista' && l.maquina.code === llego.code ? l : { tipo: 'lista', maquina: llego }));
      if (mirando || contadas.has(codigo)) return;
      contadas.add(codigo);
      void api.contarAperturaDeMaquina(codigo);
    })();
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
  // Lo que la primera hoja ya bajó, y por dónde iba quien la estaba mirando. Se mira una vez, antes de ocupar su lugar.
  const [antes] = useState(() => {
    const fotos = lasFotosQueVienen(maquina.code);
    for (const e of maquina.exercises)
      for (const [cual, ruta] of [[e.exerciseId, e.image?.large], [`${e.exerciseId}|chica`, e.image?.thumbnail]] as const) {
        const viene = fotos.get(cual);
        if (viene && ruta) usarLaQueViene(`${maquina.code}|${cual}`, viene, ruta);
      }
    return porDondeIba();
  });
  const [elegido, setElegido] = useState(antes?.elegido ?? 0);
  const [quien, setQuien] = useState<Cual>('mujer');
  const ejercicio = maquina.exercises[elegido] ?? maquina.exercises[0];
  const seMueven = useLosQueSeMueven(maquina.code);
  /** La figura pesa mucho más que la foto: empieza a bajar cuando la foto ya está. */
  const [hayFoto, setHayFoto] = useState(false);
  const alLlegar = useCallback(() => setHayFoto(true), []);
  if (!ejercicio) return null;
  const { principales, acompanan, encendidos } = susMusculos(ejercicio.muscleZones);
  const varios = maquina.exercises.length > 1;
  // Mientras no se sabe, se le guarda el lugar: casi todos se mueven.
  const noSeMueve = seMueven !== null && !seMueven.has(ejercicio.name);
  const seMueve = seMueven !== null && !noSeMueve;
  const foto = <Foto key={ejercicio.exerciseId} clave={claveDe(maquina, ejercicio)} ejercicio={ejercicio} alLlegar={alLlegar} />;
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
          {noSeMueve ? (
            <div className="maq-quieta">{foto}</div>
          ) : (
            <>
              <Segmento className={`maq-quien ${seMueve ? '' : 'maq-por-venir'}`} etiqueta="Qué cuerpo lo hace" valor={quien} opciones={CUERPOS} alElegir={setQuien} />
              <CuerpoEnMovimiento ejercicio={ejercicio.name} quien={quien} musculos={encendidos} lleva={null} espera={!seMueve || !hayFoto}>
                {foto}
              </CuerpoEnMovimiento>
            </>
          )}
        </div>
        {varios ? <LosEjercicios maquina={maquina} elegido={elegido} alElegir={setElegido} antes={antes} /> : null}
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
          <Enlace className="be-boton be-boton--secundario" href="/#la-app" prefetch={false}>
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
function LosEjercicios({ maquina, elegido, alElegir, antes }: { maquina: MaquinaPublica; elegido: number; alElegir: (i: number) => void; antes: PorDondeIba | null }) {
  const nombre = useId();
  const sigue = useLoQueSigue<HTMLFieldSetElement>(String(elegido), maquina.code);
  const tira = sigue.ref;
  // Después del ajuste de `useLoQueSigue`: la tira queda donde la persona la había dejado.
  useLayoutEffect(() => {
    if (!antes || !tira.current) return;
    tira.current.scrollTo({ left: antes.corrida, behavior: 'instant' });
    if (antes.enfocada) tira.current.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true });
  }, [antes, tira]);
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

/** Las fotos van sin su fondo blanco, paradas en el escenario. De a una, para no trabar lo que se está tocando. */
let enFila: Promise<unknown> = Promise.resolve();
const recortar = (lado: number) => (foto: string) => {
  const esta = enFila.then(() => sinFondo(foto, lado)).then((f) => f.src);
  enFila = esta;
  return esta;
};
/** Las mismas medidas que usa la primera hoja (`public/abrir/maquina-primero.js`). */
const CHICA = recortar(400);
const GRANDE = recortar(800);

const claveDe = (maquina: MaquinaPublica, e: EjercicioDeLaMaquina) => `${maquina.code}|${e.exerciseId}`;

function Miniatura({ clave, ejercicio }: { clave: string; ejercicio: EjercicioDeLaMaquina }) {
  const { ref, aLaVista } = useALaVista<HTMLSpanElement>(ejercicio.image !== null);
  const estado = useImagenDeRutaFirmada(ejercicio.image ? `${clave}|chica` : null, ejercicio.image?.thumbnail, aLaVista, CHICA);
  return (
    <span ref={ref} className={`maq-tira__foto ${estado.tipo === 'cargando' ? 'be-espera' : ''}`}>
      {/* El nombre va al lado: la foto no suma otra lectura. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {estado.tipo === 'lista' ? <img src={estado.dataUrl} alt="" decoding="async" /> : estado.tipo === 'cargando' ? null : <Icono nombre="entrenamiento" tamano={20} />}
    </span>
  );
}

/** La foto grande y, hasta que llega, la chica: pesa poco y suele estar ya en la tira. */
function Foto({ clave, ejercicio, alLlegar }: { clave: string; ejercicio: EjercicioDeLaMaquina; alLlegar: () => void }) {
  const grande = useImagenDeRutaFirmada(ejercicio.image ? clave : null, ejercicio.image?.large, true, GRANDE);
  const chica = useImagenDeRutaFirmada(ejercicio.image ? `${clave}|chica` : null, ejercicio.image?.thumbnail, true, CHICA);
  const estado = grande.tipo === 'lista' ? grande : chica.tipo === 'lista' ? chica : grande;
  const yaNoBaja = grande.tipo !== 'cargando';
  useEffect(() => {
    if (yaNoBaja) alLlegar();
  }, [yaNoBaja, alLlegar]);
  if (estado.tipo === 'cargando') return <span className="be-espera maq-espera-foto" aria-hidden="true" />;
  if (estado.tipo !== 'lista') return <Icono nombre="entrenamiento" tamano={20} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={estado.dataUrl} alt={ejercicio.image?.altText ?? ''} decoding="sync" />;
}

/** Los ejercicios que el cuerpo sabe hacer: sin mirarlo antes se bajaría el cuerpo para nada. `null`: todavía no se sabe. */
function useLosQueSeMueven(codigo: string): ReadonlySet<string> | null {
  const [cuales, setCuales] = useState<ReadonlySet<string> | null>(() => {
    const ya = losCuerposQueYaEstan(codigo);
    return ya ? new Set(ya) : null;
  });
  const faltan = cuales === null;
  useEffect(() => {
    if (!faltan) return;
    let vigente = true;
    void fetch('/cuerpo-3d/indice.json')
      .then(async (r) => (r.ok ? ((await r.json()) as { ejercicios: readonly string[] }).ejercicios : []))
      .catch(() => [])
      .then((l) => vigente && setCuales(new Set(l)));
    return () => {
      vigente = false;
    };
  }, [faltan]);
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
