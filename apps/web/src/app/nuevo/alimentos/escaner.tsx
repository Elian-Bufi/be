'use client';

/**
 * La cámara, para leer el código de barras de un envase. Está prendida solo mientras esto se ve: al leerlo, al dejar de escanear, al
 * cerrar la ventana o al pasar a otra aplicación se apaga. Nada de lo que se ve se guarda ni se manda.
 */
import { useEffect, useRef, useState } from 'react';
import { abrirElLector, esperarDosIguales, NO_LEE, porQueNoSeAbrio, SE_CORTO, sePuedeEscanear } from './codigo-de-barras';
import './escaner.css';

/** Cada cuánto mira, en milisegundos: seguido para que parezca al instante, sin calentar el teléfono. */
const CADA = 120;
/** Si en este rato no leyó nada, se dice cómo ayudarlo. */
const CUESTA_DESDE = 8_000;
/** Fallas seguidas del lector del navegador para dejar de insistir. */
const DEMASIADAS = 20;

/** `false` hasta saberlo: ofrecer la cámara y que después no se pueda es peor que no ofrecerla. */
export function useSePuedeEscanear(): boolean {
  const [puede, setPuede] = useState(false);
  useEffect(() => {
    let sigue = true;
    void sePuedeEscanear().then((si) => (sigue ? setPuede(si) : undefined));
    return () => {
      sigue = false;
    };
  }, []);
  return puede;
}

type Momento = 'abriendo' | 'mirando' | 'cuesta' | 'dos';
const DICE: Readonly<Record<Momento, string>> = {
  abriendo: 'Abriendo la cámara…',
  mirando: 'Poné el código adentro del recuadro. Se lee solo.',
  cuesta: 'Si no lo lee, alejalo un poco y buscá más luz. También podés escribir el número acá abajo.',
  dos: 'Se ven dos códigos a la vez: dejá uno solo en el recuadro.',
};

/** `alDejar`: se fue a otra aplicación con la cámara abierta. */
export function Escaner({ alLeer, alFallar, alDejar }: { alLeer: (codigo: string) => void; alFallar: (porQue: string) => void; alDejar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const pista = useRef<MediaStreamTrack | null>(null);
  const [momento, setMomento] = useState<Momento>('abriendo');
  /** `null`: la cámara no tiene luz, o el navegador no la deja manejar. */
  const [luz, setLuz] = useState<boolean | null>(null);
  const avisar = useRef({ alLeer, alFallar, alDejar });
  useEffect(() => {
    avisar.current = { alLeer, alFallar, alDejar };
  });

  useEffect(() => {
    let sigue = true;
    let proximo = 0;
    let camara: MediaStream | null = null;
    const apagar = () => {
      sigue = false;
      window.clearTimeout(proximo);
      camara?.getTracks().forEach((p) => p.stop());
      pista.current = null;
    };
    const fallar = (porQue: string) => {
      if (!sigue) return;
      apagar();
      avisar.current.alFallar(porQue);
    };
    const abrir = async () => {
      const lector = await abrirElLector();
      camara = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      const donde = video.current;
      // Se cerró mientras se pedía el permiso: la cámara que llegó tarde se apaga igual.
      if (!sigue || !donde) return apagar();
      const [una] = camara.getVideoTracks();
      pista.current = una ?? null;
      una?.addEventListener('ended', () => fallar(SE_CORTO));
      if ((una?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) setLuz(false);
      donde.srcObject = camara;
      await donde.play();
      if (!sigue) return;
      setMomento('mirando');
      const desde = Date.now();
      const seguro = esperarDosIguales();
      let fallas = 0;
      const mirar = async () => {
        const seVe = await lector.detect(donde).catch(() => null);
        if (!sigue) return;
        fallas = seVe ? 0 : fallas + 1;
        if (fallas >= DEMASIADAS) return fallar(NO_LEE);
        const leido = seguro(seVe ?? []);
        if (leido !== null && leido !== 'dos') {
          apagar();
          navigator.vibrate?.(40);
          return avisar.current.alLeer(leido.codigo);
        }
        setMomento(leido === 'dos' ? 'dos' : Date.now() - desde > CUESTA_DESDE ? 'cuesta' : 'mirando');
        proximo = window.setTimeout(() => void mirar(), CADA);
      };
      void mirar();
    };
    abrir().catch((e: unknown) => fallar(porQueNoSeAbrio(e)));
    const alTapar = () => {
      if (!document.hidden || !sigue) return;
      apagar();
      avisar.current.alDejar();
    };
    document.addEventListener('visibilitychange', alTapar);
    return () => {
      document.removeEventListener('visibilitychange', alTapar);
      apagar();
    };
  }, []);

  const cambiarLaLuz = () => {
    const prender = !luz;
    pista.current?.applyConstraints({ advanced: [{ torch: prender } as MediaTrackConstraintSet] }).then(
      () => setLuz(prender),
      () => setLuz(null),
    );
  };

  return (
    <div className="be-escaner">
      <div className="be-escaner__camara" data-lista={momento === 'abriendo' ? undefined : ''}>
        <video ref={video} muted playsInline aria-hidden="true" />
        <i aria-hidden="true" />
      </div>
      <div className="be-escaner__abajo">
        <p className="be-nota" role="status">
          {DICE[momento]}
        </p>
        {luz === null ? null : (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-pressed={luz} onClick={cambiarLaLuz}>
            {luz ? 'Apagar la luz' : 'Prender la luz'}
          </button>
        )}
      </div>
    </div>
  );
}
