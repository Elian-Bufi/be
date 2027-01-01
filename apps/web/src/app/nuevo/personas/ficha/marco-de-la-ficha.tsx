'use client';

/**
 * El marco de la ficha: quién es, las pestañas y, al lado, lo que se mira adentro de cada una. No se vuelve a montar al pasar de una
 * pestaña a otra: lo que se lee acá se lee una vez (`usar-ficha.ts`).
 * - **Una pestaña por área que se puede ver,** más General y Revisiones. La de un área sin acceso no está; si se llega por la
 *   dirección, se dice.
 * - **Lo que no existe y lo ajeno se dicen igual.** De quien sí se acompaña, si hoy no se ve nada, se dice lo que BE sabe: qué permiso
 *   falta, si está en pausa o si terminó (`cabeza/permisos.ts`).
 * - **Al volver a la pestaña** del navegador, o al retomar la computadora después de una pausa, se vuelve a leer, en silencio; si hay
 *   algo nuevo se dice, y se ve al tocar «Ver».
 * - **El contexto y las ventanas de la cabeza viven acá,** así que siguen abiertos al cambiar de pestaña (`cabeza/`, `contexto/`).
 */
import { COPY_VINCULO, fechaCivil, type Vinculo } from '@be/domain';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { Retrato } from '../../../../components/retrato';
import { useNombres } from '../../../../lib/nombres-ocultos';
import { EsperandoSesion, useSesion } from '../../../../lib/sesion';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import { ProveedorDeCitas } from '../../../pro/advisees/contexto/citas';
import { armarElDirectorio } from '../../../pro/directorio';
import { olvidarElContexto } from '../../datos/contexto';
import { useElTablero, useLoPendienteDeTodas, useLosVinculos } from '../../datos/personas';
import { olvidarElSeguimiento } from '../../datos/seguimiento';
import { useLosSeguimientos } from '../../datos/seguimientos';
import { anotarQueSeAbrio } from '../../datos/ultimas-personas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Aviso, useAviso } from '../../piezas/aviso';
import { Falla } from '../../piezas/falla';
import { ConLaFigura } from '../../piezas/figura-del-cuerpo';
import { useAlVolver } from '../../piezas/usar-al-volver';
import { useFiguraDeLaPersona } from '../figura-de-la-persona';
import { AREA, AREAS, juntar, RUTA_DE_PERSONAS, type Area } from '../lectura';
import { hayCopia, QUEDO_EN_LA_PESTANA } from './antropometria/copia-de-la-mesa';
import { Cabeza } from './cabeza/cabeza';
import { nombreDePila } from './cabeza/mensajes';
import { diceQuePuede, porQueNoSeVe, quedoAsi, quePuedeHacer, yaQuedo, type QueConElVinculo } from './cabeza/permisos';
import type { QueAbrir } from './cabeza/que-abrir';
import { useLoNuevo } from './cabeza/usar-lo-nuevo';
import { Ventanas, type VentanaDeLaFicha } from './cabeza/ventanas';
import { VentanaDelVinculo } from './cabeza/vinculo';
import { PanelDelContexto } from './contexto/panel';
import { useContexto } from './contexto/usar-contexto';
import { hrefDeFicha, pestanaDe, RUTA_DE_LA_FICHA } from './rutas';
import { ProveedorDeLaFicha, type AlCambiarElVinculo, type FichaAbierta } from './usar-ficha';

/** La zona de BE, hasta que la diga la lectura. */
const ZONA = 'America/Argentina/Buenos_Aires';

export function MarcoDeLaFicha({ children }: { children: ReactNode }) {
  const { token, sesionPerdida } = useSesionRequerida(RUTA_DE_LA_FICHA);
  const { sesion } = useSesion();
  const id = useSearchParams().get('id') ?? '';
  if (!token || !sesion) return <EsperandoSesion />;
  return (
    <ProveedorDeCitas>
      <LaFicha key={id} id={id} token={token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida}>
        {children}
      </LaFicha>
    </ProveedorDeCitas>
  );
}

function LaFicha({ id, token, identidadId, sesionPerdida, children }: { id: string; token: string; identidadId: string; sesionPerdida: SesionPerdida; children: ReactNode }) {
  const { delAsesorado } = useNombres();
  const vinculos = useLosVinculos(token, sesionPerdida);
  const pendiente = useLoPendienteDeTodas(token, sesionPerdida);
  const seguimientos = useLosSeguimientos(token, sesionPerdida);
  const tablero = useElTablero(token, id || null, sesionPerdida);

  const releerVinculos = vinculos.releer;
  const releerPendiente = pendiente.releer;
  const releerSeguimientos = seguimientos.releer;
  const releerTablero = tablero.enSilencio;
  const releer = useCallback(() => {
    releerVinculos(true);
    releerPendiente(true);
    releerSeguimientos(true);
    releerTablero();
  }, [releerVinculos, releerPendiente, releerSeguimientos, releerTablero]);
  useAlVolver(releer, { alRetomar: true });

  const leidos = vinculos.lectura.tipo === 'lista' ? vinculos.lectura.valor : null;
  const loPendiente = pendiente.lectura.tipo === 'lista' ? pendiente.lectura.valor : null;
  const seguidas = seguimientos.lectura.tipo === 'lista' ? seguimientos.lectura.valor : null;
  const leido = tablero.lectura.tipo === 'lista' ? tablero.lectura.valor : null;
  const zona = loPendiente?.zona ?? ZONA;
  const hoy = loPendiente?.hoy ?? fechaCivil(new Date().toISOString(), zona);
  const suyos = useMemo(() => leidos?.vinculos.filter((v) => v.professional.identityId === identidadId && v.advisee.identityId === id) ?? [], [leidos, identidadId, id]);
  const persona = useMemo(() => juntar(armarElDirectorio(suyos, identidadId, delAsesorado), loPendiente, seguidas)[0] ?? null, [suyos, identidadId, delAsesorado, loPendiente, seguidas]);

  const contexto = useContexto(id);
  const [ventana, setVentana] = useState<VentanaDeLaFicha | null>(null);
  const { aviso, avisar, cerrar: cerrarElAviso } = useAviso(RUTA_DE_LA_FICHA);
  const { vuelta, loCambieYo, ...nuevo } = useLoNuevo(id, leido, identidadId, avisar);
  const abrirElContexto = contexto.abrir;
  const abrir = useCallback((que: QueAbrir) => (que.que === 'contexto' ? abrirElContexto(que.ver) : setVentana(que)), [abrirElContexto]);
  // Pausar, reanudar o terminar. Si se cortó, al volver a leer se ve si había quedado, aunque la ventana ya no esté. Se la nombra
  // como se la veía al tocar: terminado el acompañamiento, su nombre ya no llega.
  const [enDuda, setEnDuda] = useState<{ readonly vinculoId: string; readonly area: Area; readonly que: QueConElVinculo; readonly quien: string } | null>(null);
  const quien = persona ? (nombreDePila(persona.nombre) ?? persona.nombre) : '';
  const quedo = useCallback(
    (area: Area, que: QueConElVinculo, con: string) => {
      setEnDuda(null);
      setVentana(null);
      avisar({ texto: quedoAsi(que, AREA[area].nombre, con) });
    },
    [avisar],
  );
  const alCambiarElVinculo = useCallback<AlCambiarElVinculo>(
    ({ area, vinculoId }, que, como) => {
      if (como !== 'no') loCambieYo(area, como === 'en-duda');
      if (como === 'en-duda') setEnDuda({ vinculoId, area, que, quien });
      if (como === 'quedo') quedo(area, que, quien);
      releer();
    },
    [loCambieYo, quedo, quien, releer],
  );
  useEffect(() => {
    if (enDuda && suyos.some((v) => v.relationshipId === enDuda.vinculoId && yaQuedo(enDuda.que, v))) quedo(enDuda.area, enDuda.que, enDuda.quien);
  }, [enDuda, suyos, quedo]);
  const seVeAlgo = persona !== null && leido !== null;
  useEffect(() => {
    if (seVeAlgo) anotarQueSeAbrio(id);
  }, [seVeAlgo, id]);
  // Lo de una persona no espera en la pestaña cuando se pasa a otra.
  useEffect(
    () => () => {
      olvidarElContexto();
      olvidarElSeguimiento();
    },
    [],
  );

  const ficha = useMemo<FichaAbierta | null>(() => {
    if (!persona || !leido) return null;
    const { nutrition, training, anthropometry } = leido.domains;
    const seVe: Readonly<Record<Area, boolean>> = { nutricion: nutrition.available, entrenamiento: training.available, antropometria: anthropometry.available };
    return { token, sesionPerdida, identidadId, id, nombre: persona.nombre, persona, vinculos: suyos, areas: AREAS.filter((a) => seVe[a]), tablero: leido, hoy, zona, releer, avisarSinAcceso: releer, abrir, avisar, vuelta, alCambiarElVinculo };
  }, [persona, leido, token, sesionPerdida, identidadId, id, suyos, hoy, zona, releer, abrir, avisar, vuelta, alCambiarElVinculo]);

  const figura = useFiguraDeLaPersona({ token, id, zona, sesionPerdida }, leido);

  if (!ficha) {
    const falla = vinculos.lectura.tipo === 'falla' ? vinculos.lectura : tablero.lectura.tipo === 'falla' ? tablero.lectura : null;
    // Sin un vínculo no es suya; con la lectura cortada a mitad, puede ser de las que faltan.
    const noEsta = !id || (falla ? falla.motivo === 'NO_ESTA' : leidos !== null && leidos.completos && !persona);
    if (noEsta) return persona && suyos.length > 0 ? <NoComparte nombre={persona.nombre} id={id} vinculos={suyos} token={token} sesionPerdida={sesionPerdida} ventana={ventana} abrir={setVentana} alCambiarElVinculo={alCambiarElVinculo} aviso={<Aviso aviso={aviso} alCerrar={cerrarElAviso} />} /> : <NoSeVe />;
    if (falla) {
      return (
        <>
          <VolverAPersonas />
          <Falla
            texto={textoDelPorQue(falla.motivo, 'la ficha')}
            reintentar={() => {
              vinculos.releer();
              tablero.releer();
            }}
          />
        </>
      );
    }
    return <FichaQueViene nombre={persona?.nombre ?? null} id={id} />;
  }
  return (
    <ProveedorDeLaFicha value={ficha}>
      <Cabeza contexto={contexto} />
      {tablero.lectura.tipo === 'lista' && tablero.lectura.sinActualizar ? <Falla texto="No se pudo actualizar: lo que se ve es de la última vez que se leyó." reintentar={releer} /> : null}
      <ConLaFigura sexo={figura}>
        <SoloLoQueSeVe ficha={ficha}>{children}</SoloLoQueSeVe>
      </ConLaFigura>
      <PanelDelContexto contexto={contexto} conVentana={ventana !== null} />
      <Ventanas abierta={ventana} alCerrar={() => setVentana(null)} />
      <Aviso aviso={aviso ?? nuevo.aviso} alCerrar={aviso ? cerrarElAviso : nuevo.enterado} />
    </ProveedorDeLaFicha>
  );
}

function VolverAPersonas() {
  return (
    <Enlace href={RUTA_DE_PERSONAS} className="be-volver">
      <Icono nombre="volver" tamano={18} />
      Personas
    </Enlace>
  );
}

function NoSeVe() {
  return (
    <>
      <VolverAPersonas />
      <div className="be-vacio">
        <p>{COPY_VINCULO.personaNoEncontrada}</p>
        <Enlace href={RUTA_DE_PERSONAS} className="be-boton be-boton--secundario">
          Ver las personas que acompañás
        </Enlace>
      </div>
    </>
  );
}

/** Se la acompaña, y hoy no se puede ver nada suyo. Lo que se puede hacer es con el vínculo: reanudar lo que está en pausa, o terminar. */
function NoComparte({
  nombre,
  id,
  vinculos,
  token,
  sesionPerdida,
  ventana,
  abrir,
  alCambiarElVinculo,
  aviso,
}: {
  nombre: string;
  id: string;
  vinculos: readonly Vinculo[];
  token: string;
  sesionPerdida: SesionPerdida;
  ventana: VentanaDeLaFicha | null;
  abrir: (v: VentanaDeLaFicha | null) => void;
  alCambiarElVinculo: AlCambiarElVinculo;
  aviso: ReactNode;
}) {
  const abierto = ventana?.que === 'vinculo' ? ventana.vinculoId : null;
  const suyos = AREAS.flatMap((area) => vinculos.filter((v) => v.scope.code === AREA[area].alcance && quePuedeHacer(v).length > 0).map((vinculo) => ({ area, vinculo, puede: quePuedeHacer(vinculo) })));
  const elegido = suyos.find((x) => x.vinculo.relationshipId === abierto);
  return (
    <>
      <div className="be-ficha">
        <div className="be-ficha__quien">
          <Enlace href={RUTA_DE_PERSONAS} className="be-redondo" aria-label="Volver a Personas">
            <Icono nombre="volver" />
          </Enlace>
          <Retrato nombre={nombre} identidad={id} tamano="grande" />
          <h1>{nombre}</h1>
        </div>
      </div>
      <div className="be-vacio">
        {porQueNoSeVe(vinculos, null).map((t) => (
          <p key={t}>{t}</p>
        ))}
        {suyos.length > 0 ? (
          <div className="be-ficha__que-hacer">
            {suyos.map(({ area, vinculo, puede }) => (
              <button key={vinculo.relationshipId} type="button" className={`be-boton${puede.includes('reanudar') ? '' : ' be-boton--secundario'}`} aria-haspopup="dialog" onClick={() => abrir({ que: 'vinculo', area, vinculoId: vinculo.relationshipId })}>
                {diceQuePuede(puede)} {AREA[area].nombre}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {elegido ? (
        <VentanaDelVinculo
          key={elegido.vinculo.relationshipId}
          vinculo={elegido.vinculo}
          area={elegido.area}
          quien={nombreDePila(nombre) ?? nombre}
          token={token}
          sesionPerdida={sesionPerdida}
          alResponder={(que, como) => alCambiarElVinculo({ area: elegido.area, vinculoId: elegido.vinculo.relationshipId }, que, como)}
          alCerrar={() => abrir(null)}
        />
      ) : null}
      {aviso}
    </>
  );
}

function FichaQueViene({ nombre, id }: { nombre: string | null; id: string }) {
  return (
    <div className="be-ficha" aria-busy="true">
      <div className="be-ficha__quien">
        <Retrato nombre={nombre} identidad={nombre ? id : null} tamano="grande" />
        <h1>{nombre ?? 'Abriendo la ficha…'}</h1>
      </div>
      <span className="be-espera be-ficha__que-viene" aria-hidden="true" />
    </div>
  );
}

/** Un área que no se puede ver, abierta por su dirección o que se dejó de ver mirándola. Sin ninguna, no hay nada para mostrar. */
function SoloLoQueSeVe({ ficha: { id, identidadId, areas, vinculos }, children }: { ficha: FichaAbierta; children: ReactNode }) {
  const { area } = pestanaDe(usePathname());
  if (areas.length > 0 && (area === null || areas.includes(area))) return children;
  // Si se estaba cargando una toma, la mesa se fue con la sección: se dice dónde quedó lo escrito.
  const quedoUnaToma = area === 'antropometria' && hayCopia(identidadId, id, Date.now());
  return (
    <div className="be-vacio">
      {porQueNoSeVe(vinculos, areas.length > 0 ? area : null).map((t) => (
        <p key={t}>{t}</p>
      ))}
      {quedoUnaToma ? <p role="status">{QUEDO_EN_LA_PESTANA}</p> : null}
      {areas.length > 0 ? (
        <Enlace href={hrefDeFicha(id, 'general')} className="be-boton be-boton--secundario">
          Ir a lo general
        </Enlace>
      ) : null}
    </div>
  );
}
