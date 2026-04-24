import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { subDays, endOfDay, startOfDay } from 'date-fns';
import { generateDiagnosticReport } from '../lib/groq';
import { motion, AnimatePresence } from 'framer-motion';

interface DiagnosticReport {
  score: number;
  strengths: string[];
  improvements: string[];
  summary: string;
}

export const Diagnostic: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [report, setReport] = useState<DiagnosticReport | null>(null);
  const [condition, setCondition] = useState('T2D');

  useEffect(() => {
    if (user) fetchProfile();
  }, [user]);

  const fetchProfile = async () => {
    if (!user) return;
    const { data: profile } = await supabase.from('health_profiles').select('condition').eq('user_id', user.id).maybeSingle();
    if (profile) setCondition(profile.condition);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleGenerateReport = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      const { data: planData } = await supabase
        .from('meal_plans')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!planData || !planData.plan_json) {
        showToast("No active meal plan found.");
        setLoading(false);
        return;
      }

      const planJson = planData.plan_json;
      if (planJson.diagnostic_completed) {
        showToast("You have already generated a diagnostic report this week. Please wait until your next plan starts.");
        setLoading(false);
        return;
      }

      // Count total meals planned
      let totalMeals = 0;
      if (planJson.days) {
        planJson.days.forEach((d: any) => {
          ['breakfast', 'lunch', 'dinner', 'snack'].forEach(m => {
            if (d[m] && d[m].name !== "") totalMeals++;
          });
        });
      }
      // Fail safe assumption
      if (totalMeals === 0) totalMeals = 28;

      const requireMeals = Math.floor(totalMeals * 0.7);

      const today = new Date();
      const sevenDaysAgo = startOfDay(subDays(today, 6));

      // Fetch logs from the last 7 days
      const { data: logsData } = await supabase
        .from('food_logs')
        .select('logged_at, calories, carbs_g, protein_g, fat_g, food_name')
        .eq('user_id', user.id)
        .gte('logged_at', sevenDaysAgo.toISOString())
        .lte('logged_at', endOfDay(today).toISOString());

      if (!logsData || logsData.length < requireMeals) {
        showToast(`You need at least 70% completion (${requireMeals} meals logged) to generate a report. You currently have ${logsData?.length || 0}.`);
        setLoading(false);
        return;
      }

      // Generate report using AI
      const result = await generateDiagnosticReport(logsData, condition);
      setReport(result);
      
      // Update plan to prevent running again this week
      const updatedPlan = { ...planJson, diagnostic_completed: true, diagnostic_summary: result.summary };
      await supabase.from('meal_plans').update({ plan_json: updatedPlan }).eq('id', planData.id);

      showToast("Report generated successfully!");

    } catch (err) {
      console.error(err);
      showToast("Failed to generate diagnostic report. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  return (
    <div className="flex flex-col h-[100dvh] bg-bg relative max-w-[375px] mx-auto overflow-hidden">
      <div className="shrink-0 pt-14">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="px-5 pt-3 mb-4">
          <div className="text-[11px] font-medium text-muted uppercase tracking-[0.08em] mb-1">Weekly Analysis</div>
          <div className="font-heading text-[22px] font-bold text-white leading-tight">Diagnostic Report</div>
        </motion.div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-24 no-scrollbar">
        {!report && (
          <div className="flex flex-col items-center justify-center h-full pt-10 text-center">
            <div className="w-16 h-16 bg-bg-2 rounded-full flex items-center justify-center text-3xl mb-4">🩺</div>
            <h3 className="text-lg font-bold text-white mb-2">Check Your Progress</h3>
            <p className="text-sm text-muted mb-6 px-4">
              Generate an AI-powered diagnostic report analyzing your eating habits over the last 7 days.
              You must have logged at least 9 meals.
            </p>
            <button 
              onClick={handleGenerateReport}
              disabled={loading}
              className="btn-primary w-full max-w-[250px] disabled:opacity-50"
            >
              {loading ? "Analyzing..." : "Generate AI Report"}
            </button>
          </div>
        )}

        {report && (
          <motion.div variants={container} initial="hidden" animate="show" className="flex flex-col gap-4">
            <motion.div variants={item} className="bg-card border border-border rounded-2xl p-5 text-center">
              <div className="text-[13px] font-medium text-muted mb-2">Overall Health Score</div>
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center bg-bg-2 rounded-full border-[3px] border-green">
                <span className="text-3xl font-heading font-bold text-white">{report.score}</span>
              </div>
              <p className="text-[13px] text-muted mt-4">{report.summary}</p>
            </motion.div>

            <motion.div variants={item} className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 bg-green/20 text-green rounded-full flex items-center justify-center text-sm">✅</div>
                <h4 className="text-[15px] font-semibold text-white">Your Strengths</h4>
              </div>
              <ul className="space-y-2">
                {report.strengths.map((s, i) => (
                  <li key={i} className="text-[13px] text-muted flex gap-2">
                    <span className="text-green">•</span> {s}
                  </li>
                ))}
              </ul>
            </motion.div>

            <motion.div variants={item} className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 bg-orange-500/20 text-orange-500 rounded-full flex items-center justify-center text-sm">⚠️</div>
                <h4 className="text-[15px] font-semibold text-white">Areas to Improve</h4>
              </div>
              <ul className="space-y-2">
                {report.improvements.map((imp, i) => (
                  <li key={i} className="text-[13px] text-muted flex gap-2">
                    <span className="text-orange-500">•</span> {imp}
                  </li>
                ))}
              </ul>
            </motion.div>
            
            <motion.button 
              variants={item}
              onClick={handleGenerateReport}
              disabled={loading}
              className="btn-secondary w-full mt-2"
            >
              {loading ? "Re-analyzing..." : "Generate New Report"}
            </motion.button>
          </motion.div>
        )}
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: -20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -20, x: "-50%" }}
            className="fixed top-12 left-1/2 bg-card border border-border text-white px-5 py-3 rounded-[14px] text-[13px] font-semibold shadow-xl z-[200] whitespace-nowrap"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
