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

// ১. Gemini AI দিয়ে পুরো সার্কুলারের বিস্তারিত আর্টিকেল তৈরি করা
async function generateFullCircularWithAI(rawTitle, orgName, sectorType, defaultCat, link) {
    const keywords = [
        'প্রশিক্ষণ', 'ট্রেনিং', 'কোর্স', 'ভর্তি', 'বৃত্তি', 'স্কলারশিপ', 'নিয়োগ', 'কর্মশালা',
        'training', 'course', 'admission', 'circular', 'fellowship', 'internship', 'bootcamp', 'skill'
    ];
    const hasKeyword = keywords.some(k => rawTitle.toLowerCase().includes(k));

    if (!GEMINI_API_KEY) {
        return {
            isValid: hasKeyword,
            title: rawTitle,
            category: defaultCat,
            organization: `${orgName} (${sectorType})`,
            location: 'সারাদেশ / বাংলাদেশ',
            deadline: 'বিজ্ঞপ্তি দেখুন',
            fullDetails: `প্রতিষ্ঠান: ${orgName}\nবিষয়: ${rawTitle}\n\nএই প্রশিক্ষণ বা নিয়োগ বিজ্ঞপ্তিটি ${orgName} কর্তৃক প্রকাশিত হয়েছে। আগ্রহী প্রার্থীদের নির্ধারিত সময়ের মধ্যে অফিসিয়াল ওয়েবসাইটের মাধ্যমে আবেদন করার জন্য অনুরোধ করা হচ্ছে।`
        };
    }

    try {
        const prompt = `তুমি বাংলাদেশের একজন দক্ষ জব ও ট্রেনিং পোর্টাল সাংবাদিক। নিচের সার্কুলারটি পড়ে একটি পূর্ণাঙ্গ, তথ্যবহুল এবং সহজবোধ্য বাংলা সার্কুলার পোস্ট তৈরি করো যাতে পাঠক সবকিছু বিস্তারিত বুঝতে পারে।
        
        মূল শিরোনাম: "${rawTitle}"
        প্রতিষ্ঠান: "${orgName}"
        সেক্টর: "${sectorType}"
        
        শুধুমাত্র বিশুদ্ধ JSON ফরম্যাটে উত্তর দাও (বাইরে কোনো কথা লিখবে না):
        {
          "isValid": true বা false (সাধারণ বদলি বা ছুটি হলে false দেবে; ট্রেনিং, কোর্স, ভর্তি বা চাকরি হলে true দেবে),
          "title": "আকর্ষণীয় ও পূর্ণাঙ্গ বাংলা শিরোনাম",
          "category": "সরকারি ট্রেনিং অথবা ফ্রি আইটি ও জব অথবা কারিগরি প্রশিক্ষণ অথবা চাকরি",
          "organization": "${orgName} (${sectorType})",
          "location": "প্রশিক্ষণ বা কর্মস্থলের স্থান",
          "deadline": "আবেদনের শেষ সময় বা চলমান",
          "fullDetails": "এখানে ৪-৫ প্যারায় সুন্দর করে বাংলায় বিস্তারিত সার্কুলারটি লিখবে। এর মধ্যে থাকবে: ১) সংক্ষিপ্ত বিবরণ, ২) কারা আবেদন করতে পারবেন (যোগ্যতা), ৩) প্রশিক্ষণের সুবিধা বা সুযোগ-সুবিধা, এবং ৪) আবেদন করার নিয়মাবলি।"
        }`;

        const response = await axios.post(
            `https://googleapis.com{GEMINI_API_KEY}`,
            { contents: [{ parts: [{ text: prompt }] }] },
            { timeout: 15000 }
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
            deadline: 'বিজ্ঞপ্তি দেখুন',
            fullDetails: `${orgName}-এর অধীনে "${rawTitle}" শীর্ষক বিজ্ঞপ্তি প্রকাশিত হয়েছে। বিস্তারিত তথ্য ও আবেদনের নিয়মাবলি জানতে নিচের অফিসিয়াল লিংকে ভিজিট করুন।`
        };
    }
}

// ২. সরকারি, এনজিও এবং প্রাইভেট ওয়েবসাইট স্ক্র্যাপিং ইঞ্জিন
async function scrapeAllSectors() {
    let allScraped = [];

    const webPortals = [
        // সরকারি সেক্টর
        { url: 'https://dyd.gov.bd', base: 'https://dyd.gov.bd', org: 'যুব উন্নয়ন অধিদপ্তর', sector: 'সরকারি', cat: 'সরকারি ট্রেনিং' },
        { url: 'https://bitac.gov.bd', base: 'https://bitac.gov.bd', org: 'বিটাক (BITAC)', sector: 'সরকারি', cat: 'কারিগরি প্রশিক্ষণ' },
        { url: 'http://bmet.gov.bd', base: 'http://bmet.gov.bd', org: 'বিএমইটি (BMET)', sector: 'সরকারি', cat: 'কারিগরি প্রশিক্ষণ' },
        { url: 'https://bhtpa.gov.bd', base: 'https://bhtpa.gov.bd', org: 'বাংলাদেশ হাই-টেক পার্ক', sector: 'সরকারি', cat: 'ফ্রি আইটি ও জব' },
        { url: 'https://nsda.gov.bd', base: 'https://nsda.gov.bd', org: 'জাতীয় দক্ষতা উন্নয়ন কর্তৃপক্ষ', sector: 'সরকারি', cat: 'সরকারি ট্রেনিং' },
        { url: 'https://techedu.gov.bd', base: 'https://techedu.gov.bd', org: 'কারিগরি শিক্ষা অধিদপ্তর', sector: 'সরকারি', cat: 'কারিগরি প্রশিক্ষণ' },
        { url: 'https://dae.gov.bd', base: 'https://dae.gov.bd', org: 'কৃষি সম্প্রসারণ অধিদপ্তর', sector: 'সরকারি', cat: 'সরকারি ট্রেনিং' },

        // এনজিও সেক্টর
        { url: 'https://ucepbd.org', base: 'https://ucepbd.org', org: 'ইউসেপ বাংলাদেশ (UCEP)', sector: 'এনজিও', cat: 'কারিগরি প্রশিক্ষণ' },
        { url: 'https://brac.net', base: 'https://brac.net', org: 'ব্র্যাক (BRAC)', sector: 'এনজিও', cat: 'সরকারি ট্রেনিং' },
        { url: 'https://pksf.org.bd', base: 'https://pksf.org.bd', org: 'পিকেএসএফ (PKSF)', sector: 'এনজিও', cat: 'সরকারি ট্রেনিং' },

        // প্রাইভেট সেক্টর
        { url: 'https://bitm.org.bd', base: 'https://bitm.org.bd', org: 'বেসিস বিটম (BASIS-BITM)', sector: 'প্রাইভেট', cat: 'ফ্রি আইটি ও জব' }
    ];

    for (const site of webPortals) {
        try {
            const { data } = await axios.get(site.url, {
                timeout: 9000,
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
            });
            const $ = cheerio.load(data);

            $('table tbody tr a, .notice-board a, .course-title a, h3 a, ul li a').slice(0, 6).each((i, el) => {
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

    // প্রাইভেট জব ফিড
    try {
        const feed = await parser.parseURL('https://remotive.com');
        feed.items.slice(0, 3).forEach(item => {
            allScraped.push({
                rawTitle: item.title.trim(),
                link: item.link,
                org: 'রিমোটিভ টেক',
                sector: 'প্রাইভেট',
                cat: 'ফ্রি আইটি ও জব'
            });
        });
    } catch (e) {}

    return allScraped;
}

// ৩. প্রতি ৩০ মিনিট পরপর AI বট ইঞ্জিন
async function runFullWriterBot() {
    console.log('🧠 AI বট সার্কুলার সংগ্রহ ও বিস্তারিত আর্টিকেল লেখা শুরু করেছে...');
    let posts = readPosts();
    let addedCount = 0;

    const rawItems = await scrapeAllSectors();

    for (const item of rawItems) {
        if (posts.some(p => p.link === item.link || p.title === item.rawTitle)) continue;

        const aiData = await generateFullCircularWithAI(item.rawTitle, item.org, item.sector, item.cat, item.link);

        if (aiData && aiData.isValid) {
            posts.unshift({
                id: Math.floor(Date.now() + Math.random() * 100000),
                title: aiData.title,
                category: aiData.category,
                organization: aiData.organization,
                location: aiData.location,
                deadline: aiData.deadline,
                fullDetails: aiData.fullDetails,
                link: item.link,
                date: new Date().toLocaleDateString('bn-BD'),
                source: `🤖 AI (${item.sector})`
            });
            addedCount++;
            // প্রতিটি AI রিকোয়েস্টের মাঝে ১ সেকেন্ড বিরতি যাতে API লিমিট না ছাড়ায়
            await new Promise(r => setTimeout(r, 1000));
        }
    }

    if (posts.length > 200) posts = posts.slice(0, 200);
    savePosts(posts);
    console.log(`✅ সম্পন্ন! নতুন ${addedCount}টি পূর্ণাঙ্গ সার্কুলার লেখা ও পোস্ট হয়েছে।`);
    return addedCount;
}

// API রাউটসমূহ
app.post('/api/admin-login', (req, res) => {
    if (req.body.password === ADMIN_PASS) res.json({ success: true });
    else res.status(401).json({ error: 'ভুল পাসওয়ার্ড!' });
});

app.post('/api/run-bot', async (req, res) => {
    if (req.body.password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });
    const count = await runFullWriterBot();
    res.json({ message: `🧠 AI বট স্ক্যান সম্পন্ন! নতুন ${count}টি পূর্ণাঙ্গ সার্কুলার লিখে পোস্ট করা হয়েছে।` });
});

app.get('/api/posts', (req, res) => res.json(readPosts()));

app.post('/api/posts', (req, res) => {
    const { password, title, category, organization, location, deadline, fullDetails, link } = req.body;
    if (password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });
    const posts = readPosts();
    posts.unshift({
        id: Date.now(),
        title,
        category,
        organization,
        location,
        deadline,
        fullDetails: fullDetails || title,
        link,
        date: new Date().toLocaleDateString('bn-BD'),
        source: '✍️ Admin'
    });
    savePosts(posts);
    res.json({ success: true });
});

app.delete('/api/posts/:id', (req, res) => {
    if (req.body.password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });


-

#### ২. `public/index.html` (পুরো সার্কুলার পড়ার জন্য রিডার মোডাল যুক্ত করা হয়েছে)
GitHub-এ `public/index.html` ওপেন করে **`Ctrl + A` -> `Delete`** দিয়ে আগের সব লেখা মুছে নিচের কোডটি পেস্ট করে **Commit changes** দিন:

```html
<!DOCTYPE html>
<html lang="bn">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>বাংলাদেশ ট্রেনিং ও জব পোর্টাল | সরকারি, এনজিও ও প্রাইভেট সার্কুলার</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <nav class="navbar">
        <div class="nav-container">
            <span class="logo">🇧🇩 <b>BD</b> Skill & Job Portal</span>
            <div class="nav-actions">
                <button class="saved-toggle-btn" onclick="toggleSavedView()" id="savedViewBtn">❤️ সেভ করা (<span id="savedCount">0</span>)</button>
                <button class="admin-login-btn" onclick="openAdminModal()" id="adminBtn">🔐 অ্যাডমিন</button>
            </div>
        </div>
    </nav>

    <header class="hero">
        <div class="hero-content">
            <h1>দেশের সকল সরকারি, এনজিও ও প্রাইভেট ট্রেনিং সার্কুলার এক ঠিকানায়</h1>
            <p>AI বটের মাধ্যমে সংগৃহীত বিস্তারিত প্রশিক্ষণ ও চাকরির বিজ্ঞপ্তি পড়ুন এবং সরাসরি আবেদন করুন</p>
            
            <div class="hero-stats">
                <div class="stat-pill">📚 মোট সার্কুলার: <b id="totalCount">0</b>টি</div>
                <div class="stat-pill">🏛️ সরকারি ট্রেনিং: <b id="govtCount">0</b>টি</div>
                <div class="stat-pill">💼 চাকরি ও আইটি: <b id="jobCount">0</b>টি</div>
            </div>

            <div id="adminControls" class="admin-bar hidden">
                <button id="botBtn" class="bot-btn" onclick="triggerBot()">🤖 AI বট দিয়ে নতুন সার্কুলার আনুন</button>
                <button class="add-btn" onclick="toggleForm()">➕ নিজে সার্কুলার লিখুন</button>
                <button class="logout-admin-btn" onclick="adminLogout()">লগআউট</button>
            </div>
            <p id="botStatus" class="bot-status"></p>
        </div>
    </header>

    <main class="container">
        <!-- অ্যাডমিন ম্যানুয়াল পোস্ট ফর্ম -->
        <div id="postForm" class="post-form hidden">
            <h3>✍️ নতুন ট্রেনিং বা চাকরির সার্কুলার লিখুন</h3>
            <input type="text" id="title" placeholder="সার্কুলারের শিরোনাম লিখুন...">
            <div class="form-grid">
                <select id="category">
                    <option value="সরকারি ট্রেনিং">🏛️ সরকারি ট্রেনিং</option>
                    <option value="ফ্রি আইটি ও জব">💻 ফ্রি আইটি ও জব</option>
                    <option value="চাকরি">💼 চাকরি</option>
                    <option value="কারিগরি প্রশিক্ষণ">🛠️ কারিগরি প্রশিক্ষণ</option>
                </select>
                <input type="text" id="organization" placeholder="প্রতিষ্ঠানের নাম">
                <input type="text" id="location" placeholder="জেলা / স্থান">
                <input type="text" id="deadline" placeholder="আবেদনের শেষ সময়">
                <input type="url" id="link" placeholder="অফিসিয়াল লিংক (https://...)">
            </div>
            <textarea id="fullDetails" rows="5" placeholder="এখানে পুরো সার্কুলারটি বিস্তারিত লিখুন (যোগ্যতা, সুবিধা, আবেদনের নিয়ম)..."></textarea>
            <button class="submit-btn" onclick="addManualPost()">পাবলিশ করুন</button>
        </div>

        <!-- সার্চ এবং ফিল্টার -->
        <div class="search-section">
            <input type="text" id="searchInput" placeholder="🔍 কোর্সের নাম, জেলা বা প্রতিষ্ঠান লিখে খুঁজুন..." oninput="filterPosts()">
            <select id="categoryFilter" onchange="filterPosts()">
                <option value="all">সকল ক্যাটাগরি</option>
                <option value="সরকারি ট্রেনিং">🏛️ সরকারি ট্রেনিং</option>
                <option value="ফ্রি আইটি ও জব">💻 ফ্রি আইটি ও জব</option>
                <option value="চাকরি">💼 চাকরি</option>
                <option value="কারিগরি প্রশিক্ষণ">🛠️ কারিগরি প্রশিক্ষণ</option>
            </select>
        </div>

        <!-- সার্কুলার কার্ড গ্রিড -->
        <div id="postsContainer" class="posts-grid"></div>
    </main>

    <!-- বিস্তারিত সার্কুলার পড়ার পপ-আপ (Article Reader Modal) -->
    <div id="articleModal" class="modal hidden" onclick="if(event.target===this) closeArticleModal()">
        <div class="article-box">
            <div class="article-header">
                <span id="artCategory" class="cat-tag"></span>
                <button class="close-art-btn" onclick="closeArticleModal()">✕ বন্ধ করুন</button>
            </div>
            <h2 id="artTitle"></h2>
            <div class="art-meta">
                <span>🏢 <b>প্রতিষ্ঠান:</b> <span id="artOrg"></span></span>
                <span>📍 <b>স্থান:</b> <span id="artLoc"></span></span>
                <span>⏰ <b>শেষ সময়:</b> <span id="artDeadline"></span></span>
                <span>📅 <b>প্রকাশিত:</b> <span id="artDate"></span></span>
            </div>
            <div id="artBody" class="art-body"></div>
            <div class="art-footer">
                <a id="artLink" href="#" target="_blank" class="apply-link">🔗 মূল ওয়েবসাইটে গিয়ে আবেদন করুন ↗</a>
            </div>
        </div>
    </div>

    <!-- অ্যাডমিন পাসওয়ার্ড পপ-আপ -->
    <div id="adminModal" class="modal hidden">
        <div class="modal-box">
            <h3>🔐 অ্যাডমিন লগইন</h3>
            <p>AI বট পরিচালনা ও পোস্ট করার জন্য পাসওয়ার্ড দিন</p>
            <input type="password" id="adminPassInput" placeholder="অ্যাডমিন পাসওয়ার্ড...">
            <div class="modal-btns">
                <button onclick="verifyAdmin()" class="submit-btn">প্রবেশ করুন</button>
                <button onclick="closeAdminModal()" class="cancel-btn">বাতিল</button>
            </div>
        </div>
    </div>

    <footer>
        <p>© ২০২৬ বাংলাদেশ ট্রেনিং ও জব পোর্টাল | AI পরিচালিত দেশের সকল সেক্টরের প্রশিক্ষণ তথ্যকেন্দ্র</p>
    </footer>

    <script src="app.js"></script>
