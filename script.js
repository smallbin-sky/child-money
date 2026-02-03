import { initializeApp } from 'firebase/app';
import {
    getFirestore,
    collection,
    addDoc,
    onSnapshot,
    doc,
    updateDoc,
    query,
    orderBy,
    arrayUnion
} from 'firebase/firestore';

// Firebase 設定
const firebaseConfig = {
    apiKey: "AIzaSyCmO3k1Up6i8EJWL2So7oEwj7-ei0GPIIM",
    authDomain: "child-money-d6a6a.firebaseapp.com",
    projectId: "child-money-d6a6a",
    storageBucket: "child-money-d6a6a.firebasestorage.app",
    messagingSenderId: "760445834778",
    appId: "1:760445834778:web:a1977974bf60118cb423a3"
};

// 初始化 Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const childrenCol = collection(db, 'children');

// 全域變數
let childrenData = [];
let currentChildId = null;
let currentTransactionType = 'income';

// DOM 元素
const childrenNavList = document.getElementById('children-nav-list');
const childrenSummaryGrid = document.getElementById('children-summary-grid');
const globalTotal = document.getElementById('global-total');
const dashboardView = document.getElementById('dashboard-view');
const childDetailView = document.getElementById('child-detail-view');
const currentViewTitle = document.getElementById('current-view-title');
const currentViewDate = document.getElementById('current-view-date');

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    updateDateDisplay();
    setupRealtimeUpdates();
    setupEventListeners();
});

function updateDateDisplay() {
    const now = new Date();
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    currentViewDate.textContent = now.toLocaleDateString('zh-TW', options);
}

// 設定 Firebase 即時監聽
function setupRealtimeUpdates() {
    const q = query(childrenCol, orderBy('createdAt', 'asc'));
    onSnapshot(q, (snapshot) => {
        childrenData = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        renderSidebar();
        if (currentChildId) {
            renderChildDetail();
        } else {
            renderDashboard();
        }
        updateGlobalStats();
    });
}

// 側邊欄渲染
function renderSidebar() {
    childrenNavList.innerHTML = '';
    childrenData.forEach(child => {
        const btn = document.createElement('button');
        btn.className = `nav-item ${currentChildId === child.id ? 'active' : ''}`;
        btn.innerHTML = `<span class="nav-icon">👤</span> ${child.name}`;
        btn.onclick = () => switchToChild(child.id);
        childrenNavList.appendChild(btn);
    });
}

// 總覽介面渲染
function renderDashboard() {
    childrenSummaryGrid.innerHTML = '';
    childrenData.forEach(child => {
        const card = document.createElement('div');
        card.className = 'child-card';
        card.innerHTML = `
            <div class="card-name">${child.name}</div>
            <div class="card-balance">${formatCurrency(child.balance)}</div>
            <div class="card-footer">
                <span>交易次數: ${child.transactions?.length || 0}</span>
                <span>查看詳情 →</span>
            </div>
        `;
        card.onclick = () => switchToChild(child.id);
        childrenSummaryGrid.appendChild(card);
    });
}

// 切換至總覽
function switchToDashboard() {
    currentChildId = null;
    currentViewTitle.textContent = '家庭總覽';
    dashboardView.style.display = 'grid';
    childDetailView.style.display = 'none';
    document.getElementById('nav-dashboard').classList.add('active');
    renderSidebar();
    renderDashboard();
}

// 切換至小孩詳細資訊
window.switchToChild = (id) => {
    currentChildId = id;
    const child = childrenData.find(c => c.id === id);
    if (!child) return;

    currentViewTitle.textContent = `${child.name} 的錢包`;
    dashboardView.style.display = 'none';
    childDetailView.style.display = 'block';
    document.getElementById('nav-dashboard').classList.remove('active');

    renderChildDetail();
    renderSidebar();
};

// 渲染小孩詳細資訊
function renderChildDetail() {
    const child = childrenData.find(c => c.id === currentChildId);
    if (!child) {
        switchToDashboard();
        return;
    }

    document.getElementById('detail-balance').textContent = formatCurrency(child.balance);

    const transactions = child.transactions || [];
    const income = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const expense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);

    document.getElementById('detail-income').textContent = formatCurrency(income);
    document.getElementById('detail-expense').textContent = formatCurrency(expense);

    const tableBody = document.getElementById('transaction-list');
    const emptyState = document.getElementById('no-transactions');

    tableBody.innerHTML = '';
    if (transactions.length === 0) {
        emptyState.style.display = 'block';
    } else {
        emptyState.style.display = 'none';
        const sortedTrans = [...transactions].reverse();
        sortedTrans.forEach((t, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${t.date}</td>
                <td class="${t.type === 'income' ? 'trans-type-income' : 'trans-type-expense'}">
                    ${t.type === 'income' ? '收入' : '支出'}
                </td>
                <td>${t.note || '-'}</td>
                <td class="${t.type === 'income' ? 'trans-type-income' : 'trans-type-expense'}">
                    ${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount)}
                </td>
                <td>
                    <button class="delete-btn" onclick="deleteTransaction('${child.id}', ${transactions.length - 1 - index})">🗑️</button>
                </td>
            `;
            tableBody.appendChild(tr);
        });
    }
}

// 更新總統計資訊
function updateGlobalStats() {
    const total = childrenData.reduce((sum, child) => sum + (child.balance || 0), 0);
    globalTotal.textContent = formatCurrency(total);
}

function formatCurrency(amount) {
    return '$' + (amount || 0).toLocaleString();
}

// 事件監聽
function setupEventListeners() {
    document.getElementById('nav-dashboard').onclick = switchToDashboard;

    const addChildModal = document.getElementById('add-child-modal');
    const transModal = document.getElementById('transaction-modal');

    document.getElementById('open-add-child-modal').onclick = () => addChildModal.classList.add('active');
    document.getElementById('open-transaction-modal').onclick = () => {
        document.getElementById('trans-amount').value = '';
        document.getElementById('trans-note').value = '';
        transModal.classList.add('active');
    };

    document.querySelectorAll('.closeModal').forEach(btn => {
        btn.onclick = () => {
            addChildModal.classList.remove('active');
            transModal.classList.remove('active');
        };
    });

    // Firebase: 新增小孩
    document.getElementById('save-child').onclick = async () => {
        const name = document.getElementById('child-name').value.trim();
        const initial = parseInt(document.getElementById('initial-balance').value) || 0;

        if (name) {
            try {
                const childRef = await addDoc(childrenCol, {
                    name: name,
                    balance: initial,
                    transactions: initial > 0 ? [{
                        date: new Date().toLocaleDateString('zh-TW'),
                        type: 'income',
                        amount: initial,
                        note: '初始開戶'
                    }] : [],
                    createdAt: new Date()
                });
                addChildModal.classList.remove('active');
                document.getElementById('child-name').value = '';
                document.getElementById('initial-balance').value = '0';
            } catch (e) {
                console.error("Error adding child: ", e);
                alert("新增失敗，請檢查網路或 Firebase 設定。");
            }
        }
    };

    document.querySelectorAll('.type-btn').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentTransactionType = btn.dataset.type;
        };
    });

    // Firebase: 儲存交易
    document.getElementById('save-transaction').onclick = async () => {
        const amount = parseInt(document.getElementById('trans-amount').value);
        const note = document.getElementById('trans-note').value.trim();

        if (amount > 0 && currentChildId) {
            const child = childrenData.find(c => c.id === currentChildId);
            const childRef = doc(db, 'children', currentChildId);

            const newTransaction = {
                date: new Date().toLocaleDateString('zh-TW'),
                type: currentTransactionType,
                amount: amount,
                note: note
            };

            const newBalance = currentTransactionType === 'income' ? child.balance + amount : child.balance - amount;

            try {
                await updateDoc(childRef, {
                    balance: newBalance,
                    transactions: arrayUnion(newTransaction)
                });
                transModal.classList.remove('active');
            } catch (e) {
                console.error("Error saving transaction: ", e);
            }
        }
    };
}

// Firebase: 刪除交易
window.deleteTransaction = async (childId, transIndex) => {
    if (confirm('確定要刪除這筆交易紀錄嗎？金額將會回滾。')) {
        const child = childrenData.find(c => c.id === childId);
        const childRef = doc(db, 'children', childId);

        const transactions = [...child.transactions];
        const removed = transactions.splice(transIndex, 1)[0];

        let newBalance = child.balance;
        if (removed.type === 'income') {
            newBalance -= removed.amount;
        } else {
            newBalance += removed.amount;
        }

        try {
            await updateDoc(childRef, {
                balance: newBalance,
                transactions: transactions
            });
        } catch (e) {
            console.error("Error deleting transaction: ", e);
        }
    }
};

// 為了讓 HTML onclick 能呼叫到模組內的函式
window.switchToChild = switchToChild;
window.switchToDashboard = switchToDashboard;
