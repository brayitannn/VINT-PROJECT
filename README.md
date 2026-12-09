# 👗 VINT — Plataforma de Moda de Segunda Mano en Colombia

**VINT** es una aplicación web full-stack premium para la compra y venta de ropa de segunda mano en Colombia. Su ecosistema digital promueve la moda sostenible y el comercio local, ofreciendo una experiencia fluida de exploración de prendas, chat integrado entre usuarios, un sistema de recomendación inteligente, panel de administración para moderación y analíticas avanzadas para vendedores.

---

## 🛠️ Stack Tecnológico

El proyecto está diseñado bajo una arquitectura desacoplada moderna:

*   **Frontend:** [Next.js](https://nextjs.org/) (React) con **App Router** e integración completa de TypeScript. Estilizado con Vanilla CSS.
*   **Backend:** [FastAPI](https://fastapi.tiangolo.com/) (Python), diseñado para alta velocidad, con validación automatizada mediante Pydantic.
*   **Base de Datos y Autenticación:** [Supabase](https://supabase.com/) (PostgreSQL en la nube) con esquemas separados para aislamiento lógico y seguridad robusta.

---

## 📂 Arquitectura y Estructura del Proyecto

El repositorio está organizado en dos componentes principales: la aplicación Next.js en la raíz del proyecto y el backend en el directorio `api-vint/`.

### 🖥️ Frontend (Next.js) — Estructura de `src/`

Sigue las convenciones modernas del App Router de Next.js:

*   `src/app/` — **Sistema de Enrutamiento:** Define las páginas y controladores de layout visual. Contiene la subcarpeta `src/app/api/` para endpoints internos de Next.js.
*   `src/components/` — **Componentes Visuales:**
    *   `ui/` — Componentes base y atómicos (botones, tarjetas, inputs, esqueletos) libres de lógica empresarial.
    *   `layout/` — Navbar, pie de página, barras laterales.
    *   `[feature]/` — Componentes modulares agrupados por dominio de negocio (ej: `auth`, `cart`, `chat`, `checkout`, `dashboard`, `products`, `tienda`).
*   `src/context/` — **Estado Global:** Proveedores de contexto de React para el control de sesiones (`AuthContext`), carrito (`CartContext`), notificaciones, etc.
*   `src/hooks/` — **Lógica de Cliente:** Custom Hooks (`use...`) para desacoplar el estado y ciclo de vida de los componentes visuales.
*   `src/services/` — **Conexión de Red:** Archivos dedicados a realizar consultas externas e interactuar con la base de datos o API REST (ej. `estadisticas.ts`, `products.ts`, `favoritos.ts`).
*   `src/lib/` — **Configuración:** Clientes SDK inicializados (Supabase client) y utilidades de ayuda (`utils.ts`).
*   `src/types/` — **Tipados:** Interfaces y contratos de datos compartidos de TypeScript.

---

### ⚙️ Backend (FastAPI) — Estructura de `api-vint/`

El directorio `api-vint` contiene el servidor API modular e independiente:

*   `main.py` — Punto de entrada del servidor, inicializa FastAPI, define políticas CORS y registra los enrutadores.
*   `config.py` — Lee y valida las variables de entorno de configuración.
*   `dependencies.py` — Contiene las dependencias inyectables de FastAPI para validar tokens JWT de Supabase, autenticar usuarios y autorizar roles administrativos (`verify_admin`).
*   `supabase_client.py` — Cliente SDK de Python configurado para conectarse a Supabase.
*   `routers/` — **Controladores de Ruta por Dominio:**
    *   `products.py` — Catálogo, publicación y búsqueda de prendas.
    *   `vendedor.py` — Métricas de rendimiento de ventas, facturación y procesamiento de pedidos.
    *   `recomendaciones.py` — Sugerencia inteligente de productos de acuerdo al presupuesto, categorías y preferencias.
    *   `checkout.py` — Procesamiento de compras y flujos de transacciones.
    *   `admin.py` — Moderación de usuarios, auditoría de logs e inspección de métricas globales.
    *   `track.py` — Registro de interacciones (clicks, vistas) para analíticas del sistema.
    *   `auth.py` — Flujos de validación de tokens de seguridad.
*   `schemas/` — **Esquemas de Datos (DTOs):** Modelos de Pydantic que fuerzan el tipado, formato y validación en las respuestas y cuerpo de las peticiones REST.

---

## 🚀 Instalación y Puesta en Marcha

### Prerrequisitos
*   [Node.js](https://nodejs.org/) (Versión 18 o superior)
*   [Python](https://www.python.org/) (Versión 3.10 o superior)
*   Cuenta o conexión local a una instancia de **Supabase**

---

### 1. Configuración del Backend (FastAPI)

1. Ingresa al directorio del backend:
   ```bash
   cd api-vint
   ```
2. Crea e inicia un entorno virtual de Python:
   ```bash
   python -m venv venv
   # En Windows
   .\venv\Scripts\activate
   # En macOS/Linux
   source venv/bin/activate
   ```
3. Instala las dependencias:
   ```bash
   pip install -r requirements.txt
   ```
4. Configura las variables de entorno:
   Crea un archivo `.env` en la raíz de `api-vint` con los siguientes datos:
   ```env
   SUPABASE_URL=tu-url-de-supabase
   SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key-de-supabase
   FRONTEND_URL=http://localhost:3000
   ```
5. Inicia el servidor de desarrollo:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
   *La API estará disponible en `http://localhost:8000` y la documentación interactiva de Swagger en `http://localhost:8000/docs`.*

---

### 2. Configuración del Frontend (Next.js)

1. Regresa a la raíz del proyecto e instala los módulos de Node:
   ```bash
   npm install
   ```
2. Configura las variables de entorno:
   Crea un archivo `.env.local` en la raíz con lo siguiente:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=tu-url-de-supabase
   NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key-de-supabase
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```
3. Inicia el servidor local de desarrollo:
   ```bash
   npm run dev
   ```
   *El frontend cargará en `http://localhost:3000`.*

---

## 📈 Esquema de Comunicación e Interacción

```
[ NAVEGADOR DEL CLIENTE (React/Next.js) ]
       │
       ├─► (Peticiones Directas a DB/Auth) ────────► [ SUPABASE CLOUD (Postgres / Auth) ]
       │                                                         ▲
       └─► (Peticiones HTTP REST en JSON) ──► [ FASTAPI ] ───────┘
```
