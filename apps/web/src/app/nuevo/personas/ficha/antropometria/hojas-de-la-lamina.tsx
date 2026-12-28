'use client';

/**
 * Las tres hojas de la lámina, armadas con lo que se eligió: qué se dibuja en cada una, qué puede llevar y qué hay que avisar. El dibujo
 * es el de siempre (`lamina-dibujo.tsx`): acá se lee, se saca lo quitado y se le pasa lo mismo que en la versión anterior.
 * - **De una toma:** sus perímetros y diámetros, sus pliegues con las sumas, y todo lo que se calculó con ella.
 * - **De varias:** cada sitio con su valor en cada una y cuánto cambió; en la tercera, el peso, la cintura y cada cálculo en el tiempo.
 * - **Lo que no se leyó no es un cero:** hasta que estén los cálculos, la hoja de pliegues se ve y no se descarga.
 */
import {
  componerMedicion,
  componerSerie,
  corridasSinEfecto,
  COPY_ANTROPOMETRIA,
  COPY_EVOLUCION,
  encuadreEnSerie,
  ETIQUETA_DEL_ENCUADRE,
  FAMILIA_DE_LA_HOJA,
  FRANJA_DE_LA_SERIE,
  nombreDeMetrica,
  resultadosDeLaToma,
  ROTULO_EN_LA_LAMINA,
  SERIES_EN_EVOLUCION,
  seriesDeEvolucion,
  sumasDelPieDePliegues,
  valoresDeLaToma,
  type SexoDeLaLamina,
  type TemaDeLaLamina,
} from '@be/domain';
import { useCallback, type ReactNode } from 'react';
import { dia, fecha as fechaYHora } from '../../../../../lib/formato';
import { HojaConNota, HojaDeConclusiones, HojaDeEvolucion, HojaDeMedicion, HojaDeSerie, type DatosDelEncabezado } from '../../../../pro/advisees/anthropometry/lamina-dibujo';
import { useLasTomas, useLosCalculos } from '../../../datos/antropometria';
import { useLosMetodos } from '../../../datos/calculos';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { useAlVolver } from '../../../piezas/usar-al-volver';
import { useFicha } from '../usar-ficha';
import { lasFilas, lasPartes, lasPartesDeSeries, lasQueNoEntran, lasSecciones, lasSeries, nombreDeLaHoja, sinLasFilas, sinLasQuitadas, sinLugar, type Armando, type Hoja, type Parte } from './lamina';
import type { Toma } from './lectura';

const C = COPY_ANTROPOMETRIA;
const SEPARADOR = '\u00a0\u00a0·\u00a0\u00a0';
const mayusculas = (texto: string): string => texto.toLocaleUpperCase('es-AR');
/** El día de la toma, como va escrito en la lámina: «20 dic 2026». */
export const elDiaEscrito = (t: Pick<Toma, 'dia'>): string => dia(`${t.dia}T12:00:00`);

export interface Nota {
  readonly dice: string;
  readonly cuales?: readonly string[];
}
export interface HojaArmada {
  readonly estado: 'espera' | 'falla' | 'lista';
  readonly falla?: { readonly dice: string; readonly reintentar?: () => void };
  readonly dibujo: ReactNode;
  /** Lo que dice la imagen, para quien no la ve. */
  readonly descripcion: string;
  readonly partes: readonly Parte[];
  /** Las que van. */
  readonly puestas: ReadonlySet<string>;
  /** Cuántas entran, si no entran todas. */
  readonly hasta: number | null;
  readonly notas: readonly Nota[];
  /** Por qué todavía no se puede descargar. */
  readonly falta: string | null;
}
const NADA = { dibujo: null, descripcion: '', partes: [], puestas: new Set<string>(), hasta: null, notas: [], falta: null } as const;
const ESPERA: HojaArmada = { ...NADA, estado: 'espera' };
const NADA_ELEGIDO = 'Marcá al menos una cosa para que la hoja la muestre.';

export interface LoElegido {
  readonly quitadas: Readonly<Record<Hoja, ReadonlySet<string>>>;
  /** Las de «Evolución». `null`: sin elegir. */
  readonly series: readonly string[] | null;
}

export function useLasHojas({ tomas, armando: { encuadre, varias }, figura, tema, elegido: { quitadas, series: seriesElegidas } }: { tomas: readonly Toma[]; armando: Armando; figura: SexoDeLaLamina; tema: TemaDeLaLamina; elegido: LoElegido }) {
  const { token, sesionPerdida, id, nombre } = useFicha();
  const leidas = useLasTomas(token, tomas.map((t) => t.id), sesionPerdida);
  const calculos = useLosCalculos(token, id, sesionPerdida, true);
  const catalogo = useLosMetodos(token, sesionPerdida);
  const [releerLasTomas, releerLosCalculos] = [leidas.enSilencio, calculos.enSilencio];
  const releer = useCallback(() => {
    releerLasTomas();
    releerLosCalculos();
  }, [releerLasTomas, releerLosCalculos]);
  useAlVolver(releer);

  const [corridas, metodos] = [calculos.lectura.tipo === 'lista' ? calculos.lectura.valor : null, catalogo.lectura.tipo === 'lista' ? catalogo.lectura.valor : null];
  const sinCalculos = calculos.lectura.tipo === 'falla' ? calculos.lectura.motivo : catalogo.lectura.tipo === 'falla' ? catalogo.lectura.motivo : null;
  const reintentarLosCalculos = (): void => {
    calculos.releer();
    catalogo.releer();
  };
  const conCalculos = corridas && metodos ? { corridas, metodos } : null;
  const faltanCalculos: HojaArmada | null = conCalculos ? null : sinCalculos ? { ...NADA, estado: 'falla', falla: { dice: textoDelPorQue(sinCalculos, 'sus cálculos'), reintentar: reintentarLosCalculos } } : ESPERA;
  const incompletos: Nota[] = calculos.completos ? [] : [{ dice: C.laminaListaIncompleta }];
  const conFigura = `${C.figura.toLowerCase()} ${(figura === 'HOMBRE' ? C.figuraHombre : C.figuraMujer).toLowerCase()}`;
  const puestasDe = (partes: readonly Parte[], sin: ReadonlySet<string>): ReadonlySet<string> => new Set(partes.filter((p) => !p.claves.every((c) => sin.has(c))).map((p) => p.clave));
  /** Con todo quitado, el dibujo diría que no se midió nada: no es eso. */
  const vacia = (encabezado: DatosDelEncabezado, resto: Pick<HojaArmada, 'partes' | 'hasta' | 'notas'>): HojaArmada => ({
    ...resto,
    estado: 'lista',
    dibujo: <HojaConNota tema={tema} titulo="Nada elegido" texto={NADA_ELEGIDO} encabezado={encabezado} />,
    descripcion: `${C.laminaImagen}: ${NADA_ELEGIDO}`,
    puestas: new Set(),
    falta: NADA_ELEGIDO,
  });

  const deUnaToma = (hoja: Hoja, toma: Toma): HojaArmada => {
    const lectura = leidas.lecturaDe(toma.id);
    if (lectura.tipo === 'cargando') return ESPERA;
    if (lectura.tipo === 'falla') return { ...NADA, estado: 'falla', falla: { dice: textoDelPorQue(lectura.motivo, 'esa toma'), reintentar: lectura.motivo === 'NO_ESTA' ? undefined : leidas.reintentar } };
    const { porClave, repetidas } = valoresDeLaToma(lectura.valor.measurements);
    const [cuando, titulo, sin] = [elDiaEscrito(toma), nombreDeLaHoja(hoja, false), quitadas[hoja]];
    const encabezado = (etiqueta: string | null): DatosDelEncabezado => ({ titulo: mayusculas(titulo), linea: [nombre, C.pestana, cuando].filter(Boolean).map(mayusculas).join(SEPARADOR), fecha: cuando, nombre: nombre || null, etiqueta });
    const resultados = conCalculos ? resultadosDeLaToma(conCalculos.corridas, conCalculos.metodos, toma.id) : [];
    const deLaToma: Nota[] = [
      { dice: 'No va en ninguna de las tres', cuales: sinLugar(porClave) },
      { dice: C.laminaRepetidas, cuales: repetidas.map(nombreDeMetrica) },
    ];
    if (hoja === 'conclusiones') {
      if (!conCalculos) return faltanCalculos!;
      const todas = lasSecciones(porClave, resultados, fechaYHora);
      const partes = lasFilas(todas);
      const secciones = sinLasFilas(todas, sin);
      const sinEfecto = corridasSinEfecto(conCalculos.corridas, toma.id);
      const noEntran = lasQueNoEntran(secciones);
      const notas: Nota[] = [
        { dice: 'No entran en la hoja: quitá alguna para que entren', cuales: noEntran },
        ...(sinEfecto > 0 ? [{ dice: `${sinEfecto === 1 ? 'Un cálculo quedó' : `${sinEfecto} cálculos quedaron`} sin efecto, porque se rehicieron o se anuló una medida: no van en la lámina.` }] : []),
        ...incompletos,
        ...deLaToma,
      ];
      if (partes.length > 0 && secciones.length === 0) return vacia(encabezado(null), { partes, hasta: null, notas });
      return {
        estado: 'lista',
        dibujo: <HojaDeConclusiones tema={tema} secciones={secciones} sinResultados={resultados.length === 0} encabezado={encabezado(null)} />,
        descripcion: `${C.laminaImagen} «${titulo}»: ${C.tomaDel} ${cuando}; ${resultados.length} ${C.laminaResultadosEnLaImagen}. ${C.laminaDatosEnElDetalle}`,
        partes,
        puestas: puestasDe(partes, sin),
        hasta: null,
        notas,
        falta: null,
      };
    }
    const enElDibujo = hoja === 'pliegues' ? 'PLIEGUES' : 'CIRCUNFERENCIAS';
    const partes = lasPartes(hoja, encuadre, [porClave], false);
    const valores = sinLasQuitadas(porClave, sin);
    const comp = componerMedicion(figura, encuadre, FAMILIA_DE_LA_HOJA[enElDibujo], valores);
    const puestas = puestasDe(partes, sin);
    const notas: Nota[] = [
      { dice: C.laminaEnOtroEncuadre, cuales: comp.fueraDelEncuadre.map((c) => ROTULO_EN_LA_LAMINA[c]) },
      ...(hoja === 'pliegues' && sinCalculos ? [{ dice: 'No se pudieron leer sus cálculos: las sumas de pliegues de abajo no son las suyas.' }] : []),
      ...deLaToma,
    ];
    if (partes.length > 0 && puestas.size === 0) return vacia(encabezado(ETIQUETA_DEL_ENCUADRE[encuadre]), { partes, hasta: null, notas });
    return {
      estado: 'lista',
      dibujo: (
        <HojaDeMedicion
          tema={tema}
          comp={comp}
          hoja={enElDibujo}
          valores={valores}
          sumas={hoja === 'pliegues' ? sumasDelPieDePliegues(resultados).map((s) => ({ rotulo: s.rotulo, valor: s.resultado?.valor ?? null })) : []}
          encabezado={encabezado(ETIQUETA_DEL_ENCUADRE[encuadre])}
        />
      ),
      descripcion: `${C.laminaImagen} «${titulo}»: ${C.tomaDel} ${cuando}, ${conFigura}, ${C.laminaEncuadres[encuadre].toLowerCase()}; ${comp.sitios.length} ${C.laminaMedidasEnLaFigura}. ${C.laminaDatosEnElDetalle}`,
      partes,
      puestas,
      hasta: null,
      notas,
      // Sin los cálculos, abajo diría «Sin calcular» de algo que puede estar calculado.
      falta: hoja === 'pliegues' && !conCalculos ? (sinCalculos ? 'Sin sus cálculos no se puede descargar.' : 'Falta leer sus cálculos.') : null,
    };
  };

  const deVarias = (hoja: Hoja): HojaArmada => {
    const suyas = tomas.map((toma) => ({ toma, lectura: leidas.lecturaDe(toma.id) }));
    if (suyas.some((s) => s.lectura.tipo === 'cargando')) return ESPERA;
    const noEstan = suyas.filter((s) => s.lectura.tipo === 'falla' && s.lectura.motivo === 'NO_ESTA').length;
    if (suyas.filter((s) => s.lectura.tipo === 'falla').length > noEstan) return { ...NADA, estado: 'falla', falla: { dice: C.laminaTomaNoCargo, reintentar: leidas.reintentar } };
    const listas = suyas.flatMap(({ toma, lectura }) => (lectura.tipo === 'lista' ? [{ toma, evaluacionId: toma.id, valores: valoresDeLaToma(lectura.valor.measurements).porClave }] : []));
    const fechas = listas.map((l) => elDiaEscrito(l.toma));
    const [primera, ultima] = [fechas[0] ?? '', fechas[fechas.length - 1] ?? ''];
    const rango = fechas.length > 1 ? `${primera} → ${ultima}` : primera;
    const [titulo, sin] = [nombreDeLaHoja(hoja, true), quitadas[hoja]];
    const serie = mayusculas(C.laminaModos.SERIE);
    const encabezado = (etiqueta: string): DatosDelEncabezado => ({ titulo: mayusculas(titulo), linea: [nombre, C.laminaEvolucionAntropometrica, rango].filter(Boolean).map(mayusculas).join(SEPARADOR), fecha: rango, nombre: nombre || null, etiqueta });
    const avisos: Nota[] = noEstan > 0 ? [{ dice: COPY_EVOLUCION.evaluacionNoDisponible }] : [];
    if (listas.length === 0) {
      return { ...NADA, estado: 'lista', dibujo: <HojaConNota tema={tema} titulo={C.laminaElegiTomasTitulo} texto={C.laminaElegiTomas} encabezado={encabezado(serie)} />, descripcion: `${C.laminaImagen} «${titulo}»: ${C.laminaElegiTomas}`, notas: avisos, falta: C.laminaElegiTomas };
    }
    if (hoja === 'conclusiones') {
      if (!conCalculos) return faltanCalculos!;
      // El método va escrito abajo del nombre: entre paréntesis lo diría dos veces, y el nombre no entra.
  const todas = seriesDeEvolucion(listas, conCalculos.corridas, conCalculos.metodos).map((s) => (s.metodo ? { ...s, nombre: s.nombre.replace(/ \(.+\)$/, '') } : s));
      const series = lasSeries(todas, seriesElegidas);
      const partes = lasPartesDeSeries(todas);
      const resto = { partes, hasta: todas.length > SERIES_EN_EVOLUCION.maximo ? SERIES_EN_EVOLUCION.maximo : null, notas: [...incompletos, ...avisos] };
      if (todas.length > 0 && series.length === 0) return vacia(encabezado(serie), resto);
      return {
        ...resto,
        estado: 'lista',
        dibujo: <HojaDeEvolucion tema={tema} series={series} fechas={fechas} pie={`${listas.length} ${mayusculas(C.laminaTomas)}${SEPARADOR}T1 ${primera} → T${listas.length} ${ultima}`} encabezado={encabezado(serie)} />,
        descripcion: `${C.laminaImagen} «${titulo}»: ${listas.length} ${C.laminaTomas}, ${rango}; ${series.length} ${C.laminaSeriesEnLaImagen}. ${C.laminaDatosEnElDetalle}`,
        puestas: new Set(series.map((s) => s.clave)),
        falta: null,
      };
    }
    const [enElDibujo, enSerie] = [hoja === 'pliegues' ? ('PLIEGUES' as const) : ('CIRCUNFERENCIAS' as const), encuadreEnSerie(encuadre)];
    const partes = lasPartes(hoja, enSerie, listas.map((l) => l.valores), true);
    const valores = listas.map((l) => sinLasQuitadas(l.valores, sin));
    const comp = componerSerie(figura, enSerie, FAMILIA_DE_LA_HOJA[enElDibujo], valores);
    const franja = FRANJA_DE_LA_SERIE[enElDibujo].map((f) => ({ rotulo: f.rotulo, valores: valores.map((v) => v.get(f.clave) ?? null) })).filter((f) => f.valores.some((v) => v !== null));
    const puestas = puestasDe(partes, sin);
    const etiqueta = `${serie} · ${ETIQUETA_DEL_ENCUADRE[enSerie]}`;
    const notas: Nota[] = [{ dice: C.laminaEnOtroEncuadre, cuales: comp.fueraDelEncuadre.map((c) => ROTULO_EN_LA_LAMINA[c]) }, ...avisos];
    if (partes.length > 0 && puestas.size === 0) return vacia(encabezado(etiqueta), { partes, hasta: null, notas });
    return {
      estado: 'lista',
      dibujo: <HojaDeSerie tema={tema} comp={comp} fechas={fechas} franja={franja} encabezado={encabezado(etiqueta)} />,
      descripcion: `${C.laminaImagen} «${titulo}»: ${listas.length} ${C.laminaTomas}, ${rango}, ${conFigura}, ${C.laminaEncuadres[enSerie].toLowerCase()}; ${comp.tarjetas.length} ${C.laminaSeriesEnLaImagen}. ${C.laminaDatosEnElDetalle}`,
      partes,
      puestas,
      hasta: null,
      notas,
      falta: null,
    };
  };

  const deAntes = [...tomas.map((t) => leidas.lecturaDe(t.id)), calculos.lectura].some((l) => l.tipo === 'lista' && l.sinActualizar);
  return { armar: (hoja: Hoja): HojaArmada => (varias !== null ? deVarias(hoja) : deUnaToma(hoja, tomas[0]!)), deAntes, releer };
}
