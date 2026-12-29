/**
 * Las calorías y los tres macronutrientes, como los escribe la versión nueva: donde hay kcal, se ven los macros (Dirección,
 * 2026-12-22). El número y su letra, cada uno con su color; el lector de pantalla los dice por su nombre.
 *
 * Un dato que falta va como «—» y se lee «sin dato»: nunca es un cero.
 */
import { numero, type Nutrientes } from '@be/domain';
import { View } from 'react-native';
import { celdasDeLaFranja } from '../franja-de-macros';
import { ESPACIO, estilosPorTema, type PaletaNueva } from './tema';
import { Texto } from './texto';

export const MACROS = ['proteinG', 'carbohydrateG', 'fatG'] as const;
export type Macro = (typeof MACROS)[number];
export const NOMBRE_DEL_MACRO: Readonly<Record<Macro, string>> = { proteinG: 'Proteínas', carbohydrateG: 'Carbohidratos', fatG: 'Grasas' };
export const LETRA_DEL_MACRO: Readonly<Record<Macro, string>> = { proteinG: 'P', carbohydrateG: 'C', fatG: 'G' };
/** El color con que se escribe el número. En Claro es más hondo que el de la barra: con letra chica tiene que leerse. */
export const TEXTO_DEL_MACRO: Readonly<Record<Macro, keyof PaletaNueva>> = { proteinG: 'macroTexto1', carbohydrateG: 'macroTexto2', fatG: 'macroTexto3' };
/** El color de la barra, el punto o la línea del mismo dato. */
export const RELLENO_DEL_MACRO: Readonly<Record<Macro, keyof PaletaNueva>> = { proteinG: 'macro1', carbohydrateG: 'macro2', fatG: 'macro3' };

export const kcalDe = (n: Nutrientes | null | undefined): number | null => {
  const v = n?.energyKcal?.value;
  return v === null || v === undefined ? null : Number(v);
};
export const enKcal = (v: number): string => numero(Math.round(v), 0);

/** Los tres macros en una línea. Con `juntos` no se separan: si no entran al lado de las calorías, bajan los tres. */
export function LosMacros({ valores, juntos = false }: { readonly valores: Readonly<Record<Macro, string | null>>; readonly juntos?: boolean }) {
  return (
    <View style={[estilos.fila, juntos && estilos.juntos]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {MACROS.map((m) => (
        <Texto key={m} clase="dato" color={TEXTO_DEL_MACRO[m]} maxFontSizeMultiplier={juntos ? 1.4 : undefined}>
          {`${valores[m] ?? '—'} ${LETRA_DEL_MACRO[m]}`}
        </Texto>
      ))}
    </View>
  );
}

/** Los tres macros de unos nutrientes, listos para `LosMacros`. */
export function macrosEscritos(nutrientes: Nutrientes): Readonly<Record<Macro, string | null>> {
  const celdas = celdasDeLaFranja(nutrientes);
  const valorDe = (m: Macro): string | null => celdas.find((c) => c.nutriente === m)?.valor ?? null;
  return { proteinG: valorDe('proteinG'), carbohydrateG: valorDe('carbohydrateG'), fatG: valorDe('fatG') };
}

/** «451 kilocalorías, Proteínas: 30 gramos…», para el lector de pantalla. */
export function aporteParaLeer(nutrientes: Nutrientes): string {
  const kcal = kcalDe(nutrientes);
  return [kcal === null ? 'Calorías: sin dato' : `${enKcal(kcal)} kilocalorías`, ...celdasDeLaFranja(nutrientes).filter((c) => c.nutriente !== 'energyKcal').map((c) => c.paraLeer)].join(', ');
}

/** Las calorías con sus tres macros al lado. Con `grande`, la cifra es la de la pantalla. */
export function Aporte({ nutrientes, grande = false }: { readonly nutrientes: Nutrientes; readonly grande?: boolean }) {
  const kcal = kcalDe(nutrientes);
  return (
    <View accessible accessibilityLabel={aporteParaLeer(nutrientes)} style={[estilos.fila, grande && estilos.repartida]}>
      <Texto clase={grande ? 'cifraGrande' : 'cifra'} importantForAccessibility="no" accessibilityElementsHidden>
        {kcal === null ? '—' : enKcal(kcal)}
        <Texto clase="nota" color="tenue">
          {' kcal'}
        </Texto>
      </Texto>
      <LosMacros juntos valores={macrosEscritos(nutrientes)} />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: ESPACIO.medio },
  juntos: { flexWrap: 'nowrap', flexShrink: 0 },
  repartida: { justifyContent: 'space-between' },
}));
