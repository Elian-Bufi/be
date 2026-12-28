'use client';

/**
 * Una Plantilla de BE abierta: qué trabaja sobre el cuerpo, cada sesión serie por serie y lo que se decidió con ella.
 * - **Retirarla no toca ningún plan:** deja de ofrecerse, y se la puede volver a ofrecer.
 * - Del lado de Administración los descansos y las aproximaciones siempre se saben: están en su contenido.
 */
import { COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION as C, NOMBRE_DE_LA_DIVISION, type PlantillaDeBeParaAdministrar } from '@be/domain';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { dia } from '../../../../lib/formato';
import { usePlantillasDeBe } from '../../datos/administracion';
import { textoDelPorQue } from '../../datos/usar-estante';
import { Desplegable } from '../../piezas/desplegable';
import { Falla } from '../../piezas/falla';
import { NoEsta } from '../../piezas/no-esta';
import { Novedad } from '../../piezas/novedad';
import { Parte } from '../../piezas/parte';
import { Segmento } from '../../piezas/segmento';
import { Ventana } from '../../piezas/ventana';
import { Lamina } from '../../plantillas/lamina';
import { enSemanas, leerPlantillaDeBe, renglonDeLaTapa, semanaDeLaTapa } from '../../plantillas/lectura';
import { Planilla } from '../../plantillas/planilla';
import { historiaDeLaPlantilla } from '../catalogo';
import { DarDeBaja, useDarDeAlta } from '../disponibilidad';
import { nadaQuePerder } from '../ejercicios/su-foto';
import { BotonQueManda } from '../piezas';
import { PLANTILLAS } from '../secciones';
import type { DelCatalogo } from './del-catalogo';
import { EscribirPlantilla } from './escribir';

export function PlantillaDeBeAbierta({ clave, catalogo, alCerrar }: { clave: string; catalogo: DelCatalogo; alCerrar: () => void }) {
  // Entre todas: retirarla o volver a ofrecerla la saca de la lista que se mira, y no se tiene que cerrar por eso.
  const { lectura, releer } = usePlantillasDeBe('ALL', '');
  const [encima, setEncima] = useState<'editar' | 'retirar' | null>(null);
  const [quedo, setQuedo] = useState<string | null>(null);
  const p = lectura.tipo === 'lista' ? (lectura.valor.filas.find((x) => x.key === clave) ?? null) : null;
  const ofrecer = useDarDeAlta({
    mandar: (token, idempotencia) => apiAdministrativa.decidirSobrePlantillaDeBe(token, clave, { decision: 'PUBLISH' }, idempotencia),
    que: [clave, p?.version, p?.history.length],
    repetido: { codigo: 'NAME_ALREADY_IN_CATALOG', dice: C.nombreRepetidoAlOfrecer },
    alQuedar: () => setQuedo(p ? C.ofrecida(p.name) : null),
  });
  if (lectura.tipo === 'lista' && !p) return <NoEsta que="esa plantilla" enFemenino puedeSer="que la dirección esté cortada" todos={`${PLANTILLAS}?cuales=todas`} reintentar={null} alCerrar={alCerrar} />;
  const hecho = (dice: string) => {
    setEncima(null);
    setQuedo(dice);
  };
  return (
    <>
      <Ventana
        titulo={p?.name ?? 'Plantilla'}
        bajada={p ? [NOMBRE_DE_LA_DIVISION[p.split], C.version(p.version), C.estado[p.state].toLowerCase()].join(' · ') : null}
        ancho="grande"
        queMuestra={clave}
        enLaDireccion
        alCerrar={alCerrar}
        pie={
          p === null ? null : (
            <>
              {p.state === 'PUBLISHED' ? (
                <button type="button" className="be-boton be-boton--secundario be-admin-corta" aria-haspopup="dialog" onClick={() => setEncima('retirar')}>
                  {C.retirar}
                </button>
              ) : null}
              <button type="button" className={`be-boton${p.state === 'PUBLISHED' ? '' : ' be-boton--secundario'}`} aria-haspopup="dialog" onClick={() => setEncima('editar')}>
                {C.editar}
              </button>
              {p.state === 'WITHDRAWN' ? <BotonQueManda dice={C.ofrecer} mandandoDice="Guardando…" mandando={ofrecer.mandando} alTocar={ofrecer.dar} /> : null}
            </>
          )
        }
      >
        <Novedad dice={quedo} />
        {ofrecer.falla ? <Falla texto={ofrecer.falla} /> : null}
        {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'esa plantilla')} reintentar={releer} /> : null}
        {lectura.tipo === 'lista' && lectura.sinActualizar ? <Falla texto="No se pudo actualizar: puede haber cambiado." reintentar={releer} /> : null}
        {p ? <LoQueLleva key={p.version} plantilla={p} catalogo={catalogo} /> : lectura.tipo === 'cargando' ? <span className="be-espera be-admin-que-viene" /> : null}
      </Ventana>
      {p && encima === 'editar' ? <EscribirPlantilla plantilla={p} catalogo={catalogo} alCerrar={() => setEncima(null)} alGuardar={(q) => hecho(C.guardada(q.name, q.version))} /> : null}
      {p && encima === 'retirar' ? (
        <DarDeBaja
          pregunta={C.retirarPregunta(p.name)}
          confirmar={C.retirar}
          mandandoDice={C.retirando}
          quePasa={[C.retirarExplica]}
          mandar={(motivo, mandar) => {
            const pedido = { decision: 'WITHDRAW' as const, ...(motivo ? { reason: motivo } : {}) };
            return mandar([clave, p.history.length, pedido], (token, idempotencia) => apiAdministrativa.decidirSobrePlantillaDeBe(token, clave, pedido, idempotencia));
          }}
          alCerrar={() => setEncima(null)}
          alQuedar={() => hecho(C.retirada(p.name))}
        />
      ) : null}
    </>
  );
}

function LoQueLleva({ plantilla: p, catalogo }: { plantilla: PlantillaDeBeParaAdministrar; catalogo: DelCatalogo }) {
  const leida = useMemo(() => leerPlantillaDeBe(p, p.content), [p]);
  const [fase, setFase] = useState<string | null>(null);
  const [indice, setIndice] = useState<number | null>(null);
  const { paraDibujar } = catalogo;
  const semana = leida.semanas.find((s) => s.clave === fase) ?? semanaDeLaTapa(leida);
  const sesion = semana && indice !== null ? (semana.sesiones[indice] ?? null) : null;
  const cual = sesion ? indice : null;
  const comunes = { token: '', sesionPerdida: nadaQuePerder, ejercicios: paraDibujar };
  const sinEstar = [...new Set(leida.semanas.flatMap((s) => s.sesiones.flatMap((x) => x.ejercicios.filter((e) => !e.disponible).map((e) => e.nombre))))];
  if (!semana) return null;
  const dice = [semana.semanas ? enSemanas(semana.semanas) : null, semana.proposito, semana.progresion].flatMap((x) => (x ? [x.replace(/\.$/, '')] : []));
  return (
    <>
      <p className="be-nota">{[renglonDeLaTapa(leida), p.suggestedDays ? `se sugiere ${p.suggestedDays}` : null].filter(Boolean).join(' · ')}</p>
      {p.description ? <p className="be-admin-plantilla__que-es">{p.description}</p> : null}
      {sinEstar.length > 0 ? (
        <p className="be-aparte">
          <Icono nombre="aviso" tamano={18} /> {sinEstar.length === 1 ? `«${sinEstar[0]}» está dado de baja y no entra al usarla. Cambialo desde «Editar».` : `Hay ${sinEstar.length} ejercicios dados de baja que no entran al usarla: ${sinEstar.join(', ')}. Cambialos desde «Editar».`}
        </p>
      ) : null}
      <div className="be-abierta__que-se-mira">
        <Segmento
          etiqueta="Qué se mira"
          valor={cual === null ? 'semana' : String(cual)}
          opciones={[{ valor: 'semana', texto: 'La semana' }, ...semana.sesiones.map((s, i) => ({ valor: String(i), texto: s.nombre }))]}
          alElegir={(v) => setIndice(v === 'semana' ? null : Number(v))}
        />
        {leida.semanas.length > 1 ? (
          <Desplegable
            etiqueta="Qué fase"
            valor={semana.clave}
            opciones={leida.semanas.map((s) => ({ valor: s.clave, texto: s.nombre, detalle: s.semanas ? enSemanas(s.semanas) : undefined }))}
            alElegir={(v) => {
              setFase(v);
              setIndice(null);
            }}
          />
        ) : null}
      </div>
      {dice.length > 0 ? (
        <p className="be-nota be-abierta__fase">
          <strong>{semana.nombre} · </strong>
          {dice.join(' · ')}
        </p>
      ) : null}
      {paraDibujar.estado === 'falla' ? <Falla texto={textoDelPorQue(paraDibujar.motivo ?? 'OTRO', 'los músculos de los ejercicios')} reintentar={paraDibujar.releer} /> : null}
      <section aria-label={sesion ? `Qué trabaja ${sesion.nombre}` : 'Qué trabaja en la semana'} aria-busy={paraDibujar.estado === 'cargando' || undefined}>
        <Lamina key={`${semana.clave}|${cual}`} semana={semana} indice={cual} {...comunes} />
      </section>
      {(sesion ? [sesion] : semana.sesiones).map((s) => (
        <Parte key={s.clave} titulo={s.nombre}>
          <Planilla sesion={s} {...comunes} />
        </Parte>
      ))}
      <Parte titulo="Historia">
        <ol className="be-admin-historia">
          {historiaDeLaPlantilla(p).map((h, i) => (
            <li key={`${h.cuando}-${i}`}>
              <p>{h.que}</p>
              {h.motivo ? <p>«{h.motivo}»</p> : null}
              <p className="be-nota">
                {dia(h.cuando)} · {h.quien}
              </p>
            </li>
          ))}
        </ol>
      </Parte>
    </>
  );
}
