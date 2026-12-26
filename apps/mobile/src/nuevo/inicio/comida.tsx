/**
 * Registrar una comida desde el Inicio nuevo, con las reglas de siempre (DL-121; `../../pantallas/nutricion-hoy.tsx`):
 *
 * - **«Comí esto» es el registro rápido:** dice qué opción comió la persona, no cuánto. Queda «sin confirmar» y **no suma**
 *   al día hasta que confirme las cantidades: lo previsto en el plan no pasa a consumido por un toque.
 * - **Confirmar las porciones del plan** es otro toque, a la vista apenas se registra («Comí la porción del plan»). Para
 *   informar otra cantidad se abre el detalle de siempre.
 * - **Un mismo intento no se registra dos veces:** el comando lleva su clave por comida y por día, y un reintento manda la
 *   misma. Si la respuesta no llegó, se dice que no se pudo confirmar y se pide revisar antes de reintentar.
 * - **«¿Cuándo fue?»** deja elegir el día (hasta seis días atrás, sin ir antes de que empezara el plan) y la hora. Nunca en el futuro. Sin tocarla, es ahora.
 *   Las cuentas de ese momento están en `cuando.ts`.
 */
import { COPY_NUTRICION, COPY_REGISTRO_DE_COMIDAS, type ConsumoEntrada, type RegistrarComidaRequest, type RegistroDeComida, type Resultado } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { intentoDeLaComida } from '../../comando-de-registro';
import { diaDeLaSemana, fechaCorta } from '../../formato';
import { esIncierto, falloDe } from '../../intento';
import { ahoraEnElServidor, rectificarCantidades, registrarComida } from '../../registro-de-comidas';
import { Boton, BotonRedondo } from '../boton';
import { Hoja } from '../hoja';
import { COLOR, ESPACIO, estilosPorTema } from '../tema';
import { CLASES, Texto } from '../texto';
import { diaCorto, DIAS_PARA_ELEGIR, diasParaElegir, enMayuscula, estaAlTope, leerLaHora, moverLaHora, sinPasarDeAhora, todaviaNoEs, type Cuando, UNA_HORA } from './cuando';
import { enHora, sumarDias, type ComidaDelPlan, type OpcionDelPlan } from './dia';

const NINGUNO: readonly string[] = [];
/** Hasta dónde crece la hora con la letra de la persona: más, no entra entre los botones. */
const LETRA_MAXIMA = 1.2;

export function HojaDeCuando({
  visible,
  hoy,
  ahora,
  cuando,
  habitual,
  desde,
  conLaComida = NINGUNO,
  alElegir,
  alCerrar,
}: {
  visible: boolean;
  hoy: string;
  ahora: number;
  cuando: Cuando | null;
  /** La hora en que la persona suele hacer esa comida, si se sabe. */
  habitual: number | null;
  /** El día en que empezó el plan: los de antes no se ofrecen. */
  desde: string | null;
  /** Los días que ya tienen esa comida anotada: se ven, con su tilde, y no se eligen. */
  conLaComida?: readonly string[];
  alElegir: (cuando: Cuando | null) => void;
  alCerrar: () => void;
}) {
  // Lo que se va eligiendo en la hoja: recién vale al tocar «Listo».
  const [borrador, setBorrador] = useState<Cuando>(cuando ?? { fecha: hoy, hora: ahora });
  // Si la persona no tocó nada, «Listo» deja lo que había: sin elegir, sigue siendo «ahora» y no una hora fija.
  const [tocado, setTocado] = useState(false);
  // La hora también se escribe: lo escrito manda mientras esté, y si no es una hora se dice al salir del campo o al tocar «Listo».
  const [escrito, setEscrito] = useState<string | null>(null);
  const [avisar, setAvisar] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setBorrador(cuando ?? { fecha: hoy, hora: ahora });
    setTocado(false);
    setEscrito(null);
    setAvisar(false);
    // Solo al abrirse: mientras está abierta, manda lo que la persona toca.
  }, [visible]);
  const leida = escrito === null ? null : leerLaHora(escrito);
  const falla = escrito === null ? null : leida === null ? 'Escribila así: 13:25.' : todaviaNoEs({ ...borrador, hora: leida }, hoy, ahora) ? `Hoy todavía no son las ${enHora(leida)}.` : null;
  const vigente: Cuando = leida !== null && falla === null ? { ...borrador, hora: leida } : borrador;
  const mover = (cambio: (b: Cuando) => Cuando) => {
    setTocado(true);
    setBorrador(sinPasarDeAhora(cambio(vigente), hoy, ahora));
    setEscrito(null);
  };
  // Otro día no borra lo escrito: las 21:00 que hoy no llegaron, ayer sí.
  const cambiarElDia = (fecha: string) => {
    setTocado(true);
    setBorrador((b) => (escrito === null ? sinPasarDeAhora({ ...b, fecha }, hoy, ahora) : { ...b, fecha }));
  };
  const dias = diasParaElegir(hoy, desde);
  const hayAnotados = dias.some((d) => conLaComida.includes(d));
  return (
    <Hoja visible={visible} titulo="¿Cuándo fue?" nota={dias.length === DIAS_PARA_ELEGIR || !desde ? 'Sirve para cargar lo de ayer o corregir la hora.' : `Se puede anotar desde el ${fechaCorta(desde)}, cuando empezó tu plan.`} alCerrar={alCerrar}>
      <View style={estilos.dias} accessibilityRole="radiogroup" accessibilityLabel="Día">
        {dias.map((d) => {
          const nombre = d === hoy || d === sumarDias(hoy, -1) ? diaCorto(d, hoy, diaDeLaSemana) : `${enMayuscula(diaDeLaSemana(d))} ${Number(d.slice(8, 10))}`;
          const anotado = conLaComida.includes(d);
          return (
            <Boton
              key={d}
              texto={diaCorto(d, hoy, diaDeLaSemana)}
              etiqueta={anotado ? `${nombre}, ya la anotaste` : nombre}
              icono={anotado ? 'tilde' : undefined}
              elegido={borrador.fecha === d}
              deshabilitado={anotado}
              alTocar={() => cambiarElDia(d)}
            />
          );
        })}
      </View>
      {hayAnotados ? (
        <Texto clase="nota" color="tenue">
          Los días con tilde ya tienen esta comida.
        </Texto>
      ) : null}
      <View style={estilos.hora}>
        <Boton texto="− 1 h" etiqueta="Una hora antes" alto="chico" style={estilos.unaHora} alTocar={() => mover((b) => moverLaHora(b, -UNA_HORA, hoy, ahora))} deshabilitado={vigente.hora <= 0} />
        <BotonRedondo icono="guion" etiqueta="Un cuarto de hora antes" alTocar={() => mover((b) => moverLaHora(b, -1, hoy, ahora))} deshabilitado={vigente.hora <= 0} />
        <TextInput
          value={escrito ?? enHora(borrador.hora)}
          onChangeText={(t) => {
            setTocado(true);
            setAvisar(false);
            setEscrito(t);
          }}
          onBlur={() => {
            setAvisar(true);
            if (falla === null) {
              setBorrador(vigente);
              setEscrito(null);
            }
          }}
          selectTextOnFocus
          keyboardType="number-pad"
          returnKeyType="done"
          maxLength={8}
          accessibilityLabel={`Hora, ${enHora(vigente.hora)}`}
          accessibilityHint="Tocá para escribirla"
          accessibilityLiveRegion="polite"
          maxFontSizeMultiplier={LETRA_MAXIMA}
          underlineColorAndroid="transparent"
          selectionColor={COLOR.accion}
          style={[CLASES.cifraGrande, estilos.cifra, avisar && falla ? estilos.cifraConError : null]}
        />
        <BotonRedondo icono="mas" etiqueta="Un cuarto de hora después" alTocar={() => mover((b) => moverLaHora(b, 1, hoy, ahora))} deshabilitado={estaAlTope(vigente, hoy, ahora)} />
        <Boton texto="+ 1 h" etiqueta="Una hora después" alto="chico" style={estilos.unaHora} alTocar={() => mover((b) => moverLaHora(b, UNA_HORA, hoy, ahora))} deshabilitado={estaAlTope(vigente, hoy, ahora)} />
      </View>
      {avisar && falla ? (
        <Texto clase="nota" color="error" accessibilityRole="alert" style={estilos.fallaDeLaHora}>
          {falla}
        </Texto>
      ) : null}
      <View style={estilos.dias}>
        {habitual !== null ? <Boton texto={`La de siempre, ${enHora(habitual)}`} alTocar={() => mover((b) => ({ ...b, hora: habitual }))} /> : null}
        <Boton
          texto="Ahora"
          icono="reloj"
          deshabilitado={conLaComida.includes(hoy)}
          alTocar={() => {
            alElegir(null);
            alCerrar();
          }}
        />
      </View>
      <Boton
        texto="Listo"
        tipo="principal"
        alto="grande"
        alTocar={() => {
          // Con una hora que no se entiende, o que no llegó, no se cierra: se perdería sin decirlo.
          if (falla !== null) return setAvisar(true);
          alElegir(tocado ? sinPasarDeAhora(vigente, hoy, ahora) : cuando);
          alCerrar();
        }}
      />
    </Hoja>
  );
}

// ─── Registrar y confirmar ──────────────────────────────────────────────────────────────────────

export interface FalloDeRegistro {
  readonly texto: string;
  /** Si conviene ofrecer «Reintentar» con el mismo pedido. */
  readonly reintentar: boolean;
}

export interface PlanParaRegistrar {
  readonly planId: string;
  readonly diaTipoId: string;
  /** El día en que empezó a regir. */
  readonly desde: string;
}

/**
 * Las dos escrituras de Inicio: registrar la opción (rápido, sin cantidades) y confirmar las porciones del plan.
 * `alCambiar` vuelve a leer lo que la pantalla muestra; `accesoRetirado` retira el contenido si la API responde que eso ya
 * no es de la persona.
 */
export function useRegistroDesdeInicio({
  token,
  sesionPerdida,
  accesoRetirado,
  alCambiar,
}: {
  token: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  accesoRetirado: (r: Resultado<unknown>) => boolean;
  alCambiar: () => void;
}) {
  const [ocupado, setOcupado] = useState<'registrar' | 'confirmar' | null>(null);
  const [fallo, setFallo] = useState<FalloDeRegistro | null>(null);
  const montada = useRef(true);
  useEffect(() => {
    montada.current = true;
    return () => {
      montada.current = false;
    };
  }, []);

  /**
   * La opción, en ese día y a esa hora. `fecha` es el día civil de `instante`. Sin `consumo` es el registro rápido de
   * «Comí esto»: la persona dijo qué opción comió, no cuánto, y lo previsto no pasa a consumido.
   */
  async function registrar(
    plan: PlanParaRegistrar,
    comida: Pick<ComidaDelPlan, 'mealId'>,
    opcion: Pick<OpcionDelPlan, 'optionId'>,
    cuando: { readonly fecha: string; readonly instante: string } | null,
    hoy: string,
    consumo: ConsumoEntrada = { status: 'UNCONFIRMED' },
  ): Promise<RegistroDeComida | null> {
    const cuerpo: RegistrarComidaRequest = {
      kind: 'PLAN_OPTION',
      activePlanId: plan.planId,
      dayTypeId: plan.diaTipoId,
      mealId: comida.mealId,
      optionId: opcion.optionId,
      occurredAt: cuando?.instante ?? ahoraEnElServidor(),
      consumption: consumo,
      observation: null,
    };
    const fecha = cuando?.fecha ?? hoy;
    setOcupado('registrar');
    setFallo(null);
    const r = await registrarComida(token, intentoDeLaComida(token, fecha, comida.mealId), cuerpo);
    if (!montada.current) return null;
    setOcupado(null);
    if (sesionPerdida(r)) return null;
    if (r.ok) {
      alCambiar();
      return r.datos.data;
    }
    if (accesoRetirado(r)) return null;
    if (esIncierto(r)) setFallo({ texto: COPY_NUTRICION.noPudimosConfirmar, reintentar: true });
    else if (r.tipo === 'API' && r.codigo === 'EXECUTION_ALREADY_REGISTERED_INCOMPATIBLY') {
      setFallo({ texto: fecha === hoy ? COPY_NUTRICION.yaRegistrada : 'Esa comida ya está registrada ese día.', reintentar: false });
      alCambiar();
    } else if (r.tipo === 'API' && r.codigo === 'NUTRITION_EXECUTION_INVALID') {
      // La hora elegida quedó después del reloj del servidor: se corrige acá mismo, en «¿Cuándo fue?». Cualquier otro
      // rechazo es que la comida ya no es la del plan vigente: se vuelve a leer.
      const futura = r.issues.some((i) => i.code === 'OCCURRED_AT_IN_FUTURE');
      setFallo({ texto: futura ? TEXTOS_DE_LA_COMIDA.horaQueNoLlego : TEXTOS_DE_LA_COMIDA.cambioElPlan, reintentar: false });
      if (!futura) alCambiar();
    } else {
      setFallo({ texto: falloDe(r).mensaje, reintentar: false });
      // El plan pudo cambiar mientras la pantalla estaba abierta: se vuelve a leer.
      if (r.tipo === 'API' && r.codigo === 'ACTIVE_PLAN_REQUIRED') alCambiar();
    }
    return null;
  }

  /** Cuánto comió de lo que ya registró. Sin `consumo`, las porciones del plan: pasan a consumidas porque lo confirmó. */
  async function confirmarPorciones(registro: Pick<RegistroDeComida, 'recordId' | 'version'>, consumo: ConsumoEntrada = { status: 'PLAN_PORTIONS' }): Promise<RegistroDeComida | null> {
    setOcupado('confirmar');
    setFallo(null);
    const r = await rectificarCantidades(token, registro, { consumption: consumo, expectedVersion: registro.version });
    if (!montada.current) return null;
    setOcupado(null);
    if (sesionPerdida(r)) return null;
    if (r.ok) {
      alCambiar();
      return r.datos.data;
    }
    if (accesoRetirado(r)) return null;
    if (esIncierto(r)) setFallo({ texto: COPY_NUTRICION.noPudimosConfirmar, reintentar: true });
    else {
      setFallo({ texto: falloDe(r).mensaje, reintentar: false });
      alCambiar();
    }
    return null;
  }

  return { ocupado, fallo, registrar, confirmarPorciones, olvidarElFallo: () => setFallo(null) } as const;
}

/** Los textos de los botones de una comida, juntos: los que ya tiene BE y los propios del aro. */
export const TEXTOS_DE_LA_COMIDA = {
  comiEsto: 'Comí esto',
  horaQueNoLlego: 'Esa hora todavía no llegó. Tocá la hora y elegí otra.',
  cambioElPlan: 'Tu plan cambió mientras lo mirabas. Ya está actualizado: elegí de nuevo.',
  yaLaComi: 'Ya la comí',
  otraOpcion: 'Otra opción',
  otraOpcionParaLeer: (i: number, n: number) => `Ver otra opción del plan, ${i} de ${n}`,
  verElDetalle: 'Ver el detalle',
  comiAlgoDistinto: COPY_REGISTRO_DE_COMIDAS.comiAlgoDiferente,
  comiLaPorcion: COPY_REGISTRO_DE_COMIDAS.comiLasPorcionesDelPlan,
  otraCantidad: 'Otra cantidad',
  queSigue: 'Qué sigue',
  corregir: 'Corregir',
  sinCantidades: 'Sin cantidades: todavía no suma al día.',
  sinOpciones: COPY_REGISTRO_DE_COMIDAS.sinOpciones,
} as const;

const estilos = estilosPorTema((C) => ({
  dias: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  // Se reparte el ancho: con un aire fijo, a 375 los dos botones de una hora se salían de la hoja.
  hora: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'center', width: '100%', maxWidth: 420, gap: 6, paddingVertical: ESPACIO.chico },
  unaHora: { paddingHorizontal: 10, minWidth: 48, flexShrink: 1 },
  // La línea de abajo dice que se puede escribir, como en los números de la sesión. El alto lo da la letra.
  cifra: { width: 104, padding: 0, margin: 0, color: C.tinta, textAlign: 'center', outlineStyle: 'solid', outlineWidth: 0, borderBottomWidth: 1, borderBottomColor: C.bordeControl },
  cifraConError: { borderBottomColor: C.error },
  fallaDeLaHora: { textAlign: 'center' },
}));
