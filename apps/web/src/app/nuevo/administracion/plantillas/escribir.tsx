'use client';

/**
 * Escribir una Plantilla de BE: una nueva, o la versión que sigue de una que ya está.
 * - **De a una fase y de a una sesión:** arriba se elige cuál, y al costado se ve en el cuerpo qué trabaja esa sesión mientras se arma.
 * - **Los ejercicios salen del catálogo,** con su foto. Uno dado de baja se señala: hay que cambiarlo para guardar.
 * - Los planes que ya salieron de ella no cambian. Si otra persona la cambió mientras tanto, lo escrito queda y se dice antes de pisarlo.
 * Lo que falta y lo que se manda salen de la misma lógica de siempre (`admin/training-templates/formulario.ts`), con sus pruebas.
 */
import {
  COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION as C,
  DivisionDeLaPlantillaDeBeSchema,
  NOMBRE_DE_LA_DIVISION,
  normalizarTexto,
  type EjercicioDeAdministracion,
  type PlantillaDeBeParaAdministrar,
  type ResultadoAdministrativo,
} from '@be/domain';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { esIncierto } from '../../../../lib/intento';
import {
  borradorDe,
  campoDelEjercicio,
  campoDeLaFase,
  campoDeLaSesion,
  canonico,
  contenidoDelBorrador,
  ejercicioNuevo,
  faseNueva,
  leerNumero,
  pedidoDeAlta,
  pedidoDeVersion,
  problemasDelBorrador,
  sesionNueva,
  type BorradorDePlantilla,
  type EjercicioDelBorrador,
  type FaseDelBorrador,
  type SesionDelBorrador,
} from '../../../admin/training-templates/formulario';
import { algoCambio } from '../../datos/administracion';
import { Buscar } from '../../piezas/buscar';
import { Campo } from '../../piezas/campo';
import { Cuerpo } from '../../piezas/cuerpo';
import { Falla } from '../../piezas/falla';
import { FotoDelEjercicio } from '../../piezas/foto';
import { Pastillas } from '../../piezas/pastillas';
import { Segmento } from '../../piezas/segmento';
import { siNoEspera } from '../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { porPapel } from '../../plantillas/habituales/lectura';
import { nivelesDe, QueMusculos } from '../../plantillas/lamina';
import { enEjercicios, enSeries } from '../../plantillas/lectura';
import { conSuFoto, nadaQuePerder } from '../ejercicios/su-foto';
import { BotonQueManda } from '../piezas';
import { porQueNoSeHizo, useMandar } from '../usar-mandar';
import type { DelCatalogo } from './del-catalogo';

const E = C.editor;
const TOPES = { fases: 6, sesiones: 7, ejercicios: 15, hallados: 6 } as const;
type NoSeHizo = Extract<ResultadoAdministrativo<unknown>, { ok: false }>;
const conCambio = <T extends { readonly clave: string }>(lista: readonly T[], clave: string, c: Partial<T>): T[] => lista.map((x) => (x.clave === clave ? { ...x, ...c } : x));
const sin = <T extends { readonly clave: string }>(lista: readonly T[], clave: string): T[] => lista.filter((x) => x.clave !== clave);
/** El que queda elegido al sacar uno: el de al lado. */
const elDeAlLado = <T extends { readonly clave: string }>(lista: readonly T[], clave: string): string => {
  const i = lista.findIndex((x) => x.clave === clave);
  return (lista[i + 1] ?? lista[i - 1] ?? lista[0]).clave;
};

/** Los que vinieron con su número de wger, por el ejercicio que son en este catálogo. */
function losDeWger(p: PlantillaDeBeParaAdministrar | null): ReadonlyMap<string, string> {
  const pares = p?.content.phases.flatMap((f, i) => f.sessions.flatMap((s, j) => s.exercises.flatMap((e, k): [string, string][] => {
    const id = p.phases[i]?.sessions[j]?.exercises[k]?.exerciseId;
    return e.wger && id ? [[e.wger, id]] : [];
  })));
  return new Map(pares);
}

export function EscribirPlantilla({ plantilla: ahora, catalogo, alGuardar, alCerrar }: { /** `null`: una nueva. */ plantilla: PlantillaDeBeParaAdministrar | null; catalogo: DelCatalogo; alGuardar: (p: PlantillaDeBeParaAdministrar) => void; alCerrar: () => void }) {
  const id = useId();
  const nombre = useRef<HTMLInputElement>(null);
  const { mandando, mandar } = useMandar();
  // Se corrige la que se abrió: si en el medio la cambió otra persona, primero se dice.
  const [p, setP] = useState(ahora);
  const [inicial] = useState(() => borradorDe(ahora));
  const [b, setB] = useState<BorradorDePlantilla>(inicial);
  const [cualFase, setCualFase] = useState(inicial.fases[0]?.clave ?? '');
  const [cualSesion, setCualSesion] = useState<string | null>(null);
  const [seIntento, setSeIntento] = useState(false);
  const [repetido, setRepetido] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);
  /** El campo que hay que mirar: puede estar en otra fase o en otra sesión, y recién está cuando se la muestra. */
  const [aMirar, setAMirar] = useState<{ readonly campo: string } | null>(null);
  useEffect(() => {
    if (!aMirar) return;
    const lugar = document.getElementById(aMirar.campo);
    const campo = lugar?.matches('input, textarea') ? lugar : lugar?.querySelector<HTMLElement>('input, button');
    campo?.focus();
  }, [aMirar]);

  const idDe = (campo: string) => `${id}-${campo}`;
  const problemas = problemasDelBorrador(b, idDe);
  const error = (campo: string): string | null => (campo === 'nombre' && repetido === b.nombre.trim() ? C.nombreRepetido : seIntento ? (problemas.find((x) => x.campo === idDe(campo))?.texto ?? null) : null);
  const poner = (c: Partial<BorradorDePlantilla>) => setB((antes) => ({ ...antes, ...c }));
  const cambio = canonico(contenidoDelBorrador(b)) !== canonico(contenidoDelBorrador(inicial));
  const fase = b.fases.find((f) => f.clave === cualFase) ?? b.fases[0];
  const ponerEnLaFase = (c: Partial<FaseDelBorrador>) => poner({ fases: conCambio(b.fases, fase.clave, c) });

  function irAlPrimero() {
    const { campo } = problemas[0];
    const suFase = b.fases.find((f) => campo.includes(f.clave) || f.sesiones.some((s) => campo.includes(s.clave) || s.ejercicios.some((e) => campo.includes(e.clave))));
    const suSesion = suFase?.sesiones.find((s) => campo.includes(s.clave) || s.ejercicios.some((e) => campo.includes(e.clave)));
    if (suFase) setCualFase(suFase.clave);
    if (suSesion) setCualSesion(suSesion.clave);
    setSeIntento(true);
    setAMirar({ campo });
  }

  function porQueNo(r: NoSeHizo): string | null {
    const es = (codigo: string) => r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === codigo);
    if (es('NAME_ALREADY_IN_CATALOG')) {
      setRepetido(b.nombre.trim());
      nombre.current?.focus();
      return null;
    }
    if (es('EXERCISE_NOT_AVAILABLE')) return 'Alguno de los ejercicios se dio de baja mientras la armabas. Cambialo por otro.';
    return porQueNoSeHizo(r);
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (mandando) return;
    setFalla(null);
    if (problemas[0]) return irAlPrimero();
    const deVersion = p ? pedidoDeVersion(p, b) : null;
    if (p && !deVersion) return alCerrar();
    const deAlta = pedidoDeAlta(b);
    const r = p && deVersion ? await mandar([p.key, deVersion], (token, clave) => apiAdministrativa.versionarPlantillaDeBe(token, p.key, deVersion, clave)) : await mandar(deAlta, (token, clave) => apiAdministrativa.crearPlantillaDeBe(token, deAlta, clave));
    if (!r) return;
    if (r.ok) {
      alGuardar(r.datos.data);
      return algoCambio();
    }
    setEnDuda(esIncierto(r));
    if (p && r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      const todas = await mandar(['leer', p.key], (token) => apiAdministrativa.plantillasDeBe(token, { state: 'ALL' }));
      if (!todas) return;
      const otra = todas.ok ? todas.datos.data.find((x) => x.key === p.key) : undefined;
      if (otra) setP(otra);
      algoCambio();
      return setFalla('Otra persona la cambió mientras la editabas. Lo que escribiste sigue acá: si lo guardás, reemplaza lo de ahora.');
    }
    setFalla(porQueNo(r));
  }

  return (
    <Ventana
      titulo={p ? C.editarLa(p.name) : C.tituloNueva}
      bajada={p ? `Al guardar queda la versión ${p.version + 1}. Los planes que ya salieron de ella no cambian.` : 'Se ofrece a todos los profesionales de Entrenamiento apenas la guardás.'}
      ancho="grande"
      enviando={mandando}
      sinGuardar={cambio || enDuda ? (p ? 'los cambios' : 'la plantilla nueva') : null}
      enDuda={enDuda}
      enfocar={p ? undefined : nombre}
      alCerrar={() => {
        if (enDuda) algoCambio();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <BotonQueManda forma={id} dice={p ? E.guardar : E.crear} mandandoDice={E.guardando} mandando={mandando} />
        </>
      }
    >
      <form id={id} className="be-admin-plantilla" noValidate onSubmit={(x) => void guardar(x)}>
        {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
        <div className="be-formulario">
          <Campo id={idDe('nombre')} referencia={nombre} etiqueta={E.nombre} ayuda={E.nombreAyuda} valor={b.nombre} alCambiar={(v) => poner({ nombre: v })} error={error('nombre')} maximo={120} deshabilitado={mandando} />
          <Campo etiqueta={E.descripcion} opcional ayuda={E.descripcionAyuda} valor={b.descripcion} alCambiar={(v) => poner({ descripcion: v })} maximo={600} renglones={2} deshabilitado={mandando} />
          <Pastillas
            etiqueta={E.division}
            aLaVista
            opciones={DivisionDeLaPlantillaDeBeSchema.options.map((d) => ({ valor: d, texto: NOMBRE_DE_LA_DIVISION[d], apagada: mandando }))}
            elegidas={[b.division]}
            alTocar={(division) => poner({ division })}
          />
          <div className="be-admin-plantilla__par">
            <Campo id={idDe('dias')} etiqueta={E.dias} soloCifras valor={b.dias} alCambiar={(v) => poner({ dias: v })} error={error('dias')} maximo={1} deshabilitado={mandando} />
            <Campo etiqueta={E.diasSugeridos} opcional ayuda="Como «lun · mié · vie»." valor={b.diasSugeridos} alCambiar={(v) => poner({ diasSugeridos: v })} maximo={120} deshabilitado={mandando} />
          </div>
          <Pastillas
            etiqueta={E.intensidad}
            aLaVista
            opciones={(['PERCENT_RM', 'NONE'] as const).map((x) => ({ valor: x, texto: E.intensidades[x], apagada: mandando }))}
            elegidas={[b.intensidad]}
            alTocar={(intensidad) => poner({ intensidad })}
          />
        </div>

        <section className="be-admin-plantilla__fases" aria-label={E.fases}>
          <div id={idDe('fases')} className="be-admin-plantilla__cuales">
            <Segmento etiqueta="Qué fase se arma" valor={fase.clave} opciones={b.fases.map((f, i) => ({ valor: f.clave, texto: f.nombre.trim() || E.fase(i + 1) }))} alElegir={setCualFase} />
            <button
              type="button"
              className="be-boton be-boton--secundario be-boton--compacto"
              {...siNoEspera(mandando || b.fases.length >= TOPES.fases, () => {
                const nueva = faseNueva(b.fases.at(-1) ?? null, b.fases.length + 1);
                poner({ fases: [...b.fases, nueva] });
                setCualFase(nueva.clave);
              })}
            >
              <Icono nombre="mas" tamano={18} />
              {E.agregarFase}
            </button>
          </div>
          {error('fases') ? <p className="be-campo__error">{error('fases')}</p> : null}
          <UnaFase
            key={fase.clave}
            fase={fase}
            poner={ponerEnLaFase}
            conPorcentaje={b.intensidad === 'PERCENT_RM'}
            catalogo={catalogo}
            deWger={losDeWger(p)}
            cualSesion={cualSesion}
            alElegirSesion={setCualSesion}
            idDe={idDe}
            error={error}
            espera={mandando}
            alQuitar={
              b.fases.length > 1
                ? () => {
                    setCualFase(elDeAlLado(b.fases, fase.clave));
                    poner({ fases: sin(b.fases, fase.clave) });
                  }
                : null
            }
          />
        </section>
      </form>
    </Ventana>
  );
}

interface DeUnCampo {
  readonly idDe: (campo: string) => string;
  readonly error: (campo: string) => string | null;
  readonly espera: boolean;
}

function UnaFase({ fase: f, poner, conPorcentaje, catalogo, deWger, cualSesion, alElegirSesion, alQuitar, ...campos }: DeUnCampo & { fase: FaseDelBorrador; poner: (c: Partial<FaseDelBorrador>) => void; conPorcentaje: boolean; catalogo: DelCatalogo; deWger: ReadonlyMap<string, string>; cualSesion: string | null; alElegirSesion: (clave: string) => void; alQuitar: (() => void) | null }) {
  const { idDe, error, espera } = campos;
  const de = (campo: string) => campoDeLaFase(f, campo);
  const sesion = f.sesiones.find((s) => s.clave === cualSesion) ?? f.sesiones[0];
  const modelos = [
    ...(['NINGUNA', 'LINEAR', 'DOUBLE'] as const).map((m) => ({ valor: m as FaseDelBorrador['modelo'], texto: E.progresiones[m], apagada: espera })),
    ...(f.original?.model && f.original.model !== 'LINEAR' && f.original.model !== 'DOUBLE' ? [{ valor: 'OTRA' as const, texto: 'La que ya tenía', apagada: espera }] : []),
  ];
  return (
    <>
      <div className="be-formulario">
        <div className="be-admin-plantilla__par">
          <Campo id={idDe(de('semanas'))} etiqueta={E.semanas} soloCifras valor={f.semanas} alCambiar={(v) => poner({ semanas: v })} error={error(de('semanas'))} maximo={2} deshabilitado={espera} />
          <Campo id={idDe(de('nombre'))} etiqueta={E.nombreDeLaFase} valor={f.nombre} alCambiar={(v) => poner({ nombre: v })} error={error(de('nombre'))} maximo={60} deshabilitado={espera} />
        </div>
        <Campo etiqueta={E.proposito} opcional ayuda="Para qué es esta fase, en una oración." valor={f.proposito} alCambiar={(v) => poner({ proposito: v })} maximo={300} deshabilitado={espera} />
        <Pastillas etiqueta={E.progresion} aLaVista opciones={modelos} elegidas={[f.modelo]} alTocar={(modelo) => poner({ modelo })} />
        <div className="be-valores">
          {f.modelo === 'LINEAR' || f.modelo === 'DOUBLE' ? <Campo id={idDe(de('paso'))} etiqueta="Carga por semana" unidad="kg" valor={f.paso} alCambiar={(v) => poner({ paso: v })} error={error(de('paso'))} maximo={5} deshabilitado={espera} /> : null}
          {f.modelo === 'DOUBLE' ? (
            <>
              <Campo id={idDe(de('rango'))} etiqueta={E.rangoDesde} soloCifras valor={f.rangoDesde} alCambiar={(v) => poner({ rangoDesde: v })} error={error(de('rango'))} maximo={2} deshabilitado={espera} />
              <Campo etiqueta="Repeticiones hasta" soloCifras valor={f.rangoHasta} alCambiar={(v) => poner({ rangoHasta: v })} maximo={2} deshabilitado={espera} />
            </>
          ) : null}
          <Campo id={idDe(de('descarga'))} etiqueta="Semana de descarga" opcional ayuda="Su número dentro de la fase." soloCifras valor={f.descarga} alCambiar={(v) => poner({ descarga: v })} error={error(de('descarga'))} maximo={2} deshabilitado={espera} />
        </div>
        {alQuitar ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-admin-plantilla__quitar" {...siNoEspera(espera, alQuitar)}>
            Quitar esta fase
          </button>
        ) : null}
      </div>

      <div id={idDe(de('sesiones'))} className="be-admin-plantilla__cuales">
        <Segmento etiqueta="Qué sesión se arma" valor={sesion?.clave ?? null} opciones={f.sesiones.map((s, i) => ({ valor: s.clave, texto: s.nombre.trim() || E.sesion(i + 1), cuantas: s.ejercicios.length, dicho: `${s.nombre.trim() || E.sesion(i + 1)}, ${enEjercicios(s.ejercicios.length)}` }))} alElegir={alElegirSesion} />
        <button
          type="button"
          className="be-boton be-boton--secundario be-boton--compacto"
          {...siNoEspera(espera || f.sesiones.length >= TOPES.sesiones, () => {
            const nueva = sesionNueva(f.sesiones.length + 1);
            poner({ sesiones: [...f.sesiones, nueva] });
            alElegirSesion(nueva.clave);
          })}
        >
          <Icono nombre="mas" tamano={18} />
          {E.agregarSesion}
        </button>
      </div>
      {sesion ? (
        <UnaSesion
          key={sesion.clave}
          sesion={sesion}
          poner={(c) => poner({ sesiones: conCambio(f.sesiones, sesion.clave, c) })}
          conPorcentaje={conPorcentaje}
          catalogo={catalogo}
          deWger={deWger}
          alQuitar={
            f.sesiones.length > 1
              ? () => {
                  alElegirSesion(elDeAlLado(f.sesiones, sesion.clave));
                  poner({ sesiones: sin(f.sesiones, sesion.clave) });
                }
              : null
          }
          {...campos}
        />
      ) : null}
    </>
  );
}

function UnaSesion({ sesion: s, poner, conPorcentaje, catalogo, deWger, alQuitar, ...campos }: DeUnCampo & { sesion: SesionDelBorrador; poner: (c: Partial<SesionDelBorrador>) => void; conPorcentaje: boolean; catalogo: DelCatalogo; deWger: ReadonlyMap<string, string>; alQuitar: (() => void) | null }) {
  const { idDe, error, espera } = campos;
  const { paraDibujar } = catalogo;
  const cual = (e: EjercicioDelBorrador): string | null => e.exerciseId ?? (e.wger ? (deWger.get(e.wger) ?? null) : null);
  const papeles = porPapel(s.ejercicios.flatMap((e) => paraDibujar.zonas.get(cual(e) ?? '') ?? []));
  const series = s.ejercicios.reduce((n, e) => n + (leerNumero(e.series) ?? 0), 0);
  const mover = (i: number, a: number) => {
    const lista = [...s.ejercicios];
    const [uno] = lista.splice(i, 1);
    lista.splice(a, 0, uno);
    poner({ ejercicios: lista });
  };
  return (
    <div className="be-admin-plantilla__sesion">
      <div className="be-formulario">
        <Campo id={idDe(campoDeLaSesion(s, 'nombre'))} etiqueta={E.nombreDeLaSesion} valor={s.nombre} alCambiar={(v) => poner({ nombre: v })} error={error(campoDeLaSesion(s, 'nombre'))} maximo={60} deshabilitado={espera} />
        <ol className="be-admin-plantilla__ejercicios">
          {s.ejercicios.map((e, i) => (
            <UnEjercicio
              key={e.clave}
              ejercicio={e}
              foto={<FotoDelEjercicio token="" sesionPerdida={nadaQuePerder} ficha={paraDibujar.ficha(cual(e))} />}
              poner={(c) => poner({ ejercicios: conCambio(s.ejercicios, e.clave, c) })}
              conPorcentaje={conPorcentaje || e.porcentaje.trim() !== ''}
              alSubir={i > 0 ? () => mover(i, i - 1) : null}
              alBajar={i < s.ejercicios.length - 1 ? () => mover(i, i + 1) : null}
              alQuitar={() => poner({ ejercicios: sin(s.ejercicios, e.clave) })}
              {...campos}
            />
          ))}
        </ol>
        <div id={idDe(campoDeLaSesion(s, 'ejercicios'))} className="be-admin-plantilla__agregar">
          {error(campoDeLaSesion(s, 'ejercicios')) ? <p className="be-campo__error">{error(campoDeLaSesion(s, 'ejercicios'))}</p> : null}
          {s.ejercicios.length < TOPES.ejercicios ? <AgregarUno catalogo={catalogo} espera={espera} alElegir={(x) => poner({ ejercicios: [...s.ejercicios, ejercicioNuevo({ exerciseId: x.exerciseId, nombre: x.name })] })} /> : <p className="be-nota">Ya tiene {TOPES.ejercicios}, el tope de una sesión.</p>}
        </div>
        {alQuitar ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto be-admin-plantilla__quitar" {...siNoEspera(espera, alQuitar)}>
            Quitar esta sesión
          </button>
        ) : null}
      </div>
      <aside className="be-admin-plantilla__cuerpo" aria-label={`Qué trabaja ${s.nombre.trim() || 'la sesión'}`}>
        <Cuerpo niveles={nivelesDe(papeles)} />
        <p className="be-nota" role="status">
          {s.ejercicios.length === 0 ? (
            'Al sumar ejercicios se ve acá qué trabaja la sesión.'
          ) : (
            <>
              <strong>
                {enEjercicios(s.ejercicios.length)} · {enSeries(series)}.
              </strong>{' '}
              {papeles.principales.length + papeles.acompanan.length > 0 ? <QueMusculos {...papeles} /> : null}
            </>
          )}
        </p>
      </aside>
    </div>
  );
}

function UnEjercicio({ ejercicio: e, foto, poner, conPorcentaje, alSubir, alBajar, alQuitar, idDe, error, espera }: DeUnCampo & { ejercicio: EjercicioDelBorrador; foto: ReactNode; poner: (c: Partial<EjercicioDelBorrador>) => void; conPorcentaje: boolean; alSubir: (() => void) | null; alBajar: (() => void) | null; alQuitar: () => void }) {
  const campo = (cual: 'series' | 'repeticiones' | 'porcentaje' | 'descanso' | 'aproximaciones', etiqueta: string, maximo: number) => (
    <Campo id={idDe(campoDelEjercicio(e, cual))} etiqueta={etiqueta} soloCifras={cual !== 'repeticiones'} valor={e[cual]} alCambiar={(v) => poner({ [cual]: v })} error={error(campoDelEjercicio(e, cual))} maximo={maximo} deshabilitado={espera} />
  );
  return (
    <li id={idDe(campoDelEjercicio(e, 'nombre'))} className="be-admin-plantilla__ejercicio">
      <div>
        {foto}
        <strong>{e.nombre}</strong>
        <button type="button" className="be-redondo" aria-label={E.subir(e.nombre)} {...siNoEspera(espera || !alSubir, () => alSubir?.())}>
          <Icono nombre="arriba" tamano={18} />
        </button>
        <button type="button" className="be-redondo" aria-label={E.bajar(e.nombre)} {...siNoEspera(espera || !alBajar, () => alBajar?.())}>
          <Icono nombre="abajo" tamano={18} />
        </button>
        <button type="button" className="be-redondo" aria-label={E.quitarEjercicio(e.nombre)} {...siNoEspera(espera, alQuitar)}>
          <Icono nombre="cerrar" tamano={18} />
        </button>
      </div>
      {e.disponible ? null : (
        <p className="be-campo__error">
          <Icono nombre="aviso" tamano={15} />
          {C.ejercicioNoDisponible}
        </p>
      )}
      <div className="be-admin-plantilla__cuanto">
        {campo('series', E.series, 2)}
        {campo('repeticiones', E.repeticiones, 7)}
        {conPorcentaje ? campo('porcentaje', E.porcentaje, 5) : null}
        {campo('descanso', E.descanso, 3)}
        {conPorcentaje ? campo('aproximaciones', E.aproximaciones, 1) : null}
      </div>
    </li>
  );
}

/** Buscar en el catálogo, que ya está leído: también por sus otros nombres. */
function AgregarUno({ catalogo, espera, alElegir }: { catalogo: DelCatalogo; espera: boolean; alElegir: (e: EjercicioDeAdministracion) => void }) {
  const [texto, setTexto] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  const partes = normalizarTexto(texto).split(' ').filter(Boolean);
  const buscables = useMemo(() => catalogo.todos.filter((e) => e.available).map((e) => ({ e, dice: normalizarTexto([e.name, ...e.alternativeNames.map((n) => n.name)].join(' ')) })), [catalogo.todos]);
  const hallados = partes.length === 0 ? [] : buscables.filter((x) => partes.every((parte) => x.dice.includes(parte)));
  const { estado, motivo, releer, ficha } = catalogo.paraDibujar;
  return (
    <div className="be-admin-plantilla__agregar">
      <Buscar etiqueta={E.buscarEjercicio} ayuda="Agregar un ejercicio" texto={texto} alEscribir={setTexto} referencia={campo} />
      {estado === 'falla' && motivo ? <Falla texto="No se pudo leer el catálogo de ejercicios." reintentar={releer} /> : null}
      {partes.length === 0 || estado === 'falla' ? null : estado === 'cargando' ? (
        <p className="be-nota">Leyendo el catálogo…</p>
      ) : hallados.length === 0 ? (
        <p className="be-nota" role="status">
          {E.sinResultados}
        </p>
      ) : (
        <>
          <ul>
            {hallados.slice(0, TOPES.hallados).map(({ e }) => (
              <li key={e.exerciseId}>
                <button
                  type="button"
                  className="be-parecido"
                  {...siNoEspera(espera, () => {
                    alElegir(e);
                    setTexto('');
                    campo.current?.focus();
                  })}
                >
                  <FotoDelEjercicio token="" sesionPerdida={nadaQuePerder} ficha={ficha(e.exerciseId) ?? conSuFoto(e, releer)} />
                  <span>
                    <strong>{e.name}</strong>
                    <small>Agregar</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {hallados.length > TOPES.hallados ? <p className="be-nota">Hay {hallados.length - TOPES.hallados} más: seguí escribiendo el nombre.</p> : null}
        </>
      )}
    </div>
  );
}
