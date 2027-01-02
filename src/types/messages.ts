import type { SelectionBundle } from './selection';
import type { VisualSpec } from './visual-spec';

export type RuntimeMessage =
  | {
      type: 'VISUALIZE_SELECTION';
      bundle: SelectionBundle;
    }
  | {
      type: 'OPEN_SIDE_PANEL';
    }
  | {
      type: 'TOGGLE_FOCUS_MODE';
    }
  | {
      type: 'SYNTHESIZE_AI_SPEC';
      bundle: SelectionBundle;
    }
  | {
      type: 'DETECT_OLLAMA_MODELS';
      baseUrl: string;
    }
  | {
      type: 'PIN_VISUAL_TO_PAGE';
      selection: SelectionBundle;
      spec: VisualSpec;
      paramValues: Record<string, number>;
    }
  | {
      type: 'HIGHLIGHT_CODE_PATTERN';
      codeFragment: string;
    }
  | {
      type: 'REQUEST_CHAPTER_CHEATSHEET';
    };
