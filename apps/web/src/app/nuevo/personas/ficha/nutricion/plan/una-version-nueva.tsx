'use client';

/**
 * Empezar una versión nueva del plan de comidas —copiando la activa, en blanco o desde una plantilla— y descartar la que está en
 * preparación. La activa no cambia hasta que se active la nueva. Lo creado se abre en la mesa.
 */
import { COPY_DESCARTAR_LA_VERSION as D, COPY_PLANTILLAS, type CrearPlanRequest } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAntesDeSalir } from '../../../../../../components/salida-segura';
import { api } from '../../../../../../lib/api';
import { diaSinElAnioEnCurso } from '../../../../../../lib/formato';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../../../../lib/intento';
import { cuadroDelDescarte, resultadoDelDescarte, textoDelDescarteQueNoSeHizo } from '../../../../../pro/advisees/descartar-el-borrador';
import { olvidarLosPlanesDeComidas, useLasTuyasDeComidas } from '../../../../datos/comidas';
import { porQueNo, textoDelPorQue, useSigueAca } from '../../../../datos/usar-estante';
import { hrefDeLaMesa } from '../../../../mesa/rutas';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { SU_PLAN_CAMBIO } from '../../../../piezas/usarla';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { useFicha } from '../../usar-ficha';
import type { ComoEstan, EnPreparacion } from './versiones';

/** De dónde sale la nueva. */
export type DeDonde = { readonly basedOnPlanId: string } | { readonly fromTemplateVersionId: string } | 'en-blanco';
const EN_BLANCO = { initialStructure: { dayTypes: [{ label: 'Día habitual', meals: [] }] } };

/** `alCambiar`: el plan cambió mientras tanto; hay que volver a leerlo. */
export function useUnaVersionNueva(objetivoId: string | null | undefined, alCambiar: () => void) {
  const { token, id, sesionPerdida, avisarSinAcceso } = useFicha();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const sigueAca = useSigueAca();
  const intento = useClaveDeIntento();
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const crear = async (de: DeDonde) => {
    if (creando || !objetivoId) return;
    setCreando(true);
    setError(null);
    const cuerpo: CrearPlanRequest = { objectiveVersionId: objetivoId, ...(de === 'en-blanco' ? EN_BLANCO : de) };
    // Lo mismo, mandado de nuevo después de un corte, es el mismo intento: no quedan dos.
    const r = await api.crearBorradorDePlan(token, id, cuerpo, intento.actual(JSON.stringify(cuerpo)));
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      const { planId } = r.datos.data;
      olvidarLosPlanesDeComidas();
      // Sigue esperando hasta que la página cambia: un segundo toque no pide otra.
      if (sigueAca()) antesDeSalir(() => router.push(hrefDeLaMesa('comidas', id, planId)));
      return;
    }
    setCreando(false);
    if (porQueNo(r) === 'NO_ESTA') return avisarSinAcceso();
    if (r.tipo === 'API' && r.codigo === 'TEMPLATE_ARCHIVED') return setError(COPY_PLANTILLAS.archivadaNoSeAplica);
    if (r.tipo === 'API' && (r.codigo === 'RESOURCE_CONFLICT' || r.codigo === 'OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE')) {
      setError(SU_PLAN_CAMBIO);
      return alCambiar();
    }
    setError(mensajeDeFallo(r));
  };
  return { creando, error, crear, olvidarElError: () => setError(null) };
}
export type UnaVersionNueva = ReturnType<typeof useUnaVersionNueva>;

/** Las plantillas de comidas tuyas, para empezar con una. */
export function VentanaDesdeUnaPlantilla({ nueva, alCerrar }: { nueva: UnaVersionNueva; alCerrar: () => void }) {
  const { token, sesionPerdida, nombre } = useFicha();
  const { estado, recargar, verMas } = useLasTuyasDeComidas(token, sesionPerdida);
  const lista = estado.tipo === 'listo' ? estado : null;
  const enUso = lista ? lista.items.filter((p) => p.state === 'ACTIVE') : [];
  const queNoLlego = estado.tipo === 'error' ? estado.motivo : lista?.fallaAlActualizar;
  return (
    <Ventana titulo="Empezar desde una plantilla" bajada={`Se abre como versión en preparación. ${nombre} no la ve hasta que la actives.`} enviando={nueva.creando} alCerrar={alCerrar}>
      {nueva.error ? <Falla texto={nueva.error} alCerrar={nueva.olvidarElError} /> : null}
      {queNoLlego ? <Falla texto={textoDelPorQue(queNoLlego, 'tus plantillas de comidas')} reintentar={() => void recargar()} /> : null}
      {estado.tipo === 'cargando' ? (
        <div className="be-versiones" role="status">
          <span className="visualmente-oculto">Leyendo tus plantillas…</span>
          {[0, 1].map((i) => (
            <span key={i} className="be-espera be-versiones__espera" aria-hidden="true" />
          ))}
        </div>
      ) : null}
      {lista?.completa && enUso.length === 0 ? <p className="be-vacio">Todavía no tenés plantillas de comidas en uso. Podés guardar el plan de alguien como plantilla y empezar desde ahí.</p> : null}
      {enUso.length > 0 ? (
        <ul className="be-versiones">
          {enUso.map((p) => (
            <li key={p.templateId}>
              <div>
                <h3>{p.name}</h3>
                <p className="be-nota">{`${COPY_PLANTILLAS.comidas(p.mealCount)} · ${p.copiedQuantities ? COPY_PLANTILLAS.conCantidades : COPY_PLANTILLAS.sinCantidades}`}</p>
              </div>
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(nueva.creando, () => void nueva.crear({ fromTemplateVersionId: p.versionId }))}>
                Empezar con esta<span className="visualmente-oculto">: {p.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {lista && !lista.completa ? (
        <button type="button" className="be-boton be-boton--secundario be-ver-mas" {...siNoEspera(lista.actualizando, () => void verMas())}>
          {lista.actualizando ? 'Leyendo…' : 'Ver más'}
        </button>
      ) : null}
    </Ventana>
  );
}

/** Descartar no se deshace: se pregunta, diciendo qué se borra y qué no cambia. */
export function VentanaDeDescartar({ enPreparacion, vigente, alDescartar, alCerrar }: { enPreparacion: EnPreparacion; vigente: ComoEstan['vigente']; alDescartar: (texto: string) => void; alCerrar: () => void }) {
  const { token, sesionPerdida, nombre } = useFicha();
  const intento = useClaveDeIntento();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly duda: boolean } | null>(null);
  const cuadro = cuadroDelDescarte({ numero: enPreparacion.numero, vigente: vigente && { numero: vigente.numero, desde: diaSinElAnioEnCurso(vigente.activadaEl) }, sinGuardar: false, persona: nombre });
  const descartar = async () => {
    setEnviando(true);
    setError(null);
    const r = await api.descartarBorradorDePlanNutricional(token, enPreparacion.planId, enPreparacion.version, intento.actual(enPreparacion.planId));
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    setEnviando(false);
    const texto = textoDelDescarteQueNoSeHizo(resultadoDelDescarte(r));
    if (texto) return setError({ texto, duda: esIncierto(r) });
    olvidarLosPlanesDeComidas();
    alDescartar(D.descartada(vigente?.numero ?? null));
  };
  return (
    <Ventana
      titulo={cuadro.titulo}
      ancho="chica"
      enviando={enviando}
      alCerrar={() => {
        // Con la duda, o si cambió en otra pestaña, lo leído ya no vale.
        if (error) olvidarLosPlanesDeComidas();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(enviando, () => void descartar())}>
            {enviando ? D.descartando : error?.duda ? 'Volver a intentar' : cuadro.confirmar}
          </button>
        </>
      }
    >
      {cuadro.parrafos.map((p) => (
        <p key={p}>{p}</p>
      ))}
      <p>
        <strong>{D.noSeDeshace}</strong> {D.paraConservar}
      </p>
      {error ? <Falla texto={error.texto} /> : null}
    </Ventana>
  );
}
