-- RapidCare patient pre-admission records
-- Run this migration in Supabase SQL editor or your migrations pipeline.

create extension if not exists pgcrypto;

create table if not exists public.patient_records (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete restrict,
  hospital_id uuid not null references public.hospitals(id) on delete restrict,
  registration_number text not null unique,

  patient_name text not null,
  age int not null,
  gender text not null,
  blood_group text not null,
  icu_type text not null default 'General',
  aadhar_last4 text,
  emergency_contact_name text not null,
  emergency_contact_phone text not null,

  chief_complaint text,
  symptoms text[] not null default '{}',
  allergies text[] not null default '{}',
  medications jsonb not null default '[]'::jsonb,
  medical_history text[] not null default '{}',

  bp_systolic int,
  bp_diastolic int,
  heart_rate int,
  spo2 int,
  temperature double precision,
  blood_glucose int,
  gcs int,
  pain_scale int,

  status text not null default 'registered',
  admin_notes text,
  registered_at timestamptz not null default now(),
  arrived_at timestamptz,
  discharged_at timestamptz,
  outcome text not null default 'ongoing',
  severity_level text not null default 'P3'
);

create index if not exists patient_records_hospital_registered_idx
  on public.patient_records (hospital_id, registered_at desc);

create index if not exists patient_records_status_idx
  on public.patient_records (status);

create index if not exists patient_records_registration_number_idx
  on public.patient_records (registration_number);

-- Enable Supabase Realtime publication for this table.
do $$
begin
  begin
    alter publication supabase_realtime add table public.patient_records;
  exception
    when duplicate_object then
      null;
  end;
end $$;
