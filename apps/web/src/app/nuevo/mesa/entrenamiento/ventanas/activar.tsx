'use client';

/**
 * Revisar y activar: primero se guarda lo último, después BE revisa lo guardado y recién ahí se puede activar. Se dice, en este orden,
 * lo que impide (cada cosa lleva a su lugar), lo que queda sin completar, lo que cambia frente a lo que la persona ve hoy, lo que va a
 * ver y cuándo se vuelve a revisar, que se elige siempre. Las reglas y los textos son los del cuadro anterior.
 *
 * Si la respuesta se pierde, se mira cómo quedó antes de decir nada, y el intento siguiente reusa la misma clave.
 */
import { type ValidationIssue } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { CampoDeFecha } from '../../../../../components/campo-de-fecha';
import { Icono } from '../../../../../components/icono';
import { useAntesDeSalir } from '../../../../../components/salida-segura';
import { api } from '../../../../../lib/api';
import { dejarAvisoPara } from '../../../../../lib/aviso-al-llegar';
import { claveDeLaEleccion, COPY_CUANDO as Q, eleccionAlActivar, fechaQueResulta, opcionesDeLaPregunta, type EleccionDeLaProxima } from '../../../../../lib/cuando-la-revisas';
import { diaDelAnioEnCurso, nombreDelDiaDeLaSemana } from '../../../../../lib/formato';
import { useClaveDeIntento } from '../../../../../lib/intento';
import { CAMBIOS_A_LA_VISTA, COPY_ANTES_DE_ACTIVAR as A } from '../../../../pro/advisees/antes-de-activar';
import { compararEntrenamiento, textoDeLosContadores, type CambiosFrenteALaVigente } from '../../../../pro/advisees/comparar-versiones';
import { COPY_RESULTADO_DE_ACTIVAR as R, hayQueReleer, loQuePasoAlActivar, type VersionReleida } from '../../../../pro/advisees/resultado-de-activar';
import { loQueQuedaSinCompletarEnEntrenamiento } from '../../../../pro/advisees/revisar-el-plan';
import { criterioDeLaIntensidad } from '../../../../pro/advisees/training/intensidad-del-plan';
import { olvidarLosPlanes } from '../../../datos/personas';
import { useSigueAca } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { citadosDe, estadoDe, sesionesDe, type Citados, type Estado } from '../borrador';
import { nombreDeSesion } from '../cambios';
import { soloLoQueCambia } from '../lo-que-cambia';
import { useMesa, type DeQuien } from '../contexto';
import { queDicen, queQueda, type ProblemaDicho } from '../problemas';
import { renglonDe } from '../series';
import type { PropsDeUnaVentana } from './index';

const NINGUNO: readonly ValidationIssue[] = [];

type Revision = { readonly version: string; readonly como: 'revisando' | 'no-se-pudo' } | { readonly version: string; readonly como: 'lista'; readonly problemas: readonly ValidationIssue[] };
type Vigente = 'leyendo' | 'no-se-pudo' | { readonly estado: Estado; readonly citados: Citados };

/** Lo que ve hoy, para decir qué cambia. Sin ninguna versión activa no hay con qué comparar. */
function useLaVigente(planId: string | null): Vigente | null {
  const { token, sesionPerdida } = useMesa();
  const sigueAca = useSigueAca();
  const [vigente, setVigente] = useState<Vigente>('leyendo');
  useEffect(() => {
    if (!planId) return;
    void api.planConObjetivos(token, planId).then((r) => {
      if (!sigueAca() || sesionPerdida(r)) return;
      setVigente(r.ok ? { estado: estadoDe(r.datos.data), citados: citadosDe(r.datos.data) } : 'no-se-pudo');
    });
  }, [planId, token, sesionPerdida, sigueAca]);
  return planId ? vigente : null;
}

export function VentanaDeActivar({ persona, salida, alCerrar }: PropsDeUnaVentana & { persona: DeQuien; salida: string }) {
  const id = useId();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const sigueAca = useSigueAca();
  const { token, sesionPerdida, borrador, hoy, cambiar, mirar, abrir, nombreDe } = useMesa();
  const { estado, guardado, sucio, guardando, fallo, impide, choque, yaNoEsta, guardarYa } = borrador;
  const planId = guardado.plan?.planId ?? null;
  const version = guardado.version;
  const intento = useClaveDeIntento();
  const [revision, setRevision] = useState<Revision | null>(null);
  const [cuando, setCuando] = useState<EleccionDeLaProxima>(() => eleccionAlActivar(estado.proximaRevision));
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const vigente = useLaVigente(persona.vigente?.planId ?? null);
  const noSeGuarda = impide.length > 0 || choque !== null || yaNoEsta;

  // Lo último, guardado ya: se revisa y se activa lo que tiene BE. Un guardado que falló lo repite quien mira.
  useEffect(() => {
    if (sucio && !guardando && !fallo && !noSeGuarda) void guardarYa();
  }, [sucio, guardando, fallo, noSeGuarda, guardarYa]);

  const revisar = useCallback(async () => {
    if (!planId) return;
    setRevision({ version, como: 'revisando' });
    const r = await api.validarPlanDeEntrenamiento(token, planId, version);
    if (!sigueAca() || sesionPerdida(r)) return;
    setRevision((x) => (x?.version !== version ? x : r.ok ? { version, como: 'lista', problemas: r.datos.data.issues } : { version, como: 'no-se-pudo' }));
  }, [planId, version, token, sesionPerdida, sigueAca]);
  const pedida = useRef<string | null>(null);
  useEffect(() => {
    if (sucio || guardando || pedida.current === version) return;
    pedida.current = version;
    void revisar();
  }, [sucio, guardando, version, revisar]);

  const deEsta = revision?.version === version && !sucio ? revision : null;
  const deBe = deEsta?.como === 'lista' ? deEsta.problemas : NINGUNO;
  const impiden = useMemo(() => queDicen([...impide, ...deBe], estado.bloques, nombreDe), [impide, deBe, estado.bloques, nombreDe]);
  const quedan = useMemo(
    () => queQueda(loQueQuedaSinCompletarEnEntrenamiento(estado.bloques, { criterio: criterioDeLaIntensidad(estado.planificacion.intensity), sinIntensidad: estado.planificacion.withoutIntensity ?? [] }), estado.bloques, nombreDe),
    [estado, nombreDe],
  );
  const cambios = useMemo<CambiosFrenteALaVigente | null>(() => {
    if (vigente === 'leyendo' || vigente === 'no-se-pudo') return null;
    const antes = vigente?.estado ?? null;
    return compararEntrenamiento(antes?.bloques ?? [], estado.bloques, {
      nombreDelEjercicio: (v) => vigente?.citados[v]?.nombre ?? nombreDe(v),
      renglon: (p) => renglonDe(p, estado.notacion),
      ...(antes ? { agendas: { vigente: antes.agenda, borrador: estado.agenda }, notaciones: { vigente: antes.notacion, borrador: estado.notacion } } : {}),
    });
  }, [vigente, estado, nombreDe]);

  const fecha = fechaQueResulta(cuando, hoy);
  const elegir = (e: EleccionDeLaProxima) => {
    setCuando(e);
    const nueva = fechaQueResulta(e, hoy) ?? null;
    if (nueva !== estado.proximaRevision) cambiar((x) => ({ ...x, proximaRevision: nueva }), { junta: 'proxima-revision' });
  };
  const ir = (p: ProblemaDicho) => {
    if (!p.lugar) return;
    mirar(p.lugar);
    if (p.ejercicio === null) alCerrar();
    else abrir({ que: 'ejercicio', ejercicio: p.ejercicio });
  };

  const sePuede = deEsta?.como === 'lista' && impiden.length === 0 && fecha !== undefined && !guardando && !activando && !noSeGuarda;
  const activar = async () => {
    if (!planId) return;
    setActivando(true);
    setError(null);
    const r = await api.activarPlanDeEntrenamiento(token, planId, version, intento.actual(`${planId}:${version}`));
    intento.registrar(r);
    if (!sigueAca() || sesionPerdida(r)) return;
    let releida: VersionReleida | null = null;
    if (hayQueReleer(r)) {
      const actual = await api.planConObjetivos(token, planId);
      if (!sigueAca() || sesionPerdida(actual)) return;
      releida = actual.ok ? { estado: actual.datos.data.state, version: actual.datos.data.version } : actual.tipo === 'API' && actual.codigo === 'RESOURCE_NOT_FOUND' ? { estado: 'NO_ESTA' } : null;
    }
    setActivando(false);
    const que = loQuePasoAlActivar(r, releida, version);
    switch (que.tipo) {
      case 'ACTIVADA':
      case 'YA_QUEDO_ACTIVA':
        olvidarLosPlanes();
        dejarAvisoPara(salida, persona.numero === null ? 'El plan quedó activo: ya lo ve en su app.' : (que.tipo === 'ACTIVADA' ? R.activada : R.yaQuedoActiva)(persona.numero, persona.nombre));
        return antesDeSalir(() => router.push(salida));
      case 'IMPIDE':
        setRevision({ version, como: 'lista', problemas: que.problemas });
        return setError(R.impide);
      case 'YA_NO_ESTA':
        return setError(R.yaNoEsta);
      case 'CAMBIO_EN_OTRA_PESTANA':
        return setError(R.cambioEnOtraPestana);
      case 'OTRO_PLAN_VIGENTE':
        return setError(R.otroPlanVigente('entrenamiento'));
      case 'SIN_CAPACIDAD':
        return setError(R.sinCapacidad);
      case 'INCIERTO':
        return setError(R.incierto);
      default:
        return setError(R.otro);
    }
  };

  const queFalta = noSeGuarda || impiden.length > 0 ? null : fallo || deEsta?.como === 'no-se-pudo' ? null : !deEsta || deEsta.como === 'revisando' ? A.revisando : fecha === undefined ? Q.falta : null;
  return (
    <Ventana
      titulo={persona.numero === null ? 'Antes de activar' : A.titulo(persona.numero, 'Entrenamiento')}
      bajada={persona.numero === null ? null : A.bajada(persona.vigente?.numero ?? null, !persona.vigente)}
      ancho="grande"
      enviando={activando}
      alCerrar={alCerrar}
      pie={
        <>
          {queFalta ? (
            <p className="be-nota" role="status">
              {queFalta}
            </p>
          ) : null}
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(!sePuede, () => void activar())}>
            {activando ? A.activando : 'Activar'}
          </button>
        </>
      }
    >
      <div className="be-mesaent-activar">
        <div className="be-formulario">
          {error ? <Falla texto={error} /> : null}
          {choque || yaNoEsta ? <Falla texto={yaNoEsta ? R.yaNoEsta : R.cambioEnOtraPestana} /> : null}
          {fallo && !choque && !yaNoEsta ? <Falla texto="No se pudo guardar lo último, y se activa lo guardado." reintentar={() => void guardarYa()} /> : null}
          {deEsta?.como === 'no-se-pudo' ? <Falla texto={A.noSePudoRevisar} reintentar={() => void revisar()} /> : null}
          <section>
            <h3>{A.loQueImpide}</h3>
            {impiden.length > 0 ? <Cosas cosas={impiden} ir={ir} /> : <p className="be-nota">{deEsta?.como === 'lista' ? A.nadaImpide : A.revisando}</p>}
          </section>
          {quedan.length > 0 ? (
            <section>
              <h3>{A.sinCompletar}</h3>
              <Cosas cosas={quedan} ir={ir} />
            </section>
          ) : null}
          {/* Mientras se activa no se cambia: se activaría con la fecha anterior a la que se ve. */}
          <fieldset className="be-mesaent-formas be-mesaent-con-calendario" disabled={activando}>
            <legend>{Q.pregunta}</legend>
            <div>
              {opcionesDeLaPregunta(hoy, true, (f) => `${nombreDelDiaDeLaSemana(f)} ${diaDelAnioEnCurso(f, hoy)}`).map((o) => (
                <label key={o.clave} className="be-mesaent-forma">
                  <input type="radio" name={`${id}-cuando`} checked={claveDeLaEleccion(cuando, hoy) === o.clave} onChange={() => elegir(o.clave === 'fecha' ? { tipo: 'FECHA', fecha: fecha ?? '' } : o.eleccion)} />
                  <span>
                    <strong>{o.texto}</strong>
                  </span>
                </label>
              ))}
            </div>
            {cuando.tipo === 'FECHA' && claveDeLaEleccion(cuando, hoy) === 'fecha' ? <CampoDeFecha id={`${id}-fecha`} etiqueta={Q.laFecha} value={cuando.fecha} onChange={(f) => elegir({ tipo: 'FECHA', fecha: f })} /> : null}
            {cuando.tipo === 'SIN_FECHA' ? <p className="be-nota">{persona.vigente ? 'Al activar no se acuerda una fecha nueva. Si ya había una revisión acordada, no cambia.' : 'Sin fecha, queda en «Tu semana» hasta que acuerdes una revisión.'}</p> : null}
          </fieldset>
        </div>
        <div className="be-formulario">
          <section>
            <h3>{persona.vigente ? A.loQueCambia(persona.vigente.numero) : A.loQueTiene}</h3>
            {!persona.vigente ? <p className="be-nota">{A.primeraVersion}</p> : null}
            {vigente === 'leyendo' ? <p className="be-nota">Leyendo la que ve hoy…</p> : null}
            {vigente === 'no-se-pudo' ? <p className="be-nota">{A.sinLaVigente}</p> : null}
            {cambios && cambios.lista.length === 0 ? <p className="be-nota">{A.sinCambios}</p> : null}
            {cambios && cambios.lista.length > 0 ? (
              <>
                {persona.vigente ? <p className="be-nota">{textoDeLosContadores(cambios)}</p> : null}
                <ul className="be-mesaent-renglones">
                  {cambios.lista.slice(0, CAMBIOS_A_LA_VISTA).map((c, n) => (
                    <li key={n}>{soloLoQueCambia(c)}</li>
                  ))}
                </ul>
                {cambios.lista.length > CAMBIOS_A_LA_VISTA ? <p className="be-nota">{A.yMas(cambios.lista.length - CAMBIOS_A_LA_VISTA)}</p> : null}
              </>
            ) : null}
          </section>
          <section>
            <h3>{A.loQueVe(persona.nombre)}</h3>
            <ul className="be-mesaent-renglones">
              {sesionesDe(estado.bloques).map((s, n) => (
                <li key={s.sessionId ?? n}>
                  {nombreDeSesion(s, n)} · {s.prescriptions.length === 1 ? '1 ejercicio' : `${s.prescriptions.length} ejercicios`}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Ventana>
  );
}

export function Cosas({ cosas, ir }: { cosas: readonly ProblemaDicho[]; ir: (p: ProblemaDicho) => void }) {
  return (
    <ul className="be-mesaent-cosas">
      {cosas.map((c) => (
        <li key={c.clave}>
          {c.lugar ? (
            <button type="button" onClick={() => ir(c)}>
              {c.texto}
              <Icono nombre="derecha" tamano={18} />
            </button>
          ) : (
            c.texto
          )}
        </li>
      ))}
    </ul>
  );
}
