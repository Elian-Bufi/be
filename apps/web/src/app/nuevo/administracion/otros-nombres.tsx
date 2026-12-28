'use client';

/** Los otros nombres con que se encuentra algo del catálogo: el de otro país o el inglés. Lo comparten los alimentos y los ejercicios. */
import { Icono } from '../../../components/icono';
import { Campo } from '../piezas/campo';
import { Segmento } from '../piezas/segmento';

interface OtroNombre {
  readonly clave: string;
  readonly nombre: string;
  readonly idioma: 'ES' | 'EN';
  readonly region: string;
}
interface Textos {
  readonly alternativos: string;
  readonly alternativosAyuda: string;
  readonly nombreAlternativo: string;
  readonly idioma: string;
  readonly idiomas: { readonly ES: string; readonly EN: string };
  readonly quitarAlternativo: (nombre: string) => string;
  readonly agregarAlternativo: string;
}

let cuantos = 0;
const claveNueva = (): string => `nombre-${++cuantos}`;
const TOPE = 20;

export function OtrosNombres({ textos: T, otros, alCambiar, idDe, error, espera }: { textos: Textos; otros: readonly OtroNombre[]; alCambiar: (otros: readonly OtroNombre[]) => void; idDe: (campo: string) => string; error: (campo: string) => string | null; espera: boolean }) {
  const cambiar = (clave: string, c: Partial<OtroNombre>) => alCambiar(otros.map((o) => (o.clave === clave ? { ...o, ...c } : o)));
  return (
    <fieldset className="be-admin-otros">
      <legend>
        {T.alternativos} <small>(opcional)</small>
      </legend>
      <p className="be-nota">{T.alternativosAyuda}</p>
      {otros.map((o) => (
        <div key={o.clave} className="be-admin-otro">
          <Campo id={idDe(`otro-${o.clave}`)} etiqueta={T.nombreAlternativo} valor={o.nombre} alCambiar={(nombre) => cambiar(o.clave, { nombre })} error={error(`otro-${o.clave}`)} maximo={120} deshabilitado={espera} />
          <Campo id={idDe(`region-${o.clave}`)} etiqueta="País" opcional ayuda="Como AR o ES" valor={o.region} alCambiar={(region) => cambiar(o.clave, { region: region.toUpperCase() })} error={error(`region-${o.clave}`)} maximo={2} deshabilitado={espera} />
          <Segmento
            etiqueta={T.idioma}
            valor={o.idioma}
            opciones={[
              { valor: 'ES', texto: T.idiomas.ES },
              { valor: 'EN', texto: T.idiomas.EN },
            ]}
            alElegir={(idioma) => (espera ? undefined : cambiar(o.clave, { idioma }))}
          />
          <button type="button" className="be-redondo" disabled={espera} aria-label={T.quitarAlternativo(o.nombre)} onClick={() => alCambiar(otros.filter((x) => x.clave !== o.clave))}>
            <Icono nombre="cerrar" tamano={18} />
          </button>
        </div>
      ))}
      {otros.length < TOPE ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={espera} onClick={() => alCambiar([...otros, { clave: claveNueva(), nombre: '', idioma: 'ES', region: '' }])}>
          <Icono nombre="mas" tamano={18} />
          {T.agregarAlternativo}
        </button>
      ) : null}
    </fieldset>
  );
}
