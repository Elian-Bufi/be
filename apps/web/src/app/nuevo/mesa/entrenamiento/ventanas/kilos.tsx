'use client';

/**
 * Los kilos de todo el plan, desde el 1RM de cada ejercicio. Un renglón por ejercicio: su 1RM, que se puede escribir o corregir ahí
 * mismo, y los kilos que dan sus porcentajes. Lo que se escribe queda como su 1RM de referencia, y recién entonces cambian las cargas.
 */
import { baseDelPorcentaje, leerNumero, numero, origenDelUnoRM, type CargaDelUnoRM, type UnoRMVigente } from '@be/domain';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { api, nuevaClaveDeIdempotencia } from '../../../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../../../lib/intento';
import { vigenteDeLosDatos } from '../../../../pro/advisees/training/uno-rm-del-ejercicio';
import { useSigueAca } from '../../../datos/usar-estante';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { useMesa, type DeQuien } from '../contexto';
import { conLosKilos, kilosDe, losQueVanEnPorcentaje, type EnPorcentaje } from '../kilos';
import { elPorcentaje } from '../porcentaje';
import { unidadDe } from '../series';
import type { PropsDeUnaVentana } from './index';

/** Cuántos ejercicios contesta BE por pedido (API-RMX-01). */
const DE_A = 60;
const MAXIMO = 1000;

export function VentanaDeLosKilos({ persona, alCerrar }: PropsDeUnaVentana & { persona: DeQuien }) {
  const id = useId();
  const { token, sesionPerdida, borrador, nombreDe, hoy, cambiar, avisar } = useMesa();
  const { estado, citados } = borrador;
  const sigueAca = useSigueAca();
  const ejercicios = useMemo(() => losQueVanEnPorcentaje(estado, citados, nombreDe), [estado, citados, nombreDe]);
  const [vigentes, setVigentes] = useState<ReadonlyMap<string, UnoRMVigente> | null>(null);
  const [noSeLeyo, setNoSeLeyo] = useState(false);
  const [escritos, setEscritos] = useState<Readonly<Record<string, string>>>({});
  const [seIntento, setSeIntento] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  /** Una clave por cada valor mandado: volver a probar no lo guarda dos veces. */
  const claves = useRef(new Map<string, string>());

  const [pedidos] = useState(() => ejercicios.map((x) => x.exerciseId));
  const leer = useCallback(async () => {
    setNoSeLeyo(false);
    const hay = new Map<string, UnoRMVigente>();
    for (let n = 0; n < pedidos.length; n += DE_A) {
      const r = await api.unoRMDeLaPersona(token, persona.id, pedidos.slice(n, n + DE_A));
      if (!sigueAca() || sesionPerdida(r)) return;
      if (!r.ok) return setNoSeLeyo(true);
      for (const x of r.datos.data) {
        const v = vigenteDeLosDatos(x);
        if (v) hay.set(x.exerciseId, v);
      }
    }
    setVigentes(hay);
  }, [pedidos, token, persona.id, sesionPerdida, sigueAca]);
  const yaSePidio = useRef(false);
  useEffect(() => {
    if (yaSePidio.current) return;
    yaSePidio.current = true;
    void leer();
  }, [leer]);

  const deEste = (x: EnPorcentaje) => {
    const vigente = vigentes?.get(x.exerciseId) ?? null;
    const unidad = vigente?.valor.unit ?? unidadDe(x.veces[0]!);
    const texto = escritos[x.exerciseId] ?? (vigente ? numero(vigente.valor.value, 2) : '');
    const n = leerNumero(texto);
    const vale = n !== null && n > 0 && n <= MAXIMO;
    const valor: CargaDelUnoRM | null = vale ? { value: n, unit: unidad } : null;
    // Sin tocar el campo vale el guardado, entero: a la vista va redondeado.
    const cambio = escritos[x.exerciseId] !== undefined && valor !== null && !(vigente && texto === numero(vigente.valor.value, 2));
    return { vigente, unidad, texto, valor: cambio ? valor : (vigente?.valor ?? null), cambio, mal: texto.trim() !== '' && !vale, vacio: texto.trim() === '' };
  };
  const algunoMal = ejercicios.some((x) => deEste(x).mal);
  const seSaben = ejercicios.filter((x) => !deEste(x).vacio).length;
  // Lo que todavía no se entiende también es algo escrito: cerrar lo perdería.
  const conCambios = ejercicios.some((x) => deEste(x).cambio || deEste(x).mal);

  const ponerlos = async (ev: FormEvent) => {
    ev.preventDefault();
    if (guardando || !vigentes) return;
    setSeIntento(true);
    setError(null);
    if (algunoMal || seSaben === 0) return;
    setGuardando(true);
    let hay = new Map(vigentes);
    for (const x of ejercicios) {
      const { cambio, valor, vacio } = deEste(x);
      // Borrar el campo no borra su 1RM guardado: solo deja a ese ejercicio afuera de esta cuenta.
      if (vacio) hay.delete(x.exerciseId);
      if (!cambio || !valor) continue;
      const pedido = `${x.exerciseId}|${valor.value}|${valor.unit}`;
      const clave = claves.current.get(pedido) ?? nuevaClaveDeIdempotencia();
      claves.current.set(pedido, clave);
      const r = await api.sumarUnoRM(token, persona.id, { origin: 'DECLARED', exerciseId: x.exerciseId, localDate: hoy, note: null, value: { ...valor } }, clave);
      if (!sigueAca() || sesionPerdida(r)) return;
      if (!r.ok) {
        // Los que ya quedaron no se vuelven a mandar.
        setGuardando(false);
        return setError({ texto: `${esIncierto(r) ? `No sabemos si quedó guardado el 1RM de «${x.nombre}»` : `No se guardó el 1RM de «${x.nombre}»`}, y los kilos no cambiaron. ${mensajeDeFallo(r)}`, enDuda: esIncierto(r) });
      }
      const quedo = vigenteDeLosDatos(r.datos.data.exercise);
      if (quedo) {
        hay = new Map(hay).set(x.exerciseId, quedo);
        setVigentes((v) => new Map(v).set(x.exerciseId, quedo));
        setEscritos(({ [x.exerciseId]: _ya, ...otros }) => otros);
      }
    }
    setGuardando(false);
    const { cambiaron } = conLosKilos(estado, citados, nombreDe, hay);
    const faltan = ejercicios.length - seSaben;
    const loQueFalta = faltan === 0 ? '' : faltan === 1 ? ' A 1 le falta el 1RM.' : ` A ${faltan} les falta el 1RM.`;
    const que = cambiaron === 0 ? `Los kilos ya eran esos.${loQueFalta}` : `${cambiaron === 1 ? 'Cambiaron los kilos en 1 lugar del plan.' : `Cambiaron los kilos en ${cambiaron} lugares del plan.`}${loQueFalta}`;
    if (cambiaron === 0) avisar({ texto: que });
    else cambiar((e) => conLosKilos(e, citados, nombreDe, hay).estado, { que });
    alCerrar();
  };

  return (
    <Ventana
      titulo="Los kilos, desde su 1RM"
      bajada="Escribí el 1RM de cada ejercicio y BE calcula los kilos de todas las sesiones."
      enviando={guardando}
      sinGuardar={conCambios ? 'los 1RM que escribiste' : null}
      enDuda={error?.enDuda ?? false}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || !vigentes || undefined}>
            {guardando ? 'Guardando…' : 'Poner los kilos'}
          </button>
        </>
      }
    >
      <form id={id} className="be-mesaent-kilos" noValidate onSubmit={(ev) => void ponerlos(ev)}>
        {noSeLeyo ? <Falla texto="No se pudieron leer sus 1RM." reintentar={() => void leer()} /> : null}
        {error ? <Falla texto={error.texto} /> : null}
        {seIntento && seSaben === 0 && vigentes ? (
          <p className="be-mesaent-rotas" role="alert">
            Escribí al menos un 1RM.
          </p>
        ) : null}
        {!vigentes && !noSeLeyo ? (
          <p className="be-nota" role="status">
            Leyendo sus 1RM…
          </p>
        ) : null}
        {vigentes ? (
          <ul>
            {ejercicios.map((x) => {
              const { vigente, unidad, texto, valor, cambio, mal } = deEste(x);
              const cuentas = [
                ...new Set(
                  x.veces.map((p) => {
                    const kilos = valor && !mal ? kilosDe(estado, p, valor, x.nombre) : null;
                    if (kilos && valor) return baseDelPorcentaje(elPorcentaje(p)!, valor, kilos);
                    return valor && !mal ? 'Ya tiene cargas en la otra unidad: no cambian.' : `${numero(elPorcentaje(p)!, 1)} % del 1RM`;
                  }),
                ),
              ];
              return (
                <li key={x.exerciseId}>
                  <div>
                    <strong>{x.nombre}</strong>
                    {cuentas.map((c) => (
                      <span key={c}>{c}</span>
                    ))}
                    {vigente && !cambio ? <small>{origenDelUnoRM(vigente.origen, vigente.fecha, vigente.banda)}</small> : null}
                  </div>
                  <Campo
                    etiqueta={
                      <>
                        Su 1RM<span className="visualmente-oculto"> en {x.nombre}</span>
                      </>
                    }
                    unidad={unidad}
                    maximo={7}
                    valor={texto}
                    deshabilitado={guardando}
                    error={mal && seIntento ? `Mayor que 0 y hasta ${MAXIMO}.` : null}
                    alCambiar={(v) => {
                      setEscritos((e) => ({ ...e, [x.exerciseId]: v }));
                      setError(null);
                    }}
                  />
                </li>
              );
            })}
          </ul>
        ) : null}
        <p className="be-nota">Los que escribas quedan guardados como su 1RM de referencia. Los que dejes vacíos no cambian.</p>
      </form>
    </Ventana>
  );
}
