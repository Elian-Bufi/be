'use client';

/**
 * Pedirle que comparta sus hábitos: qué son, para qué área y qué le va a llegar. Se le pide y lo decide ella; si ya se le pidió hace
 * poco, se dice desde cuándo se puede de nuevo.
 */
import { COPY_HABITOS, ETIQUETA_DE_ALCANCE } from '@be/domain';
import { useState } from 'react';
import { Retrato } from '../../../../../components/retrato';
import { areaDelPedidoDeAcceso, tarjetaSinAcceso } from '../../../../pro/advisees/forms/sus-habitos';
import { useSusHabitos } from '../../../datos/contexto';
import { usePedirSusHabitos } from '../../../datos/pedidos';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { AREA, elDiaDe, type Area } from '../../lectura';
import { nombreDePila } from '../cabeza/mensajes';
import { useFicha } from '../usar-ficha';

export function VentanaDePedirHabitos({ area: desde = null, alCerrar }: { area?: Area | null; alCerrar: () => void }) {
  const ficha = useFicha();
  const { nombre, vinculos, hoy, zona, avisar } = ficha;
  const { lectura, releer } = useSusHabitos(ficha);
  const { guardando, pedir } = usePedirSusHabitos(ficha);
  const [elegida, setElegida] = useState(desde ? AREA[desde].alcance : null);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);

  const quien = nombreDePila(nombre) ?? nombre;
  const yo = vinculos[0]?.professional.displayName ?? 'Tu profesional';
  const sabe = lectura.tipo === 'lista' ? lectura.valor.sabe : null;
  const sinAcceso = sabe ? tarjetaSinAcceso(sabe, (iso) => elDiaDe(iso, hoy, zona)) : null;
  const area = sabe ? areaDelPedidoDeAcceso(sabe.scopes, elegida).area : null;

  const mandar = async () => {
    if (!area || guardando) return;
    setFalla(null);
    const r = await pedir(area);
    if (!r) return;
    if ('noSePudo' in r) return setFalla({ texto: r.noSePudo, enDuda: r.enDuda ?? false });
    releer(true);
    // Si ya se le había pedido, la ventana queda abierta y dice desde cuándo se puede de nuevo.
    if ('yaSeHabiaPedido' in r) return;
    avisar({ texto: `Listo: se lo pediste a ${quien}. Lo decide en su app.` });
    alCerrar();
  };

  return (
    <Ventana
      titulo="Pedirle que comparta sus hábitos"
      ancho="chica"
      enviando={guardando}
      enDuda={falla?.enDuda ?? false}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {sinAcceso?.boton ? (
            <button type="button" className="be-boton" aria-disabled={guardando || undefined} onClick={() => void mandar()}>
              {guardando ? 'Pidiendo…' : falla ? 'Reintentar' : 'Pedírselos'}
            </button>
          ) : null}
        </>
      }
    >
      <div className="be-ficha__escribir">
        {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'si comparte sus hábitos')} reintentar={releer} /> : null}
        {lectura.tipo === 'cargando' ? <span className="be-espera be-ficha__espera" role="status" aria-label="Leyendo" /> : null}
        {sabe?.receives ? <p>Ya los comparte con vos: están en su contexto, en «Respuestas».</p> : null}
        {sinAcceso && area ? (
          <>
            <p>Su sueño, sus horarios, su actividad y su semana. Es un permiso aparte: sin él, ves solo lo que te respondió a vos.</p>
            {sinAcceso.lineas.slice(1).map((l) => (
              <p key={l} className="be-nota">
                {l}
              </p>
            ))}
            {sinAcceso.boton ? (
              <>
                {sabe && sabe.scopes.length > 1 ? (
                  <Segmento etiqueta="Desde qué área se lo pedís" valor={area} opciones={sabe.scopes.map((a) => ({ valor: a, texto: ETIQUETA_DE_ALCANCE[a] }))} alElegir={setElegida} />
                ) : null}
                <figure className="be-ficha__asi-lo-ve">
                  <figcaption className="be-nota">Así le llega a {quien}</figcaption>
                  <div>
                    <Retrato nombre={yo} />
                    <p>
                      <strong>{COPY_HABITOS.apk.pedidoDe(yo, ETIQUETA_DE_ALCANCE[area])}</strong>
                      <small>{COPY_HABITOS.apk.loQueVeria}</small>
                    </p>
                  </div>
                </figure>
              </>
            ) : null}
          </>
        ) : null}
        {falla ? <Falla texto={falla.texto} /> : null}
      </div>
    </Ventana>
  );
}
