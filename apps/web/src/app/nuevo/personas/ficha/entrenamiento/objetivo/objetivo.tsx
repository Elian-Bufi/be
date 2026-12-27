'use client';

/** Para qué entrena: una frase, por qué, desde cuándo y en qué evaluación se apoya. El que se guarda pasa a ser el de hoy; el plan activo sigue igual. */
import { fechaCivil, type CrearObjetivoDeEntrenamientoRequest } from '@be/domain';
import { useMemo, useState } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { api } from '../../../../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../../../../lib/intento';
import { altasDeCadaPersona, useAlta } from '../../../../datos/altas';
import type { SusEvaluacionesDeEntrenamiento } from '../../../../datos/para-entrenar';
import { olvidarLosObjetivos, type ObjetivoDeHoy } from '../../../../datos/personas';
import { porQueNo, textoDelPorQue } from '../../../../datos/usar-estante';
import { Campo } from '../../../../piezas/campo';
import { Desplegable } from '../../../../piezas/desplegable';
import { Falla } from '../../../../piezas/falla';
import { Novedad } from '../../../../piezas/novedad';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { sobreLasFechas } from '../../nutricion/objetivo/escribir';
import { elObjetivoNuevo, laEvaluacion, loQueLeFaltaAlObjetivo, LUGAR_DEL_OBJETIVO, MAXIMO_DEL_OBJETIVO, SIN_OBJETIVO_NUEVO, type ObjetivoEscrito } from '../../revisiones/mesa/objetivo';
import { elDiaLargo, lasEvaluacionesPorSuDia } from '../../revisiones/tiempo';
import { useFicha } from '../../usar-ficha';

const MAXIMO_DEL_PORQUE = 4000;
const LUGAR_DEL_PORQUE = 'objetivo-porque';
const altas = altasDeCadaPersona<CrearObjetivoDeEntrenamientoRequest>();

export function VentanaDelObjetivo({
  vigente,
  evaluaciones: leidas,
  alEvaluar,
  alGuardar,
  alCerrar,
}: {
  vigente: ObjetivoDeHoy | null;
  evaluaciones: SusEvaluacionesDeEntrenamiento;
  alEvaluar: () => void;
  alGuardar: () => void;
  /** `puedeHaberQuedado`: se mandó y no se supo la respuesta. */
  alCerrar: (puedeHaberQuedado: boolean) => void;
}) {
  const { token, id, zona, hoy, nombre, sesionPerdida, avisarSinAcceso } = useFicha();
  const registrar = useAlta(altas, id);
  const [o, setO] = useState<ObjetivoEscrito>(SIN_OBJETIVO_NUEVO);
  const [porQue, setPorQue] = useState('');
  const [revisado, setRevisado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly duda: boolean } | null>(null);
  /** Quedó el de antes de un corte, y no lo que está escrito. */
  const [quedo, setQuedo] = useState<string | null>(null);
  const pone = (parte: Partial<ObjetivoEscrito>) => setO((x) => ({ ...x, ...parte }));

  const { lectura, releer } = leidas;
  const evaluaciones = useMemo(() => (lectura.tipo === 'lista' ? lectura.valor.map((e) => ({ id: e.evaluationId, instante: e.occurredAt, dia: fechaCivil(e.occurredAt, zona) })) : null), [lectura, zona]);
  const seApoya = laEvaluacion(o, evaluaciones ?? []);
  const sinEvaluar = evaluaciones?.length === 0;
  const falta = [...loQueLeFaltaAlObjetivo(o, 'entrenamiento', evaluaciones), ...(porQue.trim() === '' ? [{ lugar: LUGAR_DEL_PORQUE, texto: 'Falta el porqué: queda con el objetivo para cuando lo revises.' }] : [])];
  const queFalta = (lugar: string): string | null => (revisado ? (falta.find((x) => x.lugar === lugar)?.texto ?? null) : null);
  const deLasFechas = sobreLasFechas({ desde: o.desde ?? hoy, elDeHoyDesde: vigente && fechaCivil(vigente.desde, zona), evaluacionDel: seApoya?.dia ?? null, enPalabras: (d) => elDiaLargo(d, hoy) });

  const guardar = async () => {
    if (enviando) return;
    if (falta.length > 0) {
      setRevisado(true);
      requestAnimationFrame(() => document.getElementById(falta[0]!.lugar)?.focus());
      return;
    }
    const que = JSON.stringify([o, porQue, seApoya?.id]);
    const objetivo = elObjetivoNuevo(o, { area: 'entrenamiento', evaluaciones: evaluaciones ?? [], porQue, hoy, zona, ahora: new Date().toISOString() }) as CrearObjetivoDeEntrenamientoRequest | null;
    if (!objetivo) return;
    setEnviando(true);
    setError(null);
    setQuedo(null);
    const { r, conLoDeAntes } = await registrar(que, objetivo, (lo, clave) => api.crearObjetivoDeEntrenamiento(token, id, lo, clave));
    if (sesionPerdida(r)) return;
    setEnviando(false);
    if (!r.ok) {
      if (porQueNo(r) === 'NO_ESTA') return avisarSinAcceso();
      return setError({ texto: mensajeDeFallo(r), duda: esIncierto(r) });
    }
    olvidarLosObjetivos();
    if (conLoDeAntes) return setQuedo('Quedó guardado el que habías mandado antes del corte. Lo que cambiaste después sigue acá: si lo guardás, pasa a ser el de hoy y el otro queda en su historia.');
    alGuardar();
  };
  return (
    <Ventana
      titulo={vigente ? 'Un objetivo nuevo' : 'Su objetivo'}
      bajada={vigente ? 'El plan activo sigue igual hasta que armes una versión nueva.' : 'De acá sale su plan.'}
      enviando={enviando}
      enDuda={error?.duda ?? false}
      sinGuardar={o !== SIN_OBJETIVO_NUEVO || porQue !== '' ? 'el objetivo nuevo' : null}
      alCerrar={() => {
        if (error?.duda) olvidarLosObjetivos();
        alCerrar(quedo !== null || (error?.duda ?? false));
      }}
      pie={
        <>
          <Cancelar />
          {sinEvaluar ? null : (
            <button type="button" className="be-boton" {...siNoEspera(enviando, () => void guardar())}>
              {enviando ? 'Guardando…' : 'Guardar el objetivo'}
            </button>
          )}
        </>
      }
    >
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'en qué evaluación se apoya')} reintentar={() => releer(true)} /> : null}
      {sinEvaluar ? (
        <div className="be-aparte">
          <p>
            <strong>Primero hace falta una evaluación.</strong> Un objetivo se apoya en una, y {nombre} todavía no tiene ninguna de Entrenamiento.
          </p>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={alEvaluar}>
            Registrar la evaluación
          </button>
        </div>
      ) : (
        <div className="be-elplan__objetivo">
          <Campo
            id={LUGAR_DEL_OBJETIVO.enunciado}
            etiqueta="Para qué entrena"
            renglones={3}
            valor={o.enunciado}
            maximo={MAXIMO_DEL_OBJETIVO.enunciado}
            deshabilitado={enviando}
            error={queFalta(LUGAR_DEL_OBJETIVO.enunciado)}
            ayuda={vigente ? `El de hoy dice: «${vigente.enunciado}»` : 'Por ejemplo, ganar fuerza en las piernas para volver a correr.'}
            alCambiar={(enunciado) => pone({ enunciado })}
          />
          {vigente && o.enunciado === '' ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(enviando, () => pone({ enunciado: vigente.enunciado }))}>
              Partir del de hoy
            </button>
          ) : null}
          <Campo id={LUGAR_DEL_PORQUE} etiqueta="Por qué" renglones={3} valor={porQue} maximo={MAXIMO_DEL_PORQUE} deshabilitado={enviando} error={queFalta(LUGAR_DEL_PORQUE)} ayuda={vigente?.porQue ? `El de hoy dice: «${vigente.porQue}»` : null} alCambiar={setPorQue} />
          {/* El que se guarda pasa a ser el de hoy en el momento: una fecha que todavía no llegó diría otra cosa. */}
          <CampoDeFecha id="objetivo-desde" etiqueta="Rige desde" value={o.desde ?? hoy} hoy={hoy} max={hoy} onChange={(desde) => pone({ desde: desde === hoy ? null : desde })} />
          {evaluaciones && evaluaciones.length > 1 ? (
            <div className="be-campo">
              <span aria-hidden="true">Se apoya en</span>
              <Desplegable etiqueta="En qué evaluación se apoya" valor={seApoya?.id ?? null} opciones={lasEvaluacionesPorSuDia(evaluaciones, hoy, zona).map((e) => ({ valor: e.id, texto: `La del ${e.dice}` }))} deshabilitado={enviando} alElegir={(evaluacion) => pone({ evaluacion })} />
            </div>
          ) : seApoya ? (
            <p className="be-nota">Se apoya en la evaluación del {elDiaLargo(seApoya.dia, hoy)}.</p>
          ) : null}
          {deLasFechas.map((t) => (
            <p key={t} className="be-aparte" role="status">
              {t}
            </p>
          ))}
          {queFalta(LUGAR_DEL_OBJETIVO.titulo) ? (
            <p id={LUGAR_DEL_OBJETIVO.titulo} tabIndex={-1} className="be-campo__error" role="alert">
              {queFalta(LUGAR_DEL_OBJETIVO.titulo)}
            </p>
          ) : null}
          {error ? <Falla texto={error.texto} alCerrar={() => setError(null)} /> : null}
          <Novedad dice={quedo} />
        </div>
      )}
    </Ventana>
  );
}
