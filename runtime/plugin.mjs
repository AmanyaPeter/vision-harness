import { defineTool } from '@deepseek-ai/dsh-tools'

export const inject = ['tools']
export const toolName = 'vision_count_words'

export function apply(ctx) {
  ctx.tools.register(defineTool({
    name: toolName,
    description: 'Count whitespace-delimited words in a short text. Has no external side effects.',
    parameters: { text: { type: 'string', required: true } },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute({ text }) {
      if (typeof text !== 'string' || Buffer.byteLength(text) > 4096) {
        throw new Error('text must be a string of at most 4096 UTF-8 bytes')
      }
      return String(text.match(/\S+/gu)?.length ?? 0)
    },
  }))
}
