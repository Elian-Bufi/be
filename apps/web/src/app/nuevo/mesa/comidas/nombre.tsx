'use client';

/** Poner o cambiar un nombre: el de un día, una comida o una opción. Con «Enter» se guarda. */
import { useRef, useState } from 'react';
import { Campo } from '../../piezas/campo';
import { Cancelar, Ventana } from '../../piezas/ventana';

export interface QueNombre {
  readonly titulo: string;
  readonly bajada?: string;
  /** El que tiene; vacío si todavía no existe. */
  readonly valor: string;
  readonly maximo: number;
  readonly boton: string;
  /** Los de siempre, a un toque. */
  readonly sugerencias?: readonly string[];
  readonly alGuardar: (nombre: string) => void;
}

export function VentanaDelNombre({ que, alCerrar }: { que: QueNombre; alCerrar: () => void }) {
  const [nombre, setNombre] = useState(que.valor);
  const [falta, setFalta] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const guardar = (elegido: string) => {
    if (!elegido.trim()) {
      setFalta(true);
      campo.current?.focus();
      return;
    }
    alCerrar();
    que.alGuardar(elegido.trim());
  };
  return (
    <Ventana
      titulo={que.titulo}
      bajada={que.bajada}
      ancho="chica"
      enfocar={campo}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form="be-mesacom-nombre" className="be-boton">
            {que.boton}
          </button>
        </>
      }
    >
      <form
        id="be-mesacom-nombre"
        className="be-mesacom-nombre"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          guardar(nombre);
        }}
      >
        <Campo
          etiqueta="Nombre"
          referencia={campo}
          valor={nombre}
          maximo={que.maximo}
          error={falta ? 'Falta el nombre.' : null}
          alCambiar={(v) => {
            setNombre(v);
            setFalta(false);
          }}
        />
        {que.sugerencias && que.sugerencias.length > 0 ? (
          <div className="be-mesacom-nombre__sugerencias" role="group" aria-label="Los de siempre">
            {que.sugerencias.map((s) => (
              <button key={s} type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => guardar(s)}>
                {s}
              </button>
            ))}
          </div>
        ) : null}
      </form>
    </Ventana>
  );
}
