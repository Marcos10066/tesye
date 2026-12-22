alter table public.companies
  add constraint companies_logo_path_own_folder
  check (logo_path is null or starts_with(logo_path, id::text || '/'));
