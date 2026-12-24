'use client';

/**
 * «Nueva plantilla»: desde qué arrancar.
 * - **En blanco,** en el editor.
 * - **Desde otra tuya:** el editor se abre con una copia; la original no se toca.
 * - **Desde una de BE:** se hace tu copia (`copia.tsx`).
 * - **Desde el plan de alguien:** se guarda sin lo que podría nombrar a la persona, salvo lo que elijas llevar
 *   (`desde-un-plan.ts`). «Volver» no pierde lo elegido.
 */
import { planificacionParaLaPlantilla, type PlanConObjetivos, type PlantillaDeBeApi, type ResumenDePlantillaDeEntrenamiento } from '@be/domain';
import { useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { useAbrirElEditor, useGuardarUnaNueva } from '../datos/las-tuyas';
import { usePlanDeHoy, type QuienEntrena } from '../datos/personas';
import { useDetalleDeLaPlantilla, useLosEjercicios, type SesionPerdida } from '../datos/plantillas';
import { textoDelPorQue } from '../datos/usar-estante';
import { Campo, Casilla } from '../piezas/campo';
import { Cuerpo } from '../piezas/cuerpo';
import { Falla } from '../piezas/falla';
import { ElegirPersona } from '../piezas/personas';
import { Ventana } from '../piezas/ventana';
import { estructuraDelPlan, sinLosTextos, textosDelPlan, type TextoDelPlan } from './desde-un-plan';
import { ejerciciosDe, enSesiones, leerPlan, leerPlantilla, leerPlantillaDeBe, renglonDeLaTapa, semanaDeLaTapa, type PlantillaLeida } from './lectura';
import { FALTA_EL_NOMBRE, TOPE_DEL_NOMBRE } from './nombre';
import { nivelesDelCuerpo } from './tapa';

interface Cuenta {
  readonly token: string;
  readonly identidadId: string;
  readonly sesionPerdida: SesionPerdida;
}

export function VentanaDeUnaNueva({
  tuyas,
  deBe,
  alElegirUnaDeBe,
  alCerrar,
  ...cuenta
}: Cuenta & { tuyas: readonly ResumenDePlantillaDeEntrenamiento[]; deBe: readonly PlantillaDeBeApi[]; alElegirUnaDeBe: (p: PlantillaDeBeApi) => void; alCerrar: () => void }) {
  const { token, sesionPerdida } = cuenta;
  const [desdeUnPlan, setDesdeUnPlan] = useState(false);
  const [borrador, setBorrador] = useState<BorradorDesdeUnPlan>(SIN_EMPEZAR);
  const [error, setError] = useState<string | null>(null);
  const editor = useAbrirElEditor(token, sesionPerdida, setError);
  if (desdeUnPlan) return <VentanaDesdeUnPlan {...cuenta} borrador={borrador} alCambiar={(que) => setBorrador((b) => ({ ...b, ...que }))} alVolver={() => setDesdeUnPlan(false)} alCerrar={alCerrar} />;
  const comunes = { token, sesionPerdida, deshabilitada: editor.abriendo };
  const abrir = (versionId?: string) => {
    setError(null);
    void editor.nueva(versionId);
  };
  return (
    <Ventana
      titulo="Nueva plantilla de entrenamiento"
      bajada="Desde qué arrancar."
      ancho="grande"
      enviando={editor.abriendo}
      sinGuardar={hayAlgoEn(borrador)}
      alCerrar={alCerrar}
      pie={
        <>
          <p className="be-nota be-ventana__estado" role="status">
            {editor.abriendo ? 'Abriendo el editor…' : ''}
          </p>
          <button type="button" className="be-boton be-boton--secundario" data-pide-cerrar disabled={editor.abriendo} onClick={alCerrar}>
            Cancelar
          </button>
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <div className="be-opciones">
        <Opcion icono="mas" titulo="En blanco" detalle="Una sesión vacía para empezar a armar" deshabilitada={editor.abriendo} alElegir={() => abrir()} />
        <Opcion icono="persona" titulo="Desde el plan de alguien" detalle="Sin su nombre, sus cargas ni tus notas" deshabilitada={editor.abriendo} alElegir={() => setDesdeUnPlan(true)} />
      </div>
      {tuyas.length > 0 ? (
        <Partida titulo="Desde otra tuya" nota="La original no se toca.">
          {tuyas.map((p) => (
            <MiniPropia key={p.templateId} {...comunes} plantilla={p} alElegir={() => abrir(p.versionId)} />
          ))}
        </Partida>
      ) : null}
      {deBe.length > 0 ? (
        <Partida titulo="Desde una de BE" nota="Queda tu copia, para cambiarla como quieras.">
          {deBe.map((p) => (
            <MiniDeBe key={p.key} {...comunes} plantilla={p} alElegir={() => alElegirUnaDeBe(p)} />
          ))}
        </Partida>
      ) : null}
    </Ventana>
  );
}

function Opcion({ icono, titulo, detalle, deshabilitada, alElegir }: { icono: 'mas' | 'persona'; titulo: string; detalle: string; deshabilitada: boolean; alElegir: () => void }) {
  return (
    <button type="button" className="be-opcion" disabled={deshabilitada} onClick={alElegir}>
      <span className="be-opcion__icono">
        <Icono nombre={icono} />
      </span>
      <span>
        <strong>{titulo}</strong>
        <small>{detalle}</small>
      </span>
    </button>
  );
}

function Partida({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="be-partida" aria-labelledby={id}>
      <h3 id={id}>{titulo}</h3>
      <p className="be-nota">{nota}</p>
      <div className="be-minis">{children}</div>
    </section>
  );
}

interface PropsDeUnaMini {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly deshabilitada: boolean;
  readonly alElegir: () => void;
}

function MiniPropia({ plantilla, ...resto }: PropsDeUnaMini & { plantilla: ResumenDePlantillaDeEntrenamiento }) {
  const { lectura } = useDetalleDeLaPlantilla(resto.token, plantilla, resto.sesionPerdida);
  const leida = useMemo(() => (lectura.tipo === 'lista' ? leerPlantilla(lectura.valor) : null), [lectura]);
  return <Mini {...resto} nombre={plantilla.name} leida={leida} renglon={leida ? renglonDeLaTapa(leida) : enSesiones(plantilla.sessionCount)} />;
}

function MiniDeBe({ plantilla, ...resto }: PropsDeUnaMini & { plantilla: PlantillaDeBeApi }) {
  const leida = useMemo(() => leerPlantillaDeBe(plantilla), [plantilla]);
  return <Mini {...resto} nombre={plantilla.name} leida={leida} renglon={renglonDeLaTapa(leida)} />;
}

/** Una para arrancar, en chico: sus músculos, el nombre y lo que lleva. Si no se pudo leer, igual se elige. */
function Mini({ token, sesionPerdida, deshabilitada, alElegir, nombre, leida, renglon }: PropsDeUnaMini & { nombre: string; leida: PlantillaLeida | null; renglon: string }) {
  const ejercicios = useLosEjercicios(token, useMemo(() => (leida ? ejerciciosDe([leida]) : []), [leida]), sesionPerdida);
  const semana = leida ? semanaDeLaTapa(leida) : null;
  const niveles = useMemo(() => (semana && ejercicios.estado === 'lista' ? nivelesDelCuerpo(semana, ejercicios.zonas) : null), [semana, ejercicios]);
  return (
    <button type="button" className="be-opcion be-mini" disabled={deshabilitada} onClick={alElegir}>
      <Cuerpo niveles={niveles ?? new Map()} className={niveles ? '' : 'be-cuerpo--espera'} />
      <span>
        <strong>{nombre}</strong>
        <small>{renglon}</small>
      </span>
    </button>
  );
}

// ─── Desde el plan de alguien ─────────────────────────────────────────────────────────────────

interface BorradorDesdeUnPlan {
  readonly persona: QuienEntrena | null;
  readonly nombre: string;
  /** Los textos elegidos para llevar. `null`: como vinieron, solo las medidas. */
  readonly seLlevan: ReadonlySet<string> | null;
  readonly conCargas: boolean;
}
const SIN_EMPEZAR: BorradorDesdeUnPlan = { persona: null, nombre: '', seLlevan: null, conCargas: false };
const hayAlgoEn = (b: BorradorDesdeUnPlan): boolean => b.nombre.trim() !== '' || b.seLlevan !== null || b.conCargas;

function VentanaDesdeUnPlan({
  token,
  identidadId,
  sesionPerdida,
  borrador,
  alCambiar,
  alVolver,
  alCerrar,
}: Cuenta & { borrador: BorradorDesdeUnPlan; alCambiar: (que: Partial<BorradorDesdeUnPlan>) => void; alVolver: () => void; alCerrar: () => void }) {
  const id = useId();
  const { persona, nombre, conCargas } = borrador;
  const [falta, setFalta] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const { lectura, releer } = usePlanDeHoy(token, persona?.id ?? null, sesionPerdida);
  const { guardando, error, guardar } = useGuardarUnaNueva(token, sesionPerdida);
  const vigente = lectura.tipo === 'lista' ? lectura.valor.vigente : null;
  const textos = useMemo(() => (vigente ? textosDelPlan(vigente) : []), [vigente]);
  const seLlevan = useMemo(() => borrador.seLlevan ?? new Set(textos.filter((t) => t.medida).map((t) => t.lugar)), [borrador.seLlevan, textos]);

  const alGuardar = (e: FormEvent) => {
    e.preventDefault();
    if (!vigente) return;
    const n = nombre.trim();
    if (!n) {
      setFalta(true);
      return campo.current?.focus();
    }
    void guardar(
      {
        name: n,
        description: null,
        structure: sinLosTextos(estructuraDelPlan(vigente), seLlevan),
        planning: planificacionParaLaPlantilla(vigente.planning),
        copySuggestedLoads: conCargas,
        origin: { planVersionId: vigente.planId },
      },
      `«${n}» ya está entre las tuyas. En el plan de esa persona no cambió nada.`,
    );
  };

  return (
    <Ventana
      titulo="Desde el plan de alguien"
      bajada="Se guarda como plantilla tuya. En su plan no cambia nada."
      enviando={guardando}
      sinGuardar={hayAlgoEn(borrador)}
      alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="be-boton be-boton--secundario" disabled={guardando} onClick={alVolver}>
            Volver
          </button>
          <button type="submit" form={id} className="be-boton" disabled={guardando || !vigente}>
            {guardando ? 'Guardando…' : 'Guardar la plantilla'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={alGuardar} noValidate>
        <ElegirPersona
          token={token}
          identidadId={identidadId}
          sesionPerdida={sesionPerdida}
          etiqueta="Del plan de quién"
          elegida={persona}
          deshabilitado={guardando}
          // Lo que se eligió llevar era del plan de la otra persona.
          alElegir={(p) => alCambiar({ persona: p, seLlevan: null, conCargas: false })}
        />
        {persona && lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'su plan')} reintentar={releer} /> : null}
        {persona && lectura.tipo === 'cargando' ? (
          <p className="be-nota" role="status">
            Leyendo su plan…
          </p>
        ) : null}
        {persona && lectura.tipo === 'lista' && !vigente ? (
          <p className="be-aparte">
            <span>
              <strong>Todavía no tiene un plan activo.</strong> Elegí a otra persona.
            </span>
          </p>
        ) : null}
        {vigente ? (
          <>
            <Campo
              etiqueta="Cómo se va a llamar"
              valor={nombre}
              maximo={TOPE_DEL_NOMBRE}
              referencia={campo}
              deshabilitado={guardando}
              error={falta && !nombre.trim() ? FALTA_EL_NOMBRE : null}
              ayuda={renglonDelPlan(vigente)}
              alCambiar={(v) => {
                alCambiar({ nombre: v });
                setFalta(false);
              }}
            />
            {textos.length > 0 ? <LoQueEscribiste textos={textos} seLlevan={seLlevan} alCambiar={(s) => alCambiar({ seLlevan: s })} deshabilitado={guardando} /> : null}
            <Casilla marcada={conCargas} alCambiar={(v) => alCambiar({ conCargas: v })} deshabilitada={guardando} detalle="Los kilos de su plan, para tenerlos a mano. Sin marcar no se copian: las cargas son de cada persona.">
              Conservar las cargas como referencia
            </Casilla>
          </>
        ) : null}
        {error ? <Falla texto={error} /> : null}
      </form>
    </Ventana>
  );
}

const renglonDelPlan = (p: PlanConObjetivos): string => `Pasan sus ejercicios, las series, los descansos y la intensidad: ${renglonDeLaTapa(leerPlan(p))}.`;

/** Los textos de ese plan, con lo que pasa si no se llevan. Solo las medidas vienen marcadas: lo demás puede nombrar a la persona. */
function LoQueEscribiste({ textos, seLlevan, alCambiar, deshabilitado }: { textos: readonly TextoDelPlan[]; seLlevan: ReadonlySet<string>; alCambiar: (s: ReadonlySet<string>) => void; deshabilitado: boolean }) {
  const todos = textos.every((t) => seLlevan.has(t.lugar));
  const alternar = (t: TextoDelPlan, marcado: boolean) => {
    const nuevo = new Set(seLlevan);
    if (marcado) nuevo.add(t.lugar);
    else nuevo.delete(t.lugar);
    alCambiar(nuevo);
  };
  return (
    <fieldset className="be-textos" disabled={deshabilitado}>
      <legend>Lo que escribiste vos</legend>
      <div className="be-textos__cabeza">
        <p className="be-nota">Puede nombrar a la persona o contar algo suyo: pasa solo lo marcado.{textos.some((t) => t.medida) ? ' Las medidas ya vienen marcadas.' : ''}</p>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alCambiar(todos ? new Set() : new Set(textos.map((t) => t.lugar)))}>
          {todos ? 'No llevar ninguno' : 'Llevar todos'}
        </button>
      </div>
      <ul>
        {textos.map((t) => (
          <li key={t.lugar}>
            <Casilla marcada={seLlevan.has(t.lugar)} alCambiar={(v) => alternar(t, v)} detalle={`${t.rotulo}. ${t.queda ? `Si no, queda «${t.queda}».` : 'Si no, no va.'}`}>
              {t.texto}
            </Casilla>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
