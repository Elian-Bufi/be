'use client';

/**
 * La línea de tiempo entera, al costado: todo lo que pasó con la persona, de lo más nuevo a lo más viejo. Se busca, se mira por vista, por
 * área o eligiendo a mano, y cada fecha abre ese día. Nada de lo que se busca o se elige queda en la dirección ni en el navegador.
 */
import { componerLosDias, diasSinHechosEntre, esHito, numero, rasgoDeVariasComidas, type DiaDeLaLinea, type EntradaDeLineaDeTiempo } from '@be/domain';
import { useId, useMemo, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { fechaCorta, sumarDias } from '../../../../../lib/fecha-en-palabras';
import { renglonDelHecho, textoDelHueco } from '../../../../pro/advisees/seguimiento/hecho-en-un-renglon';
import { useLaLineaEntera } from '../../../datos/linea-entera';
import { useLoQueEntreno } from '../../../datos/revisiones';
import { textoDelPorQue, type PorQueNo } from '../../../datos/usar-estante';
import { Buscar } from '../../../piezas/buscar';
import { Casilla } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { Pastillas } from '../../../piezas/pastillas';
import { Segmento } from '../../../piezas/segmento';
import { usePausa } from '../../../piezas/usar-pausa';
import { Ventana } from '../../../piezas/ventana';
import { AREA, elDiaCivil, type Area } from '../../lectura';
import { enUnaLista } from '../cabeza/lo-nuevo';
import { useFicha } from '../usar-ficha';
import { loDeCadaArea } from './hechos';
import { calidadesDe, conFiltro, conHuecos, conOSin, conVista, cuantosAMano, cuantosSeVen, ESTADOS, lasElegidas, loQueSePide, porMes, porQueNoHay, sinLosDeMano, tiposQueSeEligen, TODO, vanJuntas, type Cortes, type FiltrosDeLaHistoria, type VistaDeLaHistoria } from './linea';
import './linea.css';
import { ElDia } from './el-dia';
import { Rasgo, UnHecho } from './un-hecho';

const NO_BUSCA_ANTES_DE = 350;
/** Lo más que acepta la búsqueda. */
const LETRAS = 100;
const DOS_ANIOS = 729;

export function LaLinea({ alCerrar }: { alCerrar: () => void }) {
  const ficha = useFicha();
  const { areas, hoy, tablero, vuelta } = ficha;
  const [filtros, setFiltros] = useState<FiltrosDeLaHistoria>(TODO);
  const [texto, setTexto] = useState('');
  const [eligiendo, setEligiendo] = useState(false);
  const [dia, setDia] = useState<string | null>(null);
  const buscado = usePausa(texto.trim(), NO_BUSCA_ANTES_DE);
  const cortes = useMemo((): Cortes => {
    const lo = loDeCadaArea(tablero);
    return {
      ...(lo.nutricion?.lastReview?.recordedAt ? { nutricion: lo.nutricion.lastReview.recordedAt } : {}),
      ...(lo.entrenamiento?.lastReview?.recordedAt ? { entrenamiento: lo.entrenamiento.lastReview.recordedAt } : {}),
    };
  }, [tablero]);
  const pide = useMemo(() => loQueSePide(filtros, cortes), [filtros, cortes]);
  const linea = useLaLineaEntera(ficha, pide, buscado, hoy, vuelta);
  const { dias, hechos } = useMemo(() => componerLosDias(linea.entradas, { agrupar: vanJuntas(pide, buscado), hayMas: linea.aMitadDeUnDia }), [linea.entradas, linea.aMitadDeUnDia, pide, buscado]);
  const meses = useMemo(() => porMes(dias, hoy), [dias, hoy]);
  const conRevision = areas.filter((a) => cortes[a]);
  const aMano = cuantosAMano(filtros);
  const entrena = areas.includes('entrenamiento');
  const { lectura: loQueHizo, releer: releerLoQueHizo } = useLoQueEntreno(ficha, useMemo(() => (entrena && (eligiendo || filtros.ejercicio !== null) ? { desde: sumarDias(hoy, -DOS_ANIOS), hasta: hoy } : null), [entrena, eligiendo, filtros.ejercicio, hoy]));
  const ejercicios = loQueHizo.tipo === 'lista' ? loQueHizo.valor.ejercicios : [];
  const elegidas = lasElegidas(filtros, (clave) => ejercicios.find((e) => e.exerciseKey === clave)?.name ?? null);
  const elegir = useId();
  return (
    <>
      <div className="be-leer-cajon">
        <Ventana titulo="La línea de tiempo" bajada="Todo lo que pasó, de lo más nuevo a lo más viejo." ancho="cajon" alCerrar={alCerrar}>
          <div className="be-tiempo">
            <div className="be-tiempo__mando">
              <Buscar etiqueta="Buscar en la línea de tiempo" ayuda="Una comida, un ejercicio, una nota…" texto={texto} alEscribir={(t) => setTexto(t.slice(0, LETRAS))} />
              <Segmento<VistaDeLaHistoria>
                etiqueta="Qué se mira"
                valor={filtros.vista}
                opciones={[
                  { valor: 'todo', texto: 'Todo' },
                  { valor: 'hitos', texto: 'Hitos' },
                  ...(conRevision.length > 0 ? [{ valor: 'nuevo' as const, texto: 'Lo nuevo' }] : []),
                  ...(areas.some((a) => a !== 'antropometria') ? [{ valor: 'distinto' as const, texto: 'Distinto de lo indicado' }] : []),
                  ...(areas.includes('nutricion') ? [{ valor: 'sin-confirmar' as const, texto: 'Sin confirmar' }] : []),
                ]}
                alElegir={(v) => setFiltros((f) => conVista(f, v, cortes))}
              />
              {filtros.vista === 'nuevo' ? (
                conRevision.length > 1 ? (
                  <Segmento<Area> etiqueta="Desde qué revisión" valor={filtros.nuevoDe} opciones={conRevision.map((a) => ({ valor: a, texto: `Desde la de ${AREA[a].nombre}` }))} alElegir={(a) => setFiltros((f) => ({ ...f, nuevoDe: a }))} />
                ) : (
                  <p className="be-nota">Desde la última revisión de {AREA[conRevision[0] ?? 'nutricion'].nombre}, también lo que se corrigió después.</p>
                )
              ) : areas.length > 1 ? (
                <Pastillas<Area> etiqueta="De qué área" opciones={areas.map((a) => ({ valor: a, texto: AREA[a].nombre }))} elegidas={filtros.areas} alTocar={(a) => setFiltros((f) => ({ ...f, areas: conOSin(f.areas, a) }))} />
              ) : null}
              <div className="be-tiempo__elegidas">
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={eligiendo} aria-controls={elegir} onClick={() => setEligiendo(!eligiendo)}>
                  <Icono nombre={eligiendo ? 'arriba' : 'abajo'} tamano={18} />
                  Más filtros
                </button>
                {elegidas.map((q) => (
                  <button key={q.clave} type="button" className="be-pastilla" aria-label={`Quitar el filtro: ${q.texto}`} onClick={() => setFiltros(q.sin)}>
                    {q.texto}
                    <Icono nombre="cerrar" tamano={15} />
                  </button>
                ))}
                {aMano > 1 ? (
                  <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => setFiltros(sinLosDeMano)}>
                    Quitarlos todos
                  </button>
                ) : null}
              </div>
              <div id={elegir} hidden={!eligiendo}>
                {eligiendo ? <ElegirAMano filtros={filtros} cambiar={setFiltros} ejercicios={ejercicios} sinEjercicios={loQueHizo.tipo === 'falla' ? { motivo: loQueHizo.motivo, reintentar: () => releerLoQueHizo() } : null} /> : null}
              </div>
            </div>
            <p className="be-nota" role="status">
              {linea.leyendo && (linea.entradas.length === 0 || linea.esDeAntes) ? 'Leyendo…' : linea.entradas.length > 0 ? cuantosSeVen(hechos, linea.total, linea.anios) : ''}
            </p>
            <div className="be-tiempo__lista" aria-busy={linea.leyendo} data-de-antes={linea.esDeAntes ? '' : undefined}>
              {meses.map((m, i) => (
                <section key={m.clave}>
                  <h3>{m.nombre}</h3>
                  <ol>
                    {m.dias.map((d, j) => {
                      const anterior = j > 0 ? m.dias[j - 1] : meses[i - 1]?.dias.at(-1);
                      const hueco = conHuecos(pide, buscado) && anterior ? diasSinHechosEntre(anterior.fecha, d.fecha) : null;
                      return (
                        <li key={d.fecha}>
                          {hueco ? <p className="be-tiempo__hueco">{textoDelHueco(hueco, (f) => elDiaCivil(f, hoy))}</p> : null}
                          <UnDia dia={d} buscado={buscado} alSalir={alCerrar} verDia={() => setDia(d.fecha)} verSoloEsa={(version) => setFiltros({ ...TODO, version })} />
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
            {linea.falla ? <Falla texto={textoDelPorQue(linea.falla, 'la línea de tiempo')} reintentar={linea.seguir} /> : null}
            {linea.leyendo && !linea.esDeAntes ? <span className="be-espera be-tiempo__espera" role="status" aria-label="Leyendo la línea de tiempo" /> : null}
            {!linea.leyendo && !linea.falla ? (
              linea.hayMas ? (
                <button type="button" className="be-boton be-boton--secundario" onClick={linea.seguir}>
                  Ver lo anterior
                </button>
              ) : (
                <p className="be-nota">{linea.entradas.length === 0 ? porQueNoHay(pide, buscado, filtros.vista, areas) : 'Es todo lo que hay de los últimos cinco años.'}</p>
              )
            ) : null}
          </div>
        </Ventana>
      </div>
      {dia ? <ElDia dia={dia} alIr={setDia} alCerrar={() => setDia(null)} alSalir={alCerrar} /> : null}
    </>
  );
}

interface ParaElegir {
  readonly filtros: FiltrosDeLaHistoria;
  readonly cambiar: (f: FiltrosDeLaHistoria) => void;
  readonly ejercicios: readonly { readonly exerciseKey: string; readonly name: string; readonly sessions: number }[];
  /** No se pudo leer cuáles hizo. */
  readonly sinEjercicios: { readonly motivo: PorQueNo; readonly reintentar: () => void } | null;
}
function ElegirAMano({ filtros: f, cambiar, ejercicios, sinEjercicios }: ParaElegir) {
  const { areas } = useFicha();
  const tipos = tiposQueSeEligen(areas);
  return (
    <div className="be-tiempo__a-mano">
      <Desplegable etiqueta="Qué clase de hecho" valor={f.tipo ?? 'TODOS'} opciones={[{ valor: 'TODOS' as const, texto: 'De cualquier clase' }, ...tipos]} alElegir={(v) => cambiar(conFiltro(f, { tipo: v === 'TODOS' ? null : v }))} />
      {sinEjercicios ? <Falla texto={textoDelPorQue(sinEjercicios.motivo, 'los ejercicios que hizo')} reintentar={sinEjercicios.reintentar} /> : null}
      {ejercicios.length > 0 ? (
        <Desplegable
          etiqueta="Con qué ejercicio"
          valor={f.ejercicio ?? ''}
          opciones={[{ valor: '', texto: 'Con cualquier ejercicio' }, ...ejercicios.map((e) => ({ valor: e.exerciseKey, texto: e.name, cuantos: { dice: numero(e.sessions), seOye: e.sessions === 1 ? 'una sesión' : `${e.sessions} sesiones` } }))]}
          alElegir={(v) => cambiar(conFiltro(f, { ejercicio: v || null }))}
        />
      ) : null}
      {(['nutricion', 'entrenamiento'] as const)
        .filter((a) => areas.includes(a))
        .map((a) => (
          <fieldset key={a}>
            <legend>{a === 'nutricion' ? 'Las comidas' : 'Las sesiones'}</legend>
            {calidadesDe(a).map((c) => (
              <Casilla key={c.valor} marcada={f.calidades.includes(c.valor)} alCambiar={() => cambiar(conFiltro(f, { calidades: conOSin(f.calidades, c.valor) }))}>
                {c.texto}
              </Casilla>
            ))}
          </fieldset>
        ))}
      <fieldset>
        <legend>El registro</legend>
        {ESTADOS.map((e) => (
          <Casilla key={e.valor} marcada={f.estados.includes(e.valor)} alCambiar={() => cambiar(conFiltro(f, { estados: conOSin(f.estados, e.valor) }))}>
            {e.texto}
          </Casilla>
        ))}
        <Casilla marcada={f.otroDia} alCambiar={(v) => cambiar(conFiltro(f, { otroDia: v }))}>
          Cargado otro día
        </Casilla>
      </fieldset>
    </div>
  );
}

function UnDia({ dia, buscado, alSalir, verDia, verSoloEsa }: { dia: DiaDeLaLinea; buscado: string; alSalir: () => void; verDia: () => void; verSoloEsa: (v: NonNullable<FiltrosDeLaHistoria['version']>) => void }) {
  const { hoy } = useFicha();
  const cuando = fechaCorta(dia.fecha, hoy);
  return (
    <div className="be-tiempo__dia">
      <button type="button" className="be-tiempo__fecha" aria-haspopup="dialog" aria-label={`Ver entero el ${cuando}`} onClick={verDia}>
        {cuando}
      </button>
      <div>
        {dia.hechos.map((e) => (
          <UnHecho key={e.timelineEntryId} hecho={e} buscado={buscado} destacado={esHito(e)} alSalir={alSalir} verSoloEsa={verSoloEsa} />
        ))}
        {dia.grupo ? <LasComidas comidas={dia.grupo.comidas} rasgos={dia.grupo.rasgos} alSalir={alSalir} /> : null}
      </div>
    </div>
  );
}

/** Las comidas de un día, en un renglón que dice cuáles son y si alguna tiene algo para mirar. */
function LasComidas({ comidas, rasgos, alSalir }: { comidas: readonly EntradaDeLineaDeTiempo[]; rasgos: NonNullable<DiaDeLaLinea['grupo']>['rasgos']; alSalir: () => void }) {
  const [abiertas, setAbiertas] = useState(false);
  const adentro = useId();
  const nombres = [...new Set(comidas.map((c) => renglonDelHecho(c, () => '').nombre))];
  return (
    <div className="be-hecho" data-tono="nutricion">
      <button type="button" aria-expanded={abiertas} aria-controls={adentro} onClick={() => setAbiertas(!abiertas)}>
        <Icono nombre="nutricion" tamano={18} />
        <span>
          {numero(comidas.length)} comidas
          <small>{enUnaLista(nombres)}</small>
          {rasgos.map((r) => (
            <Rasgo key={r.rasgo} rasgo={r.rasgo}>
              {rasgoDeVariasComidas(r.rasgo, r.cuenta)}
            </Rasgo>
          ))}
        </span>
        <Icono nombre={abiertas ? 'arriba' : 'abajo'} tamano={18} />
      </button>
      <div id={adentro} hidden={!abiertas} className="be-tiempo__comidas">
        {abiertas ? comidas.map((c) => <UnHecho key={c.timelineEntryId} hecho={c} alSalir={alSalir} />) : null}
      </div>
    </div>
  );
}
