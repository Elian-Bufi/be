/**
 * «Tu día», en Inicio: los pasos, el peso, el sueño y la nota para el profesional, en cuatro cuadros. Cada uno dice lo de
 * hoy y, debajo, sus últimos siete días. Tocar cualquiera abre la hoja del día, con los cuatro (`hoja-del-dia.tsx`).
 *
 * - **Lo que falta va punteado** y dice «Cargar»: no es un cero, no insiste y no cuenta como pendiente.
 * - **Al guardar**, los cuadros que cambiaron dicen «Guardado» unos segundos.
 * - El dato se muestra sin calificarlo: ni metas, ni rachas, ni porcentajes. Quién lo ve está en «Tus últimos 14 días».
 * - Sin nada cargado en catorce días, abajo va el ejemplo (DL-211).
 */
import { COPY_REGISTRO_DIARIO as C, CUANDO_EN_LA_APP, diaDelRegistroDeEjemplo, textoDelDato, valorDelDato, type DiaDelRegistro, type MiRegistroDiarioResponse } from '@be/domain';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useEjemplosVisibles } from '../../ejemplo';
import { seMuestraElEjemplo, vacioDeLaLista } from '../../ejemplos-en-el-telefono';
import type { Ir } from '../../navegacion';
import { useMiRegistroDiario } from '../../pantallas/inicio-registro-diario';
import { COPY_DE_TU_DIA, NOMBRE_DEL_DATO, notaDelDia, tiraDelDato } from '../../registro-diario-en-el-telefono';
import { Boton, type ConPuntero } from '../boton';
import { Ejemplo } from '../ejemplo';
import { Icono } from '../icono';
import { Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { faltaElA3, NoSePudo, SinA3, SinActualizar, Verificando } from './bloques';
import { HojaDelDia, ICONO_DEL_CAMPO, type DiaAbierto } from './hoja-del-dia';
import { CAMPOS_DEL_DIA, partesDelValor, type CampoDelDia } from './lo-del-dia';
import type { AlPerderLaSesion } from './sesion';
import { TiraDeDias } from './tira-de-dias';

/** Cuánto queda a la vista «Guardado». */
const DURACION_DEL_GUARDADO = 3000;
const ALTO_DE_LA_TIRA = 26;

export function TuDia({ token, sesionPerdida, yaPideLaSalud, ir }: { readonly token: string; readonly sesionPerdida: AlPerderLaSesion; /** Arriba ya se dijo que falta el permiso de datos de salud. */ readonly yaPideLaSalud: boolean; readonly ir: Ir }) {
  const { r, cargar, sinActualizar } = useMiRegistroDiario(token, sesionPerdida);
  const [abierto, setAbierto] = useState<DiaAbierto | null>(null);
  const [guardados, setGuardados] = useState<readonly CampoDelDia[]>([]);
  const visibles = useEjemplosVisibles();
  useEffect(() => {
    if (guardados.length === 0) return;
    const reloj = setTimeout(() => setGuardados([]), DURACION_DEL_GUARDADO);
    return () => clearTimeout(reloj);
  }, [guardados]);

  if (r && faltaElA3(r) && yaPideLaSalud) return null;
  if (!r?.ok) {
    return (
      <Seccion titulo={COPY_DE_TU_DIA.titulo}>
        {!r ? <Verificando /> : faltaElA3(r) ? <SinA3 texto={C.necesitaA3} ir={ir} /> : <NoSePudo falla={r} reintentar={() => void cargar()} />}
      </Seccion>
    );
  }
  const datos = r.datos.data;
  return (
    <Seccion titulo={COPY_DE_TU_DIA.titulo} alLado={<Boton texto="Últimos 14 días" etiqueta={C.verLosUltimosDias} alto="chico" icono="derecha" iconoAlFinal alTocar={() => ir({ nombre: 'mi-registro-diario' })} />}>
      <Cuadros datos={datos} guardados={guardados} alTocar={(campo) => setAbierto({ fecha: datos.today, campo })} />
      {seMuestraElEjemplo(vacioDeLaLista({ tipo: 'listo', datos: datos.days }), visibles) ? (
        <Ejemplo cuando={CUANDO_EN_LA_APP.registroDiario}>
          <Cuadros datos={{ ...datos, days: [diaDelRegistroDeEjemplo(datos.today)] }} sinLaNota />
        </Ejemplo>
      ) : null}
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
      <HojaDelDia
        token={token}
        datos={datos}
        abierto={abierto}
        sesionPerdida={sesionPerdida}
        recargar={cargar}
        alCerrar={() => setAbierto(null)}
        alGuardar={(cambios) => {
          setAbierto(null);
          setGuardados(cambios);
          void cargar();
        }}
      />
    </Seccion>
  );
}

function Cuadros({
  datos,
  guardados = [],
  sinLaNota = false,
  alTocar,
}: {
  readonly datos: Pick<MiRegistroDiarioResponse['data'], 'today' | 'days'>;
  readonly guardados?: readonly CampoDelDia[];
  readonly sinLaNota?: boolean;
  readonly alTocar?: (campo: CampoDelDia) => void;
}) {
  const dia = datos.days.find((d) => d.date === datos.today) ?? null;
  return (
    <View style={estilos.cuadros}>
      {CAMPOS_DEL_DIA.filter((c) => !sinLaNota || c !== 'nota').map((campo) => (
        <Cuadro key={campo} campo={campo} dia={dia} datos={datos} guardado={guardados.includes(campo)} alTocar={alTocar ? () => alTocar(campo) : undefined} />
      ))}
    </View>
  );
}

function Cuadro({
  campo,
  dia,
  datos,
  guardado,
  alTocar,
}: {
  readonly campo: CampoDelDia;
  readonly dia: DiaDelRegistro | null;
  readonly datos: Pick<MiRegistroDiarioResponse['data'], 'today' | 'days'>;
  readonly guardado: boolean;
  readonly alTocar?: () => void;
}) {
  const nota = campo === 'nota' ? notaDelDia(dia) : null;
  const valor = campo === 'nota' ? null : valorDelDato(dia, campo);
  const texto = campo === 'nota' ? nota : valor === null ? null : textoDelDato(campo, valor);
  const falta = texto === null;
  const tira = campo === 'nota' ? null : tiraDelDato(datos.today, datos.days, campo);
  // Sin un solo dato en la semana, siete huecos no dicen nada: la tira aparece con el primero.
  const conTira = tira !== null && tira.dias.some((d) => d.altura !== null);
  const etiqueta = campo === 'nota' ? C.notaParaLeer(nota) : `${C.paraLeer(NOMBRE_DEL_DATO[campo], texto)}${conTira ? ` ${tira.paraLeer}` : ''}`;
  const adentro = (
    <>
      <View style={estilos.cabeza}>
        <Icono nombre={ICONO_DEL_CAMPO[campo]} tamano={18} color="tenue" />
        <Texto clase="notaFuerte" color="tenue" style={estilos.nombre} numberOfLines={1}>
          {campo === 'nota' ? 'Para tu profe' : NOMBRE_DEL_DATO[campo]}
        </Texto>
      </View>
      {falta ? (
        <View style={estilos.cargar}>
          <Icono nombre="mas" tamano={16} color="tinta" />
          <Texto clase="botonChico">{campo === 'nota' ? 'Escribir' : C.cargar}</Texto>
        </View>
      ) : campo === 'nota' ? (
        <Texto clase="nota" numberOfLines={3}>
          {texto}
        </Texto>
      ) : (
        <Valor texto={texto} />
      )}
      {guardado ? (
        <View style={estilos.guardado}>
          <Icono nombre="tilde" tamano={18} color="exito" />
          <Texto clase="notaFuerte">{COPY_DE_TU_DIA.guardado}</Texto>
        </View>
      ) : conTira ? (
        <View style={estilos.alPie}>
          <TiraDeDias dato={tira.dato} dias={tira.dias} alto={ALTO_DE_LA_TIRA} hoy={datos.today} />
        </View>
      ) : null}
    </>
  );
  const caja = [estilos.cuadro, falta && estilos.faltante];
  if (!alTocar) return <View style={caja}>{adentro}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={etiqueta} onPress={alTocar} style={({ pressed, hovered }: ConPuntero) => [...caja, hovered && estilos.encima, pressed && estilos.apretado]}>
      {adentro}
    </Pressable>
  );
}

/** «7 h 30 min» con los números grandes y las unidades chicas. */
export function Valor({ texto }: { readonly texto: string }) {
  return (
    <Texto clase="cifra" numberOfLines={1}>
      {partesDelValor(texto).map((p, i) =>
        p.esNumero ? (
          p.texto
        ) : (
          <Texto key={i} clase="nota" color="tenue">
            {p.texto}
          </Texto>
        ),
      )}
    </Texto>
  );
}

const estilos = estilosPorTema((K) => ({
  cuadros: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.medio },
  // De a dos, también en la computadora: en su media pantalla entraban tres y la nota quedaba sola en otro renglón.
  cuadro: { flexGrow: 1, flexShrink: 1, flexBasis: '45%', minHeight: 96, gap: ESPACIO.chico, padding: 14, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: K.linea, backgroundColor: K.superficie },
  faltante: { borderStyle: 'dashed', borderColor: K.lineaFuerte, backgroundColor: 'transparent' },
  encima: { backgroundColor: K.superficieAlta },
  apretado: { opacity: 0.6 },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  nombre: { flex: 1 },
  // Se toca el cuadro entero; esto dice qué pasa al tocarlo.
  cargar: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: ESPACIO.medio, borderRadius: RADIO.pildora, borderWidth: 1, borderColor: K.bordeBoton },
  alPie: { marginTop: 'auto' },
  guardado: { marginTop: 'auto', minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 6 },
}));
