'use client';

/**
 * Lo que contestó la persona, donde se arma su plan: en una franja, lo que no puede estar en su comida; en la ventana, todo lo que
 * importa para planificar, en sus palabras y con su fuente (`loImportante`, de BE). Es lo que dijo ella: acá se lee, no se cambia.
 */
import { loImportante, type GrupoDeAlimento } from '@be/domain';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { dia as elDia, horaDelDia } from '../../../../lib/formato';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { useLoQueContesto, type LoQueContesto } from '../../datos/mesa-comidas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { Ventana } from '../../piezas/ventana';
import { loQueSeCuida, NADA_QUE_CUIDAR } from './cuidado';
import { loQueDijo, NADA_DICHO } from './lo-que-dijo';
import { loQueNoCome } from './lo-que-no-come';

const NADA_AFUERA: readonly GrupoDeAlimento[] = [];

/** Lo leído y lo que su estilo deja afuera, que también usan las opciones. */
export function useLoSuyo(token: string, personaId: string, sesionPerdida: SesionPerdida) {
  const { delProfesional } = useNombres();
  const { lectura, releer } = useLoQueContesto(token, personaId, sesionPerdida);
  const [abierta, setAbierta] = useState(false);
  const leido = lectura.tipo === 'lista' ? lectura.valor : null;
  const enCorto = useMemo(() => (leido ? loQueNoCome(leido.formularios) : null), [leido]);
  const cuidar = useMemo(() => (leido ? loQueSeCuida(leido.formularios, enCorto?.afuera ?? NADA_AFUERA) : NADA_QUE_CUIDAR), [leido, enCorto]);
  const dijo = useMemo(() => (leido ? loQueDijo(leido.formularios) : NADA_DICHO), [leido]);
  const grupos = useMemo(() => (leido ? loImportante('NUTRICION', { formularios: leido.formularios, habitos: habitosDe(leido) }, { fecha: elDia, hora: (iso) => horaDelDia(new Date(iso)), nombre: delProfesional }) : []), [leido, delProfesional]);
  return { lectura, releer, leido, enCorto, grupos, afuera: enCorto?.afuera ?? NADA_AFUERA, cuidar, dijo, abierta, abrir: () => setAbierta(true), cerrar: () => setAbierta(false) };
}
export type LoSuyo = ReturnType<typeof useLoSuyo>;

const habitosDe = (l: LoQueContesto) => (l.habitos ? { answers: [...l.habitos.answers], recordedAt: l.habitos.recordedAt } : null);

export function LaFranja({ suyo }: { suyo: LoSuyo }) {
  const { lectura, enCorto, grupos } = suyo;
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'lo que contestó: fijate si tiene alergias antes de seguir')} reintentar={() => suyo.releer()} />;
  if (lectura.tipo !== 'lista') return <div className="be-mesacom-franja be-espera" aria-hidden="true" />;
  const delicado = grupos.some((g) => g.datos.some((d) => d.sensible));
  return (
    <section className="be-mesacom-franja" data-fuerte={!enCorto || enCorto.loPrimero ? '' : undefined} aria-label="Lo que contestó">
      <Icono nombre="info" tamano={18} />
      <p>
        {enCorto ? (
          <>
            {enCorto.loPrimero ? <strong>{enCorto.loPrimero}</strong> : null} {enCorto.despues}
          </>
        ) : (
          <>
            <strong>No se sabe si tiene alergias ni qué no come.</strong> Todavía no contestó el formulario de nutrición.
          </>
        )}
        {delicado ? ' Contó algo más, para leer antes de armar el plan.' : null}
      </p>
      {grupos.length > 0 ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={suyo.abrir}>
          Lo que contestó
        </button>
      ) : null}
    </section>
  );
}

export function VentanaDeLoQueContesto({ suyo, nombre }: { suyo: LoSuyo; nombre: string }) {
  return (
    <Ventana titulo={`Lo que contestó ${nombre}`} bajada="En sus palabras, lo que importa para su plan." ancho="cajon" alCerrar={suyo.cerrar}>
      <div className="be-mesacom-contesto">
        {suyo.leido?.sinLeerLosHabitos ? <Falla texto="No pudimos leer sus hábitos: puede faltar algo." reintentar={() => suyo.releer(true)} /> : null}
        {suyo.grupos.map((g) => (
          <section key={g.clave}>
            <h3>{g.titulo}</h3>
            <dl>
              {g.datos.map((d) => (
                <div key={d.clave}>
                  <dt>{d.pregunta}</dt>
                  <dd>
                    {d.respuesta}
                    {d.nota ? <small>{d.nota}</small> : null}
                    <small>
                      {d.fuente.nombre}, {elDia(d.fuente.fecha)}
                    </small>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Ventana>
  );
}
