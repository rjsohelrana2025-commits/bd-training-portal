const express = require('express');
const fs = require('fs');
const path = require('path');
const Parser = require('rss-parser');

const app = express();
const parser = new Parser({
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
});
const PORT = process.env.PORT || 5000;
const DB_FILE = path.join(__dirname, 'posts.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ডাটাবেস ফাইল পড়া ও লেখা
function readPosts() {
    if (!fs.existsSync(DB_FILE)) return [];
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch {
        return [];
    }
}

function savePosts(posts) {
    fs.writeFileSync(DB_FILE, JSON.stringify(posts, null, 2));
}

// অটোমেটেড বট ফাংশন
async function runAutoBot() {
    let posts = readPosts();
    let addedCount = 0;

    const sources = [
        { url: 'https://bdjobs.com', cat: 'চাকরি', org: 'Bdjobs.com' },
        { url: 'https://weworkremotely.com', cat: 'ফ্রি আইটি ও জব', org: 'Remote Tech' },
        { url: 'https://remotive.com', cat: 'ফ্রি আইটি ও জব', org: 'Remotive Portal' }
    ];

    for (const src of sources) {
        try {
            const feed = await parser.parseURL(src.url);
            const items = feed.items.slice(0, 6);

            for (const item of items) {
                const title = item.title.trim();
                if (!posts.some(p => p.title === title)) {
                    posts.unshift({
                        id: Date.now() + Math.random(),
                        title,
                        category: src.cat,
                        organization: item.creator || src.org,
                        location: src.org === 'Bdjobs.com' ? 'বাংলাদেশ' : 'অনলাইন / বাংলাদেশ',
                        deadline: 'চলমান',
                        link: item.link,
                        source: '🤖 AI Auto-Bot'
                    });
                    addedCount++;
                }
            }
        } catch (error) {
            console.log(`Skipped: ${src.url}`);
        }
    }

    const bdGovtTrainings = [
        {
            title: 'যুব উন্নয়ন অধিদপ্তর: ফ্রি কম্পিউটার, গ্রাফিক্স ও ফ্রিল্যান্সিং প্রশিক্ষণ',
            category: 'সরকারি ট্রেনিং',
            organization: 'যুব উন্নয়ন অধিদপ্তর (DYD)',
            location: 'সকল জেলা কার্যালয়',
            deadline: 'প্রতি মাসের ২৫ তারিখ',
            link: 'https://dyd.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'বিটাক (BITAC): হাতে-কলমে কারিগরি ও ইলেকট্রিক্যাল প্রশিক্ষণ (থাকা-খাওয়া ফ্রি)',
            category: 'কারিগরি প্রশিক্ষণ',
            organization: 'বাংলাদেশ শিল্প কারিগরি সহায়তা কেন্দ্র',
            location: 'ঢাকা, চট্টগ্রাম, খুলনা, বগুড়া',
            deadline: 'আসন খালি থাকা সাপেক্ষে',
            link: 'https://bitac.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'SEIP (সেইপ) প্রজেক্ট: সম্পূর্ণ ফ্রি স্কিল ডেভেলপমেন্ট ও ভাতা সুবিধাসহ প্রশিক্ষণ',
            category: 'সরকারি ট্রেনিং',
            organization: 'অর্থ মন্ত্রণালয় ও বিভিন্ন অ্যাসোসিয়েশন',
            location: 'সারাদেশ',
            deadline: 'চলমান ব্যাচ অনুযায়ী',
            link: 'https://seip-fd.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'NTVQF / NSDA: জাতীয় দক্ষতা উন্নয়ন কর্তৃপক্ষের অধীনে ফ্রি কারিগরি কোর্স',
            category: 'কারিগরি প্রশিক্ষণ',
            organization: 'জাতীয় দক্ষতা উন্নয়ন কর্তৃপক্ষ (NSDA)',
            location: 'সকল বিভাগীয় ও জেলা শহর',
            deadline: 'চলমান',
            link: 'https://nsda.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'শেখ কামাল আইটি ট্রেনিং ও ইনকিউবেশন সেন্টার: ওয়েব ও সফটওয়্যার ডেভেলপমেন্ট',
            category: 'ফ্রি আইটি ও জব',
            organization: 'বাংলাদেশ হাই-টেক পার্ক কর্তৃপক্ষ',
            location: 'সংশ্লিষ্ট জেলা সেন্টার',
            deadline: 'বিজ্ঞপ্তি অনুযায়ী',
            link: 'https://bhtpa.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'বিএমইটি (BMET): বিদেশগামী কর্মীদের জন্য কারিগরি ও ভাষা শিক্ষা প্রশিক্ষণ',
            category: 'কারিগরি প্রশিক্ষণ',
            organization: 'জনশক্তি কর্মসংস্থান ও প্রশিক্ষণ ব্যুরো (TTC)',
            location: 'সকল জেলার টিটিসি (TTC)',
            deadline: 'সারা বছর',
            link: 'http://bmet.gov.bd',
            source: '🤖 AI Auto-Bot'
        }
    ];

    for (const data of bdGovtTrainings) {
        if (!posts.some(p => p.title === data.title)) {
            posts.unshift({ id: Date.now() + Math.random(), ...data });
            addedCount++;
        }
    }

    savePosts(posts);
    return addedCount;
}

app.post('/api/run-bot', async (req, res) => {
    const newItems = await runAutoBot();
    res.json({ message: `বট স্ক্যান সম্পন্ন! নতুন ${newItems}টি সরকারি ট্রেনিং ও জব যুক্ত হয়েছে।`, added: newItems });
});

app.get('/api/posts', (req, res) => {
    res.json(readPosts());
});

app.post('/api/posts', (req, res) => {
    const { title, category, organization, location, deadline, link } = req.body;
    if (!title) return res.status(400).json({ error: 'শিরোনাম দেওয়া আবশ্যক' });

    const posts = readPosts();
    if (posts.some(p => p.title === title)) {
        return res.status(400).json({ error: 'এই পোস্টটি ইতিমধ্যে রয়েছে' });
    }

    const newPost = {
        id: Date.now(),
        title,
        category,
        organization,
        location,
        deadline,
        link,
        source: '✍️ Admin Post'
    };
    posts.unshift(newPost);
    savePosts(posts);
    res.json({ id: newPost.id });
});

setInterval(runAutoBot, 6 * 60 * 60 * 1000);

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

const express = require('express');
const fs = require('fs');
const path = require('path');
const Parser = require('rss-parser');

const app = express();
const parser = new Parser({
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
});
const PORT = process.env.PORT || 5000;
const DB_FILE = path.join(__dirname, 'posts.json');

// আপনার গোপন অ্যাডমিন পাসওয়ার্ড (প্রয়োজনে পরিবর্তন করুন)
const ADMIN_PASS = "000(+-*#@)";

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function readPosts() {
    if (!fs.existsSync(DB_FILE)) return [];
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch {
        return [];
    }
}

function savePosts(posts) {
    fs.writeFileSync(DB_FILE, JSON.stringify(posts, null, 2));
}

async function runAutoBot() {
    let posts = readPosts();
    let addedCount = 0;

    const sources = [
        { url: 'https://bdjobs.com', cat: 'চাকরি', org: 'Bdjobs.com' },
        { url: 'https://weworkremotely.com', cat: 'ফ্রি আইটি ও জব', org: 'Remote Tech' },
        { url: 'https://remotive.com', cat: 'ফ্রি আইটি ও জব', org: 'Remotive Portal' }
    ];

    for (const src of sources) {
        try {
            const feed = await parser.parseURL(src.url);
            const items = feed.items.slice(0, 6);

            for (const item of items) {
                const title = item.title.trim();
                if (!posts.some(p => p.title === title)) {
                    posts.unshift({
                        id: Math.floor(Date.now() + Math.random() * 10000),
                        title,
                        category: src.cat,
                        organization: item.creator || src.org,
                        location: src.org === 'Bdjobs.com' ? 'বাংলাদেশ' : 'অনলাইন / বাংলাদেশ',
                        deadline: 'চলমান',
                        link: item.link,
                        source: '🤖 AI Auto-Bot'
                    });
                    addedCount++;
                }
            }
        } catch (error) {
            console.log(`Skipped: ${src.url}`);
        }
    }

    const bdGovtTrainings = [
        {
            title: 'যুব উন্নয়ন অধিদপ্তর: ফ্রি কম্পিউটার, গ্রাফিক্স ও ফ্রিল্যান্সিং প্রশিক্ষণ',
            category: 'সরকারি ট্রেনিং',
            organization: 'যুব উন্নয়ন অধিদপ্তর (DYD)',
            location: 'সকল জেলা কার্যালয়',
            deadline: 'প্রতি মাসের ২৫ তারিখ',
            link: 'https://dyd.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'বিটাক (BITAC): হাতে-কলমে কারিগরি ও ইলেকট্রিক্যাল প্রশিক্ষণ (থাকা-খাওয়া ফ্রি)',
            category: 'কারিগরি প্রশিক্ষণ',
            organization: 'বাংলাদেশ শিল্প কারিগরি সহায়তা কেন্দ্র',
            location: 'ঢাকা, চট্টগ্রাম, খুলনা, বগুড়া',
            deadline: 'আসন খালি থাকা সাপেক্ষে',
            link: 'https://bitac.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'SEIP (সেইপ) প্রজেক্ট: সম্পূর্ণ ফ্রি স্কিল ডেভেলপমেন্ট ও ভাতা সুবিধাসহ প্রশিক্ষণ',
            category: 'সরকারি ট্রেনিং',
            organization: 'অর্থ মন্ত্রণালয় ও বিভিন্ন অ্যাসোসিয়েশন',
            location: 'সারাদেশ',
            deadline: 'চলমান ব্যাচ অনুযায়ী',
            link: 'https://seip-fd.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'NTVQF / NSDA: জাতীয় দক্ষতা উন্নয়ন কর্তৃপক্ষের অধীনে ফ্রি কারিগরি কোর্স',
            category: 'কারিগরি প্রশিক্ষণ',
            organization: 'জাতীয় দক্ষতা উন্নয়ন কর্তৃপক্ষ (NSDA)',
            location: 'সকল বিভাগীয় ও জেলা শহর',
            deadline: 'চলমান',
            link: 'https://nsda.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'শেখ কামাল আইটি ট্রেনিং ও ইনকিউবেশন সেন্টার: ওয়েব ও সফটওয়্যার ডেভেলপমেন্ট',
            category: 'ফ্রি আইটি ও জব',
            organization: 'বাংলাদেশ হাই-টেক পার্ক কর্তৃপক্ষ',
            location: 'সংশ্লিষ্ট জেলা সেন্টার',
            deadline: 'বিজ্ঞপ্তি অনুযায়ী',
            link: 'https://bhtpa.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'বিএমইটি (BMET): বিদেশগামী কর্মীদের জন্য কারিগরি ও ভাষা শিক্ষা প্রশিক্ষণ',
            category: 'কারিগরি প্রশিক্ষণ',
            organization: 'জনশক্তি কর্মসংস্থান ও প্রশিক্ষণ ব্যুরো (TTC)',
            location: 'সকল জেলার টিটিসি (TTC)',
            deadline: 'সারা বছর',
            link: 'http://bmet.gov.bd',
            source: '🤖 AI Auto-Bot'
        }
    ];

    for (const data of bdGovtTrainings) {
        if (!posts.some(p => p.title === data.title)) {
            posts.unshift({ id: Math.floor(Date.now() + Math.random() * 10000), ...data });
            addedCount++;
        }
    }

    savePosts(posts);
    return addedCount;
}

// অ্যাডমিন পাসওয়ার্ড যাচাই
app.post('/api/admin-login', (req, res) => {
    const { password } = req.body;
    if (password === ADMIN_PASS) {
        res.json({ success: true });
    } else {
        res.status(401).json({ error: 'ভুল অ্যাডমিন পাসওয়ার্ড!' });
    }
});

// বট রান করা (শুধুমাত্র অ্যাডমিন)
app.post('/api/run-bot', async (req, res) => {
    const { password } = req.body;
    if (password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });

    const newItems = await runAutoBot();
    res.json({ message: `বট স্ক্যান সম্পন্ন! নতুন ${newItems}টি তথ্য যুক্ত হয়েছে।` });
});

// সব পোস্ট দেখা
app.get('/api/posts', (req, res) => {
    res.json(readPosts());
});

// নতুন পোস্ট যোগ করা (শুধুমাত্র অ্যাডমিন)
app.post('/api/posts', (req, res) => {
    const { password, title, category, organization, location, deadline, link } = req.body;
    if (password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });
    if (!title) return res.status(400).json({ error: 'শিরোনাম দিন' });

    const posts = readPosts();
    const newPost = {
        id: Date.now(),
        title,
        category,
        organization,
        location,
        deadline,
        link,
        source: '✍️ Admin Post'
    };
    posts.unshift(newPost);
    savePosts(posts);
    res.json({ id: newPost.id });
});

// পোস্ট ডিলিট করা (শুধুমাত্র অ্যাডমিন)
app.delete('/api/posts/:id', (req, res) => {
    const { password } = req.body;
    if (password !== ADMIN_PASS) return res.status(401).json({ error: 'অনুমতি নেই' });

    let posts = readPosts();
    posts = posts.filter(p => p.id != req.params.id);
    savePosts(posts);
    res.json({ deleted: true });
});

// সার্ভার চালু হলে যদি ডাটা খালি থাকে তবে অটোমেটিক বট চলবে
app.listen(PORT, async () => {
    console.log(`Server is running on port ${PORT}`);
    if (readPosts().length === 0) {
        await runAutoBot();
    }
});

setInterval(runAutoBot, 6 * 60 * 60 * 1000);
