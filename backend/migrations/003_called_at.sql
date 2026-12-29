-- When the patient was called. The live queue shows the token that was called last.
ALTER TABLE appointments ADD COLUMN called_at timestamptz;
