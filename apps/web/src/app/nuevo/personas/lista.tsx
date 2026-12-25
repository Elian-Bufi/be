'use client';

/**
 * Las personas, una por renglón: quién es, qué áreas ves, su recorrido y qué hay pendiente.
 * - **De cada una se dice cuándo fue su último registro,** debajo del nombre, y si no hay nada más urgente, cuándo es su próxima revisión.
 * - **Primero lo más atrasado,** y al final quien no tiene nada, por cuándo toca revisarla. Se puede ordenar también por el último
 *   registro, por nombre o por el tiempo que llevan juntos.
 * - **Los atajos** dicen cuántas personas hay de cada cosa, y con uno elegido eso va adelante en cada renglón. Los que no tienen a nadie
 *   no están.
 * - **El eje es el mismo para todas** y queda a la vista al bajar (en un teléfono, solo él). Filtrar no lo cambia: lo que se compara sigue en su lugar. Al pasar
 *   por una persona, el eje dice los días de sus marcas.
 * - **Las que hoy no ves en ninguna área** van aparte, al pie, con el estado de cada vínculo.
 */
import { numero } from '@be/domain';
import { memo, useId, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import { Buscar } from '../piezas/buscar';
import { Desplegable, type OpcionDelDesplegable } from '../piezas/desplegable';
import { Pastillas } from '../piezas/pastillas';
import { Segmento } from '../piezas/segmento';
import { AREA, AREAS, cuantasPorGrupo, deQuePaso, deSuRegistro, enPalabras, enPersonas, enUnaFrase, GRUPO, GRUPOS, hayFiltros, hilosDeLaLista, hrefDeLaFicha, limpios, sinNadaPendiente, type Area, type Escala, type Filtros, type Orden, type Persona } from './lectura';
import { Eje, IconoDelArea, Pulso } from './pulso';

const ORDEN: readonly OpcionDelDesplegable<Orden>[] = [
  { valor: 'atraso', texto: 'Primero lo más atrasado', detalle: 'Después, lo que viene' },
  { valor: 'registro', texto: 'Por el último registro', detalle: 'Primero el más viejo' },
  { valor: 'nombre', texto: 'Por nombre' },
  { valor: 'con-vos', texto: 'Por el tiempo con vos', detalle: 'Primero con quien llevás más' },
];
/** Sin lo pendiente no se sabe qué está atrasado. */
const SIN_LO_PENDIENTE = ORDEN.filter((o) => o.valor !== 'atraso');
export const ordenesQueHay = (seSabeLoPendiente: boolean): typeof ORDEN => (seSabeLoPendiente ? ORDEN : SIN_LO_PENDIENTE);

export function Controles({
  personas,
  delArea,
  filtros,
  conAtajos,
  texto,
  alEscribir,
  alFiltrar,
}: {
  /** Las que tienen el nombre buscado, sin los demás filtros. */
  personas: readonly Persona[];
  /** Esas mismas, en el área elegida. */
  delArea: readonly Persona[];
  filtros: Filtros;
  /** Si se sabe lo pendiente: sin eso no hay nada que contar. */
  conAtajos: boolean;
  texto: string;
  alEscribir: (texto: string) => void;
  alFiltrar: (cambio: (f: Filtros) => Filtros) => void;
}) {
  const areas = AREAS.filter((a) => a === filtros.area || personas.some((p) => p.areas.includes(a)));
  const porGrupo = cuantasPorGrupo(delArea);
  const grupos = conAtajos ? GRUPOS.filter((g) => g === filtros.grupo || (porGrupo.get(g) ?? 0) > 0) : [];
  return (
    <>
      <div className="be-filtros be-filtros--juntos be-gente__filtros">
        <Buscar etiqueta="Buscar a una persona" ayuda="Un nombre" texto={texto} alEscribir={alEscribir} />
        {areas.length > 1 ? (
          <Segmento
            etiqueta="Qué área se mira"
            valor={filtros.area ?? 'todas'}
            opciones={[{ valor: 'todas' as const, texto: 'Todas', cuantas: personas.length }, ...areas.map((a) => ({ valor: a, texto: AREA[a].nombre, cuantas: personas.filter((p) => p.areas.includes(a)).length, icono: <IconoDelArea area={a} /> }))]}
            alElegir={(v: Area | 'todas') => alFiltrar((f) => ({ ...f, area: v === 'todas' ? null : v }))}
          />
        ) : null}
      </div>
      {grupos.length > 0 ? (
        <Pastillas
          etiqueta="Qué hay pendiente"
          className="be-gente__grupos"
          opciones={grupos.map((g) => {
            const n = porGrupo.get(g) ?? 0;
            return { valor: g, texto: GRUPO[g].texto, dice: numero(n), deQue: n === 1 ? 'persona' : 'personas' };
          })}
          elegidas={filtros.grupo ? [filtros.grupo] : []}
          alTocar={(g) => alFiltrar((f) => ({ ...f, grupo: f.grupo === g ? null : g }))}
        />
      ) : null}
    </>
  );
}

export function ListaDePersonas({
  lista,
  titulo,
  escala,
  filtros,
  ordenes,
  hoy,
  zona,
  abierta,
  alFiltrar,
  alAbrir,
}: {
  lista: readonly Persona[];
  titulo: string;
  escala: Escala;
  filtros: Filtros;
  ordenes: typeof ORDEN;
  hoy: string;
  zona: string;
  /** La que está abierta en el vistazo: queda marcada detrás. */
  abierta: string | null;
  alFiltrar: (cambio: (f: Filtros) => Filtros) => void;
  alAbrir: (personaId: string) => void;
}) {
  const [senalada, setSenalada] = useState<string | null>(null);
  return (
    <section className="be-gente" aria-labelledby="titulo-de-la-lista">
      <div className="be-gente__cabeza">
        <div className="be-gente__titulo">
          <h2 id="titulo-de-la-lista" tabIndex={-1}>
            {titulo}
          </h2>
          {hayFiltros(filtros) ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alFiltrar(limpios)}>
              Limpiar filtros
            </button>
          ) : null}
        </div>
        <Eje escala={escala} senalada={hilosDeLaLista(lista.find((p) => p.identityId === senalada)?.hilos ?? [], filtros.area)} />
        <Desplegable etiqueta="En qué orden" className="be-gente__orden" valor={filtros.orden} opciones={ordenes} alElegir={(orden) => alFiltrar((f) => ({ ...f, orden }))} />
      </div>
      <ul className="be-gente__todas">
        {lista.map((p) => (
          <Fila key={p.identityId} persona={p} escala={escala} orden={filtros.orden} area={filtros.area} hoy={hoy} zona={zona} abierta={abierta === p.identityId} alAbrir={alAbrir} alSenalar={setSenalada} />
        ))}
      </ul>
    </section>
  );
}

const Fila = memo(function Fila({
  persona: p,
  escala,
  orden,
  area,
  hoy,
  zona,
  abierta,
  alAbrir,
  alSenalar,
}: {
  persona: Persona;
  escala: Escala;
  orden: Orden;
  /** La que se eligió mirar: su nombre no se repite en cada renglón. */
  area: Area | null;
  hoy: string;
  zona: string;
  abierta: boolean;
  alAbrir: (personaId: string) => void;
  /** Se pasa por ella, o le llega el foco. */
  alSenalar: (personaId: string | null) => void;
}) {
  const id = useId();
  const primero = p.pendientes?.[0];
  const registro = deSuRegistro(p, hoy);
  const unaSolaArea = area !== null;
  return (
    <li className="be-persona" data-abierta={abierta ? '' : undefined} onPointerEnter={() => alSenalar(p.identityId)} onPointerLeave={() => alSenalar(null)} onFocus={() => alSenalar(p.identityId)} onBlur={() => alSenalar(null)}>
      <button type="button" className="be-persona__abrir" aria-haspopup="dialog" aria-describedby={id} onClick={() => alAbrir(p.identityId)}>
        <Retrato nombre={p.nombre} identidad={p.identityId} tamano="medio" />
        <span className="be-quien">
          <strong>
            {p.nombre}
            {p.conReferencia ? <small> {p.referencia}</small> : null}
          </strong>
          {registro ? <small aria-hidden="true">{registro}</small> : null}
        </span>
      </button>
      <span className="be-persona__areas" aria-hidden="true">
        {AREAS.map((a) => (
          <IconoDelArea key={a} area={a} tamano={15} apagada={!p.areas.includes(a)} />
        ))}
      </span>
      <Pulso escala={escala} hilos={hilosDeLaLista(p.hilos, area)} />
      <p className="be-persona__que" data-nada={primero ? undefined : ''}>
        <span>{primero ? enUnaFrase(primero, unaSolaArea) : sinNadaPendiente(p) ? 'Nada pendiente' : 'No se pudo leer'}</span>
        <small>{deQuePaso(p, orden, unaSolaArea, { hoy, zona })}</small>
      </p>
      <Enlace href={hrefDeLaFicha(p.identityId)} className="be-redondo be-persona__ficha" aria-label={`Abrir la ficha de ${p.nombre} (${SE_ABRE_EN_LA_ANTERIOR.toLowerCase()})`}>
        <Icono nombre="abrir" tamano={18} />
      </Enlace>
      <span id={id} className="visualmente-oculto">
        {[`Ves ${p.areas.map((a) => AREA[a].nombre).join(', ')}.`, ...p.hilos.map((h) => enPalabras(h, hoy))].join(' ')}
      </span>
    </li>
  );
});

/** Por qué no hay nadie a la vista, y qué se puede hacer desde acá. */
export function SinNadie({ buscado, sinFiltros, faltanLeer, alLimpiar }: { buscado: string; /** Cuántas quedarían sin los filtros. */ sinFiltros: number; faltanLeer: boolean; alLimpiar: () => void }) {
  if (sinFiltros > 0)
    return (
      <div className="be-vacio">
        <p>Nadie tiene todo eso a la vez. Sin los filtros {sinFiltros === 1 ? 'queda' : 'quedan'} {enPersonas(sinFiltros)}.</p>
        <button type="button" className="be-boton be-boton--secundario" onClick={alLimpiar}>
          Limpiar filtros
        </button>
      </div>
    );
  return (
    <p className="be-vacio">
      Nadie se llama «{buscado}». Probá con otra parte del nombre.{faltanLeer ? ' Puede ser una de las que faltan leer.' : ''}
    </p>
  );
}

/** Las que hoy no ves: pausaron, terminaron o todavía no dieron el permiso. */
export function SinAcceso({ personas, alAbrir }: { personas: readonly Persona[]; alAbrir: (personaId: string) => void }) {
  return (
    <section className="be-sin-acceso" aria-labelledby="titulo-sin-acceso">
      <h2 id="titulo-sin-acceso">Sin acceso hoy</h2>
      <ul>
        {personas.map((p) => (
          <li key={p.identityId} className="be-persona be-persona--sin-acceso">
            <button type="button" className="be-persona__abrir" aria-haspopup="dialog" onClick={() => alAbrir(p.identityId)}>
              <Retrato nombre={p.nombre} identidad={p.identityId} tamano="medio" />
              <strong>
                {p.nombre}
                {p.conReferencia ? <small> {p.referencia}</small> : null}
              </strong>
            </button>
            <p className="be-persona__que" data-nada="">
              {p.sinAcceso.map((s) => (
                <span key={s.area}>
                  {s.area}: {s.estado.charAt(0).toLowerCase() + s.estado.slice(1)}
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** El lugar de la lista mientras se lee. */
export function PersonasQueVienen({ cuantas }: { cuantas: number }) {
  return (
    <div className="be-gente" aria-hidden="true">
      <ul className="be-gente__todas">
        {Array.from({ length: cuantas }, (_, i) => (
          <li key={i} className="be-persona be-persona--que-viene">
            <span className="be-espera" />
            <span className="be-espera" />
            <span className="be-espera" />
          </li>
        ))}
      </ul>
    </div>
  );
}
