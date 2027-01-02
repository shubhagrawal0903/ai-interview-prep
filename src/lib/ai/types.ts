export interface JsonRequest {
  /** Short name of the expected reply, such as "feedback". */
  name: string;
  /** Rules that take priority over the prompt. */
  system?: string;
  prompt: string;
  /** JSON Schema of the reply. The root must be an object, and every object must forbid extra properties. */
  schema: Record<string, unknown>;
}

export interface Tool {
  name: string;
  description: string;
  /** JSON Schema of the arguments. */
  parameters: Record<string, unknown>;
}

export interface ToolRequest {
  system: string;
  prompt: string;
  /** The AI must call exactly one of these. */
  tools: Tool[];
}

export interface ToolCall {
  name: string;
  /** Written by the AI, so check it before use. */
  args: unknown;
}
