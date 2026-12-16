-- LOCAL DEVELOPMENT ONLY (loaded by the "local" profile, never in other environments).
-- Demo accounts for each role. Password for all of them: Demo@12345 (test value, see README).
-- Repeatable migration: idempotent, and it does not block later versioned migrations.
INSERT INTO users (id, email, password_hash, full_name, phone, status, created_at, updated_at) VALUES
    ('00000000-0000-0000-0000-00000000a001', 'customer@demo.local',  '$2a$10$vLJVckIgo7UcjsO6QRVW0eKXzriNDwpFFVbM0xYW3oW3ZtFBTC6dS', 'Khách hàng Demo',      NULL, 'ACTIVE', now(), now()),
    ('00000000-0000-0000-0000-00000000a002', 'provider@demo.local',  '$2a$10$vLJVckIgo7UcjsO6QRVW0eKXzriNDwpFFVbM0xYW3oW3ZtFBTC6dS', 'Nhà cung cấp Demo',    NULL, 'ACTIVE', now(), now()),
    ('00000000-0000-0000-0000-00000000a003', 'driver@demo.local',    '$2a$10$vLJVckIgo7UcjsO6QRVW0eKXzriNDwpFFVbM0xYW3oW3ZtFBTC6dS', 'Tài xế Demo',          NULL, 'ACTIVE', now(), now()),
    ('00000000-0000-0000-0000-00000000a004', 'admin@demo.local',     '$2a$10$vLJVckIgo7UcjsO6QRVW0eKXzriNDwpFFVbM0xYW3oW3ZtFBTC6dS', 'Quản trị viên Demo',   NULL, 'ACTIVE', now(), now()),
    ('00000000-0000-0000-0000-00000000a005', 'supporter@demo.local', '$2a$10$vLJVckIgo7UcjsO6QRVW0eKXzriNDwpFFVbM0xYW3oW3ZtFBTC6dS', 'Nhân viên hỗ trợ Demo', NULL, 'ACTIVE', now(), now())
ON CONFLICT DO NOTHING;

INSERT INTO user_roles (user_id, role) VALUES
    ('00000000-0000-0000-0000-00000000a001', 'CUSTOMER'),
    ('00000000-0000-0000-0000-00000000a002', 'CUSTOMER'),
    ('00000000-0000-0000-0000-00000000a002', 'PROVIDER'),
    ('00000000-0000-0000-0000-00000000a003', 'DRIVER'),
    ('00000000-0000-0000-0000-00000000a004', 'ADMIN'),
    ('00000000-0000-0000-0000-00000000a005', 'SUPPORTER')
ON CONFLICT DO NOTHING;
