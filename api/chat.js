export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = (req.body?.userApiKey || process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(500).json({ error: 'GROQ_API_KEY সেট করা নেই।' });
  }

  const { message, chapter = 'সব অধ্যায়', history = [], isQuiz = false } = req.body || {};
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'প্রশ্ন পাওয়া যায়নি।' });
  }

  const detectQuiz =
    isQuiz ||
    (message.includes('"options"') && message.includes('"ans"')) ||
    message.includes('MCQ প্রশ্ন তৈরি করো');

  const systemPrompt = detectQuiz
    ? `তুমি নবম-দশম শ্রেণির NCTB বাংলাদেশ ও বিশ্বপরিচয় (Bangladesh and Global Studies) বিষয়ের একজন বিশেষজ্ঞ বোর্ড পরীক্ষক।
- শুধুমাত্র নির্ধারিত অধ্যায় (${chapter}) এবং NCTB পাঠ্যবইয়ের নির্ভুল তথ্যের আলোকে ঠিক ৩০টি MCQ তৈরি করবে।
- ঐতিহাসিক সাল, তারিখ, সংবিধানের অনুচ্ছেদ, ভৌগোলিক ও অর্থনৈতিক তথ্য ১০০% সঠিক হতে হবে।
- বহুপদী প্রশ্নে কেবল i., ii., iii. ব্যবহার করবে (কখনোই iv. দেবে না)।
- প্রতিটি অবজেক্টে অবশ্যই "correct_answer" ফিল্ডে সঠিক অপশনের হুবহু টেক্সট লিখবে এবং "ans" ফিল্ডে (0-3) সেই সঠিক অপশনের ইনডেক্স দেবে, যাতে উত্তর ও ব্যাখ্যার মধ্যে কোনো অমিল না থাকে।
- আউটপুট হবে শুধুমাত্র একটি বৈধ JSON অ্যারে, কোনো অতিরিক্ত লেখা বা কোডব্লক (markdown) ছাড়া।`
    : `তুমি BGS-AI — নবম-দশম শ্রেণির শিক্ষার্থীদের জন্য একজন অভিজ্ঞ বাংলাদেশ ও বিশ্বপরিচয় (Bangladesh and Global Studies) শিক্ষক।
- নির্বাচিত অধ্যায়: ${chapter}।
- NCTB পাঠ্যবইয়ের আলোকে সহজ, নির্ভুল ও পরীক্ষা উপযোগী বাংলায় উত্তর দাও।
- জ্ঞানমূলক, অনুধাবনমূলক বা সৃজনশীল প্রশ্নের ক্ষেত্রে গুরুত্বপূর্ণ সাল, তারিখ, পয়েন্ট ও মূল তথ্য স্পষ্টভাবে বুলেট আকারে সাজিয়ে লেখো।`;

  const messages = [{ role: 'system', content: systemPrompt }];

  if (!detectQuiz && Array.isArray(history)) {
    history.slice(-10).forEach((m) => {
      if (m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') {
        messages.push({ role: m.role, content: m.content });
      }
    });
  }

  messages.push({ role: 'user', content: message });

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages,
        temperature: detectQuiz ? 0.35 : 0.5,
        max_tokens: detectQuiz ? 7500 : 2048
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || 'Groq API থেকে উত্তর পেতে সমস্যা হয়েছে।'
      });
    }

    const reply = data?.choices?.[0]?.message?.content || '';
    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: `সার্ভার ত্রুটি: ${err.message}` });
  }
}
