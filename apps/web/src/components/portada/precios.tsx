/**
 * «Precios» de la portada (tarifa del 13/12). Los importes salen del dominio (`precios-publicos.ts`): ninguno se escribe acá, y
 * el ahorro del pack también se calcula allá. Antropometría va incluida en cualquier suscripción. Siempre «pesos», con el punto
 * de los miles: precio final, sin IVA. Las promociones no se muestran.
 */
import { AREA_INCLUIDA, AREAS_QUE_SE_CONTRATAN, ANIO_DE_LOS_PRECIOS, ahorroDelPack, ETIQUETA_DE_ALCANCE, importeEnPesos, packQueMasConviene, PERSONAS_POR_BLOQUE, PRECIO_POR_AREA } from '@be/domain';
import { CalculoDePrecios } from './calculo-de-precios';

export function Precios() {
  const p = packQueMasConviene();
  const incluida = ETIQUETA_DE_ALCANCE[AREA_INCLUIDA];
  return (
    <section id="precios" className="po-precios" aria-labelledby="titulo-precios">
      <div className="po-cabeza">
        <h2 id="titulo-precios">
          Hasta diez personas, <em>un solo bloque</em>
        </h2>
        <p className="po-bajada">
          Pagás por las áreas en que trabajás, por mes, cada {PERSONAS_POR_BLOQUE} personas: de 11 a 20 son dos bloques. {incluida} va incluida en cualquier suscripción. Sin costo para la persona.
        </p>
      </div>
      <div className="po-precios__cuerpo">
        <dl className="po-tarifas">
          {AREAS_QUE_SE_CONTRATAN.map((a) => (
            <div key={a}>
              <dt>{ETIQUETA_DE_ALCANCE[a]}</dt>
              <dd>
                {importeEnPesos(PRECIO_POR_AREA[a])} <small>pesos</small>
              </dd>
            </div>
          ))}
          <div data-pack="">
            <dt>
              {p.nombre}
              <span>{importeEnPesos(ahorroDelPack(p))} pesos menos que por separado</span>
            </dt>
            <dd>
              {importeEnPesos(p.pesosPorMes)} <small>pesos</small>
            </dd>
          </div>
        </dl>
        <CalculoDePrecios />
      </div>
      <p className="po-pie-de-grafico">
        <span>Precios del programa piloto {ANIO_DE_LOS_PRECIOS}, en pesos argentinos, precio final, sin IVA. Pueden cambiar.</span>
      </p>
    </section>
  );
}
