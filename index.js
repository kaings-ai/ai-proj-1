const { Ollama } = require('ollama');
const fs = require('fs');
const path = require('path');

const ollama = new Ollama({ 
  host: 'http://localhost:11434',
  timeout: 300000
});

// sync version - no sharp, no async issue
function readImageAsBase64(filePath) {
  const imageData = fs.readFileSync(filePath);
  return imageData.toString('base64');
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

const imageFiles = [
  'IMG_3329.JPG',
  'IMG_3338.PNG',
  'IMG_3363.PNG',
  'IMG_3411.jpg',
];

const systemContent = `
You are provided with image files.
Your job is to read the image files and figure out the description of the image.
Once you figure it out, you will output as JSON with the detailed description and the image filename.
You should respond ONLY in JSON with no extra text, as in this example:

[
    {
        "description": "Picture of a cat doing xxx",
        "filename": "cat.jpg"
    }
]
`;

const userContent = `
Here are the image files: ${imageFiles.join(', ')}
Help me figure out the description of each image and output as JSON.
`;

async function main() {
  // ✅ await all image reads before passing to chat
  const images = await Promise.all(
    imageFiles.map(f => Promise.resolve(readImageAsBase64(path.join(BASE_DIR, f))))
  );

  const response = await ollama.chat({
    // model: 'qwen3.5:9b',
    model: 'qwen3-vl:235b-cloud',
    messages: [
      { role: 'system', content: systemContent },
      {
        role: 'user',
        content: userContent,
        images: images  // ✅ resolved base64 strings, not Promises
      }
    ]
  });

  const raw = response.message.content;
  const result = parseJsonResponse(raw);

  console.log('Parsed result:', result);
  console.log('Tokens used:', response.prompt_eval_count);
}

main().catch(console.error);