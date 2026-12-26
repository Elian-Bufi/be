'use client';

/**
 * Qué preguntas van. Vienen todas las que trae el formulario: acá se sacan las que ya se saben o no hacen falta, y se dice cuáles tiene
 * que responder sí o sí. Lo plegado no cambia lo que se pide.
 */
import type { SeccionDePlantillaV2 } from '@be/domain';
import { useMemo, useState } from 'react';
import { condicionEnPalabras, noVienePedida, respondeConV2 } from '../../../../pro/advisees/forms/formulario-de-inicio';
import { cuentaDeLaParte, preguntasQueCoinciden, resultadoDeLaBusqueda } from '../../../../pro/advisees/forms/partes-del-pedido';
import { Buscar } from '../../../piezas/buscar';
import { Casilla } from '../../../piezas/campo';
import { Plegable } from '../contexto/piezas';
import { alternarObligatoria, alternarPregunta, marcarVarias, type LasPreguntas } from './pedido';

export function QuePreguntas({ secciones, marcadas, alCambiar }: { secciones: readonly SeccionDePlantillaV2[]; marcadas: LasPreguntas; alCambiar: (m: LasPreguntas) => void }) {
  const [buscado, setBuscado] = useState('');
  const todas = useMemo(() => secciones.flatMap((s) => s.fields), [secciones]);
  const encontradas = useMemo(() => preguntasQueCoinciden(secciones, buscado), [secciones, buscado]);
  const cuantas = encontradas?.flat().length ?? 0;
  return (
    <div className="be-pedir__preguntas">
      <p className="be-nota">Las obligatorias no pueden quedar vacías si responde. El formulario entero sí lo puede dejar sin responder.</p>
      <Buscar etiqueta="Buscar una pregunta" ayuda="Buscar una pregunta" texto={buscado} alEscribir={setBuscado} />
      <p className="be-nota" role="status">
        {encontradas ? resultadoDeLaBusqueda(cuantas, buscado) : ''}
      </p>
      {secciones.map((s, i) => {
        const suyas = encontradas ? (encontradas[i] ?? []) : s.fields;
        if (suyas.length === 0) return null;
        const cuenta = cuentaDeLaParte(s.fields, marcadas.pedidas, marcadas.obligatorias);
        const estan = suyas.every((c) => marcadas.pedidas.includes(c.fieldCode));
        // Lo que la plantilla no trae pedido se dice con la parte plegada: si no, nadie se entera de que está.
        const aparte = s.fields.filter((c) => noVienePedida(c) && !marcadas.pedidas.includes(c.fieldCode)).length;
        return (
          <Plegable
            key={s.sectionCode}
            titulo={s.title}
            nota={[`${cuenta.pedidas} de ${cuenta.total}`, cuenta.obligatorias > 0 ? `${cuenta.obligatorias} ${cuenta.obligatorias === 1 ? 'obligatoria' : 'obligatorias'}` : null, aparte > 0 ? `${aparte} que no viene pedida` : null].filter(Boolean).join(' · ')}
            {...(encontradas ? { abierto: true } : {})}
          >
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alCambiar(marcarVarias(marcadas, suyas.map((c) => c.fieldCode), !estan))}>
              {estan ? 'No pedir ninguna' : 'Pedirlas todas'}
              <span className="visualmente-oculto"> de «{s.title}»</span>
            </button>
            <ul>
              {suyas.map((c) => {
                const pedida = marcadas.pedidas.includes(c.fieldCode);
                const obligatoria = marcadas.obligatorias.includes(c.fieldCode);
                return (
                  <li key={c.fieldCode}>
                    <Casilla marcada={pedida} alCambiar={() => alCambiar(alternarPregunta(marcadas, c.fieldCode))} detalle={[respondeConV2(c), condicionEnPalabras(c, todas)].filter(Boolean).join(' · ')}>
                      {c.label}
                    </Casilla>
                    <button type="button" className="be-pastilla" aria-pressed={obligatoria} onClick={() => alCambiar(alternarObligatoria(marcadas, c.fieldCode))}>
                      Obligatoria
                      <span className="visualmente-oculto">: {c.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Plegable>
        );
      })}
    </div>
  );
}
