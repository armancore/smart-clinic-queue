-- When a booking moves to another time, its old token is saved here, so nobody else gets it.
CREATE TABLE moved_tokens (
  doctor_id  bigint NOT NULL REFERENCES doctors (user_id) ON DELETE CASCADE,
  queue_date date NOT NULL,
  token      integer NOT NULL
);

CREATE INDEX moved_tokens_idx ON moved_tokens (doctor_id, queue_date);

-- Every token that was ever given. The next token is the highest one here + 1.
CREATE VIEW used_tokens AS
  SELECT doctor_id, queue_date, token FROM appointments
  UNION ALL
  SELECT doctor_id, queue_date, token FROM moved_tokens;
