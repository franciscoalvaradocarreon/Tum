UPDATE workspace_members wm
SET role = 'owner'
WHERE wm.id IN (
    SELECT DISTINCT ON (members.workspace_id) members.id
    FROM workspace_members members
    WHERE NOT EXISTS (
        SELECT 1 FROM workspace_members owner
        WHERE owner.workspace_id = members.workspace_id AND owner.role = 'owner'
    )
    ORDER BY members.workspace_id, members.joined_at, members.id
);
