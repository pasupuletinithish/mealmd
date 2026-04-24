-- MealMD Supabase Database Setup Script

-- 1. Create Enums
CREATE TYPE condition_type AS ENUM ('T2D', 'PCOS', 'IBS', 'HIGH_CHOLESTEROL');
CREATE TYPE cooking_skill_type AS ENUM ('beginner', 'intermediate', 'advanced');

-- 2. Create health_profiles table
CREATE TABLE public.health_profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  condition condition_type NOT NULL,
  age INTEGER NOT NULL,
  weight_kg DECIMAL NOT NULL,
  dietary_restrictions TEXT[] DEFAULT '{}',
  cooking_skill cooking_skill_type NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_user_profile UNIQUE (user_id)
);

-- 3. Create meal_plans table
CREATE TABLE public.meal_plans (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start_date DATE NOT NULL,
  plan_json JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Create food_logs table
CREATE TABLE public.food_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  logged_at TIMESTAMPTZ DEFAULT NOW(),
  food_name TEXT NOT NULL,
  calories INTEGER DEFAULT 0,
  carbs_g DECIMAL DEFAULT 0,
  protein_g DECIMAL DEFAULT 0,
  fat_g DECIMAL DEFAULT 0,
  notes TEXT,
  photo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Create check_ins table
CREATE TABLE public.check_ins (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  energy_score INTEGER CHECK (energy_score >= 1 AND energy_score <= 5),
  adherence_score INTEGER CHECK (adherence_score >= 1 AND adherence_score <= 5),
  symptoms TEXT,
  ai_response TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TODO: RLS Policies (Placeholder)
-- ALTER TABLE public.health_profiles ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.food_logs ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.check_ins ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Users can only view/edit their own data" ON ...

-- 6. RPC Functions
CREATE OR REPLACE FUNCTION delete_user_account()
RETURNS void AS $$
BEGIN
  -- We delete from auth.users which cascades to all related tables because of ON DELETE CASCADE
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Push Notifications Table
CREATE TABLE public.push_tokens (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  token text NOT NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own tokens" ON public.push_tokens FOR ALL USING (auth.uid() = user_id);

-- 8. Alter health_profiles for preferences
ALTER TABLE public.health_profiles ADD COLUMN IF NOT EXISTS user_preferences JSONB DEFAULT '{}'::jsonb;
