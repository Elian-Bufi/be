/**
 * Las llaves de un profesional: una por cosa, en el orden de todo BE (sus áreas, los hábitos, lo de antes y las fotos). La usan su pantalla y «Quién ve qué» cuando hay un solo profesional
 * (una tabla de una columna no compara nada).
 *
 * La llave dice lo que la persona decidió; el renglón de abajo, lo que pasa hoy. Tocarla abre la hoja de esa cosa: nada
 * cambia con un solo toque.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Boton } from '../boton';
import { Interruptor } from '../campo';
import { Icono } from '../icono';
import { Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { caminoPara, iconoDeLaFila, type LoQueVe, type Profesional } from './quien-ve';

/** «No lo ve. Miró tu historia anterior ayer a las 9:05.»: las frases que haya, cada una con su punto. */
export const enFrases = (partes: readonly (string | null)[]): string =>
  partes
    .filter((x): x is string => !!x)
    .map((x) => (/[.!?]$/.test(x) ? x : `${x}.`))
    .join(' ');

export function Llaves({
  p,
  conSalud,
  titulo,
  alLado,
  miradaDe,
  abrir,
}: {
  readonly p: Profesional;
  readonly conSalud: boolean;
  readonly titulo: string;
  readonly alLado?: ReactNode;
  /** Cuándo miró la historia anterior que se comparte con ese vínculo, si la miró. */
  readonly miradaDe: (vinculoId: string) => string | null;
  readonly abrir: (c: LoQueVe, p: Profesional, modo?: 'dar' | 'retirar') => void;
}) {
  if (p.cosas.length === 0) return null;
  return (
    <Seccion titulo={titulo} alLado={alLado} style={estilos.grupo}>
      <View>
        {p.cosas.map((c) => (
          <View key={c.fila} style={estilos.una}>
            <Interruptor
              texto={c.titulo}
              detalle={enFrases([c.estado, c.cosa?.kind === 'PREVIOUS_HISTORY' ? miradaDe(c.cosa.relationshipId) : null, c.porQueNo])}
              prendido={c.compartido}
              deshabilitado={c.accion === null && caminoPara(c, p, conSalud) === null}
              antes={<Icono nombre={iconoDeLaFila(c.fila)} tamano={22} color={c.loVe ? 'tinta' : 'tenue'} />}
              alCambiar={() => abrir(c, p, c.accion === 'retirar' ? 'retirar' : undefined)}
            />
            {c.sumar ? <Boton texto={c.sumar} alto="chico" etiqueta={`${c.sumar}: ${c.titulo}`} alTocar={() => abrir(c, p, 'dar')} style={estilos.sumar} /> : null}
          </View>
        ))}
      </View>
    </Seccion>
  );
}

const estilos = estilosPorTema((K) => ({
  grupo: { gap: ESPACIO.minimo },
  una: { borderTopWidth: 1, borderTopColor: K.suave },
  sumar: { alignSelf: 'flex-start', marginBottom: ESPACIO.chico },
}));
