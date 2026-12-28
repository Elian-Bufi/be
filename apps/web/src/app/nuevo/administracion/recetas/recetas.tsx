'use client';

/**
 * Las recetas, del lado de Administración:
 * - **Propuestas:** las que un profesional ofreció para todos, con quién la propuso. Nunca a quién se la indicó.
 * - **El Recetario de BE:** las que ven todos. Se crean, se corrigen, se les pone foto y se dan de baja; nada se borra.
 */
import { COPY_RECETARIO as P, COPY_RECETARIO_ADMINISTRADO as C, fechaCivil, type EstadoDePropuesta, type RecetaDelRecetarioAdministrada } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Icono } from '../../../../components/icono';
import type { ImagenPendiente } from '../../../pro/recipes/cargar-la-imagen';
import { cuantasHay, useElRecetarioDeBe, usePropuestas } from '../../datos/administracion';
import { Buscar } from '../../piezas/buscar';
import { Segmento } from '../../piezas/segmento';
import { useEnLaDireccion } from '../../piezas/usar-en-la-direccion';
import { usePausa } from '../../piezas/usar-pausa';
import { elAbierto } from '../catalogo';
import { haceCuanto, ZONA, type EnLaCola } from '../cola';
import { CUALES_DE_BE, EN_RECETAS, ESTADOS_DE_LAS_PROPUESTAS, type FiltrosDeRecetas } from '../direccion';
import { useAvisar } from '../marco';
import { ListaLeida, Renglon } from '../piezas';
import { DelRecetarioAbierta, NuevaEnElRecetario } from './del-recetario';
import { PropuestaAbierta } from './propuesta';
import { enUnRenglon, SuFoto } from './una-receta';

const UN_MOMENTO = 300;
const ESTADO: Readonly<Record<FiltrosDeRecetas['estado'], EstadoDePropuesta>> = { esperan: 'PENDING', sumadas: 'ADDED', 'no-sumadas': 'REJECTED' };
const CUALES = { disponibles: 'AVAILABLE', 'de-baja': 'WITHDRAWN', todos: 'ALL' } as const;

type Mirar = Pick<ReturnType<typeof useEnLaDireccion<FiltrosDeRecetas>>, 'filtros' | 'abierto' | 'abrir' | 'filtrar' | 'cerrar'>;
const cosa = (de: Pick<EnLaCola, 'id' | 'clave' | 'titulo' | 'detalle' | 'accion' | 'cuando'>): EnLaCola => ({ tipo: 'recetas', apuro: null, retrato: null, ...de });

/** Como quedaron después de lo último que se hizo acá: una recién creada puede no estar en la hoja que se mira. */
type Conocidas = Readonly<Record<string, RecetaDelRecetarioAdministrada>>;

export function Recetas() {
  const mira = useEnLaDireccion(EN_RECETAS, useSearchParams());
  const esperan = cuantasHay(usePropuestas('PENDING'));
  const [nueva, setNueva] = useState(false);
  const [conocidas, setConocidas] = useState<Conocidas>({});
  const [pendiente, setPendiente] = useState<ImagenPendiente | null>(null);
  const avisar = useAvisar();
  const conocer = (r: RecetaDelRecetarioAdministrada) => {
    setPendiente(null);
    setConocidas((antes) => ({ ...antes, [r.recipeId]: r }));
  };
  const { ver } = mira.filtros;
  return (
    <>
      <header className="be-cabeza">
        <h1>Recetas</h1>
        <Segmento
          etiqueta="Qué se mira"
          valor={ver}
          opciones={[
            { valor: 'propuestas', texto: 'Propuestas', ...(esperan && esperan.n > 0 ? { cuantas: esperan.n, alMenos: esperan.alMenos } : {}) },
            { valor: 'de-be', texto: C.titulo },
          ]}
          alElegir={(v) => mira.filtrar((f) => ({ ...f, ver: v }))}
        />
        {ver === 'de-be' ? (
          <button type="button" className="be-boton be-admin-cabeza__accion" aria-haspopup="dialog" onClick={() => setNueva(true)}>
            <Icono nombre="mas" tamano={18} />
            {C.nueva}
          </button>
        ) : null}
      </header>
      {ver === 'propuestas' ? <LasPropuestas {...mira} /> : <ElRecetario {...mira} conocidas={conocidas} conocer={conocer} pendiente={pendiente} />}
      {nueva ? (
        <NuevaEnElRecetario
          alCerrar={() => setNueva(false)}
          alGuardar={(r, foto) => {
            setNueva(false);
            conocer(r);
            setPendiente(foto);
            avisar({ texto: `«${r.name}» ya está en el Recetario de BE.` });
            mira.abrir(`de-be.${r.recipeId}`);
          }}
        />
      ) : null}
    </>
  );
}

function LasPropuestas({ filtros, abierto, abrir, filtrar, cerrar }: Mirar) {
  const hoy = fechaCivil(new Date().toISOString(), ZONA);
  const estado = ESTADO[filtros.estado];
  const lista = usePropuestas(estado);
  const id = elAbierto('propuesta', abierto);
  return (
    <>
      <div className="be-filtros be-filtros--juntos">
        <Segmento etiqueta="Cuáles se miran" valor={filtros.estado} opciones={ESTADOS_DE_LAS_PROPUESTAS.map((e) => ({ valor: e, texto: P.filtro[ESTADO[e]] }))} alElegir={(e) => filtrar((f) => ({ ...f, estado: e }))} />
      </div>
      <ListaLeida lista={lista} que="las propuestas" vacio={<p className="be-vacio">{estado === 'PENDING' ? P.sinPropuestas : estado === 'ADDED' ? 'Todavía no se sumó ninguna.' : 'No hay ninguna sin sumar.'}</p>}>
        {(filas) => (
          <ul className="be-admin-renglones">
            {filas.map((p) => (
              <Renglon
                key={p.proposalId}
                cosa={cosa({ id: p.proposalId, clave: `propuesta.${p.proposalId}`, titulo: p.name, detalle: `${P.propuestaPor(p.proposedBy.displayName)} · ${enUnRenglon(p.recipe)}`, cuando: haceCuanto(p.decidedAt ?? p.proposedAt, hoy), accion: p.status === 'PENDING' ? 'Revisar' : 'Ver' })}
                foto={<SuFoto receta={p.recipe} />}
                abierto={p.proposalId === id}
                alAbrir={abrir}
              />
            ))}
          </ul>
        )}
      </ListaLeida>
      {id ? <PropuestaAbierta id={id} lista={lista} alSeguir={(otra) => abrir(`propuesta.${otra}`)} alCerrar={cerrar} /> : null}
    </>
  );
}

function ElRecetario({ filtros, abierto, abrir, filtrar, cerrar, conocidas, conocer, pendiente }: Mirar & { conocidas: Conocidas; conocer: (r: RecetaDelRecetarioAdministrada) => void; pendiente: ImagenPendiente | null }) {
  const [texto, setTexto] = useState('');
  const buscado = usePausa(texto.trim(), UN_MOMENTO);
  const cuales = CUALES[filtros.cuales];
  const lista = useElRecetarioDeBe(cuales, buscado);
  const id = elAbierto('de-be', abierto);
  return (
    <>
      <div className="be-filtros be-filtros--juntos">
        <Buscar etiqueta={C.buscar} ayuda="Una receta" texto={texto} alEscribir={(t) => setTexto(t.slice(0, 80))} />
        <Segmento etiqueta="Cuáles se miran" valor={filtros.cuales} opciones={CUALES_DE_BE.map((c) => ({ valor: c, texto: C.filtro[CUALES[c]] }))} alElegir={(c) => filtrar((f) => ({ ...f, cuales: c }))} />
      </div>
      <ListaLeida lista={lista} que="las recetas de BE" vacio={<p className="be-vacio">{buscado ? C.sinRecetas[cuales] : C.ningunaSinBuscar[cuales]}</p>}>
        {(filas) => (
          <ul className="be-admin-renglones">
            {filas.map((r) => (
              <Renglon
                key={r.recipeId}
                cosa={cosa({ id: r.recipeId, clave: `de-be.${r.recipeId}`, titulo: r.name, detalle: [enUnRenglon(r), r.image ? null : 'sin foto'].filter(Boolean).join(' · '), cuando: r.availability === 'WITHDRAWN' ? C.estado.WITHDRAWN : C.origen[r.source](r.seedKey), accion: 'Abrir' })}
                foto={<SuFoto receta={r} />}
                abierto={r.recipeId === id}
                alAbrir={abrir}
              />
            ))}
          </ul>
        )}
      </ListaLeida>
      {id ? <DelRecetarioAbierta key={id} id={id} lista={lista} conocida={conocidas[id]} pendiente={pendiente?.recetaId === id ? pendiente : null} alCambiar={conocer} alCerrar={cerrar} /> : null}
    </>
  );
}
