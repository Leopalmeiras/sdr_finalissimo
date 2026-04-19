// ==============================
// SDR CRM - Lógica da aplicação
// ==============================

const STORAGE_KEYS = {
  USERS: 'sdr_users',
  LEADS: 'sdr_leads',
  SESSION: 'sdr_session',
};

const ORIGINS = ['WhatsApp', 'Email', 'Chat', 'Ligação'];
const page = document.body.dataset.page;

// Inicialização global
(function initApp() {
  seedUsers();

  if (page !== 'login') {
    if (!requireAuth()) return;
    bindLogout();
  }

  if (page === 'login') setupLoginPage();
  if (page === 'dashboard') setupDashboardPage();
  if (page === 'cadastro') setupCadastroPage();
  if (page === 'leads') setupLeadsPage();
})();

function readLS(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function seedUsers() {
  const users = readLS(STORAGE_KEYS.USERS, []);
  if (users.length) return;

  writeLS(STORAGE_KEYS.USERS, [
    { username: 'admin', password: '123', role: 'admin', name: 'Chefe' },
    { username: 'sdr', password: '123', role: 'sdr', name: 'Funcionário SDR' },
  ]);
}

function getSession() {
  return readLS(STORAGE_KEYS.SESSION, null);
}

function requireAuth() {
  if (getSession()) return true;
  window.location.href = 'index.html';
  return false;
}

function bindLogout() {
  const btn = document.getElementById('logoutBtn');
  if (!btn) return;

  btn.addEventListener('click', (event) => {
    event.preventDefault();
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    window.location.href = 'index.html';
  });
}

function getAllLeads() {
  return readLS(STORAGE_KEYS.LEADS, []);
}

function setAllLeads(leads) {
  writeLS(STORAGE_KEYS.LEADS, leads);
}

function getLeadsForCurrentUser() {
  const session = getSession();
  if (!session) return [];

  const leads = getAllLeads();
  return session.role === 'admin'
    ? leads
    : leads.filter((lead) => lead.ownerUsername === session.username);
}

function formatDateTime(iso) {
  return new Date(iso).toLocaleString('pt-BR');
}

function setupLoginPage() {
  if (getSession()) {
    window.location.href = 'dashboard.html';
    return;
  }

  const form = document.getElementById('loginForm');
  const message = document.getElementById('loginMessage');

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const users = readLS(STORAGE_KEYS.USERS, []);

    const user = users.find((u) => u.username === username && u.password === password);

    if (!user) {
      message.textContent = 'Usuário ou senha inválidos.';
      message.style.color = '#ef4444';
      return;
    }

    writeLS(STORAGE_KEYS.SESSION, {
      username: user.username,
      name: user.name,
      role: user.role,
      loginAt: new Date().toISOString(),
    });

    window.location.href = 'dashboard.html';
  });
}

function setupDashboardPage() {
  const session = getSession();
  const leads = getLeadsForCurrentUser();

  const byOrigin = Object.fromEntries(ORIGINS.map((origin) => [origin, 0]));
  const byUser = {};
  const byDate = {};

  leads.forEach((lead) => {
    byOrigin[lead.origin] = (byOrigin[lead.origin] || 0) + 1;
    byUser[lead.ownerName] = (byUser[lead.ownerName] || 0) + 1;

    const dateKey = new Date(lead.createdAt).toLocaleDateString('pt-BR');
    byDate[dateKey] = (byDate[dateKey] || 0) + 1;
  });

  document.getElementById('welcomeUser').textContent =
    `Perfil: ${session.role === 'admin' ? 'Chefe (Admin)' : 'Funcionário (SDR)'} • ${session.name}`;

  document.getElementById('totalLeads').textContent = String(leads.length);
  document.getElementById('countWhatsApp').textContent = String(byOrigin.WhatsApp || 0);
  document.getElementById('countEmail').textContent = String(byOrigin.Email || 0);
  document.getElementById('countChatCall').textContent = String((byOrigin.Chat || 0) + (byOrigin['Ligação'] || 0));

  const userList = document.getElementById('userLeadList');
  userList.innerHTML = '';

  const sortedUsers = Object.entries(byUser).sort((a, b) => b[1] - a[1]);
  sortedUsers.forEach(([name, total]) => {
    const li = document.createElement('li');
    li.textContent = `${name}: ${total} lead(s)`;
    userList.appendChild(li);
  });

  if (!sortedUsers.length) {
    userList.innerHTML = '<li>Nenhum lead cadastrado.</li>';
  }

  if (typeof Chart === 'undefined') return;

  new Chart(document.getElementById('channelChart'), {
    type: 'doughnut',
    data: {
      labels: ORIGINS,
      datasets: [{
        data: ORIGINS.map((origin) => byOrigin[origin] || 0),
        backgroundColor: ['#1f6feb', '#22c55e', '#f59e0b', '#a855f7'],
        borderWidth: 0,
      }],
    },
    options: {
      plugins: { legend: { labels: { color: '#f0f6fc' } } },
    },
  });

  const dateLabels = Object.keys(byDate).sort((a, b) => {
    const [da, ma, aa] = a.split('/').map(Number);
    const [db, mb, ab] = b.split('/').map(Number);
    return new Date(aa, ma - 1, da) - new Date(ab, mb - 1, db);
  });

  new Chart(document.getElementById('timelineChart'), {
    type: 'line',
    data: {
      labels: dateLabels,
      datasets: [{
        label: 'Leads por dia',
        data: dateLabels.map((label) => byDate[label]),
        borderColor: '#1f6feb',
        backgroundColor: 'rgba(31, 111, 235, 0.22)',
        fill: true,
        tension: 0.35,
      }],
    },
    options: {
      scales: {
        x: { ticks: { color: '#c8d1db' } },
        y: { beginAtZero: true, ticks: { color: '#c8d1db' } },
      },
      plugins: { legend: { labels: { color: '#f0f6fc' } } },
    },
  });
}

function setupCadastroPage() {
  const session = getSession();
  const form = document.getElementById('leadForm');
  const message = document.getElementById('leadMessage');
  const ownerInput = document.getElementById('leadOwner');
  const cnpjInput = document.getElementById('leadCnpj');

  ownerInput.value = session.name;

  cnpjInput.addEventListener('input', () => {
    const onlyDigits = cnpjInput.value.replace(/\D/g, '').slice(0, 14);
    cnpjInput.value = onlyDigits
      .replace(/(\d{2})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1/$2')
      .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const lead = {
      id: crypto.randomUUID(),
      name: document.getElementById('leadName').value.trim(),
      company: document.getElementById('leadCompany').value.trim(),
      cnpj: document.getElementById('leadCnpj').value.trim(),
      contact: document.getElementById('leadContact').value.trim(),
      origin: document.getElementById('leadOrigin').value,
      ownerUsername: session.username,
      ownerName: session.name,
      createdAt: new Date().toISOString(),
    };

    if (!lead.origin) {
      message.textContent = 'Selecione a origem do lead.';
      message.style.color = '#ef4444';
      return;
    }

    if (!lead.name || !lead.company || !lead.cnpj || !lead.contact) {
      message.textContent = 'Preencha todos os campos obrigatórios.';
      message.style.color = '#ef4444';
      return;
    }

    const leads = getAllLeads();
    leads.push(lead);
    setAllLeads(leads);

    form.reset();
    ownerInput.value = session.name;
    message.textContent = 'Lead salvo com sucesso!';
    message.style.color = '#22c55e';
  });
}

function setupLeadsPage() {
  const searchInput = document.getElementById('searchInput');
  const originFilter = document.getElementById('originFilter');
  const leadsTableBody = document.getElementById('leadsTableBody');
  const exportBtn = document.getElementById('exportBtn');

  let sortField = 'createdAt';
  let sortOrder = 'desc';

  const renderTable = () => {
    const search = searchInput.value.toLowerCase().trim();
    const origin = originFilter.value;

    const rows = getLeadsForCurrentUser()
      .filter((lead) => {
        const inSearch = `${lead.name} ${lead.company}`.toLowerCase().includes(search);
        const inOrigin = origin ? lead.origin === origin : true;
        return inSearch && inOrigin;
      })
      .sort((a, b) => {
        const av = String(a[sortField] ?? '');
        const bv = String(b[sortField] ?? '');
        const comparison = av.localeCompare(bv, 'pt-BR');
        return sortOrder === 'asc' ? comparison : -comparison;
      });

    leadsTableBody.innerHTML = '';

    if (!rows.length) {
      leadsTableBody.innerHTML = '<tr><td colspan="8">Nenhum lead encontrado.</td></tr>';
      return;
    }

    rows.forEach((lead) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${lead.name}</td>
        <td>${lead.company}</td>
        <td>${lead.cnpj}</td>
        <td>${lead.contact}</td>
        <td>${lead.origin}</td>
        <td>${lead.ownerName}</td>
        <td>${formatDateTime(lead.createdAt)}</td>
        <td>
          <div class="actions">
            <button class="btn btn-primary edit" data-id="${lead.id}">Editar</button>
            <button class="btn btn-danger delete" data-id="${lead.id}">Excluir</button>
          </div>
        </td>
      `;
      leadsTableBody.appendChild(tr);
    });
  };

  function canEditLead(lead, session) {
    return session.role === 'admin' || lead.ownerUsername === session.username;
  }

  function handleEdit(id) {
    const session = getSession();
    const allLeads = getAllLeads();
    const lead = allLeads.find((item) => item.id === id);

    if (!lead || !canEditLead(lead, session)) return;

    const name = prompt('Nome do lead:', lead.name);
    if (!name) return;
    const company = prompt('Empresa:', lead.company);
    if (!company) return;
    const cnpj = prompt('CNPJ:', lead.cnpj);
    if (!cnpj) return;
    const contact = prompt('Contato:', lead.contact);
    if (!contact) return;
    const origin = prompt('Origem (WhatsApp, Email, Chat, Ligação):', lead.origin);
    if (!origin || !ORIGINS.includes(origin)) {
      alert('Origem inválida. Use: WhatsApp, Email, Chat ou Ligação.');
      return;
    }

    lead.name = name.trim();
    lead.company = company.trim();
    lead.cnpj = cnpj.trim();
    lead.contact = contact.trim();
    lead.origin = origin;

    setAllLeads(allLeads);
    renderTable();
  }

  function handleDelete(id) {
    const session = getSession();
    const allLeads = getAllLeads();
    const lead = allLeads.find((item) => item.id === id);

    if (!lead || !canEditLead(lead, session)) return;
    if (!confirm('Deseja excluir este lead?')) return;

    setAllLeads(allLeads.filter((item) => item.id !== id));
    renderTable();
  }

  leadsTableBody.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const id = target.dataset.id;
    if (!id) return;

    if (target.classList.contains('edit')) handleEdit(id);
    if (target.classList.contains('delete')) handleDelete(id);
  });

  document.querySelectorAll('th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => {
      const field = th.dataset.sort;

      if (field === sortField) {
        sortOrder = sortOrder === 'asc' ? 'desc' : 'asc';
      } else {
        sortField = field;
        sortOrder = 'asc';
      }

      renderTable();
    });
  });

  searchInput.addEventListener('input', renderTable);
  originFilter.addEventListener('change', renderTable);

  exportBtn.addEventListener('click', () => {
    const leads = getLeadsForCurrentUser();

    if (!leads.length) {
      alert('Não há leads para exportar.');
      return;
    }

    if (typeof XLSX === 'undefined') {
      alert('Biblioteca XLSX indisponível.');
      return;
    }

    const rows = leads.map((lead) => ({
      Nome: lead.name,
      Empresa: lead.company,
      CNPJ: lead.cnpj,
      Contato: lead.contact,
      Origem: lead.origin,
      Responsável: lead.ownerName,
      Data: formatDateTime(lead.createdAt),
    }));

    const sheet = XLSX.utils.json_to_sheet(rows);
    const book = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(book, sheet, 'Leads');
    XLSX.writeFile(book, 'leads_sdr.xlsx');
  });

  renderTable();
}
