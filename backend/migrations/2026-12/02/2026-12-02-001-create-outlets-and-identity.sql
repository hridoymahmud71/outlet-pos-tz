-- Generated from schema-design/schema.sql. Keep both in sync.
-- Runs inside a transaction (see src/db/migrator.ts).

-- -----------------------------------------------------------------------------
-- Organisation
-- -----------------------------------------------------------------------------
CREATE TABLE outlets (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug               VARCHAR(80)  NOT NULL,
  code               VARCHAR(10)  NOT NULL,
  name               VARCHAR(120) NOT NULL,
  status             VARCHAR(20)  NOT NULL DEFAULT 'UPCOMING',
  status_changed_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT uq_outlets_slug UNIQUE (slug),
  CONSTRAINT uq_outlets_code UNIQUE (code),
  CONSTRAINT ck_outlets_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT ck_outlets_code_format CHECK (code ~ '^[A-Z0-9]{2,10}$'),
  CONSTRAINT ck_outlets_status CHECK (status IN ('UPCOMING', 'ACTIVE', 'TEMPORARILY_CLOSED', 'CLOSED'))
);

-- -----------------------------------------------------------------------------
-- Identity & access
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  outlet_id      BIGINT       NULL,               -- NULL = HQ user
  name           VARCHAR(120) NOT NULL,
  username       VARCHAR(60)  NOT NULL,
  email          VARCHAR(254) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  last_login_at  TIMESTAMPTZ  NULL,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT fk_users_outlet FOREIGN KEY (outlet_id) REFERENCES outlets (id),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT uq_users_username UNIQUE (username),
  CONSTRAINT ck_users_email_lowercase CHECK (email = lower(email)),
  CONSTRAINT ck_users_username_format CHECK (username ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE TABLE user_tokens (
  id          UUID        PRIMARY KEY,             -- JWT jti
  user_id     BIGINT      NOT NULL,
  token_hash  CHAR(64)    NOT NULL,                -- sha256(jti + secret), hex
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_user_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE permissions (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code         VARCHAR(60)  NOT NULL,
  scope        VARCHAR(10)  NOT NULL,
  description  VARCHAR(255) NOT NULL,
  CONSTRAINT uq_permissions_code UNIQUE (code),
  CONSTRAINT ck_permissions_code_format CHECK (code ~ '^[a-z]+(\.[a-z_]+)+$'),
  CONSTRAINT ck_permissions_scope CHECK (scope IN ('HQ', 'OUTLET'))
);

CREATE TABLE roles (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  outlet_id   BIGINT      NULL,                    -- NULL = HQ role
  scope       VARCHAR(10) NOT NULL,
  name        VARCHAR(80) NOT NULL,
  slug        VARCHAR(80) NOT NULL,
  is_system   BOOLEAN     NOT NULL DEFAULT FALSE,  -- Super Admin / Outlet Manager: not editable by managers
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_roles_outlet FOREIGN KEY (outlet_id) REFERENCES outlets (id),
  -- one slug per outlet; NULLS NOT DISTINCT makes HQ roles (outlet_id NULL) unique among themselves too
  CONSTRAINT uq_roles_outlet_slug UNIQUE NULLS NOT DISTINCT (outlet_id, slug),
  CONSTRAINT ck_roles_scope CHECK (scope IN ('HQ', 'OUTLET')),
  CONSTRAINT ck_roles_scope_outlet CHECK (
    (scope = 'HQ' AND outlet_id IS NULL) OR (scope = 'OUTLET' AND outlet_id IS NOT NULL)
  ),
  CONSTRAINT ck_roles_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE TABLE role_permissions (
  role_id        BIGINT NOT NULL,
  permission_id  BIGINT NOT NULL,
  CONSTRAINT pk_role_permissions PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
  CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions (id)
);

CREATE TABLE user_roles (
  user_id      BIGINT      NOT NULL,
  role_id      BIGINT      NOT NULL,
  assigned_by  BIGINT      NULL,
  assigned_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pk_user_roles PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  -- RESTRICT: a role cannot be deleted while it is still assigned to someone
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id),
  CONSTRAINT fk_user_roles_assigned_by FOREIGN KEY (assigned_by) REFERENCES users (id)
);
