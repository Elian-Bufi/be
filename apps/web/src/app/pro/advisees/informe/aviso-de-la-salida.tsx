'use client';

/**
 * DL-245 · el aviso de una salida del informe que no se puede abrir (la presentación, el PDF o el recap): en el medio de la
 * pantalla, qué pasó, qué se puede hacer y el camino de vuelta, con botones. `LimiteDeLaSalida` muestra el mismo aviso si
 * algo falla al dibujarla, para que la página nunca quede en blanco. Los textos, en `aviso-de-la-salida-reglas.ts`.
 */
import { Component, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { AVISO_DE_LA_SALIDA, type MotivoDelAviso } from './aviso-de-la-salida-reglas';
import './aviso-de-la-salida.css';

export function AvisoDeLaSalida({ motivo, vuelta, onReintentar = null }: { motivo: MotivoDelAviso; vuelta: { readonly href: string; readonly texto: string }; onReintentar?: (() => void) | null }) {
  const a = AVISO_DE_LA_SALIDA[motivo];
  return (
    <div className="aviso-de-la-salida" data-aviso-de-la-salida={motivo}>
      <section className="aviso-de-la-salida__tarjeta" role="alert" aria-labelledby="aviso-de-la-salida-titulo">
        <Icono nombre={motivo === 'RED' ? 'sin-conexion' : motivo === 'SERVICIO' ? 'servicio' : motivo === 'LIMITE' ? 'espera' : 'aviso'} tamano={24} />
        <h1 id="aviso-de-la-salida-titulo" className="aviso-de-la-salida__titulo">
          {a.titulo}
        </h1>
        <p className="aviso-de-la-salida__texto">{a.texto}</p>
        <div className="acciones acciones--izquierda aviso-de-la-salida__acciones">
          {a.accion === 'RECARGAR' ? (
            <button type="button" className="boton boton--primario" onClick={() => window.location.reload()} data-recargar>
              <Icono nombre="actualizar" tamano={18} />
              Recargar la página
            </button>
          ) : a.accion === 'REINTENTAR' && onReintentar ? (
            <button type="button" className="boton boton--primario" onClick={onReintentar} data-reintentar>
              <Icono nombre="actualizar" tamano={18} />
              Reintentar
            </button>
          ) : null}
          <Enlace className="boton boton--secundario" href={vuelta.href} data-volver>
            <Icono nombre="volver" tamano={18} />
            {vuelta.texto}
          </Enlace>
        </div>
      </section>
    </div>
  );
}

/** Si algo falla al dibujar una salida, el aviso en su lugar (y no la página en blanco). */
export class LimiteDeLaSalida extends Component<{ vuelta: { readonly href: string; readonly texto: string }; children: ReactNode }, { fallo: boolean }> {
  override state = { fallo: false };

  static getDerivedStateFromError(): { fallo: boolean } {
    return { fallo: true };
  }

  override render(): ReactNode {
    return this.state.fallo ? <AvisoDeLaSalida motivo="NO_SE_PUDO_DIBUJAR" vuelta={this.props.vuelta} /> : this.props.children;
  }
}
