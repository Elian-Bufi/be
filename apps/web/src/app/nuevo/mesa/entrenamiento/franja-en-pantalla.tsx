'use client';

/**
 * La franja: a la izquierda, de cuándo a cuándo va el plan y cómo pide el esfuerzo (tocarlo abre «Configurar el plan»); al lado, cada
 * fase con el ancho de sus semanas y, en cada una, los kilos que pide (`franja.ts`).
 * - **Se elige una fase** tocándola o con ← y →. Con Alt y la flecha, la fase se corre de lugar.
 * - **El lápiz** abre su ventana: el nombre, las semanas, qué busca, la nota tuya, copiarla, moverla o quitarla.
 * - **El valor de cada semana** está escrito encima si entra; si no, al pasar por ella. El lector de pantalla los tiene todos.
 */
import { conLaUltimaFaseRecortada, finDelPlan, semanasDeMas, semanasQueSumanLasFases } from '@be/domain';
import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ExplicacionAPedido } from '../../../../components/explicacion-a-pedido';
import { Icono } from '../../../../components/icono';
import { MenuDeAcciones } from '../../../../components/menu-de-acciones';
import { diaCivil, rangoCivil } from '../../../../lib/formato';
import { faseConLaTecla } from '../../../pro/advisees/training/barra-de-fases';
import { intensidadElegida } from '../../../pro/advisees/training/intensidad-del-plan';
import { useMedida } from '../../piezas/usar-medida';
import { cabeOtraFase, duplicarFase, moverFase, sumarFase } from './cambios';
import { enSemanas } from './semanas';
import { useMesa } from './contexto';
import { altosDeLaFranja, enToneladas, type FaseDeLaFranja, type SemanaDeLaFranja } from './franja';

const nuevoId = () => crypto.randomUUID();
/** En rem: desde qué ancho de semana entra escrito su valor, y desde cuál su número. */
const ENTRA = { valor: 2.75, numero: 1.125 } as const;
const COMO_SE_PIDE = { RIR: 'en RIR', RPE: 'en RPE', PERCENT_RM: 'en % del 1RM', NONE: 'sin pedir esfuerzo' } as const;

const loDeLaSemana = (s: SemanaDeLaFranja): string => [s.kilos === null ? 'sin cargas escritas' : enToneladas(s.kilos), ...(s.descarga ? ['descarga'] : []), ...(s.fuera ? ['fuera del plan'] : [])].join(', ');

export function Franja({ alDeshacer, alRehacer }: { alDeshacer: () => void; alRehacer: () => void }) {
  const { borrador, lugar, franja: fases, abrir, cambiar, persona } = useMesa();
  const { estado } = borrador;
  const sinCarga = fases.reduce((n, f) => n + f.sinCarga, 0);
  const mirada = fases[lugar.fase];
  const sumar = () => {
    cambiar((e) => sumarFase(e, nuevoId));
    abrir({ que: 'fase', fase: estado.bloques.length });
  };
  const copiar = () => {
    const c = duplicarFase(estado, lugar.fase, nuevoId);
    cambiar(() => c, { que: `Sumaste «${c.nombre}», copia de «${mirada!.nombre}».${c.sinDias ? ' Sus días no se copiaron: sin fechas, las dos fases irían a la vez.' : ''}` });
  };
  return (
    <section className="be-mesaent__franja" aria-label="El plan y sus fases">
      <Datos />
      <div className="be-mesaent__tira">
        <Fases fases={fases} />
        {estado.bloques.length === 0 || !mirada ? (
          <button type="button" className="be-boton be-boton--secundario" onClick={sumar}>
            <Icono nombre="mas" tamano={18} />
            Sumar una fase
          </button>
        ) : cabeOtraFase(estado) ? (
          <span className="be-mesaent__sumar">
            <MenuDeAcciones
              conCartel={false}
              rotulo="Sumar una fase"
              icono="mas"
              acciones={[
                { clave: 'copia', texto: `Copiar «${mirada.nombre}»`, detalle: 'Con sus sesiones, justo después', icono: <Icono nombre="duplicar" tamano={18} />, alElegir: copiar },
                { clave: 'vacia', texto: 'Una fase vacía', detalle: 'Al final del plan', icono: <Icono nombre="mas" tamano={18} />, alElegir: sumar },
              ]}
            />
          </span>
        ) : null}
        <ExplicacionAPedido nombre="Qué son los kilos de cada semana" como="div" lugar="esquina" conCartel={false}>
          <p className="nota">Son los kilos que pide el plan esa semana: series por repeticiones por la carga escrita, con la progresión ya aplicada y las veces que va cada sesión. No es lo que hizo.</p>
          <p className="nota">Las aproximaciones no suman, y una carga «por mancuerna» cuenta como está escrita. La semana rayada es de descarga.</p>
          {sinCarga > 0 ? <p className="nota">{sinCarga === 1 ? 'Hay 1 ejercicio sin carga escrita: no suma.' : `Hay ${sinCarga} ejercicios sin carga escrita: no suman.`}</p> : null}
        </ExplicacionAPedido>
      </div>
      <div className="be-mesaent__hacer">
        <button type="button" className="be-redondo" aria-label="Deshacer" disabled={!borrador.sePuedeDeshacer} onClick={alDeshacer}>
          <Icono nombre="deshacer" />
        </button>
        <button type="button" className="be-redondo be-mesaent__rehacer" aria-label="Rehacer" disabled={!borrador.sePuedeRehacer} onClick={alRehacer}>
          <Icono nombre="deshacer" />
        </button>
        <MenuDeAcciones
          conCartel={false}
          rotulo={persona ? 'Más del plan' : 'Más de la plantilla'}
          acciones={[
            { clave: 'configurar', texto: persona ? 'Configurar el plan…' : 'Nombre y configuración…', icono: <Icono nombre="engranaje" tamano={18} />, alElegir: () => abrir({ que: 'configurar' }) },
            ...(persona ? [{ clave: 'almanaque', texto: 'El almanaque', icono: <Icono nombre="calendario" tamano={18} />, alElegir: () => abrir({ que: 'almanaque' }) }] : []),
            { clave: 'desde', texto: 'Empezar desde otro punto…', detalle: persona ? 'Su plan de hoy, una plantilla o en blanco' : 'Una estructura o en blanco', icono: <Icono nombre="plantillas" tamano={18} />, alElegir: () => abrir({ que: 'desde' }) },
            { clave: 'descartar', texto: persona ? 'Descartar el borrador…' : 'Descartar lo preparado…', icono: <Icono nombre="cerrar" tamano={18} />, alElegir: () => abrir({ que: 'descartar' }) },
          ]}
        />
      </div>
      <LoQueSobra />
    </section>
  );
}

function Datos() {
  const { borrador, abrir, persona } = useMesa();
  const { planificacion: p, notacion } = borrador.estado;
  if (!persona) {
    return (
      <button type="button" className="be-mesaent__datos" onClick={() => abrir({ que: 'configurar' })}>
        <strong>{p.weeks ? enSemanas(p.weeks) : 'Sin semanas'}</strong>
        <span>{COMO_SE_PIDE[intensidadElegida(p, notacion)]}</span>
        <Icono nombre="engranaje" tamano={18} />
        <span className="visualmente-oculto">. Nombre y configuración</span>
      </button>
    );
  }
  const cuando = !p.startDate ? 'Sin fecha de inicio' : p.weeks ? rangoCivil(p.startDate, finDelPlan(p.startDate, p.weeks)) : `Desde el ${diaCivil(p.startDate)}`;
  return (
    <button type="button" className="be-mesaent__datos" onClick={() => abrir({ que: 'configurar' })}>
      <strong data-falta={p.startDate ? undefined : ''}>{cuando}</strong>
      <span>{[p.weeks ? enSemanas(p.weeks) : null, COMO_SE_PIDE[intensidadElegida(p, notacion)]].filter(Boolean).join(' · ')}</span>
      {p.goal ? <span className="be-mesaent__objetivo">{p.goal}</span> : null}
      <Icono nombre="engranaje" tamano={18} />
      <span className="visualmente-oculto">. Configurar el plan</span>
    </button>
  );
}

function Fases({ fases }: { fases: readonly FaseDeLaFranja[] }) {
  const { lugar, mirar, abrir, cambiar } = useMesa();
  const [ref, medida] = useMedida<HTMLOListElement>();
  const cuantas = fases.reduce((n, f) => n + f.semanas.length, 0);
  const porSemana = cuantas > 0 ? medida.ancho / medida.rem / cuantas : 0;
  const alto = altosDeLaFranja(fases);
  const alTeclear = (e: KeyboardEvent<HTMLOListElement>) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    const paso = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const a = e.altKey ? (paso !== 0 ? lugar.fase + paso : null) : faseConLaTecla(lugar.fase, fases.length, e.key);
    if (a === null) return;
    e.preventDefault();
    if (a === lugar.fase || !fases[a]) return;
    if (e.altKey) cambiar((x) => moverFase(x, lugar.fase, a), { que: `Pasaste «${fases[lugar.fase]!.nombre}» al lugar ${a + 1}.` });
    else mirar({ fase: a, micro: null, sesion: 0 });
    ref.current?.querySelectorAll<HTMLButtonElement>('.be-mesaent__fase > button:first-child')[a]?.focus();
  };
  if (fases.length === 0) return null;
  return (
    <ol ref={ref} className="be-mesaent__fases" onKeyDown={alTeclear} data-valores={porSemana >= ENTRA.valor ? '' : undefined} data-numeros={porSemana >= ENTRA.numero ? '' : undefined}>
      {fases.map((f) => (
        <UnaFase key={f.posicion} fase={f} alto={alto} elegida={f.posicion === lugar.fase} alElegir={() => mirar({ fase: f.posicion, micro: null, sesion: 0 })} alEditar={() => abrir({ que: 'fase', fase: f.posicion })} />
      ))}
    </ol>
  );
}

function UnaFase({ fase: f, alto, elegida, alElegir, alEditar }: { fase: FaseDeLaFranja; alto: (s: SemanaDeLaFranja) => number; elegida: boolean; alElegir: () => void; alEditar: () => void }) {
  const [sobre, setSobre] = useState<SemanaDeLaFranja | null>(null);
  return (
    <li className="be-mesaent__fase" data-elegida={elegida ? '' : undefined} style={{ '--fase': `var(--fase-${f.color})`, flexGrow: f.semanas.length } as CSSProperties}>
      <button type="button" aria-pressed={elegida} onClick={alElegir} onPointerLeave={() => setSobre(null)}>
        <span className="be-mesaent__fase-nombre">
          <strong>{f.nombre}</strong>
          <small data-falta={f.cuantas === null ? '' : undefined}>{sobre ? `sem. ${sobre.numero}: ${loDeLaSemana(sobre)}` : f.cuantas === null ? 'sin semanas' : `${f.cuantas} sem.`}</small>
        </span>
        <span className="be-mesaent__semanas" aria-hidden="true">
          {f.semanas.map((s) => (
            <span key={s.numero} data-descarga={s.descarga ? '' : undefined} data-fuera={s.fuera ? '' : undefined} data-hoy={s.esHoy ? '' : undefined} onPointerEnter={() => setSobre(s)}>
              <i>{s.kilos === null ? '' : enToneladas(s.kilos)}</i>
              <b className="be-en-punta" style={{ '--alto': alto(s) } as CSSProperties} />
              <em>{s.numero}</em>
            </span>
          ))}
        </span>
        <span className="visualmente-oculto">. {f.semanas.map((s) => `Semana ${s.numero}: ${loDeLaSemana(s)}`).join('. ')}.</span>
      </button>
      {elegida ? (
        <button type="button" className="be-mesaent__lapiz" aria-label={`Editar la fase «${f.nombre}»`} onClick={alEditar}>
          <Icono nombre="a-mano" tamano={15} />
        </button>
      ) : null}
    </li>
  );
}

/** Las fases pasan del fin del plan: así no se puede activar. Se arregla desde acá, de las dos formas posibles. */
function LoQueSobra() {
  const { borrador, cambiar } = useMesa();
  const { planificacion: p, bloques } = borrador.estado;
  if (semanasDeMas(p, bloques) === 0) return null;
  const suman = semanasQueSumanLasFases(p, bloques);
  const recortada = conLaUltimaFaseRecortada(p, bloques);
  return (
    <p className="be-mesaent__sobra">
      <Icono nombre="aviso" tamano={18} />
      <span>
        Las fases suman {enSemanas(suman)} y el plan dura {p.weeks}: lo rayado queda afuera, y así no se puede activar.
      </span>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => cambiar((e) => ({ ...e, planificacion: { ...e.planificacion, weeks: suman } }), { que: `El plan ahora dura ${enSemanas(suman)}.` })}>
        Alargar el plan a {suman}
      </button>
      {recortada ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => cambiar((e) => ({ ...e, planificacion: recortada }), { que: 'Acortaste la última fase.' })}>
          Acortar la última fase
        </button>
      ) : null}
    </p>
  );
}
