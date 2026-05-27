const { Ollama } = require('ollama');
const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

const ollama = new Ollama({
  host: 'http://localhost:11434',
  timeout: 300000
});

async function readPdfAsText(filePath) {
  const buffer = fs.readFileSync(filePath);
  const parser = new PDFParse({ data: buffer });
  const data = await parser.getText();
  await parser.destroy();
  return data.text;
}

function stripThinkingTags(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

function parseJsonResponse(text) {
  const cleaned = stripThinkingTags(text);
  const match = cleaned.match(/\[[\s\S]*\]/);
  if (!match) throw new Error('No JSON array found in response');
  return JSON.parse(match[0]);
}

const BASE_DIR = '/Users/will/Documents/learning_ai/ai_proj1';

const pdfFiles = [
  'doc1.pdf',
  'doc2.pdf',
];

const systemContent = `
You are provided with text content extracted from PDF files.
Your job is to read the content and figure out the category of each document.
Once you figure it out, you will output as JSON with the category name and the PDF filename.
You should respond ONLY in JSON with no extra text, as in this example:

[
    {
        "category": "Invoice",
        "filename": "document1.pdf"
    },
    {
        "category": "Resume",
        "filename": "document2.pdf"
    }
]
`;

async function main() {
  const pdfContents = await Promise.all(
    pdfFiles.map(async (filename) => {
      const filePath = path.join(BASE_DIR, filename);
      console.log(`Reading: ${filename}`);
      const text = await readPdfAsText(filePath);
      return { filename, text };
    })
  );

  const userContent = pdfContents
    .map(({ filename, text }) => `--- ${filename} ---\n${text}`)
    .join('\n\n');

  /** using normal restful API call to get the token count for the prompt */ 
  const response = await ollama.chat({
    // model: 'qwen3.5:9b',
    model: 'gpt-oss:20b-cloud',
    messages: [
      { role: 'system', content: systemContent },
      { role: 'user', content: userContent }
    ]
  });

  const rawContent = response.message.content;
  const result = parseJsonResponse(rawContent);

  console.log('Result:', JSON.stringify(result, null, 2));
  console.log('Tokens used:', response.prompt_eval_count);

  /** using stream */
  const stream = await ollama.chat.stream({
    model: 'qwen3.5:9b',
    messages: [
      { role: 'system', content: systemContent },
      { role: 'user', content: userContent }
    ],
    stream: true
  });

  let raw = '';
  let finalChunk = '';
  for await (const chunk of stream) {
    rawContent += chunk.m;
    finalChunk = chunk;
  }

}

main().catch(console.error);