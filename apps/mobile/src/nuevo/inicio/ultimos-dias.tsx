/**
 * «Tus últimos 14 días»: lo que la persona cargó cada día, en tres tiras con su escala dicha y, al lado, la lista de días.
 *
 * - **Cada tira dice entre qué valores se mueve.** Las barras arrancan de cero; el peso, un kilo por debajo del menor, para
 *   que cien gramos no ocupen todo el alto. Pasar por un día, o tocarlo, dice su valor.
 * - **La lista** es lo mismo, día por día, con la nota que se escribió. Tocar un día abre su hoja y se corrige ahí.
 * - **Quién lo ve** está acá, una vez, con la puerta para cambiarlo.
 * - Lo que falta es un hueco, nunca un cero. Sin metas, rachas ni comparaciones.
 */
import { COPY_REGISTRO_DIARIO as C, textoDelDato, ultimosDiasCiviles, type DatoDelRegistroDiario, type DiaDelRegistro, type MiRegistroDiarioResponse } from '@be/domain';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { fechaCorta, fechaLarga } from '../../formato';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useMiRegistroDiario } from '../../pantallas/inicio-registro-diario';
import { COPY_DE_TU_DIA, lineaDeQuienLoVe, NOMBRE_DEL_DATO, notaDelDia } from '../../registro-diario-en-el-telefono';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton, type ConPuntero } from '../boton';
import { Columnas } from '../columnas';
import { Icono } from '../icono';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { faltaElA3, NoSePudo, SinA3, SinActualizar, Verificando } from './bloques';
import { HojaDelDia, ICONO_DEL_CAMPO, type DiaAbierto } from './hoja-del-dia';
import { resumenDelDia, tiraLarga } from './lo-del-dia';
import { TiraDeDias } from './tira-de-dias';

const DATOS: readonly DatoDelRegistroDiario[] = ['pasos', 'peso', 'sueno'];
const ALTO = 72;

export function PantallaDeUltimosDiasNueva({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  useTituloFijo(C.tusUltimosDias, true);
  useAyudaDeLaPantalla(null);
  const { r, cargar, sinActualizar } = useMiRegistroDiario(token, sesionPerdida);
  const [abierto, setAbierto] = useState<DiaAbierto | null>(null);
  const [guardado, setGuardado] = useState<string | null>(null);
  useEffect(() => {
    if (!guardado) return;
    const reloj = setTimeout(() => setGuardado(null), 3000);
    return () => clearTimeout(reloj);
  }, [guardado]);

  if (!r) return <Verificando />;
  if (!r.ok) return faltaElA3(r) ? <SinA3 texto={C.necesitaA3} ir={ir} /> : <NoSePudo falla={r} reintentar={() => void cargar()} />;
  const datos = r.datos.data;
  const fechas = ultimosDiasCiviles(datos.today);
  const nadaCargado = datos.days.every((d) => resumenDelDia(d) === null && notaDelDia(d) === null);
  return (
    <View style={estilos.pantalla}>
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
      <Columnas
        parte="50%"
        separacion={ESPACIO.grande}
        primera={
          <>
            {nadaCargado ? <Aviso titulo="Todavía no cargaste ningún día" texto="Tocá un día de la lista para empezar." icono="hoy" /> : DATOS.map((dato) => <Tira key={dato} dato={dato} datos={datos} />)}
            {nadaCargado ? null : (
              <Texto clase="nota" color="tenue">
                Los puntitos son días sin cargar. El peso es el de tu balanza.
              </Texto>
            )}
          </>
        }
        segunda={
          <>
            <Seccion titulo="Día por día" primera>
              <View>
                {fechas.map((fecha) => (
                  <Dia key={fecha} fecha={fecha} hoy={datos.today} dia={datos.days.find((d) => d.date === fecha) ?? null} guardado={guardado === fecha} alTocar={() => setAbierto({ fecha, campo: null })} />
                ))}
              </View>
            </Seccion>
            <Seccion titulo="Quién lo ve">
              <Texto clase="lectura" color="tenue">
                {lineaDeQuienLoVe(datos.sharing)}
              </Texto>
              <Boton texto="Ver quién ve qué" icono="ver" alTocar={() => ir({ nombre: 'quien-ve-que' })} style={estilos.suelto} />
            </Seccion>
          </>
        }
      />
      <HojaDelDia
        token={token}
        datos={datos}
        abierto={abierto}
        sesionPerdida={sesionPerdida}
        recargar={cargar}
        alCerrar={() => setAbierto(null)}
        alGuardar={() => {
          setGuardado(abierto?.fecha ?? null);
          setAbierto(null);
          void cargar();
        }}
      />
    </View>
  );
}

function Tira({ dato, datos }: { readonly dato: DatoDelRegistroDiario; readonly datos: MiRegistroDiarioResponse['data'] }) {
  const [mirado, setMirado] = useState<string | null>(null);
  const t = tiraLarga(datos.today, datos.days, dato);
  const cual = mirado ?? t.ultimo;
  const valor = t.dias.find((d) => d.fecha === cual)?.valor ?? null;
  return (
    <View style={estilos.tarjeta}>
      <View accessible accessibilityLabel={`${NOMBRE_DEL_DATO[dato]}. ${t.entre}. ${t.paraLeer}`} style={estilos.cabeza}>
        <Icono nombre={ICONO_DEL_CAMPO[dato]} tamano={20} color="tenue" />
        <View style={estilos.crece}>
          <Texto clase="nombre">{NOMBRE_DEL_DATO[dato]}</Texto>
          <Texto clase="nota" color="tenue">
            {t.entre}
          </Texto>
        </View>
        {cual ? (
          <View style={estilos.lectura}>
            <Texto clase="dato">{valor === null ? COPY_DE_TU_DIA.sinDato : textoDelDato(dato, valor)}</Texto>
            <Texto clase="datoChico" color="tenue">
              {cual === datos.today ? 'hoy' : fechaCorta(cual)}
            </Texto>
          </View>
        ) : null}
      </View>
      {t.ultimo ? (
        <>
          <TiraDeDias dato={dato} dias={t.dias} alto={ALTO} hoy={datos.today} mirado={cual} alMirar={setMirado} />
          <View style={estilos.puntas} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
            <Texto clase="datoChico" color="tenue">
              {fechaCorta(t.dias[0]!.fecha)}
            </Texto>
            <Texto clase="datoChico" color="tenue">
              hoy
            </Texto>
          </View>
        </>
      ) : null}
    </View>
  );
}

function Dia({ fecha, hoy, dia, guardado, alTocar }: { readonly fecha: string; readonly hoy: string; readonly dia: DiaDelRegistro | null; readonly guardado: boolean; readonly alTocar: () => void }) {
  const nombre = fecha === hoy ? `Hoy, ${fechaLarga(fecha).toLocaleLowerCase('es-AR')}` : fechaLarga(fecha);
  const datos = resumenDelDia(dia);
  const nota = notaDelDia(dia);
  const dice = datos ?? (nota ? null : 'Sin datos');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[nombre, dice, nota ? `Nota: ${nota}` : null, 'Tocá para cargar o corregir'].filter(Boolean).join('. ')} onPress={alTocar} style={({ pressed, hovered }: ConPuntero) => [estilos.dia, hovered && estilos.encima, pressed && estilos.apretado]}>
      <View style={estilos.crece}>
        <Texto clase="nombre">{nombre}</Texto>
        {dice ? (
          <Texto clase="nota" color="tenue">
            {dice}
          </Texto>
        ) : null}
        {nota ? (
          <View style={estilos.nota}>
            <Icono nombre="texto" tamano={16} color="tenue" />
            <Texto clase="nota" numberOfLines={2} style={estilos.crece}>
              {nota}
            </Texto>
          </View>
        ) : null}
      </View>
      {guardado ? (
        <View style={estilos.guardado}>
          <Icono nombre="tilde" tamano={18} color="exito" />
          <Texto clase="notaFuerte">{COPY_DE_TU_DIA.guardado}</Texto>
        </View>
      ) : (
        <Icono nombre={datos || nota ? 'derecha' : 'mas'} tamano={18} color="tenue" />
      )}
    </Pressable>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.normal },
  tarjeta: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: K.linea, backgroundColor: K.superficie },
  cabeza: { flexDirection: 'row', alignItems: 'flex-start', gap: ESPACIO.chico },
  crece: { flex: 1, minWidth: 0 },
  lectura: { alignItems: 'flex-end' },
  puntas: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  dia: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.medio, borderTopWidth: 1, borderTopColor: K.suave },
  encima: { backgroundColor: K.velo },
  apretado: { opacity: 0.6 },
  nota: { flexDirection: 'row', gap: 6, marginTop: 4 },
  guardado: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  suelto: { alignSelf: 'flex-start' },
}));
