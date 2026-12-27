'use client';

/**
 * Con qué registros se hizo una revisión: lo que se marcó al registrarla, y nada más. Los que son de un día llevan a ese día.
 * - **Cuántos son** sale de lo que la revisión guardó. Cuáles, recién al pedirlos: es otra lectura, con el permiso de hoy.
 * - **Lo que cambió después se dice en cada uno:** lo que se abre hoy puede no ser lo que se miró ese día.
 */
import { cambioEnPalabras, COPY_EVIDENCIA_REGISTRADA, cuandoDeLaEvidencia, gruposDeLaEvidencia, nombreDeLaEvidencia, resumenDeLaEvidencia, type EvidenciaResuelta, type FormatoDeLaEvidencia } from '@be/domain';
import { useId, useState } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { fechaEnZona } from '../../../../../lib/formato';
import { useSuEvidencia, type DeQuien } from '../../../datos/revisiones';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Parte } from '../../../piezas/parte';
import { hrefDeFicha, hrefDelDia } from '../rutas';
import { DOMINIO, type RevisionHecha } from './lectura';
import { elDiaCorto } from './tiempo';

export function LosRegistros({ quien, revision: r, hoy }: { quien: DeQuien; revision: RevisionHecha; hoy: string }) {
  const id = useId();
  const [abierta, setAbierta] = useState(false);
  const { lectura, releer } = useSuEvidencia(quien, r.area, abierta ? r.id : null);
  const partes = resumenDeLaEvidencia(r.registros, DOMINIO[r.area]);
  if (partes.length === 0) {
    // Con informe, lo examinado son sus hallazgos: decir que no guardó nada sería falso.
    return r.informe ? null : (
      <Parte titulo="Con qué registros">
        <p className="be-rev-texto be-rev-texto--tenue">No se marcó ninguno al registrarla.</p>
      </Parte>
    );
  }
  return (
    <section className="be-parte">
      <div className="be-parte__cabeza">
        <h3>Con qué registros</h3>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={abierta} aria-controls={id} onClick={() => setAbierta(!abierta)}>
          {abierta ? 'Ocultar' : 'Ver cuáles'}
          <span className="visualmente-oculto"> los registros que se marcaron</span>
        </button>
      </div>
      <p className="be-rev-texto">{partes.join(' · ')}</p>
      <div id={id} hidden={!abierta}>
        {abierta && lectura.tipo === 'cargando' ? <span className="be-espera be-rev-registros--que-vienen" aria-hidden="true" /> : null}
        {abierta && lectura.tipo === 'falla' ? (
          lectura.motivo === 'NO_ESTA' || lectura.motivo === 'SIN_AREA' ? (
            <p className="be-nota">Ahora no se pueden ver: cambió tu acceso.</p>
          ) : (
            <Falla texto={textoDelPorQue(lectura.motivo, 'esos registros')} reintentar={releer} />
          )
        ) : null}
        {abierta && lectura.tipo === 'lista' ? <Cuales items={lectura.valor} personaId={quien.id} zona={quien.zona} revision={r} hoy={hoy} /> : null}
      </div>
    </section>
  );
}

/** Los registros van por día: son muchos, y cada día se abre entero. */
function Cuales({ items, personaId, zona, revision: { area }, hoy }: { items: readonly EvidenciaResuelta[]; personaId: string; zona: string; revision: RevisionHecha; hoy: string }) {
  const formato: FormatoDeLaEvidencia = { dia: (f) => elDiaCorto(f, hoy), momento: (i) => fechaEnZona(i, zona) };
  const grupos = gruposDeLaEvidencia(items, DOMINIO[area]);
  if (grupos.length === 0) return <p className="be-nota">{COPY_EVIDENCIA_REGISTRADA.sinEvidencia}</p>;
  return grupos.map((g) => (
    <div key={g.clave} className="be-rev-registros">
      <h4>{g.titulo}</h4>
      <ul className="be-por-hacer">
        {g.clave === 'REGISTROS'
          ? porDia(g.items).map(([dia, suyos]) => (
              <li key={dia}>
                <p>
                  <strong>{elDiaCorto(dia, hoy)}</strong>
                  <small>{suyos.map(nombreDeLaEvidencia).join(', ')}</small>
                  <Despues items={suyos} formato={formato} />
                </p>
                <Enlace href={hrefDelDia(personaId, area, dia)} className="be-boton be-boton--secundario be-boton--compacto">
                  Abrir<span className="visualmente-oculto"> el {elDiaCorto(dia, hoy)}</span>
                </Enlace>
              </li>
            ))
          : g.items.map((i) => {
              const cuando = cuandoDeLaEvidencia(i, formato);
              const deUnPlan = i.what?.kind === 'PLAN_VERSION' && i.state === 'AVAILABLE';
              return (
                <li key={`${i.reference.type}|${i.reference.id}`}>
                  <p>
                    <strong>{nombreDeLaEvidencia(i)}</strong>
                    {cuando ? <small>{cuando}</small> : null}
                    <Despues items={[i]} formato={formato} />
                  </p>
                  {deUnPlan ? (
                    <Enlace href={hrefDeFicha(personaId, area, 'plan', { version: i.reference.id })} className="be-boton be-boton--secundario be-boton--compacto">
                      Abrir<span className="visualmente-oculto"> {nombreDeLaEvidencia(i)}</span>
                    </Enlace>
                  ) : null}
                </li>
              );
            })}
      </ul>
    </div>
  ));
}
function porDia(items: readonly EvidenciaResuelta[]): [string, EvidenciaResuelta[]][] {
  const dias = new Map<string, EvidenciaResuelta[]>();
  for (const i of items) if (i.occurredDate) dias.set(i.occurredDate, [...(dias.get(i.occurredDate) ?? []), i]);
  return [...dias.entries()].sort(([a], [b]) => b.localeCompare(a));
}
const Despues = ({ items, formato }: { items: readonly EvidenciaResuelta[]; formato: FormatoDeLaEvidencia }) => items.flatMap((i) => i.changesAfterReview.map((c) => <small key={`${i.reference.id}|${c.kind}|${c.at}`}>{cambioEnPalabras(c, i, formato)}</small>));
