'use client';

/** Lo que varios profesionales cargaron con un nombre parecido: qué puso cada uno, y sumar uno solo para todos. */
import { COPY_REVISION_DE_ALIMENTOS as R, type GrupoDeParecidos } from '@be/domain';
import { useState } from 'react';
import { enUnaFrase } from '../../alimentos/lectura';
import type { UnaLista } from '../../datos/administracion';
import { NoEsta } from '../../piezas/no-esta';
import { Ventana } from '../../piezas/ventana';
import { entreCuanto } from '../catalogo';
import { useAvisar } from '../marco';
import { ALIMENTOS } from '../secciones';
import { useElUltimo } from '../usar-mandar';
import { decididoEnPalabras } from './cargado';
import { SumarParaTodos } from './escribir';

/** Las que manda BE de cada grupo, como mucho. */
const TOPE_DE_CARGAS = 50;

export function ParecidosAbiertos({ clave, lista, alSumar, alCerrar }: { clave: string; lista: UnaLista<GrupoDeParecidos>; alSumar: (catalogItemId: string) => void; alCerrar: () => void }) {
  const { lectura } = lista;
  const avisar = useAvisar();
  const [sumando, setSumando] = useState(false);
  const g = useElUltimo(clave, lectura.tipo === 'lista' ? lectura.valor.filas.find((x) => x.key === clave) : undefined);
  if (!g) return lectura.tipo === 'lista' ? <NoEsta que="ese grupo" puedeSer="que ya no haya ninguno con ese nombre" todos={`${ALIMENTOS}?ver=parecidos`} reintentar={null} alCerrar={alCerrar} /> : null;
  const nombre = g.names[0] ?? g.key;
  const separados = entreCuanto(g);
  return (
    <>
      <Ventana
        titulo={nombre}
        bajada={`${g.professionals === 1 ? 'Lo cargó 1 profesional' : `Lo cargaron ${g.professionals} profesionales`} · ${R.cargas(g.loads.length)}`}
        ancho="cajon"
        queMuestra={clave}
        enLaDireccion
        alCerrar={alCerrar}
        pie={
          <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setSumando(true)}>
            Sumarlo para todos
          </button>
        }
      >
        {separados ? <p className="be-aparte">{separados}</p> : null}
        {g.loads.length >= TOPE_DE_CARGAS ? <p className="be-nota">Se ven {TOPE_DE_CARGAS} cargas de este grupo: puede haber más.</p> : null}
        <ul className="be-admin-cargas">
          {g.loads.map((a) => (
            <li key={a.catalogItemId}>
              <strong>{a.name}</strong>
              <span>{enUnaFrase(a.composition)}</span>
              <small>
                {R.cargadoPor(a.loadedBy.displayName)} · {decididoEnPalabras(a.review.state)}
              </small>
            </li>
          ))}
        </ul>
      </Ventana>
      {sumando ? (
        <SumarParaTodos
          grupo={g}
          alCerrar={() => setSumando(false)}
          alSumar={(nuevo) => {
            setSumando(false);
            avisar({ texto: R.sumado(nuevo.name, nuevo.equivalentsMarked) });
            alSumar(nuevo.catalogItemId);
          }}
        />
      ) : null}
    </>
  );
}
