'use client';

/**
 * Los registros: cada sesión en una fila, con sus ejercicios y lo que hizo en cada uno. Tocarla abre el día entero.
 * - **Dice las repeticiones de cada serie** («67,5 kg × 10, 9, 8») y no las de una elegida: así no hace falta explicar cuál.
 * - **Una que no hizo** se ve punteada, con los ejercicios que le tocaban y lo que avisó.
 * - **Los filtros van en un cajón** y en la dirección; los puestos quedan a la vista y se sacan de a uno.
 */
import { numero } from '@be/domain';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { useLoIndicado, useLoQueAcompana, usePlanesQueRigieron } from '../../../datos/entrenamiento';
import { useLosEjercicios, type LosEjercicios } from '../../../datos/plantillas';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { useFicha } from '../usar-ficha';
import { SIN_FILTROS, type LosFiltros } from './direccion';
import { ElegirFiltros } from './filtros';
import { conSuDia, cuantasSesiones, enLetras, SEMANAS_DEL_CUERPO } from './lectura';
import { cuantasDeCuantas, cuantasVeces, deCuantasNoSeSabe, enLaLista, lasQuePasan, lasUltimasSemanas, loQueDice, losPuestos, nombresCortos, type LasNotas, type SesionEnLaLista } from './las-sesiones';
import type { LoHecho } from './usar-lo-hecho';

const DE_A = 12;
const SIN_LEER: ReadonlyMap<string, null> = new Map();

export function Registros({ lo, filtros, alFiltrar, alAbrirElDia }: { lo: LoHecho; filtros: LosFiltros; alFiltrar: (f: LosFiltros) => void; alAbrirElDia: (dia: string) => void }) {
  const { token, id, sesionPerdida, hoy } = useFicha();
  const quien = { token, id, sesionPerdida };
  const [eligiendo, setEligiendo] = useState(false);
  const fichas = useLosEjercicios(token, useMemo(() => lo.ejercicios.flatMap((e) => (e.exerciseId ? [e.exerciseId] : [])), [lo]), sesionPerdida);
  // Lo indicado de cada versión son varias lecturas: solo si se filtra por eso, o si se lo está por elegir.
  const planes = usePlanesQueRigieron(lo.ejecuciones);
  const indicado = useLoIndicado(quien, eligiendo || filtros.que === 'diferencias' ? planes : null);
  const acompana = useLoQueAcompana(quien, lo.desde, lo.hasta, lo.sesiones.length > 0);
  const deCadaVersion = indicado.lectura.tipo === 'lista' ? indicado.lectura.valor : SIN_LEER;
  const notas = acompana.lectura.tipo === 'lista' ? acompana.lectura.valor.notas : null;
  const leyendoNotas = acompana.lectura.tipo === 'cargando';
  const todas = useMemo(() => enLaLista(lo, deCadaVersion, lo.notacion), [lo, deCadaVersion]);
  const pasan = useMemo(() => lasQuePasan(todas, filtros, notas), [todas, filtros, notas]);
  const nombres = useMemo(() => nombresCortos(lo.ejercicios), [lo]);
  const puestos = losPuestos(filtros, lo, hoy);
  const noSeSabe = indicado.lectura.tipo === 'lista' ? deCuantasNoSeSabe(todas, filtros) : 0;
  const leyendo = (filtros.que === 'diferencias' && indicado.lectura.tipo === 'cargando') || (filtros.que === 'nota' && leyendoNotas);
  const sinNotas = !leyendoNotas && notas === null && lo.sesiones.length > 0;

  if (lo.sesiones.length === 0 && puestos.length === 0) return <p className="be-vacio">Todavía no registró ninguna sesión en el último año.</p>;
  return (
    <>
      <div className="be-entreno-arriba">
        <Frase lo={lo} />
        <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setEligiendo(true)}>
          <Icono nombre="filtros" tamano={18} />
          Filtros
        </button>
      </div>
      {puestos.length > 0 ? (
        <div className="be-entreno-puestos">
          {puestos.map((p) => (
            <button key={p.clave} type="button" className="be-pastilla" aria-label={`Quitar el filtro: ${p.texto}`} onClick={() => alFiltrar(p.sin)}>
              {p.texto}
              <Icono nombre="cerrar" tamano={15} />
            </button>
          ))}
          {puestos.length > 1 ? (
            <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => alFiltrar(SIN_FILTROS)}>
              Quitarlos todos
            </button>
          ) : null}
          <p className="be-nota" role="status">
            {leyendo ? 'Leyendo…' : pasan.length === 0 ? '' : cuantasSesiones(pasan.length)}
          </p>
        </div>
      ) : null}
      {fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'las fotos de sus ejercicios')} reintentar={fichas.releer} /> : null}
      {sinNotas ? <Falla texto="No se pudo leer lo que escribió al terminar sus sesiones." reintentar={() => acompana.releer()} /> : null}
      {filtros.que === 'diferencias' && indicado.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(indicado.lectura.motivo, 'lo que estaba indicado')} reintentar={() => indicado.releer()} /> : null}
      {noSeSabe > 0 ? <Falla texto={`De ${cuantasSesiones(noSeSabe)} no se pudo leer lo indicado: puede faltar alguna.`} reintentar={() => indicado.releer()} /> : null}
      {leyendo ? (
        <span className="be-espera be-entreno-sesiones__espera" />
      ) : pasan.length > 0 ? (
        <LaLista key={JSON.stringify(filtros)} sesiones={pasan} notas={notas} nombres={nombres} fichas={fichas} alAbrir={alAbrirElDia} />
      ) : filtros.que === 'nota' && sinNotas ? null : (
        <p className="be-vacio">Ninguna sesión tiene todo eso a la vez.</p>
      )}
      {eligiendo ? (
        <ElegirFiltros
          lo={lo}
          puestos={filtros}
          contar={(f) => (f.desde && f.desde < lo.desde) || (f.que === 'diferencias' && indicado.lectura.tipo !== 'lista') || (f.que === 'nota' && notas === null) ? null : lasQuePasan(todas, f, notas).length}
          alAplicar={(f) => {
            setEligiendo(false);
            alFiltrar(f);
          }}
          alCerrar={() => setEligiendo(false)}
        />
      ) : null}
    </>
  );
}

function Frase({ lo }: { lo: LoHecho }) {
  const { hoy } = useFicha();
  const { hechas, noPudo, ultima } = useMemo(() => lasUltimasSemanas(lo.sesiones, hoy), [lo, hoy]);
  const aviso = noPudo > 0 ? `avisó ${cuantasVeces(noPudo)} que no pudo` : null;
  return (
    <p className="be-frase">
      {hechas > 0 ? (
        <>
          En las últimas {enLetras(SEMANAS_DEL_CUERPO)} semanas hizo <strong>{cuantasSesiones(hechas)}</strong>
          {aviso ? ` y ${aviso}` : ''}.
        </>
      ) : (
        <>
          En las últimas {enLetras(SEMANAS_DEL_CUERPO)} semanas {aviso ?? 'no registró ninguna sesión'}.
          {ultima ? (
            <>
              {' '}
              La última que hizo es del <strong>{diaDelAnioEnCurso(ultima, hoy)}</strong>.
            </>
          ) : null}
        </>
      )}
    </p>
  );
}

function LaLista({ sesiones, notas, nombres, fichas, alAbrir }: { sesiones: readonly SesionEnLaLista[]; notas: LasNotas; nombres: ReadonlyMap<string, string>; fichas: LosEjercicios; alAbrir: (dia: string) => void }) {
  const [cuantas, setCuantas] = useState(DE_A);
  const quedan = sesiones.length - cuantas;
  return (
    <>
      <ul className="be-entreno-sesiones">
        {sesiones.slice(0, cuantas).map((s) => (
          <UnaSesion key={s.sesion.id} una={s} nota={notas?.get(s.sesion.id)?.at(-1)?.text ?? null} nombres={nombres} fichas={fichas} alAbrir={alAbrir} />
        ))}
      </ul>
      {quedan > 0 ? (
        <button type="button" className="be-boton be-boton--secundario be-entreno-sesiones__mas" onClick={() => setCuantas((n) => n + DE_A * 2)}>
          <Icono nombre="abajo" tamano={18} />
          Ver más, quedan {numero(quedan)}
        </button>
      ) : null}
    </>
  );
}

function UnaSesion({ una: { sesion: s, fila }, nota, nombres, fichas, alAbrir }: { una: SesionEnLaLista; nota: string | null; nombres: ReadonlyMap<string, string>; fichas: LosEjercicios; alAbrir: (dia: string) => void }) {
  const { token, sesionPerdida, hoy } = useFicha();
  const cuantas = cuantasDeCuantas(fila);
  const aviso = s.noPudo ? 'No pudo' : !s.hecha ? 'Con correcciones que se contradicen' : fila.conDesvioONoRealizada ? 'La cambió' : null;
  return (
    <li data-hecha={s.hecha ? '' : undefined}>
      <button type="button" aria-haspopup="dialog" onClick={() => alAbrir(s.fecha)}>
        <span className="be-entreno-sesiones__dia">
          <strong>{conSuDia(s.fecha, hoy)}</strong>
          <small>{[s.nombre, cuantas].filter(Boolean).join(', ')}</small>
          {aviso ? <small>{s.motivo ? `${aviso}: «${s.motivo}»` : aviso}</small> : null}
          {nota ? <small className="be-entreno-sesiones__nota">«{nota}»</small> : null}
        </span>
        <span className="be-entreno-sesiones__que">
          {s.ejercicios.map((e) => {
            const dice = loQueDice(e, s.hecha);
            return (
              <span key={e.prescriptionId} data-falta={dice?.falta ? '' : undefined}>
                <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={e.exerciseId ? fichas.ficha(e.exerciseId) : null} />
                <span>
                  <b>{nombres.get(e.clave) ?? e.nombre}</b>
                  {dice ? <small>{dice.texto}</small> : null}
                </span>
              </span>
            );
          })}
        </span>
      </button>
    </li>
  );
}
