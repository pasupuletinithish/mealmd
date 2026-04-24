import React, { useState, useEffect } from 'react';
import { generateMealPlan } from '../lib/groq';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { requestPermission, subscribeUser } from '../lib/notifications';
import { format, startOfWeek, differenceInDays } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { generateDiagnosticReport } from '../lib/groq';

import { useNavigate } from 'react-router-dom';

type MealDetail = {
  name: string;
  calories: number;
  carbs_g: number;
  protein_g: number;
  fat_g: number;
  why: string;
};

type DayPlan = {
  day: string;
  breakfast: MealDetail;
  lunch: MealDetail;
  dinner: MealDetail;
  snack?: MealDetail;
};

export const Plan: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [planDays, setPlanDays] = useState<DayPlan[] | null>(null);
  const [condition, setCondition] = useState<string>('T2D');
  const [country, setCountry] = useState<string>('');
  const [showCountryModal, setShowCountryModal] = useState<boolean>(false);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [loggedMeals, setLoggedMeals] = useState<Set<string>>(new Set());
  const [loadingMeals, setLoadingMeals] = useState<Set<string>>(new Set());
  const [showNotificationBanner, setShowNotificationBanner] = useState(false);

  const handleEnableNotifications = async () => {
    if (!user) return;
    const granted = await requestPermission();
    if (granted) {
      await subscribeUser(user.id);
      setShowNotificationBanner(false);
    } else {
      alert("Please enable notifications in your browser settings to receive reminders.");
      setShowNotificationBanner(false);
    }
  };

  const handleAutoGenerateNextWeek = async (oldPlan: any, cond: string, cty: string) => {
    setLoading(true);
    try {
      const planJson = oldPlan.plan_json;
      
      let totalMeals = 0;
      if (planJson.days) {
        planJson.days.forEach((d: any) => {
          ['breakfast', 'lunch', 'dinner', 'snack'].forEach(m => {
            if (d[m] && d[m].name !== "") totalMeals++;
          });
        });
      }
      if (totalMeals === 0) totalMeals = 28;
      const requireMeals = Math.floor(totalMeals * 0.7);

      const oldPlanDate = new Date(oldPlan.week_start_date);
      const sevenDaysAfter = new Date(oldPlanDate);
      sevenDaysAfter.setDate(sevenDaysAfter.getDate() + 7);

      const { data: logsData } = await supabase
        .from('food_logs')
        .select('logged_at, calories, carbs_g, protein_g, fat_g, food_name')
        .eq('user_id', user!.id)
        .gte('logged_at', oldPlanDate.toISOString())
        .lt('logged_at', sevenDaysAfter.toISOString());

      let diagnosticContext = undefined;
      
      if (!planJson.diagnostic_completed && logsData && logsData.length >= requireMeals) {
         try {
           const report = await generateDiagnosticReport(logsData, cond);
           diagnosticContext = report.summary;
           if (Notification.permission === 'granted') {
               new Notification("MealMD Checkup", { body: "Your weekly diagnostic generated! Next week's plan is customized." });
           }
         } catch (e) {
           console.error("Auto diagnostic failed", e);
         }
      } else {
         if (Notification.permission === 'granted') {
             new Notification("MealMD", { body: "Your new weekly plan is ready." });
         }
      }

      await supabase.from('meal_plans').update({ plan_json: { ...planJson, diagnostic_completed: true } }).eq('id', oldPlan.id);

      const response = await generateMealPlan(cond, cty || 'United States', diagnosticContext);
      
      await supabase.from('meal_plans').insert([{
        user_id: user!.id,
        week_start_date: format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd'),
        plan_json: response
      }]);

      setPlanDays(response.days);
      setSelectedDayIdx(0);
      setLoggedMeals(new Set());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) return;
      const { data } = await supabase.from('health_profiles').select('condition, country').eq('user_id', user.id).maybeSingle();
      if (data) {
        setCondition(data.condition);
        if (data.country) {
          setCountry(data.country);
        } else {
          setShowCountryModal(true);
        }
      }
      const { data: planData } = await supabase
        .from('meal_plans')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const startOfToday = new Date();
      startOfToday.setHours(0,0,0,0);

      if (planData && planData.plan_json) {
        const planDate = new Date(planData.week_start_date);
        planDate.setHours(0,0,0,0);
        if (differenceInDays(startOfToday, planDate) >= 7) {
          handleAutoGenerateNextWeek(planData, data?.condition || 'T2D', data?.country || 'United States');
          return;
        }

        const days = planData.plan_json.days || [];
        setPlanDays(days);
        
        const { data: logsData } = await supabase
          .from('food_logs')
          .select('food_name, notes')
          .eq('user_id', user.id)
          .gte('logged_at', planDate.toISOString());

        if (logsData) {
          const logsSet = new Set<string>();
          logsData.forEach((log: any) => {
            days.forEach((day: DayPlan, dayIdx: number) => {
              ['breakfast', 'lunch', 'dinner', 'snack'].forEach(mt => {
                const meal = day[mt as keyof DayPlan] as MealDetail;
                if (meal && log.notes === `${dayIdx}-${mt}`) {
                  logsSet.add(`${dayIdx}-${mt}`);
                } else if (meal && !log.notes && meal.name === log.food_name) {
                  // Fallback for older logs
                  logsSet.add(`${dayIdx}-${mt}`);
                }
              });
            });
          });
          setLoggedMeals(logsSet);
        }
      }
    };
    fetchProfile();
  }, [user]);

  const handleGeneratePlan = async () => {
    if (!user || loading) return;
    setLoading(true);
    try {
      const response = await generateMealPlan(condition, country || 'United States');
      setPlanDays(response.days);
      
      await supabase.from('meal_plans').insert([{
        user_id: user.id,
        week_start_date: format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd'),
        plan_json: response
      }]);

      if (Notification.permission !== 'granted') {
        setShowNotificationBanner(true);
      } else {
         await subscribeUser(user.id);
         new Notification("MealMD", { body: "Your meal plan for the week is ready!" });
      }
    } catch (err) {
      console.error(err);
      alert("Failed to generate plan. Ensure API keys are set.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCountry = async () => {
    if (!user || !country.trim()) return;
    await supabase.from('health_profiles').update({ country }).eq('user_id', user.id);
    setShowCountryModal(false);
  };

  const handleLogMeal = async (meal: MealDetail, mealType: string) => {
    if (!user || !meal) return;
    const mealKey = `${selectedDayIdx}-${mealType}`;
    if (loggedMeals.has(mealKey) || loadingMeals.has(mealKey)) return;

    setLoadingMeals(prev => new Set(prev).add(mealKey));

    try {
      await supabase.from('food_logs').insert([{
        user_id: user.id,
        food_name: meal.name,
        calories: meal.calories,
        carbs_g: meal.carbs_g,
        protein_g: meal.protein_g,
        fat_g: meal.fat_g,
        notes: mealKey,
        logged_at: new Date().toISOString()
      }]);
      setLoggedMeals(prev => {
        const next = new Set(prev);
        next.add(mealKey);
        return next;
      });
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMeals(prev => {
        const next = new Set(prev);
        next.delete(mealKey);
        return next;
      });
    }
  };

  const currentDay = planDays?.[selectedDayIdx];
  const nameInitial = user?.email ? user.email.charAt(0).toUpperCase() : 'U';
  const name = user?.email ? user.email.split('@')[0] : 'User';

  return (
    <div className="flex flex-col h-[100dvh] bg-bg relative max-w-[375px] mx-auto overflow-hidden">
      <div className="bg-gradient-to-b from-[#0d1a0d] to-bg px-5 pb-5 shrink-0 pt-14">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-between items-start mb-1.5 mt-3">
          <div>
            <div className="text-[13px] text-green font-medium mb-1">Good morning 🌱</div>
            <div className="font-heading text-[26px] font-bold text-white leading-tight capitalize">{name}</div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <div 
              onClick={() => navigate('/profile')} 
              className="w-[42px] h-[42px] rounded-[14px] bg-green-glow border border-green/30 flex items-center justify-center font-heading text-[16px] font-bold text-green cursor-pointer active:scale-95 transition-transform"
            >
              {nameInitial}
            </div>
            <div className="px-2.5 py-1 rounded-[20px] text-[11px] font-semibold bg-green-glow text-green border border-green/30 tracking-wide uppercase truncate max-w-[80px]">
              {condition}
            </div>
          </div>
        </motion.div>
        <div className="text-[13px] text-muted -mt-2">Week of {format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'MMM d')} — your plan is ready</div>
      </div>

      <AnimatePresence>
        {showNotificationBanner && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="px-5 pt-3 shrink-0">
            <div className="bg-bg-2 border border-border-2 rounded-[16px] p-3 flex items-center justify-between shadow-lg">
               <div className="flex items-center gap-2">
                 <span className="text-[16px]">🔔</span>
                 <span className="text-[13px] font-semibold text-white">Enable reminders to stay on track</span>
               </div>
               <button onClick={handleEnableNotifications} className="bg-green text-black px-3 py-1.5 rounded-[12px] text-[12px] font-bold active:scale-95 transition-transform hover:bg-green-glow">Allow</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex gap-2 overflow-x-auto px-5 py-4 shrink-0 no-scrollbar">
        {planDays ? planDays.map((dp, i) => {
          const isSelected = i === selectedDayIdx;
          const shortName = dp.day.substring(0, 3);
          const num = i + 1;
          return (
            <div 
              key={i} 
              onClick={() => setSelectedDayIdx(i)}
              className={clsx(
                "flex flex-col items-center gap-0.5 p-1.5 rounded-[12px] border min-w-[44px] cursor-pointer transition-all",
                isSelected ? "bg-green border-green" : "bg-card border-border hover:border-white/20"
              )}
            >
              <div className={clsx("text-[9px] font-semibold uppercase tracking-[0.05em]", isSelected ? "text-black" : "text-muted")}>{shortName}</div>
              <div className={clsx("font-heading text-[14px] font-bold", isSelected ? "text-black" : "text-white")}>D{num}</div>
            </div>
          )
        }) : (
          <div className="text-muted text-sm px-2">No active plan</div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-24 no-scrollbar">
        <AnimatePresence mode="popLayout">
          {planDays && currentDay ? (
            <motion.div
              key={selectedDayIdx}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="space-y-3"
            >
              {['breakfast', 'lunch', 'dinner', 'snack'].map((mealType, i) => {
                const meal = currentDay[mealType as keyof DayPlan] as MealDetail;
                if (!meal) return null;
                const colors = [
                  { bg: 'bg-blue-500', name: 'Breakfast ·  7:00 AM' },
                  { bg: 'bg-green-500', name: 'Lunch · 1:00 PM' },
                  { bg: 'bg-amber-500', name: 'Dinner · 7:30 PM' },
                  { bg: 'bg-purple-500', name: 'Snack · 4:00 PM' }
                ];
                const mc = colors[i] || colors[0];
                const mealKey = `${selectedDayIdx}-${mealType}`;
                const isLogged = loggedMeals.has(mealKey);
                const isLoading = loadingMeals.has(mealKey);

                return (
                  <div key={mealType} className="bg-card border border-border rounded-[22px] p-[18px] relative overflow-hidden transition-transform">
                    <div className={clsx("absolute -right-2.5 -top-2.5 w-20 h-20 rounded-full opacity-[0.06]", mc.bg)} />
                    <div className="flex justify-between items-start mb-2">
                       <div className="text-[10px] font-bold text-muted uppercase tracking-[0.1em]">{mc.name}</div>
                    </div>
                    <div className="font-heading text-[18px] font-semibold text-white mb-2.5 leading-tight pr-8">{meal.name}</div>
                    
                    <div className="flex gap-2 flex-wrap mb-2.5">
                      <div className="py-1 px-2.5 rounded-[10px] text-[11px] font-semibold bg-blue-500/15 text-[#60a5fa]">{meal.carbs_g}g carbs</div>
                      <div className="py-1 px-2.5 rounded-[10px] text-[11px] font-semibold bg-green/10 text-green">{meal.protein_g}g protein</div>
                      <div className="py-1 px-2.5 rounded-[10px] text-[11px] font-semibold bg-amber-500/10 text-amber-500">{meal.fat_g}g fat</div>
                    </div>
                    
                    <div className="text-xs text-muted leading-snug mb-3.5">{meal.why}</div>
                    
                    <button 
                      onClick={() => handleLogMeal(meal, mealType)}
                      disabled={isLogged || isLoading}
                      className={clsx(
                        "w-full py-2.5 rounded-xl text-[13px] font-bold tracking-wide transition-all",
                        isLogged 
                          ? "bg-green/10 text-green border border-green/20 cursor-not-allowed opacity-80" 
                          : isLoading
                            ? "bg-bg-3 text-muted border border-border cursor-progress"
                            : "bg-bg-3 text-white border border-border hover:bg-bg-3/80 active:scale-[0.98]"
                      )}
                    >
                      {isLogged ? "Added to Log ✅" : isLoading ? "Logging..." : "✓ Log Meal"}
                    </button>
                  </div>
                );
              })}
            </motion.div>
          ) : (
            <div className="text-center mt-10">
              <button onClick={handleGeneratePlan} disabled={loading} className="btn-primary w-auto inline-block px-8 relative z-20">
                {loading ? 'Generating...' : 'Generate New Plan'}
              </button>
            </div>
          )}
        </AnimatePresence>
      </div>

      {planDays && (
        <div className="absolute bottom-24 right-5 w-[52px] h-[52px] bg-green rounded-[18px] flex items-center justify-center shadow-[0_8px_24px_rgba(34,197,94,0.3)] cursor-pointer active:scale-95 transition-transform z-40">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M11 4v14M4 11h14" stroke="#000" strokeWidth="2.5" strokeLinecap="round"/></svg>
        </div>
      )}

      <AnimatePresence>
        {showCountryModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center px-5">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-[#161616] w-full max-w-[320px] border border-white/10 p-6 rounded-3xl shadow-2xl">
              <div className="font-heading text-[20px] font-bold text-white mb-2">Almost ready!</div>
              <div className="text-[13px] text-muted mb-5 leading-relaxed">To generate a fully localized diet plan matching regional ingredients, please enter your country.</div>
              <input type="text" placeholder="e.g. India, Japan, US" value={country} onChange={e => setCountry(e.target.value)} className="input-field mb-4" />
              <button onClick={handleSaveCountry} disabled={!country.trim()} className="btn-primary w-full shadow-none disabled:opacity-50">Save and Continue</button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
