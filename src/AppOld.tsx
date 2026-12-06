// import { useState, useEffect, useRef } from 'react';
// import Cropper from 'react-cropper';
// import 'cropperjs/dist/cropper.css';
// import InstallButton from './InstallButton';
// import CountScreen from './CountScreen';

// const APP_VERSION = "v1.0.3";
// const apiBaseUrl = import.meta.env.DEV
//   ? new URL(import.meta.env.BASE_URL, window.location.origin).href.replace(/\/+$/, '')
//   : import.meta.env.VITE_MRC_API_URL?.trim().replace(/\/+$/, '');
// type AuthorizedLocal = { id: number; nombre: string };
// type Warehouse = { id: number; localId: number; nombre: string };
// type Catalog = { owner: string; locales: AuthorizedLocal[]; depositos: Warehouse[] };
// const catalogKey = 'mrc_pwa_catalog';

// function isWarehouse(value: unknown): value is Warehouse {
//   if (typeof value !== 'object' || value === null) return false;
//   const warehouse = value as { id?: unknown; localId?: unknown; nombre?: unknown };
//   return typeof warehouse.id === 'number' && Number.isInteger(warehouse.id) && warehouse.id >= 0 &&
//     typeof warehouse.localId === 'number' && Number.isInteger(warehouse.localId) && warehouse.localId > 0 &&
//     typeof warehouse.nombre === 'string';
// }

// async function catalogOwner(token: string): Promise<string> {
//   const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
//   return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
// }

// function isCatalogLocal(value: unknown): value is AuthorizedLocal {
//   if (typeof value !== 'object' || value === null) return false;
//   const local = value as { id?: unknown; nombre?: unknown };
//   return typeof local.id === 'number' && Number.isInteger(local.id) && local.id > 0 &&
//     typeof local.nombre === 'string';
// }

// function isAuthorizedLocal(value: unknown): value is AuthorizedLocal {
//   return isCatalogLocal(value) && value.nombre.trim().length > 0;
// }

// function parseAuthorizedLocals(value: unknown): AuthorizedLocal[] {
//   if (!Array.isArray(value) || value.length === 0 || !value.every(isAuthorizedLocal)) {
//     throw new Error('El servidor no devolvió locales autorizados válidos.');
//   }
//   return value;
// }

// export default function App() {
//   const [step, setStep] = useState<'config' | 'menu' | 'capture' | 'count'>(() => {
//     const savedStep = sessionStorage.getItem('mrc_pwa_step');
//     return savedStep === 'capture' || savedStep === 'count' ? savedStep : 'config';
//   });
//   const [tipoDocumento, setTipoDocumento] = useState<'compra' | 'transferencia'>(() =>
//     sessionStorage.getItem('mrc_pwa_mode') === 'transferencia' ? 'transferencia' : 'compra');
//   const [localDestino, setLocalDestino] = useState('');
//   const [depositoOrigen, setDepositoOrigen] = useState('');
//   const [depositoDestino, setDepositoDestino] = useState('');
//   const [catalogo, setCatalogo] = useState<Catalog | null>(null);
//   const [estadoCatalogo, setEstadoCatalogo] = useState('');
//   const [actualizandoCatalogo, setActualizandoCatalogo] = useState(false);
//   const [config, setConfig] = useState({ country: 'AR', showDebugInfo: true, theme: 'dark' });
//   const [documentoFile, setDocumentoFile] = useState<File | null>(null);
//   const [localesAutorizados, setLocalesAutorizados] = useState<AuthorizedLocal[]>([]);
//   const [localSeleccionado, setLocalSeleccionado] = useState('');
//   const [vinculoValidado, setVinculoValidado] = useState(false);
//   const [estadoVinculacion, setEstadoVinculacion] = useState('Sin vínculo validado por el servidor.');
//   const [enviando, setEnviando] = useState(false);
//   const [estadoEnvio, setEstadoEnvio] = useState('');

//   const [imageSrc, setImageSrc] = useState<string | null>(null);
//   const cropperRef = useRef<any>(null);

//   const cameraInputRef = useRef<HTMLInputElement>(null);
//   const galleryInputRef = useRef<HTMLInputElement>(null);

//   useEffect(() => {
//     if (!imageSrc) return;
//     return () => URL.revokeObjectURL(imageSrc);
//   }, [imageSrc]);

//   useEffect(() => {
//     const saved = localStorage.getItem('mrc_config');
//     if (saved) {
//       const savedConfig = JSON.parse(saved);
//       if (savedConfig && typeof savedConfig === 'object' && !Array.isArray(savedConfig)) {
//         if (Object.hasOwn(savedConfig, 'id') || Object.hasOwn(savedConfig, 'license')) {
//           delete savedConfig.id;
//           delete savedConfig.license;
//           localStorage.setItem('mrc_config', JSON.stringify(savedConfig));
//         }
//         setConfig(current => ({ ...current, ...savedConfig }));
//       }
//       setStep(current => current === 'config' ? 'menu' : current);
//     }

//     localStorage.removeItem('mrc_pwa_token');
//     const url = new URL(window.location.href);
//     const legacyQueryToken = url.searchParams.get('token');
//     const qrToken = new URLSearchParams(url.hash.slice(1)).get('token');
//     if (legacyQueryToken) url.searchParams.delete('token');
//     if (qrToken) url.hash = '';
//     if (legacyQueryToken || qrToken) window.history.replaceState({}, document.title, url);

//     if (!import.meta.env.DEV && !window.isSecureContext) {
//       setEstadoVinculacion('Abre la PWA mediante HTTPS para proteger y validar el vínculo.');
//       return;
//     }

//     if (!apiBaseUrl) {
//       setEstadoVinculacion(legacyQueryToken
//         ? 'Este QR es anterior y ya no se acepta. Solicita un vínculo nuevo.'
//         : 'La validación segura aún no está configurada en este entorno.');
//       return;
//     }

//     let apiUrl: URL;
//     try {
//       apiUrl = new URL(apiBaseUrl);
//     } catch {
//       setEstadoVinculacion('No se pudo validar el vínculo: la URL del API no es válida.');
//       return;
//     }

//     if (apiUrl.protocol !== 'https:' && !(import.meta.env.DEV && apiUrl.protocol === 'http:')) {
//       setEstadoVinculacion('No se pudo validar el vínculo: el API debe usar HTTPS.');
//       return;
//     }

//     const deviceToken = localStorage.getItem('mrc_pwa_device_token');
//     if (!qrToken && !deviceToken) {
//       setEstadoVinculacion(legacyQueryToken
//         ? 'Este QR es anterior y ya no se acepta. Solicita un vínculo nuevo.'
//         : 'Sin vínculo validado por el servidor.');
//       return;
//     }

//     const controller = new AbortController();
//     let cancelled = false;
//     setEstadoVinculacion(qrToken ? 'Vinculando este dispositivo…' : 'Validando vínculo seguro…');

//     const validateLink = async () => {
//       try {
//         const response = qrToken
//           ? await fetch(`${apiBaseUrl}/api/ai/pwa/redeem`, {
//             method: 'POST',
//             headers: { 'Content-Type': 'application/json' },
//             body: JSON.stringify({ token: qrToken }),
//             signal: controller.signal
//           })
//           : await fetch(`${apiBaseUrl}/api/ai/pwa/context`, {
//             headers: { Authorization: `Bearer ${deviceToken}` },
//             signal: controller.signal
//           });

//         if (response.status === 401) {
//           if (!qrToken) {
//             localStorage.removeItem('mrc_pwa_device_token');
//             localStorage.removeItem(catalogKey);
//           }
//           throw new Error(qrToken
//             ? 'El QR es inválido, venció o ya fue utilizado. Solicita uno nuevo.'
//             : 'El vínculo no es válido o fue revocado. Solicita un QR nuevo.');
//         }
//         if (!response.ok) {
//           throw new Error('No se pudo validar el vínculo con el servidor.');
//         }

//         const data = await response.json() as { deviceToken?: unknown; locales?: unknown };
//         const locals = parseAuthorizedLocals(data.locales);
//         if (qrToken) {
//           if (typeof data.deviceToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.deviceToken)) {
//             throw new Error('El servidor no devolvió una credencial de dispositivo válida.');
//           }
//           localStorage.removeItem(catalogKey);
//           localStorage.setItem('mrc_pwa_device_token', data.deviceToken);
//         }

//         if (!cancelled) {
//           setLocalesAutorizados(locals);
//           setLocalSeleccionado(String(locals[0].id));
//           setVinculoValidado(true);
//           setEstadoVinculacion('Vínculo validado. Selecciona el local donde ingresará la compra.');
//           setStep(current => current === 'config' ? 'menu' : current);
//         }
//       } catch (error) {
//         if (!cancelled && !(error instanceof DOMException && error.name === 'AbortError')) {
//           setVinculoValidado(false);
//           setLocalesAutorizados([]);
//           setEstadoVinculacion(error instanceof Error ? error.message : 'No se pudo validar el vínculo.');
//         }
//       }
//     };

//     void validateLink();
//     return () => {
//       cancelled = true;
//       controller.abort();
//     };
//   }, []);

//   useEffect(() => {
//     if (!vinculoValidado) return;
//     let cancelled = false;
//     const loadCatalog = async () => {
//       try {
//         const token = localStorage.getItem('mrc_pwa_device_token');
//         const stored = localStorage.getItem(catalogKey);
//         if (!token || !stored) return;
//         const data = JSON.parse(stored) as Partial<Catalog>;
//         if (data.owner !== await catalogOwner(token)) return;
//         if (!Array.isArray(data.locales) || !data.locales.every(isCatalogLocal) ||
//             !Array.isArray(data.depositos) || !data.depositos.every(isWarehouse)) {
//           throw new Error('El catálogo guardado no es válido. Actualiza las listas.');
//         }
//         if (!cancelled) setCatalogo({ owner: data.owner, locales: data.locales, depositos: data.depositos });
//       } catch (error) {
//         if (!cancelled) setEstadoCatalogo(error instanceof Error ? error.message : 'No se pudo leer el catálogo guardado.');
//       }
//     };
//     void loadCatalog();
//     return () => { cancelled = true; };
//   }, [vinculoValidado]);

//   const actualizarCatalogo = async () => {
//     const token = localStorage.getItem('mrc_pwa_device_token');
//     if (!apiBaseUrl || !token || !vinculoValidado || actualizandoCatalogo) return;
//     setActualizandoCatalogo(true);
//     setEstadoCatalogo('Consultando locales y depósitos…');
//     try {
//       const headers = { Authorization: `Bearer ${token}` };
//       const responses = await Promise.all(['locals', 'warehouses'].map(path => fetch(`${apiBaseUrl}/api/ai/pwa/${path}`, { headers })));
//       if (responses.some(response => response.status === 401)) {
//         localStorage.removeItem('mrc_pwa_device_token');
//         localStorage.removeItem(catalogKey);
//         setCatalogo(null);
//         setVinculoValidado(false);
//         setEstadoVinculacion('El vínculo fue revocado o venció. Solicita un QR nuevo.');
//         throw new Error('El vínculo no es válido.');
//       }
//       if (responses.some(response => !response.ok)) throw new Error('No se pudieron consultar locales y depósitos. Intenta nuevamente.');
//       const [locales, depositos]: unknown[] = await Promise.all(responses.map(response => response.json()));
//       if (!Array.isArray(locales) || !locales.every(isCatalogLocal))
//         throw new Error('El servidor devolvió una lista de locales inválida.');
//       if (!Array.isArray(depositos) || !depositos.every(isWarehouse))
//         throw new Error('El servidor devolvió una lista de depósitos inválida.');
//       const data: Catalog = { owner: await catalogOwner(token), locales, depositos };
//       if (localStorage.getItem('mrc_pwa_device_token') !== token) throw new Error('El vínculo cambió durante la consulta.');
//       localStorage.setItem(catalogKey, JSON.stringify(data));
//       setCatalogo(data);
//       setEstadoCatalogo('Locales y depósitos guardados en este dispositivo.');
//     } catch (error) {
//       setEstadoCatalogo(error instanceof Error ? error.message : 'No se pudo guardar el catálogo.');
//     } finally {
//       setActualizandoCatalogo(false);
//     }
//   };

//   const handleSave = () => {
//     localStorage.setItem('mrc_config', JSON.stringify(config));
//     setStep('menu');
//   };

//   const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     const input = e.currentTarget;
//     const file = input.files?.[0];
//     if (!file) return;
//     input.value = '';

//     const extension = file.name.toLowerCase();
//     const validFile = file.type.startsWith('image/') || file.type === 'application/pdf' || extension.endsWith('.pdf') ||
//       (tipoDocumento === 'compra' ? file.type === 'application/json' || extension.endsWith('.json') : /\.(xls|xlsx)$/.test(extension));
//     if (!validFile) {
//       setDocumentoFile(null);
//       setEstadoEnvio(tipoDocumento === 'compra'
//         ? 'Formato no admitido. Selecciona una imagen, PDF o JSON.'
//         : 'Formato no admitido. Selecciona una imagen, PDF o Excel.');
//       return;
//     }

//     setDocumentoFile(file);
//     setImageSrc(null);
//     setEstadoEnvio('');
//   };

//   const handleOpenCrop = () => {
//     if (documentoFile?.type.startsWith('image/')) {
//       setEstadoEnvio('');
//       setImageSrc(URL.createObjectURL(documentoFile));
//     }
//   };

//   const handleCropComplete = () => {
//     const cropper = cropperRef.current?.cropper;
//     if (cropper && typeof cropper.getCroppedCanvas === 'function') {
//       cropper.getCroppedCanvas({ maxWidth: 2048, maxHeight: 2048 }).toBlob((blob: Blob | null) => {
//         if (!blob) {
//           setEstadoEnvio('No se pudo recortar la imagen. Intenta seleccionarla nuevamente.');
//           return;
//         }
//         const croppedFile = new File([blob], "captured_invoice.jpg", { type: "image/jpeg" });
//         setDocumentoFile(croppedFile);
//         setImageSrc(null);
//         setEstadoEnvio('');
//       }, 'image/jpeg', 0.85);
//     } else {
//       setEstadoEnvio('No se pudo preparar el recorte de la imagen. Intenta seleccionarla nuevamente.');
//       console.error("Instancia de Cropper no disponible o método inválido.");
//     }
//   };

//   const depositosOrigen = catalogo?.depositos.filter(deposito => String(deposito.localId) === localSeleccionado) ?? [];
//   const depositosDestino = catalogo?.depositos.filter(deposito => String(deposito.localId) === localDestino) ?? [];
//   const transferenciaValida = !!catalogo && catalogo.locales.some(local => String(local.id) === localSeleccionado) &&
//     catalogo.locales.some(local => String(local.id) === localDestino) &&
//     depositosOrigen.some(deposito => String(deposito.id) === depositoOrigen) &&
//     depositosDestino.some(deposito => String(deposito.id) === depositoDestino);
//   const puedeEnviar = vinculoValidado && !!documentoFile && !!localSeleccionado && !enviando && !actualizandoCatalogo &&
//     (tipoDocumento === 'compra' || transferenciaValida);

//   const handleEnviar = async () => {
//     if (!puedeEnviar || !documentoFile) return;

//     const deviceToken = localStorage.getItem('mrc_pwa_device_token');
//     if (!apiBaseUrl || !deviceToken) {
//       setVinculoValidado(false);
//       setEstadoEnvio('No se encontró un vínculo válido. Vuelve a vincular la PWA mediante un QR nuevo.');
//       return;
//     }

//     setEnviando(true);
//     setEstadoEnvio(tipoDocumento === 'compra' ? 'Enviando el comprobante…' : 'Enviando la transferencia…');
//     try {
//       const formData = new FormData();
//       formData.append('file', documentoFile);
//       formData.append('country', config.country);
//       if (tipoDocumento === 'transferencia') {
//         formData.append('sourceLocalId', localSeleccionado);
//         formData.append('destinationLocalId', localDestino);
//         formData.append('sourceWarehouseId', depositoOrigen);
//         formData.append('destinationWarehouseId', depositoDestino);
//       } else {
//         formData.append('localId', localSeleccionado);
//       }

//       const response = await fetch(`${apiBaseUrl}/api/ai/pwa/${tipoDocumento === 'compra' ? 'receipt' : 'transfer'}`, {
//         method: 'POST',
//         headers: { Authorization: `Bearer ${deviceToken}` },
//         body: formData
//       });
//       const result = await response.json() as { message?: unknown; receiptId?: unknown };
//       if (!response.ok) {
//         if (response.status === 401) {
//           localStorage.removeItem('mrc_pwa_device_token');
//           localStorage.removeItem(catalogKey);
//           setCatalogo(null);
//           setVinculoValidado(false);
//           setEstadoVinculacion('El vínculo fue revocado o venció. Solicita un QR nuevo.');
//         }
//         if (typeof result.receiptId === 'string') {
//           setDocumentoFile(null);
//           throw new Error(`${typeof result.message === 'string' ? result.message : 'Falló el análisis.'} Referencia: ${result.receiptId}. No lo envíes nuevamente.`);
//         }
//         throw new Error(typeof result.message === 'string' ? result.message : 'No se pudo enviar el comprobante.');
//       }

//       setDocumentoFile(null);
//       setEstadoEnvio(typeof result.message === 'string' ? result.message : 'Comprobante enviado y guardado para revisión.');
//     } catch (error) {
//       setEstadoEnvio(error instanceof TypeError
//         ? 'No se pudo confirmar la recepción. Verifica los pendientes antes de volver a enviar para evitar duplicados.'
//         : error instanceof Error ? error.message : 'No se pudo enviar el comprobante.');
//     } finally {
//       setEnviando(false);
//     }
//   };

//   const isDark = config.theme === 'dark';

//   if (step === 'config') return (
//     <div className={`min-h-screen p-6 flex flex-col justify-center transition-colors ${isDark ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
//       <h2 className={`text-2xl font-bold mb-3 text-center ${isDark ? 'text-gray-100' : 'text-gray-800'}`}>Configuración Mrc</h2>
//       <p role="status" className={`mb-4 text-center text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{estadoVinculacion}</p>

//       <select
//         className={`p-4 border rounded-xl mb-4 ${isDark ? 'border-gray-700 bg-gray-800 text-white' : 'border-gray-300 bg-white text-gray-900'}`}
//         value={config.country}
//         onChange={(e) => setConfig({ ...config, country: e.target.value })}
//       >
//         <option value="AR">Argentina (CUIT)</option>
//         <option value="CL">Chile (RUT)</option>
//       </select>

//       <div className="flex gap-4 mb-6">
//         <label className={`flex-1 flex items-center justify-center space-x-3 p-4 border rounded-xl cursor-pointer active:scale-95 transition-all ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-300 bg-white shadow-sm'}`}>
//           <input
//             type="checkbox"
//             className="w-5 h-5 accent-blue-600"
//             checked={config.showDebugInfo}
//             onChange={(e) => setConfig({ ...config, showDebugInfo: e.target.checked })}
//           />
//           <span className={`font-bold text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Pruebas</span>
//         </label>

//         <button
//           onClick={() => setConfig({ ...config, theme: isDark ? 'light' : 'dark' })}
//           className={`flex-1 p-4 border rounded-xl font-bold text-sm active:scale-95 transition-all ${isDark ? 'border-gray-700 bg-gray-800 text-gray-300' : 'border-gray-300 bg-white text-gray-700 shadow-sm'}`}
//         >
//           {isDark ? '☀️ MODO CLARO' : '🌙 MODO OSCURO'}
//         </button>
//       </div>

//       <button onClick={handleSave} className="bg-linear-to-r from-blue-600 to-indigo-700 text-white p-5 rounded-2xl font-bold mb-4 shadow-lg shadow-blue-600/30 active:scale-95 transition-all">
//         GUARDAR Y CONTINUAR
//       </button>

//       <div className={`text-[10px] text-center tracking-widest uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
//         {APP_VERSION}
//       </div>
//     </div>
//   );

//   if (step === 'menu') return (
//     <div className={`min-h-screen p-6 flex flex-col justify-center gap-6 transition-colors ${isDark ? 'bg-gray-900' : 'bg-gray-100'}`}>
//       <h1 className="text-3xl font-black text-center text-transparent bg-clip-text bg-linear-to-r from-blue-500 to-blue-700 mb-2">MRC AI ENTRY</h1>
//       <p role="status" className={`text-center text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{estadoVinculacion}</p>

//       {estadoEnvio && <p role="status" className={`text-center text-sm ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>{estadoEnvio}</p>}
//       <button onClick={() => { setTipoDocumento('compra'); setDocumentoFile(null); setEstadoEnvio(''); sessionStorage.setItem('mrc_pwa_mode', 'compra'); sessionStorage.setItem('mrc_pwa_step', 'capture'); setStep('capture'); }} className="p-10 bg-linear-to-r from-emerald-500 to-teal-600 text-white text-2xl font-bold rounded-3xl shadow-xl shadow-emerald-600/30 active:scale-95 hover:shadow-2xl transition-all">
//         COMPRAS
//       </button>

//       <button onClick={() => { setTipoDocumento('transferencia'); setDocumentoFile(null); setEstadoEnvio(''); sessionStorage.setItem('mrc_pwa_mode', 'transferencia'); sessionStorage.setItem('mrc_pwa_step', 'capture'); setStep('capture'); }} className="p-10 bg-linear-to-r from-blue-500 to-indigo-600 text-white text-2xl font-bold rounded-3xl shadow-xl shadow-blue-600/30 active:scale-95 hover:shadow-2xl transition-all">
//         TRANSFERENCIAS
//       </button>

//       <button onClick={() => { sessionStorage.setItem('mrc_pwa_step', 'count'); setStep('count'); }} className="p-10 bg-linear-to-r from-amber-500 to-orange-600 text-white text-2xl font-bold rounded-3xl shadow-xl active:scale-95 transition-all">
//         CONTAR
//       </button>

//       <InstallButton />

//       <div className={`text-[10px] text-center tracking-widest uppercase mt-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
//         {APP_VERSION}
//       </div>
//     </div>
//   );

//   if (step === 'count') {
//     const back = () => { sessionStorage.removeItem('mrc_pwa_step'); setStep('menu'); };
//     if (!vinculoValidado || !catalogo) return (
//       <div className={`min-h-dvh p-4 flex flex-col gap-4 ${isDark ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
//         <button type="button" onClick={back} className="w-fit py-2 font-bold text-blue-500">← VOLVER AL MENÚ</button>
//         <h2 className="text-xl font-bold">Conteo</h2>
//         {!vinculoValidado ? <p role="status">{estadoVinculacion}</p> : <>
//           <p>Descarga los locales y depósitos para comenzar.</p>
//           <button type="button" disabled={actualizandoCatalogo} onClick={() => void actualizarCatalogo()} className="p-3 bg-blue-600 rounded-xl text-white font-bold disabled:opacity-50">{actualizandoCatalogo ? 'DESCARGANDO…' : 'DESCARGAR LOCALES Y DEPÓSITOS'}</button>
//           {estadoCatalogo && <p role="status">{estadoCatalogo}</p>}
//         </>}
//       </div>
//     );
//     return <CountScreen owner={catalogo.owner} locales={localesAutorizados} warehouses={catalogo.depositos} dark={isDark} onBack={back}
//       apiBaseUrl={apiBaseUrl} getCatalogOwner={catalogOwner} onLinkRevoked={() => {
//         localStorage.removeItem('mrc_pwa_device_token');
//         localStorage.removeItem(catalogKey);
//         setCatalogo(null);
//         setVinculoValidado(false);
//         setEstadoVinculacion('El vínculo fue revocado o venció. Solicita un QR nuevo.');
//       }} />;
//   }

//   return (
//     <div className={`h-dvh flex flex-col p-4 overflow-hidden transition-colors ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>

//       {imageSrc && (
//         <div className="fixed inset-0 bg-black/95 backdrop-blur-sm z-50 flex flex-col p-4">
//           <h3 className="text-white text-center font-bold mb-4 flex-none">Encuadre el Documento</h3>
//           {estadoEnvio && <p role="alert" className="text-red-300 text-center mb-2 flex-none">{estadoEnvio}</p>}

//           <div className="w-full relative bg-gray-900 rounded-2xl overflow-hidden shadow-2xl border border-gray-800" style={{ height: 'calc(100vh - 150px)' }}>
//             <Cropper
//               src={imageSrc}
//               style={{ height: "100%", width: "100%" }}
//               initialAspectRatio={NaN}
//               guides={true}
//               ref={cropperRef}
//               viewMode={1}
//               background={false}
//               responsive={true}
//               autoCropArea={0.9}
//               checkOrientation={false}
//             />
//           </div>

//           <div className="flex gap-4 mt-4 flex-none">
//             <button
//               onClick={() => setImageSrc(null)}
//               className="flex-1 p-4 bg-linear-to-r from-gray-700 to-gray-800 border border-gray-600 text-white font-bold rounded-xl active:scale-95 shadow-lg transition-all"
//             >
//               CANCELAR
//             </button>
//             <button
//               onClick={handleCropComplete}
//               className="flex-1 p-4 bg-linear-to-r from-emerald-500 to-green-600 text-white font-bold rounded-xl active:scale-95 shadow-lg shadow-green-500/30 transition-all"
//             >
//               CORTAR FOTO
//             </button>
//           </div>
//         </div>
//       )}

//       <div className="flex-none mb-2">
//         <button disabled={enviando} onClick={() => { sessionStorage.removeItem('mrc_pwa_step'); setStep('menu'); }} className={`font-bold w-fit py-2 active:scale-95 transition-all disabled:opacity-50 ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
//           ← VOLVER
//         </button>
//       </div>

//       <div className="flex-1 flex flex-col min-h-0 overflow-y-auto gap-4 mb-4">
//       {vinculoValidado ? (
//         <div className="flex-none">
//           <label htmlFor="localCompra" className={`block text-sm font-bold mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{tipoDocumento === 'compra' ? 'Local de ingreso' : 'Local de origen'}</label>
//           <select
//             id="localCompra"
//             value={localSeleccionado}
//             disabled={enviando}
//             onChange={(event) => { setLocalSeleccionado(event.target.value); setDepositoOrigen(''); }}
//             className={`w-full p-3 border rounded-xl ${isDark ? 'border-gray-700 bg-gray-800 text-white' : 'border-gray-300 bg-white text-gray-900'}`}
//           >
//             {localesAutorizados.map(local => <option key={local.id} value={local.id}>{local.id} - {local.nombre}</option>)}
//           </select>
//         </div>
//       ) : (
//         <p role="alert" className={`flex-none text-sm text-center ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>{estadoVinculacion}</p>
//       )}

//       {tipoDocumento === 'transferencia' && (
//         <div className="flex flex-col gap-3">
//           <button type="button" disabled={!vinculoValidado || enviando || actualizandoCatalogo} onClick={() => void actualizarCatalogo()}
//             className="p-2 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-50">
//             {actualizandoCatalogo ? 'ACTUALIZANDO…' : catalogo ? 'ACTUALIZAR LOCALES Y DEPÓSITOS' : 'DESCARGAR LOCALES Y DEPÓSITOS'}
//           </button>
//           {estadoCatalogo && <p role="status" className={`text-xs ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{estadoCatalogo}</p>}
//           <div className="grid grid-cols-2 gap-3">
//             <label htmlFor="depositoOrigen" className={`text-sm font-bold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
//               Depósito origen
//               <select id="depositoOrigen" value={depositosOrigen.some(item => String(item.id) === depositoOrigen) ? depositoOrigen : ''} disabled={enviando || !catalogo} onChange={event => setDepositoOrigen(event.target.value)} className={`mt-1 w-full p-3 border rounded-xl ${isDark ? 'border-gray-700 bg-gray-800 text-white' : 'border-gray-300 bg-white text-gray-900'}`}>
//                 <option value="">Seleccionar</option>
//                 {depositosOrigen.map(item => <option key={item.id} value={item.id}>{item.id} - {item.nombre}</option>)}
//               </select>
//             </label>
//             <label htmlFor="localDestino" className={`text-sm font-bold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
//               Local destino
//               <select id="localDestino" value={catalogo?.locales.some(item => String(item.id) === localDestino) ? localDestino : ''} disabled={enviando || !catalogo} onChange={event => { setLocalDestino(event.target.value); setDepositoDestino(''); }} className={`mt-1 w-full p-3 border rounded-xl ${isDark ? 'border-gray-700 bg-gray-800 text-white' : 'border-gray-300 bg-white text-gray-900'}`}>
//                 <option value="">Seleccionar</option>
//                 {catalogo?.locales.map(item => <option key={item.id} value={item.id}>{item.id} - {item.nombre}</option>)}
//               </select>
//             </label>
//             <label htmlFor="depositoDestino" className={`text-sm font-bold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
//               Depósito destino
//               <select id="depositoDestino" value={depositosDestino.some(item => String(item.id) === depositoDestino) ? depositoDestino : ''} disabled={enviando || !catalogo || !localDestino} onChange={event => setDepositoDestino(event.target.value)} className={`mt-1 w-full p-3 border rounded-xl ${isDark ? 'border-gray-700 bg-gray-800 text-white' : 'border-gray-300 bg-white text-gray-900'}`}>
//                 <option value="">Seleccionar</option>
//                 {depositosDestino.map(item => <option key={item.id} value={item.id}>{item.id} - {item.nombre}</option>)}
//               </select>
//             </label>
//           </div>
//         </div>
//       )}

//       <input
//         type="file"
//         accept="image/*"
//         capture="environment"
//         ref={cameraInputRef}
//         className="hidden"
//         onChange={handleFileChange}
//       />

//       <input
//         type="file"
//         accept={tipoDocumento === 'compra' ? 'image/*,application/pdf,application/json,.json' : 'image/*,application/pdf,.pdf,.xls,.xlsx'}
//         ref={galleryInputRef}
//         className="hidden"
//         onChange={handleFileChange}
//       />

//       <div className="flex-1 flex flex-col gap-4">
//         <div className={`flex-1 min-h-37.5 flex flex-col items-center justify-center border-4 border-dashed rounded-3xl transition-all shadow-inner ${documentoFile ? (isDark ? 'border-green-600 bg-green-900/20' : 'border-green-500 bg-green-50') : (isDark ? 'border-gray-700 bg-gray-800' : 'border-gray-300 bg-white')}`}>
//           <span className="text-5xl mb-2">{documentoFile ? '📄' : '📋'}</span>
//           <p className={`font-bold px-4 text-center text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
//             {documentoFile ? 'Documento cargado correctamente' : 'Ningún archivo seleccionado'}
//           </p>
//           {documentoFile && (
//             <p className={`text-xs font-semibold mt-2 max-w-[85%] truncate px-3 py-1 rounded-lg border ${isDark ? 'text-blue-300 bg-blue-900/50 border-blue-800' : 'text-blue-700 bg-blue-100 border-blue-200'}`}>
//               {documentoFile.name}
//             </p>
//           )}
//           {documentoFile?.type.startsWith('image/') && (
//             <button type="button" disabled={enviando} onClick={handleOpenCrop} className="mt-3 px-4 py-2 rounded-xl bg-blue-600 text-white font-bold active:scale-95 disabled:opacity-50">
//               RECORTAR FOTO (OPCIONAL)
//             </button>
//           )}
//         </div>

//         <div className="grid grid-cols-2 gap-4 flex-none">
//           <button
//             disabled={enviando}
//             onClick={() => cameraInputRef.current?.click()}
//             className="p-4 bg-linear-to-br from-blue-500 to-blue-700 text-white font-bold rounded-2xl flex flex-col items-center justify-center gap-2 shadow-lg shadow-blue-600/30 active:scale-95 transition-all border border-blue-400/20 disabled:opacity-50"
//           >
//             <span className="text-2xl">📸</span>
//             <span className="text-xs tracking-wide">TOMAR FOTO</span>
//           </button>

//           <button
//             disabled={enviando}
//             onClick={() => galleryInputRef.current?.click()}
//             className="p-4 bg-linear-to-br from-indigo-500 to-purple-600 text-white font-bold rounded-2xl flex flex-col items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 active:scale-95 transition-all border border-indigo-400/20 disabled:opacity-50"
//           >
//             <span className="text-2xl">📁</span>
//             <span className="text-xs tracking-wide">{tipoDocumento === 'compra' ? 'GALERÍA / PDF / JSON' : 'GALERÍA / PDF / EXCEL'}</span>
//           </button>
//         </div>
//       </div>
//       </div>

//       <div className="flex-none pb-2">
//         <button
//           onClick={handleEnviar}
//           disabled={!puedeEnviar}
//           className={`w-full p-5 rounded-2xl font-bold text-lg shadow-xl transition-all ${!puedeEnviar ? (isDark ? 'bg-gray-700 text-gray-400 cursor-not-allowed border border-gray-600' : 'bg-gray-300 text-gray-500 cursor-not-allowed') : 'bg-linear-to-r from-green-500 to-emerald-700 text-white active:scale-95 shadow-green-600/40'}`}
//         >
//           {enviando ? 'ENVIANDO…' : tipoDocumento === 'compra' ? 'ENVIAR COMPROBANTE' : 'ENVIAR TRANSFERENCIA'}
//         </button>
//         {estadoEnvio && <p role="status" className={`mt-2 text-center text-xs ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{estadoEnvio}</p>}
//       </div>
//     </div>
//   );
// }