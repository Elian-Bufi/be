'use client';

/**
 * La mesa con un borrador abierto: los días, el objetivo, lo que no puede comer, lo que da el día y las comidas. Junta las partes; cada
 * una vive en lo suyo. El día y el nutriente que se miran están en la dirección.
 */
import { posicionPedida, type RecetaDeLaLista, type VersionDePlan } from '@be/domain';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { useAntesDeSalir } from '../../../../components/salida-segura';
import { cambiarLaDireccion, loQueDiceLaDireccion } from '../../../../lib/direccion';
import { imagenDeLaCabecera } from '../../../pro/advisees/nutrition/imagenes-de-las-recetas';
import { useLosAlimentos } from '../../datos/comidas';
import type { UnaVersionActivada } from '../../datos/mesa-comidas';
import { useElRecetario, useTusRecetas } from '../../datos/recetas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import { Falla } from '../../piezas/falla';
import type { FotoDelPlato } from '../../piezas/foto';
import { Segmento } from '../../piezas/segmento';
import { useAlVolver } from '../../piezas/usar-al-volver';
import { enEnteros, MACROS, queSeMira, type QueSeMira } from '../../plantillas/comidas/lectura';
import { hrefDeSuPlanDeComidas, hrefDeSuResumenDeNutricion } from '../../plantillas/rutas';
import { VentanaDeActivar } from './activar';
import { VentanaDeLosAlimentos } from './alimentos';
import { LasComidas } from './comidas';
import type { ComoSalioCrear, PuntoDePartida } from './crear';
import { VentanaDeDescartar } from './descartar';
import { hrefDeLoQueSeMira, hrefDeSuPlan } from './direccion';
import { ElDia, type ObjetivoPorDia } from './el-dia';
import { ComoEstaGuardado, QueNoDejaGuardar } from './estado';
import { LARGOS, laComida, laOpcion, nombreDeLaComida, nombreDeLaOpcion, nombreDelDia, nombresParaSumar, noEntraOtroDia, noSeQuitaElDia, yaEsElPrimero, yaEsElUltimo, type LugarDeLaComida, type LugarDeLaOpcion, type Opcion } from './estructura';
import { alimentosDelBorrador, composicionesDe, leerElDia, type OpcionDeLaMesa } from './lectura';
import { VentanaDeLlevar } from './llevar';
import { queCuidar } from './cuidado';
import { LaFranja, useLoSuyo, VentanaDeLoQueContesto } from './lo-que-contesto';
import { MarcoDeLaMesa } from './marco';
import { MenuDeLaMesa } from './menu';
import { VentanaDelNombre, type QueNombre } from './nombre';
import { dondeQuedo, esElMismoPlato } from './plato';
import { VentanaDeSumarOpcion } from './sumar';
import { useAcciones } from './usar-acciones';
import { useBorrador } from './usar-borrador';

type VentanaAbierta = { readonly tipo: 'nombre'; readonly que: QueNombre } | { readonly tipo: 'llevar'; readonly desde: LugarDeLaOpcion } | { readonly tipo: 'descartar'; readonly paraEmpezar: boolean } | { readonly tipo: 'sumar'; readonly en: LugarDeLaComida } | { readonly tipo: 'alimentos'; readonly lugar: LugarDeLaOpcion; readonly opcion: Opcion } | { readonly tipo: 'activar' };

export interface LoDeLaPersona {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly personaId: string;
  readonly nombre: string;
  readonly objetivo: { readonly versionId: string; readonly porDia: ObjetivoPorDia } | null;
  readonly avisar: (a: AvisoDeLaPagina) => void;
  readonly cerrarAviso: () => void;
}

export function MesaAbierta({
  inicial,
  numero,
  vigente,
  crear,
  alDescartar,
  alAbrir,
  releerElObjetivo,
  ...de
}: LoDeLaPersona & {
  inicial: VersionDePlan;
  /** El que va a tener al activarse. */
  numero: number;
  vigente: UnaVersionActivada | null;
  crear: (p: PuntoDePartida) => Promise<ComoSalioCrear | null>;
  /** Se descartó: queda elegir desde dónde seguir. */
  alDescartar: () => void;
  /** Abrir otro borrador: el que se acaba de crear o, con `null`, el que haya. */
  alAbrir: (b: VersionDePlan | null) => void;
  releerElObjetivo: () => void;
}) {
  const { token, sesionPerdida, personaId, nombre, objetivo, avisar, cerrarAviso } = de;
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const parametros = useSearchParams();
  const [ventana, setVentana] = useState<VentanaAbierta | null>(null);
  const b = useBorrador({ token, inicial, objetivoVigente: objetivo?.versionId ?? null, sesionPerdida, enPausa: ventana?.tipo === 'descartar' });
  const suyo = useLoSuyo(token, personaId, sesionPerdida);

  // ─── Qué se mira ─────────────────────────────────────────────────────────────────────────
  const i = Math.max(0, posicionPedida(b.estructura.length, parametros.get('dia')));
  const mira = queSeMira(parametros.get('mira'));
  const irA = useCallback(
    (cambio: { readonly dia?: number; readonly mira?: QueSeMira }) => {
      const ahora = loQueDiceLaDireccion();
      const dia = Math.max(0, Number(ahora.get('dia') ?? 1) - 1) || 0;
      cambiarLaDireccion(hrefDeLoQueSeMira(personaId, { dia, mira: queSeMira(ahora.get('mira')), ...cambio }));
    },
    [personaId],
  );
  const irAlDia = useCallback((dia: number) => irA({ dia }), [irA]);
  const acciones = useAcciones({ borrador: b, dia: i, irAlDia, avisar, cerrarAviso });
  const { paso } = acciones;

  // ─── Lo leído ────────────────────────────────────────────────────────────────────────────
  const ids = useMemo(() => alimentosDelBorrador(b.estructura, b.version), [b.estructura, b.version]);
  const alimentos = useLosAlimentos(token, ids, sesionPerdida);
  const dia = useMemo(() => {
    const d = b.estructura[i];
    return d ? leerElDia(d, i, b.citado, composicionesDe(ids, alimentos.delCatalogo), alimentos.delCatalogo, b.version) : null;
  }, [b.estructura, i, b.citado, ids, alimentos.delCatalogo, b.version]);
  const [lasTuyas, lasDeBe] = [useTusRecetas(token, sesionPerdida), useElRecetario(token, sesionPerdida)];
  const [tuyas, recetario] = [lasTuyas.lectura, lasDeBe.lectura];
  const fotos = useMemo(() => {
    const recetas = [tuyas, recetario].flatMap((l) => (l.tipo === 'lista' ? l.valor.recetas : []));
    return new Map(recetas.flatMap((r): (readonly [string, FotoDelPlato])[] => {
      const foto = imagenDeLaCabecera(r, false);
      return foto ? [[r.recipeId, { ...foto, token, sesionPerdida }]] : [];
    }));
  }, [tuyas, recetario, token, sesionPerdida]);
  const fotoDe = useCallback((o: OpcionDeLaMesa) => (o.receta ? (fotos.get(o.receta.recipeId) ?? null) : null), [fotos]);
  const { cuidar } = suyo;
  const queLleva = useCallback((o: OpcionDeLaMesa) => queCuidar(o.lleva, cuidar), [cuidar]);

  useAlVolver(() => {
    void b.releer().then((que) => {
      if (que === 'cambio' && !b.seFue) avisar({ texto: 'El plan cambió en otra pestaña: acá está lo último.' });
    });
    releerElObjetivo();
  });

  // Deshacer con el teclado, salvo donde el teclado escribe: ahí deshace lo escrito.
  const conVentana = ventana !== null || suyo.abierta;
  useEffect(() => {
    if (conVentana) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || (e.target instanceof HTMLElement && e.target.closest('input:not([type="radio"]), textarea, [contenteditable]'))) return;
      const tecla = e.key.toLowerCase();
      const hacia = tecla === 'z' ? (e.shiftKey ? 'adelante' : 'atras') : tecla === 'y' ? 'adelante' : null;
      if (!hacia) return;
      e.preventDefault();
      paso(hacia);
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [conVentana, paso]);

  // ─── Las salidas ─────────────────────────────────────────────────────────────────────────
  const salirA = (href: string) => antesDeSalir(() => router.push(href));
  const enLaAnterior = () => salirA(hrefDeSuPlanDeComidas(personaId));
  const nombrar = (que: QueNombre) => setVentana({ tipo: 'nombre', que });
  const empezarOtro = async () => {
    const r = await crear({ tipo: 'estructura', estructura: b.ver() });
    if (!r) return;
    if (r.tipo === 'listo') return alAbrir(r.borrador);
    avisar({ texto: r.tipo === 'ya-hay' ? 'Ya hay otro borrador abierto. Miralo con «Ver cómo está ahora»: lo tuyo sigue acá.' : r.tipo === 'faltan' ? 'Un alimento de acá ya no está en el catálogo. Quitalo y probá de nuevo.' : r.texto });
  };

  // ─── Lo de adentro de una opción ─────────────────────────────────────────────────────────
  const abrirElPlato = async (lugar: LugarDeLaOpcion) => {
    const o = laOpcion(b.ver(), lugar);
    if (!o) return;
    let items = b.susAlimentos(o);
    // Una receta recién sumada: BE arma su porción al guardar.
    if (!items) {
      await b.guardar();
      const ahora = laOpcion(b.ver(), lugar);
      items = ahora ? b.susAlimentos(ahora) : null;
    }
    const abierta = laOpcion(b.ver(), lugar);
    if (!abierta || !items) return avisar({ texto: 'Todavía no se pudo armar la porción de esa receta. Probá de nuevo en un momento.' });
    setVentana({ tipo: 'alimentos', lugar, opcion: { ...abierta, items } });
  };
  const sumarReceta = (l: LugarDeLaComida, r: RecetaDeLaLista) => {
    const { recipeId, recipeVersionId, versionNumber, name, servings, origin } = r;
    b.citar({ recetas: { [recipeVersionId]: { recipeId, recipeVersionId, versionNumber, name, servings, origin } } });
    acciones.sumarUnaReceta(l, r);
    // Sin esperar al guardado solo: con su porción armada se ven sus números.
    void b.guardar();
  };

  const nombreDeEste = nombreDelDia(b.estructura[i] ?? { label: '' }, i);
  const sinLugar = noEntraOtroDia(b.estructura);
  const llevada = ventana?.tipo === 'llevar' ? laOpcion(b.estructura, ventana.desde) : null;
  return (
    <MarcoDeLaMesa
      titulo={`Plan de comidas de ${nombre}, versión ${numero}`}
      bajada="No lo ve hasta que lo actives."
      volver={hrefDeSuPlan(personaId)}
      pie={
        <>
          <ComoEstaGuardado borrador={b} />
          <Enlace href={hrefDeSuPlan(personaId)} className="be-boton be-boton--secundario">
            Seguir después
          </Enlace>
          <button type="button" className="be-boton" onClick={() => setVentana({ tipo: 'activar' })}>
            Revisar y activar
          </button>
        </>
      }
    >
      <QueNoDejaGuardar borrador={b} irAlDia={irAlDia} abrirElActual={() => (b.sucio ? antesDeSalir(() => alAbrir(null)) : alAbrir(null))} empezarOtro={empezarOtro} />
      <div className="be-mesacom-barra">
        <Segmento etiqueta="El día" valor={String(i)} opciones={b.estructura.map((d, n) => ({ valor: String(n), texto: nombreDelDia(d, n) }))} alElegir={(v) => irAlDia(Number(v))} />
        <MenuDeLaMesa
          titulo={nombreDeEste}
          de={`Qué hacer con el día ${nombreDeEste}`}
          grupos={[
            [
              {
                texto: 'Sumar un día, copiando este…',
                icono: 'duplicar',
                noSePuede: sinLugar,
                alElegir: () => nombrar({ titulo: 'Un día más', bajada: `Empieza igual que «${nombreDeEste}».`, valor: '', maximo: LARGOS.diaTipo, boton: 'Sumarlo', sugerencias: ['Con entrenamiento', 'Sin entrenamiento', 'Fin de semana'], alGuardar: (n) => acciones.copiarElDia(i, n) }),
              },
              {
                texto: 'Sumar un día, con las comidas vacías…',
                icono: 'mas',
                noSePuede: sinLugar,
                alElegir: () => nombrar({ titulo: 'Un día más', bajada: `Con las mismas comidas que «${nombreDeEste}», sin sus opciones.`, valor: '', maximo: LARGOS.diaTipo, boton: 'Sumarlo', sugerencias: ['Con entrenamiento', 'Sin entrenamiento', 'Fin de semana'], alGuardar: (n) => acciones.sumarUnDiaVacio(i, n) }),
              },
            ],
            [
              { texto: 'Cambiar el nombre…', icono: 'texto', alElegir: () => nombrar({ titulo: 'El nombre del día', valor: b.estructura[i]?.label ?? '', maximo: LARGOS.diaTipo, boton: 'Guardar', alGuardar: (n) => acciones.nombrarElDia(i, n) }) },
              { texto: 'Moverlo antes', icono: 'izquierda', noSePuede: i === 0 ? yaEsElPrimero : null, alElegir: () => acciones.moverElDia(i, i - 1) },
              { texto: 'Moverlo después', icono: 'derecha', noSePuede: i === b.estructura.length - 1 ? yaEsElUltimo : null, alElegir: () => acciones.moverElDia(i, i + 1) },
            ],
            [{ texto: 'Quitar este día', icono: 'cerrar', noSePuede: noSeQuitaElDia(b.estructura), alElegir: () => acciones.quitarElDia(i) }],
          ]}
        />
        <Enlace href={hrefDeSuResumenDeNutricion(personaId)} className="be-mesacom-objetivo">
          {objetivo ? (
            <>
              <span>
                Objetivo <strong>{objetivo.porDia.energyKcal === null ? '—' : enEnteros(String(objetivo.porDia.energyKcal))} kcal</strong>
              </span>
              {MACROS.map((m) => (
                <span key={m.clave} className="be-mesacom-objetivo__macro" data-tono={m.clave}>
                  {objetivo.porDia[m.nutriente] === null ? '—' : enEnteros(String(objetivo.porDia[m.nutriente]))} <span aria-hidden="true">{m.letra}</span>
                  <span className="visualmente-oculto">gramos de {m.nombre.toLowerCase()}</span>
                </span>
              ))}
            </>
          ) : (
            <span>Sin objetivo a la vista</span>
          )}
          <Icono nombre="engranaje" tamano={18} />
          <span className="visualmente-oculto">Cambiarlo</span>
        </Enlace>
        <div className="be-mesacom-barra__plan">
          <button type="button" className="be-mesacom-menu__boton" disabled={!b.seDeshace} aria-label={b.seDeshace ? `Deshacer: ${b.seDeshace}` : 'Deshacer'} onClick={() => paso('atras')}>
            <Icono nombre="deshacer" />
          </button>
          <button type="button" className="be-mesacom-menu__boton be-mesacom-menu__boton--rehacer" disabled={!b.seRehace} aria-label={b.seRehace ? `Rehacer: ${b.seRehace}` : 'Rehacer'} onClick={() => paso('adelante')}>
            <Icono nombre="deshacer" />
          </button>
          <MenuDeLaMesa
            titulo="El plan"
            de="Qué hacer con el plan"
            grupos={[
              [
                { texto: 'Lo que contestó', icono: 'info', noSePuede: suyo.grupos.length === 0 ? 'Todavía no contestó nada' : null, alElegir: suyo.abrir },
                { texto: 'Cambiar su objetivo', icono: 'objetivo', alElegir: () => salirA(hrefDeSuResumenDeNutricion(personaId)) },
                { texto: 'Abrirlo en la versión anterior', icono: 'abrir', alElegir: enLaAnterior },
              ],
              [
                { texto: 'Empezar desde otro punto…', icono: 'actualizar', alElegir: () => setVentana({ tipo: 'descartar', paraEmpezar: true }) },
                { texto: 'Descartar el borrador…', icono: 'cerrar', alElegir: () => setVentana({ tipo: 'descartar', paraEmpezar: false }) },
              ],
            ]}
          />
        </div>
      </div>
      <LaFranja suyo={suyo} />
      {alimentos.estado === 'falla' && alimentos.motivo ? <Falla texto={textoDelPorQue(alimentos.motivo, 'qué trae cada alimento')} reintentar={alimentos.releer} /> : null}
      {dia ? (
        <>
          <ElDia dia={dia} i={i} elegidas={b.elegidas} objetivo={objetivo?.porDia ?? null} mira={mira} alMirar={(m) => irA({ mira: m })} />
          <LasComidas
            key={i}
            dia={dia}
            i={i}
            estructura={b.estructura}
            elegidas={b.elegidas}
            mira={mira}
            acciones={acciones}
            alElegir={b.alElegir}
            fotoDe={fotoDe}
            loQueLleva={queLleva}
            abrir={{
              nombrar: (l) => nombrar({ titulo: 'El nombre de la opción', valor: laOpcion(b.estructura, l)?.label ?? '', maximo: LARGOS.opcion, boton: 'Guardar', alGuardar: (n) => acciones.nombrarLaOpcion(l, n) }),
              llevar: (desde) => setVentana({ tipo: 'llevar', desde }),
              nombrarComida: (l) => nombrar({ titulo: 'El nombre de la comida', valor: laComida(b.estructura, l)?.label ?? '', maximo: LARGOS.comida, boton: 'Guardar', alGuardar: (n) => acciones.nombrarLaComida(l, n) }),
              sumarComida: () => nombrar({ titulo: 'Una comida más', bajada: 'Queda al final del día.', valor: '', maximo: LARGOS.comida, boton: 'Sumarla', sugerencias: nombresParaSumar(b.estructura[i]), alGuardar: (n) => acciones.sumarUnaComida(i, n) }),
              sumarOpcion: (en) => setVentana({ tipo: 'sumar', en }),
              susAlimentos: (l) => void abrirElPlato(l),
            }}
          />
        </>
      ) : null}
      <p className="visualmente-oculto" role="status">
        {acciones.dicho}
      </p>
      {suyo.abierta ? <VentanaDeLoQueContesto suyo={suyo} nombre={nombre} /> : null}
      {ventana?.tipo === 'nombre' ? <VentanaDelNombre que={ventana.que} alCerrar={() => setVentana(null)} /> : null}
      {ventana?.tipo === 'llevar' && llevada ? (
        <VentanaDeLlevar estructura={b.estructura} desde={ventana.desde} nombre={nombreDeLaOpcion(llevada, ventana.desde.k)} alLlevar={(l, como) => acciones.llevarLaOpcion(ventana.desde, { ...l, k: Number.MAX_SAFE_INTEGER }, como === 'copiar')} alCerrar={() => setVentana(null)} />
      ) : null}
      {ventana?.tipo === 'sumar' ? (
        <VentanaDeSumarOpcion
          token={token}
          sesionPerdida={sesionPerdida}
          comida={nombreDeLaComida(laComida(b.estructura, ventana.en) ?? { label: '' }, ventana.en.j)}
          yaEstan={new Set((laComida(b.estructura, ventana.en)?.options ?? []).flatMap((o) => (o.recipeVersionId ? [o.recipeVersionId] : [])))}
          recetas={{
            deBe: recetario.tipo === 'lista' ? recetario.valor.recetas : [],
            tuyas: tuyas.tipo === 'lista' ? tuyas.valor.recetas : [],
            leyendo: recetario.tipo === 'cargando' || tuyas.tipo === 'cargando',
            falta: recetario.tipo === 'falla' ? recetario.motivo : tuyas.tipo === 'falla' ? tuyas.motivo : null,
            releer: () => {
              if (recetario.tipo === 'falla') lasDeBe.releer();
              if (tuyas.tipo === 'falla') lasTuyas.releer();
            },
          }}
          fotoDe={(id) => fotos.get(id) ?? null}
          cuidar={cuidar}
          alSumarReceta={(r) => sumarReceta(ventana.en, r)}
          alArmar={(n) => acciones.sumarUnaOpcion(ventana.en, n.trim(), (l) => void abrirElPlato(l))}
          alCerrar={() => setVentana(null)}
        />
      ) : null}
      {ventana?.tipo === 'alimentos' ? (
        <VentanaDeLosAlimentos
          token={token}
          sesionPerdida={sesionPerdida}
          comida={nombreDeLaComida(laComida(b.estructura, ventana.lugar) ?? { label: '' }, ventana.lugar.j)}
          opcion={ventana.opcion}
          deReceta={!!ventana.opcion.recipeVersionId}
          nombres={b.citado.nombres}
          delCatalogo={alimentos.delCatalogo}
          cuidar={cuidar}
          alGuardar={(cambio, nombres) => {
            const l = dondeQuedo(b.ver(), ventana.lugar, ventana.opcion);
            const ahora = l && laOpcion(b.ver(), l);
            if (!l || !ahora) return 'ya-no-esta';
            // Lo trajo otra pestaña con esta ventana abierta: guardar encima borraría ese cambio sin decirlo.
            if (!esElMismoPlato({ ...ahora, items: b.susAlimentos(ahora) ?? ahora.items }, ventana.opcion)) return 'cambio';
            b.citar({ nombres });
            acciones.cambiarElPlato(l, cambio);
            return 'listo';
          }}
          alCerrar={() => setVentana(null)}
        />
      ) : null}
      {ventana?.tipo === 'activar' ? (
        <VentanaDeActivar
          token={token}
          sesionPerdida={sesionPerdida}
          personaId={personaId}
          nombre={nombre}
          numero={numero}
          vigente={vigente}
          borrador={b}
          suyo={suyo}
          delCatalogo={alimentos.delCatalogo}
          ir={(p) => {
            setVentana(null);
            if (p.dia !== null) irAlDia(p.dia);
            if (p.opcion) void abrirElPlato(p.opcion);
          }}
          alCerrar={() => setVentana(null)}
        />
      ) : null}
      {ventana?.tipo === 'descartar' ? <VentanaDeDescartar token={token} sesionPerdida={sesionPerdida} borrador={b} numero={numero} vigente={vigente} persona={nombre} paraEmpezar={ventana.paraEmpezar} alDescartar={alDescartar} alCerrar={() => setVentana(null)} /> : null}
    </MarcoDeLaMesa>
  );
}
