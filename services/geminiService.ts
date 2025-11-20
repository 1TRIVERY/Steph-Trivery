import { GoogleGenAI } from "@google/genai";
import { Appointment } from "../types";

const apiKey = process.env.API_KEY || '';

// We maintain a singleton instance if needed, but adhering to guidelines,
// we create a new instance if we wanted to be strictly stateless per request,
// but typically one instance is fine. However, guidelines say:
// "Create a new GoogleGenAI instance right before making an API call" (specifically for Veo, but good practice generally for config updates).
// We will follow the pattern of creating it when needed.

export const generateDaySummary = async (date: string, appointments: Appointment[]): Promise<string> => {
  if (!apiKey) {
    console.warn("API Key is missing. AI features disabled.");
    return "API Key no configurada. No se puede generar el resumen.";
  }

  if (appointments.length === 0) {
    return "No hay citas para este día.";
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    const scheduleText = appointments.map(appt => 
      `- ${appt.time}: ${appt.studentName} (${appt.machine}) [Estado: ${appt.status}] - Nota: ${appt.notes}`
    ).join('\n');

    const prompt = `
      Actúa como un jefe de operaciones de una escuela de maquinaria pesada.
      Analiza la siguiente agenda para el día ${date}:
      
      ${scheduleText}
      
      Genera un resumen ejecutivo breve (máximo 3 párrafos) que incluya:
      1. Carga de trabajo y distribución de máquinas.
      2. Alertas de seguridad potenciales basadas en el tipo de máquina.
      3. Recomendaciones logísticas para el instructor.
      
      Usa formato Markdown simple.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text || "No se pudo generar el resumen.";
  } catch (error) {
    console.error("Error creating summary:", error);
    return "Error al conectar con el servicio de IA.";
  }
};
