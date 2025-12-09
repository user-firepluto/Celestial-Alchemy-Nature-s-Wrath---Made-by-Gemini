import { GoogleGenAI } from "@google/genai";
import { ElementType } from "../types";

// Safe initialization per guidelines
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateElementLore = async (element: ElementType): Promise<string> => {
  try {
    const prompt = `Generate a short, mystical, and dark description (max 20 words) for a magical element called "${element}" used by a nature angel to fight demons. The tone should be serious and epic. In English.`;
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text.trim();
  } catch (error) {
    console.warn("Gemini API error:", error);
    return "Nature whispers ancient secrets through this form.";
  }
};