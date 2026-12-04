-- ============================================================================
-- Paired Rollback for 202612040001_size_aware_rbac_alignment.sql
-- Restores public.can_rbac(uuid, text, text) to the Phase 2 baseline definition.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.can_rbac(
  p_business_id uuid,
  p_resource text,
  p_action text DEFAULT 'view'
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_auth_uid   uuid := auth.uid();
  v_account_id uuid;
  v_staff_role text;
  v_override   boolean;
BEGIN
  IF v_auth_uid IS NULL OR p_business_id IS NULL THEN
    RETURN false;
  END IF;

  v_account_id := public.get_auth_account_id();
  IF v_account_id IS NULL THEN
    RETURN false;
  END IF;

  -- Business must belong to caller account
  IF NOT EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = p_business_id
      AND b.account_id = v_account_id
      AND COALESCE(b.deleted_at, NULL) IS NULL
  ) THEN
    RETURN false;
  END IF;

  -- Account owner or executive admin always retains governance/rbac access
  IF v_auth_uid = v_account_id OR public.is_tenant_owner() THEN
    RETURN true;
  END IF;

  SELECT lower(trim(COALESCE(s.role, 'staff')))
  INTO v_staff_role
  FROM public.staff s
  WHERE s.auth_user_id = v_auth_uid
    AND s.account_id = v_account_id
    AND s.is_active = true
    AND s.deleted_at IS NULL
  ORDER BY s.created_at ASC
  LIMIT 1;

  v_staff_role := COALESCE(NULLIF(v_staff_role, ''), 'staff');

  -- Normalize 5.5 legacy aliases
  IF v_staff_role = 'conducteur_travaux' THEN v_staff_role := 'conducteur';
  ELSIF v_staff_role = 'daf_metreur' THEN v_staff_role := 'metreur';
  ELSIF v_staff_role = 'controleur' THEN v_staff_role := 'qualite';
  END IF;

  IF v_staff_role IN (
    'owner', 'gerant', 'directeur_general', 'admin', 'direction',
    'agency_director', 'avocat_associe', 'notaire_titulaire', 'expert_comptable'
  ) THEN
    RETURN true;
  END IF;

  -- Check explicit owner-configured permission matrix override first
  SELECT r.allowed INTO v_override
  FROM public.rbac_role_permissions r
  WHERE r.business_id = p_business_id
    AND r.account_id = v_account_id
    AND lower(r.role_key) = v_staff_role
    AND lower(r.resource) = lower(COALESCE(p_resource, ''))
    AND lower(r.action) = lower(COALESCE(p_action, 'view'))
    AND r.deleted_at IS NULL
  ORDER BY r.updated_at DESC
  LIMIT 1;

  IF v_override IS NOT NULL THEN
    RETURN v_override;
  END IF;

  -- Restricted sensitive domains fail closed unless explicitly granted
  IF lower(COALESCE(p_resource, '')) IN ('rbac', 'data_protection', 'settings') THEN
    RETURN false;
  END IF;

  IF lower(COALESCE(p_resource, '')) = 'medical_records' THEN
    RETURN v_staff_role IN ('doctor', 'infirmier', 'medecin_chef', 'cadre_sante');
  END IF;

  IF lower(COALESCE(p_resource, '')) = 'legal_records' THEN
    IF v_staff_role = 'secretaire_caisse' THEN
      RETURN lower(COALESCE(p_action, 'view')) IN ('view', 'create');
    END IF;
    RETURN v_staff_role IN ('avocat_collaborateur', 'clerc_notaire', 'premier_clerc');
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.can_rbac(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_rbac(uuid, text, text) TO authenticated;

COMMIT;
