# Sourced by tests/db/run.sh after the existing races. Real independent sessions.
run_sql <<'SQL'
select tests.login(null);
insert into public.product_variants(id,product_id,sku,name,price_paise,mrp_paise,stock_on_hand)
values('f1000000-0000-0000-0000-000000000003','f0000000-0000-0000-0000-000000000001','RACE-3','500 ml',5000,6000,1);
SQL
for i in $(seq 1 8); do
  race "select set_config('request.jwt.claims','{\"sub\":\"c1000000-0000-0000-0000-000000000003\"}',false);
    set role authenticated;
    select public.create_barcode_pos_sale('[{\"variant_id\":\"f1000000-0000-0000-0000-000000000003\",\"quantity\":1}]',
      'cash',null,null,null,null,'barcode-same-key-1',5000);" > "/tmp/gks-barcode-retry-$i" &
done
wait
barcode_ok=$(cat /tmp/gks-barcode-retry-* | grep -c ok || true)
rm -f /tmp/gks-barcode-retry-*
run_sql <<SQL
do \$t\$ begin
  assert $barcode_ok = 8, 'all eight retries recover the same confirmed receipt';
  assert (select count(*) from public.orders where idempotency_key='barcode-same-key-1')=1;
  assert (select stock_on_hand from public.product_variants where sku='RACE-3')=0;
  assert (select count(*) from public.inventory_movements where variant_id='f1000000-0000-0000-0000-000000000003' and movement_type='sale_pos')=1;
end \$t\$;
SQL
echo "barcode same-key race: 8 receipts, 1 order, 1 stock deduction: OK"
