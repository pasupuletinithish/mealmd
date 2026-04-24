import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'http://localhost:54321';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'public-anon-key';

export const supabase = createClient(supabaseUrl, supabaseKey);

export type Condition = 'T2D' | 'PCOS' | 'IBS' | 'HIGH_CHOLESTEROL';
export type CookingSkill = 'beginner' | 'intermediate' | 'advanced';

// Types for our tables
export interface HealthProfile {
  id: string;
  user_id: string;
  condition: Condition;
  age: number;
  weight_kg: number;
  dietary_restrictions: string[];
  cooking_skill: CookingSkill;
  country?: string;
}

export interface MealPlan {
  id: string;
  user_id: string;
  week_start_date: string;
  plan_json: any;
}

export interface FoodLog {
  id: string;
  user_id: string;
  logged_at: string;
  food_name: string;
  calories: number;
  carbs_g: number;
  protein_g: number;
  fat_g: number;
  notes?: string;
  photo_url?: string;
}

export interface CheckIn {
  id: string;
  user_id: string;
  submitted_at: string;
  energy_score: number;
  adherence_score: number;
  symptoms?: string;
  ai_response?: string;
}
