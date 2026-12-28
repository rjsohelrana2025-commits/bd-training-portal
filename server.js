const express = require('express');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const cheerio = require('cheerio');
const Parser = require('rss-parser');

const app = express();
const parser = new Parser();
const PORT = process.env.PORT || 5000;
const DB_FILE = path.join(__dirname, 'posts.json');
const ADMIN_PASS = "12345";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function readPosts() {
    if (!fs.existsSync(DB_FILE)) return [];
    try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return []; }
}

function savePosts(posts) {
    fs.writeFileSync(DB_FILE, JSON.stringify(posts, null, 2));
}

// ১. AI দিয়ে কাঁচা সার্কুলারকে প্রফেশনাল বাংলা পোস্টে রূপান্তর করা
async function processWithAI(rawTitle, rawLink, defaultCat) {
    if (!GEMINI_API_KEY) {
        return {
            title: rawTitle,
            category: defaultCat,
            organization: 'অনলাইন সার্কুলার',
            location: 'বাংলাদেশ',
            deadline: 'বিজ্ঞপ্তি দেখুন'
        };
    }

    try {
        const prompt = `তুমি বাংলাদেশের একজন ট্রেনিং ও জব পোর্টাল এডিটর। নিচের সার্কুলার শিরোনামটি পড়ে JSON ফরম্যাটে বাংলায় তথ্য দাও। কোনো বাড়তি লেখা লিখবে না, শুধু বিশুদ্ধ JSON দেবে:
        শিরোনাম: "${rawTitle}"
        ফরম্যাট: {"title": "আকর্ষণীয় বাংলা শিরোনাম", "category": "সরকারি ট্রেনিং অথবা চাকরি অথবা ফ্রি আইটি ও জব", "organization": "প্রতিষ্ঠানের নাম", "location": "স্থান বা বাংলাদেশ", "deadline": "শেষ সময় বা চলমান"}`;

        const response = await axios.post(
            `https://googleapis.com{GEMINI_API_KEY}`,
            { contents: [{ parts: [{ text: prompt }] }] }
        );

        let aiText = response.data.candidates[0].content.parts[0].text;
        aiText = aiText.replace(/```json|```/g, '').trim();
        return JSON.parse(aiText);
    } catch (err) {
        return {
            title: rawTitle,
            category: defaultCat,
            organization: 'সংশ্লিষ্ট কর্তৃপক্ষ',
            location: 'বাংলাদেশ',
            deadline: 'চলমান'
        };
    }
}

// ২. লাইভ ওয়েব স্ক্র্যাপার (সরকারি ওয়েবসাইট থেকে নোটিশ সংগ্রহ)
async function scrapeWebsites() {
    let scrapedItems = [];
    
    // সরকারি নোটিশ বোর্ড স্ক্র্যাপিং উদাহরণ (যুব উন্নয়ন ও বিটাক)
    const targetSites = [
        { url: 'https://dyd.gov.bd', base: 'https://dyd.gov.bd', cat: 'সরকারি ট্রেনিং' },
        { url: 'https://bitac.gov.bd', base: 'https://bitac.gov.bd', cat: 'কারিগরি প্রশিক্ষণ' }
    ];

    for (const site of targetSites) {
        try {
            const { data } = await axios.get(site.url, { timeout: 8000 });
            const $ = cheerio.load(data);
            
            $('table tr a').slice(0, 4).each((i, el) => {
                const text = $(el).text().trim();
                let href = $(el).attr('href');
                if (href && !href.startsWith('http')) href = site.base + href;
                
                if (text.length > 10) {
                    scrapedItems.push({ rawTitle: text, link: href || site.url, cat: site.cat });
                }
            });
        } catch (e) {
            console.log(`Live scrape skipped for ${site.url}`);
        }
    }

    // পাশাপাশি লাইভ জব ফিড থেকেও তথ্য আনবে
    try {
        const feed = await parser.parseURL('https://remotive.com');
        feed.items.slice(0, 3).forEach(item => {
            scrapedItems.push({ rawTitle: item.title, link: item.link, cat: 'ফ্রি আইটি ও জব' });
        });
    } catch (e) {}

    return scrapedItems;
}

// ৩. সম্পূর্ণ অটোমেটেড AI বট ইঞ্জিন
async function runFullAIBot() {
    console.log('🤖 AI বট লাইভ ওয়েবসাইট স্ক্যান ও প্রসেসিং শুরু করেছে...');
    let posts = readPosts();
    let addedCount = 0;

    const rawItems = await scrapeWebsites();

    for (const item of rawItems) {
        // আগে থেকে পোস্ট করা থাকলে স্কিপ করবে
        if (posts.some(p => p.link === item.link || p.title === item.rawTitle)) continue;

        // AI দিয়ে তথ্য সাজিয়ে নেওয়া
        const structuredData = await processWithAI(item.rawTitle, item.link, item.cat);

        posts.unshift({
            id: Math.floor(Date.now() + Math.random() * 10000),
            title: structuredData.title,
            category: structuredData.category,
            organization: structuredData.organization,
            location: structuredData.location,
            deadline: structuredData.deadline,
            link: item.link,
            source: '🧠 Gemini AI Bot'
        });
        addedCount++;
    }

    savePosts(posts);
    console.log(`✅ AI বট কাজ শেষ করেছে। নতুন ${addedCount}টি সার্কুলার পোস্ট হয়েছে।`);
    return addedCount;
}

// API রাউটসমূহ
app.post('/api/admin-login', (req, res) => {
    if (req.body.password === ADMIN_PASS) res.json({ success: true });
    else res.status(401).json({ error: 'ভুল পাসওয়ার্ড!' });
});

app.post('/api/run-bot', async (req, res) => {
    if (req.body.password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });
    const count = await runFullAIBot();
    res.json({ message: `🧠 AI বট স্ক্যান সম্পন্ন! নতুন ${count}টি সার্কুলার প্রসেস করে পোস্ট করা হয়েছে।` });
});

app.get('/api/posts', (req, res) => res.json(readPosts()));

app.post('/api/posts', (req, res) => {
    const { password, title, category, organization, location, deadline, link } = req.body;
    if (password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });
    const posts = readPosts();
    posts.unshift({ id: Date.now(), title, category, organization, location, deadline, link, source: '✍️ Admin' });
    savePosts(posts);
    res.json({ success: true });
});

app.delete('/api/posts/:id', (req, res) => {
    if (req.body.password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });
    savePosts(readPosts().filter(p => p.id != req.params.id));
    res.json({ deleted: true });
});

// প্রতি ৪ ঘণ্টা পরপর AI বট নিজে থেকেই চলবে
setInterval(runFullAIBot, 4 * 60 * 60 * 1000);

app.listen(PORT, () => console.log(`AI Portal running on port ${PORT}`));
