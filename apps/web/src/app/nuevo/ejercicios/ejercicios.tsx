'use client';

/**
 * Ejercicios: el catálogo de BE y los tuyos, juntos.
 * - **Lo que se mira va en la dirección** (`?de=tuyos&musculos=dorsal,biceps&equipo=barra&ejercicio=…`): volver, recargar o
 *   mandarse el enlace lo conserva. Lo que se escribe en el buscador, no: eso nunca viaja en la dirección.
 * - **Abrir un ejercicio** suma una parada en el historial: «atrás» lo cierra, como en cualquier página. Pasar de uno a otro sin
 *   cerrar el cajón no suma ninguna.
 * - **Un solo nombre:** los favoritos son los mismos de Plantillas y los que aparecen primero al agregar ejercicios a un plan.
 */
import type { EjercicioDeCatalogo, FichaVisualDeEjercicio } from '@be/domain';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { cambiarLaDireccion, loQueDiceLaDireccion } from '../../../lib/direccion';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { COPY_CATALOGO_EN_LA_SESION } from '../../pro/advisees/training/catalogo-en-la-sesion';
import { useElCatalogo } from '../datos/catalogo';
import { useTusEjercicios, type ElNuevo } from '../datos/ejercicios';
import { EJERCICIOS, useLoMarcado } from '../datos/habituales';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Aviso, useAviso } from '../piezas/aviso';
import { Falla } from '../piezas/falla';
import { Ventana } from '../piezas/ventana';
import { conSuNombre } from '../plantillas/habituales/lectura';
import type { ZonaDelEjercicio } from '../plantillas/lectura';
import { Clasificar } from './clasificacion';
import { CrearUno, type Desde } from './crear';
import { Detalle, type QueHacer } from './detalle';
import { PonerImagen, RetirarImagen } from './imagen';
import { hrefDeEjercicios, juntar, leerFiltros, RUTA_DE_EJERCICIOS as RUTA, type Ejercicio, type Filtros } from './lectura';
import { ListaDeEjercicios } from './lista';
import { CambiarMusculos } from './musculos';
import { TraerDeWger } from './wger';

export function Ejercicios() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA);
  const parametros = useSearchParams();
  if (!token) return <EsperandoSesion />;
  return <LosEjercicios token={token} sesionPerdida={sesionPerdida} parametros={parametros} />;
}

/** Lo que se abre encima de la lista o del cajón. */
type Haciendo =
  | { readonly que: 'crear'; readonly desde: Desde | null }
  | { readonly que: 'traer' }
  | { readonly que: Exclude<QueHacer, 'copia'>; readonly exerciseId: string; readonly ficha: FichaVisualDeEjercicio | null };

function LosEjercicios({ token, sesionPerdida, parametros }: { token: string; sesionPerdida: SesionPerdida; parametros: ReadonlyURLSearchParams }) {
  const cuenta = { token, sesionPerdida };
  const filtros = useMemo(() => leerFiltros(parametros), [parametros]);
  const abierto = parametros.get('ejercicio');
  const catalogo = useElCatalogo(token, sesionPerdida);
  const tuyos = useTusEjercicios(token, sesionPerdida);
  const marcado = useLoMarcado(EJERCICIOS, token, sesionPerdida);
  const { aviso, avisar, cerrar: cerrarElAviso } = useAviso(RUTA);
  const [error, setError] = useState<string | null>(null);
  const [novedad, setNovedad] = useState<{ readonly de: string; readonly dice: string } | null>(null);
  const [haciendo, setHaciendo] = useState<Haciendo | null>(null);

  const enElCatalogo = catalogo.lectura.tipo === 'lista' ? catalogo.lectura.valor : null;
  const losTuyos = tuyos.lectura.tipo === 'lista' ? tuyos.lectura.valor : null;
  const todos = useMemo(() => juntar(enElCatalogo?.ejercicios ?? [], losTuyos ?? []), [enElCatalogo, losTuyos]);
  const leyendo = [catalogo, tuyos, ...(filtros.de === 'favoritos' ? [marcado] : [])].some((x) => x.lectura.tipo === 'cargando');
  /** Si se cayó todo, un solo aviso alcanza: vuelve a leer lo que no se pudo. */
  const reintentar = () => {
    for (const x of [catalogo, tuyos, marcado]) if (x.lectura.tipo === 'falla') x.releer();
  };
  const losMarcados = marcado.lectura.tipo === 'lista' ? marcado.lectura.valor : null;
  const cuales = useMemo(() => (losMarcados ? new Set(losMarcados.map((e) => e.exerciseId)) : null), [losMarcados]);

  // Abrir y cerrar uno. Si se abrió desde acá, cerrarlo es volver atrás: el historial queda como estaba.
  const seAbrioDesdeAca = useRef(false);
  useEffect(() => {
    if (!abierto) seAbrioDesdeAca.current = false;
  }, [abierto]);
  const abrir = useCallback((exerciseId: string) => {
    setError(null);
    const ahora = loQueDiceLaDireccion();
    const habiaUno = ahora.has('ejercicio');
    if (!habiaUno) seAbrioDesdeAca.current = true;
    cambiarLaDireccion(hrefDeEjercicios(leerFiltros(ahora), exerciseId), { agregarAlHistorial: !habiaUno });
  }, []);
  const cerrar = () => {
    setError(null);
    setNovedad(null);
    if (seAbrioDesdeAca.current) {
      // Una sola vez: con un doble clic en la cruz, el segundo se iría de la página.
      seAbrioDesdeAca.current = false;
      window.history.back();
    } else cambiarLaDireccion(hrefDeEjercicios(leerFiltros(loQueDiceLaDireccion())));
  };
  /** Cada cambio parte de lo último que se pidió, aunque la pantalla todavía no lo muestre: dos seguidos no se pisan. */
  const filtrar = useCallback((cambio: (f: Filtros) => Filtros) => cambiarLaDireccion(hrefDeEjercicios(cambio(leerFiltros(loQueDiceLaDireccion())))), []);

  // Marcar un favorito. La lista cambia recién cuando BE contesta; lo que se saca se puede deshacer.
  const { quitar, agregar } = marcado;
  const alternar = useCallback(
    async (e: Ejercicio) => {
      setError(null);
      const como = comoDelCatalogo(e);
      const estaba = cuales?.has(e.exerciseId) ?? false;
      const r = await (estaba ? quitar(como) : agregar(como));
      if (!r) return;
      if ('noSePudo' in r) return setError(conSuNombre(e.name, r.noSePudo));
      if (!estaba) return cerrarElAviso();
      const volver = async () => {
        const otra = await agregar(como, r.lugar);
        if (otra && 'noSePudo' in otra) setError(conSuNombre(e.name, otra.noSePudo));
      };
      avisar({ texto: `Quitaste «${e.name}» de tus favoritos.`, accion: { texto: 'Deshacer', alTocar: () => void volver() } });
    },
    [cuales, quitar, agregar, avisar, cerrarElAviso],
  );
  const favoritos = useMemo(() => ({ cuales, enCurso: marcado.enCurso, alternar: (e: Ejercicio) => void alternar(e) }), [cuales, marcado.enCurso, alternar]);

  // Lo que cambia uno tuyo ya quedó en su lista y en su ficha; el catálogo se vuelve a leer.
  const quedo = (exerciseId: string, dice: string) => {
    setHaciendo(null);
    setNovedad({ de: exerciseId, dice });
    catalogo.releer(true);
  };
  /** Uno nuevo se abre si la lista ya lo trae. Si no se la pudo volver a leer, no hay qué abrir, y se dice. */
  const abrirElNuevo = ({ exerciseId, seVe }: ElNuevo, dice: string) => {
    quedo(exerciseId, dice);
    if (seVe) abrir(exerciseId);
    else setError('Quedó guardado, pero no pudimos volver a leer la lista. Recargá la página para verlo.');
  };
  const hacer = (e: Ejercicio) => (que: QueHacer, con: { readonly ficha: FichaVisualDeEjercicio | null; readonly zonas: readonly ZonaDelEjercicio[] }) => {
    setNovedad(null);
    setHaciendo(que === 'copia' ? { que: 'crear', desde: { ejercicio: e, zonas: con.zonas } } : { que, exerciseId: e.exerciseId, ficha: con.ficha });
  };

  const elAbierto = abierto ? (todos.find((e) => e.exerciseId === abierto) ?? null) : null;
  const elQueSeCambia = haciendo && 'exerciseId' in haciendo ? (losTuyos?.find((p) => p.exerciseId === haciendo.exerciseId) ?? null) : null;

  if (catalogo.lectura.tipo === 'falla' && catalogo.lectura.motivo === 'SIN_AREA') {
    return (
      <>
        <Cabeza />
        <p className="be-vacio">Esta parte es de Entrenamiento, y tu cuenta no tiene esa área.</p>
      </>
    );
  }
  const crear = (
    <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'crear', desde: null })}>
      <Icono nombre="mas" tamano={18} />
      Crear un ejercicio
    </button>
  );
  return (
    <>
      <Aviso aviso={aviso} alCerrar={cerrarElAviso} />
      <Cabeza conElCuerpo={catalogo.lectura.tipo !== 'falla'}>
        <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'traer' })}>
          Traer de wger
        </button>
        {crear}
      </Cabeza>
      {error && !elAbierto ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      {catalogo.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(catalogo.lectura.motivo, 'el catálogo de ejercicios')} reintentar={reintentar} /> : null}
      {enElCatalogo && !enElCatalogo.completo ? <Falla texto={COPY_CATALOGO_EN_LA_SESION.incompleto(enElCatalogo.ejercicios.length)} reintentar={() => catalogo.releer(true)} /> : null}
      {catalogo.lectura.tipo !== 'falla' && tuyos.lectura.tipo === 'falla' && tuyos.lectura.motivo !== 'SIN_AREA' ? <Falla texto={textoDelPorQue(tuyos.lectura.motivo, 'tus ejercicios')} reintentar={tuyos.releer} /> : null}
      {catalogo.lectura.tipo !== 'falla' && marcado.lectura.tipo === 'falla' && marcado.lectura.motivo !== 'SIN_AREA' ? <Falla texto={textoDelPorQue(marcado.lectura.motivo, 'tus favoritos')} reintentar={marcado.releer} /> : null}
      {catalogo.lectura.tipo === 'falla' ? null : (
        <ListaDeEjercicios
          {...cuenta}
          todos={todos}
          leyendo={leyendo}
          tuyosLeidos={losTuyos !== null}
          filtros={filtros}
          alFiltrar={filtrar}
          favoritos={favoritos}
          alAbrir={abrir}
          siNoHay={(de) => (
            <div className="be-vacio">
              <p>{de === 'tuyos' ? 'Todavía no creaste ninguno. Los tuyos solo los ves vos y, en un plan activado, la persona a la que se lo asignaste.' : de === 'favoritos' ? 'Tocá la estrella de un ejercicio y queda acá. También aparecen primero al agregar ejercicios a un plan.' : 'Todavía no hay ninguno.'}</p>
              {de === 'tuyos' ? crear : null}
            </div>
          )}
        />
      )}

      {elAbierto ? (
        <Detalle
          {...cuenta}
          ejercicio={elAbierto}
          todos={todos}
          favorito={cuales ? cuales.has(elAbierto.exerciseId) : null}
          marcando={marcado.enCurso.has(elAbierto.exerciseId)}
          error={error}
          novedad={novedad?.de === elAbierto.exerciseId ? novedad.dice : null}
          alMarcar={() => void alternar(elAbierto)}
          alCerrarElError={() => setError(null)}
          alHacer={hacer(elAbierto)}
          alAbrir={abrir}
          alCerrar={cerrar}
        />
      ) : abierto && !leyendo && enElCatalogo ? (
        <NoEsta alCerrar={cerrar} />
      ) : null}

      {haciendo?.que === 'crear' ? (
        <CrearUno
          {...cuenta}
          desde={haciendo.desde}
          todos={todos}
          alCrear={(nuevo) => abrirElNuevo(nuevo, 'Quedó en los tuyos: ya se puede usar en cualquier plan.')}
          alCerrar={() => setHaciendo(null)}
        />
      ) : null}
      {haciendo?.que === 'traer' ? (
        <TraerDeWger
          {...cuenta}
          alTraer={(nuevo) => abrirElNuevo(nuevo, 'Ya está en el catálogo, para usarlo en cualquier plan.')}
          alCrearUno={() => setHaciendo({ que: 'crear', desde: null })}
          alCerrar={() => setHaciendo(null)}
        />
      ) : null}
      {elQueSeCambia && haciendo && 'exerciseId' in haciendo ? (
        haciendo.que === 'clasificacion' ? (
          <Clasificar {...cuenta} propio={elQueSeCambia} alGuardar={() => quedo(elQueSeCambia.exerciseId, 'Quedó clasificado.')} alCerrar={() => setHaciendo(null)} />
        ) : haciendo.que === 'musculos' ? (
          haciendo.ficha ? (
            <CambiarMusculos {...cuenta} ficha={haciendo.ficha} alGuardar={() => quedo(elQueSeCambia.exerciseId, 'Se guardaron sus músculos.')} alCerrar={() => setHaciendo(null)} />
          ) : null
        ) : haciendo.que === 'imagen' ? (
          <PonerImagen {...cuenta} propio={elQueSeCambia} ficha={haciendo.ficha} alGuardar={() => quedo(elQueSeCambia.exerciseId, 'Se guardó la imagen.')} alCerrar={() => setHaciendo(null)} />
        ) : (
          <RetirarImagen {...cuenta} propio={elQueSeCambia} ficha={haciendo.ficha} alGuardar={() => quedo(elQueSeCambia.exerciseId, 'Se retiró la imagen.')} alCerrar={() => setHaciendo(null)} />
        )
      ) : null}
    </>
  );
}

/** Lo que se guarda al marcarlo. Uno recién creado puede no estar todavía en el catálogo que se leyó. */
const comoDelCatalogo = (e: Ejercicio): EjercicioDeCatalogo =>
  e.delCatalogo ?? { exerciseId: e.exerciseId, versionId: e.versionId, name: e.name, provenance: 'PROFESSIONAL_MANUAL', externalSource: null, muscleZones: [...(e.muscleZones ?? [])], didacticResources: [], available: e.available };

function Cabeza({ conElCuerpo = false, children }: { /** Si el cuerpo está a la vista: si no, no hay qué tocar. */ conElCuerpo?: boolean; children?: ReactNode }) {
  return (
    <header className="be-cabeza">
      <h1>Ejercicios</h1>
      {conElCuerpo ? <p className="be-nota">Tocá uno o más músculos y quedan los que los trabajan. El color dice cuántos hay.</p> : null}
      {children ? <div className="be-cabeza__acciones">{children}</div> : null}
    </header>
  );
}

function NoEsta({ alCerrar }: { alCerrar: () => void }) {
  return (
    <Ventana titulo="No encontramos ese ejercicio" ancho="chica" alCerrar={alCerrar}>
      <p>Puede ser uno que cargó otra cuenta, o que el enlace esté incompleto.</p>
      <Enlace href={RUTA} className="be-boton be-boton--secundario">
        Ver todos
      </Enlace>
    </Ventana>
  );
}
