'use client';

/**
 * El chequeo semanal (DL-261), en General: la persona contesta cuatro toques por semana en su app, y acá se ven al lado de sus sesiones y
 * de los días en que registró comidas. Lo enciende quien la acompaña, con un día.
 * - **Una semana sin responder va punteada,** nunca en cero.
 * - **Al tocar una semana** se lee lo que contó, con sus palabras.
 * - Sin acceso no hay caja: BE contesta lo mismo que si no existiera.
 */
import { COPY_CHEQUEO, DIA_SUGERIDO, DIAS_DEL_CHEQUEO, PREGUNTAS_DEL_CHEQUEO, type ChequeoDeLaPersona, type ConfigurarChequeoRequest, type DiaDelChequeo } from '@be/domain';
import { useMemo, useState } from 'react';
import { api } from '../../../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../../../lib/intento';
import { dejarElChequeo, useElChequeo } from '../../../datos/contexto';
import { insistir, useGuardar } from '../../../datos/guardar';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { Caja } from './debajo';
import { cuandoPregunta, laDeEntrada, lasSemanas, loQueCoincidio, type UnaSemana } from './semanas';
import type { LosDatos } from './usar-datos';

const T = COPY_CHEQUEO;
const DIA_CORTO: Readonly<Record<DiaDelChequeo, string>> = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 7: 'Dom' };
const TITULO = 'Cómo fue cada semana';

/** `datos: null`: todavía no registró nada, y solo se ve lo que contó. */
export function ChequeoSemanal({ datos }: { datos: LosDatos | null }) {
  const ficha = useFicha();
  const { hoy, areas } = ficha;
  const { lectura, releer } = useElChequeo(ficha);
  const [ajustando, setAjustando] = useState(false);
  const chequeo = lectura.tipo === 'lista' ? lectura.valor : null;
  const semanas = useMemo(
    () =>
      chequeo
        ? lasSemanas(
            chequeo.weeks,
            {
              sesiones: datos && areas.includes('entrenamiento') ? { todas: datos.sesiones, sinLeer: datos.comoEntreno.sinLeer } : null,
              comido: datos && areas.includes('nutricion') ? { lo: datos.comido.kcal, sinLeer: datos.comoComio.kcal.sinLeer } : null,
            },
            hoy,
          )
        : [],
    [chequeo, datos, areas, hoy],
  );
  if (lectura.tipo === 'falla') {
    if (lectura.motivo === 'NO_ESTA') return null;
    return (
      <Caja titulo={TITULO}>
        <Falla texto={textoDelPorQue(lectura.motivo, 'su chequeo semanal')} reintentar={() => releer()} />
      </Caja>
    );
  }
  if (!chequeo) {
    return (
      <Caja titulo={TITULO}>
        <span className="be-espera be-general__espera" role="status" aria-label="Leyendo su chequeo semanal" />
      </Caja>
    );
  }
  const cuando = cuandoPregunta(chequeo, hoy, (d) => elDiaCivil(d, hoy));
  return (
    <Caja
      titulo={TITULO}
      bajada={cuando ?? (semanas.length > 0 ? 'El chequeo semanal está apagado: queda lo que respondió.' : 'Una vez por semana, su app le pregunta por el hambre, la energía, el descanso y lo que más le costó. Son cuatro toques.')}
      pie={
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setAjustando(true)}>
          {cuando ? 'Cambiar el día o apagarlo' : 'Encender el chequeo semanal'}
        </button>
      }
    >
      {semanas.length > 0 ? <LasSemanas key={semanas.map((s) => s.date).join()} semanas={semanas} espera={cuando !== null} /> : null}
      {ajustando ? (
        <VentanaDelChequeo
          chequeo={chequeo}
          alCerrar={(enDuda) => {
            setAjustando(false);
            if (enDuda) releer(true);
          }}
        />
      ) : null}
    </Caja>
  );
}

/** `espera`: está encendido, y la última todavía se puede responder. */
function LasSemanas({ semanas, espera }: { semanas: readonly UnaSemana[]; espera: boolean }) {
  const { hoy } = useFicha();
  const [elegida, setElegida] = useState(() => laDeEntrada(semanas));
  const dia = (d: string) => elDiaCivil(d, hoy);
  const sinResponder = (s: UnaSemana): string => (espera && s === semanas.at(-1) ? 'Todavía no respondió' : T.sinResponder);
  const actual = semanas.find((s) => s.date === elegida) ?? semanas.at(-1)!;
  const coincide = loQueCoincidio(semanas, dia);
  const numeros = [
    ['Sesiones', (s: UnaSemana) => s.sesiones],
    ['Días con comidas', (s: UnaSemana) => s.conComidas],
  ] as const;
  return (
    <>
      <table className="be-general__semanas">
        <caption className="visualmente-oculto">Lo que respondió cada semana</caption>
        <thead>
          <tr>
            <td />
            {semanas.map((s) => (
              <th key={s.date} scope="col" data-elegida={s === actual ? '' : undefined}>
                <button type="button" aria-pressed={s === actual} onClick={() => setElegida(s.date)}>
                  <span className="visualmente-oculto">Semana hasta el </span>
                  {/* Con un espacio común: en el teléfono, el mes baja de renglón. */}
                  {dia(s.date).replace('\u00a0', ' ')}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PREGUNTAS_DEL_CHEQUEO.map((p) => (
            <tr key={p}>
              <th scope="row">{T.pregunta[p]}</th>
              {semanas.map((s) => (
                <td key={s.date} data-elegida={s === actual ? '' : undefined}>
                  <i data-nivel={s.answer?.[p] ?? 'SIN'} aria-hidden="true" />
                  <span className="visualmente-oculto">{s.answer ? T.nivel[p][s.answer[p]] : sinResponder(s)}</span>
                </td>
              ))}
            </tr>
          ))}
          {numeros.map(([nombre, cuantos]) =>
            semanas.some((s) => cuantos(s) !== null) ? (
              <tr key={nombre}>
                <th scope="row">{nombre}</th>
                {semanas.map((s) => (
                  <td key={s.date} data-elegida={s === actual ? '' : undefined}>
                    {cuantos(s) ?? (
                      <>
                        <span aria-hidden="true">…</span>
                        <span className="visualmente-oculto">Sin leer</span>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ) : null,
          )}
        </tbody>
      </table>
      <div className="be-general__contado" aria-live="polite">
        <h4>
          Del {dia(actual.dias.desde)} al {dia(actual.dias.hasta)}
        </h4>
        {actual.answer ? (
          <>
            <dl className="be-datos">
              {PREGUNTAS_DEL_CHEQUEO.map((p) => (
                <div key={p}>
                  <dt>{T.pregunta[p]}</dt>
                  <dd>{T.nivel[p][actual.answer![p]]}</dd>
                </div>
              ))}
              <div>
                <dt>Lo que más le costó</dt>
                <dd>{T.costo[actual.answer.hardest]}</dd>
              </div>
            </dl>
            {actual.answer.message ? <blockquote className="be-general__cita">{actual.answer.message}</blockquote> : null}
          </>
        ) : (
          <p className="be-nota">{sinResponder(actual)}.</p>
        )}
      </div>
      {coincide ? (
        <>
          <h4>Para mirar en la revisión</h4>
          <p className="be-nota">{coincide}</p>
        </>
      ) : null}
    </>
  );
}

/** Encenderlo, cambiar el día o apagarlo. */
function VentanaDelChequeo({ chequeo, alCerrar }: { chequeo: ChequeoDeLaPersona; alCerrar: (enDuda: boolean) => void }) {
  const { token, id, sesionPerdida, avisar } = useFicha();
  const encendido = chequeo.status === 'ON';
  const [dia, setDia] = useState<DiaDelChequeo>(chequeo.weekday ?? DIA_SUGERIDO);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  const { guardando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const mandar = async (pedido: ConfigurarChequeoRequest) => {
    if (guardando) return;
    setFalla(null);
    const clave = intento.actual(JSON.stringify(pedido));
    const r = await guardar(() => insistir(() => api.configurarChequeoSemanal(token, id, pedido, clave)));
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    if (!r.ok) return setFalla({ texto: mensajeDeFallo(r), enDuda: esIncierto(r) });
    dejarElChequeo(id, r.datos.data);
    avisar({ texto: pedido.status === 'OFF' ? `Apagaste el chequeo semanal.${chequeo.weeks.some((s) => s.answer) ? ' Lo que respondió queda.' : ''}` : encendido ? 'Cambiaste el día del chequeo semanal.' : 'Encendiste el chequeo semanal.' });
    alCerrar(false);
  };
  const igual = encendido && dia === chequeo.weekday;
  return (
    <Ventana
      titulo="Chequeo semanal"
      bajada="Su app se lo pregunta una vez por semana. Si no contesta, no insiste."
      ancho="chica"
      enviando={guardando}
      sinGuardar={falla?.enDuda ? 'el chequeo semanal' : null}
      enDuda={falla?.enDuda ?? false}
      alCerrar={() => alCerrar(falla?.enDuda === true)}
      pie={
        <>
          <Cancelar />
          {encendido ? (
            <button type="button" className="be-boton be-boton--secundario" aria-disabled={guardando || undefined} onClick={() => void mandar({ status: 'OFF' })}>
              Apagarlo
            </button>
          ) : null}
          <button type="button" className="be-boton" aria-disabled={guardando || igual || undefined} aria-busy={guardando} onClick={() => (igual ? undefined : void mandar({ status: 'ON', weekday: dia }))}>
            {encendido ? 'Guardar el día' : 'Encenderlo'}
          </button>
        </>
      }
    >
      <p>Qué día se lo pregunta</p>
      <Segmento className="be-general__que-dia" etiqueta="Qué día se lo pregunta" valor={String(dia)} opciones={DIAS_DEL_CHEQUEO.map((d) => ({ valor: String(d), texto: DIA_CORTO[d], dicho: T.dia[d] }))} alElegir={(v) => setDia(DIAS_DEL_CHEQUEO.find((d) => String(d) === v) ?? DIA_SUGERIDO)} />
      <p className="be-nota">Pregunta por el hambre, la energía, el descanso y lo que más le costó; si quiere, suma unas palabras. Si otro profesional también lo tiene encendido, contesta una sola vez y les llega a los dos.</p>
      {falla ? <Falla texto={falla.texto} /> : null}
    </Ventana>
  );
}
