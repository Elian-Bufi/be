'use client';

/**
 * Las dos vistas de `/admin/recipes` (ABM del Recetario, pedido de Dirección del 2026-12-01): «Recetas», el Recetario de BE
 * con su alta, modificación y baja, y «Propuestas de los profesionales» (DL-191). La vista va en la dirección
 * (`?vista=propuestas`), así el enlace de «Lo pendiente» a las propuestas sigue llevando a ellas.
 */
import { COPY_RECETARIO, COPY_RECETARIO_ADMINISTRADO as C } from '@be/domain';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PropuestasAlRecetario } from './propuestas-al-recetario';
import { RecetarioAdministrado } from './recetario-administrado';

export type VistaDelRecetario = 'recetario' | 'propuestas';

/** La vista que pide la dirección: las propuestas solo con `?vista=propuestas`; si no, el recetario. */
export function vistaDe(valor: string | null): VistaDelRecetario {
  return valor === 'propuestas' ? 'propuestas' : 'recetario';
}

export function RecetasDeAdministracion() {
  const parametros = useSearchParams();
  const ruta = usePathname();
  const router = useRouter();
  const vista = vistaDe(parametros.get('vista'));
  return (
    <>
      <h1>{C.titulo}</h1>
      <div className="selector-de-origen" role="group" aria-label="Qué ver del Recetario de BE">
        {(['recetario', 'propuestas'] as const).map((v) => (
          <button
            key={v}
            type="button"
            className={`boton boton--compacto ${vista === v ? 'boton--primario' : 'boton--secundario'}`}
            aria-pressed={vista === v}
            onClick={() => router.replace(v === 'propuestas' ? `${ruta}?vista=propuestas` : ruta)}
            data-vista-del-recetario={v}
          >
            {C.vistas[v]}
          </button>
        ))}
      </div>
      {vista === 'propuestas' ? (
        <section aria-labelledby="propuestas-titulo">
          <h2 id="propuestas-titulo">{COPY_RECETARIO.propuestas}</h2>
          <p className="bajada">{COPY_RECETARIO.propuestasQueVe}</p>
          <PropuestasAlRecetario />
        </section>
      ) : (
        <RecetarioAdministrado />
      )}
    </>
  );
}
