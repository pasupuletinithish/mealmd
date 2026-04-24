import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { format, subDays, startOfDay, endOfDay, differenceInDays } from 'date-fns';
import { runWeeklyCheckin } from '../lib/groq';
import { ResponsiveContainer, Area, AreaChart } from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';

export const Trends: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<{ date: string; carbs: number; cals: number }[]>([]);
  const [showCheckin, setShowCheckin] = useState(false);
  const [toast, setToast] = useState('');
  const [energy, setEnergy] = useState('😐');
  const [adherence, setAdherence] = useState('✅');
  const [notes, setNotes] = useState('');

  const [avgCarbs, setAvgCarbs] = useState(0);
  const [avgCals, setAvgCals] = useState(0);
  const [aiInsight, setAiInsight] = useState<string>("Complete your first check-in to generate insights.");
  const [daysSincePlan, setDaysSincePlan] = useState<number>(0);
  const [isCheckinLoading, setIsCheckinLoading] = useState(false);
  const [condition, setCondition] = useState('T2D');

  useEffect(() => {
    fetchTrendData();
  }, [user]);

  const fetchTrendData = async () => {
    if (!user) return;
    
    const today = new Date();
    let startDate = startOfDay(subDays(today, 6));

    const { data: profile } = await supabase.from('health_profiles').select('condition').eq('user_id', user.id).maybeSingle();
    if (profile) setCondition(profile.condition);

    const { data: planData } = await supabase.from('meal_plans').select('created_at, week_start_date').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (planData?.created_at) {
      setDaysSincePlan(differenceInDays(new Date(), new Date(planData.created_at)));
      if (planData.week_start_date) {
        startDate = startOfDay(new Date(planData.week_start_date));
      }
    }

    const { data: checkinData } = await supabase.from('check_ins').select('ai_response').eq('user_id', user.id).order('submitted_at', { ascending: false }).limit(1).maybeSingle();
    if (checkinData?.ai_response) {
      setAiInsight(checkinData.ai_response);
    }

    const sevenDaysAfter = new Date(startDate);
    sevenDaysAfter.setDate(startDate.getDate() + 6);

    const { data: logsData } = await supabase
      .from('food_logs')
      .select('logged_at, calories, carbs_g')
      .eq('user_id', user.id)
      .gte('logged_at', startDate.toISOString())
      .lte('logged_at', endOfDay(sevenDaysAfter).toISOString());

    const dailyData: Record<string, { carbs: number; cals: number }> = {};
    
    for (let i = 0; i <= 6; i++) {
      const iterDate = new Date(startDate);
      iterDate.setDate(startDate.getDate() + i);
      const dateStr = format(iterDate, 'MMM d');
      dailyData[dateStr] = { carbs: 0, cals: 0 };
    }

    let totalCarbs = 0;
    let totalCals = 0;

    if (logsData && logsData.length > 0) {
      logsData.forEach(log => {
        const dateStr = format(new Date(log.logged_at), 'MMM d');
        if (dailyData[dateStr]) {
          dailyData[dateStr].carbs += (log.carbs_g || 0);
          dailyData[dateStr].cals += (log.calories || 0);
          totalCarbs += (log.carbs_g || 0);
          totalCals += (log.calories || 0);
        }
      });
      // Just a naive distinct days with logs for averages
      const distinctDays = new Set(logsData.map(l => format(new Date(l.logged_at), 'MMM d'))).size;
      setAvgCarbs(Math.round(totalCarbs / (distinctDays || 1)));
      setAvgCals(Math.round(totalCals / (distinctDays || 1)));
    } else {
       setAvgCarbs(0);
       setAvgCals(0);
    }

    const chartData = Object.entries(dailyData).map(([date, values]) => ({
      date,
      carbs: Math.round(values.carbs),
      cals: values.cals
    }));



    setData(chartData);
  };

  const handleCheckinComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsCheckinLoading(true);
    try {
      const response = await runWeeklyCheckin({
        condition,
        energy,
        adherence,
        notes,
        avgCarbs,
        avgCals
      });
      setAiInsight(response);
      await supabase.from('check_ins').insert([{
        user_id: user.id,
        energy_score: energy === '⚡' ? 5 : energy === '😊' ? 4 : energy === '😐' ? 3 : energy === '😔' ? 2 : 1,
        adherence_score: adherence === '🏆' ? 5 : adherence === '✅' ? 4 : adherence === '🆗' ? 3 : adherence === '😬' ? 2 : 1,
        symptoms: notes,
        ai_response: response,
        submitted_at: new Date().toISOString()
      }]);
      setToast("Check-in submitted! AI generated your insight.");
      setTimeout(() => setToast(''), 3000);
      setShowCheckin(false);
    } catch (err) {
      console.error(err);
      setToast("Failed to process check-in.");
    } finally {
      setIsCheckinLoading(false);
    }
  };

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  return (
    <div className="flex flex-col h-[100dvh] bg-bg relative max-w-[375px] mx-auto overflow-hidden">
      <div className="shrink-0 pt-14">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="px-5 pt-3 mb-4">
          <div className="text-[11px] font-medium text-muted uppercase tracking-[0.08em] mb-1">Current Week</div>
          <div className="font-heading text-[22px] font-bold text-white leading-tight">Your Progress</div>
        </motion.div>
      </div>

      <motion.div variants={container} initial="hidden" animate="show" className="flex-1 overflow-y-auto px-5 pb-24 no-scrollbar">
        
        <motion.div variants={item} className="grid grid-cols-2 gap-2.5 mb-3.5">
          <div className="bg-card border border-border rounded-2xl p-3.5">
            <div className="font-heading text-[24px] font-bold text-[#60a5fa] leading-none">{avgCarbs}g</div>
            <div className="text-[11px] text-muted mt-1.5 leading-tight">Avg daily carbs</div>
            <div className="h-[3px] bg-bg-3 rounded-full mt-2.5 overflow-hidden">
              <div className="h-full bg-[#3b82f6] rounded-full" style={{ width: `${Math.min(avgCarbs/150*100, 100)}%` }}></div>
            </div>
          </div>
          <div className="bg-card border border-border rounded-2xl p-3.5">
            <div className="font-heading text-[24px] font-bold text-[#22c55e] leading-none">{avgCals.toLocaleString()}</div>
            <div className="text-[11px] text-muted mt-1.5 leading-tight">Avg daily kcal</div>
            <div className="h-[3px] bg-bg-3 rounded-full mt-2.5 overflow-hidden">
              <div className="h-full bg-[#22c55e] rounded-full" style={{ width: `${Math.min(avgCals/2000*100, 100)}%` }}></div>
            </div>
          </div>
        </motion.div>

        <motion.div variants={item} className="bg-card border border-border rounded-[22px] p-[18px] mb-3.5">
          <div className="flex justify-between items-start mb-4">
            <div>
              <div className="text-[14px] font-semibold text-white leading-tight mb-0.5">Carb intake</div>
              <div className="text-[12px] text-muted">7-day trend</div>
            </div>
            <div className="text-right">
              <div className="font-heading text-[22px] font-bold text-white leading-none">{avgCarbs}<span className="text-[14px] text-muted font-sans font-normal ml-0.5">g</span></div>
              <div className="text-[12px] font-semibold text-green mt-1">↓ 12% vs last week</div>
            </div>
          </div>
          <div className="h-[80px] w-full" style={{ minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="carbs" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#cg)" activeDot={{r: 4, strokeWidth: 0, fill: '#3b82f6'}} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div variants={item} className="bg-card border border-border rounded-[22px] p-[18px] mb-3.5">
          <div className="flex justify-between items-start mb-4">
            <div>
              <div className="text-[14px] font-semibold text-white leading-tight mb-0.5">Calorie intake</div>
              <div className="text-[12px] text-muted">7-day trend</div>
            </div>
            <div className="text-right">
              <div className="font-heading text-[22px] font-bold text-white leading-none">{avgCals.toLocaleString()}<span className="text-[12px] text-muted font-sans font-normal ml-1">kcal</span></div>
              <div className="text-[12px] font-semibold text-green mt-1">↓ 8% vs last week</div>
            </div>
          </div>
          <div className="h-[80px] w-full" style={{ minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3}/>
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="cals" stroke="#22c55e" strokeWidth={2} fillOpacity={1} fill="url(#gg)" activeDot={{r: 4, strokeWidth: 0, fill: '#22c55e'}} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div variants={item} className="bg-gradient-to-br from-[#0d1a0d] to-[#111] border border-green/20 rounded-[22px] p-[18px]">
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-9 h-9 bg-green-glow rounded-xl flex items-center justify-center text-[18px]">🤖</div>
            <div>
              <div className="text-[14px] font-semibold text-white">AI Weekly Insight</div>
              <div className="text-[12px] text-muted">Generated after Sunday check-in</div>
            </div>
          </div>
          <div className="text-[13px] text-muted leading-[1.6] border-t border-border pt-2.5 mt-2.5">
            {aiInsight}
            <div className="mt-3">
              {daysSincePlan >= 7 ? (
                <div className="text-green font-semibold cursor-pointer w-fit transition-all active:scale-95" onClick={() => setShowCheckin(true)}>
                  Complete this week's check-in →
                </div>
              ) : (
                <div className="text-muted/50 font-semibold cursor-not-allowed w-fit">
                  Check-in unlocks in {7 - daysSincePlan} day{7 - daysSincePlan !== 1 ? 's' : ''}
                </div>
              )}
            </div>
          </div>
        </motion.div>

      </motion.div>

      {/* Check-in Sheet Overlay */}
      <AnimatePresence>
        {showCheckin && (
          <div className="fixed inset-0 z-[100] flex flex-col justify-end w-full max-w-[375px] mx-auto left-0 right-0">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-[-100dvh] bg-black/75 backdrop-blur-sm cursor-pointer"
              onClick={() => setShowCheckin(false)}
            />
            <motion.div 
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ damping: 25, stiffness: 300, type: "spring" }}
              className="bg-bg-2 w-full rounded-t-[28px] p-6 pb-8 relative z-10"
            >
              <div className="w-9 h-1 bg-border-2 rounded-full mx-auto mb-5" />
              <div className="font-heading text-[22px] font-bold text-white mb-1">Weekly Check-in</div>
              <div className="text-[13px] text-muted mb-5">Takes 60 seconds · AI adjusts next week's plan</div>

              <form onSubmit={handleCheckinComplete} className="flex flex-col gap-4">
                 <div className="mb-2">
                    <label className="block text-[13px] font-medium text-white mb-2.5">How's your energy been this week?</label>
                    <div className="flex gap-2">
                      {['😫', '😔', '😐', '😊', '⚡'].map(em => (
                        <div key={em} onClick={() => setEnergy(em)} className={`flex-1 py-2.5 text-center text-[18px] cursor-pointer rounded-xl border transition-all ${energy === em ? 'border-green bg-green-glow' : 'border-border bg-bg-3'}`}>
                          {em}
                        </div>
                      ))}
                    </div>
                 </div>
                 <div className="mb-2">
                    <label className="block text-[13px] font-medium text-white mb-2.5">How well did you stick to your meal plan?</label>
                    <div className="flex gap-2">
                      {['❌', '😬', '🆗', '✅', '🏆'].map(em => (
                        <div key={em} onClick={() => setAdherence(em)} className={`flex-1 py-2.5 text-center text-[18px] cursor-pointer rounded-xl border transition-all ${adherence === em ? 'border-green bg-green-glow' : 'border-border bg-bg-3'}`}>
                          {em}
                        </div>
                      ))}
                    </div>
                 </div>
                 <div>
                    <label className="block text-[13px] font-medium text-white mb-2.5">Any new symptoms or concerns?</label>
                    <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field mt-1" placeholder="e.g. felt bloated after lunch..." />
                 </div>
                 <button type="submit" disabled={isCheckinLoading} className="btn-primary mt-2 w-full disabled:opacity-50">
                    {isCheckinLoading ? "Processing check-in..." : "Submit & Update My Plan"}
                 </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: -20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -20, x: "-50%" }}
            className="fixed top-12 left-1/2 bg-card border border-border text-white px-5 py-3 rounded-[14px] text-sm font-semibold shadow-xl z-[200] whitespace-nowrap"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
