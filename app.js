const chatBox = document.getElementById('chatBox');
const chatForm = document.getElementById('chatForm');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const chapterSelect = document.getElementById('chapterSelect');
const clearBtn = document.getElementById('clearBtn');

let history = [];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatBotText(text) {
  const safe = escapeHtml(text);
  return safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function appendMessage(role, text) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  if (role === 'bot') {
    div.innerHTML = formatBotText(text);
  } else {
    div.textContent = text;
  }
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
  return div;
}

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    userInput.value = chip.textContent;
    chatForm.dispatchEvent(new Event('submit'));
  });
});

clearBtn.addEventListener('click', () => {
  history = [];
  chatBox.querySelectorAll('.msg, .typing').forEach((el) => el.remove());
});

userInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    chatForm.dispatchEvent(new Event('submit'));
  }
});

userInput.addEventListener('input', () => {
  userInput.style.height = 'auto';
  userInput.style.height = Math.min(userInput.scrollHeight, 130) + 'px';
});

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = userInput.value.trim();
  if (!message) return;

  const chapter = chapterSelect.value;
  appendMessage('user', message);
  userInput.value = '';
  userInput.style.height = '44px';
  sendBtn.disabled = true;

  const typing = document.createElement('div');
  typing.className = 'typing';
  typing.textContent = 'BGS-AI উত্তর তৈরি করছে... ⏳';
  chatBox.appendChild(typing);
  chatBox.scrollTop = chatBox.scrollHeight;

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, chapter, history })
    });
    const data = await res.json();
    typing.remove();

    if (data.error) {
      appendMessage('bot', `⚠️ সমস্যা হয়েছে: ${data.error}`);
    } else {
      appendMessage('bot', data.reply);
      history.push({ role: 'user', content: message });
      history.push({ role: 'assistant', content: data.reply });
      if (history.length > 12) history = history.slice(-12);
    }
  } catch (err) {
    typing.remove();
    appendMessage('bot', `⚠️ নেটওয়ার্ক ত্রুটি: ${err.message}`);
  } finally {
    sendBtn.disabled = false;
    userInput.focus();
  }
});