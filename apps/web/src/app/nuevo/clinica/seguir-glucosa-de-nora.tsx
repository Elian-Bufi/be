/**
 * La glucosa de Nora: lo que dice su papel, y nada más. El seguimiento día por día es de otra persona: desde acá se la abre con un botón
 * que la nombra, y de ella no se cuenta nada en esta ficha.
 */
import { HECHOS, PERSONA } from './caso';
import { ERNESTO } from './caso-seguimiento';
import { Fecha } from './comunes';

export function GlucosaDeNora({ alAbrirAlOtro }: { alAbrirAlOtro: () => void }) {
  const papel = HECHOS.findLast((h) => /glucosa/i.test(h.texto ?? ''));
  return (
    <div className="be-seguir__de-ella">
      <section aria-labelledby="seguir-glucosa-suya">
        <h2 id="seguir-glucosa-suya">La glucosa de {PERSONA.nombre}</h2>
        {papel ? (
          <>
            <blockquote>«{papel.texto}»</blockquote>
            <p className="be-nota">
              {papel.titulo}, <Fecha fecha={papel.fecha} />. El papel no trae el número.
            </p>
          </>
        ) : (
          <p>Ningún papel la nombra.</p>
        )}
        <p>En su historia no figura diabetes, y no comparte mediciones de glucosa hechas en su casa.</p>
      </section>
      <section aria-labelledby="seguir-glucosa-otra">
        <h2 id="seguir-glucosa-otra">Día por día, con sensor y por dedo</h2>
        <p>Está en la ficha de otra persona. Al abrirla cambia todo lo que ves, y arriba dice su nombre.</p>
        <button type="button" className="be-boton" onClick={alAbrirAlOtro}>
          {`Abrir a ${ERNESTO.nombre} ${ERNESTO.apellido}`}
        </button>
      </section>
    </div>
  );
}
