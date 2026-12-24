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
import { useEffect, useMemo, useState } from 'react';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { Enlace } from '../../../components/enlace';
import { ExplicacionAPedido } from '../../../components/explicacion-a-pedido';
import { Icono } from '../../../components/icono';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { cambiarLaDireccion } from '../../../lib/direccion';
import { useALaVista } from '../../../lib/medios';
import { DESDE_LA_NUEVA, hrefDelEditor } from '../../pro/templates/training/vuelta';
import { useFavoritas } from '../datos/favoritas';
import { cambiosDe, useAbrirElEditor, useLasTuyas, usePreparaciones } from '../datos/las-tuyas';
import { useLasDeBe, type SesionPerdida } from '../datos/plantillas';
import { textoDelPorQue } from '../datos/usar-estante';
import { Aviso, useAviso } from '../piezas/aviso';
import { Desplegable } from '../piezas/desplegable';
import { Falla } from '../piezas/falla';
import { EscalaDeSeries } from '../piezas/matriz';
import { Segmento } from '../piezas/segmento';
import { siNoEspera } from '../piezas/si-no-espera';
import { CabezaDePlantillas } from './cabeza';
import { VentanaDeCopia } from './copia';
import { DE_QUIEN, EN_QUE_ESTADO, esDe, estaEnElEstado, hrefDeLaLista, lasQueSeVen, unoDe, type DeQuien, type EnQueEstado, type PlantillaDeLaLista } from './filtros';
import { LadoALado, type LoQueSePuedeComparar } from './lado-a-lado';
import { QUE_DICE_EL_COLOR } from './lectura';
import { VentanaDeUnaNueva } from './nueva';
import { hrefDeUnaDeBe, hrefDeUnaPropia, RUTA_DE_COMIDAS, RUTA_DE_PLANTILLAS as RUTA } from './rutas';
import { EsperaDelDibujo, TapaDeBe, TapaPropia, TapaSinTerminar } from './tapa';

type EnLaLista = PlantillaDeLaLista & ({ readonly de: 'BE'; readonly be: PlantillaDeBeApi } | { readonly de: 'TUYA'; readonly tuya: ResumenDePlantillaDeEntrenamiento });

// Los filtros con los que se estaba mirando la lista: «Plantillas», en una abierta, vuelve ahí.
let dondeEstaba = RUTA;
export const volverALaLista = (): string => dondeEstaba;

export function ListaDePlantillas({ token, identidadId, sesionPerdida, parametros }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; parametros: ReadonlyURLSearchParams }) {
  const de = unoDe(DE_QUIEN, parametros.get('de'));
  const ver = unoDe(EN_QUE_ESTADO, parametros.get('ver'));
  const { estado: tuyas, recargar, verMas, sinArea } = useLasTuyas(token, sesionPerdida);
  const { lectura: deBe, releer: releerLasDeBe } = useLasDeBe(token, sesionPerdida);
  const preparaciones = usePreparaciones(token, sesionPerdida);
  const editor = useAbrirElEditor(token, sesionPerdida);
  const { favoritas, alternar } = useFavoritas(identidadId);
  const { aviso, cerrar } = useAviso(RUTA);
  const [ventana, setVentana] = useState<'nueva' | PlantillaDeBeApi | null>(null);
  useEffect(() => {
    dondeEstaba = hrefDeLaLista(RUTA, de, ver);
  }, [de, ver]);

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
  /** Una lista que no se pudo leer no tiene cero: no se sabe cuántas hay. */
  const seSabe = (d: DeQuien) => (d === 'be' || tuyas.tipo === 'listo') && (d === 'tuyas' || deBe.tipo === 'lista');
  const cuantas = (d: DeQuien) => (seSabe(d) ? todas.filter((p) => estaEnElEstado(p, ver) && esDe(p, d, favoritas)).length : null);
  /** Hay más tuyas de las que se leyeron: se piden con «Ver más». */
  const faltan = tuyas.tipo === 'listo' && !tuyas.completa;
  const conSinTerminar = ver !== 'retiradas' && (de === 'todas' || de === 'tuyas') ? sinTerminar : [];

  // Sin el área no hay nada que reintentar: se dice y se ofrece la otra.
  if (sinArea) {
    return (
      <>
        <Aviso aviso={aviso} alCerrar={cerrar} />
        <CabezaDePlantillas actual={RUTA} />
        <div className="be-vacio">
          <p>Esta parte es de Entrenamiento, y tu cuenta no tiene esa área.</p>
          <Enlace href={RUTA_DE_COMIDAS} className="be-boton be-boton--secundario">
            Ver las de comidas
          </Enlace>
        </div>
      </>
    );
  }

  return (
    <>
      <Aviso aviso={aviso} alCerrar={cerrar} />
      <CabezaDePlantillas actual={RUTA}>
        <Desplegable etiqueta="Qué plantillas se ven" valor={ver} opciones={EN_QUE_ESTADO} alElegir={(v) => cambiarLaDireccion(hrefDeLaLista(RUTA, de, v))} />
        <button type="button" className="be-boton" onClick={() => setVentana('nueva')}>
          <Icono nombre="mas" tamano={18} />
          Nueva plantilla
        </button>
      </CabezaDePlantillas>

      <section aria-labelledby="titulo-de-la-lista">
        <h2 id="titulo-de-la-lista" className="visualmente-oculto">
          De entrenamiento
        </h2>
        <div className="be-filtros">
          <Segmento etiqueta="De quién" valor={de} opciones={DE_QUIEN.map((o) => ({ ...o, cuantas: cuantas(o.valor), alMenos: faltan && o.valor !== 'be' }))} alElegir={(v) => cambiarLaDireccion(hrefDeLaLista(RUTA, v, ver))} />
          {de === 'favoritas' ? <p className="be-nota">Las favoritas se guardan en este navegador.</p> : null}
        </div>
        {tuyas.tipo === 'error' ? <Falla texto={textoDelPorQue(tuyas.motivo, 'tus plantillas')} reintentar={() => void recargar()} /> : null}
        {deBe.tipo === 'falla' && deBe.motivo !== 'SIN_AREA' ? <Falla texto={textoDelPorQue(deBe.motivo, 'las plantillas de BE')} reintentar={releerLasDeBe} /> : null}
        {preparaciones.tipo === 'falla' ? <p className="be-nota">No se pudo leer lo que tenés sin terminar.</p> : null}
        {seVen.length > 0 || conSinTerminar.length > 0 || leyendo ? (
          <ul className="be-tapas" aria-busy={leyendo || undefined}>
            {conSinTerminar.map((p) => (
              <TapaSinTerminar key={p.draftId} token={token} sesionPerdida={sesionPerdida} preparacion={p} href={hrefDelEditor(p.draftId, DESDE_LA_NUEVA)} />
            ))}
            {seVen.map((p) =>
              p.de === 'BE' ? (
                <TapaDeBe key={p.clave} token={token} sesionPerdida={sesionPerdida} plantilla={p.be} href={hrefDeUnaDeBe(p.be.key)} favorita={favoritas.has(p.clave)} alAlternar={() => alternar(p.clave)} />
              ) : (
                <TapaPropia
                  key={p.clave}
                  token={token}
                  sesionPerdida={sesionPerdida}
                  plantilla={p.tuya}
                  preparacion={cambiosDe(preparaciones, p.tuya.templateId)}
                  href={hrefDeUnaPropia(p.tuya.templateId)}
                  favorita={favoritas.has(p.clave)}
                  alAlternar={() => alternar(p.clave)}
                />
              ),
            )}
            {leyendo && seVen.length === 0 ? [0, 1, 2, 3].map((i) => <TapaQueViene key={i} />) : null}
          </ul>
        ) : seSabe(de) ? (
          <NoHayNinguna de={de} ver={ver} faltan={faltan && de !== 'be'} alVerTodas={() => cambiarLaDireccion(RUTA)} />
        ) : null}
        {tuyas.tipo === 'listo' && tuyas.fallaAlActualizar ? <Falla texto={textoDelPorQue(tuyas.fallaAlActualizar, faltan ? 'las que faltan' : 'tus plantillas')} reintentar={() => void recargar()} /> : null}
        {tuyas.tipo === 'listo' && !tuyas.completa && de !== 'be' ? (
          <button type="button" className="be-boton be-boton--secundario be-ver-mas" {...siNoEspera(tuyas.actualizando, () => void verMas())}>
            {tuyas.actualizando ? 'Leyendo…' : 'Ver más'}
          </button>
        ) : null}
        {seVen.length > 0 ? (
          <div className="be-pie-de-tapas">
            <p className="be-nota">Al lado del cuerpo, qué trabaja cada día. De las que tienen varias fases, se ve la primera.</p>
            <span className="be-pie-de-tapas__escala">
              <EscalaDeSeries />
              <ExplicacionAPedido nombre="Qué dice cada color" como="div" lugar="esquina" conCartel={false}>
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
      {ventana === 'nueva' ? <VentanaDeUnaNueva token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} {...paraComparar} editor={editor} alElegirUnaDeBe={setVentana} alCerrar={() => setVentana(null)} /> : null}
      {ventana && ventana !== 'nueva' ? <VentanaDeCopia token={token} sesionPerdida={sesionPerdida} plantilla={ventana} alCerrar={() => setVentana(null)} /> : null}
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

function NoHayNinguna({ de, ver, faltan, alVerTodas }: { de: DeQuien; ver: EnQueEstado; faltan: boolean; alVerTodas: () => void }) {
  const que = faltan ? 'Entre las que se leyeron no hay ninguna: con «Ver más» se leen las que faltan.' : de === 'favoritas' ? 'Tocá la estrella de una plantilla y queda acá.' : ver === 'retiradas' ? (de === 'be' ? 'Las plantillas de BE no se retiran.' : 'No retiraste ninguna.') : de === 'be' ? 'Hoy no hay plantillas de BE.' : 'Todavía no tenés ninguna.';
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
