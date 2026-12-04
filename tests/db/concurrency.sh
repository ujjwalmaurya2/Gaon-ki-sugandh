# Sourced by run.sh (needs $NAME and run_sql). Real parallel sessions racing for stock.
set -euo pipefail

run_sql <<'SQL'
select tests.login(null);
insert into public.products (id, slug, category_id, name, is_active) values
  ('f0000000-0000-0000-0000-000000000001', 'race-oil', 'atta', 'Race Item', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise) values
  ('f1000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'RACE-1', '1 L', 10000, 10000),
  ('f1000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'RACE-2', '2 L', 10000, 10000);
update public.product_variants set stock_on_hand = 5 where id = 'f1000000-0000-0000-0000-000000000001';
update public.product_variants set stock_on_hand = 3 where id = 'f1000000-0000-0000-0000-000000000002';
insert into auth.users (id, email)
select ('f2000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid, 'race' || g || '@test.local' from generate_series(1, 20) g;
SQL

race() { # $1 = sql run as given role in its own session
  docker exec -i "$NAME" psql -h 127.0.0.1 -U postgres -X -q -t -v ON_ERROR_STOP=1 -c "$1" >/dev/null 2>&1 && echo ok || echo fail
}

# 20 customers check out the last 5 units at the same moment.
for g in $(seq 1 20); do
  uid="f2000000-0000-0000-0000-$(printf '%012d' "$g")"
  race "set role service_role; select public.create_online_order('$uid',
        '[{\"variant_id\":\"f1000000-0000-0000-0000-000000000001\",\"quantity\":1}]',
        '{\"name\":\"R\",\"phone\":\"9876543210\"}', '{\"line1\":\"a\",\"city\":\"b\",\"state\":\"c\",\"pincode\":\"110001\"}',
        null, null, 'race-online-$g');" > "/tmp/gks-race-$g" &
done
# The same request (same idempotency key) fired 8 times in parallel.
for i in $(seq 1 8); do
  race "set role service_role; select public.create_online_order('f2000000-0000-0000-0000-000000000001',
        '[{\"variant_id\":\"f1000000-0000-0000-0000-000000000002\",\"quantity\":1}]',
        '{\"name\":\"R\",\"phone\":\"9876543210\"}', '{\"line1\":\"a\",\"city\":\"b\",\"state\":\"c\",\"pincode\":\"110001\"}',
        null, null, 'race-same-key-1');" > /dev/null &
done
wait
ok=$(cat /tmp/gks-race-* | grep -c ok || true); rm -f /tmp/gks-race-*
echo "   parallel online checkouts succeeded: $ok of 20 (stock 5)"
[ "$ok" -eq 5 ] || { echo "FAIL: expected exactly 5 successful checkouts"; exit 1; }

# 10 parallel POS sales of 1 unit against the 2 units left of variant 2.
for i in $(seq 1 10); do
  race "select set_config('request.jwt.claims', '{\"sub\":\"c1000000-0000-0000-0000-000000000003\"}', false);
        set role authenticated;
        select public.create_barcode_pos_sale('[{\"variant_id\":\"f1000000-0000-0000-0000-000000000002\",\"quantity\":1}]',
          'cash', null, null, null, null, 'race-pos-$i',10000);" > "/tmp/gks-pos-$i" &
done
wait
pos_ok=$(cat /tmp/gks-pos-* | grep -c ok || true); rm -f /tmp/gks-pos-*
echo "   parallel POS sales succeeded: $pos_ok of 10 (2 units free)"

run_sql <<SQL
do \$t\$ begin
  assert (select count(*) from public.orders where idempotency_key = 'race-same-key-1') = 1, 'one order for one idempotency key';
  assert (select stock_on_hand || '/' || stock_reserved from public.product_variants
           where id = 'f1000000-0000-0000-0000-000000000001') = '5/5', 'exactly 5 reserved, none oversold';
  assert (select stock_on_hand || '/' || stock_reserved from public.product_variants
           where id = 'f1000000-0000-0000-0000-000000000002') = '1/1', 'POS sold the 2 free units; 1 still reserved online';
  assert $pos_ok = 2, 'exactly 2 POS sales may succeed';
end \$t\$;
SQL
echo "concurrency tests: OK"
