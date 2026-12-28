/**
 * Perfil: quién sos, quién te acompaña y qué ve cada uno, lo que te piden, y tu cuenta.
 *
 * - **Una tarjeta por profesional**, con todas sus áreas juntas y un círculo por cada cosa que se le puede compartir: lleno,
 *   lo ve; punteado, no. Tocarla abre todo lo suyo. Si le falta algo para poder acompañarte, se dice ahí.
 * - **«Para responder» está arriba solo si hay algo**, con los formularios, los pedidos de vínculo y los de ver un plan o los
 *   hábitos. Es la misma lista de Inicio, y de ella sale el punto de la pestaña.
 * - **Lo de este teléfono se cambia acá mismo:** los colores, la versión de la app, la vibración y la pregunta por las
 *   repeticiones.
 * - **No se pierde nada de la pantalla de siempre.** Cada fila lleva a donde llevaba; «Cerrar mi cuenta» sigue al final de
 *   «Mis datos» (Dirección, 2026-12-12: se confundía con cerrar la sesión).
 * - **El código de vínculo no se muestra** (Dirección, 2026-12-12: es largo y no dice nada): se comparte con un botón.
 */
import { COPY_AYUDA, COPY_DERECHOS, COPY_FORMULARIOS, COPY_INVITACION, enumerarNombres } from '@be/domain';
import { useCallback } from 'react';
import { Pressable, Share, View } from 'react-native';
import { api } from '../../api';
import { NOMBRE_DEL_TEMA, useApariencia } from '../../apariencia';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { dia } from '../../formato';
import { useLecturaRecordada } from '../../lecturas';
import { leerLista } from '../../lecturas-de-las-zonas';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { estadoDeMisHabitos, nombreEnPerfil } from '../../perfil';
import { preferenciasDelTelefono, usePreferenciasDelTelefono } from '../../preferencias-en-el-telefono';
import { preferenciasDelRango, usePreferenciaDelRango } from '../../repeticiones-en-el-telefono';
import { TEXTOS_DEL_RANGO } from '../../repeticiones-en-rango';
import { TEMAS } from '../../tema';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { TEXTOS_DEL_PULIDO } from '../../textos-del-pulido';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { NOMBRE_DE_LA_VERSION, VERSIONES } from '../../version';
import { TEXTOS_DE_LA_VERSION, useVersion } from '../../version-de-la-app';
import { HAY_APRENDER } from '../aprender/dibujo';
import { Boton } from '../boton';
import { Columnas } from '../columnas';
import { Guia, sector } from '../guia/guia';
import { FotoParaCambiar } from '../cuenta/foto';
import { Interruptor } from '../campo';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { NoSePudo, SinA3, SinActualizar, Verificando } from '../inicio/bloques';
import { Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { Avatar } from './avatar';
import { estadoDeLaMarca, Marca } from './marca';
import { FilasParaResponder, useParaResponder } from './para-responder';
import { areasEnUnaFrase, cuantasVe, hayPermisoDeSalud, loQueFalta, quienVe, type Profesional, unSoloPunto } from './quien-ve';
import { useQuienVe } from './usar-quien-ve';

const AYUDA = {
  titulo: 'Cómo se usa Perfil',
  pasos: [
    { titulo: 'Tus profesionales', texto: 'Cada círculo es algo tuyo que se puede compartir. Lleno, lo ve. Punteado, no. Tocá la tarjeta para cambiarlo.' },
    { titulo: 'Tu código', texto: 'Con «Compartir tu código de vínculo» se lo mandás a un profesional para que te pida el vínculo. Si te pasó un código, va en «Tengo un código».' },
    { titulo: 'Lo que te piden', texto: 'Los formularios y los pedidos de tus profesionales aparecen arriba, y el punto de la pestaña avisa que hay alguno.' },
  ],
} as const;

export function PantallaDePerfilNueva({ token, identidadId, salir, ir }: { token: string; identidadId: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const nombre = useLecturaRecordada(token, 'perfil-propio', useCallback(() => api.consultarPerfilPropio(token), [token]), sesionPerdida);
  const foto = useQuienVe(token, sesionPerdida);
  const bandeja = useLecturaRecordada(token, 'perfil-bandeja', useCallback(() => leerLista(api, token), [token]), sesionPerdida);
  const habitos = useLecturaRecordada(token, 'mis-habitos', useCallback(() => api.misHabitos(token), [token]), sesionPerdida);
  const formularios = bandeja.r?.ok ? bandeja.r.datos : null;
  const pendientes = useParaResponder({ token, sesionPerdida, ir, formularios: formularios ? { lista: formularios.solicitudes, sinA3: formularios.sinA3 } : null });
  useTituloFijo(T.perfil, true);
  useAyudaDeLaPantalla(AYUDA);

  const compu = useEsCompu();
  const datos = foto.r?.ok ? foto.r.datos : null;
  const todos = datos ? quienVe(datos, dia) : null;
  const activos = todos?.filter((p) => !p.terminado) ?? null;
  // Lo que no se pudo leer no es «sin nombre»: queda sin afirmar.
  const quien = nombreEnPerfil(nombre.r?.ok ? nombre.r.datos.data.displayName : undefined, identidadId);
  const respondidos = formularios ? formularios.solicitudes.filter((s) => s.status === 'RESPONDED').length : 0;
  const deLosHabitos = habitos.r?.ok ? { cargados: habitos.r.datos.data.current !== null, losReciben: habitos.r.datos.data.professionals.filter((p) => p.sharing === 'RECEIVES').length } : undefined;

  const compartirElCodigo = async () => {
    try {
      await Share.share({ message: identidadId });
    } catch {
      // Sin menú para compartir, o cancelado: no se pierde nada.
    }
  };

  const vosYLosTuyos = (
    <>
      <Guia de="perfil" />
      <View style={estilos.quienSos}>
        <FotoParaCambiar token={token} identidad={identidadId} nombre={quien} diametro={72} />
        <View style={estilos.textos}>
          {quien === null ? (
            <Verificando />
          ) : (
            <Texto clase="pantalla" accessibilityRole="header">
              {quien}
            </Texto>
          )}
        </View>
      </View>
      <View ref={sector('perfil:codigo')} collapsable={false}>
        <Boton texto={T.compartirTuIdentificador} icono="solicitar" alTocar={() => void compartirElCodigo()} />
      </View>

      {pendientes && pendientes.length > 0 ? (
        <Seccion titulo={T.paraResponder}>
          {formularios?.sinA3 && formularios.solicitudes.some((s) => s.status === 'PENDING') ? <SinA3 texto={COPY_FORMULARIOS.necesitaA3} ir={ir} /> : null}
          <FilasParaResponder filas={pendientes} />
        </Seccion>
      ) : null}

      <Seccion titulo={T.tusProfesionales}>
        <SinActualizar visible={foto.sinActualizar} reintentar={() => void foto.cargar()} />
        {foto.r === null ? <Verificando /> : null}
        {foto.r && !foto.r.ok ? <NoSePudo falla={foto.r} reintentar={() => void foto.cargar()} /> : null}
        {activos?.length === 0 ? (
          <Texto clase="lectura" color="tenue">
            {`${todos?.length ? 'Hoy no te acompaña ningún profesional: nadie ve tus datos.' : T.sinProfesionales} Compartile tu código a quien te vaya a acompañar, o escribí el que te pasaron.`}
          </Texto>
        ) : null}
        {datos && activos && activos.length > 0 ? (
          <View ref={sector('perfil:profesionales')} collapsable={false} style={estilos.losTuyos}>
            {activos.map((p) => (
              <TarjetaDelProfesional key={p.id} token={token} p={p} conSalud={hayPermisoDeSalud(datos.propuesta)} abrir={() => ir({ nombre: 'vinculo', id: p.areas[0]!.vinculo.relationshipId })} />
            ))}
          </View>
        ) : null}
        <View style={estilos.dos}>
          {todos?.length ? <Boton texto={T.quienVeQue} icono="ver" alto="chico" alTocar={() => ir({ nombre: 'quien-ve-que' })} style={estilos.segunElTexto} /> : null}
          <Boton texto={COPY_INVITACION.tengoUnCodigo} icono="mas" alto="chico" alTocar={() => ir({ nombre: 'invitacion' })} style={estilos.segunElTexto} />
        </View>
        <View>
          <Fila icono="seguimiento" titulo={T.todosTusVinculos} abrir={() => ir({ nombre: 'vinculos' })} />
          <Fila icono="reportado" titulo={T.notasEntreEllos} detalle={T.notasEntreEllosDetalle} abrir={() => ir({ nombre: 'notas-de-coordinacion' })} />
        </View>
      </Seccion>

    </>
  );
  const loDemas = (
    <>
      <Seccion titulo={T.habitosYFormularios} primera={compu} style={estilos.deFilas}>
        <View>
          <Fila icono="habitos" titulo={T.misHabitos} detalle={estadoDeMisHabitos(deLosHabitos)} abrir={() => ir({ nombre: 'mis-habitos' })} />
          <Fila icono="informacion" titulo="Formularios" detalle={detalleDeLosFormularios(formularios?.solicitudes.filter((s) => s.status === 'PENDING').length ?? null, respondidos)} abrir={() => ir({ nombre: 'mis-solicitudes' })} />
        </View>
      </Seccion>

      {HAY_APRENDER ? (
        <Seccion titulo="Para saber más" style={estilos.deFilas}>
          <Fila icono="pregunta" titulo="Aprender" detalle="Kcal, macros, RIR y temas de comida, movimiento y salud, en dibujos que se tocan" abrir={() => ir({ nombre: 'aprender' })} />
        </Seccion>
      ) : null}

      <Seccion titulo="Tu cuenta" style={estilos.deFilas}>
        <View>
          <Fila icono="persona" titulo={T.misDatos} detalle="Tu foto, tu nombre, tu teléfono y el sexo para los cálculos" abrir={() => ir({ nombre: 'cuenta', seccion: 'datos' })} />
          <Fila icono="novedades" titulo={T.avisos} detalle={T.avisosDetalle} abrir={() => ir({ nombre: 'cuenta', seccion: 'avisos' })} />
          <Fila icono="candado" titulo="Privacidad" detalle="Tu permiso de datos de salud y lo que autorizaste" abrir={() => ir({ nombre: 'privacidad' })} />
          <Fila icono="descargar" titulo={COPY_DERECHOS.titulo} detalle={COPY_DERECHOS.descargar.boton} abrir={() => ir({ nombre: 'tus-datos' })} />
          <Fila icono="ayuda" titulo={COPY_AYUDA.titulo} detalle={COPY_AYUDA.soporte.queEs} abrir={() => ir({ nombre: 'ayuda-y-contacto' })} />
          <Fila icono="acceso" titulo={T.sesionYEsteTelefono} detalle={T.sesionYEsteTelefonoDetalle} abrir={() => ir({ nombre: 'cuenta', seccion: 'sesion' })} />
        </View>
      </Seccion>

      <Seccion titulo="Cómo se ve y responde">
        <Apariencia />
        <Version />
        <Preferencias cuenta={identidadId} />
      </Seccion>
    </>
  );
  return <Columnas primera={vosYLosTuyos} segunda={loDemas} parte="50%" separacion={ESPACIO.grande} />;
}

/** «1 para responder y 12 respondidos»: lo que hay, sin ceros. */
export function detalleDeLosFormularios(pendientes: number | null, respondidos: number): string | null {
  if (pendientes === null) return null;
  const partes = [pendientes > 0 ? `${pendientes} para responder` : null, respondidos > 0 ? `${respondidos} ${respondidos === 1 ? 'respondido' : 'respondidos'}` : null].filter(Boolean);
  return partes.length > 0 ? partes.join(' · ') : 'Todavía no te mandaron ninguno';
}

function Fila({ icono, titulo, detalle, abrir }: { readonly icono: NombreDeIconoNuevo; readonly titulo: string; readonly detalle?: string | null; readonly abrir: () => void }) {
  return <Renglon titulo={titulo} detalle={detalle} alTocar={abrir} antes={<Icono nombre={icono} tamano={22} color="tenue" />} />;
}

function TarjetaDelProfesional({ token, p, conSalud, abrir }: { readonly token: string; readonly p: Profesional; readonly conSalud: boolean; readonly abrir: () => void }) {
  const { ve, de } = cuantasVe(p);
  const falta = loQueFalta(p, conSalud);
  const queVe = `Ve ${ve} de ${de}`;
  const aviso = falta ? (falta.salud ? 'Falta tu permiso de datos de salud' : `Falta compartirle tus datos de ${enumerarNombres(falta.areas)}`) : null;
  const deQue = `${areasEnUnaFrase(p)} · ${T.desde(dia(p.desde))}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unSoloPunto([p.nombre, deQue, `${queVe} cosas tuyas`, aviso].filter(Boolean).join('. '))}
      accessibilityHint="Abre lo que ve y el vínculo"
      onPress={abrir}
      style={({ pressed }) => [estilos.tarjeta, pressed && estilos.apretada]}
    >
      <View style={estilos.cabeza}>
        <Avatar token={token} identidad={p.id} nombre={p.nombre} diametro={48} />
        <View style={estilos.textos}>
          <Texto clase="nombre">{p.nombre}</Texto>
          <Texto clase="nota" color="tenue">
            {deQue}
          </Texto>
        </View>
        <Icono nombre="derecha" tamano={18} color="tenue" />
      </View>
      <View style={estilos.marcas}>
        {p.cosas.map((c) => (
          <Marca key={c.fila} fila={c.fila} estado={estadoDeLaMarca(c)} diametro={30} queDice="dato" />
        ))}
        <Texto clase="nota" color="tenue" style={estilos.cuantas}>
          {queVe}
        </Texto>
      </View>
      {aviso ? (
        <View style={estilos.falta}>
          <Icono nombre="aviso" tamano={18} color="senal" />
          <Texto clase="nota" style={estilos.textos}>
            {aviso}
          </Texto>
        </View>
      ) : null}
    </Pressable>
  );
}

// ─── Lo que se cambia acá mismo ─────────────────────────────────────────────────────────────────

function Opciones<X extends string>({ titulo, detalle, opciones, valor, alElegir }: { readonly titulo: string; readonly detalle?: string; readonly opciones: readonly { readonly valor: X; readonly texto: string }[]; readonly valor: X; readonly alElegir: (v: X) => void }) {
  return (
    <View style={estilos.ajuste}>
      <Texto clase="nombre">{titulo}</Texto>
      {detalle ? (
        <Texto clase="nota" color="tenue">
          {detalle}
        </Texto>
      ) : null}
      <View style={estilos.dos} accessibilityRole="radiogroup" accessibilityLabel={titulo}>
        {opciones.map((o) => (
          <Boton key={o.valor} texto={o.texto} alto="chico" elegido={o.valor === valor} alTocar={() => alElegir(o.valor)} style={estilos.parejo} />
        ))}
      </View>
    </View>
  );
}

function Apariencia() {
  const { tema, cambiarTema } = useApariencia();
  return <Opciones titulo={T.apariencia} opciones={TEMAS.map((t) => ({ valor: t, texto: NOMBRE_DEL_TEMA[t] }))} valor={tema} alElegir={cambiarTema} />;
}

function Version() {
  const { version, cambiarVersion } = useVersion();
  return <Opciones titulo={TEXTOS_DE_LA_VERSION.titulo} opciones={VERSIONES.map((v) => ({ valor: v, texto: NOMBRE_DE_LA_VERSION[v] }))} valor={version} alElegir={cambiarVersion} />;
}

function Preferencias({ cuenta }: { readonly cuenta: string }) {
  const { haptica } = usePreferenciasDelTelefono();
  const { preguntar } = usePreferenciaDelRango(cuenta);
  return (
    <View>
      <Interruptor texto={TEXTOS_DEL_PULIDO.haptica} detalle={TEXTOS_DEL_PULIDO.hapticaDetalle} prendido={haptica} alCambiar={(x) => void preferenciasDelTelefono.cambiar({ haptica: x })} />
      <Interruptor texto={TEXTOS_DEL_RANGO.ajuste} detalle={TEXTOS_DEL_RANGO.ajusteDetalle} prendido={preguntar} alCambiar={(x) => void preferenciasDelRango.cambiar(cuenta, x)} />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  quienSos: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.normal },
  textos: { flex: 1, gap: 2 },
  deFilas: { gap: ESPACIO.minimo },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexBasis: 140 },
  segunElTexto: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  losTuyos: { gap: ESPACIO.medio },
  tarjeta: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  apretada: { opacity: 0.7 },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  marcas: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  cuantas: { marginLeft: ESPACIO.minimo },
  falta: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  ajuste: { gap: ESPACIO.chico },
}));
