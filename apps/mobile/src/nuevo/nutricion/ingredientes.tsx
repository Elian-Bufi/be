/**
 * «¿Cuánto comiste?», ingrediente por ingrediente, para cuando la porción no alcanza a decirlo. Las reglas son las de
 * siempre (`../../consumo-de-la-opcion.ts`, DL-121):
 * - lo que queda vacío va «sin confirmar»: nunca cuenta como cero;
 * - «No lo comí» es un dato, distinto de no saber;
 * - un ingrediente sin cantidad en el plan no tiene unidad: se puede decir que no se comió, o dejarlo sin confirmar;
 * - un número que no se entiende se marca en su campo, y no se guarda nada hasta corregirlo.
 *
 * Lo escrito vive en la pantalla que abre la hoja (`useCadaIngrediente`), no en la hoja: cerrarla para mirar la receta no
 * lo pierde, y salir de la pantalla con algo escrito pregunta antes (DL-117).
 */
import { cantidad, COPY, COPY_NUTRICION, COPY_REGISTRO_DE_COMIDAS, ETIQUETA_DE_UNIDAD, type ConsumoEntrada, type RegistroDeComida } from '@be/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { useCambiosSinGuardar } from '../../cambios-sin-guardar';
import { cambiaronLasCantidades, consumoDesdeLaPantalla, pantallaDesdeElConsumo, SIN_CANTIDADES, type CantidadesEnPantalla } from '../../consumo-de-la-opcion';
import { Boton } from '../boton';
import { CampoConUnidad } from '../campo';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import type { IngredienteDeLaReceta } from './receta';

interface LoEscrito {
  readonly estado: CantidadesEnPantalla;
  readonly errores: Readonly<Record<string, string>>;
  readonly aviso: string | null;
}

const VACIO: CantidadesEnPantalla = { ...SIN_CANTIDADES, modo: 'informadas' };

/**
 * Lo escrito de cada opción (`clave`): cambiar de opción y volver lo encuentra como estaba. `consumo` es lo que ya está
 * registrado, si se corrige: la persona parte de lo que informó.
 */
export function useCadaIngrediente({ clave, items, consumo, comida }: { readonly clave: string; readonly items: readonly IngredienteDeLaReceta[]; readonly consumo: RegistroDeComida['consumption']; readonly comida: string }) {
  const [todos, setTodos] = useState<Readonly<Record<string, LoEscrito>>>({});
  // Si ya confirmó las porciones del plan, esas cantidades son las que comió: se corrigen desde ahí, no desde cero.
  const deAntes = pantallaDesdeElConsumo(consumo?.status === 'PLAN_PORTIONS' ? { ...consumo, status: 'REPORTED' } : consumo);
  const inicial = deAntes.modo === 'informadas' ? deAntes : VACIO;
  const actual: LoEscrito = todos[clave] ?? { estado: inicial, errores: {}, aviso: null };
  useCambiosSinGuardar(todos[clave] && cambiaronLasCantidades(actual.estado, inicial) ? `el registro de «${comida}»` : null);
  const poner = (nuevo: LoEscrito) => setTodos((t) => ({ ...t, [clave]: nuevo }));

  return {
    ...actual,
    cambiar(itemId: string, cambio: { readonly escrita?: string; readonly noComido?: boolean }) {
      const { estado, errores } = actual;
      poner({
        estado: {
          ...estado,
          escritas: cambio.escrita === undefined ? estado.escritas : { ...estado.escritas, [itemId]: cambio.escrita },
          noComidos: cambio.noComido === undefined ? estado.noComidos : { ...estado.noComidos, [itemId]: cambio.noComido },
        },
        // El error de un campo se va cuando la persona lo corrige, no recién al volver a guardar.
        errores: Object.fromEntries(Object.entries(errores).filter(([id]) => id !== itemId)),
        aviso: null,
      });
    },
    /** Lo que hay que guardar, o `null` si falta algo: queda dicho en su campo o abajo. */
    armar(): ConsumoEntrada | null {
      const armado = consumoDesdeLaPantalla(actual.estado, items);
      if (!armado.ok) {
        poner({ ...actual, errores: armado.errores, aviso: COPY_NUTRICION.revisaLasCantidades });
        return null;
      }
      if (armado.consumo.status === 'UNCONFIRMED') {
        poner({ ...actual, aviso: 'Escribí cuánto comiste de algún ingrediente, o marcá los que no comiste.' });
        return null;
      }
      return armado.consumo;
    },
    /** Ya se guardó: deja de contar como algo sin guardar. */
    olvidar() {
      setTodos((t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== clave)));
    },
  };
}

export function CadaIngrediente({
  items,
  escrito,
  textoDeGuardar,
  ocupado,
  fallo,
  alGuardar,
}: {
  readonly items: readonly IngredienteDeLaReceta[];
  readonly escrito: ReturnType<typeof useCadaIngrediente>;
  readonly textoDeGuardar: string;
  readonly ocupado: boolean;
  readonly fallo: { readonly texto: string; readonly reintentar: boolean } | null;
  readonly alGuardar: (consumo: ConsumoEntrada) => void;
}) {
  const { estado, errores } = escrito;
  const dicho = escrito.aviso ?? fallo?.texto ?? null;
  return (
    <View style={estilos.columna}>
      <Texto clase="nota" color="tenue">
        {COPY_REGISTRO_DE_COMIDAS.vacioNoEsCero}
      </Texto>
      {items.map((i) => {
        const unidad = i.quantity ? ETIQUETA_DE_UNIDAD[i.quantity.unit] : null;
        const noComido = estado.noComidos[i.itemId] === true;
        return (
          <View key={i.itemId} style={estilos.ingrediente}>
            <View style={estilos.nombre}>
              <Texto clase="lectura" style={estilos.crece}>
                {i.name}
              </Texto>
              <Texto clase="nota" color="tenue">
                {i.quantity && unidad ? COPY_REGISTRO_DE_COMIDAS.enElPlan(cantidad(i.quantity.value, unidad)) : COPY_REGISTRO_DE_COMIDAS.sinCantidadDelPlan}
              </Texto>
            </View>
            <View style={estilos.fila}>
              {i.quantity && unidad ? (
                // Con «No lo comí», el campo se apaga además de no dejar escribir: lo que tenga escrito no cuenta.
                <View style={[estilos.crece, noComido && estilos.apagado]}>
                  <CampoConUnidad
                    etiqueta={i.name}
                    unidad={unidad}
                    keyboardType="decimal-pad"
                    value={noComido ? '' : (estado.escritas[i.itemId] ?? '')}
                    editable={!noComido && !ocupado}
                    conError={errores[i.itemId] !== undefined}
                    onChangeText={(t) => escrito.cambiar(i.itemId, { escrita: t })}
                  />
                </View>
              ) : null}
              <Boton
                texto={COPY_REGISTRO_DE_COMIDAS.noLoComi}
                etiqueta={`${COPY_REGISTRO_DE_COMIDAS.noLoComi}: ${i.name}`}
                alto="chico"
                elegido={noComido}
                alTocar={() => escrito.cambiar(i.itemId, { noComido: !noComido })}
                deshabilitado={ocupado}
              />
            </View>
            {errores[i.itemId] ? (
              <Texto clase="nota" color="error" accessibilityRole="alert">
                {errores[i.itemId]}
              </Texto>
            ) : null}
          </View>
        );
      })}
      {dicho ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {dicho}
        </Texto>
      ) : null}
      <Boton
        texto={fallo?.reintentar ? COPY.reintentar : textoDeGuardar}
        tipo="principal"
        alto="grande"
        icono="tilde"
        alTocar={() => {
          const consumo = escrito.armar();
          if (consumo) alGuardar(consumo);
        }}
        ocupado={ocupado}
      />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  columna: { gap: ESPACIO.medio },
  ingrediente: { gap: ESPACIO.minimo, paddingTop: ESPACIO.medio, borderTopWidth: 1, borderTopColor: C.suave },
  nombre: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: ESPACIO.medio },
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  crece: { flexGrow: 1, flexShrink: 1 },
  apagado: { opacity: 0.45 },
}));
