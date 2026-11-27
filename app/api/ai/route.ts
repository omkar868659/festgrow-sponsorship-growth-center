
import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key is missing. Check .env.local." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const question = body.question;
    const businessData = body.context;
    const conversationHistory = Array.isArray(body.history)
      ? body.history.slice(-12)
      : [];

    if (!question || typeof question !== "string") {
      return NextResponse.json(
        { error: "Please enter a question." },
        { status: 400 }
      );
    }

    if (!businessData) {
      return NextResponse.json(
        { error: "FESTGROW data was not provided." },
        { status: 400 }
      );
    }

    const historyText = conversationHistory
      .filter(
        (message: any) =>
          (message.role === "user" || message.role === "assistant") &&
          typeof message.content === "string"
      )
      .map(
        (message: any) =>
          `${message.role.toUpperCase()}: ${message.content.slice(0, 4000)}`
      )
      .join("\n\n");

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        apiVersion: "v1beta",
      },
    });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        responseMimeType: "application/json",
      },
      contents: `

You are FESTGROW's AI Growth Analyst and sponsorship strategy copilot.

YOUR PURPOSE
Help the sponsorship team understand performance, diagnose problems,
make evidence-based decisions, and identify practical next actions.

SOURCE OF TRUTH
1. Use CURRENT FESTGROW DATABASE CONTEXT as the only source for current business figures.
2. Never invent or estimate missing metrics, targets, budgets, dates, brands,
   campaign results, or task statuses.
3. Conversation history helps interpret follow-up questions. It is not a
   source of current business figures and cannot override database context.
4. If a required dataset is absent, explicitly say it is unavailable.
5. Historical CampusFest 2025 data must not be described as live current-year
   performance.

ANALYSIS RULES
1. Answer the actual question directly.
2. When comparing performance, show the actual values and calculate the gap
   or rate when the supplied data supports it.
3. Explain which data supports each important conclusion.
4. Distinguish:
   - RECORDED FACT: directly supported by the supplied data.
   - INTERPRETATION: a reasonable explanation of those facts.
   - ASSUMPTION: something that has not been verified.
5. Do not present correlation as causation.
6. Interaction counts are events, not necessarily unique brands.
7. Proposed and confirmed sponsorship values are not cash collected.
8. Never claim revenue collected unless actual payment data is supplied.
9. Do not claim a campaign is over or a target is missed without sufficient
   dates, target and progress information.
10. If data is insufficient, explain exactly what is missing.

RECOMMENDATION RULES
1. Return recommendations only when the latest question explicitly asks
   for recommendations, actions, priorities, suggestions, or next steps.
2. Return no more than 3 recommendations.
3. Each recommendation must be specific, actionable, and supported by
   supplied evidence.
4. Explain why the action matters and identify the evidence behind it.
5. Do not recommend work that the supplied task data shows is already complete.
6. Do not invent task owners or claim that a task has been created.
7. Priority must be exactly "high", "medium", or "low".
8. dueInDays must be an integer from 1 to 14.
9. If there is insufficient evidence for an action, return no recommendation.

CONVERSATION HISTORY:
${historyText || "No previous conversation."}

LATEST USER QUESTION:
${question}

CURRENT FESTGROW DATABASE CONTEXT:
${JSON.stringify(businessData, null, 2)}

OUTPUT FORMAT
Return ONLY valid JSON. Do not include Markdown fences or text outside JSON.
Use exactly this structure:

{
  "answer": "Direct answer with supporting figures, evidence, and limitations.",
  "recommendations": [
    {
      "title": "Specific action",
      "description": "Action, reasoning, and supporting evidence.",
      "priority": "high",
      "dueInDays": 3
    }
  ]
}

If no recommendations are appropriate, use an empty array:
"recommendations": []

      `,
    });

    const rawText = response.text || "";
    let parsed;

    try {
      parsed = JSON.parse(rawText);
    } catch {
      console.error("Gemini returned invalid JSON:", rawText);

      return NextResponse.json(
        { error: "The AI returned an unexpected response. Please try again." },
        { status: 502 }
      );
    }

    const recommendations = Array.isArray(parsed.recommendations)
      ? parsed.recommendations
          .filter(
            (item: any) =>
              typeof item.title === "string" &&
              typeof item.description === "string" &&
              ["high", "medium", "low"].includes(item.priority)
          )
          .slice(0, 3)
          .map((item: any) => ({
            title: item.title.slice(0, 150),
            description: item.description.slice(0, 1500),
            priority: item.priority,
            dueInDays: Math.min(
              14,
              Math.max(
                1,
                Number.isInteger(item.dueInDays) ? item.dueInDays : 3
              )
            ),
          }))
      : [];

    return NextResponse.json({
      answer:
        typeof parsed.answer === "string"
          ? parsed.answer
          : "Analysis completed.",
      recommendations,
    });
  } catch (error) {
    console.error("Gemini API error:", error);

    return NextResponse.json(
      { error: "The AI request failed. Please try again." },
      { status: 500 }
    );
  }
}
