/**
 * DL-259 · «Para evitar», en el editor de comidas: qué declaró la persona, qué alimentos del plan coinciden y la marca al
 * lado de cada alimento (en la fila, en el buscador y en las recetas). Ámbar, con ícono y texto: es una advertencia, no
 * bloquea. No se dice nunca que un alimento sea apto.
 */
import { avisosDelAlimento, COPY_LO_QUE_EVITA as C, nombreDeLaFamilia, resumenDeAvisos, type AvisoDelAlimento, type GrupoDeAlimento, type LoQueEvita } from '@be/domain';
import { createContext, useContext } from 'react';
import { Aviso } from '../../../../components/formulario';
import { Icono } from '../../../../components/icono';
import type { AvisoDelPlan, LecturaDeLoQueEvita } from './avisos-del-plan';

/** Lo que evita la persona del editor abierto. Fuera de un plan (una plantilla), nadie: sin avisos. */
export const ContextoDeLoQueEvita = createContext<readonly LoQueEvita[]>([]);

export function MarcaParaEvitar({ avisos }: { avisos: readonly AvisoDelAlimento[] }) {
  if (avisos.length === 0) return null;
  return (
    <span className="marca-para-evitar" data-para-evitar={avisos[0]!.grado}>
      <Icono nombre="aviso" tamano={15} />
      {C.enLaFila(avisos)}
    </span>
  );
}

export function MarcaDelAlimento({ nombre, grupo }: { nombre: string; grupo: GrupoDeAlimento | null }) {
  const evita = useContext(ContextoDeLoQueEvita);
  return evita.length === 0 ? null : <MarcaParaEvitar avisos={avisosDelAlimento({ name: nombre, group: grupo }, evita)} />;
}

/** En una receta para elegir: qué ingredientes coinciden, por su nombre. */
export function MarcaDeLaReceta({ ingredientes }: { ingredientes: readonly string[] }) {
  const evita = useContext(ContextoDeLoQueEvita);
  const coinciden = evita.length === 0 ? [] : ingredientes.flatMap((name) => {
    const avisos = avisosDelAlimento({ name }, evita);
    return avisos.length > 0 ? [{ name, avisos }] : [];
  });
  if (coinciden.length === 0) return null;
  return (
    <ul className="marcas-de-la-receta" data-receta-para-evitar>
      {coinciden.map((x) => (
        <li key={x.name}>
          {x.name} <MarcaParaEvitar avisos={x.avisos} />
        </li>
      ))}
    </ul>
  );
}

const enPalabras = (e: LoQueEvita): string => [`${C.motivo[e.motivo]}${e.familias.length > 0 ? `: ${e.familias.map(nombreDeLaFamilia).join(', ')}` : ''}`, e.enSusPalabras ? `«${e.enSusPalabras}»` : ''].filter(Boolean).join(' · ');

export function ParaEvitar({ lectura, avisos, alIr, onReintentar }: { lectura: LecturaDeLoQueEvita; avisos: readonly AvisoDelPlan[]; alIr: (path: string) => void; onReintentar?: () => void }) {
  if (lectura.estado === 'leyendo') return null;
  if (lectura.estado === 'falla') {
    return (
      <Aviso tipo="error">
        <p data-para-evitar-sin-leer>{C.noSeLeyo}</p>
        {onReintentar ? (
          <button type="button" className="boton boton--secundario" onClick={onReintentar}>
            {C.reintentar}
          </button>
        ) : null}
      </Aviso>
    );
  }
  // Si respondió una sola de las dos preguntas, se dice cuál falta.
  const falta = lectura.evita === null ? '' : lectura.faltan.map((m) => ` ${C.faltaResponder[m]}`).join('');
  if (lectura.evita === null || lectura.evita.length === 0) return <p className="nota" data-para-evitar-vacio>{lectura.evita === null ? C.sinResponder : `${C.nada(lectura.faltan)}${falta}`}</p>;
  return (
    <section className="para-evitar" aria-label={C.titulo} data-para-evitar-del-plan>
      <Icono nombre="aviso" tamano={20} />
      <div className="para-evitar__cuerpo">
        <ul className="para-evitar__que">
          {lectura.evita.map((e) => (
            <li key={enPalabras(e)}>
              <strong>{enPalabras(e)}</strong>
              {e.sinGrupo ? <span> {e.enSusPalabras ? C.sinGrupo : C.sinDetalle}</span> : null}
            </li>
          ))}
        </ul>
        <p>
          {C.enElPlan(resumenDeAvisos(avisos.map((a) => a.avisos)))} <span className="para-evitar__alcance">{C.alcance}{falta}</span>
        </p>
        {avisos.length > 0 ? (
          <details>
            <summary>{C.verCuales(avisos.length)}</summary>
            <ul className="para-evitar__alimentos">
              {avisos.map((a) => (
                <li key={a.nombre}>
                  <span className="para-evitar__alimento">
                    <strong>{a.nombre}</strong> <MarcaParaEvitar avisos={a.avisos} />
                  </span>
                  <span className="para-evitar__lugares">
                    {a.lugares.map((l) => (
                      <button key={l.path} type="button" className="boton boton--discreto boton--con-flecha" data-navega aria-label={`${C.irA(a.nombre)}: ${l.donde}`} onClick={() => alIr(l.path)}>
                        {l.donde}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </section>
  );
}
