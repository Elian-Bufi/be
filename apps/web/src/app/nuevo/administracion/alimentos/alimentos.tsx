'use client';

/**
 * Los alimentos, del lado de Administración. Tres maneras de mirarlos, con la misma cabeza:
 * - **Los que cargaron:** cada uno que un profesional cargó a mano, con quién lo cargó. Nunca a quién se lo indicó.
 * - **Parecidos:** los mismos, juntos por nombre. Lo que cargaron varios es lo que conviene sumar para todos.
 * - **Los de BE:** los que ven todos los profesionales. Se crean, se corrigen y se dan de baja; nada se borra.
 */
import { COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION as C, COPY_REVISION_DE_ALIMENTOS as R, GRUPOS_DE_ALIMENTO, NOMBRE_DEL_GRUPO, ORIGENES_DE_ALIMENTO_DE_BE, type EstadoEnElCatalogoDeAlimentos, type GrupoDeAlimento, type OrigenDeAlimentoDeBe } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { enUnaFrase, iconoDelGrupo } from '../../alimentos/lectura';
import { cuantasHay, PARECIDOS_QUE_TRAE, useCargados, useLosDeBe, useParecidos, type EstadoDelCargado } from '../../datos/administracion';
import { Buscar } from '../../piezas/buscar';
import { Desplegable } from '../../piezas/desplegable';
import { Segmento } from '../../piezas/segmento';
import { useEnLaDireccion } from '../../piezas/usar-en-la-direccion';
import { usePausa } from '../../piezas/usar-pausa';
import { elAbierto } from '../catalogo';
import type { EnLaCola } from '../cola';
import { CUALES_DE_BE, EN_ALIMENTOS, ESTADOS_DE_LOS_CARGADOS, type FiltrosDeAlimentos } from '../direccion';
import { useAvisar } from '../marco';
import { ListaLeida, Renglon } from '../piezas';
import { CargadoAbierto, decididoEnPalabras } from './cargado';
import { DeBeAbierto } from './de-be';
import { AlimentoNuevo } from './escribir';
import { ParecidosAbiertos } from './parecidos';

const UN_MOMENTO = 300;
const TODOS = 'todos';
const VISTA: Readonly<Record<FiltrosDeAlimentos['ver'], string>> = { cargados: 'Los que cargaron', parecidos: 'Parecidos', 'de-be': 'Los de BE' };
const ESTADO: Readonly<Record<FiltrosDeAlimentos['estado'], { readonly texto: string; readonly es: EstadoDelCargado | null }>> = {
  'sin-revisar': { texto: R.filtros.PENDING, es: 'PENDING' },
  verificados: { texto: R.filtros.CERTIFIED, es: 'CERTIFIED' },
  equivalentes: { texto: R.filtros.EQUIVALENT, es: 'EQUIVALENT' },
  todos: { texto: R.filtros.TODOS, es: null },
};
export const CUALES: Readonly<Record<FiltrosDeAlimentos['cuales'], EstadoEnElCatalogoDeAlimentos>> = { disponibles: 'AVAILABLE', 'de-baja': 'RETIRED', todos: 'ALL' };

type Mirar = Pick<ReturnType<typeof useEnLaDireccion<FiltrosDeAlimentos>>, 'filtros' | 'abierto' | 'abrir' | 'filtrar' | 'cerrar'>;
const cosa = (de: Pick<EnLaCola, 'id' | 'clave' | 'titulo' | 'detalle' | 'accion'> & Partial<EnLaCola>): EnLaCola => ({ tipo: 'alimentos', cuando: null, apuro: null, retrato: null, ...de });

export function Alimentos() {
  const mira = useEnLaDireccion(EN_ALIMENTOS, useSearchParams());
  const esperan = cuantasHay(useCargados('PENDING', ''));
  const [nuevo, setNuevo] = useState(false);
  const avisar = useAvisar();
  const { ver } = mira.filtros;
  return (
    <>
      <header className="be-cabeza">
        <h1>Alimentos</h1>
        <Segmento
          etiqueta={C.vistasRotulo}
          valor={ver}
          opciones={(['cargados', 'parecidos', 'de-be'] as const).map((v) => ({ valor: v, texto: VISTA[v], ...(v === 'cargados' && esperan ? { cuantas: esperan.n, alMenos: esperan.alMenos } : {}) }))}
          alElegir={(v) => mira.filtrar((f) => ({ ...f, ver: v }))}
        />
        {ver === 'de-be' ? (
          <button type="button" className="be-boton be-admin-cabeza__accion" aria-haspopup="dialog" onClick={() => setNuevo(true)}>
            <Icono nombre="mas" tamano={18} />
            {C.nuevo}
          </button>
        ) : null}
      </header>
      {ver === 'cargados' ? <LosCargados {...mira} /> : ver === 'parecidos' ? <LosParecidos {...mira} /> : <LosDeBe {...mira} />}
      {nuevo ? (
        <AlimentoNuevo
          desde={null}
          alCerrar={() => setNuevo(false)}
          alGuardar={(a) => {
            setNuevo(false);
            avisar({ texto: `«${a.name}» ya lo ven todos los profesionales de Nutrición.` });
            mira.abrir(`de-be.${a.catalogItemId}`);
          }}
        />
      ) : null}
    </>
  );
}

function useBuscador(): { readonly buscado: string; readonly limpiar: () => void; readonly campo: ReactNode } {
  const [texto, setTexto] = useState('');
  const buscado = usePausa(texto.trim(), UN_MOMENTO);
  return { buscado, limpiar: () => setTexto(''), campo: <Buscar etiqueta={C.buscar} ayuda="Un alimento" texto={texto} alEscribir={(t) => setTexto(t.slice(0, 80))} /> };
}

function LosCargados({ filtros, abierto, abrir, filtrar, cerrar }: Mirar) {
  const { buscado, campo } = useBuscador();
  const { es } = ESTADO[filtros.estado];
  const lista = useCargados(es, buscado);
  const id = elAbierto('cargado', abierto);
  return (
    <>
      <div className="be-filtros be-filtros--juntos">
        {campo}
        <Segmento etiqueta="Cuáles se miran" valor={filtros.estado} opciones={ESTADOS_DE_LOS_CARGADOS.map((e) => ({ valor: e, texto: ESTADO[e].texto }))} alElegir={(estado) => filtrar((f) => ({ ...f, estado }))} />
      </div>
      <ListaLeida lista={lista} que="los alimentos que cargaron" vacio={<p className="be-vacio">{buscado ? 'Ninguno con ese nombre.' : es === 'PENDING' ? 'No queda ninguno sin revisar.' : R.sinAlimentos}</p>}>
        {(filas) => (
          <ul className="be-admin-renglones">
            {filas.map((a) => (
              <Renglon
                key={a.catalogItemId}
                cosa={cosa({ id: a.catalogItemId, clave: `cargado.${a.catalogItemId}`, titulo: a.name, detalle: `${enUnaFrase(a.composition)} · ${R.cargadoPor(a.loadedBy.displayName)}`, icono: iconoDelGrupo(a.foodGroup ?? 'SIN_GRUPO'), cuando: es === null ? decididoEnPalabras(a.review.state) : null, accion: a.review.state === 'PENDING' ? 'Revisar' : 'Ver' })}
                abierto={a.catalogItemId === id}
                alAbrir={abrir}
              />
            ))}
          </ul>
        )}
      </ListaLeida>
      {id ? <CargadoAbierto id={id} lista={lista} alSeguir={(otro) => abrir(`cargado.${otro}`)} alCerrar={cerrar} /> : null}
    </>
  );
}

function LosParecidos({ abierto, abrir, cerrar }: Mirar) {
  const { buscado, campo } = useBuscador();
  const lista = useParecidos(buscado);
  const clave = elAbierto('parecidos', abierto);
  const sumado = elAbierto('de-be', abierto);
  return (
    <>
      <div className="be-filtros be-filtros--juntos">{campo}</div>
      <ListaLeida lista={lista} que="los parecidos" vacio={<p className="be-vacio">{buscado ? R.sinParecidos : 'Todavía nadie cargó alimentos a mano.'}</p>}>
        {(grupos) => (
          <>
            {grupos.length >= PARECIDOS_QUE_TRAE ? <p className="be-nota">Se ven los {PARECIDOS_QUE_TRAE} primeros: buscá por nombre para encontrar otros.</p> : null}
            <ul className="be-admin-renglones">
              {grupos.map((g) => (
                <Renglon
                  key={g.key}
                  cosa={cosa({
                    id: g.key,
                    clave: `parecidos.${g.key}`,
                    titulo: g.names[0] ?? g.key,
                    detalle: [R.cargas(g.loads.length), g.names.length > 1 ? `también como ${g.names.slice(1).map((n) => `«${n}»`).join(', ')}` : null].filter(Boolean).join(' · '),
                    icono: iconoDelGrupo(g.loads.find((a) => a.foodGroup)?.foodGroup ?? 'SIN_GRUPO'),
                    cuando: g.professionals === 1 ? '1 profesional' : `${g.professionals} profesionales`,
                    accion: 'Comparar',
                  })}
                  abierto={g.key === clave}
                  alAbrir={abrir}
                />
              ))}
            </ul>
          </>
        )}
      </ListaLeida>
      {clave ? <ParecidosAbiertos clave={clave} lista={lista} alSumar={(id) => abrir(`de-be.${id}`)} alCerrar={cerrar} /> : null}
      {sumado ? <DeBeAbierto id={sumado} alAbrir={(id) => abrir(`de-be.${id}`)} alCerrar={cerrar} /> : null}
    </>
  );
}

function LosDeBe({ filtros, abierto, abrir, filtrar, cerrar }: Mirar) {
  const { buscado, limpiar, campo } = useBuscador();
  const estado = CUALES[filtros.cuales];
  const lista = useLosDeBe(estado, filtros.origen, filtros.grupo, buscado);
  const conFiltros = buscado !== '' || filtros.origen !== null || filtros.grupo !== null;
  const id = elAbierto('de-be', abierto);
  return (
    <>
      <div className="be-filtros be-filtros--juntos">
        {campo}
        <Segmento etiqueta="Cuáles se miran" valor={filtros.cuales} opciones={CUALES_DE_BE.map((c) => ({ valor: c, texto: C.estados[CUALES[c]] }))} alElegir={(cuales) => filtrar((f) => ({ ...f, cuales }))} />
        <Desplegable
          etiqueta={C.origenFiltro}
          className={filtros.origen ? 'be-desplegable--puesto' : ''}
          valor={filtros.origen ?? TODOS}
          opciones={[{ valor: TODOS as OrigenDeAlimentoDeBe | typeof TODOS, texto: 'De cualquier origen' }, ...ORIGENES_DE_ALIMENTO_DE_BE.map((o) => ({ valor: o, texto: C.origen[o] }))]}
          alElegir={(o) => filtrar((f) => ({ ...f, origen: o === TODOS ? null : o }))}
        />
        <Desplegable
          etiqueta={C.grupoFiltro}
          className={filtros.grupo ? 'be-desplegable--puesto' : ''}
          valor={filtros.grupo ?? TODOS}
          opciones={[{ valor: TODOS as GrupoDeAlimento | typeof TODOS, texto: 'De cualquier grupo' }, ...GRUPOS_DE_ALIMENTO.map((g) => ({ valor: g, texto: NOMBRE_DEL_GRUPO[g] }))]}
          alElegir={(g) => filtrar((f) => ({ ...f, grupo: g === TODOS ? null : g }))}
        />
      </div>
      <ListaLeida
        lista={lista}
        que="los alimentos de BE"
        vacio={
          <div className="be-vacio">
            <p>{conFiltros ? C.ningunoConBusqueda : C.ninguno[estado]}</p>
            {conFiltros ? (
              <button
                type="button"
                className="be-boton be-boton--secundario"
                onClick={() => {
                  limpiar();
                  filtrar((f) => ({ ...f, origen: null, grupo: null }));
                }}
              >
                Quitar los filtros
              </button>
            ) : null}
          </div>
        }
      >
        {(filas) => (
          <ul className="be-admin-renglones">
            {filas.map((a) => (
              <Renglon
                key={a.catalogItemId}
                cosa={cosa({ id: a.catalogItemId, clave: `de-be.${a.catalogItemId}`, titulo: a.name, detalle: enUnaFrase(a.composition), icono: iconoDelGrupo(a.foodGroup ?? 'SIN_GRUPO'), cuando: a.available ? C.origen[a.origin] : C.dadoDeBaja, accion: 'Abrir' })}
                abierto={a.catalogItemId === id}
                alAbrir={abrir}
              />
            ))}
          </ul>
        )}
      </ListaLeida>
      {id ? <DeBeAbierto id={id} alAbrir={(otro) => abrir(`de-be.${otro}`)} alCerrar={cerrar} /> : null}
    </>
  );
}
