-- Tienda de suplementos: tablas, seguridad y funciones.

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create table public.store_settings (
  id boolean primary key default true check (id),
  name text not null default 'Mi tienda' check (length(name) between 1 and 60),
  tagline text not null default 'Suplementos y equipo para tu próxima serie.' check (length(tagline) <= 120),
  whatsapp text not null default '' check (whatsapp ~ '^[0-9]{0,15}$'),
  currency text not null default 'MXN' check (currency ~ '^[A-Z]{3}$'),
  delivery_info text not null default '' check (length(delivery_info) <= 400)
);
insert into public.store_settings default values;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 1 and 40),
  position int not null default 0
);
insert into public.categories (name, position) values
  ('Proteína', 0), ('Creatina', 1), ('Pre-entreno', 2), ('Vitaminas', 3), ('Accesorios', 4);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (length(name) between 1 and 120),
  brand text not null default '' check (length(brand) <= 60),
  description text not null default '' check (length(description) <= 5000),
  category_id uuid references public.categories(id) on delete set null,
  active boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.products (category_id);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null default '' check (length(label) <= 60),
  price numeric(12,2) not null check (price > 0),
  compare_at_price numeric(12,2) check (compare_at_price > price),
  stock int not null default 0 check (stock >= 0),
  position int not null default 0
);
create index on public.product_variants (product_id);

create table public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  path text not null,
  thumb_path text,
  width int not null default 0,
  height int not null default 0,
  bytes bigint not null default 0,
  position int not null default 0
);
create index on public.product_media (product_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  customer_name text not null check (length(customer_name) between 1 and 80),
  phone text not null check (phone ~ '^[0-9]{8,15}$'),
  notes text not null default '' check (length(notes) <= 500),
  status text not null default 'pendiente' check (status in ('pendiente', 'pagado', 'entregado', 'cancelado')),
  total numeric(12,2) not null default 0,
  stock_applied boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.orders (created_at desc);
create index on public.orders (phone, created_at);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  variant_label text not null default '',
  unit_price numeric(12,2) not null,
  quantity int not null check (quantity between 1 and 99)
);
create index on public.order_items (order_id);
create index on public.order_items (variant_id);

-- Permisos: se parte de cero y se concede solo lo necesario.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.store_settings, public.categories, public.products,
  public.product_variants, public.product_media to anon, authenticated;
grant insert, update, delete on public.categories, public.products,
  public.product_variants, public.product_media to authenticated;
grant update on public.store_settings to authenticated;
grant select, delete on public.orders to authenticated;
grant select on public.order_items to authenticated;

alter table public.admins enable row level security;
alter table public.store_settings enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_media enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "lectura publica" on public.store_settings for select using (true);
create policy "admin edita" on public.store_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "lectura publica" on public.categories for select using (true);
create policy "admin crea" on public.categories for insert to authenticated with check ((select public.is_admin()));
create policy "admin edita" on public.categories for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin borra" on public.categories for delete to authenticated using ((select public.is_admin()));

create policy "lectura de activos" on public.products for select using (active or (select public.is_admin()));
create policy "admin crea" on public.products for insert to authenticated with check ((select public.is_admin()));
create policy "admin edita" on public.products for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin borra" on public.products for delete to authenticated using ((select public.is_admin()));

-- La subconsulta respeta la regla de products: lo oculto no se ve.
create policy "lectura de activos" on public.product_variants for select
  using (exists (select 1 from public.products p where p.id = product_id));
create policy "admin crea" on public.product_variants for insert to authenticated with check ((select public.is_admin()));
create policy "admin edita" on public.product_variants for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin borra" on public.product_variants for delete to authenticated using ((select public.is_admin()));

create policy "lectura de activos" on public.product_media for select
  using (exists (select 1 from public.products p where p.id = product_id));
create policy "admin crea" on public.product_media for insert to authenticated with check ((select public.is_admin()));
create policy "admin edita" on public.product_media for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin borra" on public.product_media for delete to authenticated using ((select public.is_admin()));

create policy "admin lee" on public.orders for select to authenticated using ((select public.is_admin()));
create policy "admin borra" on public.orders for delete to authenticated using ((select public.is_admin()));
create policy "admin lee" on public.order_items for select to authenticated using ((select public.is_admin()));

-- Guarda producto, variantes y archivos en una sola operación (o todo o nada).
create function public.save_product(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  pid uuid := (p->>'id')::uuid;
begin
  if not public.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  if jsonb_array_length(p->'variants') = 0 then raise exception 'Falta el precio'; end if;

  insert into public.products (id, slug, name, brand, description, category_id, active, featured)
  values (pid, p->>'slug', p->>'name', p->>'brand', p->>'description',
    (p->>'category_id')::uuid, (p->>'active')::boolean, (p->>'featured')::boolean)
  on conflict (id) do update set name = excluded.name, brand = excluded.brand,
    description = excluded.description, category_id = excluded.category_id,
    active = excluded.active, featured = excluded.featured;

  delete from public.product_variants where product_id = pid
    and id not in (select (v->>'id')::uuid from jsonb_array_elements(p->'variants') v);
  -- stock null = el administrador no lo tocó; se respeta el valor actual.
  insert into public.product_variants as pv (id, product_id, label, price, compare_at_price, stock, position)
  select (v->>'id')::uuid, pid, v->>'label', (v->>'price')::numeric,
    (v->>'compare_at_price')::numeric,
    coalesce((v->>'stock')::int, (select x.stock from public.product_variants x where x.id = (v->>'id')::uuid), 0),
    (ord - 1)::int
  from jsonb_array_elements(p->'variants') with ordinality as t(v, ord)
  on conflict (id) do update set label = excluded.label, price = excluded.price,
    compare_at_price = excluded.compare_at_price, stock = excluded.stock, position = excluded.position
    where pv.product_id = pid;

  delete from public.product_media where product_id = pid
    and id not in (select (m->>'id')::uuid from jsonb_array_elements(p->'media') m);
  insert into public.product_media as pm (id, product_id, kind, path, thumb_path, width, height, bytes, position)
  select (m->>'id')::uuid, pid, m->>'kind', m->>'path', m->>'thumb_path',
    (m->>'width')::int, (m->>'height')::int, (m->>'bytes')::bigint, (ord - 1)::int
  from jsonb_array_elements(p->'media') with ordinality as t(m, ord)
  on conflict (id) do update set position = excluded.position where pm.product_id = pid;

  return pid;
end $$;

-- Un cliente anónimo crea su pedido. Precios y existencias salen de la base de datos.
create function public.create_order(p_name text, p_phone text, p_notes text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  it record;
  v record;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'El carrito está vacío';
  end if;
  if (select count(*) from public.orders where phone = p_phone and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Ya enviaste varios pedidos. Espera unos minutos.';
  end if;

  insert into public.orders (customer_name, phone, notes)
  values (trim(p_name), p_phone, coalesce(trim(p_notes), '')) returning * into o;

  for it in
    select (i->>'variant_id')::uuid as variant_id, sum((i->>'quantity')::int) as quantity
    from jsonb_array_elements(p_items) i group by 1
  loop
    select pv.id, pv.label, pv.price, pv.stock, pr.name into v
    from public.product_variants pv join public.products pr on pr.id = pv.product_id
    where pv.id = it.variant_id and pr.active;
    if not found then raise exception 'Un producto de tu carrito ya no está disponible'; end if;
    if it.quantity > v.stock then
      raise exception 'Solo quedan % de %', v.stock, trim(v.name || ' ' || v.label);
    end if;
    insert into public.order_items (order_id, variant_id, product_name, variant_label, unit_price, quantity)
    values (o.id, v.id, v.name, v.label, v.price, it.quantity);
  end loop;

  update public.orders set total = (select sum(unit_price * quantity) from public.order_items where order_id = o.id)
  where id = o.id returning * into o;

  return jsonb_build_object('number', o.number, 'total', o.total, 'items',
    (select jsonb_agg(jsonb_build_object('name', product_name, 'label', variant_label,
      'price', unit_price, 'quantity', quantity)) from public.order_items where order_id = o.id));
end $$;

-- Cambia el estado del pedido y ajusta existencias una sola vez.
create function public.set_order_status(p_order uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  it record;
  sold boolean := p_status in ('pagado', 'entregado');
begin
  if not public.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'El pedido ya no existe'; end if;

  if sold <> o.stock_applied then
    for it in select * from public.order_items where order_id = p_order and variant_id is not null order by variant_id loop
      if sold then
        update public.product_variants set stock = stock - it.quantity where id = it.variant_id and stock >= it.quantity;
        if not found then
          raise exception 'No hay existencias suficientes de %', trim(it.product_name || ' ' || it.variant_label);
        end if;
      else
        update public.product_variants set stock = stock + it.quantity where id = it.variant_id;
      end if;
    end loop;
  end if;
  update public.orders set status = p_status, stock_applied = sold where id = p_order;
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.create_order(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.save_product(jsonb), public.set_order_status(uuid, text) to authenticated;

-- Solo para el script que crea administradores (llave secreta del servidor).
grant select, insert, delete on public.admins to service_role;

-- Almacén de fotos y videos: lectura pública, escritura solo del administrador.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 50331648, array['image/webp', 'image/jpeg', 'video/mp4']);
create policy "admin ve archivos" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
create policy "admin sube archivos" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy "admin borra archivos" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
