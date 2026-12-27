/**
 * «Quién ve qué»: todo lo que compartís, con todos, en una sola vista, y se cambia ahí mismo.
 *
 * De arriba abajo: los pedidos que esperan tu respuesta, la tabla, el permiso de datos de salud (del que depende lo demás; si
 * falta, va primero) y quienes ya no te acompañan. Con un solo profesional, en lugar de la tabla van sus llaves.
 *
 * Lo que se ve sale de lo que la API confirma de cada vínculo: algo compartido que hoy no se ve (en pausa, o porque falta un
 * permiso) se dice así, nunca como visto.
 */
import { COPY_COMPARTIR as C } from '@be/domain';
import { useCallback, type ReactNode } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { dia, fechaCivilDeUnInstante } from '../../formato';
import { vistasDeLaHistoriaAnterior } from '../../historia-anterior-en-el-telefono';
import { useLecturaRecordada } from '../../lecturas';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { Boton } from '../boton';
import { Icono } from '../icono';
import { NoSePudo, SinActualizar, Verificando } from '../inicio/bloques';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { Avatar } from './avatar';
import { CLAVE_DE_LOS_PEDIDOS_DE_PLAN } from './lecturas';
import { Llaves } from './llaves';
import { Pedidos } from './pedidos';
import { areasEnUnaFrase, cuantasVe, hayPermisoDeSalud, quienVe, type Profesional } from './quien-ve';
import { Referencia, Tabla } from './tabla';
import { useUnaCosa } from './una-cosa';
import { useQuienVe } from './usar-quien-ve';

const AYUDA = {
  titulo: 'Cómo leer quién ve qué',
  pasos: [
    { titulo: 'Una columna por profesional', texto: 'A la izquierda, tus datos. Un círculo lleno con un ojo quiere decir que lo ve; uno punteado, que no.' },
    { titulo: 'Se cambia ahí mismo', texto: 'Tocá un círculo para compartir esa cosa o dejar de hacerlo. Antes de cambiar nada te decimos qué ve y para qué.' },
    { titulo: 'Compartido y sin ver', texto: 'Con el vínculo en pausa, o si falta un permiso, lo que compartiste no se ve. El círculo queda solo con el borde.' },
    { titulo: 'El permiso de datos de salud', texto: 'Es la llave general: sin él, ningún profesional ve tus datos de salud. Se cambia en Privacidad.' },
  ],
} as const;

export function PantallaDeQuienVeQueNueva({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const foto = useQuienVe(token, sesionPerdida);
  const planes = useLecturaRecordada(token, CLAVE_DE_LOS_PEDIDOS_DE_PLAN, useCallback(() => api.pedidosDePlan(token), [token]), sesionPerdida);
  const accesos = useLecturaRecordada(token, 'pedidos-de-acceso', useCallback(() => api.pedidosDeAccesoAMisHabitos(token), [token]), sesionPerdida);
  useAyudaDeLaPantalla(AYUDA);
  const datos = foto.r?.ok ? foto.r.datos : null;
  const actualizar = () => {
    for (const l of [foto, planes, accesos]) void l.cargar();
  };
  const cosas = useUnaCosa({ token, propuesta: datos?.propuesta ?? null, sesionPerdida, actualizar, ir });

  if (!foto.r) return <Cuerpo>{<Verificando />}</Cuerpo>;
  if (!foto.r.ok || !datos) return <Cuerpo>{foto.r.ok ? null : <NoSePudo falla={foto.r} reintentar={() => void foto.cargar()} />}</Cuerpo>;

  const profesionales = quienVe(datos, dia);
  const activos = profesionales.filter((p) => !p.terminado);
  const terminados = profesionales.filter((p) => p.terminado);
  const conSalud = hayPermisoDeSalud(datos.propuesta);
  const desdeCuando = datos.propuesta.items.find((i) => i.kind === 'HEALTH_DATA')?.since ?? null;
  const hoy = fechaCivilDeUnInstante(new Date().toISOString());
  const deLaHistoria = datos.historia ? vistasDeLaHistoriaAnterior(datos.historia, dia, hoy) : null;
  const verProfesional = (p: Profesional) => ir({ nombre: 'vinculo', id: p.areas[0]!.vinculo.relationshipId });
  const compartir = (clave: string) => {
    for (const p of activos) {
      const c = p.cosas.find((x) => x.cosa?.key === clave);
      if (c) return cosas.abrir(c, p, 'dar');
    }
  };
  const quedaAlgo = activos.some((p) => p.cosas.some((c) => c.accion === 'dar' && c.fila !== 'CHEQUEO' && c.fila !== 'COMIDAS'));
  const solo = activos.length === 1 ? activos[0]! : null;
  return (
    <Cuerpo>
      <SinActualizar visible={foto.sinActualizar} reintentar={() => void foto.cargar()} />
      {conSalud ? null : (
        <Aviso senal={activos.length > 0} icono="candado" titulo="Falta tu permiso de datos de salud" texto={T.a3NoOtorgado}>
          <Boton texto={T.cambiarEnPrivacidad} tipo="principal" alTocar={() => ir({ nombre: 'privacidad' })} />
        </Aviso>
      )}
      <Pedidos
        token={token}
        propuesta={datos.propuesta}
        deUnPlan={planes.r?.ok ? planes.r.datos.data : []}
        deHabitos={accesos.r?.ok ? accesos.r.datos.data : []}
        sesionPerdida={sesionPerdida}
        compartir={compartir}
        actualizar={actualizar}
        ir={ir}
      />
      {activos.length === 0 ? (
        <Texto clase="lectura" color="tenue">
          {profesionales.length === 0 ? T.ningunVinculo : 'Hoy no te acompaña ningún profesional: nadie ve tus datos.'}
        </Texto>
      ) : null}
      {solo ? (
        <>
          <Renglon titulo={solo.nombre} detalle={areasEnUnaFrase(solo)} antes={<Avatar token={token} identidad={solo.id} nombre={solo.nombre} diametro={48} />} alTocar={() => verProfesional(solo)} />
          <Llaves
            p={solo}
            conSalud={conSalud}
            titulo="Qué ve de lo tuyo"
            alLado={
              <Texto clase="nota" color="tenue">
                {`${cuantasVe(solo).ve} de ${cuantasVe(solo).de}`}
              </Texto>
            }
            miradaDe={(id) => deLaHistoria?.get(id)?.miro ?? null}
            abrir={cosas.abrir}
          />
        </>
      ) : null}
      {activos.length > 1 ? (
        <>
          <Tabla token={token} profesionales={activos} conSalud={conSalud} abrir={cosas.abrir} verProfesional={verProfesional} />
          <Referencia profesionales={activos} />
        </>
      ) : null}
      {conSalud ? (
        <Renglon titulo="Tu permiso de datos de salud" detalle={`Lo diste${desdeCuando ? ` el ${dia(desdeCuando)}` : ''}. Sin él, nadie ve nada de esto. Se cambia en Privacidad.`} antes={<Icono nombre="candado" tamano={22} color="tenue" />} alTocar={() => ir({ nombre: 'privacidad' })} />
      ) : null}
      {quedaAlgo ? <Boton texto={C.tarjeta.compartirTodo} icono="solicitar" alto="chico" alTocar={() => ir({ nombre: 'compartir-todo' })} /> : null}
      {activos.length > 0 ? (
        <Texto clase="nota" color="tenue">
          {C.nuncaSeComparte}
        </Texto>
      ) : null}
      {terminados.length > 0 ? (
        <Seccion titulo="Ya no te acompañan" style={estilos.deFilas}>
          <View>
            {terminados.map((p) => (
              <Renglon key={p.id} titulo={p.nombre} detalle={`${areasEnUnaFrase(p)} · ya no ve tus datos`} antes={<Icono nombre="oculto" tamano={22} color="tenue" />} alTocar={() => verProfesional(p)} />
            ))}
          </View>
        </Seccion>
      ) : null}
      {cosas.hoja}
    </Cuerpo>
  );
}

function Cuerpo({ children }: { readonly children: ReactNode }) {
  return (
    <View style={estilos.pantalla}>
      <Texto clase="pantalla" accessibilityRole="header">
        {T.quienVeQue}
      </Texto>
      {children}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.grande },
  deFilas: { gap: ESPACIO.minimo },
}));
