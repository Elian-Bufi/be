/**
 * Cómo se responde cada tipo de pregunta en la versión nueva: los nueve de un formulario, con el borrador de siempre
 * (`../../formulario-v2.ts`). La usan la pregunta que ocupa la pantalla, la hoja que cambia una respuesta y «Mis hábitos».
 *
 * Solo el control y su error: el texto de la pregunta, su ayuda y su «para qué» los pone quien la muestra.
 *
 * - **Se toca más de lo que se escribe:** «Sí» y «No» son dos botones altos, un número con pocos valores se elige, una hora se
 *   sube y se baja de a cuartos, y los alimentos vienen agrupados con su dibujo.
 * - **Lo largo se abre de a uno:** en una tabla, la fila que falta; en una lista, el renglón que se está contando. Lo
 *   respondido queda a la vista, en palabras.
 * - **Lo que falta se ve punteado,** nunca como un cero ni como un error.
 */
import {
  CODIGO_DE_PROBLEMA_V2,
  COPY_FORMULARIOS,
  COPY_FORMULARIOS_V2 as V,
  GRUPOS_DE_ALIMENTOS_SUGERIDOS,
  LARGO_MAXIMO_DE_ALIMENTO,
  LARGO_MAXIMO_DE_OTRO,
  MENSAJE_DE_PROBLEMA_V2,
  valoresAdmitidos,
  type CampoDePlantillaV2,
  type SubcampoDeLista,
} from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { accesibilidadDelDesplegable } from '../../desplegable';
import {
  alternarEnElSubvalor,
  claveDeParte,
  claveDeSubcampo,
  codigosDelSubvalor,
  TEXTOS_DE_FORMULARIO_V2 as T,
  textoDeNumero,
  valorComo,
  type AlimentoDeBorrador,
  type Borrador,
  type EleccionSiONo,
  type EventoDeBorrador,
  type RenglonDeBorrador,
} from '../../formulario-v2';
import { Boton, BotonRedondo } from '../boton';
import { Campo, CampoConUnidad } from '../campo';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { BotonDePaso, conSuError, Fichas, LineaDeError, Numeros, Opcion } from './controles';
import { diceLosLimites, faltaEnElRenglon, filaSiguiente, gruposDeHoras, moverHora, moverNumero, numeroEscrito, numerosParaTocar, pasoDelNumero, resumenDelRenglon, vanEnFichas } from './recorrido';

type De<T extends CampoDePlantillaV2['dataType']> = Extract<CampoDePlantillaV2, { dataType: T }>;
type Errores = Readonly<Record<string, string>>;

const SI_O_NO: readonly { readonly valor: EleccionSiONo; readonly texto: string }[] = [
  { valor: 'SI', texto: COPY_FORMULARIOS.si },
  { valor: 'NO', texto: COPY_FORMULARIOS.no },
];

const mismo = (a: string, b: string): boolean => a.trim().toLocaleLowerCase('es-AR') === b.trim().toLocaleLowerCase('es-AR');
const conMayuscula = (s: string): string => s.charAt(0).toLocaleUpperCase('es-AR') + s.slice(1);

export interface PropsDeLaPregunta {
  readonly campo: CampoDePlantillaV2;
  readonly borrador: Borrador;
  readonly errores: Errores;
  /** El tope que un número toma de una tabla («días por semana» y los días marcados). */
  readonly tope: { readonly tope: number; readonly tabla: string } | null;
  readonly editar: (ev: EventoDeBorrador) => void;
  /** Se tocó o se escribió algo: se va el aviso de esa pregunta. */
  readonly alTocar: (fieldCode: string) => void;
  /** Se eligió la única respuesta de una pregunta que no tenía ninguna: alcanza para pasar a la siguiente. */
  readonly alCompletar?: () => void;
}

export function RespuestaDeLaPregunta(p: PropsDeLaPregunta) {
  const error = p.errores[p.campo.fieldCode] ?? null;
  return (
    <View style={estilos.pregunta}>
      <Control {...p} error={error} />
      {error ? <LineaDeError texto={error} /> : null}
    </View>
  );
}

function Control({ campo: c, borrador, errores, tope, editar, alTocar, alCompletar, error }: PropsDeLaPregunta & { readonly error: string | null }) {
  const cambiar = (ev: EventoDeBorrador) => {
    editar(ev);
    alTocar(c.fieldCode);
  };
  switch (c.dataType) {
    case 'TEXT':
      return (
        <Campo
          etiqueta={c.label}
          conEtiqueta={false}
          accessibilityLabel={conSuError(c.label, error)}
          placeholder={c.helpText ?? undefined}
          accessibilityHint={c.helpText ?? undefined}
          value={valorComo(borrador, c.fieldCode, 'TEXT').texto}
          onChangeText={(texto) => cambiar({ tipo: 'escribir', fieldCode: c.fieldCode, como: 'TEXT', texto })}
          maxLength={c.maxLength}
          multiline={c.multiline}
          marcado={error !== null}
        />
      );
    case 'NUMBER':
      return <UnNumero campo={c} texto={valorComo(borrador, c.fieldCode, 'NUMBER').texto} tope={tope} error={error} alEscribir={(texto) => cambiar({ tipo: 'escribir', fieldCode: c.fieldCode, como: 'NUMBER', texto })} />;
    case 'BOOLEAN': {
      const { eleccion } = valorComo(borrador, c.fieldCode, 'BOOLEAN');
      return (
        <View style={estilos.siONo} accessibilityRole="radiogroup" accessibilityLabel={c.label}>
          {SI_O_NO.map((o, i) => (
            <Opcion
              key={o.valor}
              grande
              rol="radio"
              texto={o.texto}
              etiqueta={i === 0 ? conSuError(o.texto, error) : o.texto}
              elegida={eleccion === o.valor}
              alTocar={() => {
                cambiar({ tipo: 'elegir-si-o-no', fieldCode: c.fieldCode, eleccion: o.valor });
                if (eleccion === '') alCompletar?.();
              }}
            />
          ))}
        </View>
      );
    }
    case 'CHOICE': {
      const v = valorComo(borrador, c.fieldCode, 'CHOICE');
      return (
        <View style={estilos.opciones}>
          <View style={estilos.opciones} accessibilityRole="radiogroup" accessibilityLabel={c.label}>
            {c.options.map((o, i) => (
              <Opcion
                key={o.code}
                rol="radio"
                texto={o.label}
                etiqueta={i === 0 ? conSuError(o.label, error) : o.label}
                elegida={v.opcion === o.code}
                alTocar={() => {
                  cambiar({ tipo: 'elegir-opcion', fieldCode: c.fieldCode, opcion: o.code });
                  // «Otro» pide que se cuente cuál: esa se queda.
                  if (v.opcion === null && o.code !== c.otherOptionCode) alCompletar?.();
                }}
              />
            ))}
          </View>
          {c.otherOptionCode !== null && v.opcion === c.otherOptionCode ? <Otro texto={v.otro} alEscribir={(texto) => editar({ tipo: 'escribir-otro', fieldCode: c.fieldCode, texto })} /> : null}
        </View>
      );
    }
    case 'MULTI_CHOICE': {
      const v = valorComo(borrador, c.fieldCode, 'MULTI_CHOICE');
      return (
        <View style={estilos.opciones}>
          <VariasOpciones campo={c} elegidas={v.opciones} error={error} alAlternar={(opcion) => cambiar({ tipo: 'alternar-opcion', fieldCode: c.fieldCode, opcion, exclusivas: c.exclusiveOptionCodes, maximo: c.maxSelected })} />
          {c.otherOptionCode !== null && v.opciones.includes(c.otherOptionCode) ? <Otro texto={v.otro} alEscribir={(texto) => editar({ tipo: 'escribir-otro', fieldCode: c.fieldCode, texto })} /> : null}
        </View>
      );
    }
    case 'LIST':
      return (
        <UnaLista
          campo={c}
          renglones={valorComo(borrador, c.fieldCode, 'LIST').renglones}
          errores={errores}
          error={error}
          alSumar={() => cambiar({ tipo: 'sumar-renglon', fieldCode: c.fieldCode, maximo: c.maxItems })}
          alQuitar={(id) => cambiar({ tipo: 'quitar-renglon', fieldCode: c.fieldCode, id })}
          alEditar={(id, code, valor) => cambiar({ tipo: 'editar-subcampo', fieldCode: c.fieldCode, id, code, valor })}
        />
      );
    case 'MATRIX':
      return <UnaTabla campo={c} celdas={valorComo(borrador, c.fieldCode, 'MATRIX').celdas} error={error} alElegir={(fila, columna) => cambiar({ tipo: 'elegir-celda', fieldCode: c.fieldCode, fila, columna })} />;
    case 'FOODS':
      return (
        <LosAlimentos
          campo={c}
          alimentos={valorComo(borrador, c.fieldCode, 'FOODS').alimentos}
          error={error}
          alAlternar={(nombre) => cambiar({ tipo: 'alternar-alimento', fieldCode: c.fieldCode, nombre, maximo: c.maxItems })}
          alSumar={(nombre) => cambiar({ tipo: 'sumar-alimento', fieldCode: c.fieldCode, nombre, maximo: c.maxItems })}
          alQuitar={(nombre) => cambiar({ tipo: 'quitar-alimento', fieldCode: c.fieldCode, nombre })}
          alDarMotivo={(nombre, motivo) => editar({ tipo: 'motivo-de-alimento', fieldCode: c.fieldCode, nombre, motivo })}
        />
      );
    case 'TIMES':
      return <LasHoras campo={c} horas={valorComo(borrador, c.fieldCode, 'TIMES').horas} errores={errores} error={error} alEscribir={(parte, texto) => cambiar({ tipo: 'escribir-hora', fieldCode: c.fieldCode, parte, texto })} />;
  }
}

const Otro = ({ texto, alEscribir }: { readonly texto: string; readonly alEscribir: (t: string) => void }) => <Campo etiqueta={V.cualOtro} value={texto} onChangeText={alEscribir} maxLength={LARGO_MAXIMO_DE_OTRO} autoFocus={texto === ''} />;

// ─── Un número ───────────────────────────────────────────────────────────────────────

function UnNumero({ campo: c, texto, tope, error, alEscribir }: { readonly campo: De<'NUMBER'>; readonly texto: string; readonly tope: PropsDeLaPregunta['tope']; readonly error: string | null; readonly alEscribir: (t: string) => void }) {
  const actual = numeroEscrito(texto);
  const paraTocar = numerosParaTocar(c.limits);
  const paso = pasoDelNumero(c.limits, c.unit);
  // Si con lo escrito el tope de la tabla deja afuera a todos, se pueden tocar igual: lo que falta es la tabla.
  const hasta = tope && tope.tope > 0 ? tope.tope : null;
  const nota = [c.limits && !paraTocar && !diceLosLimites(c.helpText, c.limits) ? valoresAdmitidos(c.limits, c.unit) : null, tope ? V.hastaLoMarcado(tope.tope, tope.tabla) : null].filter(Boolean).join(' ');
  return (
    <View style={estilos.opciones}>
      {paraTocar ? (
        <Numeros nombre={c.label} numeros={paraTocar} elegido={actual} tope={hasta} error={error} alTocar={(n) => alEscribir(String(n))} />
      ) : (
        <View style={estilos.conPasos}>
          <BotonDePaso sentido={-1} etiqueta={`Menos ${c.unit ?? ''}`.trim()} alTocar={() => alEscribir(textoDeNumero(moverNumero(actual, -1, paso, c.limits)))} />
          <View style={estilos.crece}>
            <CampoConUnidad etiqueta={conSuError(c.label, error)} unidad={c.unit ?? ''} conError={error !== null} keyboardType="decimal-pad" value={texto} onChangeText={alEscribir} placeholder="—" maxLength={7} />
          </View>
          <BotonDePaso sentido={1} etiqueta={`Más ${c.unit ?? ''}`.trim()} alTocar={() => alEscribir(textoDeNumero(moverNumero(actual, 1, paso, c.limits)))} />
        </View>
      )}
      {nota && !error ? (
        <Texto clase="nota" color="tenue">
          {nota}
        </Texto>
      ) : null}
    </View>
  );
}

// ─── Varias opciones ──────────────────────────────────────────────────────────────────

function VariasOpciones({ campo: c, elegidas, error, alAlternar }: { readonly campo: De<'MULTI_CHOICE'>; readonly elegidas: readonly string[]; readonly error: string | null; readonly alAlternar: (codigo: string) => void }) {
  const esSola = (codigo: string) => c.exclusiveOptionCodes.includes(codigo);
  const comunes = c.options.filter((o) => !esSola(o.code));
  const solas = c.options.filter((o) => esSola(o.code));
  const lleno = c.maxSelected !== null && elegidas.filter((o) => !esSola(o)).length >= c.maxSelected;
  const quieta = (codigo: string) => lleno && !elegidas.includes(codigo) && !esSola(codigo);
  const primera = c.options[0]?.code;
  const grupo = (opciones: typeof c.options) =>
    vanEnFichas(c.options) ? (
      <Fichas
        nombre={c.label}
        rol="checkbox"
        opciones={opciones.map((o) => ({ codigo: o.code, texto: o.label, etiqueta: o.code === primera ? conSuError(o.label, error) : o.label, elegida: elegidas.includes(o.code), deshabilitada: quieta(o.code) }))}
        alTocar={alAlternar}
      />
    ) : (
      <View style={estilos.opciones}>
        {opciones.map((o) => (
          <Opcion key={o.code} rol="checkbox" texto={o.label} etiqueta={o.code === primera ? conSuError(o.label, error) : o.label} elegida={elegidas.includes(o.code)} deshabilitada={quieta(o.code)} alTocar={() => alAlternar(o.code)} />
        ))}
      </View>
    );
  return (
    <View style={estilos.opciones}>
      <Texto clase="nota" color="tenue">
        {c.maxSelected !== null ? T.hastaOpciones(c.maxSelected) : T.elegiVarias}
      </Texto>
      {grupo(comunes)}
      {/* «Ninguna» va sola: separada, porque saca a las demás. */}
      {solas.length > 0 ? <View style={estilos.solas}>{grupo(solas)}</View> : null}
    </View>
  );
}

// ─── Una tabla: se abre la fila que falta ───────────────────────────────────────────────

function UnaTabla({ campo: c, celdas, error, alElegir }: { readonly campo: De<'MATRIX'>; readonly celdas: Readonly<Record<string, string>>; readonly error: string | null; readonly alElegir: (fila: string, columna: string | null) => void }) {
  const [abierta, setAbierta] = useState<string | null>(() => c.rows.find((f) => !celdas[f.code])?.code ?? null);
  /** Lo último que se eligió: es lo que se puede repetir en las que faltan. */
  const [ultima, setUltima] = useState<string | null>(null);
  const faltan = c.rows.filter((f) => !celdas[f.code]);
  const textoDe = (codigo: string | undefined) => c.columns.find((o) => o.code === codigo)?.label ?? null;
  const repetir = textoDe(ultima ?? undefined);
  return (
    <View style={estilos.opciones}>
      <View style={estilos.tabla}>
        {c.rows.map((f, i) => {
          const elegida = celdas[f.code];
          const abre = abierta === f.code;
          const dice = textoDe(elegida);
          return (
            <View key={f.code} style={i > 0 && estilos.filaConLinea}>
              <Pressable {...accesibilidadDelDesplegable(abre, conSuError(`${f.label}: ${dice ?? T.sinElegir}`, i === 0 ? error : null))} onPress={() => setAbierta(abre ? null : f.code)} style={({ pressed }) => [estilos.fila, pressed && estilos.apretada]}>
                <Texto clase="nombre" style={estilos.crece}>
                  {f.label}
                </Texto>
                {dice ? <Texto clase="notaFuerte">{dice}</Texto> : <View style={estilos.falta} />}
                <Icono nombre={abre ? 'arriba' : 'abajo'} tamano={18} color="tenue" />
              </Pressable>
              {abre ? (
                <View style={estilos.adentroDeFila}>
                  <Fichas
                    nombre={`${c.label}: ${f.label}`}
                    rol="radio"
                    opciones={c.columns.map((o) => ({ codigo: o.code, texto: o.label, etiqueta: `${f.label}: ${o.label}`, elegida: elegida === o.code }))}
                    alTocar={(codigo) => {
                      if (elegida === codigo) return alElegir(f.code, null);
                      alElegir(f.code, codigo);
                      setUltima(codigo);
                      if (!elegida) setAbierta(filaSiguiente(c.rows, { ...celdas, [f.code]: codigo }, f.code));
                    }}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      {repetir && ultima && faltan.length > 1 ? (
        <Boton
          texto={`«${repetir}» en las ${faltan.length} que faltan`}
          icono="duplicar"
          alTocar={() => {
            for (const f of faltan) alElegir(f.code, ultima);
            setAbierta(null);
          }}
        />
      ) : null}
    </View>
  );
}

// ─── Una lista: se cuenta de a un renglón ───────────────────────────────────────────────

function UnaLista({
  campo: c,
  renglones,
  errores,
  error,
  alSumar,
  alQuitar,
  alEditar,
}: {
  readonly campo: De<'LIST'>;
  readonly renglones: readonly RenglonDeBorrador[];
  readonly errores: Errores;
  readonly error: string | null;
  readonly alSumar: () => void;
  readonly alQuitar: (id: number) => void;
  readonly alEditar: (id: number, code: string, valor: string) => void;
}) {
  const conError = renglones.find((r) => c.itemFields.some((s) => errores[claveDeSubcampo(c.fieldCode, r.id, s.code)]))?.id ?? null;
  const [abierto, setAbierto] = useState<number | null>(conError);
  // Recién sumado, se abre; con un dato para revisar, también.
  const antes = useRef(renglones.length);
  const ultimo = renglones.at(-1)?.id ?? null;
  useEffect(() => {
    if (renglones.length > antes.current) setAbierto(ultimo);
    antes.current = renglones.length;
  }, [renglones.length, ultimo]);
  useEffect(() => {
    if (conError !== null) setAbierto(conError);
  }, [conError]);
  const item = c.itemLabel;
  const lleno = renglones.length >= c.maxItems;
  const cerrar = (r: RenglonDeBorrador) => {
    // Un renglón que se abrió y quedó sin nada no es una respuesta.
    if (Object.values(r.valores).every((v) => v.trim() === '')) alQuitar(r.id);
    setAbierto(null);
  };
  return (
    <View style={estilos.opciones}>
      {renglones.map((r, i) => {
        const nombre = `${conMayuscula(item)} ${i + 1}`;
        const resumen = resumenDelRenglon(c.itemFields, r.valores);
        const falta = faltaEnElRenglon(c.itemFields, r.valores);
        const loQueFalta = falta.length > 0 ? `Falta: ${falta.join(', ')}` : null;
        if (abierto !== r.id)
          return (
            <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={[`${nombre}: ${resumen.titulo ?? V.sinResponder}`, loQueFalta, 'Cambiar'].filter(Boolean).join('. ')} onPress={() => setAbierto(r.id)} style={({ pressed }) => [estilos.tarjeta, estilos.tarjetaCerrada, pressed && estilos.apretada]}>
              <View style={estilos.crece}>
                <Texto clase="nombre">{resumen.titulo ?? nombre}</Texto>
                {resumen.detalle ? (
                  <Texto clase="nota" color="tenue">
                    {resumen.detalle}
                  </Texto>
                ) : null}
                {loQueFalta ? <Texto clase="nota">{loQueFalta}</Texto> : null}
              </View>
              <Icono nombre="abajo" tamano={18} color="tenue" />
            </Pressable>
          );
        return (
          <View key={r.id} style={[estilos.tarjeta, estilos.tarjetaAbierta]}>
            <Texto clase="seccion" accessibilityRole="header">
              {nombre}
            </Texto>
            {c.itemFields.map((s) => (
              <Dato key={s.code} sub={s} valor={r.valores[s.code] ?? ''} error={errorDelDato(errores[claveDeSubcampo(c.fieldCode, r.id, s.code)])} alCambiar={(v) => alEditar(r.id, s.code, v)} />
            ))}
            <View style={estilos.pieDeTarjeta}>
              <Boton
                texto={V.quitarRenglon(item)}
                tipo="peligro"
                alTocar={() => {
                  alQuitar(r.id);
                  setAbierto(null);
                }}
                style={estilos.parejo}
              />
              <Boton texto="Listo" icono="tilde" etiqueta={`Listo, ${nombre}`} alTocar={() => cerrar(r)} style={estilos.parejo} />
            </View>
          </View>
        );
      })}
      {abierto === null ? (
        <Boton
          texto={renglones.length === 0 ? V.sumarRenglon(item) : 'Sumar otra'}
          etiqueta={renglones.length === 0 ? conSuError(V.sumarRenglon(item), error) : `Sumar otra: ${item}`}
          icono="mas"
          alto="grande"
          alTocar={alSumar}
          deshabilitado={lleno}
        />
      ) : null}
      {lleno ? (
        <Texto clase="nota" color="tenue">
          {T.renglones(renglones.length, c.maxItems)}
        </Texto>
      ) : null}
    </View>
  );
}

/** Las letras de un ejemplo que entran en el campo de un renglón, en el teléfono más angosto. */
const EJEMPLO_EN_EL_CAMPO = 28;

/** El aviso ya está al lado del dato que falta: no hace falta decir que es «un dato de este renglón». */
const errorDelDato = (error: string | undefined): string | null => (error === MENSAJE_DE_PROBLEMA_V2[CODIGO_DE_PROBLEMA_V2.ITEM_FIELD_REQUIRED] ? 'Falta responder esto.' : (error ?? null));

/** Un dato de un renglón de la lista. */
function Dato({ sub: s, valor, error, alCambiar }: { readonly sub: SubcampoDeLista; readonly valor: string; readonly error: string | null; readonly alCambiar: (v: string) => void }) {
  const rotulo = s.required ? s.label : `${s.label} (${V.opcional.toLocaleLowerCase('es-AR')})`;
  if (s.dataType === 'TEXT') {
    // Un ejemplo largo no entra en el renglón y se cortaría: va debajo, entero.
    const entra = (s.helpText?.length ?? 0) <= EJEMPLO_EN_EL_CAMPO;
    return <Campo etiqueta={rotulo} value={valor} onChangeText={alCambiar} maxLength={s.maxLength} error={error} placeholder={entra ? s.helpText : undefined} ayuda={entra ? undefined : `Por ejemplo: ${s.helpText}`} accessibilityHint={entra ? s.helpText : undefined} />;
  }
  const elegidos = s.dataType === 'MULTI_CHOICE' ? codigosDelSubvalor(valor) : [valor];
  return (
    <View style={estilos.dato}>
      <Texto clase="notaFuerte" color="tenue">
        {rotulo}
      </Texto>
      {s.dataType === 'NUMBER' ? (
        <CampoConUnidad etiqueta={conSuError(s.label, error)} unidad={s.unit ?? ''} conError={error !== null} keyboardType="decimal-pad" value={valor} onChangeText={alCambiar} />
      ) : s.dataType === 'BOOLEAN' ? (
        <Fichas nombre={rotulo} rol="radio" opciones={SI_O_NO.map((o) => ({ codigo: o.valor, texto: o.texto, etiqueta: `${s.label}: ${o.texto}`, elegida: valor === o.valor }))} alTocar={(v) => alCambiar(valor === v ? '' : v)} />
      ) : (
        <Fichas
          nombre={rotulo}
          rol={s.dataType === 'MULTI_CHOICE' ? 'checkbox' : 'radio'}
          opciones={s.options.map((o) => ({ codigo: o.code, texto: o.label, etiqueta: `${s.label}: ${o.label}`, elegida: elegidos.includes(o.code) }))}
          alTocar={(v) => alCambiar(s.dataType === 'MULTI_CHOICE' ? alternarEnElSubvalor(valor, v, s.options) : valor === v ? '' : v)}
        />
      )}
      {error ? <LineaDeError texto={error} /> : null}
    </View>
  );
}

// ─── Alimentos ──────────────────────────────────────────────────────────────────────

const DIBUJO_DEL_GRUPO: Readonly<Record<string, NombreDeIconoNuevo>> = {
  Verduras: 'verduras',
  Frutas: 'frutas',
  Legumbres: 'legumbres',
  'Cereales y harinas': 'cereales',
  'Carnes y huevos': 'carnes',
  Lácteos: 'lacteos',
  'Grasas y semillas': 'frutos-secos',
};

function LosAlimentos({
  campo: c,
  alimentos,
  error,
  alAlternar,
  alSumar,
  alQuitar,
  alDarMotivo,
}: {
  readonly campo: De<'FOODS'>;
  readonly alimentos: readonly AlimentoDeBorrador[];
  readonly error: string | null;
  readonly alAlternar: (nombre: string) => void;
  readonly alSumar: (nombre: string) => void;
  readonly alQuitar: (nombre: string) => void;
  readonly alDarMotivo: (nombre: string, motivo: string | null) => void;
}) {
  const [texto, setTexto] = useState('');
  const buscado = texto.trim().toLocaleLowerCase('es-AR');
  const grupos = GRUPOS_DE_ALIMENTOS_SUGERIDOS.map((g) => ({ ...g, alimentos: g.alimentos.filter((a) => c.suggestions.includes(a)) })).filter((g) => g.alimentos.length > 0);
  const conGrupo = new Set(grupos.flatMap((g) => g.alimentos));
  const sueltos = c.suggestions.filter((s) => !conGrupo.has(s));
  const [abierto, setAbierto] = useState<string | null>(grupos[0]?.grupo ?? null);
  const elegido = (nombre: string) => alimentos.some((a) => mismo(a.nombre, nombre));
  const lleno = alimentos.length >= c.maxItems;
  const escritos = alimentos.filter((a) => !c.suggestions.some((s) => mismo(s, a.nombre)));
  const encontrados = buscado === '' ? [] : c.suggestions.filter((s) => s.toLocaleLowerCase('es-AR').includes(buscado));
  const sumar = () => {
    if (buscado === '' || lleno) return;
    alSumar(texto.trim());
    setTexto('');
  };
  const fichas = (nombre: string, lista: readonly string[]) => (
    <Fichas nombre={nombre} rol="checkbox" opciones={lista.map((a) => ({ codigo: a, texto: a, elegida: elegido(a), deshabilitada: lleno && !elegido(a) }))} alTocar={alAlternar} />
  );
  // El motivo va al lado de lo que se acaba de tocar, no al final de la lista.
  const motivos = (lista: readonly AlimentoDeBorrador[]) =>
    c.reasons.length > 0
      ? lista.map((a) => (
          <View key={a.nombre} style={estilos.motivo}>
            <Texto clase="notaFuerte">{`${a.nombre}: ¿por qué?`}</Texto>
            <Fichas nombre={`${V.motivo}: ${a.nombre}`} rol="radio" opciones={c.reasons.map((m) => ({ codigo: m.code, texto: m.label, etiqueta: `${a.nombre}: ${m.label}`, elegida: a.motivo === m.code }))} alTocar={(m) => alDarMotivo(a.nombre, a.motivo === m ? null : m)} />
          </View>
        ))
      : null;
  return (
    <View style={estilos.opciones}>
      <View style={estilos.conPasos}>
        <View style={estilos.crece}>
          <Campo
            etiqueta="Buscá o escribí un alimento"
            conEtiqueta={false}
            accessibilityLabel={conSuError('Buscá o escribí un alimento', error)}
            placeholder="Buscá o escribí uno"
            value={texto}
            onChangeText={setTexto}
            maxLength={LARGO_MAXIMO_DE_ALIMENTO}
            returnKeyType="done"
            onSubmitEditing={sumar}
            submitBehavior="submit"
            editable={!lleno}
          />
        </View>
        <BotonDePaso sentido={1} etiqueta={V.sumarAlimento} alTocar={sumar} />
      </View>
      {lleno ? (
        <Texto clase="nota" color="tenue">
          {T.renglones(alimentos.length, c.maxItems)}
        </Texto>
      ) : null}
      {escritos.length > 0 ? (
        <View style={estilos.motivo}>
          <Texto clase="nota" color="tenue">
            Los que escribiste
          </Texto>
          <Fichas nombre="Los que escribiste" rol="checkbox" opciones={escritos.map((a) => ({ codigo: a.nombre, texto: a.nombre, elegida: true }))} alTocar={alQuitar} />
          {motivos(escritos)}
        </View>
      ) : null}
      {buscado !== '' ? (
        encontrados.length > 0 ? (
          <>
            {fichas('Encontrados', encontrados)}
            {motivos(alimentos.filter((a) => encontrados.some((x) => mismo(x, a.nombre))))}
          </>
        ) : (
          <Texto clase="nota" color="tenue">
            {`Tocá «más» para sumar «${texto.trim()}».`}
          </Texto>
        )
      ) : (
        <View style={estilos.tabla}>
          {[...grupos, ...(sueltos.length > 0 ? [{ grupo: 'Otros', alimentos: sueltos }] : [])].map((g, i) => {
            const abre = abierto === g.grupo;
            const n = g.alimentos.filter(elegido).length;
            return (
              <View key={g.grupo} style={i > 0 && estilos.filaConLinea}>
                <Pressable {...accesibilidadDelDesplegable(abre, n === 0 ? g.grupo : `${g.grupo}, ${n === 1 ? '1 elegido' : `${n} elegidos`}`)} onPress={() => setAbierto(abre ? null : g.grupo)} style={({ pressed }) => [estilos.fila, pressed && estilos.apretada]}>
                  <Icono nombre={DIBUJO_DEL_GRUPO[g.grupo] ?? 'alimento'} tamano={24} color={n > 0 ? 'tinta' : 'tenue'} />
                  <Texto clase="nombre" style={estilos.crece}>
                    {g.grupo}
                  </Texto>
                  {n > 0 ? <Texto clase="dato">{n}</Texto> : null}
                  <Icono nombre={abre ? 'arriba' : 'abajo'} tamano={18} color="tenue" />
                </Pressable>
                {abre ? (
                  <View style={estilos.adentroDeFila}>
                    {fichas(g.grupo, g.alimentos)}
                    {motivos(alimentos.filter((a) => g.alimentos.some((x) => mismo(x, a.nombre))))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

// ─── Horas ─────────────────────────────────────────────────────────────────────────────

function LasHoras({ campo: c, horas, errores, error, alEscribir }: { readonly campo: De<'TIMES'>; readonly horas: Readonly<Record<string, string>>; readonly errores: Errores; readonly error: string | null; readonly alEscribir: (parte: string, texto: string) => void }) {
  return (
    <View style={estilos.grupos}>
      {gruposDeHoras(c.parts).map((g, i) => (
        <View key={g.grupo ?? i} style={estilos.opciones}>
          {g.grupo ? <Texto clase="seccion">{g.grupo}</Texto> : null}
          {g.partes.map(({ parte, nombre }, j) => {
            const texto = horas[parte.code] ?? '';
            const suError = errores[claveDeParte(c.fieldCode, parte.code)] ?? null;
            return (
              <View key={parte.code} style={estilos.dato}>
                <View style={estilos.conPasos}>
                  <Texto clase="lectura" style={estilos.crece}>
                    {conMayuscula(nombre)}
                  </Texto>
                  <BotonDePaso sentido={-1} etiqueta={`${parte.label}: 15 minutos antes`} alTocar={() => alEscribir(parte.code, moverHora(texto, -1, parte.label))} />
                  <View style={estilos.hora}>
                    <Campo
                      etiqueta={parte.label}
                      conEtiqueta={false}
                      accessibilityLabel={conSuError(parte.label, suError ?? (i === 0 && j === 0 ? error : null))}
                      placeholder="--:--"
                      value={texto}
                      onChangeText={(t) => alEscribir(parte.code, t)}
                      keyboardType="numbers-and-punctuation"
                      maxLength={5}
                      marcado={suError !== null}
                      style={estilos.textoDeHora}
                    />
                  </View>
                  <BotonDePaso sentido={1} etiqueta={`${parte.label}: 15 minutos después`} alTocar={() => alEscribir(parte.code, moverHora(texto, 1, parte.label))} />
                </View>
                {suError ? <LineaDeError texto={suError} /> : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pregunta: { gap: ESPACIO.medio },
  opciones: { gap: ESPACIO.chico },
  grupos: { gap: ESPACIO.grande },
  siONo: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  solas: { paddingTop: ESPACIO.medio, marginTop: ESPACIO.minimo, borderTopWidth: 1, borderTopColor: C.suave },
  crece: { flex: 1 },
  conPasos: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  dato: { gap: ESPACIO.chico },
  hora: { width: 92 },
  textoDeHora: { textAlign: 'center', paddingHorizontal: 4 },
  tabla: { borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, overflow: 'hidden' },
  fila: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingHorizontal: ESPACIO.normal, paddingVertical: ESPACIO.chico },
  filaConLinea: { borderTopWidth: 1, borderTopColor: C.suave },
  adentroDeFila: { paddingHorizontal: ESPACIO.normal, paddingBottom: ESPACIO.normal, gap: ESPACIO.chico },
  // Lo que falta, punteado: nunca un cero.
  falta: { width: 44, height: 22, borderRadius: 11, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.bordeBoton },
  tarjeta: { borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.bordeBoton, padding: ESPACIO.normal },
  tarjetaCerrada: { minHeight: Math.max(TOQUE, 64), flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  tarjetaAbierta: { gap: ESPACIO.normal, backgroundColor: C.superficie },
  pieDeTarjeta: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  motivo: { gap: ESPACIO.chico, paddingTop: ESPACIO.chico },
  apretada: { opacity: 0.6 },
}));
