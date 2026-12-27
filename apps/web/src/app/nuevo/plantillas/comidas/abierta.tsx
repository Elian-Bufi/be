'use client';

/**
 * Una plantilla de comidas abierta: cuánto da un día con ella, elija lo que elija; el día que se arma eligiendo una opción de
 * cada comida, con sus alimentos; y cómo queda al lado de lo que alguien come hoy.
 * - **Lo que se mira va en la dirección** (`&dia=…&ver=…`): recargar o mandarse el enlace lo conserva. Lo que se elige de
 *   cada comida es para mirar, no se guarda.
 * - **Sin cantidades no hay calorías,** y se dice: igual se ven las comidas, sus opciones y sus alimentos.
 */
import { iconoDelAlimento, type PlantillaNutricional } from '@be/domain';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { cambiarLaDireccion } from '../../../../lib/direccion';
import { useALaVista } from '../../../../lib/medios';
import { useComidasAbiertas, useLosAlimentos } from '../../datos/comidas';
import { useFavoritas } from '../../datos/favoritas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Aviso, useAviso } from '../../piezas/aviso';
import { Falla } from '../../piezas/falla';
import { BotonDeFavorita } from '../../piezas/favorita';
import { elDia } from '../../piezas/fecha';
import { sinAbrirConElPunto } from '../../piezas/nombre-largo';
import { Segmento } from '../../piezas/segmento';
import { NoSeAbrio, Volver } from '../../piezas/volver';
import { hrefDeUnaDeComidas, RUTA_DE_COMIDAS } from '../rutas';
import { AccionesDeUnaDeComidas } from './acciones';
import { useFotosDeLosPlatos } from './fotos';
import { DibujoDelDia, OpcionesDelDia } from './instrumentos';
import { LadoALadoDeComidas } from './lado-a-lado';
import {
  alimentosDe,
  diaDeLaTapa,
  diaEnPalabras,
  enCombinaciones,
  enComidas,
  leerPlantillaDeComidas,
  loElegido,
  loQueDaElDia,
  nutrientesDe,
  opcionElegida,
  porQueNoSuma,
  queFaltaParaSumar,
  QUE_SE_MIRA,
  queSeMira,
  totalDicho,
  type AlimentoLeido,
  type DiaLeido,
  type Elegidas,
  type PorQueNoSuma,
  type QueSeMira,
} from './lectura';
import { volverALasComidas } from './lista';

export function ComidasAbiertas({ templateId, token, identidadId, sesionPerdida, parametros }: { templateId: string; token: string; identidadId: string; sesionPerdida: SesionPerdida; parametros: ReadonlyURLSearchParams }) {
  const { lectura, releer } = useComidasAbiertas(token, templateId, sesionPerdida);
  const plantilla = lectura.tipo === 'lista' ? lectura.valor : null;
  const alimentos = useLosAlimentos(token, useMemo(() => (plantilla ? alimentosDe(plantilla) : []), [plantilla]), sesionPerdida);
  const leida = useMemo(() => (plantilla ? leerPlantillaDeComidas(plantilla, alimentos.delCatalogo) : null), [plantilla, alimentos]);
  const { favoritas, alternar } = useFavoritas(identidadId);
  const { aviso, avisar, cerrar } = useAviso(RUTA_DE_COMIDAS);
  const [error, setError] = useState<string | null>(null);
  if (lectura.tipo === 'falla') return <NoSeAbrio href={volverALasComidas()} texto={textoDelPorQue(lectura.motivo, 'esa plantilla')} reintentar={lectura.motivo === 'NO_ESTA' || lectura.motivo === 'SIN_AREA' ? null : releer} />;
  if (!plantilla || !leida) return <Espera />;

  const clave = `c:${templateId}`;
  const conComidas = leida.dias.filter((d) => d.comidas.length > 0);
  const dia = conComidas.find((d) => d.clave === parametros.get('dia')) ?? diaDeLaTapa(leida);
  const mira = queSeMira(parametros.get('ver'));
  const mirar = (d: string, q: QueSeMira) => cambiarLaDireccion(`${hrefDeUnaDeComidas(templateId)}${conComidas.length > 1 ? `&dia=${d}` : ''}${q === 'kcal' ? '' : `&ver=${q}`}`);
  return (
    <>
      <Aviso aviso={aviso} alCerrar={cerrar} />
      <header className="be-abierta">
        <Volver href={volverALasComidas()} />
        <div className="be-abierta__nombre">
          <h1>{sinAbrirConElPunto(leida.nombre)}</h1>
          <p className="be-nota">{datosDe(plantilla, dia, conComidas.length).join(' · ')}</p>
        </div>
        <div className="be-abierta__acciones">
          <BotonDeFavorita nombre={leida.nombre} favorita={favoritas.has(clave)} alAlternar={() => alternar(clave)} />
          <AccionesDeUnaDeComidas token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} plantilla={plantilla} leida={leida} pagina={{ avisar, fallar: setError }} />
        </div>
        {leida.descripcion ? <p className="be-abierta__descripcion">{leida.descripcion}</p> : null}
      </header>
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      {alimentos.estado === 'falla' ? <Falla texto={textoDelPorQue(alimentos.motivo ?? 'OTRO', 'lo que trae cada alimento')} reintentar={alimentos.releer} /> : null}
      {!dia || dia.comidas.length === 0 ? (
        <p className="be-vacio">Todavía no tiene comidas.</p>
      ) : (
        <>
          <ElDia token={token} sesionPerdida={sesionPerdida} dia={dia} dias={conComidas} mira={mira} alCambiarDeDia={(d) => mirar(d, mira)} alMirar={(q) => mirar(dia.clave, q)} seLeyo={alimentos.estado !== 'cargando'} />
          <AlLadoDeHoy token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} plantilla={plantilla} clave={clave} mira={mira} alMirar={(q) => mirar(dia.clave, q)} />
        </>
      )}
    </>
  );
}

/** «Tuya · versión 1 · 4 comidas · 54 combinaciones por día · guardada desde un plan el 12 de nov». */
function datosDe(p: PlantillaNutricional, dia: DiaLeido | null, dias: number): string[] {
  const [creada, cambiada] = [elDia(p.createdAt), elDia(p.updatedAt)];
  return [
    p.state === 'ARCHIVED' ? 'Tuya, retirada' : 'Tuya',
    `versión ${p.versionNumber}`,
    enComidas(p.mealCount),
    ...(dia && dias === 1 && dia.combinaciones > 0 ? [`${enCombinaciones(dia.combinaciones)} por día`] : []),
    ...(p.copiedQuantities ? [] : ['sin cantidades']),
    p.origin ? `guardada desde un plan el ${creada}` : `creada el ${creada}`,
    ...(cambiada === creada ? [] : [`actualizada el ${cambiada}`]),
  ];
}

// ─── El día ───────────────────────────────────────────────────────────────────────────────────

function ElDia({ token, sesionPerdida, dia, dias, mira, alCambiarDeDia, alMirar, seLeyo }: { token: string; sesionPerdida: SesionPerdida; dia: DiaLeido; dias: readonly DiaLeido[]; mira: QueSeMira; alCambiarDeDia: (clave: string) => void; alMirar: (q: QueSeMira) => void; seLeyo: boolean }) {
  const [elegidas, setElegidas] = useState<Elegidas>({});
  // Puede faltar un solo nutriente: se dice al mirarlo, y los demás se ven igual.
  const falta = nutrientesDe(mira).reduce<PorQueNoSuma | null>((f, n) => f ?? porQueNoSuma(dia, n), null);
  const sinUnDato = falta?.tipo === 'falta' ? falta : null;
  const elegido = useMemo(() => loElegido(dia, elegidas), [dia, elegidas]);
  const foto = useFotosDeLosPlatos(
    token,
    sesionPerdida,
    useMemo(() => [dia], [dia]),
  );
  return (
    <section aria-label={`Un día con esta plantilla${dias.length > 1 ? `: ${dia.nombre}` : ''}`}>
      {dias.length > 1 ? (
        <div className="be-abierta__que-se-mira">
          <Segmento etiqueta="Qué día" valor={dia.clave} opciones={dias.map((d) => ({ valor: d.clave, texto: d.nombre }))} alElegir={alCambiarDeDia} />
        </div>
      ) : null}
      {!falta || sinUnDato ? (
        <div className="be-abierta__que-se-mira be-que-da">
          {sinUnDato ? <NoSuma falta={sinUnDato} /> : <Frase dia={dia} mira={mira} />}
          <Segmento etiqueta="Qué se mira" valor={mira} opciones={QUE_SE_MIRA} alElegir={alMirar} />
        </div>
      ) : null}
      {falta?.tipo === 'sin-cantidades' ? <NoSuma falta={falta} conRecetas={dia.comidas.some((c) => c.opciones.some((o) => o.receta !== null))} /> : null}
      {falta?.tipo === 'leyendo' && !seLeyo ? <EsperaDelDia /> : null}
      {falta ? null : (
        <>
          <DibujoDelDia dia={dia} mira={mira} elegidas={elegidas} />
          <p className="visualmente-oculto">{diaEnPalabras(dia)}</p>
        </>
      )}
      <OpcionesDelDia dia={dia} mira={mira} elegidas={elegidas} foto={foto} alElegir={(comida, opcion) => setElegidas((e) => ({ ...e, [comida]: opcion }))} />
      {elegido.total.energyKcal === null ? null : (
        <p className="be-nota be-lo-elegido">
          {/* Se vuelve a leer cuando cambia lo elegido; la explicación, no. */}
          <span role="status">Con lo elegido: {totalDicho(elegido.total)}.</span>
          {falta ? null : ` ${mira === 'macros' ? 'Al' : 'La línea punteada es el promedio; al'} usarla con alguien se compara con su objetivo.`}
        </p>
      )}
      <QueLleva dia={dia} elegidas={elegidas} />
    </section>
  );
}

/** «Elija lo que elija, el día da entre 1.711 y 1.744 kcal.» Con los tres macronutrientes, en promedio. */
function Frase({ dia, mira }: { dia: DiaLeido; mira: QueSeMira }) {
  const { antes, cuanto, despues } = loQueDaElDia(dia, mira);
  return (
    <p className="be-frase">
      {antes} <strong>{cuanto}</strong>
      {despues}
    </p>
  );
}

function NoSuma({ falta, conRecetas = false }: { falta: Exclude<PorQueNoSuma, { tipo: 'leyendo' }>; conRecetas?: boolean }) {
  return (
    <div className="be-aparte be-no-suma">
      {falta.tipo === 'sin-cantidades' ? (
        <p>
          <strong>Se guardó sin cantidades.</strong> Las ponés al usarla con alguien, y ahí aparecen las calorías y los macros{conRecetas ? ' del día. Las recetas ya van con su porción' : ''}.
        </p>
      ) : (
        <p>
          <strong>No se puede sumar el día.</strong> {queFaltaParaSumar(falta.rango.faltan)}
        </p>
      )}
    </div>
  );
}

/** Los alimentos de lo que se eligió, comida por comida. */
function QueLleva({ dia, elegidas }: { dia: DiaLeido; elegidas: Elegidas }) {
  const comidas = dia.comidas.flatMap((c) => {
    const opcion = opcionElegida(c, elegidas);
    return opcion ? [{ comida: c, opcion }] : [];
  });
  // Si no se guardó ninguna cantidad ya está dicho arriba: repetirlo en cada alimento no agrega nada.
  const conCantidades = comidas.some(({ opcion }) => opcion.alimentos.some((a) => a.cantidad !== null));
  return (
    <section className="be-seccion" aria-labelledby="titulo-de-lo-que-lleva">
      <h2 id="titulo-de-lo-que-lleva">Qué lleva cada plato</h2>
      <p className="be-nota">De los que elegiste arriba.</p>
      <div className="be-comidas be-comidas--alimentos">
        {comidas.map(({ comida, opcion }) => (
          <section key={comida.clave} aria-label={`${comida.nombre}: ${opcion.nombre}`}>
            <h3>
              <small>{comida.nombre}</small>
              {opcion.nombre}
            </h3>
            {opcion.receta && opcion.receta.nombre !== opcion.nombre ? <p className="be-nota">Es la receta «{opcion.receta.nombre}».</p> : null}
            {opcion.alimentos.length === 0 ? <p className="be-nota">Todavía sin alimentos.</p> : null}
            <ul>
              {opcion.alimentos.map((a) => (
                <Alimento key={a.clave} alimento={a} siFalta={conCantidades ? 'sin cantidad' : null} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}

const DICE_EL_AVISO: Readonly<Record<NonNullable<AlimentoLeido['aviso']>, string>> = {
  'ya-no-esta': 'Ya no está en tu catálogo: cambialo al usarla.',
  retirado: 'Se retiró del catálogo.',
};
/** Un renglón de la lista de alimentos de un plato. Donde hay lugar, con el dibujo de su grupo. */
export function Alimento({ alimento: a, siFalta, conDibujo = false }: { alimento: AlimentoLeido; siFalta: string | null; conDibujo?: boolean }) {
  const cantidad = a.cantidad ?? siFalta;
  return (
    <li>
      {conDibujo ? (
        <span className="be-plato__dibujo" aria-hidden="true">
          <Icono nombre={iconoDelAlimento(a.grupo)} tamano={18} />
        </span>
      ) : null}
      <span>{a.nombre}</span>
      {cantidad ? <b>{cantidad}</b> : null}
      {a.preparacion || a.nota ? <small>{[a.preparacion, a.nota].filter(Boolean).join(' · ')}</small> : null}
      {a.aviso ? <small className="be-alimento__aviso">{DICE_EL_AVISO[a.aviso]}</small> : null}
    </li>
  );
}

// ─── Al lado de lo que come hoy ───────────────────────────────────────────────────────────────

function AlLadoDeHoy({ plantilla, clave, ...resto }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; plantilla: PlantillaNutricional; clave: string; mira: QueSeMira; alMirar: (q: QueSeMira) => void }) {
  const { ref, aLaVista } = useALaVista<HTMLDivElement>(true);
  const [persona, setPersona] = useState<string | null>(null);
  const hay = useMemo(() => ({ tuyas: [plantilla] }), [plantilla]);
  return (
    <div ref={ref}>
      <LadoALadoDeComidas {...resto} hay={hay} a={persona} b={clave} fijo="b" soloPersonas alElegir={(_, elegida) => setPersona(elegida)} titulo="Al lado de lo que come hoy" bajada="Con la misma escala, antes de usarla: cuánto da cada una y cuál queda más cerca de su objetivo." haceFalta={aLaVista} />
    </div>
  );
}

// ─── Mientras se lee ──────────────────────────────────────────────────────────────────────────

function EsperaDelDia() {
  return (
    <div className="be-dia be-dia--espera" role="status">
      <span className="visualmente-oculto">Leyendo lo que trae cada alimento…</span>
      <i className="be-espera" aria-hidden="true" />
    </div>
  );
}

function Espera() {
  return (
    <div role="status" aria-busy="true">
      <span className="visualmente-oculto">Leyendo la plantilla…</span>
      <header className="be-abierta">
        <Volver href={volverALasComidas()} />
        <span className="be-espera be-abierta__nombre-que-viene" aria-hidden="true" />
      </header>
      <div className="be-dia be-dia--espera" aria-hidden="true">
        <i className="be-espera" />
      </div>
    </div>
  );
}
