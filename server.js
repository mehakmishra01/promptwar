const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

function buildPrompt(userInputs) {
  const {
    people,
    diet,
    budget,
    cuisine,
    energyLevel,
    allergies,
  } = userInputs;

  return `You are an Indian home-cooking meal planner. Generate a personalized one-day meal plan based on the user's inputs.

User inputs:
- Number of people: ${people}
- Dietary preference: ${diet}
- Daily budget: ₹${budget}
- Cuisine preference: ${cuisine || 'any Indian regional cuisine'}
- Energy/time level: ${energyLevel}
- Allergies or ingredients to avoid: ${allergies || 'none'}

Respond ONLY with valid JSON matching this exact schema. No markdown, no code fences, no preamble, no explanation outside the JSON:

{
  "mealPlan": {
    "breakfast": { "name": "string", "description": "one-line description" },
    "lunch": { "name": "string", "description": "one-line description" },
    "dinner": { "name": "string", "description": "one-line description" }
  },
  "groceryList": [
    {
      "category": "produce | dairy | pantry | protein | spices | other",
      "items": [{ "name": "string", "quantity": "string" }]
    }
  ],
  "substitutions": [
    { "ingredient": "string", "substitute": "string", "reason": "string" }
  ],
  "budgetFeasibility": {
    "estimatedTotalCost": "string with ₹ amount",
    "fitsBudget": true,
    "note": "short note about budget fit"
  }
}

Rules:
- Respect dietary preference and allergies strictly.
- Match complexity to the energy/time level (quick & easy = minimal prep; elaborate = multi-step dishes).
- Estimate grocery costs in ₹ for all ${people} people using typical Indian market prices.
- groceryList items must include practical quantities for the full day.
- substitutions must address allergy/diet/budget constraints where relevant.
- If estimated cost exceeds ₹${budget}, set fitsBudget to false, explain in note, and suggest cheaper ingredient swaps in both note and substitutions.`;
}

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'cooking-todo.html'));
});

app.post('/api/generate', async (req, res) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Set ANTHROPIC_API_KEY in .env' });
  }

  const { userInputs } = req.body;
  if (!userInputs) {
    return res.status(400).json({ error: 'Missing userInputs in request body' });
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 4096,
        messages: [{ role: 'user', content: buildPrompt(userInputs) }],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const message = data.error?.message || `Anthropic API error (${response.status})`;
      return res.status(response.status).json({ error: message });
    }

    const text = data.content?.find((block) => block.type === 'text')?.text;
    if (!text) {
      return res.status(500).json({ error: 'No text content in API response' });
    }

    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to reach Anthropic API' });
  }
});

app.listen(PORT, () => {
  const keyLoaded = Boolean(process.env.ANTHROPIC_API_KEY);
  console.log(`Cooking To-Do running at http://localhost:${PORT}`);
  console.log(`API key loaded: ${keyLoaded ? 'yes' : 'no — set ANTHROPIC_API_KEY in .env and restart'}`);
});
