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
        alert('ভুল পাসওয়ার্ড!');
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
        container.innerHTML = '<p style="text-align:center; grid-column: 1/-1; color:#64748b; padding:30px;">কোনো সার্কুলার পাওয়া যায়নি।</p>';
        return;
    }

    posts.forEach(post => {
        const isSaved = savedIds.includes(post.id);
        const delButton = adminPassword ? `<button class="del-btn" onclick="deletePost(${post.id})">🗑️</button>` : '';
        const previewText = post.fullDetails || 'বিস্তারিত জানতে নিচের বাটনে ক্লিক করে পুরো সার্কুলারটি পড়ুন।';

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div>
                <div class="card-badges">
                    <span class="cat-tag">${post.category}</span>
                    <span class="source-tag">${post.source}</span>
                </div>
                <h3>${post.title}</h3>
                <p class="card-excerpt">${previewText}</p>
                <div class="card-details">
                    <span>🏢 <b>প্রতিষ্ঠান:</b> ${post.organization || 'উল্লেখ নেই'}</span>
                    <span>📍 <b>স্থান:</b> ${post.location || 'বাংলাদেশ'}</span>
                    <span>⏰ <b>শেষ সময়:</b> ${post.deadline || 'চলমান'}</span>
                </div>
            </div>
            <div class="card-footer">
                <button class="apply-link" onclick="openArticle(${post.id})">📖 পুরো সার্কুলার পড়ুন</button>
                <div class="action-row">
                    <button class="action-btn ${isSaved ? 'saved' : ''}" onclick="toggleSave(${post.id})">
                        ${isSaved ? '❤️ সেভ করা' : '🤍 সেভ করুন'}
                    </button>
                    <button class="action-btn" onclick="sharePost('${post.title.replace(/'/g, "")}')">
                        📤 শেয়ার
                    </button>
                    ${delButton}
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

// বিস্তারিত সার্কুলার পপ-আপ খোলা
function openArticle(id) {
    const post = allPosts.find(p => p.id === id);
    if (!post) return;

    document.getElementById('artCategory').innerText = post.category;
    document.getElementById('artTitle').innerText = post.title;
    document.getElementById('artOrg').innerText = post.organization || 'উল্লেখ নেই';
    document.getElementById('artLoc').innerText = post.location || 'বাংলাদেশ';
    document.getElementById('artDeadline').innerText = post.deadline || 'চলমান';
    document.getElementById('artDate').innerText = post.date || 'সাম্প্রতিক';
    document.getElementById('artBody').innerText = post.fullDetails || post.title;
    document.getElementById('artLink').href = post.link || '#';

    document.getElementById('articleModal').classList.remove('hidden');
}

function closeArticleModal() {
    document.getElementById('articleModal').classList.add('hidden');
}

function toggleSave(id) {
    if (savedIds.includes(id)) savedIds = savedIds.filter(item => item !== id);
    else savedIds.push(id);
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

function sharePost(title) {
    const shareText = `${title}\nবিস্তারিত সার্কুলার পড়ুন আমাদের পোর্টালে: ${window.location.href}`;
    if (navigator.share) {
        navigator.share({ title, text: shareText, url: window.location.href });
    } else {
        navigator.clipboard.writeText(shareText);
        alert('সার্কুলারের তথ্য ও লিংক কপি হয়েছে! এখন ফেসবুক বা মেসেঞ্জারে শেয়ার করুন।');
    }
}

async function triggerBot() {
    const btn = document.getElementById('botBtn');
    const status = document.getElementById('botStatus');
    
    btn.disabled = true;
    btn.innerText = '⏳ AI সার্কুলার লিখছে...';
    status.innerText = 'বিভিন্ন ওয়েবসাইট থেকে সার্কুলার সংগ্রহ করে AI বিস্তারিত লিখছে (৩০-৪০ সেকেন্ড লাগতে পারে)...';

    const res = await fetch('/api/run-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword })
    });
    const data = await res.json();
    status.innerText = data.message || data.error;
    loadPosts();

    btn.disabled = false;
    btn.innerText = '🤖 AI বট দিয়ে নতুন সার্কুলার আনুন';
}

async function addManualPost() {
    const title = document.getElementById('title').value.trim();
    const category = document.getElementById('category').value;
    const organization = document.getElementById('organization').value.trim();
    const location = document.getElementById('location').value.trim();
    const deadline = document.getElementById('deadline').value.trim();
    const fullDetails = document.getElementById('fullDetails').value.trim();
    const link = document.getElementById('link').value.trim();

    if (!title) return alert('দয়া করে শিরোনাম লিখুন!');

    await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword, title, category, organization, location, deadline, fullDetails, link })
    });

    document.getElementById('title').value = '';
    document.getElementById('organization').value = '';
    document.getElementById('location').value = '';
    document.getElementById('deadline').value = '';
    document.getElementById('fullDetails').value = '';
    document.getElementById('link').value = '';
    
    toggleForm();
    loadPosts();
}

async function deletePost(id) {
    if (!confirm('আপনি কি নিশ্চিতভাবে এই সার্কুলারটি মুছে ফেলতে চান?')) return;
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
