/**
 * Cambiar una respuesta desde la lista, o responder seguidas las que faltan: qué pregunta tiene abierta la hoja y cuál
 * viene después. Lo usan el repaso, la corrección, lo que cargó un profesional y «Mis hábitos».
 *
 * Si lo que se cambia abre otra pregunta («Sí» → «¿Cuál?»), esa viene enseguida: en la lista quedaría plegada entre las que
 * no se respondieron, y nadie la vería.
 */
import { camposEnOrden } from '@be/domain';
import { useState } from 'react';
import { camposQueSeVen, tieneAlgo, valorDe } from '../../formulario-v2';
import type { FormularioEnCurso } from './la-pregunta';
import { HojaDeLaPregunta } from './respuestas';

interface Abierta {
  readonly codigo: string;
  /** Las que siguen, si se están respondiendo varias. */
  readonly siguen: readonly string[];
  /** Cuál es y de cuántas. */
  readonly n: number;
  readonly de: number;
  /** Lo que tenía al abrirla, para saber si cambió. */
  readonly tenia: string;
}

export function useCambiarUna(f: FormularioEnCurso, restaurar?: { readonly texto: string; readonly sePuede: (fieldCode: string) => boolean; readonly hacer: (fieldCode: string) => void }) {
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const dice = (codigo: string) => JSON.stringify(f.borrador[codigo] ?? null);
  const abrirla = (codigo: string, siguen: readonly string[], n: number, de: number) => setAbierta({ codigo, siguen, n, de, tenia: dice(codigo) });

  /** Las que se abrieron con lo que se acaba de cambiar, sin responder. */
  const visibles = abierta && dice(abierta.codigo) !== abierta.tenia ? camposQueSeVen(f.secciones, f.solicitud, f.borrador) : null;
  const seAbrieron = visibles
    ? camposEnOrden(f.secciones)
        .filter((c) => c.showIf?.fieldCode === abierta!.codigo && visibles.has(c.fieldCode) && !tieneAlgo(valorDe(f.borrador, c)) && !abierta!.siguen.includes(c.fieldCode))
        .map((c) => c.fieldCode)
    : [];
  const siguen = [...seAbrieron, ...(abierta?.siguen ?? [])];
  return {
    abrir: (codigo: string) => abrirla(codigo, [], 1, 1),
    /** Las que faltan, una atrás de la otra. */
    abrirVarias: (codigos: readonly string[]) => (codigos[0] ? abrirla(codigos[0], codigos.slice(1), 1, codigos.length) : undefined),
    hoja: (
      <HojaDeLaPregunta
        f={f}
        codigo={abierta?.codigo ?? null}
        alCerrar={() => setAbierta(null)}
        lugar={abierta && abierta.de > 1 ? `${abierta.n} de ${abierta.de + seAbrieron.length}` : undefined}
        alSeguir={abierta && siguen[0] ? () => abrirla(siguen[0]!, siguen.slice(1), abierta.n + 1, abierta.de + seAbrieron.length) : undefined}
        restaurar={restaurar && abierta && restaurar.sePuede(abierta.codigo) ? restaurar.hacer : undefined}
        textoDeRestaurar={restaurar?.texto}
      />
    ),
  };
}
