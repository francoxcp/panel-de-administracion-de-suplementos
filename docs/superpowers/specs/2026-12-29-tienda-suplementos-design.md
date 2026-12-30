# Tienda de suplementos y accesorios: diseño

**Para qué:** que el dueño venda y administre su catálogo solo, desde el celular o la computadora, sin depender de un programador.

## Qué hace
- **Tienda:** catálogo con categorías, buscador y filtros; producto con galería de fotos y video, sabores/tamaños, precio, oferta y existencias; carrito que registra el pedido y lo abre en WhatsApp.
- **Panel:** productos (crear, editar, ocultar, borrar), fotos y videos, precios, existencias, pedidos, categorías y datos de la tienda.

## Reglas
- Los precios del pedido los calcula la base de datos, nunca el navegador del cliente.
- Las existencias bajan al marcar el pedido como pagado o entregado, y regresan si se cancela.
- Solo quien está en la tabla `admins` puede modificar algo (RLS).
- Fotos: hasta 2400 px, WebP calidad 90, más una miniatura. Video: hasta 1080p H.264, máximo 90 s y 48 MB.
- Los archivos se optimizan en el dispositivo del administrador y se suben al guardar. La base de datos solo guarda la ruta. Al quitar un archivo o producto se borra también del almacén.

## Alternativas consideradas
1. **Next.js + Supabase + Vercel (elegida):** una sola base de código para todos los dispositivos, sin servidores que mantener.
2. **Shopify:** rápido, pero con mensualidad y menos control.
3. **Servicio de video (Mux, Cloudflare Stream):** calidad adaptable, pero con costo mensual. Conviene si llega a haber muchos videos o visitas.

## Fuera de esta versión
Pago con tarjeta, cuentas de clientes, cálculo de envíos, varios administradores con permisos distintos.

## Decisiones propias, por confirmar con el dueño
Pedido por WhatsApp; moneda inicial MXN (se cambia en Ajustes); nombre, WhatsApp y logotipo pendientes.
