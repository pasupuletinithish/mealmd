import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import type { FoodLog } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';

const MACRO_TARGETS: Record<string, { carbs: number, protein: number, fat: number }> = {
  'T2D': { carbs: 150, protein: 120, fat: 60 },
  'PCOS': { carbs: 130, protein: 110, fat: 55 },
  'IBS': { carbs: 200, protein: 90, fat: 50 },
  'HIGH_CHOLESTEROL': { carbs: 250, protein: 100, fat: 45 }
};

const MacroCircle = ({ val, total, label, color, size, strokeWidth }: any) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const percent = Math.min(val / total, 1);
  const offset = circumference - percent * circumference;
  
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          <circle cx={size/2} cy={size/2} r={radius} stroke="#1e1e1e" strokeWidth={strokeWidth} fill="none" />
          <motion.circle 
            cx={size/2} cy={size/2} r={radius} stroke={color} strokeWidth={strokeWidth} fill="none" 
            strokeLinecap="round"
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1, ease: 'easeOut' }}
            strokeDasharray={circumference}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center -mt-2">
          <div className="font-heading font-bold text-white text-[14px] leading-none">{Math.round(val)}g</div>
          <div className="text-muted text-[10px] leading-none mt-1">/ {total}g</div>
        </div>
      </div>
      <div className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color }}>{label}</div>
    </div>
  );
};

// Simple helper to assign an emoji based on food name
const getEmoji = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes('oat') || n.includes('cereal') || n.includes('porridge')) return { e: '🌾', bg: 'rgba(245,158,11,0.1)' };
  if (n.includes('coffee') || n.includes('tea') || n.includes('drink') || n.includes('water')) return { e: '☕', bg: 'rgba(59,130,246,0.1)' };
  if (n.includes('salmon') || n.includes('fish')) return { e: '🐟', bg: 'rgba(239,68,68,0.1)' };
  if (n.includes('chicken') || n.includes('beef') || n.includes('meat')) return { e: '🍖', bg: 'rgba(239,68,68,0.1)' };
  if (n.includes('fruit') || n.includes('apple') || n.includes('banana')) return { e: '🍎', bg: 'rgba(34,197,94,0.1)' };
  return { e: '🥗', bg: 'rgba(34,197,94,0.1)' };
};

export const Log: React.FC = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [condition, setCondition] = useState('T2D');
  const [showAddModal, setShowAddModal] = useState(false);
  const [toast, setToast] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [cals, setCals] = useState('');
  const [carbs, setCarbs] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');

  const [conditionFlag, setConditionFlag] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [isVisionLoading, setIsVisionLoading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    
    const { data: profile } = await supabase.from('health_profiles').select('condition').eq('user_id', user.id).maybeSingle();
    if (profile) setCondition(profile.condition);

    const startOfToday = new Date();
    startOfToday.setHours(0,0,0,0);
    
    const { data: logsData } = await supabase
      .from('food_logs')
      .select('*')
      .eq('user_id', user.id)
      .gte('logged_at', startOfToday.toISOString())
      .order('logged_at', { ascending: false });

    if (logsData) {
      setLogs(logsData as FoodLog[]);
    }
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const insertData: any = {
      user_id: user.id,
      food_name: name,
      calories: parseInt(cals || '0'),
      carbs_g: parseFloat(carbs || '0'),
      protein_g: parseFloat(protein || '0'),
      fat_g: parseFloat(fat || '0')
    };

    if (photoBase64) {
      insertData.photo_url = photoBase64;
    }

    const { data, error } = await supabase.from('food_logs').insert([insertData]).select();

    if (!error && data) {
      setLogs(prev => [data[0] as FoodLog, ...prev]);
      setShowAddModal(false);
      setName(''); setCals(''); setCarbs(''); setProtein(''); setFat('');
      setConditionFlag(''); setPhotoBase64(null);
    }
  };

  const openCamera = () => {
    fileInputRef.current?.click();
  };

  const handleFileCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsVisionLoading(true);

    const img = new Image();
    img.onload = async () => {
      // Downscale image to max 800px width/height to avoid 400 Payload Too Large
      const canvas = document.createElement('canvas');
      let { width, height } = img;
      const maxSize = 800;
      if (width > height && width > maxSize) {
        height *= maxSize / width;
        width = maxSize;
      } else if (height > maxSize) {
        width *= maxSize / height;
        height = maxSize;
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      
      const base64String = canvas.toDataURL('image/jpeg', 0.8);
      setPhotoBase64(base64String);

      try {
        const prompt = `Analyse this food image. Return ONLY a valid JSON object with no markdown:\n{\n  "food_name": "detected food name",\n  "calories": 0,\n  "carbs_g": 0,\n  "protein_g": 0,\n  "fat_g": 0,\n  "condition_flag": "any concern for ${condition} patients or empty string"\n}\nEstimate realistic nutritional values for one standard serving portion.`;

        // Clean the base64 string for Gemini (remove data:image/jpeg;base64, prefix)
        const pureBase64 = base64String.split(',')[1];
        if (!pureBase64) throw new Error("Invalid image format");

        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${import.meta.env.VITE_GEMINI_API_KEY}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: "image/jpeg",
                    data: pureBase64
                  }
                }
              ]
            }],
            generationConfig: {
              responseMimeType: "application/json"
            }
          })
        });

        const data = await res.json();
        if (data.error) {
           console.error("Gemini Vision API Error:", JSON.stringify(data.error));
           throw new Error(typeof data.error === 'string' ? data.error : data.error?.message || JSON.stringify(data.error));
        }

        const rawJson = data.candidates[0].content.parts[0].text.trim().replace(/```json\n|\n```|```/g, '');
        const parsed = JSON.parse(rawJson);

        setName(parsed.food_name);
        setCals(String(parsed.calories));
        setCarbs(String(parsed.carbs_g));
        setProtein(String(parsed.protein_g));
        setFat(String(parsed.fat_g));
        setConditionFlag(parsed.condition_flag || '');
        
        setShowAddModal(true);
      } catch (err: any) {
        console.error("Vision API Error details:", err);
        showToast(err.message || "Failed to process photo.");
        setShowAddModal(true);
      } finally {
        setIsVisionLoading(false);
      }
    };
    img.src = URL.createObjectURL(file);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const totals = useMemo(() => {
    return logs.reduce((acc, log) => {
      acc.cals += log.calories || 0;
      acc.carbs += log.carbs_g || 0;
      acc.protein += log.protein_g || 0;
      acc.fat += log.fat_g || 0;
      return acc;
    }, { cals: 0, carbs: 0, protein: 0, fat: 0 });
  }, [logs]);

  const targetCarbs = MACRO_TARGETS[condition]?.carbs || 200;
  const targetProtein = MACRO_TARGETS[condition]?.protein || 120;
  const targetFat = MACRO_TARGETS[condition]?.fat || 65;

  return (
    <div className="flex flex-col h-[100dvh] bg-bg relative max-w-[375px] mx-auto overflow-hidden">
      <input type="file" accept="image/*" capture="environment" className="hidden" ref={fileInputRef} onChange={handleFileCapture} />

      <div className="shrink-0 pt-14">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="px-5 pt-3">
          <div className="flex justify-between items-center">
            <div>
              <div className="text-[11px] font-medium text-muted uppercase tracking-[0.08em] mb-1">Today</div>
              <div className="font-heading text-[22px] font-bold text-white leading-tight">Food Log</div>
            </div>
            <div className="w-10 h-10 bg-bg-3 rounded-[14px] border border-border-2 flex items-center justify-center cursor-pointer active:scale-95 transition-transform" onClick={openCamera}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" stroke="#888" strokeWidth="1.5"/><circle cx="12" cy="13" r="4" stroke="#888" strokeWidth="1.5"/></svg>
            </div>
          </div>
        </motion.div>
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex justify-around px-5 py-4 shrink-0">
        <MacroCircle val={totals.carbs} total={targetCarbs} label="Carbs" color="#3b82f6" size={72} strokeWidth={6} />
        <MacroCircle val={totals.protein} total={targetProtein} label="Protein" color="#22c55e" size={72} strokeWidth={6} />
        <MacroCircle val={totals.fat} total={targetFat} label="Fat" color="#f59e0b" size={72} strokeWidth={6} />
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="px-5 flex justify-between items-center mb-2.5 shrink-0">
        <div className="text-[13px] font-semibold text-white">Today's meals</div>
        <div className="font-heading text-[18px] font-bold text-white">{totals.cals} <span className="text-[12px] text-muted font-sans font-normal">kcal</span></div>
      </motion.div>

      <div className="flex-1 overflow-y-auto px-5 pb-4 no-scrollbar space-y-2">
        {logs.length === 0 ? (
          <div className="text-center py-10 bg-bg-2 border border-border border-dashed rounded-[22px]">
            <div className="text-[28px] mb-2">🥗</div>
            <div className="text-sm text-white font-medium mb-1">Your log is empty</div>
            <div className="text-xs text-muted">Tap the button to add a meal</div>
          </div>
        ) : (
          <AnimatePresence>
            {logs.map(log => {
              const { e, bg } = getEmoji(log.food_name);
              return (
                <motion.div 
                  key={log.id} 
                  initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-3 p-3.5 bg-card border border-border rounded-2xl"
                >
                  <div className="w-10 h-10 rounded-[13px] flex items-center justify-center text-[20px] shrink-0" style={{ background: bg }}>{e}</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] font-semibold text-white truncate">{log.food_name}</div>
                    <div className="text-[11px] text-muted mt-0.5">{format(new Date(log.logged_at!), 'h:mm a')}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-heading text-[15px] font-bold text-white">{log.calories} <span className="text-[10px] text-muted font-normal font-sans">kcal</span></div>
                    <div className="text-[11px] text-muted mt-0.5">{log.carbs_g}g C · {log.protein_g}g P</div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      <div className="px-5 pb-[100px] pt-2 shrink-0">
        <div 
          onClick={() => {
            setName(''); setCals(''); setCarbs(''); setProtein(''); setFat('');
            setConditionFlag(''); setPhotoBase64(null);
            setShowAddModal(true);
          }}
          className="w-full py-3.5 bg-green rounded-2xl flex items-center justify-center gap-2 cursor-pointer text-[14px] font-bold text-black tracking-[0.02em] active:scale-[0.98] transition-transform"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 3v12M3 9h12" stroke="#000" strokeWidth="2" strokeLinecap="round"/></svg>
          Add Food
        </div>
      </div>

      <AnimatePresence>
        {isVisionLoading && (
          <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center w-full max-w-[375px] mx-auto bg-black/80 backdrop-blur-md">
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center">
              <svg className="animate-spin h-10 w-10 text-green mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              <div className="font-heading text-xl font-bold text-white">Analysing your food...</div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex flex-col justify-end w-full max-w-[375px] mx-auto left-0 right-0">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-[-100dvh] bg-black/60 backdrop-blur-sm"
              onClick={() => setShowAddModal(false)}
            />
            <motion.div 
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ damping: 25, stiffness: 300, type: "spring" }}
              className="bg-bg-2 w-full rounded-t-[32px] p-6 pb-12 relative z-10 border-t border-border"
            >
              <div className="w-9 h-1 bg-border-2 rounded-full mx-auto mb-5" />
              <div className="flex justify-between items-center mb-6">
                <div className="font-heading text-[22px] font-bold text-white">Add Food</div>
                <div onClick={() => setShowAddModal(false)} className="w-[30px] h-[30px] rounded-full bg-bg-3 flex items-center justify-center cursor-pointer text-muted hover:text-white transition-colors"><svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M1 1L11 11M11 1L1 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></div>
              </div>

               <div className="btn-ghost flex items-center justify-center gap-2 w-full mb-6 py-3.5 border border-dashed border-border-2 hover:border-white/20 active:bg-bg-3/80 cursor-pointer transition-all" onClick={openCamera}>
                 📸 Auto-log with AI (Upload Photo)
               </div>

              {conditionFlag && (
                <div className="bg-amber-500/10 border border-amber-500/20 text-amber-500 p-3 text-[13px] font-medium rounded-xl mb-4 leading-snug">
                  ⚠️ {conditionFlag}
                </div>
              )}

              <form onSubmit={handleAddLog} className="flex flex-col gap-3.5">
                 <div>
                    <label className="input-label">Food Name</label>
                    <input type="text" required value={name} onChange={e=>setName(e.target.value)} className="input-field" placeholder="e.g. Avocado Toast" />
                 </div>
                 <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="input-label">Calories</label>
                      <input type="number" required value={cals} onChange={e=>setCals(e.target.value)} className="input-field" placeholder="0" />
                    </div>
                    <div>
                      <label className="input-label">Carbs (g)</label>
                      <input type="number" required step="0.1" value={carbs} onChange={e=>setCarbs(e.target.value)} className="input-field" placeholder="0" />
                    </div>
                    <div>
                      <label className="input-label">Protein (g)</label>
                      <input type="number" step="0.1" value={protein} onChange={e=>setProtein(e.target.value)} className="input-field" placeholder="0" />
                    </div>
                    <div>
                      <label className="input-label">Fat (g)</label>
                      <input type="number" step="0.1" value={fat} onChange={e=>setFat(e.target.value)} className="input-field" placeholder="0" />
                    </div>
                 </div>
                 <button type="submit" className="btn-primary mt-4 w-full">Log Food</button>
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
