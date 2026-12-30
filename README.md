# panel-de-administracion-de-suplementos

Tienda en línea con panel de administración. Next.js, Supabase (datos, acceso y archivos) y Vercel.

- Tienda: `/`
- Panel: `/admin`

## Publicarla
1. Crea un proyecto en Supabase y aplica la base de datos: `npx supabase link` y luego `npx supabase db push`.
2. En Supabase, Authentication > Sign In / Providers, desactiva el registro de usuarios nuevos.
3. Copia `.env.example` a `.env.local` y llénalo.
4. Crea al administrador: `npm run crear-admin -- correo@ejemplo.com "contraseña segura"`.
5. Importa el proyecto en Vercel con las tres variables `NEXT_PUBLIC_...`. La llave secreta no se sube.
6. Entra a `/admin/ajustes` y escribe el nombre, el WhatsApp y la moneda.

## Fotos y videos
Se optimizan en el dispositivo del administrador antes de subir (`lib/media.ts`, `lib/video-plan.ts`):
- Fotos: hasta 2400 px, WebP calidad 90 (JPEG en navegadores sin WebP), más una miniatura.
- Videos: hasta 90 s y 48 MB, 1080p H.264. Si ya cumplen, la imagen se conserva intacta.

## Desarrollo
Con Docker encendido: `npx supabase start`, `npm run dev`. Pruebas: `npm test` (las de base de datos solo corren contra Supabase local).
