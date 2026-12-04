/**
 * Las barritas del día en Nutrición → Hoy (crítica de Dirección a la 0.36, 2026-12-04; la cuenta, en
 * `barritas-del-dia.ts`): un renglón fino, arriba de las comidas, con un ícono, «442 / 1.950» y una barra de 4 dp por
 * macro. Lo indicado sale de la misma lectura que «Plan» y la tarjeta de Inicio (API-NUT-14, la misma clave): no suma
 * pedidos. Sin objetivo (la lectura no llegó o no hay plan), las cifras sin barra.
 */
import { numero, type Nutrientes, type RegistroDeComida, type Resultado } from '@be/domain';
import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import { barritasDelDia, type BarritaDelDia } from '../barritas-del-dia';
import { useDiaDeLaApi } from '../dia-de-la-api';
import { ICONO_DEL_NUTRIENTE } from '../franja-de-macros';
import { Icono } from '../icono';
import { useLecturaRecordada, useSeleccionRecordada } from '../lecturas';
import { estilosPorTema } from '../ui';

const NOMBRE: Readonly<Record<BarritaDelDia['nutriente'], string>> = { energyKcal: 'Energía', proteinG: 'Proteínas', carbohydrateG: 'Carbohidratos', fatG: 'Grasas' };
const UNIDAD: Readonly<Record<BarritaDelDia['nutriente'], string>> = { energyKcal: 'kcal', proteinG: 'g', carbohydrateG: 'g', fatG: 'g' };

export const TEXTOS_DE_LAS_BARRITAS = {
  rotulo: 'Lo elegido hoy · estimación del plan',
  sinCalcular: (n: number) => (n === 1 ? '1 comida sin calcular' : `${n} comidas sin calcular`),
  paraLeer: (partes: readonly string[], sinCalcular: string | null) =>
    `Lo elegido hoy, estimado con las porciones del plan: ${partes.join('; ')}.${sinCalcular ? ` ${sinCalcular}.` : ''}`,
} as const;

const cifra = (v: number | null) => (v === null ? '—' : numero(Math.round(v), 0));

function enPalabras(b: BarritaDelDia): string {
  const base = `${NOMBRE[b.nutriente]} ${b.elegido === null ? 'sin dato' : `${cifra(b.elegido)} ${UNIDAD[b.nutriente]}`}${b.objetivo !== null ? ` de ${cifra(b.objetivo)} indicados` : ''}`;
  return b.vistaPrevia !== null ? `${base}; con la opción a la vista, ${cifra((b.elegido ?? 0) + b.vistaPrevia)}` : base;
}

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
  const sinCalcular = d.sinCalcular > 0 ? TEXTOS_DE_LAS_BARRITAS.sinCalcular(d.sinCalcular) : null;
  return (
    <View style={estilos.caja} accessible accessibilityLabel={TEXTOS_DE_LAS_BARRITAS.paraLeer(d.barritas.map(enPalabras), sinCalcular)}>
      <Text style={estilos.rotulo} importantForAccessibility="no">
        {sinCalcular ? `${TEXTOS_DE_LAS_BARRITAS.rotulo} · ${sinCalcular}` : TEXTOS_DE_LAS_BARRITAS.rotulo}
      </Text>
      <View style={estilos.fila} importantForAccessibility="no-hide-descendants">
        {d.barritas.map((b) => (
          <View key={b.nutriente} style={estilos.columna}>
            <View style={estilos.cifras}>
              <Icono nombre={ICONO_DEL_NUTRIENTE[b.nutriente]} tamano={15} tono="acento" />
              <Text style={estilos.texto} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                <Text style={estilos.elegido}>{cifra(b.elegido)}</Text>
                {b.objetivo !== null ? <Text style={estilos.objetivo}>{` / ${cifra(b.objetivo)}`}</Text> : null}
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
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  caja: { marginBottom: 10, gap: 4 },
  rotulo: { fontSize: 12, lineHeight: 16, color: COLOR.tenue },
  fila: { flexDirection: 'row', gap: 10 },
  columna: { flex: 1, gap: 4, minWidth: 0 },
  cifras: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  texto: { flexShrink: 1, fontVariant: ['tabular-nums'] },
  elegido: { fontSize: 13, fontWeight: '800', color: COLOR.texto },
  objetivo: { fontSize: 12, color: COLOR.tenue },
  pista: { height: 4, borderRadius: 2, backgroundColor: COLOR.borde, overflow: 'hidden' },
  previa: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2, backgroundColor: COLOR.acento, opacity: 0.35 },
  relleno: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2, backgroundColor: COLOR.acento },
}));
