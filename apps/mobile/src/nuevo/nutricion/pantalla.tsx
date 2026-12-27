/**
 * Nutrición: «Hoy · Plan · Registros». La raíz decide qué pestaña y qué día se miran, y nada más; cada pestaña lee lo suyo.
 *
 * - La pestaña se recuerda con la clave de siempre, y tocar «Nutrición» otra vez en la barra vuelve a Hoy, arriba de todo.
 * - Desde Inicio se llega con una comida pedida: Hoy abre en esa, una vez; después manda lo que se elija acá.
 * - Las flechas de arriba van a los seis días anteriores, para ver y completar.
 */
import { COPY_NUTRICION, COPY_REGISTRO_DE_COMIDAS } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { diaDeLaSemana } from '../../formato';
import { memoria, useSeleccionRecordada } from '../../lecturas';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { useAlPedirHoy, VISTA_RECORDADA } from '../../volver-a-hoy';
import { BotonRedondo } from '../boton';
import { DIAS_PARA_ELEGIR, enMayuscula, lugarAlVolver, type LugarEnInicio } from '../inicio/cuando';
import { sumarDias } from '../inicio/dia';
import { Pestanas } from '../pestanas';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { HoyNuevo } from './hoy';
import { PlanDeNutricion } from './plan';
import { RegistrosDeNutricion } from './registros';

type Vista = 'HOY' | 'PLAN' | 'REGISTROS';
const VISTAS: readonly { readonly valor: Vista; readonly texto: string }[] = [
  { valor: 'HOY', texto: COPY_REGISTRO_DE_COMIDAS.hoy },
  { valor: 'PLAN', texto: COPY_REGISTRO_DE_COMIDAS.plan },
  { valor: 'REGISTROS', texto: COPY_REGISTRO_DE_COMIDAS.registros },
];

const AYUDAS = {
  HOY: {
    titulo: 'Cómo registrar una comida',
    pasos: [
      { titulo: 'Elegí la comida', texto: 'Tocala en la tira de arriba. Si tiene varias opciones, pasalas con las flechas o arrastrando el plato: mirar una opción no la registra.' },
      { titulo: 'Decí cuánto', texto: 'Con menos y más cambiás la porción de a un cuarto; el aro del plato la muestra. En «Receta» ves las cantidades para esa porción.' },
      { titulo: 'Registrala', texto: '«Comí 1 porción» la suma al día. Con «No sé cuánto» queda registrada sin sumar, y la completás cuando quieras.' },
      { titulo: 'Si fue otra cosa', texto: 'Con «Comí algo diferente» lo contás con una foto, con palabras o con las dos.' },
      { titulo: 'Otro día', texto: 'Con las flechas de arriba vas a los seis días anteriores, para ver o completar lo que faltó.' },
    ],
  },
  PLAN: {
    titulo: 'Cómo leer tu plan',
    pasos: [
      { titulo: 'Lo indicado por día', texto: 'Son las kcal y los macros que indicó tu profesional para un día entero.' },
      { titulo: 'Las opciones', texto: 'Cada comida tiene las suyas. Tocá una para ver sus ingredientes y cómo se prepara.' },
    ],
  },
  REGISTROS: {
    titulo: 'Cómo leer tus registros',
    pasos: [
      { titulo: 'El gráfico', texto: 'Cada punto es un día con cantidades. Los días sin registro quedan vacíos: no cuentan como cero.' },
      { titulo: 'La línea cortada', texto: 'Es lo que indica tu plan de ahora, desde el día en que se activó.' },
      { titulo: 'Los días', texto: 'Abajo está cada día con lo que registraste. Tocá un registro para verlo o corregirlo.' },
    ],
  },
} as const;

export function PantallaDeNutricionNueva({
  token,
  salir,
  ir,
  subir,
  accion,
  comida,
  llevarA,
}: {
  token: string;
  salir: (m: Salida) => void;
  ir: Ir;
  subir: () => void;
  accion?: 'registrar';
  comida?: string;
  llevarA?: (y: number) => void;
}) {
  const sesionPerdida = useSesionPerdida(salir);
  const hoy = useDiaDeLaApi();
  const [vista, setVista] = useSeleccionRecordada<Vista>(token, VISTA_RECORDADA.nutricion, 'HOY');

  // El día que se mira vale un rato, como el lugar de Inicio: al volver de un detalle, la pantalla queda donde estaba.
  const claveDelLugar = `nutricion:lugar:${hoy}`;
  const [otroDia, setOtroDia] = useState<string | null>(() => (accion ? null : (lugarAlVolver(memoria.leerSeleccion<LugarEnInicio>(token, claveDelLugar) ?? null, Date.now())?.dia ?? null)));
  useEffect(() => {
    memoria.recordarSeleccion<LugarEnInicio>(token, claveDelLugar, { dia: otroDia, clave: null, cuando: null, guardado: Date.now() });
  }, [token, claveDelLugar, otroDia]);
  const primero = sumarDias(hoy, -(DIAS_PARA_ELEGIR - 1));
  const fecha = otroDia !== null && otroDia < hoy && otroDia >= primero ? otroDia : hoy;

  // Lo que pidió Inicio vale hasta que la persona elige algo acá.
  const pedido = useRef(accion);
  const pedida = useRef(comida ?? null);
  const olvidarElPedido = () => {
    pedido.current = undefined;
    pedida.current = null;
  };
  useEffect(() => {
    if (pedido.current === 'registrar') setVista('HOY');
  }, [setVista]);
  const visible: Vista = pedido.current === 'registrar' ? 'HOY' : vista;

  const verElDia = (dia: string) => {
    olvidarElPedido();
    setOtroDia(dia === hoy ? null : dia);
  };
  const elegirVista = (v: Vista) => {
    olvidarElPedido();
    setVista(v);
    subir();
  };
  useAlPedirHoy(
    'nutricion',
    useCallback(() => {
      setVista('HOY');
      setOtroDia(null);
      llevarA?.(0);
    }, [setVista, llevarA]),
  );
  useTituloFijo(COPY_NUTRICION.pestana, true);
  useAyudaDeLaPantalla(AYUDAS[visible]);

  return (
    <View style={estilos.pantalla}>
      <Pestanas etiqueta={COPY_REGISTRO_DE_COMIDAS.queVer} opciones={VISTAS} valor={visible} alElegir={elegirVista} alLado={visible === 'HOY' ? <DiaQueSeMira fecha={fecha} hoy={hoy} primero={primero} alElegir={verElDia} /> : null} />
      {visible === 'HOY' ? <HoyNuevo key={fecha} token={token} sesionPerdida={sesionPerdida} ir={ir} hoy={hoy} fecha={fecha} verElDia={verElDia} pedida={fecha === hoy ? pedida.current : null} /> : null}
      {visible === 'PLAN' ? <PlanDeNutricion token={token} sesionPerdida={sesionPerdida} ir={ir} /> : null}
      {visible === 'REGISTROS' ? (
        <RegistrosDeNutricion
          token={token}
          sesionPerdida={sesionPerdida}
          ir={ir}
          primerDiaParaCompletar={primero}
          verElDia={(dia) => {
            verElDia(dia);
            setVista('HOY');
            subir();
          }}
        />
      ) : null}
    </View>
  );
}

/** «‹ Jue 24 ›»: el día que se mira. La flecha de la derecha se apaga en hoy: lo que viene no se registra. */
function DiaQueSeMira({ fecha, hoy, primero, alElegir }: { readonly fecha: string; readonly hoy: string; readonly primero: string; readonly alElegir: (dia: string) => void }) {
  const texto = fecha === hoy ? 'Hoy' : `${enMayuscula(diaDeLaSemana(fecha)).slice(0, 3)} ${Number(fecha.slice(8, 10))}`;
  return (
    <View style={estilos.dia}>
      <BotonRedondo icono="izquierda" borde={false} etiqueta="El día anterior" alTocar={() => alElegir(sumarDias(fecha, -1))} deshabilitado={fecha <= primero} />
      <Texto clase="notaFuerte" style={estilos.nombreDelDia} accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.5}>
        {texto}
      </Texto>
      <BotonRedondo icono="derecha" borde={false} etiqueta="El día siguiente" alTocar={() => alElegir(sumarDias(fecha, 1))} deshabilitado={fecha >= hoy} />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.medio },
  dia: { flexDirection: 'row', alignItems: 'center', marginRight: -ESPACIO.medio },
  // Ancho fijo: las flechas no se corren bajo el dedo al pasar de «Hoy» a «Mié 24».
  nombreDelDia: { minWidth: 48, textAlign: 'center' },
}));
