'use client';

/**
 * Tu semana: la primera pantalla de cada día. Qué venció, qué viene, qué quedó por la mitad y qué espera a otra persona.
 * - **Lo que se mira va en la dirección** (`?ver=lista&area=nutricion&persona=…`): volver de una ficha o recargar lo conserva. Por
 *   pendiente o por persona es una costumbre de cada uno: se recuerda en este navegador, la misma en las dos versiones.
 * - **Se lee lo mismo que en Personas,** con las mismas reglas, y además lo que mandaste (`datos/semana.ts`). Lo que falla o se corta se
 *   dice en su lugar, y lo demás queda.
 * - **De a una** (`de-a-una.tsx`) pasa lo que hay para empezar en el orden elegido, y también va en la dirección (`?de-a-una=…`).
 * - **«Nada pendiente» se dice solo si se terminó de leer.**
 * - **Al volver a la pestaña** del navegador se vuelve a leer, en silencio.
 */
import { COPY_CARTERA, fechaCivil } from '@be/domain';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { anotarNombrePropio, nombrePropioEn } from '../../../lib/nombre-propio';
import { useNombres } from '../../../lib/nombres-ocultos';
import { Enlace } from '../../../components/enlace';
import { EsperandoSesion, useSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { leerLugar } from '../../pro/cajon';
import { armarElDirectorio } from '../../pro/directorio';
import { saludo } from '../../pro/mesa';
import { useLoPendienteDeTodas, useLosVinculos } from '../datos/personas';
import { useLosSeguimientos } from '../datos/seguimientos';
import { useLoQueMandaste } from '../datos/semana';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { InvitarAAlguien, PedirUnVinculo, PrimeraSesion } from '../marco/invitar';
import { AREA, AREAS, conAcceso, enElArea, juntar, RUTA_DE_PERSONAS, type Area, type Persona } from '../personas/lectura';
import { IconoDelArea } from '../personas/pulso';
import { RecienEmpieza } from '../personas/recien-empieza';
import { Vistazo } from '../personas/vistazo';
import { Falla } from '../piezas/falla';
import { NoEsta } from '../piezas/no-esta';
import { Segmento } from '../piezas/segmento';
import { useAlVolver } from '../piezas/usar-al-volver';
import { useEnLaDireccion, type EnLaDireccion } from '../piezas/usar-en-la-direccion';
import { usePreferencia } from '../piezas/usar-preferencia';
import { EsperanUnaRespuesta, QuedoAMedioHacer } from './al-costado';
import { DeAUna } from './de-a-una';
import { aMedioHacer, areasDeLaLinea, hrefDeLaSemana, laFrase, nadaEnLaLinea, leerFiltros, loQueEspera, marcasDe, paraEmpezar, porPersona, RUTA_DE_LA_SEMANA as RUTA, type Filtros } from './lectura';
import { Linea } from './linea';
import { ComoLista } from './lista';
import { ParaEmpezar, type Modo } from './para-empezar';
import { porDondeIba } from './pasar';
import './semana.css';

const EN_LA_DIRECCION: EnLaDireccion<Filtros> = { parametro: 'persona', leer: leerFiltros, href: (f, persona) => hrefDeLaSemana(f, persona ? { parametro: 'persona', valor: persona } : null) };
const DE_A_UNA: EnLaDireccion<Filtros> = { parametro: 'de-a-una', leer: leerFiltros, href: (f, cual) => hrefDeLaSemana(f, cual ? { parametro: 'de-a-una', valor: cual } : null) };
/** La misma que usa la versión anterior: quien ya eligió no tiene que elegir otra vez. */
const CLAVE_DEL_MODO = 'be-mesa-modo';
const MODOS: readonly [Modo, ...Modo[]] = ['pendiente', 'persona'];
/** La zona de BE, hasta que la diga la lectura. */
const ZONA = 'America/Argentina/Buenos_Aires';

export function TuSemana() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA);
  const { sesion } = useSesion();
  const parametros = useSearchParams();
  if (!token || !sesion) return <EsperandoSesion />;
  return <LaSemana token={token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida} parametros={parametros} />;
}

function LaSemana({ token, identidadId, sesionPerdida, parametros }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; parametros: ReadonlyURLSearchParams }) {
  const { filtros, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_LA_DIRECCION, parametros);
  const deAUna = useEnLaDireccion(DE_A_UNA, parametros);
  const [modo, elegirElModo] = usePreferencia(CLAVE_DEL_MODO, MODOS);
  const { delAsesorado, ocultos } = useNombres();
  const vinculos = useLosVinculos(token, sesionPerdida);
  const pendiente = useLoPendienteDeTodas(token, sesionPerdida);
  const seguimientos = useLosSeguimientos(token, sesionPerdida);
  const mandado = useLoQueMandaste(token, identidadId, sesionPerdida);
  const actualizar = () => {
    for (const l of [vinculos, pendiente, seguimientos, mandado]) l.releer(true);
  };
  useAlVolver(actualizar);

  const leidos = vinculos.lectura.tipo === 'lista' ? vinculos.lectura.valor : null;
  const loPendiente = pendiente.lectura.tipo === 'lista' ? pendiente.lectura.valor : null;
  const seguidas = seguimientos.lectura.tipo === 'lista' ? seguimientos.lectura.valor : null;
  const mandaste = mandado.lectura.tipo === 'lista' ? mandado.lectura.valor : null;
  const esDeAntes = [vinculos.lectura, pendiente.lectura, seguimientos.lectura, mandado.lectura].some((l) => l.tipo === 'lista' && l.sinActualizar !== undefined);
  // Lo que mandaste no cambia lo que hay para hacer: no se lo espera.
  const leyendo = vinculos.lectura.tipo === 'cargando' || (leidos !== null && [pendiente.lectura, seguimientos.lectura].some((l) => l.tipo === 'cargando'));
  const cuando = loPendiente ?? seguidas ?? { zona: ZONA, hoy: fechaCivil(new Date().toISOString(), ZONA) };
  const { hoy, zona } = cuando;

  const nombrePropio = leidos ? nombrePropioEn(leidos.vinculos, identidadId) : null;
  useEffect(() => anotarNombrePropio(nombrePropio), [nombrePropio]);

  const personas = useMemo(() => juntar(leidos ? armarElDirectorio(leidos.vinculos, identidadId, delAsesorado) : [], loPendiente, seguidas), [leidos, identidadId, delAsesorado, loPendiente, seguidas]);
  const conVos = useMemo(() => conAcceso(personas), [personas]);
  const areas = useMemo(() => AREAS.filter((a) => conVos.some((p) => p.areas.includes(a))), [conVos]);
  const todasLasMarcas = useMemo(() => marcasDe(conVos, hoy), [conVos, hoy]);
  const paraElegir = useMemo(() => areasDeLaLinea(areas, todasLasMarcas), [areas, todasLasMarcas]);
  const area = filtros.area && paraElegir.includes(filtros.area) ? filtros.area : null;

  const suyas = useMemo(() => enElArea(conVos, area), [conVos, area]);
  const marcas = useMemo(() => (area ? todasLasMarcas.filter((m) => m.area === area) : todasLasMarcas), [todasLasMarcas, area]);
  const cosas = useMemo(() => paraEmpezar(suyas), [suyas]);
  /** En el orden en que se las ve. */
  const fila = useMemo(() => (modo === 'persona' ? porPersona(cosas).flatMap((p) => p.cosas) : cosas), [modo, cosas]);
  const claves = useMemo(() => fila.map((c) => c.clave), [fila]);
  // Al cerrarla o al volver de una ficha, por dónde se iba.
  const iba = useMemo(() => (deAUna.abierto ? null : porDondeIba(leerLugar(Date.now()), claves)), [claves, deAUna.abierto]);
  const aMedias = useMemo(() => aMedioHacer(suyas), [suyas]);
  const esperan = useMemo(() => loQueEspera(suyas, mandaste, area, { hoy, zona }, delAsesorado), [suyas, mandaste, area, hoy, zona, delAsesorado]);

  // Para pasar de una a otra con alguien abierto: primero quienes tienen algo para hacer, y después las demás de la línea.
  const enOrden = useMemo(() => [...new Set([...porPersona(cosas).map((p) => p.persona.identityId), ...marcas.map((m) => m.persona.identityId)])], [cosas, marcas]);
  const laAbierta = abierto ? (personas.find((p) => p.identityId === abierto) ?? null) : null;
  const n = enOrden.indexOf(abierto ?? '');
  const lugar = n < 0 ? null : { antes: enOrden[n - 1] ?? null, despues: enOrden[n + 1] ?? null, dice: `${n + 1} de ${enOrden.length}` };

  const sinNadie = !leyendo && Boolean(leidos?.completos) && personas.length === 0;
  const completo = Boolean(leidos?.completos && loPendiente?.completo);
  const seLeyoTodo = completo && Boolean(seguidas?.completos);
  const frase = leyendo || !loPendiente || conVos.length === 0 ? null : laFrase(cosas, marcas, area, { hoy, completo, lasProximas: Boolean(seguidas?.completos) });
  return (
    <>
      <header className="be-cabeza">
        <h1>{saludo(new Date().getHours(), nombrePropio, ocultos)}</h1>
        {frase ? (
          <p className="be-semana-frase">
            {frase.antes}
            {frase.fuerte ? <strong>{frase.fuerte}</strong> : null}
            {frase.despues}
          </p>
        ) : null}
      </header>
      {vinculos.lectura.tipo === 'falla' ? (
        <Falla texto={textoDelPorQue(vinculos.lectura.motivo, 'las personas que acompañás')} reintentar={vinculos.releer} />
      ) : (
        <>
          <div className="be-filtros be-semana-controles">
            {conVos.length > 0 ? (
              <Segmento
                etiqueta="Cómo ver tus días"
                valor={filtros.ver}
                opciones={[
                  { valor: 'linea', texto: 'En la línea' },
                  { valor: 'lista', texto: 'Como lista' },
                ]}
                alElegir={(ver) => filtrar((f) => ({ ...f, ver }))}
              />
            ) : null}
            {paraElegir.length > 1 ? (
              <Segmento
                etiqueta="Qué área se mira"
                valor={area ?? 'todas'}
                opciones={[{ valor: 'todas' as const, texto: paraElegir.length === 2 ? 'Las dos' : 'Todas' }, ...paraElegir.map((a) => ({ valor: a, texto: AREA[a].nombre, icono: <IconoDelArea area={a} /> }))]}
                alElegir={(v: Area | 'todas') => filtrar((f) => ({ ...f, area: v === 'todas' ? null : v }))}
              />
            ) : null}
            {sinNadie ? null : (
              <div className="be-cabeza__acciones">
                {areas.includes('entrenamiento') ? <PrimeraSesion /> : null}
                <PedirUnVinculo />
                <InvitarAAlguien />
              </div>
            )}
          </div>
          {esDeAntes ? <Falla texto="No se pudo actualizar: lo que se ve es de la última vez que se leyó." reintentar={actualizar} /> : null}
          {pendiente.lectura.tipo === 'falla' && leidos ? <Falla texto={textoDelPorQue(pendiente.lectura.motivo, 'lo que hay pendiente')} reintentar={pendiente.releer} /> : null}
          {seguimientos.lectura.tipo === 'falla' && leidos ? <Falla texto={textoDelPorQue(seguimientos.lectura.motivo, 'las próximas revisiones')} reintentar={seguimientos.releer} /> : null}
          {mandado.lectura.tipo === 'falla' && leidos ? <Falla texto={textoDelPorQue(mandado.lectura.motivo, 'las invitaciones y los vínculos que pediste')} reintentar={mandado.releer} /> : null}
          {!leyendo && ((leidos && !leidos.completos) || (loPendiente && !loPendiente.completo) || (seguidas && !seguidas.completos) || (mandaste && !mandaste.completo)) ? <Falla texto="Hay más de lo que se ve: la lectura se cortó." reintentar={actualizar} /> : null}
          {leyendo ? (
            <LoQueViene />
          ) : sinNadie ? (
            <RecienEmpieza avisaLaPagina token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} hoy={hoy} zona={zona} resumen="Tres personas de ejemplo: una revisión vencida, dos por venir, una toma en preparación y, abajo, lo que hay para hacer primero.">
              {(deEjemplo) => <LaSemanaDeEjemplo personas={deEjemplo} hoy={hoy} />}
            </RecienEmpieza>
          ) : conVos.length === 0 ? (
            <>
              <div className="be-vacio">
                <p>{leidos?.completos ? 'Hoy no ves lo de nadie: pausaron, terminaron o todavía no dieron el permiso.' : 'No ves lo de nadie en lo que se leyó: falta una parte.'}</p>
                <Enlace href={RUTA_DE_PERSONAS} className="be-boton be-boton--secundario">
                  Ver cómo está cada vínculo
                </Enlace>
              </div>
              <div className="be-semana-costados">
                <EsperanUnaRespuesta esperan={esperan} />
              </div>
            </>
          ) : (
            <>
              {marcas.length === 0 ? (
                <p className="be-vacio">{nadaEnLaLinea(seLeyoTodo)}</p>
              ) : filtros.ver === 'lista' ? (
                <ComoLista marcas={marcas} hoy={hoy} alAbrir={abrir} />
              ) : (
                <Linea marcas={marcas} areas={area ? [area] : paraElegir} hoy={hoy} seLeyoTodo={seLeyoTodo} alAbrir={abrir} />
              )}
              <div className="be-semana-abajo" data-solo={esperan.length + aMedias.length === 0 ? '' : undefined}>
                <ParaEmpezar
                  cosas={cosas}
                  modo={modo}
                  alElegirElModo={elegirElModo}
                  hoy={hoy}
                  alAbrir={abrir}
                  alIrDeAUna={() => {
                    const cual = iba ?? claves[0];
                    if (cual) deAUna.abrir(cual);
                  }}
                  porLaMitad={iba !== null}
                  siNoHay={completo ? 'Nada pendiente con lo registrado.' : loPendiente ? 'Nada en lo que se leyó: falta una parte.' : 'No se pudo leer qué hay pendiente.'}
                />
                <div className="be-semana-costados">
                  <EsperanUnaRespuesta esperan={esperan} />
                  <QuedoAMedioHacer cosas={aMedias} hoy={hoy} />
                </div>
              </div>
              {loPendiente?.parcial || seguidas?.parcial ? <p className="be-nota be-semana-parcial">{COPY_CARTERA.vistaParcial}</p> : null}
            </>
          )}
        </>
      )}

      {laAbierta ? (
        <Vistazo token={token} sesionPerdida={sesionPerdida} persona={laAbierta} lugar={lugar} alPasar={abrir} hoy={hoy} zona={zona} alCerrar={cerrar} />
      ) : abierto && !leyendo && vinculos.lectura.tipo !== 'falla' ? (
        <NoEsta que="a esa persona" puedeSer="que ya no tengan un vínculo" todos={RUTA} enFemenino reintentar={leidos?.completos ? null : () => vinculos.releer(true)} alCerrar={cerrar} />
      ) : null}
      {deAUna.abierto && !abierto && !leyendo && loPendiente ? (
        <DeAUna
          token={token}
          sesionPerdida={sesionPerdida}
          cosas={fila}
          personas={personas}
          pedida={deAUna.abierto}
          siguenEnPie={completo ? new Set(claves) : null}
          hoy={hoy}
          zona={zona}
          alPasar={deAUna.abrir}
          alAplicar={actualizar}
          alCerrar={deAUna.cerrar}
        />
      ) : null}
    </>
  );
}

/** La misma línea y la misma lista, con las personas de ejemplo: no se toca, así que nada de esto hace algo. */
function LaSemanaDeEjemplo({ personas, hoy }: { personas: readonly Persona[]; hoy: string }) {
  const marcas = marcasDe(personas, hoy);
  const nada = () => {};
  return (
    <>
      <Linea marcas={marcas} areas={areasDeLaLinea(AREAS, marcas)} hoy={hoy} seLeyoTodo alAbrir={nada} />
      <div className="be-semana-abajo" data-solo="">
        <ParaEmpezar cosas={paraEmpezar(personas)} modo="pendiente" alElegirElModo={nada} hoy={hoy} alAbrir={nada} alIrDeAUna={nada} porLaMitad={false} siNoHay="" />
      </div>
    </>
  );
}

/** El lugar de cada parte mientras se lee. */
function LoQueViene() {
  return (
    <div className="be-semana-viene" aria-hidden="true">
      <span className="be-espera" />
      <span className="be-espera" />
      <span className="be-espera" />
    </div>
  );
}
