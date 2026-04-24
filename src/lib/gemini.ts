import { GoogleGenAI } from '@google/genai';

// Note: Using Gemini API directly from the client side is generally not recommended 
// for production due to API key exposure. 
// For this prototype, we're using it from the frontend to keep the stack simple.
const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY || 'dummy_key' });

export const generateMealPlan = async (condition: string) => {
  const prompt = `Generate a 7-day meal plan for a person with ${condition}. Return as JSON with structure: { "days": [{ "day": "Monday", "breakfast": {"name": "", "calories": 0, "carbs_g": 0, "protein_g": 0, "fat_g": 0, "why": ""}, "lunch": {...}, "dinner": {...} }] }`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    throw new Error('Failed to parse Gemini response');
  } catch (error) {
    console.error('Gemini API Error:', error);
    throw error;
  }
};

export const analyzeFoodPhoto = async (photoBase64: string) => {
  try {
    const prompt = `Analyze this food image. Identify the meal and estimate its nutritional content. Return ONLY strict JSON in this format: { "food_name": "string", "calories": number, "carbs_g": number, "protein_g": number, "fat_g": number }. Do not include any formatting blocks.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: [
        photoBase64,
        prompt
      ],
      config: { responseMimeType: "application/json" }
    });
    
    if (response.text) {
      return JSON.parse(response.text);
    }
  } catch (err) {
    console.error('Food vision failed:', err);
    throw err;
  }
};

export const runWeeklyCheckin = async (data: { condition: string; energy: string; adherence: string; notes: string; avgCarbs: number; avgCals: number }) => {
  try {
    const prompt = `Act as a clinical dietitian. Context: User has ${data.condition}. User energy level: ${data.energy}. Plan adherence: ${data.adherence}. Notes: ${data.notes}. Avg daily carbs: ${data.avgCarbs}g. Avg calories: ${data.avgCals}kcal.
    Give a single concise paragraph (under 40 words) of weekly insight addressing their specific notes, adherence, and how their macros match their specific condition goals. Be encouraging.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt
    });

    return response.text?.trim() || "Great job tracking this week. Keep focusing on structured meals to maintain energy.";
  } catch (err) {
    console.error('Weekly Checkin failure:', err);
    return "Great job tracking this week. Keep focusing on structured meals to maintain energy.";
  }
};

export const generateDiagnosticReport = async (logs: any[], condition: string) => {
  try {
    const prompt = `Act as an expert clinical dietitian. Analyze these food logs from the past 7 days for a patient with ${condition}. 
    Logs: ${JSON.stringify(logs)}
    
    Return a strict JSON object with this exact structure, containing NO markdown or backticks:
    {
      "score": <number between 0-100 indicating health improvement/adherence>,
      "strengths": ["string", "string"],
      "improvements": ["string", "string"],
      "summary": "A cohesive 2-sentence summary of their progress"
    }`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
      config: { responseMimeType: "application/json" }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
  } catch (err) {
    console.error('Diagnostic report generation failed:', err);
    throw err;
  }
};
