'use client';

/**
 * Ejercicios: el catálogo de BE y los tuyos, juntos.
 * - **Lo que se mira va en la dirección** (`?de=tuyos&musculos=dorsal,biceps&equipo=barra&ejercicio=…`): volver, recargar o
 *   mandarse el enlace lo conserva. Lo que se escribe en el buscador, no: eso nunca viaja en la dirección.
 * - **De lo que no se pudo leer** se dice qué falta, y lo demás se puede usar igual: con el catálogo caído quedan los tuyos.
 * - **Un solo nombre:** los favoritos son los mismos de Plantillas y los que aparecen primero al agregar ejercicios a un plan.
 */
import type { EjercicioDeCatalogo, FichaVisualDeEjercicio } from '@be/domain';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { COPY_CATALOGO_EN_LA_SESION } from '../../pro/advisees/training/catalogo-en-la-sesion';
import { useElCatalogo } from '../datos/catalogo';
import { useTusEjercicios, type ElNuevo } from '../datos/ejercicios';
import { EJERCICIOS, useLoMarcado } from '../datos/habituales';
import { useLosEjercicios } from '../datos/plantillas';
import { textoDelPorQue, useSigueAca, type SesionPerdida } from '../datos/usar-estante';
import { Aviso, useAviso } from '../piezas/aviso';
import { Falla } from '../piezas/falla';
import { NoEsta } from '../piezas/no-esta';
import { useEnLaDireccion, type EnLaDireccion } from '../piezas/usar-en-la-direccion';
import { conSuNombre } from '../plantillas/habituales/lectura';
import type { ZonaDelEjercicio } from '../plantillas/lectura';
import { Clasificar } from './clasificacion';
import { CrearUno, type Desde } from './crear';
import { Detalle, type QueHacer } from './detalle';
import { PonerImagen, RetirarImagen } from './imagen';
import { cualesSonTuyos, hrefDeEjercicios, juntar, leerFiltros, RUTA_DE_EJERCICIOS as RUTA, type Ejercicio, type Filtros } from './lectura';
import { ListaDeEjercicios } from './lista';
import { CambiarMusculos } from './musculos';
import { TraerDeWger } from './wger';

const EN_LA_DIRECCION: EnLaDireccion<Filtros> = { parametro: 'ejercicio', leer: leerFiltros, href: hrefDeEjercicios };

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
  const { filtros, abierto, abrir: abrirUno, filtrar, cerrar } = useEnLaDireccion(EN_LA_DIRECCION, parametros);
  const sigueAca = useSigueAca();
  const catalogo = useElCatalogo(token, sesionPerdida);
  const tuyos = useTusEjercicios(token, sesionPerdida);
  const marcado = useLoMarcado(EJERCICIOS, token, sesionPerdida);
  const { aviso, avisar, cerrar: cerrarElAviso } = useAviso(RUTA);
  const [error, setError] = useState<string | null>(null);
  const [novedad, setNovedad] = useState<{ readonly de: string; readonly dice: string } | null>(null);
  const [haciendo, setHaciendo] = useState<Haciendo | null>(null);

  const enElCatalogo = catalogo.lectura.tipo === 'lista' ? catalogo.lectura.valor : null;
  const losTuyos = tuyos.lectura.tipo === 'lista' ? tuyos.lectura.valor : null;
  const sonTuyos = useMemo(() => cualesSonTuyos(enElCatalogo?.ejercicios ?? [], losTuyos ?? []), [enElCatalogo, losTuyos]);
  // Las fichas avisan con cada respuesta, también de las que pide la lista: acá importa si cambió algún músculo.
  const susMusculos = JSON.stringify([...useLosEjercicios(token, sonTuyos, sesionPerdida, true).zonas]);
  const zonas = useMemo(() => new Map<string, readonly ZonaDelEjercicio[]>(JSON.parse(susMusculos)), [susMusculos]);
  const todos = useMemo(() => juntar(enElCatalogo?.ejercicios ?? [], losTuyos ?? [], zonas), [enElCatalogo, losTuyos, zonas]);
  const leido = !enElCatalogo ? 'nada' : enElCatalogo.completo ? 'todo' : 'parte';
  /** Con un plan de entrenamiento propio, el catálogo se ve también sin tener el área: crear y marcar, no. */
  const sinElArea = tuyos.lectura.tipo === 'falla' && tuyos.lectura.motivo === 'SIN_AREA';
  const faltaLeer = leido !== 'todo' || (tuyos.lectura.tipo === 'falla' && !sinElArea);
  const hayLista = catalogo.lectura.tipo !== 'falla' || todos.length > 0;
  const leyendo = [catalogo, tuyos, ...(filtros.de === 'favoritos' ? [marcado] : [])].some((x) => x.lectura.tipo === 'cargando');
  /** Si se cayó todo, un solo aviso alcanza: vuelve a leer lo que no se pudo. */
  const reintentar = () => {
    for (const x of [catalogo, tuyos, marcado]) if (x.lectura.tipo === 'falla') x.releer();
    if (leido === 'parte') catalogo.releer(true);
  };
  const losMarcados = marcado.lectura.tipo === 'lista' ? marcado.lectura.valor : null;
  const cuales = useMemo(() => (losMarcados ? new Set(losMarcados.map((e) => e.exerciseId)) : null), [losMarcados]);

  const abrir = useCallback(
    (exerciseId: string) => {
      setError(null);
      abrirUno(exerciseId);
    },
    [abrirUno],
  );
  // Lo que se dijo de uno se va con él, también si se lo cierra con «atrás».
  useEffect(() => {
    if (abierto) return;
    setError(null);
    setNovedad(null);
  }, [abierto]);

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

  // Lo que cambia uno tuyo ya quedó en su lista y en su ficha.
  const quedo = (exerciseId: string, dice: string) => {
    setHaciendo(null);
    setNovedad({ de: exerciseId, dice });
  };
  /** Uno nuevo se abre si la lista ya lo trae. Si no se la pudo volver a leer, no hay qué abrir, y se dice. */
  const abrirElNuevo = ({ exerciseId, seVe }: ElNuevo, dice: string) => {
    // Con un envío lento se puede haber ido a otra pantalla: ahí no hay nada que abrir.
    if (!sigueAca()) return;
    quedo(exerciseId, dice);
    if (seVe) abrir(exerciseId);
    else setError('Quedó guardado, pero no pudimos volver a leer la lista. Recargá la página para verlo.');
  };
  const hacer = (e: Ejercicio) => (que: QueHacer, con: { readonly ficha: FichaVisualDeEjercicio | null; readonly zonas: readonly ZonaDelEjercicio[] | null }) => {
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
  const crear = sinElArea ? null : (
    <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'crear', desde: null })}>
      <Icono nombre="mas" tamano={18} />
      Crear un ejercicio
    </button>
  );
  return (
    <>
      <Aviso aviso={aviso} alCerrar={cerrarElAviso} />
      <Cabeza conElCuerpo={hayLista}>
        {crear ? (
          <>
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'traer' })}>
              Traer de wger
            </button>
            {crear}
          </>
        ) : null}
      </Cabeza>
      {error && !elAbierto ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      {catalogo.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(catalogo.lectura.motivo, 'el catálogo de ejercicios')} reintentar={reintentar} /> : null}
      {enElCatalogo && !enElCatalogo.completo ? <Falla texto={COPY_CATALOGO_EN_LA_SESION.incompleto(enElCatalogo.ejercicios.length)} reintentar={() => catalogo.releer(true)} /> : null}
      {catalogo.lectura.tipo !== 'falla' && tuyos.lectura.tipo === 'falla' && !sinElArea ? <Falla texto={textoDelPorQue(tuyos.lectura.motivo, 'tus ejercicios')} reintentar={tuyos.releer} /> : null}
      {catalogo.lectura.tipo !== 'falla' && marcado.lectura.tipo === 'falla' && marcado.lectura.motivo !== 'SIN_AREA' ? <Falla texto={textoDelPorQue(marcado.lectura.motivo, 'tus favoritos')} reintentar={marcado.releer} /> : null}
      {hayLista ? (
        <ListaDeEjercicios
          {...cuenta}
          todos={todos}
          leyendo={leyendo}
          leido={leido}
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
          siNoSeLeyo={(de) => (sinElArea && (de === 'tuyos' || de === 'favoritos') ? <p className="be-vacio">{de === 'tuyos' ? 'Los ejercicios propios' : 'Los favoritos'} son de Entrenamiento, y tu cuenta no tiene esa área.</p> : null)}
        />
      ) : null}

      {elAbierto ? (
        <Detalle
          {...cuenta}
          ejercicio={elAbierto}
          todos={todos}
          favorito={cuales ? cuales.has(elAbierto.exerciseId) : null}
          marcando={marcado.enCurso.has(elAbierto.exerciseId)}
          error={error}
          novedad={novedad?.de === elAbierto.exerciseId ? novedad.dice : null}
          conElArea={!sinElArea}
          tuyosSinLeer={tuyos.lectura.tipo === 'falla' ? { texto: textoDelPorQue(tuyos.lectura.motivo, 'tus ejercicios'), reintentar: tuyos.releer } : null}
          alMarcar={() => void alternar(elAbierto)}
          alCerrarElError={() => setError(null)}
          alHacer={hacer(elAbierto)}
          alAbrir={abrir}
          alCerrar={cerrar}
        />
      ) : abierto && !leyendo ? (
        <NoEsta que="ese ejercicio" todos={RUTA} reintentar={faltaLeer ? reintentar : null} alCerrar={cerrar} />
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
  e.delCatalogo
    ? { ...e.delCatalogo, muscleZones: [...(e.muscleZones ?? e.delCatalogo.muscleZones)] }
    : { exerciseId: e.exerciseId, versionId: e.versionId, name: e.name, provenance: 'PROFESSIONAL_MANUAL', externalSource: null, muscleZones: [...(e.muscleZones ?? [])], didacticResources: [], available: e.available };

function Cabeza({ conElCuerpo = false, children }: { /** Si el cuerpo está a la vista: si no, no hay qué tocar. */ conElCuerpo?: boolean; children?: ReactNode }) {
  return (
    <header className="be-cabeza">
      <h1>Ejercicios</h1>
      {conElCuerpo ? <p className="be-nota">Tocá uno o más músculos y quedan los que los trabajan. El color dice cuántos hay.</p> : null}
      {children ? <div className="be-cabeza__acciones">{children}</div> : null}
    </header>
  );
}
