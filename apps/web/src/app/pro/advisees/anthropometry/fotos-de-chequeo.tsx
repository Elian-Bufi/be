'use client';

/**
 * DL-235 (ratificada por Dirección el 2026-12-10; RF-INF-08) · «Fotos de chequeo» en Antropometría: la entrada mínima del profesional para comparar
 * dos chequeos de la persona con `ComparadorDeFotos`, al lado del cuidado de las fotos (maqueta «Fotos de chequeo:
 * comparar»). La sección aparece solo si la persona le compartió sus fotos con el permiso propio (API-FCH-05 responde):
 * con la función apagada, sin el permiso o sin acceso, no hay sección y nada nuevo se ve.
 *
 * El informe de la revisión puede sumar el mismo comparador con `useFotosParaComparar` y poner su «Agregar al informe» en
 * `acciones`.
 */
import { COPY_FOTOS_DE_CHEQUEO } from '@be/domain';
import { ComparadorDeFotos } from '../../../../components/comparador-de-fotos';
import { Cargando } from '../../../../components/estados';
import type { FotosParaComparar } from '../../../../lib/use-fotos-para-comparar';
import { EstadoDeLecturaDelArea } from '../marco-del-area';

const C = COPY_FOTOS_DE_CHEQUEO.comparar;

/** La sección del marco: su clave en la dirección (`vista=fotos`), su texto y su ícono. */
export const SECCION_DE_FOTOS = { clave: 'fotos', texto: COPY_FOTOS_DE_CHEQUEO.titulo, icono: 'imagen', pista: 'Comparar dos chequeos de la persona, lado a lado o con una cortina.' } as const;

/** «4/12/2026»: el día de un instante, en la zona de la persona. */
const dia = (instante: string): string => new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date(instante));

export function VistaDeFotosDeChequeo({ fotos }: { fotos: FotosParaComparar }) {
  const { lectura } = fotos;
  if (lectura.tipo === 'cargando') return <Cargando />;
  if (lectura.tipo === 'error') {
    return (
      <EstadoDeLecturaDelArea r={lectura.resultado} onReintentar={fotos.volverALeer} que="las fotos de chequeo">
        {null}
      </EstadoDeLecturaDelArea>
    );
  }
  if (lectura.tipo === 'no-disponible') return <p className="comparador-de-fotos__vacio">{C.sinCompartir}</p>;
  return (
    <div className="fotos-de-chequeo-del-area">
      {lectura.chequeos.length === 0 ? (
        <p className="comparador-de-fotos__vacio">{C.sinCompartir}</p>
      ) : (
        <ComparadorDeFotos chequeos={lectura.chequeos} foto={fotos.foto} pedirFotos={fotos.pedirFotos} titulo={C.tituloCorto} />
      )}
      <aside className="cuidado-de-las-fotos" aria-label={C.cuidado}>
        <h3>{C.cuidado}</h3>
        <ul>
          {C.cuidados.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="comparador-de-fotos__vacio">{C.compartidasDesde(dia(lectura.compartidasDesde))}</p>
      </aside>
    </div>
  );
}
