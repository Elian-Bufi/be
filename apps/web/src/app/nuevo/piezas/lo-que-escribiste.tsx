/**
 * Los textos de un plan que podrían nombrar a la persona, antes de que pasen a una plantilla: se ven de a uno, con lo que
 * queda en su lugar si no se llevan (DL-108 D-3). Solo las medidas vienen marcadas; lo demás lo elige quien la guarda.
 */
import { Casilla } from './campo';

export interface TextoDelPlan {
  /** Dónde está: sirve para elegirlo. No cambia mientras se eligen los demás. */
  readonly lugar: string;
  /** «Nombre de la sesión 1 (fase «Base»)», «Nota de Sentadilla, en «Día 1»». */
  readonly rotulo: string;
  readonly texto: string;
  /** Lo que queda en su lugar si no pasa: «Sesión A». `null`: no queda nada. */
  readonly queda: string | null;
  /** Es solo una medida: no puede nombrar a nadie, y viene marcada. */
  readonly medida: boolean;
}

export function LoQueEscribiste({ textos, seLlevan, alCambiar, deshabilitado }: { textos: readonly TextoDelPlan[]; seLlevan: ReadonlySet<string>; alCambiar: (s: ReadonlySet<string>) => void; deshabilitado: boolean }) {
  const todos = textos.every((t) => seLlevan.has(t.lugar));
  const alternar = (t: TextoDelPlan, marcado: boolean) => {
    const nuevo = new Set(seLlevan);
    if (marcado) nuevo.add(t.lugar);
    else nuevo.delete(t.lugar);
    alCambiar(nuevo);
  };
  return (
    <fieldset className="be-textos" disabled={deshabilitado}>
      <legend>Lo que escribiste vos</legend>
      <div className="be-textos__cabeza">
        <p className="be-nota">Puede nombrar a la persona o contar algo suyo: pasa solo lo marcado.{textos.some((t) => t.medida) ? ' Las medidas ya vienen marcadas.' : ''}</p>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alCambiar(todos ? new Set() : new Set(textos.map((t) => t.lugar)))}>
          {todos ? 'No llevar ninguno' : 'Llevar todos'}
        </button>
      </div>
      <ul>
        {textos.map((t) => (
          <li key={t.lugar}>
            <Casilla marcada={seLlevan.has(t.lugar)} alCambiar={(v) => alternar(t, v)} detalle={`${t.rotulo}. ${t.queda ? `Si no, queda «${t.queda}».` : 'Si no, no va.'}`}>
              {t.texto}
            </Casilla>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
