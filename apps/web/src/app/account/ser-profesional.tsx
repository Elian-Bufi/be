'use client';

/**
 * DL-210 y DL-218 · lo profesional de la cuenta, en dos piezas que usan la Cuenta, el Inicio y la página del pedido:
 * - **`TarjetaDelPedido`** («Tu pedido como profesional», DL-218 punto 4): que se lea en dos segundos. Pendiente: cuándo lo
 *   mandó y en qué estado está, «Lo que pediste», «Ver si ya se resolvió» y «Corregir el pedido». No habilitado: el motivo y
 *   «Volver a pedir». Habilitado: el estado y «Ir al Espacio profesional».
 * - **`ComoProfesional`** (el bloque «Como profesional» de la Cuenta): sin rol ni pedido, «¿Sos profesional?» con el botón;
 *   con un pedido, su tarjeta; habilitada, sus áreas con su situación y «Ir al Espacio profesional».
 * El pedido se escribe en su página (`/account/professional`, `formulario-del-pedido.tsx`). Los roles se leen una vez y se
 * releen solos (`useRoles`): al volver a la pestaña, cada dos minutos mientras el pedido espera y con «Ver si ya se
 * resolvió». Cuando Administración lo resuelve, la tarjeta, el menú y la barra cambian sin refrescar la página.
 */
import {
  COPY_ADMINISTRACION,
  COPY_CUENTA,
  COPY_SER_PROFESIONAL as S,
  ETIQUETA_DE_ALCANCE,
  type NombreDeIcono,
  type PedidoParaSerProfesional,
} from '@be/domain';
import Link from 'next/link';
import { useId, useState } from 'react';
import { Cargando, ErrorConReintento } from '../../components/estados';
import { Icono } from '../../components/icono';
import { PAGINA_DEL_PEDIDO } from '../../lib/copy';
import { diaSinElAnioEnCurso } from '../../lib/formato';
import { hayPedidoEsperando, useRoles, type LecturaDeRoles } from '../../lib/roles';
import { abrirElCertificado } from './professional/certificado';

const I = COPY_ADMINISTRACION.incorporacion;

/** La página del pedido y, para corregirlo, con el formulario abierto. */
export { PAGINA_DEL_PEDIDO };
export const CORREGIR_EL_PEDIDO = `${PAGINA_DEL_PEDIDO}?corregir=1`;

/** Un pedido habilitado se recuerda en el Inicio una semana; después, ya no hace falta. */
const DIAS_QUE_SE_VE_HABILITADO = 7;

const ICONO_DEL_ESTADO: Readonly<Record<PedidoParaSerProfesional['state'], NombreDeIcono>> = { PENDING: 'espera', ENABLED: 'tilde', NOT_ENABLED: 'aviso' };

/** Si el Inicio muestra la tarjeta del pedido: pendiente o no habilitado, siempre; habilitado, la primera semana. */
export function tarjetaEnElInicio(pedido: PedidoParaSerProfesional | null | undefined, ahora = Date.now()): boolean {
  if (!pedido) return false;
  if (pedido.state !== 'ENABLED') return true;
  return ahora - new Date(pedido.resolvedAt ?? pedido.createdAt).getTime() < DIAS_QUE_SE_VE_HABILITADO * 24 * 3600 * 1000;
}

export function TarjetaDelPedido({
  token,
  pedido,
  nivel = 2,
  alCorregir,
  aviso: avisoDeAfuera,
}: {
  token: string;
  pedido: PedidoParaSerProfesional;
  nivel?: 2 | 3;
  /** En la página del pedido, «Corregir el pedido» abre el formulario ahí; en las demás, lleva a la página. */
  alCorregir?: () => void;
  /** Lo que dice quien la muestra (por ejemplo, «Listo: tu pedido le llegó a Administración»). */
  aviso?: string | null;
}) {
  const id = useId();
  const { releer } = useRoles();
  const [releyendo, setReleyendo] = useState(false);
  const [aviso, setAviso] = useState<{ readonly tipo: 'info' | 'error'; readonly texto: string } | null>(null);
  const Titulo = nivel === 2 ? 'h2' : 'h3';
  const cuando = diaSinElAnioEnCurso(pedido.createdAt);
  const resuelto = diaSinElAnioEnCurso(pedido.resolvedAt ?? pedido.createdAt);

  async function verSiSeResolvio() {
    setReleyendo(true);
    setAviso(null);
    const { lectura, leyo } = await releer();
    setReleyendo(false);
    // Si la lectura falla, se dice: si no, el botón se reactiva y parece que no hizo nada.
    if (!leyo) setAviso({ tipo: 'error', texto: S.noSePudoVer });
    else setAviso({ tipo: 'info', texto: hayPedidoEsperando(lectura) ? S.sigueEnRevision : S.seResolvio });
  }

  const mensaje = aviso?.texto ?? avisoDeAfuera ?? '';
  return (
    <section className={`seccion tarjeta-del-pedido tarjeta-del-pedido--${pedido.state.toLowerCase()}`} aria-labelledby={`${id}-titulo`} data-estado={pedido.state}>
      <div className="tarjeta-del-pedido__cabecera">
        <span className="tarjeta-del-pedido__icono" aria-hidden="true">
          <Icono nombre={ICONO_DEL_ESTADO[pedido.state]} tamano={24} />
        </span>
        <div className="tarjeta-del-pedido__titulos">
          <Titulo id={`${id}-titulo`}>{S.tarjeta}</Titulo>
          {pedido.state === 'PENDING' ? (
            <p className="tarjeta-del-pedido__estado">
              <span className="insignia insignia--espera">{S.enRevision}</span>
              <span>{S.loMandaste(cuando)}</span>
            </p>
          ) : pedido.state === 'ENABLED' ? (
            <p className="tarjeta-del-pedido__estado">
              <span className="insignia insignia--si">{S.habilitado}</span>
              <span>{S.habilitadoDetalle(resuelto)}</span>
            </p>
          ) : (
            <p className="tarjeta-del-pedido__estado">
              <strong>{S.noHabilitado(pedido.reason ?? '')}</strong>
            </p>
          )}
        </div>
      </div>
      {/* Lo que dicen «Ver si ya se resolvió» y el envío: se anuncia sin mover el foco. */}
      <p className={`tarjeta-del-pedido__aviso${aviso?.tipo === 'error' ? ' campo__error' : ''}`} role="status" aria-live="polite">
        {mensaje}
      </p>
      {pedido.state === 'NOT_ENABLED' ? <p className="nota">{S.noHabilitadoEl(resuelto)}</p> : null}
      {pedido.state === 'ENABLED' ? <p>{S.espacioListo}</p> : null}
      {pedido.state !== 'ENABLED' ? <LoQuePediste token={token} pedido={pedido} /> : null}
      <div className="acciones">
        {pedido.state === 'PENDING' ? (
          <>
            <button type="button" className="boton boton--secundario" onClick={() => void verSiSeResolvio()} disabled={releyendo} aria-busy={releyendo}>
              <Icono nombre="actualizar" tamano={18} />
              {S.verSiSeResolvio}
            </button>
            {alCorregir ? (
              <button type="button" className="boton boton--enlace" onClick={alCorregir}>
                {S.corregir}
              </button>
            ) : (
              <Link className="boton boton--enlace" href={CORREGIR_EL_PEDIDO}>
                {S.corregir}
              </Link>
            )}
          </>
        ) : pedido.state === 'NOT_ENABLED' ? (
          alCorregir ? (
            <button type="button" className="boton boton--primario" onClick={alCorregir}>
              {S.volverAPedir}
            </button>
          ) : (
            <Link className="boton boton--primario" href={PAGINA_DEL_PEDIDO}>
              {S.volverAPedir}
            </Link>
          )
        ) : (
          <Link className="boton boton--primario" href="/pro">
            {COPY_CUENTA.irAlEspacio}
          </Link>
        )}
      </div>
    </section>
  );
}

/** Lo que pidió la cuenta, para que lo vea antes de corregirlo o de volver a pedirlo; el certificado, con «Ver». */
export function LoQuePediste({ token, pedido }: { token: string; pedido: PedidoParaSerProfesional }) {
  const [noAbrio, setNoAbrio] = useState(false);
  const certificado = pedido.certificate && !pedido.certificate.deleted ? pedido.certificate : null;
  return (
    <details className="ser-profesional__lo-pedido">
      <summary>{S.loQuePediste}</summary>
      <dl className="datos">
        <div>
          <dt>{I.nombre}</dt>
          <dd>{pedido.professionalName}</dd>
        </div>
        <div>
          <dt>{S.areasPedidas}</dt>
          <dd>{pedido.scopes.map((a) => ETIQUETA_DE_ALCANCE[a]).join(', ')}</dd>
        </div>
        <div>
          <dt>{S.pasoVerificacion}</dt>
          <dd>{pedido.profileType === 'HEALTH_PROFESSIONAL' ? S.conMatricula : S.conFormacion}</dd>
        </div>
        {pedido.license ? (
          <div>
            <dt>{I.matriculaNumero}</dt>
            <dd>{COPY_ADMINISTRACION.nombreProfesional.matricula(pedido.license.number, pedido.license.jurisdiction)}</dd>
          </div>
        ) : null}
        <div>
          <dt>{S.pasoCertificado.replace(' (opcional)', '')}</dt>
          <dd>
            {certificado ? (
              <>
                {certificado.contentType === 'application/pdf' ? 'PDF' : 'Imagen'}
                {certificado.byteSize ? ` · ${Math.max(1, Math.round(certificado.byteSize / 1024)).toLocaleString('es-AR')} kB` : ''}{' '}
                <button type="button" className="boton boton--enlace" onClick={() => void abrirElCertificado(token, certificado.mediaId).then((ok) => setNoAbrio(!ok))}>
                  {S.verCertificado}
                </button>
                {noAbrio ? (
                  <span className="campo__error" role="alert">
                    {' '}
                    {S.noSePudoAbrir}
                  </span>
                ) : null}
              </>
            ) : (
              S.sinCertificado
            )}
          </dd>
        </div>
        <div>
          <dt>{S.comentario}</dt>
          <dd className="texto-con-renglones">{pedido.comment ?? S.sinComentario}</dd>
        </div>
      </dl>
    </details>
  );
}

/** El bloque «Como profesional» de la Cuenta (DL-218 punto 3). */
export function ComoProfesional({ token, lectura, alReintentar }: { token: string; lectura: LecturaDeRoles; alReintentar: () => void }) {
  if (lectura.tipo === 'cargando') return <Cargando forma="renglones" filas={2} que="lo profesional de tu cuenta" />;
  if (lectura.tipo === 'error') return <ErrorConReintento mensaje={`No pudimos cargar ${S.noLeido}.`} onReintentar={alReintentar} />;
  const { esProfesional, pedido } = lectura.roles;
  const request = pedido?.request ?? null;
  if (esProfesional) {
    const areas = pedido?.areas ?? [];
    return (
      <>
        <h3>{COPY_CUENTA.tusAreas}</h3>
        {areas.length > 0 ? (
          <ul className="areas-propias">
            {areas.map((a) => (
              <li key={a.scope} className="areas-propias__area">
                <span className="areas-propias__nombre">{ETIQUETA_DE_ALCANCE[a.scope]}</span>
                <span className={`insignia${a.situation === 'CAN_OPERATE' ? ' insignia--si' : ''}`}>{COPY_ADMINISTRACION.situacion[a.situation]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="nota">{COPY_CUENTA.sinAreas}</p>
        )}
        <p className="nota">{COPY_CUENTA.noCertifica}</p>
        <div className="acciones">
          <Link className="boton boton--primario" href="/pro">
            {COPY_CUENTA.irAlEspacio}
          </Link>
        </div>
      </>
    );
  }
  if (request) return <TarjetaDelPedido token={token} pedido={request} nivel={3} />;
  return (
    <>
      <h3>{S.titulo}</h3>
      <p>{S.queEs}</p>
      <div className="acciones">
        <Link className="boton boton--secundario" href={PAGINA_DEL_PEDIDO}>
          {S.abrir}
        </Link>
      </div>
    </>
  );
}
