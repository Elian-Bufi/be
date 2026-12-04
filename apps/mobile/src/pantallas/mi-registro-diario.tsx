/**
 * «Tus últimos 14 días» (DL-209): el registro diario de la persona, un día por fila, del más nuevo al más viejo, con sus
 * pasos, su peso y sus horas de sueño. Un día sin el dato dice «Cargar» (un faltante no es un cero). Cada dato se toca para
 * cargarlo o corregirlo con el mismo campo que la tarjeta «Hoy» de Inicio. La misma lectura (API-DIA-01) y la misma clave.
 * Sin metas, rachas ni comparaciones: el dato y su fecha.
 *
 * DL-225: debajo de los tres datos de cada día, su nota para el profesional (o «Escribir una nota»), con el mismo campo que
 * «Tu día»; el día que tiene nota lo dice en su fecha («· Con nota»).
 */
import { COPY_REGISTRO_DIARIO as C, filasDelRegistroDiario, type DatoDelRegistroDiario } from '@be/domain';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { SinActualizar } from '../estados';
import { fechaCivil } from '../formato';
import { useSesionPerdida, type Ir, type Salida } from '../navegacion';
import { diasConNota, lineaDeQuienLaVe, lineaDeQuienLoVe, NOMBRE_DEL_DATO } from '../registro-diario-en-el-telefono';
import { Aviso, estilosPorTema, Parrafo, Titulo } from '../ui';
import { EditorDeLaNota, EditorDelDato, FilaDeDatos, FilaDeLaNota, useMiRegistroDiario } from './inicio-registro-diario';
import { faltaElA3, NoSePudo, SinA3, Verificando } from './tarjeta-de-inicio';

export function PantallaDeMiRegistroDiario({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const { r, cargar, sinActualizar } = useMiRegistroDiario(token, sesionPerdida);
  // Lo abierto: un dato de un día o, con DL-225, su nota para el profesional.
  const [abierto, setAbierto] = useState<{ readonly fecha: string; readonly dato: DatoDelRegistroDiario | 'nota' } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  let cuerpo;
  if (!r) cuerpo = <Verificando />;
  else if (!r.ok) {
    cuerpo = faltaElA3(r) ? <SinA3 texto={C.necesitaA3} ir={ir} /> : <NoSePudo falla={r} reintentar={() => void cargar()} />;
  } else {
    const datos = r.datos.data;
    const filas = filasDelRegistroDiario(datos.today, datos.days);
    const conNota = diasConNota(datos.days);
    const alTerminar = (texto: string | null) => {
      setAbierto(null);
      setAviso(texto);
      void cargar();
    };
    const alternar = (fecha: string, dato: DatoDelRegistroDiario | 'nota') => setAbierto((a) => (a?.fecha === fecha && a.dato === dato ? null : { fecha, dato }));
    cuerpo = (
      <>
        <Parrafo tenue>{C.tusUltimosDiasPista}</Parrafo>
        <Text style={estilos.quienLoVe}>{lineaDeQuienLoVe(datos.sharing)}</Text>
        {aviso ? <Aviso tipo="info" titulo={aviso} /> : null}
        {filas.every((f) => f.dia === null) ? <Parrafo tenue>{C.ningunDato}</Parrafo> : null}
        {filas.map((f) => {
          const dia = datos.days.find((d) => d.date === f.fecha) ?? null;
          const esteAbierto = abierto?.fecha === f.fecha ? abierto.dato : null;
          const fecha = f.fecha === datos.today ? `${C.hoy} · ${fechaCivil(f.fecha)}` : fechaCivil(f.fecha);
          return (
            <View key={f.fecha} style={estilos.dia}>
              {/* DL-225: el día que tiene nota lo dice en su fecha, para encontrarlo de un vistazo. */}
              <Text style={estilos.fecha} accessibilityRole="header">
                {conNota.has(f.fecha) ? `${fecha} · ${C.conNota}` : fecha}
              </Text>
              <FilaDeDatos dia={dia} abierto={esteAbierto === 'nota' ? null : esteAbierto} alTocar={(dato) => alternar(f.fecha, dato)} />
              {esteAbierto && esteAbierto !== 'nota' ? (
                <EditorDelDato
                  key={`${f.fecha}-${esteAbierto}`}
                  token={token}
                  fecha={f.fecha}
                  dia={dia}
                  dias={datos.days}
                  dato={esteAbierto}
                  titulo={NOMBRE_DEL_DATO[esteAbierto]}
                  sesionPerdida={sesionPerdida}
                  alTerminar={alTerminar}
                  alCancelar={() => setAbierto(null)}
                />
              ) : null}
              {/* Quién la ve, una vez: en la de hoy (la misma regla que los otros datos, dicha para un mensaje). */}
              <FilaDeLaNota dia={dia} abierta={esteAbierto === 'nota'} quienLaVe={f.fecha === datos.today ? lineaDeQuienLaVe(datos.sharing) : null} alTocar={() => alternar(f.fecha, 'nota')} />
              {esteAbierto === 'nota' ? (
                <EditorDeLaNota key={`${f.fecha}-nota`} token={token} fecha={f.fecha} dia={dia} sesionPerdida={sesionPerdida} alTerminar={alTerminar} alCancelar={() => setAbierto(null)} />
              ) : null}
            </View>
          );
        })}
      </>
    );
  }

  return (
    <View>
      <Titulo>{C.tusUltimosDias}</Titulo>
      <SinActualizar visible={sinActualizar} onReintentar={() => void cargar()} />
      {cuerpo}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  quienLoVe: { fontSize: 13, lineHeight: 18, color: COLOR.tenue, marginBottom: 8 },
  dia: { borderTopWidth: 1, borderTopColor: COLOR.borde, paddingVertical: 10 },
  fecha: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: COLOR.texto, marginBottom: 6 },
}));
