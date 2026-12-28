const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const Parser = require('rss-parser');

const app = express();
const parser = new Parser();
const PORT = 5000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./portal.db');

// ডাটাবেস টেবিল তৈরি
db.run(`CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL,
    organization TEXT,
    location TEXT,
    deadline TEXT,
    link TEXT,
    source TEXT DEFAULT 'Admin',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// ১. অটোমেটেড বট ফাংশন (যা অনলাইন সোর্স থেকে তথ্য খুঁজে ডাটাবেসে পোস্ট করবে)
async function runAutoBot() {
    let addedCount = 0;
    console.log('🤖 বট নতুন ট্রেনিং ও চাকরির তথ্য খুঁজছে...');

    // পাবলিক RSS ফিড সোর্স (এখানে আপনি ভবিষ্যতে আরও সোর্স লিংক যোগ করতে পারবেন)
    const sources = [
        { url: 'https://weworkremotely.com', cat: 'চাকরি', org: 'Remote Tech' },
        { url: 'https://remotive.com', cat: 'ফ্রি আইটি ও জব', org: 'Remotive Portal' }
    ];

    for (const src of sources) {
        try {
            const feed = await parser.parseURL(src.url);
            // প্রতিটি সোর্স থেকে সর্বশেষ ৫টি পোস্ট সংগ্রহ করবে
            const items = feed.items.slice(0, 5);

            for (const item of items) {
                await new Promise((resolve) => {
                    db.run(
                        `INSERT OR IGNORE INTO posts (title, category, organization, location, deadline, link, source) 
                         VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        [
                            item.title,
                            src.cat,
                            item.creator || src.org,
                            'অনলাইন / বাংলাদেশ',
                            'চলমান',
                            item.link,
                            '🤖 AI Auto-Bot'
                        ],
                        function (err) {
                            if (!err && this.changes > 0) addedCount++;
                            resolve();
                        }
                    );
                });
            }
        } catch (error) {
            console.log(`সোর্স লোড হতে সমস্যা হয়েছে: ${src.url}`);
        }
    }

    // বাংলাদেশের কিছু পরিচিত সরকারি/বেসরকারি ট্রেনিং ডেমো ডাটা (প্রথমবার বট চালালে যুক্ত হবে)
    const bdSampleData = [
        {
            title: 'যুব উন্নয়ন অধিদপ্তর: ফ্রি কম্পিউটার ও ফ্রিল্যান্সিং প্রশিক্ষণ কোর্স',
            category: 'সরকারি ট্রেনিং',
            organization: 'যুব উন্নয়ন অধিদপ্তর',
            location: 'সকল জেলা কার্যালয়',
            deadline: 'প্রতি মাসের ২৫ তারিখ',
            link: 'https://dyd.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'বিটাক (BITAC): হাতে-কলমে কারিগরি ও ইলেকট্রিক্যাল প্রশিক্ষণ (থাকা-খাওয়া ফ্রি)',
            category: 'সরকারি ট্রেনিং',
            organization: 'বাংলাদেশ শিল্প কারিগরি সহায়তা কেন্দ্র',
            location: 'ঢাকা, চট্টগ্রাম, খুলনা, বগুড়া',
            deadline: 'আসন খালি থাকা সাপেক্ষে',
            link: 'https://bitac.gov.bd',
            source: '🤖 AI Auto-Bot'
        },
        {
            title: 'ডিজিটাল মার্কেটিং ও ওয়েব ডেভেলপমেন্ট স্কলারশিপ প্রোগ্রাম',
            category: 'ফ্রি আইটি ও জব',
            organization: 'আইসিটি ডিভিশন প্রজেক্ট',
            location: 'অনলাইন ও অফলাইন',
            deadline: 'চলমান',
            link: 'https://ictd.gov.bd',
            source: '🤖 AI Auto-Bot'
        }
    ];

    for (const data of bdSampleData) {
        await new Promise((resolve) => {
            db.run(
                `INSERT OR IGNORE INTO posts (title, category, organization, location, deadline, link, source) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [data.title, data.category, data.organization, data.location, data.deadline, data.link, data.source],
                function (err) {
                    if (!err && this.changes > 0) addedCount++;
                    resolve();
                }
            );
        });
    }

    return addedCount;
}

// ২. বট ম্যানুয়ালি চালানোর API
app.post('/api/run-bot', async (req, res) => {
    const newItems = await runAutoBot();
    res.json({ message: `বট স্ক্যান সম্পন্ন! নতুন ${newItems}টি তথ্য যুক্ত হয়েছে।`, added: newItems });
});

// ৩. সব পোস্ট দেখার API
app.get('/api/posts', (req, res) => {
    db.all('SELECT * FROM posts ORDER BY id DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// ৪. অ্যাডমিন কর্তৃক নতুন পোস্ট যোগ করার API
app.post('/api/posts', (req, res) => {
    const { title, category, organization, location, deadline, link } = req.body;
    if (!title) return res.status(400).json({ error: 'শিরোনাম দেওয়া আবশ্যক' });

    db.run(
        `INSERT INTO posts (title, category, organization, location, deadline, link, source) 
         VALUES (?, ?, ?, ?, ?, ?, '✍️ Admin Post')`,
        [title, category, organization, location, deadline, link],
        function (err) {
            if (err) return res.status(400).json({ error: 'এই পোস্টটি ইতিমধ্যে রয়েছে' });
            res.json({ id: this.lastID });
        }
    );
});

// প্রতি ৬ ঘণ্টা পরপর বট অটোমেটিক চলবে
setInterval(runAutoBot, 6 * 60 * 60 * 1000);

app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});

const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const Parser = require('rss-parser');

const app = express();
const parser = new Parser({
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
});
const PORT = process.env.PORT || 5000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./portal.db');

db.run(`CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL,
    organization TEXT,
    location TEXT,
    deadline TEXT,
    link TEXT,
    source TEXT DEFAULT 'Admin',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// ১. অটোমেটেড বট ফাংশন (বাংলাদেশ ও আন্তর্জাতিক সোর্স)
async function runAutoBot() {
    let addedCount = 0;
    console.log('🤖 বট বাংলাদেশের ও আন্তর্জাতিক ট্রেনিং এবং চাকরির তথ্য খুঁজছে...');

    // লাইভ RSS ফিড সোর্স (বাংলাদেশ জবস ও টেক পোর্টাল)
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
                await new Promise((resolve) => {
                    db.run(
                        `INSERT OR IGNORE INTO posts (title, category, organization, location, deadline, link, source) 
                         VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        [
                            item.title.trim(),
                            src.cat,
                            item.creator || src.org,
                            src.org === 'Bdjobs.com' ? 'বাংলাদেশ' : 'অনলাইন / বাংলাদেশ',
                            'চলমান',
                            item.link,
                            '🤖 AI Auto-Bot'
                        ],
                        function (err) {
                            if (!err && this.changes > 0) addedCount++;
                            resolve();
                        }
                    );
                });
            }
        } catch (error) {
            console.log(`সোর্স স্ক্যান স্কিপ করা হয়েছে: ${src.url}`);
        }
    }

    // বাংলাদেশের প্রধান সরকারি ট্রেনিং ও দক্ষতা উন্নয়ন পোর্টালসমূহ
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
        await new Promise((resolve) => {
            db.run(
                `INSERT OR IGNORE INTO posts (title, category, organization, location, deadline, link, source) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [data.title, data.category, data.organization, data.location, data.deadline, data.link, data.source],
                function (err) {
                    if (!err && this.changes > 0) addedCount++;
                    resolve();
                }
            );
        });
    }

    return addedCount;
}

app.post('/api/run-bot', async (req, res) => {
    const newItems = await runAutoBot();
    res.json({ message: `বট স্ক্যান সম্পন্ন! নতুন ${newItems}টি সরকারি ট্রেনিং ও জব যুক্ত হয়েছে।`, added: newItems });
});

app.get('/api/posts', (req, res) => {
    db.all('SELECT * FROM posts ORDER BY id DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/posts', (req, res) => {
    const { title, category, organization, location, deadline, link } = req.body;
    if (!title) return res.status(400).json({ error: 'শিরোনাম দেওয়া আবশ্যক' });

    db.run(
        `INSERT INTO posts (title, category, organization, location, deadline, link, source) 
         VALUES (?, ?, ?, ?, ?, ?, '✍️ Admin Post')`,
        [title, category, organization, location, deadline, link],
        function (err) {
            if (err) return res.status(400).json({ error: 'এই পোস্টটি ইতিমধ্যে রয়েছে' });
            res.json({ id: this.lastID });
        }
    );
});

setInterval(runAutoBot, 6 * 60 * 60 * 1000);

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
