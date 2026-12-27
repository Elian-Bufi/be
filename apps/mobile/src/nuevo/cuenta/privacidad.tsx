/**
 * «Privacidad»: tu permiso de datos de salud, que es la llave de todo lo demás, y la constancia de lo que autorizaste.
 *
 * - **El permiso de datos de salud** se da y se retira acá. Para darlo, primero qué es y qué pasa sin él, y el texto entero a
 *   un toque (DL-246); «Ahora no» está al lado y se ve igual. Volver a darlo es un acto nuevo: el anterior queda en su
 *   historial.
 * - **Cosa por cosa se cambia en «Quién ve qué»**, que está a un toque. Acá queda cuándo diste cada permiso, para qué y si
 *   sigue: es la constancia, y también se retira desde acá.
 * - **Retirar el permiso de salud deja sin efecto los de los profesionales, sin retirarlos:** por eso, después de cada cambio,
 *   se vuelve a leer todo.
 */
import {
  COPY,
  COPY_COMPARTIR as C,
  COPY_EVIDENCIA_VISUAL as F,
  COPY_VINCULO as V,
  ETIQUETA_DE_FINALIDAD,
  type ActoDeEvidenciaVisual,
  type ConsentimientoPropio,
  type RequisitoDeConsentimientoDeSaludResponse,
  type Resultado,
} from '@be/domain';
import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useAccionConfirmada } from '../../dialogo';
import { dia, fecha } from '../../formato';
import { falloDe, useClaveDeIntento, type Fallo } from '../../intento';
import { useLecturaRecordada } from '../../lecturas';
import { useListaPaginada } from '../../lista';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { HojaDeConfirmacion } from '../confirmar';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { NoSePudo, SinActualizar, Verificando } from '../inicio/bloques';
import type { AlPerderLaSesion } from '../inicio/sesion';
import { MientrasLlega, VerMas } from '../lista-larga';
import { Avatar } from '../perfil/avatar';
import { unSoloPunto } from '../perfil/quien-ve';
import { TextoLegal } from '../perfil/texto-legal';
import { Plegable } from '../plegable';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { estadoDeLaConstancia, porProfesional } from './cuenta';

type Requisito = RequisitoDeConsentimientoDeSaludResponse['data'];

const AYUDA = {
  titulo: 'Tus permisos',
  pasos: [
    { titulo: 'El de datos de salud', texto: 'Es la llave general: sin él, BE no guarda ni muestra tus comidas, tus entrenamientos ni tus medidas, y ningún profesional los ve.' },
    { titulo: 'Los de cada profesional', texto: 'Cada uno vale para una persona y un área. Se cambian cosa por cosa en «Quién ve qué».' },
    { titulo: 'La constancia', texto: 'Queda cuándo diste y cuándo retiraste cada permiso, y con qué texto. No se borra.' },
  ],
} as const;

export function PantallaDePrivacidadNueva({ token, salir, ir, volver }: { token: string; salir: (motivo: Salida) => void; ir: Ir; /** «Ahora no»: vuelve sin decidir nada. */ volver: () => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  useTituloFijo('Privacidad', true);
  useAyudaDeLaPantalla(AYUDA);
  const a3 = useLecturaRecordada(token, 'permiso-de-salud', useCallback(() => api.consultarRequisitoA3(token), [token]), sesionPerdida);
  const consentimientos = useListaPaginada(useCallback((cursor?: string) => api.consultarConsentimientos(token, { cursor }), [token]), sesionPerdida);
  const fotos = useListaPaginada(useCallback((cursor?: string) => api.consultarEvidenciasVisuales(token, { cursor }), [token]), sesionPerdida);
  // El historial se vuelve a leer con cada cambio, si está abierto.
  const [cambios, setCambios] = useState(0);
  const releer = () => {
    void a3.cargar();
    void consentimientos.recargar();
    void fotos.recargar();
    setCambios((n) => n + 1);
  };
  const datos = a3.r?.ok ? a3.r.datos.data : null;
  const conPermiso = datos?.currentConsent?.state === 'ACTIVE';

  return (
    <View style={estilos.pantalla}>
      <SinActualizar visible={a3.sinActualizar} reintentar={() => void a3.cargar()} />
      {a3.r === null ? <Verificando /> : null}
      {a3.r && !a3.r.ok ? <NoSePudo falla={a3.r} reintentar={() => void a3.cargar()} /> : null}
      {datos ? conPermiso ? <ConPermiso datos={datos} token={token} sesionPerdida={sesionPerdida} releer={releer} /> : <SinPermiso key={datos.consentVersion.id} datos={datos} token={token} sesionPerdida={sesionPerdida} ahoraNo={volver} releer={releer} /> : null}
      {datos?.currentConsent ? <Historial key={cambios} token={token} sesionPerdida={sesionPerdida} /> : null}

      <Renglon titulo={T.quienVeQue} detalle="Qué ve cada profesional, cosa por cosa. Ahí lo compartís o lo dejás de compartir." antes={<Icono nombre="ver" tamano={22} color="tenue" />} alTocar={() => ir({ nombre: 'quien-ve-que' })} />

      <Seccion titulo="Lo que autorizaste" style={estilos.deFilas}>
        <MientrasLlega estado={consentimientos.estado} recargar={consentimientos.recargar} />
        {consentimientos.estado.tipo === 'listo' && consentimientos.estado.items.length === 0 ? (
          <Texto clase="nota" color="tenue">
            Todavía no le diste permiso a ningún profesional.
          </Texto>
        ) : null}
        {consentimientos.estado.tipo === 'listo'
          ? porProfesional(consentimientos.estado.items).map((p) => (
              <View key={p.identidad}>
                <View style={estilos.quien}>
                  <Avatar token={token} identidad={p.identidad} nombre={p.nombre} diametro={36} />
                  <Texto clase="nombre" accessibilityRole="header" style={estilos.textos}>
                    {p.nombre}
                  </Texto>
                </View>
                {p.items.map((c) => (
                  <Constancia key={c.consentId} c={c} token={token} sesionPerdida={sesionPerdida} releer={releer} ir={ir} />
                ))}
              </View>
            ))
          : null}
        <VerMas estado={consentimientos.estado} verMas={consentimientos.verMas} />
      </Seccion>

      <Seccion titulo={F.titulo} style={estilos.deFilas}>
        <Texto clase="nota" color="tenue">
          El permiso que diste antes de subir fotos para cada profesional de Nutrición.
        </Texto>
        <MientrasLlega estado={fotos.estado} recargar={fotos.recargar} />
        {fotos.estado.tipo === 'listo' && fotos.estado.items.length === 0 ? (
          <Texto clase="nota" color="tenue">
            Todavía no lo diste para ninguno.
          </Texto>
        ) : null}
        {fotos.estado.tipo === 'listo' ? (
          <View>
            {fotos.estado.items.map((a) => (
              <ConstanciaDeFotos key={a.consentId} a={a} token={token} sesionPerdida={sesionPerdida} releer={releer} />
            ))}
          </View>
        ) : null}
        <VerMas estado={fotos.estado} verMas={fotos.verMas} />
      </Seccion>

      <Renglon titulo="Tus datos son tuyos" detalle="Descargarlos, pedir que se corrija algo o que se borren." antes={<Icono nombre="descargar" tamano={22} color="tenue" />} alTocar={() => ir({ nombre: 'tus-datos' })} />
    </View>
  );
}

// ─── El permiso de datos de salud ───────────────────────────────────────────────────────────────

function ConPermiso({ datos, token, sesionPerdida, releer }: { readonly datos: Requisito; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly releer: () => void }) {
  const actual = datos.currentConsent!;
  const retirar = useAccionConfirmada({
    sesionPerdida,
    alRecargar: releer,
    alTerminar: () => {
      AccessibilityInfo.announceForAccessibility('Listo: retiraste tu permiso de datos de salud.');
      releer();
    },
  });
  return (
    <View style={[estilos.permiso, estilos.dado]}>
      <View style={estilos.cabeza}>
        <Icono nombre="candado" tamano={24} color="exito" />
        <View style={estilos.textos}>
          <Texto clase="nombre" accessibilityRole="header">
            Diste tu permiso de datos de salud
          </Texto>
          <Texto clase="nota" color="tenue">
            {`Vigente desde el ${fecha(actual.acceptedAt)}`}
          </Texto>
        </View>
      </View>
      <Texto clase="nota" color="tenue">
        Con él, BE guarda y te muestra tus comidas, tus entrenamientos y tus medidas. Lo que ve cada profesional lo decidís aparte.
      </Texto>
      <TextoLegal texto={datos.consentVersion} titulo={actual.consentVersionId === datos.consentVersion.id ? 'Leer el texto que aceptaste' : 'Leer el texto vigente'} />
      <Boton texto="Retirar mi permiso" alTocar={retirar.abrir} style={estilos.segunElTexto} />
      <HojaDeConfirmacion
        visible={retirar.visible}
        titulo="Retirar tu permiso de datos de salud"
        texto={`Ningún profesional va a ver tus datos de salud, y vos tampoco los vas a ver ni registrar en BE hasta que lo vuelvas a dar.\n\n${V.explicacionDeRevocacionA3}`}
        textoDeConfirmar="Retirar mi permiso"
        textoMientras="Retirando…"
        enviando={retirar.enviando}
        fallo={retirar.fallo}
        alVolver={retirar.volver}
        alActualizar={retirar.actualizar}
        alConfirmar={() => void retirar.ejecutar(() => api.revocarA3(token, actual.consentId))}
      />
    </View>
  );
}

function SinPermiso({ datos, token, sesionPerdida, ahoraNo, releer }: { readonly datos: Requisito; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly ahoraNo: () => void; readonly releer: () => void }) {
  const intento = useClaveDeIntento();
  const enCurso = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const loRetiro = datos.currentConsent?.state === 'REVOKED' ? datos.currentConsent : null;

  async function dar() {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setFallo(null);
    const r = await api.otorgarA3(token, datos.consentVersion.id, intento.actual());
    enCurso.current = false;
    intento.registrar(r);
    if (!r.ok && sesionPerdida(r)) return;
    setEnviando(false);
    if (r.ok) {
      AccessibilityInfo.announceForAccessibility('Listo: diste tu permiso de datos de salud.');
      return releer();
    }
    // Ya había uno vigente (otro teléfono, otra pestaña): lo que se veía ya no es así.
    setFallo(falloDe(r, { CONSENT_ALREADY_ACTIVE: { mensaje: V.contenidoCambio, tipo: 'actualizar' } }));
  }

  return (
    <View style={estilos.permiso}>
      <View style={estilos.cabeza}>
        <Icono nombre="candado" tamano={24} color="tenue" />
        <View style={estilos.textos}>
          <Texto clase="nombre" accessibilityRole="header">
            {loRetiro ? 'Retiraste tu permiso de datos de salud' : 'Falta tu permiso de datos de salud'}
          </Texto>
          {loRetiro?.revokedAt ? (
            <Texto clase="nota" color="tenue">
              {`El ${fecha(loRetiro.revokedAt)}. Lo que ya estaba guardado no se borró.`}
            </Texto>
          ) : null}
        </View>
      </View>
      <Texto clase="lectura">{C.linea.HEALTH_DATA}</Texto>
      <Texto clase="nota" color="tenue">
        {`${C.sinEsto.HEALTH_DATA} Tampoco vas a poder registrar ni ver tus comidas, tus entrenamientos y tus medidas.`}
      </Texto>
      <Texto clase="nota" color="tenue">
        Lo podés retirar cuando quieras, desde acá.
      </Texto>
      <Texto clase="nota">Al tocar «Dar mi permiso» aceptás este texto:</Texto>
      <TextoLegal texto={datos.consentVersion} />
      {fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {fallo.mensaje}
        </Texto>
      ) : null}
      <View style={estilos.dos}>
        <Boton texto={V.ahoraNo} alto="grande" deshabilitado={enviando} alTocar={ahoraNo} style={estilos.parejo} />
        {fallo?.tipo === 'actualizar' ? (
          <Boton texto="Actualizar" tipo="principal" alto="grande" alTocar={releer} style={estilos.parejo} />
        ) : (
          <Boton texto={enviando ? 'Guardando…' : fallo?.tipo === 'incierto' ? COPY.reintentar : 'Dar mi permiso'} tipo="principal" alto="grande" ocupado={enviando} alTocar={() => void dar()} style={estilos.parejo} />
        )}
      </View>
    </View>
  );
}

/** Cada vez que se dio o se retiró el permiso de salud, plegado: es el registro, no lo que se viene a hacer. */
function Historial({ token, sesionPerdida }: { readonly token: string; readonly sesionPerdida: AlPerderLaSesion }) {
  return (
    <Plegable titulo="Cuándo lo diste y lo retiraste">
      <ActosDelPermiso token={token} sesionPerdida={sesionPerdida} />
    </Plegable>
  );
}

function ActosDelPermiso({ token, sesionPerdida }: { readonly token: string; readonly sesionPerdida: AlPerderLaSesion }) {
  const actos = useListaPaginada(useCallback((cursor?: string) => api.consultarHistorialA3(token, { cursor }), [token]), sesionPerdida);
  return (
    <View>
      <MientrasLlega estado={actos.estado} recargar={actos.recargar} />
      {actos.estado.tipo === 'listo'
        ? actos.estado.items.map((a) => (
            <View key={a.consentId} style={estilos.acto} accessible>
              <Texto clase="nota">{a.revokedAt ? `Del ${fecha(a.acceptedAt)} al ${fecha(a.revokedAt)}` : `Desde el ${fecha(a.acceptedAt)}, vigente`}</Texto>
              <Texto clase="nota" color="tenue">
                {`Texto ${a.consentVersionId}`}
              </Texto>
            </View>
          ))
        : null}
      <VerMas estado={actos.estado} verMas={actos.verMas} />
    </View>
  );
}

// ─── Las constancias ────────────────────────────────────────────────────────────────────────────

/** Una línea con lo que se autorizó; al tocarla, la constancia entera y lo que se puede hacer con ella. */
function Constancia({ c, token, sesionPerdida, releer, ir }: { readonly c: ConsentimientoPropio; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly releer: () => void; readonly ir: Ir }) {
  const estado = estadoDeLaConstancia(c);
  const area = c.scope.label;
  return (
    <UnaConstancia
      titulo={c.professional.displayName}
      renglon={area}
      detalle={estado}
      datos={[
        ['Qué', `Tus datos de ${area}`],
        [V.finalidad, ETIQUETA_DE_FINALIDAD[c.purpose]],
        ['Cómo está', estado],
        ['Lo diste', fecha(c.acceptedAt)],
        ...(c.revokedAt ? ([['Lo retiraste', fecha(c.revokedAt)]] as const) : []),
        ['El vínculo', V.estadoDeVinculo[c.relationshipState]],
        ['Texto', c.consentVersionId],
      ]}
      retirar={
        c.state === 'ACTIVE'
          ? { textos: [unSoloPunto(`${c.professional.displayName} deja de ver tus datos de ${area} desde ahora.`), V.explicacionDeRevocacion], hacer: () => api.revocarConsentimiento(token, c.consentId), listo: `Listo: ${c.professional.displayName} ya no ve tus datos de ${area}.` }
          : null
      }
      ver={{ texto: 'Ver todo lo suyo', alTocar: () => ir({ nombre: 'vinculo', id: c.relationshipId }) }}
      sesionPerdida={sesionPerdida}
      releer={releer}
    />
  );
}

function ConstanciaDeFotos({ a, token, sesionPerdida, releer }: { readonly a: ActoDeEvidenciaVisual; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly releer: () => void }) {
  const vigente = a.state === 'ACTIVE';
  return (
    <UnaConstancia
      titulo={a.professional.displayName}
      detalle={vigente ? `Vigente desde el ${dia(a.acceptedAt)}` : 'Retirado'}
      datos={[['Qué', F.titulo], ['Lo diste', fecha(a.acceptedAt)], ...(a.revokedAt ? ([['Lo retiraste', fecha(a.revokedAt)]] as const) : []), ['Texto', a.consentVersionId]]}
      retirar={vigente ? { textos: [F.queImplicaRevocar], hacer: () => api.revocarEvidenciaVisual(token, a.consentId), listo: F.revocadaListo } : null}
      sesionPerdida={sesionPerdida}
      releer={releer}
    />
  );
}

function UnaConstancia({
  titulo,
  renglon = titulo,
  detalle,
  datos,
  retirar,
  ver,
  sesionPerdida,
  releer,
}: {
  readonly titulo: string;
  /** Lo que dice la fila, si el nombre ya está arriba. */
  readonly renglon?: string;
  readonly detalle: string;
  readonly datos: readonly (readonly [string, string])[];
  readonly retirar: { readonly textos: readonly string[]; readonly hacer: () => Promise<Resultado<unknown>>; readonly listo: string } | null;
  readonly ver?: { readonly texto: string; readonly alTocar: () => void };
  readonly sesionPerdida: AlPerderLaSesion;
  readonly releer: () => void;
}) {
  const [abierta, setAbierta] = useState(false);
  const [retirando, setRetirando] = useState(false);
  const a = useAccionConfirmada({
    sesionPerdida,
    alRecargar: releer,
    alTerminar: () => {
      setAbierta(false);
      if (retirar) AccessibilityInfo.announceForAccessibility(retirar.listo);
      releer();
    },
  });
  const cerrar = () => {
    if (a.enviando) return;
    a.volver();
    setAbierta(false);
  };
  const { fallo } = a;
  const puedeConfirmar = !fallo || fallo.tipo === 'incierto' || fallo.tipo === 'otro';
  const pie = retirando ? (
    <View style={estilos.dos}>
      <Boton
        texto={V.volver}
        alto="grande"
        deshabilitado={a.enviando}
        alTocar={() => {
          a.volver();
          setRetirando(false);
        }}
        style={estilos.parejo}
      />
      {fallo?.tipo === 'actualizar' ? (
        <Boton
          texto="Actualizar"
          tipo="principal"
          alto="grande"
          alTocar={() => {
            a.actualizar();
            setAbierta(false);
          }}
          style={estilos.parejo}
        />
      ) : null}
      {puedeConfirmar ? <Boton texto={a.enviando ? C.retirando : fallo?.tipo === 'incierto' ? COPY.reintentar : C.confirmarRetiro.confirmar} tipo="peligro" alto="grande" ocupado={a.enviando} alTocar={() => (retirar ? void a.ejecutar(retirar.hacer) : undefined)} style={estilos.parejo} /> : null}
    </View>
  ) : retirar || ver ? (
    <View style={estilos.dos}>
      {ver ? (
        <Boton
          texto={ver.texto}
          alto="grande"
          alTocar={() => {
            cerrar();
            ver.alTocar();
          }}
          style={estilos.parejo}
        />
      ) : null}
      {retirar ? (
        <Boton
          texto={C.confirmarRetiro.confirmar}
          tipo="peligro"
          alto="grande"
          alTocar={() => {
            a.abrir();
            setRetirando(true);
          }}
          style={estilos.parejo}
        />
      ) : null}
    </View>
  ) : undefined;
  return (
    <>
      <Renglon
        titulo={renglon}
        detalle={detalle}
        etiqueta={unSoloPunto(renglon === titulo ? `${titulo}. ${detalle}` : `${renglon}, ${titulo}. ${detalle}`)}
        alTocar={() => {
          setRetirando(false);
          setAbierta(true);
        }}
      />
      <Hoja visible={abierta} titulo={retirando ? C.confirmarRetiro.titulo : titulo} alCerrar={cerrar} pie={pie}>
        {retirando && retirar
          ? retirar.textos.map((t, i) => (
              <Texto key={t} clase={i === 0 ? 'lectura' : 'nota'} color={i === 0 ? 'tinta' : 'tenue'}>
                {t}
              </Texto>
            ))
          : datos.map(([que, valor]) => (
              <View key={que} style={estilos.par} accessible accessibilityLabel={`${que}: ${valor}`}>
                <Texto clase="nota" color="tenue" style={estilos.que}>
                  {que}
                </Texto>
                <Texto clase="nota" style={estilos.valor}>
                  {valor}
                </Texto>
              </View>
            ))}
        {fallo ? <Aviso titulo={fallo.mensaje} icono="aviso" /> : null}
      </Hoja>
    </>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.grande },
  deFilas: { gap: ESPACIO.minimo },
  permiso: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: K.linea, backgroundColor: K.superficie },
  dado: { borderColor: K.lineaFuerte },
  cabeza: { flexDirection: 'row', alignItems: 'flex-start', gap: ESPACIO.medio },
  textos: { flex: 1, gap: 2 },
  segunElTexto: { alignSelf: 'flex-start' },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  quien: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingTop: ESPACIO.chico },
  acto: { gap: 2, paddingVertical: ESPACIO.chico, borderTopWidth: 1, borderTopColor: K.suave },
  // El nombre, angosto; lo que vale, el resto. Con la letra grande, lo que vale baja entero.
  par: { flexDirection: 'row', flexWrap: 'wrap', columnGap: ESPACIO.medio, paddingVertical: 6, borderTopWidth: 1, borderTopColor: K.suave },
  que: { width: 104 },
  valor: { flexGrow: 1, flexShrink: 1, flexBasis: 160 },
}));
