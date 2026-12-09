create extension if not exists vector;

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  roll_number text unique,
  role text not null default 'student' check (role in ('student', 'hod')),
  created_at timestamptz not null default now()
);

create table modules (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  order_index int not null unique,
  created_at timestamptz not null default now()
);

create table videos (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules(id) on delete cascade,
  title text not null,
  youtube_video_id text not null,
  order_index int not null,
  created_at timestamptz not null default now(),
  unique (module_id, order_index)
);

create table materials (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules(id) on delete cascade,
  title text not null,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table pdf_chunks (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules(id) on delete cascade,
  material_id uuid references materials(id) on delete cascade,
  page_number int not null,
  chunk_index int not null,
  content text not null,
  embedding vector(768),
  created_at timestamptz not null default now()
);

create table video_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  video_id uuid not null references videos(id) on delete cascade,
  completed boolean not null default true,
  completed_at timestamptz not null default now(),
  unique (student_id, video_id)
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules(id) on delete cascade,
  question_text text not null,
  options jsonb not null,
  correct_option_index int not null check (correct_option_index between 0 and 3),
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  module_id uuid not null references modules(id) on delete cascade,
  score int not null,
  total_questions int not null,
  submitted_at timestamptz not null default now()
);

create table doubts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  module_id uuid not null references modules(id) on delete cascade,
  question text not null,
  ai_answer text,
  cited_pages int[],
  status text not null default 'ai_answered' check (status in ('ai_answered', 'escalated', 'hod_replied')),
  hod_reply text,
  created_at timestamptz not null default now(),
  replied_at timestamptz
);

create or replace function match_pdf_chunks (
  query_embedding vector(768),
  target_module_id uuid,
  match_count int default 5
)
returns table (
  id uuid,
  page_number int,
  content text,
  similarity float
)
language sql stable
as $$
  select
    pdf_chunks.id,
    pdf_chunks.page_number,
    pdf_chunks.content,
    1 - (pdf_chunks.embedding <=> query_embedding) as similarity
  from pdf_chunks
  where pdf_chunks.module_id = target_module_id
  order by pdf_chunks.embedding <=> query_embedding
  limit match_count;
$$;

create or replace function is_hod()
returns boolean
language sql security definer stable
as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role = 'hod'
  );
$$;

alter table profiles enable row level security;
alter table modules enable row level security;
alter table videos enable row level security;
alter table materials enable row level security;
alter table pdf_chunks enable row level security;
alter table video_progress enable row level security;
alter table questions enable row level security;
alter table quiz_attempts enable row level security;
alter table doubts enable row level security;

create policy "Users view own profile" on profiles for select using (auth.uid() = id or is_hod());
create policy "Users update own profile" on profiles for update using (auth.uid() = id);
create policy "Authenticated read modules" on modules for select to authenticated using (true);
create policy "HOD manage modules" on modules for all using (is_hod());
create policy "Authenticated read videos" on videos for select to authenticated using (true);
create policy "HOD manage videos" on videos for all using (is_hod());
create policy "Authenticated read materials" on materials for select to authenticated using (true);
create policy "HOD manage materials" on materials for all using (is_hod());
create policy "Authenticated read chunks" on pdf_chunks for select to authenticated using (true);
create policy "HOD manage chunks" on pdf_chunks for all using (is_hod());
create policy "Students manage own progress" on video_progress for all using (auth.uid() = student_id or is_hod());
create policy "Students read approved questions" on questions for select using (is_approved = true or is_hod());
create policy "HOD manage questions" on questions for all using (is_hod());
create policy "Students manage own attempts" on quiz_attempts for all using (auth.uid() = student_id or is_hod());
create policy "Students manage own doubts" on doubts for all using (auth.uid() = student_id or is_hod());