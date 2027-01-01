'use client';

/**
 * Lo que se decide al revisar: el resultado con lo que hace, por qué, qué sigue ahora y cuándo se vuelve a mirar. Las reglas de la fecha
 * son las de siempre (`cuando-la-revisas.ts`).
 * - **Nada viene elegido.** El ciclo de la vez anterior se dice como dato, no como una opción marcada.
 * - **Cerrar el seguimiento no lleva próxima,** y en lugar de qué sigue pide con qué se cierra.
 */
import { ETIQUETA_DE_RESULTADO } from '@be/domain';
import { useId, type ReactNode } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { Icono } from '../../../../../../components/icono';
import { admiteSinFecha, cicloAcordadoAntes, claveDeLaEleccion, COPY_CUANDO, eleccionAlCambiarElResultado, fechaQueResulta, SEMANAS_DE_LAS_OPCIONES, sePregunta, sumarDias, type EleccionDeLaProxima } from '../../../../../../lib/cuando-la-revisas';
import { diaConSuSemana } from '../../../../../../lib/formato';
import { queHaceElBoton } from '../../../../../pro/advisees/aplicar-la-revision';
import { Campo } from '../../../../piezas/campo';
import { loQueRigeHoy, type Resultado, type RevisionHecha } from '../lectura';
import { LUGAR, type LoEscrito, type LoQueFalta } from './reglas';

/** Los seis, de a dos por renglón. */
const RESULTADOS: readonly Resultado[] = ['MAINTAIN', 'ADJUST', 'REPLACE', 'CHANGE_OBJECTIVE', 'RESCHEDULE_REVIEW', 'FINALIZE'];
/** Lo que acepta BE en cada uno. */
const MAXIMO = { porQue: 4000, sigue: 2000 } as const;

export function LoQueDecidis({
  escrito: e,
  anteriores,
  rige,
  hoy,
  falta,
  quieto,
  alCambiar,
  children,
}: {
  escrito: LoEscrito;
  /** Las de esa área, para decir cada cuánto se acordó antes. */
  anteriores: readonly RevisionHecha[];
  /** Para cuándo está acordada hoy la próxima: sigue así hasta que esta se aplique. */
  rige: string | null;
  hoy: string;
  falta: readonly LoQueFalta[];
  quieto: boolean;
  alCambiar: (cambio: (e: LoEscrito) => LoEscrito) => void;
  /** Lo que se pide al cambiar el objetivo. */
  children: ReactNode;
}) {
  const id = useId();
  const queFalta = (lugar: string): string | null => falta.find((f) => f.lugar === lugar)?.texto ?? null;
  const elegir = (resultado: Resultado) => alCambiar((x) => ({ ...x, resultado, cuando: eleccionAlCambiarElResultado(x.cuando, resultado) }));
  const cierra = e.resultado === 'FINALIZE';
  const conObjetivo = e.resultado === 'CHANGE_OBJECTIVE';
  return (
    <section className="be-revisar__parte" aria-labelledby={`${id}-titulo`}>
      <div className="be-revisar__titulo">
        <h3 id={`${id}-titulo`}>Lo que decidís</h3>
      </div>
      <fieldset className="be-revisar-resultados" aria-describedby={`${id}-que-hace`} disabled={quieto}>
        <legend className="visualmente-oculto">Qué decidís</legend>
        {RESULTADOS.map((r, i) => (
          <label key={r} className="be-revisar-resultado">
            <input id={i === 0 ? LUGAR.resultado : undefined} type="radio" name={`${id}-resultado`} checked={e.resultado === r} onChange={() => elegir(r)} />
            {ETIQUETA_DE_RESULTADO[r]}
          </label>
        ))}
      </fieldset>
      <p id={`${id}-que-hace`} className="be-nota">
        {e.resultado ? queHaceElBoton(e.resultado).linea : 'Hasta que la apliques, el plan no cambia.'}
      </p>
      <Error texto={queFalta(LUGAR.resultado)} />
      {conObjetivo ? children : null}
      <Campo id={LUGAR.porQue} etiqueta="Por qué" renglones={2} valor={e.porQue} maximo={MAXIMO.porQue} deshabilitado={quieto} error={queFalta(LUGAR.porQue)} ayuda={[conObjetivo ? 'Queda con la revisión y con el objetivo nuevo.' : null, e.porQue ? null : 'También lo lee en su app.'].filter(Boolean).join(' ') || null} alCambiar={(porQue) => alCambiar((x) => ({ ...x, porQue }))} />
      <Campo id={LUGAR.sigue} etiqueta={cierra ? 'Con qué se cierra' : 'Qué sigue ahora'} renglones={2} valor={e.sigue} maximo={MAXIMO.sigue} deshabilitado={quieto} error={queFalta(LUGAR.sigue)} alCambiar={(sigue) => alCambiar((x) => ({ ...x, sigue }))} />
      {e.resultado === null || sePregunta(e.resultado) ? <LaProxima cuando={e.cuando} conSinFecha={e.resultado === null || admiteSinFecha(e.resultado)} anteriores={anteriores} rige={rige} hoy={hoy} falta={queFalta(LUGAR.cuando)} quieto={quieto} alElegir={(cuando) => alCambiar((x) => ({ ...x, cuando }))} /> : null}
    </section>
  );
}

function LaProxima({ cuando, conSinFecha, anteriores, rige, hoy, falta, quieto, alElegir }: { cuando: EleccionDeLaProxima; conSinFecha: boolean; anteriores: readonly RevisionHecha[]; rige: string | null; hoy: string; falta: string | null; quieto: boolean; alElegir: (e: EleccionDeLaProxima) => void }) {
  const id = useId();
  const fecha = fechaQueResulta(cuando, hoy);
  const antes = cicloAcordadoAntes(anteriores.map((r) => ({ dia: r.dia, acordada: r.proxima })));
  const opciones: readonly { readonly clave: string; readonly texto: string; readonly seOye?: string; readonly eleccion: EleccionDeLaProxima }[] = [
    ...SEMANAS_DE_LAS_OPCIONES.map((semanas) => ({ clave: `en-${semanas}`, texto: semanas === 1 ? '1 semana' : String(semanas), ...(semanas === 1 ? {} : { seOye: 'semanas' }), eleccion: { tipo: 'EN_SEMANAS', semanas } as const })),
    { clave: 'fecha', texto: 'Otra fecha', eleccion: { tipo: 'FECHA', fecha: fecha ?? '' } },
    ...(conSinFecha ? [{ clave: 'sin-fecha', texto: 'Sin fecha', eleccion: { tipo: 'SIN_FECHA' } as const }] : []),
  ];
  const elegida = claveDeLaEleccion(cuando, hoy);
  return (
    <div className="be-revisar-cuando">
      <span className="be-revisar-cuando__que" aria-hidden="true">
        Próxima revisión
      </span>
      <fieldset className="be-segmento be-segmento--entero" disabled={quieto}>
        <legend className="visualmente-oculto">Próxima revisión</legend>
        {opciones.map((o, i) => (
          <label key={o.clave} className="be-segmento__opcion">
            <input id={i === 0 ? LUGAR.cuando : undefined} type="radio" name={id} checked={elegida === o.clave} onChange={() => alElegir(o.eleccion)} />
            {o.texto}
            {o.seOye ? <span className="visualmente-oculto"> {o.seOye}</span> : null}
          </label>
        ))}
      </fieldset>
      {cuando.tipo === 'FECHA' ? <CampoDeFecha id={`${id}-fecha`} etiqueta={COPY_CUANDO.laFecha} value={cuando.fecha} hoy={hoy} min={sumarDias(hoy, 1)} onChange={(f) => alElegir({ tipo: 'FECHA', fecha: f })} /> : null}
      <p className="be-nota" aria-live="polite">
        {fecha ? `El ${diaConSuSemana(fecha)}, cuando la apliques. ${loQueRigeHoy(rige, fecha, hoy)}` : cuando.tipo === 'SIN_FECHA' ? COPY_CUANDO.efectoSinFecha('REVISION', false) : (antes ? COPY_CUANDO.cicloAntes(antes) : 'Todavía no elegiste cuándo.')}
      </p>
      {/* Con el nombre que tiene la opción acá: «Sin fecha». */}
      <Error texto={falta === COPY_CUANDO.falta ? 'Elegí cuándo la revisás, o «Sin fecha».' : falta} />
    </div>
  );
}

const Error = ({ texto }: { texto: string | null }) =>
  texto ? (
    <p className="be-campo__error" role="alert">
      <Icono nombre="aviso" tamano={15} />
      {texto}
    </p>
  ) : null;
