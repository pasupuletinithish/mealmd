export const generateMealPlan = async (condition: string, country: string = 'United States', diagnosticContext?: string) => {
  let prompt = `Generate a 7-day meal plan for a person with ${condition} living in ${country}. VERY IMPORTANT: The diet MUST heavily feature authentic local regional cuisine and commonly available native ingredients found in ${country}. Return as strict JSON with exactly this structure and NO extra text or markdown: { "days": [{ "day": "Monday", "breakfast": {"name": "", "calories": 0, "carbs_g": 0, "protein_g": 0, "fat_g": 0, "why": ""}, "lunch": {...}, "dinner": {...}, "snack": {"name": "", "calories": 0, "carbs_g": 0, "protein_g": 0, "fat_g": 0, "why": ""} }] }`;

  if (diagnosticContext) {
    prompt += `\n\nAdditionally, consider the user's progress from the previous week: "${diagnosticContext}". Adjust the ingredients and meal types to help improve their specific areas of weakness mentioned in the progress report.`;
  }

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.4
      })
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    
    const text = data.choices[0].message.content;
    return JSON.parse(text);
  } catch (error) {
    console.error('Groq API Error:', error);
    throw error;
  }
};

export const analyzeFoodPhoto = async (photoBase64: string) => {
  try {
    // Groq Vision models expect URLs formatted as data URLs.
    const prompt = `Analyze this food image. Identify the meal and estimate its nutritional content. Return ONLY strict JSON in this format with no markdown blocks: { "food_name": "string", "calories": number, "carbs_g": number, "protein_g": number, "fat_g": number }.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.2-11b-vision-preview',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: photoBase64 } }
            ]
          }
        ],
        temperature: 0.1
      })
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);

    // Filter out potential markdown blocks safely
    const rawContent = data.choices[0].message.content.trim();
    const cleanContent = rawContent.replace(/```json\n|\n```|```/g, '');
    return JSON.parse(cleanContent);
  } catch (err) {
    console.error('Groq Vision failed:', err);
    throw err;
  }
};

export const runWeeklyCheckin = async (dataPayload: { condition: string; energy: string; adherence: string; notes: string; avgCarbs: number; avgCals: number }) => {
  try {
    const prompt = `Act as a clinical dietitian. Context: User has ${dataPayload.condition}. User energy level: ${dataPayload.energy}. Plan adherence: ${dataPayload.adherence}. Notes: ${dataPayload.notes}. Over the last 14 days, the user's average daily carbs: ${dataPayload.avgCarbs}g, and average calories: ${dataPayload.avgCals}kcal. Give a single concise paragraph (under 40 words) of insight reflecting their 2-week progress. Be encouraging. No markdown.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.6
      })
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    
    return data.choices[0].message.content.trim();
  } catch (err) {
    console.error('Groq Weekly Checkin failure:', err);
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

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.4
      })
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    
    const text = data.choices[0].message.content;
    return JSON.parse(text);
  } catch (err) {
    console.error('Groq Diagnostic report failed:', err);
    throw err;
  }
};
