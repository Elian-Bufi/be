/**
 * «Tenés un entrenamiento sin finalizar», cuando se quiso empezar otro: la app lleva uno a la vez. Dice cuál es, por qué
 * aparece y las dos salidas: seguirlo o dejarlo incompleto (que pregunta antes). Las reglas son las de siempre
 * (`useDejarIncompleto`, en `../../pantallas/entrenamiento.tsx`).
 */
import { COPY_ENTRENAMIENTO_POR_SERIE } from '@be/domain';
import { fechaCivil } from '../../formato';
import type { Ir } from '../../navegacion';
import { MOTIVO_ANTES_DE_INICIAR, useDejarIncompleto } from '../../pantallas/entrenamiento';
import type { EnCurso } from '../../sesion-en-curso';
import { TEXTOS_DE_LA_VUELTA } from '../../textos-de-la-vuelta';
import { Boton } from '../boton';
import type { AlPerderLaSesion } from '../inicio/sesion';
import { Aviso } from '../tarjeta';
import { Texto } from '../texto';

export function OtraEnCurso({ enCurso: e, token, sesionPerdida, ir, alTerminar }: { readonly enCurso: EnCurso; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir; /** Quedó incompleta: ya se puede empezar la otra. */ readonly alTerminar: () => void }) {
  const { dejando, fallo, dejarIncompleto } = useDejarIncompleto({ enCurso: e, token, sesionPerdida, alTerminar });
  return (
    <Aviso titulo={COPY_ENTRENAMIENTO_POR_SERIE.sesionSinFinalizar} texto={`${e.etiqueta}, ${fechaCivil(e.fecha)}. ${MOTIVO_ANTES_DE_INICIAR}`} icono="pausa">
      {fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {fallo}
        </Texto>
      ) : null}
      <Boton
        texto={TEXTOS_DE_LA_VUELTA.continuar}
        etiqueta={`${COPY_ENTRENAMIENTO_POR_SERIE.continuarEntrenamiento} ${e.etiqueta}`}
        tipo="principal"
        icono="empezar"
        deshabilitado={dejando}
        alTocar={() => ir({ nombre: 'sesion-de-entrenamiento', draftId: e.draftId, occurrenceId: e.occurrenceId, fecha: e.fecha, modo: 'en-vivo', etiqueta: e.etiqueta })}
      />
      <Boton texto={COPY_ENTRENAMIENTO_POR_SERIE.dejarSesionIncompleta} ocupado={dejando} alTocar={() => void dejarIncompleto()} />
    </Aviso>
  );
}
