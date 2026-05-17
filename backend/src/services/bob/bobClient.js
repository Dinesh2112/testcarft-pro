const axios = require('axios');
const bobConfig = require('../../config/bob.config');
const logger = require('../../utils/logger');

class BobClient {
  constructor() {
    this.apiUrl = bobConfig.apiUrl;
    this.apiKey = bobConfig.apiKey;
    this.projectId = bobConfig.projectId;
    this.modelId = bobConfig.modelId;
    this.usageLog = [];
    this.iamToken = null;
    this.iamTokenExpiry = 0;
  }

  /**
   * Get IAM access token from IBM Cloud API Key
   * Tokens last ~1 hour, so we cache and refresh as needed
   */
  async getIAMToken() {
    const now = Date.now();
    
    // Return cached token if still valid (with 5-min buffer)
    if (this.iamToken && now < this.iamTokenExpiry - 300000) {
      return this.iamToken;
    }

    try {
      logger.info('Requesting new IAM access token...');
      
      const response = await axios.post(
        'https://iam.cloud.ibm.com/identity/token',
        new URLSearchParams({
          grant_type: 'urn:ibm:params:oauth:grant-type:apikey',
          apikey: this.apiKey
        }).toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          timeout: 15000
        }
      );

      this.iamToken = response.data.access_token;
      // Token expiry is in seconds from epoch
      this.iamTokenExpiry = response.data.expiration * 1000;
      
      logger.info('IAM token obtained successfully');
      return this.iamToken;
      
    } catch (error) {
      logger.error('Failed to get IAM token', { 
        error: error.message,
        status: error.response?.status,
        data: error.response?.data
      });
      throw new Error(`IBM Auth Error: ${error.message}. Make sure BOB_API_KEY is a valid IBM Cloud API Key.`);
    }
  }

  /**
   * Make a request to IBM watsonx.ai API
   * @param {string} prompt - The prompt to send
   * @param {object} params - Model parameters
   * @param {string} taskType - Type of task (analysis, generation, fix)
   * @returns {Promise<string>} - The generated response
   */
  async makeRequest(prompt, params = {}, taskType = 'general') {
    const startTime = Date.now();
    
    try {
      logger.info(`Bob API request started - Task: ${taskType}`);
      
      // Get fresh IAM token
      const token = await this.getIAMToken();
      
      const requestBody = {
        model_id: this.modelId,
        input: prompt,
        parameters: {
          ...params,
          return_options: {
            input_text: false,
            generated_tokens: true,
            input_tokens: true,
            token_logprobs: false,
            token_ranks: false
          }
        },
        project_id: this.projectId
      };

      const response = await axios.post(this.apiUrl, requestBody, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json'
        },
        timeout: bobConfig.timeout
      });

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Extract the generated text
      const generatedText = response.data.results?.[0]?.generated_text || '';
      const inputTokens = response.data.results?.[0]?.input_token_count || 0;
      const outputTokens = response.data.results?.[0]?.generated_token_count || 0;

      // Log usage for reporting
      this.logUsage({
        taskType,
        prompt: prompt.substring(0, 200) + '...',
        response: generatedText.substring(0, 200) + '...',
        inputTokens,
        outputTokens,
        duration,
        timestamp: new Date().toISOString()
      });

      logger.info(`Bob API request completed - Duration: ${duration}ms, Tokens: ${inputTokens + outputTokens}`);

      return generatedText.trim();

    } catch (error) {
      const endTime = Date.now();
      const duration = endTime - startTime;

      logger.error(`Bob API request failed - Duration: ${duration}ms`, {
        error: error.message,
        taskType,
        status: error.response?.status,
        data: error.response?.data
      });

      // Log failed attempt
      this.logUsage({
        taskType,
        prompt: prompt.substring(0, 200) + '...',
        error: error.message,
        duration,
        timestamp: new Date().toISOString(),
        failed: true
      });

      throw new Error(`Bob API Error: ${error.message}`);
    }
  }

  /**
   * Analyze code with Bob
   * @param {string} prompt - Analysis prompt
   * @returns {Promise<string>}
   */
  async analyzeCode(prompt) {
    return this.makeRequest(prompt, bobConfig.analysisParams, 'code_analysis');
  }

  /**
   * Generate tests with Bob
   * @param {string} prompt - Generation prompt
   * @returns {Promise<string>}
   */
  async generateTests(prompt) {
    return this.makeRequest(prompt, bobConfig.generationParams, 'test_generation');
  }

  /**
   * Fix failing tests with Bob
   * @param {string} prompt - Fix prompt
   * @returns {Promise<string>}
   */
  async fixTest(prompt) {
    return this.makeRequest(prompt, bobConfig.fixParams, 'test_fix');
  }

  /**
   * Log API usage for reporting
   * @param {object} usage - Usage data
   */
  logUsage(usage) {
    this.usageLog.push(usage);
  }

  /**
   * Get usage statistics
   * @returns {object} - Usage stats
   */
  getUsageStats() {
    const totalCalls = this.usageLog.length;
    const successfulCalls = this.usageLog.filter(log => !log.failed).length;
    const failedCalls = totalCalls - successfulCalls;
    
    const totalInputTokens = this.usageLog.reduce((sum, log) => sum + (log.inputTokens || 0), 0);
    const totalOutputTokens = this.usageLog.reduce((sum, log) => sum + (log.outputTokens || 0), 0);
    const totalTokens = totalInputTokens + totalOutputTokens;
    
    const totalDuration = this.usageLog.reduce((sum, log) => sum + (log.duration || 0), 0);
    const avgDuration = totalCalls > 0 ? totalDuration / totalCalls : 0;

    const taskBreakdown = this.usageLog.reduce((acc, log) => {
      acc[log.taskType] = (acc[log.taskType] || 0) + 1;
      return acc;
    }, {});

    return {
      totalCalls,
      successfulCalls,
      failedCalls,
      totalInputTokens,
      totalOutputTokens,
      totalTokens,
      totalDuration,
      avgDuration: Math.round(avgDuration),
      taskBreakdown,
      detailedLog: this.usageLog
    };
  }

  /**
   * Export usage report
   * @returns {object} - Complete usage report
   */
  exportUsageReport() {
    return {
      generatedAt: new Date().toISOString(),
      model: this.modelId,
      statistics: this.getUsageStats(),
      configuration: {
        analysisParams: bobConfig.analysisParams,
        generationParams: bobConfig.generationParams,
        fixParams: bobConfig.fixParams
      }
    };
  }

  /**
   * Reset usage log
   */
  resetUsageLog() {
    this.usageLog = [];
  }
}

// Singleton instance
const bobClient = new BobClient();

module.exports = bobClient;

// Made with Bob
