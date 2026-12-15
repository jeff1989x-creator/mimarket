-- Solo para un proyecto de ensayo vacío. Sin acceso desde el navegador.
begin;
create schema mm_ensayo;
revoke all on schema mm_ensayo from public;
create table mm_ensayo.pedido (
  clave uuid primary key,
  numero text unique not null check (length(numero) between 4 and 40),
  creado timestamptz not null default now(),
  estado text not null default 'pendiente' check(estado in ('pendiente','confirmado','cancelado','entregado')),
  envio numeric(12,2) not null check(envio >= 0),
  contenido jsonb not null
);
create table mm_ensayo.linea (
  clave uuid references mm_ensayo.pedido not null,
  posicion integer not null,
  producto text not null check(length(trim(producto))>0),
  cantidad numeric(12,3) not null check(cantidad>0),
  precio numeric(12,2) not null check(precio>=0),
  primary key(clave,posicion)
);
create table mm_ensayo.exportacion (
  clave uuid primary key references mm_ensayo.pedido,
  enviado timestamptz
);
alter table mm_ensayo.pedido enable row level security;
alter table mm_ensayo.linea enable row level security;
alter table mm_ensayo.exportacion enable row level security;
-- El servidor deberá verificar precios y existencias antes de llamar a esta función.
create function mm_ensayo.registrar(k uuid, n text, costo numeric, productos jsonb)
returns text language plpgsql security invoker set search_path=pg_catalog as $$
begin
  if jsonb_typeof(productos) is distinct from 'array' or jsonb_array_length(productos)=0 then
    raise exception 'Pedido vacío';
  end if;
  insert into mm_ensayo.pedido(clave,numero,envio,contenido)
  values(k,n,costo,productos) on conflict(clave) do nothing;
  if not found then
    if exists(select from mm_ensayo.pedido where clave=k and numero=n and envio=costo and contenido=productos)
      then return 'repetido'; end if;
    raise exception 'La clave ya se usó con otros datos';
  end if;
  insert into mm_ensayo.linea
  select k,ord::integer,art->>'producto',(art->>'cantidad')::numeric,(art->>'precio')::numeric
    from jsonb_array_elements(productos) with ordinality as f(art,ord);
  insert into mm_ensayo.exportacion(clave) values(k);
  return 'registrado';
end $$;
revoke all on function mm_ensayo.registrar(uuid,text,numeric,jsonb) from public;
commit;
