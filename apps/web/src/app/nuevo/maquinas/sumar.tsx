'use client';

/**
 * Sumar máquinas: se marcan en el catálogo todas las que hay en el salón y se crean juntas, cada una con el nombre de su ejercicio. El
 * lugar, otro nombre u otros ejercicios se completan después, en cada una.
 */
import { TOPES_DE_LAS_MAQUINAS, type EjercicioEncontrado, type Gimnasio, type Maquina } from '@be/domain';
import { useMemo, useRef, useState } from 'react';
import { useLoQueNoSePudo } from '../datos/guardar';
import { useCambiarGimnasios } from '../datos/maquinas';
import type { SesionPerdida } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { Segmento } from '../piezas/segmento';
import { Cancelar, Ventana } from '../piezas/ventana';
import { CatalogoParaMarcar } from '../plantillas/habituales/agregar';
import { comoMaquinas, cuantasMaquinas, esDeMaquina, sePuedePoner } from './lectura';

type Cuales = 'maquinas' | 'todos';
const CUALES: readonly { readonly valor: Cuales; readonly texto: string }[] = [
  { valor: 'maquinas', texto: 'Máquinas y poleas' },
  { valor: 'todos', texto: 'Todo el catálogo' },
];
const OFRECE: Readonly<Record<Cuales, (e: EjercicioEncontrado) => boolean>> = { maquinas: (e) => sePuedePoner(e) && esDeMaquina(e), todos: sePuedePoner };

export function SumarMaquinas({ token, sesionPerdida, gimnasio, lugar, alCerrar, alQuedar }: { token: string; sesionPerdida: SesionPerdida; gimnasio: Gimnasio; /** Cuántas más entran en el gimnasio. */ lugar: number; alCerrar: (enDuda: boolean) => void; alQuedar: (sumadas: readonly Maquina[]) => void }) {
  const campo = useRef<HTMLInputElement>(null);
  const [cuales, setCuales] = useState<Cuales>('maquinas');
  const [elegidos, setElegidos] = useState<readonly EjercicioEncontrado[]>([]);
  const marcadas = useMemo(() => new Set(elegidos.map((e) => e.exerciseId)), [elegidos]);
  const { guardando, sumar } = useCambiarGimnasios(token, sesionPerdida);
  const { falla, enDuda, anotar, decir, ocultar, aclarar } = useLoQueNoSePudo();
  const tope = Math.min(TOPES_DE_LAS_MAQUINAS.deUnaVez, lugar);

  const tocar = (e: EjercicioEncontrado) => {
    // Con la duda en pie se reintenta lo mismo: con otras sería otra tanda.
    if (guardando || enDuda) return;
    if (marcadas.has(e.exerciseId)) return setElegidos(elegidos.filter((x) => x.exerciseId !== e.exerciseId));
    if (elegidos.length >= tope) return decir(lugar < TOPES_DE_LAS_MAQUINAS.deUnaVez ? `En este gimnasio entran ${cuantasMaquinas(lugar)} más.` : `De una vez se suman hasta ${tope}. Guardá estas y seguí con las demás.`);
    ocultar();
    setElegidos([...elegidos, e]);
  };
  const guardar = async () => {
    if (guardando || elegidos.length === 0) return;
    ocultar();
    const r = await sumar(gimnasio.gymId, comoMaquinas(elegidos));
    if (!r) return;
    if ('noSePudo' in r) return anotar(r);
    aclarar();
    alQuedar(r);
  };

  return (
    <Ventana
      titulo="Sumar máquinas"
      bajada="Marcá las que hay en el salón. Cada una queda con su código; el número y otros ejercicios se le ponen después."
      ancho="grande"
      enviando={guardando}
      sinGuardar={elegidos.length > 0 ? 'lo que marcaste' : null}
      enDuda={enDuda}
      enfocar={campo}
      alCerrar={() => alCerrar(enDuda)}
      pie={
        <>
          <p className="be-nota be-ventana__estado" role="status">
            {elegidos.length > 0 ? `Marcaste ${elegidos.length}` : ''}
          </p>
          <Cancelar />
          <button type="button" className="be-boton" aria-disabled={guardando || elegidos.length === 0 || undefined} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : enDuda ? 'Reintentar' : elegidos.length > 0 ? `Sumar ${cuantasMaquinas(elegidos.length)}` : 'Sumar'}
          </button>
        </>
      }
    >
      <Segmento etiqueta="Qué se ofrece" valor={cuales} opciones={CUALES} alElegir={setCuales} />
      <CatalogoParaMarcar token={token} sesionPerdida={sesionPerdida} campo={campo} marcadas={marcadas} alTocar={tocar} cuales={OFRECE[cuales]} falla={falla ? <Falla texto={falla} alCerrar={ocultar} /> : null} />
    </Ventana>
  );
}
