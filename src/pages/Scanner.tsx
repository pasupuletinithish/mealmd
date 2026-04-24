import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Search, AlertTriangle, CheckCircle, ShieldAlert, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

type Verdict = 'SAFE' | 'MODERATION' | 'AVOID';

interface ScanResult {
  verdict: Verdict;
  reason: string;
  carbs: number;
  protein: number;
  fat: number;
}

export const Scanner: React.FC = () => {
  const { user } = useAuth();
  const [condition, setCondition] = useState('healthy');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [toast, setToast] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      supabase.from('health_profiles').select('condition').eq('user_id', user.id).maybeSingle().then(({data}) => {
        if (data) setCondition(data.condition);
      });
    }
  }, [user]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const invokeGroqText = async (promptFormat: string) => {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: "You are a medical nutritional AI. Output ONLY raw JSON matching the requested structure. NO MARKDOWN." },
            { role: "user", content: promptFormat }
          ]
        })
      });

      const data = await res.json();
      if (data.error) {
         console.error("Groq Text API Error:", JSON.stringify(data.error));
         throw new Error(typeof data.error === 'string' ? data.error : data.error?.message || JSON.stringify(data.error));
      }

      const rawContent = data.choices[0].message.content;
      console.log("Raw Response from Groq:", rawContent);
      
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON found in response.");
      
      const parsed = JSON.parse(jsonMatch[0]);
      console.log("Parsed JSON:", parsed);
      
      setResult({
        verdict: (parsed.verdict || '').toUpperCase() as Verdict,
        reason: parsed.reason,
        carbs: parsed.carbs_g,
        protein: parsed.protein_g,
        fat: parsed.fat_g
      });
    } catch (err: any) {
      console.error("Groq API Search Error details:", err);
      showToast(err.message || 'Failed to analyze text via Groq.');
    } finally {
      setLoading(false);
    }
  };

  const invokeGeminiImage = async (promptFormat: string, base64Data: string) => {
    setLoading(true);
    setResult(null);
    try {
      const pureBase64 = base64Data.split(',')[1];
      if (!pureBase64) throw new Error("Invalid image");
      
      const parts: any[] = [
        { text: promptFormat },
        { inline_data: { mime_type: "image/jpeg", data: pureBase64 } }
      ];

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${import.meta.env.VITE_GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });

      const data = await res.json();
      if (data.error) throw new Error(data.error.message);

      const rawJson = data.candidates[0].content.parts[0].text.trim().replace(/```json\n|\n```|```/g, '');
      const parsed = JSON.parse(rawJson);
      
      setResult({
        verdict: parsed.verdict as Verdict,
        reason: parsed.reason,
        carbs: parsed.carbs_g,
        protein: parsed.protein_g,
        fat: parsed.fat_g
      });
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Failed to analyze image via Gemini.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    
    const prompt = `Analyze this food: "${searchQuery}". This is being evaluated for a patient with the chronic condition: ${condition}.\nReturn ONLY a valid JSON object with exactly this structure:\n{\n  "verdict": "SAFE" | "MODERATION" | "AVOID",\n  "reason": "Explain in 2 short sentences why it is rated this way for their condition",\n  "carbs_g": 0,\n  "protein_g": 0,\n  "fat_g": 0\n}\nProvide realistic estimates per standard serving.`;
    invokeGroqText(prompt);
  };

  const handleFileCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let { width, height } = img;
      const maxSize = 800;
      if (width > height && width > maxSize) { height *= maxSize / width; width = maxSize; }
      else if (height > maxSize) { width *= maxSize / height; height = maxSize; }
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      
      const base64String = canvas.toDataURL('image/jpeg', 0.8);
      const prompt = `Analyze this food image. This is being evaluated for a patient with the chronic condition: [${condition}].\nReturn ONLY a valid JSON object with exactly this structure:\n{\n  "verdict": "SAFE" | "MODERATION" | "AVOID",\n  "reason": "Explain in 2 short sentences why it is rated this way for their condition",\n  "carbs_g": 0,\n  "protein_g": 0,\n  "fat_g": 0\n}\nProvide realistic estimates per standard serving.`;
      invokeGeminiImage(prompt, base64String);
    };
    img.src = URL.createObjectURL(file);
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-bg relative max-w-[375px] mx-auto overflow-hidden">
      <input type="file" accept="image/*" capture="environment" className="hidden" ref={fileInputRef} onChange={handleFileCapture} />
      
      <div className="shrink-0 pt-14 pb-2">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="px-5 pt-3 mb-6">
          <div className="text-[11px] font-medium text-muted uppercase tracking-[0.08em] mb-1">Safety Check</div>
          <div className="font-heading text-[26px] font-bold text-white leading-tight">Can I eat this?</div>
        </motion.div>

        <form onSubmit={handleSearchSubmit} className="px-5 mb-8">
          <div className="relative flex items-center">
            <Search className="absolute left-4 text-muted" size={20} />
            <input 
              type="text" 
              placeholder="Search any food..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-bg-2 border border-border-2 text-white placeholder-muted rounded-[20px] pl-12 pr-24 py-4 text-[15px] font-medium focus:outline-none focus:border-white/20 transition-colors"
            />
            <button 
              type="submit"
              disabled={loading || !searchQuery.trim()}
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-green text-black px-4 py-2 rounded-[14px] text-[13px] font-bold active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Check
            </button>
          </div>
        </form>

        <div className="px-5 flex gap-4 items-center">
          <div className="h-[1px] flex-1 bg-border-2" />
          <div className="text-[11px] text-muted font-bold tracking-widest uppercase">Or</div>
          <div className="h-[1px] flex-1 bg-border-2" />
        </div>

        <div className="px-5 mt-8">
          <div onClick={() => fileInputRef.current?.click()} className="group relative w-full aspect-[4/3] bg-bg-2 border border-dashed border-border-2 rounded-[32px] flex flex-col items-center justify-center cursor-pointer hover:border-white/20 active:scale-[0.98] transition-all overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-green/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="w-[68px] h-[68px] rounded-[24px] bg-bg-3 border border-border flex items-center justify-center mb-4 shadow-[0_8px_16px_rgba(0,0,0,0.4)] group-hover:scale-110 transition-transform duration-300">
              <Camera size={32} className="text-white" strokeWidth={1.5} />
            </div>
            <div className="font-heading text-[18px] font-bold text-white mb-1">Scan a Photo</div>
            <div className="text-[13px] text-muted">Use AI Vision to check safety</div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-[120px]">
        {loading && (
          <motion.div key="loading" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full py-12 flex flex-col items-center justify-center">
            <svg className="animate-spin h-8 w-8 text-green mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
            <div className="font-heading text-[16px] font-bold text-white">Checking safety rules...</div>
          </motion.div>
        )}

      <AnimatePresence>
        {result && !loading && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 sm:p-5 bg-black/60 backdrop-blur-sm">
            <motion.div 
              key="result-modal" 
              initial={{ opacity: 0, y: 100, scale: 0.95 }} 
              animate={{ opacity: 1, y: 0, scale: 1 }} 
              exit={{ opacity: 0, y: 100, scale: 0.95 }}
              className="w-full max-w-[400px] bg-card border border-border p-6 rounded-[32px] relative overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.8)] mb-4 sm:mb-0"
            >
              <div className={`absolute top-0 left-0 w-full h-[4px] ${result.verdict === 'SAFE' ? 'bg-green' : result.verdict === 'MODERATION' ? 'bg-amber-500' : 'bg-red-500'}`} />
              
              <button onClick={() => setResult(null)} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-bg-2 rounded-full border border-border text-muted hover:text-white transition-colors z-10">
                <X size={16} />
              </button>

              <div className="flex items-start justify-between mb-4 mt-2">
                <div className="flex items-center gap-2">
                  {result.verdict === 'SAFE' && <CheckCircle className="text-green" size={24} />}
                  {result.verdict === 'MODERATION' && <AlertTriangle className="text-amber-500" size={24} />}
                  {result.verdict === 'AVOID' && <ShieldAlert className="text-red-500" size={24} />}
                  <span className={`font-heading text-[22px] font-bold ${result.verdict === 'SAFE' ? 'text-green' : result.verdict === 'MODERATION' ? 'text-amber-500' : 'text-red-500'}`}>
                    {result.verdict === 'SAFE' ? 'Safe to eat' : result.verdict === 'MODERATION' ? 'Eat in moderation' : 'Avoid if possible'}
                  </span>
                </div>
              </div>

              <p className="text-[14px] text-white/90 leading-relaxed mb-6 font-medium">"{result.reason}"</p>

              <div className="bg-bg-2 rounded-[20px] p-4 flex justify-between items-center border border-border-2">
                <div className="flex-1 text-center border-r border-border-2">
                  <div className="text-[18px] font-bold text-white font-heading">{result.carbs}<span className="text-[12px] font-sans font-normal text-muted ml-0.5">g</span></div>
                  <div className="text-[10px] uppercase tracking-wider text-[#3b82f6] font-semibold mt-1">Carbs</div>
                </div>
                <div className="flex-1 text-center border-r border-border-2">
                  <div className="text-[18px] font-bold text-white font-heading">{result.protein}<span className="text-[12px] font-sans font-normal text-muted ml-0.5">g</span></div>
                  <div className="text-[10px] uppercase tracking-wider text-green font-semibold mt-1">Protein</div>
                </div>
                <div className="flex-1 text-center">
                  <div className="text-[18px] font-bold text-white font-heading">{result.fat}<span className="text-[12px] font-sans font-normal text-muted ml-0.5">g</span></div>
                  <div className="text-[10px] uppercase tracking-wider text-[#f59e0b] font-semibold mt-1">Fat</div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: -20, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} exit={{ opacity: 0, y: -20, x: "-50%" }} className="fixed top-12 left-1/2 bg-card border border-border text-white px-5 py-3 rounded-[14px] text-sm font-semibold shadow-xl z-[200] whitespace-nowrap">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
