import type { Metadata } from 'next';
import { COPY_AYUDA } from '@be/domain';
import { CanalDeContacto } from '../../components/canal-de-contacto';
import { Enlace } from '../../components/enlace';
import { HojaPublica } from '../../components/hoja-publica';

export const metadata: Metadata = { title: 'Ayuda y contacto · BE' };

/**
 * Website `/help` (UF-07 de WP-USO-FINAL, DL-169): el canal de ayuda y contacto, a un toque desde el pie de cada página
 * pública. Las direcciones llegan de la API; los casos comunes dicen qué conviene escribir. Sin una dirección cargada no se dice
 * «escribinos por correo»: se ofrece lo que sí anda, avisar el problema desde la cuenta.
 */
export default function AyudaYContacto() {
  return (
    <HojaPublica>
      <h1>{COPY_AYUDA.titulo}</h1>
      <CanalDeContacto
        conPresentacion
        sinCanal={
          <>
            <p className="bajada">Entrá a tu cuenta y tocá «Avisar un problema»: te responde Administración ahí mismo.</p>
            <div className="acciones">
              <Enlace className="boton boton--primario" href="/account">
                Ir a tu cuenta
              </Enlace>
            </div>
          </>
        }
      />
      <h2>Lo más común</h2>
      <ul className="casos-de-ayuda">
        {COPY_AYUDA.casos.map((c) => (
          <li key={c.titulo}>
            <h3>{c.titulo}</h3>
            <p>{c.texto}</p>
          </li>
        ))}
      </ul>
    </HojaPublica>
  );
}
