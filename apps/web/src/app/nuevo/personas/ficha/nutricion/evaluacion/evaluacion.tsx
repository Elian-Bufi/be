'use client';

/**
 * Registrar una evaluación de Nutrición: lo que necesita el cálculo, ya completo con lo que se sabe; lo que contó, al lado; y tus
 * anotaciones. Una evaluación no se edita: la siguiente es otra.
 * - **Lo que contó queda vinculado** con la evaluación, en la versión que se vio. Además se puede citar una respuesta puntual.
 * - **Lo automático dice de dónde sale**, y si se cambia queda como cargado por vos con lo que decía antes.
 * - **Con una fecha anterior, vale lo que se sabía ese día:** la toma y las respuestas de después no la completan, no quedan vinculadas ni se citan.
 * - **La conducta alimentaria no se cita y queda tapada hasta pedirla** (CTX-D09), como en el resto de la ficha.
 */
import { candidatosDeLasRespuestas, COPY_EVALUACION_INICIAL as EI, loQueNecesitaElCalculo, MAXIMO_DE_FORMULARIOS_VINCULADOS, SEXOS_DE_LA_EVALUACION, type CrearEvaluacionRequest, type DatoDeLaEvaluacionInicial, type DatoParaElCalculo } from '@be/domain';
import { useMemo, useState } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { api } from '../../../../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../../../../lib/intento';
import { fuentesDeLoQueConto, origenEnPalabras } from '../../../../../pro/advisees/evaluacion/datos-de-la-evaluacion';
import { diaConAnio, diaCorto, useLoQueSabeDeLaPersona } from '../../../../../pro/advisees/evaluacion/evaluacion-inicial';
import { vincularAlRegistrar } from '../../../../../pro/advisees/evaluacion/formularios-de-la-evaluacion';
import { tomarAvisoDeVinculos } from '../../../../../pro/advisees/evaluacion/formularios-vinculados';
import { altasDeCadaPersona, useAlta } from '../../../../datos/altas';
import { olvidarSusEvaluaciones, useTomasParaCalcular } from '../../../../datos/objetivo-de-comidas';
import { porQueNo } from '../../../../datos/usar-estante';
import { Campo } from '../../../../piezas/campo';
import { Falla } from '../../../../piezas/falla';
import { Segmento } from '../../../../piezas/segmento';
import { Novedad } from '../../../../piezas/novedad';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { elMomentoDe } from '../../antropometria/mesa';
import type { FichaAbierta } from '../../usar-ficha';
import type { DeQuienEsElObjetivo } from '../objetivo/objetivo';
import { citarOSacar, laEvaluacionNueva, lasCitasDeEseDia, lasQueYaEstaban, laTomaHasta, loQueDiceElCampo, loQueLeFalta, LUGAR_DE_LA_EVALUACION, NADA_ANOTADO, yaEstaba, type LoQueSeAnota } from './anotar';
import { LoQueConto } from './lo-que-conto';
import { LosOtros } from './los-otros';
import './evaluacion.css';

const AYUDA_DE_LA_ACTIVIDAD = 'Trabajo, traslados y ejercicio de una semana.';

/** Lo que se registra y, después, lo que se le vincula: van juntos, también al reintentar. */
interface Alta {
  readonly evaluacion: CrearEvaluacionRequest;
  readonly vinculos: Parameters<typeof vincularAlRegistrar>[3];
}
const altas = altasDeCadaPersona<Alta>();

export function VentanaDeLaEvaluacion({ quien, alGuardar, alCerrar }: { quien: DeQuienEsElObjetivo & { readonly abrir?: FichaAbierta['abrir'] }; alGuardar: (quedo: { readonly sinVincular: boolean }) => void; alCerrar: () => void }) {
  const { token, id, zona, hoy, nombre, sesionPerdida, avisarSinAcceso, abrir } = quien;
  const registrar = useAlta(altas, id);
  const { conto, releer: releerLoQueConto } = useLoQueSabeDeLaPersona({ area: 'nutrition', token, asesoradoId: id, sesionPerdida });
  const medido = useTomasParaCalcular(quien);
  const releer = () => {
    releerLoQueConto();
    medido.releer(true);
  };
  const [a, setA] = useState<LoQueSeAnota>(NADA_ANOTADO);
  const [revisado, setRevisado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly duda: boolean } | null>(null);
  /** Quedó la de antes de un corte, y no lo que está escrito. */
  const [quedo, setQuedo] = useState<string | null>(null);
  const pone = (parte: Partial<LoQueSeAnota>) => setA((x) => ({ ...x, ...parte }));

  const loQueConto = conto.estado === 'listo' ? conto.datos : null;
  const dia = a.cuando?.dia ?? hoy;
  const tomas = medido.lectura.tipo === 'lista' && medido.lectura.valor.compartida ? medido.lectura.valor.tomas : null;
  const toma = useMemo(() => laTomaHasta(tomas ?? [], dia), [tomas, dia]);
  // Mientras se lee no se registra: saldría sin lo que la pantalla muestra un momento después.
  const leyendo = conto.estado === 'leyendo' || medido.lectura.tipo === 'cargando';
  const datos = useMemo(() => loQueNecesitaElCalculo({ toma, candidatos: loQueConto ? candidatosDeLasRespuestas(lasQueYaEstaban(fuentesDeLoQueConto(loQueConto), dia, zona)) : [], cambiados: a.cambiados }), [toma, loQueConto, a.cambiados, dia, zona]);
  const citadas = lasCitasDeEseDia(a.citadas, loQueConto?.respondidos ?? [], dia, zona);
  const quedanAfuera = loQueConto ? a.citadas.length - citadas.length : 0;
  const falta = loQueLeFalta(a, datos, { zona, ahora: Date.now() });
  const queFalta = (lugar: string): string | null => (revisado ? (falta.find((x) => x.lugar === lugar)?.texto ?? null) : null);
  const cambiar = (dato: DatoDeLaEvaluacionInicial, valor: string | undefined) =>
    setA((x) => {
      const cambiados = { ...x.cambiados };
      if (valor === undefined) delete cambiados[dato];
      else cambiados[dato] = valor;
      return { ...x, cambiados };
    });

  const guardar = async () => {
    if (enviando) return;
    if (leyendo) return setError({ texto: EI.esperandoLasLecturas, duda: false });
    if (falta.length > 0) {
      setRevisado(true);
      requestAnimationFrame(() => document.getElementById(falta[0]!.lugar)?.focus());
      return;
    }
    // El vínculo va con lo que se vio: si algo cambió mientras tanto, es otro pedido.
    const vinculos = (loQueConto?.respondidos ?? []).filter((r) => yaEstaba(r.form.answeredAt, dia, zona)).slice(0, MAXIMO_DE_FORMULARIOS_VINCULADOS).map((r) => ({ formResponseId: r.form.formResponseId, expectedVersion: r.form.version }));
    const que = JSON.stringify([{ ...a, citadas }, datos]);
    const cuerpo = laEvaluacionNueva({ ...a, citadas }, datos, { zona, ahora: new Date().toISOString(), enPalabras: diaConAnio });
    if (!cuerpo) return setError({ texto: 'Falta al menos un dato: completá alguno de los del cálculo o sumá otro.', duda: false });
    setEnviando(true);
    setError(null);
    setQuedo(null);
    const { r, cuerpo: salio, conLoDeAntes } = await registrar(que, { evaluacion: cuerpo, vinculos }, (lo, clave) => api.crearEvaluacion(token, id, lo.evaluacion, clave));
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
    await vincularAlRegistrar(token, 'nutrition', evaluationId, salio.vinculos);
    let sinVincular = tomarAvisoDeVinculos(evaluationId) !== null;
    if (sinVincular) {
      // Un corte puede perder la respuesta y no el vínculo: antes de decir que no quedaron, se mira.
      const quedaron = await api.formulariosVinculados(token, 'nutrition', evaluationId);
      if (sesionPerdida(quedaron)) return;
      if (quedaron.ok && quedaron.datos.data.links.length > 0) sinVincular = false;
    }
    olvidarSusEvaluaciones();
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
      sinGuardar={a !== NADA_ANOTADO ? 'la evaluación' : null}
      alCerrar={() => {
        if (error?.duda) olvidarSusEvaluaciones();
        alCerrar();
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
          <section aria-labelledby="evaluacion-calculo">
            <h3 id="evaluacion-calculo">Lo que necesita el cálculo</h3>
            {medido.lectura.tipo === 'falla' ? <Falla texto={EI.noSePudoLeerLaToma} reintentar={releer} /> : null}
            <div className="be-evaluar__datos">
              {datos.map((d) => (
                <UnDato key={d.dato} d={d} valor={loQueDiceElCampo(d, a.cambiados)} cambiado={a.cambiados[d.dato] !== undefined} nombre={nombre} error={queFalta(LUGAR_DE_LA_EVALUACION.dato(d.dato))} quieto={enviando} alCambiar={(v) => cambiar(d.dato, v)} />
              ))}
            </div>
          </section>
          <Campo etiqueta="Tus anotaciones" opcional renglones={4} valor={a.notas} maximo={4000} deshabilitado={enviando} ayuda={EI.ayudaDeLasAnotaciones(nombre)} alCambiar={(notas) => pone({ notas })} />
          <LosOtros otros={a.otros} quieto={enviando} queFalta={queFalta} alCambiar={(cambio) => setA((x) => ({ ...x, otros: cambio(x.otros) }))} />
          <Campo etiqueta="En qué contexto" opcional valor={a.contexto} maximo={1000} renglones={2} deshabilitado={enviando} ayuda="Primera consulta, control, por teléfono." alCambiar={(contexto) => pone({ contexto })} />
          <div className="be-evaluar__cuando">
            <CampoDeFecha
              id="evaluacion-dia"
              etiqueta="Cuándo fue"
              value={a.cuando?.dia ?? hoy}
              hoy={hoy}
              max={hoy}
              onChange={(dia) => pone({ cuando: dia === hoy ? null : { dia, hora: a.cuando?.hora ?? elMomentoDe(new Date().toISOString(), zona).hora } })}
            />
            {a.cuando ? <Campo id={LUGAR_DE_LA_EVALUACION.hora} etiqueta="Hora" valor={a.cuando.hora} maximo={8} deshabilitado={enviando} error={queFalta(LUGAR_DE_LA_EVALUACION.hora)} alCambiar={(hora) => pone({ cuando: { dia: a.cuando!.dia, hora } })} /> : null}
            {a.cuando ? <p className="be-nota" role="status">{toma || loQueConto ? 'Arriba quedó lo que se sabía hasta ese día.' : null}{quedanAfuera > 0 ? ` ${quedanAfuera === 1 ? 'Una respuesta que citaste es de después: no va' : `${quedanAfuera} respuestas que citaste son de después: no van`} con esta evaluación.` : null}</p> : null}
          </div>
          {error ? <Falla texto={error.texto} alCerrar={() => setError(null)} /> : null}
          <Novedad dice={quedo} />
        </div>
        <section className="be-evaluar__conto" aria-labelledby="evaluacion-conto">
          <h3 id="evaluacion-conto">{EI.loQueConto(nombre)}</h3>
          {conto.estado === 'leyendo' ? <span className="be-espera be-evaluar__espera" role="status" aria-label={EI.leyendo} /> : null}
          {conto.estado === 'error' ? <Falla texto={EI.noSePudoLeer} reintentar={releer} /> : null}
          {loQueConto ? <LoQueConto conto={loQueConto} esDeDespues={(instante) => !yaEstaba(instante, dia, zona)} nombre={nombre} citadas={citadas} quieto={enviando} alCitar={(c) => setA((x) => ({ ...x, citadas: citarOSacar(x.citadas, c) }))} abrir={abrir} releer={releer} /> : null}
        </section>
      </div>
    </Ventana>
  );
}

function UnDato({ d, valor, cambiado, nombre, error, quieto, alCambiar }: { d: DatoParaElCalculo; valor: string; cambiado: boolean; nombre: string; error: string | null; quieto: boolean; alCambiar: (v: string | undefined) => void }) {
  const viene = d.origen && !cambiado ? origenEnPalabras(d.origen, nombre, diaCorto) : null;
  const antes = cambiado && d.alLado ? d.alLado : null;
  const ayuda = antes ? `Decía ${antes.texto} · ${origenEnPalabras(antes.origen, nombre, diaCorto)}` : (viene ?? (d.dato === 'actividad' ? AYUDA_DE_LA_ACTIVIDAD : null));
  return (
    <div className={`be-evaluar__dato${d.dato === 'actividad' ? ' be-evaluar__dato--ancho' : d.dato === 'sexo' ? ' be-evaluar__dato--sexo' : ''}`}>
      {d.dato === 'sexo' ? (
        <div className="be-evaluar__elige">
          <span aria-hidden="true">{d.concepto}</span>
          <Segmento etiqueta="Sexo, para la ecuación" valor={valor || null} opciones={SEXOS_DE_LA_EVALUACION} alElegir={alCambiar} />
          {ayuda ? <small>{ayuda}</small> : null}
        </div>
      ) : (
        <Campo
          id={LUGAR_DE_LA_EVALUACION.dato(d.dato)}
          etiqueta={d.concepto}
          unidad={d.dato === 'peso' ? 'kg' : d.dato === 'talla' ? 'cm' : d.dato === 'edad' ? 'años' : null}
          valor={valor}
          maximo={d.dato === 'actividad' ? 500 : 6}
          deshabilitado={quieto}
          error={error}
          ayuda={ayuda}
          alCambiar={alCambiar}
        />
      )}
      {antes ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(quieto, () => alCambiar(undefined))}>
          Dejar {antes.texto}
        </button>
      ) : null}
    </div>
  );
}
