'use client';

/**
 * Empezar una versión nueva del plan de entrenamiento: copiando la activa, en blanco, desde una plantilla tuya o desde una de BE. La
 * activa no cambia hasta que se active la nueva. Lo creado se abre en la mesa; lo que salió de una de BE se queda acá para decir qué
 * faltó, si algo faltó.
 */
import { COPY_PLANTILLAS, COPY_PLANTILLAS_DE_BE, type PlantillaDeBeApi } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAntesDeSalir } from '../../../../../../components/salida-segura';
import { api } from '../../../../../../lib/api';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../../../lib/intento';
import { useLasTuyas } from '../../../../datos/las-tuyas';
import { olvidarLosPlanes } from '../../../../datos/personas';
import { useLasDeBe } from '../../../../datos/plantillas';
import { porQueNo, textoDelPorQue, useSigueAca } from '../../../../datos/usar-estante';
import { nacioDeUnaTuya } from '../../../../mesa/entrenamiento/al-nacer';
import { hrefDeLaMesa } from '../../../../mesa/rutas';
import { Falla } from '../../../../piezas/falla';
import { Segmento } from '../../../../piezas/segmento';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { SU_PLAN_CAMBIO } from '../../../../piezas/usarla';
import { Ventana } from '../../../../piezas/ventana';
import { enSesiones, leerPlantillaDeBe, renglonDeLaTapa } from '../../../../plantillas/lectura';
import { useFicha } from '../../usar-ficha';

/** De dónde sale la nueva. */
export type DeDonde = { readonly basedOnPlanId: string } | { readonly fromTemplateVersionId: string } | { readonly deBe: Pick<PlantillaDeBeApi, 'key' | 'version'> } | 'en-blanco';
const EN_BLANCO = { initialStructure: { blocks: [{ label: 'Fase 1', sessions: [] }] } };

/** `alCambiar`: el plan cambió mientras tanto; hay que volver a leerlo. */
export function useUnaVersionNueva(objetivoId: string | null | undefined, alCambiar: () => void) {
  const { token, id, sesionPerdida, avisarSinAcceso, avisar } = useFicha();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const sigueAca = useSigueAca();
  const intento = useClaveDeIntento();
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** `true`: quedó hecha y se sigue en esta página. */
  const crear = async (de: DeDonde): Promise<boolean> => {
    if (creando || !objetivoId) return false;
    setCreando(true);
    setError(null);
    // Lo mismo, mandado de nuevo después de un corte, es el mismo intento: no quedan dos.
    const clave = intento.actual(JSON.stringify([objetivoId, de]));
    const conBe = typeof de === 'object' && 'deBe' in de ? de.deBe : null;
    const r = conBe
      ? await api.crearPlanDesdePlantillaDeBe(token, id, { objectiveVersionId: objetivoId, templateKey: conBe.key, templateVersion: conBe.version }, clave)
      : await api.crearPlanDeEntrenamiento(token, id, { objectiveVersionId: objetivoId, ...(de === 'en-blanco' ? EN_BLANCO : (de as Exclude<DeDonde, 'en-blanco' | { readonly deBe: unknown }>)) }, clave);
    intento.registrar(r);
    if (sesionPerdida(r)) return false;
    if (r.ok) {
      const { planId } = r.datos.data;
      const falto = 'beTemplate' in r.datos ? loQueFalto(r.datos.beTemplate as LoQueTrajoLaDeBe) : null;
      if (typeof de === 'object' && 'fromTemplateVersionId' in de) nacioDeUnaTuya(planId);
      olvidarLosPlanes();
      if (!sigueAca()) return false;
      const seguir = () => antesDeSalir(() => router.push(hrefDeLaMesa('entrenamiento', id, planId)));
      if (falto) {
        setCreando(false);
        avisar({ texto: falto, accion: { texto: 'Seguir armándola', alTocar: seguir } });
        alCambiar();
        return true;
      }
      // Sigue esperando hasta que la página cambia: un segundo toque no pide otra.
      seguir();
      return false;
    }
    setCreando(false);
    if (porQueNo(r) === 'NO_ESTA') {
      avisarSinAcceso();
      return false;
    }
    const codigo = r.tipo === 'API' ? r.codigo : null;
    if (codigo === 'TEMPLATE_ARCHIVED') setError(conBe ? 'BE retiró esta plantilla: ya no se puede usar.' : COPY_PLANTILLAS.archivadaNoSeAplica);
    else if (codigo === 'RESOURCE_CONFLICT' || codigo === 'OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE') {
      setError(conBe && codigo === 'RESOURCE_CONFLICT' ? 'Su plan o la plantilla de BE cambiaron hace un momento: mirá cómo quedó y volvé a intentar.' : SU_PLAN_CAMBIO);
      alCambiar();
    } else setError(mensajeDeFallo(r));
    return false;
  };
  return { creando, error, crear, olvidarElError: () => setError(null) };
}
export type UnaVersionNueva = ReturnType<typeof useUnaVersionNueva>;

interface LoQueTrajoLaDeBe {
  readonly loads: readonly { readonly status: string; readonly exerciseName: string }[];
  readonly unavailableExercises: readonly string[];
}
/** Lo que una de BE no pudo completar: cargas sin 1RM y ejercicios que ya no están. `null`: entró todo. */
function loQueFalto({ loads, unavailableExercises }: LoQueTrajoLaDeBe): string | null {
  const sinSu1RM = new Set(loads.filter((l) => l.status === 'WITHOUT_ONE_REP_MAX').map((l) => l.exerciseName)).size;
  const falto = [...(sinSu1RM > 0 ? [COPY_PLANTILLAS_DE_BE.paraCompletarCuenta(sinSu1RM)] : []), ...(unavailableExercises.length > 0 ? [COPY_PLANTILLAS_DE_BE.noEntraron(unavailableExercises)] : [])];
  return falto.length > 0 ? [COPY_PLANTILLAS_DE_BE.aplicada, ...falto].join(' ') : null;
}

export function VentanaDesdeUnaPlantilla({ nueva, alCerrar }: { nueva: UnaVersionNueva; alCerrar: () => void }) {
  const { nombre } = useFicha();
  const [deQuien, setDeQuien] = useState<'tuyas' | 'be'>('tuyas');
  const empezar = (de: DeDonde) => void nueva.crear(de).then((quedo) => quedo && alCerrar());
  return (
    <Ventana titulo="Empezar desde una plantilla" bajada={`Se abre como versión en preparación. ${nombre} no la ve hasta que la actives.`} enviando={nueva.creando} alCerrar={alCerrar}>
      {nueva.error ? <Falla texto={nueva.error} alCerrar={nueva.olvidarElError} /> : null}
      <Segmento
        etiqueta="De quién es la plantilla"
        valor={deQuien}
        opciones={[
          { valor: 'tuyas', texto: 'Tuyas' },
          { valor: 'be', texto: 'De BE' },
        ]}
        alElegir={setDeQuien}
      />
      {deQuien === 'tuyas' ? <Tuyas creando={nueva.creando} alEmpezar={empezar} /> : <DeBe creando={nueva.creando} alEmpezar={empezar} />}
    </Ventana>
  );
}

function Tuyas({ creando, alEmpezar }: { creando: boolean; alEmpezar: (de: DeDonde) => void }) {
  const { token, sesionPerdida } = useFicha();
  const { estado, recargar, verMas } = useLasTuyas(token, sesionPerdida);
  const lista = estado.tipo === 'listo' ? estado : null;
  const enUso = lista ? lista.items.filter((p) => p.state === 'ACTIVE') : [];
  const queNoLlego = estado.tipo === 'error' ? estado.motivo : lista?.fallaAlActualizar;
  return (
    <>
      {queNoLlego ? <Falla texto={textoDelPorQue(queNoLlego, 'tus plantillas')} reintentar={() => void recargar()} /> : null}
      {estado.tipo === 'cargando' ? <Leyendo /> : null}
      {lista?.completa && enUso.length === 0 ? <p className="be-vacio">Todavía no tenés plantillas en uso. Podés guardar el plan de alguien como plantilla y empezar desde ahí.</p> : null}
      {enUso.length > 0 ? (
        <ul className="be-versiones">
          {enUso.map((p) => (
            <Una key={p.templateId} nombre={p.name} dice={`${enSesiones(p.sessionCount)}${p.copiedLoads ? ' · con cargas de referencia: revisalas' : ''}`} creando={creando} alEmpezar={() => alEmpezar({ fromTemplateVersionId: p.versionId })} />
          ))}
        </ul>
      ) : null}
      {enUso.length > 0 ? <p className="be-nota">Lo que va en porcentaje toma los kilos de su 1RM. Donde no lo tengas, queda para completar.</p> : null}
      {lista && !lista.completa ? (
        <button type="button" className="be-boton be-boton--secundario be-ver-mas" {...siNoEspera(lista.actualizando, () => void verMas())}>
          {lista.actualizando ? 'Leyendo…' : 'Ver más'}
        </button>
      ) : null}
    </>
  );
}

function DeBe({ creando, alEmpezar }: { creando: boolean; alEmpezar: (de: DeDonde) => void }) {
  const { token, sesionPerdida } = useFicha();
  const { lectura, releer } = useLasDeBe(token, sesionPerdida);
  if (lectura.tipo === 'cargando') return <Leyendo />;
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'las plantillas de BE')} reintentar={() => releer(true)} />;
  if (lectura.valor.length === 0) return <p className="be-vacio">{COPY_PLANTILLAS_DE_BE.ninguna}</p>;
  return (
    <>
      <ul className="be-versiones">
        {lectura.valor.map((p) => (
          <Una key={p.key} nombre={p.name} dice={renglonDeLaTapa(leerPlantillaDeBe(p))} creando={creando} alEmpezar={() => alEmpezar({ deBe: { key: p.key, version: p.version } })} />
        ))}
      </ul>
      {lectura.valor.some((p) => p.intensity === 'PERCENT_RM') ? <p className="be-nota">Las cargas salen del 1RM de la persona. Donde no lo tengas, quedan para completar.</p> : null}
    </>
  );
}

function Una({ nombre, dice, creando, alEmpezar }: { nombre: string; dice: string; creando: boolean; alEmpezar: () => void }) {
  return (
    <li>
      <div>
        <h3>{nombre}</h3>
        <p className="be-nota">{dice}</p>
      </div>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(creando, alEmpezar)}>
        Empezar con esta<span className="visualmente-oculto">: {nombre}</span>
      </button>
    </li>
  );
}

function Leyendo() {
  return (
    <div className="be-versiones" role="status">
      <span className="visualmente-oculto">Leyendo las plantillas…</span>
      {[0, 1].map((i) => (
        <span key={i} className="be-espera be-versiones__espera" aria-hidden="true" />
      ))}
    </div>
  );
}
