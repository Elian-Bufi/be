'use client';

/**
 * La primera sesión, con quién: a quién le falta, quién ya la hizo y quiénes venían de antes. Se abre desde Personas y desde Tu semana; la
 * sesión se hace en la ficha de cada una. Solo se leen las evaluaciones de quienes recién empiezan, de a pocas.
 */
import { fechaCivil } from '@be/domain';
import { useMemo, useState, type ReactNode } from 'react';
import { Enlace } from '../../../components/enlace';
import { Retrato } from '../../../components/retrato';
import { useNombres } from '../../../lib/nombres-ocultos';
import { armarElDirectorio } from '../../pro/directorio';
import { useEvaluacionesDeVarias } from '../datos/para-entrenar';
import { useLosVinculos } from '../datos/personas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { Listo, Ventana } from '../piezas/ventana';
import { useLasEmpezadas } from './ficha/entrenamiento/primera/usar-sesion';
import { hrefDeFicha } from './ficha/rutas';
import { elDiaDe } from './lectura';
import { cuandoLaHizo, deEntrenamiento, type UnaDeEntrenamiento } from './primeras';
import './primeras-sesiones.css';

const ZONA = 'America/Argentina/Buenos_Aires';
/** Cuántas se leen por vez: cada una es un pedido con datos de salud. */
const DE_A = 12;

export function VentanaDeLasPrimerasSesiones({ token, identidadId, sesionPerdida, alCerrar }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; alCerrar: () => void }) {
  const { delAsesorado } = useNombres();
  const { lectura, releer } = useLosVinculos(token, sesionPerdida);
  const [ahora] = useState(() => Date.now());
  const [tope, setTope] = useState(DE_A);
  const empezadas = useLasEmpezadas();
  const leidos = lectura.tipo === 'lista' ? lectura.valor : null;
  const { recientes, deAntes } = useMemo(() => deEntrenamiento(leidos ? armarElDirectorio(leidos.vinculos, identidadId, delAsesorado) : [], ahora), [leidos, identidadId, delAsesorado, ahora]);
  const aLeer = useMemo(() => recientes.slice(0, tope).map((p) => p.id), [recientes, tope]);
  const evaluaciones = useEvaluacionesDeVarias(token, aLeer, sesionPerdida);

  const hoy = fechaCivil(new Date(ahora).toISOString(), ZONA);
  const dia = (instante: string) => elDiaDe(instante, hoy, ZONA);
  const miradas = recientes.slice(0, tope).map((p) => {
    const l = evaluaciones.de(p.id);
    return { p, leyendo: l === null, falla: l?.tipo === 'falla', hecha: l?.tipo === 'lista' ? cuandoLaHizo(l.valor) : null };
  });
  const hechas = miradas.filter((x) => x.hecha !== null);
  const porHacer = miradas.filter((x) => x.hecha === null && !x.leyendo && !x.falla);
  const sinLeer = miradas.filter((x) => x.falla).length;
  const leyendo = lectura.tipo === 'cargando' || miradas.some((x) => x.leyendo);
  const quedan = recientes.length - miradas.length;

  const hacerla = (p: UnaDeEntrenamiento) => (
    <Enlace href={hrefDeFicha(p.id, 'entrenamiento', 'plan', { primera: 'hacer' })} className="be-boton be-boton--secundario be-boton--compacto" aria-label={`${empezadas.has(p.id) ? 'Seguir' : 'Empezar'} la primera sesión de ${p.nombre}`}>
      {empezadas.has(p.id) ? 'Seguir' : 'Empezar'}
    </Enlace>
  );
  const una = (p: UnaDeEntrenamiento, dice: string, boton: ReactNode) => (
    <li key={p.id}>
      <Retrato nombre={p.nombre} identidad={p.id} tamano="medio" />
      <p>
        <strong>{p.nombre}</strong>
        <small>{dice}</small>
      </p>
      {boton}
    </li>
  );
  const conVos = (p: UnaDeEntrenamiento) => (empezadas.has(p.id) ? 'La dejaste empezada' : `En Entrenamiento desde el ${dia(p.desde)}`);
  return (
    <Ventana titulo="Primera sesión" bajada="Lo que hace mientras mirás, y con qué arranca su plan." alCerrar={alCerrar} pie={<Listo />}>
      {lectura.tipo === 'falla' ? (
        <Falla texto={textoDelPorQue(lectura.motivo, 'las personas que acompañás')} reintentar={releer} />
      ) : (
        <div className="be-primeras" aria-busy={leyendo}>
          {porHacer.length > 0 ? <Grupo titulo="Por hacer">{porHacer.map(({ p }) => una(p, conVos(p), hacerla(p)))}</Grupo> : null}
          {leyendo ? <span className="be-espera be-primeras__espera" aria-hidden="true" /> : null}
          {!leyendo && porHacer.length === 0 && sinLeer === 0 && quedan === 0 ? <p className="be-vacio">{hechas.length > 0 ? 'Todas las que empezaron hace poco ya la hicieron.' : 'Nadie empezó Entrenamiento en los últimos tres meses.'}</p> : null}
          {sinLeer > 0 ? <Falla texto={sinLeer === 1 ? 'De una persona no se pudo leer si ya la hizo.' : `De ${sinLeer} personas no se pudo leer si ya la hicieron.`} reintentar={evaluaciones.reintentar} /> : null}
          {quedan > 0 && !leyendo ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => setTope((t) => t + DE_A)}>
              Mirar {quedan === 1 ? 'una más' : `${Math.min(quedan, DE_A)} más`}
            </button>
          ) : null}
          {hechas.length > 0 ? (
            <Grupo titulo="Hechas">
              {hechas.map(({ p, hecha }) =>
                una(
                  p,
                  `La hizo el ${dia(hecha!)}`,
                  <Enlace href={hrefDeFicha(p.id, 'entrenamiento', 'plan', { primera: 'ver' })} className="be-boton be-boton--secundario be-boton--compacto" aria-label={`Ver la primera sesión de ${p.nombre}`}>
                    Ver
                  </Enlace>,
                ),
              )}
            </Grupo>
          ) : null}
          {deAntes.length > 0 ? (
            <Grupo titulo="Ya venían con vos" bajada="También sirve al volver de un parate.">
              {deAntes.map((p) => una(p, conVos(p), hacerla(p)))}
            </Grupo>
          ) : null}
        </div>
      )}
    </Ventana>
  );
}

function Grupo({ titulo, bajada = null, children }: { titulo: string; bajada?: string | null; children: ReactNode }) {
  return (
    <section>
      <h3>{titulo}</h3>
      {bajada ? <p className="be-nota">{bajada}</p> : null}
      <ul>{children}</ul>
    </section>
  );
}
