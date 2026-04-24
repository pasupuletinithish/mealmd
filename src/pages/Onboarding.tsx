import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { Condition, CookingSkill } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';

const DIETARY_OPTIONS = [
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'gluten-free', label: 'Gluten-free' },
  { id: 'dairy-free', label: 'Dairy-free' },
  { id: 'nut-allergy', label: 'Nut allergy' },
  { id: 'halal', label: 'Halal' },
  { id: 'low-sodium', label: 'Low sodium' }
];

export const Onboarding: React.FC = () => {
  const [step, setStep] = useState(1);
  const [condition, setCondition] = useState<Condition | null>(null);
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState(''); 
  const [country, setCountry] = useState('');
  const [goal, setGoal] = useState('manage');
  const [dietary, setDietary] = useState<string[]>([]);
  const [cooking, setCooking] = useState<CookingSkill | null>(null);
  const [loading, setLoading] = useState(false);
  
  const { user, setHasProfile } = useAuth();
  const navigate = useNavigate();

  const handleNext = () => setStep(prev => prev + 1);
  const handleBack = () => {
    if (step > 1) setStep(prev => prev - 1);
  };

  const handleComplete = async () => {
    if (!user || !condition || !age || !weight || !cooking) return;
    setLoading(true);

    const { error } = await supabase.from('health_profiles').insert([{
      user_id: user.id,
      condition,
      age: parseInt(age),
      weight_kg: parseFloat(weight),
      dietary_restrictions: dietary,
      cooking_skill: cooking,
      country
    }]);

    if (!error) {
      setHasProfile(true);
      navigate('/plan');
    } else {
      console.error(error);
    }
    setLoading(false);
  };

  const toggleDietary = (id: string) => {
    setDietary(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-bg w-full max-w-[375px] mx-auto overflow-hidden relative">
      <div className="pt-[60px] px-5">
        <div className="flex gap-[6px] justify-center mb-7">
          {[1, 2, 3, 4].map(s => (
            <div 
              key={s} 
              className={clsx(
                "h-1.5 rounded-full transition-all duration-300", 
                s === step ? "w-5 bg-green" : s < step ? "w-1.5 bg-green-dim" : "w-1.5 bg-bg-3"
              )} 
            />
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-[100px] no-scrollbar">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="w-full"
          >
            {step === 1 && (
              <div>
                <div className="section-title mb-1.5">What's your condition?</div>
                <div className="text-sm text-muted mb-5">Select your primary health condition</div>
                
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'T2D', label: 'Type 2 Diabetes', sub: 'T2D management', icon: '🩸', bg: 'bg-blue-500/10' },
                    { id: 'PCOS', label: 'PCOS', sub: 'Hormonal balance', icon: '🌸', bg: 'bg-pink-500/10' },
                    { id: 'IBS', label: 'IBS', sub: 'Gut health', icon: '🫁', bg: 'bg-amber-500/10' },
                    { id: 'HIGH_CHOLESTEROL', label: 'High Cholesterol', sub: 'Heart health', icon: '❤️', bg: 'bg-red-500/10' }
                  ].map(c => (
                    <div 
                      key={c.id}
                      onClick={() => setCondition(c.id as Condition)}
                      className={clsx(
                        "bg-card border rounded-[18px] p-4 text-center cursor-pointer transition-all",
                        condition === c.id ? "border-green bg-green-glow" : "border-border hover:border-white/20"
                      )}
                    >
                      <div className={clsx("w-11 h-11 rounded-xl mx-auto mb-2.5 flex items-center justify-center text-[22px]", c.bg)}>{c.icon}</div>
                      <div className="text-[13px] font-semibold text-white leading-snug">{c.label}</div>
                      <div className="text-[11px] text-muted mt-[3px]">{c.sub}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <div className="section-title mb-1.5">Your stats</div>
                <div className="text-sm text-muted mb-5">Help us personalise your plan</div>
                
                <div className="flex flex-col gap-3.5">
                  <div>
                    <label className="input-label">Age</label>
                    <input type="number" placeholder="28" value={age} onChange={e => setAge(e.target.value)} className="input-field" />
                  </div>
                  <div className="flex gap-2.5">
                    <div className="flex-1 flex flex-col">
                      <label className="input-label">Weight</label>
                      <input type="number" placeholder="68" value={weight} onChange={e => setWeight(e.target.value)} className="input-field" />
                      <div className="text-xs text-muted mt-1 text-right">kg</div>
                    </div>
                    <div className="flex-1 flex flex-col">
                      <label className="input-label">Height</label>
                      <input type="number" placeholder="170" value={height} onChange={e => setHeight(e.target.value)} className="input-field" />
                      <div className="text-xs text-muted mt-1 text-right">cm</div>
                    </div>
                  </div>
                  <div>
                    <label className="input-label">Country</label>
                    <input type="text" placeholder="e.g. India, US, Japan" value={country} onChange={e => setCountry(e.target.value)} className="input-field mt-1" />
                  </div>
                  <div>
                    <label className="input-label">Goal</label>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      {[
                        { id: 'manage', label: 'Manage condition' },
                        { id: 'lose', label: 'Lose weight' },
                        { id: 'energy', label: 'Build energy' }
                      ].map(g => (
                        <div 
                          key={g.id}
                          onClick={() => setGoal(g.id)}
                          className={clsx(
                            "py-2 px-3.5 rounded-full border bg-card text-[13px] font-medium cursor-pointer transition-all whitespace-nowrap",
                            goal === g.id ? "border-green bg-green-glow text-green" : "border-border-2 text-white"
                          )}
                        >
                          {g.label}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <div className="section-title mb-1.5">Dietary restrictions</div>
                <div className="text-sm text-muted mb-5">Select all that apply</div>
                
                <div className="flex flex-wrap gap-2">
                  {DIETARY_OPTIONS.map(opt => {
                    const isSelected = dietary.includes(opt.id);
                    return (
                      <div 
                        key={opt.id}
                        onClick={() => toggleDietary(opt.id)}
                        className={clsx(
                          "py-2 px-3.5 rounded-full border bg-card text-[13px] font-medium cursor-pointer transition-all whitespace-nowrap",
                          isSelected ? "border-green bg-green-glow text-green" : "border-border-2 text-white"
                        )}
                      >
                        {opt.label}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {step === 4 && (
              <div>
                <div className="section-title mb-1.5">Cooking skill</div>
                <div className="text-sm text-muted mb-5">How comfortable are you in the kitchen?</div>
                
                <div className="flex gap-2.5">
                  {[
                    { id: 'beginner', label: 'Beginner', sub: 'Simple recipes', icon: '🥄' },
                    { id: 'intermediate', label: 'Intermediate', sub: '30-min meals', icon: '🍳' },
                    { id: 'advanced', label: 'Advanced', sub: 'Complex dishes', icon: '👨‍🍳' },
                  ].map(s => (
                    <div 
                      key={s.id}
                      onClick={() => setCooking(s.id as CookingSkill)}
                      className={clsx(
                        "flex-1 bg-card border rounded-[18px] p-4 text-center cursor-pointer transition-all",
                        cooking === s.id ? "border-green bg-green-glow" : "border-border hover:border-white/20"
                      )}
                    >
                      <div className="text-[28px] mb-2">{s.icon}</div>
                      <div className="text-[13px] font-semibold text-white">{s.label}</div>
                      <div className="text-[11px] text-muted mt-0.5">{s.sub}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <motion.div 
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        className="absolute bottom-6 left-5 right-5 flex items-center gap-2.5 z-50"
      >
        <AnimatePresence>
          {step > 1 && (
            <motion.button
              initial={{ opacity: 0, width: 0, overflow: 'hidden' }}
              animate={{ opacity: 1, width: 52 }}
              exit={{ opacity: 0, width: 0, overflow: 'hidden' }}
              transition={{ duration: 0.2 }}
              onClick={handleBack}
              className="btn-ghost flex-shrink-0 flex items-center justify-center bg-[#161616]/90 backdrop-blur-md border border-white/10 shadow-xl whitespace-nowrap"
              style={{ height: '52px', padding: 0 }}
            >
              ←
            </motion.button>
          )}
        </AnimatePresence>

        <button
          onClick={step === 4 ? handleComplete : handleNext}
          disabled={(step === 1 && !condition) || (step === 2 && (!age || !weight || !height || !country.trim())) || (step === 4 && !cooking) || loading}
          className="btn-primary flex-1 h-[52px] shadow-[0_10px_40px_rgba(34,197,94,0.25)] hover:shadow-[0_15px_50px_rgba(34,197,94,0.4)] active:scale-[0.98] transition-all bg-green text-black disabled:opacity-50"
        >
          {loading ? 'Saving...' : step === 4 ? 'Get my plan →' : 'Continue'}
        </button>
      </motion.div>
    </div>
  );
};
