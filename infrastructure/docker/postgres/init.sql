-- Extensions required by migrations (also created idempotently in the first migration).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS citext;
-- Separate database for integration tests.
CREATE DATABASE tradebridge_test OWNER tradebridge;
