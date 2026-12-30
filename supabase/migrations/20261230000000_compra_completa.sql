-- Compra completa: entrega, pago, seguimiento del pedido, resumen del panel y freno a pedidos falsos.

alter table public.store_settings
  add column offers_delivery boolean not null default true,
  add column shipping_cost numeric(12,2) not null default 0 check (shipping_cost >= 0),
  add column free_shipping_from numeric(12,2) check (free_shipping_from > 0),
  add column offers_pickup boolean not null default false,
  add column pickup_address text not null default '' check (length(pickup_address) <= 300),
  add column sinpe_phone text not null default '' check (sinpe_phone ~ '^[0-9]{0,15}$'),
  add column sinpe_name text not null default '' check (length(sinpe_name) <= 80),
  add column bank_info text not null default '' check (length(bank_info) <= 400),
  add column accepts_cash boolean not null default true,
  add column returns_info text not null default '' check (length(returns_info) <= 1000),
  add constraint alguna_entrega check (offers_delivery or offers_pickup);

-- Los pedidos anteriores a este cambio quedan sin entrega ni forma de pago.
alter table public.orders
  add column delivery text check (delivery in ('envio', 'retiro')),
  add column address text not null default '' check (length(address) <= 300),
  add column payment text check (payment in ('sinpe', 'transferencia', 'efectivo')),
  add column shipping numeric(12,2) not null default 0;

-- Conexiones que enviaron pedidos en la última hora. Solo una huella, nunca la dirección; nadie puede leerla desde fuera.
create table public.order_attempts (
  origin text not null,
  created_at timestamptz not null default now()
);
create index on public.order_attempts (origin, created_at);
create index on public.order_attempts (created_at);
alter table public.order_attempts enable row level security;
revoke all on public.order_attempts from anon, authenticated;

-- Lo que el cliente ve de su pedido. El id es aleatorio y funciona como llave del enlace;
-- por si alguien comparte el enlace, no incluye teléfono ni dirección.
create function public.get_order(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'number', o.number, 'name', o.customer_name, 'status', o.status,
    'delivery', o.delivery, 'payment', o.payment, 'shipping', o.shipping, 'total', o.total, 'created_at', o.created_at,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.product_name, 'label', i.variant_label,
      'price', i.unit_price, 'quantity', i.quantity) order by i.product_name, i.variant_label)
      from public.order_items i where i.order_id = o.id), '[]'::jsonb))
  from public.orders o where o.id = p_id;
$$;

drop function public.create_order(text, text, text, jsonb);

-- Un cliente anónimo crea su pedido. Precios, envío y existencias salen de la base de datos.
create function public.place_order(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  pid uuid := (p->>'id')::uuid;
  tel text := coalesce(p->>'phone', '');
  way text := p->>'delivery';
  pay text := p->>'payment';
  dir text := trim(coalesce(p->>'address', ''));
  s public.store_settings;
  heads json := nullif(current_setting('request.headers', true), '')::json;
  origin_id text;
  it record;
  v record;
  subtotal numeric;
  ship numeric := 0;
begin
  if pid is null then raise exception 'Vuelve a cargar la página e inténtalo de nuevo'; end if;
  -- El mismo envío repetido (doble toque o reintento por mala señal) no crea otro pedido.
  if exists (select 1 from public.orders where id = pid) then return pid; end if;

  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') not between 1 and 50 then
    raise exception 'El carrito está vacío';
  end if;
  if length(trim(coalesce(p->>'name', ''))) not between 1 and 80 then raise exception 'Escribe tu nombre'; end if;
  if tel !~ '^[0-9]{8,15}$' then raise exception 'Escribe un teléfono válido'; end if;

  select * into s from public.store_settings;
  if not coalesce((way = 'envio' and s.offers_delivery) or (way = 'retiro' and s.offers_pickup), false) then
    raise exception 'Elige cómo quieres recibir tu pedido';
  end if;
  if way = 'envio' and length(dir) not between 5 and 300 then raise exception 'Escribe la dirección de entrega'; end if;
  if not coalesce((pay = 'sinpe' and s.sinpe_phone <> '') or (pay = 'transferencia' and s.bank_info <> '')
    or (pay = 'efectivo' and s.accepts_cash), false) then
    raise exception 'Elige una forma de pago';
  end if;

  if (select count(*) from public.orders where phone = tel and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Ya enviaste varios pedidos. Espera unos minutos.';
  end if;
  -- cf-connecting-ip lo pone la red de Supabase y el visitante no puede falsificarlo.
  origin_id := coalesce(heads->>'cf-connecting-ip', trim(split_part(heads->>'x-forwarded-for', ',', 1)));
  if origin_id <> '' then
    origin_id := encode(sha256(convert_to(origin_id, 'UTF8')), 'hex');
    delete from public.order_attempts where created_at < now() - interval '1 hour';
    if (select count(*) from public.order_attempts where origin = origin_id) >= 15 then
      raise exception 'Se enviaron muchos pedidos desde tu conexión. Espera una hora o escríbenos por WhatsApp.';
    end if;
    insert into public.order_attempts (origin) values (origin_id);
  end if;

  insert into public.orders (id, customer_name, phone, notes, delivery, address, payment)
  values (pid, trim(p->>'name'), tel, left(trim(coalesce(p->>'notes', '')), 500), way,
    case when way = 'envio' then dir else '' end, pay)
  on conflict (id) do nothing;
  if not found then return pid; end if;

  for it in
    select (i->>'variant_id')::uuid as variant_id, sum((i->>'quantity')::int) as quantity
    from jsonb_array_elements(p->'items') i group by 1
  loop
    select pv.id, pv.label, pv.price, pv.stock, pr.name into v
    from public.product_variants pv join public.products pr on pr.id = pv.product_id
    where pv.id = it.variant_id and pr.active;
    if not found then raise exception 'Un producto de tu carrito ya no está disponible'; end if;
    if it.quantity > v.stock then
      raise exception 'Solo quedan % de %', v.stock, trim(v.name || ' ' || v.label);
    end if;
    insert into public.order_items (order_id, variant_id, product_name, variant_label, unit_price, quantity)
    values (pid, v.id, v.name, v.label, v.price, it.quantity);
  end loop;

  select sum(unit_price * quantity) into subtotal from public.order_items where order_id = pid;
  if way = 'envio' and (s.free_shipping_from is null or subtotal < s.free_shipping_from) then ship := s.shipping_cost; end if;
  -- El cliente nunca confirma un monto distinto del que vio.
  if (p->>'total')::numeric is distinct from subtotal + ship then
    raise exception 'Los precios cambiaron. Revisa el nuevo total y vuelve a enviar.';
  end if;
  update public.orders set total = subtotal + ship, shipping = ship where id = pid;
  return pid;
end $$;

-- Cifras de la pantalla de inicio del panel. Respeta las reglas de acceso: solo el administrador ve pedidos.
create function public.store_summary() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with month as (
    select date_trunc('month', now() at time zone 'America/Costa_Rica') at time zone 'America/Costa_Rica' as start
  ), sold as (
    select o.id, o.total from public.orders o, month where o.status in ('pagado', 'entregado') and o.created_at >= month.start
  )
  select jsonb_build_object(
    'sales', (select coalesce(sum(total), 0) from sold),
    'orders', (select count(*) from sold),
    'pending', (select count(*) from public.orders where status = 'pendiente'),
    'top', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
      select i.product_name as name, sum(i.quantity) as quantity
      from public.order_items i join sold on sold.id = i.order_id
      group by i.product_name order by 2 desc, 1 limit 5) t));
$$;

revoke execute on function public.get_order(uuid), public.place_order(jsonb), public.store_summary() from public, anon, authenticated;
grant execute on function public.get_order(uuid), public.place_order(jsonb) to anon, authenticated;
grant execute on function public.store_summary() to authenticated;
