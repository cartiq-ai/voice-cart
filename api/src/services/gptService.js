const OpenAI = require('openai');

class GPTService {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  async processTranscription(transcription) {
    try {
      const prompt = `
        Convert the following shopping list transcription into a structured format. 
        Only generate a list of ingredients to be bought if the transctption describes a specific dish.
        All output text will be in English, translate the transcription as needed.
        The audio transcription might not be perfect, so use your best judgement.
        Extract item names, quantities, and units where available.
        If quantity is not specified, assume 1.
        If unit is not specified, make the best possible guess based on the item name.
        
        Transcription: "${transcription}"
        
        Return only a valid JSON object in the following format:
        {
          "items": [
            {
              "name": "item name",
              "quantity": number,
              "unit": "unit"
            }
          ]
        }
      `;

      const completion = await this.openai.chat.completions.create({
        messages: [{ role: "user", content: prompt }],
        model: "gpt-4o-mini",
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(completion.choices[0].message.content);

      // Validate the response structure
      if (!result.items || !Array.isArray(result.items)) {
        throw new Error('Invalid response format from GPT');
      }

      return result;
    } catch (error) {
      throw new Error(`GPT processing failed: ${error.message}`);
    }
  }
}

module.exports = new GPTService(); 