-- 050: libreta de la reunión (agenda persona a persona; hermana de la Libreta de líderes, migración 045).
-- Hoja del panel: una fila por casilla (clave -> texto). Sin FK a people: no crea personas ni toca opt_in.

CREATE TABLE IF NOT EXISTS libreta_reunion (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL DEFAULT '',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Respuestas que el equipo envía desde la libreta del teléfono (/libreta-reunion/<token>).
-- Una fila por aparato (device_id): volver a enviar corrige la misma respuesta, no la duplica.
-- Sin FK a people: no crea personas ni toca opt_in.

CREATE TABLE IF NOT EXISTS libreta_reunion_respuestas (
  id          SERIAL PRIMARY KEY,
  device_id   TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  answers     JSONB NOT NULL DEFAULT '{}'::jsonb,   -- clave de casilla -> texto
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
