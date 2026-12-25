'use client';

/**
 * Recetas: las del Recetario de BE y las tuyas, juntas.
 * - **Lo que se mira va en la dirección** (`?de=tuyas&comida=postre&ver=grasas&kcal=-400&con=…&receta=…`): volver, recargar o
 *   mandarse el enlace lo conserva. Lo que se escribe en el buscador, no: eso nunca viaja en la dirección.
 * - **De lo que no se pudo leer** se dice qué falta, y lo demás se puede usar igual: con el Recetario caído quedan las tuyas.
 * - **Las favoritas** son de quien las marca, y por ahora viven en este navegador (`datos/favoritas.ts`).
 * - **Copiar una del Recetario** la deja entre las tuyas y la abre: de ahí se la adapta.
 * - **Crear y editar** todavía se hacen en la versión anterior: se abre desde acá, y se dice.
 */
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { EsperandoSesion, useSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { useFavoritas } from '../datos/favoritas';
import { useCopiarDelRecetario, useElRecetario, useTusRecetas } from '../datos/recetas';
import { textoDelPorQue, useSigueAca, type SesionPerdida } from '../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import { Aviso, useAviso } from '../piezas/aviso';
import { Falla } from '../piezas/falla';
import { NoEsta } from '../piezas/no-esta';
import { useEnLaDireccion, type EnLaDireccion } from '../piezas/usar-en-la-direccion';
import { Detalle } from './detalle';
import { claveDeFavorita, enRecetas, hrefDeRecetas, juntar, leerFiltros, RUTA_DE_RECETAS as RUTA, type Filtros, type UnaReceta } from './lectura';
import { ListaDeRecetas, type Leido } from './lista';

const EN_LA_DIRECCION: EnLaDireccion<Filtros> = { parametro: 'receta', leer: leerFiltros, href: hrefDeRecetas };
/** Dónde se crea una, mientras el editor no se pase a la versión nueva. */
const PARA_CREAR = '/pro/recipes?nueva=1';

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
  };

  const laAbierta = abierto ? (todas.find((r) => r.recipeId === abierto) ?? null) : null;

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
    <Enlace href={PARA_CREAR} className="be-boton">
      <Icono nombre="mas" tamano={18} />
      Nueva receta
      <Icono nombre="abrir" tamano={15} />
      <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
    </Enlace>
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
          alCerrarElError={() => setError(null)}
          alCerrar={cerrar}
        />
      ) : abierto && !leyendo ? (
        <NoEsta que="esa receta" todos={RUTA} enFemenino reintentar={faltaLeer ? reintentar : null} alCerrar={cerrar} />
      ) : null}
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
