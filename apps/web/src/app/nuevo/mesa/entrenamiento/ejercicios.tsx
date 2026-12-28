'use client';

/**
 * Los ejercicios de la sesión que se mira, en su orden: la foto, el nombre y lo que piden sus series. Se ordenan arrastrando desde el
 * asa o con el teclado (`arrastrar.ts`). Arriba de la lista, lo que se le dice al empezar. Una sesión vacía ofrece de dónde copiar.
 */
import { bloqueDe, cambiaAlgo, cantidad, cardioDe, descansoEnPalabras, ejercicioPlegadoDelEditor, nombreDelBloqueDeLaSesion, progresionCorta, resumenDelBloque } from '@be/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { MenuDeAcciones } from '../../../../components/menu-de-acciones';
import { COPY_DE_LOS_EDITORES as E } from '../../../pro/advisees/editar-la-estructura';
import { sesionesDelPlan } from '../../../pro/advisees/training/copiar-a';
import { COPY_DESHACER } from '../../../pro/advisees/training/deshacer-del-editor';
import { Falla } from '../../piezas/falla';
import { FotoDelEjercicio } from '../../piezas/foto';
import { textoDelPorQue } from '../../datos/usar-estante';
import { useOrdenar } from './arrastrar';
import { prescripcionesDe, type PrescripcionE, type SesionE } from './borrador';
import { cabeOtroEjercicio, conElEjercicio, conLaSesion, conSuSesion, duplicarEjercicio, llenarCon, moverEjercicio, nombreDeSesion, quitarEjercicio, sePuedeMoverEl, sesionEn, sumarSesion } from './cambios';
import { useMesa } from './contexto';
import { grupoDe, juntarConElDeAbajo, noSeJunta, sacarDelGrupo, seriesQueSeFueron } from './juntar';
import { sinKilos } from './kilos';
import { conMasCarga, cuandoFue, cuantoSube, enUnRenglon, loQueAclara, loQueEscribio, paraSubir, sinNadaQueLeer, suUltimaVez } from './la-ultima-vez';
import { laQueRige } from './progresion';
import { renglonDe, unidadDe } from './series';

const nuevoId = () => crypto.randomUUID();
/** El tope del contrato para las indicaciones de una sesión. */
const TOPE_DE_LAS_INDICACIONES = 2000;
/** Cuántas otras sesiones se ofrecen para copiar en una vacía. */
const CUANTAS_PARA_COPIAR = 3;

export function Ejercicios() {
  const { fase, sesion, lugar, abrir, cambiar, ejercicios, loQueHizo, persona } = useMesa();
  if (!fase) {
    return (
      <div className="be-vacio">
        <p>{persona ? 'El plan todavía no tiene fases.' : 'La plantilla todavía no tiene fases.'}</p>
        <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir({ que: 'desde' })}>
          Elegir desde dónde empezar
        </button>
      </div>
    );
  }
  if (!sesion) {
    return (
      <div className="be-vacio">
        <p>Esta fase todavía no tiene sesiones.</p>
        <div className="be-mesaent__elegir">
          <button type="button" className="be-boton" onClick={() => cambiar((e) => sumarSesion(e, lugar, nuevoId))}>
            Sumar una sesión
          </button>
          <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir({ que: 'habituales' })}>
            Un bloque o una sesión guardada
          </button>
          <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir({ que: 'desde' })}>
            {persona ? 'Una estructura o una plantilla' : 'Una estructura'}
          </button>
        </div>
      </div>
    );
  }
  return (
    <section className="be-mesaent__lista" aria-label={`Los ejercicios de «${nombreDeSesion(sesion, lugar.sesion)}»`}>
      {persona ? <FaltanLosKilos /> : null}
      <Indicaciones key={sesion.sessionId ?? `${lugar.fase}|${lugar.micro}|${lugar.sesion}`} />
      {ejercicios.estado === 'falla' && ejercicios.motivo ? <Falla texto={textoDelPorQue(ejercicios.motivo, 'las fotos')} reintentar={ejercicios.releer} /> : null}
      {loQueHizo.falla ? <Falla texto={textoDelPorQue(loQueHizo.falla, 'lo que hizo las últimas veces')} reintentar={loQueHizo.releer} /> : null}
      {sesion.prescriptions.length === 0 ? (
        <Vacia />
      ) : (
        <>
          <Filas sesion={sesion} />
          <div className="be-mesaent-acciones be-mesaent__agregar">
            <button type="button" className="be-boton be-boton--secundario" disabled={!cabeOtroEjercicio(sesion)} onClick={() => abrir({ que: 'agregar' })}>
              <Icono nombre="mas" tamano={18} />
              Agregar ejercicios
            </button>
            <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir({ que: 'habituales' })}>
              <Icono nombre="habitual" tamano={18} />
              Sumar un bloque
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/** Lo que va en % y todavía no dice los kilos: así, la persona vería la serie sin carga. */
function FaltanLosKilos() {
  const { borrador, abrir } = useMesa();
  const cuantos = useMemo(() => new Set(prescripcionesDe(borrador.estado.bloques).filter(sinKilos).map((p) => p.exerciseVersionId)).size, [borrador.estado.bloques]);
  if (cuantos === 0) return null;
  return (
    <div className="be-mesaent__sin-kilos">
      <p>{cuantos === 1 ? 'En el plan, 1 ejercicio va en % del 1RM y todavía no tiene kilos.' : `En el plan, ${cuantos} ejercicios van en % del 1RM y todavía no tienen kilos.`}</p>
      <button type="button" className="be-boton be-boton--compacto" onClick={() => abrir({ que: 'kilos' })}>
        Calcular los kilos
      </button>
    </div>
  );
}

function Indicaciones() {
  const { sesion, lugar, cambiar } = useMesa();
  const [abierta, setAbierta] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const cerrando = useRef(false);
  const texto = sesion?.instructions ?? '';
  useEffect(() => {
    if (abierta) {
      const c = campo.current;
      c?.focus();
      c?.setSelectionRange(c.value.length, c.value.length);
    } else if (cerrando.current) {
      cerrando.current = false;
      boton.current?.focus();
    }
  }, [abierta]);
  if (!abierta) {
    return (
      <button ref={boton} type="button" className="be-mesaent__indicacion" data-falta={texto.trim() ? undefined : ''} onClick={() => setAbierta(true)}>
        <strong>Al empezar:</strong> {texto.trim() ? texto : 'agregar una indicación para la sesión'}
      </button>
    );
  }
  const quedan = TOPE_DE_LAS_INDICACIONES - texto.length;
  return (
    <div className="be-mesaent__indicacion-abierta">
      <label htmlFor="mesa-indicacion">Al empezar</label>
      <textarea
        ref={campo}
        id="mesa-indicacion"
        value={texto}
        maxLength={TOPE_DE_LAS_INDICACIONES}
        rows={2}
        aria-describedby="mesa-indicacion-ayuda"
        onChange={(e) => cambiar((x) => conLaSesion(x, lugar, { instructions: e.target.value || null }), { junta: `indicaciones|${sesion?.sessionId}` })}
        onBlur={() => setAbierta(false)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          cerrando.current = true;
          setAbierta(false);
        }}
      />
      <p id="mesa-indicacion-ayuda" className="be-nota">
        Lo lee en la app antes del primer ejercicio.{quedan <= 200 ? ` Quedan ${quedan} letras.` : ''}
      </p>
    </div>
  );
}

function Filas({ sesion }: { sesion: SesionE }) {
  const { lugar, borrador, cambiar, nombreDe, abrir } = useMesa();
  const { estado } = borrador;
  const lista = sesion.prescriptions;
  const nombre = (n: number) => nombreDe(lista[n]?.exerciseVersionId ?? '');
  const mover = (desde: number, hasta: number): number | null => {
    const r = moverEjercicio(estado, lugar, desde, hasta);
    if (!r) return null;
    cambiar(() => r.estado);
    return r.posicion;
  };
  const orden = useOrdenar({ largo: lista.length, nombreDe: nombre, alMover: mover });
  const grupos = sesion.exerciseGroups ?? [];
  return (
    <>
      <ul ref={orden.lista} className="be-mesaent__filas">
        {lista.map((p, n) => {
          const g = p.exerciseGroupId ? grupos.findIndex((x) => x.groupId === p.exerciseGroupId) : -1;
          const primero = g >= 0 && lista[n - 1]?.exerciseGroupId !== p.exerciseGroupId;
          return (
            <li key={p.prescriptionId ?? `n${n}`} {...orden.fila(n)} data-junto={g >= 0 ? '' : undefined}>
              {primero ? (
                <button type="button" className="be-mesaent__junto" onClick={() => abrir({ que: 'grupo', grupo: grupos[g]!.groupId })}>
                  <strong>{nombreDelBloqueDeLaSesion(grupos[g]!, g)}</strong>
                  <span>
                    {resumenDelBloque(grupos[g]!)}
                    {grupos[g]!.restAfterRoundSeconds ? ` · descanso ${descansoEnPalabras(grupos[g]!.restAfterRoundSeconds!)}` : ''}
                  </span>
                  <Icono nombre="engranaje" tamano={18} />
                </button>
              ) : null}
              <button type="button" className="be-mesaent__asa" {...orden.asa(n)}>
                <Icono nombre="ordenar" tamano={18} />
              </button>
              <Fila p={p} n={n} alMover={mover} />
            </li>
          );
        })}
      </ul>
      <p className="visualmente-oculto" role="status">
        {orden.dicho}
      </p>
    </>
  );
}

function Fila({ p, n, alMover }: { p: PrescripcionE; n: number; alMover: (desde: number, hasta: number) => number | null }) {
  const { token, sesionPerdida, borrador, lugar, sesion, ejercicios, loQueHizo, hoy, nombreDe, cambiar, abrir } = useMesa();
  const { estado, citados } = borrador;
  const nombre = nombreDe(p.exerciseVersionId);
  const suya = suUltimaVez(estado, lugar, p, citados, loQueHizo.veces);
  const sube = suya && !suya.deOtra ? paraSubir(estado, { lugar, ejercicio: n }, p, suya.vez, nombre, hoy) : null;
  const deUnToque = sube !== null && sinNadaQueLeer(loQueHizo.notas, sube.ejecucion);
  const { avisos } = ejercicioPlegadoDelEditor(p, 0, estado.notacion);
  const { regla } = laQueRige(estado, { lugar, ejercicio: n });
  const hayOtra = useMemo(() => sesionesDelPlan(estado.bloques).length > 1, [estado.bloques]);
  const juntar = () => {
    const juntos = juntarConElDeAbajo(sesion!, n);
    const seFueron = seriesQueSeFueron(sesion!, juntos);
    const enVueltas = grupoDe(juntos, bloqueDe(juntos.prescriptions.find((x) => x.prescriptionId === p.prescriptionId) ?? {}) ?? '')?.kind !== 'SEQUENTIAL';
    const deLasSeries = seFueron === 0 ? '' : seFueron === 1 ? ' Se quitó 1 serie que no entraba en las vueltas.' : ` Se quitaron ${seFueron} series que no entraban en las vueltas.`;
    cambiar((e) => conSuSesion(e, lugar, (s) => juntarConElDeAbajo(s, n)), { que: `${enVueltas ? 'Van en vueltas, con una serie de cada uno por vuelta.' : 'Van juntos, uno después del otro.'}${deLasSeries}` });
  };
  return (
    <>
      <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ejercicios.ficha(citados[p.exerciseVersionId]?.exerciseId ?? null)} />
      <button type="button" className="be-mesaent__que-es" onClick={() => abrir({ que: 'ejercicio', ejercicio: n })}>
        <strong>{nombre}</strong>
        <small>
          {renglonDe(p, estado.notacion)}
          {cambiaAlgo(regla) && !cardioDe(p) ? ` · ${progresionCorta(regla, unidadDe(p))}` : ''}
        </small>
        {suya && !cardioDe(p) ? (
          <small data-hizo="">
            <span>La última vez:</span> {enUnRenglon(suya.vez, estado.notacion)}, {[cuandoFue(suya.vez, hoy), ...(suya.deOtra ? [`en «${suya.vez.sesion}»`] : []), ...loQueAclara(suya.vez), ...(loQueEscribio(loQueHizo.notas, suya.vez.executionId).length > 0 ? ['dejó una nota'] : [])].join(', ')}
          </small>
        ) : null}
        {avisos.length > 0 ? <small data-aviso="">{avisos.join(' · ')}</small> : null}
      </button>
      {sube ? (
        <button type="button" className="be-mesaent__sube" aria-label={`${cuantoSube(sube)} a «${nombre}»${deUnToque ? '' : ': ver antes de subirlo'}. ${sube.porQue}`} onClick={() => (!deUnToque ? abrir({ que: 'subir' }) : cambiar((e) => conElEjercicio(e, lugar, n, (x) => conMasCarga(x, sube)), { que: `«${nombre}» quedó en ${cantidad(sube.a, sube.unidad)}. ${sube.porQue}` }))}>
          {cuantoSube(sube)}
        </button>
      ) : null}
      <MenuDeAcciones
        conCartel={false}
        rotulo={`Más de «${nombre}»`}
        acciones={[
          { clave: 'editar', texto: 'Series, kilos y descanso…', icono: <Icono nombre="series" tamano={18} />, alElegir: () => abrir({ que: 'ejercicio', ejercicio: n }) },
          { clave: 'duplicar', texto: 'Duplicar', icono: <Icono nombre="duplicar" tamano={18} />, noSePuede: cabeOtroEjercicio(sesion!) ? null : 'La sesión ya tiene 40 ejercicios, el máximo.', alElegir: () => cambiar((e) => duplicarEjercicio(e, lugar, n, nuevoId)) },
          bloqueDe(p) !== null && bloqueDe(p) === bloqueDe(sesion!.prescriptions[n + 1] ?? {})
            ? { clave: 'sacar', texto: 'Sacarlo del grupo', icono: <Icono nombre="cerrar" tamano={18} />, alElegir: () => cambiar((e) => conSuSesion(e, lugar, (s) => sacarDelGrupo(s, n)), { que: `Sacaste «${nombre}» del grupo.` }) }
            : { clave: 'juntar', texto: 'Hacerlo junto con el de abajo', icono: <Icono nombre="actualizar" tamano={18} />, noSePuede: noSeJunta(sesion!, n), alElegir: juntar },
          { clave: 'llevar', texto: 'Llevar a otra sesión…', icono: <Icono nombre="derecha" tamano={18} />, noSePuede: hayOtra ? null : 'El plan no tiene otra sesión.', alElegir: () => abrir({ que: 'llevar', ejercicio: n }) },
          { clave: 'bloque', texto: 'Guardar en un bloque…', detalle: 'Con otros que uses siempre juntos', icono: <Icono nombre="habitual" tamano={18} />, alElegir: () => abrir({ que: 'guardar-habitual', ejercicio: n }) },
          { clave: 'subir', texto: E.subir, icono: <Icono nombre="arriba" tamano={18} />, noSePuede: sePuedeMoverEl(sesion!, n, -1) ? null : E.yaEsElPrimero, alElegir: () => void alMover(n, n - 1) },
          { clave: 'bajar', texto: E.bajar, icono: <Icono nombre="abajo" tamano={18} />, noSePuede: sePuedeMoverEl(sesion!, n, 1) ? null : E.yaEsElUltimo, alElegir: () => void alMover(n, n + 1) },
          { clave: 'quitar', texto: 'Quitar', icono: <Icono nombre="cerrar" tamano={18} />, alElegir: () => cambiar((e) => quitarEjercicio(e, lugar, n), { que: COPY_DESHACER.quitasteElEjercicio(nombre) }) },
        ]}
      />
    </>
  );
}

function Vacia() {
  const { borrador, lugar, cambiar, abrir, sesion } = useMesa();
  const { bloques } = borrador.estado;
  const otras = useMemo(
    () =>
      sesionesDelPlan(bloques).flatMap((s) => {
        const suya = sesionEn(bloques, { fase: s.i, micro: s.j, sesion: s.k });
        return suya && suya !== sesion && suya.prescriptions.length > 0 ? [{ nombre: s.nombre, suya }] : [];
      }),
    [bloques, sesion],
  );
  return (
    <div className="be-mesaent__vacia">
      <p>Esta sesión está vacía.</p>
      <div className="be-mesaent__elegir">
        <button type="button" className="be-boton" onClick={() => abrir({ que: 'agregar' })}>
          <Icono nombre="mas" tamano={18} />
          Agregar ejercicios
        </button>
        {otras.slice(0, CUANTAS_PARA_COPIAR).map(({ nombre, suya }) => (
          <button key={suya.sessionId ?? nombre} type="button" className="be-boton be-boton--secundario" onClick={() => cambiar((e) => llenarCon(e, lugar, suya, nuevoId), { que: `Copiaste lo de «${nombre}».` })}>
            <Icono nombre="duplicar" tamano={18} />
            Copiar «{nombre}»
          </button>
        ))}
        <button type="button" className="be-boton be-boton--secundario" onClick={() => abrir({ que: 'habituales' })}>
          <Icono nombre="habitual" tamano={18} />
          Un bloque o una sesión guardada
        </button>
      </div>
    </div>
  );
}
