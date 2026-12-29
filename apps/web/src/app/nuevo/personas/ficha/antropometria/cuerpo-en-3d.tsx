'use client';

/**
 * Su cuerpo en 3D, armado con las medidas de sus tomas: la ventana que lo muestra y la puerta para abrirla.
 * - **El visor es una página aparte** (`public/cuerpo-a-medida/`, que se arma afuera del repositorio): va en un marco del mismo sitio, con sus
 *   mismas reglas de seguridad, y no pide ni guarda nada. Las medidas se las pasa esta ventana; al cerrarla no queda nada de la persona.
 * - **Es para mirar.** Nada de lo que se toca adentro cambia una toma.
 * - **Con las dos figuras se ve otro cuerpo:** si nada dice cuál es la suya, primero se elige.
 * - **Lo que hizo en esas fechas** (comidas y sesiones) va al lado solo si lo comparte, y llega después: la figura no lo espera.
 */
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { observacionesDeLasTomas } from '../../../../pro/advisees/graficos/antropometria/tomas';
import { Falla } from '../../../piezas/falla';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { Ventana } from '../../../piezas/ventana';
import { elDiaCivil, type Area } from '../../lectura';
import { elPrimerDia, type Muestra } from '../general/mirada';
import { useLosDatos } from '../general/usar-datos';
import { useFicha } from '../usar-ficha';
import { cuantasVan, cuerpoAMedida, losHabitos, POR_QUE_NO, type CuerpoAMedida, type HabitosDeLaFigura, type TomaDeLaFigura } from './a-medida';
import { QueFigura } from './figura-con-medidas';
import { hrefDeMirando, leerMirando, type Mirando } from './lectura';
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
  const cual = [sinComidas ? 'sus comidas' : null, sinSesiones ? 'sus sesiones' : null].filter(Boolean).join(' ni ');
  const reintentar = () => {
    if (sinComidas) deComer.forEach((c) => (c.falla ? c.reintentar() : undefined));
    if (sinSesiones) comoEntreno.reintentar();
  };
  return (
    <>
      {cual ? <Falla texto={`No se pudieron leer ${cual}. El cuerpo está igual.`} reintentar={reintentar} /> : null}
      <Visor key={JSON.stringify(cuerpo)} cuerpo={cuerpo} habitos={habitos} alCerrar={alCerrar} />
    </>
  );
}

/** Lo que el visor lee de su marco (`window.frameElement.ficha`). */
interface LoDeLaFicha {
  readonly sexo: 'm' | 'h';
  /** El día de hoy en la zona de BE: el reloj de quien mira puede ir por otro. */
  readonly hoy: string;
  readonly tomas: readonly (TomaDeLaFigura & { readonly fecha: string })[];
  habitos: HabitosDeLaFigura | null;
  readonly cerrar: () => void;
}
type ElMarco = HTMLIFrameElement & { ficha?: LoDeLaFicha };
type LaDelVisor = Window & { readonly VISOR?: { readonly habitos: (h: HabitosDeLaFigura | null) => void } };
const EL_VISOR = '/cuerpo-a-medida/marco.html';

function Visor({ cuerpo, habitos, alCerrar }: { cuerpo: ElCuerpo; habitos: HabitosDeLaFigura | null; alCerrar: () => void }) {
  const { hoy } = useFicha();
  const marco = useRef<ElMarco>(null);
  const [intento, setIntento] = useState(0);
  const [noLlego, setNoLlego] = useState(false);
  const loUltimo = useRef({ cuerpo, habitos, alCerrar, hoy });
  useEffect(() => {
    loUltimo.current = { cuerpo, habitos, alCerrar, hoy };
  });
  useEffect(() => {
    let sigue = true;
    fetch(EL_VISOR)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((pagina) => {
        const m = marco.current;
        if (!sigue || !m) return;
        const { cuerpo: suyo, habitos: los, hoy: elDia } = loUltimo.current;
        m.ficha = { sexo: suyo.sexo, hoy: elDia, tomas: suyo.tomas.map((t) => ({ ...t, fecha: elDiaCivil(t.dia, elDia) })), habitos: los, cerrar: () => loUltimo.current.alCerrar() };
        m.srcdoc = pagina;
      })
      .catch(() => (sigue ? setNoLlego(true) : undefined));
    return () => {
      sigue = false;
    };
  }, [intento]);
  useEffect(() => {
    const m = marco.current;
    if (!m?.ficha) return;
    m.ficha.habitos = habitos;
    (m.contentWindow as LaDelVisor | null)?.VISOR?.habitos(habitos);
  }, [habitos]);
  const deNuevo = () => {
    setNoLlego(false);
    setIntento((n) => n + 1);
  };
  return noLlego ? <Falla texto="No se pudo abrir el cuerpo en 3D." reintentar={deNuevo} /> : <iframe ref={marco} className="be-cuerpo3d__visor" aria-label="El cuerpo en 3D, con sus medidas y sus músculos" />;
}
