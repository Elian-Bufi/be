'use client';

/** La ventana abierta sobre la mesa: una por vez. */
import { Ventana as Cuadro } from '../../../piezas/ventana';
import { Almanaque } from '../almanaque';
import { useMesa, type Ventana } from '../contexto';
import { VentanaDeActivar } from './activar';
import { VentanaDeAgregar } from './agregar';
import { VentanaDeConfigurar } from './configurar';
import { VentanaDeDescartar, VentanaDeDescartarLaPlantilla } from './descartar';
import { VentanaDesdeOtroPunto } from './desde';
import { VentanaDeLosDias } from './dias';
import { VentanaDelEjercicio } from './ejercicio';
import { VentanaDeFase } from './fase';
import { VentanaDeFecha } from './fecha';
import { VentanaDelGrupo } from './grupo';
import { VentanaDeGuardarPlantilla } from './guardar-plantilla';
import { VentanaDeHabituales, VentanaDeGuardarHabitual } from './habituales';
import { VentanaDeLosKilos } from './kilos';
import { VentanaDeLlevar } from './llevar';
import { VentanaDeNombre } from './nombre';
import { VentanaDeLaProgresion } from './progresion';
import { VentanaDeComoLoRecibe } from './recibe';
import { VentanaDeSubir } from './subir';
import { VentanaDelUnoRM } from './uno-rm';

export interface PropsDeUnaVentana {
  readonly alCerrar: () => void;
}

export function LaVentana({ ventana: v, salida, alCambiarDeBorrador, alCerrar }: PropsDeUnaVentana & { ventana: Ventana; salida: string; alCambiarDeBorrador: (planId: string | null, aviso: string | null) => void }) {
  const { persona, borrador } = useMesa();
  const { preparacion } = borrador.guardado;
  const { plantilla } = borrador.estado;
  switch (v.que) {
    case 'agregar':
      return <VentanaDeAgregar alCerrar={alCerrar} />;
    case 'ejercicio':
      return <VentanaDelEjercicio ejercicio={v.ejercicio} alCerrar={alCerrar} />;
    case 'grupo':
      return <VentanaDelGrupo key={v.grupo} grupo={v.grupo} alCerrar={alCerrar} />;
    case 'progresion':
      return <VentanaDeLaProgresion key={`${v.fase}|${v.ejercicio}`} fase={v.fase} ejercicio={v.ejercicio} alCerrar={alCerrar} />;
    case 'uno-rm':
      return persona ? <VentanaDelUnoRM persona={persona} ejercicio={v.ejercicio} alCerrar={alCerrar} /> : null;
    case 'activar':
      return persona ? <VentanaDeActivar persona={persona} salida={salida} alCerrar={alCerrar} /> : preparacion && plantilla ? <VentanaDeGuardarPlantilla preparacion={preparacion} datos={plantilla} alCerrar={alCerrar} /> : null;
    case 'configurar':
      return <VentanaDeConfigurar alCerrar={alCerrar} />;
    case 'fase':
      return <VentanaDeFase key={v.fase} fase={v.fase} alCerrar={alCerrar} />;
    case 'dias':
      return <VentanaDeLosDias alCerrar={alCerrar} />;
    case 'almanaque':
      return <VentanaDelAlmanaque alCerrar={alCerrar} />;
    case 'fecha':
      return <VentanaDeFecha sesion={v.sesion} fecha={v.fecha} alCerrar={alCerrar} />;
    case 'nombre':
      return <VentanaDeNombre alCerrar={alCerrar} />;
    case 'llevar':
      return <VentanaDeLlevar ejercicio={v.ejercicio} alCerrar={alCerrar} />;
    case 'habituales':
      return <VentanaDeHabituales alCerrar={alCerrar} />;
    case 'guardar-habitual':
      return <VentanaDeGuardarHabitual key={v.ejercicio} ejercicio={v.ejercicio} alCerrar={alCerrar} />;
    case 'kilos':
      return persona ? <VentanaDeLosKilos persona={persona} alCerrar={alCerrar} /> : null;
    case 'recibe':
      return <VentanaDeComoLoRecibe alCerrar={alCerrar} />;
    case 'subir':
      return <VentanaDeSubir alCerrar={alCerrar} />;
    case 'desde':
      return <VentanaDesdeOtroPunto alCambiarDeBorrador={alCambiarDeBorrador} alCerrar={alCerrar} />;
    case 'descartar':
      return preparacion ? <VentanaDeDescartarLaPlantilla preparacion={preparacion} alCerrar={alCerrar} /> : <VentanaDeDescartar salida={salida} alCerrar={alCerrar} />;
  }
}

function VentanaDelAlmanaque({ alCerrar }: PropsDeUnaVentana) {
  const { abrir } = useMesa();
  return (
    <Cuadro
      titulo="El almanaque"
      bajada="Cada día, del color de su fase. Tocá uno para ver qué toca o pasarlo a otra fecha."
      ancho="grande"
      alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir({ que: 'dias' })}>
            Los días de cada sesión
          </button>
          <button type="button" className="be-boton" onClick={alCerrar}>
            Listo
          </button>
        </>
      }
    >
      <Almanaque />
    </Cuadro>
  );
}
