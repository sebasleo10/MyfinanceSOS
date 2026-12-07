# MyfinanceSOS — Control Financiero Personal para iPhone

PWA diseñada especialmente para iPhone con **Mapa a Deuda Cero**, **control diario/semanal adaptable**, **motor de aprendizaje de gastos habituales**, **Escudo SOS anti-impulso** y **sincronización automática de correos bancarios** (BCP, Yape, Tarjeta iO y BBVA) desde Gmail.

---

## 1. Cómo instalarla en tu iPhone (1 minuto)
1. Abre la URL publicada de **MyfinanceSOS** en **Safari** (no en Chrome).
2. Toca el ícono de **Compartir** (el cuadrado con la flecha hacia arriba en la barra inferior).
3. Elige **Agregar a pantalla de inicio** → **Agregar**.
4. Listo: aparecerá con su ícono verde de escudo y funcionará a pantalla completa incluso sin internet.

---

## 2. Cómo activar el registro automático desde Gmail
Sin compartir contraseñas de banco y 100% gratis usando tu propia cuenta de Google:

1. Entra a **[script.google.com](https://script.google.com)** con tu cuenta de Gmail afiliada a BCP/BBVA.
2. Clic en **Nuevo proyecto** y ponle nombre `MyfinanceSOS`.
3. Copia todo el contenido de [`google-apps-script/Code.gs`](./google-apps-script/Code.gs) y pégalo ahí.
4. Cambia `CAMBIA_ESTA_CLAVE_SECRETA` por una clave privada tuya (ej. `sebas2026sos`).
5. En la barra superior selecciona la función **`setupInitial`** y haz clic en **Ejecutar** (acepta los permisos de Gmail y Google Sheets; el script incluso rescata correos bancarios que antes enviaste a Spam y los archiva ordenadamente en la etiqueta `Gastos-Auto`).
6. Haz clic en **Implementar → Nueva implementación → Aplicación web**:
   - **Ejecutar como:** Yo
   - **Quién tiene acceso:** Cualquier persona *(protegido por tu clave secreta)*
7. Copia la URL terminada en `/exec`, abre **MyfinanceSOS → Ajustes → Correo automático (Gmail)**, pega la URL + tu clave secreta y toca **Guardar y probar**.
