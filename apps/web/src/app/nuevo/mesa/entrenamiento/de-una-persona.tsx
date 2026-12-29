'use client';

/**
 * La mesa con el plan de una persona. Si hay un borrador, se sigue ese: es uno a la vez. Si no, se elige desde dónde empezar.
 * - **Sin un objetivo no nace un plan:** se dice, con el camino a su ficha.
 * - **Lo ajeno, lo que no existe y lo que dejó de compartir** se dicen igual, sin contar cuál de las tres es.
 * - **La dirección guarda qué borrador es** (`plan`). Si ese ya se activó o se descartó, se dice y se ofrece lo que hay.
 */
import { COPY_VINCULO, historialDeVersiones } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { cambiarLaDireccion, loQueDiceLaDireccion } from '../../../../lib/direccion';
import { hoyEnBuenosAires } from '../../../../lib/fecha-en-palabras';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { EsperandoSesion, useSesion } from '../../../../lib/sesion';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import { armarElDirectorio } from '../../../pro/directorio';
import { numeroDelBorrador } from '../../../pro/advisees/descartar-el-borrador';
import { useParaLaMesa } from '../../datos/para-la-mesa';
import { olvidarLosPlanes, useElTablero, useLosVinculos } from '../../datos/personas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { hrefDeFicha } from '../../personas/ficha/rutas';
import { useFiguraDeLaPersona } from '../../personas/figura-de-la-persona';
import { RUTA_DE_PERSONAS } from '../../personas/lectura';
import { Falla } from '../../piezas/falla';
import { ConLaFigura } from '../../piezas/figura-del-cuerpo';
import { RUTA_DE_PLANTILLAS } from '../../plantillas/rutas';
import { hrefDeLaMesa } from '../rutas';
import type { DeQuien } from './contexto';
import type { Punto } from './crear';
import { DeUnaPlantilla } from './de-una-plantilla';
import { depositoDelPlan } from './deposito';
import { conElPlan } from './direccion';
import { Empezar } from './empezar';
import { CabezaDeLaMesa, LaMesa, LaMesaQueViene, Marco } from './la-mesa';
import { alAbrirCon } from './puntos';

const ZONA = 'America/Argentina/Buenos_Aires';

export function MesaDeEntrenamiento() {
  const parametros = useSearchParams();
  const [id, preparacion] = [parametros.get('id'), parametros.get('preparacion')];
  if (id) return <DeUnaPersona key={id} id={id} />;
  return preparacion ? <DeUnaPlantilla key={preparacion} id={preparacion} /> : <SinElegir />;
}

/** Una dirección sin decir de quién es: los dos caminos para llegar. */
function SinElegir() {
  return (
    <div className="be-vacio">
      <p>La mesa se abre desde el plan de una persona o desde una plantilla.</p>
      <Enlace href={RUTA_DE_PERSONAS} className="be-boton">
        Ver las personas que acompañás
      </Enlace>
      <Enlace href={RUTA_DE_PLANTILLAS} className="be-boton be-boton--secundario">
        Ver las plantillas
      </Enlace>
    </div>
  );
}

function DeUnaPersona({ id }: { id: string }) {
  const { token, sesionPerdida } = useSesionRequerida(hrefDeLaMesa('entrenamiento', id));
  const { sesion } = useSesion();
  if (!token || !sesion) {
    return (
      <div className="be-mesaent">
        <EsperandoSesion />
      </div>
    );
  }
  return <SuMesa id={id} token={token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida} />;
}

function SuMesa({ id, token, identidadId, sesionPerdida }: { id: string; token: string; identidadId: string; sesionPerdida: SesionPerdida }) {
  const { delAsesorado } = useNombres();
  const vinculos = useLosVinculos(token, sesionPerdida);
  const { lectura, releer } = useParaLaMesa(token, id, sesionPerdida);
  // Del tablero, solo con qué figura se dibuja su cuerpo: si no se lee, la mesa abre igual.
  const tablero = useElTablero(token, id, sesionPerdida).lectura;
  const deQuien = useFiguraDeLaPersona({ token, id, zona: ZONA, sesionPerdida }, tablero.tipo === 'lista' ? tablero.valor : null);
  const figura = tablero.tipo === 'falla' ? null : deQuien;
  const pedido = useSearchParams().get('plan');
  /** Con qué se empezó recién: lo que falta hacer y decir al abrirlo. */
  const [recien, setRecien] = useState<{ readonly planId: string; readonly aviso: string | null; readonly punto: Punto | null } | null>(null);
  const [noSePudo, setNoSePudo] = useState<string | null>(null);
  const [hoy] = useState(hoyEnBuenosAires);
  const salida = hrefDeFicha(id, 'entrenamiento', 'plan');

  const leido = lectura.tipo === 'lista' ? lectura.valor : null;
  const leidos = vinculos.lectura.tipo === 'lista' ? vinculos.lectura.valor : null;
  const nombre = useMemo(
    () => (leidos ? (armarElDirectorio(leidos.vinculos.filter((v) => v.professional.identityId === identidadId && v.advisee.identityId === id), identidadId, delAsesorado)[0]?.nombre ?? null) : null),
    [leidos, identidadId, id, delAsesorado],
  );
  const persona = useMemo<DeQuien | null>(() => {
    if (!leido) return null;
    const historial = historialDeVersiones(leido.versiones);
    return { id, nombre, numero: leido.completas ? numeroDelBorrador(historial) : null, vigente: historial.find((v) => v.vigente) ?? null, objetivo: leido.objetivo };
  }, [leido, id, nombre]);

  const borrador = leido?.versiones.find((v) => v.state === 'DRAFT')?.planId ?? null;
  const objetivo = leido?.objetivo?.versionId ?? null;
  const deposito = useMemo(() => (borrador ? depositoDelPlan(token, borrador, objetivo) : null), [token, borrador, objetivo]);
  const cambiarDeBorrador = useCallback(
    (planId: string | null, aviso: string | null, punto: Punto | null = null) => {
      olvidarLosPlanes();
      setNoSePudo(planId ? null : aviso);
      setRecien(planId ? { planId, aviso, punto } : null);
      cambiarLaDireccion(conElPlan(loQueDiceLaDireccion(), planId));
      releer(true);
    },
    [releer],
  );

  const titulo = nombre ? `Plan de entrenamiento de ${nombre}` : 'Plan de entrenamiento';
  if (borrador && deposito && persona) {
    const esteNacio = recien?.planId === borrador ? recien : null;
    return (
      <ConLaFigura sexo={figura}>
        <LaMesa
          key={borrador}
          {...{ token, sesionPerdida, hoy, deposito, titulo, salida, persona }}
          bajada={persona.numero === null ? 'En preparación. No lo ve hasta que lo actives.' : `Versión ${persona.numero}, en preparación. No la ve hasta que la actives.`}
          avisoAlAbrir={esteNacio?.aviso ?? null}
          alAbrir={esteNacio ? alAbrirCon(esteNacio.punto, hoy) : null}
          alCambiarDeBorrador={cambiarDeBorrador}
        />
      </ConLaFigura>
    );
  }
  const cabeza = <CabezaDeLaMesa titulo={titulo} bajada={null} salida={salida} />;
  if (lectura.tipo === 'falla') {
    const { motivo } = lectura;
    return (
      <Marco cabeza={<CabezaDeLaMesa titulo="Plan de entrenamiento" bajada={null} salida={motivo === 'NO_ESTA' ? RUTA_DE_PERSONAS : salida} />}>
        {motivo === 'NO_ESTA' ? (
          <div className="be-vacio">
            <p>{COPY_VINCULO.recursoNoDisponible}</p>
            <Enlace href={RUTA_DE_PERSONAS} className="be-boton be-boton--secundario">
              Ver las personas que acompañás
            </Enlace>
          </div>
        ) : motivo === 'SIN_AREA' ? (
          <p className="be-vacio">{COPY_VINCULO.sinAccesoPorAhora}</p>
        ) : (
          <Falla texto={textoDelPorQue(motivo, 'su plan')} reintentar={releer} />
        )}
      </Marco>
    );
  }
  if (!leido || !persona) {
    return (
      <Marco cabeza={cabeza}>
        <LaMesaQueViene />
      </Marco>
    );
  }
  const laPedida = pedido ? leido.versiones.find((v) => v.planId === pedido) : undefined;
  return (
    <Marco cabeza={cabeza}>
      <Empezar
        {...{ token, sesionPerdida, persona }}
        aviso={noSePudo ?? (laPedida ? 'Esa versión ya se activó, así que no se cambia: empezá una nueva desde ella.' : pedido ? 'Ese borrador ya no está.' : null)}
        alEmpezar={cambiarDeBorrador}
        alCambiar={() => releer(true)}
      />
    </Marco>
  );
}
