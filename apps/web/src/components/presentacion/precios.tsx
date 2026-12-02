/**
 * «Precios» de la portada (pedido de Dirección del 2026-12-02). Los importes salen del dominio (`precios-publicos.ts`,
 * que cita el documento 24, §2.2, Tabla 2 bis): ninguno se escribe acá. El ahorro de cada pack también se calcula allá.
 * - Una tarjeta con las áreas sueltas y una por pack; el que más ahorra va destacado con un borde y una etiqueta, sin
 *   agrandarlo.
 * - Siempre «pesos», con el punto de los miles. La unidad es la del documento: por mes, cada 10 personas.
 * - Lo que el documento no dice (si incluye IVA, las promociones) no se muestra.
 */
import {
  ALCANCES,
  ANIO_DE_LOS_PRECIOS,
  ahorroDelPack,
  ETIQUETA_DE_ALCANCE,
  importeEnPesos,
  packQueMasConviene,
  PERSONAS_POR_BLOQUE,
  PRECIO_POR_AREA,
  PRECIOS_DE_LOS_PACKS,
  type Alcance,
  type NombreDeIcono,
} from '@be/domain';
import { Enlace } from '../enlace';
import { Icono } from '../icono';

const ICONO_DEL_AREA: Readonly<Record<Alcance, NombreDeIcono>> = {
  NUTRICION: 'nutricion',
  ENTRENAMIENTO: 'entrenamiento',
  ANTROPOMETRIA: 'antropometria',
};

export function Precios() {
  const destacado = packQueMasConviene();
  return (
    <section id="precios" className="presentacion__seccion" aria-labelledby="titulo-precios">
      <header className="presentacion__cabeza">
        <p className="presentacion__antetitulo">Precios</p>
        <h2 id="titulo-precios">Pagás por las áreas en que trabajás</h2>
        <p className="presentacion__bajada">
          Por mes, cada {PERSONAS_POR_BLOQUE} personas que acompañás. Sin costo para la persona.
        </p>
      </header>

      <ul className="precios" role="list">
        <li className="precio">
          <h3 className="precio__nombre">Un área</h3>
          <p className="precio__para">Para trabajar en una sola especialidad.</p>
          <dl className="precio__areas">
            {ALCANCES.map((a) => (
              <div key={a} className="precio__area">
                <dt>
                  <Icono nombre={ICONO_DEL_AREA[a]} tamano={18} />
                  {ETIQUETA_DE_ALCANCE[a]}
                </dt>
                <dd>
                  <span className="precio__importe precio__importe--chico">{importeEnPesos(PRECIO_POR_AREA[a])}</span> pesos
                </dd>
              </div>
            ))}
          </dl>
          <p className="precio__unidad">por mes, cada {PERSONAS_POR_BLOQUE} personas</p>
        </li>
        {PRECIOS_DE_LOS_PACKS.map((p) => {
          const esDestacado = p.pack === destacado.pack;
          return (
            <li key={p.pack} className={`precio${esDestacado ? ' precio--destacado' : ''}`}>
              {esDestacado ? <p className="precio__insignia">El que más conviene</p> : null}
              <h3 className="precio__nombre">{p.nombre}</h3>
              <p className="precio__iconos" aria-hidden="true">
                {p.pack === 'UNA_CON_ANTROPOMETRIA' ? (
                  <>
                    <Icono nombre="nutricion" tamano={18} />
                    <span className="precio__o">o</span>
                    <Icono nombre="entrenamiento" tamano={18} />
                    <span className="precio__o">+</span>
                    <Icono nombre="antropometria" tamano={18} />
                  </>
                ) : (
                  p.areas.map((a) => <Icono key={a} nombre={ICONO_DEL_AREA[a]} tamano={18} />)
                )}
              </p>
              <p className="precio__monto">
                <span className="precio__importe">{importeEnPesos(p.pesosPorMes)}</span> pesos
              </p>
              <p className="precio__unidad">por mes, cada {PERSONAS_POR_BLOQUE} personas</p>
              <p className="precio__ahorro">
                <Icono nombre="tilde" tamano={15} />
                {importeEnPesos(ahorroDelPack(p))} pesos menos que por separado
              </p>
            </li>
          );
        })}
      </ul>

      <p className="nota precios__nota">
        Precios del programa piloto {ANIO_DE_LOS_PRECIOS}, en pesos argentinos. Se cobran por bloques de {PERSONAS_POR_BLOQUE} personas: si acompañás a
        más, se suma otro bloque. Pueden cambiar.
      </p>
      <p className="precios__accion">
        <Enlace className="boton boton--primario" href="/register">
          Sumate al piloto
        </Enlace>
      </p>
    </section>
  );
}
