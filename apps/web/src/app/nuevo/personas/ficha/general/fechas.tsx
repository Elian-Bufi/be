'use client';

/**
 * Elegir las fechas que se miran: con un toque, desde que empezó un plan o desde la última revisión; o en el calendario, con el año
 * entero a la vista. El primer toque marca desde cuándo y el segundo hasta cuándo, en el orden que sea. Con el teclado se recorre igual
 * que el calendario de BE (`lib/fecha-en-palabras.ts`).
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { COPY_CAMPO_DE_FECHA, DIAS_DE_LA_GRILLA, fechaCompleta, fechaConLaTecla, MESES_LARGOS, semanasDelMes } from '../../../../../lib/fecha-en-palabras';
import { rangoCivil } from '../../../../../lib/formato';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import type { Etapa } from './hechos';
import type { Rango } from './mirada';

export function VentanaDeFechas({ rango, hoy, primerDia, etapas, alElegir, alCerrar }: { rango: Rango; hoy: string; primerDia: string; etapas: readonly Etapa[]; alElegir: (r: Rango) => void; alCerrar: () => void }) {
  const [desde, setDesde] = useState<string>(rango.desde);
  const [hasta, setHasta] = useState<string | null>(rango.hasta);
  const [foco, setFoco] = useState(rango.hasta);
  const [anio, setAnio] = useState(Number(rango.hasta.slice(0, 4)));
  const meses = useRef<HTMLDivElement>(null);
  const llevarElFoco = useRef(false);
  const [primero, ultimo] = [Number(primerDia.slice(0, 4)), Number(hoy.slice(0, 4))];

  useLayoutEffect(() => {
    if (!llevarElFoco.current) return;
    llevarElFoco.current = false;
    meses.current?.querySelector<HTMLButtonElement>(`[data-fecha="${foco}"]`)?.focus();
  }, [foco, anio]);
  // Se abre donde están las fechas que se miran: hasta cuándo y, si no entran las dos puntas, desde cuándo.
  useLayoutEffect(() => {
    for (const punta of [rango.hasta, rango.desde]) meses.current?.querySelector(`[data-mes="${punta.slice(0, 7)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [rango]);

  const tocar = (f: string) => {
    setFoco(f);
    if (hasta !== null) {
      setDesde(f);
      setHasta(null);
    } else if (f < desde) {
      setHasta(desde);
      setDesde(f);
    } else setHasta(f);
  };
  const conTeclas = (e: KeyboardEvent) => {
    const nueva = fechaConLaTecla(foco, e.key, e.shiftKey, primerDia, hoy);
    if (nueva === null) return;
    e.preventDefault();
    llevarElFoco.current = true;
    setFoco(nueva);
    setAnio(Number(nueva.slice(0, 4)));
  };
  const pasarDeAnio = (cual: number) => {
    setAnio(cual);
    const otra = `${cual}${foco.slice(4)}`;
    setFoco(otra < primerDia ? primerDia : otra > hoy ? hoy : otra);
  };
  const listo = hasta === null ? null : { desde, hasta };
  return (
    <Ventana
      titulo="Qué fechas mirar"
      ancho="grande"
      alCerrar={alCerrar}
      pie={
        <>
          <p className="be-general__elegidas" role="status">
            {listo ? rangoCivil(desde, hasta!) : `Desde el ${fechaCompleta(desde)}. Falta elegir hasta cuándo.`}
          </p>
          <Cancelar />
          <button type="button" className="be-boton" disabled={!listo} onClick={() => listo && alElegir(listo)}>
            Mirar estas fechas
          </button>
        </>
      }
    >
      <div className="be-general__elegir" data-con-etapas={etapas.length > 0 ? '' : undefined}>
        {etapas.length > 0 ? (
          <ul className="be-general__etapas" aria-label="Con un toque">
            {etapas.map((e) => (
              <li key={e.clave}>
                <button type="button" className="be-pastilla" aria-pressed={e.rango.desde === desde && e.rango.hasta === hasta} onClick={() => alElegir(e.rango)}>
                  {e.texto} <small>{rangoCivil(e.rango.desde, e.rango.hasta)}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div>
          <div className="be-general__anio">
            <button type="button" className="be-redondo" aria-label="Año anterior" disabled={anio <= primero} onClick={() => pasarDeAnio(anio - 1)}>
              <Icono nombre="izquierda" tamano={18} />
            </button>
            <h3 aria-live="polite">{anio}</h3>
            <button type="button" className="be-redondo" aria-label="Año siguiente" disabled={anio >= ultimo} onClick={() => pasarDeAnio(anio + 1)}>
              <Icono nombre="derecha" tamano={18} />
            </button>
          </div>
          <p className="visualmente-oculto">{COPY_CAMPO_DE_FECHA.ayudaDelTeclado}</p>
          <div ref={meses} className="be-general__meses" onKeyDown={conTeclas}>
            {MESES_LARGOS.map((nombre, m) => (
              <div key={nombre} role="group" aria-label={`${nombre} de ${anio}`} data-mes={`${anio}-${String(m + 1).padStart(2, '0')}`}>
                <h4>{nombre}</h4>
                <div className="be-general__mes">
                  {DIAS_DE_LA_GRILLA.map((d) => (
                    <span key={d} aria-hidden="true">
                      {d}
                    </span>
                  ))}
                  {semanasDelMes(anio, m)
                    .flat()
                    .map((f, i) => (f === null ? <i key={i} /> : <Dia key={f} f={f} hoy={hoy} puede={f >= primerDia && f <= hoy} desde={desde} hasta={hasta} conFoco={f === foco} alTocar={tocar} />))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Ventana>
  );
}

function Dia({ f, hoy, puede, desde, hasta, conFoco, alTocar }: { f: string; hoy: string; puede: boolean; desde: string; hasta: string | null; conFoco: boolean; alTocar: (f: string) => void }) {
  const punta = f === desde || f === hasta;
  const adentro = hasta !== null && f >= desde && f <= hasta;
  return (
    <button type="button" data-fecha={f} data-adentro={adentro ? '' : undefined} data-punta={punta ? '' : undefined} tabIndex={conFoco ? 0 : -1} disabled={!puede} aria-current={f === hoy ? 'date' : undefined} aria-pressed={adentro || punta} aria-label={fechaCompleta(f)} onClick={() => alTocar(f)}>
      {Number(f.slice(8))}
    </button>
  );
}
