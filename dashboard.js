let allTransactions = [];
let categoryChart = null;
let monthlyChart = null;

const SKIP_CATEGORIES = ['Internal Transfers', 'Credit Card Payment', 'Investments', 'Savings Transfer'];

// Tab switching
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
    tab.classList.add('active');
    document.getElementById('tab-' + tab.dataset.tab).classList.remove('hidden');
  });
});

document.getElementById('upload-btn').addEventListener('click', () => {
  document.getElementById('csv-input').click();
});

document.getElementById('csv-input').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  document.getElementById('file-name').textContent = file.name;
  const reader = new FileReader();
  reader.onload = (ev) => {
    allTransactions = parseCSV(ev.target.result);
    populateYearFilter();
    document.getElementById('dashboard').classList.remove('hidden');
    document.getElementById('empty-state').classList.add('hidden');
    render();
    renderSavings();
  };
  reader.readAsText(file);
});

document.getElementById('year-filter').addEventListener('change', render);
document.getElementById('month-filter').addEventListener('change', render);
document.getElementById('search').addEventListener('input', renderTable);

function parseCSV(text) {
  const lines = text.trim().split('\n');
  const headers = lines[0].split(',');
  return lines.slice(1).map(line => {
    const cols = splitCSVLine(line);
    const obj = {};
    headers.forEach((h, i) => obj[h.trim()] = (cols[i] || '').trim().replace(/^"|"$/g, ''));
    return obj;
  }).filter(t => t.Date && t.Amount !== '');
}

function splitCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') { inQuotes = !inQuotes; continue; }
    if (line[i] === ',' && !inQuotes) { result.push(current); current = ''; continue; }
    current += line[i];
  }
  result.push(current);
  return result;
}

function populateYearFilter() {
  const years = [...new Set(allTransactions.map(t => t.Date.split('-')[0]))].sort();
  const sel = document.getElementById('year-filter');
  sel.innerHTML = '<option value="all">All Years</option>';
  years.forEach(y => {
    const opt = document.createElement('option');
    opt.value = y; opt.textContent = y;
    sel.appendChild(opt);
  });
}

function getFiltered() {
  const year = document.getElementById('year-filter').value;
  const month = document.getElementById('month-filter').value;
  return allTransactions.filter(t => {
    const [y, m] = t.Date.split('-');
    if (year !== 'all' && y !== year) return false;
    if (month !== 'all' && parseInt(m) !== parseInt(month)) return false;
    return true;
  });
}

function render() {
  const filtered = getFiltered();
  renderSummary(filtered);
  renderCategoryChart(filtered);
  renderMonthlyChart(filtered);
  renderTopCategories(filtered);
  renderTable();
}

function renderSummary(transactions) {
  let income = 0, expenses = 0;
  transactions.forEach(t => {
    const amt = parseFloat(t.Amount);
    if (isNaN(amt)) return;
    if (SKIP_CATEGORIES.includes(t.Category)) return;
    if (amt < 0) income += Math.abs(amt);
    else expenses += amt;
  });
  const net = income - expenses;
  document.getElementById('total-income').textContent = fmt(income);
  document.getElementById('total-expenses').textContent = fmt(expenses);
  const netEl = document.getElementById('net');
  netEl.textContent = fmt(Math.abs(net));
  netEl.style.color = net >= 0 ? '#22c55e' : '#ef4444';
  document.getElementById('transaction-count').textContent = transactions.length.toLocaleString();
}

function getCategoryTotals(transactions) {
  const totals = {};
  transactions.forEach(t => {
    const amt = parseFloat(t.Amount);
    if (isNaN(amt) || amt <= 0) return;
    if (SKIP_CATEGORIES.includes(t.Category)) return;
    const cat = t.Category || 'Uncategorized';
    totals[cat] = (totals[cat] || 0) + amt;
  });
  return Object.entries(totals).sort((a, b) => b[1] - a[1]);
}

function renderCategoryChart(transactions) {
  const data = getCategoryTotals(transactions).slice(0, 10);
  const ctx = document.getElementById('category-chart').getContext('2d');
  if (categoryChart) categoryChart.destroy();
  categoryChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: data.map(d => d[0]),
      datasets: [{
        data: data.map(d => d[1].toFixed(2)),
        backgroundColor: ['#B22234','#3C3B6E','#FFD700','#1d4ed8','#dc2626','#7c3aed','#0891b2','#059669','#d97706','#9333ea'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'right', labels: { color: '#94a3b8', boxWidth: 12 } } }
    }
  });
}

function renderMonthlyChart(transactions) {
  const monthly = {};
  transactions.forEach(t => {
    const amt = parseFloat(t.Amount);
    if (isNaN(amt) || amt <= 0) return;
    if (SKIP_CATEGORIES.includes(t.Category)) return;
    const key = t.Date.slice(0, 7);
    monthly[key] = (monthly[key] || 0) + amt;
  });
  const sorted = Object.entries(monthly).sort((a, b) => a[0].localeCompare(b[0]));
  const ctx = document.getElementById('monthly-chart').getContext('2d');
  if (monthlyChart) monthlyChart.destroy();
  monthlyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: sorted.map(d => d[0]),
      datasets: [{
        label: 'Spending',
        data: sorted.map(d => d[1].toFixed(2)),
        backgroundColor: '#B22234',
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#64748b', maxRotation: 45 }, grid: { display: false } },
        y: { ticks: { color: '#64748b', callback: v => '$' + v.toLocaleString() }, grid: { color: '#1a2744' } }
      }
    }
  });
}

function renderTopCategories(transactions) {
  const data = getCategoryTotals(transactions).slice(0, 10);
  const max = data[0]?.[1] || 1;
  document.getElementById('category-list').innerHTML = data.map(([cat, amt]) => `
    <div class="category-row">
      <div class="category-name">${cat}</div>
      <div class="category-bar-wrap">
        <div class="category-bar" style="width:${(amt/max*100).toFixed(1)}%"></div>
      </div>
      <div class="category-amount">${fmt(amt)}</div>
    </div>
  `).join('');
}

function renderTable() {
  const search = document.getElementById('search').value.toLowerCase();
  const filtered = getFiltered().filter(t => {
    if (!search) return true;
    return (t.Name + t.Category + t.Amount + t.Date).toLowerCase().includes(search);
  });
  document.getElementById('transaction-body').innerHTML = filtered.slice(0, 200).map(t => {
    const amt = parseFloat(t.Amount);
    const cls = amt < 0 ? 'amount-positive' : 'amount-negative';
    const display = amt < 0 ? `+${fmt(Math.abs(amt))}` : `-${fmt(amt)}`;
    return `<tr>
      <td>${t.Date}</td>
      <td>${t['Custom Name'] || t.Name}</td>
      <td>${t.Category || '—'}</td>
      <td>${t['Account Name'] || '—'}</td>
      <td class="${cls}">${display}</td>
    </tr>`;
  }).join('');
}

// ── SAVINGS ANALYSIS ────────────────────────────────────────────────
function renderSavings() {
  const findings = [];

  // Helper: get all charges matching a name pattern
  const charges = (nameParts, category) => allTransactions.filter(t => {
    const amt = parseFloat(t.Amount);
    if (isNaN(amt) || amt <= 0) return false;
    const name = (t['Custom Name'] || t.Name || '').toUpperCase();
    const cat = t.Category || '';
    if (category && cat !== category) return false;
    return nameParts.some(p => name.includes(p.toUpperCase()));
  });

  const total = (list) => list.reduce((s, t) => s + parseFloat(t.Amount), 0);
  const months = (list) => new Set(list.map(t => t.Date.slice(0,7))).size || 1;
  const monthlyAvg = (list) => total(list) / months(list);

  // 1. Adobe duplicates
  const adobeAcro = charges(['ACROPRO']);
  const adobeCC = charges(['ADOBE *ADOBE', 'ADOBE INC', 'ADOBE *800']);
  if (adobeAcro.length > 0 && adobeCC.length > 0) {
    const mo = monthlyAvg(adobeAcro) + monthlyAvg(adobeCC);
    findings.push({
      priority: 'high',
      icon: '🔴',
      title: 'Duplicate Adobe Subscriptions',
      monthlySavings: mo * 0.6,
      desc: `You have multiple Adobe subscriptions billing simultaneously under different names. You're likely paying for Acrobat Pro AND Creative Cloud separately.`,
      detail: `Acrobat Pro: $${monthlyAvg(adobeAcro).toFixed(2)}/mo · Creative Cloud variants: $${monthlyAvg(adobeCC).toFixed(2)}/mo — Log into adobe.com → Plans to consolidate or cancel unused plans.`
    });
  }

  // 2. Amazon Prime Video add-on channels
  const primeChannels = charges(['PRIME VIDEO *', 'AMAZON DIGIT']);
  const uniqueChannels = new Set(primeChannels.map(t => (t['Custom Name'] || t.Name).slice(0,20)));
  if (uniqueChannels.size > 5) {
    const mo = monthlyAvg(primeChannels);
    findings.push({
      priority: 'high',
      icon: '🔴',
      title: 'Amazon Prime Video Channel Overload',
      monthlySavings: mo * 0.5,
      desc: `You have ${uniqueChannels.size}+ individual Prime Video channel subscriptions. These small charges add up fast and are easy to forget.`,
      detail: `Avg spend: $${mo.toFixed(2)}/mo on add-on channels. Review at amazon.com → Account → Memberships & Subscriptions and cancel anything you haven't watched recently.`
    });
  }

  // 3. Duplicate pet insurance
  const petIns1 = charges(['PETS BEST INSURANCE SERV PETS']);
  const petIns2 = charges(['PETS BEST INSURANCE SERV'], 'Pets').filter(t => !(t['Custom Name'] || t.Name).includes('PETS BEST INSURANCE SERV PETS'));
  if (petIns1.length > 0 && petIns2.length > 0) {
    const mo = monthlyAvg([...petIns1, ...petIns2]);
    findings.push({
      priority: 'high',
      icon: '🔴',
      title: 'Possible Duplicate Pet Insurance',
      monthlySavings: mo * 0.5,
      desc: `Pets Best Insurance appears under two different billing names. This could be two separate policies or a billing name change — worth verifying you're not paying twice.`,
      detail: `Total pet insurance spend: $${total([...petIns1,...petIns2]).toFixed(2)} — Call Pets Best to confirm how many active policies you have.`
    });
  }

  // 4. Fast food frequency
  const fastFood = charges(['MCDONALD', 'JACK IN THE BOX', 'TACO BELL', 'BURGER KING', 'WENDY']);
  if (fastFood.length > 0) {
    const mo = monthlyAvg(fastFood);
    findings.push({
      priority: 'medium',
      icon: '🟡',
      title: 'High Fast Food Spending',
      monthlySavings: mo * 0.4,
      desc: `McDonald's, Jack in the Box, and Taco Bell alone average $${mo.toFixed(2)}/month. Cutting visits by 40% saves real money over time.`,
      detail: `McDonald's: ${charges(['MCDONALD']).length} visits · Jack in the Box: ${charges(['JACK IN THE BOX']).length} visits · Taco Bell: ${charges(['TACO BELL']).length} visits`
    });
  }

  // 5. Coffee shops
  const coffee = charges(['STARBUCKS', 'DUNKIN', 'JOYFUL NOISE', 'DUTCH BROS']);
  if (coffee.length > 0) {
    const mo = monthlyAvg(coffee);
    findings.push({
      priority: 'medium',
      icon: '🟡',
      title: 'Coffee Shop Spending',
      monthlySavings: mo * 0.5,
      desc: `$${mo.toFixed(2)}/month across ${coffee.length} coffee shop visits. Brewing at home even a few days a week adds up to hundreds per year.`,
      detail: `Starbucks: ${charges(['STARBUCKS']).length} visits · Dunkin: ${charges(['DUNKIN']).length} visits`
    });
  }

  // 6. Skoove piano app
  const skoove = charges(['SKOOVE']);
  if (skoove.length > 0) {
    const mo = monthlyAvg(skoove);
    findings.push({
      priority: 'medium',
      icon: '🟡',
      title: 'Skoove Piano App — Still Using It?',
      monthlySavings: mo,
      desc: `$${mo.toFixed(2)}/month for the Skoove piano learning app. If you're not actively practicing, this is a quick cancel.`,
      detail: `${skoove.length} charges totaling $${total(skoove).toFixed(2)}`
    });
  }

  // 7. Audible + Spotify stack
  const audible = charges(['AUDIBLE']);
  const spotify = charges(['SPOTIFY']);
  if (audible.length > 0 && spotify.length > 0) {
    findings.push({
      priority: 'low',
      icon: '🔵',
      title: 'Audible + Spotify — Audio Overlap?',
      monthlySavings: monthlyAvg(audible),
      desc: `You pay for both Audible ($${monthlyAvg(audible).toFixed(2)}/mo) and Spotify ($${monthlyAvg(spotify).toFixed(2)}/mo). Spotify now includes audiobooks — you may not need both.`,
      detail: `Check if your Spotify plan includes audiobooks before renewing Audible.`
    });
  }

  // 8. Amazon purchases avg
  const amazon = allTransactions.filter(t => t.Category === 'Amazon Purchases' && parseFloat(t.Amount) > 0);
  if (amazon.length > 0) {
    const mo = monthlyAvg(amazon);
    findings.push({
      priority: 'low',
      icon: '🔵',
      title: 'High Amazon Impulse Spending',
      monthlySavings: mo * 0.2,
      desc: `$${mo.toFixed(2)}/month average on Amazon across ${amazon.length} orders. Try adding items to your cart and waiting 48 hours before buying — reduces impulse purchases significantly.`,
      detail: `Total Amazon spend: $${total(amazon).toFixed(2)}`
    });
  }

  // Render
  const totalSavings = findings.reduce((s, f) => s + f.monthlySavings, 0);
  document.getElementById('potential-savings').textContent = fmt(totalSavings) + '/mo';
  document.getElementById('issues-count').textContent = findings.length;

  document.getElementById('savings-list').innerHTML = findings.map(f => `
    <div class="savings-card ${f.priority}">
      <div class="savings-card-header">
        <div class="savings-card-title">
          ${f.icon} ${f.title}
          <span class="savings-badge badge-${f.priority}">${f.priority}</span>
        </div>
        <div class="savings-card-amount">Save ~${fmt(f.monthlySavings)}/mo</div>
      </div>
      <div class="savings-card-desc">${f.desc}</div>
      <div class="savings-card-detail">${f.detail}</div>
    </div>
  `).join('');
}

function fmt(n) {
  return '$' + parseFloat(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
