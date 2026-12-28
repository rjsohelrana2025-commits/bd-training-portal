let allPosts = [];

document.addEventListener('DOMContentLoaded', loadPosts);

function toggleForm() {
    document.getElementById('postForm').classList.toggle('hidden');
}

async function loadPosts() {
    const res = await fetch('/api/posts');
    allPosts = await res.json();
    renderPosts(allPosts);
}

function renderPosts(posts) {
    const container = document.getElementById('postsContainer');
    container.innerHTML = '';

    if (posts.length === 0) {
        container.innerHTML = '<p style="text-align:center; grid-column: 1/-1; color:#6b7280;">কোনো তথ্য পাওয়া যায়নি। ওপরের <b>"🤖 বট দিয়ে নতুন তথ্য খুঁজুন"</b> বাটনে ক্লিক করুন!</p>';
        return;
    }

    posts.forEach(post => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div>
                <div class="card-badges">
                    <span class="cat-tag">${post.category}</span>
                    <span class="source-tag">${post.source}</span>
                </div>
                <h3>${post.title}</h3>
                <div class="card-details">
                    <span>🏢 <b>প্রতিষ্ঠান:</b> ${post.organization || 'উল্লেখ নেই'}</span>
                    <span>📍 <b>স্থান:</b> ${post.location || 'বাংলাদেশ'}</span>
                    <span>⏰ <b>শেষ সময়:</b> ${post.deadline || 'চলমান'}</span>
                </div>
            </div>
            <a href="${post.link || '#'}" target="_blank" class="apply-link">বিস্তারিত ও আবেদন করুন ↗</a>
        `;
        container.appendChild(card);
    });
}

async function triggerBot() {
    const btn = document.getElementById('botBtn');
    const status = document.getElementById('botStatus');
    
    btn.disabled = true;
    btn.innerText = '⏳ বট তথ্য খুঁজছে...';
    status.innerText = 'ইন্টারনেট থেকে নতুন ট্রেনিং ও জব সোর্স স্ক্যান করা হচ্ছে...';

    try {
        const res = await fetch('/api/run-bot', { method: 'POST' });
        const data = await res.json();
        status.innerText = data.message;
        loadPosts();
    } catch (err) {
        status.innerText = 'বট চালাতে সমস্যা হয়েছে। ইন্টারনেট কানেকশন চেক করুন।';
    }

    btn.disabled = false;
    btn.innerText = '🤖 বট দিয়ে নতুন তথ্য খুঁজুন';
}

async function addManualPost() {
    const title = document.getElementById('title').value.trim();
    const category = document.getElementById('category').value;
    const organization = document.getElementById('organization').value.trim();
    const location = document.getElementById('location').value.trim();
    const deadline = document.getElementById('deadline').value.trim();
    const link = document.getElementById('link').value.trim();

    if (!title) return alert('দয়া করে শিরোনাম লিখুন!');

    await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, category, organization, location, deadline, link })
    });

    document.getElementById('title').value = '';
    document.getElementById('organization').value = '';
    document.getElementById('location').value = '';
    document.getElementById('deadline').value = '';
    document.getElementById('link').value = '';
    
    toggleForm();
    loadPosts();
}

function filterPosts() {
    const query = document.getElementById('searchInput').value.toLowerCase();
    const cat = document.getElementById('categoryFilter').value;

    const filtered = allPosts.filter(p => {
        const matchText = p.title.toLowerCase().includes(query) || 
                          (p.organization && p.organization.toLowerCase().includes(query)) ||
                          (p.location && p.location.toLowerCase().includes(query));
        const matchCat = cat === 'all' || p.category === cat;
        return matchText && matchCat;
    });

    renderPosts(filtered);
}
