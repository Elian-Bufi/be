'use client';

/**
 * Un día de sus comidas, al costado: lo que sumó contra su objetivo y cada comida del plan con lo que comió, a qué hora y en qué fue
 * distinto. El registro tal como lo hizo (sus cantidades, lo que escribió, sus fotos) se lee recién al pedirlo: queda registrado que
 * se vio. Una comida sin anotar se dice: no quiere decir que no haya comido.
 */
import {
  cantidad,
  contrasteDeLaComida,
  COPY_REGISTRO_DE_COMIDAS,
  COPY_REGISTRO_PARA_EL_PROFESIONAL as COPY,
  diferenciaDeLaFilaEnPalabras,
  diferenciaEnUnRenglon,
  ETIQUETA_DE_NUTRIENTE,
  ETIQUETA_DE_UNIDAD,
  NUTRIENTES_CALCULADOS,
  nutrienteParaMostrar,
  rasgosDeUnHecho,
  resumenDeUnDia,
  UNIDAD_DE_NUTRIENTE,
  type FilaDeRegistro,
  type RegistroDeComida,
  type RegistroDeUnaFila,
} from '@be/domain';
import { useId, useMemo, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { sumarDias } from '../../../../../lib/fecha-en-palabras';
import { fecha, horaEnZona } from '../../../../../lib/formato';
import { useImagenDeMedio } from '../../../../../lib/medios';
import { useNombres } from '../../../../../lib/nombres-ocultos';
import { useUnaComida } from '../../../datos/seguimiento';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Ventana } from '../../../piezas/ventana';
import { DibujoDelPlato } from '../../../plantillas/comidas/instrumentos';
import { tituloDelDia } from '../general/dia';
import { LO_QUE_COMIO, LoQueSumo } from '../general/el-dia';
import { elPrimerDia } from '../general/mirada';
import { Rasgo } from '../general/un-hecho';
import { useLosDatos } from '../general/usar-datos';
import { useFicha } from '../usar-ficha';
import { laCuentaEscrita } from './estimar/estimar';
import { VentanaDeEstimar } from './estimar/ventana';
import { comoQuedo, queFue, type Contexto } from './registros';
import { useLoRegistrado, type ElPlan } from './usar-lo-de-nutricion';

const SOLO_NUTRICION = ['nutricion'] as const;
type Ingesta = Contexto['registeredIntakes'][number];

export function ElDiaAbierto({ dia, plan, alIr, alCerrar }: { dia: string; plan: ElPlan; alIr: (dia: string) => void; alCerrar: () => void }) {
  const { hoy } = useFicha();
  const rango = useMemo(() => ({ desde: dia, hasta: dia }), [dia]);
  const { dias, contextos, como, comoFue, conLoQueFue, releer } = useLoRegistrado(rango);
  const datos = useLosDatos(rango, LO_QUE_COMIO, SOLO_NUTRICION);
  const elDia = dias[0] ?? null;
  const resumen = elDia ? resumenDeUnDia(elDia, conLoQueFue) : null;
  const ingestas = useMemo(() => new Map(contextos.flatMap((c) => c.registeredIntakes.map((i) => [i.executionId, i] as const))), [contextos]);
  return (
    <div className="be-leer-cajon">
      <Ventana
        titulo={tituloDelDia(dia, hoy)}
        bajada={dia === hoy ? 'Hoy: el día sigue en curso.' : (resumen?.principal ?? null)}
        ancho="cajon"
        queMuestra={dia}
        enLaDireccion
        alCerrar={alCerrar}
        pie={
          <>
            <button type="button" className="be-boton be-boton--secundario" disabled={dia <= elPrimerDia(hoy)} onClick={() => alIr(sumarDias(dia, -1))}>
              <Icono nombre="izquierda" tamano={18} />
              El día anterior
            </button>
            <button type="button" className="be-boton be-boton--secundario" disabled={dia >= hoy} onClick={() => alIr(sumarDias(dia, 1))}>
              El día siguiente
              <Icono nombre="derecha" tamano={18} />
            </button>
          </>
        }
      >
        <div className="be-el-dia" key={dia}>
          {como.falla ? <Falla texto={textoDelPorQue(como.falla.motivo, 'lo que registró ese día')} reintentar={como.reintentar} /> : null}
          {!como.falla && comoFue.falla ? <Falla texto={textoDelPorQue(comoFue.falla.motivo, 'qué eligió en cada comida')} reintentar={comoFue.reintentar} /> : null}
          {como.vacio && como.leyendo ? <span className="be-espera be-tiempo__espera" role="status" aria-label="Leyendo lo de ese día" /> : null}
          {elDia ? (
            <section data-tono="nutricion">
              <LoQueSumo dia={dia} datos={datos} />
              {elDia.filas.length === 0 ? <p className="be-nota">Este día no hay comidas anotadas. No quiere decir que no haya comido: no lo anotó.</p> : null}
              <ol className="be-comido">
                {elDia.filas.map((f) => (
                  <UnaComida key={f.clave} fila={f} plan={plan} ingestas={ingestas} releer={releer} />
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      </Ventana>
    </div>
  );
}

const detalle = (r: RegistroDeUnaFila, rotulo: string): string | null => r.entrada?.details.find((d) => d.label === rotulo)?.value ?? null;
/** Ya se dice de otra manera en el mismo renglón: que fue otra cosa, y en cuánto cambió cada ingrediente. */
const YA_SE_DICE = (conDiferencias: boolean): ReadonlySet<string> => new Set(['COMIDA_DIFERENTE', ...(conDiferencias ? ['DISTINTO_DE_LO_INDICADO'] : [])]);

function UnaComida({ fila, plan, ingestas, releer }: { fila: FilaDeRegistro; plan: ElPlan; ingestas: ReadonlyMap<string, Ingesta>; releer: () => void }) {
  const { hoy } = useFicha();
  const como = comoQuedo(fila, hoy);
  const que = queFue(fila);
  const opcion = como === 'opcion' && que ? plan.laQueSeLlama(fila.comida, que) : null;
  return (
    <li data-como={como}>
      <DibujoDelPlato opcion={opcion ?? { grupos: [] }} foto={opcion ? plan.fotoDe(opcion) : null} grande />
      <div>
        <h3>{fila.comida ?? 'Aparte del plan'}</h3>
        {fila.registros.length === 0 ? <p className="be-nota">{como === 'por-ahora' ? 'Todavía sin anotar.' : 'Sin anotar.'}</p> : null}
        {fila.registros.map((r) => (
          <UnRegistro key={r.id} registro={r} releer={releer} ingesta={ingestas.get(r.id) ?? null} diferencias={r.clase === 'OPCION_DEL_PLAN' ? fila.diferencias.map(diferenciaEnUnRenglon) : []} />
        ))}
      </div>
    </li>
  );
}

function UnRegistro({ registro: r, ingesta, diferencias, releer }: { registro: RegistroDeUnaFila; ingesta: Ingesta | null; diferencias: readonly string[]; releer: () => void }) {
  const { zona } = useFicha();
  const [abierto, setAbierto] = useState(false);
  const [estimando, setEstimando] = useState(false);
  const [guardada, setGuardada] = useState(false);
  const adentro = useId();
  const cuando = r.entrada?.occurredAt ?? ingesta?.occurredAt ?? null;
  const otra = r.clase === 'COMIDA_DIFERENTE';
  const que = otra ? (r.descripcion ? `«${r.descripcion}»` : COPY.sinDescripcion) : r.entrada ? queFue({ registros: [r] } as unknown as FilaDeRegistro) : null;
  const rasgos = r.entrada ? rasgosDeUnHecho(r.entrada).filter((x) => !YA_SE_DICE(diferencias.length > 0).has(x)) : [];
  return (
    <div className="be-comido__registro">
      <p>
        <span>
          {que ?? 'Una opción del plan'}
          <small>{[cuando ? horaEnZona(cuando, r.entrada?.timeZone ?? zona) : null, otra ? 'Otra cosa' : null, detalle(r, 'Cantidad aproximada')].filter(Boolean).join(' · ')}</small>
        </span>
        <b>{detalle(r, 'Calorías registradas') ?? <small>sin calcular</small>}</b>
      </p>
      {diferencias.length > 0 ? <p className="be-comido__distinto">Distinto de lo indicado: {diferencias.join(' · ')}</p> : null}
      {rasgos.map((x) => (
        <Rasgo key={x} rasgo={x} />
      ))}
      {otra && ingesta ? <LaEstimacion ingesta={ingesta} /> : null}
      <div className="be-comido__acciones">
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={abierto} aria-controls={adentro} onClick={() => setAbierto(!abierto)}>
          {abierto ? 'Cerrar el registro' : 'Ver el registro'}
          <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} />
        </button>
        {otra && ingesta ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setEstimando(true)}>
            {ingesta.corrections.length > 0 ? 'Estimarla de nuevo' : 'Estimarla'}
          </button>
        ) : null}
        <span className="be-nota" role="status">
          {guardada ? 'Tu estimación quedó guardada.' : ''}
        </span>
      </div>
      {estimando ? (
        <VentanaDeEstimar
          registroId={r.id}
          escribio={r.descripcion}
          cuanto={detalle(r, 'Cantidad aproximada')}
          releer={releer}
          alCerrar={() => setEstimando(false)}
          alGuardar={() => {
            setEstimando(false);
            setGuardada(true);
          }}
        />
      ) : null}
      <div id={adentro} hidden={!abierto}>
        {abierto ? <TalComoLoHizo id={r.id} /> : null}
      </div>
    </div>
  );
}

// ─── El registro, tal como lo hizo ────────────────────────────────────────────────────────────

function TalComoLoHizo({ id }: { id: string }) {
  const { lectura, releer } = useUnaComida(useFicha(), id);
  if (lectura.tipo === 'cargando') return <span className="be-espera be-comido__espera" role="status" aria-label="Leyendo el registro" />;
  if (lectura.tipo === 'falla') return lectura.motivo === 'NO_ESTA' ? <p className="be-nota">Este registro ahora no se puede ver.</p> : <Falla texto={textoDelPorQue(lectura.motivo, 'el registro')} reintentar={() => releer(true)} />;
  const r = lectura.valor;
  return (
    <div className="be-comido__original">
      {r.annulment ? <p className="be-nota">{COPY.deshecho(fecha(r.annulment.annulledAt))}</p> : null}
      <LasCantidades registro={r} />
      {r.approximateQuantity ? (
        <p>
          {COPY.cantidadAproximada}: {r.approximateQuantity}
        </p>
      ) : null}
      <LoQueAporto registro={r} />
      {r.observation ? <blockquote>«{r.observation}»</blockquote> : null}
      {r.evidence.length > 0 ? (
        <>
          <div className="be-comido__fotos">
            {r.evidence.map((e, i) => (
              <UnaFoto key={e.mediaId} medioId={e.mediaId} numero={i + 1} />
            ))}
          </div>
          <p className="be-nota">{COPY.fotoPrivada}</p>
        </>
      ) : null}
      <p className="be-nota">Lo anotó el {fecha(r.recordedAt)}.</p>
    </div>
  );
}

/** Lo indicado y lo que comió, ingrediente por ingrediente. Sin confirmar sigue sin confirmar. */
function LasCantidades({ registro }: { registro: RegistroDeComida }) {
  const c = contrasteDeLaComida(registro);
  if (c.tipo !== 'CON_LA_OPCION') return null;
  // Solo con cantidades informadas hay dos columnas: si confirmó las del plan, o no confirmó, la segunda repetiría lo mismo en cada renglón.
  const conLoSuyo = c.cantidades === 'REPORTED';
  return (
    <>
      <p>
        {COPY.estadoDeCantidades[c.cantidades]}.{registro.consumption?.source === 'RECTIFIED' && registro.consumption.rectifiedAt ? ` ${COPY.rectificado(fecha(registro.consumption.rectifiedAt))}` : ''}
      </p>
      {c.filas.length > 0 ? (
        <table>
          <caption className="visualmente-oculto">{conLoSuyo ? 'Lo indicado y lo que comió, por ingrediente' : 'Lo indicado, por ingrediente'}</caption>
          <thead>
            <tr>
              <th scope="col">Ingrediente</th>
              <th scope="col">Indicado</th>
              {conLoSuyo ? <th scope="col">Comió</th> : null}
            </tr>
          </thead>
          <tbody>
            {c.filas.map((f) => (
              <tr key={f.itemId} data-distinto={f.diferencia ? '' : undefined}>
                <th scope="row">{f.nombre}</th>
                <td>{f.indicado}</td>
                {conLoSuyo ? (
                  <td>
                    {f.registrado}
                    <small>{diferenciaDeLaFilaEnPalabras(f)}</small>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </>
  );
}

function LoQueAporto({ registro: { consumed, option } }: { registro: RegistroDeComida }) {
  if (!consumed) return <p className="be-nota">{COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular}</p>;
  const nombres = new Map((option?.items ?? []).map((i) => [i.itemId, i.name]));
  const faltan = [...new Set(NUTRIENTES_CALCULADOS.flatMap((n) => consumed[n].missing.map((f) => nombres.get(f.key) ?? 'un ingrediente')))];
  return (
    <>
      <dl>
        {NUTRIENTES_CALCULADOS.map((n) => {
          const texto = nutrienteParaMostrar(consumed[n], n);
          return (
            <div key={n}>
              <dt>{ETIQUETA_DE_NUTRIENTE[n]}</dt>
              <dd>{texto === null ? 'Sin dato' : `${texto} ${UNIDAD_DE_NUTRIENTE[n]}`}</dd>
            </div>
          );
        })}
      </dl>
      {faltan.length > 0 ? <p className="be-nota">Sin cantidad o sin dato: {faltan.join(', ')}.</p> : null}
    </>
  );
}

/** La estimación de quien la acompaña sobre una comida que escribió con sus palabras: se suma, y el registro queda como está. */
function LaEstimacion({ ingesta }: { ingesta: Ingesta }) {
  const { delProfesional } = useNombres();
  const vale = ingesta.effectiveView;
  const una = vale.kind === 'CORRECTED' ? ingesta.corrections.find((c) => c.correctionId === vale.correctionId) : null;
  if (!una) return null;
  const cuenta = laCuentaEscrita(una.estimationStatement);
  return (
    <p className="be-comido__estimacion">
      Estimación: {una.structuredEstimate.items.map((i) => `${i.description}${i.quantity ? `, ${cantidad(i.quantity.value, ETIQUETA_DE_UNIDAD[i.quantity.unit])}` : ''}`).join('; ')}
      {cuenta ? <b>{cuenta}</b> : null}
      <small>
        {delProfesional(una.author)}, {fecha(una.recordedAt)}
        {ingesta.corrections.length > 1 ? `. Es la última de ${ingesta.corrections.length}` : ''}
      </small>
    </p>
  );
}

function UnaFoto({ medioId, numero }: { medioId: string; numero: number }) {
  const { token, sesionPerdida } = useFicha();
  const { estado } = useImagenDeMedio(token, medioId, sesionPerdida);
  if (estado.tipo === 'fallo') return <p className="be-nota">{COPY.fotoNoDisponible}</p>;
  // eslint-disable-next-line @next/next/no-img-element
  return estado.tipo === 'lista' ? <img src={estado.dataUrl} alt={COPY.fotoDelAsesorado(numero)} /> : <i className="be-espera" role="status" aria-label="Leyendo la foto" />;
}
