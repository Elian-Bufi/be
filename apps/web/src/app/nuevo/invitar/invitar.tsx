'use client';

/**
 * Invitar a alguien: se marca qué se le pide compartir, se crea y se la manda. Un solo enlace, un solo QR y un solo código para todas
 * las áreas (DL-243).
 * - **El enlace y el código se ven solo en ese momento:** BE no los guarda. Para mandarlos otra vez se hace otra igual (`como`), y si la
 *   anterior seguía en pie se anula cuando la nueva ya quedó.
 * - Nada se manda desde BE: se abre WhatsApp con el mensaje escrito, se copia, o la persona lo escanea.
 */
import { COPY_INVITACION, enlaceDeInvitacion, type Alcance } from '@be/domain';
import { useEffect, useState } from 'react';
import { CodigoQr } from '../../../components/codigo-qr';
import { Icono } from '../../../components/icono';
import { useAreasParaInvitar, useCrearUnaInvitacion, type InvitacionCreada } from '../datos/invitaciones';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { useAbrir } from '../marco/abrir';
import { Falla } from '../piezas/falla';
import { Cancelar, Listo, Ventana } from '../piezas/ventana';
import { AreasParaElegir } from './areas';
import { alTocarUna, elDia, elDiaYLaHora, enFrase, lasMarcadas, porQueNoInvita, susAreas, type UnaInvitacion } from './lectura';
import './invitar.css';

export function VentanaDeInvitar({ token, identidadId, sesionPerdida, como, alCerrar }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; como: UnaInvitacion | null; alCerrar: () => void }) {
  const { cambiarPor } = useAbrir();
  const { lectura, releer } = useAreasParaInvitar(token, sesionPerdida);
  const { creando, crear, releer: releerLoMandado } = useCrearUnaInvitacion(token, identidadId, sesionPerdida);
  /** `null`: todavía no se tocó ninguna. Vienen todas, o las de la que se repite. */
  const [tocadas, setTocadas] = useState<readonly Alcance[] | null>(null);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);
  const [lista, setLista] = useState<{ readonly creada: InvitacionCreada; readonly sobra: boolean } | null>(null);
  const [vuelta, setVuelta] = useState(0);
  // Hecha la que reemplaza a otra, «Crear otra» es una nueva.
  const enLugarDe = vuelta === 0 && como?.estado === 'PENDING' ? como : null;

  const areas = lectura.tipo === 'lista' ? lectura.valor : [];
  const disponibles = areas.map((a) => a.scope.code as Alcance);
  const marcadas = lasMarcadas(disponibles, tocadas ?? (como ? susAreas(como) : disponibles));
  const noPuede = lectura.tipo === 'lista' ? porQueNoInvita(disponibles) : null;
  const seEligen = lectura.tipo === 'lista' && noPuede === null;

  const crearla = async () => {
    if (creando || !seEligen) return;
    if (marcadas.length === 0) return setFalla({ texto: COPY_INVITACION.marcarUnArea, enDuda: false });
    setFalla(null);
    const r = await crear(marcadas, enLugarDe);
    if (!r) return;
    if ('creada' in r) return setLista(r);
    if (r.deLasAreas) releer(true);
    setFalla({ texto: r.noSePudo, enDuda: r.enDuda });
  };

  if (lista) {
    return (
      <Ventana
        titulo={COPY_INVITACION.lista}
        bajada={`Para compartir ${enFrase(lista.creada.invitations.map((i) => i.scope.label))}. Vence ${elDiaYLaHora(lista.creada.expiresAt)}.`}
        ancho="media"
        queMuestra="lista"
        alCerrar={alCerrar}
        pie={
          <>
            <button
              type="button"
              className="be-boton be-boton--secundario"
              onClick={() => {
                setLista(null);
                setTocadas(null);
                setVuelta((v) => v + 1);
              }}
            >
              {COPY_INVITACION.otraInvitacion}
            </button>
            <Listo />
          </>
        }
      >
        {lista.sobra && enLugarDe ? <Falla texto={`La nueva quedó, pero la anterior no se pudo anular: sigue sirviendo hasta el ${elDia(enLugarDe.vence)}. Está en «Esperan una respuesta».`} /> : null}
        <ParaMandarla creada={lista.creada} />
      </Ventana>
    );
  }
  return (
    <Ventana
      titulo={enLugarDe ? 'Mandar otra' : 'Invitar a alguien'}
      bajada={enLugarDe ? `El enlace anterior no se puede volver a ver. Se crea uno nuevo, y el que vence ${elDiaYLaHora(enLugarDe.vence)} deja de servir.` : 'Con un enlace, un QR o un código, para una sola persona.'}
      ancho="media"
      queMuestra="elegir"
      enviando={creando}
      sinGuardar={falla?.enDuda ? 'la invitación' : null}
      enDuda={falla?.enDuda ?? false}
      alCerrar={() => {
        if (falla?.enDuda) void releerLoMandado();
        alCerrar();
      }}
      pie={
        <>
          <p className="be-nota be-ventana__estado">Vence en siete días. La podés anular antes.</p>
          <Cancelar />
          <button type="button" className="be-boton" aria-disabled={creando || !seEligen} onClick={() => void crearla()}>
            {creando ? 'Creando…' : falla?.enDuda ? 'Reintentar' : 'Crear la invitación'}
          </button>
        </>
      }
    >
      {falla ? <Falla texto={falla.texto} /> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'las áreas en las que podés invitar')} reintentar={releer} /> : null}
      {noPuede ? <p className="be-vacio">{noPuede}</p> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-invitar-espera" aria-hidden="true" /> : null}
      {seEligen ? (
        <AreasParaElegir
          titulo="Qué le pedís compartir"
          areas={areas.map((a) => ({ area: a.scope.code as Alcance, nombre: a.scope.label }))}
          marcadas={marcadas}
          alTocar={(a) => {
            // Con la duda en pie se reintenta lo mismo: con otras áreas sería otra invitación.
            if (creando || falla?.enDuda) return;
            setFalla(null);
            setTocadas(alTocarUna(disponibles, marcadas, a));
          }}
          quietas={creando || (falla?.enDuda ?? false)}
        />
      ) : null}
      {como === null ? (
        <div className="be-aparte be-invitar-ya-usa">
          <p>¿Ya usa BE? Con el código que ve en su cuenta le pedís el vínculo directo.</p>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={creando} onClick={() => cambiarPor({ que: 'pedir' })}>
            Pedir un vínculo
          </button>
        </div>
      ) : null}
    </Ventana>
  );
}

/** El QR, el código y las formas de mandarla. */
function ParaMandarla({ creada }: { creada: InvitacionCreada }) {
  const enlace = enlaceDeInvitacion(window.location.origin, creada.token);
  const mensaje = COPY_INVITACION.mensajeDeVariasAreas(
    creada.invitations.map((i) => i.scope.label),
    enlace,
    creada.code,
    elDia(creada.expiresAt),
  );
  const [copiado, setCopiado] = useState<'enlace' | 'mensaje' | 'no' | null>(null);
  // El menú de compartir está en el teléfono y en algunos navegadores.
  const [seComparte, setSeComparte] = useState(false);
  useEffect(() => setSeComparte(typeof navigator.share === 'function'), []);
  const copiar = async (que: 'enlace' | 'mensaje', texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(que);
    } catch {
      setCopiado('no');
    }
  };
  return (
    <div className="be-invitar-lista">
      <figure>
        <CodigoQr texto={enlace} etiqueta="Código QR de la invitación" tamano={216} />
        <figcaption className="be-nota">{COPY_INVITACION.qrAyuda}</figcaption>
      </figure>
      <div>
        <p>Al abrirla lee qué le pedís compartir, y decide. Lo puede retirar cuando quiera.</p>
        <div className="be-invitar-mandar">
          <a className="be-boton" href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer">
            Mandar por WhatsApp
            <Icono nombre="abrir" tamano={15} />
          </a>
          <button type="button" className="be-boton be-boton--secundario" onClick={() => void copiar('enlace', enlace)}>
            <Icono nombre={copiado === 'enlace' ? 'tilde' : 'duplicar'} tamano={18} />
            Copiar el enlace
          </button>
          <button type="button" className="be-boton be-boton--secundario" onClick={() => void copiar('mensaje', mensaje)}>
            <Icono nombre={copiado === 'mensaje' ? 'tilde' : 'duplicar'} tamano={18} />
            Copiar el mensaje
          </button>
          {seComparte ? (
            <button type="button" className="be-boton be-boton--secundario" onClick={() => void navigator.share({ text: mensaje }).catch(() => undefined)}>
              Compartir de otra forma
            </button>
          ) : null}
        </div>
        <p className="be-nota" role="status">
          {copiado === 'enlace' ? 'Enlace copiado.' : copiado === 'mensaje' ? 'Mensaje copiado.' : copiado === 'no' ? 'El navegador no dejó copiarlo. Usá el QR o el código.' : ''}
        </p>
        <dl className="be-invitar-codigo">
          <dt>O con el código</dt>
          <dd translate="no">{creada.code}</dd>
        </dl>
        <p className="be-nota">Lo escribe en la app, en Perfil › «Tengo un código».</p>
      </div>
      <p className="be-aparte">{COPY_INVITACION.soloAhora}</p>
    </div>
  );
}
