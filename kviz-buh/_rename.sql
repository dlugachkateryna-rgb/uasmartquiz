update public.kb_members set name='Катя С.' where name='Катя Р.';
alter table public.kb_games alter column host_person set default 'Катя С.';
update public.kb_games set host_person='Катя С.' where host_person='Катя Р.';
update public.kb_expenses set paid_by='Катя С.' where paid_by='Катя Р.';
update public.kb_payments set bit_owner='Катя С.' where bit_owner='Катя Р.';
update public.kb_loans set person='Катя С.' where person='Катя Р.';
update public.kb_payouts set to_person='Катя С.' where to_person='Катя Р.';
update public.kb_payouts set source='bit:Катя С.' where source='bit:Катя Р.';
select email,name,role from public.kb_members;
