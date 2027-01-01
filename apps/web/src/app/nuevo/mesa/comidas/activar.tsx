'use client';

/**
 * Revisar y activar el plan de comidas, igual que el de entrenamiento: primero se guarda lo último, después BE revisa lo guardado y
 * recién ahí se puede activar. Se dice lo que impide (cada cosa lleva a su lugar), lo que queda sin completar, lo que cambia frente a lo
 * que la persona ve hoy, lo que va a ver y cuándo se vuelve a revisar, que se elige siempre.
 *
 * Si la respuesta se pierde, se mira cómo quedó antes de decir nada, y el intento siguiente reusa la misma clave.
 */
import { COPY_LO_QUE_EVITA, type ValidationIssue } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { CampoDeFecha } from '../../../../components/campo-de-fecha';
import { Icono } from '../../../../components/icono';
import { useAntesDeSalir } from '../../../../components/salida-segura';
import { api } from '../../../../lib/api';
import { dejarAvisoPara } from '../../../../lib/aviso-al-llegar';
import { claveDeLaEleccion, COPY_CUANDO as Q, eleccionAlActivar, fechaQueResulta, opcionesDeLaPregunta, type EleccionDeLaProxima } from '../../../../lib/cuando-la-revisas';
import { diaDelAnioEnCurso, nombreDelDiaDeLaSemana } from '../../../../lib/formato';
import { useClaveDeIntento } from '../../../../lib/intento';
import { CAMBIOS_A_LA_VISTA, COPY_ANTES_DE_ACTIVAR as A } from '../../../pro/advisees/antes-de-activar';
import { compararNutricion, textoDeLosContadores } from '../../../pro/advisees/comparar-versiones';
import { opcionesQueSiguen } from '../../../pro/advisees/nutrition/receta-en-el-plan';
import { COPY_RESULTADO_DE_ACTIVAR as R, hayQueReleer, loQuePasoAlActivar, type VersionReleida } from '../../../pro/advisees/resultado-de-activar';
import { loQueQuedaSinCompletarEnNutricion } from '../../../pro/advisees/revisar-el-plan';
import { hoyEn } from '../../../pro/advisees/seguimiento/estado';
import { olvidarLosPlanesDeComidas } from '../../datos/comidas';
import { olvidarLosPlanesDeAlguien, useUnaVersion, type UnaVersionActivada } from '../../datos/mesa-comidas';
import { olvidarLosPlanes } from '../../datos/personas';
import { useSigueAca, type SesionPerdida } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { siNoEspera } from '../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { enComidas, enOpciones, type AlimentosDelCatalogo } from '../../plantillas/comidas/lectura';
import { aEntrada, decirElProblema, laFechaQueRige, type ProblemaDicho } from './borrador';
import { cuidadosDelPlan, loQueFaltaSaber, sinAvisos } from './cuidado';
import { hrefDeSuPlan } from './direccion';
import { nombreDelDia } from './estructura';
import type { LoSuyo } from './lo-que-contesto';
import type { BorradorAbierto } from './usar-borrador';

type Revision = { readonly version: string; readonly como: 'revisando' | 'no-se-pudo' } | { readonly version: string; readonly como: 'lista'; readonly problemas: readonly ValidationIssue[] };
const NINGUNO: readonly ValidationIssue[] = [];

export function VentanaDeActivar({
  token,
  sesionPerdida,
  personaId,
  nombre,
  numero,
  vigente,
  borrador: b,
  suyo,
  delCatalogo,
  ir,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  personaId: string;
  nombre: string;
  /** El que va a tener. */
  numero: number;
  vigente: UnaVersionActivada | null;
  borrador: BorradorAbierto;
  /** Lo que contestó: lo que no puede o no come. */
  suyo: LoSuyo;
  delCatalogo: AlimentosDelCatalogo;
  /** A donde se corrige. */
  ir: (p: ProblemaDicho) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const sigueAca = useSigueAca();
  const intento = useClaveDeIntento();
  const [hoy] = useState(() => hoyEn());
  const { planId, version } = b.version;
  const { porGuardar: sucio, guardando, fallo, problemas, choque, seFue, guardar } = b;
  const [revision, setRevision] = useState<Revision | null>(null);
  const [elegida, setCuando] = useState<EleccionDeLaProxima>(() => eleccionAlActivar(b.proxima));
  const cuando = laFechaQueRige(elegida, b.proxima, hoy);
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { lectura: laDeHoy } = useUnaVersion(token, vigente?.planId ?? null, sesionPerdida);
  const noSeGuarda = problemas.length > 0 || choque !== null || seFue !== null;

  // Lo último, guardado ya: se revisa y se activa lo que tiene BE. Un guardado que falló lo repite quien mira.
  useEffect(() => {
    if (sucio && !guardando && !fallo && !noSeGuarda) void guardar();
  }, [sucio, guardando, fallo, noSeGuarda, guardar]);

  const revisar = useCallback(async () => {
    setRevision({ version, como: 'revisando' });
    const r = await api.validarPlan(token, planId, version);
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
  const { estructura } = b;
  const { nombres } = b.citado;
  const impiden = useMemo(() => {
    const dichos = [...problemas, ...deBe].map((p) => decirElProblema(p, estructura, nombres));
    return dichos.filter((p, n) => dichos.findIndex((q) => q.clave === p.clave) === n);
  }, [problemas, deBe, estructura, nombres]);
  const { susAlimentos } = b;
  const cuidados = useMemo(() => cuidadosDelPlan(estructura, nombres, susAlimentos, (x) => delCatalogo(x)?.foodGroup ?? null, suyo.cuidar), [estructura, nombres, susAlimentos, b.version, delCatalogo, suyo.cuidar]);
  const quedan = useMemo(() => loQueQuedaSinCompletarEnNutricion(estructura).map((p) => decirElProblema(p, estructura, nombres)), [estructura, nombres]);
  const deHoy = laDeHoy.tipo === 'lista' ? laDeHoy.valor.plan : null;
  const cambios = useMemo(() => (vigente && !deHoy ? null : compararNutricion(deHoy ? aEntrada(deHoy) : [], estructura)), [vigente, deHoy, estructura]);

  const fecha = fechaQueResulta(cuando, hoy);
  const elegir = (e: EleccionDeLaProxima) => {
    setCuando(e);
    const cual = fechaQueResulta(e, hoy);
    if (cual !== undefined) b.fijarProxima(cual);
  };

  const sePuede = deEsta?.como === 'lista' && impiden.length === 0 && fecha !== undefined && !guardando && !activando && !noSeGuarda;
  const salida = hrefDeSuPlan(personaId);
  const activar = async () => {
    setActivando(true);
    setError(null);
    const r = await api.activarPlan(token, planId, version, intento.actual(`${planId}:${version}`));
    intento.registrar(r);
    if (!sigueAca() || sesionPerdida(r)) return;
    let releida: VersionReleida | null = null;
    if (hayQueReleer(r)) {
      const actual = await api.consultarPlan(token, planId);
      if (!sigueAca() || sesionPerdida(actual)) return;
      releida = actual.ok ? { estado: actual.datos.data.state, version: actual.datos.data.version } : actual.tipo === 'API' && actual.codigo === 'RESOURCE_NOT_FOUND' ? { estado: 'NO_ESTA' } : null;
    }
    setActivando(false);
    const que = loQuePasoAlActivar(r, releida, version);
    switch (que.tipo) {
      case 'ACTIVADA':
      case 'YA_QUEDO_ACTIVA':
        olvidarLosPlanes();
        olvidarLosPlanesDeComidas();
        olvidarLosPlanesDeAlguien();
        dejarAvisoPara(salida, (que.tipo === 'ACTIVADA' ? R.activada : R.yaQuedoActiva)(numero, nombre));
        return antesDeSalir(() => router.push(salida));
      case 'IMPIDE':
        setRevision({ version, como: 'lista', problemas: que.problemas });
        return setError(R.impide);
      case 'YA_NO_ESTA':
        return setError(R.yaNoEsta);
      case 'CAMBIO_EN_OTRA_PESTANA':
        return setError(R.cambioEnOtraPestana);
      case 'OTRO_PLAN_VIGENTE':
        return setError(R.otroPlanVigente('nutricion'));
      case 'SIN_CAPACIDAD':
        return setError(R.sinCapacidad);
      case 'INCIERTO':
        return setError(R.incierto);
      default:
        return setError(R.otro);
    }
  };

  const queFalta = noSeGuarda || impiden.length > 0 || fallo || deEsta?.como === 'no-se-pudo' ? null : !deEsta || deEsta.como === 'revisando' ? A.revisando : fecha === undefined ? Q.falta : null;
  return (
    <Ventana
      titulo={A.titulo(numero, 'Nutrición')}
      bajada={A.bajada(vigente?.numero ?? null, !vigente)}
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
      <div className="be-mesacom-activar">
        <div className="be-formulario">
          {error ? <Falla texto={error} /> : null}
          {choque || seFue ? <Falla texto={seFue ? R.yaNoEsta : R.cambioEnOtraPestana} /> : null}
          {fallo && !choque && !seFue ? <Falla texto="No se pudo guardar lo último, y se activa lo guardado." reintentar={() => void guardar()} /> : null}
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
          <fieldset className="be-mesacom-cuando" disabled={activando}>
            <legend>{Q.pregunta}</legend>
            <div>
              {opcionesDeLaPregunta(hoy, true, (f) => `${nombreDelDiaDeLaSemana(f)} ${diaDelAnioEnCurso(f, hoy)}`).map((o) => (
                <label key={o.clave}>
                  <input type="radio" name={`${id}-cuando`} checked={claveDeLaEleccion(cuando, hoy) === o.clave} onChange={() => elegir(o.clave === 'fecha' ? { tipo: 'FECHA', fecha: fecha ?? '' } : o.eleccion)} />
                  <span>{o.texto}</span>
                </label>
              ))}
            </div>
            {cuando.tipo === 'FECHA' && claveDeLaEleccion(cuando, hoy) === 'fecha' ? <CampoDeFecha id={`${id}-fecha`} etiqueta={Q.laFecha} value={cuando.fecha} onChange={(f) => elegir({ tipo: 'FECHA', fecha: f })} /> : null}
            {cuando.tipo === 'SIN_FECHA' ? <p className="be-nota">{vigente ? 'Al activar no se acuerda una fecha nueva. Si ya había una revisión acordada, no cambia.' : 'Sin fecha, queda en «Tu semana» hasta que acuerdes una revisión.'}</p> : null}
          </fieldset>
        </div>
        <div className="be-formulario">
          <section>
            <h3>Lo que no puede o no come</h3>
            {suyo.lectura.tipo === 'falla' ? (
              <Falla texto="No pudimos leer lo que contestó: fijate si tiene alergias antes de activar." reintentar={() => suyo.releer()} />
            ) : suyo.lectura.tipo !== 'lista' ? (
              <p className="be-nota">Leyendo lo que contestó…</p>
            ) : (
              <>
                {loQueFaltaSaber(suyo.cuidar).map((t) => (
                  <p key={t} className="be-nota">
                    {t}
                  </p>
                ))}
                {cuidados.platos.length > 0 ? <Cosas cosas={cuidados.platos} ir={ir} /> : <p className="be-nota">{sinAvisos(suyo.cuidar).texto}</p>}
                {cuidados.sinLeer > 0 ? <p className="be-nota">{cuidados.sinLeer === 1 ? 'Un plato todavía no se pudo mirar.' : `${cuidados.sinLeer} platos todavía no se pudieron mirar.`}</p> : null}
                {cuidados.platos.length > 0 || sinAvisos(suyo.cuidar).comparo ? <p className="be-nota">{COPY_LO_QUE_EVITA.alcance}</p> : null}
              </>
            )}
          </section>
          <section>
            <h3>{vigente ? A.loQueCambia(vigente.numero) : A.loQueTiene}</h3>
            {!vigente ? <p className="be-nota">{A.primeraVersion}</p> : null}
            {vigente && laDeHoy.tipo === 'falla' ? <p className="be-nota">{A.sinLaVigente}</p> : vigente && !deHoy ? <p className="be-nota">Leyendo la que ve hoy…</p> : null}
            {cambios && cambios.lista.length === 0 ? <p className="be-nota">{A.sinCambios}</p> : null}
            {cambios && cambios.lista.length > 0 ? (
              <>
                {vigente ? <p className="be-nota">{textoDeLosContadores(cambios)}</p> : null}
                <ul className="be-mesacom-renglones">
                  {cambios.lista.slice(0, CAMBIOS_A_LA_VISTA).map((c, n) => (
                    <li key={n}>{c}</li>
                  ))}
                </ul>
                {cambios.lista.length > CAMBIOS_A_LA_VISTA ? <p className="be-nota">{A.yMas(cambios.lista.length - CAMBIOS_A_LA_VISTA)}</p> : null}
              </>
            ) : null}
          </section>
          <section>
            <h3>{A.loQueVe(nombre)}</h3>
            <ul className="be-mesacom-renglones">
              {estructura.map((d, i) => (
                <li key={d.dayTypeId ?? i}>
                  {nombreDelDia(d, i)} · {enComidas(d.meals.length)}, {enOpciones(d.meals.reduce((s, m) => s + opcionesQueSiguen(m.options), 0))}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Ventana>
  );
}

function Cosas({ cosas, ir }: { cosas: readonly ProblemaDicho[]; ir: (p: ProblemaDicho) => void }) {
  return (
    <ul className="be-mesacom-cosas">
      {cosas.map((c) => (
        <li key={c.clave}>
          {c.dia === null ? (
            `${c.donde}: ${c.que}`
          ) : (
            <button type="button" onClick={() => ir(c)}>
              {c.donde}: {c.que}
              <Icono nombre="derecha" tamano={18} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
