'use client';

/**
 * Lo que se puede hacer con una plantilla de comidas abierta: usarla con alguien y, en «Más», cambiarle el nombre o
 * retirarla. Una retirada no se borra: se vuelve a poner en uso, o se deshace ahí mismo.
 */
import type { PlantillaNutricional } from '@be/domain';
import { useState } from 'react';
import { Icono } from '../../../../components/icono';
import { MenuDeAcciones } from '../../../../components/menu-de-acciones';
import { api } from '../../../../lib/api';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { useCambiarLasComidas } from '../../datos/comidas';
import type { SesionPerdida } from '../../datos/usar-estante';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import { siNoEspera } from '../../piezas/si-no-espera';
import { SU_PLAN_CAMBIO, type CrearElBorrador } from '../../piezas/usarla';
import type { DeLaPagina } from '../acciones';
import { VentanaDeNombre } from '../nombre';
import type { ComidasLeidas } from './lectura';
import { VentanaDeUsarLasComidas } from './usar';

export function AccionesDeUnaDeComidas({ plantilla, leida, pagina, ...cuenta }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; plantilla: PlantillaNutricional; leida: ComidasLeidas; pagina: DeLaPagina }) {
  const { token, sesionPerdida } = cuenta;
  const { avisar, fallar } = pagina;
  const { cambiando, cambiar } = useCambiarLasComidas(token, sesionPerdida);
  const intento = useClaveDeIntento();
  const [ventana, setVentana] = useState<'nombre' | 'usar' | null>(null);
  const cerrar = () => setVentana(null);
  const retirada = plantilla.state === 'ARCHIVED';

  const ponerla = async (p: PlantillaNutricional, state: PlantillaNutricional['state'], alQuedar: (p: PlantillaNutricional) => AvisoDeLaPagina) => {
    fallar(null);
    const r = await cambiar(p, { state });
    if (!r) return;
    if ('noSePudo' in r) return fallar(r.noSePudo);
    avisar(alQuedar(r.quedo));
  };
  const usarlaDeNuevo = (p: PlantillaNutricional) => ponerla(p, 'ACTIVE', () => ({ texto: 'Está en uso de nuevo.' }));
  const retirarla = () =>
    ponerla(plantilla, 'ARCHIVED', (quedo) => ({
      texto: 'La retiraste. Los planes que salieron de ella no cambian.',
      accion: { texto: 'Deshacer', alTocar: () => void usarlaDeNuevo(quedo) },
    }));

  const crear: CrearElBorrador = async (personaId, objectiveVersionId) => {
    const que = { objectiveVersionId, fromTemplateVersionId: plantilla.versionId };
    const r = await api.crearBorradorDePlan(token, personaId, que, intento.actual(`${personaId}|${JSON.stringify(que)}`));
    intento.registrar(r);
    if (sesionPerdida(r)) return { tipo: 'sesion-perdida' };
    if (r.ok) return { tipo: 'listo', aviso: null };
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
          ...(retirada ? [] : [{ clave: 'retirar', texto: 'Retirar', icono: <Icono nombre="oculto" tamano={18} />, detalle: 'Deja de ofrecerse; no se borra', alElegir: () => void retirarla() }]),
        ]}
      />
      {/* Es siempre el mismo botón: al volver a ponerla en uso, el foco queda en él. */}
      <button type="button" className="be-boton" disabled={!retirada && plantilla.mealCount === 0} {...siNoEspera(cambiando, () => (retirada ? void usarlaDeNuevo(plantilla) : setVentana('usar')))}>
        {retirada ? 'Volver a ponerla en uso' : 'Usarla con alguien'}
      </button>
      {ventana === 'nombre' ? <VentanaDeNombre plantilla={plantilla} cambiando={cambiando} cambiar={cambiar} alGuardar={(texto) => avisar({ texto })} alCerrar={cerrar} /> : null}
      {ventana === 'usar' ? <VentanaDeUsarLasComidas {...cuenta} plantilla={leida} conCantidades={plantilla.copiedQuantities} crear={crear} alCerrar={cerrar} /> : null}
    </>
  );
}
