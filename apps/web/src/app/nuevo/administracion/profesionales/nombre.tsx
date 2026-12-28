'use client';

/** Cambiar el nombre profesional. Es parte de lo que se verificó y lo ven las personas que acompaña: lleva su fundamento. */
import { COPY_ADMINISTRACION, evaluarCambioDeNombre, LARGO_MAXIMO_DEL_FUNDAMENTO, LARGO_MAXIMO_DEL_NOMBRE_VISIBLE, type ValidationIssue } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { algoCambio } from '../../datos/administracion';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { BotonQueManda } from '../piezas';
import { porQueNoSeHizo, useErrores, useMandar } from '../usar-mandar';

const N = COPY_ADMINISTRACION.nombreProfesional;
const PROBLEMA: Readonly<Record<string, string>> = { ...COPY_ADMINISTRACION.incorporacion.problema, RATIONALE_REQUIRED: 'Escribí por qué se cambia.', NAME_UNCHANGED: N.igual };

export function CambiarElNombre({ profesionalId, nombre: elDeHoy, alCerrar, alCambiar }: { profesionalId: string; nombre: string; alCerrar: () => void; alCambiar: (dice: string) => void }) {
  const id = useId();
  const { mandando, enDuda, quieto, mandar } = useMandar();
  const { formulario, errores, marcar } = useErrores<'nombre' | 'fundamento'>();
  const [alEmpezar] = useState(elDeHoy);
  const [nombre, setNombre] = useState(elDeHoy);
  const loCambiaron = elDeHoy !== alEmpezar && !enDuda;
  const [fundamento, setFundamento] = useState('');
  const [falla, setFalla] = useState<string | null>(null);
  /** Todos los problemas, cada uno en su campo. */
  const mostrar = (issues: readonly ValidationIssue[]) => {
    const nuevos: { nombre?: string; fundamento?: string } = {};
    for (const i of issues) nuevos[i.path === 'rationale' ? 'fundamento' : 'nombre'] ??= PROBLEMA[i.code] ?? N.igual;
    return marcar(nuevos);
  };

  async function cambiar(e: FormEvent) {
    e.preventDefault();
    if (mandando) return;
    setFalla(null);
    const pedido = { professionalName: nombre, expectedName: elDeHoy, rationale: fundamento };
    const evaluado = evaluarCambioDeNombre(pedido, elDeHoy);
    if (!enDuda && mostrar(evaluado.ok ? [] : evaluado.issues)) return;
    const r = await mandar(pedido, (token, clave) => apiAdministrativa.cambiarNombreProfesional(token, profesionalId, pedido, clave));
    if (!r) return;
    if (r.ok) {
      alCambiar(N.cambiado(r.datos.data.professional.displayName));
      return algoCambio();
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      algoCambio();
      return setFalla('Alguien lo cambió mientras tanto. Fijate cuál es el de ahora antes de volver a mandarlo.');
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && mostrar(r.issues)) return;
    setFalla(porQueNoSeHizo(r));
  }

  return (
    <Ventana
      titulo={N.titulo}
      bajada={`Hoy es «${elDeHoy}».`}
      ancho="chica"
      enviando={mandando}
      sinGuardar={nombre !== alEmpezar || fundamento ? 'el nombre nuevo' : null}
      enDuda={enDuda}
      alCerrar={() => {
        if (enDuda) algoCambio();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <BotonQueManda forma={id} dice={N.guardar} mandandoDice={N.guardando} mandando={mandando} />
        </>
      }
    >
      <form ref={formulario} id={id} className="be-formulario" onSubmit={cambiar} noValidate>
        {falla ? (
          <Falla texto={falla} />
        ) : loCambiaron ? (
          <p className="be-aparte" role="alert">
            Alguien lo cambió mientras escribías: ahora es «{elDeHoy}». Si lo mandás, queda el tuyo.
          </p>
        ) : null}
        <Campo etiqueta={N.nombre} ayuda="Lo ven las personas que acompaña." valor={nombre} alCambiar={setNombre} error={errores.nombre} maximo={LARGO_MAXIMO_DEL_NOMBRE_VISIBLE} deshabilitado={quieto} />
        <Campo etiqueta={N.fundamento} ayuda={`${N.fundamentoAyuda} Queda en el historial.`} valor={fundamento} alCambiar={setFundamento} error={errores.fundamento} maximo={LARGO_MAXIMO_DEL_FUNDAMENTO} renglones={3} deshabilitado={quieto} />
      </form>
    </Ventana>
  );
}
