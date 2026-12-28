'use client';

/**
 * Lo que guardaste para volver a usar: bloques de unos pocos ejercicios (una entrada en calor) y sesiones enteras. Son lo mismo por
 * dentro (una sesión habitual, DL-109); lo que cambia es dónde entran.
 * - **Traer:** entra una copia, adentro de la sesión que se mira (al principio o al final) o como una sesión aparte. Si la que se mira
 *   está vacía, la llena y conserva su nombre y sus días.
 * - **Guardar:** se marcan los ejercicios que lleva. En el plan de una persona, las cargas y las notas son suyas: van solo si se eligen.
 *   Con un nombre que ya se usó, reemplaza a ese, y se dice antes.
 */
import { COPY_HABITUALES as H, nombreNormalizadoDePlantilla, notasDeLaSesion, objetivosEfectivos, SesionEntradaSchema, sinElUnoRM, sinIdentificadoresDeSesion, vaciarNota, type SesionHabitual } from '@be/domain';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { api } from '../../../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../../../lib/intento';
import { TOPES_DE_ENTRENAMIENTO } from '../../../../pro/advisees/topes-del-plan';
import { SESIONES, useLoGuardado } from '../../../datos/habituales';
import { textoDelPorQue, useSigueAca } from '../../../datos/usar-estante';
import { Campo, Casilla } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { LoQueEscribiste } from '../../../piezas/lo-que-escribiste';
import { Segmento } from '../../../piezas/segmento';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { enUnaLista, soloEstos, sumarElBloque, type Donde } from '../bloques';
import { llenarCon, nombreDeSesion, sumarSesion, TOPE_DE_EJERCICIOS, topeDeSesiones } from '../cambios';
import { useMesa } from '../contexto';
import { renglonDe } from '../series';
import type { PropsDeUnaVentana } from './index';

const nuevoId = () => crypto.randomUUID();
type Entra = Donde | 'APARTE';
const DONDE: readonly { readonly valor: Entra; readonly texto: string }[] = [
  { valor: 'AL_PRINCIPIO', texto: 'Al principio' },
  { valor: 'AL_FINAL', texto: 'Al final' },
  { valor: 'APARTE', texto: 'Como otra sesión' },
];

export function VentanaDeHabituales({ alCerrar }: PropsDeUnaVentana) {
  const { token, sesionPerdida, borrador, lugar, sesion, sesiones, cambiar } = useMesa();
  const { lectura, releer } = useLoGuardado(SESIONES, token, sesionPerdida);
  const [elegido, setDonde] = useState<Entra>('AL_FINAL');
  const vacia = sesion?.prescriptions.length === 0;
  const donde: Entra = sesion ? elegido : 'APARTE';
  const habia = sesion?.prescriptions.length ?? 0;
  /** Por qué no entra; `null`: entra. */
  const noEntra = (h: SesionHabitual): string | null => {
    if (vacia) return null;
    if (donde === 'APARTE') return sesiones.length >= topeDeSesiones(lugar) ? 'La fase ya tiene todas las sesiones que entran.' : null;
    if (habia + h.prescriptionCount > TOPE_DE_EJERCICIOS) return `Una sesión lleva hasta ${TOPE_DE_EJERCICIOS} ejercicios, y esta ya tiene ${habia}.`;
    const tope = TOPES_DE_ENTRENAMIENTO.bloquesDeLaSesion;
    return (sesion?.exerciseGroups?.length ?? 0) + (h.structure.exerciseGroups?.length ?? 0) > tope ? `Una sesión lleva hasta ${tope} superseries o circuitos, y con esto se pasa.` : null;
  };
  const traer = (h: SesionHabitual) => {
    borrador.citar(Object.fromEntries(Object.entries(h.exercises).map(([version, x]) => [version, { exerciseId: x.exerciseId, nombre: x.exerciseName }])));
    // Uno guardado antes puede traer el 1RM de la persona con la que se armó.
    const suya = sinElUnoRM(h.structure);
    cambiar(
      (e) => {
        if (vacia) return llenarCon(e, lugar, suya, nuevoId);
        return donde === 'APARTE' ? sumarSesion(e, lugar, nuevoId, { ...suya, label: suya.label.trim() || h.name }) : sumarElBloque(e, lugar, suya, donde, nuevoId);
      },
      { que: `Agregaste «${h.name}». Revisá las cargas y las notas.` },
    );
    alCerrar();
  };
  return (
    <Ventana titulo="Un bloque o una sesión guardada" bajada={vacia ? 'Lo que elijas llena esta sesión, con su nombre y sus días de ahora.' : 'Entra una copia: la cambiás acá sin tocar la guardada.'} alCerrar={alCerrar} pie={<Cancelar />}>
      <div className="be-formulario">
        {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'lo que guardaste')} reintentar={releer} /> : null}
        {lectura.tipo === 'cargando' ? (
          <p className="be-nota" role="status">
            Leyendo lo que guardaste…
          </p>
        ) : null}
        {lectura.tipo === 'lista' && lectura.valor.length === 0 ? <p className="be-vacio">Todavía no guardaste nada. En los tres puntos de un ejercicio está «Guardar en un bloque», y en los de una sesión, «Guardarla para otros planes».</p> : null}
        {lectura.tipo === 'lista' && lectura.valor.length > 0 ? (
          <>
            {sesion && !vacia ? <Segmento etiqueta="Dónde entra" valor={donde} opciones={DONDE} alElegir={setDonde} /> : null}
            <ul className="be-mesaent-destinos">
              {lectura.valor.map((h) => {
                const no = noEntra(h);
                return (
                  <li key={h.presetId}>
                    <button type="button" className="be-opcion" disabled={no !== null} onClick={() => traer(h)}>
                      <span>
                        <strong>{h.name}</strong>
                        <small>{enUnaLista(h.structure.prescriptions.map((p) => h.exercises[p.exerciseVersionId]?.exerciseName ?? 'un ejercicio que ya no está'))}</small>
                        <small>
                          {H.ejercicios(h.prescriptionCount)} · {h.copiedLoads ? H.conCargas : H.sinCargas}
                        </small>
                        {no ? <small>{no}</small> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
      </div>
    </Ventana>
  );
}

const mismoNombre = (a: string, b: string): boolean => nombreNormalizadoDePlantilla(a) === nombreNormalizadoDePlantilla(b);

/** `ejercicio`: se abrió desde ese, para armar un bloque. Sin él, viene la sesión entera marcada. */
export function VentanaDeGuardarHabitual({ ejercicio, alCerrar }: PropsDeUnaVentana & { ejercicio: number | null }) {
  const id = useId();
  const { token, sesionPerdida, sesion, lugar, avisar, persona, nombreDe, borrador } = useMesa();
  const { lectura, releer } = useLoGuardado(SESIONES, token, sesionPerdida);
  const intento = useClaveDeIntento();
  const sigueAca = useSigueAca();
  const campo = useRef<HTMLInputElement>(null);
  const todos = useMemo(() => new Set((sesion?.prescriptions ?? []).map((_, m) => m)), [sesion]);
  const deEntrada = useMemo<ReadonlySet<number>>(() => (ejercicio === null ? todos : new Set([ejercicio])), [ejercicio, todos]);
  const [marcados, setMarcados] = useState(deEntrada);
  const entera = marcados.size === todos.size;
  /** `null`: no se tocó. La sesión entera propone su nombre; un bloque se llama como quien lo guarda diga. */
  const [escrito, setNombre] = useState<string | null>(null);
  const nombre = escrito ?? (sesion && entera && ejercicio === null ? nombreDeSesion(sesion, lugar.sesion) : '');
  const [seIntento, setSeIntento] = useState(false);
  // Los de una persona no se copian salvo pedido (DL-108, D-2); los que se escribieron en una plantilla, sí.
  const [conCargas, setConCargas] = useState(!persona);
  const [seLlevan, setSeLlevan] = useState<ReadonlySet<string>>(new Set());
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  if (!sesion) return null;
  const n = nombre.trim();
  // Abierta desde un ejercicio es un bloque, aunque los lleve todos: se llama como se le puso, no como la sesión.
  const parte = sinElUnoRM(entera && ejercicio === null && sesion.label.trim() ? sesion : { ...soloEstos(sesion, marcados), label: n || 'Bloque' });
  const notas = notasDeLaSesion(parte);
  const conKilos = parte.prescriptions.filter((p) => objetivosEfectivos(p).some((o) => o.suggestedLoad)).length;
  const marcar = (m: number, si: boolean) => {
    const otros = new Set(marcados);
    if (si) otros.add(m);
    else otros.delete(m);
    setMarcados(otros);
    // Las notas se eligen por su lugar, y con otros ejercicios los lugares son otros.
    setSeLlevan(new Set());
  };
  const cambiaron = marcados.size !== deEntrada.size || [...marcados].some((m) => !deEntrada.has(m));
  const laDeAntes = lectura.tipo === 'lista' ? (lectura.valor.find((h) => mismoNombre(h.name, n)) ?? null) : null;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setSeIntento(true);
    if (!n) return campo.current?.focus();
    if (marcados.size === 0) return;
    const sinLasOtras = notas.reduce((s, nota) => (seLlevan.has(nota.lugar) ? s : vaciarNota(s, nota.lugar)), parte);
    const que = { name: n, structure: sinIdentificadoresDeSesion(sinLasOtras), copySuggestedLoads: conCargas, ...(laDeAntes ? { replaces: laDeAntes.presetId } : {}) };
    // Un número a medio escribir está marcado en su ejercicio: BE lo rechazaría sin decir dónde.
    if (!SesionEntradaSchema.safeParse(que.structure).success) return setError({ texto: 'Alguno de esos ejercicios tiene algo sin completar o que no se entiende. Corregilo y volvé a guardar.', enDuda: false });
    setGuardando(true);
    setError(null);
    const r = await api.guardarSesionHabitual(token, que, intento.actual(JSON.stringify(que)));
    intento.registrar(r);
    if (!sigueAca() || sesionPerdida(r)) return;
    setGuardando(false);
    if (r.ok) {
      releer(true);
      avisar({ texto: `Guardaste «${r.datos.data.name}». Lo encontrás en «Sumar un bloque», en cualquier plan o plantilla.` });
      return alCerrar();
    }
    if (r.tipo === 'API' && r.codigo === 'PRESET_NAME_TAKEN') {
      // La lista no la tenía: se vuelve a leer y el aviso de abajo dice que la reemplaza.
      releer(true);
      return setError({ texto: 'Ya tenés una con ese nombre. Guardar de nuevo la reemplaza.', enDuda: false });
    }
    setError({ texto: mensajeDeFallo(r), enDuda: esIncierto(r) });
  };
  return (
    <Ventana
      titulo={entera && ejercicio === null ? 'Guardar la sesión' : 'Guardar un bloque'}
      bajada={entera && ejercicio === null ? 'Para usarla en otros planes. Si dejás marcados solo algunos ejercicios, queda como un bloque.' : 'Unos pocos ejercicios que usás juntos, como una entrada en calor. Después entran en cualquier sesión.'}
      enviando={guardando}
      sinGuardar={conCargas !== !persona || cambiaron || escrito !== null || seLlevan.size > 0 || error ? 'lo que ibas a guardar' : null}
      enDuda={error?.enDuda ?? false}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : laDeAntes ? 'Reemplazarla' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void guardar(e)} noValidate>
        <Campo etiqueta="Nombre" valor={nombre} maximo={120} referencia={campo} deshabilitado={guardando} alCambiar={setNombre} error={!n && seIntento ? 'Escribí un nombre.' : null} ayuda={laDeAntes ? `Ya tenés «${laDeAntes.name}»: se reemplaza por lo de ahora.` : entera && ejercicio === null ? null : 'Por ejemplo, «Entrada en calor de piernas».'} />
        <fieldset className="be-mesaent-elegidos" disabled={guardando}>
          <legend>Qué ejercicios lleva</legend>
          {sesion.prescriptions.map((p, m) => (
            <Casilla key={p.prescriptionId ?? m} marcada={marcados.has(m)} alCambiar={(si) => marcar(m, si)} detalle={renglonDe(p, borrador.estado.notacion)}>
              {nombreDe(p.exerciseVersionId)}
            </Casilla>
          ))}
          {marcados.size === 0 && seIntento ? (
            <p className="be-mesaent-rotas" role="alert">
              Marcá al menos un ejercicio.
            </p>
          ) : null}
        </fieldset>
        {conKilos > 0 ? (
          <Casilla
            marcada={conCargas}
            alCambiar={setConCargas}
            deshabilitada={guardando}
            detalle={`${conKilos === 1 ? '1 ejercicio tiene kilos' : `${conKilos} ejercicios tienen kilos`}${conCargas ? ': van.' : persona ? ', de esta persona: sin marcar, no van.' : ': sin marcar, no van.'} Las series, las repeticiones y el esfuerzo van siempre.`}
          >
            Guardar también los kilos
          </Casilla>
        ) : null}
        {notas.length > 0 ? <LoQueEscribiste textos={notas.map((x) => ({ lugar: x.lugar, rotulo: x.rotulo, texto: x.texto, queda: null, medida: false }))} seLlevan={seLlevan} alCambiar={setSeLlevan} deshabilitado={guardando} /> : null}
        {error ? <Falla texto={error.texto} /> : null}
      </form>
    </Ventana>
  );
}
