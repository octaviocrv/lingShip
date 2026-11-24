-- LingShip · migração 5: papel 'admin'
-- Separada da 6 porque o Postgres não permite usar um valor de enum na mesma transação em que ele é criado.
alter type public.app_role add value if not exists 'admin';
