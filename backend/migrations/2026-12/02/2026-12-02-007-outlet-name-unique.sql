-- Outlet names are unique ignoring upper/lower case, so two stores can never look the same in a list.
-- Mirrors schema-design/schema.sql.
CREATE UNIQUE INDEX uq_outlets_name_lower ON outlets (lower(name));
