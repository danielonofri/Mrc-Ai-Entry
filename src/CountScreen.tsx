import { useMemo, useRef, useState } from 'react';
import CountScanner from './CountScanner';

type Local = { id: number; nombre: string };
type Warehouse = { id: number; localId: number; nombre: string };
type Article = { codigo: string; codbarra: string; descrip: string };
type ArticleCatalog = { owner: string; articles: Article[] };
type Line = { code: string; quantity: number; descrip?: string };
type SendSnapshot = { timestampUtc: string; articles: Article[] };
type Mode = 'count' | 'transfer';
type Draft = { version: 1; owner: string; localId: string; warehouseId: string; destLocalId?: string; destWarehouseId?: string; lines: Line[]; previous: Line[] | null; requestId?: string; countId?: string; sendSnapshot?: SendSnapshot };
type Props = {
  mode: Mode;
  owner: string;
  locales: Local[];
  destinationLocales: Local[];
  warehouses: Warehouse[];
  dark: boolean;
  onBack: () => void;
  apiBaseUrl: string | undefined;
  getCatalogOwner: (token: string) => Promise<string>;
  onLinkRevoked: () => void;
};

const draftKeys: Record<Mode, string> = { count: 'mrc_pwa_count_draft', transfer: 'mrc_pwa_transfer_draft' };
const transferEndpoint = '/api/ai/pwa/stock-transfer'; // TODO: confirmar con backoffice
const continuousKey = 'mrc_pwa_count_continuous';
const articlesKey = 'mrc_pwa_articles';
const scale = 1000000;
const maxSuggestions = 10;

function normalizeDescription(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

function validArticles(value: unknown): value is Article[] {
  return Array.isArray(value) && value.every(item => typeof item === 'object' && item !== null &&
    typeof item.codigo === 'string' && typeof item.codbarra === 'string' && typeof item.descrip === 'string');
}

function loadArticles(owner: string): { articles: Article[] | null; message: string } {
  try {
    const stored = localStorage.getItem(articlesKey);
    if (!stored) return { articles: null, message: 'Todavía no descargaste artículos.' };
    const data: unknown = JSON.parse(stored);
    if (typeof data !== 'object' || data === null || !('owner' in data) || !('articles' in data) ||
      typeof data.owner !== 'string' || !validArticles(data.articles)) throw new Error('El catálogo guardado no es válido. Descarga los artículos nuevamente.');
    if (data.owner !== owner) return { articles: null, message: 'Los artículos guardados pertenecen a otro vínculo. Descárgalos nuevamente.' };
    return { articles: data.articles, message: `${data.articles.length} artículos guardados en este dispositivo.` };
  } catch (exception) {
    console.error('Error al leer el catálogo de artículos:', exception);
    return { articles: null, message: 'No se pudo leer el catálogo de artículos. Intenta descargarlo nuevamente.' };
  }
}

function validLines(value: unknown): value is Line[] {
  if (!Array.isArray(value)) return false;
  const codes = new Set<string>();
  return value.every(item => {
    if (typeof item !== 'object' || item === null || typeof item.code !== 'string' || !item.code.trim() ||
      typeof item.quantity !== 'number' || !Number.isSafeInteger(item.quantity) || item.quantity <= 0 || codes.has(item.code)) return false;
    codes.add(item.code);
    return true;
  });
}

function loadDraft(owner: string, mode: Mode): { draft: Draft | null; error: string } {
  try {
    const stored = localStorage.getItem(draftKeys[mode]);
    if (!stored) return { draft: null, error: '' };
    const value: unknown = JSON.parse(stored);
    if (typeof value !== 'object' || value === null) throw new Error('El conteo guardado no es válido.');
    const draft = value as Partial<Draft>;
    if (draft.owner !== owner) return { draft: null, error: 'Hay un conteo guardado para otro vínculo. No se puede sobrescribir en este dispositivo.' };
    if (draft.version !== 1 || typeof draft.localId !== 'string' || typeof draft.warehouseId !== 'string' ||
      (mode === 'transfer' && (typeof draft.destLocalId !== 'string' || typeof draft.destWarehouseId !== 'string')) ||
      !validLines(draft.lines) || !(draft.previous === null || validLines(draft.previous)) ||
      (draft.requestId !== undefined && (typeof draft.requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(draft.requestId))) ||
      (draft.countId !== undefined && (typeof draft.countId !== 'string' || !draft.countId.trim() || !draft.requestId)) ||
      (draft.sendSnapshot !== undefined && (!draft.requestId || typeof draft.sendSnapshot !== 'object' || draft.sendSnapshot === null ||
        typeof draft.sendSnapshot.timestampUtc !== 'string' || !/^\d{14}$/.test(draft.sendSnapshot.timestampUtc) ||
        !validArticles(draft.sendSnapshot.articles) || draft.sendSnapshot.articles.length !== draft.lines.length ||
        !draft.sendSnapshot.articles.every((article, index) => /^\d{4}$/.test(draft.lines![index].code)
          ? article.codigo === draft.lines![index].code : article.codbarra === draft.lines![index].code))))
      throw new Error('El conteo guardado no es válido; no se modificó.');
    return { draft: draft as Draft, error: '' };
  } catch (error) {
    return { draft: null, error: error instanceof Error ? error.message : 'No se pudo leer el conteo guardado.' };
  }
}

function loadContinuous(): { enabled: boolean; error: string } {
  try {
    const stored = localStorage.getItem(continuousKey);
    if (stored !== null && stored !== 'true' && stored !== 'false') throw new Error('Preferencia inválida.');
    return { enabled: stored === 'true', error: '' };
  } catch (exception) {
    console.error('Error al leer la preferencia de lectura continua:', exception);
    return { enabled: false, error: 'No se pudo leer la preferencia de lectura continua. Vuelve a elegirla.' };
  }
}

function parseQuantity(value: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,6}))?$/.exec(value.trim());
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? '').padEnd(6, '0'));
  const result = whole * scale + fraction;
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}

function formatQuantity(quantity: number | bigint): string {
  const value = BigInt(quantity);
  const whole = value / BigInt(scale);
  const fraction = String(value % BigInt(scale)).padStart(6, '0').replace(/0+$/, '');
  return fraction ? `${whole},${fraction}` : String(whole);
}

export default function CountScreen({ mode, owner, locales, destinationLocales, warehouses, dark, onBack, apiBaseUrl, getCatalogOwner, onLinkRevoked }: Props) {
  const isTransfer = mode === 'transfer';
  const draftKey = draftKeys[mode];
  const [initial] = useState(() => loadDraft(owner, mode));
  const [draft, setDraft] = useState<Draft | null>(initial.draft);
  const [error, setError] = useState(initial.error);
  const [localId, setLocalId] = useState(initial.draft?.localId ?? '');
  const [warehouseId, setWarehouseId] = useState(initial.draft?.warehouseId ?? '');
  const [destLocalId, setDestLocalId] = useState(initial.draft?.destLocalId ?? '');
  const [destWarehouseId, setDestWarehouseId] = useState(initial.draft?.destWarehouseId ?? '');
  const [code, setCode] = useState('');
  const [manualSearch, setManualSearch] = useState(false);
  const [quantity, setQuantity] = useState('1');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [continuous, setContinuous] = useState(loadContinuous);
  const [articleCatalog, setArticleCatalog] = useState(() => loadArticles(owner));
  const [downloadingArticles, setDownloadingArticles] = useState(false);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const quantityRef = useRef<HTMLInputElement>(null);
  const articleIndex = useMemo(() => {
    const index = new Map<string, Article | null>();
    for (const article of articleCatalog.articles ?? []) {
      for (const key of new Set([article.codigo.trim(), article.codbarra.trim()])) {
        if (!key) continue;
        index.set(key, index.has(key) ? null : article);
      }
    }
    return index;
  }, [articleCatalog.articles]);
  const suggestions = useMemo(() => {
    const query = code.trim();
    if (!manualSearch || query.length < 4 || articleIndex.has(query)) return [];
    const text = normalizeDescription(query);
    return (articleCatalog.articles ?? []).filter(article => {
      const articleCode = article.codigo.trim();
      return articleCode && articleIndex.get(articleCode) === article && normalizeDescription(article.descrip).includes(text);
    }).slice(0, maxSuggestions + 1);
  }, [articleCatalog.articles, articleIndex, code, manualSearch]);
  const availableWarehouses = warehouses.filter(item => String(item.localId) === localId);
  const destWarehouses = warehouses.filter(item => String(item.localId) === destLocalId);
  const validOrigin = locales.some(item => String(item.id) === localId) && availableWarehouses.some(item => String(item.id) === warehouseId);
  const validDestination = destinationLocales.some(item => String(item.id) === destLocalId) && destWarehouses.some(item => String(item.id) === destWarehouseId);
  const sameWarehouse = isTransfer && validOrigin && validDestination && localId === destLocalId && warehouseId === destWarehouseId;
  const validLocation = validOrigin && (!isTransfer || (validDestination && !sameWarehouse));
  const locationError = !validOrigin ? 'Selecciona un local autorizado y su depósito.'
    : isTransfer && !validDestination ? 'Selecciona el local y el depósito de destino.'
    : sameWarehouse ? 'El depósito de origen y el de destino no pueden ser el mismo.' : '';
  const base = { version: 1 as const, owner, localId, warehouseId, ...(isTransfer ? { destLocalId, destWarehouseId } : {}) };
  const locked = !!draft && (draft.lines.length > 0 || (draft.previous?.length ?? 0) > 0);
  const frozen = !!draft?.requestId || sending;
  const totalQuantity = (draft?.lines ?? []).reduce((total, item) => total + BigInt(item.quantity), 0n);
  const fieldClass = `w-full p-3 border rounded-xl ${dark ? 'border-gray-700 bg-gray-800 text-white' : 'border-gray-300 bg-white text-gray-900'}`;
  const downloadArticles = async () => {
    const token = localStorage.getItem('mrc_pwa_device_token');
    if (!apiBaseUrl || !token) {
      setArticleCatalog(current => ({ ...current, message: 'No hay un vínculo válido para descargar artículos.' }));
      return;
    }
    setDownloadingArticles(true);
    setArticleCatalog(current => ({ ...current, message: 'Descargando artículos…' }));
    try {
      if (await getCatalogOwner(token) !== owner) throw new Error('El vínculo cambió. Vuelve a abrir la aplicación antes de descargar artículos.');
      const response = await fetch(`${apiBaseUrl}/api/ai/pwa/articles`, { headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401) {
        if (localStorage.getItem('mrc_pwa_device_token') === token) onLinkRevoked();
        throw new Error('El vínculo no es válido o fue revocado.');
      }
      if (!response.ok) throw new Error('No se pudieron descargar los artículos. Intenta nuevamente.');
      const articles: unknown = await response.json();
      if (!validArticles(articles)) throw new Error('El servidor devolvió un catálogo de artículos inválido.');
      if (localStorage.getItem('mrc_pwa_device_token') !== token) throw new Error('El vínculo cambió durante la descarga.');
      const catalog: ArticleCatalog = { owner, articles };
      try {
        localStorage.setItem(articlesKey, JSON.stringify(catalog));
      } catch (exception) {
        throw new Error('No se pudieron guardar los artículos en el dispositivo. Comprueba el espacio disponible.', { cause: exception });
      }
      setArticleCatalog({ articles, message: `${articles.length} artículos guardados en este dispositivo.` });
    } catch (exception) {
      console.error('Error al descargar artículos:', exception);
      setArticleCatalog(current => ({ ...current, message: exception instanceof Error ? exception.message : 'No se pudo guardar el catálogo de artículos.' }));
    } finally {
      setDownloadingArticles(false);
    }
  };
  const changeContinuous = (enabled: boolean) => {
    try {
      localStorage.setItem(continuousKey, String(enabled));
      setContinuous({ enabled, error: '' });
    } catch (exception) {
      console.error('Error al guardar la preferencia de lectura continua:', exception);
      setContinuous(current => ({ ...current, error: 'No se pudo guardar la preferencia de lectura continua.' }));
    }
  };
  const save = (next: Draft): boolean => {
    try {
      localStorage.setItem(draftKey, JSON.stringify(next));
      setDraft(next);
      setError('');
      return true;
    } catch (exception) {
      console.error('Error al guardar el conteo:', exception);
      setError(`No se pudo guardar ${isTransfer ? 'la transferencia' : 'el conteo'} en el dispositivo. La carga no se agregó.`);
      return false;
    }
  };
  const send = async () => {
    if (!draft || draft.countId || sendingRef.current) return;
    if (!apiBaseUrl) { setError('No está configurada la dirección del servidor.'); return; }
    if (!draft.requestId && !validLocation) { setError(locationError); return; }
    if (!draft.requestId && code.trim()) { setError('Confirma con OK o cancela el código pendiente antes de enviar.'); return; }
    if (!draft.lines.length || draft.lines.length > 10000) { setError('El conteo debe tener entre 1 y 10000 líneas.'); return; }
    const token = localStorage.getItem('mrc_pwa_device_token');
    if (!token) { setError('No hay un vínculo válido para enviar el conteo.'); return; }
    if (!draft.requestId && !window.confirm(isTransfer
      ? `¿Enviar la transferencia de ${draft.lines.length} productos?\nOrigen: local ${localId}, depósito ${warehouseId}\nDestino: local ${destLocalId}, depósito ${destWarehouseId}\nQuedará bloqueada hasta confirmar la recepción.`
      : `¿Enviar ${draft.lines.length} productos del local ${localId}, depósito ${warehouseId}? El conteo quedará bloqueado hasta confirmar la recepción.`)) return;
    sendingRef.current = true;
    setSending(true);
    try {
      if (await getCatalogOwner(token) !== owner || localStorage.getItem('mrc_pwa_device_token') !== token)
        throw new Error('El vínculo cambió. Vuelve a abrir la aplicación antes de enviar.');
      if (!isTransfer && (!draft.requestId || draft.sendSnapshot)) {
        const capabilities = await fetch(`${apiBaseUrl}/api/ai/pwa/count-capabilities`, { cache: 'no-store' });
        if (!capabilities.ok || !capabilities.headers.get('content-type')?.includes('application/json'))
          throw new Error('El servidor no admite todavía el nuevo formato de conteo. Actualízalo antes de enviar.');
        const info: unknown = await capabilities.json();
        if (typeof info !== 'object' || info === null || !('contractVersion' in info) || info.contractVersion !== 2)
          throw new Error('El servidor no admite todavía el nuevo formato de conteo. Actualízalo antes de enviar.');
        if (localStorage.getItem('mrc_pwa_device_token') !== token) throw new Error('El vínculo cambió durante la comprobación.');
      }
      const outgoing: Draft = draft.requestId ? draft : {
        ...draft,
        requestId: crypto.randomUUID(),
        sendSnapshot: {
          timestampUtc: new Date().toISOString().slice(0, 19).replace(/[-T:]/g, ''),
          articles: draft.lines.map(line => {
            const article = articleIndex.get(line.code);
            return /^\d{4}$/.test(line.code)
              ? { codigo: line.code, codbarra: article?.codbarra.trim() ?? '', descrip: article?.descrip.trim() ?? '' }
              : { codigo: article?.codigo.trim() ?? '', codbarra: line.code, descrip: article?.descrip.trim() ?? '' };
          })
        }
      };
      if (!draft.requestId && !save(outgoing)) return;
      const lines = outgoing.lines.map((line, index) => {
        const article = outgoing.sendSnapshot?.articles[index];
        const details = article ? `,"codigo":${JSON.stringify(article.codigo)},"codbarra":${JSON.stringify(article.codbarra)},"descrip":${JSON.stringify(article.descrip)}` : '';
        return `{"code":${JSON.stringify(line.code)},"quantity":${formatQuantity(line.quantity).replace(',', '.')}${details}}`;
      }).join(',');
      const timestamp = outgoing.sendSnapshot ? `,"timestampUtc":${JSON.stringify(outgoing.sendSnapshot.timestampUtc)}` : '';
      const where = isTransfer
        ? `"sourceLocalId":${Number(outgoing.localId)},"sourceWarehouseId":${Number(outgoing.warehouseId)},"destinationLocalId":${Number(outgoing.destLocalId)},"destinationWarehouseId":${Number(outgoing.destWarehouseId)}`
        : `"localId":${Number(outgoing.localId)},"warehouseId":${Number(outgoing.warehouseId)}`;
      const body = `{"requestId":${JSON.stringify(outgoing.requestId)},${where}${timestamp},"lines":[${lines}]}`;
      setError('');
      setStatus(isTransfer ? 'Enviando transferencia…' : 'Enviando conteo…');
      const response = await fetch(`${apiBaseUrl}${isTransfer ? transferEndpoint : '/api/ai/pwa/count'}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body });
      if (response.status === 401) {
        if (localStorage.getItem('mrc_pwa_device_token') === token) onLinkRevoked();
        throw new Error(`El vínculo fue revocado. ${isTransfer ? 'La transferencia permanece guardada' : 'El conteo permanece guardado'}.`);
      }
      if (!response.ok) {
        const detail: unknown = await response.json().catch(() => null);
        const message = typeof detail === 'object' && detail !== null && 'message' in detail && typeof detail.message === 'string' ? detail.message : `Error HTTP ${response.status}.`;
        throw new Error(`${message} ${isTransfer ? 'La transferencia' : 'El conteo'} permanece bloquead${isTransfer ? 'a' : 'o'}; reintenta el mismo envío.`);
      }
      const result: unknown = await response.json();
      const idKey = isTransfer ? 'transferId' : 'countId';
      const receivedId = typeof result === 'object' && result !== null ? (result as Record<string, unknown>)[idKey] : undefined;
      if (typeof result !== 'object' || result === null || typeof receivedId !== 'string' || !receivedId.trim() ||
        !('status' in result) || result.status !== 'PENDING_REVIEW')
        throw new Error('El servidor no devolvió una confirmación válida. Reintenta el mismo envío.');
      if (!isTransfer && outgoing.sendSnapshot && (!('contractVersion' in result) || result.contractVersion !== 2))
        throw new Error('El servidor no confirmó los datos de artículos. Verifica el conteo recibido y actualiza el servidor antes de reintentar.');
      try {
        localStorage.removeItem(draftKey);
        setDraft(null);
      } catch (exception) {
        console.error('Error al limpiar el borrador enviado:', exception);
        if (!save({ ...outgoing, countId: receivedId })) {
          setError(`El servidor confirmó ${isTransfer ? 'la transferencia' : 'el conteo'}, pero no se pudo guardar la confirmación en el dispositivo. Reintenta el mismo envío.`);
          return;
        }
      }
      setCode('');
      setManualSearch(false);
      setQuantity('1');
      setStatus(`${isTransfer ? 'Transferencia recibida' : 'Conteo recibido'}: ${receivedId}. Queda pendiente de procesamiento.`);
    } catch (exception) {
      console.error('Error al enviar el conteo:', exception);
      setError(exception instanceof Error ? exception.message : 'No se pudo confirmar el envío. Reintenta el mismo conteo.');
      setStatus('');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };
  const add = () => {
    if (frozen) return;
    const cleanCode = code.trim();
    const amount = parseQuantity(quantity);
    const matchedArticle = articleIndex.get(cleanCode);
    const resolvedDescrip = matchedArticle?.descrip?.trim() || undefined;
    if (!validLocation) { setError(locationError); return; }
    if (!cleanCode || cleanCode.length > 256) { setError('Ingresa un código de hasta 256 caracteres.'); return; }
    if (suggestions.length && /[^0-9]/.test(cleanCode)) { setError('Selecciona un artículo de la lista antes de confirmar.'); return; }
    if (amount === null) { setError('Ingresa una cantidad positiva con hasta 6 decimales.'); return; }
    if (initial.error) { setError(initial.error); return; }
    const lines = draft?.lines ?? [];
    const existing = lines.find(item => item.code === cleanCode);
    const sum = (existing?.quantity ?? 0) + amount;
    if (!Number.isSafeInteger(sum)) { setError('La cantidad acumulada es demasiado grande.'); return; }
    const nextLines = existing
      ? lines.map(item =>
        item.code === cleanCode
          ? { ...item, quantity: sum, descrip: item.descrip ?? resolvedDescrip }
          : item
      )
      : [...lines, { code: cleanCode, quantity: amount, ...(resolvedDescrip ? { descrip: resolvedDescrip } : {}) }];
    if (save({ ...base, lines: nextLines, previous: lines })) {
      setStatus(`Agregado ${cleanCode}: ${formatQuantity(amount)}. Total: ${formatQuantity(sum)}.`);
      setCode('');
      setManualSearch(false);
      setQuantity('1');
      if (continuous.enabled) setScannerOpen(true);
    }
  };
  const undo = () => {
    if (frozen || !draft?.previous) return;
    if (save({ ...draft, lines: draft.previous, previous: null })) setStatus('Se deshizo la última carga.');
  };
  const remove = (item: Line) => {
    if (frozen || !draft || !window.confirm(`¿Quitar ${item.code} ${isTransfer ? 'de la transferencia' : 'del conteo'}?`)) return;
    if (save({ ...draft, lines: draft.lines.filter(line => line.code !== item.code), previous: draft.lines })) setStatus(`Se quitó ${item.code}.`);
  };
  const clear = () => {
    if (sending || !draft || (draft.requestId && !draft.countId) || !window.confirm(isTransfer
      ? (draft.countId ? '¿Iniciar una nueva transferencia? Se quitará de este dispositivo la transferencia ya recibida.' : '¿Borrar toda la transferencia guardada en este dispositivo?')
      : (draft.countId ? '¿Iniciar un nuevo conteo? Se quitará de este dispositivo el conteo ya recibido.' : '¿Borrar todo el conteo guardado en este dispositivo?'))) return;
    try {
      localStorage.removeItem(draftKey);
      setDraft(null);
      setStatus(isTransfer ? 'Transferencia borrada.' : 'Conteo borrado.');
      setError('');
    } catch (exception) {
      console.error('Error al borrar el conteo:', exception);
      setError(isTransfer ? 'No se pudo borrar la transferencia guardada.' : 'No se pudo borrar el conteo guardado.');
    }
  };

  return (
    <div className={`min-h-dvh p-4 flex flex-col gap-3 ${dark ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
      {scannerOpen && <CountScanner onClose={() => setScannerOpen(false)} onRead={value => { setScannerOpen(false); setCode(value); setManualSearch(false); setStatus('Código leído. Verifica y confirma la cantidad.'); quantityRef.current?.focus(); }} />}
      <button type="button" onClick={onBack} className="w-fit py-2 font-bold text-blue-500">← VOLVER AL MENÚ</button>
      <h2 className="text-xl font-bold">{isTransfer ? 'Transferir' : 'Conteo'}</h2>
      <button type="button" disabled={downloadingArticles} onClick={() => void downloadArticles()} className="p-3 bg-blue-600 rounded-xl text-white font-bold disabled:opacity-50">{downloadingArticles ? 'DESCARGANDO ARTÍCULOS…' : articleCatalog.articles ? 'ACTUALIZAR ARTÍCULOS' : 'DESCARGAR ARTÍCULOS'}</button>
      <p role="status" className="text-sm">{articleCatalog.message}</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-bold">{isTransfer ? 'Local origen' : 'Local'}
          <select aria-label={isTransfer ? 'Local de origen' : 'Local de conteo'} className={fieldClass} value={localId} disabled={locked} onChange={event => { setLocalId(event.target.value); setWarehouseId(''); }}>
            <option value="">Seleccionar</option>{locales.map(item => <option key={item.id} value={item.id}>{item.id} - {item.nombre}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold">{isTransfer ? 'Depósito origen' : 'Depósito'}
          <select aria-label={isTransfer ? 'Depósito de origen' : 'Depósito de conteo'} className={fieldClass} value={warehouseId} disabled={locked || !localId} onChange={event => setWarehouseId(event.target.value)}>
            <option value="">Seleccionar</option>{availableWarehouses.map(item => <option key={item.id} value={item.id}>{item.id} - {item.nombre}</option>)}
          </select>
        </label>
      </div>
      {isTransfer && <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-bold">Local destino
          <select aria-label="Local de destino" className={fieldClass} value={destLocalId} disabled={locked} onChange={event => { setDestLocalId(event.target.value); setDestWarehouseId(''); }}>
            <option value="">Seleccionar</option>{destinationLocales.map(item => <option key={item.id} value={item.id}>{item.id} - {item.nombre}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold">Depósito destino
          <select aria-label="Depósito de destino" className={fieldClass} value={destWarehouseId} disabled={locked || !destLocalId} onChange={event => setDestWarehouseId(event.target.value)}>
            <option value="">Seleccionar</option>{destWarehouses.map(item => <option key={item.id} value={item.id}>{item.id} - {item.nombre}</option>)}
          </select>
        </label>
      </div>}
      {sameWarehouse && <p role="alert" className="text-amber-500 text-sm">{locationError}</p>}
      {locked && <p className="text-xs">{isTransfer ? 'Origen y destino' : 'Local y depósito'} quedan fijos mientras haya productos o una eliminación pendiente de deshacer.</p>}
      {!validLocation && draft && <p role="alert" className="text-amber-500">{isTransfer ? 'El origen o destino guardado' : 'El local o depósito guardado'} ya no está disponible en el catálogo o el vínculo.</p>}
      <button type="button" disabled={frozen || !validLocation || !!initial.error} onClick={() => { setError(''); setScannerOpen(true); }} className="p-3 bg-blue-600 rounded-xl text-white font-bold disabled:opacity-50">LEER QR / CÓDIGO DE BARRAS</button>
      <label className="flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" checked={continuous.enabled} onChange={event => changeContinuous(event.target.checked)} className="h-5 w-5" />
        Volver a abrir la cámara después de OK
      </label>
      {continuous.error && <p role="alert" className="text-red-500 text-sm">{continuous.error}</p>}
      <label className="text-sm font-bold">Código o búsqueda por descripción
        <input aria-label="Código" className={fieldClass} value={code} disabled={frozen} maxLength={256} onChange={event => { setCode(event.target.value); setManualSearch(true); }} autoComplete="off" />
      </label>
      <p className="text-xs">Para buscar por descripción, escribe al menos cuatro caracteres.</p>
      {suggestions.length > 0 && <div aria-label="Artículos sugeridos" className="flex flex-col gap-1">
        <p className="text-sm font-bold">Selecciona un artículo:</p>
        {suggestions.slice(0, maxSuggestions).map(article => <button type="button" key={article.codigo.trim()} onClick={() => { setCode(article.codigo.trim()); setManualSearch(false); setStatus('Artículo seleccionado. Verifica y confirma la cantidad.'); quantityRef.current?.focus(); }} className={`text-left p-2 rounded-lg border ${dark ? 'border-gray-700 bg-gray-800' : 'border-gray-300 bg-white'}`}>{article.codigo.trim()} - {article.descrip.trim()}</button>)}
        {suggestions.length > maxSuggestions && <p className="text-xs">Hay más resultados; escribe más para afinar la búsqueda.</p>}
      </div>}
      {code.trim() && articleIndex.get(code.trim())?.descrip && <p className="text-sm">{articleIndex.get(code.trim())?.descrip}</p>}
      {code.trim() && articleIndex.has(code.trim()) && articleIndex.get(code.trim()) === null && <p className="text-amber-500 text-sm">Este código corresponde a varios artículos; no se muestra una descripción.</p>}
      <div className="flex gap-3 items-end">
        <label className="text-sm font-bold flex-1">Cantidad
          <input ref={quantityRef} aria-label="Cantidad" className={fieldClass} value={quantity} disabled={frozen} inputMode="decimal" onFocus={event => event.currentTarget.select()} onChange={event => setQuantity(event.target.value)} />
        </label>
        <button type="button" onClick={add} disabled={frozen || !validLocation || !!initial.error} className="p-3 px-6 bg-emerald-600 rounded-xl text-white font-bold disabled:opacity-50">OK</button>
        <button type="button" disabled={frozen} onClick={() => { setCode(''); setManualSearch(false); setQuantity('1'); setStatus('Lectura cancelada.'); }} className="p-3 bg-gray-600 rounded-xl text-white font-bold disabled:opacity-50">CANCELAR</button>
      </div>
      {error && <p role="alert" className="text-red-500 text-sm">{error}</p>}
      {status && <p role="status" className="text-sm">{status}</p>}
      <button type="button" disabled={frozen || !draft?.previous} onClick={undo} className="text-blue-500 font-bold disabled:opacity-40 self-end">DESHACER ÚLTIMO</button>
      <details open>
        <summary className="cursor-pointer font-bold py-2">Productos: {draft?.lines.length ?? 0} · Cantidad total: {formatQuantity(totalQuantity)}</summary>
        <ul className="flex flex-col gap-2">
          {draft?.lines.map(item => {
            const displayDescrip = item.descrip ?? articleIndex.get(item.code)?.descrip;
            return (
              <li key={item.code} className={`flex items-center gap-2 p-3 rounded-xl ${dark ? 'bg-gray-800' : 'bg-white border border-gray-300'}`}>
                <span className="flex-1 break-all">
                  {item.code}
                  {displayDescrip && <span className="block text-sm">{displayDescrip}</span>}
                  {articleIndex.has(item.code) && articleIndex.get(item.code) === null && <span className="block text-sm text-amber-500">Código compartido por varios artículos</span>}
                </span>
                <strong>{formatQuantity(item.quantity)}</strong>
                <button type="button" disabled={frozen} aria-label={`Quitar ${item.code}`} onClick={() => remove(item)} className="text-red-500 font-bold px-2 disabled:opacity-40">✕</button>
              </li>
            );
          })}
        </ul>
      </details>
      {draft?.countId ? <>
        <p role="status" className="text-sm break-all">{isTransfer ? 'Transferencia recibida' : 'Conteo recibido'}: {draft.countId}. Pendiente de procesamiento.</p>
        <button type="button" onClick={clear} className="p-4 rounded-xl bg-emerald-600 text-white font-bold">{isTransfer ? 'NUEVA TRANSFERENCIA' : 'NUEVO CONTEO'}</button>
      </> : <>
        {draft && !draft.requestId && (draft.lines.length > 0 || (draft.previous?.length ?? 0) > 0) && <button type="button" disabled={sending} onClick={clear} className="text-red-500 font-bold p-2 disabled:opacity-40">{isTransfer ? 'BORRAR TRANSFERENCIA' : 'BORRAR CONTEO'}</button>}
        <p className="text-sm">{draft?.requestId ? `Envío pendiente de confirmación. ${isTransfer ? 'La transferencia' : 'El conteo'} no se puede modificar: reintenta el mismo envío.` : `${isTransfer ? 'La transferencia' : 'El conteo'} queda guardad${isTransfer ? 'a' : 'o'} en este dispositivo hasta que la envíes.`}</p>
        <button type="button" onClick={() => void send()} disabled={sending || !draft?.lines.length || !!initial.error || (!draft.requestId && !validLocation)} className="p-4 rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-40">{sending ? 'ENVIANDO…' : draft?.requestId ? 'REINTENTAR ENVÍO' : isTransfer ? 'ENVIAR TRANSFERENCIA' : 'ENVIAR CONTEO'}</button>
      </>}
    </div>
  );
}
