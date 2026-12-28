'use client';

/** Las incidencias: lo que avisaron las personas y los profesionales. Primero las pendientes, desde la que espera hace más. */
import { CATEGORIAS_DE_INCIDENCIA, fechaCivil, type CategoriaDeIncidencia, type EstadoDeIncidencia } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { cuantasHay, LAS_PENDIENTES, useIncidencias } from '../../datos/administracion';
import { Desplegable } from '../../piezas/desplegable';
import { Segmento } from '../../piezas/segmento';
import { useEnLaDireccion } from '../../piezas/usar-en-la-direccion';
import { CATEGORIA, deUnaIncidencia, ZONA } from '../cola';
import { EN_INCIDENCIAS, ESTADOS_DE_LAS_INCIDENCIAS, type IncidenciasQueSeMiran } from '../direccion';
import { ListaLeida, Renglon } from '../piezas';
import { IncidenciaAbierta } from './una-incidencia';

const TODAS: readonly EstadoDeIncidencia[] = [];
const ABIERTAS: readonly EstadoDeIncidencia[] = ['OPEN'];
const EN_CURSO: readonly EstadoDeIncidencia[] = ['IN_PROGRESS'];
const RESUELTAS: readonly EstadoDeIncidencia[] = ['RESOLVED'];
const SE_MIRAN: Readonly<Record<IncidenciasQueSeMiran, { readonly texto: string; readonly estados: readonly EstadoDeIncidencia[]; readonly vacio: string }>> = {
  pendientes: { texto: 'Pendientes', estados: LAS_PENDIENTES, vacio: 'No hay incidencias pendientes.' },
  abiertas: { texto: 'Abiertas', estados: ABIERTAS, vacio: 'No hay incidencias sin tomar.' },
  'en-curso': { texto: 'En curso', estados: EN_CURSO, vacio: 'No hay incidencias en curso.' },
  resueltas: { texto: 'Resueltas', estados: RESUELTAS, vacio: 'Todavía no se resolvió ninguna.' },
  todas: { texto: 'Todas', estados: TODAS, vacio: 'Todavía nadie avisó un problema.' },
};
const CUALQUIERA = 'cualquiera';

export function Incidencias() {
  const { filtros, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_INCIDENCIAS, useSearchParams());
  const { estados, vacio } = SE_MIRAN[filtros.estado];
  const lista = useIncidencias(estados, filtros.categoria);
  const pendientes = cuantasHay(useIncidencias(LAS_PENDIENTES, null));
  const hoy = fechaCivil(new Date().toISOString(), ZONA);
  const id = abierto?.startsWith('incidencia.') ? abierto.slice('incidencia.'.length) : null;
  return (
    <>
      <header className="be-cabeza">
        <h1>Incidencias</h1>
      </header>
      <div className="be-filtros">
        <Segmento
          etiqueta="Cuáles se miran"
          valor={filtros.estado}
          opciones={ESTADOS_DE_LAS_INCIDENCIAS.map((e) => ({ valor: e, texto: SE_MIRAN[e].texto, ...(e === 'pendientes' && pendientes ? { cuantas: pendientes.n, alMenos: pendientes.alMenos } : {}) }))}
          alElegir={(estado) => filtrar((f) => ({ ...f, estado }))}
        />
        <Desplegable
          etiqueta="De qué se trata"
          valor={filtros.categoria ?? CUALQUIERA}
          opciones={[{ valor: CUALQUIERA, texto: 'De cualquier tema' }, ...CATEGORIAS_DE_INCIDENCIA.map((c) => ({ valor: c, texto: CATEGORIA[c] }))]}
          alElegir={(c) => filtrar((f) => ({ ...f, categoria: c === CUALQUIERA ? null : (c as CategoriaDeIncidencia) }))}
        />
      </div>
      <ListaLeida
        lista={lista}
        que="las incidencias"
        vacio={
          filtros.categoria ? (
            <div className="be-vacio">
              <p>No hay ninguna de «{CATEGORIA[filtros.categoria]}» acá.</p>
              <button type="button" className="be-boton be-boton--secundario" onClick={() => filtrar((f) => ({ ...f, categoria: null }))}>
                Ver las de cualquier tema
              </button>
            </div>
          ) : (
            <p className="be-vacio">{vacio}</p>
          )
        }
      >
        {(filas) => (
          <ul className="be-admin-renglones">
            {filas.map((i) => (
              <Renglon key={i.incidentId} cosa={deUnaIncidencia(i, hoy)} conIcono={false} abierto={i.incidentId === id} alAbrir={abrir} />
            ))}
          </ul>
        )}
      </ListaLeida>
      {id ? <IncidenciaAbierta key={id} id={id} hoy={hoy} alCerrar={cerrar} /> : null}
    </>
  );
}
