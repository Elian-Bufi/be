'use client';

/**
 * DL-199 (WP-EDITOR-ENTRENAMIENTO-TANDA-3, ET3-05) y DL-212 · Las Plantillas de BE de Entrenamiento en la consola de
 * Administración (API-TPB-03 a 06), con la barra común del «Catálogo de BE»:
 * - **La lista,** con el buscador por nombre y «Mostrar» (ofrecidas, retiradas o todas), los estados de carga, de falla
 *   (con «Reintentar») y de vacío. Cada plantilla con su miniatura (el ícono de cómo reparte el entrenamiento), su división,
 *   sus días y semanas, su versión y su estado; abre sus fases, sesiones y ejercicios, y su historia (las decisiones y las
 *   versiones, con quién y cuándo).
 * - **«Nueva plantilla»** y **«Editar»** abren el editor en la página (`editor-de-la-plantilla-de-be.tsx`): el alta y cada
 *   versión nueva. Los planes que ya salieron de una plantilla no cambian.
 * - **«Retirar»** pregunta en un diálogo de la página (con un motivo opcional) y dice qué pasa; **«Volver a ofrecer»** la
 *   devuelve, si su nombre no lo tiene otra ofrecida.
 * Toda acción va con la sesión administrativa y el segundo factor, y queda auditada (la API lo exige en cada ruta).
 */
import {
  COPY,
  COPY_PLANTILLAS_DE_BE,
  COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION as C,
  NOMBRE_DE_LA_DIVISION,
  type DivisionDeLaPlantillaDeBe,
  type NombreDeIcono,
  type PlantillaDeBeParaAdministrar,
} from '@be/domain';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { DialogoDeConfirmacion } from '../../../components/dialogo';
import { Campo } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { fecha } from '../../../lib/formato';
import { nuevaClaveAdministrativa, useAdministracion } from '../../../lib/sesion-administrativa';
import { BarraDelCatalogo, EstadoDeLaLista, HistoriaDelCatalogo, RenglonDeHecho, type CambioEnPalabras } from '../catalogo/barra-del-catalogo';
import { EditorDeLaPlantillaDeBe } from './editor-de-la-plantilla-de-be';

type Administrada = PlantillaDeBeParaAdministrar;
type Filtro = 'PUBLISHED' | 'WITHDRAWN' | 'ALL';
const OPCIONES: readonly { readonly valor: Filtro; readonly texto: string }[] = (['PUBLISHED', 'WITHDRAWN', 'ALL'] as const).map((valor) => ({ valor, texto: C.filtro[valor] }));

/** La miniatura de una plantilla: el ícono de cómo reparte el entrenamiento (no tiene imagen). */
export const ICONO_DE_LA_DIVISION: Readonly<Record<DivisionDeLaPlantillaDeBe, NombreDeIcono>> = {
  FULL_BODY: 'entrenamiento',
  UPPER_LOWER: 'series',
  PUSH_PULL_LEGS: 'repetir',
  BODY_PART_SPLIT: 'plantillas',
};

/** Si una plantilla, como quedó, sigue en la lista de ese filtro. */
export const sigueEnElFiltro = (filtro: Filtro, p: Pick<Administrada, 'state'>): boolean => filtro === 'ALL' || p.state === filtro;

/** La historia de la plantilla para el componente común: lo decidido y las versiones, de lo más nuevo a lo más viejo. */
export function historiaDeLaPlantilla(p: Pick<Administrada, 'history' | 'versions'>): CambioEnPalabras[] {
  const decisiones = p.history.map((h) => ({ que: C.estado[h.state], quien: h.administratorName ?? C.autorDeLaVersion.ADMINISTRATION, cuando: h.decidedAt, motivo: h.reason, detalle: null }));
  const versiones = p.versions.map((v) => ({
    que: C.version(v.version),
    detalle: v.name,
    quien: v.author === 'BE' ? C.autorDeLaVersion.BE : (v.administratorName ?? C.autorDeLaVersion.ADMINISTRATION),
    cuando: v.recordedAt,
    motivo: null,
  }));
  return [...decisiones, ...versiones].sort((a, b) => b.cuando.localeCompare(a.cuando)).map((c) => ({ ...c, cuando: fecha(c.cuando) }));
}

/** Lo que dice la fila cuando la API no hizo la decisión. */
export function textoDeLaDecision(res: { readonly tipo: string; readonly codigo?: string; readonly issues?: readonly { readonly code: string }[] }): string {
  if (res.tipo !== 'API') return COPY.noDisponible;
  if (res.codigo === 'INVALID_STATE_TRANSITION') return C.yaEstaba;
  if (res.codigo === 'VALIDATION_FAILED' && res.issues?.some((i) => i.code === 'NAME_ALREADY_IN_CATALOG')) return C.nombreRepetidoAlOfrecer;
  return COPY.noDisponible;
}

function Plantilla({
  p,
  token,
  abierta,
  alAbrir,
  alCerrar,
  alCambiar,
}: {
  p: Administrada;
  token: string;
  abierta: boolean;
  alAbrir: () => void;
  alCerrar: () => void;
  alCambiar: (actualizada: Administrada, texto: string, quedaAbierta?: boolean) => void;
}) {
  const id = useId();
  const { revisar } = useAdministracion();
  const [clave, setClave] = useState(nuevaClaveAdministrativa);
  const [confirmar, setConfirmar] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const [montaje, setMontaje] = useState(0);
  const editar = useRef<HTMLButtonElement>(null);
  const retirada = p.state === 'WITHDRAWN';

  async function decidir(decision: 'PUBLISH' | 'WITHDRAW') {
    setEnviando(true);
    setFallo(null);
    const res = await apiAdministrativa.decidirSobrePlantillaDeBe(token, p.key, { decision, ...(decision === 'WITHDRAW' && motivo.trim() ? { reason: motivo.trim() } : {}) }, `${clave}-${decision}-${p.history.length}`);
    setEnviando(false);
    if (res.ok) {
      setConfirmar(false);
      setMotivo('');
      setClave(nuevaClaveAdministrativa());
      return alCambiar(res.datos.data, decision === 'PUBLISH' ? C.ofrecida(p.name) : C.retirada(p.name));
    }
    if (revisar(res)) return;
    setFallo(textoDeLaDecision(res));
  }

  return (
    <li className="lista__item ejercicios-de-todos__item plantilla-de-be-admin" data-plantilla-de-be={p.key} data-estado={p.state}>
      <div className="ejercicios-de-todos__cabecera">
        <span className="miniatura-administrativa" aria-hidden="true" data-miniatura-de-la-plantilla>
          <Icono nombre={ICONO_DE_LA_DIVISION[p.split]} tamano={20} />
        </span>
        <div className="ejercicios-de-todos__cuerpo">
          <p className="lista__titulo">
            {p.name}
            {retirada ? <span className="plantilla-de-be__propuesta ejercicios-de-todos__baja">{C.estado.WITHDRAWN}</span> : null}
          </p>
          <p className="nota">
            {COPY_PLANTILLAS_DE_BE.detalle(NOMBRE_DE_LA_DIVISION[p.split], p.daysPerWeek, p.weeks)} · {C.version(p.version)}
          </p>
        </div>
        <div className="acciones ejercicios-de-todos__acciones">
          <button ref={editar} type="button" className="boton boton--secundario" aria-expanded={abierta} onClick={alAbrir} data-editar-plantilla-de-be>
            {C.editar}
            <span className="visualmente-oculto"> {p.name}</span>
          </button>
          {retirada ? (
            <button type="button" className="boton boton--primario" disabled={enviando} onClick={() => void decidir('PUBLISH')} data-decidir-plantilla-de-be="PUBLISH">
              {enviando ? 'Guardando…' : C.ofrecer}
              <span className="visualmente-oculto"> {p.name}</span>
            </button>
          ) : (
            <button type="button" className="boton boton--secundario" disabled={enviando} onClick={() => (setFallo(null), setConfirmar(true))} data-decidir-plantilla-de-be="WITHDRAW">
              {C.retirar}
              <span className="visualmente-oculto"> {p.name}</span>
            </button>
          )}
        </div>
      </div>
      {/* El renglón del error ocupa su lugar: que aparezca no corre la lista (RP-19). */}
      <p className="nota nota--error recetario__lugar-del-aviso" role="alert">
        {!confirmar && fallo ? fallo : ''}
      </p>
      {abierta ? (
        <EditorDeLaPlantillaDeBe
          key={`${p.version}-${montaje}`}
          token={token}
          plantilla={p}
          alGuardar={(nueva, aviso) => alCambiar(nueva, aviso)}
          alReleer={(actual) => {
            alCambiar(actual, '', true);
            setMontaje((n) => n + 1);
          }}
          alCancelar={() => (alCerrar(), editar.current?.focus())}
        />
      ) : (
        <details>
          <summary>{C.verContenido}</summary>
          <p>{p.description}</p>
          {p.phases.map((f, i) => (
            <div key={i} className="plantilla-de-be__fase">
              <p className="lista__titulo">
                {f.name}{' '}
                <span className="nota">
                  · {COPY_PLANTILLAS_DE_BE.semanas(f.weeks)}
                  {f.progression ? ` · ${f.progression}` : ''}
                </span>
              </p>
              <div className="plantilla-de-be__sesiones">
                {f.sessions.map((s, j) => (
                  <div key={j}>
                    <p className="plantilla-de-be__nombre-de-sesion">{s.label}</p>
                    <ul className="plantilla-de-be__ejercicios">
                      {s.exercises.map((e, k) => (
                        <li key={k}>
                          {e.name} <span className="nota">{e.prescription}</span>
                          {e.exerciseId ? null : <span className="nota"> · {COPY_PLANTILLAS_DE_BE.noDisponible}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </details>
      )}
      <HistoriaDelCatalogo cambios={historiaDeLaPlantilla(p)} sinHistoria={C.sinHistoria} />
      <DialogoDeConfirmacion
        abierto={confirmar}
        titulo={C.retirarPregunta(p.name)}
        textoVolver={C.noSeRetira}
        textoConfirmar={C.retirar}
        textoEnviando={C.retirando}
        peligro
        focoEnVolver
        enviando={enviando}
        error={confirmar ? fallo : null}
        onVolver={() => {
          setConfirmar(false);
          setFallo(null);
        }}
        onConfirmar={() => void decidir('WITHDRAW')}
      >
        <p>{C.retirarExplica}</p>
        <Campo id={`${id}-motivo`} etiqueta={C.motivo} value={motivo} maxLength={500} onChange={(e) => setMotivo(e.target.value)} />
      </DialogoDeConfirmacion>
    </li>
  );
}

export function PlantillasDeBeEnAdministracion() {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [filtro, setFiltro] = useState<Filtro>('ALL');
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [lista, setLista] = useState<readonly Administrada[] | 'falla' | null>(null);
  /** La plantilla con el editor abierto, o `nueva` para el alta. */
  const [abierta, setAbierta] = useState<string | null>(null);
  const [hecho, setHecho] = useState('');
  const nueva = useRef<HTMLButtonElement>(null);

  const leer = useCallback(async () => {
    if (!token) return;
    setLista(null);
    const r = await apiAdministrativa.plantillasDeBe(token, { state: filtro, ...(buscado ? { q: buscado } : {}) });
    if (r.ok) return setLista(r.datos.data);
    if (!revisar(r)) setLista('falla');
  }, [token, revisar, filtro, buscado]);
  useEffect(() => {
    void leer();
  }, [leer]);

  /** Lo que respondió la API: reemplaza la fila (o la suma, si es nueva), o la saca si ya no es de este filtro. */
  const actualizar = (p: Administrada, aviso: string, quedaAbierta = false) => {
    if (aviso) setHecho(aviso);
    if (!quedaAbierta) setAbierta(null);
    setLista((l) => {
      if (!l || l === 'falla') return l;
      const sigue = sigueEnElFiltro(filtro, p);
      const esta = l.some((x) => x.key === p.key);
      if (esta) return sigue ? l.map((x) => (x.key === p.key ? p : x)) : l.filter((x) => x.key !== p.key);
      return sigue ? [...l, p] : l;
    });
  };

  return (
    <div className="plantillas-de-be-admin-pagina" data-plantillas-de-be-admin>
      <BarraDelCatalogo
        id={id}
        dato="plantillas"
        rotulo={C.buscar}
        ayuda={C.buscarAyuda}
        texto={texto}
        alCambiarTexto={setTexto}
        alBuscar={setBuscado}
        estado={filtro}
        opciones={OPCIONES}
        alCambiarEstado={(f) => (setFiltro(f), setAbierta(null))}
        nuevo={
          <button ref={nueva} type="button" className="boton boton--primario" aria-expanded={abierta === 'nueva'} onClick={() => (setHecho(''), setAbierta(abierta === 'nueva' ? null : 'nueva'))} data-nueva-plantilla-de-be>
            <Icono nombre="mas" />
            {C.nueva}
          </button>
        }
      />
      <RenglonDeHecho texto={hecho} dato="plantillas" />
      {abierta === 'nueva' && token ? (
        <EditorDeLaPlantillaDeBe
          token={token}
          plantilla={null}
          alGuardar={(p, aviso) => actualizar(p, aviso)}
          alReleer={(p) => actualizar(p, '')}
          alCancelar={() => (setAbierta(null), nueva.current?.focus())}
        />
      ) : null}
      <EstadoDeLaLista
        lista={lista === null || lista === 'falla' ? lista : lista.length}
        vacio={C.ningunaSinBuscar[filtro]}
        vacioConBusqueda={C.ningunaConBusqueda}
        buscando={buscado !== ''}
        alReintentar={() => void leer()}
      />
      {lista && lista !== 'falla' && lista.length > 0 && token ? (
        <ul className="lista plantillas-de-be-admin">
          {lista.map((p) => (
            <Plantilla
              key={p.key}
              p={p}
              token={token}
              abierta={abierta === p.key}
              alAbrir={() => (setHecho(''), setAbierta(abierta === p.key ? null : p.key))}
              alCerrar={() => setAbierta(null)}
              alCambiar={actualizar}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
