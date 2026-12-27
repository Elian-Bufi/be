'use client';

/**
 * Lo que se vio entre dos tomas: cada medida con lo que daba antes, lo que da ahora y cuánto cambió. Tocar una la señala: en el informe
 * lleva su letra.
 */
import { MAXIMO_DE_MEDIDAS_DE_LA_FIGURA, MAXIMO_DE_SENALES_POR_HALLAZGO } from '@be/domain';
import { useId, useState } from 'react';
import { Icono } from '../../../../../../components/icono';
import { Desplegable } from '../../../../piezas/desplegable';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { elValor, SIN_DATO, sinResta, type EnLaToma, type Medida } from '../../antropometria/lectura';
import { ElCambio } from '../../antropometria/linea';
import { elDiaCorto } from '../tiempo';
import { conMedidas, conOtraToma, lasQueSeOfrecen, lasTomasDe, letraDeLaMedida, senalar, type Cual } from './dos-tomas-y-dos-fotos';
import { lugarDelVisto, type Visto } from './reglas';
import type { TomasYFotos } from './usar-tomas-y-fotos';

const dato = (m: Medida, en: EnLaToma): string => (en.tipo === 'falta' ? SIN_DATO[en.porQue].corto : elValor(m, en.punto.valor));

export function EnDosTomas({ id, visto: v, letras, hay, hoy, quieto, alCambiar }: { id: string; visto: Visto; letras: readonly string[]; hay: TomasYFotos; hoy: string; quieto: boolean; alCambiar: (cambio: (v: Visto) => Visto) => void }) {
  const ajuste = useId();
  const [ajustando, setAjustando] = useState(false);
  const e = lasTomasDe(v);
  const { tomas, medidas } = hay;
  if (!e || !tomas) return <span className="be-espera be-revisar__espera-chica" aria-hidden="true" />;
  const pares = lasQueSeOfrecen(medidas, e);
  const suyas = e.measures.map((clave) => ({ clave, par: pares.find((p) => p.medida.clave === clave) ?? null }));
  const diaDe = (cual: string): string => {
    const t = tomas.find((x) => x.id === cual);
    return t ? elDiaCorto(t.dia, hoy) : 'Ya no está';
  };
  const sinLugar = v.signals.length >= MAXIMO_DE_SENALES_POR_HALLAZGO;
  const lasDos: readonly { readonly cual: Cual; readonly etiqueta: string; readonly valor: string }[] = [
    { cual: 'antes', etiqueta: 'La primera toma', valor: e.comparedTakeId },
    { cual: 'despues', etiqueta: 'La segunda toma', valor: e.currentTakeId },
  ];
  const otras = pares.filter((p) => !e.measures.includes(p.medida.clave));
  return (
    <>
      <table className="be-revisar-tomas">
        <caption className="visualmente-oculto">Sus medidas en las dos tomas</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="visualmente-oculto">Medida</span>
            </th>
            <th scope="col">{diaDe(e.comparedTakeId)}</th>
            <th scope="col">{diaDe(e.currentTakeId)}</th>
            <th scope="col">Cambio</th>
          </tr>
        </thead>
        <tbody>
          {suyas.map(({ clave, par }) => {
            const letra = letraDeLaMedida(v, letras, clave);
            const medida = par?.medida ?? medidas.find((m) => m.clave === clave) ?? null;
            return (
              <tr key={clave}>
                <th scope="row">
                  <button type="button" aria-pressed={letra !== null} {...siNoEspera(quieto || (letra === null && sinLugar), () => alCambiar((x) => senalar(x, clave)))}>
                    <i className="be-revisar-letra" data-vacia={letra ? undefined : ''} aria-hidden="true">
                      {letra}
                    </i>
                    <span>
                      <span className="visualmente-oculto">Señalar </span>
                      {medida?.nombre ?? clave} <small>{medida?.unidad}</small>
                    </span>
                  </button>
                </th>
                <td>{par ? dato(par.medida, par.antes) : SIN_DATO['sin-medir'].corto}</td>
                <td>
                  <strong>{par ? dato(par.medida, par.despues) : SIN_DATO['sin-medir'].corto}</strong>
                </td>
                <td>{par?.cambio ? <ElCambio medida={par.medida} cambio={par.cambio} /> : <small>{par ? sinResta(par) : ''}</small>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="be-nota">{sinLugar ? `Se señalan hasta ${MAXIMO_DE_SENALES_POR_HALLAZGO}.` : 'Tocá una medida para señalarla en el informe.'}</p>
      <button type="button" id={lugarDelVisto(id, 'evidencia')} className="be-boton be-boton--quieto be-boton--compacto" aria-expanded={ajustando} aria-controls={ajuste} onClick={() => setAjustando(!ajustando)}>
        {ajustando ? 'Listo' : 'Cambiar las tomas o las medidas'}
      </button>
      <div id={ajuste} className="be-revisar-ajuste" hidden={!ajustando}>
        {ajustando ? (
          <>
            <div className="be-revisar-ajuste__dias">
              {lasDos.map(({ cual, etiqueta, valor }) => (
                <Desplegable
                  key={cual}
                  etiqueta={etiqueta}
                  valor={tomas.some((t) => t.id === valor) ? valor : null}
                  sinElegir="Elegir una toma"
                  deshabilitado={quieto}
                  opciones={[...tomas].reverse().map((t) => ({ valor: t.id, texto: elDiaCorto(t.dia, hoy), detalle: t.metricas.size === 1 ? '1 medida' : `${t.metricas.size} medidas` }))}
                  alElegir={(toma) => alCambiar((x) => conOtraToma(x, cual, toma, tomas, medidas))}
                />
              ))}
            </div>
            {suyas.length > 1 ? (
              <ul className="be-revisar-ajuste__medidas">
                {suyas.map(({ clave, par }) => (
                  <li key={clave}>
                    {par?.medida.nombre ?? clave}
                    <button type="button" className="be-redondo" aria-label={`Sacar ${par?.medida.nombre ?? clave}`} {...siNoEspera(quieto, () => alCambiar((x) => conMedidas(x, e.measures.filter((c) => c !== clave))))}>
                      <Icono nombre="cerrar" tamano={15} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {otras.length > 0 && e.measures.length < MAXIMO_DE_MEDIDAS_DE_LA_FIGURA ? (
              <Desplegable
                etiqueta="Sumar otra medida"
                valor={null}
                sinElegir="Sumar otra medida"
                deshabilitado={quieto}
                opciones={otras.map((p) => ({ valor: p.medida.clave, texto: p.medida.nombre }))}
                alElegir={(clave) => alCambiar((x) => conMedidas(x, [...(lasTomasDe(x)?.measures ?? []), clave]))}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </>
  );
}
