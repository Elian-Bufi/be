'use client';

/**
 * La lista de plantillas de comidas: cada una con lo que da un día, a la vista. Los filtros van en la dirección, como en las de
 * entrenamiento (`../lista.tsx`). Hoy son todas tuyas: BE todavía no ofrece las suyas.
 */
import type { ResumenDePlantillaNutricional } from '@be/domain';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { alSalirDeLaSesion } from '../../../../lib/al-salir-de-la-sesion';
import { cambiarLaDireccion } from '../../../../lib/direccion';
import { useALaVista } from '../../../../lib/medios';
import { useLasTuyasDeComidas } from '../../datos/comidas';
import { useFavoritas } from '../../datos/favoritas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Aviso, useAviso } from '../../piezas/aviso';
import { Desplegable } from '../../piezas/desplegable';
import { Falla } from '../../piezas/falla';
import { Segmento } from '../../piezas/segmento';
import { CabezaDePlantillas } from '../cabeza';
import { DE_QUIEN, EN_QUE_ESTADO, esDe, estaEnElEstado, hrefDeLaLista, lasQueSeVen, unoDe, type EnQueEstado, type PlantillaDeLaLista } from '../filtros';
import { RUTA_DE_COMIDAS as RUTA } from '../rutas';
import { LadoALadoDeComidas } from './lado-a-lado';
import type { QueSeMira } from './lectura';
import { VentanaDeUnaDeComidas } from './nueva';
import { EsperaDeLosHaces, TapaDeComidas } from './tapa';

type EnLaLista = PlantillaDeLaLista & { readonly tuya: ResumenDePlantillaNutricional };
/** Mientras no haya de BE, «Tuyas» y «De BE» no separan nada: quedan «Todas» y «Favoritas». */
const DE_LAS_COMIDAS = DE_QUIEN.filter((o) => o.valor === 'todas' || o.valor === 'favoritas');

// Los filtros con los que se estaba mirando la lista: «Plantillas», en una abierta, vuelve ahí.
let dondeEstaba = RUTA;
export const volverALasComidas = (): string => dondeEstaba;

export function ListaDeComidas({ token, identidadId, sesionPerdida, parametros }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; parametros: ReadonlyURLSearchParams }) {
  const de = unoDe(DE_LAS_COMIDAS, parametros.get('de'));
  const ver = unoDe(EN_QUE_ESTADO, parametros.get('ver'));
  const { estado, recargar, verMas, sinArea } = useLasTuyasDeComidas(token, sesionPerdida);
  const { favoritas, alternar } = useFavoritas(identidadId);
  const { aviso, cerrar } = useAviso(RUTA);
  const [nueva, setNueva] = useState(false);
  useEffect(() => {
    dondeEstaba = hrefDeLaLista(RUTA, de, ver);
  }, [de, ver]);

  const todas = useMemo<EnLaLista[]>(() => (estado.tipo === 'listo' ? estado.items.map((p) => ({ clave: `c:${p.templateId}`, de: 'TUYA', nombre: p.name, retirada: p.state === 'ARCHIVED', tuya: p })) : []), [estado]);
  const paraComparar = useMemo(() => ({ tuyas: todas.filter((p) => !p.retirada).map((p) => p.tuya) }), [todas]);
  const seVen = lasQueSeVen(todas, ver, de, favoritas);
  const leyendo = estado.tipo === 'cargando';
  /** Sin ninguna plantilla no hay qué filtrar. */
  const vacia = estado.tipo === 'listo' && todas.length === 0;
  const cuantas = (d: typeof de) => (leyendo ? null : todas.filter((p) => estaEnElEstado(p, ver) && esDe(p, d, favoritas)).length);

  return (
    <>
      <Aviso aviso={aviso} alCerrar={cerrar} />
      <CabezaDePlantillas actual={RUTA}>
        {vacia ? null : <Desplegable etiqueta="Qué plantillas se ven" valor={ver} opciones={EN_QUE_ESTADO} alElegir={(v) => cambiarLaDireccion(hrefDeLaLista(RUTA, de, v))} deshabilitado={sinArea} />}
        <button type="button" className="be-boton" disabled={sinArea} onClick={() => setNueva(true)}>
          <Icono nombre="mas" tamano={18} />
          Nueva plantilla
        </button>
      </CabezaDePlantillas>

      <section aria-labelledby="titulo-de-la-lista">
        <h2 id="titulo-de-la-lista" className="visualmente-oculto">
          De comidas
        </h2>
        {sinArea ? (
          <p className="be-vacio">Esta parte es de Nutrición, y tu cuenta no tiene esa área.</p>
        ) : (
          <>
            {vacia ? null : (
              <div className="be-filtros">
                <Segmento etiqueta="Cuáles" valor={de} opciones={DE_LAS_COMIDAS.map((o) => ({ ...o, cuantas: cuantas(o.valor) }))} alElegir={(v) => cambiarLaDireccion(hrefDeLaLista(RUTA, v, ver))} />
                {de === 'favoritas' ? <p className="be-nota">Las favoritas se guardan en este navegador.</p> : null}
              </div>
            )}
            {estado.tipo === 'error' ? <Falla texto={textoDelPorQue(estado.motivo, 'tus plantillas de comidas')} reintentar={() => void recargar()} /> : null}
            {seVen.length > 0 || leyendo ? (
              <ul className="be-tapas" aria-busy={leyendo || undefined}>
                {seVen.map((p) => (
                  <TapaDeComidas key={p.clave} token={token} sesionPerdida={sesionPerdida} plantilla={p.tuya} favorita={favoritas.has(p.clave)} alAlternar={() => alternar(p.clave)} />
                ))}
                {leyendo ? [0, 1, 2].map((i) => <TapaQueViene key={i} />) : null}
              </ul>
            ) : estado.tipo === 'listo' ? (
              <NoHayNinguna deFavoritas={de === 'favoritas'} ver={ver} hayAlguna={todas.length > 0} />
            ) : null}
            {estado.tipo === 'listo' && !estado.completa ? (
              <button type="button" className="be-boton be-boton--secundario be-ver-mas" disabled={estado.actualizando} onClick={() => void verMas()}>
                {estado.actualizando ? 'Leyendo…' : 'Ver más'}
              </button>
            ) : null}
            {seVen.length > 0 ? (
              <div className="be-pie-de-tapas">
                <p className="be-nota">Cada línea es un día posible: una opción de cada comida. Un haz cerrado da casi las mismas calorías elija lo que elija; uno abierto deja mucha diferencia.</p>
              </div>
            ) : null}
          </>
        )}
      </section>
      {sinArea ? null : <Comparar token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} hay={paraComparar} />}
      {nueva ? <VentanaDeUnaDeComidas token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} alCerrar={() => setNueva(false)} /> : null}
    </>
  );
}

// Lo último que se comparó, mientras dura la sesión: volver de una plantilla lo encuentra como estaba.
let ultimas: { readonly a: string | null; readonly b: string | null } = { a: null, b: null };
alSalirDeLaSesion(() => {
  ultimas = { a: null, b: null };
  dondeEstaba = RUTA;
});

function Comparar({ hay, ...cuenta }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; hay: { readonly tuyas: readonly ResumenDePlantillaNutricional[] } }) {
  const { ref, aLaVista } = useALaVista<HTMLDivElement>(true);
  const [elegidas, setElegidas] = useState(ultimas);
  const [mira, setMira] = useState<QueSeMira>('kcal');
  // Primero las que tienen cantidades: sin ellas no hay calorías que comparar.
  const claves = [...hay.tuyas].sort((x, y) => Number(y.copiedQuantities) - Number(x.copiedQuantities)).map((p) => `c:${p.templateId}`);
  const sirve = (clave: string | null) => clave !== null && (clave.startsWith('p:') || claves.includes(clave));
  const a = sirve(elegidas.a) ? elegidas.a : (claves.find((c) => c !== elegidas.b) ?? null);
  const b = sirve(elegidas.b) ? elegidas.b : (claves.find((c) => c !== a) ?? null);
  return (
    <div ref={ref}>
      {claves.length > 0 ? (
        <LadoALadoDeComidas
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
          mira={mira}
          alMirar={setMira}
          titulo="Una al lado de la otra"
          bajada="Con la misma escala: cuánto puede dar un día con cada una."
          haceFalta={aLaVista}
        />
      ) : null}
    </div>
  );
}

function TapaQueViene() {
  return (
    <li className="be-tapa be-tapa--comidas" aria-hidden="true">
      <div className="be-tapa__dibujo">
        <EsperaDeLosHaces />
      </div>
      <span className="be-espera be-tapa__nombre-que-viene" />
    </li>
  );
}

function NoHayNinguna({ deFavoritas, ver, hayAlguna }: { deFavoritas: boolean; ver: EnQueEstado; hayAlguna: boolean }) {
  const que = !hayAlguna ? 'Todavía no tenés ninguna. Se guardan desde el plan de alguien, sin su nombre ni tus notas.' : deFavoritas ? 'Tocá la estrella de una plantilla y queda acá.' : ver === 'retiradas' ? 'No retiraste ninguna.' : 'No tenés ninguna en uso.';
  return (
    <div className="be-vacio">
      <p>{que}</p>
      {hayAlguna ? (
        <button type="button" className="be-boton be-boton--secundario" onClick={() => cambiarLaDireccion(hrefDeLaLista(RUTA, 'todas', deFavoritas || ver === 'retiradas' ? 'en-uso' : 'cualquiera'))}>
          Ver todas
        </button>
      ) : null}
    </div>
  );
}
