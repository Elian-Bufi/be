'use client';

/**
 * Tus sesiones habituales: traer una a la fase que se mira, o guardar la que se mira para usarla en otros planes.
 * - **Traer:** entra una copia. Si la sesión que se mira está vacía, la llena y conserva su nombre y sus días; si no, se suma al final.
 * - **Guardar:** las cargas y las notas son de esta persona: van solo si se eligen. Con un nombre que ya se usó, reemplaza a esa, y se
 *   dice antes.
 */
import { COPY_HABITUALES as H, nombreNormalizadoDePlantilla, notasDeLaSesion, sinIdentificadoresDeSesion, vaciarNota, type SesionHabitual } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { api } from '../../../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../../../lib/intento';
import { SESIONES, useLoGuardado } from '../../../datos/habituales';
import { textoDelPorQue, useSigueAca } from '../../../datos/usar-estante';
import { Campo, Casilla } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { LoQueEscribiste } from '../../../piezas/lo-que-escribiste';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { llenarCon, nombreDeSesion, sumarSesion } from '../cambios';
import { useMesa } from '../contexto';
import type { PropsDeUnaVentana } from './index';

const nuevoId = () => crypto.randomUUID();

export function VentanaDeHabituales({ alCerrar }: PropsDeUnaVentana) {
  const { token, sesionPerdida, borrador, lugar, sesion, cambiar } = useMesa();
  const { lectura, releer } = useLoGuardado(SESIONES, token, sesionPerdida);
  const vacia = sesion?.prescriptions.length === 0;
  const traer = (h: SesionHabitual) => {
    borrador.citar(Object.fromEntries(Object.entries(h.exercises).map(([version, x]) => [version, { exerciseId: x.exerciseId, nombre: x.exerciseName }])));
    cambiar((e) => (vacia ? llenarCon(e, lugar, h.structure, nuevoId) : sumarSesion(e, lugar, nuevoId, { ...h.structure, label: h.structure.label.trim() || h.name })), { que: `Agregaste «${h.name}». Revisá las cargas y las notas.` });
    alCerrar();
  };
  return (
    <Ventana titulo="Tus sesiones habituales" bajada={vacia ? 'La que elijas llena esta sesión, con su nombre y sus días de ahora.' : 'La que elijas se suma al final de la fase.'} alCerrar={alCerrar} pie={<Cancelar />}>
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'tus sesiones habituales')} reintentar={releer} /> : null}
      {lectura.tipo === 'cargando' ? (
        <p className="be-nota" role="status">
          Leyendo tus sesiones…
        </p>
      ) : null}
      {lectura.tipo === 'lista' && lectura.valor.length === 0 ? <p className="be-vacio">Todavía no guardaste ninguna. Se guardan desde el menú de una sesión, con «Guardarla como habitual».</p> : null}
      {lectura.tipo === 'lista' && lectura.valor.length > 0 ? (
        <ul className="be-mesaent-destinos">
          {lectura.valor.map((h) => (
            <li key={h.presetId}>
              <button type="button" className="be-opcion" onClick={() => traer(h)}>
                <span>
                  <strong>{h.name}</strong>
                  <small>
                    {H.ejercicios(h.prescriptionCount)} · {h.copiedLoads ? H.conCargas : H.sinCargas}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </Ventana>
  );
}

const mismoNombre = (a: string, b: string): boolean => nombreNormalizadoDePlantilla(a) === nombreNormalizadoDePlantilla(b);

export function VentanaDeGuardarHabitual({ alCerrar }: PropsDeUnaVentana) {
  const id = useId();
  const { token, sesionPerdida, sesion, lugar, avisar, persona } = useMesa();
  const { lectura, releer } = useLoGuardado(SESIONES, token, sesionPerdida);
  const intento = useClaveDeIntento();
  const sigueAca = useSigueAca();
  const campo = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState(sesion ? nombreDeSesion(sesion, lugar.sesion) : '');
  const [conCargas, setConCargas] = useState(false);
  const [seLlevan, setSeLlevan] = useState<ReadonlySet<string>>(new Set());
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  if (!sesion) return null;
  const n = nombre.trim();
  const notas = notasDeLaSesion(sesion);
  const laDeAntes = lectura.tipo === 'lista' ? (lectura.valor.find((h) => mismoNombre(h.name, n)) ?? null) : null;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!n) return campo.current?.focus();
    const sinLasOtras = notas.reduce((s, nota) => (seLlevan.has(nota.lugar) ? s : vaciarNota(s, nota.lugar)), sesion);
    const que = { name: n, structure: sinIdentificadoresDeSesion(sinLasOtras), copySuggestedLoads: conCargas, ...(laDeAntes ? { replaces: laDeAntes.presetId } : {}) };
    setGuardando(true);
    setError(null);
    const r = await api.guardarSesionHabitual(token, que, intento.actual(JSON.stringify(que)));
    intento.registrar(r);
    if (!sigueAca() || sesionPerdida(r)) return;
    setGuardando(false);
    if (r.ok) {
      releer(true);
      avisar({ texto: `«${r.datos.data.name}» ya está entre tus sesiones habituales.` });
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
      titulo="Guardarla como habitual"
      bajada="Queda entre tus sesiones, para usarla en cualquier plan. Solo la ves vos."
      enviando={guardando}
      sinGuardar={conCargas || seLlevan.size > 0 || error ? 'la sesión habitual' : null}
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
        <Campo etiqueta="Nombre" valor={nombre} maximo={120} referencia={campo} deshabilitado={guardando} alCambiar={setNombre} error={n ? null : 'Escribí un nombre.'} ayuda={laDeAntes ? `Ya tenés «${laDeAntes.name}»: se reemplaza por esta.` : null} />
        <Casilla marcada={conCargas} alCambiar={setConCargas} deshabilitada={guardando} detalle={persona ? 'Los kilos son de esta persona. Sin marcar, no se copian.' : 'Sin marcar, no se copian.'}>
          Conservar las cargas como referencia
        </Casilla>
        {notas.length > 0 ? <LoQueEscribiste textos={notas.map((x) => ({ lugar: x.lugar, rotulo: x.rotulo, texto: x.texto, queda: null, medida: false }))} seLlevan={seLlevan} alCambiar={setSeLlevan} deshabilitado={guardando} /> : null}
        {error ? <Falla texto={error.texto} /> : null}
      </form>
    </Ventana>
  );
}
