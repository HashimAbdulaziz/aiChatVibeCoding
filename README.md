# AI Chatbot - Dark Cyberpunk Theme

A client-side AI Chatbot built purely with Vanilla JavaScript, HTML, and CSS. It connects directly to OpenAI's API.

## Features
- **Dark Cyberpunk Theme:** Warm dark glowing orange aesthetic with frosted glass floating panels.
- **Dynamic Model Discovery:** Automatically fetches and categorizes Text Models and Image Models available to your API key.
- **Intent Routing:** Typing `/image` or asking to generate an image automatically routes to your selected DALL-E model and generates a cyberpunk-framed image.
- **Real-time Streaming:** Uses `ReadableStream` to stream text generation with an animated cursor.
- **Audio Lectures:** Generates an engaging spoken audio lecture out of your chat history using the OpenAI TTS API.
- **Session History:** Automatically categorizes your chats into topics (Technical, Sporting, Entertainment) and saves them locally.

## Screenshot

![Cyberpunk Interface](screenshot.png)

## Usage
1. Open `index.html` in your browser.
2. Enter your OpenAI API Key in the settings panel to fetch models.
3. Chat, generate images, or generate audio lectures!

_Note: Please save the provided screenshot text as `screenshot.png` in the root folder so it displays above._
