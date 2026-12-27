'use client';

/**
 * Registrar una evaluación de Nutrición: lo que necesita el cálculo, ya completo con lo que se sabe; lo que contó, al lado; y tus
 * anotaciones. Una evaluación no se edita: la siguiente es otra.
 * - **Lo que contó queda vinculado** con la evaluación, en la versión que se vio. Además se puede citar una respuesta puntual.
 * - **Lo automático dice de dónde sale**, y si se cambia queda como cargado por vos con lo que decía antes.
 * - **Con una fecha anterior, vale lo que se sabía ese día:** la toma y las respuestas de después no la completan, no quedan vinculadas ni se citan.
 * - **La conducta alimentaria no se cita y queda tapada hasta pedirla** (CTX-D09), como en el resto de la ficha.
 */
import { candidatosDeLasRespuestas, COPY_CONTEXTO, COPY_EVALUACION_INICIAL as EI, correccionesDeLaPersona, loQueNecesitaElCalculo, MAXIMO_DE_CITAS_POR_EVALUACION, MAXIMO_DE_FORMULARIOS_VINCULADOS, seCita, SEXOS_DE_LA_EVALUACION, type DatoDeLaEvaluacionInicial, type DatoParaElCalculo } from '@be/domain';
import { useMemo, useRef, useState } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { api } from '../../../../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../../../../lib/intento';
import { correccionEnPalabras, fuentesDeLoQueConto, origenEnPalabras, renglonesDelRespondido, renglonesDeRespuestas, resumenDelFormulario, type RenglonEnPalabras } from '../../../../../pro/advisees/evaluacion/datos-de-la-evaluacion';
import { diaConAnio, diaCorto, useLoQueSabeDeLaPersona, type LoQueSabeDeLaPersona } from '../../../../../pro/advisees/evaluacion/evaluacion-inicial';
import { vincularAlRegistrar } from '../../../../../pro/advisees/evaluacion/formularios-de-la-evaluacion';
import { tomarAvisoDeVinculos } from '../../../../../pro/advisees/evaluacion/formularios-vinculados';
import { olvidarSusEvaluaciones, useTomasParaCalcular } from '../../../../datos/objetivo-de-comidas';
import { porQueNo } from '../../../../datos/usar-estante';
import { Campo } from '../../../../piezas/campo';
import { Desplegable } from '../../../../piezas/desplegable';
import { Falla } from '../../../../piezas/falla';
import { Segmento } from '../../../../piezas/segmento';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { elMomentoDe } from '../../antropometria/mesa';
import { Renglon } from '../../contexto/piezas';
import type { FichaAbierta } from '../../usar-ficha';
import type { DeQuienEsElObjetivo } from '../objetivo/objetivo';
import { citarOSacar, estaCitada, FUENTES, laEvaluacionNueva, lasCitasDeEseDia, lasQueYaEstaban, laTomaHasta, loQueDiceElCampo, loQueLeFalta, LUGAR_DE_LA_EVALUACION, NADA_ANOTADO, unDatoVacio, yaEstaba, type Citada, type LoQueSeAnota, type OtroDato } from './anotar';
import './evaluacion.css';

/** Cuántas respuestas se ven sin pedir el resto. */
const DE_ENTRADA = 8;
const AYUDA_DE_LA_ACTIVIDAD = 'Trabajo, traslados y ejercicio de una semana.';

export function VentanaDeLaEvaluacion({ quien, alGuardar, alCerrar }: { quien: DeQuienEsElObjetivo & { readonly abrir?: FichaAbierta['abrir'] }; alGuardar: (quedo: { readonly sinVincular: boolean }) => void; alCerrar: () => void }) {
  const { token, id, zona, hoy, nombre, sesionPerdida, avisarSinAcceso, abrir } = quien;
  const intento = useClaveDeIntento();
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
  const mandado = useRef<{ readonly que: string; readonly ahora: string } | null>(null);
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
  const otro = (clave: number, parte: Partial<OtroDato>) => setA((x) => ({ ...x, otros: x.otros.map((o) => (o.clave === clave ? { ...o, ...parte } : o)) }));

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
    if (mandado.current?.que !== que) mandado.current = { que, ahora: new Date().toISOString() };
    const cuerpo = laEvaluacionNueva({ ...a, citadas }, datos, { zona, ahora: mandado.current.ahora, enPalabras: diaConAnio });
    if (!cuerpo) return setError({ texto: 'Falta al menos un dato: completá alguno de los del cálculo o sumá otro.', duda: false });
    setEnviando(true);
    setError(null);
    const r = await api.crearEvaluacion(token, id, cuerpo, intento.actual(que));
    intento.registrar(r);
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
    await vincularAlRegistrar(token, 'nutrition', evaluationId, vinculos);
    let sinVincular = tomarAvisoDeVinculos(evaluationId) !== null;
    if (sinVincular) {
      // Un corte puede perder la respuesta y no el vínculo: antes de decir que no quedaron, se mira.
      const quedaron = await api.formulariosVinculados(token, 'nutrition', evaluationId);
      if (sesionPerdida(quedaron)) return;
      if (quedaron.ok && quedaron.datos.data.links.length > 0) sinVincular = false;
    }
    olvidarSusEvaluaciones();
    setEnviando(false);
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
          {a.otros.length > 0 ? (
            <ul className="be-evaluar__otros" aria-label="Otros datos">
              {a.otros.map((o) => (
                <li key={o.clave}>
                  <Campo id={LUGAR_DE_LA_EVALUACION.otro(o.clave, 'concepto')} etiqueta="Qué es" valor={o.concepto} maximo={120} deshabilitado={enviando} error={queFalta(LUGAR_DE_LA_EVALUACION.otro(o.clave, 'concepto'))} alCambiar={(concepto) => otro(o.clave, { concepto })} />
                  <Campo id={LUGAR_DE_LA_EVALUACION.otro(o.clave, 'valor')} etiqueta="Valor" valor={o.valor} maximo={500} deshabilitado={enviando} error={queFalta(LUGAR_DE_LA_EVALUACION.otro(o.clave, 'valor'))} alCambiar={(valor) => otro(o.clave, { valor })} />
                  <Campo etiqueta="Unidad" opcional valor={o.unidad} maximo={30} deshabilitado={enviando} alCambiar={(unidad) => otro(o.clave, { unidad })} />
                  <div className="be-campo">
                    <span aria-hidden="true">Cómo se sabe</span>
                    <Desplegable etiqueta="Cómo se sabe" valor={o.fuente} opciones={FUENTES} deshabilitado={enviando} alElegir={(fuente) => otro(o.clave, { fuente })} />
                  </div>
                  {o.fuente === 'CALCULATED' ? <Campo id={LUGAR_DE_LA_EVALUACION.otro(o.clave, 'metodo')} etiqueta="Con qué método" valor={o.metodo} maximo={500} deshabilitado={enviando} error={queFalta(LUGAR_DE_LA_EVALUACION.otro(o.clave, 'metodo'))} alCambiar={(metodo) => otro(o.clave, { metodo })} /> : null}
                  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(enviando, () => pone({ otros: a.otros.filter((x) => x.clave !== o.clave) }))}>
                    Quitar<span className="visualmente-oculto"> {o.concepto || 'este dato'}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-evaluar__sumar" {...siNoEspera(enviando, () => pone({ otros: [...a.otros, unDatoVacio(a.otros)] }))}>
            Sumar otro dato
          </button>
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

function LoQueConto({ conto, esDeDespues, nombre, citadas, quieto, alCitar, abrir, releer }: { conto: LoQueSabeDeLaPersona; esDeDespues: (instante: string) => boolean; nombre: string; citadas: readonly Citada[]; quieto: boolean; alCitar: (c: Citada) => void; abrir: FichaAbierta['abrir'] | undefined; releer: () => void }) {
  /** Se fue a cargar o a pedir algo: al volver puede haber más que leer. */
  const [fue, setFue] = useState(false);
  const ir = (que: Parameters<FichaAbierta['abrir']>[0]) => {
    setFue(true);
    abrir?.(que);
  };
  const { respondidos, pendientes, compartidos } = conto;
  const nada = respondidos.length === 0 && pendientes.length === 0 && !compartidos;
  return (
    <>
      {nada ? <p className="be-nota">{EI.sinFormularios(nombre)}</p> : null}
      {respondidos.some((r) => !esDeDespues(r.form.answeredAt)) ? <p className="be-nota">Quedan vinculados a esta evaluación. Si una respuesta pesa en lo que decidís, citala.</p> : null}
      {respondidos.map((r) => (
        <article key={r.form.formResponseId} className="be-evaluar__formulario">
          <h4>{r.form.templateName}</h4>
          <p className="be-nota">{r.form.transcribedConfirmedAt ? EI.confirmadoEl(nombre, diaCorto(r.form.transcribedConfirmedAt)) : EI.respondido(diaCorto(r.form.answeredAt))}</p>
          {esDeDespues(r.form.answeredAt) ? <p className="be-nota">Es de después de esta evaluación: no la completa, no queda vinculado ni se cita.</p> : null}
          {correccionesDeLaPersona({ corregidos: r.corregidos, respuestas: renglonesDelRespondido(r.form) }).map((c) => (
            <p key={c.fieldCode} className="be-evaluar__corrigio">
              {correccionEnPalabras(seCita(c.fieldCode) ? c : { ...c, pregunta: null, antes: null, ahora: null }, nombre)}
            </p>
          ))}
          <Respuestas
            clave={r.form.templateKey}
            todas={renglonesDelRespondido(r.form)}
            citar={esDeDespues(r.form.answeredAt) ? undefined : (x) => {
              const c = { formResponseId: r.form.formResponseId, fieldCode: x.fieldCode, expectedVersion: r.form.version };
              const ya = estaCitada(citadas, c);
              return { ya, no: quieto || (!ya && citadas.length >= MAXIMO_DE_CITAS_POR_EVALUACION), alTocar: () => alCitar(c) };
            }}
          />
        </article>
      ))}
      {pendientes.map((p) => (
        <article key={p.solicitud.formRequestId} className="be-evaluar__formulario">
          <h4>{p.solicitud.templateName}</h4>
          <p className="be-nota">{p.propuesta ? EI.cargadoSinConfirmar(diaCorto(p.propuesta.loadedAt), nombre) : EI.seLoPediste(diaCorto(p.solicitud.createdAt))}</p>
          {p.propuesta && p.version ? <Respuestas clave={p.version.key} todas={renglonesDeRespuestas(p.version.sections, p.propuesta.answers)} /> : null}
          {abrir ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => ir({ que: 'cargar', solicitudId: p.solicitud.formRequestId })}>
              {p.propuesta ? EI.seguirCargando : EI.completarAhora(nombre)}
            </button>
          ) : null}
        </article>
      ))}
      <div className="be-evaluar__pie">
        {abrir ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => ir({ que: 'pedir', area: 'nutricion' })}>
            Pedir información
          </button>
        ) : null}
        {fue ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={releer}>
            {EI.volverALeer}
          </button>
        ) : null}
      </div>
    </>
  );
}

/** Primero lo que condiciona el plan; el resto, al pedirlo. */
function Respuestas({ clave, todas, citar }: { clave: string; todas: readonly RenglonEnPalabras[]; citar?: ((x: RenglonEnPalabras) => { readonly ya: boolean; readonly no: boolean; readonly alTocar: () => void }) | undefined }) {
  const [enteras, setEnteras] = useState(false);
  const van = enteras ? todas : resumenDelFormulario(clave, todas, DE_ENTRADA);
  return (
    <>
      <dl className="be-evaluar__respuestas">
        {van.map((x) => {
          if (!seCita(x.fieldCode)) return <Renglon key={x.fieldCode} pregunta={COPY_CONTEXTO.conductaAlimentaria} respuesta={x.text} sensible />;
          const c = citar?.(x);
          return (
            <div key={x.fieldCode}>
              <dt>{x.label}</dt>
              <dd>{x.text}</dd>
              {c ? (
                <dd className="be-evaluar__citar">
                  <button type="button" className="be-pastilla" aria-pressed={c.ya} disabled={c.no} onClick={c.alTocar}>
                    {c.ya ? 'Citada' : 'Citar'}
                    <span className="visualmente-oculto">: {x.label}</span>
                  </button>
                </dd>
              ) : null}
            </div>
          );
        })}
      </dl>
      {todas.length > van.length || enteras ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={enteras} onClick={() => setEnteras(!enteras)}>
          {enteras ? 'Ver menos' : `Ver las ${todas.length} respuestas`}
        </button>
      ) : null}
    </>
  );
}
