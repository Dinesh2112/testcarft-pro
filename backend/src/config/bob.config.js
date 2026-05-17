require('dotenv').config();

module.exports = {
  apiUrl: process.env.BOB_API_URL || 'https://us-south.ml.cloud.ibm.com/ml/v1/text/generation',
  apiKey: process.env.BOB_API_KEY,
  projectId: process.env.BOB_PROJECT_ID,
  modelId: process.env.BOB_MODEL_ID || 'ibm/granite-13b-chat-v2',
  
  // Model parameters for different tasks
  analysisParams: {
    max_new_tokens: 2000,
    temperature: 0.3,
    top_p: 0.9,
    top_k: 50,
    repetition_penalty: 1.1
  },
  
  generationParams: {
    max_new_tokens: 3000,
    temperature: 0.5,
    top_p: 0.95,
    top_k: 50,
    repetition_penalty: 1.1
  },
  
  fixParams: {
    max_new_tokens: 2000,
    temperature: 0.4,
    top_p: 0.9,
    top_k: 50,
    repetition_penalty: 1.15
  },
  
  // Timeout settings
  timeout: 120000,
  maxRetries: 3
};

// Made with Bob
