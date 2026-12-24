'use client';

/**
 * «Nueva plantilla» de comidas: hoy nace del plan de alguien, sin lo que podría nombrar a la persona (`desde-un-plan.ts`). Va
 * directo a ese paso: es la única forma que BE tiene de armarla.
 */
import { enumerarZonas, numero } from '@be/domain';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useGuardarUnaDeComidas, usePlanDeComidasDeHoy } from '../../datos/comidas';
import type { UnaPersona } from '../../datos/personas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Campo, Casilla } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { LoQueEscribiste } from '../../piezas/lo-que-escribiste';
import { ElegirPersona } from '../../piezas/personas';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { FALTA_EL_NOMBRE, TOPE_DEL_NOMBRE } from '../nombre';
import { estructuraParaLaPlantilla, recetasDelPlan, textosDelPlanDeComidas } from './desde-un-plan';
import { leerPlanDeComidas, renglonDeComidas } from './lectura';

const NINGUNO: ReadonlySet<string> = new Set();

export function VentanaDeUnaDeComidas({ token, identidadId, sesionPerdida, alCerrar }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; alCerrar: () => void }) {
  const id = useId();
  const [persona, setPersona] = useState<UnaPersona | null>(null);
  const [nombre, setNombre] = useState('');
  const [seLlevan, setSeLlevan] = useState(NINGUNO);
  const [conCantidades, setConCantidades] = useState(false);
  const [falta, setFalta] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const { lectura, releer } = usePlanDeComidasDeHoy(token, persona?.id ?? null, sesionPerdida);
  const { guardando, error, guardar } = useGuardarUnaDeComidas(token, sesionPerdida);
  const vigente = lectura.tipo === 'lista' ? lectura.valor.vigente : null;
  const textos = useMemo(() => (vigente ? textosDelPlanDeComidas(vigente.plan) : []), [vigente]);
  const recetas = useMemo(() => (vigente ? recetasDelPlan(vigente.plan) : []), [vigente]);
  const renglon = useMemo(() => (vigente ? renglonDeComidas(leerPlanDeComidas(vigente.plan, vigente.estimacion)) : ''), [vigente]);

  const alGuardar = (e: FormEvent) => {
    e.preventDefault();
    if (!vigente) return;
    const n = nombre.trim();
    if (!n) {
      setFalta(true);
      return campo.current?.focus();
    }
    void guardar(
      { name: n, description: null, structure: estructuraParaLaPlantilla(vigente.plan, seLlevan), copyQuantities: conCantidades, origin: { planVersionId: vigente.plan.planId } },
      `«${n}» ya está entre las tuyas. En el plan de esa persona no cambió nada.`,
    );
  };

  return (
    <Ventana
      titulo="Nueva plantilla de comidas"
      bajada="Se guarda desde el plan de alguien. En su plan no cambia nada."
      enviando={guardando}
      sinGuardar={nombre.trim() !== '' || seLlevan.size > 0 || conCantidades ? 'la plantilla nueva' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined} disabled={!vigente}>
            {guardando ? 'Guardando…' : 'Guardar la plantilla'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={alGuardar} noValidate>
        <ElegirPersona
          token={token}
          identidadId={identidadId}
          sesionPerdida={sesionPerdida}
          area="NUTRICION"
          etiqueta="Del plan de quién"
          elegida={persona}
          deshabilitado={guardando}
          alElegir={(p) => {
            // Lo que se eligió llevar era del plan de la otra persona.
            setPersona(p);
            setSeLlevan(NINGUNO);
            setConCantidades(false);
          }}
        />
        {persona && lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'su plan')} reintentar={releer} /> : null}
        {persona && lectura.tipo === 'cargando' ? (
          <p className="be-nota" role="status">
            Leyendo su plan…
          </p>
        ) : null}
        {persona && lectura.tipo === 'lista' && !vigente ? (
          <p className="be-aparte">
            <span>
              <strong>Todavía no tiene un plan activo.</strong> Elegí a otra persona.
            </span>
          </p>
        ) : null}
        {vigente ? (
          <>
            <Campo
              etiqueta="Cómo se va a llamar"
              valor={nombre}
              maximo={TOPE_DEL_NOMBRE}
              referencia={campo}
              deshabilitado={guardando}
              error={falta && !nombre.trim() ? FALTA_EL_NOMBRE : null}
              ayuda={`Pasan sus comidas, las opciones y los alimentos: ${renglon.charAt(0).toLowerCase()}${renglon.slice(1)}.`}
              alCambiar={(v) => {
                setNombre(v);
                setFalta(false);
              }}
            />
            {recetas.length > 0 ? <PasanSueltas recetas={recetas} /> : null}
            <Casilla marcada={conCantidades} alCambiar={setConCantidades} deshabilitada={guardando} detalle="Las de su plan, para tenerlas a mano y ver cuánto da un día. Sin marcar no se copian: las cantidades son de cada persona.">
              Conservar las cantidades como referencia
            </Casilla>
            {textos.length > 0 ? <LoQueEscribiste textos={textos} seLlevan={seLlevan} alCambiar={setSeLlevan} deshabilitado={guardando} /> : null}
          </>
        ) : null}
        {error ? <Falla texto={error} /> : null}
      </form>
    </Ventana>
  );
}

/** En una plantilla todavía no se guarda una receta (DL-119, DL-132): se dice antes de guardarla, y cuáles son. */
function PasanSueltas({ recetas }: { recetas: readonly string[] }) {
  const mas = recetas.length - 3;
  return (
    <p className="be-aparte">
      <span>
        {recetas.length === 1 ? (
          <>
            <strong>«{recetas[0]}» es una receta.</strong> Pasa con sus alimentos, sin la receta ni su foto.
          </>
        ) : (
          <>
            <strong>Lleva {numero(recetas.length)} recetas.</strong> Pasan con sus alimentos, sin la receta ni su foto: {enumerarZonas([...recetas.slice(0, mas > 0 ? 3 : undefined).map((r) => `«${r}»`), ...(mas > 0 ? [`${numero(mas)} más`] : [])])}.
          </>
        )}
      </span>
    </p>
  );
}
