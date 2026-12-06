# Real independent PostgreSQL sessions; never used against production.
run_sql <<'SQL'
select tests.login(null);
insert into public.product_variants(id,product_id,sku,name,price_paise,mrp_paise,stock_on_hand)
values('f1000000-0000-0000-0000-000000000004','f0000000-0000-0000-0000-000000000001','RACE-QR-4','1 L',10000,12000,5);
SQL
for i in $(seq 1 8); do
 race "set role service_role;select public.pos_qr_prepare('c1000000-0000-0000-0000-000000000003','qr-race-same-key',
  '[{\"variant_id\":\"f1000000-0000-0000-0000-000000000004\",\"quantity\":2}]',20000,'test','{}');" > "/tmp/gks-qr-prepare-$i" &
done
wait
qr_started=$(cat /tmp/gks-qr-prepare-* | grep -c ok || true);rm -f /tmp/gks-qr-prepare-*
run_sql <<SQL
do \$t\$ declare oid uuid;begin
 assert $qr_started=8;
 assert (select count(*) from public.orders where idempotency_key='qr-race-same-key')=1;
 assert (select stock_reserved from public.product_variants where sku='RACE-QR-4')=2;
 select id into oid from public.orders where idempotency_key='qr-race-same-key';
 perform public.pos_qr_attach(oid,'qr_RACE4','https://rzp.io/i/TEST',now()+interval '10 minutes');
 update public.orders set reservation_expires_at=now()-interval '1 minute' where id=oid;
end \$t\$;
SQL
race "set role service_role;select public.release_expired_reservations();" >/dev/null &
for i in $(seq 1 8); do
 race "set role service_role;select public.pos_qr_capture('qr_RACE4','pay_RACE4',20000,'INR',null);" > "/tmp/gks-qr-paid-$i" &
done
wait
qr_paid=$(cat /tmp/gks-qr-paid-* | grep -c ok || true);rm -f /tmp/gks-qr-paid-*
run_sql <<SQL
do \$t\$ begin
 assert $qr_paid=8,'all duplicate payment callbacks must succeed';
 assert (select stock_on_hand||'/'||stock_reserved from public.product_variants where sku='RACE-QR-4')='3/0';
 assert (select count(*) from public.inventory_movements where variant_id='f1000000-0000-0000-0000-000000000004' and movement_type='sale_pos')=1;
 assert (select status from public.orders where idempotency_key='qr-race-same-key')='delivered';
end \$t\$;
SQL
echo "QR race: 8 create requests, 8 callbacks + expiry, 1 bill and 1 stock deduction: OK"
