'use client';

/**
 * Los chequeos de una pose, en fila: cada foto con su fecha y, debajo, cuánto daba una medida en la toma de esos días.
 * - Entran hasta siete; con más, se pasa de a tandas. Solo se piden las que están a la vista.
 * - **Tocar una** la suma a las dos que se comparan. **Verlas pasar** las muestra de a una, en grande, con una pausa entre cada una.
 */
import { COPY_FOTOS_DE_CHEQUEO, diasEntreFechas, NOMBRE_DE_LA_POSE } from '@be/domain';
import { useEffect, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import type { FotoDelComparador } from '../../../../../lib/fotos-de-chequeo';
import { Segmento } from '../../../piezas/segmento';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { useMedida } from '../../../piezas/usar-medida';
import { conVariables } from '../../../piezas/variables';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import type { VerFoto } from './comparar-fotos';
import { conUnidad, enCuanto, enLaToma, laEscala, type Medida } from './lectura';
import { laFotoDe, lasQueEntran, suToma, type LoQueSeCompara } from './lectura-de-las-fotos';
import { UnaFoto } from './una-foto';
import type { LoLeido } from './usar-lo-leido';

/** Cuánto queda cada una al verlas pasar. */
const CADA_UNA_MS = 1100;

export function EnElTiempoLasFotos({
  comparo,
  foto,
  reintentar,
  mirar,
  medidas,
  medida,
  leido,
  alTocar,
  alElegirMedida,
  alComparar,
}: {
  comparo: LoQueSeCompara;
  foto: VerFoto;
  reintentar: () => void;
  /** Las fotos que hay que pedir: las que están a la vista. */
  mirar: (ids: readonly string[]) => void;
  medidas: readonly Medida[];
  medida: Medida | null;
  leido: LoLeido | null;
  alTocar: (id: string) => void;
  alElegirMedida: (clave: string) => void;
  alComparar: () => void;
}) {
  const { hoy } = useFicha();
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  const [corridas, setCorridas] = useState(0);
  const [pasando, setPasando] = useState<{ readonly en: number; readonly sola: boolean } | null>(null);
  const { pose, chequeos, antes, despues } = comparo;
  const cuantas = Math.max(2, Math.min(7, Math.floor(ancho / (9 * rem))));
  const { visibles, desde, hayAntes, hayDespues } = lasQueEntran(chequeos, cuantas, corridas);
  const enPantalla = pasando ? chequeos.slice(pasando.en, pasando.en + 3) : visibles;
  const ids = ancho === 0 ? '' : enPantalla.map((c) => laFotoDe(c, pose) ?? '').join(' ');
  useEffect(() => mirar(ids ? ids.split(' ') : []), [ids, mirar]);

  // De una en una, y nunca antes de que la que sigue haya llegado.
  const sigue = pasando ? chequeos[pasando.en + 1] : undefined;
  const laQueSigue = sigue ? foto(laFotoDe(sigue, pose) ?? '') : null;
  const lista = laQueSigue !== null && laQueSigue.estado !== 'cargando';
  useEffect(() => {
    if (!pasando?.sola || !sigue || !lista) return;
    const reloj = setTimeout(() => setPasando((p) => (p ? { en: p.en + 1, sola: p.en + 2 < chequeos.length } : p)), CADA_UNA_MS);
    return () => clearTimeout(reloj);
  }, [pasando, sigue, lista, chequeos.length]);

  const dia = (f: string): string => elDiaCivil(f, hoy);
  const loSuyo = (i: number): string | null => {
    const toma = leido ? suToma(leido.tomas, chequeos[i] ?? null) : null;
    const hay = toma && medida ? enLaToma(medida, toma.id) : null;
    return hay && hay.tipo === 'valor' && medida ? conUnidad(medida, hay.punto.valor) : null;
  };
  const forma = ((f: FotoDelComparador | null) => (f?.estado === 'disponible' && f.alto > 0 ? f.ancho / f.alto : 2 / 3))(chequeos.map((c) => foto(laFotoDe(c, pose) ?? '')).find((f) => f.estado === 'disponible') ?? null);

  const una = pasando ? chequeos[pasando.en]! : null;
  return (
    <div ref={caja} className="be-antropo-serie" style={conVariables({ '--forma': String(forma) })}>
      {una && pasando ? (
        <div className="be-antropo-serie__una">
          <div className="be-antropo-marco">
            <UnaFoto foto={foto(laFotoDe(una, pose) ?? '')} pose={pose} que={`${NOMBRE_DE_LA_POSE[pose]}, ${dia(una.fecha)}`} reintentar={reintentar} />
          </div>
          <div>
            <p className="be-antropo-serie__dia" aria-live="polite">
              <strong>{dia(una.fecha)}</strong>
              <span>
                {pasando.en + 1} de {chequeos.length}
              </span>
            </p>
            {medida ? (
              <p>
                {medida.nombre} <strong>{loSuyo(pasando.en) ?? 'sin una toma de esos días'}</strong>
              </p>
            ) : null}
            <div className="be-antropo-serie__mandos">
              <button type="button" className="be-redondo" aria-label="La anterior" {...siNoEspera(pasando.en === 0, () => setPasando({ en: pasando.en - 1, sola: false }))}>
                <Icono nombre="izquierda" />
              </button>
              <button type="button" className="be-boton" onClick={() => setPasando(pasando.sola ? { ...pasando, sola: false } : { en: pasando.en >= chequeos.length - 1 ? 0 : pasando.en, sola: true })}>
                <Icono nombre={pasando.sola ? 'pausa' : 'empezar'} tamano={18} />
                {pasando.sola ? 'Parar' : pasando.en >= chequeos.length - 1 ? 'Otra vez' : 'Seguir'}
              </button>
              <button type="button" className="be-redondo" aria-label="La que sigue" {...siNoEspera(pasando.en >= chequeos.length - 1, () => setPasando({ en: pasando.en + 1, sola: false }))}>
                <Icono nombre="derecha" />
              </button>
            </div>
            <button type="button" className="be-boton be-boton--secundario" onClick={() => setPasando(null)}>
              Ver todas juntas
            </button>
          </div>
        </div>
      ) : (
        <div className="be-antropo-serie__todas" style={conVariables({ '--cuantas': String(visibles.length) })}>
          <ol className="be-antropo-serie__fila">
            {visibles.map((c, i) => (
              <li key={c.id}>
                <button type="button" aria-pressed={c.id === antes?.id || c.id === despues?.id} onClick={() => alTocar(c.id)}>
                  <span className="be-antropo-marco">
                    <UnaFoto foto={foto(laFotoDe(c, pose) ?? '')} pose={pose} que="" />
                  </span>
                  <strong>{dia(c.fecha)}</strong>
                </button>
                <span>{loSuyo(desde + i) ?? (medida ? 'sin toma' : '')}</span>
                {i > 0 ? <small>{enCuanto(diasEntreFechas(visibles[i - 1]!.fecha, c.fecha))}</small> : null}
              </li>
            ))}
          </ol>
          {medida ? <Debajo medida={medida} valores={visibles.map((_, i) => valorDe(medida, leido, chequeos[desde + i]!))} /> : null}
        </div>
      )}
      <div className="be-antropo-serie__pie">
        {!pasando && (hayAntes || hayDespues) ? (
          <span className="be-antropo-serie__tandas">
            <button type="button" className="be-redondo" aria-label="Las de antes" {...siNoEspera(!hayAntes, () => setCorridas(chequeos.length - visibles.length - Math.max(0, desde - visibles.length)))}>
              <Icono nombre="izquierda" />
            </button>
            <button type="button" className="be-redondo" aria-label="Las que siguen" {...siNoEspera(!hayDespues, () => setCorridas(Math.max(0, corridas - visibles.length)))}>
              <Icono nombre="derecha" />
            </button>
          </span>
        ) : null}
        {medidas.length > 1 ? <Segmento etiqueta="Qué medida va debajo" valor={medida?.clave ?? ''} opciones={medidas.map((m) => ({ valor: m.clave, texto: m.nombre }))} alElegir={alElegirMedida} /> : null}
        <div className="be-antropo__acciones">
          {pasando || chequeos.length < 3 ? null : (
            <button type="button" className="be-boton be-boton--secundario" onClick={() => setPasando({ en: 0, sola: true })}>
              <Icono nombre="empezar" tamano={18} />
              Verlas pasar
            </button>
          )}
          {antes && despues ? (
            <button type="button" className="be-boton be-boton--secundario" onClick={alComparar}>
              {dia(antes.fecha)} y {dia(despues.fecha)}, lado a lado
            </button>
          ) : null}
        </div>
      </div>
      {chequeos.length === 1 ? <p className="be-nota">{COPY_FOTOS_DE_CHEQUEO.comparar.unSoloChequeo}</p> : null}
    </div>
  );
}

function valorDe(medida: Medida, leido: LoLeido | null, chequeo: LoQueSeCompara['chequeos'][number]): number | null {
  const toma = leido ? suToma(leido.tomas, chequeo) : null;
  const hay = toma ? enLaToma(medida, toma.id) : null;
  return hay?.tipo === 'valor' ? hay.punto.valor : null;
}

/** La línea de la medida, con su punto debajo de cada foto. Una foto sin toma cerca corta la línea: ahí no hay un valor. */
function Debajo({ medida, valores }: { medida: Medida; valores: readonly (number | null)[] }) {
  const hay = valores.filter((v) => v !== null);
  if (hay.length < 2) return null;
  const { abajo, arriba } = laEscala(hay);
  const [x, y] = [(i: number) => ((i + 0.5) / valores.length) * 100, (v: number) => 24 - ((v - abajo) / (arriba - abajo || 1)) * 20];
  return (
    <div className="be-antropo-serie__linea" aria-hidden="true">
      <svg viewBox="0 0 100 28" preserveAspectRatio="none">
        {valores.slice(1).map((v, i) => {
          const antes = valores[i] ?? null;
          return v === null || antes === null ? null : <line key={i} className="be-antropo-linea__tramo" x1={x(i)} y1={y(antes)} x2={x(i + 1)} y2={y(v)} />;
        })}
      </svg>
      {valores.map((v, i) => (v === null ? null : <i key={i} style={conVariables({ '--en': `${x(i)}%`, '--arriba': `${(y(v) / 28) * 100}%` })} />))}
    </div>
  );
}
