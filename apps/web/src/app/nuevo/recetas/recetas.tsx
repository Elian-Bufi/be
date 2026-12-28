'use client';

/**
 * Recetas: las del Recetario de BE y las tuyas, juntas.
 * - **Lo que se mira va en la dirección** (`?de=tuyas&comida=postre&ver=grasas&kcal=-400&con=…&receta=…`): volver, recargar o
 *   mandarse el enlace lo conserva. Lo que se escribe en el buscador, no: eso nunca viaja en la dirección.
 * - **De lo que no se pudo leer** se dice qué falta, y lo demás se puede usar igual: con el Recetario caído quedan las tuyas.
 * - **Las favoritas** son de quien las marca, y por ahora viven en este navegador (`datos/favoritas.ts`).
 * - **Copiar una del Recetario** la deja entre las tuyas y la abre para adaptarla.
 * - **Crear, editar, la foto y proponer** van en su ventana (`editor.tsx`, `foto.tsx`, `proponer.tsx`), encima de lo que se estaba
 *   mirando. Si la sesión venció mientras se cargaba una foto, al volver se la ofrece de nuevo.
 */
import { COPY_RECETARIO, COPY_RECETAS } from '@be/domain';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { EsperandoSesion, useSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { laImagenSinCargar, tomarLaImagenSinCargar, type ImagenPendiente } from '../../pro/recipes/cargar-la-imagen';
import { useFavoritas } from '../datos/favoritas';
import { useCopiarDelRecetario, useElRecetario, useTusRecetas } from '../datos/recetas';
import { textoDelPorQue, useSigueAca, type SesionPerdida } from '../datos/usar-estante';
import { Aviso, useAviso } from '../piezas/aviso';
import { Falla } from '../piezas/falla';
import { NoEsta } from '../piezas/no-esta';
import { useEnLaDireccion, type EnLaDireccion } from '../piezas/usar-en-la-direccion';
import { Detalle, type QueHacer } from './detalle';
import { EscribirReceta } from './editor';
import { PonerFoto, RetirarFoto } from './foto';
import { claveDeFavorita, enRecetas, hrefDeRecetas, juntar, leerFiltros, RUTA_DE_RECETAS as RUTA, type Filtros, type UnaReceta } from './lectura';
import { ListaDeRecetas, type Leido } from './lista';
import { ProponerUna } from './proponer';

const EN_LA_DIRECCION: EnLaDireccion<Filtros> = { parametro: 'receta', leer: leerFiltros, href: hrefDeRecetas };
/** La ventana abierta encima de la lista o de una receta. `foto`: la que se eligió al crearla y no se pudo cargar. */
type Haciendo = { readonly que: 'nueva' } | { readonly que: QueHacer; readonly recipeId: string; readonly foto?: ImagenPendiente | null };

export function Recetas() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA);
  const { sesion } = useSesion();
  const parametros = useSearchParams();
  if (!token || !sesion) return <EsperandoSesion />;
  return <LasRecetas token={token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida} parametros={parametros} />;
}

function LasRecetas({ token, identidadId, sesionPerdida, parametros }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; parametros: ReadonlyURLSearchParams }) {
  const { filtros, abierto, abrir: abrirUna, filtrar, cerrar } = useEnLaDireccion(EN_LA_DIRECCION, parametros);
  const sigueAca = useSigueAca();
  const recetario = useElRecetario(token, sesionPerdida);
  const tuyas = useTusRecetas(token, sesionPerdida);
  const { favoritas, alternar } = useFavoritas(identidadId);
  const { guardando: copiando, copiar, alIrse } = useCopiarDelRecetario(token, sesionPerdida);
  const { aviso, avisar, cerrar: cerrarElAviso } = useAviso(RUTA);
  const [error, setError] = useState<string | null>(null);
  const [haciendo, setHaciendo] = useState<Haciendo | null>(null);
  /** Lo que acaba de quedar en una, para decirlo en su ficha. */
  const [novedad, setNovedad] = useState<{ readonly de: string; readonly dice: string } | null>(null);

  const deBe = recetario.lectura.tipo === 'lista' ? recetario.lectura.valor : null;
  const lasTuyas = tuyas.lectura.tipo === 'lista' ? tuyas.lectura.valor : null;
  const todas = useMemo(() => juntar(deBe?.recetas ?? [], lasTuyas?.recetas ?? []), [deBe, lasTuyas]);
  const leido = useMemo((): { readonly be: Leido; readonly tuyas: Leido } => ({ be: !deBe ? 'nada' : deBe.completas ? 'todo' : 'parte', tuyas: !lasTuyas ? 'nada' : lasTuyas.completas ? 'todo' : 'parte' }), [deBe, lasTuyas]);
  const faltaLeer = leido.be !== 'todo' || leido.tuyas !== 'todo';
  const leyendo = recetario.lectura.tipo === 'cargando' || tuyas.lectura.tipo === 'cargando';
  /** Si se cayó todo, un solo aviso alcanza: vuelve a leer lo que no se pudo. */
  const reintentar = () => {
    for (const x of [recetario, tuyas]) if (x.lectura.tipo === 'falla') x.releer();
    if (leido.be === 'parte') recetario.releer(true);
    if (leido.tuyas === 'parte') tuyas.releer(true);
  };

  const abrir = useCallback(
    (recipeId: string) => {
      setError(null);
      abrirUna(recipeId);
    },
    [abrirUna],
  );
  // Lo que se dijo de una se va con ella, también si se la cierra con «atrás». Si una copia quedó en duda, se vuelven a leer las tuyas.
  useEffect(() => {
    if (abierto) return;
    setError(null);
    setNovedad(null);
    alIrse();
  }, [abierto, alIrse]);

  // La estrella cambia en el acto. Al sacarla, la receta se va de «Favoritas»: se puede deshacer.
  const marcar = useCallback(
    (r: UnaReceta) => {
      const clave = claveDeFavorita(r.recipeId);
      const estaba = favoritas.has(clave);
      alternar(clave);
      if (estaba) avisar({ texto: `Quitaste «${r.name}» de tus favoritas.`, accion: { texto: 'Deshacer', alTocar: () => alternar(clave) } });
      else cerrarElAviso();
    },
    [favoritas, alternar, avisar, cerrarElAviso],
  );

  const copiarLaAbierta = async (r: UnaReceta) => {
    setError(null);
    setNovedad(null);
    const quedo = await copiar(r.recipeId);
    if (!quedo) return;
    if ('noSePudo' in quedo) return setError(quedo.noSePudo);
    // Con un envío lento se puede haber ido a otra pantalla: ahí no hay nada que abrir.
    if (!sigueAca()) return;
    setNovedad({ de: quedo.copia.recipeId, dice: 'Ya está entre las tuyas. Esta es tu copia: cambiala como quieras; la del Recetario de BE no cambia.' });
    abrir(quedo.copia.recipeId);
    setHaciendo({ que: 'corregir', recipeId: quedo.copia.recipeId });
  };
  /** Lo que se hizo quedó: se cierra su ventana, y la ficha lo dice. */
  const quedo = (recipeId: string, dice: string, foto: ImagenPendiente | null = null) => {
    if (!sigueAca()) return;
    setHaciendo(foto ? { que: 'foto', recipeId, foto } : null);
    setNovedad({ de: recipeId, dice });
    if (abierto !== recipeId) abrir(recipeId);
  };
  // La sesión venció mientras se cargaba la foto de una recién creada: la receta quedó, y la foto se ofrece al volver.
  useEffect(() => {
    const sin = laImagenSinCargar();
    if (!sin || !lasTuyas?.recetas.some((r) => r.recipeId === sin.recetaId)) return;
    abrirUna(sin.recetaId);
    setHaciendo({ que: 'foto', recipeId: sin.recetaId, foto: tomarLaImagenSinCargar(sin.recetaId) });
  }, [lasTuyas, abrirUna]);

  const laAbierta = abierto ? (todas.find((r) => r.recipeId === abierto) ?? null) : null;
  /** La que se está cambiando: siempre como está ahora en BE. */
  const laQueSeCambia = haciendo && haciendo.que !== 'nueva' ? (lasTuyas?.recetas.find((r) => r.recipeId === haciendo.recipeId) ?? null) : null;
  const cerrarLaVentana = () => setHaciendo(null);

  if (recetario.lectura.tipo === 'falla' && recetario.lectura.motivo === 'SIN_AREA') {
    return (
      <>
        <Cabeza />
        <p className="be-vacio">Esta parte es de Nutrición, y tu cuenta no tiene esa área.</p>
      </>
    );
  }
  const hayLista = recetario.lectura.tipo !== 'falla' || todas.length > 0;
  const crear = (
    <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'nueva' })}>
      <Icono nombre="mas" tamano={18} />
      Nueva receta
    </button>
  );
  return (
    <>
      <Aviso aviso={aviso} alCerrar={cerrarElAviso} />
      <Cabeza conElMapa={hayLista}>{crear}</Cabeza>
      {error && !laAbierta ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      {recetario.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(recetario.lectura.motivo, 'el Recetario de BE')} reintentar={reintentar} /> : null}
      {deBe && !deBe.completas ? <Falla texto={`Del Recetario de BE se leyeron ${enRecetas(deBe.recetas.length).toLowerCase()} y hay más: la lectura se cortó. El mapa muestra solo esas.`} reintentar={() => recetario.releer(true)} /> : null}
      {recetario.lectura.tipo !== 'falla' && tuyas.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(tuyas.lectura.motivo, 'tus recetas')} reintentar={tuyas.releer} /> : null}
      {lasTuyas && !lasTuyas.completas ? <Falla texto={`De las tuyas se leyeron ${enRecetas(lasTuyas.recetas.length).toLowerCase()} y hay más: la lectura se cortó.`} reintentar={() => tuyas.releer(true)} /> : null}
      {hayLista ? (
        <ListaDeRecetas
          token={token}
          sesionPerdida={sesionPerdida}
          todas={todas}
          leyendo={leyendo}
          leido={leido}
          filtros={filtros}
          alFiltrar={filtrar}
          favoritas={favoritas}
          alMarcar={marcar}
          encendido={laAbierta?.recipeId ?? null}
          alAbrir={abrir}
          siNoHay={(de) => (
            <div className="be-vacio">
              <p>{de === 'tuyas' ? 'Todavía no tenés ninguna. Abrí una del Recetario de BE y copiala para adaptarla, o creá una nueva.' : de === 'favoritas' ? 'Tocá la estrella de una receta y queda acá.' : 'Todavía no hay ninguna.'}</p>
              {de === 'tuyas' ? crear : null}
            </div>
          )}
        />
      ) : null}

      {laAbierta ? (
        <Detalle
          token={token}
          sesionPerdida={sesionPerdida}
          receta={laAbierta}
          favorita={favoritas.has(claveDeFavorita(laAbierta.recipeId))}
          copiando={copiando}
          error={error}
          novedad={novedad?.de === laAbierta.recipeId ? novedad.dice : null}
          alMarcar={() => marcar(laAbierta)}
          alCopiar={() => void copiarLaAbierta(laAbierta)}
          alHacer={(que) => {
            setNovedad(null);
            setHaciendo({ que, recipeId: laAbierta.recipeId });
          }}
          alCerrarElError={() => setError(null)}
          alCerrar={cerrar}
        />
      ) : abierto && !leyendo ? (
        <NoEsta que="esa receta" todos={RUTA} enFemenino reintentar={faltaLeer ? reintentar : null} alCerrar={cerrar} />
      ) : null}

      {haciendo?.que === 'nueva' || (laQueSeCambia && (haciendo?.que === 'copia' || haciendo?.que === 'corregir')) ? (
        <EscribirReceta
          token={token}
          sesionPerdida={sesionPerdida}
          lo={haciendo.que === 'corregir' && laQueSeCambia ? { que: 'corregir', receta: laQueSeCambia } : { que: 'nueva', desde: laQueSeCambia }}
          todas={todas}
          recetarioEntero={leido.be === 'todo'}
          alGuardar={(receta, foto) => quedo(receta.recipeId, haciendo.que === 'corregir' ? COPY_RECETAS.versionNueva(receta.versionNumber) : 'Quedó entre las tuyas. Ya podés ofrecerla en un plan.', foto)}
          alCerrar={cerrarLaVentana}
        />
      ) : null}
      {laQueSeCambia && haciendo?.que === 'foto' ? <PonerFoto token={token} sesionPerdida={sesionPerdida} receta={laQueSeCambia} pendiente={('foto' in haciendo && haciendo.foto) || null} alGuardar={() => quedo(laQueSeCambia.recipeId, 'La foto quedó guardada.')} alCerrar={cerrarLaVentana} /> : null}
      {laQueSeCambia && haciendo?.que === 'sin-foto' ? <RetirarFoto token={token} sesionPerdida={sesionPerdida} receta={laQueSeCambia} alGuardar={() => quedo(laQueSeCambia.recipeId, COPY_RECETAS.imagenRetirada)} alCerrar={cerrarLaVentana} /> : null}
      {laQueSeCambia && haciendo?.que === 'proponer' ? <ProponerUna token={token} sesionPerdida={sesionPerdida} receta={laQueSeCambia} alProponer={() => quedo(laQueSeCambia.recipeId, COPY_RECETARIO.propuesta(laQueSeCambia.name))} alCerrar={cerrarLaVentana} /> : null}
    </>
  );
}

function Cabeza({ conElMapa = false, children }: { conElMapa?: boolean; children?: ReactNode }) {
  return (
    <header className="be-cabeza">
      <h1>Recetas</h1>
      {conElMapa ? <p className="be-nota">Cada punto es una receta, por lo que aporta una porción. Elegí una zona del mapa y quedan las que están ahí.</p> : null}
      {children ? <div className="be-cabeza__acciones">{children}</div> : null}
    </header>
  );
}
