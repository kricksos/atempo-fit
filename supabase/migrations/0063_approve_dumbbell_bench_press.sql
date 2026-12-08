-- Deploy the code and illustration files before approving the shared catalog record.
do $$
declare
  matching_rows integer;
begin
  select count(*) into matching_rows
  from public.exercises
  where name = 'Press banca con mancuernas';

  if matching_rows <> 1 then
    raise exception 'Se esperaba un único registro de Press banca con mancuernas; encontrados: %', matching_rows;
  end if;

  update public.exercises
  set is_momentum_approved = true
  where name = 'Press banca con mancuernas';
end $$;
