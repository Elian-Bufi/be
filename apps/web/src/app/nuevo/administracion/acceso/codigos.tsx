'use client';

/**
 * Los códigos de recuperación, recién hechos: se ven una sola vez. Ocupan la página, y no se sigue hasta decir que se guardaron;
 * recargar los perdería, así que también se pregunta. Para tener otros hace falta la contraseña (`GenerarCodigos`).
 */
import { COPY_ADMINISTRACION } from '@be/domain';
import { useEffect, useId, useRef } from 'react';
import { Icono } from '../../../../components/icono';
import { useCambiosParaSalir } from '../../../../components/salida-segura';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { useAdministracion } from '../../../../lib/sesion-administrativa';
import { Falla } from '../../piezas/falla';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { Copiar } from '../copiar';
import { CampoDeAcceso } from './campo-de-acceso';
import { useUnPaso } from './usar-un-paso';

const C = COPY_ADMINISTRACION.codigos;

export function CodigosParaGuardar() {
  const { codigosPorGuardar, mostrarCodigos } = useAdministracion();
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  useCambiosParaSalir(codigosPorGuardar !== null, 'los códigos de recuperación');
  if (!codigosPorGuardar) return null;
  return (
    <section className="be-admin-entrada">
      <h1 ref={titulo} tabIndex={-1}>
        {C.titulo}
      </h1>
      <p>{C.ayuda}</p>
      <ol className="be-admin-codigos">
        {codigosPorGuardar.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <div className="be-admin-salidas">
        <Copiar que={codigosPorGuardar.join('\n')} texto="Copiar los diez" />
        <button type="button" className="be-boton" onClick={() => mostrarCodigos(null)}>
          <Icono nombre="tilde" tamano={18} />
          {C.listo}
        </button>
      </div>
    </section>
  );
}

export function GenerarCodigos({ alCerrar }: { alCerrar: () => void }) {
  const id = useId();
  const { mostrarCodigos } = useAdministracion();
  const paso = useUnPaso({
    forma: (escrito) => (escrito ? null : COPY_ADMINISTRACION.seguridad.faltaContrasena),
    mandar: (token, escrito) => apiAdministrativa.regenerarCodigos(token, escrito),
    alValer: ({ data }) => {
      alCerrar();
      mostrarCodigos(data.recoveryCodes);
    },
  });
  const { campo } = paso;
  return (
    <Ventana
      titulo={C.regenerar}
      ancho="chica"
      enviando={paso.enviando}
      enfocar={campo}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={paso.enviando || undefined} aria-busy={paso.enviando}>
            {paso.enviando ? 'Generando…' : C.regenerar}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={paso.enviar} noValidate>
        {paso.falla ? <Falla texto={paso.falla} /> : null}
        <p>{C.regenerarAyuda}</p>
        <CampoDeAcceso que="contrasena" etiqueta={COPY_ADMINISTRACION.entrada.contrasena} valor={paso.escrito} alCambiar={paso.escribir} error={paso.error} enviando={paso.enviando} referencia={campo} />
      </form>
    </Ventana>
  );
}
