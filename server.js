const express = require('express');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const cheerio = require('cheerio');
const Parser = require('rss-parser');

const app = express();
const parser = new Parser({
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
});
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

// ১. Gemini AI দিয়ে সরকারি, এনজিও ও প্রাইভেট নোটিশ যাচাই এবং বাংলা পোস্ট তৈরি
async function analyzeWithAI(rawTitle, orgName, sectorType, defaultCat) {
    const keywords = [
        'প্রশিক্ষণ', 'ট্রেনিং', 'কোর্স', 'ভর্তি', 'বৃত্তি', 'স্কলারশিপ', 'নিয়োগ', 'কর্মশালা',
        'training', 'course', 'admission', 'circular', 'fellowship', 'internship', 'bootcamp', 'skill'
    ];
    const hasKeyword = keywords.some(k => rawTitle.toLowerCase().includes(k));

    if (!GEMINI_API_KEY) {
        return {
            isValid: hasKeyword,
            title: `[${sectorType}] ${rawTitle}`,
            category: defaultCat,
            organization: orgName,
            location: 'সারাদেশ / বাংলাদেশ',
            deadline: 'বিজ্ঞপ্তি দেখুন'
        };
    }

    try {
        const prompt = `তুমি বাংলাদেশের সকল সেক্টরের (সরকারি, এনজিও/বেসরকারি, এবং প্রাইভেট) ট্রেনিং ও জব পোর্টালের প্রধান এডিটর।
        নিচের বিজ্ঞপ্তিটি পড়ে দেখো এটি কোনো ট্রেনিং, স্কিল কোর্স, ইন্টার্নশিপ, ওয়ার্কশপ বা চাকরির সার্কুলার কি না।
        বিজ্ঞপ্তি: "${rawTitle}"
        প্রতিষ্ঠান: "${orgName}"
        সেক্টর: "${sectorType}"
        
        শুধুমাত্র বিশুদ্ধ JSON ফরম্যাটে উত্তর দাও (অন্য কোনো কথা লিখবে না):
        {"isValid": true বা false (সাধারণ বদলি, ছুটি বা অফিস আদেশ হলে false দেবে; ট্রেনিং, কোর্স, ভর্তি বা চাকরি হলে true দেবে), "title": "আকর্ষণীয় বাংলা শিরোনাম", "category": "সরকারি ট্রেনিং অথবা ফ্রি আইটি ও জব অথবা কারিগরি প্রশিক্ষণ অথবা চাকরি", "organization": "${orgName} (${sectorType})", "location": "জেলা বা সারাদেশ", "deadline": "শেষ তারিখ বা চলমান"}`;

        const response = await axios.post(
            `https://googleapis.com{GEMINI_API_KEY}`,
            { contents: [{ parts: [{ text: prompt }] }] },
            { timeout: 12000 }
        );

        let aiText = response.data.candidates[0].content.parts[0].text;
        aiText = aiText.replace(/```json|```/g, '').trim();
        return JSON.parse(aiText);
    } catch (err) {
        return {
            isValid: hasKeyword,
            title: rawTitle,
            category: defaultCat,
            organization: `${orgName} (${sectorType})`,
            location: 'বাংলাদেশ',
            deadline: 'বিজ্ঞপ্তি দেখুন'
        };
    }
}

// ২. সরকারি, এনজিও এবং প্রাইভেট—সব সেক্টরের ওয়েবসাইট স্ক্র্যাপিং ইঞ্জিন
async function scrapeAllThreeSectors() {
    let allScraped = [];

    // ক) ওয়েব পেজ স্ক্র্যাপিং লিস্ট (সরকারি + এনজিও + প্রাইভেট ইনস্টিটিউট)
    const webPortals = [
        // --- সরকারি সেক্টর (Government) ---
        { url: 'https://dyd.gov.bd', base: 'https://dyd.gov.bd', org: 'যুব উন্নয়ন অধিদপ্তর', sector: 'সরকারি', cat: 'সরকারি ট্রেনিং' },
        { url: 'https://bitac.gov.bd', base: 'https://bitac.gov.bd', org: 'বিটাক (BITAC)', sector: 'সরকারি', cat: 'কারিগরি প্রশিক্ষণ' },
        { url: 'http://bmet.gov.bd', base: 'http://bmet.gov.bd', org: 'বিএমইটি (BMET)', sector: 'সরকারি', cat: 'কারিগরি প্রশিক্ষণ' },
        { url: 'https://bhtpa.gov.bd', base: 'https://bhtpa.gov.bd', org: 'বাংলাদেশ হাই-টেক পার্ক', sector: 'সরকারি', cat: 'ফ্রি আইটি ও জব' },
        { url: 'https://nsda.gov.bd', base: 'https://nsda.gov.bd', org: 'জাতীয় দক্ষতা উন্নয়ন কর্তৃপক্ষ', sector: 'সরকারি', cat: 'সরকারি ট্রেনিং' },
        { url: 'https://techedu.gov.bd', base: 'https://techedu.gov.bd', org: 'কারিগরি শিক্ষা অধিদপ্তর', sector: 'সরকারি', cat: 'কারিগরি প্রশিক্ষণ' },
        { url: 'https://dae.gov.bd', base: 'https://dae.gov.bd', org: 'কৃষি সম্প্রসারণ অধিদপ্তর', sector: 'সরকারি', cat: 'সরকারি ট্রেনিং' },

        // --- এনজিও ও বেসরকারি উন্নয়ন সংস্থা (Non-Government / NGO) ---
        { url: 'https://ucepbd.org', base: 'https://ucepbd.org', org: 'ইউসেপ বাংলাদেশ (UCEP)', sector: 'এনজিও', cat: 'কারিগরি প্রশিক্ষণ' },
        { url: 'https://brac.net', base: 'https://brac.net', org: 'ব্র্যাক (BRAC)', sector: 'এনজিও', cat: 'সরকারি ট্রেনিং' },
        { url: 'https://pksf.org.bd', base: 'https://pksf.org.bd', org: 'পিকেএসএফ (PKSF)', sector: 'এনজিও', cat: 'সরকারি ট্রেনিং' },
        { url: 'https://tmss-bd.org', base: 'https://tmss-bd.org', org: 'টিএমএসএস (TMSS)', sector: 'এনজিও', cat: 'সরকারি ট্রেনিং' },
        { url: 'https://asa.org.bd', base: 'https://asa.org.bd', org: 'আশা (ASA)', sector: 'এনজিও', cat: 'চাকরি' },

        // --- প্রাইভেট সেক্টর (Private) ---
        { url: 'https://bitm.org.bd', base: 'https://bitm.org.bd', org: 'বেসিস বিটম (BASIS-BITM)', sector: 'প্রাইভেট', cat: 'ফ্রি আইটি ও জব' }
    ];

    for (const site of webPortals) {
        try {
            const { data } = await axios.get(site.url, {
                timeout: 9000,
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
            });
            const $ = cheerio.load(data);

            $('table tbody tr a, .notice-board a, .course-title a, h3 a, h4 a, ul li a').slice(0, 8).each((i, el) => {
                const text = $(el).text().trim().replace(/\s+/g, ' ');
                let href = $(el).attr('href');
                if (href && !href.startsWith('http')) {
                    href = href.startsWith('/') ? site.base + href : site.base + '/' + href;
                }

                if (text.length > 14 && text.length < 220) {
                    allScraped.push({
                        rawTitle: text,
                        link: href || site.url,
                        org: site.org,
                        sector: site.sector,
                        cat: site.cat
                    });
                }
            });
        } catch (e) {
            console.log(`Skipped (${site.org})`);
        }
    }

    // খ) প্রাইভেট জব ও ট্রেনিং পোর্টাল RSS ফিড (Bdjobs ও রিমোট টেক)
    const rssPortals = [
        { url: 'https://bdjobs.com', org: 'বিডিজবস (Bdjobs)', sector: 'প্রাইভেট', cat: 'চাকরি' },
        { url: 'https://remotive.com', org: 'রিমোটিভ টেক', sector: 'প্রাইভেট', cat: 'ফ্রি আইটি ও জব' }
    ];

    for (const rss of rssPortals) {
        try {
            const feed = await parser.parseURL(rss.url);
            feed.items.slice(0, 5).forEach(item => {
                allScraped.push({
                    rawTitle: item.title.trim(),
                    link: item.link,
                    org: rss.org,
                    sector: rss.sector,
                    cat: rss.cat
                });
            });
        } catch (e) {
            console.log(`RSS Skipped (${rss.org})`);
        }
    }

    return allScraped;
}

// ৩. প্রতি ৩০ মিনিট পরপর স্বয়ংক্রিয় AI স্ক্যান ও পোস্টিং
async function runOmniSectorBot() {
    console.log('🌐 সরকারি, এনজিও ও প্রাইভেট সব সেক্টরের স্ক্যান শুরু হয়েছে...');
    let posts = readPosts();
    let addedCount = 0;

    const rawItems = await scrapeAllThreeSectors();

    for (const item of rawItems) {
        if (posts.some(p => p.link === item.link || p.title === item.rawTitle)) continue;

        const aiResult = await analyzeWithAI(item.rawTitle, item.org, item.sector, item.cat);

        if (aiResult && aiResult.isValid) {
            posts.unshift({
                id: Math.floor(Date.now() + Math.random() * 100000),
                title: aiResult.title,
                category: aiResult.category,
                organization: aiResult.organization,
                location: aiResult.location,
                deadline: aiResult.deadline,
                link: item.link,
                source: `🤖 AI (${item.sector})`
            });
            addedCount++;
        }
    }

    // সর্বশেষ ২৫০টি পোস্ট সংরক্ষণ করবে
    if (posts.length > 250) posts = posts.slice(0, 250);

    savePosts(posts);
    console.log(`✅ স্ক্যান সম্পন্ন! নতুন ${addedCount}টি সার্কুলার পোস্ট হয়েছে।`);
    return addedCount;
}

// API রাউটসমূহ
app.post('/api/admin-login', (req, res) => {
    if (req.body.password === ADMIN_PASS) res.json({ success: true });
    else res.status(401).json({ error: 'ভুল পাসওয়ার্ড!' });
});

app.post('/api/run-bot', async (req, res) => {
    if (req.body.password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });
    const count = await runOmniSectorBot();
    res.json({ message: `🌐 সরকারি, এনজিও ও প্রাইভেট সেক্টর স্ক্যান সম্পন্ন! নতুন ${count}টি সার্কুলার যুক্ত হয়েছে।` });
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

// ঠিক ৩০ মিনিট পরপর বট স্বয়ংক্রিয়ভাবে চলবে
setInterval(runOmniSectorBot, 30 * 60 * 1000);

app.listen(PORT, async () => {
