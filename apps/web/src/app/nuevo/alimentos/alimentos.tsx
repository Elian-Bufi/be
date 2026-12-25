'use client';

/**
 * Alimentos: el catálogo de BE y los tuyos, juntos.
 * - **Lo que se mira va en la dirección** (`?ver=grasas&kcal=100-200&proteinas=20-&grupo=legumbres&alimento=…`): volver, recargar o
 *   mandarse el enlace lo conserva. Lo que se escribe en el buscador, no: eso nunca viaja en la dirección.
 * - **De lo que no se pudo leer** se dice qué falta, y lo demás se puede usar igual: con el catálogo caído quedan los tuyos.
 * - **Los favoritos** son los mismos de Plantillas y los que aparecen primero al agregar alimentos a una comida.
 * - **Lo que se carga o se cambia** vuelve al alimento abierto, que dice qué quedó.
 */
import { COPY_MIS_ALIMENTOS, type AlimentoPropio, type ElementoDeCatalogo, type GrupoDeAlimento } from '@be/domain';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { useCorregirUno, useElCatalogoDeAlimentos, useTusAlimentos, type Cargado, type ElNuevo } from '../datos/alimentos';
import { ALIMENTOS, useLoMarcado } from '../datos/habituales';
import { textoDelPorQue, useSigueAca, type SesionPerdida } from '../datos/usar-estante';
import { Aviso, useAviso } from '../piezas/aviso';
import { Falla } from '../piezas/falla';
import { NoEsta } from '../piezas/no-esta';
import { useEnLaDireccion, type EnLaDireccion } from '../piezas/usar-en-la-direccion';
import { useMirado } from '../piezas/usar-mirado';
import { conSuNombre } from '../plantillas/habituales/lectura';
import { TraerPorCodigo } from './barras';
import { CargarUno, CorregirUno } from './cargar';
import { Detalle, type QueHacer } from './detalle';
import { useSePuedeEscanear } from './escaner';
import { enAlimentos, hrefDeAlimentos, juntar, leerFiltros, nombreDelGrupo, RUTA_DE_ALIMENTOS as RUTA, type Alimento, type Filtros } from './lectura';
import { ListaDeAlimentos } from './lista';
import { RetirarUno } from './retirar';

const EN_LA_DIRECCION: EnLaDireccion<Filtros> = { parametro: 'alimento', leer: leerFiltros, href: hrefDeAlimentos };

export function Alimentos() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA);
  const parametros = useSearchParams();
  if (!token) return <EsperandoSesion />;
  return <LosAlimentos token={token} sesionPerdida={sesionPerdida} parametros={parametros} />;
}

/** La ventana que está abierta encima de la lista o del cajón. */
type Haciendo = { readonly que: 'cargar'; readonly desde: Alimento | null } | { readonly que: 'traer' } | { readonly que: 'corregir' | 'retirar'; readonly catalogItemId: string };

function LosAlimentos({ token, sesionPerdida, parametros }: { token: string; sesionPerdida: SesionPerdida; parametros: ReadonlyURLSearchParams }) {
  const cuenta = { token, sesionPerdida };
  const { filtros, abierto, abrir: abrirUno, filtrar, cerrar } = useEnLaDireccion(EN_LA_DIRECCION, parametros);
  const sigueAca = useSigueAca();
  const catalogo = useElCatalogoDeAlimentos(token, sesionPerdida);
  const tuyos = useTusAlimentos(token, sesionPerdida);
  const marcado = useLoMarcado(ALIMENTOS, token, sesionPerdida);
  const { aviso, avisar, cerrar: cerrarElAviso } = useAviso(RUTA);
  const [error, setError] = useState<string | null>(null);
  /** Lo que acaba de quedar en uno, para decirlo en su ficha. */
  const [novedad, setNovedad] = useState<{ readonly de: string; readonly dice: string } | null>(null);
  const [haciendo, setHaciendo] = useState<Haciendo | null>(null);
  const conCamara = useSePuedeEscanear();

  const enElCatalogo = catalogo.lectura.tipo === 'lista' ? catalogo.lectura.valor : null;
  const losTuyos = tuyos.lectura.tipo === 'lista' ? tuyos.lectura.valor : null;
  const todos = useMemo(() => juntar(enElCatalogo?.alimentos ?? [], losTuyos ?? []), [enElCatalogo, losTuyos]);
  const leido = !enElCatalogo ? 'nada' : enElCatalogo.completo ? 'todo' : 'parte';
  const faltaLeer = leido !== 'todo' || tuyos.lectura.tipo === 'falla';
  const hayLista = catalogo.lectura.tipo !== 'falla' || todos.length > 0;
  const leyendo = [catalogo, tuyos, ...(filtros.de === 'favoritos' ? [marcado] : [])].some((x) => x.lectura.tipo === 'cargando');
  /** Si se cayó todo, un solo aviso alcanza: vuelve a leer lo que no se pudo. */
  const reintentar = () => {
    for (const x of [catalogo, tuyos, marcado]) if (x.lectura.tipo === 'falla') x.releer();
    if (leido === 'parte') catalogo.releer(true);
  };
  const losMarcados = marcado.lectura.tipo === 'lista' ? marcado.lectura.valor : null;
  const cuales = useMemo(() => (losMarcados ? new Set(losMarcados.map((a) => a.catalogItemId)) : null), [losMarcados]);

  const abrir = useCallback(
    (catalogItemId: string) => {
      setError(null);
      abrirUno(catalogItemId);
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
    async (a: Alimento) => {
      setError(null);
      const como = comoDelCatalogo(a);
      const estaba = cuales?.has(a.catalogItemId) ?? false;
      const r = await (estaba ? quitar(como) : agregar(como));
      if (!r) return;
      if ('noSePudo' in r) return setError(conSuNombre(a.name, r.noSePudo));
      if (!estaba) return cerrarElAviso();
      const volver = async () => {
        const otra = await agregar(como, r.lugar);
        if (otra && 'noSePudo' in otra) setError(conSuNombre(a.name, otra.noSePudo));
      };
      avisar({ texto: `Quitaste «${a.name}» de tus favoritos.`, accion: { texto: 'Deshacer', alTocar: () => void volver() } });
    },
    [cuales, quitar, agregar, avisar, cerrarElAviso],
  );
  const favoritos = useMemo(() => ({ cuales, enCurso: marcado.enCurso, alternar: (a: Alimento) => void alternar(a) }), [cuales, marcado.enCurso, alternar]);

  // Lo que se carga o se cambia ya quedó en la lista con lo que devolvió BE.
  const quedo = (catalogItemId: string, dice: string | null) => {
    setHaciendo(null);
    setNovedad(dice ? { de: catalogItemId, dice } : null);
  };
  /** Uno nuevo se abre si la lista ya lo trae. Si no se la pudo volver a leer, no hay qué abrir, y se dice. */
  const abrirElNuevo = ({ catalogItemId, seVe }: ElNuevo, dice: string | null) => {
    // Con un envío lento se puede haber ido a otra pantalla: ahí no hay nada que abrir.
    if (!sigueAca()) return;
    quedo(catalogItemId, dice);
    if (seVe) abrir(catalogItemId);
    else setError('Quedó guardado, pero no pudimos volver a leer la lista. Recargá la página para verlo.');
  };
  const quedoCargado = (nuevo: Cargado) => {
    abrirElNuevo(nuevo, nuevo.conLoDeAntes ? null : 'Quedó en los tuyos: ya se puede usar en un plan o en una receta.');
    if (nuevo.conLoDeAntes && nuevo.seVe) setError('Quedó cargado como lo habías escrito antes del corte: lo que cambiaste después no se pudo guardar. Corregilo desde acá.');
  };
  const quedoCorregido = (antes: AlimentoPropio, como: AlimentoPropio) =>
    quedo(como.catalogItemId, como.versionNumber > antes.versionNumber ? COPY_MIS_ALIMENTOS.corregido(como.name, como.versionNumber) : 'Se guardó. El nombre y los valores son los mismos: sigue en la misma versión.');
  /** Lo demás se manda como está. No hace una versión nueva: el nombre y los valores son los mismos. */
  const { guardando: poniendoElGrupo, corregir } = useCorregirUno(token, sesionPerdida);
  const ponerElGrupo = async (propio: AlimentoPropio, grupo: GrupoDeAlimento) => {
    setError(null);
    const r = await corregir(propio, { nombre: propio.name, composicion: propio.composition, grupo, medidas: propio.householdMeasures ?? [] });
    if (!r) return;
    if ('noSePudo' in r) return setError(r.ahora.available && r.ahora.version !== propio.version ? 'Mientras tanto cambió en otro lado, y así está ahora. Elegí su grupo de nuevo.' : r.noSePudo);
    quedo(propio.catalogItemId, `Quedó en ${nombreDelGrupo(grupo)}.`);
  };
  const hacer = (a: Alimento) => (que: QueHacer) => {
    setNovedad(null);
    setHaciendo(que === 'copia' ? { que: 'cargar', desde: a } : { que, catalogItemId: a.catalogItemId });
  };

  const elAbierto = abierto ? (todos.find((a) => a.catalogItemId === abierto) ?? null) : null;
  const elQueSeCambia = haciendo && 'catalogItemId' in haciendo ? (losTuyos?.find((p) => p.catalogItemId === haciendo.catalogItemId) ?? null) : null;
  /** Con el que se compara el abierto, al pasar por él. */
  const { mirado: comparado, mirar: comparar } = useMirado();
  useEffect(() => comparar(null), [abierto, comparar]);

  if (catalogo.lectura.tipo === 'falla' && catalogo.lectura.motivo === 'SIN_AREA') {
    return (
      <>
        <Cabeza />
        <p className="be-vacio">Esta parte es de Nutrición, y tu cuenta no tiene esa área.</p>
      </>
    );
  }
  const cargar = (
    <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'cargar', desde: null })}>
      <Icono nombre="mas" tamano={18} />
      Cargar un alimento
    </button>
  );
  return (
    <>
      <Aviso aviso={aviso} alCerrar={cerrarElAviso} />
      <Cabeza conElMapa={hayLista}>
        <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'traer' })}>
          Traer por código de barras
        </button>
        {cargar}
      </Cabeza>
      {error && !elAbierto ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      {catalogo.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(catalogo.lectura.motivo, 'el catálogo de alimentos')} reintentar={reintentar} /> : null}
      {enElCatalogo && !enElCatalogo.completo ? <Falla texto={`Se leyeron ${enAlimentos(enElCatalogo.alimentos.length)} y hay más: la lectura se cortó. El mapa muestra solo esos.`} reintentar={() => catalogo.releer(true)} /> : null}
      {catalogo.lectura.tipo !== 'falla' && tuyos.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(tuyos.lectura.motivo, 'tus alimentos')} reintentar={tuyos.releer} /> : null}
      {catalogo.lectura.tipo !== 'falla' && marcado.lectura.tipo === 'falla' && marcado.lectura.motivo !== 'SIN_AREA' ? <Falla texto={textoDelPorQue(marcado.lectura.motivo, 'tus favoritos')} reintentar={marcado.releer} /> : null}
      {hayLista ? (
        <ListaDeAlimentos
          {...cuenta}
          todos={todos}
          leyendo={leyendo}
          leido={leido}
          tuyosLeidos={losTuyos !== null}
          filtros={filtros}
          alFiltrar={filtrar}
          favoritos={favoritos}
          encendido={elAbierto ? (comparado ?? elAbierto.catalogItemId) : null}
          alAbrir={abrir}
          siNoHay={(de) => (
            <div className="be-vacio">
              <p>{de === 'tuyos' ? 'Todavía no cargaste ninguno. Los tuyos solo los ves vos.' : de === 'favoritos' ? 'Tocá la estrella de un alimento y queda acá. También aparecen primero al armar una comida.' : 'Todavía no hay ninguno.'}</p>
              {de === 'tuyos' ? cargar : null}
            </div>
          )}
        />
      ) : null}

      {elAbierto ? (
        <Detalle
          alimento={elAbierto}
          todos={todos}
          entero={leido === 'todo'}
          favorito={cuales ? cuales.has(elAbierto.catalogItemId) : null}
          marcando={marcado.enCurso.has(elAbierto.catalogItemId)}
          error={error}
          novedad={novedad?.de === elAbierto.catalogItemId ? novedad.dice : null}
          tuyosSinLeer={tuyos.lectura.tipo === 'falla' ? { texto: textoDelPorQue(tuyos.lectura.motivo, 'tus alimentos'), reintentar: tuyos.releer } : null}
          poniendoElGrupo={poniendoElGrupo}
          alMarcar={() => void alternar(elAbierto)}
          alCerrarElError={() => setError(null)}
          alHacer={hacer(elAbierto)}
          alPonerElGrupo={(grupo) => (elAbierto.propio ? void ponerElGrupo(elAbierto.propio, grupo) : undefined)}
          alAbrir={abrir}
          alMirar={comparar}
          alCerrar={cerrar}
        />
      ) : abierto && !leyendo ? (
        <NoEsta que="ese alimento" todos={RUTA} reintentar={faltaLeer ? reintentar : null} alCerrar={cerrar} />
      ) : null}

      {haciendo?.que === 'cargar' ? (
        <CargarUno
          {...cuenta}
          desde={haciendo.desde}
          todos={todos}
          alCargar={quedoCargado}
          alAbrir={(catalogItemId) => {
            setHaciendo(null);
            abrir(catalogItemId);
          }}
          alCerrar={() => setHaciendo(null)}
        />
      ) : null}
      {haciendo?.que === 'traer' ? (
        <TraerPorCodigo
          {...cuenta}
          conCamara={conCamara}
          alTraer={(nuevo) => abrirElNuevo(nuevo, 'Ya está en el catálogo, para usarlo en un plan o en una receta.')}
          alCargarUno={() => setHaciendo({ que: 'cargar', desde: null })}
          alCerrar={() => setHaciendo(null)}
        />
      ) : null}
      {elQueSeCambia && haciendo?.que === 'corregir' ? <CorregirUno {...cuenta} propio={elQueSeCambia} todos={todos} alCorregir={(como) => quedoCorregido(elQueSeCambia, como)} alCerrar={() => setHaciendo(null)} /> : null}
      {elQueSeCambia && haciendo?.que === 'retirar' ? (
        <RetirarUno {...cuenta} propio={elQueSeCambia} alRetirar={() => quedo(elQueSeCambia.catalogItemId, COPY_MIS_ALIMENTOS.retiradoAviso(elQueSeCambia.name))} alCerrar={() => setHaciendo(null)} />
      ) : null}
    </>
  );
}

/** Lo que se guarda al marcarlo. Uno recién cargado puede no estar todavía en el catálogo que se leyó. */
const comoDelCatalogo = (a: Alimento): ElementoDeCatalogo =>
  a.delCatalogo ?? { catalogItemId: a.catalogItemId, versionId: a.versionId, name: a.name, itemType: 'FOOD', composition: a.composition, provenance: 'PROFESSIONAL_MANUAL', externalSource: null, available: a.available };

function Cabeza({ conElMapa = false, children }: { conElMapa?: boolean; children?: ReactNode }) {
  return (
    <header className="be-cabeza">
      <h1>Alimentos</h1>
      {conElMapa ? <p className="be-nota">Cada punto es un alimento. Elegí una zona del mapa y quedan los que están ahí.</p> : null}
      {children ? <div className="be-cabeza__acciones">{children}</div> : null}
    </header>
  );
}
