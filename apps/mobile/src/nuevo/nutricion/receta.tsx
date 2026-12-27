/**
 * Una opción del plan por dentro: lo que aporta, sus ingredientes con la cantidad de la porción elegida y cómo se prepara.
 * Se abre en una hoja desde Hoy y desde el Plan, y es la pantalla entera cuando se llega desde Inicio.
 *
 * Con otra porción, las cantidades de los ingredientes se multiplican: sirve para cocinar la mitad o el doble. Lo que el
 * plan no cuantifica se dice así, sin inventarle un número.
 */
import { cantidad, COPY_RECETAS, COPY_REGISTRO_DE_COMIDAS, ETIQUETA_DE_PREPARACION, ETIQUETA_DE_UNIDAD, nutrienteParaMostrar, type Nutrientes } from '@be/domain';
import { View } from 'react-native';
import { NUTRIENTES_DE_LA_FRANJA } from '../../franja-de-macros';
import { Aporte } from '../macros';
import { Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, TOQUE } from '../tema';
import { Texto } from '../texto';
import { avisosDe, enPocasPalabras, type LoQueEvito } from './lo-que-evito';
import { MarcaParaEvitar, ParaEvitarEnLaReceta } from './para-evitar';
import { cantidadEnLaPorcion, nutrientesDeLaPorcion, textoDeLaPorcion, UNA_PORCION } from './porcion';

export interface IngredienteDeLaReceta {
  readonly itemId: string;
  readonly name: string;
  readonly quantity: { readonly value: number; readonly unit: 'g' | 'ml' | 'unit' } | null;
  readonly preparationState: 'RAW' | 'COOKED' | 'AS_PURCHASED' | null;
  readonly note: string | null;
}

/** «180 g» en la porción elegida, o lo que se dice cuando el plan no da una cantidad. */
export const cantidadEscrita = (item: Pick<IngredienteDeLaReceta, 'quantity'>, porcion: number): string =>
  item.quantity ? cantidad(porcion === UNA_PORCION ? item.quantity.value : cantidadEnLaPorcion(item.quantity.value, porcion), ETIQUETA_DE_UNIDAD[item.quantity.unit]) : 'a gusto';

/** El estado que vale la pena decir: «Tal como se adquiere» no aclara nada al lado del nombre. */
const estadoDe = (item: IngredienteDeLaReceta): string | null => (item.preparationState && item.preparationState !== 'AS_PURCHASED' ? ETIQUETA_DE_PREPARACION[item.preparationState] : null);

export function LaReceta({
  descripcion,
  items,
  pasos,
  aporte,
  porcion = UNA_PORCION,
  evito,
}: {
  readonly descripcion?: string | null;
  readonly items: readonly IngredienteDeLaReceta[];
  readonly pasos: readonly string[] | null;
  /** Lo que aporta una porción del plan, o `null` si no se sabe. */
  readonly aporte: Nutrientes | null;
  readonly porcion?: number;
  readonly evito: LoQueEvito;
}) {
  const deLaPorcion = aporte ? nutrientesDeLaPorcion(aporte, porcion) : null;
  const fibra = deLaPorcion ? nutrienteParaMostrar(deLaPorcion.fiberG, 'fiberG') : null;
  const faltan = aporte !== null && NUTRIENTES_DE_LA_FRANJA.some((n) => aporte[n].value === null);
  return (
    <View style={estilos.columna}>
      {descripcion ? (
        <Texto clase="nota" color="tenue">
          {descripcion}
        </Texto>
      ) : null}
      {deLaPorcion ? (
        <View style={estilos.aporte}>
          <Aporte nutrientes={deLaPorcion} grande />
          {fibra !== null ? (
            <Texto clase="nota" color="tenue">
              {`${fibra} g de fibra`}
            </Texto>
          ) : null}
          {faltan ? (
            <Texto clase="nota" color="tenue">
              {`${COPY_RECETAS.faltanDatos}.`}
            </Texto>
          ) : null}
        </View>
      ) : null}
      <ParaEvitarEnLaReceta ingredientes={items.map((i) => i.name)} evito={evito} />
      {items.length > 0 ? (
        <Seccion titulo={`Ingredientes para ${textoDeLaPorcion(porcion)}`}>
          <View>
            {items.map((i) => {
              const detalle = [estadoDe(i), i.note].filter(Boolean).join(' · ');
              const cuanto = cantidadEscrita(i, porcion);
              const avisos = avisosDe([i.name], evito);
              return (
                <View key={i.itemId} style={estilos.ingrediente} accessible accessibilityLabel={[i.name, enPocasPalabras(avisos), detalle, cuanto].filter(Boolean).join(', ')}>
                  <View style={estilos.crece}>
                    <Texto clase="lectura">{i.name}</Texto>
                    {detalle ? (
                      <Texto clase="nota" color="tenue">
                        {detalle}
                      </Texto>
                    ) : null}
                    <MarcaParaEvitar avisos={avisos} />
                  </View>
                  <Texto clase="dato" color={i.quantity ? 'tinta' : 'tenue'} style={estilos.cuanto}>
                    {cuanto}
                  </Texto>
                </View>
              );
            })}
          </View>
        </Seccion>
      ) : null}
      {pasos && pasos.length > 0 ? (
        <Seccion titulo={COPY_REGISTRO_DE_COMIDAS.preparacion}>
          {pasos.map((paso, k) => (
            <View key={k} style={estilos.paso} accessible accessibilityLabel={`${COPY_REGISTRO_DE_COMIDAS.paso(k + 1)}. ${paso}`}>
              <View style={estilos.numero}>
                <Texto clase="dato" maxFontSizeMultiplier={1.4}>
                  {k + 1}
                </Texto>
              </View>
              <Texto clase="lectura" style={estilos.crece}>
                {paso}
              </Texto>
            </View>
          ))}
        </Seccion>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  columna: { gap: ESPACIO.normal },
  aporte: { gap: ESPACIO.minimo },
  crece: { flex: 1 },
  ingrediente: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.suave },
  cuanto: { textAlign: 'right' },
  paso: { flexDirection: 'row', gap: ESPACIO.medio },
  numero: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: C.lineaFuerte, alignItems: 'center', justifyContent: 'center' },
}));
