-- =============================================================================
-- MOUNTAIN 66 — PostgreSQL / Supabase Migration & Atomic Check-in RPC
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  reminder_enabled BOOLEAN NOT NULL DEFAULT false,
  reminder_time TEXT NOT NULL DEFAULT '20:00',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. HABITS TABLE
CREATE TABLE IF NOT EXISTS public.habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  success_criteria TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS habits_user_id_idx ON public.habits(user_id);

-- 3. CHALLENGES TABLE
CREATE TABLE IF NOT EXISTS public.challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  habit_id UUID NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
  initial_units INTEGER NOT NULL DEFAULT 66 CHECK (initial_units = 66),
  remaining_units INTEGER NOT NULL DEFAULT 66 CHECK (remaining_units >= 0),
  successful_days INTEGER NOT NULL DEFAULT 0 CHECK (successful_days >= 0),
  relapse_count INTEGER NOT NULL DEFAULT 0 CHECK (relapse_count >= 0),
  start_date DATE NOT NULL,
  timezone TEXT NOT NULL,
  terrain_seed TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused', 'archived')),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS challenges_user_id_idx ON public.challenges(user_id);
CREATE INDEX IF NOT EXISTS challenges_habit_id_idx ON public.challenges(habit_id);

-- 4. DAILY_CHECKINS TABLE
CREATE TABLE IF NOT EXISTS public.daily_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  local_date DATE NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('success', 'relapse')),
  units_delta INTEGER NOT NULL CHECK (units_delta IN (-1, 1)),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT daily_checkins_challenge_date_unique UNIQUE (challenge_id, local_date)
);

CREATE INDEX IF NOT EXISTS daily_checkins_challenge_id_idx ON public.daily_checkins(challenge_id);
CREATE INDEX IF NOT EXISTS daily_checkins_user_id_idx ON public.daily_checkins(user_id);

-- 5. ACHIEVEMENTS TABLE
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  achievement_type TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT achievements_challenge_type_unique UNIQUE (challenge_id, achievement_type)
);

CREATE INDEX IF NOT EXISTS achievements_user_id_idx ON public.achievements(user_id);

-- 6. CHECKIN_CORRECTIONS AUDIT TABLE
CREATE TABLE IF NOT EXISTS public.checkin_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checkin_id UUID NOT NULL,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  local_date DATE NOT NULL,
  previous_result TEXT NOT NULL CHECK (previous_result IN ('success', 'relapse')),
  new_result TEXT NOT NULL CHECK (new_result IN ('success', 'relapse')),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_corrections ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Habits policies
CREATE POLICY "Users can view own habits"
  ON public.habits FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own habits"
  ON public.habits FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own habits"
  ON public.habits FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own habits"
  ON public.habits FOR DELETE
  USING (auth.uid() = user_id);

-- Challenges policies
CREATE POLICY "Users can view own challenges"
  ON public.challenges FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own challenges"
  ON public.challenges FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own challenges"
  ON public.challenges FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own challenges"
  ON public.challenges FOR DELETE
  USING (auth.uid() = user_id);

-- Daily Check-ins policies
CREATE POLICY "Users can view own daily_checkins"
  ON public.daily_checkins FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own daily_checkins"
  ON public.daily_checkins FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Achievements policies
CREATE POLICY "Users can view own achievements"
  ON public.achievements FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own achievements"
  ON public.achievements FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Checkin Corrections policies
CREATE POLICY "Users can view own checkin_corrections"
  ON public.checkin_corrections FOR SELECT
  USING (auth.uid() = user_id);

-- =============================================================================
-- ATOMIC CHECK-IN TRANSACTION FUNCTION (RPC)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.submit_daily_checkin(
  p_challenge_id UUID,
  p_local_date DATE,
  p_result TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_challenge public.challenges%ROWTYPE;
  v_checkin public.daily_checkins%ROWTYPE;
  v_today_local DATE;
  v_units_delta INTEGER;
  v_new_remaining INTEGER;
  v_new_successful INTEGER;
  v_new_relapses INTEGER;
  v_new_status TEXT;
  v_completed_at TIMESTAMPTZ;
BEGIN
  -- 1. Authenticate caller
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required' USING ERRCODE = '28000';
  END IF;

  -- 2. Lock and verify challenge ownership
  SELECT * INTO v_challenge
  FROM public.challenges
  WHERE id = p_challenge_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Challenge not found or access denied' USING ERRCODE = 'P0002';
  END IF;

  -- 3. Verify challenge is active
  IF v_challenge.status <> 'active' THEN
    RAISE EXCEPTION 'CHALLENGE_NOT_ACTIVE: Completed or inactive challenges cannot receive check-ins' USING ERRCODE = 'P0001';
  END IF;

  -- 4. Validate local date against challenge timezone and reject future dates
  v_today_local := (now() AT TIME ZONE v_challenge.timezone)::DATE;
  IF p_local_date > v_today_local THEN
    RAISE EXCEPTION 'FUTURE_DATE_REJECTED: Cannot submit a check-in for a future date' USING ERRCODE = '22007';
  END IF;

  -- 5. Derive units_delta on server from validated result (never trust client delta)
  IF p_result = 'success' THEN
    v_units_delta := -1;
    v_new_remaining := GREATEST(0, v_challenge.remaining_units - 1);
    v_new_successful := v_challenge.successful_days + 1;
    v_new_relapses := v_challenge.relapse_count;
  ELSIF p_result = 'relapse' THEN
    v_units_delta := 1;
    v_new_remaining := v_challenge.remaining_units + 1;
    v_new_successful := v_challenge.successful_days;
    v_new_relapses := v_challenge.relapse_count + 1;
  ELSE
    RAISE EXCEPTION 'INVALID_RESULT: Result must be success or relapse' USING ERRCODE = '22023';
  END IF;

  -- 6. Insert check-in (unique constraint prevents duplicate local_date)
  INSERT INTO public.daily_checkins (
    challenge_id,
    user_id,
    local_date,
    result,
    units_delta,
    note
  )
  VALUES (
    p_challenge_id,
    v_user_id,
    p_local_date,
    p_result,
    v_units_delta,
    p_note
  )
  RETURNING * INTO v_checkin;

  -- 7. Determine completion status
  IF v_new_remaining = 0 THEN
    v_new_status := 'completed';
    v_completed_at := now();
  ELSE
    v_new_status := v_challenge.status;
    v_completed_at := v_challenge.completed_at;
  END IF;

  -- 8. Update challenge counters and remaining units atomically
  UPDATE public.challenges
  SET
    remaining_units = v_new_remaining,
    successful_days = v_new_successful,
    relapse_count = v_new_relapses,
    status = v_new_status,
    completed_at = v_completed_at,
    updated_at = now()
  WHERE id = p_challenge_id
  RETURNING * INTO v_challenge;

  -- 9. Unlock non-punitive milestone achievements if reached
  IF v_new_successful IN (7, 14, 30, 45, 66) THEN
    INSERT INTO public.achievements (user_id, challenge_id, achievement_type)
    VALUES (v_user_id, p_challenge_id, 'milestone_' || v_new_successful::TEXT)
    ON CONFLICT (challenge_id, achievement_type) DO NOTHING;
  END IF;

  IF v_new_remaining = 0 THEN
    INSERT INTO public.achievements (user_id, challenge_id, achievement_type)
    VALUES (v_user_id, p_challenge_id, 'summit_reached')
    ON CONFLICT (challenge_id, achievement_type) DO NOTHING;
  END IF;

  RETURN jsonb_build_object(
    'challenge', row_to_json(v_challenge),
    'checkin', row_to_json(v_checkin)
  );
END;
$$;
