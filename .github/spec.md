# Project Overview
A serverless, client-side AI chatbot utilizing the OpenAI API. The application maintains conversation context in memory during an active session but resets entirely upon a page refresh.

# Core Features
* **API Key Authentication:** A secure input field in the UI for the user to temporarily input their OpenAI API key (saved to `sessionStorage`).
* **Model Selector:** A dropdown menu allowing the user to select which OpenAI model to use for the chat (e.g., gpt-4o, gpt-4o-mini).
* **Summarize Chat:** A dedicated button that triggers an API call to summarize the current active conversation.
* **Auto-Categories Bar:** A sidebar that automatically categorizes the current conversation session (e.g., Technical, Sporting, Entertainment) based on the AI's analysis of the topic.


# State Management (Vanilla JS)
* **API Key Security:** The user's OpenAI API key must be strictly saved in `sessionStorage` so it clears upon closing the tab. Never save it to `localStorage`.
* **Chat Persistence:** Chat sessions and their assigned categories must be saved to `localStorage`. This allows the user to refresh the page and still access old conversations from the sidebar.
* **Background Categorization:** Once a new chat session reaches 3 messages, trigger a background API call asking the model to classify the chat as "Technical", "Sporting", or "Entertainment". Update the UI and `localStorage` to file the chat under the resulting category.

# UI/UX Layout & Styling
* **Theme:** X (Twitter) Dark Mode color palette (deep blues/blacks, e.g., `#15202b` background, slate gray borders, subtle blue accents).
* **Layout:** Telegram-style structure (A sleek, minimalist left sidebar for the auto-categories, and a wide, expansive main chat window).
* **Input Area:** A clean, seamlessly integrated message input area at the bottom, typical of Telegram Desktop, rather than a bulky bar.
* **Message Bubbles:** Avoid disconnected "pill" shapes. Use a connected, modern Mac-inspired aesthetic with cohesive, flushed edges for consecutive messages.
* **Message Metadata:** Display the timestamp and a prompt success/failure indicator strictly on the left side of the messages.