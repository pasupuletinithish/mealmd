import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { motion, AnimatePresence } from 'framer-motion';

export const Profile: React.FC = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [toast, setToast] = useState('');

  // Settings Modals State
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  // Edit Profile Form State
  const [editAge, setEditAge] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editCondition, setEditCondition] = useState('T2D');
  const [isSaving, setIsSaving] = useState(false);

  // Notifications Preferences State
  const [dailyReminders, setDailyReminders] = useState(false);
  const [weeklyInsights, setWeeklyInsights] = useState(false);

  useEffect(() => {
    if (user) {
      supabase.from('health_profiles').select('*').eq('user_id', user.id).maybeSingle().then(({ data }) => {
        if (data) {
          setProfile(data);
          const prefs = data.user_preferences || {};
          setDailyReminders(!!prefs.daily_reminder);
          setWeeklyInsights(!!prefs.weekly_insight);
        }
      });
    }
  }, [user]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleTogglePreference = async (key: 'daily_reminder' | 'weekly_insight', value: boolean) => {
    if (!user || !profile) return;
    
    if (key === 'daily_reminder') setDailyReminders(value);
    if (key === 'weekly_insight') setWeeklyInsights(value);
    
    // TODO: Schedule server-side push via Firebase Admin SDK or Supabase Edge Function
    
    const newPrefs = { ...(profile.user_preferences || {}), [key]: value };
    setProfile({ ...profile, user_preferences: newPrefs });
    
    await supabase.from('health_profiles').update({ user_preferences: newPrefs }).eq('user_id', user.id);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const handleDeleteAccount = async () => {
    if (confirm("Are you sure you want to delete your account? This cannot be undone.")) {
      try {
        // This permanently deletes the user from the backend
        await supabase.rpc('delete_user_account');
      } catch (err) {
        console.error("Backend deletion error", err);
      } finally {
        // Suppress the 403 Forbidden since the backend user is already gone
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        // Brute force clear any leftover Supabase or Vite storage
        localStorage.clear();
        // Hard redirect to totally flush the React Auth Context
        window.location.href = '/login';
      }
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsSaving(true);
    const { error } = await supabase.from('health_profiles').update({
      age: parseInt(editAge),
      weight_kg: parseFloat(editWeight),
      condition: editCondition
    }).eq('user_id', user.id);
    
    setIsSaving(false);
    if (!error) {
      setProfile({ ...profile, age: parseInt(editAge), weight_kg: parseFloat(editWeight), condition: editCondition });
      setShowEditProfile(false);
      showToast("Profile updated");
    } else {
      showToast("Failed to update profile");
    }
  };

  const openEditProfile = () => {
    if (profile) {
      setEditAge(profile.age?.toString() || '');
      setEditWeight(profile.weight_kg?.toString() || '');
      setEditCondition(profile.condition || 'T2D');
    }
    setShowEditProfile(true);
  };

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

  const dietaryTags = profile?.dietary_restrictions || [];
  const nameInitial = user?.email ? user.email.charAt(0).toUpperCase() : 'U';
  const name = user?.email ? user.email.split('@')[0] : 'User';

  return (
    <div className="flex flex-col h-[100dvh] bg-bg relative max-w-[375px] mx-auto overflow-hidden">
      <div className="shrink-0 bg-gradient-to-br from-[#0d1a0d] to-[#0a0a0a] px-5 pt-14 pb-6">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-start pt-2">
          <div className="w-[72px] h-[72px] rounded-[22px] bg-green-glow border-[1.5px] border-green/40 flex items-center justify-center font-heading text-[28px] font-bold text-green mb-3">
            {nameInitial}
          </div>
          <div className="font-heading text-[24px] font-bold text-white leading-tight">{name}</div>
          <div className="text-[13px] text-muted mt-0.5">{user?.email}</div>
          
          <div className="flex gap-2 flex-wrap mt-2.5">
            {profile?.condition && (
               <div className="px-2.5 py-1 rounded-[20px] text-[11px] font-semibold bg-green-glow text-green border border-green/30 tracking-wide uppercase">
                 {profile.condition}
               </div>
            )}
            {dietaryTags.map((tag: string) => (
               <div key={tag} className="px-2.5 py-1 rounded-[20px] text-[11px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20 tracking-wide">
                 {tag}
               </div>
            ))}
          </div>
        </motion.div>
      </div>

      <motion.div variants={container} initial="hidden" animate="show" className="flex-1 overflow-y-auto px-5 pb-24 no-scrollbar">
        <motion.div variants={item}>
          <div className="text-[11px] font-medium text-muted uppercase tracking-[0.08em] mb-2.5 mt-2">Subscription</div>
          <div className="grid grid-cols-2 gap-2.5 mb-3.5">
            <div className="bg-card border border-border rounded-[20px] p-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted mb-2">Free</div>
              <div className="font-heading text-[26px] font-bold text-white">$0<span className="text-[12px] text-muted font-sans font-normal ml-0.5">/mo</span></div>
              <div className="mt-2.5 flex flex-col gap-1.5 text-[12px] text-muted">
                <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-muted-2 shrink-0"></div>3-day meal plan</div>
                <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-muted-2 shrink-0"></div>Manual food log</div>
                <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-muted-2 shrink-0"></div>Basic trends</div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-[#0d2010] to-[#111] border border-green/30 rounded-[20px] p-4 flex flex-col">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-green mb-2">Pro ✦</div>
              <div className="font-heading text-[26px] font-bold text-[#22c55e]">$9.99<span className="text-[12px] text-muted font-sans font-normal ml-0.5">/mo</span></div>
              <div className="mt-2.5 flex flex-col gap-1.5 text-[12px] text-[#a7f3d0]">
                <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-green shrink-0"></div>Unlimited plans</div>
                <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-green shrink-0"></div>Food photo AI</div>
                <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-green shrink-0"></div>AI insights</div>
              </div>
              <button className="w-full py-2.5 mt-auto mb-0 bg-green border-none rounded-[14px] text-[13px] font-bold text-black active:scale-[0.98] transition-transform" onClick={() => showToast("Pro coming soon")}>
                Upgrade to Pro
              </button>
            </div>
          </div>
        </motion.div>

        <motion.div variants={item}>
          <div className="text-[11px] font-medium text-muted uppercase tracking-[0.08em] mt-4 mb-2">Settings</div>
          <div>
            <div className="flex items-center gap-3 py-3.5 border-b border-border cursor-pointer hover:bg-card/50 px-2 -mx-2 rounded-xl transition-colors" onClick={openEditProfile}>
              <div className="w-9 h-9 rounded-xl bg-bg-3 flex items-center justify-center text-[16px]">⚙️</div>
              <div className="text-[14px] font-medium text-white flex-1">Edit health profile</div>
              <div className="text-muted text-[18px]">›</div>
            </div>
            <div className="flex items-center gap-3 py-3.5 border-b border-border cursor-pointer hover:bg-card/50 px-2 -mx-2 rounded-xl transition-colors" onClick={() => setShowNotifications(true)}>
              <div className="w-9 h-9 rounded-xl bg-bg-3 flex items-center justify-center text-[16px]">🔔</div>
              <div className="text-[14px] font-medium text-white flex-1">Notifications</div>
              <div className="text-muted text-[18px]">›</div>
            </div>
            <div className="flex items-center gap-3 py-3.5 border-b border-border cursor-pointer hover:bg-card/50 px-2 -mx-2 rounded-xl transition-colors" onClick={() => setShowPrivacy(true)}>
              <div className="w-9 h-9 rounded-xl bg-bg-3 flex items-center justify-center text-[16px]">🔒</div>
              <div className="text-[14px] font-medium text-white flex-1">Privacy & data</div>
              <div className="text-muted text-[18px]">›</div>
            </div>
            <div className="flex items-center gap-3 py-3.5 cursor-pointer hover:bg-card/50 px-2 -mx-2 rounded-xl transition-colors" onClick={() => setShowTerms(true)}>
              <div className="w-9 h-9 rounded-xl bg-bg-3 flex items-center justify-center text-[16px]">📄</div>
              <div className="text-[14px] font-medium text-white flex-1">Terms & Privacy policy</div>
              <div className="text-muted text-[18px]">›</div>
            </div>
          </div>
        </motion.div>

        <motion.div variants={item} className="mt-6 flex flex-col gap-3">
          <button 
            className="w-full py-3.5 border border-border bg-card text-white rounded-2xl font-medium text-[14px] active:scale-[0.98] cursor-pointer transition-transform"
            onClick={handleSignOut}
          >
            Sign out
          </button>
          <button 
            className="w-full py-3.5 border border-red-500/20 bg-red-500/5 text-red-500 rounded-2xl font-medium text-[14px] active:scale-[0.98] cursor-pointer transition-transform"
            onClick={handleDeleteAccount}
          >
            Delete Account
          </button>
        </motion.div>
      </motion.div>

      {/* --- MODALS --- */}
      <AnimatePresence>
        {(showEditProfile || showNotifications || showPrivacy || showTerms) && (
          <div className="fixed inset-0 z-[100] flex flex-col justify-end w-full max-w-[375px] mx-auto left-0 right-0">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-[-100dvh] bg-black/60 backdrop-blur-sm"
              onClick={() => {
                setShowEditProfile(false);
                setShowNotifications(false);
                setShowPrivacy(false);
                setShowTerms(false);
              }}
            />
            <motion.div 
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ damping: 25, stiffness: 300, type: "spring" }}
              className="bg-bg-2 w-full rounded-t-[32px] p-6 pb-12 relative z-10 border-t border-border flex flex-col max-h-[85vh]"
            >
              <div className="w-9 h-1 bg-border-2 rounded-full mx-auto mb-5 shrink-0" />
              
              <div className="flex justify-between items-center mb-6 shrink-0">
                <div className="font-heading text-[22px] font-bold text-white">
                  {showEditProfile && "Edit Profile"}
                  {showNotifications && "Notifications"}
                  {showPrivacy && "Privacy & Data"}
                  {showTerms && "Terms & Policy"}
                </div>
                <div onClick={() => { setShowEditProfile(false); setShowNotifications(false); setShowPrivacy(false); setShowTerms(false); }} className="w-[30px] h-[30px] rounded-full bg-bg-3 flex items-center justify-center cursor-pointer text-muted hover:text-white transition-colors">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M1 1L11 11M11 1L1 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto no-scrollbar">
                {/* 1. Edit Profile Modal */}
                {showEditProfile && (
                  <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
                    <div>
                      <label className="input-label">Age</label>
                      <input type="number" required value={editAge} onChange={e=>setEditAge(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="input-label">Weight (kg)</label>
                      <input type="number" required value={editWeight} onChange={e=>setEditWeight(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="input-label">Condition</label>
                      <select value={editCondition} onChange={e=>setEditCondition(e.target.value)} className="input-field bg-bg-3 appearance-none">
                        <option value="T2D">Type 2 Diabetes</option>
                        <option value="PCOS">PCOS</option>
                        <option value="IBS">IBS</option>
                        <option value="HIGH_CHOLESTEROL">High Cholesterol</option>
                      </select>
                    </div>
                    <button type="submit" disabled={isSaving} className="btn-primary mt-2">
                      {isSaving ? "Saving..." : "Save Changes"}
                    </button>
                  </form>
                )}

                {/* 2. Notifications Modal */}
                {showNotifications && (
                  <div className="flex flex-col gap-4">
                    <div className="flex justify-between items-center p-4 bg-card rounded-2xl border border-border">
                      <div>
                        <div className="text-[14px] font-semibold text-white">Daily meal reminder (8:00 AM)</div>
                        <div className="text-[12px] text-muted">Get pinged when it's time to eat</div>
                      </div>
                      <div 
                        onClick={() => handleTogglePreference('daily_reminder', !dailyReminders)}
                        className={`w-12 h-7 rounded-full relative cursor-pointer transition-colors ${dailyReminders ? 'bg-green' : 'bg-bg-3'}`}
                      >
                        <div className={`w-5 h-5 bg-black rounded-full absolute top-1 transition-all ${dailyReminders ? 'right-1' : 'left-1 bg-muted'}`}></div>
                      </div>
                    </div>
                    <div className="flex justify-between items-center p-4 bg-card rounded-2xl border border-border">
                      <div>
                        <div className="text-[14px] font-semibold text-white">Weekly check-in reminder (Sunday 9:00 AM)</div>
                        <div className="text-[12px] text-muted">Updates about your diet trends</div>
                      </div>
                      <div 
                        onClick={() => handleTogglePreference('weekly_insight', !weeklyInsights)}
                        className={`w-12 h-7 rounded-full relative cursor-pointer transition-colors ${weeklyInsights ? 'bg-green' : 'bg-bg-3'}`}
                      >
                        <div className={`w-5 h-5 bg-black rounded-full absolute top-1 transition-all ${weeklyInsights ? 'right-1' : 'left-1 bg-muted'}`}></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. Privacy & Data Modal */}
                {showPrivacy && (
                  <div className="flex flex-col gap-4">
                    <div className="p-4 bg-card rounded-2xl border border-border cursor-pointer hover:border-white/20 transition-all" onClick={() => showToast("Exporting data...")}>
                      <div className="text-[14px] font-semibold text-white">Download my data</div>
                      <div className="text-[12px] text-muted">Export food logs and plans as CSV</div>
                    </div>
                    <div className="p-4 bg-red-500/10 rounded-2xl border border-red-500/20 cursor-pointer hover:bg-red-500/20 transition-all" onClick={handleDeleteAccount}>
                      <div className="text-[14px] font-semibold text-red-500">Delete my account</div>
                      <div className="text-[12px] text-red-500/60 mt-0.5">Permanently remove all data</div>
                    </div>
                  </div>
                )}

                {/* 4. Terms Modal */}
                {showTerms && (
                  <div className="text-[13px] text-muted leading-relaxed space-y-4 pb-4">
                    <p className="font-semibold text-white">1. Service Description</p>
                    <p>MealMD provides AI-generated dietary suggestions based on user inputs. This assumes no liability for health complications.</p>
                    <p className="font-semibold text-white">2. Medical Disclaimer</p>
                    <p>Content is for informational purposes only. Do not substitute professional medical advice, diagnosis, or treatment with our meal plan.</p>
                    <p className="font-semibold text-white">3. Data Usage</p>
                    <p>Your health data and food logs are securely encrypted and only processed by large language models to provide weekly summaries and plan alterations. We do not sell this data.</p>
                  </div>
                )}
              </div>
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
