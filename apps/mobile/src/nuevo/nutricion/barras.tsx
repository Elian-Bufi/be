/**
 * Las cuatro barras del día: las calorías y los tres macros, con lo registrado, lo indicado y lo que sumaría la porción que
 * se está mirando. Las cuentas son las de siempre (`../../barritas-del-dia.ts`):
 * - **Lo registrado va lleno; lo que sumaría, en claro.** Mirar una opción no la registra.
 * - **Un dato que falta va como «—» y sin barra:** nunca es un cero.
 * - **Sin porcentaje ni juicio:** la barra se llena hasta lo indicado y ahí se queda; el número dice cuánto es.
 * - Lo indicado como parte de la energía no tiene gramos propios: ese macro va con su número y sin barra.
 */
import { numero } from '@be/domain';
import { View } from 'react-native';
import type { BarritasDelDia } from '../../barritas-del-dia';
import { TEXTOS_DE_LAS_BARRITAS, textosDeLoQueNoSuma } from '../../pantallas/barritas-del-dia';
import { NOMBRE_DEL_MACRO, RELLENO_DEL_MACRO, type Macro } from '../macros';
import { COLOR, ESPACIO, estilosPorTema, type PaletaNueva } from '../tema';
import { Texto } from '../texto';

const cifra = (v: number | null): string => (v === null ? '—' : numero(Math.round(v), 0));
const nombreDe = (n: 'energyKcal' | Macro): string => (n === 'energyKcal' ? 'Calorías' : NOMBRE_DEL_MACRO[n]);
const colorDe = (n: 'energyKcal' | Macro): keyof PaletaNueva => (n === 'energyKcal' ? 'nutricion1' : RELLENO_DEL_MACRO[n]);

export function BarrasDelDia({ d, cuando, conPrevia }: { readonly d: BarritasDelDia; /** «hoy» o «ese día». */ readonly cuando: string; readonly conPrevia: boolean }) {
  const noSuman = textosDeLoQueNoSuma(d.noSuman);
  const seVeLoQueSumaria = conPrevia && d.barritas.some((b) => b.vistaPrevia !== null && b.lleno !== null);
  return (
    <View style={estilos.caja}>
      <View accessible accessibilityRole="summary" accessibilityLabel={`${d.barritas.map((b) => TEXTOS_DE_LAS_BARRITAS.paraLeer(b, cuando)).join('. ')}.`} style={estilos.barras}>
        {d.barritas.map((b) => (
          <View key={b.nutriente} style={estilos.fila} importantForAccessibility="no-hide-descendants">
            <Texto clase="nota" color="tenue" style={estilos.nombre} numberOfLines={1} maxFontSizeMultiplier={1.4}>
              {nombreDe(b.nutriente)}
            </Texto>
            <View style={estilos.pista}>
              {b.lleno !== null && b.llenoConVistaPrevia !== null ? (
                <>
                  <View style={[estilos.fondo, { backgroundColor: COLOR.suave }]} />
                  {conPrevia ? <View style={[estilos.relleno, estilos.previa, { width: `${b.llenoConVistaPrevia * 100}%`, backgroundColor: COLOR[colorDe(b.nutriente)] }]} /> : null}
                  <View style={[estilos.relleno, { width: `${b.lleno * 100}%`, backgroundColor: COLOR[colorDe(b.nutriente)] }]} />
                </>
              ) : null}
            </View>
            <Texto clase="datoChico" style={estilos.cifras} maxFontSizeMultiplier={1.4}>
              {/* Sin nada anotado, el guion pegado a «+555» se leía como un menos: queda solo lo que sumaría. */}
              {b.registrado === null && conPrevia && b.vistaPrevia !== null ? null : cifra(b.registrado)}
              {conPrevia && b.vistaPrevia !== null ? <Texto clase="datoChico" color="enlace">{`${b.registrado === null ? '' : ' '}+${cifra(b.vistaPrevia)}`}</Texto> : null}
              <Texto clase="datoChico" color="tenue">
                {b.objetivo !== null ? ` de ${cifra(b.objetivo)}` : b.nutriente === 'energyKcal' ? ' kcal' : ' g'}
              </Texto>
            </Texto>
          </View>
        ))}
      </View>
      {seVeLoQueSumaria ? (
        <Texto clase="nota" color="tenue">
          En claro, lo que sumaría esta porción.
        </Texto>
      ) : null}
      {noSuman.map((t) => (
        <Texto key={t} clase="nota" color="tenue">
          {t}
        </Texto>
      ))}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  caja: { gap: ESPACIO.chico },
  barras: { gap: ESPACIO.minimo },
  fila: { flexDirection: 'row', alignItems: 'center', columnGap: ESPACIO.chico, minHeight: 24 },
  nombre: { width: 96 },
  pista: { flex: 1, height: 8, justifyContent: 'center' },
  fondo: { position: 'absolute', left: 0, right: 0, height: 8, borderRadius: 4 },
  relleno: { position: 'absolute', left: 0, height: 8, borderRadius: 4 },
  previa: { opacity: 0.38 },
  // Ancho fijo: las cuatro barras miden lo mismo, y se comparan de un vistazo.
  cifras: { minWidth: 142, textAlign: 'right' },
}));
