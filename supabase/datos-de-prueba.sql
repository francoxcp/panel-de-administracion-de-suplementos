-- Productos y pedidos de prueba. Las fotos están en public/prueba.
-- Se reconocen por la dirección "prueba-..." y por los clientes "Cliente de prueba".
-- Para quitarlos:
--   delete from public.orders where customer_name like 'Cliente de prueba%';
--   delete from public.products where slug like 'prueba-%';

with datos (slug, name, brand, category, featured, description) as (values
  ('prueba-proteina-suero-2kg', 'Proteína de suero 2 kg', 'Marca Demo', 'Proteína', true, E'Producto de prueba.\n\n24 g de proteína por servicio. Mezcla una medida con 300 ml de agua o leche después de entrenar.'),
  ('prueba-creatina-monohidratada', 'Creatina monohidratada', 'Marca Demo', 'Creatina', true, E'Producto de prueba.\n\nCreatina micronizada sin sabor, 5 g por servicio.'),
  ('prueba-pre-entreno-mora-azul', 'Pre-entreno mora azul, 30 servicios', 'Marca Demo', 'Pre-entreno', false, E'Producto de prueba.\n\nCon cafeína, beta-alanina y citrulina. Mezcla una medida con 250 ml de agua.'),
  ('prueba-omega-3', 'Omega 3, 90 cápsulas', 'Salud Demo', 'Vitaminas', false, E'Producto de prueba.\n\nAceite de pescado en cápsulas blandas.'),
  ('prueba-mancuernas-10kg', 'Mancuernas hexagonales 10 kg, par', 'Equipo Demo', 'Accesorios', false, E'Producto de prueba.\n\nPar de mancuernas con recubrimiento de goma y mango moleteado.'),
  ('prueba-cinturon-cuero', 'Cinturón de cuero para levantamiento', 'Equipo Demo', 'Accesorios', false, E'Producto de prueba.\n\nCuero de 10 mm con hebilla de acero, para sentadilla y peso muerto.')
)
insert into public.products (slug, name, brand, category_id, featured, description)
select d.slug, d.name, d.brand, c.id, d.featured, d.description
from datos d left join public.categories c on c.name = d.category;

insert into public.product_variants (product_id, label, price, compare_at_price, stock, position)
select p.id, d.label, d.price, d.compare, d.stock, d.position
from (values
  ('prueba-proteina-suero-2kg', 'Chocolate', 32500, 38900, 12, 0),
  ('prueba-proteina-suero-2kg', 'Vainilla', 32500, 38900, 0, 1),
  ('prueba-creatina-monohidratada', '300 g', 14900, null, 18, 0),
  ('prueba-creatina-monohidratada', '1 kg', 34900, null, 7, 1),
  ('prueba-pre-entreno-mora-azul', '', 18500, 22900, 4, 0),
  ('prueba-omega-3', '', 9900, null, 24, 0),
  ('prueba-mancuernas-10kg', '', 36000, null, 0, 0),
  ('prueba-cinturon-cuero', 'Mediano', 27500, null, 3, 0),
  ('prueba-cinturon-cuero', 'Grande', 27500, null, 6, 1)
) as d (slug, label, price, compare, stock, position)
join public.products p on p.slug = d.slug;

insert into public.product_media (product_id, kind, path, thumb_path, width, height, position)
select p.id, d.kind, '/prueba/' || d.file, '/prueba/' || d.thumb, d.side, d.side, d.position
from (values
  ('prueba-proteina-suero-2kg', 'image', 'proteina.webp', 'proteina-mini.webp', 1600, 0),
  ('prueba-proteina-suero-2kg', 'image', 'proteina2.webp', 'proteina2-mini.webp', 1600, 1),
  ('prueba-proteina-suero-2kg', 'video', 'proteina.mp4', 'proteina-mini.webp', 1080, 2),
  ('prueba-creatina-monohidratada', 'image', 'creatina.webp', 'creatina-mini.webp', 1600, 0),
  ('prueba-pre-entreno-mora-azul', 'image', 'pre.webp', 'pre-mini.webp', 1600, 0),
  ('prueba-omega-3', 'image', 'omega.webp', 'omega-mini.webp', 1600, 0),
  ('prueba-mancuernas-10kg', 'image', 'mancuerna.webp', 'mancuerna-mini.webp', 1600, 0),
  ('prueba-cinturon-cuero', 'image', 'cinturon.webp', 'cinturon-mini.webp', 1600, 0)
) as d (slug, kind, file, thumb, side, position)
join public.products p on p.slug = d.slug;

-- Pedidos: las existencias de arriba ya descuentan los pagados y entregados.
insert into public.orders (customer_name, phone, notes, status, stock_applied, created_at) values
  ('Cliente de prueba 1', '00000001', 'Entregar por la tarde.', 'pendiente', false, now() - interval '2 hours'),
  ('Cliente de prueba 2', '00000002', '', 'pagado', true, now() - interval '1 day'),
  ('Cliente de prueba 3', '00000003', '', 'entregado', true, now() - interval '3 days');

insert into public.order_items (order_id, variant_id, product_name, variant_label, unit_price, quantity)
select o.id, v.id, p.name, v.label, v.price, d.quantity
from (values
  ('00000001', 'prueba-proteina-suero-2kg', 'Chocolate', 1),
  ('00000001', 'prueba-omega-3', '', 2),
  ('00000002', 'prueba-creatina-monohidratada', '300 g', 1),
  ('00000003', 'prueba-cinturon-cuero', 'Grande', 1),
  ('00000003', 'prueba-pre-entreno-mora-azul', '', 1)
) as d (phone, slug, label, quantity)
join public.orders o on o.phone = d.phone
join public.products p on p.slug = d.slug
join public.product_variants v on v.product_id = p.id and v.label = d.label;

update public.orders o set total = (select sum(unit_price * quantity) from public.order_items where order_id = o.id)
where o.customer_name like 'Cliente de prueba%';
