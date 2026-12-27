'use client';

/**
 * Lo mismo que la línea, escrito: un renglón por cosa, en el orden de los días. Es una tabla de verdad, con sus títulos; en un teléfono
 * cada renglón se acomoda en dos. Tocar a la persona la abre.
 */
import { Retrato } from '../../../components/retrato';
import { AREA, elDiaCivil } from '../personas/lectura';
import { IconoDelArea } from '../personas/pulso';
import { comoEsta, elDiaYSuNombre, enTramos, NOMBRE_DEL_TRAMO, type Marca, type RenglonDeLaLista } from './lectura';

export function ComoLista({ marcas, hoy, alAbrir }: { marcas: readonly Marca[]; hoy: string; alAbrir: (personaId: string) => void }) {
  return (
    <div className="be-semana-lista">
      <table>
        <caption className="visualmente-oculto">Tus días, como lista</caption>
        <thead>
          <tr>
            <th scope="col">Persona</th>
            <th scope="col">Área</th>
            <th scope="col">Qué es</th>
            <th scope="col">Día</th>
            <th scope="col">Último registro</th>
          </tr>
        </thead>
        {enTramos(marcas, hoy).map(({ tramo, renglones }) => (
          <tbody key={tramo}>
            <tr className="be-semana-lista__tramo">
              <th scope="rowgroup" colSpan={5}>
                {NOMBRE_DEL_TRAMO[tramo]}
              </th>
            </tr>
            {renglones.map((r) => (
              <Renglon key={r.clave} renglon={r} hoy={hoy} alAbrir={alAbrir} />
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function Renglon({ renglon: { persona, cosa }, hoy, alAbrir }: { renglon: RenglonDeLaLista; hoy: string; alAbrir: (personaId: string) => void }) {
  const ultimo = persona.hilos.find((h) => h.area === cosa.area)?.ultimo;
  return (
    <tr>
      <th scope="row">
        <button type="button" className="be-semana-quien" aria-haspopup="dialog" onClick={() => alAbrir(persona.identityId)}>
          <Retrato nombre={persona.nombre} identidad={persona.identityId} />
          <span>
            {persona.nombre}
            {persona.conReferencia ? <small> {persona.referencia}</small> : null}
          </span>
        </button>
      </th>
      <td className="be-semana-lista__area">
        <IconoDelArea area={cosa.area} />
        {AREA[cosa.area].nombre}
      </td>
      <td>{comoEsta(cosa)}</td>
      <td>{elDiaYSuNombre(cosa.dia, hoy)}</td>
      <td className="be-semana-lista__registro">{ultimo === undefined ? 'no se sabe' : ultimo === null ? 'todavía ninguno' : elDiaCivil(ultimo, hoy)}</td>
    </tr>
  );
}
