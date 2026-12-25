'use client';

/**
 * Personas: las que acompañás, con lo que hay pendiente en cada una.
 * - **Lo que se mira va en la dirección** (`?area=nutricion&que=vencida&orden=nombre&persona=…`): volver de una ficha o recargar lo
 *   conserva. Lo que se escribe en el buscador, no: es un nombre, y no viaja en la dirección.
 * - **Se lee de tres lados** (`datos/personas.ts`, `datos/seguimientos.ts`): quiénes son, qué está pendiente, y de cada una su último
 *   registro y su próxima revisión. Si falla algo de lo segundo o lo tercero, la lista queda con lo demás y se dice.
 * - **Al volver a la pestaña** del navegador se vuelve a leer, en silencio. Si no se puede, queda lo de antes y se dice: acá los días cuentan.
 * - **Invitar, y pedir un vínculo,** todavía se hacen en la versión anterior: se abre desde acá, y se dice.
 */
import { COPY_CARTERA, COPY_VINCULO, fechaCivil } from '@be/domain';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { useNombres } from '../../../lib/nombres-ocultos';
import { EsperandoSesion, useSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { armarElDirectorio } from '../../pro/directorio';
import { useLoPendienteDeTodas, useLosVinculos } from '../datos/personas';
import { useLosSeguimientos } from '../datos/seguimientos';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import { Falla } from '../piezas/falla';
import { NoEsta } from '../piezas/no-esta';
import { useAlVolver } from '../piezas/usar-al-volver';
import { useEnLaDireccion, type EnLaDireccion } from '../piezas/usar-en-la-direccion';
import { buscar, conAcceso, delGrupo, diasDe, enElArea, enPersonas, escalaDe, hilosDeLaLista, hrefDePersonas, juntar, leerFiltros, limpios, ordenar, RUTA_DE_PERSONAS as RUTA, sinAcceso, sinLoPendiente, tituloDeLaLista, type Filtros } from './lectura';
import { Controles, ListaDePersonas, ordenesQueHay, PersonasQueVienen, SinAcceso, SinNadie } from './lista';
import { Leyenda } from './pulso';
import { Vistazo } from './vistazo';
import './personas.css';

const EN_LA_DIRECCION: EnLaDireccion<Filtros> = { parametro: 'persona', leer: leerFiltros, href: hrefDePersonas };
/** Dónde se invita a alguien y se pide un vínculo, mientras esas ventanas no se pasen a la versión nueva. */
const PARA_INVITAR = '/pro';
/** La zona de BE, hasta que la diga la lectura. */
const ZONA = 'America/Argentina/Buenos_Aires';

export function Personas() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA);
  const { sesion } = useSesion();
  const parametros = useSearchParams();
  if (!token || !sesion) return <EsperandoSesion />;
  return <LasPersonas token={token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida} parametros={parametros} />;
}

function LasPersonas({ token, identidadId, sesionPerdida, parametros }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; parametros: ReadonlyURLSearchParams }) {
  const { filtros: pedidos, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_LA_DIRECCION, parametros);
  const [texto, setTexto] = useState('');
  const buscado = texto.trim();
  const { delAsesorado } = useNombres();
  const vinculos = useLosVinculos(token, sesionPerdida);
  const pendiente = useLoPendienteDeTodas(token, sesionPerdida);
  const seguimientos = useLosSeguimientos(token, sesionPerdida);
  const actualizar = () => {
    vinculos.releer(true);
    pendiente.releer(true);
    seguimientos.releer(true);
  };
  useAlVolver(actualizar);

  const leidos = vinculos.lectura.tipo === 'lista' ? vinculos.lectura.valor : null;
  const loPendiente = pendiente.lectura.tipo === 'lista' ? pendiente.lectura.valor : null;
  const seguidas = seguimientos.lectura.tipo === 'lista' ? seguimientos.lectura.valor : null;
  // Llegan casi juntas: se dibuja una sola vez, con las tres.
  const esDeAntes = [vinculos.lectura, pendiente.lectura, seguimientos.lectura].some((l) => l.tipo === 'lista' && l.sinActualizar !== undefined);
  const leyendo = vinculos.lectura.tipo === 'cargando' || (leidos !== null && [pendiente.lectura, seguimientos.lectura].some((l) => l.tipo === 'cargando'));
  const filtros = useMemo(() => (loPendiente || leyendo ? pedidos : sinLoPendiente(pedidos)), [loPendiente, leyendo, pedidos]);
  const { hoy, zona } = loPendiente ?? seguidas ?? { zona: ZONA, hoy: fechaCivil(new Date().toISOString(), ZONA) };

  const personas = useMemo(() => juntar(leidos ? armarElDirectorio(leidos.vinculos, identidadId, delAsesorado) : [], loPendiente, seguidas), [leidos, identidadId, delAsesorado, loPendiente, seguidas]);
  const conVos = useMemo(() => conAcceso(personas), [personas]);
  const enAntropometria = filtros.area === 'antropometria';
  const escala = useMemo(() => escalaDe(diasDe(conVos.flatMap((p) => hilosDeLaLista(p.hilos, enAntropometria ? 'antropometria' : null))), hoy), [conVos, hoy, enAntropometria]);
  const buscadas = useMemo(() => buscar(conVos, buscado), [conVos, buscado]);
  const delArea = useMemo(() => enElArea(buscadas, filtros.area), [buscadas, filtros.area]);
  const lista = useMemo(() => ordenar(delGrupo(delArea, filtros.grupo), filtros.orden, hoy), [delArea, filtros.grupo, filtros.orden, hoy]);
  const aparte = useMemo(() => (filtros.grupo ? [] : sinAcceso(buscar(personas, buscado), filtros.area)), [personas, buscado, filtros.area, filtros.grupo]);

  const laAbierta = abierto ? (personas.find((p) => p.identityId === abierto) ?? null) : null;
  const enLaLista = lista.findIndex((p) => p.identityId === abierto);
  const lugar = enLaLista < 0 ? null : { antes: lista[enLaLista - 1]?.identityId ?? null, despues: lista[enLaLista + 1]?.identityId ?? null, dice: `${enLaLista + 1} de ${lista.length}` };

  const invitar = (
    <Enlace href={PARA_INVITAR} className="be-boton">
      <Icono nombre="mas" tamano={18} />
      Invitar a alguien
      <Icono nombre="abrir" tamano={15} />
      <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
    </Enlace>
  );
  if (vinculos.lectura.tipo === 'falla') {
    return (
      <>
        <Cabeza conLeyenda={false}>{invitar}</Cabeza>
        <Falla texto={textoDelPorQue(vinculos.lectura.motivo, 'las personas que acompañás')} reintentar={vinculos.releer} />
      </>
    );
  }
  return (
    <>
      <Cabeza conLeyenda={leyendo || conVos.length > 0}>{invitar}</Cabeza>
      {esDeAntes ? <Falla texto="No se pudo actualizar la lista: es la de la última vez que se leyó." reintentar={actualizar} /> : null}
      {pendiente.lectura.tipo === 'falla' && leidos ? <Falla texto={textoDelPorQue(pendiente.lectura.motivo, 'lo pendiente de cada una')} reintentar={pendiente.releer} /> : null}
      {seguimientos.lectura.tipo === 'falla' && leidos ? <Falla texto={textoDelPorQue(seguimientos.lectura.motivo, 'el último registro y la próxima revisión de cada una')} reintentar={seguimientos.releer} /> : null}
      {leidos && !leidos.completos ? <Falla texto={`Se leyeron ${enPersonas(personas.length)} y hay más: la lectura se cortó.`} reintentar={() => vinculos.releer(true)} /> : null}
      {loPendiente && !loPendiente.completo ? <Falla texto="Hay más pendientes de los que se leyeron: la lectura se cortó." reintentar={() => pendiente.releer(true)} /> : null}
      {seguidas && !seguidas.completos ? <Falla texto="De algunas personas falta el último registro y la próxima revisión: la lectura se cortó." reintentar={() => seguimientos.releer(true)} /> : null}
      {leyendo ? (
        <PersonasQueVienen cuantas={7} />
      ) : (
        <>
          {personas.length > 0 ? <Controles personas={buscadas} delArea={delArea} filtros={filtros} conAtajos={loPendiente !== null} texto={texto} alEscribir={setTexto} alFiltrar={filtrar} /> : null}
          <p className="visualmente-oculto" role="status">
            {tituloDeLaLista(lista.length, filtros, buscado)}
          </p>
          {lista.length > 0 ? <ListaDePersonas lista={lista} titulo={enPersonas(lista.length)} escala={escala} filtros={filtros} ordenes={ordenesQueHay(loPendiente !== null)} hoy={hoy} zona={zona} abierta={laAbierta?.identityId ?? null} alFiltrar={filtrar} alAbrir={abrir} /> : null}
          {personas.length === 0 ? (
            <div className="be-vacio">
              <p>{COPY_VINCULO.sinAsesorados}</p>
              {invitar}
            </div>
          ) : lista.length + aparte.length === 0 ? (
            <SinNadie buscado={buscado} sinFiltros={buscadas.length} faltanLeer={!leidos?.completos} alLimpiar={() => filtrar(limpios)} />
          ) : null}
          {aparte.length > 0 ? <SinAcceso personas={aparte} alAbrir={abrir} /> : null}
          {loPendiente?.parcial || seguidas?.parcial ? <p className="be-nota be-gente__parcial">{COPY_CARTERA.vistaParcial}</p> : null}
        </>
      )}

      {laAbierta ? (
        <Vistazo token={token} sesionPerdida={sesionPerdida} persona={laAbierta} lugar={lugar} alPasar={abrir} hoy={hoy} zona={zona} alCerrar={cerrar} />
      ) : abierto && !leyendo ? (
        <NoEsta que="a esa persona" puedeSer="que ya no tengan un vínculo" todos={RUTA} enFemenino reintentar={leidos?.completos ? null : () => vinculos.releer(true)} alCerrar={cerrar} />
      ) : null}
    </>
  );
}

/** Con alguien en la lista, qué es cada marca de su recorrido. */
function Cabeza({ conLeyenda, children }: { conLeyenda: boolean; children: ReactNode }) {
  return (
    <header className="be-cabeza">
      <h1>Personas</h1>
      {conLeyenda ? (
        <p className="be-nota be-gente__leyenda">
          <Leyenda />
        </p>
      ) : null}
      <div className="be-cabeza__acciones">{children}</div>
    </header>
  );
}
