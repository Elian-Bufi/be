'use client';

/**
 * La fuerza que BE estima en un ejercicio: el valor con la serie de la que sale, cómo se calculó, y las series que el profesional vio hacer.
 * - **Es una estimación** y se dice al lado del número, con su serie: no es una carga que se haya levantado.
 * - **Una serie observada no se edita:** la corrige o la anula quien la observó, con su motivo. La persona no la ve.
 */
import {
  COPY_FUERZA,
  COPY_NOTACION_DEL_ESFUERZO,
  copyDeLaEstimacion,
  esfuerzoEnCampo,
  estimacionALaVista,
  estimacionConLaDecima,
  laCuentaDeLaEstimacion,
  numero,
  textoDelEsfuerzo,
  type NotacionDelEsfuerzo,
  type PuntoDeFuerza,
} from '@be/domain';
import { useId, useState } from 'react';
import { CampoDeFecha } from '../../../../../components/campo-de-fecha';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { useNombres } from '../../../../../lib/nombres-ocultos';
import { COPY_COMO_SE_CALCULO, fechaLarga } from '../../../../pro/advisees/fuerza/como-se-calculo';
import { antiguedad, COPY_DEL_RUIDO, COPY_SUCESION, delMasReciente, estimacionDelPunto, loQueHaceFalta, loQueMueveUnRir, loQueNoEntroEnLaSesion, opcionDelCuadro, puedeSucederla, RIR_DEL_CUADRO, RIR_MAS_DE_2, valorDeLaTarjeta, type SerieObservadaEnVivo } from '../../../../pro/advisees/fuerza/fuerza';
import type { LecturaDeFuerza } from '../../../../pro/advisees/fuerza/lectura-de-fuerza';
import { COPY_SERIE_OBSERVADA, type FormularioDeSerieObservada } from '../../../../pro/advisees/fuerza/serie-observada';
import { useSucesion } from '../../../../pro/advisees/fuerza/suceder-serie-observada';
import { ProveedorDeLaNotacion } from '../../../../pro/advisees/notacion-del-esfuerzo';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Novedad } from '../../../piezas/novedad';
import { Dato, Parte } from '../../../piezas/parte';
import { Segmento } from '../../../piezas/segmento';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { nombreDePila } from '../cabeza/mensajes';
import { useFicha } from '../usar-ficha';
import { queEstimacion } from './ejercicio';
import { useObservarUnaSerie } from './observar';

export type LaFuerza = Extract<LecturaDeFuerza, { tipo: 'lista' }>;
export type VentanaDeFuerza = { readonly que: 'cuenta' | 'suceder'; readonly punto: PuntoDeFuerza } | { readonly que: 'registrar' };

const mayuscula = (t: string): string => `${t.charAt(0).toLocaleUpperCase('es')}${t.slice(1)}`;
/** «100 kg × 5, RIR 2» */
function deQueSerie(p: PuntoDeFuerza, notacion: NotacionDelEsfuerzo): string {
  const { load, completedRepetitions, rir } = p.estimate;
  return `${numero(load.value)}\u00a0${load.unit} × ${numero(completedRepetitions)}, ${textoDelEsfuerzo(rir, notacion)?.replace(' ', '\u00a0')}`;
}

export function FuerzaEstimada({ lectura, notacion, novedad, reintentar, alAbrir }: { lectura: LecturaDeFuerza; notacion: NotacionDelEsfuerzo; novedad: string | null; reintentar: () => void; alAbrir: (v: VentanaDeFuerza) => void }) {
  return (
    <Parte titulo={COPY_FUERZA.titulo}>
      <Novedad dice={novedad} />
      {lectura.tipo === 'lista' ? <LoEstimado fuerza={lectura} notacion={notacion} alAbrir={alAbrir} /> : lectura.tipo === 'cargando' ? <i className="be-espera be-fuerza__espera" /> : <Falla texto="No se pudo leer la fuerza estimada." reintentar={reintentar} />}
    </Parte>
  );
}

function LoEstimado({ fuerza: { apagado, encendido, deOtros }, notacion, alAbrir }: { fuerza: LaFuerza; notacion: NotacionDelEsfuerzo; alAbrir: (v: VentanaDeFuerza) => void }) {
  const { hoy, identidadId } = useFicha();
  const punto = valorDeLaTarjeta(apagado?.puntos ?? [], encendido?.puntos ?? []);
  const falta = punto ? null : loQueHaceFalta(encendido?.noEntraron ?? [], notacion);
  const observadas = delMasReciente(encendido?.puntos ?? []).filter((p) => puedeSucederla(p, identidadId));
  const e = punto ? estimacionDelPunto(punto, '') : null;
  return (
    <div className="be-fuerza">
      {punto && e ? (
        <p className="be-fuerza__valor">
          <strong>{estimacionALaVista(e)}</strong>
          <span>
            {mayuscula(queEstimacion(e.banda))} con {deQueSerie(punto, notacion)}
            <small>
              {punto.source === 'OBSERVED' ? 'Una serie observada ' : 'Una serie '}
              {antiguedad(punto.date, hoy)}
            </small>
          </span>
        </p>
      ) : (
        <>
          <p>{COPY_FUERZA.sinEstimacion}.</p>
          {falta?.motivos ? <p className="be-nota">{falta.motivos}</p> : null}
          <p className="be-nota">{falta?.regla}</p>
        </>
      )}
      <div className="be-fuerza__acciones">
        {punto ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alAbrir({ que: 'cuenta', punto })}>
            {COPY_COMO_SE_CALCULO.titulo}
          </button>
        ) : null}
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alAbrir({ que: 'registrar' })}>
          {COPY_SERIE_OBSERVADA.titulo}
        </button>
      </div>
      {observadas.length > 0 ? (
        <div>
          <h4>Las que observaste</h4>
          <ul className="be-fuerza__observadas">
            {observadas.map((p) => (
              <li key={p.pointId}>
                <span>
                  {deQueSerie(p, notacion)}
                  <small>El {diaDelAnioEnCurso(p.date, hoy)}</small>
                </span>
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alAbrir({ que: 'suceder', punto: p })}>
                  Corregir o anular
                  <span className="visualmente-oculto"> la del {diaDelAnioEnCurso(p.date, hoy)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {deOtros ? <p className="be-nota">Hay registros con otro profesional que no ves.</p> : null}
    </div>
  );
}

export function VentanasDeFuerza({ abierta, exerciseId, nombre, fuerza, notacion, alAbrir, alGuardar, alReleer, alCerrar }: { abierta: VentanaDeFuerza; exerciseId: string; nombre: string; fuerza: LaFuerza; notacion: NotacionDelEsfuerzo; alAbrir: (v: VentanaDeFuerza) => void; alGuardar: (dice: string) => void; /** Se cerró sin saber si algo quedó: si quedó, aparece. */ alReleer: () => void; alCerrar: () => void }) {
  if (abierta.que === 'cuenta') return <ComoSeCalculo punto={abierta.punto} fuerza={fuerza} nombre={nombre} notacion={notacion} alSuceder={() => alAbrir({ que: 'suceder', punto: abierta.punto })} alCerrar={alCerrar} />;
  const comun = { exerciseId, nombre, notacion, alGuardar, alCerrar };
  return <ProveedorDeLaNotacion value={notacion}>{abierta.que === 'registrar' ? <RegistrarUna {...comun} fuerza={fuerza} alReleer={alReleer} /> : <CorregirOAnular {...comun} observationId={abierta.punto.origin.id} />}</ProveedorDeLaNotacion>;
}

function ComoSeCalculo({ punto: p, fuerza, nombre, notacion, alSuceder, alCerrar }: { punto: PuntoDeFuerza; fuerza: LaFuerza; nombre: string; notacion: NotacionDelEsfuerzo; alSuceder: () => void; alCerrar: () => void }) {
  const { id, identidadId } = useFicha();
  const autor = useNombres().deQuien(p.writtenBy, id);
  const e = estimacionDelPunto(p, '');
  const C = COPY_COMO_SE_CALCULO;
  const deUnaSesion = p.origin.type === 'TRAINING_EXECUTION';
  const fuera = loQueNoEntroEnLaSesion(p, fuerza.encendido?.noEntraron ?? [], notacion);
  const mueve = loQueMueveUnRir([e.carga], e.unidad);
  return (
    <Ventana titulo={C.titulo} bajada={nombre} alCerrar={alCerrar} pie={puedeSucederla(p, identidadId) ? <button type="button" className="be-boton be-boton--secundario" onClick={alSuceder}>{COPY_SUCESION.abrir}</button> : null}>
      <div className="be-fuerza">
        <p>{COPY_FUERZA.queEs}</p>
        <dl className="be-datos">
          <Dato nombre={C.carga} valor={`${numero(e.carga)}\u00a0${e.unidad}`} />
          <Dato nombre={C.repeticiones} valor={numero(e.repeticiones)} />
          <Dato nombre={COPY_NOTACION_DEL_ESFUERZO.etiqueta[notacion]} valor={`${esfuerzoEnCampo(e.rir, notacion)}${notacion === 'RPE' ? ` (RIR ${numero(e.rir)})` : ''}`} />
          <Dato nombre={p.source === 'OBSERVED' ? 'La observó' : C.quien} valor={autor} />
          <Dato nombre={C.fecha} valor={fechaLarga(p.date)} />
        </dl>
        <div>
          <h4>La cuenta</h4>
          <p>{laCuentaDeLaEstimacion(e)}</p>
          <p className="be-nota">
            {e.unidad === 'kg' ? C.aLaVista : C.aLaVistaLb} {estimacionALaVista(e)}. Es el método de {COPY_FUERZA.metodo}, {COPY_FUERZA.banda[e.banda]}.
          </p>
          <p className="be-nota">
            {copyDeLaEstimacion(notacion).reglaDelRir}
            {mueve ? ` ${COPY_DEL_RUIDO.ruidoDeLaElegida(mueve.replace(/ /g, '\u00a0'))}` : ''}
          </p>
        </div>
        <div>
          <h4>{C.queNoSignifica}</h4>
          <p>{COPY_FUERZA.queNoSignifica(estimacionConLaDecima(e))}</p>
        </div>
        {deUnaSesion ? (
          <div>
            <h4>{C.enEsaSesion}</h4>
            <p>Si entra más de una serie, se toma la de mayor carga, nunca la de mayor estimación.</p>
            {fuera.length === 0 ? (
              <p className="be-nota">{C.todasEntraron}</p>
            ) : (
              <ul className="be-fuerza__fuera">
                {fuera.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </Ventana>
  );
}

/** Lo que falta puede estar más abajo de lo que se ve: se lleva ahí y, si es un campo, queda listo para escribir. */
function llevarAlError(formulario: HTMLFormElement): void {
  requestAnimationFrame(() => {
    const lugar = formulario.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
    lugar?.scrollIntoView({ block: 'center' });
    if (lugar?.matches('input, textarea')) lugar.focus({ preventScroll: true });
  });
}

interface DeUnFormulario {
  readonly exerciseId: string;
  readonly nombre: string;
  readonly notacion: NotacionDelEsfuerzo;
  readonly alGuardar: (dice: string) => void;
  readonly alCerrar: () => void;
}

function RegistrarUna({ exerciseId, nombre, notacion, fuerza, alGuardar, alReleer, alCerrar }: DeUnFormulario & { readonly fuerza: LaFuerza; readonly alReleer: () => void }) {
  const { token, id, sesionPerdida, nombre: persona, hoy } = useFicha();
  const quien = nombreDePila(persona) ?? 'La persona';
  const [falta, setFalta] = useState(false);
  const x = useObservarUnaSerie({
    token,
    id,
    exerciseId,
    hoy,
    zona: fuerza.zona,
    unidad: fuerza.encendido?.unidad ?? 'kg',
    notacion,
    sesionPerdida,
    alGuardar: (sigue) => {
      alGuardar(COPY_SERIE_OBSERVADA.guardada);
      if (!sigue) alCerrar();
    },
  });
  return (
    <Ventana
      titulo={COPY_SERIE_OBSERVADA.titulo}
      bajada={`${nombre}. ${COPY_SERIE_OBSERVADA.noLaVe(quien)}`}
      enviando={x.enviando}
      sinGuardar={x.conCambios || x.enDuda ? 'la serie' : null}
      enDuda={x.enDuda}
      alCerrar={() => {
        if (x.enDuda) alReleer();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <button type="submit" form="la-serie-observada" className="be-boton" aria-disabled={x.enviando || undefined}>
            {x.enviando ? COPY_SERIE_OBSERVADA.guardando : COPY_SERIE_OBSERVADA.guardar}
          </button>
        </>
      }
    >
      <form
        id="la-serie-observada"
        className="be-ficha__formulario"
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          if (x.enviando) return;
          setFalta(x.apagado !== null);
          if (x.apagado === null) void x.guardar();
          else llevarAlError(ev.currentTarget);
        }}
      >
        {x.falla ? <Falla texto={x.falla} /> : null}
        <Novedad dice={x.quedo} />
        <LaSerieQueViste f={x.f} cambiar={x.cambiar} hoy={hoy} notacion={notacion} quieto={x.enviando} />
        <LoQueDaria enVivo={x.enVivo} apagado={x.apagado} falta={falta} notacion={notacion} />
        <p className="be-nota">{COPY_SERIE_OBSERVADA.noSeEdita}</p>
      </form>
    </Ventana>
  );
}

function CorregirOAnular({ exerciseId, nombre, notacion, observationId, alGuardar, alCerrar }: DeUnFormulario & { readonly observationId: string }) {
  const { token, id, sesionPerdida, hoy } = useFicha();
  const [falta, setFalta] = useState(false);
  const C = COPY_SUCESION;
  const x = useSucesion({
    token,
    asesoradoId: id,
    exerciseId,
    observationId,
    hoy,
    sesionPerdida,
    alGuardar: (accion) => {
      alGuardar(accion === 'corregir' ? C.corregida : C.anulada);
      alCerrar();
    },
  });
  const lista = x.lectura.tipo === 'lista';
  /** Eso ya se dice en la estimación: no es del motivo. */
  const noSeEstima = x.accion === 'corregir' && x.enVivo !== null && x.enVivo.tipo !== 'estima';
  return (
    <Ventana
      titulo={C.titulo}
      bajada={nombre}
      enviando={x.enviando}
      sinGuardar={x.conCambios ? 'el cambio' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {lista ? (
            <button type="submit" form="corregir-la-observada" className="be-boton" aria-disabled={x.enviando || undefined}>
              {x.enviando ? C.guardando : x.accion === 'corregir' ? C.guardarCorreccion : C.anularla}
            </button>
          ) : null}
        </>
      }
    >
      {x.lectura.tipo === 'error' ? (
        <Falla texto={x.lectura.texto} reintentar={x.releer} />
      ) : x.lectura.tipo === 'no-esta' ? (
        <p className="be-vacio">Esta serie observada ya no está vigente: se corrigió o se anuló.</p>
      ) : !lista ? (
        <p className="be-nota" role="status">
          {C.leyendo}
        </p>
      ) : (
        <form
          id="corregir-la-observada"
          className="be-ficha__formulario"
          noValidate
          onSubmit={(ev) => {
            ev.preventDefault();
            if (x.enviando) return;
            setFalta(x.apagado !== null);
            if (x.apagado === null) void x.enviar();
            else llevarAlError(ev.currentTarget);
          }}
        >
          {x.falla ? <Falla texto={x.falla} /> : null}
          <div>
            <Segmento
              etiqueta={C.accion}
              valor={x.accion}
              opciones={[
                { valor: 'corregir', texto: C.corregir },
                { valor: 'anular', texto: C.anular },
              ]}
              alElegir={x.elegirAccion}
            />
            <p className="be-nota">{x.accion === 'corregir' ? C.corregirQueEs : C.anularQueEs} Las dos quedan en la historia.</p>
          </div>
          {x.accion === 'corregir' && x.f ? (
            <>
              <LaSerieQueViste f={x.f} cambiar={x.cambiar} hoy={hoy} notacion={notacion} quieto={x.enviando} />
              {x.enVivo ? <LoQueDaria enVivo={x.enVivo} apagado={null} falta={falta} notacion={notacion} /> : null}
            </>
          ) : null}
          <Campo etiqueta={C.motivo} ayuda="Queda guardado con la fecha y tu nombre." valor={x.motivo} alCambiar={x.escribirMotivo} maximo={500} renglones={2} deshabilitado={x.enviando} error={falta && !noSeEstima ? x.apagado : null} />
        </form>
      )}
    </Ventana>
  );
}

function LaSerieQueViste({ f, cambiar, hoy, notacion, quieto }: { f: FormularioDeSerieObservada; cambiar: (c: Partial<FormularioDeSerieObservada>) => void; hoy: string; notacion: NotacionDelEsfuerzo; quieto: boolean }) {
  const id = useId();
  const C = COPY_SERIE_OBSERVADA;
  const esfuerzo = notacion === 'RPE' ? C.rpe : C.rir;
  return (
    <>
      <div className="be-ficha__dos">
        <div>
          <CampoDeFecha id={`${id}-fecha`} etiqueta={C.fecha} value={f.fecha} hoy={hoy} max={hoy} onChange={(fecha) => cambiar({ fecha })} required />
        </div>
        <div>
          <h3>Unidad</h3>
          <Segmento
            etiqueta="Unidad de la carga"
            valor={f.unidad}
            opciones={[
              { valor: 'kg', texto: 'kg' },
              { valor: 'lb', texto: 'lb' },
            ]}
            alElegir={(unidad) => cambiar({ unidad })}
          />
        </div>
      </div>
      <div className="be-ficha__dos">
        <div>
          <Campo etiqueta={C.carga} unidad={f.unidad} valor={f.carga} alCambiar={(carga) => cambiar({ carga })} maximo={7} deshabilitado={quieto} />
        </div>
        <div>
          <Campo etiqueta={C.repeticiones} soloCifras valor={f.repeticiones} alCambiar={(repeticiones) => cambiar({ repeticiones })} maximo={3} deshabilitado={quieto} />
        </div>
      </div>
      <div>
        <h3>{esfuerzo}</h3>
        <Segmento etiqueta={esfuerzo} valor={f.rir === null ? null : String(f.rir)} opciones={[...RIR_DEL_CUADRO, RIR_MAS_DE_2].map((r) => ({ valor: String(r), texto: opcionDelCuadro(r, notacion, C.masDe2) }))} alElegir={(r) => cambiar({ rir: Number(r) })} />
        <p className="be-nota">{copyDeLaEstimacion(notacion).reglaDelRir}</p>
      </div>
      <Campo etiqueta={C.nota} opcional valor={f.nota} alCambiar={(nota) => cambiar({ nota })} maximo={500} renglones={2} deshabilitado={quieto} />
    </>
  );
}

/** Mientras se escribe: lo que daría o, si no se puede estimar, por qué. Una que no se estima no se guarda. */
function LoQueDaria({ enVivo, apagado, falta, notacion }: { enVivo: SerieObservadaEnVivo; apagado: string | null; falta: boolean; notacion: NotacionDelEsfuerzo }) {
  const noSePuede = apagado ?? (enVivo.tipo === 'estima' ? null : enVivo.texto);
  return (
    <div className="be-fuerza__vivo" aria-live="polite">
      {enVivo.tipo === 'estima' && noSePuede === null ? (
        <p className="be-fuerza__valor">
          <strong>{estimacionALaVista(enVivo.estimacion)}</strong>
          <span>
            {mayuscula(queEstimacion(enVivo.estimacion.banda))}
            <small>
              {laCuentaDeLaEstimacion(enVivo.estimacion)}
              {notacion === 'RPE' ? ` (${textoDelEsfuerzo(enVivo.estimacion.rir, notacion)} es RIR ${numero(enVivo.estimacion.rir)})` : ''}
            </small>
          </span>
        </p>
      ) : (
        <p className={falta ? 'be-campo__error' : 'be-nota'} role={falta ? 'alert' : undefined}>
          {noSePuede}
        </p>
      )}
    </div>
  );
}
