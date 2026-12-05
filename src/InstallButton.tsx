import { useEffect, useState } from 'react';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let installPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event as InstallPromptEvent;
  listeners.forEach(listener => listener());
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  listeners.forEach(listener => listener());
});

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && navigator.standalone === true);
}

export default function InstallButton() {
  const [installed, setInstalled] = useState(isStandalone);
  const [message, setMessage] = useState('');
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const update = () => {
      if (isStandalone()) setInstalled(true);
    };
    const installedHandler = () => { setInstalled(true); setMessage(''); };
    listeners.add(update);
    window.addEventListener('appinstalled', installedHandler);
    return () => {
      listeners.delete(update);
      window.removeEventListener('appinstalled', installedHandler);
    };
  }, []);

  const install = async () => {
    if (!installPrompt) {
      setMessage(/iPhone|iPad|iPod/i.test(navigator.userAgent)
        ? 'En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».'
        : 'Abre el menú del navegador y elige «Instalar aplicación» o «Añadir a pantalla de inicio». Si ya está instalada, ábrela desde su ícono.');
      return;
    }

    const prompt = installPrompt;
    installPrompt = null;
    setInstalling(true);
    setMessage('');
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'dismissed') setMessage('Instalación cancelada. Puedes intentarlo desde el menú del navegador.');
    } catch (error) {
      console.error('No se pudo abrir la instalación de la PWA:', error);
      setMessage('No se pudo abrir la instalación. Usa el menú del navegador para instalar la aplicación.');
    } finally {
      setInstalling(false);
    }
  };

  if (installed) return null;
  return (
    <div className="text-center">
      <button type="button" onClick={install} disabled={installing} className="px-5 py-3 rounded-xl border border-blue-500 text-blue-500 font-bold disabled:opacity-50">
        INSTALAR APLICACIÓN
      </button>
      {message && <p role="status" className="mt-2 text-sm text-gray-500">{message}</p>}
    </div>
  );
}
