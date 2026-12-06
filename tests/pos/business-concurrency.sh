# Same tender, independent cashier requests: one sale and one cash record.
run_sql <<'SQL'
select tests.login(null);
insert into public.product_variants(id,product_id,sku,name,price_paise,mrp_paise,stock_on_hand)
values('f1000000-0000-0000-0000-000000000005','f0000000-0000-0000-0000-000000000001','RACE-CASH-5','500 g',5000,6000,1);
SQL
for i in $(seq 1 8); do
  race "select set_config('request.jwt.claims','{\"sub\":\"c1000000-0000-0000-0000-000000000003\"}',false);set role authenticated;
    select public.create_cash_pos_sale('[{\"variant_id\":\"f1000000-0000-0000-0000-000000000005\",\"quantity\":1}]',null,null,null,'cash-tender-race-1',5000,10000);" > "/tmp/gks-cash-tender-$i" &
done
wait
tender_ok=$(cat /tmp/gks-cash-tender-* | grep -c ok || true)
rm -f /tmp/gks-cash-tender-*
run_sql <<SQL
do \$t\$ begin
  assert $tender_ok=8,'cashier retries must recover the original tender';
  assert (select count(*) from public.orders where idempotency_key='cash-tender-race-1')=1;
  assert (select stock_on_hand from public.product_variants where sku='RACE-CASH-5')=0;
  assert (select count(*) from public.pos_cash_tenders t join public.orders o on o.id=t.order_id where o.idempotency_key='cash-tender-race-1' and t.received_paise=10000 and t.change_paise=5000)=1;
  assert (select count(*) from public.inventory_movements where variant_id='f1000000-0000-0000-0000-000000000005' and movement_type='sale_pos')=1;
end \$t\$;
SQL
echo "cash tender race: 8 retries, 1 sale, 1 tender, exact change and 1 deduction: OK"
