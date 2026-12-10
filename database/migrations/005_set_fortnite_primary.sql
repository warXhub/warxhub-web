UPDATE core.games
SET sort_order = CASE slug
    WHEN 'fortnite' THEN 1
    WHEN 'warzone' THEN 2
    WHEN 'bf6' THEN 3
    WHEN 'apex' THEN 4
END
WHERE slug IN ('fortnite', 'warzone', 'bf6', 'apex')
  AND sort_order IS DISTINCT FROM CASE slug
      WHEN 'fortnite' THEN 1
      WHEN 'warzone' THEN 2
      WHEN 'bf6' THEN 3
      WHEN 'apex' THEN 4
  END;
