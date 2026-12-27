'use client';

/** La versión en preparación, de comidas o de entrenamiento: seguir armándola en la mesa o descartarla. */
import { COPY_DESCARTAR_LA_VERSION as D } from '@be/domain';
import { useState } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { api } from '../../../../../lib/api';
import { diaSinElAnioEnCurso } from '../../../../../lib/formato';
import { esIncierto, useClaveDeIntento } from '../../../../../lib/intento';
import { cuadroDelDescarte, resultadoDelDescarte, textoDelDescarteQueNoSeHizo } from '../../../../pro/advisees/descartar-el-borrador';
import { olvidarLosPlanesDeComidas } from '../../../datos/comidas';
import { olvidarLosPlanes } from '../../../datos/personas';
import { hrefDeLaMesa, type Mesa } from '../../../mesa/rutas';
import { Falla } from '../../../piezas/falla';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { useFicha } from '../usar-ficha';
import type { ComoEstan, EnPreparacion } from './estado';

export type AreaDelPlan = 'nutricion' | 'entrenamiento';
type Descartar = typeof api.descartarBorradorDePlanNutricional | typeof api.descartarBorradorDePlanDeEntrenamiento;
const DE_CADA_AREA: Readonly<Record<AreaDelPlan, { readonly mesa: Mesa; readonly descartar: Descartar; readonly olvidar: () => void }>> = {
  nutricion: { mesa: 'comidas', descartar: (...que) => api.descartarBorradorDePlanNutricional(...que), olvidar: olvidarLosPlanesDeComidas },
  entrenamiento: { mesa: 'entrenamiento', descartar: (...que) => api.descartarBorradorDePlanDeEntrenamiento(...que), olvidar: olvidarLosPlanes },
};

export function LaQueSePrepara({ area, estan, alCambiar }: { area: AreaDelPlan; estan: ComoEstan; alCambiar: () => void }) {
  const { id, nombre, avisar } = useFicha();
  const [descartando, setDescartando] = useState(false);
  const suya = estan.enPreparacion!;
  const cerrar = () => {
    setDescartando(false);
    alCambiar();
  };
  return (
    <div className="be-plan__prepara">
      <p>
        <strong>Versión {suya.numero}, en preparación.</strong> {nombre} no la ve hasta que la actives.
      </p>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setDescartando(true)}>
        Descartarla
      </button>
      <Enlace href={hrefDeLaMesa(DE_CADA_AREA[area].mesa, id, suya.planId)} className="be-boton be-boton--compacto">
        Seguir armándola
      </Enlace>
      {descartando ? (
        <VentanaDeDescartar
          area={area}
          enPreparacion={suya}
          vigente={estan.vigente}
          alCerrar={cerrar}
          alDescartar={(texto) => {
            avisar({ texto });
            cerrar();
          }}
        />
      ) : null}
    </div>
  );
}

/** Descartar no se deshace: se pregunta, diciendo qué se borra y qué no cambia. */
function VentanaDeDescartar({ area, enPreparacion, vigente, alDescartar, alCerrar }: { area: AreaDelPlan; enPreparacion: EnPreparacion; vigente: ComoEstan['vigente']; alDescartar: (texto: string) => void; alCerrar: () => void }) {
  const { token, sesionPerdida, nombre } = useFicha();
  const intento = useClaveDeIntento();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly duda: boolean } | null>(null);
  const cuadro = cuadroDelDescarte({ numero: enPreparacion.numero, vigente: vigente && { numero: vigente.numero, desde: diaSinElAnioEnCurso(vigente.activadaEl) }, sinGuardar: false, persona: nombre });
  const descartar = async () => {
    setEnviando(true);
    setError(null);
    const r = await DE_CADA_AREA[area].descartar(token, enPreparacion.planId, enPreparacion.version, intento.actual(enPreparacion.planId));
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    setEnviando(false);
    const texto = textoDelDescarteQueNoSeHizo(resultadoDelDescarte(r));
    if (texto) return setError({ texto, duda: esIncierto(r) });
    DE_CADA_AREA[area].olvidar();
    alDescartar(D.descartada(vigente?.numero ?? null));
  };
  return (
    <Ventana
      titulo={cuadro.titulo}
      ancho="chica"
      enviando={enviando}
      alCerrar={() => {
        // Con la duda, o si cambió en otra pestaña, lo leído ya no vale.
        if (error) DE_CADA_AREA[area].olvidar();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(enviando, () => void descartar())}>
            {enviando ? D.descartando : error?.duda ? 'Volver a intentar' : cuadro.confirmar}
          </button>
        </>
      }
    >
      {/* La lista de versiones no dice si se copió o se empezó en blanco: «salió de la versión 3» podía no ser cierto. */}
      {[vigente ? 'Se borra lo que armaste en esta versión.' : cuadro.parrafos[0], ...cuadro.parrafos.slice(1)].map((p) => (
        <p key={p}>{p}</p>
      ))}
      <p>
        <strong>{D.noSeDeshace}</strong> {D.paraConservar}
      </p>
      {error ? <Falla texto={error.texto} /> : null}
    </Ventana>
  );
}
