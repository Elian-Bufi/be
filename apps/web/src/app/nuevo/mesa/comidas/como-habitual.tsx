'use client';

/**
 * Guardar una comida, con todas sus opciones, entre tus habituales. Las cantidades y las notas son de esta persona: van solo si se
 * eligen. Una habitual no lleva recetas: las que haya se guardan con sus alimentos. Con un nombre que ya se usó, reemplaza a esa, y se
 * dice antes.
 */
import { nombreNormalizadoDePlantilla, notasDeLaComida, sinCantidadesDeLaComida, sinIdentificadoresDeComida, vaciarNota } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useLoQueNoSePudo } from '../../datos/guardar';
import { useGuardarUnaComida, useLasComidasHabituales } from '../../datos/habituales';
import { useSigueAca, type SesionPerdida } from '../../datos/usar-estante';
import { Campo, Casilla } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { LoQueEscribiste } from '../../piezas/lo-que-escribiste';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { LARGOS, type Comida } from './estructura';

/** «2 tazas» también es una cantidad de esta persona: sin las cantidades, tampoco va. */
const sinLoQuePesa = (c: Comida): Comida => {
  const vacia = sinCantidadesDeLaComida(c);
  return { ...vacia, options: vacia.options.map((o) => ({ ...o, items: o.items.map(({ householdMeasure: _medida, ...it }) => it) })) };
};

export function VentanaDeGuardarHabitual({
  token,
  sesionPerdida,
  comida,
  nombreDeHoy,
  conRecetas,
  alQuedar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  /** Con los alimentos de cada opción a la vista, también los de las recetas. */
  comida: Comida;
  nombreDeHoy: string;
  /** Si alguna opción era una receta. */
  conRecetas: boolean;
  alQuedar: (nombre: string) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const { lectura } = useLasComidasHabituales(token, sesionPerdida);
  const { enviando, guardar } = useGuardarUnaComida(token, sesionPerdida);
  const { falla, enDuda, anotar, ocultar } = useLoQueNoSePudo();
  const sigueAca = useSigueAca();
  const [nombre, setNombre] = useState(nombreDeHoy);
  const [conCantidades, setConCantidades] = useState(false);
  const [seLlevan, setSeLlevan] = useState<ReadonlySet<string>>(new Set());
  const n = nombre.trim();
  const notas = notasDeLaComida(comida);
  const laDeAntes = lectura.tipo === 'lista' ? (lectura.valor.find((h) => nombreNormalizadoDePlantilla(h.name) === nombreNormalizadoDePlantilla(n)) ?? null) : null;

  const alGuardar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (!n) return campo.current?.focus();
    ocultar();
    const sinLasOtras = notas.reduce((c, nota) => (seLlevan.has(nota.lugar) ? c : vaciarNota(c, nota.lugar)), comida);
    const r = await guardar(n, sinIdentificadoresDeComida(conCantidades ? sinLasOtras : sinLoQuePesa(sinLasOtras)), conCantidades, laDeAntes);
    if (!r || !sigueAca()) return;
    if ('noSePudo' in r) return anotar(r);
    alCerrar();
    alQuedar(r.quedo.name);
  };
  return (
    <Ventana
      titulo="Guardarla como habitual"
      bajada="Queda entre tus comidas, para usarla en cualquier plan. Solo la ves vos."
      enviando={enviando}
      sinGuardar={nombre !== nombreDeHoy || conCantidades || seLlevan.size > 0 || falla ? 'la comida habitual' : null}
      enDuda={enDuda}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={enviando || undefined}>
            {enviando ? 'Guardando…' : laDeAntes ? 'Reemplazarla' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void alGuardar(e)} noValidate>
        <Campo etiqueta="Nombre" valor={nombre} maximo={LARGOS.comida} referencia={campo} deshabilitado={enviando} alCambiar={setNombre} error={n ? null : 'Escribí un nombre.'} ayuda={laDeAntes ? `Ya tenés «${laDeAntes.name}»: se reemplaza por esta.` : null} />
        <Casilla marcada={conCantidades} alCambiar={setConCantidades} deshabilitada={enviando} detalle="Las cantidades son de esta persona. Sin marcar, no se copian.">
          Conservar las cantidades como referencia
        </Casilla>
        {conRecetas ? <p className="be-nota">Las recetas se guardan con sus alimentos: en la habitual dejan de ser una receta, sin su foto.</p> : null}
        {notas.length > 0 ? <LoQueEscribiste textos={notas.map((x) => ({ lugar: x.lugar, rotulo: x.rotulo, texto: x.texto, queda: null, medida: false }))} seLlevan={seLlevan} alCambiar={setSeLlevan} deshabilitado={enviando} /> : null}
        {falla ? <Falla texto={falla} /> : null}
      </form>
    </Ventana>
  );
}
