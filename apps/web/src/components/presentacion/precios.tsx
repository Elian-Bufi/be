/**
 * «Precios» de la portada (pedido de Dirección del 2026-12-02; maqueta A aprobada). Los importes salen del dominio
 * (`precios-publicos.ts`, decisión de Dirección del 2/12): ninguno se escribe acá. El ahorro de cada pack también se
 * calcula allá.
 * - Un tarifario: una fila por área y, abajo, en Azul noche, el pack que más ahorra (hoy, las tres áreas), con su ahorro.
 * - «Hacé la cuenta» (`CalculoDePrecios`): las áreas y las personas, y lo que se paga por mes.
 * - Siempre «pesos», con el punto de los miles, y «+ IVA» al lado de cada importe (decisión del 2/12). Por mes, cada 10
 *   personas. Las promociones no se muestran.
 */
import { ALCANCES, ANIO_DE_LOS_PRECIOS, ahorroDelPack, ETIQUETA_DE_ALCANCE, importeEnPesos, packQueMasConviene, PERSONAS_POR_BLOQUE, PRECIO_POR_AREA, type Alcance } from '@be/domain';
import { Enlace } from '../enlace';
import { CalculoDePrecios } from './calculo-de-precios';

const CLASE_DEL_AREA: Readonly<Record<Alcance, string>> = {
  NUTRICION: 'pt-de-nutricion',
  ENTRENAMIENTO: 'pt-de-entrenamiento',
  ANTROPOMETRIA: 'pt-de-antropometria',
};

export function Precios() {
  const p = packQueMasConviene();
  return (
    <section id="precios" className="pt-banda pt-seccion pt-borde-arriba" aria-labelledby="titulo-precios">
      <div className="pt-envase pt-precios">
        <div className="pt-precios__izq">
          <div className="pt-cabeza">
            <p className="pt-regla">
              <b>06</b>Precios
            </p>
            <h2 id="titulo-precios">Pagás por las áreas en que trabajás</h2>
            <p className="pt-bajada">Por mes, cada {PERSONAS_POR_BLOQUE} personas que acompañás. Sin costo para la persona.</p>
          </div>
          <p className="pt-nota">
            Precios del programa piloto {ANIO_DE_LOS_PRECIOS}, en pesos argentinos, más IVA. Se cobran por bloques de {PERSONAS_POR_BLOQUE} personas. Pueden
            cambiar.
          </p>
          <div className="pt-acciones">
            <Enlace className="pt-boton pt-boton--primario" href="/register">
              Sumate al piloto{' '}
              <span className="pt-flechita" aria-hidden="true">
                →
              </span>
            </Enlace>
          </div>
        </div>

        <div className="pt-tarifario">
          {ALCANCES.map((a) => (
            <div key={a} className={`pt-tarifa ${CLASE_DEL_AREA[a]}`}>
              <span className="pt-tarifa__nombre">{ETIQUETA_DE_ALCANCE[a]}</span>
              <span className="pt-tarifa__importe">
                {importeEnPesos(PRECIO_POR_AREA[a])} <small>pesos + IVA</small>
              </span>
              <span className="pt-tarifa__unidad">por mes, cada {PERSONAS_POR_BLOQUE} personas</span>
            </div>
          ))}
          <div className="pt-tarifa pt-tarifa--tres pt-noche">
            <span className="pt-tarifa__nombre">
              <span className="pt-puntos3" aria-hidden="true">
                {p.areas.map((a) => (
                  <i key={a} className={CLASE_DEL_AREA[a]} />
                ))}
              </span>
              {p.nombre}
            </span>
            <span className="pt-tarifa__importe">
              {importeEnPesos(p.pesosPorMes)} <small>pesos + IVA</small>
            </span>
            <span className="pt-tarifa__unidad">por mes, cada {PERSONAS_POR_BLOQUE} personas</span>
            <span className="pt-ahorro">{importeEnPesos(ahorroDelPack(p))} pesos menos que por separado</span>
          </div>
          <CalculoDePrecios />
        </div>
      </div>
    </section>
  );
}
