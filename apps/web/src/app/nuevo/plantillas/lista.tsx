'use client';

/**
 * La lista de plantillas de entrenamiento: las de BE y las propias juntas, cada una con lo que trabaja a la vista.
 * - **Los filtros van en la dirección** (`?de=be&ver=retiradas`): volver de una plantilla, recargar o mandarse el enlace los
 *   conserva.
 * - **Las que quedaron sin terminar** van primero, con el borde punteado; los cambios sin terminar de una que ya se usa se
 *   dicen en la suya.
 * - **Lo que no se pudo leer se dice y se reintenta,** sin tapar el resto: que fallen las de BE no esconde las propias.
 */
import type { PlantillaDeBeApi, ResumenDePlantillaDeEntrenamiento } from '@be/domain';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { AvisoFlotante } from '../../../components/ayuda';
import { ExplicacionAPedido } from '../../../components/explicacion-a-pedido';
import { Icono } from '../../../components/icono';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { tomarAvisoPara } from '../../../lib/aviso-al-llegar';
import { cambiarLaDireccion } from '../../../lib/direccion';
import { useALaVista } from '../../../lib/medios';
import { DESDE_LA_NUEVA, hrefDelEditor } from '../../pro/templates/training/vuelta';
import { useFavoritas } from '../datos/favoritas';
import { cambiosDe, useAbrirElEditor, useLasTuyas, usePreparaciones } from '../datos/las-tuyas';
import { useLasDeBe, type SesionPerdida } from '../datos/plantillas';
import { textoDelPorQue } from '../datos/usar-estante';
import { Desplegable } from '../piezas/desplegable';
import { Falla } from '../piezas/falla';
import { EscalaDeSeries } from '../piezas/matriz';
import { Segmento } from '../piezas/segmento';
import { CabezaDePlantillas } from './cabeza';
import { LadoALado, type LoQueSePuedeComparar } from './lado-a-lado';
import { DE_QUIEN, EN_QUE_ESTADO, esDe, estaEnElEstado, lasQueSeVen, QUE_DICE_EL_COLOR, type DeQuien, type EnQueEstado, type PlantillaDeLaLista } from './lectura';
import { EsperaDelDibujo, TapaDeBe, TapaPropia, TapaSinTerminar } from './tapa';

type EnLaLista = PlantillaDeLaLista & ({ readonly de: 'BE'; readonly be: PlantillaDeBeApi } | { readonly de: 'TUYA'; readonly tuya: ResumenDePlantillaDeEntrenamiento });

const RUTA = '/nuevo/plantillas';
const unoDe = <V extends string>(opciones: readonly { readonly valor: V }[], pedido: string | null): V => (opciones.find((o) => o.valor === pedido) ?? opciones[0]).valor;

/** La dirección de la lista con sus filtros; los de siempre no se escriben. */
export function hrefDeLaLista(de: DeQuien, ver: EnQueEstado): string {
  const p = new URLSearchParams();
  if (de !== DE_QUIEN[0].valor) p.set('de', de);
  if (ver !== EN_QUE_ESTADO[0].valor) p.set('ver', ver);
  const texto = p.toString();
  return texto ? `${RUTA}?${texto}` : RUTA;
}

// Los filtros con los que se estaba mirando la lista: «Plantillas», en una abierta, vuelve ahí.
let dondeEstaba = RUTA;
export const volverALaLista = (): string => dondeEstaba;

export function ListaDePlantillas({ token, identidadId, sesionPerdida, parametros }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; parametros: ReadonlyURLSearchParams }) {
  const de = unoDe(DE_QUIEN, parametros.get('de'));
  const ver = unoDe(EN_QUE_ESTADO, parametros.get('ver'));
  const { estado: tuyas, recargar, verMas, sinArea } = useLasTuyas(token, sesionPerdida);
  const { lectura: deBe, releer: releerLasDeBe } = useLasDeBe(token, sesionPerdida);
  const preparaciones = usePreparaciones(token, sesionPerdida);
  const { favoritas, alternar } = useFavoritas(identidadId);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const editor = useAbrirElEditor(token, sesionPerdida, useCallback((texto: string) => setError(texto), []));
  useEffect(() => {
    dondeEstaba = hrefDeLaLista(de, ver);
  }, [de, ver]);
  useEffect(() => {
    const llegada = tomarAvisoPara(RUTA);
    if (llegada) setAviso(llegada);
  }, []);

  const todas = useMemo<EnLaLista[]>(
    () => [
      ...(tuyas.tipo === 'listo' ? tuyas.items.map((p): EnLaLista => ({ clave: `t:${p.templateId}`, de: 'TUYA', nombre: p.name, retirada: p.state === 'ARCHIVED', tuya: p })) : []),
      ...(deBe.tipo === 'lista' ? deBe.valor.map((p): EnLaLista => ({ clave: `be:${p.key}`, de: 'BE', nombre: p.name, retirada: false, be: p })) : []),
    ],
    [tuyas, deBe],
  );
  const paraComparar = useMemo<LoQueSePuedeComparar>(
    () => ({ tuyas: tuyas.tipo === 'listo' ? tuyas.items.filter((p) => p.state === 'ACTIVE') : [], deBe: deBe.tipo === 'lista' ? deBe.valor : [] }),
    [tuyas, deBe],
  );
  const sinTerminar = preparaciones.tipo === 'lista' ? preparaciones.lista.filter((p) => p.templateId === null) : [];
  const seVen = lasQueSeVen(todas, ver, de, favoritas);
  const leyendo = tuyas.tipo === 'cargando' || deBe.tipo === 'cargando';
  const cuantas = (d: DeQuien) => (leyendo ? null : todas.filter((p) => estaEnElEstado(p, ver) && esDe(p, d, favoritas)).length);
  const conSinTerminar = ver !== 'retiradas' && (de === 'todas' || de === 'tuyas') ? sinTerminar : [];

  return (
    <>
      {aviso ? (
        <AvisoFlotante onCerrar={() => setAviso(null)}>
          <p>{aviso}</p>
        </AvisoFlotante>
      ) : null}
      <CabezaDePlantillas actual={RUTA}>
        <Desplegable etiqueta="Qué plantillas se ven" valor={ver} opciones={EN_QUE_ESTADO} alElegir={(v) => cambiarLaDireccion(hrefDeLaLista(de, v))} />
        <button type="button" className="be-boton" disabled={editor.abriendo || sinArea} onClick={() => void editor.nueva()}>
          <Icono nombre="mas" tamano={18} />
          {editor.abriendo ? 'Abriendo…' : 'Nueva plantilla'}
        </button>
      </CabezaDePlantillas>
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}

      <section aria-labelledby="titulo-de-la-lista">
        <h2 id="titulo-de-la-lista" className="visualmente-oculto">
          De entrenamiento
        </h2>
        <div className="be-filtros">
          <Segmento etiqueta="De quién" valor={de} opciones={DE_QUIEN.map((o) => ({ ...o, cuantas: cuantas(o.valor) }))} alElegir={(v) => cambiarLaDireccion(hrefDeLaLista(v, ver))} />
          {de === 'favoritas' ? <p className="be-nota">Las favoritas se guardan en este navegador.</p> : null}
        </div>
        {tuyas.tipo === 'error' ? <Falla texto={textoDelPorQue(tuyas.motivo, 'tus plantillas')} reintentar={() => void recargar()} /> : null}
        {deBe.tipo === 'falla' && deBe.motivo !== 'SIN_AREA' ? <Falla texto={textoDelPorQue(deBe.motivo, 'las plantillas de BE')} reintentar={releerLasDeBe} /> : null}
        {preparaciones.tipo === 'falla' ? <p className="be-nota">No se pudo leer lo que tenés sin terminar.</p> : null}
        {seVen.length > 0 || conSinTerminar.length > 0 || leyendo ? (
          <ul className="be-tapas" aria-busy={leyendo || undefined}>
            {conSinTerminar.map((p) => (
              <TapaSinTerminar key={p.draftId} preparacion={p} href={hrefDelEditor(p.draftId, DESDE_LA_NUEVA)} />
            ))}
            {seVen.map((p) =>
              p.de === 'BE' ? (
                <TapaDeBe key={p.clave} token={token} sesionPerdida={sesionPerdida} plantilla={p.be} href={`${RUTA}?be=${encodeURIComponent(p.be.key)}`} favorita={favoritas.has(p.clave)} alAlternar={() => alternar(p.clave)} />
              ) : (
                <TapaPropia
                  key={p.clave}
                  token={token}
                  sesionPerdida={sesionPerdida}
                  plantilla={p.tuya}
                  preparacion={cambiosDe(preparaciones, p.tuya.templateId)}
                  href={`${RUTA}?plantilla=${encodeURIComponent(p.tuya.templateId)}`}
                  favorita={favoritas.has(p.clave)}
                  alAlternar={() => alternar(p.clave)}
                />
              ),
            )}
            {leyendo && seVen.length === 0 ? [0, 1, 2, 3].map((i) => <TapaQueViene key={i} />) : null}
          </ul>
        ) : (
          <NoHayNinguna de={de} ver={ver} alVerTodas={() => cambiarLaDireccion(RUTA)} />
        )}
        {tuyas.tipo === 'listo' && !tuyas.completa ? (
          <button type="button" className="be-boton be-boton--secundario be-ver-mas" disabled={tuyas.actualizando} onClick={() => void verMas()}>
            {tuyas.actualizando ? 'Leyendo…' : 'Ver más'}
          </button>
        ) : null}
        {seVen.length > 0 ? (
          <div className="be-pie-de-tapas">
            <p className="be-nota">Al lado del cuerpo, qué trabaja cada día. De las que tienen varias fases, se ve la primera.</p>
            <span className="be-pie-de-tapas__escala">
              <EscalaDeSeries />
              <ExplicacionAPedido nombre="Qué dice cada color" como="div" lugar="esquina">
                <p className="nota">{QUE_DICE_EL_COLOR.semana}</p>
                <p className="nota">{QUE_DICE_EL_COLOR.dia}</p>
                <p className="nota">{QUE_DICE_EL_COLOR.cuenta}</p>
                <p className="nota">{QUE_DICE_EL_COLOR.noDice}</p>
              </ExplicacionAPedido>
            </span>
          </div>
        ) : null}
      </section>
      <Comparar token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} hay={paraComparar} />
    </>
  );
}

// Lo último que se comparó, mientras dura la sesión: volver de una plantilla lo encuentra como estaba.
let ultimas: { readonly a: string | null; readonly b: string | null } = { a: null, b: null };
alSalirDeLaSesion(() => {
  ultimas = { a: null, b: null };
  dondeEstaba = RUTA;
});

function Comparar({ hay, ...cuenta }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; hay: LoQueSePuedeComparar }) {
  const { ref, aLaVista } = useALaVista<HTMLDivElement>(true);
  const [elegidas, setElegidas] = useState(ultimas);
  const claves = [...hay.tuyas.map((p) => `t:${p.templateId}`), ...hay.deBe.map((p) => `be:${p.key}`)];
  const sirve = (clave: string | null) => clave !== null && (clave.startsWith('p:') || claves.includes(clave));
  const a = sirve(elegidas.a) ? elegidas.a : (claves.find((c) => c !== elegidas.b) ?? null);
  const b = sirve(elegidas.b) ? elegidas.b : (claves.find((c) => c !== a) ?? null);
  return (
    <div ref={ref}>
      {claves.length > 0 ? (
        <LadoALado
          {...cuenta}
          hay={hay}
          a={a}
          b={b}
          alElegir={(lado, clave) => {
            // Elegir de un lado lo que ya está del otro los cambia de lugar.
            const nuevas = lado === 'a' ? { a: clave, b: clave === b ? a : b } : { a: clave === a ? b : a, b: clave };
            ultimas = nuevas;
            setElegidas(nuevas);
          }}
          titulo="Una al lado de la otra"
          bajada="Elegí qué comparar: dos plantillas, o una con el plan de alguien."
          haceFalta={aLaVista}
        />
      ) : null}
    </div>
  );
}

function TapaQueViene() {
  return (
    <li className="be-tapa" aria-hidden="true">
      <div className="be-tapa__dibujo">
        <EsperaDelDibujo />
      </div>
      <span className="be-espera be-tapa__nombre-que-viene" />
    </li>
  );
}

function NoHayNinguna({ de, ver, alVerTodas }: { de: DeQuien; ver: EnQueEstado; alVerTodas: () => void }) {
  const que = de === 'favoritas' ? 'Tocá la estrella de una plantilla y queda acá.' : ver === 'retiradas' ? (de === 'be' ? 'Las plantillas de BE no se retiran.' : 'No retiraste ninguna.') : de === 'be' ? 'Hoy no hay plantillas de BE.' : 'Todavía no tenés ninguna.';
  return (
    <div className="be-vacio">
      <p>{que}</p>
      {de !== 'todas' || ver !== 'en-uso' ? (
        <button type="button" className="be-boton be-boton--secundario" onClick={alVerTodas}>
          Ver todas
        </button>
      ) : null}
    </div>
  );
}
