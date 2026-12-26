'use client';

/**
 * El marco de la ficha: quién es, las pestañas y, al lado, lo que se mira adentro de cada una. No se vuelve a montar al pasar de una
 * pestaña a otra: lo que se lee acá se lee una vez (`usar-ficha.ts`).
 * - **Una pestaña por área que se puede ver,** más General y Revisiones. La de un área sin acceso no está; si se llega por la
 *   dirección, se dice.
 * - **No se sabe por qué algo no se puede ver:** lo que no existe, lo ajeno y lo que la persona dejó de compartir se dicen igual.
 * - **Al volver a la pestaña** del navegador se vuelve a leer, en silencio.
 */
import { COPY_VINCULO, fechaCivil } from '@be/domain';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { Retrato } from '../../../../components/retrato';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { EsperandoSesion, useSesion } from '../../../../lib/sesion';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import { armarElDirectorio } from '../../../pro/directorio';
import { useElTablero, useLoPendienteDeTodas, useLosVinculos } from '../../datos/personas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { SegmentoDePaginas, useLoQueSigue } from '../../piezas/segmento';
import { useAlVolver } from '../../piezas/usar-al-volver';
import { AREA, AREAS, elDiaDe, juntar, RUTA_DE_PERSONAS, type Area } from '../lectura';
import { hrefDeFicha, PESTANAS, pestanaDe, RUTA_DE_LA_FICHA, vistaDe } from './rutas';
import { ProveedorDeLaFicha, type FichaAbierta } from './usar-ficha';

/** La zona de BE, hasta que la diga la lectura. */
const ZONA = 'America/Argentina/Buenos_Aires';

export function MarcoDeLaFicha({ children }: { children: ReactNode }) {
  const { token, sesionPerdida } = useSesionRequerida(RUTA_DE_LA_FICHA);
  const { sesion } = useSesion();
  const id = useSearchParams().get('id') ?? '';
  if (!token || !sesion) return <EsperandoSesion />;
  return (
    <LaFicha key={id} id={id} token={token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida}>
      {children}
    </LaFicha>
  );
}

function LaFicha({ id, token, identidadId, sesionPerdida, children }: { id: string; token: string; identidadId: string; sesionPerdida: SesionPerdida; children: ReactNode }) {
  const { delAsesorado } = useNombres();
  const vinculos = useLosVinculos(token, sesionPerdida);
  const pendiente = useLoPendienteDeTodas(token, sesionPerdida);
  const tablero = useElTablero(token, id || null, sesionPerdida);

  const releerVinculos = vinculos.releer;
  const releerPendiente = pendiente.releer;
  const releerTablero = tablero.enSilencio;
  const releer = useCallback(() => {
    releerVinculos(true);
    releerPendiente(true);
    releerTablero();
  }, [releerVinculos, releerPendiente, releerTablero]);
  useAlVolver(releer);

  const leidos = vinculos.lectura.tipo === 'lista' ? vinculos.lectura.valor : null;
  const loPendiente = pendiente.lectura.tipo === 'lista' ? pendiente.lectura.valor : null;
  const leido = tablero.lectura.tipo === 'lista' ? tablero.lectura.valor : null;
  const zona = loPendiente?.zona ?? ZONA;
  const hoy = loPendiente?.hoy ?? fechaCivil(new Date().toISOString(), zona);
  const suyos = useMemo(() => leidos?.vinculos.filter((v) => v.professional.identityId === identidadId && v.advisee.identityId === id) ?? [], [leidos, identidadId, id]);
  const persona = useMemo(() => juntar(armarElDirectorio(suyos, identidadId, delAsesorado), loPendiente)[0] ?? null, [suyos, identidadId, delAsesorado, loPendiente]);

  const ficha = useMemo<FichaAbierta | null>(() => {
    if (!persona || !leido) return null;
    const { nutrition, training, anthropometry } = leido.domains;
    const seVe: Readonly<Record<Area, boolean>> = { nutricion: nutrition.available, entrenamiento: training.available, antropometria: anthropometry.available };
    return { token, sesionPerdida, identidadId, id, nombre: persona.nombre, persona, vinculos: suyos, areas: AREAS.filter((a) => seVe[a]), tablero: leido, hoy, zona, releer, avisarSinAcceso: releer };
  }, [persona, leido, token, sesionPerdida, identidadId, id, suyos, hoy, zona, releer]);

  if (!ficha) {
    const falla = vinculos.lectura.tipo === 'falla' ? vinculos.lectura : tablero.lectura.tipo === 'falla' ? tablero.lectura : null;
    // Sin un vínculo no es suya; con la lectura cortada a mitad, puede ser de las que faltan.
    const noEsta = !id || (falla ? falla.motivo === 'NO_ESTA' : leidos !== null && leidos.completos && !persona);
    if (noEsta) return <NoSeVe />;
    if (falla) {
      return (
        <>
          <VolverAPersonas />
          <Falla
            texto={textoDelPorQue(falla.motivo, 'la ficha')}
            reintentar={() => {
              vinculos.releer();
              tablero.releer();
            }}
          />
        </>
      );
    }
    return <FichaQueViene nombre={persona?.nombre ?? null} id={id} />;
  }
  return (
    <ProveedorDeLaFicha value={ficha}>
      <Cabeza ficha={ficha} />
      {tablero.lectura.tipo === 'lista' && tablero.lectura.sinActualizar ? <Falla texto="No se pudo actualizar: lo que se ve es de la última vez que se leyó." reintentar={releer} /> : null}
      <SoloLoQueSeVe ficha={ficha}>{children}</SoloLoQueSeVe>
    </ProveedorDeLaFicha>
  );
}

function VolverAPersonas() {
  return (
    <Enlace href={RUTA_DE_PERSONAS} className="be-volver">
      <Icono nombre="volver" tamano={18} />
      Personas
    </Enlace>
  );
}

function NoSeVe() {
  return (
    <>
      <VolverAPersonas />
      <div className="be-vacio">
        <p>{COPY_VINCULO.recursoNoDisponible}</p>
        <Enlace href={RUTA_DE_PERSONAS} className="be-boton be-boton--secundario">
          Ver las personas que acompañás
        </Enlace>
      </div>
    </>
  );
}

function FichaQueViene({ nombre, id }: { nombre: string | null; id: string }) {
  return (
    <div className="be-ficha" aria-busy="true">
      <div className="be-ficha__quien">
        <Retrato nombre={nombre} identidad={nombre ? id : null} tamano="grande" />
        <h1>{nombre ?? 'Abriendo la ficha…'}</h1>
      </div>
      <span className="be-espera be-ficha__que-viene" aria-hidden="true" />
    </div>
  );
}

function Cabeza({ ficha }: { ficha: FichaAbierta }) {
  const pestana = pestanaDe(usePathname());
  const vista = vistaDe(pestana, useSearchParams().get('vista'));
  const { persona: p, areas, hoy, zona } = ficha;
  const pestanas = PESTANAS.filter((x) => x.area === null || areas.includes(x.area));
  const sigue = useLoQueSigue<HTMLElement>(pestana.clave, pestanas.map((x) => x.clave).join());
  const deQue = areas.length === AREAS.length ? 'Comparte las tres áreas' : areas.length === 0 ? null : `Comparte ${areas.map((a) => AREA[a].nombre).join(' y ')}`;
  return (
    <header className="be-ficha">
      <div className="be-ficha__quien">
        <Enlace href={RUTA_DE_PERSONAS} className="be-redondo" aria-label="Volver a Personas">
          <Icono nombre="volver" />
        </Enlace>
        <Retrato nombre={p.nombre} identidad={p.identityId} tamano="grande" />
        <h1>{p.nombre}</h1>
        <p className="be-nota">{[p.conReferencia ? p.referencia : null, [deQue, p.conVosDesde ? `desde el ${elDiaDe(p.conVosDesde, hoy, zona)}` : null].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="be-ficha__donde">
        <nav {...sigue} className="be-ficha__pestanas" aria-label="La ficha">
          {pestanas.map((x) => (
            <Enlace key={x.clave} href={hrefDeFicha(p.identityId, x.clave)} aria-current={x.clave === pestana.clave ? 'page' : undefined}>
              {x.texto}
            </Enlace>
          ))}
        </nav>
        {vista ? <SegmentoDePaginas etiqueta={`Qué mirar de ${pestana.texto}`} paginas={pestana.vistas.map((v) => ({ href: hrefDeFicha(p.identityId, pestana.clave, v.clave), texto: v.texto }))} actual={hrefDeFicha(p.identityId, pestana.clave, vista)} /> : null}
      </div>
    </header>
  );
}

/** Un área que no se puede ver, abierta por su dirección. */
function SoloLoQueSeVe({ ficha, children }: { ficha: FichaAbierta; children: ReactNode }) {
  const { area } = pestanaDe(usePathname());
  return area === null || ficha.areas.includes(area) ? children : <p className="be-vacio">{COPY_VINCULO.sinAccesoPorAhora}</p>;
}
