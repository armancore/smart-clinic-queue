-- Lets the slots table reject overlapping times for the same doctor.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role          text NOT NULL CHECK (role IN ('patient', 'receptionist', 'doctor', 'admin')),
  name          text NOT NULL,
  phone         text NOT NULL,
  email         text,
  password_hash text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  -- Walk-in patients have no login, so both are empty or both are set.
  CHECK ((email IS NULL) = (password_hash IS NULL)),
  CHECK (role = 'patient' OR email IS NOT NULL)
);

CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE doctors (
  user_id    bigint PRIMARY KEY REFERENCES users (id),
  speciality text NOT NULL,
  fee_npr    integer NOT NULL CHECK (fee_npr >= 0),
  work_start time NOT NULL,
  work_end   time NOT NULL,
  CHECK (work_end > work_start)
);

CREATE TABLE slots (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  doctor_id bigint NOT NULL REFERENCES doctors (user_id),
  starts_at timestamptz NOT NULL,
  ends_at   timestamptz NOT NULL,
  CHECK (ends_at > starts_at),
  UNIQUE (id, doctor_id),
  CONSTRAINT slots_no_overlap
    EXCLUDE USING gist (doctor_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
);

CREATE TABLE appointments (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id    bigint NOT NULL REFERENCES users (id),
  doctor_id     bigint NOT NULL REFERENCES doctors (user_id),
  slot_id       bigint, -- empty for walk-ins
  queue_date    date NOT NULL, -- clinic's local date (Asia/Kathmandu)
  token         integer NOT NULL CHECK (token > 0),
  status        text NOT NULL DEFAULT 'booked' CHECK (status IN
    ('booked', 'checked_in', 'called', 'in_consultation', 'completed', 'cancelled', 'no_show')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  checked_in_at timestamptz,
  started_at    timestamptz,
  finished_at   timestamptz,
  -- The slot must belong to the same doctor as the appointment.
  FOREIGN KEY (slot_id, doctor_id) REFERENCES slots (id, doctor_id),
  CONSTRAINT appointments_token_key UNIQUE (doctor_id, queue_date, token)
);

-- One active booking per slot; cancelling frees it. No-shows keep it because they can be undone.
CREATE UNIQUE INDEX appointments_slot_key ON appointments (slot_id) WHERE status <> 'cancelled';
CREATE INDEX appointments_patient_idx ON appointments (patient_id);
