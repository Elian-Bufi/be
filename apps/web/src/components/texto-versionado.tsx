import type { VersionDeTexto } from '@be/domain';
import { diaCivil } from '../lib/formato';

/**
 * Texto versionado (08 §12.2): muestra id, vigencia y hash de la versión exacta que el registro acepta. La huella va al final: prueba qué
 * texto es, no ayuda a leerlo. Navegable con encabezados; sin scroll forzado para habilitar nada (10-B10:503-512).
 * El alta lo abre en otra pestaña, con el formulario a medio llenar en la suya: por eso no ofrece volver a crear la cuenta.
 */
export function TextoVersionado({ version }: { version: VersionDeTexto }) {
  const [titulo, ...parrafos] = version.texto.split('\n\n');
  return (
    <article className="texto-legal" aria-labelledby="texto-titulo">
      <h1 id="texto-titulo">{titulo}</h1>
      <p className="texto-legal__version">
        Vigente desde el {diaCivil(version.vigenteDesde.slice(0, 10))} · versión <code>{version.id}</code>
      </p>
      {parrafos.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      <p className="texto-legal__huella">
        Huella SHA-256 de este texto: <code className="huella">{version.hash}</code>
      </p>
    </article>
  );
}
