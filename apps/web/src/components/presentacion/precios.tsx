/**
 * «Precios» de la portada (pedido de Dirección del 2026-12-02; maqueta A aprobada; tarifa del 13/12). Los importes salen
 * del dominio (`precios-publicos.ts`): ninguno se escribe acá. El ahorro del pack también se calcula allá.
 * - Un tarifario: una fila por cada área que se contrata (Nutrición y Entrenamiento) y, abajo, en Azul noche, el pack que
 *   más ahorra (hoy, las dos juntas), con su ahorro. Antropometría va incluida en cualquier suscripción, y lo dice.
 * - «Hacé la cuenta» (`CalculoDePrecios`): las áreas y las personas, y lo que se paga por mes.
 * - Siempre «pesos», con el punto de los miles. Precio final, sin IVA: BE factura como monotributista (15/12; el «+ IVA»
 *   del 2/12 quedó sin efecto). Por mes, cada 10
 *   personas. Las promociones no se muestran.
 */
import { AREA_INCLUIDA, AREAS_QUE_SE_CONTRATAN, ANIO_DE_LOS_PRECIOS, ahorroDelPack, ETIQUETA_DE_ALCANCE, importeEnPesos, packQueMasConviene, PERSONAS_POR_BLOQUE, PRECIO_POR_AREA, type Alcance } from '@be/domain';
import { Enlace } from '../enlace';
import { CalculoDePrecios } from './calculo-de-precios';

const CLASE_DEL_AREA: Readonly<Record<Alcance, string>> = {
  NUTRICION: 'pt-de-nutricion',
  ENTRENAMIENTO: 'pt-de-entrenamiento',
  ANTROPOMETRIA: 'pt-de-antropometria',
};

export function Precios() {
  const p = packQueMasConviene();
  const incluida = ETIQUETA_DE_ALCANCE[AREA_INCLUIDA];
  return (
    <section id="precios" className="pt-banda pt-seccion pt-borde-arriba" aria-labelledby="titulo-precios">
      <div className="pt-envase pt-precios">
        <div className="pt-precios__izq">
          <div className="pt-cabeza">
            <p className="pt-regla">
              <b>06</b>Precios
            </p>
            <h2 id="titulo-precios">Pagás por las áreas en que trabajás</h2>
            <p className="pt-bajada">
              Por mes, cada {PERSONAS_POR_BLOQUE} personas que acompañás. {incluida} va incluida en cualquier suscripción. Sin costo para la persona.
            </p>
          </div>
          <p className="pt-nota">
            Precios del programa piloto {ANIO_DE_LOS_PRECIOS}, en pesos argentinos, precio final, sin IVA. Se cobran por bloques de {PERSONAS_POR_BLOQUE} personas. Pueden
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
          {AREAS_QUE_SE_CONTRATAN.map((a) => (
            <div key={a} className={`pt-tarifa ${CLASE_DEL_AREA[a]}`}>
              <span className="pt-tarifa__nombre">{ETIQUETA_DE_ALCANCE[a]}</span>
              <span className="pt-tarifa__importe">
                {importeEnPesos(PRECIO_POR_AREA[a])} <small>pesos</small>
              </span>
              <span className="pt-tarifa__unidad">
                por mes, cada {PERSONAS_POR_BLOQUE} personas · con {incluida}
              </span>
            </div>
          ))}
          <div className="pt-tarifa pt-tarifa--tres pt-noche">
            <span className="pt-tarifa__nombre">
              <span className="pt-puntos3" aria-hidden="true">
                {[...p.areas, AREA_INCLUIDA].map((a) => (
                  <i key={a} className={CLASE_DEL_AREA[a]} />
                ))}
              </span>
              {p.nombre}
            </span>
            <span className="pt-tarifa__importe">
              {importeEnPesos(p.pesosPorMes)} <small>pesos</small>
            </span>
            <span className="pt-tarifa__unidad">
              por mes, cada {PERSONAS_POR_BLOQUE} personas · con {incluida}
            </span>
            <span className="pt-ahorro">{importeEnPesos(ahorroDelPack(p))} pesos menos que por separado</span>
          </div>
          <CalculoDePrecios />
        </div>
      </div>
    </section>
  );
}
