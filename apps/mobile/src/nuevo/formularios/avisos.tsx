/** Lo que una solicitud tiene para decir arriba: qué pasó con el último envío, qué volvió del teléfono y qué se puede hacer. */
import { COPY_FORMULARIOS as F, type Accion } from '@be/domain';
import { View } from 'react-native';
import { camposDeLosErrores, TEXTOS_DE_FORMULARIO_V2 as T } from '../../formulario-v2';
import type { Ir } from '../../navegacion';
import type { SolicitudLista } from '../../pantallas/formularios';
import { Boton } from '../boton';
import { Avatar } from '../perfil/avatar';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import type { FormularioEnCurso } from './la-pregunta';

export const enCurso = (s: SolicitudLista): FormularioEnCurso => ({
  secciones: s.datos.plantilla.sections,
  solicitud: s.datos.detalle.request,
  partes: s.partes,
  borrador: s.borrador,
  respuestas: s.respuestas,
  errores: s.errores,
  editar: s.editar,
  limpiarError: s.limpiarError,
  ponerErrores: s.ponerErrores,
});

/** Quién lo pidió o lo cargó, con su foto. */
export function DeQuien({ token, persona, dice, debajo }: { readonly token: string; readonly persona: { readonly identityId: string; readonly displayName: string }; readonly dice: string; readonly debajo?: string }) {
  return (
    <View style={estilos.persona}>
      <Avatar token={token} identidad={persona.identityId} nombre={persona.displayName} diametro={56} />
      <View style={estilos.crece}>
        <Texto clase="nota" color="tenue">
          {dice}
        </Texto>
        <Texto clase="nombre">{persona.displayName}</Texto>
        {debajo ? (
          <Texto clase="nota" color="tenue">
            {debajo}
          </Texto>
        ) : null}
      </View>
    </View>
  );
}

export function AvisosDeLaSolicitud({ s, ir, volver, revisar }: { readonly s: SolicitudLista; readonly ir: Ir; readonly volver: () => void; /** Abre las preguntas marcadas, una atrás de la otra. */ readonly revisar: (codigos: readonly string[]) => void }) {
  const { problema, aviso } = s.estado;
  const marcadas = camposDeLosErrores(s.errores);
  const salidas = (acciones: readonly Accion[]) => [
    acciones.includes('recuperar') ? <Boton key="recuperar" texto={s.textoDeRecuperar} alTocar={s.recuperar} /> : null,
    acciones.includes('privacidad') ? <Boton key="privacidad" texto={F.irAPrivacidad} alTocar={() => ir({ nombre: 'privacidad' })} /> : null,
    acciones.includes('volver') ? <Boton key="volver" texto="Volver a la lista" alTocar={volver} /> : null,
  ];
  return (
    <>
      {aviso ? <Aviso titulo={aviso.texto} icono={aviso.tipo === 'exito' ? 'tilde' : 'info'} /> : s.recuperado && s.hayAlgoPropio ? <Aviso titulo={T.recuperamosLoEscrito} icono="info" /> : null}
      {s.sinProteger && s.hayAlgoPropio ? <Aviso titulo="Lo que escribiste está solo en esta pantalla" texto={T.noSeGuardoEnElTelefono} icono="aviso" /> : null}
      {s.estado.borradorSinEnviar ? (
        <Texto clase="nota" color="tenue">
          {F.borradorSinEnviar}
        </Texto>
      ) : null}
      {problema ? (
        <View key={s.envios} accessibilityLiveRegion="polite">
          <Aviso titulo={problema.titulo} texto={problema.lineas.join('\n') || null} icono="aviso">
            {marcadas.length > 0 ? <Boton texto={marcadas.length === 1 ? 'Revisarla' : `Revisar las ${marcadas.length}`} tipo="principal" alTocar={() => revisar(marcadas)} /> : null}
            {salidas(problema.acciones)}
          </Aviso>
        </View>
      ) : s.sinAccion ? (
        <Aviso titulo={s.sinAccion} icono="info">
          {salidas(['recuperar', 'volver'])}
        </Aviso>
      ) : null}
    </>
  );
}

const estilos = estilosPorTema(() => ({
  persona: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  crece: { flex: 1, gap: 2 },
}));
