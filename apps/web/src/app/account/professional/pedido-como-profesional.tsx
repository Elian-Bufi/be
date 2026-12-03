'use client';

/**
 * Website `/account/professional` (DL-218) · el pedido para ser profesional, en su propia página: el formulario, con lugar
 * para leerlo, o la tarjeta del pedido que espera.
 * - **Sin pedido, o con uno que no se habilitó:** el formulario (con lo anterior ya cargado para volver a pedirlo).
 * - **Con uno que espera:** su tarjeta; «Corregir el pedido» abre el formulario acá mismo (`?corregir=1` lo abre de entrada:
 *   así llegan la tarjeta del Inicio y la de Cuenta).
 * - **Ya profesional:** lo dice y lleva al Espacio profesional.
 * Al enviar, los roles se vuelven a leer (`useRoles`): la tarjeta del Inicio, la de Cuenta y el menú quedan al día.
 */
import { COPY_CUENTA, COPY_SER_PROFESIONAL as S, type PedidoParaSerProfesional } from '@be/domain';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Cargando, ErrorConReintento } from '../../../components/estados';
import { Aviso } from '../../../components/formulario';
import { useRoles } from '../../../lib/roles';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { PAGINA_DEL_PEDIDO, TarjetaDelPedido } from '../ser-profesional';
import { FormularioDelPedido } from './formulario-del-pedido';

export function PedidoComoProfesional() {
  const router = useRouter();
  const parametros = useSearchParams();
  const { token, sesionPerdida } = useSesionRequerida(PAGINA_DEL_PEDIDO);
  const { lectura, releer } = useRoles();
  const [editando, setEditando] = useState(parametros.get('corregir') === '1');
  const [enviado, setEnviado] = useState<PedidoParaSerProfesional | null>(null);
  const [aviso, setAviso] = useState<{ readonly tipo: 'info' | 'error'; readonly texto: string } | null>(null);

  if (!token) return <EsperandoSesion />;
  if (lectura.tipo === 'cargando') return <Cargando forma="tarjeta" filas={4} que={S.noLeido} />;
  if (lectura.tipo === 'error') return <ErrorConReintento mensaje={`No pudimos cargar ${S.noLeido}.`} onReintentar={() => void releer()} />;

  const { esProfesional, pedido } = lectura.roles;
  if (esProfesional) {
    return (
      <>
        <Aviso tipo="info">
          <p>{S.yaHabilitada}</p>
        </Aviso>
        <div className="acciones">
          <Link className="boton boton--primario" href="/pro">
            {COPY_CUENTA.irAlEspacio}
          </Link>
          <Link className="boton boton--secundario" href="/account">
            {S.volverACuenta}
          </Link>
        </div>
      </>
    );
  }

  // Lo que devolvió la API al enviar vale hasta que la lectura de los roles lo trae.
  const leido = pedido?.request ?? null;
  const actual = enviado && (!leido || leido.requestId !== enviado.requestId) ? enviado : leido;
  const mostrarFormulario = editando || !actual || actual.state === 'NOT_ENABLED';

  const cerrar = (texto: { readonly tipo: 'info' | 'error'; readonly texto: string } | null) => {
    setEditando(false);
    setAviso(texto);
    // Sin `?corregir=1` en la dirección: recargar no vuelve a abrir el formulario.
    if (parametros.get('corregir')) router.replace(PAGINA_DEL_PEDIDO);
  };

  if (mostrarFormulario) {
    return (
      <>
        {aviso ? (
          <Aviso tipo={aviso.tipo} enfocar>
            <p>{aviso.texto}</p>
          </Aviso>
        ) : null}
        <FormularioDelPedido
          key={actual?.requestId ?? 'nuevo'}
          token={token}
          anterior={actual}
          alPerderSesion={sesionPerdida}
          alCancelar={() => (actual && actual.state === 'PENDING' ? cerrar(null) : router.push('/account'))}
          alEnviar={(texto, nuevo) => {
            setEnviado(nuevo);
            cerrar({ tipo: 'info', texto });
            void releer();
          }}
          alCambiarMientrasTanto={() => {
            cerrar({ tipo: 'error', texto: S.cambioMientrasTanto });
            void releer();
          }}
          alSerYaProfesional={() => {
            cerrar({ tipo: 'info', texto: S.yaEsProfesional });
            void releer();
          }}
        />
      </>
    );
  }

  return (
    <>
      <TarjetaDelPedido token={token} pedido={actual} alCorregir={() => setEditando(true)} aviso={aviso?.tipo === 'info' ? aviso.texto : null} />
      {aviso?.tipo === 'error' ? (
        <Aviso tipo="error" enfocar>
          <p>{aviso.texto}</p>
        </Aviso>
      ) : null}
      <p>
        <Link href="/account">{S.volverACuenta}</Link>
      </p>
    </>
  );
}
