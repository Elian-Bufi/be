'use client';

/**
 * Las fotos de chequeo que la persona comparte: dos fechas de una pose, lado a lado, con cortina o fundidas; la serie en el tiempo; o las
 * tres poses juntas. Al lado, cuánto daban sus medidas en esos días.
 * - **Con su permiso.** Si no hay ninguna para mostrar se dice eso, y no por qué: que no las comparta es asunto suyo.
 * - **Las medidas son las de la toma más cercana,** hasta a una semana de cada foto; con su fecha escrita. Si no hubo una, se dice.
 * - **A pantalla entera** se ven las dos grandes, para mirarlas con la persona: sin las medidas ni el resto de la ficha.
 */
import { COPY_FOTOS_DE_CHEQUEO, diasEntreChequeos, fechaCivil, NOMBRE_DE_LA_POSE } from '@be/domain';
import { useCallback, useState } from 'react';
import { ExplicacionAPedido } from '../../../../../components/explicacion-a-pedido';
import { Icono } from '../../../../../components/icono';
import { useLasFotos, type LosChequeos } from '../../../datos/fotos-de-chequeo';
import { textoDelPorQue, type PorQueNo } from '../../../datos/usar-estante';
import type { EnElEstante } from '../../../datos/estante';
import { Falla } from '../../../piezas/falla';
import { Segmento } from '../../../piezas/segmento';
import { Ventana } from '../../../piezas/ventana';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { DosFotos, LasTresPoses, useManejo } from './comparar-fotos';
import { EnElTiempoLasFotos } from './fotos-en-el-tiempo';
import { deATomas, enLaToma, elValor, lasPrimeras, MANERA, MANERAS, SIN_DATO, sinResta, type Manera, type Medida, type Toma } from './lectura';
import { alCambiarUna, alElegirUna, laFotoDe, lasPoses, loQueSeCompara, suToma } from './lectura-de-las-fotos';
import { ElCambio } from './linea';
import { EnLugarDeLaFoto } from './una-foto';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

const DICE = COPY_FOTOS_DE_CHEQUEO.comparar;
const DE_A_DOS: readonly Manera[] = ['lado', 'cortina', 'fundido'];

export function Fotos({ leido, lectura, releer, mira }: { leido: LoLeido | null; lectura: EnElEstante<LosChequeos, PorQueNo>; releer: () => void; mira: QueSeMira }) {
  if (lectura.tipo === 'cargando') {
    return (
      <div role="status" aria-busy="true">
        <span className="visualmente-oculto">Leyendo sus fotos…</span>
        <span className="be-espera be-antropo__que-viene" aria-hidden="true" />
      </div>
    );
  }
  if (lectura.tipo === 'falla' && lectura.motivo !== 'NO_ESTA') return <Falla texto={textoDelPorQue(lectura.motivo, 'sus fotos')} reintentar={releer} />;
  if (lectura.tipo === 'falla' || lectura.valor.chequeos.length === 0) {
    return (
      <div className="be-vacio">
        <EnLugarDeLaFoto pose="FRONT" />
        <p>{DICE.sinCompartir}</p>
        <p className="be-nota">Las saca en su app, y las comparte si quiere: se pide aparte de sus medidas.</p>
      </div>
    );
  }
  return <SusFotos datos={lectura.valor} leido={leido} mira={mira} />;
}

function SusFotos({ datos, leido, mira }: { datos: LosChequeos; leido: LoLeido | null; mira: QueSeMira }) {
  const { token, sesionPerdida, id, hoy, zona } = useFicha();
  const { filtros, filtrar } = mira;
  const { como } = filtros;
  const poses = lasPoses(datos.chequeos);
  const comparo = loQueSeCompara(datos.chequeos, filtros);
  const { pose, antes, despues } = comparo;
  const [enLaSerie, setEnLaSerie] = useState<readonly string[]>([]);
  const [entera, setEntera] = useState(false);
  const manejo = useManejo();
  const dos = [antes, despues];
  const mirando = como === 'tiempo' ? enLaSerie : (como === 'poses' ? poses : [pose]).flatMap((p) => dos.map((c) => laFotoDe(c, p)));
  const { foto, reintentar } = useLasFotos(token, id, mirando.filter((f): f is string => Boolean(f)), sesionPerdida);
  const mirar = useCallback((ids: readonly string[]) => setEnLaSerie(ids), []);

  const medidas = leido ? lasPrimeras(leido.medidas, null, 5) : [];
  const medida = medidas.find((m) => m.clave === filtros.medida) ?? medidas.find((m) => m.clave === 'perimetro-cintura') ?? medidas[0] ?? null;
  const dia = (f: string): string => elDiaCivil(f, hoy);
  const maneras = (cuales: readonly Manera[]) => <Segmento etiqueta="Cómo mirarlas" valor={como} opciones={cuales.map((m) => ({ valor: m, texto: MANERA[m] }))} alElegir={(v) => filtrar((f) => ({ ...f, como: v }))} />;
  const quePose = como !== 'poses' && poses.length > 1 ? <Segmento etiqueta="Qué pose" valor={pose} opciones={poses.map((p) => ({ valor: p, texto: NOMBRE_DE_LA_POSE[p] }))} alElegir={(v) => filtrar((f) => ({ ...f, pose: v }))} /> : null;
  const deADos = como === 'tiempo' || como === 'poses' ? null : { como, comparo, foto, reintentar, manejo, alCambiar: (cual: 'antes' | 'despues', c: string) => filtrar((f) => ({ ...f, ...alCambiarUna(comparo, cual, c) })) };
  return (
    <div className="be-antropo-fotos" data-como={como}>
      <div className="be-antropo__barra">
        {maneras(MANERAS)}
        <div className="be-antropo-fotos__que">
          {quePose}
          {deADos ? (
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setEntera(true)}>
              Pantalla entera
            </button>
          ) : null}
        </div>
      </div>
      {entera && deADos ? (
        <div className="be-antropo-entera">
          <Ventana titulo="Sus fotos" ancho="grande" alCerrar={() => setEntera(false)}>
            <div className="be-antropo-fotos" data-como={como}>
              <div className="be-antropo__barra">
                {maneras(DE_A_DOS)}
                {quePose}
              </div>
              <DosFotos {...deADos} entera />
            </div>
          </Ventana>
        </div>
      ) : null}
      <div className="be-antropo-fotos__mesa">
        {como === 'tiempo' ? (
          <EnElTiempoLasFotos
            comparo={comparo}
            foto={foto}
            reintentar={reintentar}
            mirar={mirar}
            medidas={medidas}
            medida={medida}
            leido={leido}
            alTocar={(c) => filtrar((f) => ({ ...f, ...alElegirUna(comparo, c) }))}
            alElegirMedida={(clave) => filtrar((f) => ({ ...f, medida: clave }))}
            alComparar={() => filtrar((f) => ({ ...f, como: 'lado' }))}
          />
        ) : (
          <>
            {comparo.chequeos.length > 2 ? (
              <ol className="be-antropo-fotos__fechas" aria-label="Los chequeos">
                {comparo.chequeos.map((c) => (
                  <li key={c.id}>
                    <button type="button" aria-pressed={c === antes || c === despues} onClick={() => filtrar((f) => ({ ...f, ...alElegirUna(comparo, c.id) }))}>
                      {dia(c.fecha)}
                    </button>
                  </li>
                ))}
              </ol>
            ) : null}
            {deADos ? <DosFotos {...deADos} /> : <LasTresPoses comparo={comparo} poses={poses} foto={foto} reintentar={reintentar} />}
          </>
        )}
        <aside className="be-antropo-fotos__lado" aria-label="Sus medidas en esos días">
          {comparo.chequeos.length === 1 && como !== 'tiempo' ? <p className="be-nota">{DICE.unSoloChequeo}</p> : null}
          {como !== 'tiempo' && antes && despues ? <p className="be-antropo-fotos__cuanto">{diasEntreChequeos(antes.fecha, despues.fecha) === 1 ? 'Un día' : `${diasEntreChequeos(antes.fecha, despues.fecha)} días`} entre las dos fotos.</p> : null}
          {como !== 'tiempo' && leido ? <EnEsosDias medidas={medidas} tomas={[suToma(leido.tomas, antes), suToma(leido.tomas, despues)]} hayAntes={antes !== null} alAbrir={(toma, clave) => mira.abrir(toma, (f) => ({ ...f, medida: clave }))} /> : null}
          <div className="be-antropo-fotos__permiso be-nota">
            <Icono nombre="candado" tamano={18} />
            <p>{DICE.compartidasDesde(dia(fechaCivil(datos.desde, zona)))} Las puede retirar cuando quiera.</p>
            <ExplicacionAPedido nombre={DICE.cuidado} como="div" lugar="esquina" conCartel={false}>
              <ul>
                {DICE.cuidados.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </ExplicacionAPedido>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Cuánto daban sus medidas cerca de cada foto, con la fecha de la toma: rara vez es la misma. */
function EnEsosDias({ medidas, tomas: [a, b], hayAntes, alAbrir }: { medidas: readonly Medida[]; tomas: readonly [Toma | null, Toma | null]; hayAntes: boolean; alAbrir: (toma: string, medida: string) => void }) {
  const { hoy } = useFicha();
  if (!a && !b) return <p className="be-nota">No hay una toma a menos de una semana de {hayAntes ? 'estas fotos' : 'esta foto'}.</p>;
  const pares = deATomas(medidas, a?.id ?? '', b?.id ?? '');
  const lasDos = a !== null && b !== null && a.id !== b.id;
  const dato = (m: Medida, t: Toma | null): string => {
    const hay = t ? enLaToma(m, t.id) : null;
    return !hay ? '' : hay.tipo === 'falta' ? SIN_DATO[hay.porQue].corto : elValor(m, hay.punto.valor);
  };
  return (
    <>
      <table className="be-antropo-fotos__tabla">
        <caption>Las tomas de esos días</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="visualmente-oculto">Medida</span>
            </th>
            {lasDos || (a && !b) ? <th scope="col">{elDiaCivil(a!.dia, hoy)}</th> : null}
            {b ? <th scope="col">{elDiaCivil(b.dia, hoy)}</th> : null}
            {lasDos ? <th scope="col">Cambio</th> : null}
          </tr>
        </thead>
        <tbody>
          {pares.map((p) => {
            const { medida: m, cambio: c } = p;
            return (
              <tr key={m.clave}>
                <th scope="row">
                  <button type="button" aria-haspopup="dialog" onClick={() => alAbrir((b ?? a)!.id, m.clave)}>
                    {m.nombre} <small>{m.unidad}</small>
                  </button>
                </th>
                {lasDos || (a && !b) ? <td>{dato(m, a)}</td> : null}
                {b ? (
                  <td>
                    <strong>{dato(m, b)}</strong>
                  </td>
                ) : null}
                {lasDos ? <td>{c ? <ElCambio medida={m} cambio={c} /> : <small>{sinResta(p)}</small>}</td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      {hayAntes && !lasDos ? <p className="be-nota">{a && b ? 'Las dos fotos son de los días de la misma toma.' : `No hay una toma a menos de una semana de la ${a ? 'segunda' : 'primera'} foto.`}</p> : null}
    </>
  );
}
