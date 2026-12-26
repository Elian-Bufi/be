'use client';

/** Lo que comparten las revisiones y la bitácora: qué tiempo se mira y con qué ejercicio, lo que no se pudo leer y cómo se leen los dibujos. */
import { Enlace } from '../../../../../components/enlace';
import { ExplicacionAPedido } from '../../../../../components/explicacion-a-pedido';
import { Icono } from '../../../../../components/icono';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../../../marco/secciones';
import { Desplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { AREA } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import type { Camino } from './caminos';
import type { Mirando, Trozo } from './lectura';
import { nombreDelTramo } from './tiempo';
import type { LoLeido } from './usar-lo-leido';

export type AlFiltrar = (cambio: (m: Mirando) => Mirando) => void;

/** Lo que no se pudo leer, una sola vez y arriba: lo que sí se leyó queda a la vista. */
export function Fallas({ leido }: { leido: LoLeido }) {
  const { kcalSinLeer, cargaSinLeer, rigioSinLeer } = leido;
  return (
    <>
      {leido.fallas.map((f) => (
        <Falla key={f.area} texto={textoDelPorQue(f.motivo, `las revisiones de ${AREA[f.area].nombre}`)} reintentar={f.reintentar} />
      ))}
      {leido.sinActualizar ? <Falla texto="No se pudo actualizar: lo que se ve es de la última vez que se leyó." reintentar={leido.releer} /> : null}
      {rigioSinLeer.length > 0 ? <Falla texto="No se pudo leer en qué quedó lo que dejó cada una." reintentar={() => rigioSinLeer.forEach((reintentar) => reintentar())} /> : null}
      {kcalSinLeer ? <Falla texto={textoDelPorQue(kcalSinLeer.motivo, 'las comidas de ese tiempo')} reintentar={kcalSinLeer.reintentar} /> : null}
      {cargaSinLeer ? <Falla texto={textoDelPorQue(cargaSinLeer.motivo, 'las cargas de ese tiempo')} reintentar={cargaSinLeer.reintentar} /> : null}
    </>
  );
}
export const EnFrase = ({ de }: { de: readonly Trozo[] }) => de.map((t, i) => (typeof t === 'string' ? t : <strong key={i}>{t.fuerte}</strong>));

/** Un botón que lleva a otra pantalla: si todavía es de la versión anterior, lo dice. */
export function Ir({ a: { href, enLaAnterior }, texto, className }: { a: Camino; texto: string; className: string }) {
  return (
    <Enlace href={href} className={className}>
      {texto}
      {enLaAnterior ? (
        <>
          <Icono nombre="abrir" tamano={15} />
          <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
        </>
      ) : null}
    </Enlace>
  );
}

/** Con más de un año de historia, qué doce meses se miran. */
export function QueTiempo({ leido, mirando, alFiltrar }: { leido: LoLeido; mirando: Mirando; alFiltrar: AlFiltrar }) {
  if (leido.tramos.length < 2) return null;
  const elegido = leido.tramos.indexOf(leido.tramo);
  return <Desplegable etiqueta="Qué tiempo se mira" valor={String(elegido)} opciones={leido.tramos.map((_t, i) => ({ valor: String(i), texto: nombreDelTramo(leido.tramos, i) }))} alElegir={(v) => alFiltrar((m) => ({ ...m, tramo: Number(v), decision: mirando.vista === 'bitacora' ? null : m.decision }))} />;
}
/** El ejercicio con que se mira Entrenamiento, acá y en la bitácora. */
export function ConQueEjercicio({ leido: { ejercicios, ejercicio }, alFiltrar }: { leido: LoLeido; alFiltrar: AlFiltrar }) {
  if (!ejercicio || ejercicios.length < 2) return null;
  return <Desplegable etiqueta="Con qué ejercicio se mira Entrenamiento" icono={<IconoDelArea area="entrenamiento" />} valor={ejercicio.clave} opciones={ejercicios.map((e) => ({ valor: e.clave, texto: e.nombre, detalle: `${e.sesiones} ${e.sesiones === 1 ? 'sesión' : 'sesiones'}` }))} alElegir={(v) => alFiltrar((m) => ({ ...m, ejercicio: v === ejercicios[0]?.clave ? null : v }))} />;
}

export function ComoSeLeeLaBitacora() {
  return (
    <ExplicacionAPedido nombre="Cómo se lee la bitácora" como="div" lugar="esquina" conCartel={false}>
      <p className="nota">Cada número es una decisión que cambió algo: el objetivo, el plan o el seguimiento. Al lado, cuánto cambió la medida hasta la que siguió.</p>
      <p className="nota">La que elegís enciende el tiempo que vino después. Que algo haya pasado después no quiere decir que fue por eso.</p>
      <p className="nota">Con «Todas» se suman, sin número, las veces que se siguió igual y, punteadas, las que falta aplicar.</p>
    </ExplicacionAPedido>
  );
}

export function ComoSeLee() {
  return (
    <ExplicacionAPedido nombre="Cómo se leen los dibujos" como="div" lugar="esquina" conCartel={false}>
      <p className="nota">El recuadro es el período que miró cada revisión.</p>
      <p className="nota">En Nutrición, cada barra es una semana: la media de los días con todo registrado, y la línea punteada, el objetivo. Una barra hueca tiene días que faltan; sin cuatro días no hay media.</p>
      <p className="nota">En Entrenamiento, la línea es la carga de la primera serie del ejercicio elegido, sesión por sesión.</p>
      <p className="nota">Una marca llena cambió algo: el objetivo, el plan o el seguimiento. Una punteada está hecha y falta aplicarla.</p>
    </ExplicacionAPedido>
  );
}
