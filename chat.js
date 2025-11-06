document.addEventListener("DOMContentLoaded", () => {
  // --- Sidebar toggle for mobile ---
  const menuToggle = document.getElementById("menuToggle");
  const sidebar = document.getElementById("sidebar");

  menuToggle.addEventListener("click", (e) => {
    e.stopPropagation();
    sidebar.classList.toggle("open");
    menuToggle.classList.toggle("active");
  });

  // Close sidebar when clicking outside it
  document.addEventListener("click", (e) => {
    if (
      sidebar.classList.contains("open") &&
      !sidebar.contains(e.target) &&
      !menuToggle.contains(e.target)
    ) {
      sidebar.classList.remove("open");
      menuToggle.classList.remove("active");
    }
  });

  // --- DOM Elements ---
  const chatMessages = document.getElementById("chatMessages");
  const messageInput = document.getElementById("messageInput");
  const sendButton = document.getElementById("sendButton");
  const statusDot = document.getElementById("statusDot");
  const statusText = document.getElementById("statusText");
  const connectionStatus = document.getElementById("connectionStatus");

  // Sidebar elements
  const newChatBtn = document.getElementById("newChatBtn");
  const historyList = document.getElementById("chatHistory");

  // --- API Endpoint ---
  const API_URL = "http://localhost:5000/index";

  // --- Variables ---
  let isConnected = false;
  let continuousMode = true; // 🔁 enables auto voice loop (like Gemini)

  // --- Chat History Management ---let chatHistory = JSON.parse(localStorage.getItem("chatHistory")) || {};
  let currentChatId = generateChatId();

  // --- Utility: Generate unique chat ID ---
  function generateChatId() {
    return "chat_" + Date.now();
  }

  // --- Scroll to Bottom ---
  function scrollToBottom() {
    chatMessages.scrollTo({
      top: chatMessages.scrollHeight,
      behavior: "smooth",
    });
  }

  // --- Connection Check ---
  async function checkConnection() {
    try {
      const response = await fetch(API_URL.replace("/chat", "/"), {
        method: "GET",
        mode: "cors",
      });
      if (response.ok) updateConnectionStatus(true);
      else throw new Error("Server not reachable");
    } catch (error) {
      updateConnectionStatus(false);
    }
  }

  // --- Update Connection Indicator ---
  function updateConnectionStatus(connected) {
    isConnected = connected;
    if (connected) {
      statusDot.classList.remove("offline");
      statusText.textContent = "Active Now";
      connectionStatus.classList.remove("show");
    } else {
      statusDot.classList.add("offline");
      statusText.textContent = "Offline";
      connectionStatus.classList.add("show");
    }
  }

  // --- Add Message to Chat ---
  function addMessage(text, isUser, isError = false) {
    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${isUser ? "user" : "bot"}`;

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = isUser ? "🧑" : "🤖";

    const content = document.createElement("div");
    content.className = "message-content";
    if (isError) content.classList.add("error-message");

    // ✅ Convert markdown-like newlines into <br> for proper formatting
    const formattedText = text
      .replace(/\n/g, "<br>")
      .replace(/```(.*?)```/gs, "<pre><code>$1</code></pre>") // format code blocks
      .replace(/\*\*(.*?)\*\*/g, "<b>$1</b>") // bold
      .replace(/\*(.*?)\*/g, "<i>$1</i>"); // italics

    // ✅ Allow formatted HTML in messages
    content.innerHTML = formattedText;

    messageDiv.appendChild(avatar);
    messageDiv.appendChild(content);
    chatMessages.appendChild(messageDiv);
    scrollToBottom();

    saveCurrentChat(isUser ? "user" : "bot", text);
  }

  // --- Save Current Chat ---
  function saveCurrentChat(sender, text) {
    if (!chatHistory[currentChatId]) chatHistory[currentChatId] = [];
    chatHistory[currentChatId].push({ sender, text });
    localStorage.setItem("chatHistory", JSON.stringify(chatHistory));
  }

  // --- Load a Chat from History ---
  function loadChat(chatId) {
    chatMessages.innerHTML = "";
    const messages = chatHistory[chatId] || [];
    messages.forEach((msg) => {
      addMessage(msg.text, msg.sender === "user");
    });
    currentChatId = chatId;
  }

  // Render Chat History in Sidebar
  function renderChatHistory() {
    historyList.innerHTML = "";

    Object.keys(chatHistory)
      .sort((a, b) => b.localeCompare(a))
      .forEach((id) => {
        const item = document.createElement("li");
        item.className = "history-item";

        const chatTitle = document.createElement("span");
        chatTitle.textContent = `Chat ${id.split("_")[1]}`;
        chatTitle.className = "chat-title";
        chatTitle.onclick = () => loadChat(id);

        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "🗑️";
        deleteBtn.className = "delete-btn";
        deleteBtn.title = "Delete Chat";
        deleteBtn.onclick = (e) => {
          e.stopPropagation(); // prevent triggering loadChat()
          deleteChat(id);
        };

        item.appendChild(chatTitle);
        item.appendChild(deleteBtn);
        historyList.appendChild(item);
      });
  }

  // --- Delete Chat ---
  function deleteChat(chatId) {
    if (confirm("🗑️ Are you sure you want to delete this chat?")) {
      delete chatHistory[chatId];
      localStorage.setItem("chatHistory", JSON.stringify(chatHistory));
      renderChatHistory();

      // Clear messages if the deleted chat was active
      if (currentChatId === chatId) {
        chatMessages.innerHTML = "";
      }
    }
  }

  // --- New Chat ---
  newChatBtn.addEventListener("click", () => {
    currentChatId = generateChatId();
    chatMessages.innerHTML = "";
    scrollToBottom();
  });

  // --- Typing Indicator ---
  function showTypingIndicator() {
    const typingDiv = document.createElement("div");
    typingDiv.className = "message bot typing-indicator";
    typingDiv.id = "typingIndicator";

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "🤖";

    const content = document.createElement("div");
    content.className = "message-content";

    for (let i = 0; i < 3; i++) {
      const dot = document.createElement("div");
      dot.className = "typing-dot";
      content.appendChild(dot);
    }

    typingDiv.appendChild(avatar);
    typingDiv.appendChild(content);
    chatMessages.appendChild(typingDiv);
    scrollToBottom();
  }

  function removeTypingIndicator() {
    const indicator = document.getElementById("typingIndicator");
    if (indicator) indicator.remove();
  }

  // --- Fetch Bot Response ---
  async function getBotResponse(message) {
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message }),
      });

      const data = await response.json();

      if (data.success) {
        updateConnectionStatus(true);
        return data.response;
      } else {
        throw new Error(data.error || "Unknown server error");
      }
    } catch (error) {
      console.error("Error fetching bot response:", error);
      updateConnectionStatus(false);
      throw error;
    }
  }

  // --- Send Message Function ---
  async function sendMessage(customText) {
    const message = (customText || messageInput.value).trim();
    if (!message) return;

    sendButton.disabled = true;

    addMessage(message, true);
    messageInput.value = "";
    showTypingIndicator();

    try {
      const response = await getBotResponse(message);
      removeTypingIndicator();
      addMessage(response, false);
    } catch (error) {
      removeTypingIndicator();
      addMessage(
        `⚠️ Sorry, I'm having trouble connecting to the server. Please ensure the backend is running at ${API_URL}`,
        false,
        true
      );
    } finally {
      sendButton.disabled = false;
      messageInput.focus();
      renderChatHistory(); // ✅ update sidebar after each message
    }
  }

  // --- Global Functions for HTML Buttons ---
  window.sendMessage = sendMessage;

  window.sendQuickReply = function (text) {
    sendMessage(text);
  };

  // --- Keyboard Event ---
  messageInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter" && !sendButton.disabled) sendMessage();
  });

  // Sidebar toggle logic
  document.addEventListener("DOMContentLoaded", () => {
    const sidebar = document.getElementById("sidebar");
    const menuToggle = document.getElementById("menuToggle");

    menuToggle.addEventListener("click", () => {
      sidebar.classList.toggle("open");
    });
  });

  // 🎤 Push-to-Talk Speech-to-Text
  const micButton = document.getElementById("micButton");

  if ("webkitSpeechRecognition" in window) {
    const recognition = new webkitSpeechRecognition();
    recognition.continuous = false; // only one sentence per press
    recognition.interimResults = false; // don’t show partial results
    recognition.lang = "en-US";

    let isListening = false; // flag to track state

    // 🟢 Start listening when mic is held
    const startListening = () => {
      if (isListening) return; // prevent double start
      try {
        recognition.start();
        isListening = true;
        micButton.classList.add("listening");
        console.log("🎙 Listening...");
      } catch (err) {
        console.warn("⚠️ Already listening or error:", err);
      }
    };

    // 🔴 Stop and auto-send when mic is released
    const stopListening = () => {
      if (!isListening) return;
      recognition.stop();
      micButton.classList.remove("listening");
      console.log("🛑 Stopped listening.");
    };

    // 🖱 Desktop: Hold with mouse
    micButton.addEventListener("mousedown", startListening);
    micButton.addEventListener("mouseup", stopListening);

    // 📱 Mobile: Hold with touch
    micButton.addEventListener("touchstart", (e) => {
      e.preventDefault();
      startListening();
    });
    micButton.addEventListener("touchend", (e) => {
      e.preventDefault();
      stopListening();
    });

    // 🎯 Speech recognized — auto send message
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript.trim();
      console.log("🗣 Recognized:", transcript);
      messageInput.value = transcript;
      sendMessage(); // call your existing sendMessage() function
    };

    // 🔁 Reset flags when recognition naturally ends
    recognition.onend = () => {
      isListening = false;
      micButton.classList.remove("listening");
    };

    recognition.onerror = (err) => {
      console.error("🎤 Speech recognition error:", err);
      isListening = false;
      micButton.classList.remove("listening");
    };
  } else {
    micButton.disabled = true;
    micButton.title = "Speech recognition not supported in this browser";
  }

  // 🔊 Text-to-Speech (Toggle Speak/Stop)
  const speakerButton = document.getElementById("speakerButton");
  let isSpeaking = false;
  let currentUtterance = null;

  speakerButton.addEventListener("click", () => {
    // 🛑 If speaking, stop immediately
    if (isSpeaking && speechSynthesis.speaking) {
      speechSynthesis.cancel();
      isSpeaking = false;
      speakerButton.classList.remove("active");
      return;
    }

    // 🎧 Get last AI message
    const messages = document.querySelectorAll(".message.bot .message-content");
    if (messages.length === 0) return;

    const lastMessage = messages[messages.length - 1].textContent;

    // 🗣️ Speak it
    currentUtterance = new SpeechSynthesisUtterance(lastMessage);
    currentUtterance.lang = "en-US";
    currentUtterance.rate = 1.05;

    currentUtterance.onstart = () => {
      isSpeaking = true;
      speakerButton.classList.add("active");
    };

    currentUtterance.onend = () => {
      isSpeaking = false;
      speakerButton.classList.remove("active");

      if (continuousMode) {
        setTimeout(() => recognition.start(), 800);
      }
    };

    speechSynthesis.speak(currentUtterance);
  });

  // 🔁 Continuous Conversation Toggle
  const toggleMode = document.getElementById("toggleMode");
  toggleMode.addEventListener("click", () => {
    continuousMode = !continuousMode;
    alert(`Continuous conversation ${continuousMode ? "enabled" : "disabled"}`);
  });

  // Visual toggle button state
  toggleMode.addEventListener("click", () => {
    continuousMode = !continuousMode;
    toggleMode.classList.toggle("active", continuousMode);
  });

  // --- Init ---
  checkConnection();
  renderChatHistory();
});
