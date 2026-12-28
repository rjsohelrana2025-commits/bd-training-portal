let allPosts = [];
let savedIds = JSON.parse(localStorage.getItem('savedPosts')) || [];
let adminPassword = sessionStorage.getItem('adminPass') || '';
let showOnlySaved = false;

document.addEventListener('DOMContentLoaded', () => {
    updateAdminUI();
    updateSavedCount();
    loadPosts();
});

function openAdminModal() {
    if (adminPassword) return;
    document.getElementById('adminModal').classList.remove('hidden');
}

function closeAdminModal() {
    document.getElementById('adminModal').classList.add('hidden');
}

async function verifyAdmin() {
    const pass = document.getElementById('adminPassInput').value;
    const res = await fetch('/api/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pass })
    });

    if (res.ok) {
        adminPassword = pass;
        sessionStorage.setItem('adminPass', pass);
        document.getElementById('adminPassInput').value = '';
        closeAdminModal();
        updateAdminUI();
        renderPosts(allPosts);
    } else {
        alert('ভুল পাসওয়ার্ড! সঠিক অ্যাডমিন পাসওয়ার্ড দিন।');
    }
}

function adminLogout() {
    adminPassword = '';
    sessionStorage.removeItem('adminPass');
    document.getElementById('postForm').classList.add('hidden');
    updateAdminUI();
    renderPosts(allPosts);
}

function updateAdminUI() {
    const controls = document.getElementById('adminControls');
    const adminBtn = document.getElementById('adminBtn');
    if (adminPassword) {
        controls.classList.remove('hidden');
        adminBtn.innerText = '✅ অ্যাডমিন সক্রিয়';
    } else {
        controls.classList.add('hidden');
        adminBtn.innerText = '🔐 অ্যাডমিন';
    }
}

function toggleForm() {
    document.getElementById('postForm').classList.toggle('hidden');
}

async function loadPosts() {
    const res = await fetch('/api/posts');
    allPosts = await res.json();
    updateStats();
    filterPosts();
}

function updateStats() {
    document.getElementById('totalCount').innerText = allPosts.length;
    document.getElementById('govtCount').innerText = allPosts.filter(p => p.category === 'সরকারি ট্রেনিং' || p.category === 'কারিগরি প্রশিক্ষণ').length;
    document.getElementById('jobCount').innerText = allPosts.filter(p => p.category === 'চাকরি' || p.category === 'ফ্রি আইটি ও জব').length;
}

function renderPosts(posts) {
    const container = document.getElementById('postsContainer');
    container.innerHTML = '';

    if (posts.length === 0) {
        container.innerHTML = '<p style="text-align:center; grid-column: 1/-1; color:#64748b; padding:30px;">কোনো তথ্য পাওয়া যায়নি।</p>';
        return;
    }

    posts.forEach(post => {
        const isSaved = savedIds.includes(post.id);
        const delButton = adminPassword ? `<button class="del-btn" onclick="deletePost(${post.id})">🗑️</button>` : '';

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
            <div class="card-footer">
                <a href="${post.link || '#'}" target="_blank" class="apply-link">বিস্তারিত ও আবেদন করুন ↗</a>
                <div class="action-row">
                    <button class="action-btn ${isSaved ? 'saved' : ''}" onclick="toggleSave(${post.id})">
                        ${isSaved ? '❤️ সেভ করা' : '🤍 সেভ করুন'}
                    </button>
                    <button class="action-btn" onclick="sharePost('${post.title.replace(/'/g, "")}', '${post.link || window.location.href}')">
                        📤 শেয়ার
                    </button>
                    ${delButton}
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

function toggleSave(id) {
    if (savedIds.includes(id)) {
        savedIds = savedIds.filter(item => item !== id);
    } else {
        savedIds.push(id);
    }
    localStorage.setItem('savedPosts', JSON.stringify(savedIds));
    updateSavedCount();
    filterPosts();
}

function updateSavedCount() {
    document.getElementById('savedCount').innerText = savedIds.length;
}

function toggleSavedView() {
    showOnlySaved = !showOnlySaved;
    document.getElementById('savedViewBtn').classList.toggle('active', showOnlySaved);
    filterPosts();
}

function sharePost(title, url) {
    const shareText = `${title}\nবিস্তারিত দেখুন আমাদের পোর্টালে: ${window.location.href}`;
    if (navigator.share) {
        navigator.share({ title, text: shareText, url: window.location.href });
    } else {
        navigator.clipboard.writeText(shareText);
        alert('লিংক ও তথ্য কপি হয়েছে! এখন ফেসবুক বা মেসেঞ্জারে পেস্ট করে শেয়ার করুন।');
    }
}

async function triggerBot() {
    const btn = document.getElementById('botBtn');
    const status = document.getElementById('botStatus');
    
    btn.disabled = true;
    btn.innerText = '⏳ বট খুঁজছে...';
    status.innerText = 'নতুন ট্রেনিং ও জব সোর্স স্ক্যান করা হচ্ছে...';

    const res = await fetch('/api/run-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword })
    });
    const data = await res.json();
    status.innerText = data.message || data.error;
    loadPosts();

    btn.disabled = false;
    btn.innerText = '🤖 বট দিয়ে নতুন তথ্য আনুন';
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
        body: JSON.stringify({ password: adminPassword, title, category, organization, location, deadline, link })
    });

    document.getElementById('title').value = '';
    document.getElementById('organization').value = '';
    document.getElementById('location').value = '';
    document.getElementById('deadline').value = '';
    document.getElementById('link').value = '';
    
    toggleForm();
    loadPosts();
}

async function deletePost(id) {
    if (!confirm('আপনি কি নিশ্চিতভাবে এই পোস্টটি মুছে ফেলতে চান?')) return;
    await fetch(`/api/posts/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword })
    });
    loadPosts();
}

function filterPosts() {
    const query = document.getElementById('searchInput').value.toLowerCase();
    const cat = document.getElementById('categoryFilter').value;

    const filtered = allPosts.filter(p => {
        const matchSaved = !showOnlySaved || savedIds.includes(p.id);
        const matchText = p.title.toLowerCase().includes(query) || 
                          (p.organization && p.organization.toLowerCase().includes(query)) ||
                          (p.location && p.location.toLowerCase().includes(query));
        const matchCat = cat === 'all' || p.category === cat;
        return matchSaved && matchText && matchCat;
    });

    renderPosts(filtered);
}
