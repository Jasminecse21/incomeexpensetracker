const STORAGE_KEY = "moneymate_transactions_v1";

const form = document.getElementById("transactionForm");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const formError = document.getElementById("formError");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEdit");
const transactionList = document.getElementById("transactionList");
const searchInput = document.getElementById("searchInput");
const filterType = document.getElementById("filterType");

let transactions = loadTransactions();
let editingId = null;

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error("Could not read saved transactions:", error);
    return [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatMoney(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: 2
  }).format(amount);
}

function updateSummary() {
  const totalIncome = transactions
    .filter(item => item.type === "income")
    .reduce((sum, item) => sum + item.amount, 0);
  const totalExpenses = transactions
    .filter(item => item.type === "expense")
    .reduce((sum, item) => sum + item.amount, 0);
  const balance = totalIncome - totalExpenses;

  document.getElementById("totalIncome").textContent = formatMoney(totalIncome);
  document.getElementById("totalExpenses").textContent = formatMoney(totalExpenses);
  document.getElementById("balance").textContent = formatMoney(balance);
  document.getElementById("balance").style.color = balance < 0 ? "var(--red)" : "var(--text)";
  document.getElementById("transactionCount").textContent =
    `${transactions.length} ${transactions.length === 1 ? "entry" : "entries"}`;
}

function renderTransactions() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const selectedType = filterType.value;

  const visibleTransactions = [...transactions]
    .filter(item => selectedType === "all" || item.type === selectedType)
    .filter(item => `${item.description} ${item.category}`.toLowerCase().includes(searchTerm))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  if (visibleTransactions.length === 0) {
    const message = transactions.length === 0
      ? "Add your first income or expense to get started."
      : "No transactions match your search or filter.";
    transactionList.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">📒</span>
        <h3>${transactions.length === 0 ? "No transactions yet" : "Nothing found"}</h3>
        <p>${message}</p>
      </div>`;
    return;
  }

  transactionList.innerHTML = visibleTransactions.map(item => `
    <article class="transaction-item ${item.type}">
      <div class="transaction-symbol" aria-hidden="true">${item.type === "income" ? "↗" : "↘"}</div>
      <div class="transaction-info">
        <h3>${escapeHTML(item.description)}</h3>
        <p class="transaction-meta">${escapeHTML(item.category)} · ${formatDate(item.date)}</p>
      </div>
      <div class="transaction-right">
        <p class="transaction-amount">${item.type === "income" ? "+" : "−"}${formatMoney(item.amount)}</p>
        <div class="item-actions">
          <button type="button" data-action="edit" data-id="${item.id}" aria-label="Edit ${escapeHTML(item.description)}">Edit</button>
          <button type="button" data-action="delete" data-id="${item.id}" aria-label="Delete ${escapeHTML(item.description)}">Delete</button>
        </div>
      </div>
    </article>`).join("");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function formatDate(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric"
  });
}

function renderChart() {
  const chart = document.getElementById("categoryChart");
  const expenseTotals = transactions
    .filter(item => item.type === "expense")
    .reduce((totals, item) => {
      totals[item.category] = (totals[item.category] || 0) + item.amount;
      return totals;
    }, {});

  const entries = Object.entries(expenseTotals).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    chart.innerHTML = '<p class="chart-empty">Your category breakdown will appear here after you add expenses.</p>';
    return;
  }

  const highest = Math.max(...entries.map(([, amount]) => amount));
  chart.innerHTML = entries.map(([category, amount]) => `
    <div class="chart-row">
      <span class="chart-label">${escapeHTML(category)}</span>
      <div class="chart-track" role="img" aria-label="${escapeHTML(category)}: ${formatMoney(amount)}">
        <div class="chart-fill" style="width:${(amount / highest) * 100}%"></div>
      </div>
      <span class="chart-amount">${formatMoney(amount)}</span>
    </div>`).join("");
}

function refreshUI() {
  saveTransactions();
  updateSummary();
  renderTransactions();
  renderChart();
}

function resetForm() {
  form.reset();
  dateInput.value = new Date().toISOString().slice(0, 10);
  editingId = null;
  submitButton.textContent = "＋ Add transaction";
  cancelEditButton.classList.add("hidden");
  formError.textContent = "";
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const description = descriptionInput.value.trim();
  const amount = Number(amountInput.value);
  const type = typeInput.value;
  const category = categoryInput.value;
  const date = dateInput.value;

  if (!description || !amountInput.value || !category || !date) {
    formError.textContent = "Please fill in all fields.";
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    formError.textContent = "Amount must be a number greater than zero.";
    amountInput.focus();
    return;
  }
  if (!["income", "expense"].includes(type)) {
    formError.textContent = "Please choose a valid transaction type.";
    return;
  }

  const transaction = {
    id: editingId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    description, amount, type, category, date, createdAt: Date.now()
  };

  if (editingId) {
    transactions = transactions.map(item => item.id === editingId
      ? { ...item, ...transaction, createdAt: item.createdAt }
      : item);
  } else {
    transactions.push(transaction);
  }

  resetForm();
  refreshUI();
});

transactionList.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, id } = button.dataset;
  const transaction = transactions.find(item => item.id === id);
  if (!transaction) return;

  if (action === "delete") {
    if (confirm(`Delete "${transaction.description}"?`)) {
      transactions = transactions.filter(item => item.id !== id);
      if (editingId === id) resetForm();
      refreshUI();
    }
  } else if (action === "edit") {
    editingId = id;
    descriptionInput.value = transaction.description;
    amountInput.value = transaction.amount;
    typeInput.value = transaction.type;
    categoryInput.value = transaction.category;
    dateInput.value = transaction.date;
    submitButton.textContent = "Save changes";
    cancelEditButton.classList.remove("hidden");
    formError.textContent = "";
    descriptionInput.focus();
    document.getElementById("form-title").scrollIntoView({ behavior: "smooth", block: "center" });
  }
});

cancelEditButton.addEventListener("click", resetForm);
searchInput.addEventListener("input", renderTransactions);
filterType.addEventListener("change", renderTransactions);

document.getElementById("themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const darkMode = document.body.classList.contains("dark");
  document.getElementById("themeToggle").textContent = darkMode ? "☀️ Light mode" : "🌙 Dark mode";
  localStorage.setItem("moneymate_theme", darkMode ? "dark" : "light");
});

const savedTheme = localStorage.getItem("moneymate_theme");
if (savedTheme === "dark") {
  document.body.classList.add("dark");
  document.getElementById("themeToggle").textContent = "☀️ Light mode";
}

document.getElementById("todayDate").textContent = new Date().toLocaleDateString("en-IN", {
  weekday: "short", day: "numeric", month: "short", year: "numeric"
});
document.getElementById("year").textContent = new Date().getFullYear();
dateInput.value = new Date().toISOString().slice(0, 10);
refreshUI();
