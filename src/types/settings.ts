export type ThemePreset = 'monokai-classic' | 'monokai-pro' | 'light';
export type LanguageCode = 'vi' | 'en';
export type FrameworkTab = 'auto' | 'pytorch' | 'tensorflow' | 'jax' | 'mxnet';
export type AIProvider = 'none' | 'gemini' | 'ollama';

export interface ExtensionSettings {
  theme: ThemePreset;
  lang: LanguageCode;
  svgSmartDark: boolean;
  preferredFramework: FrameworkTab;
  focusMode: boolean;
  selectionBadgesEnabled: boolean;
  inlineShapesEnabled: boolean;
  referencePeekEnabled: boolean;
  exerciseWorkbenchEnabled: boolean;
  aiProvider: AIProvider;
  autoAiFallback: boolean;
  geminiApiKey: string;
  geminiModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  theme: 'monokai-classic',
  lang: 'vi',
  svgSmartDark: true,
  preferredFramework: 'pytorch',
  focusMode: false,
  selectionBadgesEnabled: true,
  inlineShapesEnabled: true,
  referencePeekEnabled: true,
  exerciseWorkbenchEnabled: true,
  aiProvider: 'none',
  autoAiFallback: false,
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  ollamaBaseUrl: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:7b',
};
