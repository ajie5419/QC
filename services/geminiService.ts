
import { api } from './api';

// 定义 AI 返回的标准结构
export interface AIAnalysisResult {
    analysis: string;
    solution: string;
}

export interface AISummaryResult {
    summary: string;
    riskLevel?: 'Low' | 'Medium' | 'High';
    suggestion?: string;
}

// 1. 单个问题的根因分析 (工程/售后)
export const generateAnalysis = async (
  description: string, 
  partName: string
): Promise<AIAnalysisResult> => {
  try {
    // 使用 api.post 自动处理 Header 和 Token
    return await api.post<AIAnalysisResult>('/ai/analyze', { description, partName });
  } catch (error) {
    console.error("AI Analysis Error:", error);
    return { 
      analysis: "AI Service Unavailable (Check Network/Key)", 
      solution: "Please analyze manually based on 4M1E." 
    };
  }
};

// 2. 语义搜索关键词扩展
export const getSemanticKeywords = async (query: string): Promise<string[]> => {
  try {
    const result = await api.post<string[]>('/ai/semantic-search', { query });
    return Array.isArray(result) ? result : [query];
  } catch (e) {
    console.warn("AI Search expansion failed, falling back to exact match.", e);
    return [query];
  }
};

// 3. 知识库深度洞察 (Deep Insight)
export const generateSummary = async (content: string): Promise<AISummaryResult> => {
  if (!content || !content.trim()) {
      return { summary: "", riskLevel: 'Low' };
  }

  // Append explicit instruction for Chinese output
  const contentWithInstruction = `${content}\n\nIMPORTANT: Please provide the analysis response entirely in Chinese (Simplified).`;

  try {
    const result = await api.post<AISummaryResult>('/ai/summary', { content: contentWithInstruction });
    return result; 
  } catch (e) {
    console.error("Risk Summary AI Error:", e);
    return { 
        summary: "无法生成 AI 报告。请检查 API 配置或网络连接。", 
        riskLevel: 'Medium' 
    };
  }
};
    