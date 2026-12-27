'use client';

/**
 * Una pregunta y con qué se contesta: tocando, siempre que se pueda. Lo que contestó la vez pasada se marca en la opción o, si se
 * escribe, se lee al lado con «Sigue igual»; nunca viene elegido, porque lo que vale es lo que dice hoy.
 */
import {
  ayudaDeLaPregunta,
  COPY_FORMULARIOS_V2 as V,
  LARGO_MAXIMO_DE_ALIMENTO,
  LARGO_MAXIMO_DE_OTRO,
  leerNumero,
  motivoDeNumeroIlegible,
  type CampoDePlantillaV2,
  type SubcampoDeLista,
  type ValorDeRespuestaV2,
  type ValorDeSubcampo,
} from '@be/domain';
import { useId, useState, type ReactNode } from 'react';
import { ExplicacionAPedido } from '../../../../../components/explicacion-a-pedido';
import { Icono } from '../../../../../components/icono';
import { numeroEnCampo } from '../../../../../lib/formato';
import { alternarOpcionMultiple, lineasDeValor } from '../../../../pro/advisees/forms/formulario-de-inicio';
import { Campo } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { Pastillas, type Pastilla } from '../../../piezas/pastillas';
import { claveDeLoEscrito, comoSeRecuerda, leerHora, loQueNoDiceElPunto, vaAlCostado, type Escritos, type LoDeAntes } from './cargar';

type Valor<T extends ValorDeRespuestaV2['type']> = Extract<ValorDeRespuestaV2, { type: T }>;
type CampoDe<T extends CampoDePlantillaV2['dataType']> = Extract<CampoDePlantillaV2, { dataType: T }>;
const SI_O_NO: readonly { readonly valor: 'si' | 'no'; readonly texto: string }[] = [
  { valor: 'si', texto: 'Sí' },
  { valor: 'no', texto: 'No' },
];

export interface AlContestar {
  readonly escritos: Escritos;
  /** `null`: sin responder. */
  readonly alResponder: (valor: ValorDeRespuestaV2 | null) => void;
  /** Lo que se escribió y todavía no se entiende; `null`, ya se entiende. */
  readonly alEscribir: (clave: string, texto: string | null) => void;
  readonly alQuitarElRenglon: (pregunta: string, renglon: number) => void;
}
type DeUnCampo<T extends CampoDePlantillaV2['dataType']> = AlContestar & { readonly campo: CampoDe<T>; readonly valor: ValorDeRespuestaV2 | undefined; readonly antes: ValorDeRespuestaV2 | null };

export function Pregunta({
  campo,
  valor,
  antes,
  dia,
  necesaria,
  mensajes,
  tope,
  ...al
}: AlContestar & {
  campo: CampoDePlantillaV2;
  valor: ValorDeRespuestaV2 | undefined;
  antes: LoDeAntes | null;
  dia: (iso: string) => string;
  necesaria: boolean;
  /** Lo que hay que corregir. */
  mensajes: readonly string[];
  /** «Hasta 4, por lo que marcaste en…». */
  tope: string | null;
}) {
  const id = useId();
  const ayuda = ayudaDeLaPregunta(campo).aLaVista;
  const recuerda = comoSeRecuerda(campo);
  const seLee = !antes ? null : recuerda === 'escrito' ? antes.valor : loQueNoDiceElPunto(campo, antes.valor);
  return (
    <li className="be-charla__pregunta" data-costado={vaAlCostado(campo) ? '' : undefined} data-pregunta={campo.fieldCode}>
      <i className="be-charla__punto" data-lista={valor ? '' : undefined} data-necesaria={necesaria ? '' : undefined}>
        {valor ? <Icono nombre="tilde" tamano={15} /> : null}
      </i>
      <div>
        <h4 id={`${id}-pregunta`}>{campo.label}</h4>
        {ayuda || tope ? <p className="be-nota">{[ayuda, tope].filter(Boolean).join(' ')}</p> : null}
        {antes && !valor && recuerda !== 'punto' ? (
          <p className="be-charla__la-otra-vez">
            <span>
              {seLee ? (
                <>
                  <small>El {dia(antes.dia)}</small> {campo.dataType === 'LIST' ? `\n${lineasDeValor(campo, seLee).join('\n')}` : lineasDeValor(campo, seLee).join(' · ')}
                </>
              ) : (
                '¿Todo como la vez pasada?'
              )}
            </span>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => al.alResponder(antes.valor)}>
              Sigue igual
              <span className="visualmente-oculto">: {campo.label}</span>
            </button>
          </p>
        ) : null}
        {mensajes.map((m) => (
          <p key={m} className="be-campo__error">
            <Icono nombre="aviso" tamano={15} />
            {m}
          </p>
        ))}
      </div>
      <div role="group" aria-labelledby={`${id}-pregunta`}>
        <Contestar {...al} campo={campo} valor={valor} antes={antes?.valor ?? null} />
      </div>
      {campo.purpose ? (
        <ExplicacionAPedido nombre={`Para qué se le pregunta: ${campo.label}`} lugar="esquina" conCartel={false}>
          {campo.purpose}
        </ExplicacionAPedido>
      ) : null}
    </li>
  );
}

function Contestar({ campo, ...p }: AlContestar & { campo: CampoDePlantillaV2; valor: ValorDeRespuestaV2 | undefined; antes: ValorDeRespuestaV2 | null }) {
  switch (campo.dataType) {
    case 'TEXT':
      return <DeTexto {...p} campo={campo} />;
    case 'NUMBER':
      return <DeNumero {...p} campo={campo} />;
    case 'BOOLEAN':
      return <DeSiONo {...p} campo={campo} />;
    case 'CHOICE':
    case 'MULTI_CHOICE':
      return <DeOpciones {...p} campo={campo} />;
    case 'LIST':
      return <DeLista {...p} campo={campo} />;
    case 'MATRIX':
      return <DeTabla {...p} campo={campo} />;
    case 'FOODS':
      return <DeAlimentos {...p} campo={campo} />;
    case 'TIMES':
      return <DeHorarios {...p} campo={campo} />;
  }
}

/** El punto de la opción que eligió la vez pasada. */
const laDeAntes: ReactNode = (
  <>
    <i className="be-charla__antes" aria-hidden="true" />
    <span className="visualmente-oculto">Lo contestó la vez pasada: </span>
  </>
);
const conLaDeAntes = <V extends string>(opciones: readonly { readonly valor: V; readonly texto: string }[], antes: readonly string[], extra?: (v: V) => Partial<Pastilla<V>>): Pastilla<V>[] =>
  opciones.map((o) => ({ ...o, ...(antes.includes(o.valor) ? { icono: laDeAntes } : {}), ...extra?.(o.valor) }));
const deLaPlantilla = (opciones: readonly { readonly code: string; readonly label: string }[]) => opciones.map((o) => ({ valor: o.code, texto: o.label }));

// ─── Tocando ──────────────────────────────────────────────────────────────────────────────────

function DeSiONo({ campo, valor, antes, alResponder }: DeUnCampo<'BOOLEAN'>) {
  const elegida = valor?.type === 'BOOLEAN' ? (valor.yes ? 'si' : 'no') : null;
  return (
    <Pastillas
      etiqueta={campo.label}
      opciones={conLaDeAntes(SI_O_NO, antes?.type === 'BOOLEAN' ? [antes.yes ? 'si' : 'no'] : [])}
      elegidas={elegida ? [elegida] : []}
      alTocar={(v) => alResponder(v === elegida ? null : { type: 'BOOLEAN', yes: v === 'si' })}
    />
  );
}

const lasElegidas = (v: ValorDeRespuestaV2 | null | undefined): readonly string[] => (v?.type === 'CHOICE' ? [v.option] : v?.type === 'MULTI_CHOICE' ? v.options : []);

function DeOpciones({ campo, valor, antes, alResponder }: DeUnCampo<'CHOICE' | 'MULTI_CHOICE'>) {
  const elegidas = lasElegidas(valor);
  const otro = valor?.type === 'CHOICE' || valor?.type === 'MULTI_CHOICE' ? valor.otherText : null;
  const conOtro = campo.otherOptionCode !== null && elegidas.includes(campo.otherOptionCode);
  const dejar = (opciones: readonly string[], texto: string | null) => {
    if (opciones.length === 0) return alResponder(null);
    const otherText = campo.otherOptionCode !== null && opciones.includes(campo.otherOptionCode) ? texto : null;
    alResponder(campo.dataType === 'CHOICE' ? { type: 'CHOICE', option: opciones[0]!, otherText } : { type: 'MULTI_CHOICE', options: [...opciones], otherText });
  };
  const alTocar = (v: string) => dejar(campo.dataType === 'MULTI_CHOICE' ? alternarOpcionMultiple(campo, elegidas, v) : elegidas.includes(v) ? [] : [v], otro);
  const lleno = campo.dataType === 'MULTI_CHOICE' && campo.maxSelected !== null && elegidas.length >= campo.maxSelected;
  return (
    <>
      <Pastillas
        etiqueta={campo.label}
        opciones={conLaDeAntes(deLaPlantilla(campo.options), lasElegidas(antes), (v) => ({ apagada: lleno && !elegidas.includes(v) && !(campo.dataType === 'MULTI_CHOICE' && campo.exclusiveOptionCodes.includes(v)) }))}
        elegidas={elegidas}
        alTocar={alTocar}
      />
      {conOtro ? <Campo etiqueta={V.cualOtro} opcional valor={otro ?? ''} alCambiar={(t) => dejar(elegidas, t.trim() ? t : null)} maximo={LARGO_MAXIMO_DE_OTRO} /> : null}
    </>
  );
}

/** Una tabla: en cada renglón se toca una. */
function DeTabla({ campo, valor, antes, alResponder }: DeUnCampo<'MATRIX'>) {
  const celdas = valor?.type === 'MATRIX' ? valor.cells : [];
  const deAntes = antes?.type === 'MATRIX' ? antes.cells : [];
  const enOrden = (c: Valor<'MATRIX'>['cells']) => campo.rows.flatMap((f) => c.filter((x) => x.row === f.code));
  return (
    <ul className="be-charla__tabla">
      {campo.rows.map((f) => {
        const elegida = celdas.find((c) => c.row === f.code)?.column ?? null;
        return (
          <li key={f.code}>
            <span aria-hidden="true">{f.label}</span>
            <Pastillas
              etiqueta={f.label}
              opciones={conLaDeAntes(deLaPlantilla(campo.columns), deAntes.flatMap((c) => (c.row === f.code ? [c.column] : [])))}
              elegidas={elegida ? [elegida] : []}
              alTocar={(v) => {
                const otras = celdas.filter((c) => c.row !== f.code);
                const cells = v === elegida ? otras : enOrden([...otras, { row: f.code, column: v }]);
                alResponder(cells.length > 0 ? { type: 'MATRIX', cells } : null);
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}

// ─── Escribiendo ──────────────────────────────────────────────────────────────────────────────

const oculta = (texto: string) => <span className="visualmente-oculto">{texto}</span>;

function DeTexto({ campo, valor, alResponder }: DeUnCampo<'TEXT'>) {
  const ejemplo = ayudaDeLaPregunta(campo).deMuestra;
  return <Campo etiqueta={oculta(campo.label)} ayuda={ejemplo} valor={valor?.type === 'TEXT' ? valor.text : ''} alCambiar={(t) => alResponder(t.trim() ? { type: 'TEXT', text: t } : null)} maximo={campo.maxLength} renglones={campo.multiline ? 2 : 1} />;
}

/** Algo escrito que se lee como otra cosa: un número o una hora. Mientras no se entiende, no es una respuesta. */
function DeUnDato<V>({
  etiqueta,
  unidad = null,
  corto = false,
  valor,
  leer,
  escribir,
  porQueNo,
  escrito,
  alCambiar,
}: {
  etiqueta: ReactNode;
  unidad?: string | null;
  corto?: boolean;
  valor: V | undefined;
  leer: (texto: string) => V | null;
  escribir: (valor: V) => string;
  porQueNo: (texto: string) => string;
  /** Lo que no se entendió, si quedó algo. */
  escrito: string | undefined;
  alCambiar: (valor: V | null, sinEntender: string | null) => void;
}) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [salio, setSalio] = useState(escrito !== undefined);
  const aLaVista = escrito ?? (valor === undefined ? '' : leer(texto) === valor ? texto : escribir(valor));
  const error = salio && escrito !== undefined ? porQueNo(escrito) : null;
  return (
    <div className="be-campo be-charla__dato" data-corto={corto ? '' : undefined}>
      <label htmlFor={id}>{etiqueta}</label>
      <span className="be-con-unidad">
        <input
          id={id}
          type="text"
          inputMode={corto ? 'text' : 'decimal'}
          autoComplete="off"
          maxLength={12}
          value={aLaVista}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const nuevo = e.target.value;
            setTexto(nuevo);
            setSalio(false);
            const leido = leer(nuevo);
            alCambiar(leido, leido === null && nuevo.trim() ? nuevo : null);
          }}
          onBlur={() => setSalio(true)}
        />
        {unidad ? <i>{unidad}</i> : null}
      </span>
      {error ? (
        <p id={`${id}-error`} className="be-campo__error" role="alert">
          <Icono nombre="aviso" tamano={15} />
          {error}
        </p>
      ) : null}
    </div>
  );
}

function DeNumero({ campo, valor, escritos, alResponder, alEscribir }: DeUnCampo<'NUMBER'>) {
  const clave = claveDeLoEscrito(campo.fieldCode);
  return (
    <DeUnDato
      etiqueta={oculta(campo.label)}
      unidad={campo.unit}
      valor={valor?.type === 'NUMBER' ? valor.number : undefined}
      leer={leerNumero}
      escribir={numeroEnCampo}
      porQueNo={motivoDeNumeroIlegible}
      escrito={escritos[clave]}
      alCambiar={(n, sinEntender) => {
        alEscribir(clave, sinEntender);
        alResponder(n === null ? null : { type: 'NUMBER', number: n, unit: campo.unit });
      }}
    />
  );
}

function DeHorarios({ campo, valor, escritos, alResponder, alEscribir }: DeUnCampo<'TIMES'>) {
  const horas = valor?.type === 'TIMES' ? valor.times : [];
  return (
    <div className="be-charla__horas">
      {campo.parts.map((p) => {
        const clave = claveDeLoEscrito(campo.fieldCode, p.code);
        return (
          <DeUnDato
            key={p.code}
            etiqueta={p.label}
            corto
            valor={horas.find((h) => h.part === p.code)?.time}
            leer={leerHora}
            escribir={(h) => h}
            porQueNo={() => 'Escribí la hora así: 7:30 o 22.'}
            escrito={escritos[clave]}
            alCambiar={(hora, sinEntender) => {
              alEscribir(clave, sinEntender);
              const todas = [...horas.filter((h) => h.part !== p.code), ...(hora ? [{ part: p.code, time: hora }] : [])];
              const times = campo.parts.flatMap((x) => todas.filter((h) => h.part === x.code));
              alResponder(times.length > 0 ? { type: 'TIMES', times } : null);
            }}
          />
        );
      })}
    </div>
  );
}

// ─── Listas ───────────────────────────────────────────────────────────────────────────────────

type Renglon = Valor<'LIST'>['items'][number];

function DeLista({ campo, valor, escritos, alResponder, alEscribir, alQuitarElRenglon }: DeUnCampo<'LIST'>) {
  const items = valor?.type === 'LIST' ? valor.items : [];
  const dejar = (nuevos: readonly Renglon[]) => alResponder(nuevos.length > 0 ? { type: 'LIST', items: [...nuevos] } : null);
  const cambiar = (i: number, sub: string, v: ValorDeSubcampo | null) =>
    dejar(
      items.map((r, j) => {
        if (j !== i) return r;
        const { [sub]: _, ...otros } = r;
        return v === null ? otros : { ...otros, [sub]: v };
      }),
    );
  const nombre = campo.itemLabel.charAt(0).toLocaleUpperCase('es-AR') + campo.itemLabel.slice(1);
  return (
    <div className="be-charla__lista">
      {items.map((r, i) => (
        // Los renglones no tienen nombre propio: el lugar es lo único que los distingue.
        <section key={i} aria-label={`${nombre} ${i + 1}`}>
          <header>
            <h5>
              {nombre} {i + 1}
            </h5>
            <button
              type="button"
              className="be-redondo"
              aria-label={`${V.quitarRenglon(campo.itemLabel)} ${i + 1}`}
              onClick={() => {
                alQuitarElRenglon(campo.fieldCode, i);
                dejar(items.filter((_, j) => j !== i));
              }}
            >
              <Icono nombre="cerrar" tamano={18} />
            </button>
          </header>
          {campo.itemFields.map((s) => (
            <DeUnRenglon key={s.code} sub={s} valor={r[s.code]} escrito={escritos[claveDeLoEscrito(campo.fieldCode, `${i}.${s.code}`)]} alCambiar={(v) => cambiar(i, s.code, v)} alEscribir={(t) => alEscribir(claveDeLoEscrito(campo.fieldCode, `${i}.${s.code}`), t)} />
          ))}
        </section>
      ))}
      {items.length < campo.maxItems ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => dejar([...items, {}])}>
          <Icono nombre="mas" tamano={15} />
          {V.sumarRenglon(campo.itemLabel)}
        </button>
      ) : (
        <p className="be-nota">Entran hasta {campo.maxItems}.</p>
      )}
    </div>
  );
}

function DeUnRenglon({ sub, valor, escrito, alCambiar, alEscribir }: { sub: SubcampoDeLista; valor: ValorDeSubcampo | undefined; escrito: string | undefined; alCambiar: (v: ValorDeSubcampo | null) => void; alEscribir: (texto: string | null) => void }) {
  const etiqueta = (
    <>
      {sub.label}
      {sub.required ? null : <small> (opcional)</small>}
    </>
  );
  switch (sub.dataType) {
    case 'TEXT':
      return <Campo etiqueta={etiqueta} ayuda={sub.helpText ?? null} valor={typeof valor === 'string' ? valor : ''} alCambiar={(t) => alCambiar(t.trim() ? t : null)} maximo={sub.maxLength} />;
    case 'NUMBER':
      return (
        <DeUnDato
          etiqueta={etiqueta}
          unidad={sub.unit}
          valor={typeof valor === 'number' ? valor : undefined}
          leer={leerNumero}
          escribir={numeroEnCampo}
          porQueNo={motivoDeNumeroIlegible}
          escrito={escrito}
          alCambiar={(n, sinEntender) => {
            alEscribir(sinEntender);
            alCambiar(n);
          }}
        />
      );
    case 'CHOICE':
      return (
        <div className="be-charla__elige">
          <span aria-hidden="true">{etiqueta}</span>
          <Desplegable etiqueta={sub.label} valor={typeof valor === 'string' ? valor : null} opciones={deLaPlantilla(sub.options)} alElegir={alCambiar} />
        </div>
      );
    case 'BOOLEAN': {
      const elegida = typeof valor === 'boolean' ? (valor ? 'si' : 'no') : null;
      return <Pastillas etiqueta={etiqueta} aLaVista opciones={SI_O_NO} elegidas={elegida ? [elegida] : []} alTocar={(v) => alCambiar(v === elegida ? null : v === 'si')} />;
    }
    case 'MULTI_CHOICE': {
      const elegidas = Array.isArray(valor) ? valor : [];
      return (
        <Pastillas
          etiqueta={etiqueta}
          aLaVista
          opciones={deLaPlantilla(sub.options)}
          elegidas={elegidas}
          alTocar={(v) => {
            const nuevas = sub.options.map((o) => o.code).filter((c) => (c === v ? !elegidas.includes(c) : elegidas.includes(c)));
            alCambiar(nuevas.length > 0 ? nuevas : null);
          }}
        />
      );
    }
  }
}

function DeAlimentos({ campo, valor, antes, alResponder }: DeUnCampo<'FOODS'>) {
  const [otro, setOtro] = useState('');
  const elegidos = valor?.type === 'FOODS' ? valor.foods : [];
  const lleno = elegidos.length >= campo.maxItems;
  const dejar = (foods: Valor<'FOODS'>['foods']) => alResponder(foods.length > 0 ? { type: 'FOODS', foods } : null);
  const estan = (nombre: string) => elegidos.some((a) => a.name.toLocaleLowerCase('es-AR') === nombre.toLocaleLowerCase('es-AR'));
  const tocar = (nombre: string) => dejar(estan(nombre) ? elegidos.filter((a) => a.name !== nombre) : [...elegidos, { name: nombre, reason: null }]);
  const escritos = elegidos.map((a) => a.name).filter((n) => !campo.suggestions.includes(n));
  const sumar = () => {
    const nombre = otro.trim();
    if (nombre && !estan(nombre) && !lleno) dejar([...elegidos, { name: nombre, reason: null }]);
    setOtro('');
  };
  return (
    <div className="be-charla__alimentos">
      <Pastillas etiqueta={campo.label} opciones={conLaDeAntes([...campo.suggestions, ...escritos].map((n) => ({ valor: n, texto: n })), antes?.type === 'FOODS' ? antes.foods.map((a) => a.name) : [], (n) => ({ apagada: lleno && !estan(n) }))} elegidas={elegidos.map((a) => a.name)} alTocar={tocar} />
      <div
        className="be-charla__sumar"
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
          e.preventDefault();
          sumar();
        }}
      >
        <Campo etiqueta="Otro alimento" valor={otro} alCambiar={setOtro} maximo={LARGO_MAXIMO_DE_ALIMENTO} />
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-disabled={!otro.trim() || lleno || undefined} onClick={sumar}>
          Sumar
        </button>
      </div>
      {campo.reasons.length > 0 && elegidos.length > 0 ? (
        <ul className="be-charla__tabla">
          {elegidos.map((a) => (
            <li key={a.name}>
              <span aria-hidden="true">{a.name}</span>
              <Pastillas etiqueta={`Por qué no: ${a.name}`} opciones={deLaPlantilla(campo.reasons)} elegidas={a.reason ? [a.reason] : []} alTocar={(m) => dejar(elegidos.map((x) => (x.name === a.name ? { ...x, reason: x.reason === m ? null : m } : x)))} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
