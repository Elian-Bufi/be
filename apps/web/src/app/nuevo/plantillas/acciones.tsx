'use client';

/**
 * Lo que se puede hacer con una plantilla abierta.
 * - **Con una tuya:** usarla con alguien, editarla y, en «Más», cambiarle el nombre, crear otra desde ella, ver sus versiones
 *   y retirarla. Una retirada no se borra: se vuelve a poner en uso.
 * - **Con una de BE:** usarla con alguien o hacer tu copia. La de BE no se cambia.
 *
 * Retirar no pregunta antes: se hace, lo dice y se puede deshacer ahí mismo.
 */
import { COPY_PLANTILLAS, COPY_PLANTILLAS_DE_BE, type PlantillaDeBeApi, type PlantillaDeEntrenamiento } from '@be/domain';
import { useState } from 'react';
import { Icono } from '../../../components/icono';
import { MenuDeAcciones } from '../../../components/menu-de-acciones';
import { api } from '../../../lib/api';
import { mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { cambiosDe, useAbrirElEditor, useCambiarla, usePreparaciones } from '../datos/las-tuyas';
import type { SesionPerdida } from '../datos/usar-estante';
import { nacioDeUnaTuya } from '../mesa/entrenamiento/al-nacer';
import type { AvisoDeLaPagina } from '../piezas/aviso';
import { siNoEspera } from '../piezas/si-no-espera';
import { SU_PLAN_CAMBIO, type CrearElBorrador } from '../piezas/usarla';
import { VentanaDeCopia } from './copia';
import type { PlantillaLeida } from './lectura';
import { VentanaDeNombre } from './nombre';
import { VentanaDeUsar } from './usar';
import { VentanaDeVersiones } from './versiones';

/** Lo que las acciones le dicen a la página que las muestra. */
export interface DeLaPagina {
  readonly avisar: (aviso: AvisoDeLaPagina) => void;
  readonly fallar: (texto: string | null) => void;
}
interface Cuenta {
  readonly token: string;
  readonly identidadId: string;
  readonly sesionPerdida: SesionPerdida;
  readonly leida: PlantillaLeida;
}

const vaEnPorcentaje = (p: PlantillaLeida): boolean => p.semanas.some((s) => s.sesiones.some((x) => x.ejercicios.some((e) => e.porcentajeDelMaximo !== null)));
const DESDE_SU_1RM = 'Los kilos salen del 1RM de la persona. Donde no lo tengas, quedan para completar.';
const tieneSesiones = (p: PlantillaLeida): boolean => p.semanas.some((s) => s.sesiones.length > 0);

// ─── Una tuya ─────────────────────────────────────────────────────────────────────────────────

export function AccionesDeUnaPropia({ plantilla, leida, pagina, ...cuenta }: Cuenta & { plantilla: PlantillaDeEntrenamiento; pagina: DeLaPagina }) {
  const { token, sesionPerdida } = cuenta;
  const { avisar, fallar } = pagina;
  const preparaciones = usePreparaciones(token, sesionPerdida);
  const editor = useAbrirElEditor(token, sesionPerdida);
  const { cambiando, cambiar } = useCambiarla(token, sesionPerdida);
  const intento = useClaveDeIntento();
  const [ventana, setVentana] = useState<'nombre' | 'versiones' | 'usar' | null>(null);
  const cerrar = () => setVentana(null);
  const retirada = plantilla.state === 'ARCHIVED';
  const crearOtra = () => {
    fallar(null);
    void editor.nueva(plantilla.versionId, fallar);
  };
  const editar = () => {
    fallar(null);
    void editor.editar(plantilla.templateId, fallar);
  };

  const ponerla = async (p: PlantillaDeEntrenamiento, state: PlantillaDeEntrenamiento['state'], alQuedar: (p: PlantillaDeEntrenamiento) => AvisoDeLaPagina) => {
    fallar(null);
    const r = await cambiar(p, { state });
    if (!r) return;
    if ('noSePudo' in r) return fallar(r.noSePudo);
    avisar(alQuedar(r.quedo));
  };
  const usarlaDeNuevo = (p: PlantillaDeEntrenamiento) => ponerla(p, 'ACTIVE', () => ({ texto: 'Está en uso de nuevo.' }));
  const retirarla = () =>
    ponerla(plantilla, 'ARCHIVED', (quedo) => ({
      texto: 'La retiraste. Los planes que salieron de ella no cambian.',
      accion: { texto: 'Deshacer', alTocar: () => void usarlaDeNuevo(quedo) },
    }));

  const crear: CrearElBorrador = async (personaId, objectiveVersionId) => {
    const que = { objectiveVersionId, fromTemplateVersionId: plantilla.versionId };
    const r = await api.crearPlanDeEntrenamiento(token, personaId, que, intento.actual(`${personaId}|${JSON.stringify(que)}`));
    intento.registrar(r);
    if (sesionPerdida(r)) return { tipo: 'sesion-perdida' };
    if (r.ok) {
      nacioDeUnaTuya(r.datos.data.planId);
      return { tipo: 'listo', aviso: COPY_PLANTILLAS.aplicada };
    }
    if (r.tipo === 'API' && r.codigo === 'TEMPLATE_ARCHIVED') return { tipo: 'falla', texto: 'La retiraste: volvé a ponerla en uso para usarla con alguien.' };
    if (r.tipo === 'API' && (r.codigo === 'RESOURCE_CONFLICT' || r.codigo === 'OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE')) return { tipo: 'cambio', siNo: SU_PLAN_CAMBIO };
    return { tipo: 'falla', texto: mensajeDeFallo(r) };
  };

  return (
    <>
      <MenuDeAcciones
        rotulo="lo que se puede hacer con esta plantilla"
        texto="Más"
        acciones={[
          { clave: 'nombre', texto: 'Cambiar el nombre', icono: <Icono nombre="texto" tamano={18} />, detalle: 'Y la descripción', alElegir: () => setVentana('nombre') },
          { clave: 'otra', texto: 'Crear otra desde esta', icono: <Icono nombre="duplicar" tamano={18} />, detalle: 'Se abre una copia; esta no se toca', alElegir: crearOtra },
          { clave: 'versiones', texto: 'Versiones', icono: <Icono nombre="linea-de-tiempo" tamano={18} />, detalle: 'Todas las que guardaste', alElegir: () => setVentana('versiones') },
          ...(retirada ? [] : [{ clave: 'retirar', texto: 'Retirar', icono: <Icono nombre="oculto" tamano={18} />, detalle: 'Deja de ofrecerse; no se borra', alElegir: () => void retirarla() }]),
        ]}
      />
      {retirada ? null : (
        <button type="button" className="be-boton be-boton--secundario" {...siNoEspera(editor.abriendo || cambiando, editar)}>
          {editor.abriendo ? 'Abriendo…' : cambiosDe(preparaciones, plantilla.templateId) ? 'Retomar los cambios' : 'Editar'}
        </button>
      )}
      {/* Es siempre el mismo botón: al volver a ponerla en uso, el foco queda en él. */}
      <button type="button" className="be-boton" disabled={!retirada && !tieneSesiones(leida)} {...siNoEspera(cambiando, () => (retirada ? void usarlaDeNuevo(plantilla) : setVentana('usar')))}>
        {retirada ? 'Volver a ponerla en uso' : 'Usarla con alguien'}
      </button>
      {ventana === 'nombre' ? <VentanaDeNombre plantilla={plantilla} cambiando={cambiando} cambiar={cambiar} alGuardar={(texto) => avisar({ texto })} alCerrar={cerrar} /> : null}
      {ventana === 'versiones' ? <VentanaDeVersiones token={token} sesionPerdida={sesionPerdida} editor={editor} templateId={plantilla.templateId} nombre={plantilla.name} alCerrar={cerrar} /> : null}
      {ventana === 'usar' ? <VentanaDeUsar {...cuenta} plantilla={leida} nota={[...(vaEnPorcentaje(leida) ? [DESDE_SU_1RM] : []), ...(plantilla.copiedLoads ? ['Las cargas de referencia pasan al borrador: revisalas para esta persona.'] : [])].join(' ') || null} crear={crear} alCerrar={cerrar} /> : null}
    </>
  );
}

// ─── Una de BE ────────────────────────────────────────────────────────────────────────────────

export function AccionesDeUnaDeBe({ plantilla, leida, ...cuenta }: Cuenta & { plantilla: PlantillaDeBeApi }) {
  const { token, sesionPerdida } = cuenta;
  const intento = useClaveDeIntento();
  const [ventana, setVentana] = useState<'copia' | 'usar' | null>(null);
  const cerrar = () => setVentana(null);

  const crear: CrearElBorrador = async (personaId, objectiveVersionId) => {
    const que = { objectiveVersionId, templateKey: plantilla.key, templateVersion: plantilla.version };
    const r = await api.crearPlanDesdePlantillaDeBe(token, personaId, que, intento.actual(`${personaId}|${JSON.stringify(que)}`));
    intento.registrar(r);
    if (sesionPerdida(r)) return { tipo: 'sesion-perdida' };
    if (r.ok) {
      const { loads, unavailableExercises } = r.datos.beTemplate;
      const sinSu1RM = new Set(loads.filter((l) => l.status === 'WITHOUT_ONE_REP_MAX').map((l) => l.exerciseName)).size;
      return {
        tipo: 'listo',
        aviso: [COPY_PLANTILLAS_DE_BE.aplicada, ...(sinSu1RM > 0 ? [COPY_PLANTILLAS_DE_BE.paraCompletarCuenta(sinSu1RM)] : []), ...(unavailableExercises.length > 0 ? [COPY_PLANTILLAS_DE_BE.noEntraron(unavailableExercises)] : [])].join(' '),
      };
    }
    if (r.tipo === 'API' && r.codigo === 'TEMPLATE_ARCHIVED') return { tipo: 'falla', texto: 'BE retiró esta plantilla: ya no se puede usar.' };
    // El mismo código sirve para «ya hay un borrador» y para «BE la cambió»: la ventana vuelve a leer y dice cuál de las dos.
    if (r.tipo === 'API' && r.codigo === 'RESOURCE_CONFLICT') return { tipo: 'cambio', siNo: 'BE cambió esta plantilla hace un momento: volvé a cargar la página para usar la de ahora.' };
    if (r.tipo === 'API' && r.codigo === 'OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE') return { tipo: 'cambio', siNo: SU_PLAN_CAMBIO };
    return { tipo: 'falla', texto: mensajeDeFallo(r) };
  };

  return (
    <>
      <button type="button" className="be-boton be-boton--secundario" onClick={() => setVentana('copia')}>
        Hacer mi copia
      </button>
      <button type="button" className="be-boton" disabled={!tieneSesiones(leida)} onClick={() => setVentana('usar')}>
        Usarla con alguien
      </button>
      {ventana === 'copia' ? <VentanaDeCopia token={token} sesionPerdida={sesionPerdida} plantilla={plantilla} alCerrar={cerrar} /> : null}
      {ventana === 'usar' ? (
        <VentanaDeUsar {...cuenta} plantilla={leida} nota={plantilla.intensity === 'PERCENT_RM' ? 'Las cargas salen del 1RM de la persona. Donde no lo tengas, quedan para completar.' : null} crear={crear} alCerrar={cerrar} />
      ) : null}
    </>
  );
}
