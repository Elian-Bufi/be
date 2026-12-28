'use client';

/**
 * Abrir la mesa del plan de comidas de una persona: quién es, si se la puede ver y qué hay. Con un borrador abierto se sigue ese (es uno
 * a la vez); sin borrador, se elige desde dónde empezar.
 * - **No se sabe por qué algo no se puede ver:** lo que no existe, lo ajeno y lo que dejó de compartir se dicen igual.
 * - **Lo que falla se dice en su lugar:** sin el objetivo se puede seguir editando; sin sus versiones, no.
 * - Una plantilla (`?preparacion=`) todavía se arma en la versión anterior.
 */
import { COPY_VINCULO, fechaCivil, type VersionDePlan } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { EsperandoSesion, useSesion } from '../../../../lib/sesion';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import { numeroDelBorrador } from '../../../pro/advisees/descartar-el-borrador';
import { armarElDirectorio } from '../../../pro/directorio';
import { useObjetivoDeComidas } from '../../datos/comidas';
import { useLosPlanesDeAlguien } from '../../datos/mesa-comidas';
import { useElTablero, useLosVinculos } from '../../datos/personas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { VentanaDelObjetivo } from '../../personas/ficha/nutricion/objetivo/objetivo';
import { juntar, RUTA_DE_PERSONAS } from '../../personas/lectura';
import { Aviso, useAviso } from '../../piezas/aviso';
import { Falla } from '../../piezas/falla';
import { LaMesaDeAntes } from '../en-la-anterior';
import { rutaDeLaMesa } from '../rutas';
import { MesaAbierta } from './abierta';
import { useCrearElBorrador, type PuntoDePartida } from './crear';
import { DesdeDonde } from './desde-donde';
import { hrefDeSuPlan } from './direccion';
import { MarcoDeLaMesa } from './marco';

const RUTA = rutaDeLaMesa('comidas');
const ZONA = 'America/Argentina/Buenos_Aires';

export function MesaDeComidas() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA);
  const { sesion } = useSesion();
  const id = useSearchParams().get('id');
  if (!token || !sesion) return <EsperandoSesion />;
  if (!id) return <LaMesaDeAntes mesa="comidas" />;
  return <LaMesaDe key={id} id={id} token={token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida} />;
}

function LaMesaDe({ id, token, identidadId, sesionPerdida }: { id: string; token: string; identidadId: string; sesionPerdida: SesionPerdida }) {
  const { delAsesorado } = useNombres();
  const vinculos = useLosVinculos(token, sesionPerdida);
  const tablero = useElTablero(token, id, sesionPerdida);
  const planes = useLosPlanesDeAlguien(token, id, sesionPerdida);
  const objetivo = useObjetivoDeComidas(token, id, sesionPerdida);
  const { aviso, avisar, cerrar } = useAviso(RUTA);
  /** El borrador que se acaba de crear, o que ya no hay ninguno. `null`: vale lo leído. */
  const [recien, setRecien] = useState<VersionDePlan | 'ninguno' | null>(null);

  const leidos = vinculos.lectura.tipo === 'lista' ? vinculos.lectura.valor : null;
  const persona = useMemo(() => {
    const suyos = leidos?.vinculos.filter((v) => v.professional.identityId === identidadId && v.advisee.identityId === id) ?? [];
    return juntar(armarElDirectorio(suyos, identidadId, delAsesorado), null)[0] ?? null;
  }, [leidos, identidadId, id, delAsesorado]);

  // El último objetivo leído, mientras se lo vuelve a leer: sin esto, las marcas se irían y volverían.
  const [ultimoObjetivo, setUltimoObjetivo] = useState<{ readonly valor: Extract<typeof objetivo.lectura, { tipo: 'lista' }>['valor'] } | null>(null);
  if (objetivo.lectura.tipo === 'lista' && ultimoObjetivo?.valor !== objetivo.lectura.valor) setUltimoObjetivo({ valor: objetivo.lectura.valor });
  const suObjetivo = ultimoObjetivo?.valor ?? null;

  const { crear: mandar } = useCrearElBorrador({ token, personaId: id, sesionPerdida });
  const objetivoId = suObjetivo?.versionId ?? null;
  const crear = useCallback(async (desde: PuntoDePartida) => (objetivoId === null ? { tipo: 'falla' as const, texto: 'Todavía no tiene un objetivo vigente: el plan nace para uno.' } : mandar(desde, objetivoId)), [mandar, objetivoId]);

  const releerPlanes = planes.releer;
  const releerObjetivo = objetivo.releer;
  const releerTablero = tablero.releer;
  const [fijando, setFijando] = useState(false);
  const nombre = persona?.nombre ?? '';
  const quien = useMemo(() => ({ token, sesionPerdida, id, zona: ZONA, hoy: fechaCivil(new Date().toISOString(), ZONA), nombre, avisarSinAcceso: () => releerTablero() }), [token, sesionPerdida, id, nombre, releerTablero]);
  const alAbrir = useCallback(
    (b: VersionDePlan | null) => {
      setRecien(b);
      releerPlanes(true);
    },
    [releerPlanes],
  );

  const falla = [vinculos.lectura, tablero.lectura, planes.lectura].find((l) => l.tipo === 'falla');
  const motivo = falla?.tipo === 'falla' ? falla.motivo : null;
  const noEsta = motivo === 'NO_ESTA' || (leidos !== null && leidos.completos && !persona);
  const sinAcceso = motivo === 'SIN_AREA' || (tablero.lectura.tipo === 'lista' && !tablero.lectura.valor.domains.nutrition.available);
  const versiones = planes.lectura.tipo === 'lista' ? planes.lectura.valor : null;
  const borrador = recien === 'ninguno' ? null : (recien ?? versiones?.borrador ?? null);
  /** Lo que ya se activó no depende del borrador: mientras se vuelve a leer, lo de antes sirve. */
  const [ultimas, setUltimas] = useState(versiones);
  if (versiones && versiones !== ultimas) setUltimas(versiones);

  if (noEsta || sinAcceso) {
    return (
      <MarcoDeLaMesa titulo="Plan de comidas" volver={noEsta ? RUTA_DE_PERSONAS : hrefDeSuPlan(id)}>
        <div className="be-vacio">
          <p>{noEsta ? COPY_VINCULO.recursoNoDisponible : COPY_VINCULO.sinAccesoPorAhora}</p>
          <Enlace href={RUTA_DE_PERSONAS} className="be-boton be-boton--secundario">
            Ver las personas que acompañás
          </Enlace>
        </div>
      </MarcoDeLaMesa>
    );
  }
  if (motivo) {
    return (
      <MarcoDeLaMesa titulo={persona ? `Plan de comidas de ${persona.nombre}` : 'Plan de comidas'} volver={hrefDeSuPlan(id)}>
        <Falla
          texto={textoDelPorQue(motivo, 'su plan')}
          reintentar={() => {
            vinculos.releer();
            tablero.releer();
            planes.releer();
          }}
        />
      </MarcoDeLaMesa>
    );
  }
  if (!persona || !ultimas || (!versiones && recien === null) || tablero.lectura.tipo !== 'lista') return <MesaQueViene nombre={persona?.nombre ?? null} id={id} />;

  const comun = { token, identidadId, sesionPerdida, personaId: id, nombre: persona.nombre, objetivo: suObjetivo, fijarElObjetivo: () => setFijando(true), avisar, cerrarAviso: cerrar, crear, alAbrir };
  return (
    <>
      {borrador ? (
        <MesaAbierta
          key={borrador.planId}
          inicial={borrador}
          numero={numeroDelBorrador(ultimas.activadas)}
          vigente={ultimas.activadas.find((v) => v.vigente) ?? null}
          alDescartar={() => {
            setRecien('ninguno');
            avisar({ texto: 'Se descartó. Podés empezar de nuevo desde acá.' });
          }}
          releerElObjetivo={() => releerObjetivo(true)}
          tapada={fijando}
          {...comun}
        />
      ) : (
        <DesdeDonde activadas={ultimas.activadas} objetivoLeido={ultimoObjetivo !== null} {...comun} />
      )}
      {objetivo.lectura.tipo === 'falla' && !ultimoObjetivo && !borrador ? <Falla texto={textoDelPorQue(objetivo.lectura.motivo, 'su objetivo')} reintentar={() => objetivo.releer()} /> : null}
      {fijando ? (
        <VentanaDelObjetivo
          quien={quien}
          vigente={suObjetivo?.version ?? null}
          alCerrar={(puedeHaberQuedado) => {
            setFijando(false);
            if (puedeHaberQuedado) releerObjetivo(true);
          }}
          alGuardar={() => {
            setFijando(false);
            releerObjetivo(true);
            avisar({ texto: borrador ? 'El objetivo quedó guardado. Este plan ya se arma con el nuevo.' : 'El objetivo quedó guardado. Ya podés armar el plan.' });
          }}
        />
      ) : null}
      <Aviso aviso={aviso} alCerrar={cerrar} />
    </>
  );
}

/** La mesa mientras se lee: su forma, sin un solo valor. */
function MesaQueViene({ nombre, id }: { nombre: string | null; id: string }) {
  return (
    <MarcoDeLaMesa titulo={nombre ? `Plan de comidas de ${nombre}` : 'Abriendo su plan…'} volver={hrefDeSuPlan(id)} ocupado>
      <div className="be-mesacom-viene" aria-hidden="true">
        <i className="be-espera" />
        <i className="be-espera" />
        <i className="be-espera" />
        {[0, 1, 2, 3].map((n) => (
          <i key={n} className="be-espera" />
        ))}
      </div>
    </MarcoDeLaMesa>
  );
}
