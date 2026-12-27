'use client';

/**
 * Registrar una evaluación de Entrenamiento: qué quiere lograr, con qué cuenta y qué le molesta, al lado de lo que contó. Una evaluación
 * no se edita: la siguiente es otra. Lo que respondió queda vinculado, en la versión que se vio, y además se puede citar una respuesta.
 */
import { CONCEPTOS_FRECUENTES_DE_ENTRENAMIENTO, COPY_EVALUACION_INICIAL as EI, MAXIMO_DE_FORMULARIOS_VINCULADOS, type CrearEvaluacionDeEntrenamientoRequest } from '@be/domain';
import { useState } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { api } from '../../../../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../../../../lib/intento';
import { diaConAnio, useLoQueSabeDeLaPersona } from '../../../../../pro/advisees/evaluacion/evaluacion-inicial';
import { vincularAlRegistrar } from '../../../../../pro/advisees/evaluacion/formularios-de-la-evaluacion';
import { tomarAvisoDeVinculos } from '../../../../../pro/advisees/evaluacion/formularios-vinculados';
import { altasDeCadaPersona, useAlta } from '../../../../datos/altas';
import { olvidarSusEvaluacionesDeEntrenamiento } from '../../../../datos/para-entrenar';
import { porQueNo } from '../../../../datos/usar-estante';
import { Campo, type UnidadDelCampo } from '../../../../piezas/campo';
import { Falla } from '../../../../piezas/falla';
import { Novedad } from '../../../../piezas/novedad';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { elMomentoDe } from '../../antropometria/mesa';
import { citarOSacar, laEvaluacionNueva, lasCitasDeEseDia, loQueLeFalta, LUGAR_DE_LA_EVALUACION, NADA_ANOTADO, yaEstaba, type LoQueSeAnota } from '../../nutricion/evaluacion/anotar';
import { LoQueConto } from '../../nutricion/evaluacion/lo-que-conto';
import { LosOtros } from '../../nutricion/evaluacion/los-otros';
import { useFicha } from '../../usar-ficha';
import { conLosFrecuentes, type Escritos } from './frecuentes';
import '../../nutricion/evaluacion/evaluacion.css';

const NADA_ESCRITO: Escritos = {};
/** Los que se cuentan con palabras llevan el ancho entero. */
const CON_PALABRAS: ReadonlySet<string> = new Set(['Lo que quiere lograr', 'Experiencia entrenando', 'Dónde entrena', 'Lesiones o molestias']);

/** Lo que se registra y, después, lo que se le vincula: van juntos, también al reintentar. */
interface Alta {
  readonly evaluacion: CrearEvaluacionDeEntrenamientoRequest;
  readonly vinculos: Parameters<typeof vincularAlRegistrar>[3];
}
const altas = altasDeCadaPersona<Alta>();

export function VentanaDeLaEvaluacion({ alGuardar, alCerrar }: { alGuardar: (quedo: { readonly sinVincular: boolean }) => void; alCerrar: (puedeHaberQuedado: boolean) => void }) {
  const { token, id, zona, hoy, nombre, sesionPerdida, avisarSinAcceso, abrir } = useFicha();
  const registrar = useAlta(altas, id);
  const { conto, releer } = useLoQueSabeDeLaPersona({ area: 'training', token, asesoradoId: id, sesionPerdida });
  const [a, setA] = useState<LoQueSeAnota>(NADA_ANOTADO);
  const [escritos, setEscritos] = useState(NADA_ESCRITO);
  const [revisado, setRevisado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly duda: boolean } | null>(null);
  /** Quedó la de antes de un corte, y no lo que está escrito. */
  const [quedo, setQuedo] = useState<string | null>(null);
  const pone = (parte: Partial<LoQueSeAnota>) => setA((x) => ({ ...x, ...parte }));

  const loQueConto = conto.estado === 'listo' ? conto.datos : null;
  const dia = a.cuando?.dia ?? hoy;
  const citadas = lasCitasDeEseDia(a.citadas, loQueConto?.respondidos ?? [], dia, zona);
  const quedanAfuera = loQueConto ? a.citadas.length - citadas.length : 0;
  const falta = loQueLeFalta(a, [], { zona, ahora: Date.now() });
  const queFalta = (lugar: string): string | null => (revisado ? (falta.find((x) => x.lugar === lugar)?.texto ?? null) : null);

  const guardar = async () => {
    if (enviando) return;
    // Mientras se lee no se registra: saldría sin los vínculos que la pantalla muestra un momento después.
    if (conto.estado === 'leyendo') return setError({ texto: EI.esperandoLasLecturas, duda: false });
    if (falta.length > 0) {
      setRevisado(true);
      requestAnimationFrame(() => document.getElementById(falta[0]!.lugar)?.focus());
      return;
    }
    const vinculos = (loQueConto?.respondidos ?? []).filter((r) => yaEstaba(r.form.answeredAt, dia, zona)).slice(0, MAXIMO_DE_FORMULARIOS_VINCULADOS).map((r) => ({ formResponseId: r.form.formResponseId, expectedVersion: r.form.version }));
    const todo = conLosFrecuentes({ ...a, citadas }, escritos);
    const que = JSON.stringify(todo);
    const cuerpo: CrearEvaluacionDeEntrenamientoRequest | null = laEvaluacionNueva(todo, [], { zona, ahora: new Date().toISOString(), enPalabras: diaConAnio });
    if (!cuerpo) return setError({ texto: 'Falta al menos un dato: completá alguno de los de arriba o sumá otro.', duda: false });
    setEnviando(true);
    setError(null);
    setQuedo(null);
    const { r, cuerpo: salio, conLoDeAntes } = await registrar(que, { evaluacion: cuerpo, vinculos }, (lo, clave) => api.crearEvaluacionDeEntrenamiento(token, id, lo.evaluacion, clave));
    if (sesionPerdida(r)) return;
    if (!r.ok) {
      setEnviando(false);
      if (porQueNo(r) === 'NO_ESTA') return avisarSinAcceso();
      if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
        // Las citas van en la versión que se vio: se sueltan, y se vuelven a elegir sobre lo que dice ahora.
        pone({ citadas: [] });
        releer();
        return setError({ texto: 'Una de las respuestas que citaste cambió recién. No se registró nada: volvé a mirar lo que contó y citala de nuevo.', duda: false });
      }
      return setError({ texto: mensajeDeFallo(r), duda: esIncierto(r) });
    }
    const { evaluationId } = r.datos.data;
    await vincularAlRegistrar(token, 'training', evaluationId, salio.vinculos);
    let sinVincular = tomarAvisoDeVinculos(evaluationId) !== null;
    if (sinVincular) {
      // Un corte puede perder la respuesta y no el vínculo: antes de decir que no quedaron, se mira.
      const quedaron = await api.formulariosVinculados(token, 'training', evaluationId);
      if (sesionPerdida(quedaron)) return;
      if (quedaron.ok && quedaron.datos.data.links.length > 0) sinVincular = false;
    }
    olvidarSusEvaluacionesDeEntrenamiento();
    setEnviando(false);
    if (conLoDeAntes) return setQuedo('Quedó registrada la que habías mandado antes del corte. Lo que cambiaste después sigue acá: si lo registrás, es otra evaluación.');
    alGuardar({ sinVincular });
  };

  return (
    <Ventana
      titulo="Una evaluación nueva"
      bajada={`Queda como la registres: la próxima es otra. ${nombre} no ve tus anotaciones.`}
      ancho="grande"
      enviando={enviando}
      enDuda={error?.duda ?? false}
      sinGuardar={a !== NADA_ANOTADO || escritos !== NADA_ESCRITO ? 'la evaluación' : null}
      alCerrar={() => {
        if (error?.duda) olvidarSusEvaluacionesDeEntrenamiento();
        alCerrar(quedo !== null || (error?.duda ?? false));
      }}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(enviando, () => void guardar())}>
            {enviando ? 'Registrando…' : 'Registrar la evaluación'}
          </button>
        </>
      }
    >
      <div className="be-evaluar">
        <div className="be-evaluar__que">
          <section aria-labelledby="evaluacion-parte">
            <h3 id="evaluacion-parte">De dónde parte</h3>
            <p className="be-nota">Queda como algo que te contó. Lo que mediste o calculaste va en «Sumar otro dato».</p>
            <div className="be-evaluar__datos">
              {CONCEPTOS_FRECUENTES_DE_ENTRENAMIENTO.map(({ concepto, unidad }) => (
                <div key={concepto} className={`be-evaluar__dato${CON_PALABRAS.has(concepto) ? ' be-evaluar__dato--ancho' : ''}`}>
                  <Campo etiqueta={concepto} unidad={(unidad || null) as UnidadDelCampo | null} valor={escritos[concepto] ?? ''} maximo={500} deshabilitado={enviando} alCambiar={(v) => setEscritos((x) => ({ ...x, [concepto]: v }))} />
                </div>
              ))}
            </div>
          </section>
          <LosOtros otros={a.otros} quieto={enviando} queFalta={queFalta} alCambiar={(cambio) => setA((x) => ({ ...x, otros: cambio(x.otros) }))} />
          <Campo etiqueta="Tus anotaciones" opcional renglones={4} valor={a.notas} maximo={4000} deshabilitado={enviando} ayuda={EI.ayudaDeLasAnotaciones(nombre)} alCambiar={(notas) => pone({ notas })} />
          <Campo etiqueta="En qué contexto" opcional valor={a.contexto} maximo={1000} renglones={2} deshabilitado={enviando} ayuda="Primera consulta, control, por teléfono." alCambiar={(contexto) => pone({ contexto })} />
          <div className="be-evaluar__cuando">
            <CampoDeFecha
              id="evaluacion-dia"
              etiqueta="Cuándo fue"
              value={dia}
              hoy={hoy}
              max={hoy}
              onChange={(d) => pone({ cuando: d === hoy ? null : { dia: d, hora: a.cuando?.hora ?? elMomentoDe(new Date().toISOString(), zona).hora } })}
            />
            {a.cuando ? <Campo id={LUGAR_DE_LA_EVALUACION.hora} etiqueta="Hora" valor={a.cuando.hora} maximo={8} deshabilitado={enviando} error={queFalta(LUGAR_DE_LA_EVALUACION.hora)} alCambiar={(hora) => pone({ cuando: { dia: a.cuando!.dia, hora } })} /> : null}
            {quedanAfuera > 0 ? (
              <p className="be-nota" role="status">
                {quedanAfuera === 1 ? 'Una respuesta que citaste es de después: no va' : `${quedanAfuera} respuestas que citaste son de después: no van`} con esta evaluación.
              </p>
            ) : null}
          </div>
          {error ? <Falla texto={error.texto} alCerrar={() => setError(null)} /> : null}
          <Novedad dice={quedo} />
        </div>
        <section className="be-evaluar__conto" aria-labelledby="evaluacion-conto">
          <h3 id="evaluacion-conto">{EI.loQueConto(nombre)}</h3>
          {conto.estado === 'leyendo' ? <span className="be-espera be-evaluar__espera" role="status" aria-label={EI.leyendo} /> : null}
          {conto.estado === 'error' ? <Falla texto={EI.noSePudoLeer} reintentar={releer} /> : null}
          {loQueConto ? <LoQueConto area="entrenamiento" conto={loQueConto} esDeDespues={(instante) => !yaEstaba(instante, dia, zona)} nombre={nombre} citadas={citadas} quieto={enviando} alCitar={(c) => setA((x) => ({ ...x, citadas: citarOSacar(x.citadas, c) }))} abrir={abrir} releer={releer} /> : null}
        </section>
      </div>
    </Ventana>
  );
}
