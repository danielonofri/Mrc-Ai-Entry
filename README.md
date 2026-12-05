# MRC AI Entry

## Instalación e ícono

La PWA se sirve por HTTPS en la subruta configurada en `vite.config.ts`. El botón **Instalar aplicación** usa el diálogo del navegador cuando está disponible; en otros casos indica cómo agregarla desde el menú del navegador. La instalación no incluye automáticamente el token del QR: si la aplicación instalada no conserva la vinculación del navegador, deberá vincularse con un QR nuevo.

El ícono fuente es `src\assets\MrcIA.svg`, y `src\assets\MrcIA.ico` se usa para la pestaña del navegador. El manifiesto usa `public\MrcIA-192.png` y `public\MrcIA-512.png`, generados a partir del SVG. Si cambia el diseño, deben actualizarse esos dos PNG antes de publicar. El service worker no almacena la aplicación sin conexión: para usarla se requiere acceso al servidor.

## Conteo

El conteo se guarda en el almacenamiento local de este navegador, asociado al vínculo. Requiere vínculo validado y locales y depósitos descargados. En Conteo, **Descargar artículos** guarda código, código de barras y descripción asociados al vínculo; se puede actualizar manualmente. Un código reconocido muestra su descripción; uno desconocido se conserva sin descripción. Al escribir al menos cuatro caracteres sin coincidencia exacta de código, se ofrecen hasta diez artículos por descripción, sin distinguir mayúsculas ni tildes; elegir uno coloca su código y requiere confirmar la cantidad con OK. Si un código identifica varios artículos se advierte y no se atribuye una descripción. Se mantiene el código ingresado, por lo que código de artículo y código de barras del mismo artículo se registran como líneas distintas. La lista se puede plegar; su encabezado muestra la cantidad de líneas y la suma de cantidades, incluso si hay productos con distintas unidades. La lectura con cámara necesita HTTPS y permiso del usuario; cada código debe confirmarse con una cantidad antes de agregarse. La opción de volver a abrir la cámara después de OK se recuerda en el dispositivo y actúa después de guardar correctamente una carga. Se puede deshacer la última carga o eliminación. Cambiar o revocar el vínculo no permite acceder ni sobrescribir el conteo del vínculo anterior; borrar los datos del navegador elimina el conteo, el catálogo y la preferencia. Las cantidades admiten hasta seis decimales.

**Enviar conteo** confirma el local y depósito y envía JSON al servidor. Cada línea conserva el código original y envía `codigo`, `codbarra`, `descrip` y cantidad: cuatro dígitos se guardan en `codigo`, y cualquier otro código en `codbarra`; los demás datos provienen del catálogo cuando hay una coincidencia inequívoca. `timestampUtc` contiene la fecha y hora UTC del dispositivo al iniciar el envío, en formato `aaaammddhhmmss`; la fecha UTC de recepción se registra aparte en el servidor. La PWA verifica que el servidor admita el formato antes de enviarlo. Durante el envío y hasta recibir confirmación no se permite modificar ni borrar el conteo; si falla la conexión, **Reintentar envío** utiliza el mismo identificador y contenido, incluso después de recargar o actualizar el catálogo. Si el servidor rechaza el envío y no puede resolverse reintentando, es necesario revisar el estado en el servidor antes de intervenir: no borrar los datos del navegador ni renovar el vínculo. Una vez confirmada la recepción, **Nuevo conteo** permite borrar la copia local e iniciar otro. El archivo recibido queda pendiente de procesamiento; no modifica existencias. Evitar abrir el mismo conteo en varias pestañas simultáneamente.

El hito `hitos\antes-conteo` conserva copias previas de `App.tsx`, `package.json` y `package-lock.json`; restaurarlas implica descartar cambios posteriores de esos archivos, por lo que debe hacerse solo deliberadamente.

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
