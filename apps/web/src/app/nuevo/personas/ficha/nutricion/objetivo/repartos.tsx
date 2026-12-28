'use client';

/**
 * Tus repartos habituales al fijar un objetivo: poner los gramos de uno de un toque, con cómo volver a lo que había, y guardar los que se
 * acaban de escribir. Cambiarles el nombre y quitarlos está con el resto de tus habituales, en Plantillas.
 */
import type { RepartoHabitual } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useGuardarUnReparto, useLosRepartos } from '../../../../datos/habituales';
import type { DeQuien } from '../../../../datos/revisiones';
import { Campo } from '../../../../piezas/campo';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { TOPE_DEL_NOMBRE } from '../../../../plantillas/nombre';
import { conElReparto, type ObjetivoEscrito } from '../../revisiones/mesa/objetivo';
import { conLosGramosDe, elDeEseNombre, elRepartoEscrito, enGramos, esElMismoReparto, losGramosEnTexto, type Kilos, type LoQueSeEscribe } from './escribir';

const COMPACTO = 'be-boton be-boton--secundario be-boton--compacto';

export function TusRepartos({ quien, f, o, kilos, quieto, alCambiar }: { quien: Pick<DeQuien, 'token' | 'sesionPerdida'>; f: LoQueSeEscribe; /** Lo escrito, en gramos. */ o: ObjetivoEscrito; kilos: Kilos; quieto: boolean; alCambiar: (f: LoQueSeEscribe) => void }) {
  const { lectura } = useLosRepartos(quien.token, quien.sesionPerdida);
  const [guardando, setGuardando] = useState(false);
  /** Lo que había antes de tocar uno. Vale mientras no se cambie otra cosa. */
  const [puesto, setPuesto] = useState<{ readonly nombre: string; readonly antes: LoQueSeEscribe; readonly quedo: LoQueSeEscribe } | null>(null);
  const [guardado, setGuardado] = useState<string | null>(null);
  const repartos = lectura.tipo === 'lista' ? lectura.valor : [];
  const escrito = elRepartoEscrito(o);
  const sePuedeGuardar = lectura.tipo === 'lista' && escrito !== null && !repartos.some((r) => esElMismoReparto(r.distribution, escrito));
  const usar = (r: RepartoHabitual) => {
    const quedo = conLosGramosDe(f, conElReparto(f.o, r));
    setGuardado(null);
    setPuesto({ nombre: r.name, antes: f, quedo });
    alCambiar(quedo);
  };
  if (repartos.length === 0 && !sePuedeGuardar && !guardado) return null;
  const habia = puesto && puesto.quedo === f ? losGramosEnTexto(enGramos(puesto.antes, kilos)) : null;
  return (
    <div className="be-objetivo__repartos" role="group" aria-label="Tus repartos habituales">
      {repartos.map((r) => (
        <button key={r.presetId} type="button" className="be-pastilla" {...siNoEspera(quieto, () => usar(r))}>
          {r.name}
        </button>
      ))}
      {sePuedeGuardar ? (
        <button type="button" className={COMPACTO} aria-haspopup="dialog" {...siNoEspera(quieto, () => setGuardando(true))}>
          Guardar este reparto
        </button>
      ) : null}
      <p className="be-nota" role="status">
        {puesto && puesto.quedo === f ? `Van los gramos de «${puesto.nombre}».${habia ? ` Antes: ${habia}.` : ''}` : guardado ? `«${guardado}» quedó entre tus repartos habituales.` : null}
      </p>
      {puesto && puesto.quedo === f ? (
        <button
          type="button"
          className={COMPACTO}
          {...siNoEspera(quieto, () => {
            alCambiar(puesto.antes);
            setPuesto(null);
          })}
        >
          Deshacer
        </button>
      ) : null}
      {guardando && escrito ? (
        <VentanaDelReparto
          quien={quien}
          escrito={escrito}
          repartos={repartos}
          alGuardar={(nombre) => {
            setGuardando(false);
            setPuesto(null);
            setGuardado(nombre);
          }}
          alCerrar={() => setGuardando(false)}
        />
      ) : null}
    </div>
  );
}

function VentanaDelReparto({ quien, escrito, repartos, alGuardar, alCerrar }: { quien: Pick<DeQuien, 'token' | 'sesionPerdida'>; escrito: RepartoHabitual['distribution']; repartos: readonly RepartoHabitual[]; alGuardar: (nombre: string) => void; alCerrar: () => void }) {
  const id = useId();
  const { enviando, guardar } = useGuardarUnReparto(quien.token, quien.sesionPerdida);
  const [nombre, setNombre] = useState('');
  const [falta, setFalta] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly duda: boolean } | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const n = nombre.trim();
  const pisa = elDeEseNombre(repartos, n);
  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    // El formulario del objetivo no tiene nada que ver con este.
    e.stopPropagation();
    if (enviando) return;
    if (!n) {
      setFalta(true);
      return campo.current?.focus();
    }
    setError(null);
    const r = await guardar(n, escrito, pisa);
    if (!r) return;
    if ('noSePudo' in r) return setError({ texto: r.noSePudo, duda: r.enDuda ?? false });
    alGuardar(r.quedo.name);
  };
  return (
    <Ventana
      titulo="Guardar este reparto"
      bajada={`${losGramosEnTexto({ proteinas: String(escrito.protein.value), carbohidratos: String(escrito.carbohydrate.value), grasas: String(escrito.fat.value) })}. Para ponerlo de un toque en otro objetivo.`}
      ancho="chica"
      enviando={enviando}
      enDuda={error?.duda ?? false}
      sinGuardar={n ? 'el reparto' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={enviando || undefined}>
            {enviando ? 'Guardando…' : pisa ? 'Reemplazar' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void mandar(e)} noValidate>
        <Campo
          etiqueta="Nombre"
          valor={nombre}
          maximo={TOPE_DEL_NOMBRE}
          referencia={campo}
          deshabilitado={enviando}
          error={falta && !n ? 'Escribí un nombre: así lo encontrás después.' : null}
          ayuda={pisa ? `Ya tenés «${pisa.name}», y se reemplaza por este.` : 'Sin el nombre de nadie: sirve para cualquiera.'}
          alCambiar={(v) => {
            setNombre(v);
            setFalta(false);
          }}
        />
        {error ? <Falla texto={error.texto} alCerrar={() => setError(null)} /> : null}
      </form>
    </Ventana>
  );
}
