'use client';

/**
 * Su cuerpo en 3D, armado con las medidas de sus tomas: la ventana que lo muestra y la puerta para abrirla.
 * - **El visor es una página aparte** (`public/cuerpo-a-medida/`, que se arma afuera del repositorio): va en un marco del mismo sitio, con sus
 *   mismas reglas de seguridad, y no pide ni guarda nada. Las medidas se las pasa esta ventana; al cerrarla no queda nada de la persona.
 * - **Es para mirar.** Nada de lo que se toca adentro cambia una toma.
 * - **Con las dos figuras se ve otro cuerpo:** si nada dice cuál es la suya, primero se elige.
 * - **Lo que hizo en esas fechas** (comidas y sesiones) va al lado solo si lo comparte, y llega después: la figura no lo espera.
 * - **Lo que trabajó cada músculo** (`lo-entrenado.ts`) sale de esas mismas sesiones. Las fotos de los ejercicios se piden al abrir uno.
 */
import { sumarDias, type IdDeZonaMuscular } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { observacionesDeLasTomas } from '../../../../pro/advisees/graficos/antropometria/tomas';
import { useElCatalogo } from '../../../datos/catalogo';
import { useLosEjercicios } from '../../../datos/plantillas';
import { tramosDe, useSusSesiones } from '../../../datos/seguimiento';
import { Falla } from '../../../piezas/falla';
import { useFotoSinFondo } from '../../../piezas/foto-sin-fondo';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { Ventana } from '../../../piezas/ventana';
import { elDiaCivil, type Area } from '../../lectura';
import { sesionesDe, zonasDelCatalogo } from '../general/entrenamiento';
import { elPrimerDia, type Muestra } from '../general/mirada';
import { comoLlego, useLosDatos } from '../general/usar-datos';
import { useFicha } from '../usar-ficha';
import { cuantasVan, cuerpoAMedida, losHabitos, POR_QUE_NO, type CuerpoAMedida, type HabitosDeLaFigura, type TomaDeLaFigura } from './a-medida';
import { QueFigura } from './figura-con-medidas';
import { hrefDeMirando, leerMirando, type Mirando } from './lectura';
import { enPalabras, loEntrenado, type LoEntrenado, type MusculoEntrenado, type SemanasDelMapa } from './lo-entrenado';
import type { LoLeido } from './usar-lo-leido';
import './cuerpo-en-3d.css';

type Debajo = { readonly mirando: Mirando; readonly toma: string | null };
const EN_LA_DIRECCION: EnLaDireccion<Debajo> = {
  parametro: 'cuerpo',
  leer: (p) => ({ mirando: leerMirando(p), toma: p.get('toma') || null }),
  href: ({ mirando, toma }, abierto) => `${hrefDeMirando(mirando, toma)}${abierto ? '&cuerpo=3d' : ''}`,
};
export const useCuerpoEn3D = () => useEnLaDireccion(EN_LA_DIRECCION, useSearchParams());
export type ElCuerpoEn3D = ReturnType<typeof useCuerpoEn3D>;

type ElCuerpo = Extract<CuerpoAMedida, { tipo: 'cuerpo' }>;
const lasEdades = (evolucion: LoLeido['evolucion']) => observacionesDeLasTomas(evolucion).flatMap((o) => (o.metrica === 'edad' ? [{ dia: o.fecha, valor: o.valor }] : []));
/** Con la figura que se está mirando, se sepa o no que es la suya: si alcanza para armarlo no depende de cuál sea. */
const useElCuerpo = ({ tomas, medidas, evolucion, figura }: LoLeido): CuerpoAMedida => useMemo(() => cuerpoAMedida({ tomas, medidas, figura, edades: lasEdades(evolucion) }), [tomas, medidas, evolucion, figura]);

/** Al pie de la figura: el botón, o qué falta para poder armarlo. */
export function VerloEn3D({ leido, alAbrir }: { leido: LoLeido; alAbrir: () => void }) {
  const cuerpo = useElCuerpo(leido);
  if (cuerpo.tipo === 'no')
    return (
      <p className="be-nota">
        <strong>En 3D.</strong> {POR_QUE_NO[cuerpo.por]}
      </p>
    );
  return (
    <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={alAbrir}>
      Verlo en 3D
    </button>
  );
}

export function CuerpoEn3D({ leido, alCerrar }: { leido: LoLeido; alCerrar: () => void }) {
  const cuerpo = useElCuerpo(leido);
  const van = cuerpo.tipo === 'cuerpo' ? cuantasVan(cuerpo) : '';
  return (
    // El visor es siempre Azul noche: la ventana también, para que sean una sola cosa.
    <div className="be-cuerpo3d" data-tema="azul-noche">
      <Ventana titulo="Su cuerpo en 3D" bajada={`Una aproximación armada con sus medidas. Lo que no se midió, se estima. ${van}`.trim()} ancho="grande" enLaDireccion alCerrar={alCerrar}>
        {cuerpo.tipo === 'no' ? (
          <p className="be-cuerpo3d__antes">{POR_QUE_NO[cuerpo.por]}</p>
        ) : !leido.figuraSabida ? (
          <div className="be-cuerpo3d__antes">
            <p>{POR_QUE_NO.figura}</p>
            <QueFigura sexo={leido.figura} sabida={false} alElegir={leido.alElegirFigura} />
          </div>
        ) : (
          <ConSusHabitos cuerpo={cuerpo} alCerrar={alCerrar} />
        )}
      </Ventana>
    </div>
  );
}

const SOLO: readonly Area[] = ['nutricion', 'entrenamiento'];
/** Las doce semanas de antes de la primera toma: sin ellas, el mapa de ese día no se sabría. */
const DIAS_DE_ANTES = 12 * 7;
const BANDAS: readonly Muestra[] = [
  { area: 'nutricion', que: 'kcal' },
  { area: 'nutricion', que: 'macros' },
];

function ConSusHabitos({ cuerpo, alCerrar }: { cuerpo: ElCuerpo; alCerrar: () => void }) {
  const { areas, hoy } = useFicha();
  const desde = cuerpo.tomas[0]!.dia;
  const rango = useMemo(() => ({ desde: desde < elPrimerDia(hoy) ? elPrimerDia(hoy) : desde, hasta: hoy }), [desde, hoy]);
  const { comido, comoComio, sesiones, comoEntreno } = useLosDatos(rango, BANDAS, SOLO);
  const { kcal, proteinas, carbohidratos, grasas } = comido;
  const deComer = Object.values(comoComio);
  const [come, entrena] = [areas.includes('nutricion'), areas.includes('entrenamiento')];
  const leyendo = (come && deComer.some((c) => c.leyendo)) || (entrena && comoEntreno.leyendo);
  const [sinComidas, sinSesiones] = [come && deComer.some((c) => c.falla), entrena && comoEntreno.falla !== null];
  const [conComidas, conSesiones] = [come && !sinComidas, entrena && !sinSesiones];
  const habitos = useMemo(
    () => (leyendo ? null : losHabitos({ desde, leidoDesde: rango.desde, hoy, comido: conComidas ? { kcal, proteinas, carbohidratos, grasas } : null, sesiones: conSesiones ? sesiones : null })),
    [leyendo, desde, rango, hoy, conComidas, conSesiones, kcal, proteinas, carbohidratos, grasas, sesiones],
  );
  const entrenado = useLoEntrenado(desde, entrena);
  const [mostrando, setMostrando] = useState(false);
  const cual = [sinComidas ? 'sus comidas' : null, sinSesiones ? 'sus sesiones' : null].filter(Boolean).join(' ni ');
  const reintentar = () => {
    if (sinComidas) deComer.forEach((c) => (c.falla ? c.reintentar() : undefined));
    if (sinSesiones) comoEntreno.reintentar();
  };
  return (
    <>
      {/* Mientras se lo muestra a la persona, no: es para quien lo prepara. */}
      {cual && !mostrando ? <Falla texto={`No se pudieron leer ${cual}. El cuerpo está igual.`} reintentar={reintentar} /> : null}
      <Visor key={JSON.stringify(cuerpo)} cuerpo={cuerpo} habitos={habitos} entrenado={entrenado} alMostrar={setMostrando} alCerrar={alCerrar} />
    </>
  );
}

/** Lo que trabajó cada músculo, como lo pide el visor. */
type LoDeLosMusculos =
  | { readonly tipo: 'leyendo' }
  | { readonly tipo: 'no'; readonly por: string; readonly reintentar?: () => void }
  | {
      readonly tipo: 'lista';
      /** Lo de antes no se leyó: no es que no haya. */
      readonly leidoDesde: string;
      readonly mapa: LoEntrenado['mapa'];
      readonly musculo: (zona: IdDeZonaMuscular, hasta: string, semanas: SemanasDelMapa) => (MusculoEntrenado & { readonly coincidio: ReturnType<typeof enPalabras> }) | null;
    };

/** `null`: sus sesiones no se ven desde acá. */
function useLoEntrenado(desde: string, entrena: boolean): LoDeLosMusculos | null {
  const quien = useFicha();
  const { hoy, token, sesionPerdida, vuelta } = quien;
  const tramos = useMemo(() => {
    const deAntes = sumarDias(desde, -DIAS_DE_ANTES);
    return entrena ? tramosDe({ desde: deAntes < elPrimerDia(hoy) ? elPrimerDia(hoy) : deAntes, hasta: hoy }, hoy) : null;
  }, [desde, entrena, hoy]);
  const leidas = useSusSesiones(quien, tramos, vuelta);
  const { lectura, releer } = useElCatalogo(token, sesionPerdida, entrena);
  const { leyendo, falla, reintentar } = comoLlego(leidas);
  const hayFalla = falla !== null;
  const loUltimo = useRef({ reintentar, releer });
  useEffect(() => {
    loUltimo.current = { reintentar, releer };
  });
  return useMemo(() => {
    if (!tramos) return null;
    if (hayFalla) return { tipo: 'no', por: 'No se pudieron leer sus sesiones.', reintentar: () => loUltimo.current.reintentar() };
    // Con la mitad del catálogo, de los demás ejercicios parecería que no trabajan ningún músculo.
    if (lectura.tipo === 'falla' || (lectura.tipo === 'lista' && !lectura.valor.completo)) return { tipo: 'no', por: 'No se pudo leer qué músculos trabaja cada ejercicio.', reintentar: () => loUltimo.current.releer(true) };
    if (leyendo || lectura.tipo !== 'lista') return { tipo: 'leyendo' };
    const { ejercicios } = lectura.valor;
    const sesiones = sesionesDe(
      leidas.tramos.flatMap((t) => t.valor.registeredExecutions),
      ejercicios,
    );
    // Los trimestres se leen enteros: lo que vino de más también vale.
    const leidoDesde = tramos[0]!.desde;
    const lo = loEntrenado({ sesiones, zonas: zonasDelCatalogo(ejercicios), leidoDesde, hoy });
    if (!lo) return { tipo: 'no', por: 'Todavía no registró sesiones.' };
    return {
      tipo: 'lista',
      leidoDesde,
      mapa: lo.mapa,
      musculo: (zona, hasta, semanas) => {
        const suyo = lo.musculo(zona, hasta, semanas);
        return suyo && { ...suyo, coincidio: enPalabras(suyo) };
      },
    };
  }, [tramos, hayFalla, lectura, leyendo, leidas.tramos, hoy]);
}

/** Lo que el visor lee de su marco (`window.frameElement.ficha`). */
interface LoDeLaFicha {
  readonly sexo: 'm' | 'h';
  /** El día de hoy en la zona de BE: el reloj de quien mira puede ir por otro. */
  readonly hoy: string;
  readonly tomas: readonly (TomaDeLaFigura & { readonly fecha: string })[];
  habitos: HabitosDeLaFigura | null;
  entrenado: LoDeLosMusculos | null;
  /** «10 dic»: como se dice un día en la ficha. */
  readonly dia: (dia: string) => string;
  /** Pide las fotos de esos ejercicios: llegan de a una, por `VISOR.foto`. */
  readonly pedirFotos: (ejercicios: readonly string[]) => void;
  /** Empezó o terminó «Mostrárselo». */
  readonly mostrando: (si: boolean) => void;
  readonly cerrar: () => void;
}
type ElMarco = HTMLIFrameElement & { ficha?: LoDeLaFicha };
type LaDelVisor = Window & {
  readonly VISOR?: {
    readonly habitos: (h: HabitosDeLaFigura | null) => void;
    readonly entrenado: (e: LoDeLosMusculos | null) => void;
    /** `null`: no tiene, o no se pudo leer. */
    readonly foto: (ejercicio: string, src: string | null) => void;
  };
};
const EL_VISOR = '/cuerpo-a-medida/marco.html';

function Visor({ cuerpo, habitos, entrenado, alMostrar, alCerrar }: { cuerpo: ElCuerpo; habitos: HabitosDeLaFigura | null; entrenado: LoDeLosMusculos | null; alMostrar: (si: boolean) => void; alCerrar: () => void }) {
  const { hoy } = useFicha();
  const marco = useRef<ElMarco>(null);
  const [intento, setIntento] = useState(0);
  const [noLlego, setNoLlego] = useState(false);
  const [conFoto, setConFoto] = useState<readonly string[]>([]);
  const loUltimo = useRef({ cuerpo, habitos, entrenado, alCerrar, hoy });
  useEffect(() => {
    loUltimo.current = { cuerpo, habitos, entrenado, alCerrar, hoy };
  });
  useEffect(() => {
    let sigue = true;
    fetch(EL_VISOR)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((pagina) => {
        const m = marco.current;
        if (!sigue || !m) return;
        const { cuerpo: suyo, habitos: los, entrenado: loSuyo, hoy: elDia } = loUltimo.current;
        const dia = (d: string): string => elDiaCivil(d, elDia);
        const pedirFotos = (ids: readonly string[]) => setConFoto((ya) => (ids.every((x) => ya.includes(x)) ? ya : [...new Set([...ya, ...ids])]));
        m.ficha = { sexo: suyo.sexo, hoy: elDia, tomas: suyo.tomas.map((t) => ({ ...t, fecha: dia(t.dia) })), habitos: los, entrenado: loSuyo, dia, pedirFotos, mostrando: alMostrar, cerrar: () => loUltimo.current.alCerrar() };
        m.srcdoc = pagina;
      })
      .catch(() => (sigue ? setNoLlego(true) : undefined));
    return () => {
      sigue = false;
      alMostrar(false);
    };
  }, [intento, alMostrar]);
  useEffect(() => {
    const m = marco.current;
    if (!m?.ficha) return;
    m.ficha.habitos = habitos;
    (m.contentWindow as LaDelVisor | null)?.VISOR?.habitos(habitos);
  }, [habitos]);
  useEffect(() => {
    const m = marco.current;
    if (!m?.ficha) return;
    m.ficha.entrenado = entrenado;
    (m.contentWindow as LaDelVisor | null)?.VISOR?.entrenado(entrenado);
  }, [entrenado]);
  const alTenerla = useCallback((id: string, src: string | null) => (marco.current?.contentWindow as LaDelVisor | null)?.VISOR?.foto(id, src), []);
  const deNuevo = () => {
    setNoLlego(false);
    setIntento((n) => n + 1);
  };
  if (noLlego) return <Falla texto="No se pudo abrir el cuerpo en 3D." reintentar={deNuevo} />;
  return (
    <>
      <iframe ref={marco} className="be-cuerpo3d__visor" aria-label="El cuerpo en 3D, con sus medidas y sus músculos" />
      <LasFotos ejercicios={conFoto} alTenerla={alTenerla} />
    </>
  );
}

type AlTenerla = (ejercicio: string, src: string | null) => void;
/** Las fotos de los ejercicios que mira el visor: se leen acá, con la sesión de la ficha, y se le pasan listas. */
function LasFotos({ ejercicios, alTenerla }: { ejercicios: readonly string[]; alTenerla: AlTenerla }) {
  const { token, sesionPerdida } = useFicha();
  const { ficha } = useLosEjercicios(token, ejercicios, sesionPerdida);
  return ejercicios.map((id) => {
    const suya = ficha(id);
    return suya === undefined ? null : <UnaFoto key={id} id={id} medioId={suya?.image?.mediaId ?? null} alTenerla={alTenerla} />;
  });
}
function UnaFoto({ id, medioId, alTenerla }: { id: string; medioId: string | null; alTenerla: AlTenerla }) {
  const { token, sesionPerdida } = useFicha();
  const foto = useFotoSinFondo(token, medioId, 'thumbnail', sesionPerdida);
  const src = foto.tipo === 'lista' ? foto.src : null;
  const seSabe = medioId === null || foto.tipo !== 'espera';
  useEffect(() => {
    if (seSabe) alTenerla(id, src);
  }, [seSabe, id, src, alTenerla]);
  return null;
}
