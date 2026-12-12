INSERT INTO project_types (name) VALUES ('app');

INSERT INTO categories (header, category, project_type, ordering)
SELECT 'device_system', v.category, pt.id, v.ordering
FROM project_types pt
CROSS JOIN (VALUES
	('windows-x64', 0),
	('windows-x86', 1),
	('windows-arm', 2),
	('macos', 3),
	('linux', 4)
) AS v(category, ordering)
WHERE pt.name = 'app';
