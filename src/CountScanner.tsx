import { useEffect, useRef, useState } from 'react';

type Props = { onRead: (code: string) => void; onClose: () => void };

export default function CountScanner({ onRead, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const onReadRef = useRef(onRead);
  useEffect(() => { onReadRef.current = onRead; }, [onRead]);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const video = videoRef.current;
    const stop = () => {
      active = false;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      if (video) video.srcObject = null;
    };
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia || !video) throw new Error('La cámara no está disponible. Usa HTTPS o ingresa el código manualmente.');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!active) { stream.getTracks().forEach(track => track.stop()); return; }
        video.srcObject = stream;
        await video.play();
        const [{ BrowserMultiFormatReader }, { ChecksumException, FormatException, NotFoundException }] = await Promise.all([
          import('@zxing/browser'), import('@zxing/library')
        ]);
        if (!active) return;
        const reader = new BrowserMultiFormatReader();
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('No se pudo preparar la lectura de la cámara.');
        const scan = () => {
          if (!active) return;
          try {
            if (video.videoWidth && video.videoHeight) {
              const width = Math.floor(video.videoWidth * 0.6);
              const height = Math.floor(video.videoHeight * 0.4);
              canvas.width = width;
              canvas.height = height;
              context.drawImage(video, (video.videoWidth - width) / 2, (video.videoHeight - height) / 2, width, height, 0, 0, width, height);
              const code = reader.decodeFromCanvas(canvas).getText().trim();
              if (code) { stop(); onReadRef.current(code); return; }
            }
          } catch (exception) {
            if (!(exception instanceof NotFoundException || exception instanceof ChecksumException || exception instanceof FormatException)) {
              stop();
              console.error('Error al leer el código:', exception);
              setError('No se pudo leer el código. Cierra la cámara e intenta nuevamente.');
              return;
            }
          }
          timer = setTimeout(scan, 180);
        };
        scan();
      } catch (exception) {
        stop();
        console.error('Error al iniciar la cámara:', exception);
        setError(exception instanceof Error ? `No se pudo iniciar la cámara: ${exception.message}` : 'No se pudo iniciar la cámara.');
      }
    };
    const visibility = () => { if (document.hidden) { stop(); setError('La cámara se detuvo al salir de la aplicación. Ciérrala para continuar.'); } };
    document.addEventListener('visibilitychange', visibility);
    void start();
    return () => { document.removeEventListener('visibilitychange', visibility); stop(); };
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Lector de códigos" className="fixed inset-0 z-50 bg-gray-950 text-white flex flex-col p-4 gap-3">
      <p className="text-center text-sm">Centra un solo código dentro del recuadro.</p>
      <div className="flex-1 min-h-0 bg-black flex items-center justify-center overflow-hidden">
        <div className="relative inline-block max-w-full">
          <video ref={videoRef} className="block w-auto h-auto max-w-full max-h-[60vh]" playsInline muted />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><div className="w-[60%] h-[40%] border-2 border-emerald-400 rounded-xl" /></div>
        </div>
      </div>
      {error && <p role="alert" className="text-red-300 text-center">{error}</p>}
      <button type="button" onClick={onClose} className="p-4 rounded-xl bg-gray-700 font-bold">CERRAR CÁMARA</button>
    </div>
  );
}
