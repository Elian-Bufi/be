/**
 * Las barritas del día (crítica de Dirección a la 0.36 y maqueta aprobada de Nutrición, 2026-12-04; la cuenta, en
 * `barritas-del-dia.ts`): un renglón fino con una columna por macro, cada una con su ícono, «1.020/1.950» y una pista de
 * 5 dp. Todo en el color del acento (respuesta 3 de la maqueta), sin porcentajes (respuesta 2).
 *
 * - En **Hoy** (`BarritasDelDia`), arriba de las comidas: lo indicado sale de la misma lectura que «Plan» y la tarjeta de
 *   Inicio (API-NUT-14, la misma clave), así que no suma pedidos. Lleva la leyenda y, si algo no suma, lo dice.
 * - En **Registros** (`VistaDeLasBarritas`), en la tarjeta de cada día, sin leyenda.
 * - TalkBack lee la caja entera, en palabras: «Energía: 1.020 de 1.950 kcal registradas hoy; con esta opción, 1.340».
 */
import { numero, type Nutrientes, type RegistroDeComida, type Resultado } from '@be/domain';
import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import { barritasDelDia, type BarritaDelDia, type BarritasDelDia as DatosDeLasBarritas, type RegistroQueNoSuma } from '../barritas-del-dia';
import { useDiaDeLaApi } from '../dia-de-la-api';
import { ICONO_DEL_NUTRIENTE } from '../franja-de-macros';
import { Icono } from '../icono';
import { useLecturaRecordada, useSeleccionRecordada } from '../lecturas';
import { estilosPorTema } from '../ui';

const NOMBRE: Readonly<Record<BarritaDelDia['nutriente'], string>> = { energyKcal: 'Energía', proteinG: 'Proteínas', carbohydrateG: 'Carbohidratos', fatG: 'Grasas' };

/** Lo que se lee y se ve de las barritas. `cuando` es «hoy» o «ese día». */
export const TEXTOS_DE_LAS_BARRITAS = {
  registradoHoy: 'Registrado hoy (kcal y g)',
  sumariaEstaOpcion: 'Sumaría esta opción',
  /** «Merienda» · «Merienda y Cena» · «Desayuno, Merienda y Cena». */
  lista: (nombres: readonly string[]) => (nombres.length <= 1 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`),
  sinConfirmar: (comidas: string | null, n: number) =>
    comidas ? `${comidas}: ${n === 1 ? 'suma' : 'suman'} cuando confirmes cuánto comiste.` : `${n === 1 ? '1 registro suma' : `${n} registros suman`} cuando confirmes cuánto comiste.`,
  sinCalcular: (comidas: string | null, n: number) =>
    comidas ? `${comidas}: ${n === 1 ? 'no suma' : 'no suman'}, a sus alimentos les falta el dato.` : `${n === 1 ? '1 registro no suma' : `${n} registros no suman`}: a sus alimentos les falta el dato.`,
  diferente: (comidas: string | null, n: number) =>
    comidas ? `${comidas}, algo diferente: ${n === 1 ? 'no suma' : 'no suman'}, sus macros quedan sin calcular.` : `${n === 1 ? '1 comida diferente no suma' : `${n} comidas diferentes no suman`}: sus macros quedan sin calcular.`,
  paraLeer: (b: BarritaDelDia, cuando: string): string => {
    const nombre = NOMBRE[b.nutriente];
    const kcal = b.nutriente === 'energyKcal';
    if (b.faltaDato) return `${nombre}: sin dato`;
    if (b.registrado === null) {
      // Sin nada que sume todavía, la vista previa también se dice: se ve en la barra (auditoría del 4/12).
      const previa = b.vistaPrevia !== null ? `; con esta opción, ${cifra(b.vistaPrevia)}` : '';
      return `${nombre}: sin registro que sume ${cuando}${b.objetivo !== null ? `, de ${cifra(b.objetivo)} ${kcal ? 'kcal' : 'g'} indicados` : ''}${previa}`;
    }
    const base = `${nombre}: ${cifra(b.registrado)}${b.objetivo !== null ? ` de ${cifra(b.objetivo)}` : ''} ${kcal ? `kcal registradas ${cuando}` : `g registrados ${cuando}`}`;
    return b.vistaPrevia !== null ? `${base}; con esta opción, ${cifra(b.registrado + b.vistaPrevia)}` : base;
  },
} as const;

const cifra = (v: number | null) => (v === null ? '—' : numero(Math.round(v), 0));

/** Lo que no suma, en frases: una por motivo, con las comidas nombradas si se saben. */
export function textosDeLoQueNoSuma(noSuman: readonly RegistroQueNoSuma[]): string[] {
  const frases: string[] = [];
  const TEXTO = { 'sin-confirmar': TEXTOS_DE_LAS_BARRITAS.sinConfirmar, 'sin-calcular': TEXTOS_DE_LAS_BARRITAS.sinCalcular, diferente: TEXTOS_DE_LAS_BARRITAS.diferente } as const;
  for (const motivo of ['sin-confirmar', 'sin-calcular', 'diferente'] as const) {
    const estos = noSuman.filter((r) => r.motivo === motivo);
    if (estos.length === 0) continue;
    const nombres = estos.every((r) => r.comida !== null) ? TEXTOS_DE_LAS_BARRITAS.lista([...new Set(estos.map((r) => r.comida!))]) : null;
    frases.push(TEXTO[motivo](nombres, estos.length));
  }
  return frases;
}

/** Las barritas de Hoy, con lo indicado de API-NUT-14 (la misma lectura y la misma clave que «Plan» e Inicio). */
export function BarritasDelDia({
  token,
  sesionPerdida,
  registros,
  vistaPrevia,
}: {
  token: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  registros: readonly RegistroDeComida[];
  vistaPrevia: Nutrientes | null;
}) {
  const [diaTipo] = useSeleccionRecordada<string | undefined>(token, 'hoy-nutricional:dia', undefined);
  const hoyDeLaApi = useDiaDeLaApi();
  const pedir = useCallback(() => api.hoyNutricional(token, diaTipo), [token, diaTipo]);
  const { r } = useLecturaRecordada(token, `hoy-nutricional:${hoyDeLaApi}:${diaTipo ?? ''}`, pedir, sesionPerdida);
  const objetivo = r?.ok ? (r.datos.data.activePlan?.objective ?? null) : null;
  const d = barritasDelDia(registros, vistaPrevia, objetivo);
  return <VistaDeLasBarritas d={d} cuando="hoy" leyenda conVistaPrevia={vistaPrevia !== null} />;
}

/** Las cuatro barritas de un día. Con `leyenda` (Hoy), los dos tonos y lo que no suma; sin ella (Registros), solo las barritas. */
export function VistaDeLasBarritas({ d, cuando, leyenda = false, conVistaPrevia = false }: { d: DatosDeLasBarritas; cuando: string; leyenda?: boolean; conVistaPrevia?: boolean }) {
  const noSuman = leyenda ? textosDeLoQueNoSuma(d.noSuman) : [];
  const conPrevia = conVistaPrevia && d.barritas.some((b) => b.vistaPrevia !== null && b.lleno !== null);
  return (
    <View style={estilos.caja}>
      <View style={estilos.fila} accessible accessibilityRole="summary" accessibilityLabel={`${d.barritas.map((b) => TEXTOS_DE_LAS_BARRITAS.paraLeer(b, cuando)).join('. ')}.`}>
        {d.barritas.map((b) => (
          <View key={b.nutriente} style={[estilos.columna, b.nutriente === 'energyKcal' && estilos.columnaAncha]} importantForAccessibility="no-hide-descendants">
            <View style={estilos.cifras}>
              <Icono nombre={ICONO_DEL_NUTRIENTE[b.nutriente]} tamano={15} tono="acento" />
              <Text style={estilos.texto} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                <Text style={estilos.registrado}>{cifra(b.registrado)}</Text>
                {b.objetivo !== null ? <Text style={estilos.objetivo}>{`/${cifra(b.objetivo)}`}</Text> : null}
              </Text>
            </View>
            {b.lleno !== null && b.llenoConVistaPrevia !== null ? (
              <View style={estilos.pista}>
                <View style={[estilos.previa, { width: `${b.llenoConVistaPrevia * 100}%` }]} />
                <View style={[estilos.relleno, { width: `${b.lleno * 100}%` }]} />
              </View>
            ) : null}
          </View>
        ))}
      </View>
      {leyenda ? (
        <View style={estilos.leyenda} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <View style={estilos.itemDeLeyenda}>
            <View style={estilos.muestra} />
            <Text style={estilos.textoDeLeyenda}>{TEXTOS_DE_LAS_BARRITAS.registradoHoy}</Text>
          </View>
          {conPrevia ? (
            <View style={estilos.itemDeLeyenda}>
              <View style={[estilos.muestra, estilos.muestraPrevia]} />
              <Text style={estilos.textoDeLeyenda}>{TEXTOS_DE_LAS_BARRITAS.sumariaEstaOpcion}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {noSuman.map((t) => (
        <View key={t} style={estilos.noSuma} accessible accessibilityLabel={t}>
          <Icono nombre="info" tamano={15} tono="acento" />
          <Text style={estilos.textoNoSuma}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  caja: { marginBottom: 10, gap: 6 },
  fila: { flexDirection: 'row', gap: 10 },
  columna: { flex: 1, gap: 4, minWidth: 0 },
  // La energía lleva cuatro cifras de cada lado: un poco más de lugar (1,3 contra 1 en la maqueta).
  columnaAncha: { flex: 1.3 },
  cifras: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  texto: { flexShrink: 1, fontVariant: ['tabular-nums'] },
  registrado: { fontSize: 13.5, fontWeight: '700', color: COLOR.texto },
  objetivo: { fontSize: 12, color: COLOR.tenue },
  pista: { height: 5, borderRadius: 3, backgroundColor: COLOR.borde, overflow: 'hidden' },
  previa: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, backgroundColor: COLOR.acento, opacity: 0.35 },
  relleno: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, backgroundColor: COLOR.acento },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 },
  itemDeLeyenda: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  muestra: { width: 12, height: 5, borderRadius: 2, backgroundColor: COLOR.acento },
  muestraPrevia: { opacity: 0.35 },
  textoDeLeyenda: { fontSize: 11.5, lineHeight: 16, color: COLOR.tenue },
  noSuma: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  textoNoSuma: { flex: 1, fontSize: 12.5, lineHeight: 17, color: COLOR.tenue },
}));
